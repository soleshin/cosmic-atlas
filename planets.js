/* COSMIC ATLAS 행성 픽셀 그림.
   행성마다 팔레트와 화풍이 다르다(행성 하나당 16색 이하). 공통 규칙은 픽셀 한 칸·베이어 디더링·정수 배율뿐.
   window.CosmicPlanets = { ORDER, ACCENT, draw(S,id,cx,cy,r,t), surface(canvas), put(S,x,y,c), thumb(canvas,id,size) }
   r은 그 행성이 차지하는 원의 반지름(헤일로·고리·짝별 포함). pixel.js 다음에 불러온다. */
(function(){
'use strict';
const PX = window.CosmicPixel; if (!PX) return;
const { bay, hex2u, pick, fbm, hsh } = PX;
const C = a => a.map(hex2u), U = hex2u;
const LX = -0.55, LY = -0.5, LZ = 0.67; // 왼쪽 위에서 오는 빛

const surface = cv => { const g = cv.getContext('2d'), img = g.createImageData(cv.width, cv.height); return { W: cv.width, H: cv.height, g, img, buf: new Uint32Array(img.data.buffer) }; };
const put = (S, x, y, c) => { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= S.W || y >= S.H) return; S.buf[y * S.W + x] = c; };
function box(S, cx, cy, R, fn){
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(S.W - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(S.H - 1, Math.ceil(cy + R));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){ const c = fn(x + 0.5 - cx, y + 0.5 - cy, x, y); if (c) S.buf[y * S.W + x] = c; }
}
function sph(dx, dy, rad){ const nx = dx / rad, ny = dy / rad, q = 1 - nx * nx - ny * ny; if (q < 0) return null; const nz = Math.sqrt(q); return [nx, ny, nz, Math.max(0, nx * LX + ny * LY + nz * LZ)]; }
const plus = (S, x, y, core, arm, big) => { put(S, x, y, core); if (big){ put(S, x + 1, y, arm); put(S, x - 1, y, arm); put(S, x, y + 1, arm); put(S, x, y - 1, arm); } };

const R = {};

/* 01 녹색 별 — 작고 단단한 연두 백색왜성, 흐린 헤일로, 흡수선 줄무늬, 도는 암석 부스러기 */
const GS = C(['#0f2a22','#1f4a34','#3f7a4a','#7fb85a','#c8eb85','#eefbd2','#ffffff']);
const GS_H = C(['#0d1f22','#163a30','#2f8f68']), GS_D = C(['#6f7a5a','#a8b890']);
R['green-star'] = (S, cx, cy, r, t) => {
  const br = r * 0.44, pulse = 0.88 + 0.12 * Math.sin(t * 2.2);
  box(S, cx, cy, r, (dx, dy, x, y) => {
    const d = Math.hypot(dx, dy);
    if (d < br){ const s = sph(dx, dy, br); if (!s) return 0; let v = 0.22 + 0.8 * s[3]; if (Math.abs(s[1] - 0.12) < 0.08 || Math.abs(s[1] + 0.4) < 0.05) v -= 0.22; return pick(GS, v, x, y); }
    const k = 1 - (d - br) / (r - br); if (k <= 0) return 0;
    const v = k * k * pulse; return v * 0.95 > bay(x, y) ? pick(GS_H, v * 1.1, x, y) : 0;
  });
  for (let i = 0; i < 7; i++){
    const a = i * 0.9 + t * 0.35 * (1 + i * 0.05), rr = br * 1.55 + i * r * 0.05, px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.32;
    if (Math.sin(a) < 0 && Math.hypot(px - cx, py - cy) < br) continue; put(S, px, py, GS_D[i % 2]);
  }
};

/* 02 소금 구름 — 분홍 띠 구름 거대 행성, 반짝이는 소금 결정 */
const SC = C(['#2a1236','#4e1f52','#7a3f78','#b06a9a','#e09ac0','#f6b8d4','#fff0f7']);
const SC_X = C(['#e6e0ff','#ffffff']);
R['salt-clouds'] = (S, cx, cy, r, t) => {
  const br = r * 0.8;
  box(S, cx, cy, r, (dx, dy, x, y) => {
    const s = sph(dx, dy, br); if (!s) return 0;
    const lon = Math.atan2(s[0], s[2]) + t * 0.12, n = fbm(lon * 1.6 + 3, s[1] * 4.5 + 1);
    const v = 0.1 + 0.78 * s[3] + 0.13 * Math.sin(s[1] * 9 + n * 5) + 0.1 * (n - 0.5);
    if (s[3] > 0.45 && hsh(x * 1.3 + Math.floor(t * 2), y) < 0.018) return SC_X[1];
    return pick(SC, v, x, y);
  });
  for (let i = 0; i < 6; i++){
    const a = i * 1.07 + 0.5, d = r * (0.9 + 0.08 * (i % 2)), w = Math.sin(t * 1.7 + i * 1.3);
    if (w > 0.2) plus(S, cx + Math.cos(a) * d, cy + Math.sin(a) * d, SC_X[1], SC_X[0], w > 0.75 && r > 9);
  }
};

/* 03 모래 하늘 (WASP-107 b) — 주황 몸, 부푼 푸른 대기, 기울어진 모래 고리 */
const SD = C(['#3a1a10','#7a3418','#b8501f','#e07a3a','#ff8a4c','#ffb35a','#ffd36e','#fff4c8']);
const SD_A = C(['#1d2350','#3a4a9a','#6f8fd8','#a8c4ff']);
const SD_R = C(['#7a3418','#c98a2e','#ffd36e','#fff4c8']);
R['sand-cycle'] = (S, cx, cy, r, t) => {
  const br = r * 0.5, ab = br * 1.24, ra = r * 0.98, rb = r * 0.3, ca = Math.cos(-0.28), sa = Math.sin(-0.28);
  box(S, cx, cy, r, (dx, dy, x, y) => {
    const u = dx * ca - dy * sa, v = dx * sa + dy * ca, e = Math.hypot(u / ra, v / rb), s = sph(dx, dy, br);
    if (e > 0.76 && e < 1 && (v > 0 || !s)){
      const ang = Math.atan2(v / rb, u / ra), g = hsh(Math.floor((ang + t * 0.25) * 30), Math.floor(e * 14));
      let k = 0.3 + 0.45 * (1 - Math.abs(e - 0.88) / 0.12) + (g - 0.5) * 0.55; if (v < 0) k -= 0.15;
      if (k >= 0.2) return pick(SD_R, k, x, y);
    }
    if (s){ const lon = Math.atan2(s[0], s[2]) + t * 0.1, n = fbm(lon * 1.8 + 7, s[1] * 3.5 + 2); return pick(SD, 0.1 + 0.75 * s[3] + 0.12 * Math.sin(s[1] * 7 + n * 4) + 0.1 * (n - 0.5), x, y); }
    const d = Math.hypot(dx, dy);
    if (d < ab){ const k = (ab - d) / (ab - br), lit = 0.5 + 0.5 * ((-dx * 0.55 - dy * 0.5) / d), val = k * (0.45 + 0.55 * lit); if (val > bay(x, y) * 0.9) return pick(SD_A, val, x, y); }
    return 0;
  });
};

/* 04 먼지 나선 (Apep) — 끊어진 호박색 나선 껍질, 가운데 밝은 쌍성 */
const AP = C(['#1a0d12','#3a1a14','#6a3418','#a8571c','#e08a2e','#ffb35a','#ffe2b8']);
const AP_S = C(['#ffe2b8','#ffffff']);
R['apep'] = (S, cx, cy, r, t) => {
  box(S, cx, cy, r, (dx, dy, x, y) => {
    const d = Math.hypot(dx, dy) / r; if (d > 1) return 0;
    let ph = d * 2.6 - Math.atan2(dy, dx) / (Math.PI * 2) - t * 0.04; ph -= Math.floor(ph);
    const w = 1 - Math.abs(ph - 0.5) * 2 - 0.52;
    let v = 0;
    if (w > 0){ const n = fbm(x * 0.2 + 11, y * 0.2 + 5); v = w * 2.3 * (1.05 - d * 0.75) * (0.6 + 0.8 * n); if (n < 0.34) v *= 0.3; }
    if (d < 0.16) v = Math.max(v, (0.16 - d) / 0.16 * 0.8);
    if (v < 0.08 || v * 1.4 < bay(x, y)) return 0;
    return pick(AP, v, x, y);
  });
  const a = t * 1.6, o = Math.max(1.2, r * 0.09);
  for (const k of [1, -1]) plus(S, cx + Math.cos(a) * o * k, cy + Math.sin(a) * o * 0.6 * k, AP_S[1], AP_S[0], r > 9);
};

/* 05 두 얼굴의 별 (Janus) — 돌면서 바뀌는 수소 면(하늘)과 헬륨 면(분홍) */
const JH = C(['#0e2238','#1f4a6a','#3f8fb0','#8fe3ff','#dff8ff']);
const JE = C(['#2a0e24','#6a2a52','#b05a8a','#ff9bd0','#ffd6ec']);
const JG = C(['#16204a','#2e1840']), JW = U('#ffffff');
R['janus'] = (S, cx, cy, r, t) => {
  const br = r * 0.62;
  box(S, cx, cy, r, (dx, dy, x, y) => {
    const s = sph(dx, dy, br);
    if (!s){ const k = 1 - (Math.hypot(dx, dy) - br) / (r - br); return k > 0 && k * k * 0.7 > bay(x, y) ? JG[dx < 0 ? 0 : 1] : 0; }
    const f = Math.sin(Math.atan2(s[0], s[2]) + t * 0.7 + s[1] * 0.5);
    if (Math.abs(f) < 0.07 && s[3] > 0.25) return JW;
    return pick(f > 0 ? JH : JE, 0.15 + 0.85 * s[3], x, y);
  });
};

/* 06 21분의 신호 — 백색왜성과 붉은 짝별, 초록 전파 고리, 보라 빛줄기 */
const LP_R = C(['#3a0e14','#7a1f24','#c0402e','#ff6a4c','#ffb8a6']);
const LP_W = C(['#b98cff','#e6d8ff','#ffffff']);
const LP_P = C(['#2f8f68','#8dffb8','#dcffe9']);
const LP_B = U('#b98cff');
R['long-pulse'] = (S, cx, cy, r, t) => {
  const a = t * 0.45, wx = cx + Math.cos(a) * r * 0.42, wy = cy + Math.sin(a) * r * 0.16, mx = cx - Math.cos(a) * r * 0.26, my = cy - Math.sin(a) * r * 0.1;
  const wr = Math.max(1.6, r * 0.13), mr = r * 0.3, P = 2.6, age = (t % P) / P;
  box(S, cx, cy, r, (dx, dy, x, y) => {
    if (Math.hypot(dx, dy) > r) return 0;
    const d = Math.hypot(x + 0.5 - wx, y + 0.5 - wy);
    for (const k of [age, (age + 0.5) % 1]){ if (Math.abs(d - k * r * 1.3) < 0.9){ const v = 1 - k; if (v > bay(x, y) * 0.9) return pick(LP_P, v, x, y); } }
    return 0;
  });
  if (age < 0.2){ const n = Math.ceil(Math.hypot(mx - wx, my - wy)); for (let i = 0; i < n; i += 2) put(S, wx + (mx - wx) * i / n, wy + (my - wy) * i / n, LP_B); }
  const drawM = () => box(S, mx, my, mr, (dx, dy, x, y) => { const s = sph(dx, dy, mr); if (!s) return 0; const n = fbm(x * 0.4, y * 0.4 + t * 0.2); return pick(LP_R, 0.15 + 0.8 * s[3] + 0.15 * (n - 0.5), x, y); });
  const drawW = () => box(S, wx, wy, wr + 1, (dx, dy, x, y) => { const d = Math.hypot(dx, dy); return d < wr ? pick(LP_W, 0.5 + 0.5 * (1 - d / wr), x, y) : 0; });
  if (Math.sin(a) < 0){ drawW(); drawM(); } else { drawM(); drawW(); }
};

/* 07 철의 저녁 — 주황 낮 면, 푸른 밤 면, 저녁 경계 너머로 떨어지는 철 방울 */
const IR_D = C(['#5a1a08','#9a3412','#d0581f','#ff7a3d','#ffbf9a','#fff2e0']);
const IR_N = C(['#090a24','#141a48','#2a3478','#4a5aa8','#6f80c4']);
const IR_DROP = U('#b8c8ff'), IR_RIM = U('#ffbf9a');
R['iron-rain'] = (S, cx, cy, r, t) => {
  const br = r * 0.8;
  box(S, cx, cy, r, (dx, dy, x, y) => {
    const s = sph(dx, dy, br);
    if (!s) return (Math.hypot(dx, dy) < br + 1.2 && dx < 0 && bay(x, y) < 0.6) ? IR_RIM : 0;
    const sun = -s[0] * 0.9 - s[1] * 0.15 + s[2] * 0.25, n = fbm(s[0] * 3 + t * 0.08, s[1] * 3 + 4);
    if (sun > 0.02) return pick(IR_D, 0.15 + 0.8 * sun + 0.2 * (n - 0.5), x, y);
    if (sun > -0.5){ const col = Math.floor(dx + 100); if (hsh(col, 3.1) < 0.45){ const ph = (((y - t * 14 + hsh(col, 7.7) * 30) % 7) + 7) % 7; if (ph < 1.4) return IR_DROP; } }
    return pick(IR_N, 0.25 + 0.4 * s[2] + 0.4 * Math.max(-0.5, sun) + 0.15 * (n - 0.5), x, y);
  });
};

/* 08 레몬 세계 — 펄서 쪽으로 늘어난 흑연빛 몸, 노란 그을음 구름, 등대처럼 도는 펄서 */
const CW = C(['#121218','#24242e','#3a3a4a','#5a5a70','#8a8aa6','#d0d0e0']);
const CW_Y = C(['#5a5418','#bfb030','#fff27a']);
const CW_P = C(['#fffbd0','#ffffff']);
R['carbon-world'] = (S, cx, cy, r, t) => {
  const lx = cx - r * 0.18, a = r * 0.66, b = r * 0.44, px = cx + r * 0.78, py = cy - r * 0.02;
  box(S, cx, cy, r, (dx, dy, x, y) => {
    const u = (x + 0.5 - lx) / a, v = (y + 0.5 - cy) / b; if (Math.abs(u) >= 1) return 0;
    const w = Math.pow(1 - u * u, 0.9); if (Math.abs(v) >= w) return 0;
    const nv = v / w, q = Math.sqrt(1 - u * u), nz = Math.sqrt(Math.max(0, 1 - nv * nv)) * q, ny = nv * q;
    const lam = Math.max(0, u * LX + ny * LY + nz * LZ), n = fbm(u * 3 + t * 0.05 + 2, nv * 2.5 + 6);
    const val = 0.12 + 0.7 * lam + Math.max(0, u) * 0.35 + 0.15 * (n - 0.5);
    if (n > 0.6 && val > 0.32) return pick(CW_Y, (n - 0.6) * 4 + val * 0.4, x, y);
    return pick(CW, val, x, y);
  });
  const ang = t * 2.4, L = r * 0.34;
  for (let i = 2; i < L; i++) for (const k of [1, -1]){
    const bx = px + Math.cos(ang) * i * k, by = py + Math.sin(ang) * i * k * 0.5;
    if (Math.hypot(bx - cx, by - cy) < r && bay(Math.floor(bx), Math.floor(by)) < 1 - i / L) put(S, bx, by, CW_P[0]);
  }
  plus(S, px, py, CW_P[1], CW_P[0], r > 9);
};

const ORDER = ['green-star','salt-clouds','sand-cycle','apep','janus','long-pulse','iron-rain','carbon-world'];
const ACCENT = { 'green-star':'#c8eb85', 'salt-clouds':'#f6b8d4', 'sand-cycle':'#ffd36e', 'apep':'#ffb35a', 'janus':'#8fe3ff', 'long-pulse':'#8dffb8', 'iron-rain':'#b8c8ff', 'carbon-world':'#fff27a' };
const draw = (S, id, cx, cy, r, t) => { const f = R[id]; if (f) f(S, cx, cy, r, t); };

/* 작은 썸네일: 정사각 캔버스, CSS 크기는 --u 배수라 화면 폭이 바뀌어도 정수 배율이 유지된다 */
const TBG = C(['#0a0720','#0e0a2a']), TST = C(['#3d2f8f','#8a7fd6']);
function thumb(cv, id, size = 26, t = 1.7){
  cv.width = cv.height = size; const S = surface(cv);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++){ let c = bay(x, y) < 0.12 ? TBG[1] : TBG[0]; if (hsh(x + 3.1, y + 7.3) < 0.02) c = TST[hsh(y, x) > 0.5 ? 1 : 0]; S.buf[y * size + x] = c; }
  draw(S, id, size / 2, size / 2, size * 0.46, t); S.g.putImageData(S.img, 0, 0);
  cv.classList.add('px'); cv.style.width = cv.style.height = `calc(var(--u) * ${size})`;
}
window.CosmicPlanets = { ORDER, ACCENT, draw, surface, put, thumb };
})();
