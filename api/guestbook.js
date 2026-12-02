// COSMIC ATLAS guestbook — Vercel Function. Storage: Upstash Redis (Vercel Marketplace) over REST.
// GET  /api/guestbook              -> { ok, total, items:[{id,n,m,i,p,t,k,r,w,ev,l,rc,pin?,a?}] }  (최신 순, 숨긴 글 빠짐)
// GET  /api/guestbook?c=1          -> { ok, total }   (새 글 확인용, 명령 1개)
// GET  /api/guestbook?id=<n>     -> { ok, item }    (한 글만: 행성 구경용, 명령 2개. 없거나 숨겨졌으면 404)
// POST /api/guestbook {n,m,i,p,k,r,w} -> { ok, item, tok, total }   k: know|imagine|ask|'' · r: 부모 id(답글) · w: 내 행성 사양
//      tok 은 글쓴이만 아는 비밀(한 번만 돌려줌). 글에는 해시(o)만 저장하고 GET 에는 싣지 않는다.
// POST /api/guestbook {edit:id, tok, m, k} -> { ok, item }   내 글 수정(글·꼬리표), e:1 표시. 30초에 한 번
// POST /api/guestbook {edit:id, tok, w}    -> 내 행성 글의 행성 모습만 바꾼다(제한 없음)
// POST /api/guestbook {del:id, tok}        -> { ok, removed }  내 글 삭제(답글도 함께)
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
      const one = /[?&]id=(\d{1,9})(?:&|$)/.exec(req.url || '');
      if (one) {                                                                   // 한 글만(별 수는 빼고 명령 2개)
        const [raw1, mr1] = await G.redis([['LRANGE', K.LIST, 0, G.KEEP - 1], ['GET', K.META]]);
        const it = G.view(G.parse(raw1), G.meta(mr1), {}, {}, false).find(x => x.id === Number(one[1]));
        if (!it) return send(404, { ok: false, error: 'gone' });
        delete it.l; return send(200, { ok: true, item: it });
      }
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
      if (b.edit != null || b.del != null) {                                       // 내 글 수정·삭제: 글쓴이 토큰이 맞아야 한다
        const isDel = b.del != null, id = parseInt(isDel ? b.del : b.edit, 10);
        if (!(id > 0) || !/^[a-f0-9]{32}$/.test(String(b.tok || ''))) return send(403, { ok: false, error: 'forbidden' });
        const wOnly = !isDel && b.w && b.m == null;                                    // 내 행성 생김새가 바뀌면 내 글의 행성도 같이 바꾼다
        let m = '';
        if (!isDel && !wOnly) { m = G.clean(b.m, G.MAX_M, true); if (!m) return send(400, { ok: false, error: 'empty' }); if (G.bad(m)) return send(400, { ok: false, error: 'blocked' }); }
        const [raws] = await G.redis([['LRANGE', K.LIST, 0, -1]]);
        const rows = (raws || []).map(x => { const s = typeof x === 'string' ? x : JSON.stringify(x); try { return { s, o: JSON.parse(s) }; } catch (e) { return null; } }).filter(Boolean);
        const row = rows.find(x => x.o && x.o.id === id);
        if (!row || !row.o.o) return send(row ? 403 : 404, { ok: false, error: row ? 'forbidden' : 'gone' });
        if (!G.tokOk(row.o, b.tok)) return send(403, { ok: false, error: 'forbidden' });
        if (wOnly) {
          if (!row.o.w) return send(200, { ok: true, same: true });
          const w = G.cleanW(b.w); if (!w) return send(400, { ok: false, error: 'w' });
          if (JSON.stringify(w) === JSON.stringify(row.o.w)) return send(200, { ok: true, same: true });
          const nx = Object.assign({}, row.o, { w });
          await G.redis([['LINSERT', K.LIST, 'BEFORE', row.s, JSON.stringify(nx)], ['LREM', K.LIST, 1, row.s]]);
          return send(200, { ok: true, item: Object.assign({ k: '', r: 0, w: null, ev: '' }, G.pub(nx)) });
        }
        if (isDel) {
          const hit = rows.filter(x => x.o.id === id || x.o.r === id);
          await G.redis(hit.map(x => ['LREM', K.LIST, 0, x.s]));
          return send(200, { ok: true, removed: hit.length });
        }
        const next = Object.assign({}, row.o, { m, e: 1 }), k2 = G.tag(b.k, !!row.o.r);
        if (k2) next.k = k2; else delete next.k;
        const out = Object.assign({ k: '', r: 0, w: null, ev: '' }, G.pub(next));
        if (m === row.o.m && (row.o.k || '') === k2) return send(200, { ok: true, item: Object.assign(out, { e: row.o.e ? 1 : 0 }), same: true });
        const [short] = await G.redis([['SET', 'ca:gb:rl:e:' + G.ipHash(req), 1, 'EX', 30, 'NX']]);
        if (short === null) return send(429, { ok: false, error: 'slow' });
        // 자리(순서)를 지킨 채 바꾼다: 옛 글 바로 앞에 새 글을 끼우고 옛 글을 뺀다(번호가 아니라 내용으로 찾으니 그 사이 새 글이 와도 안전)
        await G.redis([['LINSERT', K.LIST, 'BEFORE', row.s, JSON.stringify(next)], ['LREM', K.LIST, 1, row.s]]);
        return send(200, { ok: true, item: out });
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
      const au = G.newTok();
      const item = G.makeItem(no, { n, m, i: b.i, p: r ? -1 : b.p, k: G.tag(b.k, !!r), r, w: G.cleanW(b.w), o: au.o });
      await G.redis([['LPUSH', K.LIST, JSON.stringify(item)], ['LTRIM', K.LIST, 0, G.KEEP - 1]]);
      return send(200, { ok: true, item: Object.assign({ k: '', r: 0, w: null, ev: '', l: 0, rc: 0 }, G.pub(item)), tok: au.tok, total: no });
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
