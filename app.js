/* COSMIC ATLAS 홈 — 기존 스크롤 비행 UX 그대로: 스크롤하면 별이 반짝이며 흐르고, 행성이 하나씩 앞으로 다가왔다 지나간다.
   바뀐 것은 그림과 색뿐: 별·궤도·행성은 저해상도 픽셀로 그리고(planets.js), 글은 한/영 전환(pixel.js CosmicLang). */
(() => {
'use strict';
const L = window.CosmicLang, PX = window.CosmicPixel, PL = window.CosmicPlanets;
const observations = window.COSMIC_RESEARCH || [], editorial = window.COSMIC_EDITORIAL || {}, designs = window.COSMIC_DESIGNS || {};
if (!L || !PX || !PL || !observations.length) return;
const T = o => L.t(o), isEn = () => L.get() === 'en';
const tx = (obj, key) => (obj ? (isEn() && obj[key + '_en'] ? obj[key + '_en'] : obj[key]) : '') || '';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const pad = n => String(n).padStart(2, '0');
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CAT = { light: { ko: '지각', en: 'Perception' }, matter: { ko: '물질과 몸', en: 'Matter & body' }, rhythm: { ko: '관계', en: 'Relation' } };
const telescopeName = o => T(CAT[o.telescope] || { ko: '', en: '' });
const bookmarkSvg = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3h10v14l-5-3-5 3z"/></svg>';
const SAVE_KEY = 'cosmic-atlas-saved', PLAY_KEY = window.COSMIC_PLAY_KEY || 'cosmic-atlas-play-v1', SAND_KEY = 'cosmic-atlas-proto-a-v1';
const MEDAL_EN = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', observer: 'Observer' };
const readJSON = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };

let saved = new Set();
try { const stored = JSON.parse(localStorage.getItem(SAVE_KEY) || '[]'); if (Array.isArray(stored)) saved = new Set(stored.filter(id => observations.some(o => o.id === id))); } catch {}
let motionPaused = matchMedia('(prefers-reduced-motion: reduce)').matches;
let filter = 'all', toastTimer;
const features = observations.slice(0, 6);

/* ---------- 픽셀 그림: 행성 · 카드 · 위성 ---------- */
const u2hex = c => '#' + [c & 255, (c >> 8) & 255, (c >> 16) & 255].map(v => v.toString(16).padStart(2, '0')).join('');
const mix = (a, b, k) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const ch = s => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k); return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join(''); };
const PLANET_N = 176; // 우주 비행 행성 캔버스 한 변(픽셀). 화면에서 정수배 가까이 커진다
const SPK = ['#8a7fd6', '#c8bff5', '#fffbea'].map(PX.hex2u); // 십자 반짝이 (레퍼런스 03의 + 별)
function sparkle(S, x, y, big){ PL.put(S, x, y, SPK[2]); const a = big ? 2 : 1; for (let k = 1; k <= a; k++){ const c = SPK[k === 1 ? 1 : 0]; PL.put(S, x + k, y, c); PL.put(S, x - k, y, c); PL.put(S, x, y + k, c); PL.put(S, x, y - k, c); } }
function drawPlanet(cv, id, t, rk = 0.42){
  const S = PL.surface(cv), r = Math.min(cv.width, cv.height) * rk, cx = cv.width / 2, cy = cv.height / 2;
  PL.draw(S, id, cx, cy, r, t);
  if (r > 20) for (let i = 0; i < 4; i++){ // 행성 둘레에 천천히 깜박이는 십자 반짝이 넷
    const w = Math.sin(t * 1.9 + i * 1.7); if (w < 0.25) continue;
    const a = i * 1.57 + 0.6 + PX.hsh(i, id.length) * 0.9, d = r * (1.06 + 0.1 * PX.hsh(id.length, i));
    sparkle(S, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.92, w > 0.8);
  }
  S.g.putImageData(S.img, 0, 0);
}
/* 첫 화면의 윔지컬 포인트: 초승달과 분홍 꽃 두 송이 (레퍼런스 03-01) — 28×14 픽셀, 한 장면 7색 */
const CHARM = { moon: '#fffbea', moonS: '#e4e0ff', petal: '#e9a8c8', petalL: '#f6cfe0', core: '#ffd36e', leaf: '#8a7fd6', sp: '#c8bff5' };
function drawCharm(t){
  const cv = $('#heroCharm'); if (!cv) return; const W = 28, H = 14; cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const px = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){ // 초승달: 큰 원에서 오른쪽 위로 밀린 원을 뺀다
    const d = Math.hypot(x + .5 - 7, y + .5 - 7), d2 = Math.hypot(x + .5 - 9.2, y + .5 - 5.8);
    if (d < 5.4 && d2 > 4.6) px(x, y, (x + y) % 3 === 0 && d > 4 ? CHARM.moonS : CHARM.moon);
  }
  const flower = (x, y, k) => { [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy], i) => px(x + dx, y + dy, i === k ? CHARM.petalL : CHARM.petal)); px(x, y, CHARM.core); };
  flower(18, 4, 0); flower(24, 9, 3); px(21, 7, CHARM.leaf); px(22, 6, CHARM.leaf);
  const blink = motionPaused ? 1 : Math.floor(t / 520) % 3; // 반짝이 세 개가 돌아가며 켜진다
  [[15, 10], [26, 3], [12, 2]].forEach(([x, y], i) => { if (i === blink || motionPaused) { px(x, y, CHARM.sp); px(x + 1, y, CHARM.leaf); px(x - 1, y, CHARM.leaf); px(x, y + 1, CHARM.leaf); px(x, y - 1, CHARM.leaf); } });
}
function scene(id, W, H, t, rk, hue){ // 디더링 밤하늘 위의 행성 한 장 (카드·위성 그림)
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const S = PL.surface(cv);
  const ramp = ['#07051a', '#0e0a2a', '#17113f', mix('#17113f', hue || '#ffd36e', .28)].map(PX.hex2u);
  const st = ['#4b3d7a', '#8a7fd6', '#fffbea'].map(PX.hex2u);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
    const d = Math.hypot((x - W / 2) / W, (y - H / 2) / H * .8), n = PX.fbm(x * .06 + t, y * .08);
    let c = PX.pick(ramp, clamp(.62 - d * 1.15 + (n - .5) * .35), x, y);
    if (PX.hsh(x + .3 + t, y + .7) < .012) c = st[PX.hsh(y, x + t) > .8 ? 2 : PX.hsh(x, y) > .5 ? 1 : 0];
    S.buf[y * W + x] = c;
  }
  PL.draw(S, id, W / 2, H / 2, Math.min(W, H) * rk, t); S.g.putImageData(S.img, 0, 0);
  return cv.toDataURL();
}
const cardArt = {};
const cardUri = o => cardArt[o.id] || (cardArt[o.id] = scene(o.id, 136, 80, 1.7 + observations.indexOf(o) * .7, .46, o.hue));

/* ---------- 알림 · 저장 ---------- */
function notify(msg){ const t = $('#toast'); t.textContent = T(msg); t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400); }
function persistSaved(){ try { localStorage.setItem(SAVE_KEY, JSON.stringify([...saved])); } catch { notify({ ko: '이 브라우저에서는 현재 방문 중에만 저장됩니다.', en: 'Saved for this visit only in this browser.' }); } $('#savedCount').textContent = String(saved.size); }
function toggleSave(id){ if (saved.has(id)){ saved.delete(id); notify({ ko: '저장한 연구에서 해제했습니다.', en: 'Removed from your saved notes.' }); } else { saved.add(id); notify({ ko: '나의 아카이브에 저장했습니다.', en: 'Saved to your archive.' }); } persistSaved(); renderArchive(); }

/* ---------- 아카이브 · 관측 기록 ---------- */
const GAMES = window.COSMIC_GAMES || {}, MEDAL_LIST = window.COSMIC_MEDALS || [];
const playRecords = () => (readJSON(PLAY_KEY) || {}).games || {};
const sandEndings = () => { const m = readJSON(SAND_KEY); return m && m.endings && typeof m.endings === 'object' ? Object.keys(m.endings).length : 0; };
const num = n => Number(n || 0).toLocaleString(isEn() ? 'en-US' : 'ko-KR');
const STAGE_LIST = window.COSMIC_STAGES || [], stageOf = id => STAGE_LIST.find(s => s.id === id), GAME_URL = 'play/index.html';
const stageUrl = id => { const st = stageOf(id); return st ? `play/${st.dir}/index.html` : GAME_URL; };
function medalHtml(id){ // 노트 카드: 이 행성의 퍼즐 기록 (게임이 남긴 기록을 읽기만 한다)
  const p = window.cosmicStageProgress ? window.cosmicStageProgress(id) : null;
  if (!p || !p.visited) return `<span class="card-medal off"><i></i>${T({ ko: '아직 플레이하지 않았어요', en: 'Not played yet' })}</span>`;
  return `<span class="card-medal" style="--m:${p.clear ? '#ffd36e' : '#ff8a4c'}"><i></i>${T(p.clear ? { ko: '★ 완성', en: '★ Solved' } : { ko: '하는 중', en: 'In progress' })}</span>`;
}
function renderAtlasRecord(){
  const box = $('#atlasRecord'); if (!box) return;
  let clears = 0, seen = 0;
  STAGE_LIST.forEach(st => { const p = window.cosmicStageProgress(st.id); if (!p) return; if (p.clear) clears++; if (p.visited) seen++; });
  box.innerHTML = `<span class="rec-label">${T({ ko: '나의 관측 기록', en: 'My observation log' })}</span>`
    + `<span>${T({ ko: '행성 완성', en: 'Planets solved' })} <b>${clears}</b> / ${STAGE_LIST.length}</span>`
    + `<span>${T({ ko: '들어가 본 행성', en: 'Planets visited' })} <b>${seen}</b> / ${STAGE_LIST.length}</span>`
    + `<a class="rec-link" href="${GAME_URL}">${T(seen ? { ko: '게임 이어서 하기 →', en: 'Continue the game →' } : { ko: '게임 시작하기 →', en: 'Start the game →' })}</a>`
    + `<span class="rec-note">${T({ ko: '기록은 이 브라우저에만 남습니다', en: 'Records stay in this browser only' })}</span>`;
}
function renderArchive(){
  const visible = observations.filter(o => filter === 'all' || (filter === 'saved' ? saved.has(o.id) : o.telescope === filter));
  $('#resultCount').textContent = T({ ko: `노트 ${visible.length}편`, en: `${visible.length} notes` });
  $('#emptyState').hidden = visible.length > 0;
  renderAtlasRecord();
  $('#archiveGrid').innerHTML = visible.map(o => {
    const e = editorial[o.id] || {}, d = designs[o.id] || {}, g = GAMES[o.id] || {}, i = observations.indexOf(o), isSaved = saved.has(o.id), url = `notes/${o.id}/index.html`;
    const playUrl = stageUrl(o.id), stg = stageOf(o.id) || {};
    const head = tx(e, 'headline'), name = tx(o, isEn() ? 'name' : 'ko') || o.ko;
    return `<article class="archive-card" style="--hue:${esc(o.hue)}"><a class="card-image" href="${url}" aria-label="${esc(T({ ko: `${head} 노트 읽기`, en: `Read the note: ${head}` }))}"><span class="card-index"><b>${pad(i + 1)}</b>${esc(o.catalog)}</span><img src="${cardUri(o)}" alt="${esc(T({ ko: `${o.ko}의 픽셀 도식`, en: `Pixel study of ${name}` }))}" width="136" height="80" loading="lazy"></a><button class="bookmark ${isSaved ? 'saved' : ''}" data-save="${o.id}" aria-label="${esc(head)} ${T(isSaved ? { ko: '저장 해제', en: 'unsave' } : { ko: '저장', en: 'save' })}" aria-pressed="${isSaved}">${bookmarkSvg}</button><div class="card-info"><span class="note-category">${esc(telescopeName(o))}</span><h3><a href="${url}">${esc(head)}</a></h3><p>${esc(tx(e, 'dek'))}</p><div class="design-preview"><span>STAGE ${pad(stg.no || 0)} · ${esc(T(stg.verb || {}))}</span><h4><a href="${playUrl}">${esc(T({ ko: stg.ko, en: stg.en }))}</a></h4><p>${esc(T(stg.line || {}))}</p>${medalHtml(o.id)}</div></div></article>`;
  }).join('');
}
function openNote(id){ if (observations.some(o => o.id === id)) location.href = `notes/${id}/index.html`; }
document.addEventListener('click', e => { const open = e.target.closest('[data-open]'); if (open){ openNote(open.dataset.open); return; } const save = e.target.closest('[data-save]'); if (save) toggleSave(save.dataset.save); });
$$('.filter').forEach(btn => btn.addEventListener('click', () => { filter = btn.dataset.filter; $$('.filter').forEach(b => { b.classList.toggle('active', b === btn); b.setAttribute('aria-pressed', String(b === btn)); }); renderArchive(); }));
$('#showAll').addEventListener('click', () => $('.filter[data-filter=all]').click());
function setView(list){ $('#archiveGrid').classList.toggle('list', list); $('#listView').classList.toggle('active', list); $('#gridView').classList.toggle('active', !list); $('#listView').setAttribute('aria-pressed', String(list)); $('#gridView').setAttribute('aria-pressed', String(!list)); }
$('#gridView').addEventListener('click', () => setView(false)); $('#listView').addEventListener('click', () => setView(true));

/* ---------- 메뉴 ---------- */
function setMenu(open){ $('#menuToggle').setAttribute('aria-expanded', String(open)); $('#menuPanel').classList.toggle('open', open); $('#menuPanel').inert = !open; document.body.classList.toggle('menu-open', open); if (open) $('#menuPanel a').focus(); }
$('#menuToggle').addEventListener('click', () => setMenu($('#menuToggle').getAttribute('aria-expanded') !== 'true'));
$$('#menuPanel a').forEach(a => a.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#menuPanel').classList.contains('open')){ setMenu(false); $('#menuToggle').focus(); }
  if ($('#menuPanel').classList.contains('open') && e.key === 'Tab'){
    const nodes = [$('#menuToggle'), ...$$('#menuPanel a')], first = nodes[0], last = nodes.at(-1);
    if (e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  }
});

/* ---------- 우주 비행: 원근으로 행성이 하나씩 다가온다 (기존과 같은 계산) ---------- */
let viewportWidth = innerWidth, viewportHeight = innerHeight, scrollTarget = scrollY, smoothY = scrollY, pointerX = 0, pointerY = 0, lookX = 0, lookY = 0;
let activeFeature = -1, lastTick = 0, lastPlanetDraw = 0, lastCharmDraw = 0;
const world = $('#spaceWorld');
features.forEach((o, i) => {
  const b = document.createElement('button'); b.className = 'space-object concept-object'; b.dataset.open = o.id; b.dataset.id = o.id;
  const cv = document.createElement('canvas'); cv.className = 'px'; cv.width = cv.height = PLANET_N; cv.setAttribute('aria-hidden', 'true'); b.appendChild(cv);
  drawPlanet(cv, o.id, 1.7 + i * .7); world.appendChild(b);
  const stop = document.createElement('button'); stop.title = o.title; stop.innerHTML = `<span>${pad(i + 1)} / ${esc(o.title.toUpperCase())}</span>`;
  stop.addEventListener('click', () => window.scrollTo({ top: i * viewportHeight * 1.25, behavior: motionPaused ? 'instant' : 'smooth' }));
  $('#journeyRail').appendChild(stop);
});
const spaceObjects = $$('.space-object'), railButtons = $$('#journeyRail button');
function labelJourney(){
  features.forEach((o, i) => {
    const name = isEn() ? (o.name_en || o.title) : o.ko;
    spaceObjects[i].setAttribute('aria-label', T({ ko: `${name} 연구 노트 보기`, en: `Open the note: ${name}` }));
    railButtons[i].setAttribute('aria-label', T({ ko: `${pad(i + 1)} ${o.title}로 이동`, en: `Go to ${pad(i + 1)} ${o.title}` }));
  });
  $('#satelliteOneImage').alt = ''; $('#satelliteTwoImage').alt = '';
}
function updateFeature(i){
  if (activeFeature === i) return; activeFeature = i; const o = features[i];
  $('#observationIndex').textContent = T({ ko: `탐험 ${i + 1} / ${features.length}`, en: `Stop ${i + 1} / ${features.length}` });
  $('#observationTags').textContent = `${telescopeName(o)}, ${o.catalog}`;
  $('#observationTitle').textContent = tx(editorial[o.id], 'headline');
  $('#observationKo').textContent = tx(designs[o.id], 'title');
  $('#observationDescription').textContent = tx(designs[o.id], 'premise');
  $('#observationOpen').dataset.open = o.id;
  $('#flightCoordinate').textContent = tx(o, 'region');
  $('#flightCount').textContent = `${i + 1} / ${features.length}`;
  railButtons.forEach((b, j) => { b.classList.toggle('active', j === i); b.setAttribute('aria-current', j === i ? 'step' : 'false'); });
}
$('#scrollNext').addEventListener('click', () => { const next = Math.min(activeFeature + 1, 6); window.scrollTo({ top: next === 6 ? $('#archive').offsetTop : next * viewportHeight * 1.25, behavior: motionPaused ? 'instant' : 'smooth' }); });
function syncMotion(){ $('#motionToggle').setAttribute('aria-pressed', String(motionPaused)); $('#motionText').textContent = T(motionPaused ? { ko: '움직임 켜기', en: 'Motion on' } : { ko: '움직임 끄기', en: 'Motion off' }); }
syncMotion(); $('#motionToggle').addEventListener('click', () => { motionPaused = !motionPaused; syncMotion(); });
addEventListener('scroll', () => { scrollTarget = scrollY; }, { passive: true });
addEventListener('pointermove', e => { pointerX = (e.clientX / viewportWidth - .5) * 2; pointerY = (e.clientY / viewportHeight - .5) * 2; }, { passive: true });

/* ---------- 픽셀 별밭: 저해상도 캔버스에 한 칸짜리 별. 반짝임 + 스크롤 속도에 따른 꼬리 ---------- */
const canvas = $('#starfield'), ctx = canvas.getContext('2d');
const SR = ['#241b5c', '#3d2f8f', '#6a5fc0', '#a99fe6', '#e4e0ff', '#fffbea'];
const WARM = ['#5a3b2a', '#c98a2e', '#ffd36e', '#fff4c8'];
const BLOOM = ['#4a2a48', '#9a5f8c', '#cf98b8', '#ffe6f2']; // 드문 분홍 별 (채도 낮춘 몽환 보조색)
let stars = [], U = 3, CW = 1, CH = 1, orbitLayer = null;
function ellipsePx(g, cx, cy, rx, ry, rot, color, gap){
  const n = Math.ceil((rx + ry) * 3.3), cr = Math.cos(rot), sr = Math.sin(rot); g.fillStyle = color; let last = '';
  for (let k = 0; k < n; k++){
    const a = k / n * Math.PI * 2, ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
    const x = Math.round(cx + ex * cr - ey * sr), y = Math.round(cy + ex * sr + ey * cr), key = x + ',' + y;
    if (key === last) continue; last = key; if (gap && (x + y) % gap) continue; g.fillRect(x, y, 1, 1);
  }
}
function buildOrbits(){ // 예전 홈의 흐린 궤도선 세 개를 픽셀 점선으로
  orbitLayer = document.createElement('canvas'); orbitLayer.width = CW; orbitLayer.height = CH; const g = orbitLayer.getContext('2d');
  const vw = CW / 100, mobile = viewportWidth < 600, rot = -24 * Math.PI / 180;
  if (mobile){ ellipsePx(g, CW * .5, CH * .32 + 10 * vw, 50 * vw, 10 * vw, rot, '#2f2475', 2); ellipsePx(g, CW * .5, CH * .28 + 17.5 * vw, 65 * vw, 17.5 * vw, rot, '#241b5c', 3); }
  else { ellipsePx(g, CW * .51, CH * .35 + 8 * vw, 34 * vw, 8 * vw, rot, '#2f2475', 2); ellipsePx(g, CW * .505, CH * .28 + 12.5 * vw, 42.5 * vw, 12.5 * vw, rot, '#241b5c', 3); ellipsePx(g, CW * .5, CH * .5, 24 * vw, 24 * vw, 0, '#1a1446', 4); }
}
function dataEdge(){ // 소개(종이) 위쪽 경계: 밤 → 종이 디더링 무늬
  const c = document.createElement('canvas'); c.width = 4 * U; c.height = 8 * U; const g = c.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++){ g.fillStyle = PX.bay(x, y) < (y + .5) / 8 ? '#fff4d6' : '#0e0a2a'; g.fillRect(x * U, y * U, U, U); }
  document.documentElement.style.setProperty('--edge', `url(${c.toDataURL()})`);
}
function resize(){
  viewportWidth = innerWidth; viewportHeight = innerHeight; U = PX.unit();
  CW = Math.ceil(viewportWidth / U); CH = Math.ceil(viewportHeight / U); canvas.width = CW; canvas.height = CH; ctx.imageSmoothingEnabled = false;
  stars = Array.from({ length: viewportWidth < 600 ? 300 : 640 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), r: Math.random(), phase: Math.random() * 6.28, sp: .5 + Math.random() * 1.8, tw: Math.random() < .6 }));
  buildOrbits(); dataEdge();
}
resize(); let rsz; addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(resize, 120); });
function renderStars(t, p, velocity){
  ctx.clearRect(0, 0, CW, CH);
  if (orbitLayer) ctx.drawImage(orbitLayer, Math.round(lookX * -2), Math.round(lookY * -1));
  const drift = motionPaused ? 0 : t * .000005, streak = !motionPaused && Math.abs(velocity) > 7 ? Math.min(Math.abs(velocity) * .0002, .035) : 0;
  for (const s of stars){
    const z = (s.z + p * .08) % 1, depth = .4 + z * 1.7;
    const x = Math.floor(((s.x + drift + lookX * .015) * CW * .59 * depth + CW * .5 + CW * 4) % (CW * 1.25) - CW * .125);
    const y = Math.floor(((s.y + lookY * .012) * CH * .65 * depth + CH * .48 + CH * 4) % (CH * 1.25) - CH * .125);
    if (x < -2 || y < -2 || x > CW + 2 || y > CH + 2) continue;
    let v = .12 + s.r * .5 + (depth - .4) * .22;
    if (s.tw && !motionPaused) v *= .45 + .55 * (.5 + .5 * Math.sin(t * .0018 * s.sp + s.phase));
    v = clamp(v);
    const warm = s.r > .965, ramp = warm ? WARM : s.r > .93 ? BLOOM : SR, col = ramp[Math.min(ramp.length - 1, Math.floor(v * ramp.length))];
    if (streak){ const dx = (x - CW * .5) * streak, dy = (y - CH * .48) * streak, n = Math.min(14, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)))); ctx.fillStyle = SR[1]; for (let k = 1; k <= n; k++) ctx.fillRect(Math.round(x + dx * k / n), Math.round(y + dy * k / n), 1, 1); }
    ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1);
    if (depth > 1.6 && v > .55) ctx.fillRect(x + 1, y, 1, 1), ctx.fillRect(x, y + 1, 1, 1), ctx.fillRect(x + 1, y + 1, 1, 1);
    if (s.r > .985 && v > .5){ // 큰 별: 반짝일 때 십자 팔이 한 칸 → 두 칸
      const arm = v > .8 ? 2 : 1; ctx.fillStyle = warm ? WARM[1] : SR[2];
      for (let k = 1; k <= arm; k++){ ctx.fillRect(x + k, y, 1, 1); ctx.fillRect(x - k, y, 1, 1); ctx.fillRect(x, y + k, 1, 1); ctx.fillRect(x, y - k, 1, 1); }
    }
  }
}
function tick(t){
  requestAnimationFrame(tick);
  if (document.hidden || t - lastTick < 1000 / 45) return;
  const frameDelta = Math.min(t - lastTick || 22, 250); lastTick = t;
  const velocity = scrollTarget - smoothY;
  smoothY = motionPaused ? scrollTarget : smoothY + velocity * (1 - Math.exp(-frameDelta * .007));
  lookX += (pointerX - lookX) * .035; lookY += (pointerY - lookY) * .035;
  const p = clamp(smoothY / (viewportHeight * 1.25), 0, 5.5);
  const isMobile = viewportWidth < 600;
  const journeyH = $('#journey').offsetHeight, inFlight = scrollTarget < journeyH;
  document.body.classList.toggle('below-space', scrollTarget > journeyH - viewportHeight * .4);
  if (inFlight){
    const current = Math.min(5, Math.max(0, Math.round(p))); updateFeature(current);
    spaceObjects.forEach((el, i) => {
      const relative = motionPaused ? current - i : p - i;
      const depth = relative * 1300;
      const scale = 1000 / Math.max(80, 1000 - depth);
      const direction = i % 2 === 0 ? 1 : -1;
      const away = Math.max(0, -relative);
      const offsetX = direction * Math.min(away, .9) * viewportWidth * .3;
      const flyX = relative > 0 ? direction * relative * viewportWidth * .2 : 0;
      const floatY = motionPaused ? 0 : Math.sin(t * .0003 + i) * 9;
      const x = offsetX + flyX + (motionPaused ? 0 : lookX * 14) * (i + 1) * .3;
      const y = Math.sin(i * 1.8) * viewportHeight * .025 + (motionPaused ? 0 : lookY * 8) + floatY;
      const visibility = relative < 0 ? clamp(1 + relative * 1.7) : relative > .25 ? clamp((.72 - relative) / .47) : 1;
      const alpha = relative > 0.72 || relative < -2.7 ? 0 : visibility;
      const width = isMobile ? viewportWidth * 1.18 : Math.min(viewportHeight * .94, viewportWidth * .7);
      el.style.width = `${width}px`; el.style.height = `${width}px`;
      el.style.transform = `translate(calc(-50% + ${motionPaused ? 0 : x}px),calc(-50% + ${motionPaused ? 0 : y}px)) scale(${motionPaused ? 1 : scale}) rotate(${motionPaused ? 0 : Math.sin(i * 2 + p * .3) * 1.8}deg)`;
      el.style.opacity = alpha; el.style.zIndex = String(20 - i);
      const live = alpha > .45 && Math.abs(relative) < .58; el.style.pointerEvents = live ? 'auto' : 'none'; el.tabIndex = live ? 0 : -1;
    });
    if (!motionPaused && t - lastPlanetDraw > 110){ lastPlanetDraw = t; const cv = spaceObjects[current] && spaceObjects[current].firstChild; if (cv) drawPlanet(cv, features[current].id, 1.7 + current * .7 + t / 1000); }
    if (current === 0 && t - lastCharmDraw > 500){ lastCharmDraw = t; drawCharm(t); }
    const heroOpacity = clamp(1 - p * 2.3);
    $('#heroCopy').style.opacity = heroOpacity; $('#heroCopy').style.transform = `translateY(${-p * 40}px)`;
    $('#heroCopy').style.pointerEvents = 'none'; $$('#heroCopy a').forEach(a => { a.style.pointerEvents = heroOpacity > .5 ? 'auto' : 'none'; a.tabIndex = heroOpacity > .5 ? 0 : -1; });
    $('#saturnCaption').style.opacity = heroOpacity * .9; $('#saturnCaption').style.pointerEvents = heroOpacity > .5 ? 'auto' : 'none'; $('#saturnCaption').tabIndex = heroOpacity > .5 ? 0 : -1;
    [$('#satelliteOne'), $('#satelliteTwo')].forEach((el, i) => { el.style.opacity = heroOpacity * (i === 0 ? .75 : .6); el.style.transform = `translate(${(motionPaused ? 0 : lookX * 8) * (i ? 1 : -1)}px,${motionPaused ? 0 : Math.sin(t * .00025 + i * 2) * 6}px) rotate(${i ? 8 : -10}deg)`; el.style.pointerEvents = heroOpacity > .5 ? 'auto' : 'none'; el.tabIndex = heroOpacity > .5 ? 0 : -1; });
    const transition = 1 - Math.min(Math.abs(p - current) * 2.6, 1);
    const observationOpacity = current === 0 ? 0 : clamp(transition * 1.5);
    $('#observation').style.opacity = observationOpacity; $('#observation').setAttribute('aria-hidden', String(observationOpacity < .2)); $('#observationOpen').tabIndex = observationOpacity > .2 ? 0 : -1; $('#observationOpen').style.pointerEvents = observationOpacity > .2 ? 'auto' : 'none';
    $('#journeyProgress').style.width = `${p / 5.5 * 100}%`;
    const section = scrollTarget > $('#archive').offsetTop - viewportHeight * .3 ? 'archive' : 'journey';
    $$('.dock a').forEach(a => a.classList.toggle('active', a.dataset.section === section));
  } else {
    const section = scrollTarget > $('#about').offsetTop - viewportHeight * .4 ? 'about' : 'archive';
    $$('.dock a').forEach(a => a.classList.toggle('active', a.dataset.section === section));
  }
  renderStars(t, p, velocity);
}

/* ---------- 시작 · 언어 전환 ---------- */
const bare = (id, W, H, t) => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; drawPlanet(cv, id, t, .46); return cv.toDataURL(); };
$('#satelliteOneImage').src = bare('apep', 48, 48, 2.4);
$('#satelliteTwoImage').src = bare('long-pulse', 64, 44, 4.2);
drawCharm(0); labelJourney(); persistSaved(); renderArchive();
requestAnimationFrame(tick);
addEventListener('cosmic:lang', () => { labelJourney(); syncMotion(); const a = activeFeature; activeFeature = -1; updateFeature(Math.max(0, a)); renderArchive(); });
addEventListener('storage', e => { if ([SAVE_KEY, PLAY_KEY, window.COSMIC_PROGRESS_KEY].includes(e.key)) renderArchive(); });
addEventListener('pageshow', e => { if (e.persisted) renderArchive(); });
addEventListener('pageshow', e => { if (e.persisted) renderArchive(); });
})();
