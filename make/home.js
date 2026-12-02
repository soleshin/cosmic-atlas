/* COSMIC ATLAS · 내 행성 — 키우기 · 탐사 · 가꾸기
   window.CosmicHome = { mount(root, planet), visit(root, item) }
   planet = localStorage 'cosmic-atlas-myplanet' 의 { w, created }. 진행 상태는 같은 키의 home 필드(읽고-합쳐-쓰기).
   규칙 = 과학: 발견물의 한 줄은 home-research.md 에 출처가 있는 것만 [사실], 지어낸 것은 [상상].
   쉬었다 와도 손해 없음: 탐사선은 기다려 주고, 시설은 낡지 않고, 연속 보상·순위는 없다. 알림 권한도 묻지 않는다.
   world.js(CosmicWorld) 가 있으면 물리·행성 그림을 거기서 받는다. fun.js(CosmicFun) 가 있으면 별가루를 거기에 쌓는다. */
(function () {
  'use strict';
  var KEY = 'cosmic-atlas-myplanet', FASTKEY = 'cosmic-atlas-home-fast0';
  var doc = document, RM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var en = function () { return doc.documentElement.getAttribute('data-lang') === 'en'; };
  var T = function (ko, e) { return en() ? e : ko; };
  var track = function (t, v) { try { window.caTrack && caTrack('ui', v == null ? { t: t } : { t: t, v: String(v) }); } catch (e) {} };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var el = function (tag, cls, txt) { var e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  var btn = function (cls, label) { var b = el('button', cls); b.type = 'button'; if (label) b.setAttribute('aria-label', label); return b; };

  /* ---------- 시간: ?hfast=1 (localhost 에서만) 이면 600배 ---------- */
  var FAST = /[?&]hfast=1/.test(location.search) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 600 : 1;
  var fast0 = 0;
  function vnow() {
    if (FAST === 1) return Date.now();
    if (!fast0) { try { fast0 = Number(localStorage.getItem(FASTKEY)) || 0; } catch (e) {} if (!fast0) { fast0 = Date.now(); try { localStorage.setItem(FASTKEY, String(fast0)); } catch (e) {} } }
    return fast0 + (Date.now() - fast0) * FAST;
  }
  var ACC = 60;                       // 풍경의 낮밤은 60배 빠르게: 행성의 1시간 = 실제 1분
  var MIN = 60000;

  /* ---------- 작은 도구 ---------- */
  var B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (v) { return (v + 0.5) / 16; });
  var bay = function (x, y) { return B4[((y & 3) << 2) | (x & 3)]; };
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function h2(a, b) { var h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function vn(x, y, s) { var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = h2(xi + s * 57, yi), b = h2(xi + 1 + s * 57, yi), c = h2(xi + s * 57, yi + 1), d = h2(xi + 1 + s * 57, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  var fbm = function (x, y, s) { return vn(x, y, s) * 0.6 + vn(x * 2.1 + 9, y * 2.1 + 4, s) * 0.28 + vn(x * 4.3, y * 4.3 + 7, s) * 0.12; };
  var hex = function (c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; };
  var mix = function (a, b, p) { return [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p]; };
  var css = function (c) { return 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'; };
  var NIGHT = hex('#0b0822'), GOLD = '#ffd36e';

  /* ---------- 픽셀 그림: 글자 격자 → 캔버스 ---------- */
  function spr(g, rows, pal, x, y, flip) {
    for (var j = 0; j < rows.length; j++) { var r = rows[j]; for (var i = 0; i < r.length; i++) { var ch = r[i]; if (ch === '.' || ch === ' ') continue; var c = pal[ch]; if (!c) continue; g.fillStyle = c; g.fillRect(x + (flip ? r.length - 1 - i : i), y + j, 1, 1); } }
  }
  function sprCanvas(rows, pal, cls) { var c = el('canvas', 'hm-px' + (cls ? ' ' + cls : '')); c.width = rows[0].length; c.height = rows.length; c.setAttribute('aria-hidden', 'true'); spr(c.getContext('2d'), rows, pal, 0, 0); return c; }
  var UIP = { a: '#07051a', b: '#4b3196', c: '#b6aeea', d: '#fff3d6', y: '#ffd36e', o: '#ff8a4c', g: '#55d3a6', r: '#ff5fa2', k: '#17113f', w: '#ffffff', s: '#8a7fd6' };
  var ICON = {
    explore: ['....y....', '....y....', '..ccccc..', '.cdddddc.', '.cdkdkdc.', '.cdddddc.', 'bbbbbbbbb', '.a.a.a.a.', '.........'],
    codex:   ['.........', '.bbbbbbb.', '.bdddddb.', '.bdyyddb.', '.bdddddb.', '.bdccddb.', '.bdddddb.', '.bbbbbbb.', '.........'],
    build:   ['....o....', '...ooo...', '..ooooo..', '.ccccccc.', '.cdddddc.', '.cdyydkc.', '.cdyydkc.', '.ccccccc.', '.........'],
    friends: ['.........', '.cc......', 'cddc..oo.', 'cddc.oyyo', '.cc..oyyo', '......oo.', '..y......', '.yyy.....', '..y......'],
    dust:    ['...y...', '...y...', '.yydyy.', 'yydddyy', '.yydyy.', '...y...', '...y...'],
    clock:   ['.ccccc.', 'cdddddc', 'cddaddc', 'cddaadc', 'cdddddc', 'cdddddc', '.ccccc.'],
    cake:    ['...o...', '...y...', '.rrrrr.', '.rdrdr.', 'ccccccc', 'cdcdcdc', 'ccccccc'],
    sun:     ['...y...', '.y.y.y.', '..yyy..', 'yyydyyy', '..yyy..', '.y.y.y.', '...y...'],
    moon:    ['..ccc..', '.cdd...', 'cdd....', 'cdd....', 'cdd....', '.cdd..c', '..cccc.'],
    dusk:    ['.......', '..ooo..', '.oyyyo.', 'oyyyyyo', 'ccccccc', '.......', 'ccccccc'],
    star:    ['...y...', '...y...', 'yyyyyyy', '.yyyyy.', '..yyy..', '.yy.yy.', '.y...y.'],
    reply:   ['ccccccc', 'cdddddc', 'cdddddc', 'cdddddc', 'ccccccc', '..cc...', '..c....'],
    back:    ['...c...', '..cc...', '.cccccc', 'ccccccc', '.cccccc', '..cc...', '...c...'],
    wx:      ['..ccc..', '.cdddc.', 'cdddddc', 'ccccccc', '.s.s.s.', 's.s.s..', '.......'],
    pin:     ['..ooo..', '.oyyyo.', '.oyyyo.', '..ooo..', '...o...', '...o...', '.......']
  };
  function icon(name, cls) { return sprCanvas(ICON[name], UIP, 'hm-ic' + (cls ? ' ' + cls : '')); }

  /* 시설(12×12 안팎). Y = 창문(밤에 켜진다), L = 등불(밤에 깜박) */
  var BP = { a: '#07051a', k: '#17113f', b: '#2f2475', v: '#4b3196', s: '#8a7fd6', c: '#b6aeea', d: '#ebe8ff', w: '#ffffff', o: '#ff8a4c', e: '#b8501f', r: '#ff5fa2', g: '#55d3a6', G: '#2e8a66', t: '#7ad0ee', m: '#5a5a7a', n: '#8c8ca8' };
  var BSPR = {
    dome: ['....cccc....', '..ccddddcc..', '.cddddkkddc.', '.cdddkkdddc.', 'cddddkkddddc', 'cdddddddddds', 'ssssssssssss', 'svvvvYvvYvvs', 'svvvvvvvvvvs', 'aaaaaaaaaaaa'],
    green: ['...tttttt...', '..twtttttt..', '.twttttttwt.', 'tttGtttGtttt', 'ttGGGtGGGttt', 'ttGGGtGGGttt', 'tttetttetttt', 'cccccccccccc', 'cvvvvvvvvvvc', 'aaaaaaaaaaaa'],
    green0: ['...tttttt...', '..twtttttt..', '.twttttttwt.', 'tttttttttttt', 'tttttttttttt', 'tttttttttttt', 'tttetttetttt', 'cccccccccccc', 'cvvvvvvvvvvc', 'aaaaaaaaaaaa'],
    green1: ['...tttttt...', '..twtttttt..', '.twttttttwt.', 'tttttttttttt', 'tttttttttttt', 'tttGtttGtttt', 'tttetttetttt', 'cccccccccccc', 'cvvvvvvvvvvc', 'aaaaaaaaaaaa'],
    green3: ['...tttttt...', '..twtttttt..', '.twtrttrtwt.', 'ttrGrtrGrttt', 'ttGGGtGGGttt', 'ttGGGtGGGttt', 'tttetttetttt', 'cccccccccccc', 'cvvvvvvvvvvc', 'aaaaaaaaaaaa'],
    antenna: ['.d.......L..', '..d.....d...', '...d...d....', '....ddd.....', '...ddddd....', '..ddcccdd...', '....nmn.....', '....nmn.....', '...nnmnn....', '..ssssssss..', '.aaaaaaaaaa.'],
    flag: ['..moooo.....', '..mooooo....', '..moooooo...', '..mooooo....', '..moooo.....', '..m.........', '..m.........', '..m.........', '..m.........', '.sss........', 'aaaaa.......'],
    light: ['....LLL.....', '...sYYYs....', '...sssss....', '....ddd.....', '....rrr.....', '....ddd.....', '....rrr.....', '...ddddd....', '...rrrrr....', '..sssssss...', '.aaaaaaaaa..'],
    garage: ['............', '..nnnnnnnn..', '.nnnnnnnnnn.', 'nnnnnnnnnnnn', 'nmmmmmmmmmmn', 'nmkkkkkkkYmn', 'nmkkkkkkkkmn', 'nmkkcckkkkmn', 'nmkccaackkmn', 'aaaaaaaaaaaa'],
    rover: ['......d.....', '...y..d.....', '..ccccccc...', '.cdddddddc..', '.cdtdtdddc..', 'vvvvvvvvvvv.', 'aa.aa.aa.aa.', 'aa.aa.aa.aa.'],
    drone: ['ccc.....ccc.', '.m.......m..', '.mcccccccm..', '..cdddddc...', '..cdtdtdc...', '...ccccc....', '..m.....m...', '.aa.....aa..'],
    sub: ['......d.....', '.....cc.....', '..ccccccccc.', '.cdtdtdtdddc', 'ocddddddddc.', '.occccccccc.', '............'],
    orbiter: ['tt...d...tt.', 'tt..ccc..tt.', 'ttccdddcctt.', 'tt..cyc..tt.', 'tt...c...tt.', '.....c......'],
    hut: ['.ss.', 'sYYs', 'svvs'],
    pad: ['vsvsvsvsvsv']
  };

  /* 발견물 모양(11×11): a 어두움 · b 중간 · c 밝음 · d 반짝 */
  var FSH = {
    rock: ['...........', '....bbb....', '..bbcccb...', '.bbccccbb..', '.bcccccbbb.', 'abbccbbbba.', 'aabbbbbbaa.', '.aaabbaaa..', '..aaaaaa...', '...........', '...........'],
    shard: ['.....d.....', '....cc.....', '....ccb....', '...cccb....', '...ccbb....', '..cccbba...', '..ccbbba...', '.ccbbbaa...', '.cbbbaaa...', '..aaaaa....', '...........'],
    hair: ['.........c.', '.c......c..', '..c....c...', '...c..c..c.', '....cc..c..', '..c..cc.c..', '...c..cc...', '....c.c....', '.....c.....', '....aba....', '...aaaaa...'],
    spark: ['.....d.....', '.....c.....', '..c..c..c..', '...c.c.c...', '....ccc....', 'dcccccccccd', '....ccc....', '...c.c.c...', '..c..c..c..', '.....c.....', '.....d.....'],
    pool: ['...........', '...........', '..aaaaaaa..', '.abbbbbbba.', 'abbccccdbba', 'abcccdccbba', 'abbccccbbba', '.abbbbbbba.', '..aaaaaaa..', '...........', '...........'],
    plume: ['....d.d....', '...dcdcd...', '..dcccccd..', '...ccccc...', '....ccc....', '....ccc....', '.....c.....', '.....c.....', '....aba....', '..aabbbaa..', '.aaaaaaaaa.'],
    arch: ['...........', '...bbbbb...', '..bcccccb..', '.bccaaaccb.', '.bcaaaaacb.', 'bbcaadaacbb', 'bbaaaaaaabb', 'bbaaaaaaabb', 'bbaaaaaaabb', 'aaaaaaaaaaa', '...........'],
    crater: ['...........', '...........', '...ccccc...', '.ccbbbbbcc.', 'cbbaaaaabbc', 'cbaaaaaaabc', 'cbbaaaaabbc', '.ccbbbbbcc.', '...ccccc...', '...........', '...........'],
    core: ['...ccccc...', '..cdddddc..', '..bcccccb..', '..bbbbbbb..', '..bcccccb..', '..baaaaab..', '..bcccccb..', '..bbbbbbb..', '..bcccccb..', '..abbbbba..', '...aaaaa...'],
    wave: ['...........', '.....c.....', '.....c.....', '....cc..c..', '.c..cc..c..', 'ccc.cbc.cc.', '.c.ccbccc.c', '....b.bc...', '....b..c...', '.......c...', 'aaaaaaaaaaa'],
    lines: ['...........', '.cc.....cc.', 'c..cc.cc..c', '.....c.....', '.bb.....bb.', 'b..bb.bb..b', '.....b.....', '.cc.....cc.', 'c..cc.cc..c', '.....c.....', '...........'],
    spots: ['...........', '..bbbbbbb..', '.bccbcccbb.', 'bcdacbcacbb', 'bccbcccbcbb', 'bbccadccbbb', 'bcbccccbacb', 'bcacbccbbbb', '.bbbbacbbb.', '..bbbbbbb..', '...........'],
    grains: ['...........', '..c.....d..', '.....c.....', '.d......c..', '....d......', '..c....c...', '......c..d.', '.c..d......', '.......c...', '...c....c..', '...........'],
    heart: ['...........', '..cc...cc..', '.cddc.cccc.', 'cdccccccbbc', 'cccccccbbbc', 'ccccccbbbbc', '.ccccbbbbc.', '..cccbbbc..', '...ccbbc...', '....cbc....', '.....c.....'],
    boulder: ['...........', '...........', '....ccc....', '..ccdddcc..', '.ccddccccb.', '.cdcccccbb.', 'ccccccbbbbb', 'cccbbbbbbbb', '.bbbbbbbba.', 'aaaaaaaaaaa', '...........'],
    cells: ['...........', '.bbb.bbbb..', 'bcccbccccb.', 'bcdcbccdcb.', 'bcccbccccb.', '.bbbbbbbbb.', 'bccccbcccb.', 'bcdccbcdcb.', 'bccccbcccb.', '.bbbb.bbb..', '...........'],
    mound: ['.....d.....', '....d.d....', '.....d.....', '....bcb....', '...bcccb...', '..bbcccbb..', '.bbccaccbb.', '.bcccaaccb.', 'bbccaaaccbb', 'aaaaaaaaaaa', '...........'],
    fossil: ['...........', '..bbbbbbb..', '.bbcccccbb.', 'bbcbbbbbcbb', 'bcbbcccbbcb', 'bcbcbdbcbcb', 'bcbcbbbcbcb', 'bcbbcccbbcb', 'bbcbbbbbcbb', '.bbcccccbb.', '..bbbbbbb..'],
    drops: ['...ccccc...', '..cdddddc..', '.ccccccccc.', '..ccccccc..', '...........', '..b...b....', '.....b...b.', '...b....b..', '.b....b....', '....b....b.', '...........'],
    layers: ['...........', '.ccccccccc.', '.cdccdcccc.', '.bbbbbbbbb.', '.bcbbbcbbb.', '.aaaaaaaaa.', '.abaabaaba.', '.bbbbbbbbb.', '.cccccdccc.', '.aaaaaaaaa.', '...........']
  };
  var FP = {
    black: ['#17113f', '#3a3346', '#8c8290', '#ffffff'], red: ['#3d1d26', '#8a1c12', '#e0461c', '#ffe9a0'], gold: ['#5a2a2a', '#b0661e', '#ffd36e', '#fff4c8'],
    fire: ['#3d1d26', '#e0461c', '#ff9a3c', '#ffe9a0'], tan: ['#2a1628', '#a85a34', '#d99258', '#fff3d6'], grey: ['#1d1830', '#5f5666', '#bdb3b8', '#ffffff'],
    sea: ['#0a0f3a', '#1b56a0', '#3488cc', '#d8ecff'], teal: ['#0a2a3a', '#2e8a66', '#55d3a6', '#e8fff4'], ice: ['#2a2f66', '#5670a8', '#d8ecff', '#ffffff'],
    pink: ['#3a2440', '#7a5068', '#e8c8b4', '#fff2e6'], rose: ['#3a2440', '#b04a78', '#ff9cc4', '#fff2e6'], white: ['#2a2f66', '#9cbbe2', '#ffffff', '#ffd36e'], amber: ['#2a1420', '#8a5a30', '#e09a3a', '#fff0c0']
  };
  function findIcon(f, dim) { var p = FP[f.pal], pal = dim ? { a: '#17113f', b: '#241b5c', c: '#2f2475', d: '#2f2475' } : { a: p[0], b: p[1], c: p[2], d: p[3] }; return sprCanvas(FSH[f.sh], pal, 'hm-fi'); }

  /* ---------- 발견물: 행성 종류마다 7칸(흔함 3 · 드묾 3 · 희귀 1). r 희귀도 1~3, k 'F' 사실 / 'I' 상상, src 는 home-research.md ---------- */
  var FINDS = {
    lava: [
      { id: 'obsidian', r: 1, k: 'F', sh: 'shard', pal: 'black', n: ['흑요석', 'Obsidian'], s: ['흑요석은 화산 유리입니다. 매끈하고 검습니다.', 'Obsidian is volcanic glass. Smooth and dark.'], src: 'USGS' },
      { id: 'crust', r: 1, k: 'F', sh: 'rock', pal: 'red', n: ['식은 용암 껍질', 'Cooled lava crust'], s: ['현무암은 약 1,400~1,500 K에서 녹습니다. 그 아래로 식으면 검게 굳습니다.', 'Basalt melts near 1,400–1,500 K. Below that it sets black.'], src: 'make/research.md' },
      { id: 'sulfur', r: 1, k: 'F', sh: 'grains', pal: 'gold', n: ['유황 서리', 'Sulfur frost'], s: ['이오의 붉은 퇴적물은 갓 뿜어진 것입니다. 몇 해 안에 노랗거나 하얗게 바뀝니다.', 'Io’s red deposits are fresh. Within a few years they turn yellow or white.'], src: 'SDSU · Galileo' },
      { id: 'pele', r: 2, k: 'F', sh: 'hair', pal: 'gold', n: ['펠레의 머리카락', 'Pele’s hair'], s: ['용암이 터질 때 실처럼 늘어난 화산 유리입니다. 바람을 타고 멀리 갑니다.', 'Threads of volcanic glass drawn out as lava bursts. Wind carries them far.'], src: 'USGS' },
      { id: 'lake', r: 2, k: 'F', sh: 'pool', pal: 'fire', n: ['용암 호수', 'Lava lake'], s: ['갈릴레오 탐사선이 잰 이오의 용암은 평균 약 1,600 °C입니다.', 'Galileo measured Io’s active lavas at about 1,600 °C on average.'], src: 'SDSU · Galileo NIMS' },
      { id: 'plume', r: 2, k: 'F', sh: 'plume', pal: 'fire', n: ['분출 기둥', 'Eruption plume'], s: ['1979년 보이저 1호는 이오에서 약 300 km 높이의 분출 기둥을 보았습니다.', 'In 1979 Voyager 1 saw a plume about 300 km high on Io.'], src: 'SDSU · Voyager 1' },
      { id: 'tube', r: 3, k: 'I', sh: 'arch', pal: 'red', n: ['용암 동굴', 'Lava tube'], s: ['겉만 굳고 속이 흘러 빠진 긴 굴입니다. 이 행성에서 가장 서늘한 주소입니다.', 'A tunnel left when the crust set and the inside drained. The coolest address on this world.'], src: '' }
    ],
    rock: [
      { id: 'crater', r: 1, k: 'F', sh: 'crater', pal: 'grey', n: ['충돌구', 'Impact crater'], s: ['크레이터가 드문 유로파의 표면은 4천만~9천만 년으로 젊습니다. 크레이터 수는 땅의 나이를 알려 줍니다.', 'Europa’s crater-poor surface is young: 40–90 million years. Crater counts date a surface.'], src: 'NASA Europa' },
      { id: 'core', r: 1, k: 'F', sh: 'core', pal: 'tan', n: ['암석 코어', 'Rock core'], s: ['퍼서비어런스는 시료관 43개를 싣고 갔습니다. 2025년 9월까지 암석 코어 27개를 담았습니다.', 'Perseverance carries 43 tubes. By September 2025 it had filled 27 rock cores.'], src: 'NASA Mars 2020' },
      { id: 'quake', r: 1, k: 'F', sh: 'wave', pal: 'amber', n: ['땅울림 기록', 'Quake record'], s: ['인사이트는 2019년 4월 첫 화성 지진을 기록했습니다. 화성의 핵이 녹아 있다는 것도 확인했습니다.', 'InSight recorded the first marsquake in April 2019 and confirmed that Mars has a molten core.'], src: 'NASA InSight' },
      { id: 'tracks', r: 2, k: 'F', sh: 'lines', pal: 'tan', need: 'air', n: ['회오리 자국', 'Dust devil tracks'], s: ['화성 궤도선 사진에는 먼지 회오리가 지나간 길이 줄무늬로 남아 있습니다.', 'Orbiter images of Mars show streaks where dust devils passed.'], src: 'NASA MRO HiRISE' },
      { id: 'ripples', r: 2, k: 'F', sh: 'lines', pal: 'amber', n: ['물결 자국', 'Ripple marks'], s: ['큐리오시티는 2023년, 옛 호수 바닥에 남은 물결 자국을 찾았습니다.', 'In 2023 Curiosity found ripples left on the floor of an ancient lake.'], src: 'NASA Curiosity' },
      { id: 'organics', r: 2, k: 'F', sh: 'layers', pal: 'tan', n: ['이암 속 유기물', 'Organics in mudstone'], s: ['큐리오시티는 옛 호수 바닥 암석에서 탄소 10~12개짜리 유기 분자를 찾았습니다(2025).', 'Curiosity found organic molecules with 10–12 carbons in ancient lakebed rock (2025).'], src: 'NASA/JPL · PNAS 2025' },
      { id: 'leopard', r: 3, k: 'F', sh: 'spots', pal: 'tan', n: ['표범 무늬 암석', 'Leopard-spot rock'], s: ['화성 ‘체야바 폭포’ 암석의 표범 무늬에는 비비아나이트와 그레이가이트가 있습니다. 2025년 ‘잠재적 생명 흔적’으로 발표되었습니다.', 'The leopard spots on Mars’s “Cheyava Falls” rock hold vivianite and greigite. Reported in 2025 as a potential biosignature.'], src: 'NASA/JPL · Nature 2025' }
    ],
    ocean: [
      { id: 'salt', r: 1, k: 'F', sh: 'spark', pal: 'white', n: ['소금 결정', 'Salt crystal'], s: ['유로파의 얼음 아래에는 지구 바다 전체의 두 배가 넘는 소금물이 있습니다.', 'Under Europa’s ice lies more than twice the salt water of all Earth’s oceans.'], src: 'NASA Europa' },
      { id: 'sand', r: 1, k: 'F', sh: 'lines', pal: 'amber', n: ['물결 무늬 모래', 'Rippled sand'], s: ['물결 자국은 물이 머문 증거입니다. 큐리오시티가 2023년 화성의 옛 호수에서 찾았습니다.', 'Ripples show that water stayed. Curiosity found them in an ancient Martian lake in 2023.'], src: 'NASA Curiosity' },
      { id: 'sediment', r: 1, k: 'F', sh: 'core', pal: 'teal', n: ['퇴적층 코어', 'Sediment core'], s: ['퍼서비어런스의 ‘사파이어 캐니언’ 시료는 폭 400 m 옛 강 골짜기의 퇴적암에서 나왔습니다.', 'Perseverance’s “Sapphire Canyon” core came from sedimentary rock in a 400 m wide ancient river valley.'], src: 'NASA/JPL 2025' },
      { id: 'vent', r: 2, k: 'F', sh: 'mound', pal: 'sea', n: ['열수구', 'Hydrothermal vent'], s: ['엔셀라두스의 실리카 알갱이는 90 °C가 넘는 물에서 생깁니다. 바다 밑 열수 활동의 흔적입니다.', 'Enceladus’s silica grains form in water above 90 °C: a trace of seafloor hydrothermal activity.'], src: 'NASA/JPL · Nature 2015' },
      { id: 'trench', r: 2, k: 'F', sh: 'pool', pal: 'sea', n: ['깊은 해구', 'Deep trench'], s: ['유로파의 바다는 깊이 60~150 km로 추정됩니다.', 'Europa’s ocean is estimated to be 60–150 km deep.'], src: 'NASA Europa' },
      { id: 'rain', r: 2, k: 'F', sh: 'drops', pal: 'sea', n: ['비구름 기록', 'Rain record'], s: ['타이탄에는 메테인 비가 내려 호수와 바다를 채웁니다. 지구의 물 순환과 닮았습니다.', 'On Titan, methane rain refills lakes and seas, much like Earth’s water cycle.'], src: 'NASA Cassini' },
      { id: 'microbe', r: 3, k: 'I', sh: 'fossil', pal: 'teal', need: 'hz', n: ['미생물 화석 후보', 'Microfossil candidate'], s: ['‘잠재적 생명 흔적’은 생물이 만들었을 수 있어 더 조사해야 하는 것을 뜻합니다(NASA). 이 돌은 아직 후보입니다.', 'A “potential biosignature” may have a biological origin and needs more study (NASA). This stone remains a candidate.'], src: 'NASA/JPL 2025' }
    ],
    ice: [
      { id: 'ridge', r: 1, k: 'F', sh: 'lines', pal: 'ice', n: ['얼음 능선', 'Ice ridge'], s: ['유로파는 태양계에서 가장 매끈한 고체 천체입니다. 가까이 보면 금·능선·띠가 가득합니다.', 'Europa is the smoothest solid body in the solar system. Up close it is full of cracks, ridges and bands.'], src: 'NASA Europa' },
      { id: 'plate', r: 1, k: 'F', sh: 'cells', pal: 'ice', n: ['젊은 얼음판', 'Young ice plate'], s: ['유로파 표면의 나이는 약 4천만~9천만 년입니다. 크레이터가 드뭅니다.', 'Europa’s surface is about 40–90 million years old, with few craters.'], src: 'NASA Europa' },
      { id: 'boulder', r: 1, k: 'F', sh: 'boulder', pal: 'ice', n: ['얼음 바위', 'Ice boulder'], s: ['타이탄(94 K)에서 물 얼음은 바위처럼 단단합니다. 하위헌스는 2005년 얼음 바위 벌판에 내렸습니다.', 'At Titan’s 94 K, water ice is hard as rock. Huygens landed on a plain of ice boulders in 2005.'], src: 'OpenStax Astronomy 2e' },
      { id: 'cryo', r: 2, k: 'F', sh: 'plume', pal: 'ice', n: ['얼음 화산 흔적', 'Cryovolcano trace'], s: ['허블 관측은 유로파가 물을 우주로 뿜을 수 있음을 시사합니다. 유로파 클리퍼가 2030년 4월 도착해 찾습니다.', 'Hubble data suggest Europa may vent water into space. Europa Clipper arrives in April 2030 to look.'], src: 'NASA Europa Clipper' },
      { id: 'echo', r: 2, k: 'F', sh: 'wave', pal: 'ice', n: ['얼음 밑 바다 신호', 'Ocean echo'], s: ['유로파의 얼음 껍질은 약 15~25 km입니다. 그 아래에 바다가 있습니다.', 'Europa’s ice shell is about 15–25 km thick, with an ocean beneath.'], src: 'NASA Europa' },
      { id: 'mlake', r: 2, k: 'F', sh: 'pool', pal: 'amber', need: 'thick', n: ['메테인 호수', 'Methane lake'], s: ['타이탄의 극지에는 메테인·에테인 호수와 바다가 있습니다. 카시니가 햇빛 반짝임을 찍었습니다.', 'Titan’s poles hold lakes and seas of methane and ethane. Cassini caught sunlight glinting off them.'], src: 'NASA Cassini' },
      { id: 'silica', r: 3, k: 'F', sh: 'grains', pal: 'white', n: ['실리카 알갱이', 'Silica grains'], s: ['엔셀라두스가 뿜은 알갱이 속 실리카는 6~9 nm입니다. 바다 밑 뜨거운 물의 흔적입니다.', 'Silica in Enceladus’s plume grains is 6–9 nm across: a trace of hot water at the seafloor.'], src: 'NASA/JPL · Nature 2015' }
    ],
    frost: [
      { id: 'plain', r: 1, k: 'F', sh: 'cells', pal: 'pink', n: ['질소 얼음 평원', 'Nitrogen ice plain'], s: ['명왕성의 스푸트니크 평원은 질소가 주성분인 얼음으로 차 있습니다.', 'Pluto’s Sputnik Planitia is filled with nitrogen-dominated ice.'], src: 'NASA New Horizons · Nature 2016' },
      { id: 'shine', r: 1, k: 'F', sh: 'spark', pal: 'pink', n: ['반짝 서리', 'Bright frost'], s: ['트리톤은 빛의 약 80%를 반사합니다. 표면 온도는 35~40 K입니다.', 'Triton reflects about 80% of light. Its surface is 35–40 K.'], src: 'OpenStax Astronomy 2e' },
      { id: 'cap', r: 1, k: 'F', sh: 'boulder', pal: 'white', n: ['극관 서리', 'Polar cap frost'], s: ['트리톤의 남극관은 지난 겨울에 쌓인 질소 서리로 보입니다.', 'Triton’s southern cap appears to be nitrogen frost laid down last winter.'], src: 'OpenStax Astronomy 2e' },
      { id: 'haze', r: 2, k: 'F', sh: 'drops', pal: 'pink', n: ['엷은 안개층', 'Thin haze layer'], s: ['트리톤의 대기압은 100만 분의 16 bar입니다. 그 정도로도 엷은 안개층이 뜹니다.', 'Triton’s air pressure is 16 millionths of a bar. That is enough for thin haze layers.'], src: 'OpenStax Astronomy 2e' },
      { id: 'cellsN', r: 2, k: 'F', sh: 'cells', pal: 'rose', n: ['대류 무늬', 'Convection cells'], s: ['명왕성의 질소 얼음은 16~48 km 크기 세포로 뒤섞입니다. 속도는 손톱이 자라는 정도입니다.', 'Pluto’s nitrogen ice churns in cells 16–48 km wide, about as fast as fingernails grow.'], src: 'NASA New Horizons · Nature 2016' },
      { id: 'geyser', r: 2, k: 'F', sh: 'plume', pal: 'pink', n: ['질소 간헐천', 'Nitrogen geyser'], s: ['트리톤에서는 햇빛에 데워진 질소가 약 10 km 높이로 솟습니다.', 'On Triton, sun-warmed nitrogen rises in plumes about 10 km high.'], src: 'OpenStax Astronomy 2e' },
      { id: 'heart', r: 3, k: 'I', sh: 'heart', pal: 'rose', n: ['하트 모양 평원', 'Heart-shaped plain'], s: ['명왕성 지형의 이름 주제는 2017년 IAU가 정했습니다: 저승의 신화, 탐험가, 우주선. 이 평원의 명명권은 발견자에게 있습니다.', 'The IAU set Pluto’s naming themes in 2017: underworld myths, explorers, spacecraft. Naming rights for this plain go to the finder.'], src: 'IAU 2017' }
    ]
  };
  /* 기다리는 동안 돌아가는 한 줄(모두 사실, 출처는 home-research.md) */
  var WAITF = {
    lava: [['이오에서 활동 중인 화산 중심은 약 70곳입니다.', 'Io has about 70 active volcanic centers.'], ['이오 표면에서 유황은 약 500 °C에 끓습니다.', 'On Io’s surface, sulfur boils at about 500 °C.'], ['이오의 용암은 평균 약 1,600 °C입니다. 착륙 대신 궤도를 택한 이유입니다.', 'Io’s lavas average about 1,600 °C. Hence the orbiter, not a lander.']],
    rock: [['화성 전체를 덮는 먼지 폭풍은 6~8년에 한 번꼴로 옵니다.', 'Dust storms that circle all of Mars come once every six to eight years.'], ['오퍼튜니티는 화성에서 거의 15년을 일했습니다.', 'Opportunity worked on Mars for almost 15 years.'], ['화성 궤도선 사진 11만 장을 이어 붙인 지도가 있습니다. 회오리 자국까지 보입니다.', 'One Mars mosaic stitches 110,000 orbiter images. Dust devil tracks included.']],
    ocean: [['엔셀라두스의 바다는 깊이 약 10 km, 그 위 얼음은 30~40 km입니다.', 'Enceladus’s ocean is about 10 km deep under 30–40 km of ice.'], ['타이탄의 한 계절은 지구의 약 7.5년입니다.', 'One season on Titan lasts about 7.5 Earth years.'], ['유로파의 바다는 지구 바다 전체의 두 배가 넘습니다.', 'Europa holds more than twice the water of Earth’s oceans.']],
    ice: [['유로파의 대기압은 지구의 약 1천억 분의 1입니다.', 'Europa’s air pressure is about 100 billionth of Earth’s.'], ['타이탄의 모래언덕은 높이 약 100 m, 길이 수백 km입니다.', 'Titan’s dunes stand about 100 m high and run for hundreds of kilometers.'], ['하위헌스는 타이탄 표면에서 1시간 넘게 자료를 보냈습니다. 배터리가 다할 때까지였습니다.', 'Huygens kept sending data from Titan’s surface for over an hour, until its batteries ran out.']],
    frost: [['명왕성의 얼음 세포는 약 50만 년마다 겉면을 새로 갑니다.', 'Pluto’s ice cells renew their surfaces about every 500,000 years.'], ['트리톤의 표면은 35~40 K입니다. 탐사선이 가 본 곳 가운데 가장 춥습니다.', 'Triton’s surface is 35–40 K, the coldest yet visited by a spacecraft.'], ['명왕성의 질소 얼음은 한 해에 몇 cm 움직입니다. 탐사선보다 느립니다.', 'Pluto’s nitrogen ice moves a few centimeters a year. Slower than the probe.']],
    any: [['드래곤플라이는 2028년 7월 발사, 2034년 타이탄 도착 예정입니다. 회전날개는 8개입니다.', 'Dragonfly launches in July 2028 and reaches Titan in 2034. It has eight rotors.'], ['퍼서비어런스의 시료관은 43개입니다. 그중 5개는 오염을 가려내는 빈 관입니다.', 'Perseverance carries 43 tubes. Five are blank witness tubes that flag contamination.']]
  };
  var KINDS = ['lava', 'rock', 'ocean', 'ice', 'frost'];
  var KNAME = { lava: ['용암 행성', 'Lava world'], rock: ['메마른 행성', 'Dry world'], ocean: ['바다 행성', 'Ocean world'], ice: ['얼음 행성', 'Ice world'], frost: ['서리 행성', 'Frost world'] };
  var ALLF = {}; KINDS.forEach(function (k) { FINDS[k].forEach(function (f) { f.kind = k; ALLF[f.id] = f; }); });

  /* ---------- 시설 6종 · 자리 6칸 ---------- */
  /* f = world.js 의 대표 장식 번호(1 깃발 · 2 돔 · 3 등대 · 4 망원경 · 5 로켓 · 6 나무): 가장 가까운 것에 맞춘다 */
  var BUILD = [
    { id: 'flag', cost: 5, f: 1, n: ['깃발', 'Flag'], e: ['첫 발자국 표시', 'First footprint marker'] },
    { id: 'antenna', cost: 12, f: 4, n: ['전파 안테나', 'Radio antenna'], e: ['탐사 시간 −25%', 'Trips 25% shorter'] },
    { id: 'garage', cost: 15, f: 5, n: ['로버 차고', 'Rover garage'], e: ['희귀 발견 확률 ×1.5', 'Rare finds ×1.5'] },
    { id: 'green', cost: 18, f: 6, n: ['온실', 'Greenhouse'], e: ['생명가능지대의 바다 행성에서 발아', 'Sprouts on habitable-zone ocean worlds'] },
    { id: 'dome', cost: 20, f: 2, n: ['관측 돔', 'Observatory dome'], e: ['밤하늘 관측', 'Night sky watch'] },
    { id: 'light', cost: 25, f: 3, n: ['등대', 'Lighthouse'], e: ['탐사선 귀환 신호', 'Probe return signal'] }
  ];
  var BMAP = {}; BUILD.forEach(function (b) { BMAP[b.id] = b; });
  var NSLOT = 6, PADCOL = 3, NCOL = 7;
  var slotCol = function (i) { return i < PADCOL ? i : i + 1; };

  /* ---------- 탐사 ---------- */
  var TRIPS = [
    { id: 's', min: 2, n: 1, tiles: 1, dust: 2, rare: 0.04, n2: ['가까이', 'Near'] },
    { id: 'm', min: 30, n: 2, tiles: 2, dust: 4, rare: 0.08, n2: ['멀리', 'Far'] },
    { id: 'l', min: 180, n: 3, tiles: 3, dust: 8, rare: 0.14, n2: ['깊이', 'Deep'] }
  ];
  var VEH = { rover: ['로버', 'Rover'], drone: ['드론', 'Drone'], sub: ['잠수정', 'Submersible'], orbiter: ['궤도선', 'Orbiter'] };
  function vehicleFor(kind, at, trip) {
    if (kind === 'lava') return 'orbiter';                       // 표면이 녹아 있다: 궤도에서 본다
    if (kind === 'ocean') return trip === 's' ? 'drone' : 'sub';
    if (trip === 'l' && at === 2) return 'drone';                // 두꺼운 대기 = 날기 좋다(타이탄의 드래곤플라이)
    return 'rover';
  }
  var MW = 6, MH = 4, NT = MW * MH;
  var STAGES = [['미지의 행성', 'Unknown world'], ['첫 착륙', 'First landing'], ['전초기지', 'Outpost'], ['관측소', 'Observatory'], ['작은 마을', 'Small town'], ['별빛 마을', 'Starlit town']];
  var STAGE_AT = [0, 1, 8, 20, 34, 50], LIGHTS = [0, 1, 3, 6, 10, 15];

  /* ---------- 저장: 읽고-합쳐-쓰기 ---------- */
  function readAll() { try { var v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } }
  function fresh(h) {
    h = h && typeof h === 'object' ? h : {};
    return { v: 1, dust: Number(h.dust) || 0, spent: Number(h.spent) || 0, exp: h.exp || null, map: Array.isArray(h.map) && h.map.length === NT ? h.map : new Array(NT).fill(0),
      finds: h.finds || {}, built: h.built || {}, stage: Number(h.stage) || 0, gift: h.gift || '', games: h.games || {}, gb: h.gb || {}, bd: Number(h.bd) || 0,
      obs: Number(h.obs) || 0, obsN: Number(h.obsN) || 0, trips: Number(h.trips) || 0, dry: Number(h.dry) || 0, done: h.done || {}, bloom: h.bloom || 0, hello: h.hello || 0 };
  }

  /* ---------- 행성 물리 ---------- */
  function physics(w) {
    var d = null; try { d = window.CosmicWorld ? CosmicWorld.describe(w, en() ? 'en' : 'ko') : null; } catch (e) {}
    if (!d) d = { tC: 15, state: 'rock', hz: 'in', hzIn: false, lock: 'no', year: 365, yearText: '365', starSize: 1, twin: null, calc: { light: 1, starRGB: [255, 240, 220], skyRGB: [120, 170, 255], w: { at: 1 } } };
    var kind = FINDS[d.state] ? d.state : 'rock', at = (d.calc && d.calc.w) ? d.calc.w.at : (Number(w && w.at) || 0);
    var seed = hashStr(String((w && w.nm) || '') + (w && w.s) + (w && w.a));
    var locked = d.lock === 'yes' || d.lock === 'likely';
    var rotH = locked ? d.year * 24 : 9 + seed % 30;          // [상상] 고정되지 않은 행성의 하루: 9~38시간 사이에서 이름이 정한다
    return { d: d, kind: kind, at: at, seed: seed, locked: locked, rotH: rotH, dayMs: rotH * 3600000 / ACC, yearMs: Math.max(3600000, d.year * 86400000),
      star: (d.calc && d.calc.starRGB) || [255, 240, 220], sky: (d.calc && d.calc.skyRGB) || [120, 170, 255], lightAmt: (d.calc && d.calc.light) || 1 };
  }
  function fmtDur(ms) {
    var m = Math.max(0, Math.ceil(ms / MIN));
    if (m < 60) return m + T('분', ' min');
    var h = Math.floor(m / 60); if (h < 48) return h + T('시간', ' h') + (m % 60 && h < 6 ? ' ' + (m % 60) + T('분', ' min') : '');
    var dd = Math.round(h / 24); if (dd < 730) return dd + T('일', ' d');
    return (dd / 365.25).toFixed(dd < 3650 ? 1 : 0) + T('년', ' yr');
  }

  /* ---------- 풍경 팔레트 ---------- */
  var SC = {
    lava: { far: ['#1e0f1a', '#3d1d26'], gr: ['#160b16', '#2a1420', '#3d1d26', '#5a2a2a'] },
    rock0: { far: ['#2a2538', '#5f5666'], gr: ['#3a3346', '#5f5666', '#8c8290', '#bdb3b8'] },
    rock: { far: ['#6a3426', '#a85a34'], gr: ['#6a3426', '#a85a34', '#d99258', '#f4c890'] },
    ocean: { far: ['#2e5a34', '#5e8a42'], gr: ['#5e8a42', '#8aa052', '#c8b878', '#ecdc9c'], sea: ['#10306e', '#1b56a0', '#3488cc', '#8ccfee'] },
    ice: { far: ['#4a62a0', '#9cbbe2'], gr: ['#5670a8', '#9cbbe2', '#d8ecff', '#ffffff'] },
    frost: { far: ['#7a5068', '#c08a8a'], gr: ['#7a5068', '#c08a8a', '#e8c8b4', '#fff2e6'] }
  };
  Object.keys(SC).forEach(function (k) { var o = SC[k]; o.far = o.far.map(hex); o.gr = o.gr.map(hex); if (o.sea) o.sea = o.sea.map(hex); });
  var GLOW = ['#8a1c12', '#e0461c', '#ff9a3c', '#ffe9a0'];

  /* ---------- 풍경 그리기(공용: 내 행성 · 구경) ---------- */
  function Scene(cv, P, opt) {
    opt = opt || {};
    var g = cv.getContext('2d'), W = 0, H = 0, hz = 0, gy = [], ridge = [], peak = { x: 0, y: 0 }, cracks = [], stars = [], lightsPos = [];
    var skyC = doc.createElement('canvas'), terC = doc.createElement('canvas'), bk = '';
    var pal = SC[P.kind === 'rock' && P.at === 0 ? 'rock0' : P.kind];
    function layout(cssW) {
      var scale = Math.max(2, Math.round(cssW / 132)); W = Math.max(96, Math.ceil(cssW / scale)); H = Math.round(W * (cssW < 520 ? 0.74 : 0.6));
      cv.width = W; cv.height = H; skyC.width = terC.width = W; skyC.height = terC.height = H; hz = Math.round(H * 0.52); bk = '';
      var s = P.seed % 911, x, best = 1e9; gy = []; ridge = []; cracks = []; stars = []; lightsPos = [];
      for (x = 0; x < W; x++) {
        var n = fbm(x * 0.045, 0.3, s), r;
        if (P.kind === 'lava') { var c1 = Math.abs(x - W * 0.24), c2 = Math.abs(x - W * 0.8); r = Math.max(0, H * 0.24 - c1 * 0.75) + Math.max(0, H * 0.14 - c2 * 0.6) + n * 5; }
        else if (P.kind === 'rock') r = Math.round((n - 0.3) * 4) * (H * 0.045) + H * 0.05 + vn(x * 0.3, 2, s) * 1.5;
        else if (P.kind === 'ocean') r = Math.max(0, (fbm(x * 0.06, 5, s) - 0.56) * H * 0.9);
        else if (P.kind === 'ice') r = Math.abs(fbm(x * 0.09, 1, s) - 0.5) * H * 0.55 + H * 0.02;
        else r = n * H * 0.14;
        ridge[x] = Math.round(hz - Math.max(0, r)); if (ridge[x] < best) { best = ridge[x]; peak = { x: x, y: ridge[x] }; }
        gy[x] = Math.round(H * 0.7 + (fbm(x * 0.05, 9, s) - 0.5) * 5);
      }
      if (P.kind === 'lava') { peak = { x: Math.round(W * 0.24), y: ridge[Math.round(W * 0.24)] }; for (x = 0; x < W; x++) for (var y = gy[x] + 2; y < H; y++) { if (Math.abs(fbm(x * 0.11, y * 0.22, s + 3) - 0.5) < 0.028) cracks.push([x, y]); } }
      for (var i = 0; i < 46; i++) stars.push([Math.floor(h2(i, s) * W), Math.floor(h2(i + 99, s) * hz * 0.98), h2(i, s + 5)]);
      for (i = 0; i < 15; i++) { var lx = Math.floor((0.06 + h2(i + 7, s + 2) * 0.88) * W); lightsPos.push(i < 6 ? [lx, gy[lx] - 1 - Math.floor(h2(i, s + 8) * 3)] : [lx, hz + 2 + Math.floor(h2(i, s + 8) * Math.max(1, gy[lx] - hz - 6))]); }
    }
    function sunAt(ph) {
      if (P.locked) return { x: W * 0.74, y: hz - 1, alt: 0.04 };
      var a = Math.sin(ph * Math.PI * 2);
      return { x: W * (0.1 + 0.8 * ((ph % 1) / 0.5)), y: hz - a * H * 0.25, alt: a };
    }
    function light(alt) { return clamp((alt + 0.16) / 0.5, 0, 1); }
    function tintOf(L) { var s = P.star; return [0.6 + 0.4 * s[0] / 255, 0.6 + 0.4 * s[1] / 255, 0.6 + 0.4 * s[2] / 255].map(function (v) { return v * (0.42 + 0.58 * L); }); }
    function rebuild(L, tw) {
      var dim = clamp(0.55 + 0.18 * Math.log10(Math.max(1e-4, P.lightAmt)) + 0.45, 0.4, 1), Ls = L * dim;
      var top, hor, x, y, o, c;
      if (P.at === 0) { top = [4, 3, 14]; hor = [11, 8, 34]; }
      else {
        var day = P.at === 2 ? (P.d.tC > 150 ? hex('#8a5a30') : hex('#a87034')) : P.sky.map(function (v) { return v * 0.72; });
        var dayH = P.at === 2 ? (P.d.tC > 150 ? hex('#f0d48a') : hex('#d8a050')) : mix(P.sky, [255, 255, 255], 0.45);
        top = mix(NIGHT, day, Ls); hor = mix([26, 19, 64], dayH, Ls);
        if (tw > 0) hor = mix(hor, mix(P.star, hex('#ff8a4c'), 0.45), tw * 0.75 * (0.35 + 0.65 * dim));
      }
      var sg = skyC.getContext('2d'), im = sg.createImageData(W, H), d = im.data;
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var f = clamp(y / hz, 0, 1); f = f * f; var bi = Math.min(5, Math.floor(f * 5 + bay(x, y))); c = mix(top, hor, bi / 5); o = (y * W + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; }
      sg.putImageData(im, 0, 0);
      var tg = terC.getContext('2d'), tm = tg.createImageData(W, H), e = tm.data, ti = tintOf(Math.max(L, P.kind === 'lava' ? 0.35 : 0)), s = P.seed % 911;
      var put = function (xx, yy, col, raw) { var oo = (yy * W + xx) * 4; e[oo] = raw ? col[0] : col[0] * ti[0]; e[oo + 1] = raw ? col[1] : col[1] * ti[1]; e[oo + 2] = raw ? col[2] : col[2] * ti[2]; e[oo + 3] = 255; };
      for (x = 0; x < W; x++) {
        for (y = ridge[x]; y < gy[x]; y++) {
          if (y < hz || P.kind !== 'ocean') { var dep = (y - ridge[x]) / Math.max(1, hz - ridge[x] + 4); put(x, y, pal.far[(dep < 0.28 + bay(x, y) * 0.3 && ridge[x] < hz - 1) ? 1 : 0]); if (P.kind === 'ice' && y === ridge[x] && ridge[x] < hz - 2) put(x, y, hex('#ffffff')); }
        }
        if (P.kind === 'ocean') for (y = hz; y < gy[x]; y++) { var sd = (y - hz) / Math.max(1, gy[x] - hz), si = Math.min(3, Math.floor((1 - sd) * 2.4 + bay(x, y) * 1.2)); put(x, y, pal.sea[y >= gy[x] - 1 ? 3 : si]); }
        else for (y = hz; y < gy[x]; y++) { var md = (y - hz) / Math.max(1, gy[x] - hz); put(x, y, mix(pal.far[1], pal.gr[1], clamp(md + (bay(x, y) - 0.5) * 0.6, 0, 1) > 0.5 ? 1 : 0)); }
        for (y = gy[x]; y < H; y++) { var v = 0.82 - (y - gy[x]) / (H - gy[x]) * 0.55 + (fbm(x * 0.2, y * 0.4, s) - 0.5) * 0.32, f2 = clamp(v, 0, 1) * 3, i2 = Math.floor(f2); if (f2 - i2 > bay(x, y)) i2++; put(x, y, pal.gr[Math.min(3, i2)]); }
        if (y > gy[x]) put(x, gy[x], pal.gr[3]);
      }
      tg.putImageData(tm, 0, 0);
    }
    function weatherKind() { if (P.kind === 'lava') return 'erupt'; if (P.at === 0) return 'meteor'; return P.kind === 'rock' ? 'dust' : P.kind === 'ocean' ? 'rain' : 'snow'; }
    var WXP = 9 * MIN;
    function weatherAt(t) { var i = Math.floor(t / WXP), f = (t / WXP) % 1; if (h2(i, P.seed % 7919) < 0.34 && f > 0.25 && f < 0.75) return weatherKind(); return ''; }
    function draw(t, st) {
      st = st || {};
      var ph = P.locked ? 0 : (((t - (P.created || 0)) / P.dayMs + 0.12) % 1 + 1) % 1, sun = sunAt(ph), L = P.locked ? 0.5 : light(sun.alt), tw = P.locked ? 1 : clamp(1 - Math.abs(sun.alt) / 0.32, 0, 1);
      var key = Math.round(L * 14) + '|' + Math.round(tw * 5) + '|' + W;
      if (key !== bk) { bk = key; rebuild(L, tw); }
      var fr = RM.matches ? 0 : Math.floor(Date.now() / 83), i, x, y;
      g.drawImage(skyC, 0, 0);
      var starVis = P.at === 0 ? 1 : P.at === 2 ? 0 : clamp(1 - L * 2.6, 0, 1);
      if (starVis > 0.05) for (i = 0; i < stars.length; i++) { var s = stars[i]; if (s[2] > starVis) continue; var twk = P.at === 0 ? 1 : (h2(i, Math.floor(fr / 5)) > 0.25 ? 1 : 0); if (!twk) continue; g.fillStyle = s[2] < 0.2 ? '#fff3d6' : '#b6aeea'; g.fillRect(s[0], s[1], 1, 1); }   // 별이 깜박이는 것은 대기 때문: 대기가 없으면 또렷하다
      var moons = (P.w && P.w.lk && Number(P.w.lk.m)) || 0;
      if (moons && (L < 0.6 || P.at === 0)) for (i = 0; i < Math.min(3, moons); i++) { var mx = Math.round(W * (0.2 + 0.26 * i) + ((t / P.dayMs) * 9 * (i + 1)) % 6), my = Math.round(hz * (0.22 + 0.13 * i)); g.fillStyle = '#ebe8ff'; g.fillRect(mx, my, 3 - (i > 0), 3 - (i > 0)); g.fillStyle = '#8a7fd6'; g.fillRect(mx + 1, my + 1, 2 - (i > 0), 2 - (i > 0)); }
      if (sun.alt > -0.25) {                                                             // 해: 크기는 별의 겉보기 크기(지구의 해 = 1)
        var r = clamp(3.4 * P.d.starSize, 2, W * 0.16), sc = P.star, core = mix(sc, [255, 255, 255], 0.65), x0 = Math.round(sun.x), y0 = Math.round(sun.y), R2 = Math.ceil(r * 2.1);
        for (y = -R2; y <= R2; y++) for (x = -R2; x <= R2; x++) { var dd = Math.hypot(x, y), X = x0 + x, Y = y0 + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          if (P.at === 2) { if (dd < r * 2 && (1 - dd / (r * 2)) > bay(X, Y) * 0.9) { g.fillStyle = css(mix(sc, [255, 240, 200], 0.4)); g.fillRect(X, Y, 1, 1); } }
          else if (dd <= r) { g.fillStyle = css(dd < r * 0.6 ? core : sc); g.fillRect(X, Y, 1, 1); }
          else if (P.at === 1 && dd < r * 1.8 && Math.pow(1 - (dd - r) / (r * 0.8), 1.5) > bay(X, Y)) { g.fillStyle = css(mix(sc, [255, 255, 255], 0.2)); g.fillRect(X, Y, 1, 1); } }
      }
      var wx = opt.calm ? '' : weatherAt(t);
      if (wx === 'meteor' && !RM.matches) { var mi = Math.floor(fr / 9), mp = (fr % 9) / 9; if (h2(mi, 3) < 0.5) { var ax = h2(mi, 1) * W * 0.8, ay = h2(mi, 2) * hz * 0.5; for (i = 0; i < 5; i++) { g.fillStyle = i < 2 ? '#fff3d6' : '#8a7fd6'; g.fillRect(Math.round(ax + (mp * 22) - i * 2), Math.round(ay + (mp * 11) - i), 1, 1); } } }
      g.drawImage(terC, 0, 0);
      var night = L < 0.42;
      if (P.kind === 'lava') {
        for (i = 0; i < cracks.length; i++) { var c = cracks[i], fl = (h2(c[0] + c[1] * 31, Math.floor(fr / 4)) * 3) | 0; g.fillStyle = GLOW[1 + Math.min(2, fl)]; g.fillRect(c[0], c[1], 1, 1); }
        g.fillStyle = GLOW[2]; g.fillRect(peak.x - 1, peak.y, 3, 1); g.fillStyle = GLOW[1]; g.fillRect(peak.x, peak.y + 1, 1, 3);
        if (wx === 'erupt') for (i = 0; i < 26; i++) { var pp = ((fr + i * 5) % 34) / 34, vx = (h2(i, 11) - 0.5) * 26, ex = peak.x + vx * pp, ey = peak.y - (pp * 30 - pp * pp * 30) * (0.5 + h2(i, 12)); g.fillStyle = GLOW[pp < 0.3 ? 3 : pp < 0.65 ? 2 : 1]; g.fillRect(Math.round(ex), Math.round(ey), 1, 1); }
      }
      if (P.kind === 'ocean') for (i = 0; i < 16; i++) { var gx = Math.floor(h2(i, Math.floor(fr / 7) + 40) * W), gyy = hz + 1 + Math.floor(h2(i, 77) * Math.max(1, gy[gx] - hz - 2)); if (gyy < gy[gx] - 1) { g.fillStyle = L > 0.3 ? '#d8ecff' : '#3488cc'; g.fillRect(gx, gyy, 2, 1); } }
      if (P.kind === 'frost' && wx === 'snow') for (i = 0; i < 8; i++) { var pq = ((fr + i * 6) % 30) / 30; g.fillStyle = '#fff2e6'; g.fillRect(Math.round(W * 0.82 + (h2(i, 4) - 0.5) * 5 * pq), Math.round(gy[Math.round(W * 0.82)] - pq * 18), 1, 1); }
      var nl = LIGHTS[st.stage || 0];                                                    // 단계가 오르면 불빛이 늘어난다
      for (i = 0; i < nl; i++) { var lp = lightsPos[i]; if (i >= 6 && P.kind !== 'ocean') { spr(g, BSPR.hut, { s: night ? '#2f2475' : '#8a7fd6', v: night ? '#17113f' : '#4b3196', Y: night ? GOLD : '#b6aeea' }, lp[0] - 2, lp[1] - 2); } else { g.fillStyle = night ? (h2(i, Math.floor(fr / 9)) > 0.12 ? GOLD : '#c98a2e') : '#8a7fd6'; g.fillRect(lp[0], lp[1], 1, 1); if (night) { g.fillStyle = '#4b3196'; g.fillRect(lp[0], lp[1] + 1, 1, 1); } } }
      var colW = W / NCOL, bp = Object.assign({}, BP, { Y: night ? GOLD : '#4b3196', L: night && (fr % 12 < 8) ? '#ff5fa2' : '#8a7fd6' });
      var cx = function (col) { return Math.round(colW * (col + 0.5)); };
      var base = function (col) { var xx = clamp(cx(col), 0, W - 1); return gy[xx] + 3 + ((col % 2) ? 3 : 0); };
      if ((st.stage || 0) >= 1 || st.veh) spr(g, BSPR.pad, { v: '#4b3196', s: '#8a7fd6' }, cx(PADCOL) - 5, base(PADCOL));
      var slots = st.slots || [];
      for (i = 0; i < slots.length; i++) {
        var b = slots[i], col = slotCol(i), bx = cx(col) - 6, by = base(col);
        if (!b) { if (st.showSlots) { g.fillStyle = (fr % 10 < 6) ? GOLD : '#c98a2e'; g.fillRect(bx + 2, by, 8, 1); g.fillRect(bx + 5, by - 3, 2, 3); g.fillRect(bx + 4, by - 2, 4, 1); } continue; }
        var rows = BSPR[b.id === 'green' ? (st.grow === 0 ? 'green0' : st.grow === 1 ? 'green1' : st.grow >= 3 ? 'green3' : 'green') : b.id];
        if (b.id === 'green' && st.grow == null) rows = BSPR.green0;
        spr(g, rows, bp, bx, by - rows.length + 1);
        if (b.id === 'light' && night && !RM.matches) { var bw = (fr % 24) / 24, dir = bw < 0.5 ? 1 : -1; if (st.signal || true) for (var q = 2; q < 16; q += 1) { if (bay(q, fr) > 0.45 + q * 0.03) continue; g.fillStyle = st.signal ? '#ff8a4c' : '#fff4c8'; g.fillRect(bx + 5 + dir * q, by - rows.length + 2 + (q >> 3), 1, 1); } }
        if (b.id === 'flag' && !RM.matches && P.at > 0 && fr % 8 < 4) { g.fillStyle = css(mix(hex('#ff8a4c'), NIGHT, 0.25)); g.fillRect(bx + 8, by - 9, 1, 1); }   // 깃발은 대기가 있어야 펄럭인다
        if (st.pick === i) { g.fillStyle = GOLD; g.fillRect(bx - 1, by + 2, 14, 1); }
      }
      if (st.veh) {                                                                      // 탐사선: 기다림 · 떠남 · 귀환
        var vr = BSPR[st.veh], vx0 = cx(PADCOL) - 6, vy0 = base(PADCOL) - vr.length, vp = Object.assign({}, bp, { y: GOLD, t: '#7ad0ee' });
        if (st.veh === 'orbiter') { vy0 = Math.round(hz * 0.3); vx0 = Math.round(W * 0.42); }
        if (st.veh === 'sub' || (st.veh === 'drone')) vy0 -= st.veh === 'drone' ? 5 + (RM.matches ? 0 : (fr % 8 < 4 ? 0 : 1)) : 0;
        if (st.vstate === 'out') { var go = clamp(st.vprog || 0, 0, 1); if (go < 1) { var dx = Math.round(go * (W * 0.6)); if (st.veh === 'orbiter') spr(g, vr, vp, vx0 + dx, vy0 - Math.round(go * 8)); else if (st.veh === 'drone') spr(g, vr, vp, vx0 + dx, vy0 - Math.round(go * 22)); else spr(g, vr, vp, vx0 + dx, vy0 + (st.veh === 'sub' ? Math.round(go * 4) : 0)); }
          else if (!RM.matches && fr % 14 < 7) { g.fillStyle = GOLD; g.fillRect(W - 4, hz - 6 - ((fr >> 1) % 3), 1, 1); } }
        else { spr(g, vr, vp, vx0, vy0); if (st.vstate === 'back') { var bob = RM.matches ? 0 : (fr % 10 < 5 ? 0 : 1); g.fillStyle = '#07051a'; g.fillRect(vx0 + 3, vy0 - 9 - bob, 7, 7); g.fillStyle = GOLD; g.fillRect(vx0 + 4, vy0 - 8 - bob, 5, 5); g.fillStyle = '#07051a'; g.fillRect(vx0 + 6, vy0 - 7 - bob, 1, 2); g.fillRect(vx0 + 6, vy0 - 4 - bob, 1, 1); } }
      }
      if (!RM.matches) {
        if (wx === 'dust') { for (i = 0; i < 70; i++) { var px = (h2(i, 21) * W + fr * (1.5 + h2(i, 22) * 2)) % W, py = hz * 0.55 + h2(i, 23) * (H - hz * 0.55); g.fillStyle = i % 3 ? '#d99258' : '#f4c890'; g.fillRect(Math.round(px), Math.round(py), 2 + (i % 2), 1); } }
        if (wx === 'rain') { g.fillStyle = '#8ccfee'; for (i = 0; i < 46; i++) { var rx = (h2(i, 31) * W + fr * 1.2) % W, ry = (h2(i, 32) * H + fr * 5) % H; g.fillRect(Math.round(rx), Math.round(ry), 1, 2); } }
        if (wx === 'snow' && P.kind !== 'frost') { g.fillStyle = '#ffffff'; for (i = 0; i < 40; i++) { var sx = (h2(i, 41) * W + Math.sin((fr + i * 9) / 9) * 3 + W) % W, sy = (h2(i, 42) * H + fr * (0.5 + h2(i, 43) * 0.6)) % H; g.fillRect(Math.round(sx), Math.round(sy), 1, 1); } }
      } else if (wx === 'dust') { for (y = Math.round(hz * 0.6); y < H; y++) for (x = 0; x < W; x++) if (bay(x, y) < 0.22) { g.fillStyle = '#d99258'; g.fillRect(x, y, 1, 1); } }
      return { ph: ph, L: L, night: night, wx: wx, alt: sun.alt };
    }
    function nextWeather(t) { for (var i = 1; i <= 40; i++) { var k = Math.floor(t / WXP) + i; if (h2(k, P.seed % 7919) < 0.34) return (k + 0.25) * WXP - t; } return -1; }
    return { layout: layout, draw: draw, size: function () { return [W, H]; }, weatherKind: weatherKind, nextWeather: nextWeather };
  }

  /* ---------- 지도(탐사할수록 밝혀진다) ---------- */
  function drawMap(cv, P, map, sel, frontier) {
    var TS = 16, W = MW * TS, H = MH * TS, g = cv.getContext('2d'); cv.width = W; cv.height = H;
    var im = g.createImageData(W, H), d = im.data, s = P.seed % 733, pal = SC[P.kind === 'rock' && P.at === 0 ? 'rock0' : P.kind], x, y;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var ti = Math.floor(y / TS) * MW + Math.floor(x / TS), o = (y * W + x) * 4, c;
      var a = x / W * Math.PI * 2, n = fbm(Math.cos(a) * 1.6 + 5, y / H * 2.4, s) * 0.6 + fbm(Math.sin(a) * 1.6 + 9, y / H * 2.4 + 3, s) * 0.4;
      if (!map[ti]) { c = bay(x, y) < 0.35 + (frontier[ti] ? 0.14 : 0) ? [47, 36, 117] : [23, 17, 63]; }
      else if (P.kind === 'ocean') c = n > 0.56 ? pal.gr[n > 0.64 ? 1 : 2] : pal.sea[Math.min(3, Math.floor((n / 0.56) * 3 + bay(x, y) * 0.8))];
      else if (P.kind === 'lava') c = Math.abs(fbm(x * 0.11, y * 0.11, s + 3) - 0.5) < 0.022 ? hex(GLOW[2]) : pal.gr[Math.min(3, Math.floor(n * 4 + bay(x, y) * 0.9))];
      else { var pole = Math.abs(y / H - 0.5) > 0.4 && P.kind !== 'rock'; c = pole ? pal.gr[3] : pal.gr[Math.min(3, Math.floor(n * 3.6 + bay(x, y)))]; }
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    g.fillStyle = 'rgba(7,5,26,.55)'; for (x = 1; x < MW; x++) g.fillRect(x * TS, 0, 1, H); for (y = 1; y < MH; y++) g.fillRect(0, y * TS, W, 1);
    if (sel >= 0) { var sx = (sel % MW) * TS, sy = Math.floor(sel / MW) * TS; g.fillStyle = GOLD; g.fillRect(sx, sy, TS, 1); g.fillRect(sx, sy + TS - 1, TS, 1); g.fillRect(sx, sy, 1, TS); g.fillRect(sx + TS - 1, sy, 1, TS); g.fillRect(sx + 7, sy + 5, 2, 6); g.fillRect(sx + 5, sy + 7, 6, 2); }
  }
  function frontierOf(map) {
    var f = new Array(NT).fill(0), any = false, i;
    for (i = 0; i < NT; i++) if (map[i]) { any = true; var x = i % MW, y = Math.floor(i / MW); [[(x + 1) % MW, y], [(x + MW - 1) % MW, y], [x, y - 1], [x, y + 1]].forEach(function (p) { if (p[1] >= 0 && p[1] < MH) { var j = p[1] * MW + p[0]; if (!map[j]) f[j] = 1; } }); }
    if (!any) for (i = 0; i < NT; i++) f[i] = 1;          // 첫 탐사: 어디든 착륙지가 된다
    return f;
  }

  /* ---------- 별가루 ---------- */
  var FUN = function () { return window.CosmicFun && typeof CosmicFun.dust === 'function' && typeof CosmicFun.addDust === 'function' ? CosmicFun : null; };

  /* ================= 내 행성 ================= */
  var live = null;
  function mount(root, planet) {
    if (live) { try { live.destroy(); } catch (e) {} live = null; }
    if (!root) return null;
    var all = readAll() || {};
    planet = planet && planet.w ? planet : all;
    root.textContent = ''; root.classList.add('hm'); root.classList.remove('hm-visit');
    if (!planet || !planet.w) {
      var em = el('div', 'hm-empty'); em.append(icon('explore', 'hm-big'), el('p', '', T('행성 없음. 먼저 하나 만듭니다.', 'No planet yet. Make one first.')));
      root.append(em); return null;
    }
    var H = fresh(all.home), P = physics(planet.w); P.w = planet.w; P.created = Number(planet.created) || vnow();
    if (!planet.created) planet.created = P.created;
    var tab = 'explore', selTile = -1, pick = -1, moving = '', timers = [], dead = false, lastInfo = null, nb = null, sheetEl = null, lastFocus = null;

    function save() {
      var cur = readAll() || {};
      if (!cur.w) { cur.w = planet.w; cur.created = planet.created; }
      else if (planet.w && planet.w.lk && cur.w.lk == null && lkDirty) cur.w.lk = planet.w.lk;
      if (lkDirty && cur.w) { cur.w.lk = Object.assign({}, cur.w.lk || {}, { f: planet.w.lk.f }); }
      if (!cur.created) cur.created = P.created;
      cur.home = H; lkDirty = false;
      try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) {}
    }
    var lkDirty = false;
    function dust() { var F = FUN(); if (F) { if (H.dust > 0) { try { F.addDust(H.dust, 'home'); } catch (e) {} H.dust = 0; } return Math.max(0, (Number(F.dust()) || 0) - H.spent); } return H.dust; }
    function addDust(n, why) { var F = FUN(); if (F) { try { F.addDust(n, why || 'home'); } catch (e) {} } else H.dust += n; }
    function spend(n) { var F = FUN(); if (!F) { H.dust -= n; return; } var b = Number(F.dust()) || 0; try { F.addDust(-n, 'home-build'); } catch (e) {} if ((Number(F.dust()) || 0) > b - n) H.spent += n - (b - (Number(F.dust()) || 0)); }
    function refund(n) { if (FUN() && H.spent >= n) H.spent -= n; else addDust(n, 'home-refund'); }

    /* --- 뼈대 --- */
    var view = el('section', 'hm-view'); view.setAttribute('aria-label', T('내 행성 풍경', 'My planet scene'));
    var cv = el('canvas', 'hm-cv hm-px'); cv.setAttribute('role', 'img');
    var hud = el('div', 'hm-hud'), slotsEl = el('div', 'hm-slots'), fx = el('div', 'hm-fx'); fx.setAttribute('aria-live', 'polite');
    view.append(cv, hud, slotsEl, fx);
    var bar = el('div', 'hm-bar'), tabsEl = el('nav', 'hm-tabs'), panel = el('div', 'hm-panel'), side = el('div', 'hm-side'), main = el('div', 'hm-main');
    tabsEl.setAttribute('role', 'tablist'); panel.setAttribute('role', 'tabpanel');
    main.append(view, bar); side.append(tabsEl, panel); root.append(main, side);
    var scene = Scene(cv, P, {});

    /* --- 상태 계산 --- */
    function eligible(f) { return !f.need || (f.need === 'air' && P.at >= 1) || (f.need === 'thick' && P.at === 2) || (f.need === 'hz' && P.d.hzIn); }
    function kindFinds() { return FINDS[P.kind]; }
    function foundN() { return Object.keys(H.finds).length; }
    function tilesN() { return H.map.reduce(function (a, b) { return a + (b ? 1 : 0); }, 0); }
    function builtN() { return Object.keys(H.built).length; }
    function points() { return tilesN() + foundN() * 2 + builtN() * 3; }
    function stageOf(p) { var s = 0; for (var i = 0; i < STAGE_AT.length; i++) if (p >= STAGE_AT[i]) s = i; return s; }
    function slotsArr() { var a = new Array(NSLOT).fill(null); Object.keys(H.built).forEach(function (id) { var s = H.built[id].s; if (s >= 0 && s < NSLOT) a[s] = { id: id }; }); return a; }
    function has(id) { return !!H.built[id]; }
    function canGrow() { return P.kind === 'ocean' && P.d.hzIn && P.at >= 1; }
    function growLv(t) { if (!has('green')) return null; if (!canGrow()) return 0; return clamp(Math.floor((t - H.built.green.t) / (P.locked ? 20 * MIN : P.dayMs * 2)), 0, 3); }
    function tripMs(tr) { return tr.min * MIN * (has('antenna') ? 0.75 : 1); }
    function expState(t) { if (!H.exp) return 'idle'; return t >= H.exp.t1 ? 'back' : 'out'; }
    function age(t) { return (t - P.created) / P.yearMs; }
    function obsReady(t, info) { if (!has('dome')) return false; var cool = P.locked ? 30 * MIN : P.dayMs; if (t - H.obs < cool) return false; return P.locked || P.at === 0 || (info && info.night); }

    /* --- 알림(화면 안에서만) --- */
    function toast(msg, ic) {
      var F = FUN(); if (F && typeof F.toast === 'function' && !ic) { try { F.toast(msg); return; } catch (e) {} }
      tq.push([msg, ic]); if (!tBusy) nextToast();
    }
    var tq = [], tBusy = false;
    function nextToast() { var x = tq.shift(); if (!x || dead) { tBusy = false; return; } tBusy = true; var t = el('div', 'hm-toast'); if (x[1]) t.append(icon(x[1])); t.append(el('span', '', x[0])); fx.append(t); setTimeout(function () { t.remove(); nextToast(); }, tq.length ? 1500 : 2800); }
    function party() { if (RM.matches) return; var p = el('div', 'hm-party'); for (var i = 0; i < 18; i++) { var s = el('i'); s.style.left = (5 + h2(i, 3) * 90) + '%'; s.style.animationDelay = (h2(i, 4) * 0.5) + 's'; s.style.background = [GOLD, '#ff8a4c', '#ff5fa2', '#55d3a6'][i % 4]; p.append(s); } fx.append(p); setTimeout(function () { p.remove(); }, 2200); }
    function checkStage(quiet) {
      var s = stageOf(points());
      if (s > H.stage) { H.stage = s; save(); if (!quiet) { track('home-stage', s); party(); toast(T('단계 ', 'Stage ') + (s + 1) + ' · ' + T(STAGES[s][0], STAGES[s][1]), 'star'); addDust(s * 2, 'home-stage'); } }
      else if (s < H.stage && false) H.stage = s;                 // 한 번 오른 단계는 내려가지 않는다
    }

    /* --- 별가루 얻는 길: 하루 첫 방문 · 게임 클리어 · 방명록 글 · 생일 --- */
    function gifts() {
      var t = vnow(), day = new Date(t), key = day.getFullYear() + '-' + (day.getMonth() + 1) + '-' + day.getDate(), got = [];
      if (!H.hello) { H.hello = t; addDust(10, 'home-hello'); got.push([10, T('착륙 지원금', 'Landing grant')]); H.gift = key; }
      else if (H.gift !== key) { H.gift = key; addDust(5, 'home-daily'); got.push([5, T('오늘 첫 방문', 'First visit today')]); }
      try { var pr = JSON.parse(localStorage.getItem(window.COSMIC_PROGRESS_KEY || 'cosmic-atlas-progress-v1') || '{}') || {}, ng = 0; Object.keys(pr).forEach(function (k) { if (pr[k] && pr[k].cleared && !H.games[k]) { H.games[k] = 1; ng++; } }); if (ng) { addDust(8 * ng, 'home-game'); got.push([8 * ng, T('게임 완성', 'Game solved')]); } } catch (e) {}
      try { var mine = JSON.parse(localStorage.getItem('cosmic-atlas-guestbook-mine') || '{}') || {}, nm = 0; Object.keys(mine).forEach(function (k) { if (!H.gb[k] && nm < 3) { H.gb[k] = 1; nm++; } }); if (nm) { addDust(4 * nm, 'home-guestbook'); got.push([4 * nm, T('방명록 글', 'Guestbook post')]); } } catch (e) {}
      var a = Math.floor(age(t));
      if (a > H.bd) { var n = Math.min(3, a - H.bd); H.bd = a; addDust(3 * n, 'home-birthday'); got.push([3 * n, a + T('번째 생일', a === 1 ? 'st birthday' : a === 2 ? 'nd birthday' : a === 3 ? 'rd birthday' : 'th birthday')]); party(); }
      if (got.length) { save(); got.forEach(function (x) { toast('+' + x[0] + ' · ' + x[1], 'dust'); }); }
    }

    /* --- HUD --- */
    var hName, hStage, hClock, hTemp, globe;
    function buildHud() {
      hud.textContent = '';
      var l = el('div', 'hm-hl'); globe = el('canvas', 'hm-globe hm-px'); globe.setAttribute('aria-hidden', 'true');
      try { window.CosmicWorld && CosmicWorld.draw(globe, P.w, 40, 0); } catch (e) {}
      var nm = el('div', 'hm-nm'); hName = el('b', '', P.w.nm || T('이름 없는 행성', 'Unnamed world')); hStage = el('span', 'hm-stage'); nm.append(hName, hStage); l.append(globe, nm);
      var r = el('div', 'hm-hr'); hTemp = el('b', 'hm-temp', Math.round(P.d.tC) + '°C'); hClock = el('span', 'hm-clock'); r.append(hTemp, hClock);
      hud.append(l, r);
    }
    function hudTick(info) {
      hStage.textContent = (H.stage + 1) + ' · ' + T(STAGES[H.stage][0], STAGES[H.stage][1]);
      hClock.textContent = '';
      if (P.locked) { hClock.append(icon('dusk'), el('span', '', T('영원한 황혼', 'Endless twilight'))); hClock.title = T('조석 고정: 한쪽 면만 별을 본다', 'Tidally locked: one side always faces the star'); }
      else { var hr = ((info.ph + 0.25) % 1) * P.rotH, hh = Math.floor(hr), mm = Math.floor((hr - hh) * 60); hClock.append(icon(info.alt > 0 ? 'sun' : 'moon'), el('span', '', (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm), el('small', '', '/' + P.rotH + 'h ×' + ACC)); hClock.title = T('하루 ' + P.rotH + '시간 [상상] · 풍경은 ' + ACC + '배 빠르게', 'Day ' + P.rotH + ' h [imagined] · scene runs ×' + ACC); }
    }

    /* --- 상태 띠: 별가루 · 단계 · 조용한 '돌아올 이유' --- */
    var barDust, barProg, barChips;
    function buildBar() {
      bar.textContent = '';
      var d = el('span', 'hm-dust'); d.append(icon('dust')); barDust = el('b'); d.append(barDust); d.title = T('별가루', 'Stardust');
      barProg = el('span', 'hm-prog'); barProg.append(el('i')); barChips = el('div', 'hm-chips');
      bar.append(d, barProg, barChips);
    }
    function chip(ic, txt, cls) { var c = el('span', 'hm-chip' + (cls ? ' ' + cls : '')); c.append(icon(ic), el('span', '', txt)); return c; }
    function barTick(t, info) {
      barDust.textContent = String(dust());
      var p = points(), s = H.stage, lo = STAGE_AT[s], hi = STAGE_AT[s + 1]; barProg.firstChild.style.width = (hi ? clamp((p - lo) / (hi - lo), 0, 1) * 100 : 100) + '%';
      barProg.title = hi ? T('다음 단계까지 ', 'To next stage: ') + Math.max(0, hi - p) : T('마지막 단계', 'Final stage');
      barChips.textContent = '';
      var es = expState(t);
      if (es === 'out') barChips.append(chip('clock', T('귀환까지 ', 'Back in ') + fmtDur((H.exp.t1 - t) / FAST)));
      else if (es === 'back') barChips.append(chip('star', T('탐사선 귀환', 'Probe is back'), 'on'));
      var a = age(t), nb2 = (Math.floor(a) + 1 - a) * P.yearMs;
      barChips.append(chip('cake', T('다음 생일 ', 'Birthday in ') + fmtDur(nb2 / FAST)));
      if (obsReady(t, info)) barChips.append(chip('moon', T('관측 가능', 'Sky watch ready'), 'on'));
      if (info && info.wx) barChips.append(chip('wx', wxName(info.wx)));
    }
    function wxName(k) { return { erupt: T('용암 분출', 'Eruption'), dust: T('모래 폭풍', 'Dust storm'), rain: T('비', 'Rain'), snow: P.kind === 'frost' ? T('질소 간헐천', 'Nitrogen geyser') : T('눈', 'Snow'), meteor: T('유성', 'Meteors') }[k] || ''; }

    /* --- 풍경 위 자리 단추 --- */
    function buildSlots() {
      slotsEl.textContent = '';
      var arr = slotsArr();
      for (var c = 0; c < NCOL; c++) (function (c) {
        if (c === PADCOL) { var pb = btn('hm-slot hm-pad', T('탐사선', 'Probe')); pb.addEventListener('click', function () { if (expState(vnow()) === 'back') openReturn(); else setTab('explore'); }); slotsEl.append(pb); return; }
        var i = c < PADCOL ? c : c - 1, b = arr[i], sb = btn('hm-slot' + (b ? ' has' : ''), b ? T(BMAP[b.id].n[0], BMAP[b.id].n[1]) : T('빈 자리 ', 'Empty plot ') + (i + 1));
        sb.addEventListener('click', function () {
          if (moving) { var from = H.built[moving].s, other = arr[i]; if (other && other.id !== moving) H.built[other.id].s = from; H.built[moving].s = i; moving = ''; pick = -1; save(); buildSlots(); renderPanel(); return; }
          if (b) openBuilding(b.id); else { pick = i; setTab('build'); }
        });
        slotsEl.append(sb);
      })(c);
    }

    /* --- 바닥 시트 --- */
    function closeSheet() { if (!sheetEl) return; sheetEl.remove(); sheetEl = null; doc.removeEventListener('keydown', onKey); if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} } }
    function onKey(e) { if (e.key === 'Escape') closeSheet(); }
    function sheet(build) {
      closeSheet(); lastFocus = doc.activeElement;
      var wrap = el('div', 'hm-sheet'), box = el('div', 'hm-sbox'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
      var x = btn('hm-x', T('닫기', 'Close')); x.textContent = '×'; x.addEventListener('click', closeSheet);
      wrap.addEventListener('click', function (e) { if (e.target === wrap) closeSheet(); });
      box.append(x); build(box); wrap.append(box); root.append(wrap); sheetEl = wrap; doc.addEventListener('keydown', onKey);
      try { x.focus({ preventScroll: true }); } catch (e) {}
      return box;
    }
    function tagEl(k) { var t = el('span', 'hm-tag ' + (k === 'F' ? 'f' : k === 'C' ? 'c' : 'i'), k === 'F' ? T('사실', 'Fact') : k === 'C' ? T('계산', 'Computed') : T('상상', 'Imagined')); return t; }
    function rarEl(r) { var d = el('span', 'hm-rar r' + r); d.setAttribute('aria-label', [T('흔함', 'Common'), T('드묾', 'Uncommon'), T('희귀', 'Rare')][r - 1]); for (var i = 0; i < 3; i++) d.append(el('i', i < r ? 'on' : '')); return d; }

    /* --- 탐사 --- */
    function startTrip(tr) {
      var t = vnow(); if (H.exp) return;
      var fr = frontierOf(H.map), tile = selTile >= 0 && fr[selTile] ? selTile : -1;
      if (tile < 0) { var c = []; fr.forEach(function (v, i) { if (v) c.push(i); }); tile = c.length ? c[Math.floor(Math.random() * c.length)] : -1; }
      var veh = vehicleFor(P.kind, P.at, tr.id);
      H.exp = { trip: tr.id, t0: t, t1: t + tripMs(tr), tile: tile, seed: (Math.random() * 4294967296) >>> 0, veh: veh };
      selTile = -1; save(); track('home-explore', P.kind + '-' + tr.id); renderPanel(); buildSlots();
    }
    function resolveTrip() {
      var ex = H.exp, tr = TRIPS.filter(function (x) { return x.id === ex.trip; })[0] || TRIPS[0], R = rng(ex.seed), pool = kindFinds().filter(eligible), out = [], i;
      var rareP = tr.rare * (has('garage') ? 1.5 : 1); if (H.dry >= 8 && tr.id !== 's') rareP = 1;      // 오래 안 나오면 다음 긴 탐사에서 꼭 나온다
      for (i = 0; i < tr.n; i++) {
        var u = R(), r = u < rareP ? 3 : u < rareP + 0.34 ? 2 : 1, c = pool.filter(function (f) { return f.r === r && out.indexOf(f) < 0; });
        if (!c.length) c = pool.filter(function (f) { return f.r < 3 && out.indexOf(f) < 0; });
        if (!c.length) break;
        var fresh2 = c.filter(function (f) { return !H.finds[f.id]; }), f = (fresh2.length && R() < 0.7) ? fresh2[Math.floor(R() * fresh2.length)] : c[Math.floor(R() * c.length)];
        out.push(f); if (r === 3) rareP = 0;
      }
      var gain = tr.dust, res = out.map(function (f) { var isNew = !H.finds[f.id], d = isNew ? [0, 2, 4, 10][f.r] : 1; gain += d; if (isNew) H.finds[f.id] = { n: 1, t: vnow(), tile: ex.tile }; else H.finds[f.id].n++; return { f: f, isNew: isNew, d: d }; });
      H.dry = out.some(function (f) { return f.r === 3; }) ? 0 : H.dry + 1;
      var opened = [], fr = frontierOf(H.map);
      if (ex.tile >= 0 && !H.map[ex.tile]) { H.map[ex.tile] = 1; opened.push(ex.tile); }
      for (i = 1; i < tr.tiles; i++) { fr = frontierOf(H.map); var c2 = []; fr.forEach(function (v, j) { if (v) c2.push(j); }); if (!c2.length) break; var j2 = c2[Math.floor(R() * c2.length)]; H.map[j2] = 1; opened.push(j2); }
      H.trips++; H.exp = null; addDust(gain, 'home-return');
      var done = pool.every(function (f) { return H.finds[f.id]; }), badge = false; if (done && !H.done[P.kind]) { H.done[P.kind] = vnow(); badge = true; addDust(20, 'home-complete'); }
      save(); track('home-return', P.kind + '-' + tr.id);
      return { res: res, gain: gain + (badge ? 20 : 0), opened: opened, badge: badge, veh: ex.veh };
    }
    function openReturn() {
      if (expState(vnow()) !== 'back') return;
      var r = resolveTrip();
      sheet(function (box) {
        box.classList.add('hm-ret');
        var h = el('h3', 'hm-sh'); h.append(sprCanvas(BSPR[r.veh], Object.assign({}, BP, { y: GOLD, t: '#7ad0ee', Y: GOLD, L: '#ff5fa2' }), 'hm-veh'), el('span', '', T('탐사선 귀환. 표본 ' + r.res.length + '점, 흠집 1개.', 'Probe returned. ' + ['One sample', 'Two samples', 'Three samples'][r.res.length - 1] + ', one new scratch.'))); box.append(h);
        var ul = el('ul', 'hm-loot');
        r.res.forEach(function (x, i) {
          var li = el('li', 'hm-lcard r' + x.f.r); li.style.animationDelay = (i * 0.25) + 's';
          var top = el('div', 'hm-ltop'); top.append(findIcon(x.f), el('b', '', T(x.f.n[0], x.f.n[1])), rarEl(x.f.r)); if (x.isNew) top.append(el('span', 'hm-new', 'NEW'));
          var p = el('p', 'hm-sci'); p.append(tagEl(x.f.k), el('span', '', T(x.f.s[0], x.f.s[1])));
          li.append(top, p); ul.append(li);
        });
        box.append(ul);
        var ft = el('div', 'hm-rfoot'); ft.append(chip('dust', '+' + r.gain, 'on')); if (r.opened.length) ft.append(chip('pin', T('지도 +', 'Map +') + r.opened.length)); if (r.badge) ft.append(chip('star', T(KNAME[P.kind][0] + ' 탐사 완료', KNAME[P.kind][1] + ' complete'), 'on'));
        box.append(ft);
        var ok = btn('hm-btn'); ok.textContent = T('도감에 기록', 'Log to codex'); ok.addEventListener('click', function () { closeSheet(); setTab('codex'); }); box.append(ok);
      });
      if (r.badge) party();
      checkStage(); buildSlots(); renderPanel();
    }
    function panelExplore(t) {
      var wrap = el('div', 'hm-ex'), es = expState(t), fr = frontierOf(H.map);
      var mapBox = el('div', 'hm-map'), mc = el('canvas', 'hm-px'); mc.setAttribute('aria-hidden', 'true');
      var showSel = es === 'out' ? H.exp.tile : selTile; drawMap(mc, P, H.map, showSel, es === 'idle' ? fr : new Array(NT).fill(0));
      var grid = el('div', 'hm-mgrid');
      for (var i = 0; i < NT; i++) (function (i) {
        var b = btn('hm-tile' + (H.map[i] ? ' open' : fr[i] && es === 'idle' ? ' can' : ''), T('구역 ', 'Sector ') + (i + 1) + (H.map[i] ? T(' · 탐사함', ' · explored') : ''));
        if (!H.map[i] && !(fr[i] && es === 'idle')) b.disabled = true; if (H.map[i]) b.disabled = true;
        b.setAttribute('aria-pressed', String(selTile === i));
        b.addEventListener('click', function () { selTile = selTile === i ? -1 : i; renderPanel(); });
        grid.append(b);
      })(i);
      mapBox.append(mc, grid);
      var cnt = el('span', 'hm-mcount', tilesN() + '/' + NT); mapBox.append(cnt);
      wrap.append(mapBox);
      var act = el('div', 'hm-act');
      if (es === 'idle') {
        TRIPS.forEach(function (tr) {
          var veh = vehicleFor(P.kind, P.at, tr.id), b = btn('hm-trip', T(tr.n2[0], tr.n2[1]) + ' · ' + T(VEH[veh][0], VEH[veh][1]));
          b.append(sprCanvas(BSPR[veh], Object.assign({}, BP, { y: GOLD, t: '#7ad0ee', Y: GOLD, L: '#ff5fa2' }), 'hm-veh'));
          var tx = el('span', 'hm-tt'); tx.append(el('b', '', T(tr.n2[0], tr.n2[1])), el('small', '', T(VEH[veh][0], VEH[veh][1])));
          var meta = el('span', 'hm-tm'); meta.append(el('b', '', fmtDur(tripMs(tr))), el('small', '', '◆'.repeat(tr.n)));
          b.append(tx, meta); b.addEventListener('click', function () { startTrip(tr); }); act.append(b);
        });
      } else if (es === 'out') {
        var tr = TRIPS.filter(function (x) { return x.id === H.exp.trip; })[0], w = el('div', 'hm-wait');
        w.append(sprCanvas(BSPR[H.exp.veh], Object.assign({}, BP, { y: GOLD, t: '#7ad0ee', Y: GOLD, L: '#ff5fa2' }), 'hm-veh'));
        var mid = el('div', 'hm-wmid'), pb = el('span', 'hm-wbar'); pb.append(el('i')); pb.firstChild.style.width = clamp((t - H.exp.t0) / (H.exp.t1 - H.exp.t0), 0, 1) * 100 + '%';
        mid.append(el('b', 'hm-wleft', T('귀환까지 ', 'Back in ') + fmtDur((H.exp.t1 - t) / FAST)), pb);
        w.append(mid); act.append(w);
        var wf = WAITF[P.kind].concat(WAITF.any), fi = (Math.floor(Date.now() / 12000) + (H.exp.seed % 7)) % wf.length, fp = el('p', 'hm-sci hm-fact'); fp.append(tagEl('F'), el('span', '', T(wf[fi][0], wf[fi][1]))); fp.dataset.i = fi; act.append(fp);
      } else {
        var ob = btn('hm-btn hm-open'); ob.append(icon('star'), el('span', '', T('표본 확인', 'Open samples'))); ob.addEventListener('click', openReturn); act.append(ob);
      }
      wrap.append(act);
      return wrap;
    }

    /* --- 도감 --- */
    function openFind(f) {
      var rec = H.finds[f.id];
      sheet(function (box) {
        var top = el('div', 'hm-ftop'); top.append(findIcon(f, !rec));
        var hd = el('div'); hd.append(el('h3', 'hm-sh', rec ? T(f.n[0], f.n[1]) : '???'), rarEl(f.r)); top.append(hd); box.append(top);
        if (!rec) { box.append(el('p', 'hm-sci', !eligible(f) ? needText(f) : [T('미발견. 가까운 탐사에서도 나옵니다.', 'Not found. Turns up even on near trips.'), T('미발견. 먼 탐사에서 자주 나옵니다.', 'Not found. More common on far trips.'), T('미발견. 깊은 탐사에서 드물게 나옵니다.', 'Not found. Rare, on deep trips.')][f.r - 1])); return; }
        var p = el('p', 'hm-sci'); p.append(tagEl(f.k), el('span', '', T(f.s[0], f.s[1]))); box.append(p);
        if (f.src) box.append(el('p', 'hm-src', f.src));
        var row = el('label', 'hm-name'); row.append(icon('pin'));
        var inp = el('input'); inp.type = 'text'; inp.maxLength = 16; inp.value = rec.nm || ''; inp.placeholder = T('지형 이름', 'Feature name'); inp.setAttribute('aria-label', inp.placeholder);
        inp.addEventListener('change', function () { rec.nm = inp.value.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16); save(); renderPanel(); }); row.append(inp); box.append(row);
        box.append(el('p', 'hm-src', '×' + rec.n + (rec.tile >= 0 ? ' · ' + T('구역 ', 'Sector ') + (rec.tile + 1) : '')));
      });
    }
    function needText(f) { return f.need === 'air' ? T('대기가 있는 행성에서 생깁니다.', 'Forms on worlds with air.') : f.need === 'thick' ? T('두꺼운 대기 아래에서 생깁니다.', 'Forms under thick air.') : T('생명가능지대의 바다에서만 나옵니다.', 'Found only in habitable-zone oceans.'); }
    function panelCodex() {
      var wrap = el('div', 'hm-cx'), list = kindFinds(), pool = list.filter(eligible), got = pool.filter(function (f) { return H.finds[f.id]; }).length;
      var hd = el('div', 'hm-chead'); hd.append(el('b', '', T(KNAME[P.kind][0], KNAME[P.kind][1])), el('span', 'hm-count', got + '/' + pool.length));
      if (H.done[P.kind]) hd.append(chip('star', T('탐사 완료', 'Complete'), 'on'));
      wrap.append(hd);
      var grid = el('div', 'hm-cgrid');
      list.forEach(function (f) {
        var rec = H.finds[f.id], ok = eligible(f), b = btn('hm-cell r' + f.r + (rec ? ' got' : '') + (ok ? '' : ' off'), rec ? T(f.n[0], f.n[1]) : T('아직 못 찾은 발견물', 'Not found yet'));
        b.append(findIcon(f, !rec), el('span', 'hm-cn', rec ? (rec.nm || T(f.n[0], f.n[1])) : '?'), rarEl(f.r));
        b.addEventListener('click', function () { openFind(f); }); grid.append(b);
      });
      wrap.append(grid);
      var others = Object.keys(H.finds).filter(function (id) { return ALLF[id] && ALLF[id].kind !== P.kind; });
      if (others.length) { var row = el('div', 'hm-old'); others.forEach(function (id) { var b = btn('hm-mini', T(ALLF[id].n[0], ALLF[id].n[1])); b.append(findIcon(ALLF[id])); b.addEventListener('click', function () { openFind(ALLF[id]); }); row.append(b); }); wrap.append(row); }
      return wrap;
    }

    /* --- 가꾸기 --- */
    function place(b) {
      var arr = slotsArr(), s = pick >= 0 && !arr[pick] ? pick : arr.indexOf(null);
      if (s < 0 || dust() < b.cost) return;
      spend(b.cost); H.built[b.id] = { s: s, t: vnow() }; pick = -1; save(); track('home-build', b.id);
      checkStage(); buildSlots(); renderPanel();
    }
    function openBuilding(id) {
      var b = BMAP[id], t = vnow();
      sheet(function (box) {
        var top = el('div', 'hm-ftop'); top.append(sprCanvas(BSPR[id], Object.assign({}, BP, { Y: GOLD, L: '#ff5fa2' }), 'hm-bi'));
        var hd = el('div'); hd.append(el('h3', 'hm-sh', T(b.n[0], b.n[1])), el('p', 'hm-eff', T(b.e[0], b.e[1]))); top.append(hd); box.append(top);
        if (id === 'green') { var g = growLv(t), p = el('p', 'hm-sci'); p.append(tagEl('I'), el('span', '', canGrow() ? [T('파종 완료.', 'Seeds planted.'), T('발아 확인.', 'Sprouts confirmed.'), T('잎 생장 중.', 'Leaves growing.'), T('개화. 이 행성의 첫 꽃입니다.', 'In bloom. The first flower on this world.')][g] : P.d.hz === 'hot' ? T('빈 화분. 이 궤도에서는 물이 끓습니다.', 'Empty pots. Water boils at this orbit.') : P.kind === 'ocean' ? T('빈 화분. 생명가능지대 바깥입니다.', 'Empty pots. Outside the habitable zone.') : T('빈 화분. 액체 물이 없습니다.', 'Empty pots. No liquid water here.'))); box.append(p);
          if (g === 3 && !H.bloom) { H.bloom = t; addDust(5, 'home-bloom'); save(); toast('+5 · ' + T('첫 꽃', 'First bloom'), 'dust'); } }
        if (id === 'dome') {
          var ready = obsReady(t, lastInfo), ob = btn('hm-btn'); ob.append(icon('moon'), el('span', '', ready ? T('관측', 'Observe') : T('밤 대기 중', 'Waiting for night'))); ob.disabled = !ready;
          var out = el('p', 'hm-sci'); out.hidden = true;
          ob.addEventListener('click', function () { H.obs = vnow(); H.obsN++; addDust(2, 'home-observe'); save(); var o = observation(H.obsN); out.textContent = ''; out.append(tagEl(o[0]), el('span', '', o[1])); out.hidden = false; ob.disabled = true; ob.lastChild.textContent = '+2'; });
          box.append(ob, out);
        }
        var row = el('div', 'hm-brow');
        var mv = btn('hm-btn2'); mv.textContent = T('옮기기', 'Move'); mv.addEventListener('click', function () { moving = id; pick = H.built[id].s; closeSheet(); buildSlots(); toast(T('옮길 자리 선택', 'Select a plot')); });
        var rm = btn('hm-btn2'); rm.textContent = T('치우기 +', 'Remove +') + b.cost; rm.addEventListener('click', function () { delete H.built[id]; refund(b.cost); if (P.w.lk && P.w.lk.f === b.f) { P.w.lk.f = 0; lkDirty = true; } save(); closeSheet(); buildSlots(); renderPanel(); });
        var isF = P.w.lk && Number(P.w.lk.f) === b.f, st = btn('hm-btn2' + (isF ? ' on' : '')); st.append(icon('star'), el('span', '', T('대표 장식', 'Signature'))); st.setAttribute('aria-pressed', String(!!isF));
        st.addEventListener('click', function () { P.w.lk = P.w.lk || {}; P.w.lk.f = isF ? 0 : b.f; planet.w = P.w; lkDirty = true; save(); try { CosmicWorld.draw(globe, P.w, 40, 0); } catch (e) {} closeSheet(); toast(T('대표 장식 지정. 방명록의 내 행성에 표시됩니다.', 'Signature set. Shown on your planet in the guestbook.'), 'star'); });
        row.append(mv, rm, st); box.append(row);
      });
    }
    function observation(n) {
      var d = P.d, fm = function (v) { return v >= 10 ? Math.round(v) : v.toFixed(1); }, list = [
        ['C', T('이 하늘의 해는 지구에서 본 해보다 ' + fm(d.starSize) + '배 크게 보입니다.', 'The sun here looks ' + fm(d.starSize) + '× the size of ours from Earth.')],
        ['C', T('1년 = ' + d.yearText + '. 지금까지 ' + age(vnow()).toFixed(2) + '바퀴 돌았습니다.', 'One year = ' + d.yearText + '. ' + age(vnow()).toFixed(2) + ' orbits so far.')],
        ['C', T('이 별의 생명가능지대는 ' + d.hzRange[0].toFixed(2) + '~' + d.hzRange[1].toFixed(2) + ' AU.', 'This star’s habitable zone spans ' + d.hzRange[0].toFixed(2) + '–' + d.hzRange[1].toFixed(2) + ' AU.')],
        d.twin ? ['C', T('닮은 실제 행성: ' + d.twin.name + '.', 'Closest real world: ' + d.twin.name + '.')] : null,
        ['F', P.at === 0 ? T('대기가 없어 별빛이 흔들리지 않습니다.', 'With no air, the stars hold steady.') : T('별이 깜박이는 것은 대기가 빛을 흔들기 때문입니다.', 'Stars twinkle because air bends their light.')],
        ['I', T('유성 1개 관측. 소원 접수 여부는 미확인입니다.', 'One meteor logged. Wish status unconfirmed.')]
      ].filter(Boolean);
      if (!d.hzRange) list.splice(2, 1);
      return list[(n - 1) % list.length];
    }
    function panelBuild() {
      var wrap = el('div', 'hm-bd'), arr = slotsArr(), free = arr.indexOf(null) >= 0, d = dust();
      var grid = el('div', 'hm-bgrid');
      BUILD.forEach(function (b) {
        var placed = has(b.id), can = !placed && free && d >= b.cost, c = btn('hm-bcard' + (placed ? ' got' : '') + (can ? ' can' : ''), T(b.n[0], b.n[1]));
        c.append(sprCanvas(BSPR[b.id], Object.assign({}, BP, { Y: GOLD, L: '#ff5fa2' }), 'hm-bi'));
        var tx = el('span', 'hm-bt'); tx.append(el('b', '', T(b.n[0], b.n[1])), el('small', '', T(b.e[0], b.e[1])));
        var pr = el('span', 'hm-price'); if (placed) pr.textContent = '✓'; else pr.append(icon('dust'), el('b', '', String(b.cost)));
        c.append(tx, pr);
        c.addEventListener('click', function () { if (placed) openBuilding(b.id); else if (can) place(b); else { c.classList.remove('no'); void c.offsetWidth; c.classList.add('no'); } });
        grid.append(c);
      });
      wrap.append(grid);
      return wrap;
    }

    /* --- 이웃 --- */
    function panelFriends() {
      var wrap = el('div', 'hm-nb'), row = el('div', 'hm-nrow');
      wrap.append(row);
      var fill = function (items) {
        row.textContent = '';
        if (!items.length) { row.append(el('span', 'hm-nempty', T('아직 조용한 하늘입니다.', 'A quiet sky so far.'))); return; }
        items.forEach(function (it) {
          var a = el('a', 'hm-ncard'); a.href = '/make/?visit=' + encodeURIComponent(it.id);
          var c = el('canvas', 'hm-px'); c.setAttribute('aria-hidden', 'true'); try { CosmicWorld.draw(c, it.w, 48, 0); } catch (e) {}
          var d = null; try { d = CosmicWorld.describe(it.w, en() ? 'en' : 'ko'); } catch (e) {}
          a.append(c, el('b', '', (it.w.nm || it.n || '—')), el('small', '', d ? Math.round(d.tC) + '°C' : ''));
          a.addEventListener('click', function () { track('home-neighbor'); }); row.append(a);
        });
      };
      if (nb) fill(nb); else { row.append(el('span', 'hm-nempty', '···')); fetch('/api/guestbook').then(function (r) { return r.json(); }).then(function (j) { nb = ((j && j.items) || []).filter(function (x) { return x.w && !x.r; }).slice(0, 12); if (!dead && tab === 'friends') fill(nb); }).catch(function () { nb = []; if (!dead && tab === 'friends') fill(nb); }); }
      var go = el('a', 'hm-btn2 hm-golink'); go.href = '/guestbook/index.html#write'; go.append(icon('reply'), el('span', '', T('방명록에 내 행성 올리기', 'Post planet to guestbook'))); wrap.append(go);
      return wrap;
    }

    /* --- 탭 --- */
    var TABS = [['explore', '탐사', 'Explore'], ['codex', '도감', 'Codex'], ['build', '가꾸기', 'Build'], ['friends', '이웃', 'Neighbors']];
    function buildTabs() {
      tabsEl.textContent = '';
      TABS.forEach(function (x) { var b = btn('hm-tab' + (tab === x[0] ? ' on' : '')); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(tab === x[0])); b.dataset.tab = x[0]; b.append(icon(x[0]), el('span', '', T(x[1], x[2]))); b.addEventListener('click', function () { setTab(x[0]); }); tabsEl.append(b); });
    }
    function setTab(t) { if (t !== 'build') { pick = -1; } tab = t; buildTabs(); renderPanel(); }
    function renderPanel() {
      var t = vnow(); panel.textContent = ''; panel.className = 'hm-panel is-' + tab;
      panel.append(tab === 'explore' ? panelExplore(t) : tab === 'codex' ? panelCodex() : tab === 'build' ? panelBuild() : panelFriends());
      var dot = tabsEl.querySelector('[data-tab="explore"]'); if (dot) dot.classList.toggle('ping', expState(t) === 'back');
    }

    /* --- 돌리기 --- */
    function sceneState(t) {
      var es = expState(t), st = { stage: H.stage, slots: slotsArr(), showSlots: tab === 'build' || !!moving, pick: moving ? H.built[moving].s : -1, grow: growLv(t), signal: es === 'back' };
      if (H.stage >= 1 || H.exp) { st.veh = H.exp ? H.exp.veh : vehicleFor(P.kind, P.at, 's'); st.vstate = es === 'idle' ? 'idle' : es; if (es === 'out') st.vprog = (t - H.exp.t0) / FAST / 5000; }
      return st;
    }
    function frame() { if (dead || doc.hidden) return; var t = vnow(); lastInfo = scene.draw(t, sceneState(t)); }
    var lastEs = '', lastSec = 0;
    function tick() {
      if (dead) return; var t = vnow(), es = expState(t);
      if (!lastInfo) frame();
      hudTick(lastInfo || { ph: 0, alt: 1 }); barTick(t, lastInfo);
      if (es !== lastEs) { if (lastEs === 'out' && es === 'back') toast(T('탐사선 귀환.', 'Probe returned.'), 'star'); lastEs = es; renderPanel(); }
      else if (tab === 'explore' && es === 'out') { var w = panel.querySelector('.hm-wleft'), b = panel.querySelector('.hm-wbar i'); if (w) w.textContent = T('귀환까지 ', 'Back in ') + fmtDur((H.exp.t1 - t) / FAST); if (b) b.style.width = clamp((t - H.exp.t0) / (H.exp.t1 - H.exp.t0), 0, 1) * 100 + '%'; var fp = panel.querySelector('.hm-fact'); if (fp) { var wf = WAITF[P.kind].concat(WAITF.any), fi = (Math.floor(Date.now() / 12000) + (H.exp.seed % 7)) % wf.length; if (String(fi) !== fp.dataset.i) { fp.dataset.i = fi; fp.lastChild.textContent = T(wf[fi][0], wf[fi][1]); } } }
      if (++lastSec % 30 === 0) gifts();
    }
    function resize() { var w = view.clientWidth; if (w < 40) return; scene.layout(w); var s = scene.size(); cv.style.aspectRatio = s[0] + ' / ' + s[1]; frame(); }
    function relang() { P = Object.assign(physics(planet.w), { w: planet.w, created: P.created }); scene = Scene(cv, P, {}); resize(); cv.setAttribute('aria-label', (P.w.nm || '') + ' · ' + T(KNAME[P.kind][0], KNAME[P.kind][1])); buildHud(); buildBar(); buildTabs(); buildSlots(); renderPanel(); tick(); }

    var ro = window.ResizeObserver ? new ResizeObserver(resize) : null; if (ro) ro.observe(view); else window.addEventListener('resize', resize);
    var mo = new MutationObserver(function () { closeSheet(); relang(); }); mo.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-lang'] });
    var onVis = function () { if (!doc.hidden) { frame(); tick(); } else save(); };
    doc.addEventListener('visibilitychange', onVis); window.addEventListener('pagehide', save);
    relang(); checkStage(true); gifts(); lastEs = expState(vnow());
    timers.push(setInterval(frame, RM.matches ? 1000 : 83), setInterval(tick, 1000));
    track('home-open', P.kind);
    live = { destroy: function () { dead = true; timers.forEach(clearInterval); if (ro) ro.disconnect(); else window.removeEventListener('resize', resize); mo.disconnect(); doc.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', save); closeSheet(); save(); },
      refresh: function (pl) { if (pl && pl.w) { planet.w = pl.w; } relang(); }, state: function () { return H; } };
    return live;
  }

  /* ================= 남의 행성 구경 ================= */
  var liveV = null;
  function visit(root, item) {
    if (liveV) { try { liveV.destroy(); } catch (e) {} liveV = null; }
    if (!root || !item || !item.w) return null;
    root.textContent = ''; root.classList.add('hm', 'hm-visit');
    var w = item.w, dead = false, P, scene, liked = {};
    try { liked = JSON.parse(localStorage.getItem('cosmic-atlas-guestbook-liked') || '{}') || {}; } catch (e) {}
    var view = el('section', 'hm-view'), cv = el('canvas', 'hm-cv hm-px'), hud = el('div', 'hm-hud'), info = el('div', 'hm-vinfo'); cv.setAttribute('role', 'img'); view.append(cv, hud);
    root.append(view, info);
    var likes = Number(item.l) || 0;
    function render() {
      P = physics(w); P.w = w; P.created = Number(item.t) || 0; scene = Scene(cv, P, {});
      var d = P.d; hud.textContent = ''; info.textContent = '';
      var l = el('div', 'hm-hl'), globe = el('canvas', 'hm-globe hm-px'); try { CosmicWorld.draw(globe, w, 40, 0); } catch (e) {}
      var nm = el('div', 'hm-nm'); nm.append(el('b', '', w.nm || T('이름 없는 행성', 'Unnamed world')), el('span', 'hm-stage', T(KNAME[P.kind][0], KNAME[P.kind][1]))); l.append(globe, nm);
      var r = el('div', 'hm-hr'); r.append(el('b', 'hm-temp', Math.round(d.tC) + '°C')); hud.append(l, r);
      cv.setAttribute('aria-label', (w.nm || '') + ' · ' + T(KNAME[P.kind][0], KNAME[P.kind][1]));
      var stats = el('div', 'hm-vstats');
      var st = function (ic, k, v) { var s = el('span', 'hm-vs'); s.append(icon(ic), el('small', '', k), el('b', '', v)); stats.append(s); };
      st('sun', T('별', 'Star'), d.starName || ''); st('cake', T('1년', 'Year'), d.yearText || ''); st(P.locked ? 'dusk' : 'clock', T('하루', 'Day'), P.locked ? T('영원한 황혼', 'Endless twilight') : P.rotH + 'h'); if (d.twin) st('pin', T('닮은 행성', 'Twin'), d.twin.name);
      info.append(stats);
      var who = el('p', 'hm-vline'); who.append(el('b', '', (item.n || T('익명', 'Anonymous'))), el('span', '', item.m || '')); info.append(who);
      var row = el('div', 'hm-brow');
      var lb = btn('hm-btn' + (liked[item.id] ? ' done' : '')); lb.append(icon('star'), el('span', '', T('별 주기', 'Give a star')), el('b', '', String(likes))); lb.disabled = !!liked[item.id] || !(item.id > 0);
      lb.addEventListener('click', function () {
        lb.disabled = true; track('home-neighbor', 'like');
        fetch('/api/guestbook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ like: item.id }) }).then(function (r2) { return r2.json(); }).then(function (j) { if (j && j.ok) { likes = Number(j.l) || likes + 1; liked[item.id] = 1; try { localStorage.setItem('cosmic-atlas-guestbook-liked', JSON.stringify(liked)); } catch (e) {} lb.lastChild.textContent = String(likes); lb.classList.add('done'); } else lb.disabled = false; }).catch(function () { lb.disabled = false; });
      });
      var rp = el('a', 'hm-btn2'); rp.href = '/guestbook/index.html?id=' + item.id; rp.append(icon('reply'), el('span', '', T('방명록 답글', 'Reply in guestbook')));
      var bk = el('a', 'hm-btn2'); bk.href = '/make/'; bk.append(icon('back'), el('span', '', T('내 행성', 'My planet')));
      row.append(lb, rp, bk); info.append(row);
      resize();
    }
    function resize() { var cw = view.clientWidth; if (cw < 40) return; scene.layout(cw); var s = scene.size(); cv.style.aspectRatio = s[0] + ' / ' + s[1]; frame(); }
    function frame() { if (dead || doc.hidden) return; var f = Number(w.lk && w.lk.f) || 0, b = BUILD.filter(function (x) { return x.f === f; })[0], slots = new Array(NSLOT).fill(null); if (b) slots[2] = { id: b.id }; scene.draw(vnow(), { stage: 2, slots: slots, grow: 2 }); }
    var ro = window.ResizeObserver ? new ResizeObserver(resize) : null; if (ro) ro.observe(view); else window.addEventListener('resize', resize);
    var mo = new MutationObserver(render); mo.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-lang'] });
    render(); var iv = setInterval(frame, RM.matches ? 1000 : 83);
    track('home-neighbor', 'visit');
    liveV = { destroy: function () { dead = true; clearInterval(iv); if (ro) ro.disconnect(); else window.removeEventListener('resize', resize); mo.disconnect(); } };
    return liveV;
  }

  function unmount() { if (live) { try { live.destroy(); } catch (e) {} live = null; } if (liveV) { try { liveV.destroy(); } catch (e) {} liveV = null; } }
  window.CosmicHome = { mount: mount, visit: visit, unmount: unmount, FINDS: FINDS, BUILD: BUILD, STAGES: STAGES };
})();
