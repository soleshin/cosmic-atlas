/* COSMIC ATLAS 방명록: 한마디 남기면 하늘에 별 하나.
   저장은 /api/guestbook (Vercel Function + Redis). 연결이 안 되면 이 기기에만 저장한다. */
(function () {
  'use strict';
  var API = '/api/guestbook', LOCAL = 'cosmic-atlas-guestbook-local', MINE = 'cosmic-atlas-guestbook-mine';
  var $ = function (id) { return document.getElementById(id); };
  var en = function () { return document.documentElement.getAttribute('data-lang') === 'en'; };
  var L = function (ko, e) { return en() ? e : ko; };
  var STAGES = window.COSMIC_STAGES || [];

  /* ---- 7×7 픽셀 모양 8가지 ---- */
  var PAL = { y: '#ffd36e', o: '#ff8a4c', w: '#fff3d6', p: '#ff9ec4', l: '#b6aeea', v: '#8a7fd6', g: '#c8e87a', t: '#7fe0d0', k: '#07051a', r: '#ff6b6b' };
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
  function drawIcon(ctx, i, x, y, dim) {
    var g = ICONS[i % ICONS.length].px;
    for (var r = 0; r < 7; r++) for (var c = 0; c < 7; c++) { var ch = g[r][c]; if (ch === '.') continue; ctx.fillStyle = PAL[ch]; if (dim && ch !== 'w') ctx.globalAlpha = dim; ctx.fillRect(x + c, y + r, 1, 1); ctx.globalAlpha = 1; }
  }
  function sprite(rows, pal) { var c = document.createElement('canvas'); c.width = c.height = rows.length; c.className = 'px'; c.setAttribute('aria-hidden', 'true'); var x = c.getContext('2d'); rows.forEach(function (r, y) { for (var i = 0; i < r.length; i++) if (r[i] !== '.') { x.fillStyle = pal[r[i]]; x.fillRect(i, y, 1, 1); } }); return c; }
  var DICE = ['.lllll.', 'lwwwwwl', 'lwkwkwl', 'lwwwwwl', 'lwkwkwl', 'lwwwwwl', '.lllll.'], ARROW = ['...k...', '..kkk..', '.kkkkk.', 'kkkkkkk', '..kkk..', '..kkk..', '..kkk..'];
  function iconCanvas(i) { var c = document.createElement('canvas'); c.width = c.height = 7; c.className = 'px'; c.setAttribute('aria-hidden', 'true'); drawIcon(c.getContext('2d'), i, 0, 0); return c; }

  /* ---- 이름 뽑기 · 말 걸기 ---- */
  var ADJ = { ko: ['졸린', '길 잃은', '수줍은', '배고픈', '느긋한', '반짝이는', '지각한', '호기심 많은', '산책 나온', '갓 태어난'], en: ['Sleepy', 'Lost', 'Shy', 'Hungry', 'Lazy', 'Sparkly', 'Late', 'Curious', 'Wandering', 'Newborn'] };
  var NOUN = { ko: ['혜성', '백색왜성', '소행성', '성운', '위성', '펄서', '유성', '망원경', '우주먼지', '외계인'], en: ['Comet', 'Dwarf', 'Asteroid', 'Nebula', 'Moon', 'Pulsar', 'Meteor', 'Telescope', 'Stardust', 'Alien'] };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var k = function () { return en() ? 'en' : 'ko'; };

  /* ---- 상태 ---- */
  var items = [], total = 0, online = true, shown = 12, sel = { i: 0, p: -1 }, fresh = null, mine = {};
  try { mine = JSON.parse(localStorage.getItem(MINE) || '{}') || {}; } catch (e) {}
  function localItems() { try { return JSON.parse(localStorage.getItem(LOCAL) || '[]') || []; } catch (e) { return []; } }

  /* ---- 하늘 ---- */
  var cv = $('gbSky'), cx = cv.getContext('2d'), W = cv.width, H = cv.height, reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var BG = []; (function () { var s = 7; function r() { s = (s * 16807) % 2147483647; return s / 2147483647; } for (var i = 0; i < 90; i++) BG.push({ x: Math.floor(r() * W), y: Math.floor(r() * (H - 14)), c: r() < .15 ? '#ff9ec4' : r() < .4 ? '#ffe9a8' : '#b6aeea', f: r() * 6.28, b: r() < .2 }); })();
  function pos(id) { var h = (id * 2654435761) >>> 0, h2 = ((id + 77) * 40503 * 2246822519) >>> 0; return { x: 5 + (h % (W - 17)), y: 4 + (h2 % (H - 30)) }; }
  function skyItems() { return items.filter(function (it) { return !it.host; }).slice(0, 70); }
  function drawSky(t) {
    var bands = ['#07051a', '#0b0826', '#120c38', '#1c1250', '#2c1a66', '#4a2472', '#7a3572'];
    for (var y = 0; y < H; y++) { var f = y / H * (bands.length - 1), b = Math.floor(f), d = f - b; cx.fillStyle = bands[b]; cx.fillRect(0, y, W, 1); if (d > .5 && b < bands.length - 1) { cx.fillStyle = bands[b + 1]; for (var x = (y % 2); x < W; x += 2) cx.fillRect(x, y, 1, 1); } }
    BG.forEach(function (s) { var a = .45 + .4 * Math.sin(t * 1.3 + s.f); cx.globalAlpha = s.b ? a : a * .7; cx.fillStyle = s.c; cx.fillRect(s.x, s.y, 1, 1); }); cx.globalAlpha = 1;
    cx.fillStyle = '#0b0826'; for (var x2 = 0; x2 < W; x2++) { var hh = 5 + Math.round(3 * Math.sin(x2 / 23) + 2 * Math.sin(x2 / 9 + 1)); cx.fillRect(x2, H - hh, 1, hh); }
    cx.fillStyle = '#07051a'; for (var x3 = 0; x3 < W; x3++) { var h3 = 3 + Math.round(2 * Math.sin(x3 / 17 + 2)); cx.fillRect(x3, H - h3, 1, h3); }
    cx.fillStyle = '#07051a'; cx.fillRect(22, H - 12, 1, 5); cx.fillRect(21, H - 13, 3, 2); cx.fillRect(27, H - 11, 1, 4); cx.fillRect(26, H - 12, 3, 1); cx.fillRect(28, H - 14, 1, 2); cx.fillRect(29, H - 15, 2, 1);   // 사람과 망원경
    cx.fillStyle = '#ffd36e'; cx.fillRect(24, H - 9, 1, 1);
    skyItems().forEach(function (it) {
      var p = pos(it.id), tw = .62 + .38 * Math.sin(t * 1.7 + it.id), yy = p.y, xx = p.x;
      if (fresh && fresh.id === it.id) { var q0 = Math.min(1, (t - fresh.t0) / 2.6), q = 1 - Math.pow(1 - q0, 2); if (q0 < 1) { xx = Math.round(p.x + (1 - q) * 120 + Math.sin(q * 9) * 3); yy = Math.round(p.y - (1 - q) * 40 + Math.cos(q * 7) * 2); cx.fillStyle = '#fff3d6'; for (var j = 1; j < 9; j++) { cx.globalAlpha = (1 - j / 9) * .8; cx.fillRect(xx + 3 + j * 2, yy + 3 - j, 1, 1); } cx.globalAlpha = 1; tw = 1; } else { tw = 1; if (t - fresh.t0 > 6) fresh = null; } }
      if (mine[it.id] || (active && active.id === it.id)) { cx.globalAlpha = .28 + .12 * Math.sin(t * 3); cx.fillStyle = '#ffd36e'; cx.fillRect(xx - 2, yy + 3, 11, 1); cx.fillRect(xx + 3, yy - 2, 1, 11); cx.globalAlpha = 1; }
      drawIcon(cx, it.i, xx, yy, tw);
    });
  }
  var t0 = performance.now(), last = 0, vis = true, active = null;
  function loop(now) { if (vis && now - last > 80) { last = now; drawSky((now - t0) / 1000); } requestAnimationFrame(loop); }
  if (reduce) drawSky(1); else requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', function () { vis = !document.hidden; });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { vis = e[0].isIntersecting && !document.hidden; }).observe(cv);

  var bubble = $('gbBubble');
  function showBubble(it) {
    active = it; if (!it) { bubble.hidden = true; if (reduce) drawSky(1); return; }
    var p = pos(it.id); bubble.textContent = '';
    var bm = Array.from(msg(it).replace(/\s+/g, ' ')); bubble.append(document.createTextNode(bm.length > 70 ? bm.slice(0, 70).join('') + '…' : bm.join(''))); var s = document.createElement('small'); s.textContent = name(it) + (it.local ? '' : ' · #' + it.id); bubble.append(s);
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
  function like(it, btn) {
    if (liked[it.id] || it.local || it.host) return;
    window.caTrack&&caTrack('gb_like',{id:it.id});
    liked[it.id] = 1; try { localStorage.setItem('cosmic-atlas-guestbook-liked', JSON.stringify(liked)); } catch (e) {}
    it.l = (it.l || 0) + 1; btn.setAttribute('aria-pressed', 'true'); btn.textContent = String(it.l); btn.classList.add('pop');
    if (online) fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ like: it.id }) }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.ok && j.l) { it.l = j.l; btn.textContent = String(j.l); } }).catch(function () {});
  }
  function renderList() {
    var ul = $('gbList'); ul.textContent = '';
    var all = items.slice();
    all.slice(0, shown).forEach(function (it) {
      var li = document.createElement('li'); li.className = 'gb-item' + (it.host ? ' host' : '') + (fresh && fresh.id === it.id ? ' new' : '');
      var d = document.createElement('div'), hd = document.createElement('div'), b = document.createElement('b'), p = document.createElement('p');
      hd.className = 'gb-head'; b.textContent = name(it); hd.append(b);
      if (it.t) { var tm = document.createElement('time'); tm.textContent = ago(it.t); hd.append(tm); }
      p.textContent = msg(it); d.append(hd, p);
      if (Array.from(msg(it)).length > 220 || (msg(it).match(/\n/g) || []).length > 6) { p.classList.add('clamp'); p.tabIndex = 0; p.setAttribute('role', 'button'); p.setAttribute('aria-expanded', 'false'); p.addEventListener('click', function () { var o = p.classList.toggle('clamp'); p.setAttribute('aria-expanded', String(!o)); }); }
      if (!it.host) {
        var ft = document.createElement('div'); ft.className = 'gb-foot';
        if (it.p >= 0 && STAGES[it.p]) { var tg = document.createElement('span'); tg.className = 'gb-tag'; var tc = document.createElement('canvas'); tc.className = 'px'; tc.setAttribute('aria-hidden', 'true'); try { window.CosmicPlanets.thumb(tc, STAGES[it.p].id, 26); } catch (e) {} var ts = document.createElement('span'); ts.textContent = STAGES[it.p].planet; tg.append(tc, ts); ft.append(tg); }
        if (!it.local) { var lb = document.createElement('button'); lb.type = 'button'; lb.className = 'gb-like'; lb.setAttribute('aria-pressed', String(!!liked[it.id])); lb.setAttribute('aria-label', L('별 주기', 'Give a star')); lb.textContent = String(it.l || 0); lb.addEventListener('click', function () { like(it, lb); }); ft.append(lb); }
        d.append(ft);
      }
      li.append(iconCanvas(it.i), d); ul.append(li);
    });
    $('gbMore').hidden = all.length <= shown;
    $('gbCount').textContent = items.length ? String(Math.max(total, items.length)) : '';
  }
  $('gbMore').addEventListener('click', function () { shown += 12; renderList(); });

  /* ---- 글쓰기 ---- */
  function buildPickers() {
    var av = $('gbAvatar'); av.textContent = ''; av.append(iconCanvas(sel.i));
    var box = $('gbIcons'); box.textContent = '';
    var prog = {}; try { prog = (window.cosmicProgress && window.cosmicProgress()) || {}; } catch (e) {}
    ICONS.forEach(function (ic, i) {
      var need = i >= 6 ? 'green-star' : i >= 4 ? 'sand-sky' : null, locked = need && !(prog[need] && prog[need].cleared);
      var b = document.createElement(locked ? 'a' : 'button'); b.className = 'gb-ic' + (locked ? ' locked' : ''); b.append(iconCanvas(i));
      if (locked) { b.href = '../play/' + need + '/index.html'; b.setAttribute('aria-label', ic[k()] + L(' · 게임을 깨면 열려요', ' · clear the game to unlock')); b.title = L('게임을 깨면 열려요', 'Clear the game to unlock'); var st = STAGES.filter(function (x) { return x.dir === need; })[0], tc = document.createElement('canvas'); tc.className = 'px gb-lock'; tc.setAttribute('aria-hidden', 'true'); try { window.CosmicPlanets.thumb(tc, st.id, 26); } catch (e) {} b.append(tc); }
      else { b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(sel.i === i)); b.setAttribute('aria-label', ic[k()]); b.title = ic[k()]; b.addEventListener('click', function () { sel.i = i; box.hidden = true; av.setAttribute('aria-expanded', 'false'); buildPickers(); }); }
      box.append(b);
    });
    var fv = $('gbFavs'); fv.textContent = '';
    STAGES.forEach(function (st, i) { var b = document.createElement('button'); b.type = 'button'; b.className = 'gb-fav'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(sel.p === i)); b.setAttribute('aria-label', st.planet); b.title = st.planet; var c = document.createElement('canvas'); c.className = 'px'; c.setAttribute('aria-hidden', 'true'); try { window.CosmicPlanets.thumb(c, st.id, 26); } catch (e) {} b.append(c); b.addEventListener('click', function () { sel.p = sel.p === i ? -1 : i; buildPickers(); }); fv.append(b); });
    $('gbMsg').placeholder = L('한마디…', 'Say something…'); $('gbName').placeholder = L('이름', 'Name');
    if (!$('gbDice').firstChild) $('gbDice').append(sprite(DICE, PAL));
    if (!$('gbSend').firstChild) $('gbSend').append(sprite(ARROW, PAL));
  }
  $('gbAvatar').addEventListener('click', function () { var box = $('gbIcons'); box.hidden = !box.hidden; this.setAttribute('aria-expanded', String(!box.hidden)); });
  function count() { var t = $('gbMsg'); t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 320) + 'px'; }
  $('gbMsg').addEventListener('input', function () { count(); status(''); });
  var fine = window.matchMedia && matchMedia('(pointer:fine)').matches;
  $('gbMsg').addEventListener('keydown', function (e) { if (fine && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('gbForm').requestSubmit ? $('gbForm').requestSubmit() : $('gbSend').click(); } });
  $('gbDice').addEventListener('click', function () { var a = pick(ADJ[k()]), n = pick(NOUN[k()]); $('gbName').value = Array.from(a + ' ' + n).slice(0, 16).join('').trim(); });
  function status(t) { $('gbStatus').textContent = t || ''; }
  function nudge() { var f = $('gbForm'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); }

  function added(it) {
    window.caTrack&&caTrack('gb_post',{len:Array.from(msg(it)).length,shape:it.i,planet:it.p,local:it.local?1:0});
    items.unshift(it); if (!it.local) total = Math.max(total, it.id); mine[it.id] = 1; try { localStorage.setItem(MINE, JSON.stringify(mine)); } catch (e) {}
    fresh = { id: it.id, t0: (performance.now() - t0) / 1000 }; shown = Math.max(shown, 12); renderList(); if (reduce) drawSky(1);
    $('gbMsg').value = ''; count(); status('');
    cv.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' }); setTimeout(function () { showBubble(it); }, reduce ? 0 : 2800);
  }
  $('gbForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var m = $('gbMsg').value.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim(), n = $('gbName').value.replace(/\s+/g, ' ').trim();
    if (!m) { nudge(); $('gbMsg').focus(); return; }
    var btn = $('gbSend'); btn.disabled = true;
    var body = { n: n, m: m, i: sel.i, p: sel.p, hp: $('gbForm').elements.hp.value };
    var localSave = function () { var a = localItems(), it = { id: 900000 + a.length + 1, n: n, m: m, i: sel.i, p: sel.p, t: Date.now(), local: true }; a.unshift(it); try { localStorage.setItem(LOCAL, JSON.stringify(a.slice(0, 50))); } catch (er) {} added(it); };
    if (!online) { btn.disabled = false; return localSave(); }
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }, function () { return { s: r.status, j: {} }; }); })
      .then(function (r) {
        btn.disabled = false;
        if (r.s === 200 && r.j.ok && r.j.item) return added(r.j.item);
        if (r.s === 429) { nudge(); return status(r.j.error === 'daily' ? L('오늘은 여기까지. 내일 또 만나요.', 'That is all for today. See you tomorrow.') : L('30초 뒤에 다시.', 'Try again in 30 seconds.')); }
        if (r.s === 400) { nudge(); return status(r.j.error === 'blocked' ? L('링크와 거친 말은 올릴 수 없어요.', 'Links and rough words cannot be posted.') : L('다시 한 번 눌러 주세요.', 'Please try once more.')); }
        online = false; localSave();
      })
      .catch(function () { btn.disabled = false; online = false; localSave(); });
  });

  /* ---- 불러오기 ---- */
  function load() {
    fetch(API, { headers: { Accept: 'application/json' } }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) { if (!j.ok) throw 0; online = true; items = j.items || []; total = j.total || items.length; renderList(); if (reduce) drawSky(1); })
      .catch(function () { online = false; items = localItems(); total = items.length; renderList(); if (reduce) drawSky(1); });
  }
  var lastLang = null;
  function relang() { if (lastLang === k()) return; lastLang = k(); buildPickers(); renderList(); if (active) showBubble(active); document.title = L('방명록 — COSMIC ATLAS', 'Guestbook — COSMIC ATLAS'); }
  window.addEventListener('cosmic:lang', relang);
  new MutationObserver(relang).observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] });
  lastLang = k(); buildPickers(); count(); renderList(); load();
})();
