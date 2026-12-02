/* COSMIC ATLAS 행성 픽셀 그림 (3차: 인디게임 톤으로 정리).
   규칙: 행성마다 한정 팔레트(5~7색 램프, 그림자는 보라·청록 쪽으로 색조 이동), 왼쪽 위에서 오는 빛 하나,
   구면 음영은 색 단을 또렷이 나누고 경계에서만 디더링, 밝은 가장자리에 림 라이트 한 줄,
   고리·궤도·전파는 1px 선. 안티앨리어싱 없음.
   window.CosmicPlanets = { ORDER, ACCENT, draw(S,id,cx,cy,r,t), surface(canvas), put(S,x,y,c), thumb(canvas,id,size) }
   r은 그 천체가 차지하는 원의 반지름(헤일로·고리·짝별 포함). pixel.js 다음에 불러온다. */
(function(){
'use strict';
const PX = window.CosmicPixel; if (!PX) return;
const { bay, hex2u, fbm, hsh } = PX;
const C = a => a.map(hex2u), U = hex2u;
const LX = -0.56, LY = -0.5, LZ = 0.66; // 왼쪽 위에서 오는 빛
const TAU = Math.PI * 2;

const surface = cv => { const g = cv.getContext('2d'), img = g.createImageData(cv.width, cv.height); return { W: cv.width, H: cv.height, g, img, buf: new Uint32Array(img.data.buffer) }; };
const put = (S, x, y, c) => { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= S.W || y >= S.H) return; S.buf[y * S.W + x] = c; };
function box(S, cx, cy, R, fn){
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(S.W - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(S.H - 1, Math.ceil(cy + R));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){ const c = fn(x + 0.5 - cx, y + 0.5 - cy, x, y); if (c) S.buf[y * S.W + x] = c; }
}
function sph(dx, dy, rad){ const nx = dx / rad, ny = dy / rad, q = 1 - nx * nx - ny * ny; if (q < 0) return null; const nz = Math.sqrt(q); return [nx, ny, nz, Math.max(0, nx * LX + ny * LY + nz * LZ)]; }
/* 절제된 디더링: 색 단의 경계 근처(±w)에서만 베이어 무늬를 쓰고 나머지는 평평하게 칠한다 */
function tone(ramp, v, x, y, w = 0.2){
  const n = ramp.length, f = Math.max(0, Math.min(1, v)) * (n - 1); let i = Math.floor(f); const fr = f - i;
  if (fr > 0.5 + w) i++; else if (fr > 0.5 - w && bay(x, y) < (fr - 0.5 + w) / (2 * w)) i++;
  return ramp[Math.min(n - 1, i)];
}
/* 구에 쓰는 음영: 그늘 쪽 두 단(터미네이터)만 디더링이 넓고, 밝은 쪽은 거의 평평한 색 단 */
const toneG = (ramp, v, x, y) => tone(ramp, v, x, y, v * (ramp.length - 1) < 2.4 ? 0.22 : 0.07);
/* 가장자리 1px: 바로 옆 칸이 원 밖이면 가장자리 */
const edge = (dx, dy, r2) => { const ax = Math.abs(dx) + 1, ay = Math.abs(dy) + 1; return ax * ax + dy * dy >= r2 || dx * dx + ay * ay >= r2; };
/* 구면 좌표: 극을 보는 쪽으로 tilt 만큼 숙이고 roll 만큼 기울인다 → [경도, 위도(sin)] . 띠가 곡선으로 휜다 */
function geo(s, tilt, roll){
  const ct = Math.cos(tilt), st = Math.sin(tilt), y1 = s[1] * ct - s[2] * st, z1 = s[1] * st + s[2] * ct;
  const cr = Math.cos(roll), sr = Math.sin(roll), x2 = s[0] * cr + y1 * sr, y2 = -s[0] * sr + y1 * cr;
  return [Math.atan2(x2, z1), y2];
}
const oval = (lon, lat, L0, l0, a, b) => { const u = (lon - L0) / a, v = (lat - l0) / b; return u * u + v * v; };
/* 구: 음영 + 표면 무늬(surf가 밝기 변화나 다른 색 단을 돌려준다) + 1px 림 라이트 + 그늘 끝 반사광 한 줄.
   star: 스스로 빛나는 별(가운데가 밝고 가장자리가 짙다) */
function globe(S, cx, cy, rad, ramp, surf, o = {}){
  cx = Math.round(cx); cy = Math.round(cy);
  const amb = o.amb || 0, rim = rad >= 6 && !o.noRim, r2 = rad * rad, star = !!o.star;
  box(S, cx, cy, rad + 1, (dx, dy, x, y) => {
    const s = sph(dx, dy, rad); if (!s) return 0;
    const lam = s[3], wgt = star ? 1 : 0.35 + 0.65 * lam;
    let v = star ? 0.08 + 0.4 * s[2] + 0.38 * lam : amb + (1 - amb) * lam, r = ramp;
    if (surf){ const q = surf(s, x, y); if (typeof q === 'number') v += q * wgt; else if (q){ if (q.c) return q.c; if (q.r) r = q.r; v += (q.v || 0) * wgt; } }
    if (rim && edge(dx, dy, r2)){
      const top = r.length - 1;
      if (lam > 0.36) return r[top]; if (lam > 0.2) return r[top - 1];
      if (!star && lam < 0.02 && s[0] + s[1] > 0.45) return r[1];
    }
    return toneG(r, v, x, y);
  });
}
/* 1px 타원 선. gap: 점선 간격, hide(x,y,front): 가릴 자리 */
function ring(S, cx, cy, ra, rb, rot, col, o = {}){
  const n = Math.ceil((ra + rb) * 5), cr = Math.cos(rot), sr = Math.sin(rot); let lx = -9, ly = -9, cnt = 0;
  for (let k = 0; k < n; k++){
    const a = k / n * TAU + (o.phase || 0), ex = Math.cos(a) * ra, ey = Math.sin(a) * rb;
    const x = Math.floor(cx + ex * cr - ey * sr), y = Math.floor(cy + ex * sr + ey * cr);
    if (x === lx && y === ly) continue; lx = x; ly = y; cnt++;
    if (o.gap && cnt % o.gap) continue;
    if (o.hide && o.hide(x + 0.5, y + 0.5, Math.sin(a) > 0)) continue;
    put(S, x, y, typeof col === 'function' ? col(a, cnt) : col);
  }
}
const plus = (S, x, y, core, arm, n = 1, tip) => { put(S, x, y, core); for (let k = 1; k <= n; k++){ const c = k === n && tip && n > 1 ? tip : arm; put(S, x + k, y, c); put(S, x - k, y, c); put(S, x, y + k, c); put(S, x, y - k, c); } };
/* 띠 구름: 위도마다 계단식 밝기, 경계는 물결치고 띠 안에는 가는 구름 줄이 흐른다. 띠마다 흐르는 빠르기가 조금 다르다 */
const BANDS = [0.03, -0.17, 0.11, -0.05, 0.17, -0.21, 0.07, -0.12, 0.13, -0.03, 0.09, -0.15];
function gas(s, t, o){
  const g = geo(s, o.tilt, o.roll || 0), w = fbm(g[0] * 1.5 + t * o.speed + o.seed, g[1] * 2.6 + o.seed) - 0.5;
  const lat = g[1] + w * (o.wob || 0.15), f = (lat + 1.1) * o.n / 2.2, i = Math.floor(f);
  let q = BANDS[((i % 12) + 12) % 12];
  if (o.fine){ const lon = g[0] + t * o.speed * (1.4 + hsh(i, 2.7)), st = fbm(lon * 2.4 + i * 7.3 + o.seed, lat * o.n * 1.5) - 0.5; if (st > 0.13) q += 0.08; else if (st < -0.15) q -= 0.08; }
  return { lon: g[0], lat, q, i };
}

const R = {};

/* 녹색 별 (WD J1330+6435) — 작고 단단한 연두 백색왜성, 십자 광채, 점선 암석 고리 */
const GS = C(['#0f4a44','#2a8050','#78c05a','#c8f07e','#f0ffc8','#ffffff']);
const GS_H = C(['#0d2e30','#1a5044']), GS_D = C(['#4f6f68','#b8c8a0']);
R['green-star'] = (S, cx, cy, r, t) => {
  cx = Math.round(cx); cy = Math.round(cy);
  const br = Math.max(2.5, r * 0.32), hr = r * 0.7, pulse = 0.9 + 0.1 * Math.sin(t * 2.2), small = r < 14;
  box(S, cx, cy, r, (dx, dy, x, y) => { // 흐린 헤일로: 두 단, 성긴 디더링
    const d = Math.hypot(dx, dy); if (d < br || d > hr) return 0;
    const k = (1 - (d - br) / (hr - br)) * pulse;
    return k * k * 0.8 > bay(x, y) ? GS_H[k > 0.6 ? 1 : 0] : 0;
  });
  const L = r * 0.97 * pulse; // 십자 광채: 밝음 → 어두움 → 점선
  for (let i = Math.ceil(br); i < L; i++){
    const k = (i - br) / (L - br), c = k < 0.25 ? GS[4] : k < 0.5 ? GS[3] : k < 0.75 ? GS[2] : GS[1]; if (k > 0.8 && i % 2) continue;
    put(S, cx + i, cy, c); put(S, cx - i - 1, cy, c); if (i < br + (L - br) * 0.74){ put(S, cx, cy + i, c); put(S, cx, cy - i - 1, c); }
  }
  if (!small){ const D = br * 0.72 + r * 0.16 * pulse; for (let i = Math.ceil(br * 0.72); i < D; i++){ if (i % 2) continue; const c = GS[i < D - 3 ? 2 : 1]; put(S, cx + i, cy + i, c); put(S, cx - i - 1, cy + i, c); put(S, cx + i, cy - i - 1, c); put(S, cx - i - 1, cy - i - 1, c); } } // 짧은 대각 광채
  const rot = -0.22, hide = (x, y, front) => !front && Math.hypot(x - cx, y - cy) < br + 1;
  if (!small) ring(S, cx, cy, r * 0.62, r * 0.17, rot, GS_D[0], { gap: 2, hide, phase: t * 0.04 });
  globe(S, cx, cy, br, GS, s => { const n = fbm(s[0] * 4.2 + 3 + t * 0.12, s[1] * 4.2 + 8); return n > 0.62 ? 0.1 : n < 0.36 ? -0.12 : 0; }, { star: 1 });
  if (!small) for (let i = 0; i < 6; i++){ // 고리를 따라 도는 암석 부스러기
    const a = i * 1.05 + hsh(i, 3) + t * 0.3, ex = Math.cos(a) * r * 0.62, ey = Math.sin(a) * r * 0.17, x = cx + ex * Math.cos(rot) - ey * Math.sin(rot), y = cy + ex * Math.sin(rot) + ey * Math.cos(rot);
    if (!hide(x, y, Math.sin(a) > 0)) put(S, x, y, GS_D[1]);
  }
};

/* 소금 구름 (GJ 504 b) — 분홍 띠 구름 거대 행성, 흰 소금 폭풍, 소금 결정 반짝이 */
const SC = C(['#241238','#4a1f5a','#84407e','#bd689c','#e896be','#f9c6dc','#fff2f8']);
const SC_X = C(['#e896be','#fff2f8']);
R['salt-clouds'] = (S, cx, cy, r, t) => {
  const br = r * 0.8, big = br > 14, o = { tilt: 0.34, roll: 0.2, n: br < 12 ? 5 : br < 30 ? 8 : 11, speed: 0.1, seed: 3, fine: br > 12 };
  globe(S, cx, cy, br, SC, s => {
    const b = gas(s, t, o); let q = b.q;
    if (big){
      const e = oval(b.lon, b.lat, 0.5, 0.36, 0.34, 0.1); if (e < 0.5) q = 0.3; else if (e < 1) q = 0.16; else if (e < 1.7) q = -0.16; // 흰 소금 폭풍과 어두운 테
      const e2 = oval(b.lon, b.lat, -0.75, -0.3, 0.16, 0.055); if (e2 < 1) q = 0.2;
    }
    if (b.lat < -0.84) q = 0.1; else if (b.lat > 0.86) q = -0.12; // 극 뚜껑
    return q;
  });
  for (let i = 0; i < 4; i++){
    const a = [-2.5, -0.5, 1.1, 2.4][i], d = br + r * (0.09 + 0.03 * (i % 3)), w = Math.sin(t * 1.6 + i * 2.1);
    if (w > 0.1 && (i < 3 || r > 30)) plus(S, cx + Math.cos(a) * d, cy + Math.sin(a) * d, SC_X[1], SC_X[0], w > 0.7 && r > 16 ? 2 : r > 9 ? 1 : 0, SC[3]);
  }
};

/* 모래 하늘 (WASP-107 b) — 부푼 주황 몸, 얇은 푸른 대기, 기울어진 모래 고리(1px 선) */
const SD = C(['#34143e','#6e2440','#b0452a','#de7636','#ffa552','#ffd36e','#fff4c8']);
const SD_A = C(['#2a3478','#6f8fd8']);
const SD_R = C(['#8a4a1c','#c98a2e','#ffd36e','#fff4c8']);
R['sand-cycle'] = (S, cx, cy, r, t) => {
  cx = Math.round(cx); cy = Math.round(cy);
  const small = r < 14, br = r * (small ? 0.56 : 0.5), ab = br + Math.max(1.5, br * 0.14), rot = -0.3, k = 0.27, cr = Math.cos(rot), sr = Math.sin(rot);
  box(S, cx, cy, ab + 1, (dx, dy, x, y) => { // 대기: 빛 쪽은 한 줄 진하게, 바깥은 성긴 디더링
    const d = Math.hypot(dx, dy); if (d < br || d > ab) return 0;
    const q = (ab - d) / (ab - br), lit = (-dx * 0.56 - dy * 0.5) / d;
    if (q > 0.55) return lit > -0.1 ? SD_A[1] : SD_A[0];
    return q * (0.6 + 0.5 * lit) > bay(x, y) ? SD_A[0] : 0;
  });
  const o = { tilt: 0.3, roll: rot, n: br < 12 ? 5 : br < 26 ? 7 : 10, speed: 0.08, seed: 7, fine: br > 12 };
  globe(S, cx, cy, br, SD, (s, x, y) => {
    const b = gas(s, t, o); let q = b.q * 0.9;
    if (br > 14){ const e = oval(b.lon, b.lat, -0.45, -0.34, 0.26, 0.08); if (e < 1) q = 0.2; else if (e < 1.8) q = -0.14; }
    if (b.lat < -0.82) q = 0.12;
    if (!small){ const dx = x + 0.5 - cx, dy = y + 0.5 - cy, ex = dx * cr + dy * sr, ey = (-dx * sr + dy * cr) / k, e = Math.hypot(ex, ey) / r; if (ey > 0 && e > 0.58 && e < 0.7) q -= 0.26; } // 고리 그림자
    return q;
  });
  const hide = (x, y, front) => !front && Math.hypot(x - cx, y - cy) < ab;
  const glint = (a) => Math.cos(a - 2.5) > 0.93 ? SD_R[3] : SD_R[2];
  ring(S, cx, cy, r * 0.98, r * 0.98 * k, rot, small ? SD_R[2] : glint, { hide });
  if (!small){
    ring(S, cx, cy, r * 0.9, r * 0.9 * k, rot, SD_R[1], { hide, gap: 2, phase: t * 0.05 });
    ring(S, cx, cy, r * 0.81, r * 0.81 * k, rot, SD_R[1], { hide });
    ring(S, cx, cy, r * 0.73, r * 0.73 * k, rot, SD_R[0], { hide });
    const a = t * 0.25 + 0.6, ex = Math.cos(a) * r * 0.9, ey = Math.sin(a) * r * 0.9 * k, x = cx + ex * cr - ey * sr, y = cy + ex * sr + ey * cr; // 고리 속 모래 알갱이 하나
    if (!hide(x, y, Math.sin(a) > 0)) put(S, x, y, SD_R[3]);
  }
};

/* 먼지 나선 (Apep) — 바깥 날이 또렷한 호박색 껍질, 안쪽으로 흐려지는 먼지, 가운데 쌍성과 북쪽의 셋째 별 */
const AP = C(['#2c1438','#5c2242','#9a4426','#d9822e','#ffb35a','#ffe2b8']);
const AP_S = C(['#8fd0ff','#ffffff']);
R['apep'] = (S, cx, cy, r, t) => {
  cx = Math.round(cx); cy = Math.round(cy);
  const small = r < 14, turns = small ? 1.5 : r < 30 ? 2.2 : 2.6, shell = r / turns;
  box(S, cx, cy, r, (dx, dy, x, y) => {
    const d = Math.hypot(dx, dy) / r; if (d > 1 || d < 0.09) return 0;
    let ph = d * turns - Math.atan2(dy, dx) / TAU - t * 0.03; const turn = Math.floor(ph); ph -= turn;
    const n = fbm(x * 0.11 + 11, y * 0.11 + 5), px = (1 - ph) * shell;       // px: 껍질 바깥 날에서 안쪽으로 몇 픽셀
    let v = Math.pow(ph, 2.4) * (1.16 - d * 0.6) * (0.68 + 0.64 * n);
    if (d > 0.84) v *= (1 - d) / 0.16;
    if (px < 1.1 && v > 0.2) v += 0.22;                                        // 바깥 날: 1px 밝게
    else if (!small && px < shell * 0.46 && hsh(x * 1.3 + turn, y * 1.7) < 0.014 && v > 0.16) return AP[5]; // 먼지 속 반짝이
    if (v < 0.12) return 0;
    if (v < 0.22 && (v - 0.12) / 0.1 < bay(x, y)) return 0;
    return tone(AP, (v - 0.12) * 1.22, x, y, 0.13);
  });
  const a = t * 1.4, o = Math.max(1, r * 0.045);
  for (const k of [1, -1]) plus(S, cx + Math.cos(a) * o * k, cy + Math.sin(a) * o * 0.6 * k, k > 0 ? AP_S[1] : AP[5], AP[4], r > 30 ? 2 : r > 9 ? 1 : 0, AP[2]);
  if (!small) plus(S, cx + Math.round(r * 0.02), cy - Math.round(r * 0.13), AP_S[1], AP_S[0], r > 40 && Math.sin(t * 1.3) > 0 ? 1 : 0);
};

/* 두 얼굴의 별 (Janus) — 좌우로 천천히 흔들리며 두 면이 늘 함께 보이는 수소 면(하늘, 매끈)과 헬륨 면(분홍, 알갱이), 사이의 흰 이음선 */
const JH = C(['#16306a','#2466a0','#48a8d0','#7fd6f6','#b8f0ff','#f0fdff']);
const JE = C(['#421450','#84307a','#c85c9c','#ff9cd0','#ffc8e6','#fff0f8']);
const JG = C(['#16286a','#42185a']), JW = U('#ffffff');
R['janus'] = (S, cx, cy, r, t) => {
  cx = Math.round(cx); cy = Math.round(cy);
  const br = r * 0.62, hr = r * 0.94, sw = br < 10 ? 0.17 : br < 26 ? 0.085 : 0.05;
  box(S, cx, cy, r, (dx, dy, x, y) => { // 얇은 헤일로: 왼쪽은 푸르게, 오른쪽은 보랏빛으로
    const d = Math.hypot(dx, dy); if (d < br || d > hr) return 0;
    const k = 1 - (d - br) / (hr - br); return k * k * 0.6 > bay(x, y) ? JG[dx - dy * 0.35 < 0 ? 0 : 1] : 0;
  });
  globe(S, cx, cy, br, JH, s => {
    const g = geo(s, 0.18, 0.34), lon = g[0] + 0.55 * Math.sin(t * 0.35 + 2.6), f = Math.sin(lon);
    if (Math.abs(f) < sw) return { c: JW };
    if (f < 0){ const n = fbm(lon * 3.2 + 4, g[1] * 3.6 + 2); return { r: JH, v: n > 0.64 ? 0.09 : n < 0.34 ? -0.08 : 0 }; }   // 수소 면: 잔잔한 결
    const n = fbm(lon * 6.5 + 9, g[1] * 7 + 1); return { r: JE, v: n > 0.6 ? 0.2 : n < 0.42 ? -0.2 : 0 };                       // 헬륨 면: 끓는 알갱이
  }, { star: 1 });
};

/* 21분의 신호 (GPM J1839−10) — 백색왜성과 붉은 짝별, 퍼지는 전파 고리(1px), 점선 궤도 */
const LP_R = C(['#2c0e34','#641a40','#a62e36','#e2563a','#ff8e5c','#ffd2a8']);
const LP_W = C(['#7a5cd8','#c8b0ff','#ffffff']);
const LP_P = C(['#1c5a52','#2f9a70','#8dffb8']);
const LP_O = U('#3a2f7a');
R['long-pulse'] = (S, cx, cy, r, t) => {
  const a = t * 0.4, ox = r * 0.46, oy = r * 0.17;
  const wx = Math.round(cx + Math.cos(a) * ox), wy = Math.round(cy + Math.sin(a) * oy), mx = cx - Math.cos(a) * ox * 0.6, my = cy - Math.sin(a) * oy * 0.6;
  const mr = r * 0.3, P = 2.6, age = (t % P) / P, small = r < 14;
  if (!small) ring(S, cx, cy, ox, oy, 0, LP_O, { gap: 3 });
  const inR = (x, y) => Math.hypot(x - cx, y - cy) > r - 0.5;
  for (const k of small ? [age] : r > 40 ? [age, (age + 0.33) % 1, (age + 0.66) % 1] : [age, (age + 0.5) % 1]){ // 전파 고리: 멀어질수록 어둡고 성기게
    const rr = 2 + k * r * 1.15;
    ring(S, wx, wy, rr, rr * 0.86, 0, LP_P[k < 0.35 ? 2 : k < 0.7 ? 1 : 0], { gap: k < 0.35 ? 0 : k < 0.7 ? 2 : 3, hide: inR });
  }
  const drawM = () => globe(S, mx, my, mr, LP_R, s => { // 붉은 왜성: 어두운 흑점, 밝은 얼룩, 느린 자전
    const g = geo(s, 0.2, -0.2), n = fbm(g[0] * 2 + t * 0.12 + 2, g[1] * 2.6 + 5);
    return n < 0.36 ? -0.3 : n < 0.42 ? -0.12 : n > 0.66 ? 0.16 : 0;
  }, { amb: 0.1 });
  const drawW = () => {
    const flash = age < 0.18;
    if (flash && !small){ const n = Math.ceil(Math.hypot(mx - wx, my - wy)); for (let i = 0; i < n; i += 2) put(S, wx + (mx - wx) * i / n, wy + (my - wy) * i / n, LP_W[0]); }
    plus(S, wx, wy, LP_W[2], LP_W[1], small ? 1 : flash ? 3 : 2, LP_W[0]);
    if (!small){ put(S, wx + 1, wy + 1, LP_W[1]); put(S, wx - 1, wy - 1, LP_W[1]); put(S, wx + 1, wy - 1, LP_W[1]); put(S, wx - 1, wy + 1, LP_W[1]);
      if (r > 40){ put(S, wx + 2, wy + 2, LP_W[0]); put(S, wx - 2, wy - 2, LP_W[0]); put(S, wx + 2, wy - 2, LP_W[0]); put(S, wx - 2, wy + 2, LP_W[0]); } }
  };
  if (Math.sin(a) < 0){ drawW(); drawM(); } else { drawM(); drawW(); }
};

/* 철의 저녁 (WASP-76 b) — 별을 향한 주황 낮 면, 푸른 밤 면, 저녁 경계에 내리는 철 방울 */
const IR_D = C(['#5a1440','#a02a30','#de5428','#ff8c3a','#ffc474','#fff0d8']);
const IR_N = C(['#0a0b28','#131a4c','#22306e','#3c4c9a']);
const IR_DROP = C(['#6f80d0','#dfe6ff']);
R['iron-rain'] = (S, cx, cy, r, t) => {
  cx = Math.round(cx); cy = Math.round(cy);
  const br = r * 0.8, r2 = br * br, big = br > 12, o = { tilt: 0.26, roll: 0.12, n: br < 12 ? 4 : br < 30 ? 6 : 9, speed: 0.06, seed: 5, fine: big };
  box(S, cx, cy, br + 1, (dx, dy, x, y) => {
    const s = sph(dx, dy, br); if (!s) return 0;
    const sun = -s[0] * 0.9 - s[1] * 0.2 + s[2] * 0.3, e = br >= 6 && edge(dx, dy, r2), b = gas(s, t, o);
    if (sun > 0.05){ // 낮 면: 뜨거운 띠 구름, 별 바로 아래가 가장 밝다
      if (e) return IR_D[sun > 0.4 ? 5 : sun > 0.2 ? 4 : 2];
      return toneG(IR_D, 0.16 + 0.84 * Math.pow(sun, 0.85) + b.q * 0.55, x, y);
    }
    if (sun > -0.5 && br > 6){ // 저녁 경계: 철 방울이 세로로 떨어진다(머리는 밝고 꼬리는 어둡게)
      const col = Math.floor(dx), h = hsh(col, 3.1);
      if (h < 0.3 * (1 + sun * 1.6)){ const ph = (((Math.floor(dy) - Math.floor(t * 12) + Math.floor(hsh(col, 7.7) * 30)) % 9) + 9) % 9; if (ph === 2) return IR_DROP[1]; if (ph < 2 && big) return IR_DROP[0]; }
    }
    if (sun > -0.05) return (sun + 0.05) * 10 + b.q > bay(x, y) ? IR_D[1] : IR_D[0]; // 달아오른 경계선
    if (sun > -0.14 && (sun + 0.14) / 0.09 > bay(x, y)) return IR_D[0];
    if (e) return IR_N[s[0] + s[1] > 0.5 ? 2 : 1];
    return tone(IR_N, 0.1 + 0.62 * s[2] + 0.5 * sun + (big ? b.q * 0.9 : 0), x, y, 0.12);
  });
};

/* 레몬 세계 (PSR J2322−2650 b) — 펄서 쪽으로 늘어난 흑연빛 몸, 가는 노란 그을음 띠, 다이아몬드 반짝이, 빛줄기를 돌리는 펄서 */
const CW = C(['#14101f','#25223a','#3c3a58','#5c5a80','#8c8ab0','#c8c8e6']);
const CW_Y = C(['#4a4426','#8a7c2e','#d0bc40','#fff27a']);
const CW_P = C(['#8a8430','#fff27a','#ffffff']);
R['carbon-world'] = (S, cx, cy, r, t) => {
  cx = Math.round(cx); cy = Math.round(cy);
  const lx = cx - Math.round(r * 0.2), a = r * 0.66, b = r * 0.46, px = Math.round(cx + r * 0.8), py = cy - Math.round(r * 0.04), small = r < 14;
  const inside = (X, Y) => { const u = (X - lx) / a; if (Math.abs(u) >= 1) return false; return Math.abs((Y - cy) / b) < Math.pow(1 - u * u, 0.82); };
  box(S, cx, cy, r, (dx, dy, x, y) => {
    const X = x + 0.5, Y = y + 0.5; if (!inside(X, Y)) return 0;
    const u = (X - lx) / a, v = (Y - cy) / b, w = Math.pow(1 - u * u, 0.82);
    const nv = v / w, q = Math.sqrt(1 - u * u), nz = Math.sqrt(Math.max(0, 1 - nv * nv)) * q, ny = nv * q;
    const lam = Math.max(0, u * LX + ny * LY + nz * LZ), n = fbm(u * 2.2 + t * 0.05 + 2, nv * 4.6 + 6);
    if (!small && !(inside(X - 1, Y) && inside(X + 1, Y) && inside(X, Y - 1) && inside(X, Y + 1))){ // 1px 가장자리: 림 라이트 / 펄서 쪽 노란 반사
      if (lam > 0.34) return CW[5]; if (lam > 0.2) return CW[4];
      if (u > 0.82) return CW_Y[3]; if (u > 0.45) return CW_Y[2]; if (u > 0.1 && ny > 0) return CW[2];
    }
    const val = 0.04 + 0.94 * lam + Math.max(0, u - 0.4) * 0.22;
    const band = Math.sin(nv * (small ? 5 : 8.5) + n * 4.4 + u * 1.2);   // 그을음 띠: 가늘고 굽이친다
    if (band > (small ? 0.5 : 0.72)) return tone(CW_Y, val * 1.05 + (band - 0.72) * 1.2 + Math.max(0, u - 0.3) * 0.3, x, y, 0.14);
    if (!small && lam > 0.16 && hsh(Math.floor(dx) * 1.7 + 0.3, Math.floor(dy) * 2.3 + 0.9) < 0.011 && Math.sin(t * 2.4 + dx * 1.9 + dy) > -0.2) return CW[5]; // 다이아몬드 반짝이
    return toneG(CW, val + (n - 0.5) * 0.2 + (band < -0.6 ? -0.08 : 0), x, y);
  });
  const ang = t * 1.9, L = r * 0.3;
  if (!small) for (let i = 2; i < L; i++) for (const k of [1, -1]){ // 펄서 빛줄기: 멀수록 점선
    const bx = px + Math.cos(ang) * i * k, by = py + Math.sin(ang) * i * k * 0.5, f = i / L;
    if (Math.hypot(bx - cx, by - cy) < r && !inside(bx, by) && (f < 0.5 || i % 2 === 0)) put(S, bx, by, CW_P[f < 0.5 ? 1 : 0]);
  }
  plus(S, px, py, CW_P[2], CW_P[1], r > 9 ? 1 : 0);
};

const ORDER = ['green-star','salt-clouds','sand-cycle','apep','janus','long-pulse','iron-rain','carbon-world'];
const ACCENT = { 'green-star':'#c8eb85', 'salt-clouds':'#f8c8de', 'sand-cycle':'#ffd36e', 'apep':'#ffb35a', 'janus':'#9fe6ff', 'long-pulse':'#8dffb8', 'iron-rain':'#aebcff', 'carbon-world':'#fff27a' };
const draw = (S, id, cx, cy, r, t) => { const f = R[id]; if (f) f(S, cx, cy, r, t); };

/* 작은 썸네일: 평평한 밤 바탕 + 별 몇 점. CSS 크기는 --u 배수라 정수 배율이 유지된다 */
const TBG = U('#0a0720'), TST = C(['#3d2f8f','#8a7fd6']);
function thumb(cv, id, size = 26, t = 1.7){
  cv.width = cv.height = size; const S = surface(cv);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++){ let c = TBG; if (hsh(x + 3.1, y + 7.3) < 0.012) c = TST[hsh(y, x) > 0.6 ? 1 : 0]; S.buf[y * size + x] = c; }
  draw(S, id, size / 2, size / 2, size * 0.46, t); S.g.putImageData(S.img, 0, 0);
  cv.classList.add('px'); cv.style.width = cv.style.height = `calc(var(--u) * ${size})`;
}
window.CosmicPlanets = { ORDER, ACCENT, draw, surface, put, thumb, tone };
})();
