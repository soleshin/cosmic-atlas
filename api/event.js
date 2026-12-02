// COSMIC ATLAS 함께 보는 밤 — Vercel Function. 저장: Upstash Redis(REST, 파이프라인).
// POST {act:'checkin', ev, id}      -> { ok, now }      지금 보는 중(방문자 무작위 id → 해시 → PFADD, 시간대별 한 번)
// POST {act:'meteor',  ev, id, n}   -> { ok, add, meteors }  내가 본 유성(탭 n번을 모아서). 한 곳(IP)당 시간당 상한
// GET  ?ev=geminids-2026            -> { ok, ev, watchers, now, meteors, byHour:[[h, 보는사람, 유성], …] }
// 명령 아끼기: GET 은 CDN 에 짧게 캐시(s-maxage), 쓰기는 파이프라인 1~2번.
function envEnd(ends) { const e = process.env; for (const w of ends) { if (e[w]) return e[w]; } for (const k of Object.keys(e)) { for (const w of ends) { if (k.endsWith('_' + w) && e[k]) return e[k]; } } return ''; }
const URL_ = envEnd(['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL']);
const TOKEN = envEnd(['KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN']);
const { eventAt, byId } = require('./_events.js');
const HOUR = 3600000, MAX_N = 20, CAP_HOUR = 240, CHECKIN_IP_HOUR = 12;

async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('store ' + r.status);
  return (await r.json()).map(x => x.result);
}
const sha = s => require('crypto').createHash('sha256').update(s).digest('hex').slice(0, 16);
const hashObj = v => { const o = {}; if (Array.isArray(v)) { for (let i = 0; i + 1 < v.length; i += 2) o[v[i]] = Number(v[i + 1]) || 0; } else if (v && typeof v === 'object') { for (const k in v) o[k] = Number(v[k]) || 0; } return o; };

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const send = (code, obj, cache) => { res.setHeader('Cache-Control', cache || 'no-store'); res.statusCode = code; res.end(JSON.stringify(obj)); };
  if (!URL_ || !TOKEN) return send(503, { ok: false, error: 'not_configured' });
  const q = new URL(req.url, 'http://x').searchParams;
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } } b = b || {};
  // 로컬 시험(tt/server.js)에서만 시각을 바꿀 수 있다
  const test = process.env.CA_EVENT_TEST === '1';
  const nowT = (test && (b.now || q.get('now'))) ? Number(b.now || q.get('now')) : Date.now();
  const evId = String(b.ev || q.get('ev') || '').slice(0, 40), E = byId(evId);
  if (!E) return send(404, { ok: false, error: 'no_event' });
  const K = 'ca:ev:' + E.id, from = Date.parse(E.from), to = Date.parse(E.to);
  const hourOf = t => Math.floor((t - from) / HOUR);
  try {
    if (req.method === 'GET') {
      const [w, m, hw, hm] = await redis([['PFCOUNT', K + ':w'], ['GET', K + ':m'], ['HGETALL', K + ':hw'], ['HGETALL', K + ':hm']]);
      const W = hashObj(hw), M = hashObj(hm), hrs = new Set(Object.keys(W).concat(Object.keys(M)));
      const byHour = [...hrs].map(Number).filter(h => h >= 0).sort((a, b2) => a - b2).map(h => [h, W[h] || 0, M[h] || 0]);
      const live = nowT >= from && nowT < to;
      return send(200, { ok: true, ev: E.id, from, watchers: Number(w) || 0, now: live ? (W[hourOf(nowT)] || 0) : 0, meteors: Number(m) || 0, byHour },
        live ? 'public, s-maxage=20, stale-while-revalidate=40' : 'public, s-maxage=600, stale-while-revalidate=600');
    }
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return send(405, { ok: false }); }
    if (eventAt(nowT) !== E.id) return send(409, { ok: false, error: 'closed' });
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
    const cid = String(b.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 32);
    if (cid.length < 8) return send(400, { ok: false, error: 'id' });
    const iph = sha(ip + '|ev'), who = sha(ip + '|' + cid + '|ev'), h = hourOf(nowT);
    if (b.act === 'checkin') {
      // 한 곳에서 한 시간에 새 사람 12명까지(무작위 id 를 바꿔 부풀리기 막기), 같은 사람은 시간대마다 한 번만 센다
      const [rl] = await redis([['INCR', 'ca:ev:rl:' + iph + ':' + h], ['EXPIRE', 'ca:ev:rl:' + iph + ':' + h, 3700]]);
      if (rl > CHECKIN_IP_HOUR * 3) return send(429, { ok: false, error: 'slow' });
      const [first] = await redis([['SET', K + ':ci:' + who + ':' + h, 1, 'EX', 3700, 'NX']]);
      if (first === null || rl > CHECKIN_IP_HOUR) return send(200, { ok: true, dup: true });
      const [, now] = await redis([['PFADD', K + ':w', who], ['HINCRBY', K + ':hw', String(h), 1]]);
      return send(200, { ok: true, now: Number(now) || 0 });
    }
    if (b.act === 'meteor') {
      const n = Math.max(0, Math.min(MAX_N, parseInt(b.n, 10) || 0));
      if (!n) return send(400, { ok: false, error: 'n' });
      const pk = 'ca:ev:pm:' + iph + ':' + h;
      const [used] = await redis([['INCRBY', pk, n], ['EXPIRE', pk, 3700]]);
      const add = Math.max(0, Math.min(n, CAP_HOUR - (Number(used) - n)));
      if (!add) return send(200, { ok: false, error: 'cap', add: 0 }); // 상한: 조용히 멈춘다(화면 숫자는 내 기기에만)
      const [m] = await redis([['INCRBY', K + ':m', add], ['HINCRBY', K + ':hm', String(h), add]]);
      return send(200, { ok: true, add, meteors: Number(m) || 0 });
    }
    return send(400, { ok: false, error: 'act' });
  } catch (e) { return send(500, { ok: false, error: 'server' }); }
};
