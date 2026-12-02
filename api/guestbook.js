// COSMIC ATLAS guestbook — Vercel Function. Storage: Upstash Redis (Vercel Marketplace) over REST.
// GET  /api/guestbook              -> { ok, total, items:[{id,n,m,i,p,t,k,r,w,ev,l,rc,pin?,a?}] }  (최신 순, 숨긴 글 빠짐)
// GET  /api/guestbook?c=1          -> { ok, total }   (새 글 확인용, 명령 1개)
// POST /api/guestbook {n,m,i,p,k,r,w} -> { ok, item, total }   k: know|imagine|ask|'' · r: 부모 id(답글) · w: 내 행성 사양
// POST /api/guestbook {like:id}    -> { ok, l }
// POST /api/guestbook {report:id}  -> { ok, hidden? }   IP 해시당 1회, 서로 다른 3명이면 자동 숨김
// DELETE /api/guestbook?id=..&key=ADMIN  (set env GUESTBOOK_ADMIN_KEY to enable)
const G = require('./_gb.js');
const { K } = G;

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  const send = (code, obj) => { res.statusCode = code; res.end(JSON.stringify(obj)); };
  if (!G.configured()) return send(503, { ok: false, error: 'not_configured' });
  try {
    if (req.method === 'GET') {
      if (/[?&]c=1/.test(req.url || '')) { const [c] = await G.redis([['GET', K.COUNT]]); return send(200, { ok: true, total: Number(c) || 0 }); }
      const [raw, total, lk, mr] = await G.redis([['LRANGE', K.LIST, 0, G.KEEP - 1], ['GET', K.COUNT], ['HGETALL', K.LIKES], ['GET', K.META]]);
      const all = G.view(G.parse(raw), G.meta(mr), G.pairs(lk), {}, false);
      const out = all.slice(0, G.SHOW), have = new Set(out.map(x => x.id));
      all.slice(G.SHOW).forEach(x => { if (x.pin) { out.push(x); have.add(x.id); } });                       // 고정 글은 오래돼도
      out.slice().forEach(x => { if (x.r && !have.has(x.r)) { const p = all.find(y => y.id === x.r); if (p) { out.push(p); have.add(p.id); } } });   // 답글의 부모도
      return send(200, { ok: true, total: Number(total) || 0, items: out });
    }
    if (req.method === 'POST') {
      let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } } b = b || {};
      if (b.like != null) {                                                        // 별 누르기(좋아요): 한 사람이 한 글에 하루 한 번
        const id = parseInt(b.like, 10); if (!(id > 0)) return send(400, { ok: false });
        const h2 = G.ipHash(req);
        const [first] = await G.redis([['SET', 'ca:gb:lk:' + h2 + ':' + id, 1, 'EX', 86400, 'NX']]);
        if (first === null) { const [cur] = await G.redis([['HGET', K.LIKES, String(id)]]); return send(200, { ok: true, l: Number(cur) || 0, dup: true }); }
        const [n2] = await G.redis([['HINCRBY', K.LIKES, String(id), 1]]);
        return send(200, { ok: true, l: Number(n2) || 1 });
      }
      if (b.report != null) {                                                      // 신고: 한 사람이 한 글에 한 번, 서로 다른 3명이면 숨김
        const id = parseInt(b.report, 10); if (!(id > 0)) return send(400, { ok: false });
        const [first] = await G.redis([['SET', 'ca:gb:rp:' + G.ipHash(req) + ':' + id, 1, 'EX', 2592000, 'NX']]);
        if (first === null) return send(200, { ok: true, dup: true });
        const [n3, mr] = await G.redis([['HINCRBY', K.REPS, String(id), 1], ['GET', K.META]]);
        const M = G.meta(mr);
        if (Number(n3) >= G.HIDE_AT && !M.ok[id] && !M.h[id]) { M.h[id] = 1; await G.redis([['SET', K.META, JSON.stringify(M)]]); return send(200, { ok: true, hidden: true }); }
        return send(200, { ok: true });
      }
      if (b.hp) return send(200, { ok: true, item: null });                       // honeypot: bots fill it
      const n = G.clean(b.n, G.MAX_N), m = G.clean(b.m, G.MAX_M, true);
      if (!m) return send(400, { ok: false, error: 'empty' });
      if (G.bad(m) || G.bad(n)) return send(400, { ok: false, error: 'blocked' });
      const h = G.ipHash(req), rq = parseInt(b.r, 10) > 0;
      const cmds = [['SET', 'ca:gb:rl:' + h, 1, 'EX', 30, 'NX'], ['INCR', 'ca:gb:day:' + h]];
      if (rq) cmds.push(['LRANGE', K.LIST, 0, G.KEEP - 1], ['GET', K.META]);
      const [short, day, raw, mr] = await G.redis(cmds);
      if (day === 1) await G.redis([['EXPIRE', 'ca:gb:day:' + h, 86400]]);
      if (short === null) return send(429, { ok: false, error: 'slow' });
      if (day > 10) return send(429, { ok: false, error: 'daily' });
      let r = 0;
      if (rq) { const par = G.findParent(G.parse(raw), G.meta(mr), b.r); if (!par) return send(400, { ok: false, error: 'noparent' }); r = par.id; }
      const [no] = await G.redis([['INCR', K.COUNT]]);
      const item = G.makeItem(no, { n, m, i: b.i, p: r ? -1 : b.p, k: G.tag(b.k, !!r), r, w: r ? null : G.cleanW(b.w) });
      await G.redis([['LPUSH', K.LIST, JSON.stringify(item)], ['LTRIM', K.LIST, 0, G.KEEP - 1]]);
      return send(200, { ok: true, item: Object.assign({ k: '', r: 0, w: null, ev: '', l: 0, rc: 0 }, item), total: no });
    }
    if (req.method === 'DELETE') {
      const q = new URL(req.url, 'http://x').searchParams, key = process.env.GUESTBOOK_ADMIN_KEY;
      if (!key || q.get('key') !== key) return send(403, { ok: false });
      const [items] = await G.redis([['LRANGE', K.LIST, 0, -1]]);
      const hit = (items || []).filter(x => { try { return String((typeof x === 'string' ? JSON.parse(x) : x).id) === q.get('id'); } catch (e) { return false; } });
      for (const x of hit) await G.redis([['LREM', K.LIST, 0, typeof x === 'string' ? x : JSON.stringify(x)]]);
      return send(200, { ok: true, removed: hit.length });
    }
    res.setHeader('Allow', 'GET, POST, DELETE'); return send(405, { ok: false });
  } catch (e) { return send(500, { ok: false, error: 'server' }); }
};
