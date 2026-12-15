/* COSMIC ATLAS 홈 — Eastward식 게임 화면 구조.
   타이틀 화면(로고 · 오늘의 행성 · ▶ 메뉴) → 관측 지도(행성 여덟 곳이 길 위에 놓인 지도, 고르면 말풍선) → 일시정지 메뉴(Esc · 탭).
   그림(밤하늘·은하수·언덕·망원경·행성)은 예전 홈(app.js)과 같은 코드·같은 색을 그대로 옮겼다. 바뀐 것은 UI 구조뿐.
   그림은 planets.js, 언어는 pixel.js(CosmicLang), 진행 기록은 games/meta.js. */
(() => {
'use strict';
const L = window.CosmicLang, PX = window.CosmicPixel, PL = window.CosmicPlanets;
const editorial = window.COSMIC_EDITORIAL || {}, STAGES = window.COSMIC_STAGES || [];
if (!L || !PX || !PL || !STAGES.length) return;
const T = o => L.t(o), isEn = () => L.get() === 'en';
const tx = (obj, key) => (obj ? (isEn() && obj[key + '_en'] ? obj[key + '_en'] : obj[key]) : '') || '';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const OPEN_DEFAULT = ['sand-cycle', 'green-star'];
const isOpen = st => (st.open === undefined ? OPEN_DEFAULT.includes(st.id) : !!st.open);
const worlds = STAGES.map(st => ({ st, id: st.id, e: editorial[st.id] || {}, open: isOpen(st), note: `notes/${st.id}/index.html`, play: `play/${st.dir}/index.html` }));
const N = worlds.length;
const headline = w => tx(w.e, 'headline') || T(w.st.tease) || T(w.st.line);
const question = w => T(w.st.tease) || headline(w);
const gameName = w => String(T({ ko: w.st.ko, en: w.st.en })).split(' · ')[0];
const prog = id => (window.cosmicStageProgress ? window.cosmicStageProgress(id) : null) || {};
const RM = matchMedia('(prefers-reduced-motion: reduce)');
let still = RM.matches; RM.addEventListener && RM.addEventListener('change', e => { still = e.matches; });
const narrow = () => innerWidth < 720;
/* 3D 픽셀 우주(world3d.js)가 켜지면 그쪽을 무대로 쓰고, WebGL이 없으면 아래 2D 하늘·지도로 그린다 */
const W3 = window.CosmicWorld, USE3D = !!(W3 && document.getElementById('world') && W3.init(document.getElementById('world')));
if (USE3D){ document.body.classList.add('is-3d'); W3.setStill(still); RM.addEventListener && RM.addEventListener('change', e => W3.setStill(e.matches)); }

/* ───────── 그림: 예전 홈의 밤하늘 (색·모양 그대로) ───────── */
const canvas = $('#sky2'), ctx = canvas.getContext('2d');
const SKY = ['#07051a', '#0b0824', '#110c34', '#1a1046', '#281453', '#3d1b5c', '#5c2862', '#8a3f66', '#c06a6a'].map(PX.hex2u);
const SKY_AT = [0, .26, .46, .63, .77, .87, .935, .972, .995, 2];
const MILK = ['#2a2166', '#40358a', '#6a5fb8', '#6a3a7a', '#b9b0f0'].map(PX.hex2u);
const RIDGE_BACK = PX.hex2u('#1f0f3c'), RIDGE = PX.hex2u('#07051a'), LAMP = ['#ffd36e', '#ff8a4c'].map(PX.hex2u);
const TINT = [['#2f2a66', '#7f78c0', '#cfcaf5', '#ffffff'], ['#4a3a52', '#a08a5a', '#ecd9a0', '#fff4c8'], ['#472c5e', '#9a5f96', '#e3a6cf', '#ffd9ec']].map(r => r.map(PX.hex2u));
const SCOPE = ['.........##', '.......###.', '.....###...', '.##..##....', '.##...#....', '####.#.#...', '.##..#.#...', '.##.#...#..', '.#.##...#..'];
const ROUTE = ['#3a2f7a', '#8a7fd6'].map(PX.hex2u); // 지도 위 길: 예전 홈 궤도선과 같은 보라 점선
const SPK = ['#8a7fd6', '#c8bff5', '#fffbea'].map(PX.hex2u);
const mix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
worlds.forEach(w => { const acc = PL.ACCENT[w.id] || '#ffd36e'; w.h1 = PX.hex2u(mix(acc, '#12092e', .58)); w.h2 = PX.hex2u(mix(acc, '#12092e', .78)); });
let U = 3, vw = 0, vh = 0, CW = 1, CH = 1, img, buf, base, hill, lamp, stars = [], shoot = null, nextShoot = 0;
function paintBase(){
  base = new Uint32Array(CW * CH); hill = new Int16Array(CW);
  const back = new Int16Array(CW), front = new Int16Array(CW), n = SKY.length - 1, wide = CW > CH;
  for (let x = 0; x < CW; x++){ const X = x * U;
    front[x] = CH - Math.max(1, Math.round(6.5 + 4 * Math.sin(X / 190 + .9) + 2 * Math.sin(X / 71 + 2.2)));
    back[x] = CH - Math.round(15 + 5.5 * Math.sin(X / 260 + 3.4) + 2.5 * Math.sin(X / 97 + .4));
    hill[x] = Math.min(front[x], back[x]); }
  const ax = -.08 * CW, ay = (wide ? .66 : .50) * CH, bx = 1.08 * CW, by = (wide ? .04 : .14) * CH, dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy), sig = Math.min(CW, CH) * (wide ? .13 : .16);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++){
    const u = (x / CW - .5) * 2, v = clamp(y / CH + .02 * (1 - u * u));
    let k = 0; while (v >= SKY_AT[k + 1]) k++;
    const fr = (v - SKY_AT[k]) / (Math.min(1, SKY_AT[k + 1]) - SKY_AT[k]), w = .15; let i = k;
    if (k < n){ if (fr > 1 - w * .4) i++; else if (fr > 1 - w * 2 && PX.bay(x, y) < (fr - (1 - w * 2)) / (w * 1.6)) i++; }
    let c = SKY[Math.min(n, i)];
    const d = Math.abs((x - ax) * dy - (y - ay) * dx) / len / sig, fade = clamp((.64 - y / CH) / .2);
    if (d < 2.2 && fade > 0){ const g = Math.exp(-d * d) * fade, m = PX.fbm(x * .035 + 3, y * .035 + 7), s = PX.hsh(x + .3, y + .7);
      if (g * m > .4 && PX.bay(x, y) < .07 && i < n) c = SKY[i + 1];
      if (s < .03 * g * (.35 + m)) c = MILK[s < .0012 ? 4 : s < .004 ? 3 : s < .012 ? 2 : s < .026 ? 1 : 0]; }
    if (y >= back[x]) c = RIDGE_BACK;
    if (y >= front[x]) c = RIDGE;
    base[y * CW + x] = c;
  }
  let bestX = 6; const lo = Math.floor(CW * (wide ? .08 : .04)), hi = Math.floor(CW * (wide ? .26 : .22));
  for (let x = lo; x < hi; x++) if (front[x] < front[bestX] || bestX < lo) bestX = x;
  const sw = SCOPE[0].length, sh = SCOPE.length, x0 = Math.max(1, bestX - 4), y0 = Math.max(...Array.from({ length: sw }, (_, k) => front[Math.min(CW - 1, x0 + k)])) - sh + 1;
  SCOPE.forEach((row, r) => { for (let k = 0; k < sw; k++) if (row[k] === '#'){ const x = x0 + k, y = y0 + r; if (x < CW && y >= 0 && y < CH) base[y * CW + x] = RIDGE; } });
  lamp = { x: x0 + sw + 1, y: front[Math.min(CW - 1, x0 + sw + 1)] - 1 };
  for (let k = 0; k < sw; k++){ const x = x0 + k; if (x < CW) hill[x] = Math.min(hill[x], y0); }
}
const dot = (x, y, c) => { if (x >= 0 && y >= 0 && x < CW && y < hill[x]) buf[y * CW + x] = c; };
function halo(cx, cy, r, w, g){ // 행성 몸 뒤로 번지는 디더 빛 (예전 홈과 같은 식)
  const r0 = r * .3, R = r * 1.5, y1 = Math.min(CH - 1, Math.ceil(cy + R)), x1 = Math.min(CW - 1, Math.ceil(cx + R));
  for (let y = Math.max(0, Math.floor(cy - R)); y <= y1; y++) for (let x = Math.max(0, Math.floor(cx - R)); x <= x1; x++){
    const d = Math.hypot(x + .5 - cx, y + .5 - cy); if (d < r0 || d > R || y >= hill[x]) continue;
    const q = (d - r0) / (R - r0), a = (1 - q) * (1 - q) * .78 * g;
    if (a > .13 && PX.bay(x, y) < a) buf[y * CW + x] = q < .42 ? w.h1 : w.h2;
  }
}
function route(pts, t){ // 행성 사이를 잇는 점선 길. 고른 곳까지는 밝게
  const sh = still ? 0 : Math.floor(t / 180) % 6;
  for (let i = 0; i < pts.length - 1; i++){
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) | 0;
    for (let k = 0; k <= n; k++){ if ((k + sh) % 6 > 2) continue; const x = Math.round(ax + (bx - ax) * k / n), y = Math.round(ay + (by - ay) * k / n); dot(x, y, ROUTE[i < sel ? 1 : 0]); }
  }
}
function renderSky(t){
  buf.set(base);
  const tt = still ? 0 : t;
  for (const s of stars){
    const x = Math.floor((((s.x + tt * .0000022 * (s.layer + 1)) % 1) + 1) % 1 * CW), y = Math.floor(s.y * CH);
    const ramp = TINT[s.tint], low = y > CH * .64;
    let v = s.layer === 0 ? (s.lum < .7 ? 0 : 1) : s.layer === 1 ? (s.lum < .5 ? 1 : 2) : 3;
    const b = still ? .6 : .5 + .5 * Math.sin(tt * .0012 * s.sp + s.phase);
    if (s.tw && b < .35) v--; if (low) v--; if (v < 0) continue;
    dot(x, y, ramp[v]);
    if (s.layer === 2 && !low && b > .3){ const arm = b > .86 ? 2 : 1; for (let k = 1; k <= arm; k++){ const c = ramp[k === 1 ? 2 : 1]; dot(x + k, y, c); dot(x - k, y, c); dot(x, y + k, c); dot(x, y - k, c); } }
  }
  if (!still){
    if (!shoot && t > nextShoot){ const r = Math.random(); shoot = { x: CW * (.3 + r * .65), y: CH * Math.random() * .3, t0: t, len: Math.max(CW, CH) * (.16 + r * .1) }; }
    if (shoot){ const q = (t - shoot.t0) / 800;
      if (q > 1){ shoot = null; nextShoot = t + 7000 + Math.random() * 9000; }
      else for (let k = 0; k < 12; k++){ const e = Math.max(0, q - k * .012) * shoot.len, x = Math.round(shoot.x - e), y = Math.round(shoot.y + e * .48);
        if (k > 6 && (k & 1)) continue; if (y > CH * .58) continue;
        dot(x, y, k === 0 ? TINT[1][3] : k < 3 ? TINT[1][2] : k < 7 ? TINT[0][1] : TINT[0][0]); } }
  }
  if (mode === 'title'){ const w = worlds[hero], r = heroEl.getBoundingClientRect(); halo((r.left + r.width / 2) / U, (r.top + r.height / 2) / U, r.width * .42 / U, w, 1); }
  else if (mode === 'map'){
    const pts = worlds.map(w => { const r = w.node.firstChild.getBoundingClientRect(); return [(r.left + r.width / 2) / U, (r.top + r.height / 2) / U, r.width * .42 / U]; });
    route(pts, t);
    const p = pts[sel]; halo(p[0], p[1], p[2], worlds[sel], .9);
  }
  if (lamp) dot(lamp.x, lamp.y, LAMP[!still && Math.floor(t / 420) % 5 === 0 ? 1 : 0]);
  ctx.putImageData(img, 0, 0);
}
function drawPlanet(cv, id, t){
  const S = PL.surface(cv), r = cv.width * .42, c = cv.width / 2;
  PL.draw(S, id, c, c, r, t);
  for (let i = 0; i < 2; i++){ const w = Math.sin(t * 1.3 + i * 2.6); if (w < .3) continue;
    const a = i * 3.3 + .9 + PX.hsh(i, id.length) * 1.2, x = c + Math.cos(a) * r * 1.1, y = c + Math.sin(a) * r * .99;
    PL.put(S, x, y, SPK[2]); const arm = w > .8 ? 2 : 1;
    for (let k = 1; k <= arm; k++){ const col = SPK[k === 1 ? 1 : 0]; PL.put(S, x + k, y, col); PL.put(S, x - k, y, col); PL.put(S, x, y + k, col); PL.put(S, x, y - k, col); } }
  S.g.putImageData(S.img, 0, 0);
}

/* ───────── 로고: Neo둥근모 비트맵 위에 칠한 픽셀 로고타입 ───────── */
function drawLogo(){
  const cv = $('#logo2'), size = narrow() ? 16 : 32, CWd = size * 8, CHd = Math.round(size * 1.4);
  const o = document.createElement('canvas'); o.width = CWd; o.height = CHd; const g = o.getContext('2d');
  g.font = `${size}px "NeoDunggeunmo Pro"`; g.textBaseline = 'top'; g.fillStyle = '#fff'; g.fillText('COSMIC ATLAS', 4, 4);
  const a = g.getImageData(0, 0, CWd, CHd).data, m = (x, y) => x >= 0 && y >= 0 && x < CWd && y < CHd && a[(y * CWd + x) * 4 + 3] > 110;
  let x0 = CWd, x1 = 0, y0 = CHd, y1 = 0;
  for (let y = 0; y < CHd; y++) for (let x = 0; x < CWd; x++) if (m(x, y)){ x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < x0) return false;
  const sh = Math.max(2, size >> 4), W = x1 - x0 + 10, H = y1 - y0 + 8 + sh;
  cv.width = W; cv.height = H; const c2 = cv.getContext('2d'), im = c2.createImageData(W, H), b32 = new Uint32Array(im.data.buffer);
  const RAMP = ['#ffffff', '#f9f5f9', '#ece4ce', '#efc1e1', '#e792c1', '#d47cb0', '#b4679d'].map(PX.hex2u), OUT = PX.hex2u('#000000'), SHD = PX.hex2u('#4a3c73');
  const has = (X, Y) => m(X + x0 - 4, Y + y0 - 4);
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++){
    let c = 0;
    if (has(X, Y)){ const v = (Y - 4) / Math.max(1, y1 - y0), f = clamp(v) * (RAMP.length - 1); let i = Math.floor(f); if (f - i > .5 && PX.bay(X, Y) < (f - i - .5) * 2) i++; c = !has(X, Y - 1) ? RAMP[0] : RAMP[Math.min(RAMP.length - 1, i)]; }
    else { let o2 = false; for (let dy = -1; dy <= 1 && !o2; dy++) for (let dx = -1; dx <= 1; dx++) if (has(X + dx, Y + dy)){ o2 = true; break; }
      if (o2) c = OUT; else for (let k = 2; k <= sh + 1; k++) if (has(X, Y - k) || has(X - 1, Y - k)){ c = SHD; break; } }
    b32[Y * W + X] = c;
  }
  c2.putImageData(im, 0, 0);
  const sc = Math.max(1, Math.min(4, Math.floor(Math.min(innerWidth * .86, 760) / W)));
  cv.style.width = W * sc + 'px'; cv.style.height = H * sc + 'px';
  return true;
}

/* ───────── 화면 상태 ───────── */
let mode = 'title', sel = 0, bubbleOpen = false, menuOpen = false, menuTab = 0, titleIdx = 0;
const day = Math.floor(Date.now() / 864e5), hero = day % N; // 타이틀의 '오늘의 행성'
const heroEl = $('#heroPlanet');
const titleItems = () => $$('#titleMenu [data-act]');

/* 지도 위 행성 자리 (화면 비율). 넓은 화면: 왼쪽에서 오른쪽으로 오르내리는 길 · 좁은 화면: 위에서 아래로 지그재그 */
const SPOTS_WIDE = [[.08, .6], [.19, .37], [.3, .64], [.41, .4], [.52, .67], [.63, .42], [.75, .64], [.88, .4]];
const SPOTS_TALL = [[.27, .24], [.72, .32], [.3, .41], [.7, .49], [.28, .58], [.72, .66], [.3, .75], [.7, .83]];
function buildMap(){
  const box = $('#mapNodes'); box.innerHTML = '';
  worlds.forEach((w, i) => {
    const a = document.createElement('button'); a.type = 'button'; a.className = 'node'; a.dataset.i = i;
    const cv = document.createElement('canvas'); cv.className = 'px'; cv.setAttribute('aria-hidden', 'true');
    const tag = document.createElement('span'); tag.className = 'node-tag';
    a.append(cv, tag); box.appendChild(a); w.node = a; w.ncv = cv;
    a.addEventListener('click', () => { select(i); openBubble(); });
    a.addEventListener('mouseenter', () => { if (!bubbleOpen) select(i); });
    a.addEventListener('focus', () => { if (!bubbleOpen) select(i); });
  });
  layoutMap(); labelMap();
}
function layoutMap(){
  const S = narrow() ? SPOTS_TALL : SPOTS_WIDE, size = Math.round(Math.min(innerWidth * (narrow() ? .2 : .085), innerHeight * .16, 112) / U) * U;
  worlds.forEach((w, i) => {
    const [x, y] = S[i]; w.node.style.left = (x * 100) + '%'; w.node.style.top = (y * 100) + '%';
    w.ncv.width = w.ncv.height = size / U; w.ncv.style.width = w.ncv.style.height = size + 'px'; w.node.style.setProperty('--s', size + 'px');
    drawPlanet(w.ncv, w.id, 1.7 + i * .7);
  });
}
function labelMap(){
  if (USE3D){ labelRoute(); return; }
  worlds.forEach((w, i) => {
    const p = prog(w.id), state = !w.open ? T({ ko: '준비 중', en: 'Soon' }) : p.clear ? '★' : '';
    w.node.querySelector('.node-tag').innerHTML = `<b>${pad(i + 1)}</b> ${esc(gameName(w))}${state ? ` <em>${esc(state)}</em>` : ''}`;
    w.node.classList.toggle('is-locked', !w.open);
    w.node.setAttribute('aria-label', `${pad(i + 1)} ${w.st.planet}, ${gameName(w)}${!w.open ? ', ' + T({ ko: '게임 준비 중', en: 'game coming soon' }) : ''}`);
  });
  const openN = worlds.filter(w => w.open).length, done = worlds.filter(w => prog(w.id).clear).length;
  $('#areaSub').innerHTML = `<span>${esc(T({ ko: '게임', en: 'Games' }))} <b>${openN}</b>/${N}</span><span>★ <b>${done}</b></span>`;
}
function select(i){
  if (USE3D){ sel = Math.max(0, Math.min(N - 1, i)); if (bubbleOpen && W3.arrived !== sel) hideBubble(); W3.goTo(sel); labelRoute(); return; }
  sel = (i + N) % N;
  worlds.forEach((w, j) => { w.node.classList.toggle('on', j === sel); w.node.setAttribute('aria-current', j === sel ? 'true' : 'false'); });
  if (bubbleOpen) fillBubble();
}

/* 말풍선 (Eastward식): 크림색 둥근 상자, 위에 회색 이름, 아래 짙은 글자. 고른 행성 곁에 뜬다 */
let typeTimer = 0;
function fillBubble(){
  const w = worlds[sel], b = $('#bubble');
  b.querySelector('.b-name').textContent = `${pad(sel + 1)}  ${w.st.planet}`;
  const text = question(w), line = b.querySelector('.b-text');
  clearTimeout(typeTimer);
  if (still){ line.textContent = text; } else { let k = 0; line.textContent = ''; const go = () => { line.textContent = text.slice(0, ++k); if (k < text.length) typeTimer = setTimeout(go, 28); }; go(); }
  const opts = b.querySelector('.b-opts');
  opts.innerHTML = (w.open ? `<li><a href="${w.play}" data-b>${esc(T({ ko: `${gameName(w)} 플레이`, en: `Play ${gameName(w)}` }))}</a></li>` : `<li class="b-off">${esc(T({ ko: '게임 준비 중', en: 'Game coming soon' }))}</li>`)
    + `<li><a href="${w.note}" data-b>${esc(T({ ko: '노트 읽기', en: 'Read the note' }))}</a></li>`
    + `<li><button type="button" data-b data-close>${esc(T({ ko: '닫기', en: 'Close' }))}</button></li>`;
  opts.querySelector('[data-close]').addEventListener('click', closeBubble);
  placeBubble();
}
function placeBubble(){
  const b = $('#bubble');
  if (USE3D && !narrow()){ // 고른 행성 곁(오른쪽, 자리가 없으면 왼쪽)에 띄우고 꼬리를 행성 쪽으로
    const a = W3.anchor(sel); if (!a) return; b.classList.remove('is-sheet', 'below');
    const bw = b.offsetWidth, bh = b.offsetHeight, gap = 30; let x = a.x + a.r + gap, side = 'l';
    if (x + bw > innerWidth - 16){ x = a.x - a.r - gap - bw; side = 'r'; }
    x = Math.max(16, Math.min(innerWidth - bw - 16, x));
    const y = Math.max(92, Math.min(innerHeight - bh - 64, a.y - bh / 2));
    b.style.left = Math.round(x) + 'px'; b.style.top = Math.round(y) + 'px';
    b.classList.toggle('side-l', side === 'l'); b.classList.toggle('side-r', side === 'r');
    b.style.setProperty('--tail-y', Math.round(Math.max(18, Math.min(bh - 30, a.y - y))) + 'px'); return;
  }
  if (narrow()){ b.style.left = b.style.top = ''; b.classList.add('is-sheet'); b.classList.remove('below'); return; }
  b.classList.remove('is-sheet');
  const r = worlds[sel].node.firstChild.getBoundingClientRect(), bw = b.offsetWidth, bh = b.offsetHeight;
  let x = r.left + r.width / 2 - bw / 2, y = r.top - bh - 18, below = false;
  if (y < 96){ y = r.bottom + 34; below = true; }
  x = Math.max(16, Math.min(innerWidth - bw - 16, x));
  b.style.left = Math.round(x) + 'px'; b.style.top = Math.round(y) + 'px';
  b.style.setProperty('--tail', Math.round(r.left + r.width / 2 - x) + 'px'); b.classList.toggle('below', below);
}
function hideBubble(){ bubbleOpen = false; $('#bubble').hidden = true; clearTimeout(typeTimer); }
function openBubble(){ if (USE3D && W3.arrived !== sel){ W3.goTo(sel); return; } bubbleOpen = true; const b = $('#bubble'); b.hidden = false; fillBubble(); requestAnimationFrame(() => { placeBubble(); const f = b.querySelector('[data-b]'); f && f.focus(); }); }
function closeBubble(){ hideBubble(); const f = USE3D ? $(`#route [data-i="${sel}"]`) : worlds[sel].node; f && f.focus(); }

/* 일시정지 메뉴: 탭(도감 · 게임 · 내 행성 · 방명록 · 설정) */
const TABS = [{ ko: '행성 도감', en: 'Codex' }, { ko: '게임', en: 'Games' }, { ko: '내 행성', en: 'My Planet' }, { ko: '방명록', en: 'Guestbook' }, { ko: '설정', en: 'Settings' }];
function renderMenu(){
  $('#menuTabs').innerHTML = TABS.map((t, i) => `<button type="button" role="tab" aria-selected="${i === menuTab}" data-tab="${i}">${esc(T(t))}</button>`).join('');
  $$('#menuTabs [data-tab]').forEach(b => b.addEventListener('click', () => { menuTab = +b.dataset.tab; renderMenu(); $(`#menuTabs [data-tab="${menuTab}"]`).focus(); }));
  const body = $('#menuBody');
  if (menuTab === 0){
    body.innerHTML = `<p class="m-lead">${esc(T({ ko: '실제 관측에서 출발한 짧은 노트 여덟 편.', en: 'Eight short notes, each from a real observation.' }))}</p><ul class="slots">` + worlds.map((w, i) => {
      const p = prog(w.id); return `<li><a class="slot" href="${w.note}"><canvas class="px" data-thumb="${i}" aria-hidden="true"></canvas><b>${pad(i + 1)}</b><span>${esc(headline(w))}</span>${p.clear ? '<em>★</em>' : ''}</a></li>`; }).join('') + '</ul>';
  } else if (menuTab === 1){
    body.innerHTML = '<ul class="rows">' + worlds.map((w, i) => { const p = prog(w.id), st = !w.open ? T({ ko: '준비 중', en: 'Soon' }) : p.clear ? T({ ko: '★ 완성', en: '★ Solved' }) : p.visit || p.visited ? T({ ko: '진행 중', en: 'In progress' }) : T({ ko: '새 게임', en: 'New' });
      return `<li><a class="row${w.open ? '' : ' is-off'}" href="${w.open ? w.play : w.note}"><canvas class="px" data-thumb="${i}" aria-hidden="true"></canvas><b>${pad(i + 1)}</b><span>${esc(gameName(w))}<small>${esc(w.st.planet)}</small></span><em>${esc(st)}</em></a></li>`; }).join('') + `</ul><ul class="m-list m-foot"><li><a href="play/index.html">${esc(T({ ko: '게임 목록 페이지', en: 'All games page' }))}</a></li></ul>`;
  } else if (menuTab === 2){
    body.innerHTML = `<p class="m-lead">${esc(T({ ko: '별, 거리, 대기를 골라 나만의 행성을 만듭니다. 물리가 나머지를 정합니다.', en: 'Pick a star, a distance and an atmosphere. Physics does the rest.' }))}</p><a class="px-btn" href="make/index.html" data-m>${esc(T({ ko: '내 행성 만들기', en: 'Make my planet' }))}</a>`;
  } else if (menuTab === 3){
    body.innerHTML = `<p class="m-lead">${esc(T({ ko: '알게 된 것, 상상한 것, 궁금한 것을 별 하나로 남깁니다.', en: 'Leave what you learned, imagined or wonder about as a star.' }))}</p><a class="px-btn" href="guestbook/index.html" data-m>${esc(T({ ko: '방명록 열기', en: 'Open the guestbook' }))}</a>`;
  } else {
    body.innerHTML = `<dl class="set"><dt>${esc(T({ ko: '언어', en: 'Language' }))}</dt><dd class="lang-toggle" role="group" aria-label="Language / 언어"><button type="button" data-set-lang="ko" aria-pressed="${!isEn()}">한국어</button><button type="button" data-set-lang="en" aria-pressed="${isEn()}">English</button></dd></dl>`
      + `<ul class="m-list"><li><button type="button" data-title>${esc(T({ ko: '타이틀로', en: 'Back to title' }))}</button></li><li><a href="practice/index.html">${esc(T({ ko: '소개와 크레딧', en: 'About and credits' }))}</a></li><li><a href="https://solethemoonwatcher.vercel.app/?lang=${isEn() ? 'en' : 'ko'}#work" target="_blank" rel="noopener noreferrer">${esc(T({ ko: 'Sole 포트폴리오', en: 'Sole portfolio' }))} ↗</a></li></ul>`;
    body.querySelector('[data-title]').addEventListener('click', () => { closeMenu(); setMode('title'); });
  }
  body.querySelectorAll('canvas[data-thumb]').forEach(cv => { const s = narrow() ? 28 : 36; cv.width = cv.height = s; cv.style.width = cv.style.height = s * 2 + 'px'; drawPlanet(cv, worlds[+cv.dataset.thumb].id, 1.7 + +cv.dataset.thumb * .7); });
}
function openMenu(tab){ if (typeof tab === 'number') menuTab = tab; menuOpen = true; if (bubbleOpen) closeBubble(); $('#menu').hidden = false; renderMenu(); $(`#menuTabs [data-tab="${menuTab}"]`).focus(); document.body.classList.add('menu-open'); }
function closeMenu(){ menuOpen = false; $('#menu').hidden = true; document.body.classList.remove('menu-open'); const f = mode === 'map' ? (USE3D ? $(`#route [data-i="${sel}"]`) : worlds[sel].node) : titleItems()[titleIdx]; f && f.focus(); }

function setMode(m, push = true){
  mode = m; document.body.dataset.mode = m;
  $('#titleScreen').hidden = m !== 'title'; $('#mapScreen').hidden = m !== 'map';
  if (USE3D){ W3.setMode(m); if (m === 'map'){ labelRoute(); W3.goTo(sel); requestAnimationFrame(() => { const f = $(`#route [data-i="${sel}"]`); f && f.focus({ preventScroll: true }); }); } else { hideBubble(); hideHover(); requestAnimationFrame(() => { const it = titleItems()[titleIdx]; it && it.focus(); }); } }
  else if (m === 'map'){ layoutMap(); labelMap(); select(sel); requestAnimationFrame(() => worlds[sel].node.focus()); }
  else if (!USE3D){ if (bubbleOpen) closeBubble(); requestAnimationFrame(() => { const it = titleItems()[titleIdx]; it && it.focus(); }); }
  if (push){ const h = m === 'map' ? '#map' : ''; if (location.hash !== h) history.pushState(null, '', h || location.pathname); }
  window.caTrack && caTrack('home_mode', { m }, { once: 1 });
}
function titleMove(d){ const it = titleItems(); titleIdx = (titleIdx + d + it.length) % it.length; it[titleIdx].focus(); }
function titleAct(act){
  if (act === 'start') setMode('map');
  else if (act === 'codex') openMenu(0);
  else if (act === 'make') location.href = 'make/index.html';
  else if (act === 'guest') location.href = 'guestbook/index.html';
  else if (act === 'settings') openMenu(4);
}
function labelTitle(){
  const w = worlds[hero];
  $('#heroCap').innerHTML = `<span>${esc(T({ ko: '오늘의 행성', en: "Tonight's world" }))}</span> ${esc(w.st.planet)}`;
  $('#heroBtn').setAttribute('aria-label', `${T({ ko: '오늘의 행성', en: "Tonight's world" })}: ${w.st.planet}, ${headline(w)}`);
}

/* ───────── 입력 ───────── */
titleItems().forEach((b, i) => { b.addEventListener('click', () => titleAct(b.dataset.act)); b.addEventListener('mouseenter', () => { titleIdx = i; b.focus(); }); b.addEventListener('focus', () => { titleIdx = i; }); });
$('#menuBtn').addEventListener('click', () => openMenu());
$('#menuClose').addEventListener('click', closeMenu);
$('#menu').addEventListener('click', e => { if (e.target.id === 'menu') closeMenu(); });
$('#heroBtn').addEventListener('click', () => { sel = hero; setMode('map'); openBubble(); });
addEventListener('keydown', e => {
  const k = e.key;
  if (menuOpen){
    if (k === 'Escape'){ e.preventDefault(); closeMenu(); }
    else if ((k === 'ArrowRight' || k === 'ArrowLeft') && e.target.closest('#menuTabs')){ e.preventDefault(); menuTab = (menuTab + (k === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length; renderMenu(); $(`#menuTabs [data-tab="${menuTab}"]`).focus(); }
    else if (k === 'ArrowDown' || k === 'ArrowUp'){ const items = [...$('#menu').querySelectorAll('#menuBody a, #menuBody button')]; if (!items.length) return; e.preventDefault(); const i = items.indexOf(document.activeElement); items[(i + (k === 'ArrowDown' ? 1 : -1) + items.length + (i < 0 && k === 'ArrowUp' ? 1 : 0)) % items.length].focus(); }
    return;
  }
  if (k === 'Escape'){ e.preventDefault(); if (bubbleOpen) closeBubble(); else openMenu(); return; }
  if (mode === 'title'){
    if (k === 'ArrowDown' || k === 'ArrowUp'){ e.preventDefault(); titleMove(k === 'ArrowDown' ? 1 : -1); }
    else if (USE3D && k === 'PageDown'){ e.preventDefault(); setMode('map'); }
  } else if (mode === 'map'){
    if (bubbleOpen){ if (k === 'ArrowDown' || k === 'ArrowUp'){ e.preventDefault(); const it = [...$('#bubble').querySelectorAll('[data-b]')], i = it.indexOf(document.activeElement); it[(i + (k === 'ArrowDown' ? 1 : -1) + it.length) % it.length].focus(); }
      else if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'PageDown' || k === 'PageUp'){ e.preventDefault(); select(sel + (k === 'ArrowRight' || k === 'PageDown' ? 1 : -1)); } return; }
    const fwd = k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown', back = k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp';
    if (USE3D && (fwd || back)){ e.preventDefault(); if (back && sel === 0 && W3.arrived === 0) setMode('title'); else select(sel + (fwd ? 1 : -1)); const f = $(`#route [data-i="${sel}"]`); f && f.focus({ preventScroll: true }); }
    else if (fwd){ e.preventDefault(); select(sel + 1); worlds[sel].node.focus(); }
    else if (back){ e.preventDefault(); select(sel - 1); worlds[sel].node.focus(); }
  }
});
addEventListener('popstate', () => { if (menuOpen) closeMenu(); setMode(location.hash === '#map' ? 'map' : 'title', false); });

/* ───────── 3D 무대 전용: 아래 길 표시 · 지역 제목 카드 · 휠/밀기/누르기 · 도착하면 말풍선 ───────── */
function buildRoute(){
  const r = $('#route'); if (!r) return;
  r.innerHTML = worlds.map((w, i) => `<button type="button" data-i="${i}"><span>${pad(i + 1)}</span></button>`).join('');
  r.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => { const i = +b.dataset.i; if (i === sel && W3.arrived === i) openBubble(); else select(i); }));
  labelRoute();
}
function labelRoute(){
  $$('#route [data-i]').forEach(b => { const i = +b.dataset.i, w = worlds[i], p = prog(w.id);
    b.classList.toggle('on', i === sel); b.classList.toggle('done', !!p.clear); b.classList.toggle('is-off', !w.open);
    b.setAttribute('aria-current', i === sel ? 'true' : 'false'); b.setAttribute('aria-label', `${pad(i + 1)} ${gameName(w)} · ${w.st.planet}`); b.title = `${pad(i + 1)} ${gameName(w)}`; });
  if (W3.arrived < 0){ const openN = worlds.filter(w => w.open).length, done = worlds.filter(w => prog(w.id).clear).length;
    $('#areaTitle').innerHTML = esc(T({ ko: '관측 지도', en: 'Star Map' }));
    $('#areaSub').innerHTML = `<span>${esc(T({ ko: '게임', en: 'Games' }))} <b>${openN}</b>/${N}</span><span>★ <b>${done}</b></span>`; }
}
function showArea(i, quiet){ // Eastward식 지역 제목 카드: 도착할 때마다 새로 그려진다
  const w = worlds[i], p = prog(w.id), card = $('.area');
  $('#areaTitle').textContent = gameName(w);
  $('#areaSub').innerHTML = `<span><b>${pad(i + 1)}</b>/${N}</span><span>${esc(w.st.planet)}</span>${p.clear ? '<span>★</span>' : ''}`;
  card.classList.remove('away'); if (!quiet){ card.classList.remove('in'); void card.offsetWidth; card.classList.add('in'); }
}
let hoverI = -1;
function hideHover(){ hoverI = -1; const h = $('#hoverTag'); if (h) h.hidden = true; document.body.style.cursor = ''; }
function placeHover(){ const h = $('#hoverTag'), a = hoverI >= 0 && W3.anchor(hoverI); if (!a){ hideHover(); return; }
  h.style.left = Math.round(a.x) + 'px'; h.style.top = Math.round(a.y - a.r - 14) + 'px'; }
if (USE3D){
  W3.on('arrive', i => { if (mode !== 'map') return; sel = i; labelRoute(); showArea(i); openBubble(); window.caTrack && caTrack('world_arrive', { id: worlds[i].id }); });
  W3.on('leave', () => { if (bubbleOpen) hideBubble(); $('.area').classList.add('away'); });
  W3.on('move', () => { if (bubbleOpen && !narrow()) placeBubble(); if (hoverI >= 0) placeHover(); });
  const onStage = e => e.target === document.body || e.target.matches('.t-screen, .m-screen, .nodes, .t-top, .hud');
  let wheelAcc = 0, wheelT = 0;
  addEventListener('wheel', e => { // 스크롤 한 번 = 다음 행성 (orbyte처럼 스크롤로 날아간다)
    if (menuOpen || e.target.closest('.menu')) return;
    wheelAcc += e.deltaY; if (Math.abs(wheelAcc) < 40) return;
    const now = performance.now(), d = Math.sign(wheelAcc); wheelAcc = 0; if (now - wheelT < 650) return; wheelT = now;
    if (mode === 'title'){ if (d > 0) setMode('map'); }
    else if (d < 0 && sel === 0) setMode('title'); else select(sel + d);
  }, { passive: true });
  let ts = null;
  addEventListener('touchstart', e => { ts = e.touches.length === 1 && !e.target.closest('.bubble, .menu, .hud, .route, .t-menu') ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  addEventListener('touchend', e => { if (!ts || menuOpen) return; const t = e.changedTouches[0], dx = t.clientX - ts[0], dy = t.clientY - ts[1]; ts = null;
    const big = Math.max(Math.abs(dx), Math.abs(dy)); if (big < 44) return; const d = Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? 1 : -1) : (dx < 0 ? 1 : -1);
    if (mode === 'title'){ if (d > 0) setMode('map'); } else if (d < 0 && sel === 0) setMode('title'); else select(sel + d); }, { passive: true });
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || menuOpen) return; const i = onStage(e) ? W3.pick(e.clientX, e.clientY) : -1;
    if (i === hoverI) return; hoverI = i; const h = $('#hoverTag');
    if (i < 0 || (mode === 'map' && i === sel && bubbleOpen)){ hideHover(); return; }
    h.innerHTML = `<b>${pad(i + 1)}</b> ${esc(gameName(worlds[i]))}`; h.hidden = false; placeHover(); document.body.style.cursor = 'pointer'; });
  addEventListener('click', e => { if (menuOpen || !onStage(e)) return; const i = W3.pick(e.clientX, e.clientY); if (i < 0) return;
    hideHover(); sel = i; if (mode === 'title') setMode('map'); else if (W3.arrived === i) openBubble(); else select(i); });
}

/* ───────── 시작 ───────── */
let lastSky = 0, lastPl = 0;
function resize(){
  vw = innerWidth; vh = innerHeight; U = PX.unit();
  if (USE3D){ drawLogo(); if (mode === 'map' && bubbleOpen) placeBubble(); return; }
  CW = Math.ceil(vw / U); CH = Math.ceil(vh / U); canvas.width = CW; canvas.height = CH;
  img = ctx.createImageData(CW, CH); buf = new Uint32Array(img.data.buffer); paintBase();
  const count = vw < 600 ? [40, 20, 6] : [72, 34, 9]; stars = [];
  count.forEach((n, layer) => { for (let i = 0; i < n; i++){ const r = Math.random; stars.push({ layer, x: r(), y: r() * .86, tint: (i % 7 === 2) ? 1 : (i % 9 === 4) ? 2 : 0, lum: r(), phase: r() * 6.28, sp: .5 + r() * 1.4, tw: layer > 0 && r() < .6 }); } });
  const hs = Math.round(Math.min(vh * (narrow() ? .32 : .3), vw * .62, 360) / U) * U;
  heroEl.width = heroEl.height = hs / U; heroEl.style.width = heroEl.style.height = hs + 'px'; drawPlanet(heroEl, worlds[hero].id, 1.7 + hero * .7);
  drawLogo(); if (mode === 'map'){ layoutMap(); if (bubbleOpen) placeBubble(); }
}
function tick(t){
  requestAnimationFrame(tick);
  if (document.hidden) return;
  if (USE3D) return;
  if (!still && t - lastPl > 120){ lastPl = t;
    if (mode === 'title') drawPlanet(heroEl, worlds[hero].id, 1.7 + hero * .7 + t / 1000);
    else if (mode === 'map') drawPlanet(worlds[sel].ncv, worlds[sel].id, 1.7 + sel * .7 + t / 1000); }
  if (t - lastSky >= 1000 / 14){ lastSky = t; renderSky(t); }
}
if (USE3D) buildRoute(); else buildMap(); labelTitle(); resize();
let rsz; addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(resize, 120); });
document.fonts && document.fonts.load('48px "NeoDunggeunmo Pro"', 'COSMIC ATLAS').then(drawLogo);
setMode(location.hash === '#map' ? 'map' : 'title', false);
nextShoot = performance.now() + 3500; requestAnimationFrame(tick);
addEventListener('cosmic:lang', () => { labelTitle(); labelMap(); if (USE3D && W3.arrived >= 0) showArea(W3.arrived, true); if (bubbleOpen) fillBubble(); if (menuOpen) renderMenu(); });
addEventListener('storage', e => { if (e.key === window.COSMIC_PROGRESS_KEY){ labelMap(); if (menuOpen) renderMenu(); } });
})();
