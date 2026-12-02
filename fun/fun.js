/* COSMIC ATLAS 재미 층 — 별가루 · 메달 · 숨은 것 찾기 · 여권.
   모든 페이지에 <script src="/fun/fun.js" defer></script> 한 줄. CSS 는 이 스크립트가 붙인다.
   window.CosmicFun = { dust(), addDust(n, why), has(id), unlock(id), list(), on(evt, fn), toast(msg), finds(), open(tab), close(), drawMedal(cv, id, px), facts, factOfDay() }
   한 줄 과학: 발견·메달 토스트, 여권 맨 위 '오늘의 한 줄', 바닥글 위 한 줄. 문장은 평서형 사실만.
   저장: localStorage 'cosmic-atlas-fun' = { d:별가루, m:{메달:시각}, f:{찾은 것:시각}, v:{행성:시각}, r:{끝까지 읽은 노트:1}, s:{들른 곳:1}, c:{깬 게임:1}, g:'오늘 별가루 받은 날', n:본 쪽 수 }
   규칙: 이 기기에만 저장 · 로그인 없음 · 순위 없음 · 연속 출석 세지 않음 · 알림 권한 묻지 않음. 근거와 레퍼런스는 fun/research.md. */
(function () {
  'use strict';
  if (window.CosmicFun) return;
  var PATH = location.pathname.replace(/index\.html$/, '');
  if (/\/admin\//.test(PATH)) return;                                  // 관제실에서는 꺼짐
  var SRC = (document.currentScript && document.currentScript.src) || new URL('/fun/fun.js', location.href).href;
  var KEY = 'cosmic-atlas-fun', PROG = 'cosmic-atlas-progress-v1';
  var doc = document, root = doc.documentElement;
  var en = function () { return root.getAttribute('data-lang') === 'en'; };
  var T = function (o) { return o == null ? '' : typeof o === 'string' ? o : (en() ? o.en : o.ko) || o.ko || ''; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var jget = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  var track = function (t, v) { try { window.caTrack && window.caTrack('ui', v == null ? { t: t } : { t: t, v: v }); } catch (e) {} };
  var reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- 어디에 있나 ---------- */
  var m, PAGE = 'etc', PID = '';
  if ((m = PATH.match(/\/notes\/([^/]+)\//))) { PAGE = 'note'; PID = m[1]; }
  else if ((m = PATH.match(/\/play\/([^/]+)\//))) { PAGE = 'game'; PID = m[1]; }
  else if (/\/play\/$/.test(PATH)) PAGE = 'play';
  else if (/\/make\//.test(PATH)) PAGE = 'make';
  else if (/\/guestbook\//.test(PATH)) PAGE = 'gb';
  else if (/\/practice\//.test(PATH)) PAGE = 'about';
  else if (doc.body ? doc.body.classList.contains('home') : /^\/?$/.test(PATH)) PAGE = 'home';
  else if (/^\/?$/.test(PATH)) PAGE = 'home';

  /* 행성 여덟 (games/meta.js 와 같은 순서). dir = 게임 폴더 */
  var PLANETS = [
    { id: 'sand-cycle', dir: 'sand-sky', ko: '모래 하늘', en: 'Sand Sky' }, { id: 'green-star', dir: 'green-star', ko: '녹색 별', en: 'Green Star' },
    { id: 'apep', dir: 'apep', ko: '껍질 장부', en: 'Shell Ledger' }, { id: 'iron-rain', dir: 'iron-rain', ko: '철의 저녁', en: 'Iron Evening' },
    { id: 'carbon-world', dir: 'carbon-world', ko: '레몬 세계', en: 'Lemon World' }, { id: 'salt-clouds', dir: 'salt-clouds', ko: '소금 구름', en: 'Salt Clouds' },
    { id: 'janus', dir: 'janus', ko: '보이지 않는 지도', en: 'Unseen Map' }, { id: 'long-pulse', dir: 'long-pulse', ko: '다음 신호', en: 'Next Pulse' }];
  var byDir = {}; PLANETS.forEach(function (p) { byDir[p.dir] = p; });

  /* ---------- 메달 (20) ---------- g = 7×7 그림, tier 1 동 · 2 은 · 3 금, cat = 띠 색, dust = 받는 별가루 */
  var MEDALS = [
    { id: 'hello', cat: 'go', tier: 1, dust: 5, ko: '첫 착륙', en: 'First Landing', hko: '두 곳 방문. 발자국 1개 추가.', hen: 'Visit two places. One footprint added.', g: '.......|......#|.....##|#...##.|##.##..|.###...|..#....' },
    { id: 'first-clear', cat: 'game', tier: 1, dust: 15, ko: '첫 완성', en: 'First Clear', hko: '게임 1개 완성', hen: 'Clear one game', g: '...#...|..###..|#######|.#####.|..###..|.##.##.|.#...#.' },
    { id: 'two-clear', cat: 'game', tier: 2, dust: 25, ko: '두 행성 완성', en: 'Two Worlds', hko: '게임 2개 완성', hen: 'Clear two games', g: '#######|#.###.#|#.###.#|.#####.|..###..|...#...|.#####.' },
    { id: 'sand-3', cat: 'game', tier: 1, dust: 10, ko: '하늘 수집가', en: 'Sky Collector', hko: '모래 하늘 결말 3개', hen: '3 Sand Sky endings', g: '#######|.#...#.|..#.#..|...#...|..#.#..|.#.#.#.|#######' },
    { id: 'sand-all', cat: 'game', tier: 3, dust: 30, ko: '일곱 하늘', en: 'Seven Skies', hko: '모래 하늘 결말 전부', hen: 'Every Sand Sky ending', g: '#######|.#####.|..###..|...#...|..#.#..|.#####.|#######' },
    { id: 'green-5', cat: 'game', tier: 2, dust: 20, ko: '별 색 다섯', en: 'Five Star Colours', hko: '녹색 별에서 별 색 5가지', hen: '5 star colours in Green Star', g: '...#...|...#...|..###..|#######|..###..|...#...|...#...' },
    { id: 'note-1', cat: 'note', tier: 1, dust: 8, ko: '끝까지 읽음', en: 'Read to the End', hko: '노트 하나 끝까지', hen: 'Finish one note', g: '.####..|.#..##.|.#...#.|.#.#.#.|.#...#.|.#.#.#.|.#####.' },
    { id: 'note-3', cat: 'note', tier: 2, dust: 20, ko: '노트 세 권', en: 'Three Notes', hko: '노트 3개 끝까지', hen: 'Finish three notes', g: '.......|###.###|#.###.#|#..#..#|#..#..#|#######|.......' },
    { id: 'note-all', cat: 'note', tier: 3, dust: 40, ko: '아틀라스 완독', en: 'Atlas Reader', hko: '노트 8개 끝까지', hen: 'Finish all eight notes', g: '...#...|.#####.|#######|.#####.|.#...#.|.#####.|......#' },
    { id: 'all-planets', cat: 'go', tier: 2, dust: 25, ko: '여덟 행성 도장', en: 'Eight Stamps', hko: '모든 행성 방문', hen: 'Visit every planet', g: '.....##|..###.#|.####..|.###.#.|#.####.|#.###..|##.....' },
    { id: 'loop', cat: 'go', tier: 1, dust: 10, ko: '한 바퀴', en: 'Full Orbit', hko: '홈·노트·게임·내 행성·방명록', hen: 'Home, a note, games, My Planet, guestbook', g: '..###..|.#...#.|#.....#|#..#..#|#.....#|.#...##|..###.#' },
    { id: 'my-planet', cat: 'make', tier: 2, dust: 20, ko: '내 행성', en: 'My Planet', hko: '내 행성 1개', hen: 'One planet of your own', g: '..#....|..###..|..#....|.####..|######.|######.|.####..' },
    { id: 'first-post', cat: 'make', tier: 1, dust: 10, ko: '첫 한마디', en: 'First Words', hko: '방명록에 글 1개', hen: 'One guestbook post', g: '.#####.|#######|#.#.#.#|#######|.#####.|..##...|..#....' },
    { id: 'vote', cat: 'make', tier: 1, dust: 5, ko: '한 표', en: 'One Vote', hko: '다음 게임에 투표', hen: 'Vote for the next game', g: '...#...|..###..|.#####.|...#...|...#...|.#####.|.#####.' },
    { id: 'find-1', cat: 'find', tier: 1, dust: 5, ko: '첫 발견', en: 'First Find', hko: '떠다니는 물체 1종 발견', hen: 'Find one drifting object', g: '.###...|#...#..|#...#..|#...#..|.####..|.....#.|......#' },
    { id: 'find-5', cat: 'find', tier: 2, dust: 20, ko: '다섯 발견', en: 'Five Finds', hko: '떠다니는 물체 5종 발견', hen: 'Find five drifting objects', g: '.......|..###..|.#...#.|#..#..#|.#...#.|..###..|.......' },
    { id: 'find-all', cat: 'find', tier: 3, dust: 50, ko: '수집첩 완성', en: 'Full Album', hko: '떠다니는 물체 10종 전부', hen: 'Find all ten drifting objects', g: '..###..|.#####.|#######|#.#.#.#|#######|.#...#.|#.....#' },
    { id: 'night-owl', cat: 'go', tier: 1, dust: 8, secret: 1, ko: '심야 관측', en: 'Night Watch', hko: '자정 이후 방문. 별도 이 시간에 일합니다.', hen: 'Visit after midnight. The stars work this shift too.', g: '..###..|.###...|###....|###....|###...#|.#####.|..###..' },
    { id: 'bilingual', cat: 'go', tier: 1, dust: 5, secret: 1, ko: '두 언어 여행자', en: 'Two Tongues', hko: '언어 전환', hen: 'Language switched', g: '..###..|.#.#.#.|#######|#..#..#|#######|.#.#.#.|..###..' },
    { id: 'dust-100', cat: 'find', tier: 2, dust: 0, secret: 1, ko: '별가루 100', en: '100 Stardust', hko: '별가루 100 모으기', hen: 'Gather 100 stardust', g: '.......|.#####.|#######|.#####.|..###..|...#...|.......' }
  ];
  var MBY = {}; MEDALS.forEach(function (x) { MBY[x.id] = x; });
  var CAT = { game: '#ff8a4c', note: '#55d3a6', go: '#8a7fd6', make: '#ffd36e', find: '#ff5fa2' };
  var TIER = { 1: ['#e0a06a', '#8a4f22', '#3a1d08'], 2: ['#e4e0ff', '#8a84c0', '#2a245a'], 3: ['#ffd36e', '#c98a2e', '#4a2c05'] };

  /* ---------- 떠다니는 것 (10) ---------- at = 잘 나타나는 곳, real = 실제 물체(과학 한 줄) / 아니면 [상상] */
  var FINDS = [
    { id: 'voyager', at: ['home'], real: 1, ko: '보이저 1호', en: 'Voyager 1', where: { ko: '홈', en: 'Home' },
      fko: '1977년에 발사돼 2012년 별 사이 공간에 들어섰습니다. 가장 멀리 간 탐사선입니다.', fen: 'Launched in 1977, it entered interstellar space in 2012. It is the most distant spacecraft.',
      pal: { w: '#ebe8ff', L: '#b6aeea', y: '#ffd36e', o: '#ff8a4c', g: '#8a7fd6', d: '#5a4bb0' },
      px: '...........g...|..www.....g....|.wwwww...g.....|wwwLwwwyyo.....|wwwwwwwyy......|.wwwww.yy......|..www.d........|.....d.........|....d..........|...dd..........' },
    { id: 'record', at: ['gb'], real: 1, ko: '골든 레코드', en: 'Golden Record', where: { ko: '방명록', en: 'Guestbook' },
      fko: '보이저에 실린 금빛 음반입니다. 55개 언어의 인사 가운데 “안녕하세요”가 있습니다.', fen: 'The gold-plated disc aboard Voyager carries greetings in 55 languages, Korean among them.',
      pal: { g: '#c98a2e', G: '#ffd36e', d: '#8a4f22', k: '#07051a' },
      px: '...ggggg...|.ggGGGGGgg.|.gGggggGGg.|gGgGGGGgGGg|gGgGdddGgGg|gGgGdkdGgGg|gGgGdddGgGg|gGGgGGGgGGg|.gGGgggGGg.|.ggGGGGGgg.|...ggggg...' },
    { id: 'sputnik', at: ['play'], real: 1, ko: '스푸트니크 1호', en: 'Sputnik 1', where: { ko: '게임', en: 'Play' },
      fko: '1957년에 오른 첫 인공위성입니다. 지름 58cm 금속 공에 안테나 네 개가 달렸습니다.', fen: 'The first artificial satellite, launched in 1957, was a 58 cm metal sphere with four antennas.',
      pal: { a: '#b6aeea', s: '#8a84c0', S: '#e4e0ff', W: '#ffffff' },
      px: 'a..............|.aa............|...aaa....sss..|......aaasSSSs.|aaaaaaaaaSSWSSs|......aaasSSSs.|...aaa....sss..|.aa............|a..............' },
    { id: 'jwst', at: ['note'], real: 1, ko: '제임스웹 망원경', en: 'Webb Telescope', where: { ko: '행성 노트', en: 'Notes' },
      fko: '금을 입힌 육각 거울 18장이 지름 6.5m 주거울을 이룹니다. 이 아틀라스의 여러 관측이 여기서 나왔습니다.', fen: 'Eighteen gold-coated hexagonal segments form its 6.5 m mirror. Several observations in this atlas come from it.',
      pal: { g: '#ffd36e', G: '#c98a2e', k: '#5a4bb0', p: '#b6aeea', P: '#ff9fc6' },
      px: '......ggg......|.....ggggg.....|....ggGgGgg....|....ggggggg....|.....ggGgg.....|......ggg......|.......k.......|..ppppppppppp..|.ppPPPPPPPPPpp.|ppPPPPPPPPPPPpp|.ppppppppppppp.' },
    { id: 'toolbag', at: ['make'], real: 1, ko: '잃어버린 공구 가방', en: 'Lost Tool Bag', where: { ko: '내 행성', en: 'My Planet' },
      fko: '2008년 우주 유영 중 놓친 가방입니다. 여덟 달 넘게 지구를 돌았고 쌍안경으로 관측됐습니다.', fen: 'Lost during a 2008 spacewalk, it orbited Earth for more than eight months and was observed with binoculars.',
      pal: { s: '#8a84c0', w: '#ebe8ff', g: '#ff8a4c', k: '#5a4bb0' },
      px: '...ssss....|..s....s...|.wwwwwwwww.|wwwwwwwwwww|wwgggwwwwww|wwgggwwkkww|wwwwwwwwwww|wwwwwwwwwww|.wwwwwwwww.' },
    { id: 'halley', at: ['note', 'home'], real: 1, ko: '핼리 혜성', en: 'Halley’s Comet', where: { ko: '홈 · 노트', en: 'Home · Notes' },
      fko: '약 76년마다 돌아옵니다. 지난 접근은 1986년, 다음은 2061년입니다.', fen: 'It returns about every 76 years. The last pass was in 1986; the next is in 2061.',
      pal: { c: '#55d3a6', C: '#a8f0d8', W: '#ffffff' },
      px: 'c..............|.cc..c.........|...ccc.cc......|.c...cccccc....|...cc.ccCCCc...|......ccCCWWc..|.....c.cCWWWC..|.........CWWC..|..........cc...' },
    { id: 'oumuamua', at: ['home', 'note', 'play', 'make', 'gb', 'about', 'etc'], rare: 1, real: 1, ko: '오우무아무아', en: '‘Oumuamua', where: { ko: '어디든 · 드물게', en: 'Anywhere · rarely' },
      fko: '2017년에 발견됐습니다. 태양계 밖에서 온 것으로 확인된 첫 천체입니다.', fen: 'Discovered in 2017, it is the first confirmed object from outside the solar system.',
      pal: { r: '#b8501f', R: '#ff8a4c' },
      px: '...........rr..|........rrRRr..|.....rrRRRRr...|...rRRRRrr.....|.rRRRrrr.......|.rrrr..........' },
    { id: 'felicette', at: ['about', 'make'], real: 1, ko: '펠리세트', en: 'Félicette', where: { ko: '소개 · 내 행성', en: 'About · My Planet' },
      fko: '1963년 프랑스 로켓으로 우주에 다녀온 첫 고양이입니다. 무사히 돌아왔습니다.', fen: 'The first cat in space flew on a French rocket in 1963 and returned safely.',
      pal: { h: '#b6aeea', k: '#17113f', g: '#55d3a6', w: '#ffffff', p: '#ff9fc6' },
      px: '..hhhhhhh..|.h.......h.|h.k.....k.h|h.kk...kk.h|h.kkkkkkk.h|h.kgkwkgk.h|h.kkwpwkk.h|h..kwwwk..h|.h..www..h.|..hhhhhhh..' },
    { id: 'teapot', at: ['gb', 'note'], ko: '러셀의 찻주전자', en: 'Russell’s Teapot', where: { ko: '방명록 · 노트', en: 'Guestbook · Notes' },
      fko: '[상상] 1952년 철학자 러셀이 지구와 화성 사이에 놓아 본 사고 실험입니다. 증거는 주장하는 쪽이 냅니다.', fen: '[Imagined] A 1952 thought experiment by the philosopher Russell, set between Earth and Mars. The burden of proof lies with the claimant.',
      pal: { w: '#fff3d6', s: '#c8bfa0', h: '#c8bfa0' },
      px: '.....ww......|....wwww.....|.s.wwwwwww.h.|ss.wwwwwwwh.h|.sswwwwwwww.h|..swwwwwwwwh.|...wwwwwww...|....wwwww....' },
    { id: 'ufo', at: ['play', 'home'], ko: '작은 UFO', en: 'Tiny UFO', where: { ko: '게임 · 홈', en: 'Play · Home' },
      fko: '[상상] 외계 생명의 신호는 지금까지 확인된 사례가 0건입니다. 탐색은 계속되고 있습니다.', fen: '[Imagined] Confirmed signals of extraterrestrial life so far: zero. The search continues.',
      pal: { c: '#55d3a6', C: '#a8f0d8', s: '#8a84c0', S: '#e4e0ff', y: '#ffd36e', g: '#5a4bb0' },
      px: '....ccccc....|...cCCCCCc...|..cCCCCCCCc..|.sssssssssss.|sSyySyySyySSs|.sssssssssss.|...g.....g...' }
  ];
  var FBY = {}; FINDS.forEach(function (x) { FBY[x.id] = x; });


  /* ---------- 한 줄 과학 (36) ---------- n = 관련 노트. 노트 8개의 사실 + 잘 알려진 천문 사실. 출처는 fun/research.md */
  var FACTS = [
    { n: 'sand-cycle', ko: 'WASP-107 b의 구름은 규산염, 곧 모래의 재료입니다. 우산은 권하지 않습니다.', en: 'The clouds of WASP-107 b are silicate, the stuff of sand. Umbrellas not recommended.' },
    { n: 'green-star', ko: '백색왜성 WD J1330+6435는 사람 눈에 연두색으로 보일 것으로 계산됩니다.', en: 'The white dwarf WD J1330+6435 is calculated to look pale green to the human eye.' },
    { n: 'green-star', ko: 'WD J1330+6435의 온도는 약 4,000°C입니다.', en: 'WD J1330+6435 has a temperature of about 4,000°C.' },
    { n: 'apep', ko: 'Apep의 두 중심별은 약 190년에 한 번 서로를 돕니다.', en: 'The two central stars of Apep orbit each other about once every 190 years.' },
    { n: 'apep', ko: 'Apep의 먼지 껍질은 두 별이 가까워질 때마다 한 겹씩 생깁니다.', en: 'Apep adds one dust shell each time its two stars draw close.' },
    { n: 'iron-rain', ko: 'WASP-76 b의 낮은 2,400°C를 넘습니다. 철이 기체가 되는 온도입니다.', en: 'The day side of WASP-76 b exceeds 2,400°C, hot enough to vaporize iron.' },
    { n: 'carbon-world', ko: 'PSR J2322−2650 b의 1년은 약 7.8시간입니다. 생일이 하루에 세 번 돌아옵니다.', en: 'A year on PSR J2322−2650 b lasts about 7.8 hours. That is three birthdays a day.' },
    { n: 'carbon-world', ko: '제임스웹은 PSR J2322−2650 b의 대기에서 탄소 분자의 신호를 검출했습니다.', en: 'Webb detected carbon molecules in the atmosphere of PSR J2322−2650 b.' },
    { n: 'salt-clouds', ko: 'GJ 504 b의 온도는 약 290°C입니다. 빵 굽는 오븐과 비슷합니다.', en: 'GJ 504 b is about 290°C, close to a baking oven.' },
    { n: 'janus', ko: '야누스는 약 15분에 한 바퀴 돕니다. 하루가 커피 한 잔보다 짧습니다.', en: 'Janus rotates once in about 15 minutes. Its day is shorter than a coffee break.' },
    { n: 'janus', ko: '야누스의 한쪽 면은 수소, 반대쪽 면은 헬륨의 특징을 보입니다.', en: 'One face of Janus shows hydrogen; the other shows helium.' },
    { n: 'long-pulse', ko: 'GPM J1839−10은 약 21분마다 전파 펄스를 보냅니다. 시계로 쓰기에는 조금 느립니다.', en: 'GPM J1839−10 emits a radio pulse about every 21 minutes. A little slow for a clock.' },
    { n: 'long-pulse', ko: 'GPM J1839−10의 펄스에는 약 9시간마다 반복되는 구조가 있습니다.', en: 'The pulses of GPM J1839−10 show a pattern that repeats about every 9 hours.' },
    { ko: '햇빛이 지구에 닿는 데 약 8분 20초가 걸립니다. 지금 보이는 태양은 8분 전 모습입니다.', en: 'Sunlight takes about 8 minutes 20 seconds to reach Earth. The Sun you see is 8 minutes old.' },
    { ko: '금성의 하루는 금성의 1년보다 깁니다. 달력 만들기가 까다롭습니다.', en: 'A day on Venus is longer than its year. Calendars are difficult there.' },
    { ko: '금성은 대부분의 행성과 반대 방향으로 자전합니다.', en: 'Venus rotates in the opposite direction to most planets.' },
    { ko: '토성의 평균 밀도는 물보다 낮습니다. 충분히 큰 욕조가 있다면 뜹니다.', en: 'Saturn’s average density is lower than that of water. Given a large enough bathtub, it floats.' },
    { ko: '토성의 고리는 대부분 물 얼음입니다.', en: 'Saturn’s rings are mostly water ice.' },
    { ko: '목성의 대적점은 지구보다 넓은 폭풍입니다.', en: 'Jupiter’s Great Red Spot is a storm wider than Earth.' },
    { ko: '목성의 위성 이오에는 활화산이 400개 넘게 있습니다.', en: 'Jupiter’s moon Io has more than 400 active volcanoes.' },
    { ko: '달은 해마다 약 3.8cm씩 지구에서 멀어집니다. 손톱이 자라는 속도와 비슷합니다.', en: 'The Moon moves about 3.8 cm farther from Earth each year, roughly the speed fingernails grow.' },
    { ko: '태양은 태양계 질량의 약 99.8%를 차지합니다.', en: 'The Sun holds about 99.8% of the solar system’s mass.' },
    { ko: '태양은 1초에 약 400만 톤의 질량을 빛으로 바꿉니다.', en: 'The Sun converts about 4 million tons of mass into light every second.' },
    { ko: '화성의 올림푸스 산은 높이 약 22km입니다. 에베레스트의 약 2.5배입니다.', en: 'Olympus Mons on Mars is about 22 km high, roughly 2.5 times Everest.' },
    { ko: '국제우주정거장은 약 90분에 지구를 한 바퀴 돕니다. 승무원은 하루에 해돋이를 약 16번 봅니다.', en: 'The International Space Station circles Earth about every 90 minutes. The crew sees about 16 sunrises a day.' },
    { ko: '우리은하에는 별이 1,000억 개 넘게 있습니다.', en: 'The Milky Way holds more than 100 billion stars.' },
    { ko: '지금 보이는 안드로메다 은하의 빛은 약 250만 년 전에 출발했습니다.', en: 'The light now seen from the Andromeda galaxy left about 2.5 million years ago.' },
    { ko: '우주의 나이는 약 138억 년입니다.', en: 'The universe is about 13.8 billion years old.' },
    { ko: '수성의 낮은 약 430°C, 밤은 약 −180°C입니다.', en: 'Mercury reaches about 430°C by day and −180°C at night.' },
    { ko: '천왕성은 자전축이 약 98도 기울어, 옆으로 누운 채 공전합니다. 계절 하나가 약 21년입니다.', en: 'Uranus is tilted about 98 degrees and orbits on its side. Each season lasts about 21 years.' },
    { ko: '해왕성의 바람은 시속 2,000km에 이릅니다.', en: 'Winds on Neptune reach about 2,000 km/h.' },
    { ko: '명왕성의 하트 모양 평원은 질소 얼음입니다.', en: 'The heart-shaped plain on Pluto is nitrogen ice.' },
    { ko: '태양 같은 별을 도는 외계행성은 1995년에 처음 발견됐습니다.', en: 'The first planet around a Sun-like star was found in 1995.' },
    { ko: '확인된 외계행성은 6,000개를 넘습니다.', en: 'More than 6,000 exoplanets have been confirmed.' },
    { ko: '백색왜성은 지구만 한 크기에 태양만 한 질량을 담습니다.', en: 'A white dwarf packs about the mass of the Sun into the size of Earth.' },
    { ko: '중성자별 물질은 찻숟가락 하나가 수십억 톤입니다.', en: 'A teaspoon of neutron-star matter weighs billions of tons.' },
    { ko: '1광년은 약 9조 4,600억 km입니다.', en: 'One light-year is about 9.46 trillion km.' },
    { ko: '토성의 위성 엔셀라두스는 얼음 틈으로 물기둥을 뿜습니다.', en: 'Saturn’s moon Enceladus vents water plumes through cracks in its ice.' }
  ];
  var BASE = new URL('../', SRC).href;
  function dayN() { var d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
  function factOfDay(shift) { return FACTS[(dayN() * 7 + (shift || 0)) % FACTS.length]; }
  function factRandom() { return FACTS[Math.floor(Math.random() * FACTS.length)]; }
  function factHTML(f, cls, label) { var tag = f.n ? 'a' : 'p'; return '<' + tag + ' class="' + cls + '"' + (f.n ? ' href="' + BASE + 'notes/' + f.n + '/index.html" data-cf-fact="' + f.n + '"' : '') + '>' + (label ? '<b>' + label + '</b>' : '') + '<span>' + esc(T(f)) + '</span>' + (f.n ? '<i>' + T({ ko: '노트', en: 'Note' }) + ' →</i>' : '') + '</' + tag + '>'; }

  /* ---------- 저장 ---------- */
  var S;
  function load() { var s = jget(KEY, {}) || {}; S = { d: Math.max(0, +s.d || 0), m: s.m || {}, f: s.f || {}, v: s.v || {}, r: s.r || {}, s: s.s || {}, c: s.c || {}, g: s.g || '', n: +s.n || 0 }; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  load();

  var subs = {};
  function emit(evt, data) { (subs[evt] || []).forEach(function (fn) { try { fn(data); } catch (e) {} }); try { window.dispatchEvent(new CustomEvent('cosmic:fun', { detail: { type: evt, data: data } })); } catch (e) {} }
  function on(evt, fn) { (subs[evt] = subs[evt] || []).push(fn); return function () { subs[evt] = (subs[evt] || []).filter(function (f) { return f !== fn; }); }; }

  function addDust(n, why) {
    n = Math.round(+n || 0); if (!n) return S.d;
    load(); if (n < 0 && S.d + n < 0) return false;                     // 모자라면 쓰지 않는다
    S.d += n; save(); paintDust(n > 0); emit('dust', { dust: S.d, n: n, why: why || '' });
    if (S.d >= 100) unlock('dust-100');
    return S.d;
  }
  function has(id) { id = String(id); return id.indexOf('find:') === 0 ? !!S.f[id.slice(5)] : !!S.m[id]; }
  function unlock(id) {
    var md = MBY[id]; if (!md) return false; load(); if (S.m[id]) return false;
    S.m[id] = Date.now(); save();
    track('fun-medal', id);
    toast({ kind: 'medal', id: id, title: T({ ko: '메달', en: 'Medal' }) + ' · ' + T(md), sub: md.dust ? '+' + md.dust : '', line: PAGE === 'game' ? '' : T(factRandom()) });   // 게임 중에는 한 줄 없이 짧게
    emit('medal', { id: id });
    if (md.dust) addDust(md.dust, 'medal:' + id);
    if (panel && panel.classList.contains('is-open')) renderPanel();
    return true;
  }
  function list() { return MEDALS.map(function (x) { return { id: x.id, ko: x.ko, en: x.en, how: { ko: x.hko, en: x.hen }, cat: x.cat, tier: x.tier, dust: x.dust, secret: !!x.secret, got: !!S.m[x.id], at: S.m[x.id] || 0 }; }); }
  function finds() { return FINDS.map(function (x) { return { id: x.id, ko: x.ko, en: x.en, real: !!x.real, got: !!S.f[x.id], at: S.f[x.id] || 0 }; }); }

  /* ---------- 픽셀 그림 ---------- */
  function drawSprite(cv, f, lock) {
    var rows = f.px.split('|'), w = rows[0].length, h = rows.length; cv.width = w; cv.height = h;
    var g = cv.getContext('2d'); g.clearRect(0, 0, w, h);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var c = rows[y].charAt(x); if (c === '.' || !c) continue; g.fillStyle = lock ? '#3a2f8a' : (f.pal[c] || '#fff'); g.fillRect(x, y, 1, 1); }
    return cv;
  }
  function drawMedal(cv, id, px) {
    var md = MBY[id]; if (!cv || !md) return cv; var got = !!S.m[id], N = 13;
    cv.width = N; cv.height = N; if (px) { cv.style.width = px + 'px'; cv.style.height = px + 'px'; }
    var g = cv.getContext('2d'), t = TIER[md.tier] || TIER[1], face = got ? t[0] : '#2a2260', rim = got ? t[1] : '#1d1650', ink = got ? t[2] : '#3d3290';
    g.clearRect(0, 0, N, N);
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) { var d = Math.hypot(x - 6, y - 6); if (d <= 6.3) { g.fillStyle = d > 5.1 ? rim : face; g.fillRect(x, y, 1, 1); } }
    if (got) { g.fillStyle = '#ffffff'; g.globalAlpha = .55; g.fillRect(3, 2, 2, 1); g.fillRect(2, 3, 1, 2); g.globalAlpha = 1; }
    if (got || !md.secret) { var rows = md.g.split('|'); g.fillStyle = ink; for (var j = 0; j < 7; j++) for (var i = 0; i < 7; i++) if (rows[j].charAt(i) === '#') g.fillRect(3 + i, 3 + j, 1, 1); }
    else { g.fillStyle = ink; [[5, 3], [6, 3], [7, 3], [8, 4], [7, 5], [6, 6], [6, 7], [6, 9]].forEach(function (p) { g.fillRect(p[0], p[1], 1, 1); }); }   // ?
    return cv;
  }
  var DUST_PX = '...#...|..###..|.#####.|#######|.#####.|..###..|...#...';
  function dustIcon() { var c = doc.createElement('canvas'); drawSprite(c, { px: DUST_PX, pal: { '#': '#ffd36e' } }); c.className = 'cf-dusticon'; c.setAttribute('aria-hidden', 'true'); return c; }

  /* ---------- 화면 조각 (느긋하게 만든다) ---------- */
  var host, btn, btnNum, toasts, panel, ready = false, tab = 'medal', pick = null;
  function el(tag, cls, html) { var e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function build() {
    if (ready || !doc.body) return; ready = true;
    var css = doc.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('fun.css', SRC).href; doc.head.appendChild(css);
    host = el('div', 'cf-root cf-at-' + PAGE); host.setAttribute('data-cf', '');
    btn = el('button', 'cf-btn'); btn.type = 'button'; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-haspopup', 'dialog');
    btn.appendChild(dustIcon()); btnNum = el('b'); btn.appendChild(btnNum);
    btn.addEventListener('click', function () { toggle(); });
    toasts = el('div', 'cf-toasts'); toasts.setAttribute('role', 'status'); toasts.setAttribute('aria-live', 'polite');
    host.appendChild(btn); host.appendChild(toasts); doc.body.appendChild(host);
    if (PAGE === 'game') { var gt = function () { host.style.setProperty('--cf-gtop', topEdge() + 'px'); }; gt(); addEventListener('resize', gt); setTimeout(gt, 1500); }
    paintDust(false); flushToasts();
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel && panel.classList.contains('is-open')) { toggle(false); btn.focus(); } });
    doc.addEventListener('pointerdown', function (e) { if (panel && panel.classList.contains('is-open') && !host.contains(e.target)) toggle(false); });
  }
  function paintDust(bump) {
    if (!btn) return; btnNum.textContent = S.d;
    btn.setAttribute('aria-label', T({ ko: '내 여권 · 별가루 ' + S.d, en: 'My passport · ' + S.d + ' stardust' }));
    if (bump && !reduced) { btn.classList.remove('is-bump'); void btn.offsetWidth; btn.classList.add('is-bump'); }
    var n = panel && panel.querySelector('[data-cf-dust]'); if (n) n.textContent = S.d;
  }

  /* 토스트: 위쪽 띠 바로 아래 오른쪽, 한 번에 하나씩 짧게 */
  var queue = [], showing = false;
  function topEdge() {
    var y = 0; ['.site-header', '.stage-bar'].forEach(function (s) { var e = doc.querySelector(s); if (e) { var r = e.getBoundingClientRect(); if (r.bottom > y && r.top < 80 && r.height < 200) y = r.bottom; } });
    return Math.max(8, Math.round(y) + 8);
  }
  function toast(msg) { queue.push(msg && typeof msg === 'object' && (msg.title || msg.kind) ? msg : { title: T(msg) }); if (!ready) { soon(build, 0); return; } flushToasts(); }
  function flushToasts() {
    if (showing || !queue.length || !toasts) return; showing = true;
    var o = queue.shift(), t = el('button', 'cf-toast' + (o.kind ? ' is-' + o.kind : '')); t.type = 'button';
    var ic; if (o.kind === 'medal') { ic = drawMedal(doc.createElement('canvas'), o.id); } else if (o.kind === 'find') { ic = drawSprite(doc.createElement('canvas'), FBY[o.id]); } else ic = dustIcon();
    ic.setAttribute('aria-hidden', 'true'); ic.classList.add('cf-ticon'); t.appendChild(ic);
    var tx = el('span', 'cf-ttext', '<b>' + esc(o.title || '') + (o.sub ? ' <i>' + esc(o.sub) + '</i>' : '') + '</b>' + (o.line ? '<small>' + esc(o.line) + '</small>' : '')); t.appendChild(tx);
    toasts.style.top = topEdge() + 'px'; toasts.appendChild(t);
    t.addEventListener('click', function () { done(); if (o.kind) { tab = o.kind === 'find' ? 'find' : 'medal'; pick = o.id; toggle(true); } });
    var gone = false, timer = setTimeout(done, o.line ? (o.kind === 'find' ? 6500 : 5000) : 3000);
    function done() { if (gone) return; gone = true; clearTimeout(timer); t.classList.add('is-out'); setTimeout(function () { t.remove(); showing = false; flushToasts(); }, reduced ? 0 : 220); }
    requestAnimationFrame(function () { t.classList.add('is-in'); });
  }

  /* ---------- 여권 패널 ---------- */
  function toggle(want) {
    if (!ready) build();
    var open = want == null ? !(panel && panel.classList.contains('is-open')) : !!want;
    if (open && !panel) { panel = el('section', 'cf-panel'); panel.setAttribute('role', 'dialog'); panel.tabIndex = -1; host.appendChild(panel); panel.addEventListener('click', onPanelClick); }
    if (!panel) return;
    if (open) { load(); renderPanel(); needPlanets(); track('fun-open'); emit('open'); }
    panel.classList.toggle('is-open', open); host.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', String(open));
    if (open) { try { panel.focus({ preventScroll: true }); } catch (e) {} }
  }
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function renderPanel() {
    if (!panel) return;
    var nm = MEDALS.filter(function (x) { return S.m[x.id]; }).length, nf = FINDS.filter(function (x) { return S.f[x.id]; }).length, nv = PLANETS.filter(function (p) { return S.v[p.id]; }).length;
    var gift = S.g === today();
    panel.setAttribute('aria-label', T({ ko: '내 여권', en: 'My passport' }));
    var h = '<header class="cf-head"><span class="cf-title">' + T({ ko: '내 여권', en: 'My Passport' }) + '</span><span class="cf-dust"><span data-cf-ic></span><b data-cf-dust>' + S.d + '</b></span>' +
      '<button type="button" class="cf-gift" data-cf-gift' + (gift ? ' disabled' : '') + '>' + (gift ? T({ ko: '오늘 받음', en: 'Collected' }) : T({ ko: '오늘의 별가루 +3', en: 'Daily stardust +3' })) + '</button>' +
      '<button type="button" class="cf-x" data-cf-close aria-label="' + T({ ko: '닫기', en: 'Close' }) + '">×</button></header>';
    h += factHTML(factOfDay(), 'cf-today', T({ ko: '오늘의 한 줄', en: 'Today’s line' }));
    h += '<div class="cf-tabs" role="tablist">' + [['medal', { ko: '메달', en: 'Medals' }, nm + '/' + MEDALS.length], ['find', { ko: '찾은 것', en: 'Finds' }, nf + '/' + FINDS.length], ['stamp', { ko: '도장', en: 'Stamps' }, nv + '/' + PLANETS.length]].map(function (t) {
      return '<button type="button" role="tab" data-cf-tab="' + t[0] + '" aria-selected="' + (tab === t[0]) + '">' + T(t[1]) + '<small>' + t[2] + '</small></button>'; }).join('') + '</div>';
    h += '<div class="cf-body" role="tabpanel">';
    if (tab === 'medal') {
      h += '<ul class="cf-grid cf-medals">' + MEDALS.map(function (x) { var got = !!S.m[x.id]; return '<li><button type="button" class="cf-cell' + (got ? ' is-got' : '') + (pick === x.id ? ' is-pick' : '') + '" data-cf-pick="' + x.id + '" aria-label="' + esc(got || !x.secret ? T(x) : '?') + '"><canvas data-cf-medal="' + x.id + '"></canvas></button></li>'; }).join('') + '</ul>';
      var md = MBY[pick] || MEDALS.filter(function (x) { return !S.m[x.id] && !x.secret; })[0] || MEDALS[0], g2 = !!S.m[md.id], hid = md.secret && !g2;
      h += '<p class="cf-detail' + (g2 ? ' is-got' : '') + '"><b>' + (hid ? '???' : esc(T(md))) + '</b><span>' + (hid ? T({ ko: '숨은 메달', en: 'Secret medal' }) : esc(T({ ko: md.hko, en: md.hen }))) + '</span>' + (md.dust && !hid ? '<i>+' + md.dust + '</i>' : '') + '</p>';
    } else if (tab === 'find') {
      h += '<ul class="cf-grid cf-finds">' + FINDS.map(function (x) { var got = !!S.f[x.id]; return '<li><button type="button" class="cf-cell' + (got ? ' is-got' : '') + (pick === x.id ? ' is-pick' : '') + '" data-cf-pick="' + x.id + '" aria-label="' + esc(got ? T(x) : '?') + '"><canvas data-cf-find="' + x.id + '"></canvas></button></li>'; }).join('') + '</ul>';
      var f = FBY[pick] || FINDS.filter(function (x) { return !S.f[x.id]; })[0] || FINDS[0], g3 = !!S.f[f.id];
      h += '<p class="cf-detail' + (g3 ? ' is-got' : '') + '"><b>' + (g3 ? esc(T(f)) : '???') + '</b><span>' + (g3 ? esc(T({ ko: f.fko, en: f.fen })) : T({ ko: '출현 위치 · ', en: 'Seen near · ' }) + esc(T(f.where))) + '</span></p>';
    } else {
      var P = jget(PROG, {}) || {}, base = BASE;
      h += '<ul class="cf-stamps">' + PLANETS.map(function (p, i) { var got = !!S.v[p.id], cl = !!(P[p.dir] && P[p.dir].cleared);
        return '<li><a class="cf-stamp' + (got ? ' is-got' : '') + '" href="' + base + 'notes/' + p.id + '/index.html"><span class="cf-sart"><canvas data-cf-planet="' + p.id + '"></canvas>' + (cl ? '<em aria-hidden="true">★</em>' : '') + '</span><span class="cf-sname">' + String(i + 1).padStart(2, '0') + ' ' + esc(T(p)) + '</span></a></li>'; }).join('') + '</ul>';
      h += '<p class="cf-detail"><span>' + T({ ko: '도장 = 노트·게임 방문 · ★ = 게임 완성', en: 'Stamp = note or game visited · ★ = game cleared' }) + '</span></p>';
    }
    h += '</div><p class="cf-foot">' + T({ ko: '이 기기에 저장됩니다.', en: 'Stored on this device.' }) + '</p>';
    panel.innerHTML = h;
    panel.querySelector('[data-cf-ic]').appendChild(dustIcon());
    panel.querySelectorAll('[data-cf-medal]').forEach(function (c) { drawMedal(c, c.getAttribute('data-cf-medal')); });
    panel.querySelectorAll('[data-cf-find]').forEach(function (c) { var f = FBY[c.getAttribute('data-cf-find')]; drawSprite(c, f, !S.f[f.id]); });
    paintPlanets();
  }
  function onPanelClick(e) {
    var fa = e.target.closest('[data-cf-fact]'); if (fa) { track('fun-fact', fa.getAttribute('data-cf-fact')); return; }
    var t = e.target.closest('[data-cf-close],[data-cf-tab],[data-cf-pick],[data-cf-gift]'); if (!t) return;
    if (t.hasAttribute('data-cf-close')) { toggle(false); btn.focus(); return; }
    if (t.hasAttribute('data-cf-tab')) { tab = t.getAttribute('data-cf-tab'); pick = null; renderPanel(); var s = panel.querySelector('[data-cf-tab="' + tab + '"]'); s && s.focus(); return; }
    if (t.hasAttribute('data-cf-pick')) { pick = t.getAttribute('data-cf-pick'); renderPanel(); var b = panel.querySelector('[data-cf-pick="' + pick + '"]'); b && b.focus(); return; }
    if (t.hasAttribute('data-cf-gift')) { load(); if (S.g !== today()) { S.g = today(); save(); addDust(3, 'daily'); track('fun-gift'); } renderPanel(); }
  }
  /* 도장 그림: planets.js 가 없는 쪽에서는 패널을 열 때 가져온다 */
  var askedPlanets = false;
  function needPlanets() { if (window.CosmicPlanets || askedPlanets) return; askedPlanets = true; var s = doc.createElement('script'); s.src = new URL('../planets.js', SRC).href; s.onload = paintPlanets; doc.head.appendChild(s); }
  function paintPlanets() { if (!panel || !window.CosmicPlanets) return; panel.querySelectorAll('[data-cf-planet]').forEach(function (c) { try { window.CosmicPlanets.thumb(c, c.getAttribute('data-cf-planet'), 32); } catch (e) {} }); }

  /* ---------- 떠다니는 것 ---------- */
  var floated = false;
  function chooseFind() {
    var here = FINDS.filter(function (f) { return f.at.indexOf(PAGE) >= 0; }); if (!here.length) return null;
    var fresh = here.filter(function (f) { return !S.f[f.id]; }), nFound = Object.keys(S.f).length;
    var p = fresh.length ? (nFound === 0 && S.n >= 3 ? 1 : .45) : .12;      // 아직 하나도 못 찾았으면 세 번째 쪽부터는 꼭 한 번
    if (Math.random() > p) return null;
    var pool = fresh.length && Math.random() < .85 ? fresh : here, common = pool.filter(function (f) { return !f.rare; });
    if (common.length && Math.random() < .8) pool = common;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function floatOne() {
    if (floated || PAGE === 'game' || doc.hidden) return;                 // 게임 중에는 띄우지 않는다
    if (panel && panel.classList.contains('is-open')) { setTimeout(floatOne, 8000); return; }
    var f = chooseFind(); floated = true; if (!f) return; if (!ready) build();
    var b = el('button', 'cf-float'); b.type = 'button'; b.setAttribute('aria-label', T({ ko: '떠다니는 물체', en: 'Drifting object' }));
    var cv = drawSprite(doc.createElement('canvas'), f); cv.style.width = cv.width * 2 + 'px'; cv.style.height = cv.height * 2 + 'px'; b.appendChild(cv);
    var vh = window.innerHeight, top = Math.round(topEdge() + 40 + Math.random() * Math.max(40, vh * .5 - 80)), rtl = Math.random() < .5, dur = Math.round(24 + Math.random() * 10);
    b.style.top = top + 'px';
    if (reduced) { b.classList.add('is-still'); b.style.right = '14px'; }
    else { b.style.setProperty('--cf-from', rtl ? 'calc(100vw + 10px)' : '-60px'); b.style.setProperty('--cf-to', rtl ? '-60px' : 'calc(100vw + 10px)'); b.style.animation = 'cf-drift ' + dur + 's steps(' + dur * 8 + ',end) forwards'; }
    host.appendChild(b);
    var bye = setTimeout(function () { b.remove(); }, (reduced ? 30 : dur) * 1000 + 300);
    b.addEventListener('animationend', function (e) { if (e.animationName === 'cf-drift') b.remove(); });
    b.addEventListener('click', function () {
      clearTimeout(bye); load(); var first = !S.f[f.id];
      if (first) { S.f[f.id] = Date.now(); save(); }
      track('fun-find', f.id); emit('find', { id: f.id, first: first });
      b.style.animationPlayState = 'paused'; b.classList.add('is-caught'); b.disabled = true; setTimeout(function () { b.remove(); }, reduced ? 0 : 420);
      toast({ kind: 'find', id: f.id, title: (first ? T({ ko: '발견', en: 'Found' }) : T({ ko: '재발견', en: 'Seen again' })) + ' · ' + T(f), sub: first ? '+3' : '+1', line: first ? T({ ko: f.fko, en: f.fen }) : '' });
      addDust(first ? 3 : 1, 'find:' + f.id);
      var n = Object.keys(S.f).length; unlock('find-1'); if (n >= 5) unlock('find-5'); if (n >= FINDS.length) unlock('find-all');
      if (panel && panel.classList.contains('is-open')) renderPanel();
    });
  }

  /* ---------- 자동 판정: 기존 기록과 페이지 방문만 본다 ---------- */
  function judge() {
    load(); var dirty = false, P = jget(PROG, {}) || {};
    var mark = function (o, k) { if (!o[k]) { o[k] = o === S.v ? Date.now() : 1; dirty = true; } };
    if (PAGE !== 'etc') mark(S.s, PAGE);
    if (PAGE === 'note' && PLANETS.some(function (p) { return p.id === PID; })) mark(S.v, PID);
    PLANETS.forEach(function (p) { var q = P[p.dir]; if (q && (q.visited || q.cleared)) mark(S.v, p.id); });
    var newClear = [], cleared = PLANETS.filter(function (p) { var q = P[p.dir]; if (q && q.cleared && !S.c[p.dir]) { S.c[p.dir] = 1; dirty = true; newClear.push(p.dir); } return q && q.cleared; }).length;
    if (dirty) save();
    newClear.forEach(function (d) { addDust(10, 'clear:' + d); });
    if (Object.keys(S.s).length >= 2) unlock('hello');
    if (cleared >= 1) unlock('first-clear'); if (cleared >= 2) unlock('two-clear');
    var sand = jget('cosmic-atlas-proto-a-v1', null), ne = sand && sand.endings ? Object.keys(sand.endings).length : 0;
    if (ne >= 3) unlock('sand-3'); if (ne >= 7) unlock('sand-all');
    var gs = jget('cosmic-atlas-green-star-v3', null), COL = ['sky', 'white', 'orange', 'yellow', 'pink', 'cyan', 'blue', 'lime'];
    if (gs && Array.isArray(gs.dex) && gs.dex.filter(function (x) { return COL.indexOf(x) >= 0; }).length >= 5) unlock('green-5');
    var nr = Object.keys(S.r).length; if (nr >= 1) unlock('note-1'); if (nr >= 3) unlock('note-3'); if (nr >= 8) unlock('note-all');
    if (PLANETS.every(function (p) { return S.v[p.id]; })) unlock('all-planets');
    if (['home', 'note', 'play', 'make', 'gb'].every(function (k) { return S.s[k]; })) unlock('loop');
    var mp = jget('cosmic-atlas-myplanet', null); if (mp && mp.w) unlock('my-planet');
    var mine = jget('cosmic-atlas-guestbook-mine', null); if (mine && Object.keys(mine).length) unlock('first-post');
    if (jget('cosmic-atlas-vote', null)) unlock('vote');
    var hr = new Date().getHours(); if (hr >= 0 && hr < 4) unlock('night-owl');
    if (S.d >= 100) unlock('dust-100');
  }
  /* 노트 끝까지 읽기: 20초 넘게 머물고 85% 넘게 내려갔을 때 */
  function watchNote() {
    if (PAGE !== 'note' || S.r[PID] || !PLANETS.some(function (p) { return p.id === PID; })) return;
    var t0 = Date.now(), tick = 0;
    function check() {
      var se = doc.scrollingElement || root, max = se.scrollHeight - window.innerHeight; if (max < 200) return;
      if (se.scrollTop / max < .85 || Date.now() - t0 < 20000) return;
      removeEventListener('scroll', onScroll); clearInterval(iv); load(); if (S.r[PID]) return;
      S.r[PID] = 1; save(); addDust(3, 'read:' + PID); judge();
    }
    function onScroll() { if (tick) return; tick = setTimeout(function () { tick = 0; check(); }, 500); }
    addEventListener('scroll', onScroll, { passive: true }); var iv = setInterval(check, 5000);
  }

  /* 바닥글 위 한 줄: 쪽마다 다른 사실(날짜 + 쪽으로 고정). 게임 화면과 게임 목록(이미 '오늘의 우주 한 줄'이 있음)은 뺀다 */
  var footLine;
  function footFact() {
    if (PAGE === 'game' || PAGE === 'play') return; var ft = doc.querySelector('.site-footer'); if (!ft || !ft.parentNode) return;
    var k = 0; for (var i = 0; i < PATH.length; i++) k = (k * 31 + PATH.charCodeAt(i)) % 997;
    var f = factOfDay(1 + k % (FACTS.length - 1)); if (PAGE === 'note' && f.n === PID) f = factOfDay(2 + k % (FACTS.length - 2));
    if (!footLine) { footLine = el('div', 'cf-root cf-line'); ft.parentNode.insertBefore(footLine, ft); footLine.addEventListener('click', function (e) { var a = e.target.closest('[data-cf-fact]'); if (a) track('fun-fact', a.getAttribute('data-cf-fact')); }); }
    footLine.innerHTML = '<div class="cf-line-in">' + factHTML(f, 'cf-fact', T({ ko: '한 줄 과학', en: 'One line of science' })) + '</div>';
  }

  /* ---------- 시작 ---------- */
  function soon(fn, ms) { if (window.requestIdleCallback && !ms) requestIdleCallback(fn, { timeout: 2500 }); else setTimeout(fn, ms || 600); }
  function start() {
    load(); S.n += 1; save();
    soon(function () { build(); judge(); watchNote(); footFact(); });
    if (PAGE !== 'game') setTimeout(floatOne, 5000 + Math.random() * 9000);
    else setInterval(function () { if (!doc.hidden) judge(); }, 4000);          // 게임을 깬 바로 그때 메달이 뜨도록
    var lang0 = root.getAttribute('data-lang');
    new MutationObserver(function () { var l = root.getAttribute('data-lang'); if (l === lang0) return; if (lang0) unlock('bilingual'); lang0 = l; paintDust(false); footFact(); if (panel && panel.classList.contains('is-open')) renderPanel(); }).observe(root, { attributes: true, attributeFilter: ['data-lang'] });
    addEventListener('storage', function (e) { if (e.key === KEY) { load(); paintDust(false); } else if (e.key === PROG || /^cosmic-atlas-/.test(e.key || '')) judge(); });
    addEventListener('pageshow', function (e) { if (e.persisted) { load(); paintDust(false); judge(); } });
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden && ready) judge(); });
  }

  window.CosmicFun = {
    dust: function () { return S.d; }, addDust: addDust, has: has, unlock: unlock, list: list, finds: finds, on: on, toast: toast,
    open: function (t) { if (t) tab = t; toggle(true); }, close: function () { toggle(false); }, drawMedal: drawMedal, judge: judge, page: PAGE, facts: FACTS, factOfDay: factOfDay
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})();

/* 여권 단추: 아래로 내릴 때는 숨기고, 올리거나 멈추면 다시 보인다 (본문 단추를 가리지 않게) */
(function () {
  var y0 = window.scrollY || 0, t = 0;
  addEventListener('scroll', function () {
    var b = document.querySelector('.cf-btn'); if (!b) return;
    var y = window.scrollY || 0;
    if (y > y0 + 6 && y > 120) b.classList.add('cf-hide'); else if (y < y0 - 6) b.classList.remove('cf-hide');
    y0 = y; clearTimeout(t); t = setTimeout(function () { b.classList.remove('cf-hide'); }, 1400);
  }, { passive: true });
})();
