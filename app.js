/* COSMIC ATLAS 홈 — 행성만 차례로. 스크롤하면 별이 흐르고 행성 여덟 개가 하나씩 다가왔다 지나간다(원근 계산은 예전 그대로).
   행성마다 라벨(01 / 08 · 천체 이름) · 큰 제목(노트 제목 = 호기심을 여는 문장) · 작은 게임 이름 · 단추. 그 아래는 노트 카드 격자.
   밤하늘(16비트 타이틀 화면풍)은 이 파일의 '밤하늘' 절이 저해상도 캔버스 한 장에 초당 14번 그린다. 그림은 planets.js, 언어는 pixel.js. */
(() => {
'use strict';
const L = window.CosmicLang, PX = window.CosmicPixel, PL = window.CosmicPlanets;
const research = window.COSMIC_RESEARCH || [], editorial = window.COSMIC_EDITORIAL || {}, STAGES = window.COSMIC_STAGES || [];
if (!L || !PX || !PL || !STAGES.length) return;
const T = o => L.t(o), isEn = () => L.get() === 'en';
const tx = (obj, key) => (obj ? (isEn() && obj[key + '_en'] ? obj[key + '_en'] : obj[key]) : '') || '';
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CAT = { light: { ko: '지각', en: 'Perception' }, matter: { ko: '물질과 몸', en: 'Matter & body' }, rhythm: { ko: '관계', en: 'Relation' } };
const OPEN_DEFAULT = ['sand-cycle', 'green-star']; // meta.js에 open 값이 없을 때 열려 있는 게임
const isOpen = st => (st.open === undefined ? OPEN_DEFAULT.includes(st.id) : !!st.open);
const worlds = STAGES.map(st => ({ st, id: st.id, o: research.find(r => r.id === st.id) || {}, e: editorial[st.id] || {}, open: isOpen(st), note: `notes/${st.id}/index.html`, play: `play/${st.dir}/index.html` }));
const N = worlds.length, STEP = 1.25; // 행성 사이 스크롤 거리(화면 높이의 배수)
const headline = w => tx(w.e, 'headline') || T(w.st.tease) || T(w.st.line);
const gameName = w => String(T({ ko: w.st.ko, en: w.st.en })).split(' · ')[0]; // '녹색 별 · …' 같은 덧이름은 떼고 쓴다
const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)');
let motionPaused = reducedMQ.matches;
reducedMQ.addEventListener && reducedMQ.addEventListener('change', e => { motionPaused = e.matches; });

/* ---------- 픽셀 그림 ---------- */
const SPK = ['#8a7fd6', '#c8bff5', '#fffbea'].map(PX.hex2u);
function drawPlanet(cv, id, t, burst = 0){
  const S = PL.surface(cv), r = cv.width * 0.42, c = cv.width / 2;
  PL.draw(S, id, c, c, r, t);
  const n = burst ? 8 : 2;
  for (let i = 0; i < n; i++){ // 행성 곁에서 천천히 깜박이는 십자 반짝이 둘 (누르면 여덟 개가 한꺼번에 켜진다)
    const w = burst ? 1 : Math.sin(t * 1.3 + i * 2.6); if (w < 0.3) continue;
    const a = burst ? i * 0.785 + 0.3 : i * 3.3 + 0.9 + PX.hsh(i, id.length) * 1.2, d = r * (burst ? 1.02 + 0.1 * (i % 2) : 1.1), x = c + Math.cos(a) * d, y = c + Math.sin(a) * d * 0.9;
    PL.put(S, x, y, SPK[2]); const arm = w > 0.8 ? 2 : 1;
    for (let k = 1; k <= arm; k++){ const col = SPK[k === 1 ? 1 : 0]; PL.put(S, x + k, y, col); PL.put(S, x - k, y, col); PL.put(S, x, y + k, col); PL.put(S, x, y - k, col); }
  }
  S.g.putImageData(S.img, 0, 0);
}
const tone = (ramp, v, x, y, w = .2) => { const n = ramp.length, f = clamp(v) * (n - 1); let i = Math.floor(f); const fr = f - i; if (fr > .5 + w) i++; else if (fr > .5 - w && PX.bay(x, y) < (fr - .5 + w) / (2 * w)) i++; return ramp[Math.min(n - 1, i)]; };
const CARD_BG = ['#07051a', '#0b0822', '#100b2e'].map(PX.hex2u), CARD_ST = ['#2f2475', '#4b3d8a', '#c8bff5'].map(PX.hex2u);
const cardArt = {};
function cardUri(w, i){ // 노트 카드 그림: 차분한 밤 바탕 위의 행성 한 장 (136×80)
  if (cardArt[w.id]) return cardArt[w.id];
  const W = 136, H = 80, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const S = PL.surface(cv);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
    let c = tone(CARD_BG, 0.1 + 0.8 * y / H, x, y, 0.16); const s = PX.hsh(x + 0.3 + i, y + 0.7);
    if (s < 0.006) c = CARD_ST[s < 0.001 ? 2 : s < 0.003 ? 1 : 0];
    S.buf[y * W + x] = c;
  }
  PL.draw(S, w.id, W / 2, H / 2, H * 0.44, 1.7 + i * 0.7); S.g.putImageData(S.img, 0, 0);
  return (cardArt[w.id] = cv.toDataURL());
}

/* ---------- 노트 카드 격자 ---------- */
function renderArchive(){
  $('#archiveGrid').innerHTML = worlds.map((w, i) => {
    const head = headline(w), p = window.cosmicStageProgress ? window.cosmicStageProgress(w.id) : null;
    const game = w.open
      ? `<a class="card-play" href="${w.play}">${esc(T({ ko: '게임 하기', en: 'Play' }))}${p && p.clear ? ' ★' : ''}</a>`
      : `<span class="card-soon">${esc(T({ ko: '게임 준비 중', en: 'Game soon' }))}</span>`;
    return `<article class="note-card" style="--hue:${esc(PL.ACCENT[w.id] || '#ffd36e')}">`
      + `<a class="card-image" href="${w.note}" tabindex="-1" aria-hidden="true"><img class="px" src="${cardUri(w, i)}" alt="" width="136" height="80"></a>`
      + `<p class="card-meta"><b>${pad(i + 1)}</b>${esc(w.st.planet)}<span>${esc(T(CAT[w.o.telescope] || ''))}</span></p>`
      + `<h3><a href="${w.note}">${esc(head)}</a></h3>`
      + `<p class="card-dek">${esc(tx(w.e, 'dek'))}</p>`
      + `<p class="card-foot"><a class="card-read" href="${w.note}">${esc(T({ ko: '노트 읽기', en: 'Read' }))}</a>${game}</p></article>`;
  }).join('');
}

/* ---------- 우주 비행: 원근으로 행성이 하나씩 다가온다 ---------- */
let vw = innerWidth, vh = innerHeight, scrollTarget = scrollY, smoothY = scrollY, pointerX = 0, pointerY = 0, lookX = 0, lookY = 0;
let active = -1, lastTick = 0, lastPlanetDraw = 0, lastSky = 0, planetW = 0, U = 3, baseTop = 0, stopTop = 0;
const world = $('#spaceWorld'), rail = $('#journeyRail'), stop = $('#stop');
const goTo = i => window.scrollTo({ top: i >= N ? $('#archive').offsetTop - 56 : i * vh * STEP, behavior: motionPaused ? 'instant' : 'smooth' });
const mix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
worlds.forEach((w, i) => {
  const a = document.createElement('a'); a.className = 'space-object'; a.href = w.note;
  const cv = document.createElement('canvas'); cv.className = 'px'; cv.setAttribute('aria-hidden', 'true'); a.appendChild(cv); world.appendChild(a); w.el = a; w.cv = cv;
  a.addEventListener('pointerdown', () => { w.burst = performance.now(); a.classList.add('pop'); drawPlanet(cv, w.id, 1.7 + i * .7 + w.burst / 1000, 1); setTimeout(() => a.classList.remove('pop'), 420); });
  const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<i></i><span></span>'; b.addEventListener('click', () => goTo(i)); rail.appendChild(b); w.dot = b;
  const acc = PL.ACCENT[w.id] || '#ffd36e'; // 후광·먼지·반사빛은 행성 색을 밤하늘에 묽게 섞은 네 단
  w.h1 = PX.hex2u(mix(acc, '#12092e', .58)); w.h2 = PX.hex2u(mix(acc, '#12092e', .78)); // 어둡게만 낮춰 색조는 지킨다 w.d1 = PX.hex2u(mix(acc, '#2c1658', .4)); w.d2 = PX.hex2u(mix(acc, '#ffffff', .45)); w.h3 = PX.hex2u(mix(acc, '#4a2060', .6));
  w.sx = w.sy = w.sr = w.glow = 0;
});
function labelWorlds(){
  worlds.forEach((w, i) => {
    const name = gameName(w), head = headline(w);
    w.el.setAttribute('aria-label', T({ ko: `노트 읽기: ${head}`, en: `Read the note: ${head}` }));
    w.dot.setAttribute('aria-label', T({ ko: `${i + 1}번째 천체: ${w.st.planet}, ${name}`, en: `World ${i + 1}: ${w.st.planet}, ${name}` }));
    w.dot.lastChild.textContent = w.st.planet;
  });
}
function showWorld(i){
  if (active === i) return; active = i; const w = worlds[i]; window.caTrack&&caTrack('planet',{i:i+1,id:w.id},{once:1});
  const pr = window.cosmicStageProgress ? window.cosmicStageProgress(w.id) : null, done = !!(pr && pr.clear);
  $('#stopLabel').innerHTML = `<b>${pad(i + 1)}</b><i>/ ${pad(N)}</i><span>${esc(w.st.planet)}</span>` + (done ? `<em>★ ${esc(T({ ko: '완성', en: 'Solved' }))}</em>` : '');
  $('#stopName').textContent = headline(w);
  $('#stopLine').textContent = (w.open ? T({ ko: '게임', en: 'Game' }) : T({ ko: '게임 준비 중', en: 'Game coming soon' })) + ' · ' + gameName(w);
  $('#stopNote').href = w.note;
  $('#stopPlay').hidden = !w.open; $('#stopPlay').href = w.open ? w.play : 'play/index.html';
  $('#stopNote').className = w.open ? 'px-btn is-ghost' : 'px-btn';
  stop.style.setProperty('--hue', PL.ACCENT[w.id] || '#ffd36e'); // 라벨 숫자만 그 행성 색으로
  worlds.forEach((x, j) => { const q = window.cosmicStageProgress ? window.cosmicStageProgress(x.id) : null; x.dot.classList.toggle('done', !!(q && q.clear)); x.dot.classList.toggle('active', j === i); x.dot.setAttribute('aria-current', j === i ? 'step' : 'false'); });
  stopTop = stop.offsetTop;
}
$('#scrollNext').addEventListener('click', () => goTo(Math.max(0, active) + 1));
addEventListener('scroll', () => { scrollTarget = scrollY; }, { passive: true });
addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; pointerX = (e.clientX / vw - .5) * 2; pointerY = (e.clientY / vh - .5) * 2; }, { passive: true });

/* ---------- 밤하늘: 16비트 타이틀 화면처럼 ----------
   바탕(한 번만 그림): 위는 칠흑 남보라 → 지평 쪽 자주·복숭아빛, 단 사이 좁은 띠만 디더 · 옅은 은하수 점묘 한 줄 · 언덕 두 겹과 망원경.
   매 프레임(초당 14번): 별 세 층(크기 3단 · 색 3종, 스크롤 패럴랙스) · 십자 반짝이 · 별똥별 · 행성 후광 · 먼지 · 반사빛.
   전부 Uint32 버퍼 한 장에 찍는다(안티앨리어싱 없음). 움직임 줄이기 설정이면 같은 그림을 멈춘 채로 그린다. */
const canvas = $('#starfield'), ctx = canvas.getContext('2d');
const SKY = ['#07051a', '#0b0824', '#110c34', '#1a1046', '#281453', '#3d1b5c', '#5c2862', '#8a3f66', '#c06a6a'].map(PX.hex2u);
const SKY_AT = [0, .26, .46, .63, .77, .87, .935, .972, .995, 2]; // 각 단이 시작하는 높이(0 위 · 1 아래): 지평에 가까울수록 촘촘하게
const MILK = ['#2a2166', '#40358a', '#6a5fb8', '#6a3a7a', '#b9b0f0'].map(PX.hex2u);
const RIDGE_BACK = PX.hex2u('#1f0f3c'), RIDGE = PX.hex2u('#07051a'), LAMP = ['#ffd36e', '#ff8a4c'].map(PX.hex2u);
const TINT = [['#2f2a66', '#7f78c0', '#cfcaf5', '#ffffff'], ['#4a3a52', '#a08a5a', '#ecd9a0', '#fff4c8'], ['#472c5e', '#9a5f96', '#e3a6cf', '#ffd9ec']].map(r => r.map(PX.hex2u));
const SCOPE = ['.........##', '.......###.', '.....###...', '.##..##....', '.##...#....', '####.#.#...', '.##..#.#...', '.##.#...#..', '.#.##...#..']; // 작은 사람과 삼각대 망원경
let stars = [], CW = 1, CH = 1, img = null, buf = null, base = null, hill = null, lamp = null, shoot = null, nextShoot = 0;
const rnd = (i, k) => PX.hsh(i * 1.37 + k * 7.1 + 0.5, i * 0.73 + k * 3.3 + 0.2);
function paintBase(){
  base = new Uint32Array(CW * CH); hill = new Int16Array(CW);
  const back = new Int16Array(CW), front = new Int16Array(CW), n = SKY.length - 1, wide = CW > CH;
  for (let x = 0; x < CW; x++){ const X = x * U;
    front[x] = CH - Math.max(1, Math.round(6.5 + 4 * Math.sin(X / 190 + .9) + 2 * Math.sin(X / 71 + 2.2)));   // 언덕 높이는 칸 수로: 큰 화면에서 조금 더 높다
    back[x] = CH - Math.round(15 + 5.5 * Math.sin(X / 260 + 3.4) + 2.5 * Math.sin(X / 97 + .4));
    hill[x] = Math.min(front[x], back[x]); }
  // 은하수: 왼쪽 아래에서 오른쪽 위로 가는 띠. 글이 놓이는 아래쪽에서는 사라진다
  const ax = -.08 * CW, ay = (wide ? .66 : .50) * CH, bx = 1.08 * CW, by = (wide ? .04 : .14) * CH, dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy), sig = Math.min(CW, CH) * (wide ? .13 : .16);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++){
    const u = (x / CW - .5) * 2, v = clamp(y / CH + .02 * (1 - u * u));
    let k = 0; while (v >= SKY_AT[k + 1]) k++;
    const fr = (v - SKY_AT[k]) / (Math.min(1, SKY_AT[k + 1]) - SKY_AT[k]), w = .15; let i = k; // 띠의 뒤쪽 30%에서만 다음 단과 디더
    if (k < n){ if (fr > 1 - w * .4) i++; else if (fr > 1 - w * 2 && PX.bay(x, y) < (fr - (1 - w * 2)) / (w * 1.6)) i++; }
    let c = SKY[Math.min(n, i)];
    const d = Math.abs((x - ax) * dy - (y - ay) * dx) / len / sig, fade = clamp((.64 - y / CH) / .2);
    if (d < 2.2 && fade > 0){ const g = Math.exp(-d * d) * fade, m = PX.fbm(x * .035 + 3, y * .035 + 7), s = PX.hsh(x + .3, y + .7);
      if (g * m > .4 && PX.bay(x, y) < .07 && i < n) c = SKY[i + 1];           // 띠 한가운데만 한 단 밝게, 성긴 디더
      if (s < .03 * g * (.35 + m)) c = MILK[s < .0012 ? 4 : s < .004 ? 3 : s < .012 ? 2 : s < .026 ? 1 : 0]; }
    if (y >= back[x]) c = RIDGE_BACK;
    if (y >= front[x]) c = RIDGE;
    base[y * CW + x] = c;
  }
  // 망원경과 사람: 앞 언덕의 마루 한 곳에. 좁은 화면에서는 단추와 겹치지 않게 왼쪽 가장자리로
  let bestX = 6, lo = Math.floor(CW * (wide ? .08 : .04)), hi = Math.floor(CW * (wide ? .26 : .22));
  for (let x = lo; x < hi; x++) if (front[x] < front[bestX] || bestX < lo) bestX = x;
  const sw = SCOPE[0].length, sh = SCOPE.length, x0 = Math.max(1, bestX - 4), y0 = Math.max(...Array.from({ length: sw }, (_, k) => front[Math.min(CW - 1, x0 + k)])) - sh + 1;
  SCOPE.forEach((row, r) => { for (let k = 0; k < sw; k++) if (row[k] === '#'){ const x = x0 + k, y = y0 + r; if (x < CW && y >= 0 && y < CH) base[y * CW + x] = RIDGE; } });
  lamp = { x: x0 + sw + 1, y: front[Math.min(CW - 1, x0 + sw + 1)] - 1 };
  for (let k = 0; k < sw; k++){ const x = x0 + k; if (x < CW) hill[x] = Math.min(hill[x], y0); }
}
function resize(){
  vw = innerWidth; vh = innerHeight; U = PX.unit();
  CW = Math.ceil(vw / U); CH = Math.ceil(vh / U); canvas.width = CW; canvas.height = CH;
  img = ctx.createImageData(CW, CH); buf = new Uint32Array(img.data.buffer); paintBase();
  // 별 세 층: 0 먼 층(작고 어둡고 느리다) · 1 가운데 · 2 가까운 층(십자 반짝이)
  const small = vw < 600, count = small ? [40, 20, 6] : [72, 34, 9]; stars = [];
  count.forEach((n, layer) => { for (let i = 0; i < n; i++){ const k = layer * 100 + i, r = Math.random;
    stars.push({ layer, x: r(), y: r(), par: [.05, .12, .22][layer] * (.8 + r() * .4), tint: (k % 7 === 2) ? 1 : (k % 9 === 4) ? 2 : 0, lum: r(), phase: r() * 6.28, sp: .5 + r() * 1.4, tw: layer > 0 && r() < .6, plus: layer === 1 && i % 5 === 0 }); } });
  planetW = Math.round(Math.min(vh * (vw < 600 ? .52 : .58), vw * .92) / U) * U; // 정수 배율: 캔버스 한 칸 = 화면 U칸
  worlds.forEach((w, i) => { w.cv.width = w.cv.height = planetW / U; w.el.style.width = w.el.style.height = planetW + 'px'; drawPlanet(w.cv, w.id, 1.7 + i * .7); });
  baseTop = worlds[0].el.offsetTop; stopTop = stop.offsetTop; lastSky = 0;
}
const dot = (x, y, c) => { if (x >= 0 && y >= 0 && x < CW && y < hill[x]) buf[y * CW + x] = c; };
function renderSky(t, p, velocity){
  buf.set(base);
  const still = motionPaused, tt = still ? 0 : t, tail = still ? 0 : Math.max(-5, Math.min(5, Math.round(velocity * .012)));
  for (const s of stars){
    const x = Math.floor((((s.x + tt * .0000022 * (s.layer + 1) + lookX * .004 * (s.layer + 1)) % 1) + 1) % 1 * CW);
    const y = Math.floor((((s.y - p * s.par + lookY * .003 * (s.layer + 1)) % 1) + 1) % 1 * CH);
    const ramp = TINT[s.tint], low = y > CH * .64; // 글 뒤쪽 하늘에서는 별을 한 단 낮춘다
    let v = s.layer === 0 ? (s.lum < .7 ? 0 : 1) : s.layer === 1 ? (s.lum < .5 ? 1 : 2) : 3;
    const b = still ? .6 : .5 + .5 * Math.sin(tt * .0012 * s.sp + s.phase);
    if (s.tw && b < .35) v--; if (low) v--; if (v < 0) continue;
    for (let k = 1; k <= Math.abs(tail) * (s.layer + 1) / 3; k++) dot(x, y + (tail > 0 ? k : -k), ramp[0]);
    dot(x, y, ramp[v]);
    if (s.plus && !low && b > .45){ dot(x + 1, y, ramp[0]); dot(x - 1, y, ramp[0]); dot(x, y + 1, ramp[0]); dot(x, y - 1, ramp[0]); }
    if (s.layer === 2 && !low && b > .3){ // 십자 반짝이: 밝을 때 팔이 한 칸 → 두 칸
      const arm = b > .86 ? 2 : 1;
      for (let k = 1; k <= arm; k++){ const c = ramp[k === 1 ? 2 : 1]; dot(x + k, y, c); dot(x - k, y, c); dot(x, y + k, c); dot(x, y - k, c); }
    }
  }
  if (!still){ // 가끔 별똥별 하나
    if (!shoot && t > nextShoot){ const r = Math.random(); shoot = { x: CW * (.3 + r * .65), y: CH * Math.random() * .3, t0: t, len: Math.max(CW, CH) * (.16 + r * .1) }; }
    if (shoot){ const q = (t - shoot.t0) / 800;
      if (q > 1){ shoot = null; nextShoot = t + 7000 + Math.random() * 9000; }
      else for (let k = 0; k < 12; k++){ const e = Math.max(0, q - k * .012) * shoot.len, x = Math.round(shoot.x - e), y = Math.round(shoot.y + e * .48);
        if (k > 6 && (k & 1)) continue; if (y > CH * .58) continue;
        dot(x, y, k === 0 ? TINT[1][3] : k < 3 ? TINT[1][2] : k < 7 ? TINT[0][1] : TINT[0][0]); } }
  }
  for (const w of worlds){ // 행성 둘레: 디더 후광 · 아래 반사빛 · 떠다니는 먼지
    const g = w.glow; if (g < .05) continue;
    const cx = w.sx / U, cy = w.sy / U, r = w.sr / U, r0 = r * .3, R = r * 1.5, y1 = Math.min(CH - 1, Math.ceil(cy + R)), x1 = Math.min(CW - 1, Math.ceil(cx + R));
    for (let y = Math.max(0, Math.floor(cy - R)); y <= y1; y++) for (let x = Math.max(0, Math.floor(cx - R)); x <= x1; x++){
      const d = Math.hypot(x + .5 - cx, y + .5 - cy); if (d < r0 || d > R || y >= hill[x]) continue;
      const q = (d - r0) / (R - r0), a = (1 - q) * (1 - q) * .78 * g; // 행성 몸 뒤에서 번져 나오는 빛: 가까울수록 촘촘
      if (a > .13 && PX.bay(x, y) < a) buf[y * CW + x] = q < .42 ? w.h1 : w.h2; // 너무 성긴 점은 찍지 않는다
    }
    const yA = Math.floor(CH * .86); // 지평 쪽 하늘도 그 행성 색으로 은은하게 물든다 (성긴 디더)
    for (let y = yA; y < CH; y++){ const a = clamp((y - yA) / (CH * .1)) * .34 * g; if (a > .13) for (let x = 0; x < CW; x++) if (y < hill[x] && PX.bay(x, y) < a) buf[y * CW + x] = w.h3; }
    if (g < .5) continue;
    const limit = Math.floor(stopTop / U) - 2, sh = Math.floor(tt / 520);
    for (let k = 1; k <= 4; k++){ const y = Math.round(cy + r) + 1 + k * 2, half = r * (.66 - .13 * k); if (y >= limit) break;
      for (let x = Math.round(cx - half); x <= cx + half; x++) if (PX.bay(x + (k & 1 ? sh : -sh), k * 3) < .56 - k * .1) dot(x, y, k === 1 ? w.h1 : w.h2); }
    for (let i = 0; i < 7; i++){ const sd = w.id.length + i * 2.3, ang = i * .9 + sd + tt * .00005 * (1 + i % 3) * (i % 2 ? 1 : -1), rad = r * (1.13 + .42 * PX.hsh(i + .5, sd));
      if (!still && Math.sin(tt * .0011 + i * 1.7) < -.35) continue;
      dot(Math.round(cx + Math.cos(ang) * rad), Math.round(cy + Math.sin(ang) * rad * .74 + (still ? 0 : Math.sin(tt * .0007 + i) * 1.5)), i % 3 === 0 ? w.d2 : w.d1); }
  }
  if (lamp) dot(lamp.x, lamp.y, LAMP[!still && Math.floor(t / 420) % 5 === 0 ? 1 : 0]); // 관측자의 작은 등불
  ctx.putImageData(img, 0, 0);
}
function tick(t){
  requestAnimationFrame(tick);
  if (document.hidden || t - lastTick < 1000 / 45) return;
  const frameDelta = Math.min(t - lastTick || 22, 250); lastTick = t;
  const velocity = scrollTarget - smoothY;
  smoothY = motionPaused ? scrollTarget : smoothY + velocity * (1 - Math.exp(-frameDelta * .007));
  lookX += (pointerX - lookX) * .035; lookY += (pointerY - lookY) * .035;
  const p = clamp(smoothY / (vh * STEP), 0, N - .5);
  const journeyH = $('#journey').offsetHeight;
  document.body.classList.toggle('below-space', scrollTarget > journeyH - vh * .5);
  if (scrollTarget > journeyH + 40) return; // 노트 격자를 읽는 동안은 쉰다
  const current = Math.min(N - 1, Math.max(0, Math.round(p))); showWorld(current);
  worlds.forEach((w, i) => {
    const el = w.el, relative = motionPaused ? current - i : p - i;
    const depth = relative * 1300, scale = 1000 / Math.max(80, 1000 - depth);
    const direction = i % 2 === 0 ? 1 : -1, away = Math.max(0, -relative);
    const offsetX = direction * Math.min(away, .9) * vw * .3, flyX = relative > 0 ? direction * relative * vw * .2 : 0;
    const floatY = motionPaused ? 0 : Math.round(Math.sin(t * .0003 + i) * 3) * U;
    const rise = Math.min(away, 1) * Math.min(away, 1) * vh * .09; // 다가올 때 아래에서 살짝 떠오른다
    const x = offsetX + flyX + lookX * 10 * (i % 3 + 1) * .3, y = lookY * 6 + floatY + rise;
    const visibility = relative < 0 ? clamp(1 + relative * 1.7) : relative > .25 ? clamp((.72 - relative) / .47) : 1;
    const alpha = relative > .72 || relative < -2.7 ? 0 : visibility;
    el.style.transform = motionPaused ? 'translate(-50%,-50%)' : `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) scale(${scale})`;
    el.style.opacity = alpha; el.style.zIndex = String(20 - i); el.style.visibility = alpha > 0 ? 'visible' : 'hidden';
    const live = alpha > .45 && Math.abs(relative) < .58; el.style.pointerEvents = live ? 'auto' : 'none'; el.tabIndex = live ? 0 : -1;
    const ms = motionPaused ? 1 : scale; w.sx = vw / 2 + (motionPaused ? 0 : x); w.sy = baseTop + (motionPaused ? 0 : y); w.sr = planetW * .42 * ms;
    w.glow = alpha * clamp(1 - Math.abs(relative) * 1.9);
  });
  if (!motionPaused && t - lastPlanetDraw > 120){ lastPlanetDraw = t; const w = worlds[current]; drawPlanet(w.cv, w.id, 1.7 + current * .7 + t / 1000, w.burst && t - w.burst < 420 ? 1 : 0); }
  const near = 1 - Math.min(Math.abs(p - current) * 2.6, 1), o = clamp(near * 1.6);
  stop.style.opacity = o; stop.style.pointerEvents = o > .4 ? 'auto' : 'none';
  $('#journeyProgress').style.width = `${clamp(p / (N - 1)) * 100}%`;
  if (t - lastSky >= 1000 / 14){ lastSky = t; renderSky(t, p, velocity); } // 하늘은 초당 14번만
}

/* ---------- 시작 · 언어 전환 ---------- */
resize(); let rsz; addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(resize, 120); });
labelWorlds(); renderArchive(); showWorld(0); nextShoot = performance.now() + 3500;
requestAnimationFrame(tick);
addEventListener('cosmic:lang', () => { labelWorlds(); const a = active; active = -1; showWorld(Math.max(0, a)); renderArchive(); });
const refresh = () => { renderArchive(); const a = active; active = -1; showWorld(Math.max(0, a)); };
addEventListener('storage', e => { if (e.key === window.COSMIC_PROGRESS_KEY) refresh(); });
addEventListener('pageshow', e => { if (e.persisted) refresh(); });
})();
