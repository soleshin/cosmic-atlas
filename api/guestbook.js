// COSMIC ATLAS guestbook — Vercel Function. Storage: Upstash Redis (Vercel Marketplace) over REST.
// GET  /api/guestbook            -> { ok, total, items:[{id,n,m,i,p,t}] }  (newest first, max 200)
// POST /api/guestbook {n,m,i,p}  -> { ok, item, total }
// DELETE /api/guestbook?id=..&key=ADMIN  (set env GUESTBOOK_ADMIN_KEY to enable)
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const LIST = 'ca:guestbook:v1', COUNT = 'ca:guestbook:count', KEEP = 500, SHOW = 200;
const ICONS = 8, PLANETS = 8, MAX_N = 16, MAX_M = 60;
const BAD = [/https?:\/\//i, /www\./i, /\.(com|net|kr|io|ru|cn|xyz|top)\b/i, /<[a-z!/]/i, /(.)\1{9,}/,
  /씨발|시발|ㅅㅂ|병신|ㅄ|좆|지랄|개새|니애미|섹스|fuck|shit|bitch|nigg|porn|casino|카지노|토토|대출|viagra/i];

async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('store ' + r.status);
  return (await r.json()).map(x => x.result);
}
const clean = (s, max) => Array.from(String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, max).join('');
const parse = a => (a || []).map(x => { try { return typeof x === 'string' ? JSON.parse(x) : x; } catch (e) { return null; } }).filter(Boolean);

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  const send = (code, obj) => { res.statusCode = code; res.end(JSON.stringify(obj)); };
  if (!URL_ || !TOKEN) return send(503, { ok: false, error: 'not_configured' });
  try {
    if (req.method === 'GET') {
      const [items, total] = await redis([['LRANGE', LIST, 0, SHOW - 1], ['GET', COUNT]]);
      return send(200, { ok: true, total: Number(total) || 0, items: parse(items) });
    }
    if (req.method === 'POST') {
      let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } } b = b || {};
      if (b.hp) return send(200, { ok: true, item: null });                       // honeypot: bots fill it
      const n = clean(b.n, MAX_N), m = clean(b.m, MAX_M);
      if (!m || Array.from(m).length < 2) return send(400, { ok: false, error: 'empty' });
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
