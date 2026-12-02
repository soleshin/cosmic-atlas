// COSMIC ATLAS 방문 기록 받기 — Vercel Function + Upstash Redis(REST).
// 하루(한국 시간) 단위로 숫자만 모으고, 최근 세션 500개의 동선(익명)을 7일간 둔다. IP·이름·글 내용은 저장하지 않는다.
function envEnd(ends) { const e = process.env; for (const w of ends) { if (e[w]) return e[w]; } for (const k of Object.keys(e)) { for (const w of ends) { if (k.endsWith('_' + w) && e[k]) return e[k]; } } return ''; }
const URL_ = envEnd(['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL']);
const TOKEN = envEnd(['KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN']);
const NAMES = /^(view|leave|click|err|planet|run_start|card|ending|restart|mat|discover|hint|undo|win|clear|gb_post|gb_like|ui)$/;
const DAY_TTL = 60 * 60 * 24 * 400, SES_TTL = 60 * 60 * 24 * 7;

async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('store ' + r.status);
  return (await r.json()).map(x => x.result);
}
const s = (v, n = 40) => String(v == null ? '' : v).replace(/[\u0000-\u001f|]/g, ' ').trim().slice(0, n);
const hex = (v, n) => (typeof v === 'string' && new RegExp('^[0-9a-f]{' + n + '}$').test(v)) ? v : '';
const kstDay = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
const kstHour = t => new Date(t + 9 * 3600e3).getUTCHours();
const pathOk = p => /^\/[a-z0-9\-\/]{0,60}$/.test(p) ? p : '/?';
const secB = x => x < 5 ? '0-5' : x < 15 ? '5-15' : x < 30 ? '15-30' : x < 60 ? '30-60' : x < 180 ? '60-180' : x < 600 ? '180-600' : '600+';
const visB = k => k <= 1 ? '1' : k === 2 ? '2' : k === 3 ? '3' : k <= 5 ? '4-5' : k <= 10 ? '6-10' : '11+';

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const done = (c) => { res.statusCode = c; res.end(); };
  if (req.method !== 'POST') return done(405);
  if (!URL_ || !TOKEN) return done(204);
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  else if (Buffer.isBuffer(b)) { try { b = JSON.parse(b.toString('utf8')); } catch (e) { b = null; } }
  if (!b || typeof b !== 'object') return done(400);
  const vid = hex(b.v, 16), sid = hex(b.s, 12), ev = Array.isArray(b.e) ? b.e.slice(0, 40) : [];
  if (!vid || !sid || !ev.length) return done(400);
  const now = Date.now(), day = kstDay(now), H = 'ca:t:d:' + day, inc = {}, steps = [];
  const add = (f, n = 1) => { f = s(f, 90); inc[f] = (inc[f] || 0) + n; };

  for (const x of ev) {
    if (!Array.isArray(x)) continue;
    const t = Math.max(0, Math.min(86400, Number(x[0]) || 0)), name = s(x[1], 20), p = pathOk(s(x[2], 60)), o = (x[3] && typeof x[3] === 'object') ? x[3] : {};
    if (!NAMES.test(name)) continue;
    const g = s(o.g, 16);
    add('ev:' + name);
    let step = '';
    switch (name) {
      case 'view': add('pv:' + p); if (o.from) add('flow:' + s(o.from, 40) + '>' + p); step = s(o.from, 40); break;
      case 'leave': { const sec = Math.max(0, Math.min(3600, Number(o.sec) || 0)); add('tsum:' + p, sec); add('tcnt:' + p); add('tb:' + p + ':' + secB(sec)); add('dep:' + p + ':' + (Number(o.depth) || 0)); step = sec + 's ' + (Number(o.depth) || 0) + '%'; break; }
      case 'click': add('clk:' + p + ':' + s(o.t, 40)); step = s(o.t, 40); break;
      case 'err': add('err:' + s(o.m, 60) + ' @' + s(o.f, 30)); step = s(o.m, 40); break;
      case 'planet': add('planet:' + s(o.i, 3) + ':' + s(o.id, 16)); step = s(o.id, 16); break;
      case 'run_start': add('g:' + g + ':start'); break;
      case 'card': add('g:' + g + ':card:' + s(o.c, 16)); add('g:' + g + ':cardpos:' + s(o.n, 2) + ':' + s(o.c, 16)); step = s(o.n, 2) + '.' + s(o.c, 16); break;
      case 'ending': add('g:' + g + ':ending:' + s(o.id, 20)); add('g:' + g + ':runs'); if (Number(o.isNew)) add('g:' + g + ':newending'); add('g:' + g + ':runsec', Math.min(3600, Number(o.sec) || 0)); add('g:' + g + ':hits:' + s(o.hits, 2)); step = s(o.id, 20) + ' ' + (Number(o.sec) || 0) + 's'; break;
      case 'restart': add('g:' + g + ':restart'); break;
      case 'mat': add('g:' + g + ':mat:' + s(o.m, 16)); step = s(o.m, 16); break;
      case 'discover': add('g:' + g + ':disc:' + s(o.id, 20)); step = s(o.id, 20); break;
      case 'hint': case 'undo': case 'win': add('g:' + g + ':' + name); break;
      case 'clear': add('g:' + g + ':clear'); if (Number(o.first)) add('g:' + g + ':firstclear'); add('g:' + g + ':clearsec:' + secB(t)); step = Number(o.first) ? 'first' : 'again'; break;
      case 'gb_post': add('gb:post'); add('gb:len:' + (Number(o.len) <= 10 ? '1-10' : Number(o.len) <= 40 ? '11-40' : Number(o.len) <= 120 ? '41-120' : '121+')); if (Number(o.planet) >= 0) add('gb:planet:' + s(o.planet, 2)); add('gb:shape:' + s(o.shape, 2)); break;
      case 'gb_like': add('gb:like'); break;
      case 'ui': add('ui:' + s(o.t, 40) + (o.v != null ? ':' + s(o.v, 20) : '')); step = s(o.t, 40) + (o.v != null ? ' ' + s(o.v, 20) : ''); break;
    }
    if (steps.length < 40) steps.push(t + '|' + name + '|' + p + '|' + (step || s(o.g, 16)));
  }

  const cmds = [];
  const m = b.m && typeof b.m === 'object' ? b.m : null;
  if (m) {
    add('ses'); add('ses:' + (Number(m.nv) ? 'new' : 'ret')); add('land:' + pathOk(s(m.land, 60))); add('ref:' + (s(m.ref, 40) || '(direct)'));
    add('dev:' + (m.dev === 'm' ? 'mobile' : 'desktop')); add('lang:' + (m.lang === 'en' ? 'en' : 'ko')); add('hr:' + kstHour(now)); add('visitn:' + visB(Number(m.k) || 1));
    const hd = k => { try { return decodeURIComponent(String(req.headers[k] || '')).replace(/[^\p{L}\p{N} .\-]/gu, '').slice(0, 30); } catch (e) { return ''; } };
    const cc = hd('x-vercel-ip-country') || '??', rg = hd('x-vercel-ip-country-region'), city = hd('x-vercel-ip-city');
    add('geo:' + cc); if (rg) add('region:' + cc + '-' + rg); if (city) add('city:' + cc + ' ' + city); m.geo = cc + (city ? ' ' + city : '');
    if (Number(m.inapp)) add('inapp'); if (m.utm) add('utm:' + s(m.utm, 30));
    const gap = Number(m.gap); if (gap >= 0) add('gap:' + (gap < 1 ? '0' : gap < 2 ? '1' : gap < 7 ? '2-6' : gap < 30 ? '7-29' : '30+'));
    cmds.push(['LPUSH', 'ca:t:sids', JSON.stringify({ s: sid, v: vid.slice(0, 8), at: now, nv: Number(m.nv) ? 1 : 0, k: Number(m.k) || 1, ref: s(m.ref, 40), dev: m.dev === 'm' ? 'm' : 'd', lang: m.lang === 'en' ? 'en' : 'ko', land: pathOk(s(m.land, 60)), inapp: Number(m.inapp) ? 1 : 0, geo: s(m.geo, 34) })]);
    cmds.push(['LTRIM', 'ca:t:sids', 0, 499]);
  }
  for (const f in inc) cmds.push(['HINCRBY', H, f, inc[f]]);
  if (steps.length) cmds.push(['RPUSH', 'ca:t:s:' + sid, ...steps]);
  if (m) {      // 만료 설정·방문자 집계는 세션 첫 전송 때만 (명령 수 아끼기)
    cmds.push(['EXPIRE', H, DAY_TTL], ['PFADD', 'ca:t:uv:' + day, vid], ['EXPIRE', 'ca:t:uv:' + day, DAY_TTL], ['EXPIRE', 'ca:t:s:' + sid, SES_TTL], ['EXPIRE', 'ca:t:cmds:' + day.slice(0, 7), DAY_TTL]);
  }
  cmds.push(['INCRBY', 'ca:t:cmds:' + day.slice(0, 7), cmds.length + 1]);
  try { await redis(cmds); } catch (e) { return done(502); }
  return done(204);
};
