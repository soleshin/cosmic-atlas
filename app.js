/* COSMIC ATLAS 홈 — 행성만 차례로. 스크롤하면 별이 흐르고 행성 여덟 개가 하나씩 다가왔다 지나간다(원근 계산은 예전 그대로).
   행성마다 이름·한 줄·단추 둘(노트 읽기 / 게임 하기). 그 아래는 노트 카드 격자. 그림은 planets.js, 언어는 pixel.js. */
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
const headline = w => tx(w.e, 'headline') || T(w.st.line);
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
      + `<p class="card-meta">${esc(w.st.planet)}<span>${esc(T(CAT[w.o.telescope] || ''))}</span></p>`
      + `<h3><a href="${w.note}">${esc(head)}</a></h3>`
      + `<p class="card-dek">${esc(tx(w.e, 'dek'))}</p>`
      + `<p class="card-foot"><a class="card-read" href="${w.note}">${esc(T({ ko: '노트 읽기', en: 'Read' }))}</a>${game}</p></article>`;
  }).join('');
}

/* ---------- 우주 비행: 원근으로 행성이 하나씩 다가온다 ---------- */
let vw = innerWidth, vh = innerHeight, scrollTarget = scrollY, smoothY = scrollY, pointerX = 0, pointerY = 0, lookX = 0, lookY = 0;
let active = -1, lastTick = 0, lastPlanetDraw = 0, planetW = 0, U = 3;
const world = $('#spaceWorld'), rail = $('#journeyRail'), stop = $('#stop');
const goTo = i => window.scrollTo({ top: i >= N ? $('#archive').offsetTop - 56 : i * vh * STEP, behavior: motionPaused ? 'instant' : 'smooth' });
worlds.forEach((w, i) => {
  const a = document.createElement('a'); a.className = 'space-object'; a.href = w.note;
  const cv = document.createElement('canvas'); cv.className = 'px'; cv.setAttribute('aria-hidden', 'true'); a.appendChild(cv); world.appendChild(a); w.el = a; w.cv = cv;
  a.addEventListener('pointerdown', () => { w.burst = performance.now(); a.classList.add('pop'); drawPlanet(cv, w.id, 1.7 + i * .7 + w.burst / 1000, 1); setTimeout(() => a.classList.remove('pop'), 420); });
  const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<i></i><span></span>'; b.addEventListener('click', () => goTo(i)); rail.appendChild(b); w.dot = b;
});
function labelWorlds(){
  worlds.forEach((w, i) => {
    const name = T({ ko: w.st.ko, en: w.st.en });
    w.el.setAttribute('aria-label', T({ ko: `${name} 노트 읽기`, en: `Read the note: ${name}` }));
    w.dot.setAttribute('aria-label', T({ ko: `${i + 1}번째 천체: ${name}`, en: `World ${i + 1}: ${name}` }));
    w.dot.lastChild.textContent = name;
  });
}
function showWorld(i){
  if (active === i) return; active = i; const w = worlds[i];
  const pr = window.cosmicStageProgress ? window.cosmicStageProgress(w.id) : null, done = !!(pr && pr.clear);
  $('#stopLabel').innerHTML = `<b>${pad(i + 1)}</b> / ${pad(N)}<span>${esc(w.st.planet)}</span>` + (done ? `<em>★ ${esc(T({ ko: '완성', en: 'Solved' }))}</em>` : '');
  $('#stopName').textContent = T({ ko: w.st.ko, en: w.st.en });
  $('#stopLine').textContent = headline(w);
  $('#stopNote').href = w.note;
  $('#stopPlay').hidden = !w.open; $('#stopPlay').href = w.open ? w.play : 'play/index.html';
  $('#stopSoon').hidden = w.open;
  $('#stopNote').className = w.open ? 'px-btn is-small is-lav' : 'px-btn';
  stop.style.setProperty('--hue', PL.ACCENT[w.id] || '#ffd36e');
  worlds.forEach((x, j) => { const q = window.cosmicStageProgress ? window.cosmicStageProgress(x.id) : null; x.dot.classList.toggle('done', !!(q && q.clear)); x.dot.classList.toggle('active', j === i); x.dot.setAttribute('aria-current', j === i ? 'step' : 'false'); });
}
$('#scrollNext').addEventListener('click', () => goTo(Math.max(0, active) + 1));
addEventListener('scroll', () => { scrollTarget = scrollY; }, { passive: true });
addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; pointerX = (e.clientX / vw - .5) * 2; pointerY = (e.clientY / vh - .5) * 2; }, { passive: true });

/* ---------- 픽셀 별밭: 드문드문한 한 칸짜리 별, 십자 반짝이 몇 개, 빠른 스크롤에는 짧은 꼬리 ---------- */
const canvas = $('#starfield'), ctx = canvas.getContext('2d');
const SR = ['#2f2475', '#4b3d8a', '#8a7fd6', '#c8bff5', '#fffbea'], WARM = ['#6a4a2a', '#c98a2e', '#ffd36e', '#fff4c8'];
let stars = [], CW = 1, CH = 1;
function resize(){
  vw = innerWidth; vh = innerHeight; U = PX.unit();
  CW = Math.ceil(vw / U); CH = Math.ceil(vh / U); canvas.width = CW; canvas.height = CH; ctx.imageSmoothingEnabled = false;
  const n = vw < 600 ? 60 : 100;
  stars = Array.from({ length: n }, (_, i) => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), r: Math.random(), phase: Math.random() * 6.28, sp: .5 + Math.random() * 1.6, tw: Math.random() < .5, big: i < (vw < 600 ? 4 : 7), warm: i % 3 === 0 }));
  planetW = Math.round(Math.min(vh * (vw < 600 ? .52 : .58), vw * .92) / U) * U; // 정수 배율: 캔버스 한 칸 = 화면 U칸
  worlds.forEach((w, i) => { w.cv.width = w.cv.height = planetW / U; w.el.style.width = w.el.style.height = planetW + 'px'; drawPlanet(w.cv, w.id, 1.7 + i * .7); });
}
function renderStars(t, p, velocity){
  ctx.clearRect(0, 0, CW, CH);
  const drift = motionPaused ? 0 : t * .000004, streak = !motionPaused && Math.abs(velocity) > 7 ? Math.min(Math.abs(velocity) * .0002, .03) : 0;
  for (const s of stars){
    const z = (s.z + p * .08) % 1, depth = .4 + z * 1.7;
    const x = Math.floor(((s.x + drift + lookX * .012) * CW * .59 * depth + CW * .5 + CW * 4) % (CW * 1.25) - CW * .125);
    const y = Math.floor(((s.y + lookY * .01) * CH * .65 * depth + CH * .48 + CH * 4) % (CH * 1.25) - CH * .125);
    if (x < -2 || y < -2 || x > CW + 2 || y > CH + 2) continue;
    let v = .2 + s.r * .45 + (depth - .4) * .2;
    if (s.tw && !motionPaused) v *= .5 + .5 * (.5 + .5 * Math.sin(t * .0016 * s.sp + s.phase));
    v = clamp(v);
    const ramp = s.big && s.warm ? WARM : SR;
    if (streak){ const dx = (x - CW * .5) * streak, dy = (y - CH * .48) * streak, n = Math.min(12, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)))); ctx.fillStyle = SR[0]; for (let k = 1; k <= n; k++) ctx.fillRect(Math.round(x + dx * k / n), Math.round(y + dy * k / n), 1, 1); }
    ctx.fillStyle = ramp[Math.min(ramp.length - 1, Math.floor(v * ramp.length))]; ctx.fillRect(x, y, 1, 1);
    if (s.big){ // 십자 반짝이: 밝을 때 팔이 한 칸 → 두 칸
      const b = motionPaused ? .6 : .5 + .5 * Math.sin(t * .0011 * s.sp + s.phase); if (b < .3) continue;
      ctx.fillStyle = ramp[ramp.length - 1]; ctx.fillRect(x, y, 1, 1);
      const arm = b > .85 ? 2 : 1;
      for (let k = 1; k <= arm; k++){ ctx.fillStyle = ramp[k === 1 ? ramp.length - 2 : 1]; ctx.fillRect(x + k, y, 1, 1); ctx.fillRect(x - k, y, 1, 1); ctx.fillRect(x, y + k, 1, 1); ctx.fillRect(x, y - k, 1, 1); }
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
    const x = offsetX + flyX + lookX * 10 * (i % 3 + 1) * .3, y = lookY * 6 + floatY;
    const visibility = relative < 0 ? clamp(1 + relative * 1.7) : relative > .25 ? clamp((.72 - relative) / .47) : 1;
    const alpha = relative > .72 || relative < -2.7 ? 0 : visibility;
    el.style.transform = motionPaused ? 'translate(-50%,-50%)' : `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) scale(${scale})`;
    el.style.opacity = alpha; el.style.zIndex = String(20 - i); el.style.visibility = alpha > 0 ? 'visible' : 'hidden';
    const live = alpha > .45 && Math.abs(relative) < .58; el.style.pointerEvents = live ? 'auto' : 'none'; el.tabIndex = live ? 0 : -1;
  });
  if (!motionPaused && t - lastPlanetDraw > 120){ lastPlanetDraw = t; const w = worlds[current]; drawPlanet(w.cv, w.id, 1.7 + current * .7 + t / 1000, w.burst && t - w.burst < 420 ? 1 : 0); }
  const near = 1 - Math.min(Math.abs(p - current) * 2.6, 1), o = clamp(near * 1.6);
  stop.style.opacity = o; stop.style.pointerEvents = o > .4 ? 'auto' : 'none';
  $('#journeyProgress').style.width = `${clamp(p / (N - 1)) * 100}%`;
  renderStars(t, p, velocity);
}

/* ---------- 시작 · 언어 전환 ---------- */
resize(); let rsz; addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(resize, 120); });
labelWorlds(); renderArchive(); showWorld(0);
requestAnimationFrame(tick);
addEventListener('cosmic:lang', () => { labelWorlds(); const a = active; active = -1; showWorld(Math.max(0, a)); renderArchive(); });
const refresh = () => { renderArchive(); const a = active; active = -1; showWorld(Math.max(0, a)); };
addEventListener('storage', e => { if (e.key === window.COSMIC_PROGRESS_KEY) refresh(); });
addEventListener('pageshow', e => { if (e.persisted) refresh(); });
})();
