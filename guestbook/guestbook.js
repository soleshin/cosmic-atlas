/* COSMIC ATLAS 방명록: 한마디 남기면 하늘에 별 하나. 꼬리표(알게 된 것·상상·궁금한 것) + 답글 + 신고.
   저장은 /api/guestbook (Vercel Function + Redis). 연결이 안 되면 이 기기에만 저장한다. */
(function () {
  'use strict';
  var API = '/api/guestbook', LOCAL = 'cosmic-atlas-guestbook-local', MINE = 'cosmic-atlas-guestbook-mine', REP = 'cosmic-atlas-guestbook-reported';
  var TOK = 'cosmic-atlas-guestbook-tok', MYP = 'cosmic-atlas-myplanet', AVK = 'cosmic-atlas-guestbook-av';   // TOK {글 id: 글쓴이 토큰} · MYP 내 행성 · AVK 아바타 고른 쪽
  var $ = function (id) { return document.getElementById(id); };
  var en = function () { return document.documentElement.getAttribute('data-lang') === 'en'; };
  var L = function (ko, e) { return en() ? e : ko; };
  var STAGES = window.COSMIC_STAGES || [];
  var track = function (t, v) { try { window.caTrack && caTrack('ui', v == null ? { t: t } : { t: t, v: v }); } catch (e) {} };
  var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  /* ---- 7×7 픽셀 모양 ---- */
  var PAL = { y: '#ffd36e', o: '#ff8a4c', w: '#fff3d6', p: '#ff9ec4', l: '#b6aeea', v: '#8a7fd6', g: '#c8e87a', t: '#7fe0d0', k: '#07051a', r: '#ff6b6b', s: '#8fd8ff', S: '#dff6ff', Y: '#fff4c8', P: '#ffd6ea' };
  var ICONS = [
    { ko: '별', en: 'Star', px: ['...y...', '...y...', '.yywyy.', 'yywwwyy', '.yywyy.', '...y...', '...y...'] },
    { ko: '고리 행성', en: 'Ringed planet', px: ['.......', '..ooo.l', '.ooyoll', 'lloyoo.', 'l.ooo..', '.......', '.......'] },
    { ko: '혜성', en: 'Comet', px: ['l......', '.l.....', '..lw...', '...wtt.', '...ttwt', '....ttt', '.....t.'] },
    { ko: '로켓', en: 'Rocket', px: ['...w...', '..www..', '..wtw..', '..www..', '.rwwwr.', '.r.o.r.', '...y...'] },
    { ko: '초승달', en: 'Crescent', px: ['..yyy..', '.yy....', 'yy.....', 'yy.....', 'yy.....', '.yy....', '..yyy..'] },
    { ko: '외계인', en: 'Alien', px: ['.g...g.', '..ggg..', '.ggggg.', '.gkgkg.', '.ggggg.', '..g.g..', '.g...g.'] },
    { ko: 'UFO', en: 'UFO', px: ['.......', '..ttt..', '.twwwt.', 'lllllll', '.vvvvv.', '..y.y..', '.y...y.'] },
    { ko: '하트 성운', en: 'Heart nebula', px: ['.......', '.pp.pp.', 'pwppppp', 'ppppppp', '.ppppp.', '..ppp..', '...p...'] }
  ];
  /* 꼬리표: 알게 된 것(전구) · 상상(반짝) · 궁금한 것(물음표) — notes/stories.js 의 TAGS 와 같은 그림·색 */
  var TAGS = {
    know: { ko: '알게 된 것', en: 'I learned', ph: ['알게 된 것…', 'I learned…'], px: ['..yyy..', '.yYYyy.', 'yYyyyyy', 'yyyyyyy', '.yyyyy.', '..lll..', '..lll..'] },
    imagine: { ko: '상상', en: 'I imagine', ph: ['상상…', 'I imagine…'], px: ['...p..P', '...p...', '..pPp..', 'ppPwPpp', '..pPp..', '...p...', 'P..p...'] },
    ask: { ko: '궁금한 것', en: 'I wonder', ph: ['궁금한 것…', 'I wonder…'], px: ['..sss..', '.sS..s.', '.....s.', '...ss..', '...s...', '.......', '...s...'] }
  };
  var TAGK = ['know', 'imagine', 'ask'];
  var SPR = {
    dice: ['.lllll.', 'lwwwwwl', 'lwkwkwl', 'lwwwwwl', 'lwkwkwl', 'lwwwwwl', '.lllll.'],
    arrow: ['...k...', '..kkk..', '.kkkkk.', 'kkkkkkk', '..kkk..', '..kkk..', '..kkk..'],
    all: ['.w...w.', 'www.www', '.w...w.', '.......', '.w...w.', 'www.www', '.w...w.'],
    bubble: ['.......', 'lllllll', 'l.....l', 'l.....l', 'lllllll', '.ll....', '.l.....'],
    meteor: ['......l', '.....l.', '....o..', '.yyo...', 'ywwy...', 'ywwy...', '.yy....'],
    pin: ['..ooo..', '.ooyoo.', '.ooooo.', '..ooo..', '...w...', '...w...', '...w...'],
    flag: ['.rrrr..', '.rrrrr.', '.rrrr..', '.k.....', '.k.....', '.k.....', '.k.....'],
    make: ['.....y.', '....yyy', '.ttt.y.', 'ttwtt..', 'ttttt..', 'tttt...', '.ttt...'],
    q: ['.kkk.', 'k...k', '...k.', '..k..', '.....', '..k..'],
    pencil: ['.....kk', '....kok', '...kyk.', '..kyk..', '.kyk...', 'kkk....', 'kk.....'],
    trash: ['..kkk..', 'kkkkkkk', '.kkkkk.', '.kwkwk.', '.kwkwk.', '.kwkwk.', '.kkkkk.'],
    check: ['.......', '......k', '.....kk', 'k...kk.', 'kk.kk..', '.kkk...', '..k....'],
    x: ['k...k', '.k.k.', '..k..', '.k.k.', 'k...k'],
    plus: ['..y..', '..y..', 'yyyyy', '..y..', '..y..']
  };
  function sprite(rows, pal) { var c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length; c.className = 'px'; c.setAttribute('aria-hidden', 'true'); var x = c.getContext('2d'); rows.forEach(function (r, y) { for (var i = 0; i < r.length; i++) if (r[i] !== '.') { x.fillStyle = (pal || PAL)[r[i]]; x.fillRect(i, y, 1, 1); } }); return c; }
  function drawIcon(ctx, i, x, y, dim) {
    var g = ICONS[i % ICONS.length].px;
    for (var r = 0; r < 7; r++) for (var c = 0; c < 7; c++) { var ch = g[r][c]; if (ch === '.') continue; ctx.fillStyle = PAL[ch]; if (dim && ch !== 'w') ctx.globalAlpha = dim; ctx.fillRect(x + c, y + r, 1, 1); ctx.globalAlpha = 1; }
  }
  /* 내 행성 그림: CosmicWorld.draw(외형 lk 포함) — world.js 가 없거나 실패하면 별빛 색 동그라미 */
  function worldCanvas(w, n) {
    var c = document.createElement('canvas'); c.className = 'px'; c.setAttribute('aria-hidden', 'true'); c.width = c.height = n;
    var ok = false; try { if (window.CosmicWorld && CosmicWorld.draw) { CosmicWorld.draw(c, w, n); ok = true; } } catch (e) {}
    if (!ok) { c.width = c.height = n; var g = c.getContext('2d'), col = { red: '#ff8a4c', sun: '#ffd36e', blue: '#7fd4ff' }[w.s] || '#b6aeea', h = (n - 1) / 2, r2 = (n / 2 - 1) * (n / 2 - 1); g.fillStyle = col; for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if ((x - h) * (x - h) + (y - h) * (y - h) < r2) g.fillRect(x, y, 1, 1); }
    return c;
  }
  /* 하늘에 띄울 9×9 행성: 크게 그린 뒤 칸마다 평균을 내 줄인다 */
  var skyW = {}, SKYN = 9;
  function skySprite(it) {
    var key = it.id, hit = skyW[key]; if (hit && hit.w === it.w) return hit.c;
    var out = null;
    try {
      var src = worldCanvas(it.w, SKYN * 3), sw = src.width, f = sw / SKYN, sd = src.getContext('2d').getImageData(0, 0, sw, sw).data;
      out = document.createElement('canvas'); out.width = out.height = SKYN; var og = out.getContext('2d'), im = og.createImageData(SKYN, SKYN), d = im.data;
      for (var y = 0; y < SKYN; y++) for (var x = 0; x < SKYN; x++) {
        var r = 0, g = 0, b = 0, a = 0, n = 0, y0 = Math.floor(y * f), y1 = Math.max(y0 + 1, Math.floor((y + 1) * f)), x0 = Math.floor(x * f), x1 = Math.max(x0 + 1, Math.floor((x + 1) * f));
        for (var yy = y0; yy < y1 && yy < sw; yy++) for (var xx = x0; xx < x1 && xx < sw; xx++) { var q = (yy * sw + xx) * 4, al = sd[q + 3]; n++; if (al > 40) { r += sd[q]; g += sd[q + 1]; b += sd[q + 2]; a++; } }
        if (a && a * 2 >= n) { var o = (y * SKYN + x) * 4; d[o] = r / a; d[o + 1] = g / a; d[o + 2] = b / a; d[o + 3] = 255; }
      }
      og.putImageData(im, 0, 0);
    } catch (e) { out = null; }
    skyW[key] = { w: it.w, c: out }; return out;
  }
  function iconCanvas(i) { var c = document.createElement('canvas'); c.width = c.height = 7; c.className = 'px'; c.setAttribute('aria-hidden', 'true'); drawIcon(c.getContext('2d'), i, 0, 0); return c; }

  /* ---- 이름 뽑기 ---- */
  var ADJ = { ko: ['졸린', '길 잃은', '수줍은', '배고픈', '느긋한', '반짝이는', '지각한', '호기심 많은', '산책 나온', '갓 태어난'], en: ['Sleepy', 'Lost', 'Shy', 'Hungry', 'Lazy', 'Sparkly', 'Late', 'Curious', 'Wandering', 'Newborn'] };
  var NOUN = { ko: ['혜성', '백색왜성', '소행성', '성운', '위성', '펄서', '유성', '망원경', '우주먼지', '외계인'], en: ['Comet', 'Dwarf', 'Asteroid', 'Nebula', 'Moon', 'Pulsar', 'Meteor', 'Telescope', 'Stardust', 'Alien'] };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var k = function () { return en() ? 'en' : 'ko'; };

  /* ---- 상태 ---- */
  var items = [], total = 0, online = true, shown = 12, sel = { i: 0, p: -1, k: '' }, filt = '', anim = {}, mine = {}, reported = {}, openR = {}, expR = {}, pending = 0, toks = {}, editing = null, myW = null;
  try { mine = JSON.parse(localStorage.getItem(MINE) || '{}') || {}; } catch (e) {}
  try { reported = JSON.parse(localStorage.getItem(REP) || '{}') || {}; } catch (e) {}
  try { toks = JSON.parse(localStorage.getItem(TOK) || '{}') || {}; } catch (e) {}
  function saveToks() { try { var ks = Object.keys(toks); if (ks.length > 300) ks.sort(function (a, b) { return a - b; }).slice(0, ks.length - 300).forEach(function (x) { delete toks[x]; }); localStorage.setItem(TOK, JSON.stringify(toks)); } catch (e) {} }
  function readWorld() { try { var o = JSON.parse(localStorage.getItem(MYP) || 'null'), w = o && o.w; if (w && typeof w === 'object' && typeof w.s === 'string' && isFinite(Number(w.a))) return w; } catch (e) {} return null; }
  myW = readWorld(); sel.av = myW ? 'planet' : 'shape';
  try { if (myW && localStorage.getItem(AVK) === 'shape') sel.av = 'shape'; } catch (e) {}
  var useP = function () { return sel.av === 'planet' && !!myW; };
  function localItems() { try { return JSON.parse(localStorage.getItem(LOCAL) || '[]') || []; } catch (e) { return []; } }
  var Q = new URLSearchParams(location.search), qp = parseInt(Q.get('p'), 10);
  if (qp >= 0 && qp < 8) sel.p = qp; else qp = -1;
  if (TAGS[Q.get('k')]) sel.k = Q.get('k');
  var WRITE = location.hash === '#write' || !!TAGS[Q.get('k')], pf = (qp >= 0 && !WRITE) ? qp : -1;   // ?p=N 만 오면 그 행성 글만 골라 보기

  /* ---- 하늘 ---- */
  var cv = $('gbSky'), cx = cv.getContext('2d'), W = cv.width, H = cv.height, reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var BG = []; (function () { var s = 7; function r() { s = (s * 16807) % 2147483647; return s / 2147483647; } for (var i = 0; i < 90; i++) BG.push({ x: Math.floor(r() * W), y: Math.floor(r() * (H - 14)), c: r() < .15 ? '#ff9ec4' : r() < .4 ? '#ffe9a8' : '#b6aeea', f: r() * 6.28, b: r() < .2 }); })();
  function pos(id) { var h = (id * 2654435761) >>> 0, h2 = ((id + 77) * 40503 * 2246822519) >>> 0; return { x: 5 + (h % (W - 17)), y: 4 + (h2 % (H - 30)) }; }
  function skyItems() { return items.slice(0, 70); }
  var now = function () { return (performance.now() - t0) / 1000; };
  function drawSky(t) {
    var bands = ['#07051a', '#0b0826', '#120c38', '#1c1250', '#2c1a66', '#4a2472', '#7a3572'];
    for (var y = 0; y < H; y++) { var f = y / H * (bands.length - 1), b = Math.floor(f), d = f - b; cx.fillStyle = bands[b]; cx.fillRect(0, y, W, 1); if (d > .5 && b < bands.length - 1) { cx.fillStyle = bands[b + 1]; for (var x = (y % 2); x < W; x += 2) cx.fillRect(x, y, 1, 1); } }
    BG.forEach(function (s) { var a = .45 + .4 * Math.sin(t * 1.3 + s.f); cx.globalAlpha = s.b ? a : a * .7; cx.fillStyle = s.c; cx.fillRect(s.x, s.y, 1, 1); }); cx.globalAlpha = 1;
    try { if (window.CosmicEvent && CosmicEvent.drawSky) { cx.save(); CosmicEvent.drawSky(cx, W, H, t); cx.restore(); } } catch (e) {}
    cx.fillStyle = '#0b0826'; for (var x2 = 0; x2 < W; x2++) { var hh = 5 + Math.round(3 * Math.sin(x2 / 23) + 2 * Math.sin(x2 / 9 + 1)); cx.fillRect(x2, H - hh, 1, hh); }
    cx.fillStyle = '#07051a'; for (var x3 = 0; x3 < W; x3++) { var h3 = 3 + Math.round(2 * Math.sin(x3 / 17 + 2)); cx.fillRect(x3, H - h3, 1, h3); }
    cx.fillStyle = '#07051a'; cx.fillRect(22, H - 12, 1, 5); cx.fillRect(21, H - 13, 3, 2); cx.fillRect(27, H - 11, 1, 4); cx.fillRect(26, H - 12, 3, 1); cx.fillRect(28, H - 14, 1, 2); cx.fillRect(29, H - 15, 2, 1);   // 사람과 망원경
    cx.fillStyle = '#ffd36e'; cx.fillRect(24, H - 9, 1, 1);
    skyItems().forEach(function (it) {
      var p = pos(it.id), tw = .62 + .38 * Math.sin(t * 1.7 + it.id), yy = p.y, xx = p.x, a = anim[it.id];
      if (a) {
        var q0 = Math.min(1, (t - a.t0) / (a.drop ? 1.8 : 2.6)), q = 1 - Math.pow(1 - q0, 2);
        if (q0 < 1) {
          if (a.drop) { xx = Math.round(p.x + (1 - q) * 30); yy = Math.round(p.y - (1 - q) * (p.y + 12)); }      // 위에서 떨어지는 별
          else { xx = Math.round(p.x + (1 - q) * 120 + Math.sin(q * 9) * 3); yy = Math.round(p.y - (1 - q) * 40 + Math.cos(q * 7) * 2); }
          cx.fillStyle = '#fff3d6'; for (var j = 1; j < 9; j++) { cx.globalAlpha = (1 - j / 9) * .8; cx.fillRect(xx + 3 + j * (a.drop ? 1 : 2), yy + 3 - j, 1, 1); } cx.globalAlpha = 1; tw = 1;
        } else { tw = 1; if (t - a.t0 > 6) delete anim[it.id]; }
      }
      if (mine[it.id] || (active && active.id === it.id)) { cx.globalAlpha = .28 + .12 * Math.sin(t * 3); cx.fillStyle = '#ffd36e'; cx.fillRect(xx - 2, yy + 3, 11, 1); cx.fillRect(xx + 3, yy - 2, 1, 11); cx.globalAlpha = 1; }
      var sp = it.w && typeof it.w === 'object' ? skySprite(it) : null;
      if (sp) { cx.globalAlpha = Math.max(.55, tw); cx.drawImage(sp, xx - 1, yy - 1); cx.globalAlpha = Math.max(0, (tw - .62) / .38); cx.fillStyle = '#fff3d6'; cx.fillRect(xx + 7, yy - 1, 1, 1); cx.fillRect(xx - 1, yy + 6, 1, 1); cx.globalAlpha = 1; }   // 내 행성(작게) + 반짝임
      else drawIcon(cx, it.i, xx, yy, tw);
    });
  }
  var t0 = performance.now(), last = 0, vis = true, active = null;
  function loop(n) { if (vis && n - last > 80) { last = n; drawSky((n - t0) / 1000); } requestAnimationFrame(loop); }
  if (reduce) drawSky(1); else requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', function () { vis = !document.hidden; });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { vis = e[0].isIntersecting && !document.hidden; }).observe(cv);

  var bubble = $('gbBubble');
  function showBubble(it) {
    active = it; if (!it) { bubble.hidden = true; if (reduce) drawSky(1); return; }
    var p = pos(it.id); bubble.textContent = '';
    var bm = Array.from(msg(it).replace(/\s+/g, ' ')); bubble.append(document.createTextNode(bm.length > 70 ? bm.slice(0, 70).join('') + '…' : bm.join(''))); var s = el('small', '', name(it) + (it.local ? '' : ' · #' + it.id)); bubble.append(s);
    bubble.hidden = false; var bw = cv.clientWidth, px = (p.x + 3.5) / W * bw, half = bubble.offsetWidth / 2, lx = Math.min(bw - half - 4, Math.max(half + 4, px)); bubble.style.left = lx + 'px'; bubble.style.setProperty('--ax', (px - lx) + 'px'); bubble.style.top = Math.max(30, p.y / H * 100) + '%'; if (reduce) drawSky(1);
  }
  cv.addEventListener('click', function (e) {
    var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H, best = null, bd = 9;
    skyItems().forEach(function (it) { var p = pos(it.id), d = Math.hypot(p.x + 3.5 - x, p.y + 3.5 - y); if (d < bd) { bd = d; best = it; } });
    showBubble(best && (!active || active.id !== best.id) ? best : null);
  });

  /* ---- 피드 ---- */
  var liked = {}; try { liked = JSON.parse(localStorage.getItem('cosmic-atlas-guestbook-liked') || '{}') || {}; } catch (e) {}
  function name(it) { return it.n || L('이름 없는 별', 'Unnamed star'); }
  function msg(it) { return typeof it.m === 'object' ? it.m[k()] : it.m; }
  function ago(t) {
    if (!t) return ''; var s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 60) return L('방금', 'now'); if (s < 3600) return Math.floor(s / 60) + L('분', 'm');
    if (s < 86400) return Math.floor(s / 3600) + L('시간', 'h'); if (s < 86400 * 30) return Math.floor(s / 86400) + L('일', 'd');
    var d = new Date(t); return d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate();
  }
  function evName(id) {
    try { var ls = window.CosmicEvent && CosmicEvent.list; ls = typeof ls === 'function' ? ls() : ls; var e = (ls || []).filter(function (x) { return x && x.id === id; })[0];
      if (e) { var n = (e.name && (e.name[k()] || e.name.ko)) || e[k()] || e['title_' + k()] || (e.title && (e.title[k()] || e.title)) || ''; if (typeof n === 'string' && n) return n; } } catch (er) {}
    return L('함께 보는 밤', 'Night together');
  }
  function like(it, btn) {
    if (liked[it.id] || it.local) return;
    window.caTrack && caTrack('gb_like', { id: it.id });
    liked[it.id] = 1; try { localStorage.setItem('cosmic-atlas-guestbook-liked', JSON.stringify(liked)); } catch (e) {}
    it.l = (it.l || 0) + 1; btn.setAttribute('aria-pressed', 'true'); btn.textContent = String(it.l); btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
    if (online) fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ like: it.id }) }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok && j.l) { it.l = j.l; btn.textContent = String(j.l); } }).catch(function () {});
  }
  function report(it, li) {
    if (reported[it.id] || it.local) return;
    reported[it.id] = 1; try { localStorage.setItem(REP, JSON.stringify(reported)); } catch (e) {}
    track('gb-report'); li.classList.add('reported');
    if (online) fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ report: it.id }) }).catch(function () {});
  }
  var menuOpen = null;
  function closeMenu() { if (menuOpen) { menuOpen.hidden = true; menuOpen.previousSibling.setAttribute('aria-expanded', 'false'); menuOpen = null; } }
  document.addEventListener('click', function (e) { if (menuOpen && !menuOpen.parentNode.contains(e.target)) closeMenu(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  function tagIcon(kk, cls) { var s = el('span', 'gb-ti ' + (cls || '')); s.append(sprite(TAGS[kk].px)); s.setAttribute('role', 'img'); s.setAttribute('aria-label', L(TAGS[kk].ko, TAGS[kk].en)); s.title = L(TAGS[kk].ko, TAGS[kk].en); return s; }
  function head(it, li) {
    var hd = el('div', 'gb-head'), b = el('b', '', name(it)); hd.append(b);
    if (it.a) { var au = el('span', 'gb-auth', 'COSMIC ATLAS'); au.setAttribute('title', L('작가', 'Author')); hd.removeChild(b); hd.append(au); }
    if (TAGS[it.k]) hd.append(tagIcon(it.k));
    if (it.ev) { var ev = el('span', 'gb-ev'); ev.append(sprite(SPR.meteor)); ev.setAttribute('role', 'img'); ev.setAttribute('aria-label', evName(it.ev)); ev.title = evName(it.ev); hd.append(ev); }
    if (it.t) hd.append(el('time', '', ago(it.t)));
    if (it.e) hd.append(el('span', 'gb-ed', L('수정됨', 'edited')));
    var sp = el('span', 'gb-sp'); hd.append(sp);
    if (it.pin) { var pn = el('span', 'gb-pin'); pn.append(sprite(SPR.pin)); pn.setAttribute('role', 'img'); pn.setAttribute('aria-label', L('고정', 'Pinned')); hd.append(pn); }
    var own = !it.local && !it.a && !!toks[it.id];
    if (!it.local && !it.a && (own || !mine[it.id])) {
      var wrap = el('span', 'gb-menu'), mb = el('button', 'gb-dots'), mn = el('div', 'gb-pop');
      mb.type = 'button'; mb.setAttribute('aria-label', L('더 보기', 'More')); mb.setAttribute('aria-expanded', 'false'); mb.append(el('i'), el('i'), el('i'));
      mn.hidden = true;
      if (own) {                                                                   // 내 글: 연필(수정) · 휴지통(삭제, 한 번 더 눌러 확인)
        var eb = el('button', 'gb-rep gb-edit'), db = el('button', 'gb-rep gb-del'), dt = 0;
        eb.type = db.type = 'button'; eb.append(sprite(SPR.pencil), el('span', '', L('수정', 'Edit'))); db.append(sprite(SPR.trash), el('span', '', L('삭제', 'Delete')));
        eb.addEventListener('click', function () { editing = { id: it.id, m: msg(it), k: it.k || '', focus: true }; renderList(); });
        db.addEventListener('click', function (e) { e.stopPropagation(); clearTimeout(dt);
          if (!db.classList.contains('sure')) { db.classList.add('sure'); db.lastChild.textContent = L('삭제 확인', 'Confirm'); dt = setTimeout(function () { db.classList.remove('sure'); db.lastChild.textContent = L('삭제', 'Delete'); }, 3500); return; }
          db.disabled = true; delPost(it, li, function () { db.disabled = false; db.classList.remove('sure'); db.lastChild.textContent = L('삭제', 'Delete'); shake(li); }); });
        mn.append(eb, db);
        mb.addEventListener('click', function (e) { e.stopPropagation(); var o = mn.hidden; closeMenu(); if (o) { mn.hidden = false; mb.setAttribute('aria-expanded', 'true'); menuOpen = mn; } });
        wrap.append(mb, mn); hd.append(wrap); return hd;
      }
      var rb = el('button', 'gb-rep'); rb.type = 'button'; rb.append(sprite(SPR.flag), el('span', '', reported[it.id] ? L('신고함', 'Reported') : L('신고', 'Report'))); rb.disabled = !!reported[it.id];
      rb.addEventListener('click', function () { report(it, li); rb.disabled = true; rb.lastChild.textContent = L('신고함', 'Reported'); setTimeout(closeMenu, 500); });
      mn.append(rb);
      mb.addEventListener('click', function (e) { e.stopPropagation(); var o = mn.hidden; closeMenu(); if (o) { mn.hidden = false; mb.setAttribute('aria-expanded', 'true'); menuOpen = mn; } });
      wrap.append(mb, mn); hd.append(wrap);
    }
    return hd;
  }
  function body(it) {
    var p = el('p', '', msg(it));
    if (Array.from(msg(it)).length > 220 || (msg(it).match(/\n/g) || []).length > 6) { p.classList.add('clamp'); p.tabIndex = 0; p.setAttribute('role', 'button'); p.setAttribute('aria-expanded', 'false'); var tg = function () { var o = p.classList.toggle('clamp'); p.setAttribute('aria-expanded', String(!o)); }; p.addEventListener('click', tg); p.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tg(); } }); }
    return p;
  }
  function avatar(it, small) {
    var isW = it.w && typeof it.w === 'object', link = isW && !it.local;
    var s = el(link ? 'a' : 'span', 'gb-av' + (small ? ' sm' : '') + (it.a ? ' au' : '') + (isW ? ' pl' : ''));
    if (isW) { s.append(worldCanvas(it.w, small ? 15 : 21));
      if (link) { s.href = '../make/?visit=' + it.id; var nm = it.w.nm || L('이름 없는 행성', 'Unnamed planet'); s.setAttribute('aria-label', nm + L(' 방문', ' · visit')); s.title = nm; s.addEventListener('click', function () { track('gb-visit'); }); } }
    else s.append(iconCanvas(it.i));
    if (it.k === 'ask') { var q = el('span', 'gb-q'); q.append(sprite(SPR.q)); s.append(q); }
    return s;
  }
  function likeBtn(it) { var lb = el('button', 'gb-like', String(it.l || 0)); lb.type = 'button'; lb.setAttribute('aria-pressed', String(!!liked[it.id])); lb.setAttribute('aria-label', L('별 주기', 'Give a star')); lb.addEventListener('click', function () { like(it, lb); }); return lb; }
  function worldChip(it) {
    var w = it.w; if (!w || typeof w !== 'object') return null;
    var s = el(it.local ? 'span' : 'a', 'gb-world'), c = worldCanvas(w, 24);
    if (!it.local) { s.href = '../make/?visit=' + it.id; s.addEventListener('click', function () { track('gb-visit'); }); }
    s.append(c, el('span', '', w.nm || L('이름 없는 행성', 'Unnamed planet')));
    try { var d = window.CosmicWorld && CosmicWorld.describe && CosmicWorld.describe(w, k()); if (d && d.line) s.title = d.line; } catch (e) {}
    return s;
  }

  function replyBox(it, li) {
    var f = el('form', 'gb-rbox'), ta = el('textarea'), tags = el('div', 'gb-rtags'), go = el('button', 'gb-rsend'), rk = '';
    f.noValidate = true; ta.rows = 1; ta.setAttribute('aria-label', L('답하기', 'Reply')); ta.placeholder = it.k === 'ask' ? L('답하기…', 'Answer…') : L('답글…', 'Reply…');
    tags.setAttribute('role', 'radiogroup'); tags.setAttribute('aria-label', L('꼬리표', 'Tag'));
    ['know', 'imagine'].forEach(function (kk) { var b = el('button', 'gb-chip k-' + kk); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.setAttribute('aria-label', L(TAGS[kk].ko, TAGS[kk].en)); b.title = L(TAGS[kk].ko, TAGS[kk].en); b.append(sprite(TAGS[kk].px));
      b.addEventListener('click', function () { rk = rk === kk ? '' : kk; tags.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-checked', String(x === b && rk === kk)); }); f.dataset.k = rk; if (rk) track('gb-tag', rk); }); tags.append(b); });
    go.type = 'submit'; go.setAttribute('aria-label', L('보내기', 'Send')); go.append(sprite(SPR.arrow));
    ta.addEventListener('input', function () { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 200) + 'px'; });
    ta.addEventListener('keydown', function (e) { if (fine && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit ? f.requestSubmit() : go.click(); } });
    var st = el('p', 'gb-status'); st.setAttribute('role', 'status');
    f.append(ta, tags, go, st);
    f.addEventListener('submit', function (e) { e.preventDefault(); var m = ta.value.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim(); if (!m) { ta.focus(); shake(f); return; }
      send(withW({ n: $('gbName').value.replace(/\s+/g, ' ').trim(), m: m, i: sel.i, p: -1, k: rk, r: it.id }), go, function (t) { st.textContent = t || ''; if (t) shake(f); }, function (nit) { ta.value = ''; openR[it.id] = it.k === 'ask'; expR[it.id] = true; it.rc = (it.rc || 0) + 1; track('gb-reply'); added(nit, true); }); });
    return f;
  }
  /* ---- 내 글 수정·삭제 ---- */
  function call(body) { return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j || {} }; }, function () { return { s: r.status, j: {} }; }); }); }
  function forget(id) { delete toks[id]; saveToks(); }
  function delPost(it, li, fail) {
    call({ del: it.id, tok: toks[it.id] }).then(function (r) {
      if (!(r.s === 200 && r.j.ok) && r.s !== 404 && r.s !== 403) return fail();
      forget(it.id); if (r.s === 403) { renderList(); return; }
      track('gb-delete'); if (editing && editing.id === it.id) editing = null; if (active && (active.id === it.id || active.r === it.id)) showBubble(null);
      var gone = function () { items = items.filter(function (x) { return x.id !== it.id && x.r !== it.id; }); renderList(); if (reduce) drawSky(1); };
      if (reduce) return gone(); li.classList.add('gone'); setTimeout(gone, 320);
    }).catch(fail);
  }
  function editBox(it) {
    var f = el('form', 'gb-ebox'), ta = el('textarea'), row = el('div', 'gb-erow'), tags = el('div', 'gb-rtags'), no = el('button', 'gb-ecancel'), go = el('button', 'gb-rsend'), st = el('p', 'gb-status');
    f.noValidate = true; f.dataset.k = editing.k; ta.value = editing.m; ta.rows = 2; ta.maxLength = 1000; ta.setAttribute('aria-label', L('글 수정', 'Edit post')); st.setAttribute('role', 'status');
    tags.setAttribute('role', 'radiogroup'); tags.setAttribute('aria-label', L('꼬리표', 'Tag'));
    (it.r ? ['know', 'imagine'] : TAGK).forEach(function (kk) { var b = el('button', 'gb-chip k-' + kk); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(editing.k === kk)); b.setAttribute('aria-label', L(TAGS[kk].ko, TAGS[kk].en)); b.title = L(TAGS[kk].ko, TAGS[kk].en); b.append(sprite(TAGS[kk].px));
      b.addEventListener('click', function () { editing.k = editing.k === kk ? '' : kk; f.dataset.k = editing.k; tags.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-checked', String(x === b && editing.k === kk)); }); }); tags.append(b); });
    no.type = 'button'; no.setAttribute('aria-label', L('취소', 'Cancel')); no.title = L('취소', 'Cancel'); no.append(sprite(SPR.x, { k: '#b6aeea' }));
    go.type = 'submit'; go.setAttribute('aria-label', L('저장', 'Save')); go.title = L('저장', 'Save'); go.append(sprite(SPR.check));
    var size = function () { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 320) + 'px'; };
    ta.addEventListener('input', function () { editing.m = ta.value; size(); st.textContent = ''; });
    ta.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); no.click(); } else if (fine && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit ? f.requestSubmit() : go.click(); } });
    no.addEventListener('click', function () { editing = null; renderList(); });
    f.addEventListener('submit', function (e) { e.preventDefault();
      var m = ta.value.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim(); if (!m) { ta.focus(); shake(f); return; }
      var bad = function (t) { go.disabled = false; st.textContent = t; shake(f); };
      go.disabled = true;
      call({ edit: it.id, tok: toks[it.id], m: m, k: editing ? editing.k : '' }).then(function (r) {
        if (r.s === 200 && r.j.ok && r.j.item) { it.m = r.j.item.m; it.k = r.j.item.k || ''; if (r.j.item.e) it.e = 1; editing = null; if (!r.j.same) track('gb-edit'); renderList(); if (active && active.id === it.id) showBubble(it); return; }
        if (r.s === 403 || r.s === 404) { forget(it.id); return bad(L('수정할 수 없는 글입니다.', 'This post cannot be edited.')); }
        bad(ERR(r) || L('다시 시도.', 'Try again.'));
      }).catch(function () { bad(L('연결 실패. 다시 시도.', 'Connection failed. Try again.')); });
    });
    row.append(tags, el('span', 'gb-sp'), no, go); f.append(ta, row, st);
    f._size = size; return f;
  }
  function card(it, reply) {
    var li = el('li', 'gb-item' + (TAGS[it.k] ? ' k-' + it.k : '') + (reply ? ' reply' : '') + (it.a ? ' author' : '') + (it.pin ? ' pinned' : '') + (anim[it.id] && anim[it.id].card ? ' new' : '') + (reported[it.id] ? ' reported' : ''));
    li.dataset.id = it.id;
    var ed = editing && editing.id === it.id && !!toks[it.id];
    var d = el('div', 'gb-body'); d.append(head(it, li), ed ? editBox(it) : body(it)); if (ed) li.classList.add('editing');
    var ft = el('div', 'gb-foot');
    if (it.p >= 0 && STAGES[it.p]) { var tg = el('span', 'gb-tag'), tc = document.createElement('canvas'); tc.className = 'px'; tc.setAttribute('aria-hidden', 'true'); try { window.CosmicPlanets.thumb(tc, STAGES[it.p].id, 26); } catch (e) {} tg.append(tc, el('span', '', STAGES[it.p].planet)); ft.append(tg); }
    var wc = reply ? null : worldChip(it); if (wc) ft.append(wc);
    ft.append(el('span', 'gb-sp'));
    if (!reply && !it.local) {
      var rb = el('button', 'gb-rbtn' + (it.k === 'ask' ? ' ask' : '')); rb.type = 'button'; rb.setAttribute('aria-label', L('답하기', 'Reply')); rb.setAttribute('aria-expanded', String(!!openR[it.id] || it.k === 'ask')); rb.append(sprite(SPR.bubble), el('span', '', String(it.rc || 0)));
      rb.addEventListener('click', function () { if (it.k === 'ask') { var t = li.querySelector('.gb-rbox textarea'); if (t) t.focus(); return; } openR[it.id] = !openR[it.id]; renderList(); if (openR[it.id]) { var t2 = document.querySelector('.gb-item[data-id="' + it.id + '"] .gb-rbox textarea'); if (t2) t2.focus(); } });
      ft.append(rb);
    }
    if (reply) { if (!it.local) { var hd = d.firstChild, mn = hd.querySelector('.gb-menu'); hd.insertBefore(likeBtn(it), mn); } if (ft.children.length > 1) d.append(ft); }
    else { if (!it.local) ft.append(likeBtn(it)); d.append(ft); }
    if (!reply) {
      var reps = repliesOf(it.id);
      if (reps.length) {
        var ul = el('ul', 'gb-replies'), lim = expR[it.id] ? reps.length : Math.min(3, reps.length);
        reps.slice(0, lim).forEach(function (r) { ul.append(card(r, true)); });
        d.append(ul);
        if (reps.length > lim) { var mo = el('button', 'gb-rmore'); mo.type = 'button'; mo.setAttribute('aria-label', L('답글 더 보기', 'More replies')); mo.append(sprite(SPR.bubble), el('span', '', '+' + (reps.length - lim))); mo.addEventListener('click', function () { expR[it.id] = true; renderList(); }); d.append(mo); }
      }
      if (!it.local && (it.k === 'ask' || openR[it.id])) d.append(replyBox(it, li));
    }
    li.append(avatar(it, reply), d);
    return li;
  }
  var byId = {}, repMap = {};
  function index() {
    byId = {}; repMap = {}; items.forEach(function (it) { byId[it.id] = it; });
    items.forEach(function (it) { if (it.r && byId[it.r]) (repMap[it.r] = repMap[it.r] || []).push(it); });
    for (var id in repMap) repMap[id].sort(function (a, b) { return a.id - b.id; });
  }
  function repliesOf(id) { return repMap[id] || []; }
  function tops() { return items.filter(function (it) { return !it.r || !byId[it.r]; }); }
  function inP(it) { return pf < 0 || it.p === pf; }
  function renderFilter() {
    var box = $('gbFilter'), all = tops().filter(inP), cnt = { '': all.length }; TAGK.forEach(function (kk) { cnt[kk] = all.filter(function (it) { return it.k === kk; }).length; });
    box.textContent = '';
    if (pf >= 0 && STAGES[pf]) { var pb = el('button', 'gb-pf'); pb.type = 'button'; pb.setAttribute('aria-pressed', 'true'); pb.setAttribute('aria-label', STAGES[pf].planet + ' · ' + L('전체 보기', 'Show all')); pb.title = pb.getAttribute('aria-label'); var pc = document.createElement('canvas'); pc.className = 'px'; pc.setAttribute('aria-hidden', 'true'); try { window.CosmicPlanets.thumb(pc, STAGES[pf].id, 26); } catch (e) {} pb.append(pc, sprite(['k...k', '.k.k.', '..k..', '.k.k.', 'k...k'], { k: '#ffd36e' }));
      pb.addEventListener('click', function () { pf = -1; shown = 12; track('gb-filter', 'planet-off'); renderList(); }); box.append(pb); }
    [''].concat(TAGK).forEach(function (kk) {
      var b = el('button', 'gb-ft' + (kk ? ' k-' + kk : '')); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(filt === kk));
      b.setAttribute('aria-label', kk ? L(TAGS[kk].ko, TAGS[kk].en) : L('전체', 'All')); b.title = b.getAttribute('aria-label');
      b.append(sprite(kk ? TAGS[kk].px : SPR.all), el('span', '', String(cnt[kk])));
      b.addEventListener('click', function () { if (filt === kk) return; filt = kk; shown = 12; track('gb-filter', kk || 'all'); renderList(); });
      box.append(b);
    });
    box.hidden = !all.length && pf < 0;
  }
  function renderList() {
    index(); closeMenu();
    var ul = $('gbList'); ul.textContent = '';
    var list = tops().filter(function (it) { return inP(it) && (!filt || it.k === filt); });
    var pins = list.filter(function (it) { return it.pin; }), rest = list.filter(function (it) { return !it.pin; });
    list = pins.concat(rest);
    list.slice(0, shown).forEach(function (it) { ul.append(card(it, false)); });
    $('gbMore').hidden = list.length <= shown;
    $('gbCount').textContent = items.length ? String(Math.max(total, items.length)) : '';
    renderFilter();
    $('gbForm').classList.toggle('empty', !tops().length);
    var ef = ul.querySelector('.gb-ebox'); if (ef) { ef._size(); if (editing && editing.focus) { editing.focus = false; var et = ef.querySelector('textarea'); try { et.focus({ preventScroll: true }); } catch (e) { et.focus(); } et.setSelectionRange(et.value.length, et.value.length); ef.scrollIntoView({ block: 'nearest' }); } }
    else if (editing && !byId[editing.id]) editing = null;
  }
  $('gbMore').addEventListener('click', function () { shown += 12; renderList(); });

  /* ---- 글쓰기 ---- */
  function buildPickers() {
    var av = $('gbAvatar'), pl = useP(); av.textContent = ''; av.classList.toggle('pl', pl); av.append(pl ? worldCanvas(myW, 20) : iconCanvas(sel.i));
    av.setAttribute('aria-label', L('아바타 바꾸기', 'Change avatar'));
    var box = $('gbIcons'); box.textContent = '';
    var shut = function () { box.hidden = true; av.setAttribute('aria-expanded', 'false'); };
    if (myW) {                                                                     // 첫 칸: 내 행성(있으면) / 내 행성 만들기(없으면)
      var mp = el('button', 'gb-ic gb-icp'), mn = myW.nm || L('내 행성', 'My planet'); mp.type = 'button'; mp.setAttribute('role', 'radio'); mp.setAttribute('aria-checked', String(pl)); mp.setAttribute('aria-label', L('내 행성', 'My planet') + ' · ' + mn); mp.title = L('내 행성', 'My planet');
      mp.append(worldCanvas(myW, 20), el('span', '', mn));
      mp.addEventListener('click', function () { sel.av = 'planet'; try { localStorage.setItem(AVK, 'planet'); } catch (e) {} track('gb-avatar', 'planet'); nameFromWorld(); shut(); buildPickers(); });
      box.append(mp);
    } else {
      var mk = el('a', 'gb-ic gb-icp mk'); mk.href = '../make/'; mk.setAttribute('aria-label', L('내 행성 만들기', 'Make my planet')); mk.title = L('내 행성 만들기', 'Make my planet');
      mk.append(sprite(SPR.make), el('span', '', L('내 행성', 'My planet')), sprite(SPR.plus)); box.append(mk);
    }
    var prog = {}; try { prog = (window.cosmicProgress && window.cosmicProgress()) || {}; } catch (e) {}
    ICONS.forEach(function (ic, i) {
      var need = i >= 6 ? 'green-star' : i >= 4 ? 'sand-sky' : null, locked = need && !(prog[need] && prog[need].cleared);
      var b = document.createElement(locked ? 'a' : 'button'); b.className = 'gb-ic' + (locked ? ' locked' : ''); b.append(iconCanvas(i));
      if (locked) { b.href = '../play/' + need + '/index.html'; b.setAttribute('aria-label', ic[k()] + L(' · 게임 클리어 시 해제', ' · unlocks on game clear')); b.title = L('게임 클리어 시 해제', 'Unlocks on game clear'); var st = STAGES.filter(function (x) { return x.dir === need; })[0], tc = document.createElement('canvas'); tc.className = 'px gb-lock'; tc.setAttribute('aria-hidden', 'true'); try { window.CosmicPlanets.thumb(tc, st.id, 26); } catch (e) {} b.append(tc); }
      else { b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(!pl && sel.i === i)); b.setAttribute('aria-label', ic[k()]); b.title = ic[k()]; b.addEventListener('click', function () { sel.i = i; sel.av = 'shape'; if (myW) { try { localStorage.setItem(AVK, 'shape'); } catch (e) {} } track('gb-avatar', 'shape'); shut(); buildPickers(); }); }
      box.append(b);
    });
    var tg = $('gbTags'); tg.textContent = '';
    TAGK.forEach(function (kk) { var b = el('button', 'gb-chip k-' + kk); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(sel.k === kk)); b.setAttribute('aria-label', L(TAGS[kk].ko, TAGS[kk].en)); b.title = L(TAGS[kk].ko, TAGS[kk].en); b.append(sprite(TAGS[kk].px), el('span', 'gb-chip-t', L(TAGS[kk].ko, TAGS[kk].en)));
      b.addEventListener('click', function () { sel.k = sel.k === kk ? '' : kk; if (sel.k) track('gb-tag', sel.k); buildPickers(); }); tg.append(b); });
    $('gbForm').dataset.k = sel.k;
    var fv = $('gbFavs'); fv.textContent = '';
    STAGES.forEach(function (st, i) { var b = el('button', 'gb-fav'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(sel.p === i)); b.setAttribute('aria-label', st.planet); b.title = st.planet; var c = document.createElement('canvas'); c.className = 'px'; c.setAttribute('aria-hidden', 'true'); try { window.CosmicPlanets.thumb(c, st.id, 26); } catch (e) {} b.append(c); b.addEventListener('click', function () { sel.p = sel.p === i ? -1 : i; buildPickers(); }); fv.append(b); });
    $('gbMsg').placeholder = sel.k ? L(TAGS[sel.k].ph[0], TAGS[sel.k].ph[1]) : L('메시지…', 'Message…'); $('gbName').placeholder = L('이름', 'Name');
    if (!$('gbDice').firstChild) $('gbDice').append(sprite(SPR.dice));
    if (!$('gbSend').firstChild) $('gbSend').append(sprite(SPR.arrow));
    if (!$('gbMake').firstChild) $('gbMake').append(sprite(SPR.make));
    $('gbMake').title = myW ? L('내 행성', 'My planet') : L('내 행성 만들기', 'Make my planet'); $('gbMake').setAttribute('aria-label', $('gbMake').title);
  }
  $('gbAvatar').addEventListener('click', function () { var box = $('gbIcons'); box.hidden = !box.hidden; this.setAttribute('aria-expanded', String(!box.hidden)); });
  // 내 행성이 아바타면 이름 칸 기본값 = 행성 이름(비어 있을 때만)
  function nameFromWorld() { var n = $('gbName'); if (useP() && myW.nm && !n.value.trim()) n.value = Array.from(String(myW.nm)).slice(0, 16).join(''); }
  function withW(b) { if (useP()) b.w = myW; return b; }
  window.addEventListener('pageshow', function () { var w = readWorld(); if (JSON.stringify(w) === JSON.stringify(myW)) return; var had = !!myW; myW = w; if (!w) sel.av = 'shape'; else if (!had) sel.av = 'planet'; nameFromWorld(); buildPickers(); });
  function count() { var t = $('gbMsg'); t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 320) + 'px'; }
  $('gbMsg').addEventListener('input', function () { count(); status(''); });
  var fine = window.matchMedia && matchMedia('(pointer:fine)').matches;
  $('gbMsg').addEventListener('keydown', function (e) { if (fine && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('gbForm').requestSubmit ? $('gbForm').requestSubmit() : $('gbSend').click(); } });
  $('gbDice').addEventListener('click', function () { var a = pick(ADJ[k()]), n = pick(NOUN[k()]); $('gbName').value = Array.from(a + ' ' + n).slice(0, 16).join('').trim(); });
  function status(t) { $('gbStatus').textContent = t || ''; }
  function shake(f) { f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); }

  function added(it, isReply) {
    window.caTrack && caTrack('gb_post', { len: Array.from(msg(it)).length, shape: it.i, planet: it.p, k: it.k || '', r: it.r ? 1 : 0, local: it.local ? 1 : 0 });
    items.unshift(it); if (!it.local) total = Math.max(total, it.id); mine[it.id] = 1; try { localStorage.setItem(MINE, JSON.stringify(mine)); } catch (e) {}
    anim[it.id] = { t0: now(), drop: !!isReply, card: true }; if (!isReply) { shown = Math.max(shown, 12); if (filt && filt !== it.k) filt = ''; if (pf >= 0 && pf !== it.p) pf = -1; }
    renderList(); if (reduce) drawSky(1);
    if (!it.local) { try { var F = window.CosmicFun; if (F) { F.addDust && F.addDust(2, 'gb-post'); if (F.unlock && !(F.has && F.has('first-post'))) F.unlock('first-post'); } } catch (e) {} }
    setTimeout(function () { if (anim[it.id]) anim[it.id].card = false; }, 900);
    if (isReply) return;
    $('gbMsg').value = ''; count(); status('');
    cv.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' }); setTimeout(function () { showBubble(it); }, reduce ? 0 : 2800);
  }
  var ERR = function (r) {
    if (r.s === 429) return r.j.error === 'daily' ? L('하루 게시 한도 도달.', 'Daily post limit reached.') : L('30초 후 다시 시도.', 'Retry in 30 seconds.');
    if (r.s === 400) return r.j.error === 'blocked' ? L('링크와 비속어는 게시되지 않습니다.', 'Links and profanity are not posted.') : r.j.error === 'noparent' ? L('삭제된 글입니다.', 'This post was deleted.') : L('다시 시도.', 'Try again.');
    return null;
  };
  // 보내기(글·답글 공용): ok(item) 또는 bad(문구)
  function send(body, btn, bad, ok) {
    btn.disabled = true;
    var localSave = function () { var a = localItems(), it = { id: 900000 + a.length + 1, n: body.n, m: body.m, i: body.i, p: body.p, k: body.k || '', r: body.r || 0, w: body.w || null, t: Date.now(), local: true, l: 0, rc: 0 }; a.unshift(it); try { localStorage.setItem(LOCAL, JSON.stringify(a.slice(0, 50))); } catch (er) {} ok(it); };
    if (!online) { btn.disabled = false; return localSave(); }
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }, function () { return { s: r.status, j: {} }; }); })
      .then(function (r) {
        btn.disabled = false;
        if (r.s === 200 && r.j.ok && r.j.item) { if (r.j.tok) { toks[r.j.item.id] = r.j.tok; saveToks(); } bad(''); return ok(r.j.item); }
        if (r.s === 200 && r.j.ok) return;
        var t = ERR(r); if (t) return bad(t);
        online = false; localSave();
      })
      .catch(function () { btn.disabled = false; online = false; localSave(); });
  }
  $('gbForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var m = $('gbMsg').value.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim(), n = $('gbName').value.replace(/\s+/g, ' ').trim();
    if (!m) { shake($('gbForm')); $('gbMsg').focus(); return; }
    send(withW({ n: n, m: m, i: sel.i, p: sel.p, k: sel.k, hp: $('gbForm').elements.hp.value }), $('gbSend'), function (t) { status(t); if (t) shake($('gbForm')); }, function (it) { added(it, false); });
  });

  var focusDone = false;
  function focusId() {      // ?id=<글 번호> 로 들어오면 그 글로 이동해 잠깐 빛낸다
    if (focusDone) return; focusDone = true;
    var tid = parseInt(Q.get('id'), 10); if (!(tid > 0)) return;
    var top = items.filter(function (x) { return x.id === tid; })[0]; if (!top) return;
    var target = top.r || tid; if (top.r) openR[top.r] = true;
    shown = Math.max(shown, items.length); renderList();
    setTimeout(function () {
      var li = document.querySelector('#gbList [data-id="' + tid + '"]') || document.querySelector('#gbList [data-id="' + target + '"]');
      if (!li) return; li.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); li.classList.add('gb-focus');
      setTimeout(function () { li.classList.remove('gb-focus'); }, 2600);
    }, 80);
  }
  /* ---- 불러오기 · 새 글 알림 ---- */
  function load(then) {
    return fetch(API, { headers: { Accept: 'application/json' } }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) { if (!j.ok) throw 0; online = true; var old = {}; items.forEach(function (x) { old[x.id] = 1; }); var first = !items.length || !then; items = j.items || []; total = j.total || items.length; if (then) then(items.filter(function (x) { return !old[x.id] && !mine[x.id]; }), first); else { renderList(); focusId(); } if (reduce) drawSky(1); })
      .catch(function () { if (then) return; online = false; items = localItems(); total = items.length; renderList(); if (reduce) drawSky(1); });
  }
  var pill = $('gbPill');
  function showPill() {
    pill.textContent = ''; pill.append(sprite(SPR.arrow), el('span', '', L('새 글 ', 'New ') + pending));
    pill.setAttribute('aria-label', L('새 글 ', 'New posts ') + pending); pill.hidden = !pending;
  }
  pill.addEventListener('click', function () { track('gb-newpill', String(pending)); pending = 0; showPill(); filt = ''; pf = -1; renderList(); $('gbFeed').scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' }); });
  function poll() {
    if (!online || document.hidden) return;
    fetch(API + '?c=1', { headers: { Accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.ok || !(j.total > total)) return;
      load(function (fresh) { if (!fresh.length) return; var t = now(); fresh.slice(0, 8).forEach(function (x, i) { anim[x.id] = { t0: t + i * .5, drop: true }; }); pending += fresh.length; showPill(); });
    }).catch(function () {});
  }
  setInterval(poll, 45000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });

  var lastLang = null;
  function relang() { if (lastLang === k()) return; lastLang = k(); buildPickers(); renderList(); if (pending) showPill(); if (active) showBubble(active); document.title = L('방명록 — COSMIC ATLAS', 'Guestbook — COSMIC ATLAS'); }
  window.addEventListener('cosmic:lang', relang);
  new MutationObserver(relang).observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] });
  lastLang = k(); nameFromWorld(); buildPickers(); count(); renderList(); load();
  // ?p=<0..7>#write · ?k=ask → 그 행성·꼬리표가 골라진 채 입력칸에 초점
  if (pf >= 0) setTimeout(function () { $('gbFeed').scrollIntoView({ block: 'start' }); }, 300);
  else if (WRITE) setTimeout(function () { var f = $('gbForm'); f.scrollIntoView({ block: 'center' }); try { $('gbMsg').focus({ preventScroll: true }); } catch (e) { $('gbMsg').focus(); } var fv = $('gbFavs').querySelector('[aria-checked="true"]'); if (fv) fv.scrollIntoView({ block: 'nearest', inline: 'center' }); }, 60);
  window.__gbPoll = poll;   // 시험용
})();
