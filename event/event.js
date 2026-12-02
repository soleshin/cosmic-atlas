/* COSMIC ATLAS — 함께 보는 밤 (Watch Night). 실제 천문 현상이 있는 밤을 다 함께 지키는 의식.
   window.CosmicEvent = { list, current(), next(), drawSky(ctx,W,H,t), banner(el), state() }
   - 행사 전: 카운트다운 · 과학 한 줄 · 관측 팁 · 캘린더(.ics, data URL)
   - 행사 중(밤): 지금 함께 보는 사람 · '봤다!' 버튼(탭 = 유성 하나) · 체크인
   - 행사 뒤: 함께 본 사람 · 유성 합계 · 시간대 그래프 · 다음 행사
   사실과 근거: event/research.md. 시각은 한국 시간(KST, +09:00).
   시험: localhost 에서만 ?evnow=2026-12-13T22:00+09:00 로 시각을 바꾼다. */
(function () {
  'use strict';
  if (window.CosmicEvent) return;
  var SCRIPT = document.currentScript;
  var BASE = SCRIPT && SCRIPT.src ? SCRIPT.src.replace(/event\/event\.js(\?.*)?$/, '') : '/';
  var API = (function () { try { return new URL('api/event', BASE).pathname; } catch (e) { return '/api/event'; } })();
  var D = 86400000, H = 3600000, KST = 9 * H;
  var P = function (s) { return Date.parse(s); };

  /* ---------- 행사 목록 (사실은 research.md 의 출처로) ---------- */
  var LIST = [
    { id: 'geminids-2026', live: true, no: 1,
      ko: '쌍둥이자리 유성우', en: 'Geminids',
      from: P('2026-12-12T18:00:00+09:00'), to: P('2026-12-16T06:00:00+09:00'),
      // 메인 밤 14→15(카운트다운 기준), 둘째 밤 13→14. 극대 14일 23시 무렵(KASI 2026 천문력, IMO 기준)
      mainFrom: P('2026-12-14T21:00:00+09:00'), mainTo: P('2026-12-15T06:00:00+09:00'),
      peakFrom: P('2026-12-13T21:00:00+09:00'), peakTo: P('2026-12-15T06:00:00+09:00'), peakAt: P('2026-12-14T23:00:00+09:00'),
      nights: [['2026-12-14T21:00:00+09:00', '2026-12-15T06:00:00+09:00', 1], ['2026-12-13T21:00:00+09:00', '2026-12-14T06:00:00+09:00', 0]],
      radiant: [0.8, 0.12],
      peakKo: '12월 14일(월) 밤 11시 무렵', peakEn: 'Mon 14 Dec, ~11 pm KST',
      mainKo: '메인 밤 14일 밤 → 15일 새벽 · 13일 밤도 좋아요', mainEn: 'Main night Dec 14 → 15 · Dec 13 is good too',
      varyKo: '극대 예측 시각은 기관마다 조금씩 달라요', varyEn: 'Predicted peak times vary between sources',
      zhr: 150, moonKo: '달빛 없음', moonEn: 'No moonlight',
      lineKo: '이 유성들의 부모는 혜성이 아닌 소행성 3200 파에톤 — 주요 유성우 가운데 유일해요.',
      lineEn: 'Its parent is asteroid 3200 Phaethon, not a comet: the only major shower born from an asteroid.' },
    { id: 'quadrantids-2027', ko: '사분의자리 유성우', en: 'Quadrantids', from: P('2027-01-03T21:00:00+09:00'), to: P('2027-01-04T06:30:00+09:00'),
      whenKo: '2027년 1월 3→4일 새벽', whenEn: 'Jan 3→4, 2027, before dawn', zhr: 80, moon: 1 },
    { id: 'lyrids-2027', ko: '거문고자리 유성우', en: 'Lyrids', from: P('2027-04-22T21:00:00+09:00'), to: P('2027-04-23T05:00:00+09:00'),
      whenKo: '2027년 4월 22→23일 밤', whenEn: 'Apr 22→23, 2027', zhr: 18, moon: 0 },
    { id: 'eta-aquariids-2027', ko: '물병자리 에타 유성우', en: 'Eta Aquariids', from: P('2027-05-06T02:00:00+09:00'), to: P('2027-05-06T05:00:00+09:00'),
      whenKo: '2027년 5월 6일 새벽', whenEn: 'May 6, 2027, before dawn', zhr: 50, moon: 1 },
    { id: 'perseids-2027', ko: '페르세우스자리 유성우', en: 'Perseids', from: P('2027-08-12T21:00:00+09:00'), to: P('2027-08-13T05:00:00+09:00'),
      whenKo: '2027년 8월 12→13일 밤', whenEn: 'Aug 12→13, 2027', zhr: 110, moon: 0 }
  ];
  var SOON = 14 * D, AFTER = 3 * D;

  /* ---------- 시각 (localhost 시험용 ?evnow=) ---------- */
  var OFFSET = 0;
  try {
    var qn = new URLSearchParams(location.search).get('evnow');
    if (qn && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) { var tq = Date.parse(qn.replace(' ', '+')); if (tq) OFFSET = tq - Date.now(); }
  } catch (e) {}
  var now = function () { return Date.now() + OFFSET; };
  var kstHour = function (t) { return new Date(t + KST).getUTCHours(); };
  var isNight = function (t) { var h = kstHour(t); return h >= 18 || h < 6; };
  var en = function () { return document.documentElement.getAttribute('data-lang') === 'en'; };
  var T = function (ko, e) { return en() ? e : ko; };
  var fmt = function (n) { return (Number(n) || 0).toLocaleString(en() ? 'en-US' : 'ko-KR'); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var track = function (t, v) { try { if (window.caTrack) window.caTrack('ui', v == null ? { t: t } : { t: t, v: String(v) }); } catch (e) {} };
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  function current(t) { t = t == null ? now() : t; for (var i = 0; i < LIST.length; i++) { var e = LIST[i]; if (e.live && t >= e.from && t < e.to) return e; } return null; }
  function next(t) { t = t == null ? now() : t; for (var i = 0; i < LIST.length; i++) if (LIST[i].from > t) return LIST[i]; return null; }
  // 배너에 보일 행사와 단계: soon(전 2주) · live(중, night/day) · after(뒤 3일) · off
  function state(t) {
    t = t == null ? now() : t;
    for (var i = 0; i < LIST.length; i++) {
      var e = LIST[i]; if (!e.live) continue;
      if (t >= e.from - SOON && t < e.from) return { ev: e, s: 'soon' };
      if (t >= e.from && t < e.to) return { ev: e, s: isNight(t) ? 'night' : 'day' };
      if (t >= e.to && t < e.to + AFTER) return { ev: e, s: 'after' };
    }
    return { ev: null, s: 'off' };
  }

  /* ---------- 서버 ---------- */
  var cid = store.get('ca:ev:id');
  if (!cid || cid.length < 8) { cid = ''; for (var k = 0; k < 16; k++) cid += Math.floor(Math.random() * 16).toString(16); store.set('ca:ev:id', cid); }
  var stats = {}; // ev -> {watchers, now, meteors, byHour}
  function post(body) {
    body.id = cid; if (OFFSET) body.now = now();
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); }).catch(function () { return { ok: false }; });
  }
  function pull(ev) {
    return fetch(API + '?ev=' + encodeURIComponent(ev.id) + (OFFSET ? '&now=' + now() : ''), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.ok) { stats[ev.id] = j; paintNums(); paintGraph(); } return j; }).catch(function () { return null; });
  }
  var hourIdx = function (ev, t) { return Math.floor((t - ev.from) / H); };
  function checkedIn(ev) { return store.get('ca:ev:ci:' + ev.id) === String(hourIdx(ev, now())); }
  function ciButtons() { roots.forEach(function (r) { r.root.querySelectorAll('[data-ev="checkin"]').forEach(function (a) { a.setAttribute('aria-pressed', 'true'); a.textContent = T('하늘 보는 중 ✓', 'Watching ✓'); }); }); }
  function checkin(ev, how) {
    if (checkedIn(ev)) { ciButtons(); return Promise.resolve(null); }
    store.set('ca:ev:ci:' + ev.id, String(hourIdx(ev, now())));
    track('ev-checkin', how || 'tap'); ciButtons();
    return post({ act: 'checkin', ev: ev.id }).then(function (j) {
      var s = stats[ev.id] || (stats[ev.id] = { watchers: 0, now: 0, meteors: 0, byHour: [] });
      if (j && j.ok && !j.dup) { s.now = Math.max(s.now + 1, j.now || 0); s.watchers += 1; }
      paintNums(); return j;
    });
  }
  var mine = function (ev) { return Number(store.get('ca:ev:my:' + ev.id)) || 0; };
  var pend = 0, flushT = 0, flushEv = null;
  function saw(ev) {
    store.set('ca:ev:my:' + ev.id, String(mine(ev) + 1));
    var s = stats[ev.id] || (stats[ev.id] = { watchers: 0, now: 0, meteors: 0, byHour: [] }); s.meteors += 1;
    pend++; flushEv = ev; checkin(ev, 'auto');
    fx.shoot(ev); paintNums(true);
    clearTimeout(flushT); flushT = setTimeout(flush, pend >= 20 ? 0 : 2500);
  }
  function flush() {
    if (!pend || !flushEv) return; var n = Math.min(20, pend), ev = flushEv; pend -= n;
    track('ev-meteor', n);
    post({ act: 'meteor', ev: ev.id, n: n }).then(function (j) { if (j && j.ok && stats[ev.id] && j.meteors > stats[ev.id].meteors) { stats[ev.id].meteors = j.meteors; paintNums(); } });
    if (pend) flushT = setTimeout(flush, 600);
  }
  addEventListener('pagehide', flush);

  /* ---------- 픽셀 유성 그리기 (화면 효과와 하늘 캔버스가 함께 씀) ---------- */
  var PAL = ['#fff4c8', '#ffd36e', '#ff8a4c', '#b8501f', '#4b3196'];
  var rnd = function (s) { s = Math.sin(s * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  // m: {a:각도, d0:복사점에서 시작 거리(비율), len, born, dur}
  function paintMeteor(ctx, W, H2, ev, m, t, px) {
    var p = (t - m.born) / m.dur; if (p < 0 || p > 1) return false;
    var R = ev.radiant || [0.8, 0.12], rx = R[0] * W, ry = R[1] * H2, diag = Math.hypot(W, H2);
    var dx = Math.cos(m.a), dy = Math.sin(m.a), travel = m.len * diag;
    var head = (m.d0 * diag) + travel * p, tail = Math.max(m.d0 * diag, head - travel * 0.55);
    var fade = p > 0.75 ? (1 - p) / 0.25 : 1, steps = Math.max(2, Math.floor((head - tail) / px));
    for (var i = 0; i <= steps; i++) {
      var f = i / steps, d = head - (head - tail) * f;
      var ci = Math.min(PAL.length - 1, Math.floor(f * PAL.length));
      ctx.globalAlpha = fade * (1 - f * 0.65);
      ctx.fillStyle = PAL[ci];
      ctx.fillRect(Math.round((rx + dx * d) / px) * px, Math.round((ry + dy * d) / px) * px, px, px);
    }
    ctx.globalAlpha = fade; ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round((rx + dx * head) / px) * px - px, Math.round((ry + dy * head) / px) * px, px * 2, px);
    ctx.globalAlpha = 1; return true;
  }
  var taps = []; // 사람이 '봤다' 누른 유성 (화면 효과 · 하늘 캔버스 둘 다)
  function newMeteor(t, seed) {
    // 복사점에서 화면 안쪽(왼쪽 아래 방향 부채꼴)으로 퍼진다
    return { a: Math.PI * (0.52 + rnd(seed) * 0.5), d0: 0.08 + rnd(seed + 1) * 0.3, len: 0.16 + rnd(seed + 2) * 0.12, born: t, dur: 620 + rnd(seed + 3) * 360 };
  }
  function ambient(ctx, W, H2, ev, t, px, rate) {
    var per = rate, s = Math.floor(t / per), drew = false;
    for (var k = s - 1; k <= s; k++) {
      var m = newMeteor(k * per + rnd(k + 9) * per * 0.6, k * 7.3 + 1);
      if (paintMeteor(ctx, W, H2, ev, m, t, px)) drew = true;
    }
    return drew;
  }
  // 픽셀 하늘 캔버스용: 행사 중 밤에만, 복사점에서 퍼지는 유성 흐름. 그렸으면 true.
  function drawSky(ctx, W, H2) {
    var e = current(); if (!e || !isNight(now()) || !ctx) return false;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    var t = performance.now(), px = Math.max(1, Math.round(Math.min(W, H2) / 220));
    var tn = now(), peak = tn >= e.peakFrom && tn < e.peakTo;
    ctx.save(); ctx.globalCompositeOperation = 'source-over';
    ambient(ctx, W, H2, e, t, px, peak ? 1500 : 3200);
    for (var i = 0; i < taps.length; i++) paintMeteor(ctx, W, H2, e, taps[i], t, px);
    ctx.restore(); return true;
  }

  /* 화면 위 효과 캔버스(저해상도, 필요할 때만 돈다) */
  var fx = (function () {
    var cv = null, ctx = null, run = false, ambientOn = false, SC = 4;
    function ensure() {
      if (cv) return;
      cv = document.createElement('canvas'); cv.className = 'ev-fx px'; cv.setAttribute('aria-hidden', 'true');
      document.body.appendChild(cv); ctx = cv.getContext('2d'); size();
      addEventListener('resize', size);
    }
    function size() { if (!cv) return; cv.width = Math.ceil(innerWidth / SC); cv.height = Math.ceil(innerHeight / SC); }
    function loop() {
      var t = performance.now(); ctx.clearRect(0, 0, cv.width, cv.height);
      var e = current() || LIST[0], alive = false;
      taps = taps.filter(function (m) { return t - m.born < m.dur; });
      for (var i = 0; i < taps.length; i++) if (paintMeteor(ctx, cv.width, cv.height, e, taps[i], t, 1)) alive = true;
      if (ambientOn) { ambient(ctx, cv.width, cv.height, e, t, 1, 1700); alive = true; }
      if (alive) requestAnimationFrame(loop); else { run = false; ctx.clearRect(0, 0, cv.width, cv.height); }
    }
    function go() { if (!run) { run = true; requestAnimationFrame(loop); } }
    var reduced = function () { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; };
    return {
      shoot: function () { var t = performance.now(); taps.push(newMeteor(t, t % 997)); if (reduced()) return; ensure(); go(); },
      ambient: function (on) { ambientOn = !!on && !reduced(); if (ambientOn) { ensure(); go(); } }
    };
  })();

  /* ---------- 캘린더 .ics (외부 요청 없이 data URL) ---------- */
  function icsUrl(ev) {
    var z = function (t) { return new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); };
    var url = location.origin + BASE.replace(location.origin, '');
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//COSMIC ATLAS//Watch Night//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    ev.nights.forEach(function (n, i) {
      L.push('BEGIN:VEVENT', 'UID:' + ev.id + '-' + i + '@cosmic-atlas', 'DTSTAMP:' + z(Date.now()),
        'DTSTART:' + z(P(n[0])), 'DTEND:' + z(P(n[1])),
        'SUMMARY:' + T('☄ ' + ev.ko + (n[2] ? ' — 메인 밤' : ' — 둘째 밤'), '☄ ' + ev.en + (n[2] ? ' — main night' : ' — second night')),
        'DESCRIPTION:' + T('극대 ' + ev.peakKo + ' (KASI). 어두운 곳에서 눈을 20분 어둠에 익히고\\, 유성 하나 볼 때마다 사이트에서 [봤다!]', 'Peak ' + ev.peakEn + ' (KASI). Find a dark spot\\, give your eyes 20 minutes\\, and tap [Saw one!] on the site for every meteor.') + '\\n' + url,
        'URL:' + url,
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + T(ev.ko, ev.en), 'TRIGGER:-PT30M', 'END:VALARM', 'END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(L.join('\r\n'));
  }

  /* ---------- 배너 ---------- */
  var roots = [];
  function cd(ms) { // 카운트다운 글
    if (ms < 0) ms = 0; var d = Math.floor(ms / D), h = Math.floor(ms % D / H), m = Math.floor(ms % H / 60000);
    return { d: d, h: h, m: m, big: d >= 1 ? 'D-' + d : T(h + '시간 ' + m + '분', h + 'h ' + m + 'm'), small: T(d + '일 ' + h + '시간 ' + m + '분', d + 'd ' + h + 'h ' + m + 'm') };
  }
  function nextNight(t) { var k = new Date(t + KST); k.setUTCHours(18, 0, 0, 0); return k.getTime() - KST; } // 오늘 저녁 6시(KST)
  function pillText(st) {
    var e = st.ev, s = stats[e.id] || {};
    if (st.s === 'soon') return '<b data-ev-cd="pill">' + cd(e.mainFrom - now()).big + '</b><span>' + T(e.ko, e.en) + '</span>';
    if (st.s === 'night') return '<i class="ev-live" aria-hidden="true"></i><span>' + T('지금 함께 보는 중', 'Watching now') + '</span><b data-ev-n="now">' + fmt(s.now || 0) + '</b>';
    if (st.s === 'day') return '<b>' + T('오늘 밤', 'Tonight') + '</b><span>' + T(e.ko, e.en) + '</span>';
    return '<b>' + T('결과', 'Results') + '</b><span>' + T(e.ko, e.en) + '</span>';
  }
  var ICON = { clock: [[2, 0, 4, 1], [1, 1, 1, 1], [6, 1, 1, 1], [0, 2, 1, 4], [7, 2, 1, 4], [1, 6, 1, 1], [6, 6, 1, 1], [2, 7, 4, 1], [3, 2, 1, 2], [4, 4, 2, 1]],
    dark: [[2, 0, 3, 1], [1, 1, 2, 1], [0, 2, 2, 4], [1, 6, 2, 1], [2, 7, 4, 1], [5, 6, 2, 1], [6, 5, 2, 1], [6, 1, 1, 1], [3, 3, 1, 1]],
    eye: [[2, 2, 4, 1], [1, 3, 1, 1], [6, 3, 1, 1], [0, 4, 1, 1], [7, 4, 1, 1], [1, 5, 1, 1], [6, 5, 1, 1], [2, 6, 4, 1], [3, 4, 2, 1]] };
  var icon = function (n) { return '<svg class="ev-ic" viewBox="0 0 8 8" aria-hidden="true" shape-rendering="crispEdges">' + ICON[n].map(function (r) { return '<rect x="' + r[0] + '" y="' + r[1] + '" width="' + r[2] + '" height="' + r[3] + '"/>'; }).join('') + '</svg>'; };
  function tips(e) {
    return '<ul class="ev-tips">' +
      '<li>' + icon('clock') + '<span>' + T('밤 9시 이후 ~ 새벽. 가장 많은 때는 새벽 2시 무렵', 'After 9 pm until dawn; the most around 2 am') + '</span></li>' +
      '<li>' + icon('dark') + '<span>' + T('도시 불빛에서 멀리, 맨눈으로 하늘 넓게', 'Get away from city lights; naked eye, wide sky') + '</span></li>' +
      '<li>' + icon('eye') + '<span>' + T('눈이 어둠에 익는 데 20분 · 폰 화면은 잠시 끄기', 'Eyes need 20 min to adapt; put the phone away') + '</span></li></ul>';
  }
  function facts(e) {
    return '<div class="ev-facts">' +
      '<span><small>' + T('극대', 'Peak') + '</small><b>' + T(e.peakKo, e.peakEn) + '</b></span>' +
      '<span><small>' + T('시간당 최대', 'Up to / hr') + '</small><b>' + e.zhr + ' <em>' + T('교외 25–50', 'suburbs 25–50') + '</em></b></span>' +
      '<span><small>' + T('달', 'Moon') + '</small><b>' + T(e.moonKo, e.moonEn) + '</b></span></div>' +
      '<p class="ev-vary"><i>' + T('사실', 'FACT') + '</i>' + T(e.varyKo + ' · KASI·IMO 14일 23시', e.varyEn + ' · KASI/IMO: 14 Dec 23:00 KST') + '</p>';
  }
  function nextList(e) {
    var rest = LIST.filter(function (x) { return !x.live && x.from > now(); }).slice(0, 4);
    if (!rest.length) return '';
    return '<div class="ev-next"><p class="ev-k">' + T('다음 함께 볼 밤', 'Next watch nights') + '</p><ol>' + rest.map(function (x) {
      return '<li><b>' + T(x.ko, x.en) + '</b><span>' + T(x.whenKo, x.whenEn) + '</span><i class="ev-moon' + (x.moon ? ' is-ok' : '') + '">' + (x.moon ? T('달빛 없음', 'Dark sky') : T('달빛 있음', 'Moonlit')) + '</i></li>';
    }).join('') + '</ol></div>';
  }
  var SRC = '<p class="ev-src">' + '<a href="https://www.kasi.re.kr/" target="_blank" rel="noopener noreferrer">KASI</a> · <a href="https://earthsky.org/space/everything-you-need-to-know-geminid-meteor-shower" target="_blank" rel="noopener noreferrer">EarthSky</a> · <a href="https://www.imo.net/resources/calendar/" target="_blank" rel="noopener noreferrer">IMO</a> · <a href="https://www.farmersalmanac.com/geminid-meteor-shower" target="_blank" rel="noopener noreferrer">Farmers\' Almanac</a></p>';

  function panelHTML(st) {
    var e = st.ev, s = stats[e.id] || {}, h = '';
    h += '<div class="ev-head"><p class="ev-k">' + T('함께 보는 밤 #', 'Watch Night #') + e.no + '</p><h2 class="ev-title">' + T(e.ko, e.en) + ' <span>2026</span></h2>' +
      '<button type="button" class="ev-x" data-ev="close" aria-label="' + T('닫기', 'Close') + '"><i></i></button></div>';
    if (st.s === 'soon') {
      var c = cd(e.mainFrom - now());
      h += '<div class="ev-cd"><b data-ev-cd="big">' + c.big + '</b><span data-ev-cd="small">' + c.small + '</span></div>';
      h += '<p class="ev-main">' + T(e.mainKo, e.mainEn) + '</p>';
      h += '<p class="ev-line">' + T(e.lineKo, e.lineEn) + '</p>' + facts(e) + tips(e);
      h += '<a class="px-btn ev-ics" data-ev="ics" href="' + icsUrl(e) + '" download="' + e.id + '.ics">' + T('알림 받기', 'Remind me') + ' <small>.ics</small></a>';
      h += nextList(e);
    } else if (st.s === 'night') {
      h += '<div class="ev-stats"><span><b data-ev-n="now">' + fmt(s.now || 0) + '</b><small>' + T('지금 함께', 'Watching now') + '</small></span>' +
        '<span><b data-ev-n="all">' + fmt(s.meteors || 0) + '</b><small>' + T('모두 본 유성', 'Everyone\'s meteors') + '</small></span>' +
        '<span><b data-ev-n="mine">' + fmt(mine(e)) + '</b><small>' + T('내가 본', 'Mine') + '</small></span></div>';
      h += '<button type="button" class="ev-saw" data-ev="saw"><canvas class="ev-saw-ic px" width="12" height="12" aria-hidden="true"></canvas><b>' + T('봤다!', 'Saw one!') + '</b><small>' + T('유성 하나 = 한 번', 'one meteor = one tap') + '</small></button>';
      h += '<button type="button" class="px-btn is-ghost ev-ci" data-ev="checkin"' + (checkedIn(e) ? ' aria-pressed="true"' : '') + '>' + (checkedIn(e) ? T('하늘 보는 중 ✓', 'Watching ✓') : T('나도 하늘 보는 중', 'I\'m watching too')) + '</button>';
      if (now() < e.mainTo) h += '<p class="ev-main">' + T(e.mainKo, e.mainEn) + '</p>';
      h += '<div class="ev-graph"><canvas class="px" data-ev-graph aria-hidden="true"></canvas></div>' + tips(e);
    } else if (st.s === 'day') {
      var c2 = cd(nextNight(now()) - now());
      h += '<div class="ev-cd"><b>' + T('오늘 밤 9시부터', 'From 9 pm tonight') + '</b><span>' + T('저녁 6시에 버튼이 켜져요 · ', 'The button lights up at 6 pm KST · ') + '<em data-ev-cd="day">' + c2.big + '</em></span></div>';
      if (now() < e.mainTo) h += '<p class="ev-main">' + T(e.mainKo, e.mainEn) + '</p>';
      h += facts(e) + tips(e);
      h += '<a class="px-btn ev-ics" data-ev="ics" href="' + icsUrl(e) + '" download="' + e.id + '.ics">' + T('알림 받기', 'Remind me') + ' <small>.ics</small></a>';
      h += '<div class="ev-graph"><canvas class="px" data-ev-graph aria-hidden="true"></canvas></div>';
    } else {
      h += '<div class="ev-stats is-after"><span><b data-ev-n="watchers">' + fmt(s.watchers || 0) + '</b><small>' + T('명이 함께 봤어요', 'watched together') + '</small></span>' +
        '<span><b data-ev-n="all">' + fmt(s.meteors || 0) + '</b><small>' + T('유성을 함께 셌어요', 'meteors counted') + '</small></span>' +
        (mine(e) ? '<span><b data-ev-n="mine">' + fmt(mine(e)) + '</b><small>' + T('내가 본', 'Mine') + '</small></span>' : '') + '</div>';
      h += '<div class="ev-graph"><canvas class="px" data-ev-graph aria-hidden="true"></canvas></div>';
      h += '<p class="ev-line">' + T(e.lineKo, e.lineEn) + '</p>' + nextList(e);
    }
    return h + SRC;
  }

  function paintNums(bump) {
    var st = state(); if (!st.ev) return; var s = stats[st.ev.id] || {};
    var v = { now: s.now || 0, all: s.meteors || 0, mine: mine(st.ev), watchers: s.watchers || 0 };
    roots.forEach(function (r) {
      r.root.querySelectorAll('[data-ev-n]').forEach(function (n) {
        var k = n.getAttribute('data-ev-n'), txt = fmt(v[k]);
        if (n.textContent !== txt) { n.textContent = txt; if (bump && (k === 'all' || k === 'mine')) { n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); } }
      });
    });
  }
  function paintGraph() {
    var st = state(); if (!st.ev) return; var e = st.ev, s = stats[e.id] || {}, rows = s.byHour || [];
    roots.forEach(function (r) {
      var cv = r.root.querySelector('[data-ev-graph]'); if (!cv) return;
      // 밤 시간(18~06시)만 3밤 × 12칸. 막대 = 유성, 점 = 체크인
      var nights = Math.ceil((e.to - e.from) / D), cols = nights * 12, gap = 2, W = cols * 3 + (nights - 1) * gap, H2 = 30;
      cv.width = W; cv.height = H2 + 8; var c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height);
      var map = {}; rows.forEach(function (x) { map[x[0]] = x; });
      var maxM = 1, maxW = 1; rows.forEach(function (x) { maxM = Math.max(maxM, x[2]); maxW = Math.max(maxW, x[1]); });
      var curH = hourIdx(e, now());
      for (var n = 0; n < nights; n++) for (var j = 0; j < 12; j++) {
        var hi = n * 24 + j, x = (n * 12 + j) * 3 + n * gap, row = map[hi];
        c.fillStyle = '#17113f'; c.fillRect(x, 0, 2, H2);
        if (row && row[2]) { var bh = Math.max(1, Math.round(row[2] / maxM * H2)); c.fillStyle = hi === curH ? '#fff4c8' : '#ffd36e'; c.fillRect(x, H2 - bh, 2, bh); }
        if (row && row[1]) { var wy = H2 - Math.max(1, Math.round(row[1] / maxW * (H2 - 2))); c.fillStyle = '#ff8a4c'; c.fillRect(x, wy, 2, 1); }
        if (hi === curH && st.s === 'night') { c.fillStyle = '#ff8a4c'; c.fillRect(x, H2 + 2, 2, 2); }
        if (j === 0) { c.fillStyle = '#5a4bb0'; c.fillRect(x, H2 + 5, 1, 3); }
      }
      var lab = cv.parentNode.querySelector('.ev-graph-lab');
      if (!lab) { lab = document.createElement('p'); lab.className = 'ev-graph-lab'; cv.parentNode.appendChild(lab); }
      var dd = function (i) { var d = new Date(e.from + i * D + KST); return T((d.getUTCMonth() + 1) + '/' + d.getUTCDate(), (d.getUTCMonth() + 1) + '/' + d.getUTCDate()); };
      var labs = ''; for (var k2 = 0; k2 < nights; k2++) labs += '<span>' + dd(k2) + T(' 밤', ' night') + '</span>';
      lab.innerHTML = labs + '<em><i class="m"></i>' + T('유성', 'meteors') + ' <i class="w"></i>' + T('사람', 'people') + '</em>';
    });
  }
  function sawIcon(r) { var cv = r.querySelector('.ev-saw-ic'); if (!cv) return; var c = cv.getContext('2d'); var cols = ['#4b3196', '#b8501f', '#ff8a4c', '#ffd36e', '#fff4c8']; for (var i = 0; i < 9; i++) { c.fillStyle = cols[Math.min(4, Math.floor(i / 2))]; c.fillRect(i, 11 - i - 1, 2, 2); } c.fillStyle = '#fff'; c.fillRect(10, 0, 2, 2); }

  function render(r) {
    var st = state(); r._st = st.ev ? st.ev.id + ':' + st.s : 'off';
    if (!st.ev) { r.root.hidden = true; return; }
    r.root.hidden = false;
    r.pill.className = 'ev-pill is-' + st.s; r.pill.innerHTML = '<canvas class="ev-pill-ic px" width="10" height="10" aria-hidden="true"></canvas>' + pillText(st);
    var ic = r.pill.querySelector('canvas').getContext('2d'), cl = ['#b8501f', '#ff8a4c', '#ffd36e', '#fff4c8'];
    for (var i = 0; i < 8; i++) { ic.fillStyle = cl[Math.min(3, i >> 1)]; ic.fillRect(i, 9 - i, 1, 1); } ic.fillStyle = '#fff'; ic.fillRect(8, 0, 2, 2);
    r.panel.innerHTML = panelHTML(st); sawIcon(r.panel);
    paintGraph();
    if (!r.seen) { r.seen = true; track('ev-banner', st.s); }
    if (st.s === 'night' && r.open) fx.ambient(true);
  }
  function tick() {
    roots.forEach(function (r) {
      var st = state(), key = st.ev ? st.ev.id + ':' + st.s : 'off';
      if (key !== r._st) { render(r); if (st.ev && st.s !== 'soon') pull(st.ev); return; }
      if (!st.ev) return;
      var c = cd(st.ev.mainFrom - now());
      r.root.querySelectorAll('[data-ev-cd]').forEach(function (n) {
        var k = n.getAttribute('data-ev-cd');
        n.textContent = k === 'small' ? c.small : k === 'day' ? cd(nextNight(now()) - now()).big : c.big;
      });
    });
  }
  var lastPull = 0;
  function poll() {
    var st = state(); if (st.s !== 'night' || document.hidden) return;
    if (!roots.some(function (r) { return r.open; }) && Date.now() - lastPull < 120000) return; // 닫혀 있으면 2분에 한 번
    lastPull = Date.now(); pull(st.ev);
  }

  function banner(el) {
    if (!el || el._ev) return el && el._ev;
    var root = document.createElement('div'); root.className = 'ev'; root.hidden = true;
    var pill = document.createElement('button'); pill.type = 'button'; pill.setAttribute('aria-expanded', 'false');
    var panel = document.createElement('div'); panel.className = 'ev-panel'; panel.hidden = true; panel.setAttribute('role', 'dialog');
    panel.id = 'evPanel' + roots.length; pill.setAttribute('aria-controls', panel.id);
    root.appendChild(pill); root.appendChild(panel); el.appendChild(root);
    var r = { root: root, pill: pill, panel: panel, open: false }; el._ev = r; roots.push(r);
    var setOpen = function (o) {
      r.open = o; panel.hidden = !o; pill.setAttribute('aria-expanded', String(o)); root.classList.toggle('is-open', o);
      var st = state(); fx.ambient(o && st.s === 'night');
      if (o) { track('ev-open', st.s); if (st.ev && st.s !== 'soon') { lastPull = Date.now(); pull(st.ev); } paintGraph(); }
    };
    pill.addEventListener('click', function () { setOpen(!r.open); });
    panel.addEventListener('click', function (ev) {
      var a = ev.target.closest('[data-ev]'); if (!a) return; var st = state(), k = a.getAttribute('data-ev');
      if (k === 'close') { setOpen(false); pill.focus(); }
      else if (k === 'ics') track('ev-ics');
      else if (k === 'saw' && st.ev && st.s === 'night') { saw(st.ev); a.classList.remove('hit'); void a.offsetWidth; a.classList.add('hit'); }
      else if (k === 'checkin' && st.ev && st.s === 'night') checkin(st.ev, 'tap');
    });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && r.open) { setOpen(false); pill.focus(); } });
    document.addEventListener('pointerdown', function (ev) { if (r.open && !root.contains(ev.target)) setOpen(false); });
    render(r);
    var st = state(); if (st.ev && st.s !== 'soon') pull(st.ev);
    return r;
  }

  // 언어가 바뀌면 다시 그린다
  var rerender = function () { roots.forEach(render); };
  addEventListener('cosmic:lang', rerender);
  try { new MutationObserver(rerender).observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] }); } catch (e) {}
  setInterval(tick, 15000); setInterval(poll, 45000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { tick(); poll(); } });

  // 스타일: 페이지가 따로 넣지 않았으면 스스로 붙인다
  if (!document.querySelector('link[href*="event/event.css"]')) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = BASE + 'event/event.css'; document.head.appendChild(l); }
  function boot() { document.querySelectorAll('[data-ev-banner]').forEach(banner); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.CosmicEvent = { list: LIST, current: current, next: next, state: state, drawSky: drawSky, banner: banner, now: now };
})();
