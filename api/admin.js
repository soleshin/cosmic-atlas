// COSMIC ATLAS 관리자 — 방문 기록 보기, 방명록 관리. 비밀번호가 맞을 때만 답한다.
// 비밀번호: 처음 한 번 정해서(claim) 해시로 저장하거나, 환경 변수 ADMIN_KEY / GUESTBOOK_ADMIN_KEY.
const crypto = require('crypto');
function envEnd(ends) { const e = process.env; for (const w of ends) { if (e[w]) return e[w]; } for (const k of Object.keys(e)) { for (const w of ends) { if (k.endsWith('_' + w) && e[k]) return e[k]; } } return ''; }
const URL_ = envEnd(['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL']);
const TOKEN = envEnd(['KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN']);
const CLAIM_UNTIL = Date.parse('2026-12-03T06:00:00+09:00');      // 이 시각까지만 처음 비밀번호를 정할 수 있다
const PW = 'ca:admin:pw', FAIL = 'ca:admin:fail';

async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('store ' + r.status);
  return (await r.json()).map(x => x.result);
}
const hash = (salt, pw) => crypto.createHash('sha256').update(salt + '|' + pw).digest('hex');
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const kstDay = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
const pairs = a => { const o = {}; if (Array.isArray(a)) for (let i = 0; i + 1 < a.length; i += 2) o[a[i]] = Number(a[i + 1]) || 0; else if (a && typeof a === 'object') for (const k in a) o[k] = Number(a[k]) || 0; return o; };

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const send = (c, o) => { res.statusCode = c; res.end(JSON.stringify(o)); };
  if (!URL_ || !TOKEN) return send(503, { ok: false, error: 'not_configured' });
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } } b = b || {};
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  const ipk = FAIL + ':' + crypto.createHash('sha256').update(ip).digest('hex').slice(0, 12);
  try {
    const [stored, fails] = await redis([['GET', PW], ['GET', ipk]]);
    const rec = stored ? JSON.parse(stored) : null;
    if (b.act === 'status') return send(200, { ok: true, claimed: !!rec || !!(process.env.ADMIN_KEY || process.env.GUESTBOOK_ADMIN_KEY), canClaim: !rec && Date.now() < CLAIM_UNTIL });
    if (b.act === 'claim') {
      if (rec) return send(409, { ok: false, error: 'claimed' });
      if (Date.now() >= CLAIM_UNTIL) return send(403, { ok: false, error: 'expired' });
      const pw = String(b.pw || ''); if (!/^\d{6}$/.test(pw)) return send(400, { ok: false, error: 'pin' });
      const salt = crypto.randomBytes(12).toString('hex');
      const [setOk] = await redis([['SET', PW, JSON.stringify({ salt, h: hash(salt, pw), at: Date.now() }), 'NX']]);
      return setOk ? send(200, { ok: true }) : send(409, { ok: false, error: 'claimed' });
    }
    // 그 밖의 모든 요청은 비밀번호 확인
    const [gfail] = await redis([['GET', FAIL + ':all']]);
    if (Number(fails) >= 5 || Number(gfail) >= 30) return send(429, { ok: false, error: 'locked' });
    const key = String(req.headers['x-ca-key'] || b.key || '');
    const envKey = process.env.ADMIN_KEY || process.env.GUESTBOOK_ADMIN_KEY || '';
    const okKey = !!key && ((envKey && eq(key, envKey)) || (rec && eq(hash(rec.salt, key), rec.h)));
    if (!okKey) { await redis([['INCR', ipk], ['EXPIRE', ipk, 900], ['INCR', FAIL + ':all'], ['EXPIRE', FAIL + ':all', 900]]); return send(401, { ok: false, error: 'auth' }); }

    if (b.act === 'stats') {
      const days = Math.max(1, Math.min(60, Number(b.days) || 7)), list = [];
      for (let i = days - 1; i >= 0; i--) list.push(kstDay(Date.now() - i * 86400e3));
      const cmds = list.map(d => ['HGETALL', 'ca:t:d:' + d]);
      list.forEach(d => cmds.push(['PFCOUNT', 'ca:t:uv:' + d]));
      cmds.push(['PFCOUNT', ...list.map(d => 'ca:t:uv:' + d)]);
      cmds.push(['GET', 'ca:t:cmds:' + list[list.length - 1].slice(0, 7)]);
      cmds.push(['LRANGE', 'ca:t:sids', 0, 199]);
      cmds.push(['GET', 'ca:guestbook:count'], ['LLEN', 'ca:guestbook:v1']);
      const r = await redis(cmds), n = list.length;
      return send(200, { ok: true, days: list, perDay: r.slice(0, n).map(pairs), uvDay: r.slice(n, 2 * n).map(Number), uv: Number(r[2 * n]) || 0,
        cmdsMonth: Number(r[2 * n + 1]) || 0, sessions: (r[2 * n + 2] || []).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean),
        gbTotal: Number(r[2 * n + 3]) || 0, gbLive: Number(r[2 * n + 4]) || 0 });
    }
    if (b.act === 'session') {
      const sid = /^[0-9a-f]{12}$/.test(b.sid) ? b.sid : ''; if (!sid) return send(400, { ok: false });
      const [steps] = await redis([['LRANGE', 'ca:t:s:' + sid, 0, 299]]);
      return send(200, { ok: true, steps: steps || [] });
    }
    // ---- 방명록 관리 (공용 도구 _gb.js) ----
    if (b.act && b.act.indexOf('gb') === 0) {
      const G = require('./_gb.js'), K = G.K, id = parseInt(b.id, 10);
      const saveMeta = async f => { const [mr] = await redis([['GET', K.META]]); const M = G.meta(mr); f(M); await redis([['SET', K.META, JSON.stringify(M)]]); return M; };
      if (b.act === 'gb') {
        const [raw, lk, mr, rp] = await redis([['LRANGE', K.LIST, 0, -1], ['HGETALL', K.LIKES], ['GET', K.META], ['HGETALL', K.REPS]]);
        return send(200, { ok: true, items: G.view(G.parse(raw), G.meta(mr), G.pairs(lk), G.pairs(rp), true) });
      }
      if (b.act === 'gbpost') {                                     // 작가 글·답글: 이름 COSMIC ATLAS + 작가 배지
        const m = G.clean(b.m, G.MAX_M, true); if (!m) return send(400, { ok: false, error: 'empty' });
        let r = 0;
        if (parseInt(b.r, 10) > 0) { const [raw, mr] = await redis([['LRANGE', K.LIST, 0, G.KEEP - 1], ['GET', K.META]]); const par = G.findParent(G.parse(raw), G.meta(mr), b.r); if (!par) return send(400, { ok: false, error: 'noparent' }); r = par.id; }
        const [no] = await redis([['INCR', K.COUNT]]);
        const item = G.makeItem(no, { n: 'COSMIC ATLAS', m, i: 0, p: -1, k: G.tag(b.k, !!r), r, a: 1 });
        await redis([['LPUSH', K.LIST, JSON.stringify(item)], ['LTRIM', K.LIST, 0, G.KEEP - 1]]);
        return send(200, { ok: true, item });
      }
      if (!(id > 0)) return send(400, { ok: false });
      if (b.act === 'gbhide') { await saveMeta(M => { if (b.on) { M.h[id] = 1; delete M.ok[id]; } else { delete M.h[id]; M.ok[id] = 1; } }); return send(200, { ok: true }); }
      if (b.act === 'gbpin') { await saveMeta(M => { if (b.on) M.pin[id] = 1; else delete M.pin[id]; }); return send(200, { ok: true }); }
      if (b.act === 'gbtag') { const k = G.TAGS.includes(b.k) ? b.k : ''; await saveMeta(M => { M.k[id] = k; }); return send(200, { ok: true }); }
      if (b.act === 'gbdel') {                                       // 글과 그 답글을 함께 지운다
        const [items] = await redis([['LRANGE', K.LIST, 0, -1]]);
        const hit = (items || []).filter(x => { try { const o = JSON.parse(x); return o.id === id || o.r === id; } catch (e) { return false; } });
        const cmds = hit.map(x => ['LREM', K.LIST, 0, x]);
        if (cmds.length) await redis(cmds);
        await saveMeta(M => { ['h', 'ok', 'pin', 'k'].forEach(f => { delete M[f][id]; }); });
        return send(200, { ok: true, removed: hit.length });
      }
    }
    return send(400, { ok: false, error: 'act' });
  } catch (e) { return send(500, { ok: false, error: 'server' }); }
};
