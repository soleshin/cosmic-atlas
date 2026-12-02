// COSMIC ATLAS guestbook — Vercel Function. Storage: Upstash Redis (Vercel Marketplace) over REST.
// GET  /api/guestbook            -> { ok, total, items:[{id,n,m,i,p,t}] }  (newest first, max 200)
// POST /api/guestbook {n,m,i,p}  -> { ok, item, total }
// POST /api/guestbook {like:id}  -> { ok, l }
// DELETE /api/guestbook?id=..&key=ADMIN  (set env GUESTBOOK_ADMIN_KEY to enable)
// 연결할 때 붙는 접두사(예: STORAGE_KV_REST_API_URL)가 달라도 찾도록 끝말로 찾는다.
function envEnd(ends) { const e = process.env; for (const w of ends) { if (e[w]) return e[w]; } for (const k of Object.keys(e)) { for (const w of ends) { if (k.endsWith('_' + w) && e[k]) return e[k]; } } return ''; }
const URL_ = envEnd(['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL']);
const TOKEN = envEnd(['KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN']);
const LIST = 'ca:guestbook:v1', COUNT = 'ca:guestbook:count', LIKES = 'ca:guestbook:likes', KEEP = 500, SHOW = 200;
const ICONS = 8, PLANETS = 8, MAX_N = 16, MAX_M = 1000;
const BAD = [/https?:\/\//i, /www\./i, /\.(com|net|kr|io|ru|cn|xyz|top)\b/i, /<[a-z!/]/i, /(.)\1{39,}/,
  /씨발|시발|ㅅㅂ|병신|ㅄ|좆|지랄|개새|니애미|섹스|fuck|shit|bitch|nigg|porn|casino|카지노|토토|대출|viagra/i];

async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('store ' + r.status);
  return (await r.json()).map(x => x.result);
}
const ZW = /[\u200b-\u200f\u202a-\u202e\u2066-\u2069\u007f]/g;
const clean = (s, max, lines) => { let t = String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(ZW, '');
  t = lines ? t.replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n')
            : t.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ');
  return Array.from(t.trim()).slice(0, max).join(''); };
const parse = a => (a || []).map(x => { try { return typeof x === 'string' ? JSON.parse(x) : x; } catch (e) { return null; } }).filter(Boolean);

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  const send = (code, obj) => { res.statusCode = code; res.end(JSON.stringify(obj)); };
  if (!URL_ || !TOKEN) return send(503, { ok: false, error: 'not_configured' });
  try {
    if (req.method === 'GET') {
      const [items, total, lk] = await redis([['LRANGE', LIST, 0, SHOW - 1], ['GET', COUNT], ['HGETALL', LIKES]]);
      const likes = {}; if (Array.isArray(lk)) { for (let i = 0; i + 1 < lk.length; i += 2) likes[lk[i]] = Number(lk[i + 1]) || 0; } else if (lk && typeof lk === 'object') { for (const k in lk) likes[k] = Number(lk[k]) || 0; }
      return send(200, { ok: true, total: Number(total) || 0, items: parse(items).map(it => Object.assign(it, { l: likes[it.id] || 0 })) });
    }
    if (req.method === 'POST') {
      let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } } b = b || {};
      if (b.like != null) {                                                        // 별 누르기(좋아요): 한 사람이 한 글에 하루 한 번
        const id = parseInt(b.like, 10); if (!(id > 0)) return send(400, { ok: false });
        const ip2 = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
        const h2 = require('crypto').createHash('sha256').update(ip2 + '|ca').digest('hex').slice(0, 16);
        const [first] = await redis([['SET', 'ca:gb:lk:' + h2 + ':' + id, 1, 'EX', 86400, 'NX']]);
        if (first === null) { const [cur] = await redis([['HGET', LIKES, String(id)]]); return send(200, { ok: true, l: Number(cur) || 0, dup: true }); }
        const [n2] = await redis([['HINCRBY', LIKES, String(id), 1]]);
        return send(200, { ok: true, l: Number(n2) || 1 });
      }
      if (b.hp) return send(200, { ok: true, item: null });                       // honeypot: bots fill it
      const n = clean(b.n, MAX_N), m = clean(b.m, MAX_M, true);
      if (!m) return send(400, { ok: false, error: 'empty' });
      if (BAD.some(r => r.test(m) || r.test(n))) return send(400, { ok: false, error: 'blocked' });
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
      const h = require('crypto').createHash('sha256').update(ip + '|ca').digest('hex').slice(0, 16);
      const [short, day] = await redis([['SET', 'ca:gb:rl:' + h, 1, 'EX', 30, 'NX'], ['INCR', 'ca:gb:day:' + h]]);
      if (day === 1) await redis([['EXPIRE', 'ca:gb:day:' + h, 86400]]);
      if (short === null) return send(429, { ok: false, error: 'slow' });
      if (day > 10) return send(429, { ok: false, error: 'daily' });
      const [no] = await redis([['INCR', COUNT]]);
      const item = { id: no, n: n || '', m, i: Math.abs(parseInt(b.i, 10) || 0) % ICONS, p: (parseInt(b.p, 10) >= 0 && parseInt(b.p, 10) < PLANETS) ? parseInt(b.p, 10) : -1, t: Date.now() };
      await redis([['LPUSH', LIST, JSON.stringify(item)], ['LTRIM', LIST, 0, KEEP - 1]]);
      return send(200, { ok: true, item, total: no });
    }
    if (req.method === 'DELETE') {
      const q = new URL(req.url, 'http://x').searchParams, key = process.env.GUESTBOOK_ADMIN_KEY;
      if (!key || q.get('key') !== key) return send(403, { ok: false });
      const [items] = await redis([['LRANGE', LIST, 0, -1]]);
      const hit = (items || []).filter(x => { try { return String((typeof x === 'string' ? JSON.parse(x) : x).id) === q.get('id'); } catch (e) { return false; } });
      for (const x of hit) await redis([['LREM', LIST, 0, typeof x === 'string' ? x : JSON.stringify(x)]]);
      return send(200, { ok: true, removed: hit.length });
    }
    res.setHeader('Allow', 'GET, POST, DELETE'); return send(405, { ok: false });
  } catch (e) { return send(500, { ok: false, error: 'server' }); }
};
