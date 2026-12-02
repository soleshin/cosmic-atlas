/* COSMIC ATLAS — 노트 아래 "이 행성 이야기".
   하나의 방명록 피드(GET /api/guestbook)에서 이 행성(p) 글만 골라 최근 3개를 카드로 보여 준다.
   HTML: <section class="story" data-story-p="0" data-story-id="sand-cycle" data-q-ko data-q-en data-why-ko data-why-en data-q-k="ask imagine">
   불러오기는 화면에 들어올 때 한 번. sessionStorage 60초 캐시(노트를 옮겨 다녀도 명령 한 번). 실패하면 조용히 빈 상태. */
(function () {
  var root = document.querySelector('section.story[data-story-p]');
  if (!root) return;
  var API = '/api/guestbook', CACHE = 'ca-gb-cache-v1', TTL = 60000, SHOW = 3;
  var P = parseInt(root.getAttribute('data-story-p'), 10), NOTE = root.getAttribute('data-story-id') || '';
  var GB = '../../guestbook/index.html';
  var en = function () { return document.documentElement.getAttribute('data-lang') === 'en'; };
  var L = function (ko, e) { return en() ? e : ko; };
  var track = function (t, v) { try { window.caTrack && caTrack('ui', v == null ? { t: t } : { t: t, v: v }); } catch (e) {} };

  /* ---- 픽셀 그림 (7×7) ---- */
  var PAL = { y: '#ffd36e', Y: '#fff4c8', o: '#ff8a4c', w: '#fff3d6', p: '#ff9ec4', P: '#ffd6ea', s: '#8fd8ff', S: '#dff6ff', l: '#b6aeea', v: '#8a7fd6', g: '#c8e87a', t: '#7fe0d0', k: '#07051a', r: '#ff6b6b' };
  var TAGS = {
    know:    { c: '#ffd36e', ko: '알게 된 것', en: 'I learned', px: ['..yyy..', '.yYYyy.', 'yYyyyyy', 'yyyyyyy', '.yyyyy.', '..lll..', '..lll..'] },
    imagine: { c: '#ff9ec4', ko: '상상', en: 'I imagine', px: ['...p..P', '...p...', '..pPp..', 'ppPwPpp', '..pPp..', '...p...', 'P..p...'] },
    ask:     { c: '#8fd8ff', ko: '궁금한 것', en: 'I wonder', px: ['..sss..', '.sS..s.', '.....s.', '...ss..', '...s...', '.......', '...s...'] },
    hi:      { c: '#b6aeea', ko: '인사', en: 'Hello', px: ['.......', '.lllll.', 'lwlwlwl', 'lllllll', '.lllll.', '.l.....', 'l......'] }
  };
  var ORDER = ['know', 'imagine', 'ask'];
  var ICONS = [ // 방명록의 모양 i (guestbook.js 와 같은 그림)
    ['...y...', '...y...', '.yywyy.', 'yywwwyy', '.yywyy.', '...y...', '...y...'],
    ['.......', '..ooo.l', '.ooyoll', 'lloyoo.', 'l.ooo..', '.......', '.......'],
    ['l......', '.l.....', '..lw...', '...wtt.', '...ttwt', '....ttt', '.....t.'],
    ['...w...', '..www..', '..wtw..', '..www..', '.rwwwr.', '.r.o.r.', '...y...'],
    ['..yyy..', '.yy....', 'yy.....', 'yy.....', 'yy.....', '.yy....', '..yyy..'],
    ['.g...g.', '..ggg..', '.ggggg.', '.gkgkg.', '.ggggg.', '..g.g..', '.g...g.'],
    ['.......', '..ttt..', '.twwwt.', 'lllllll', '.vvvvv.', '..y.y..', '.y...y.'],
    ['.......', '.pp.pp.', 'pwppppp', 'ppppppp', '.ppppp.', '..ppp..', '...p...']
  ];
  var STAR = ['..y..', '..y..', 'yyyyy', '.yyy.', '.y.y.'], REPLY = ['lllll', 'lwlwl', 'lllll', '.l...', 'l....'];
  function sprite(rows, cls) {
    var c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;
    c.className = 'px ' + (cls || ''); c.setAttribute('aria-hidden', 'true');
    var x = c.getContext('2d');
    rows.forEach(function (r, y) { for (var i = 0; i < r.length; i++) if (r[i] !== '.') { x.fillStyle = PAL[r[i]]; x.fillRect(i, y, 1, 1); } });
    return c;
  }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function tagOf(it) { return TAGS[it.k] && it.k !== 'hi' ? it.k : 'hi'; }
  function msg(it) { var m = it.m; if (m && typeof m === 'object') m = m[en() ? 'en' : 'ko'] || m.ko || m.en; return String(m || ''); }
  function ago(t) {
    var s = Math.max(0, (Date.now() - (t || 0)) / 1000);
    if (s < 60) return L('방금', 'just now');
    if (s < 3600) return Math.floor(s / 60) + L('분 전', 'm ago');
    if (s < 86400) return Math.floor(s / 3600) + L('시간 전', 'h ago');
    if (s < 86400 * 30) return Math.floor(s / 86400) + L('일 전', 'd ago');
    var d = new Date(t); return d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate();
  }
  function writeHref(k) { return GB + '?p=' + P + '&k=' + k + '#write'; }

  /* ---- 상태 ---- */
  var items = null;   // null = 아직, [] = 없음/실패
  var qk = (root.getAttribute('data-q-k') || '').split(/[\s,]+/).filter(function (k) { return TAGS[k]; });

  /* ---- 그리기 ---- */
  root.innerHTML = '';
  var frame = el('div', 'px-frame'), pad = el('div', 'px-pad st-pad'); frame.append(pad); root.append(frame);

  function render() {
    pad.innerHTML = '';
    var mine = (items || []).filter(function (it) { return it && it.p === P && !it.r; });
    var n = items ? mine.length : null;

    // 머리: 제목 + 개수 + 모두 보기
    var head = el('div', 'st-head');
    var h = el('h2', 'px-label st-title', L('이 행성 이야기', 'Planet stories')); h.id = 'story-h';
    var more = el('a', 'st-more'); more.href = GB + '?p=' + P;
    var cnt = el('b', 'st-count', n == null ? '·' : String(n));
    more.append(cnt, el('span', '', L('모두 보기', 'See all')));
    more.setAttribute('aria-label', (n == null ? '' : n + ' ') + L('개 이야기 모두 보기', 'stories — see all'));
    more.addEventListener('click', function () { track('story-more'); });
    head.append(h, more); pad.append(head);
    root.setAttribute('aria-labelledby', 'story-h');

    // 질문 하나 (노트 본문 근거)
    var q = root.getAttribute(en() ? 'data-q-en' : 'data-q-ko'), why = root.getAttribute(en() ? 'data-why-en' : 'data-why-ko');
    if (q) {
      var qb = el('div', 'st-q');
      var qt = el('p', 'st-q-text', q);
      qb.append(qt);
      if (why) { var w = el('p', 'st-q-why'); var wt = el('span', 'px-tag is-gold', L('근거', 'Why')); w.append(wt, document.createTextNode(' ' + why)); qb.append(w); }
      pad.append(qb);
    }

    // 꼬리표 단추 3개
    var row = el('div', 'st-tags'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', L('이야기 남기기', 'Add a story'));
    ORDER.forEach(function (k) {
      var a = el('a', 'st-tag st-' + k + (qk.indexOf(k) >= 0 ? ' is-q' : '')); a.href = writeHref(k);
      a.style.setProperty('--tc', TAGS[k].c);
      var ic = el('span', 'st-tag-ic'); ic.append(sprite(TAGS[k].px)); a.append(ic, el('span', 'st-tag-t', TAGS[k][en() ? 'en' : 'ko']));
      a.addEventListener('click', function () { track('story-write', k); });
      row.append(a);
    });
    pad.append(row);

    // 카드
    var list = el('div', 'st-list');
    if (items == null) {
      for (var i = 0; i < SHOW; i++) list.append(el('div', 'st-card is-wait'));
      list.setAttribute('aria-busy', 'true');
    } else if (!mine.length) {
      var e = el('div', 'st-card is-empty');
      var sky = el('div', 'st-empty-sky'); sky.setAttribute('aria-hidden', 'true');
      for (var j = 0; j < 9; j++) { var s = el('i'); s.style.setProperty('--x', (7 + (j * 37) % 86) + '%'); s.style.setProperty('--y', (12 + (j * 53) % 70) + '%'); s.style.setProperty('--d', (j * .37 % 2).toFixed(2) + 's'); sky.append(s); }
      var big = el('div', 'st-empty-ic'); ORDER.forEach(function (k) { var a = el('a', 'st-empty-b'); a.href = writeHref(k); a.style.setProperty('--tc', TAGS[k].c); a.setAttribute('aria-label', TAGS[k][en() ? 'en' : 'ko']); a.title = TAGS[k][en() ? 'en' : 'ko']; a.append(sprite(TAGS[k].px)); a.addEventListener('click', function () { track('story-write', k); }); big.append(a); });
      e.append(sky, big, el('p', 'st-empty-t', L('첫 이야기를 띄워 주세요', 'Launch the first story')));
      list.append(e); list.classList.add('is-empty');
    } else {
      mine.slice(0, SHOW).forEach(function (it) { list.append(card(it)); });
      if (mine.length < SHOW) { // 남은 자리 하나는 '다음 이야기' 칸
        var add = el('div', 'st-card is-add'), ic = el('div', 'st-add-ic');
        ORDER.forEach(function (k) { var a = el('a', 'st-empty-b is-sm'); a.href = writeHref(k); a.style.setProperty('--tc', TAGS[k].c); a.setAttribute('aria-label', TAGS[k][en() ? 'en' : 'ko']); a.title = TAGS[k][en() ? 'en' : 'ko']; a.append(sprite(TAGS[k].px)); a.addEventListener('click', function () { track('story-write', k); }); ic.append(a); });
        add.append(ic, el('p', 'st-empty-t', L('다음 이야기는 당신 차례', 'The next story is yours'))); list.append(add);
      }
    }
    pad.append(list);
  }

  function card(it) {
    var k = tagOf(it), T = TAGS[k];
    var c = el('article', 'st-card st-' + k); c.style.setProperty('--tc', T.c);
    var top = el('div', 'st-top');
    var badge = el('span', 'st-badge'); badge.append(sprite(T.px)); badge.title = T[en() ? 'en' : 'ko']; badge.setAttribute('aria-label', T[en() ? 'en' : 'ko']); badge.setAttribute('role', 'img');
    var av = sprite(ICONS[Math.abs(it.i | 0) % ICONS.length], 'st-av');
    var nm = el('b', 'st-name', it.n || L('이름 없는 별', 'Unnamed star'));
    var tm = el('time', 'st-time', ago(it.t)); if (it.t) tm.dateTime = new Date(it.t).toISOString();
    top.append(badge, av, nm, tm);
    var body = el('p', 'st-msg', msg(it));
    var ft = el('div', 'st-foot');
    var lk = el('span', 'st-n'); lk.append(sprite(STAR), el('span', '', String(it.l || 0))); lk.setAttribute('aria-label', L('별 ', 'Stars ') + (it.l || 0));
    var rc = el('span', 'st-n'); rc.append(sprite(REPLY), el('span', '', String(it.rc || 0))); rc.setAttribute('aria-label', L('답글 ', 'Replies ') + (it.rc || 0));
    ft.append(lk, rc);
    c.append(top, body, ft);
    // 길면 접고, 눌러서 펼치기
    requestAnimationFrame(function () {
      if (body.scrollHeight > body.clientHeight + 2) {
        c.classList.add('can-open'); body.tabIndex = 0; body.setAttribute('role', 'button'); body.setAttribute('aria-expanded', 'false');
        var tog = function () { var o = c.classList.toggle('is-open'); body.setAttribute('aria-expanded', String(o)); };
        body.addEventListener('click', tog);
        body.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } });
      }
    });
    return c;
  }

  /* ---- 불러오기 ---- */
  function readCache() { try { var c = JSON.parse(sessionStorage.getItem(CACHE) || 'null'); if (c && Date.now() - c.t < TTL && Array.isArray(c.items)) return c.items; } catch (e) {} return null; }
  function load() {
    var c = readCache(); if (c) { items = c; render(); return; }
    var done = false, fail = function () { if (done) return; done = true; items = []; render(); };
    var tm = setTimeout(fail, 8000);
    fetch(API, { headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) {
        if (done) return; if (!j || !j.ok || !Array.isArray(j.items)) throw 0;
        clearTimeout(tm); done = true;
        // 캐시는 노트 8개가 같이 쓰므로 필요한 필드만 작게
        var slim = j.items.map(function (x) { return { id: x.id, n: x.n, m: x.m, i: x.i, p: x.p, k: x.k || '', r: x.r || 0, l: x.l || 0, rc: x.rc || 0, t: x.t }; });
        try { sessionStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), items: slim })); } catch (e) {}
        items = slim; render();
      })
      .catch(function () { clearTimeout(tm); fail(); });
  }

  render();
  var seen = false;
  function onSee() { if (seen) return; seen = true; track('story-view', NOTE); load(); }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); onSee(); } }, { threshold: 0.15 });
    io.observe(root);
  } else onSee();

  var lastLang = en();
  function relang() { if (lastLang === en()) return; lastLang = en(); render(); }
  addEventListener('cosmic:lang', relang);
  try { new MutationObserver(relang).observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] }); } catch (e) {}
})();
