// 방명록 공용 도구 (guestbook.js · admin.js 가 require). '_' 로 시작해 함수로 배포되지 않는다.
// 저장 구조
//   LIST  ca:guestbook:v1      글 JSON 목록(최신이 앞) {id,n,m,i,p,t,k?,r?,w?,ev?,a?,o?,e?}  o = 글쓴이 토큰의 해시(밖으로 내보내지 않는다), e = 수정됨
//   COUNT ca:guestbook:count   마지막 글 번호
//   LIKES ca:guestbook:likes   별(좋아요) 해시
//   META  ca:guestbook:meta    관리 상태 JSON {h:{id:1} 숨김, ok:{id:1} 작가가 되살림, pin:{id:1}, k:{id:'know'} 꼬리표 바꿈}
//   REPS  ca:guestbook:reports 신고 수 해시
function envEnd(ends) { const e = process.env; for (const w of ends) { if (e[w]) return e[w]; } for (const k of Object.keys(e)) { for (const w of ends) { if (k.endsWith('_' + w) && e[k]) return e[k]; } } return ''; }
const URL_ = () => envEnd(['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL']);
const TOKEN = () => envEnd(['KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN']);
const K = { LIST: 'ca:guestbook:v1', COUNT: 'ca:guestbook:count', LIKES: 'ca:guestbook:likes', META: 'ca:guestbook:meta', REPS: 'ca:guestbook:reports' };
const KEEP = 500, SHOW = 200, ICONS = 8, PLANETS = 8, MAX_N = 16, MAX_M = 1000, HIDE_AT = 3;
const TAGS = ['know', 'imagine', 'ask'], RTAGS = ['know', 'imagine'];
const BAD = [/https?:\/\//i, /www\./i, /\.(com|net|kr|io|ru|cn|xyz|top)\b/i, /<[a-z!/]/i, /(.)\1{39,}/,
  /씨발|시발|ㅅㅂ|병신|ㅄ|좆|지랄|개새|니애미|섹스|fuck|shit|bitch|nigg|porn|casino|카지노|토토|대출|viagra/i];

async function redis(cmds) {
  const r = await fetch(URL_() + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN(), 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('store ' + r.status);
  return (await r.json()).map(x => x.result);
}
const ZW = /[​-‏‪-‮⁦-⁩\u007f]/g;
const clean = (s, max, lines) => { let t = String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(ZW, '');
  t = lines ? t.replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n')
            : t.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ');
  return Array.from(t.trim()).slice(0, max).join(''); };
const bad = s => !!s && BAD.some(r => r.test(s));
const parse = a => (a || []).map(x => { try { return typeof x === 'string' ? JSON.parse(x) : x; } catch (e) { return null; } }).filter(Boolean);
const pairs = a => { const o = {}; if (Array.isArray(a)) for (let i = 0; i + 1 < a.length; i += 2) o[a[i]] = Number(a[i + 1]) || 0; else if (a && typeof a === 'object') for (const k in a) o[k] = Number(a[k]) || 0; return o; };
const meta = raw => { let o = {}; try { o = (typeof raw === 'string' ? JSON.parse(raw) : raw) || {}; } catch (e) {} return { h: o.h || {}, ok: o.ok || {}, pin: o.pin || {}, k: o.k || {} }; };
const tag = (k, reply) => (reply ? RTAGS : TAGS).includes(k) ? k : '';
// 내 행성 사양 w = {s:'red'|'sun'|'blue', a:0.01~50 AU, at:0|1|2, nm:16자, lk?:{c,p,r,m,g,f 정수 0~15}} — 틀리면 버린다(글은 받는다)
function cleanW(w) {
  if (!w || typeof w !== 'object') return null;
  const s = ['red', 'sun', 'blue'].includes(w.s) ? w.s : null, a = Number(w.a), at = Number(w.at);
  if (!s || !(a >= 0.01 && a <= 50) || ![0, 1, 2].includes(at)) return null;
  const nm = clean(w.nm, MAX_N); if (bad(nm)) return null;
  const out = { s, a: Math.round(a * 1000) / 1000, at, nm };
  if (w.lk && typeof w.lk === 'object') { const lk = {}; for (const key of ['c', 'p', 'r', 'm', 'g', 'f']) { const v = w.lk[key]; if (Number.isInteger(v) && v >= 0 && v <= 15) lk[key] = v; } if (Object.keys(lk).length) out.lk = lk; }
  return out;
}
// 글쓴이 토큰: 글을 올릴 때 한 번만 돌려주고, 글에는 해시(o)만 남긴다. 비교는 timing-safe.
const crypto = require('crypto');
const tokHash = tok => crypto.createHash('sha256').update('ca-gb|' + String(tok)).digest('hex').slice(0, 40);
function newTok() { const tok = crypto.randomBytes(16).toString('hex'); return { tok, o: tokHash(tok) }; }
function tokOk(it, tok) {
  if (!it || typeof it.o !== 'string' || !/^[a-f0-9]{32}$/.test(String(tok || ''))) return false;
  const a = Buffer.from(tokHash(tok)), b = Buffer.from(it.o);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const pub = it => { const o = Object.assign({}, it); delete o.o; return o; };
function eventAt(ts) { try { return String(require('./_events.js').eventAt(ts) || '').slice(0, 40); } catch (e) { return ''; } }
function ipHash(req) { const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x'; return require('crypto').createHash('sha256').update(ip + '|ca').digest('hex').slice(0, 16); }
// 부모 확인: 답글의 답글은 맨 위 글에 붙인다(1단계)
function findParent(list, M, r) { const id = parseInt(r, 10); if (!(id > 0)) return null; const p = list.find(x => x.id === id); if (!p || M.h[p.id]) return null; if (p.r) { const top = list.find(x => x.id === p.r); return top && !M.h[top.id] ? top : null; } return p; }
function makeItem(id, o) {
  const it = { id, n: o.n || '', m: o.m, i: Math.abs(parseInt(o.i, 10) || 0) % ICONS, p: (parseInt(o.p, 10) >= 0 && parseInt(o.p, 10) < PLANETS) ? parseInt(o.p, 10) : -1, t: Date.now() };
  if (o.k) it.k = o.k; if (o.r) it.r = o.r; if (o.w) it.w = o.w; if (o.a) it.a = 1; if (o.o) it.o = o.o;
  const ev = eventAt(it.t); if (ev) it.ev = ev;
  return it;
}
// 목록 정리: 꼬리표 바꿈·고정·별·답글 수를 붙이고, admin 이 아니면 숨긴 글(과 그 답글)을 뺀다
function view(list, M, likes, reps, admin) {
  const hid = it => !!M.h[it.id] || (it.r && !!M.h[it.r]);
  const vis = admin ? list : list.filter(it => !hid(it));
  const rc = {}; vis.forEach(it => { if (it.r && !hid(it)) rc[it.r] = (rc[it.r] || 0) + 1; });
  return vis.map(it => { const o = Object.assign({}, it, { k: M.k[it.id] != null ? M.k[it.id] : (it.k || ''), r: it.r || 0, w: it.w || null, ev: it.ev || '', l: likes[it.id] || 0, rc: rc[it.id] || 0 });
    delete o.o; if (M.pin[it.id]) o.pin = 1; if (admin) { o.hid = hid(it) ? 1 : 0; o.rep = reps[it.id] || 0; } return o; });
}
module.exports = { K, KEEP, SHOW, MAX_N, MAX_M, HIDE_AT, TAGS, redis, clean, bad, parse, pairs, meta, tag, cleanW, eventAt, ipHash, findParent, makeItem, view, newTok, tokOk, pub, configured: () => !!(URL_() && TOKEN()) };
