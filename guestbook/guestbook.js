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
  function iconCanvas(i) { var c = document.createElement('canvas'); c.width = c.height = 7; c.className = 'px'; c.setAttribute('aria-hidden', 'true'); drawIcon(c.getContext('2d'), i, 0, 0); return c; }

  /* ---- 이름 뽑기 · 말 걸기 ---- */
  var ADJ = { ko: ['졸린', '길 잃은', '수줍은', '배고픈', '느긋한', '반짝이는', '지각한', '호기심 많은', '산책 나온', '갓 태어난'], en: ['Sleepy', 'Lost', 'Shy', 'Hungry', 'Lazy', 'Sparkly', 'Late', 'Curious', 'Wandering', 'Newborn'] };
  var NOUN = { ko: ['혜성', '백색왜성', '소행성', '성운', '위성', '펄서', '유성', '망원경', '우주먼지', '외계인'], en: ['Comet', 'Dwarf', 'Asteroid', 'Nebula', 'Moon', 'Pulsar', 'Meteor', 'Telescope', 'Stardust', 'Alien'] };
  var CHIPS = [
    { ko: '지구에서 안부 전해요', en: 'Greetings from Earth' },
    { ko: '모래 비는 우산으로 될까요', en: 'Would an umbrella stop sand rain?' },
    { ko: '초록 별 만들고 갑니다', en: 'Made a green star, bye' },
    { ko: '다음 행성 빨리 열어 주세요', en: 'Open the next planet soon' },
    { ko: '오늘 밤엔 하늘 좀 봐야겠다', en: 'Looking up tonight' },
    { ko: '지나가던 여행자입니다', en: 'Just a traveller passing by' }
  ];
  var HOLD = { ko: ['여기에 한마디. 우주는 넓으니 짧게 써도 괜찮아요', '오늘 알게 된 것 하나?', '외계인에게 인사 한 줄'], en: ['One line here. Space is big, short is fine', 'One thing you learned today?', 'A hello for any aliens reading'] };
  var DONE = { ko: ['별 하나 추가. 하늘이 조금 밝아졌어요.', '접수 완료. 방금 켜진 별이 당신 거예요.', '발사 성공. 하늘에서 찾아보세요.'], en: ['One more star. The sky just got a little brighter.', 'Received. The star that just lit up is yours.', 'Launch successful. Find it in the sky.'] };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var k = function () { return en() ? 'en' : 'ko'; };

  /* ---- 상태 ---- */
  var items = [], total = 0, online = true, shown = 12, sel = { i: 0, p: -1 }, fresh = null, mine = {};
  try { mine = JSON.parse(localStorage.getItem(MINE) || '{}') || {}; } catch (e) {}
  var HOST = { id: 0, host: true, i: 0, p: -1, t: 0, n: 'COSMIC ATLAS', m: { ko: '와 줘서 고마워요. 첫 줄은 제가 써 둘게요.', en: 'Thanks for coming. I will write the first line.' } };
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
      if (fresh && fresh.id === it.id) { var q = Math.min(1, (t - fresh.t0) / 1.4); if (q < 1) { xx = Math.round(p.x + (1 - q) * 46); yy = Math.round(p.y - (1 - q) * 30); cx.fillStyle = '#fff3d6'; for (var j = 1; j < 9; j++) { cx.globalAlpha = (1 - j / 9) * .8; cx.fillRect(xx + 3 + j * 2, yy + 3 - j, 1, 1); } cx.globalAlpha = 1; tw = 1; } else { tw = 1; if (t - fresh.t0 > 6) fresh = null; } }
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
    bubble.append(document.createTextNode(msg(it))); var s = document.createElement('small'); s.textContent = name(it) + (it.local ? '' : ' · #' + it.id); bubble.append(s);
    bubble.hidden = false; var bw = cv.clientWidth, px = (p.x + 3.5) / W * bw, half = bubble.offsetWidth / 2, lx = Math.min(bw - half - 4, Math.max(half + 4, px)); bubble.style.left = lx + 'px'; bubble.style.setProperty('--ax', (px - lx) + 'px'); bubble.style.top = Math.max(30, p.y / H * 100) + '%'; if (reduce) drawSky(1);
  }
  cv.addEventListener('click', function (e) {
    var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H, best = null, bd = 9;
    skyItems().forEach(function (it) { var p = pos(it.id), d = Math.hypot(p.x + 3.5 - x, p.y + 3.5 - y); if (d < bd) { bd = d; best = it; } });
    showBubble(best && (!active || active.id !== best.id) ? best : null);
  });

  /* ---- 목록 ---- */
  function name(it) { return it.n || L('이름 없는 별', 'Unnamed star'); }
  function msg(it) { return typeof it.m === 'object' ? it.m[k()] : it.m; }
  function ago(t) {
    if (!t) return ''; var s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 60) return L('방금', 'just now'); if (s < 3600) return L(Math.floor(s / 60) + '분 전', Math.floor(s / 60) + ' min ago');
    if (s < 86400) return L(Math.floor(s / 3600) + '시간 전', Math.floor(s / 3600) + ' h ago'); if (s < 86400 * 30) return L(Math.floor(s / 86400) + '일 전', Math.floor(s / 86400) + ' d ago');
    var d = new Date(t); return d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate();
  }
  function renderList() {
    var ul = $('gbList'); ul.textContent = '';
    var all = items.concat([HOST]);
    all.slice(0, shown).forEach(function (it) {
      var li = document.createElement('li'); li.className = 'gb-item' + (it.host ? ' host' : '') + (fresh && fresh.id === it.id ? ' new' : '');
      var d = document.createElement('div'), p = document.createElement('p'), s = document.createElement('small'), b = document.createElement('b');
      p.textContent = msg(it); b.textContent = name(it); s.append(b);
      var bits = []; if (!it.host && !it.local) bits.push('#' + it.id); if (it.t) bits.push(ago(it.t));
      if (it.p >= 0 && STAGES[it.p]) bits.push(L('마음에 든 곳 ', 'Likes ') + STAGES[it.p].planet);
      if (it.local) bits.push(L('이 기기에만 저장됨', 'Saved on this device only'));
      if (bits.length) s.append(document.createTextNode(' · ' + bits.join(' · ')));
      d.append(p, s); li.append(iconCanvas(it.i), d); ul.append(li);
    });
    $('gbMore').hidden = all.length <= shown;
    var c = $('gbCount'); c.textContent = '';
    if (!items.length) c.textContent = L('아직 조용한 하늘이에요. 첫 번째 별이 되어 보세요.', 'A quiet sky so far. Be the first star.');
    else { c.append(document.createTextNode(L('지금까지 켜진 별 ', 'Stars lit so far: '))); var bb = document.createElement('b'); bb.textContent = String(Math.max(total, items.length)); c.append(bb); c.append(document.createTextNode(L('개 · 별을 누르면 한마디가 보여요', ' · tap a star to read it'))); }
  }
  $('gbMore').addEventListener('click', function () { shown += 12; renderList(); });

  /* ---- 입력 ---- */
  function buildPickers() {
    var box = $('gbIcons'); box.textContent = '';
    ICONS.forEach(function (ic, i) { var b = document.createElement('button'); b.type = 'button'; b.className = 'gb-ic'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(sel.i === i)); b.setAttribute('aria-label', ic[k()]); b.title = ic[k()]; b.append(iconCanvas(i)); b.addEventListener('click', function () { sel.i = i; buildPickers(); }); box.append(b); });
    var fv = $('gbFavs'); fv.textContent = '';
    STAGES.forEach(function (st, i) { var b = document.createElement('button'); b.type = 'button'; b.className = 'gb-fav'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(sel.p === i)); b.setAttribute('aria-label', st.planet); b.title = st.planet; var c = document.createElement('canvas'); c.className = 'px'; c.setAttribute('aria-hidden', 'true'); try { window.CosmicPlanets.thumb(c, st.id, 26); } catch (e) {} b.append(c); b.addEventListener('click', function () { sel.p = sel.p === i ? -1 : i; buildPickers(); }); fv.append(b); });
    var ch = $('gbChips'); ch.textContent = '';
    CHIPS.slice(0, 4).forEach(function (cpt) { var b = document.createElement('button'); b.type = 'button'; b.className = 'gb-chip'; b.textContent = cpt[k()]; b.addEventListener('click', function () { $('gbMsg').value = cpt[k()]; count(); $('gbMsg').focus(); }); ch.append(b); });
    $('gbMsg').placeholder = pick(HOLD[k()]); $('gbName').placeholder = L('이름 없는 별', 'Unnamed star');
  }
  function count() { $('gbLeft').textContent = Array.from($('gbMsg').value).length + ' / 60'; }
  $('gbMsg').addEventListener('input', count);
  $('gbMsg').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('gbForm').requestSubmit ? $('gbForm').requestSubmit() : $('gbSend').click(); } });
  $('gbDice').addEventListener('click', function () { var a = pick(ADJ[k()]), n = pick(NOUN[k()]); $('gbName').value = Array.from(a + ' ' + n).slice(0, 16).join('').trim(); });
  function status(t, err) { var s = $('gbStatus'); s.textContent = t; s.classList.toggle('err', !!err); }

  function added(it) {
    items.unshift(it); total = Math.max(total, it.id); mine[it.id] = 1; try { localStorage.setItem(MINE, JSON.stringify(mine)); } catch (e) {}
    fresh = { id: it.id, t0: (performance.now() - t0) / 1000 }; shown = Math.max(shown, 12); renderList(); if (reduce) drawSky(1);
    $('gbMsg').value = ''; count(); status(pick(DONE[k()]) + (it.local ? ' ' + L('(지금은 이 기기에만 보여요.)', '(For now only this device can see it.)') : ''));
    cv.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); setTimeout(function () { showBubble(it); }, reduce ? 0 : 1500);
  }
  $('gbForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var m = $('gbMsg').value.replace(/\s+/g, ' ').trim(), n = $('gbName').value.replace(/\s+/g, ' ').trim();
    if (Array.from(m).length < 2) { status(L('한마디가 비어 있어요. 두 글자만 써도 별이 됩니다.', 'The line is empty. Even two letters make a star.'), true); $('gbMsg').focus(); return; }
    var btn = $('gbSend'); btn.disabled = true; status(L('별을 올려 보내는 중…', 'Sending your star up…'));
    var body = { n: n, m: m, i: sel.i, p: sel.p, hp: $('gbForm').elements.hp.value };
    var localSave = function () { var a = localItems(), it = { id: 900000 + a.length + 1, n: n, m: m, i: sel.i, p: sel.p, t: Date.now(), local: true }; a.unshift(it); try { localStorage.setItem(LOCAL, JSON.stringify(a.slice(0, 50))); } catch (er) {} added(it); };
    if (!online) { btn.disabled = false; return localSave(); }
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }, function () { return { s: r.status, j: {} }; }); })
      .then(function (r) {
        btn.disabled = false;
        if (r.s === 200 && r.j.ok && r.j.item) return added(r.j.item);
        if (r.s === 429) return status(r.j.error === 'daily' ? L('오늘은 별을 충분히 띄웠어요. 내일 또 만나요.', 'Enough stars for today. See you tomorrow.') : L('방금 하나 띄웠어요. 30초만 숨 고르고 다시.', 'You just launched one. Take 30 seconds and try again.'), true);
        if (r.s === 400) return status(r.j.error === 'blocked' ? L('링크나 거친 말은 하늘에 못 올라가요. 조금만 바꿔 주세요.', 'Links and rough words cannot go up. Please tweak it a little.') : L('한마디가 너무 짧아요.', 'That line is too short.'), true);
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
  function relang() { buildPickers(); renderList(); if (active) showBubble(active); document.title = L('방명록 — COSMIC ATLAS', 'Guestbook — COSMIC ATLAS'); }
  window.addEventListener('cosmic:lang', relang);
  new MutationObserver(relang).observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] });
  buildPickers(); count(); renderList(); load();
})();
