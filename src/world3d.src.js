/* COSMIC ATLAS 3D 픽셀 우주 — 홈의 무대.
   three.js로 그리지만 화면을 낮은 해상도(한 칸 = CSS 2~3px)로 렌더해서 정수 배율로 키운다. 안티앨리어싱 없음.
   행성은 planets.js의 2D 그림과 같은 색 램프를 쓰고, 음영은 색 단을 또렷이 나눈 뒤 경계에서만 베이어 디더링한다.
   빛은 늘 화면 왼쪽 위에서(2D 그림과 같은 규칙). 1px 림 라이트, 1px 고리·궤도·전파 선.
   빌드: npx esbuild src/world3d.src.js --bundle --minify --format=iife --outfile=world3d.js  (three r175, MIT)
   window.CosmicWorld = { init(canvas) → bool, ids, setMode, goTo, step, current, target, anchor, pick, on, setStill } */
import * as THREE from 'three';

THREE.ColorManagement.enabled = false;
const hx = h => new THREE.Vector3(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const ramp = (a, n = 8) => { const r = a.map(hx); while (r.length < n) r.push(r[r.length - 1].clone()); return r; };

/* ───────── 색 (planets.js · 예전 홈 하늘과 같은 값) ───────── */
const SKY = ['#07051a', '#0b0824', '#110c34', '#1a1046', '#281453', '#3d1b5c', '#5c2862', '#8a3f66', '#c06a6a'];
const SKY_AT = [0, .26, .46, .63, .77, .87, .935, .972, .995, 2];
const MILK = ['#2a2166', '#40358a', '#6a5fb8', '#6a3a7a', '#b9b0f0'];
const TINT = [['#2f2a66', '#7f78c0', '#cfcaf5', '#ffffff'], ['#4a3a52', '#a08a5a', '#ecd9a0', '#fff4c8'], ['#472c5e', '#9a5f96', '#e3a6cf', '#ffd9ec']];
const PAL = {
  GS: ['#0f4a44', '#2a8050', '#78c05a', '#c8f07e', '#f0ffc8', '#ffffff'], GS_H: ['#0d2e30', '#1a5044'], GS_D: ['#4f6f68', '#b8c8a0'],
  SC: ['#241238', '#4a1f5a', '#84407e', '#bd689c', '#e896be', '#f9c6dc', '#fff2f8'],
  SD: ['#34143e', '#6e2440', '#b0452a', '#de7636', '#ffa552', '#ffd36e', '#fff4c8'], SD_A: ['#2a3478', '#6f8fd8'], SD_R: ['#8a4a1c', '#c98a2e', '#ffd36e', '#fff4c8'],
  AP: ['#2c1438', '#5c2242', '#9a4426', '#d9822e', '#ffb35a', '#ffe2b8'], AP_S: ['#8fd0ff', '#ffffff'],
  JH: ['#16306a', '#2466a0', '#48a8d0', '#7fd6f6', '#b8f0ff', '#f0fdff'], JE: ['#421450', '#84307a', '#c85c9c', '#ff9cd0', '#ffc8e6', '#fff0f8'], JG: ['#16286a', '#42185a'],
  LP_R: ['#2c0e34', '#641a40', '#a62e36', '#e2563a', '#ff8e5c', '#ffd2a8'], LP_W: ['#7a5cd8', '#c8b0ff', '#ffffff'], LP_P: ['#1c5a52', '#2f9a70', '#8dffb8'], LP_O: '#3a2f7a',
  IR_D: ['#5a1440', '#a02a30', '#de5428', '#ff8c3a', '#ffc474', '#fff0d8'], IR_N: ['#0a0b28', '#131a4c', '#22306e', '#3c4c9a'], IR_DROP: ['#6f80d0', '#dfe6ff'],
  CW: ['#14101f', '#25223a', '#3c3a58', '#5c5a80', '#8c8ab0', '#c8c8e6'], CW_Y: ['#4a4426', '#8a7c2e', '#d0bc40', '#fff27a'], CW_P: ['#8a8430', '#fff27a', '#ffffff'],
  RIDGE: '#07051a', RIDGE_BACK: '#1f0f3c', RIDGE_RIM: '#2c1650', LAMP: ['#ffd36e', '#ff8a4c'], DUST: ['#3a2f7a', '#8a7fd6'],
};

/* ───────── GLSL 공통: 베이어 4×4, 값 노이즈, 색 램프 ───────── */
const COMMON = /* glsl */`
float b2(vec2 a){ a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
float bayer(vec2 a){ return b2(.5 * a) * .25 + b2(a); }
float h31(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float h11(float x){ return fract(sin(x * 127.1 + 311.7) * 43758.5453); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s / .9375; }
`;
const RAMPS = /* glsl */`
uniform vec3 uRamp[8]; uniform float uN; uniform vec3 uRamp2[8]; uniform float uN2;
vec3 rA(float i){ return uRamp[int(clamp(i, 0., uN - 1.))]; }
vec3 rB(float i){ return uRamp2[int(clamp(i, 0., uN2 - 1.))]; }
float tidx(float v, float n, float w){ float f = clamp(v, 0., 1.) * (n - 1.), i = floor(f), fr = f - i;
  if (fr > .5 + w) i += 1.; else if (fr > .5 - w && bayer(gl_FragCoord.xy) < (fr - .5 + w) / (2. * w)) i += 1.; return min(i, n - 1.); }
vec3 toneA(float v, float w){ return rA(tidx(v, uN, w)); }
vec3 toneB(float v, float w){ return rB(tidx(v, uN2, w)); }
vec3 toneGA(float v){ return toneA(v, v * (uN - 1.) < 2.4 ? .22 : .07); }
vec3 toneGB(float v){ return toneB(v, v * (uN2 - 1.) < 2.4 ? .22 : .07); }
`;

/* ───────── 행성 몸 셰이더 (종류별 표면) ───────── */
const GLOBE_VS = /* glsl */`
attribute vec3 aU;
varying vec3 vObj; varying vec3 vU; varying vec3 vNrmV; varying vec3 vPosV;
void main(){ vObj = position; vU = aU; vNrmV = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.); vPosV = mv.xyz; gl_Position = projectionMatrix * mv; }`;
const GLOBE_FS = /* glsl */`
${COMMON}${RAMPS}
varying vec3 vObj; varying vec3 vU; varying vec3 vNrmV; varying vec3 vPosV;
uniform float uT; uniform int uKind; uniform vec3 uL; uniform vec3 uSunV; uniform vec3 uLObj; uniform float uAmb;
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2;
const float BANDS[12] = float[12](.03, -.17, .11, -.05, .17, -.21, .07, -.12, .13, -.03, .09, -.15);
float oval(float lon, float lat, float L0, float l0, float a, float b){ float u = (lon - L0) / a, v = (lat - l0) / b; return u * u + v * v; }
// 띠 구름: 위도마다 계단식 밝기, 경계는 물결, 띠 안에는 가는 구름 줄
vec3 gas(vec3 p, float N, float wob, float seed, float speed){
  float w = fbm(p * vec3(1.6, 2.6, 1.6) + seed) - .5, lat = p.y + w * wob, f = (lat + 1.1) * N / 2.2, i = floor(f);
  float q = BANDS[int(mod(i, 12.))];
  float st = fbm(vec3(p.x * 2.4 + i * 7.3 + uT * speed, lat * N * 1.5, p.z * 2.4 + seed)) - .5;
  if (st > .13) q += .08; else if (st < -.15) q -= .08;
  return vec3(atan(p.x, p.z), lat, q);
}
void main(){
  vec3 n = normalize(vNrmV), vd = normalize(-vPosV);
  float nz = dot(n, vd), lam = max(0., dot(n, uL));
  bool edge = nz < fwidth(nz) * 1.25;               // 실루엣 1px
  vec3 p = normalize(vObj);
  float top = uN - 1.;
  bool star = uKind == 1 || uKind == 2;
  float v = star ? .08 + .4 * nz + .38 * lam : uAmb + (1. - uAmb) * lam, wgt = star ? 1. : .35 + .65 * lam, q = 0.;
  int R = 0;                                        // 0: 첫 램프, 1: 둘째 램프
  if (uKind == 0){                                  // 소금 구름: 흰 소금 폭풍과 어두운 테, 극 뚜껑
    vec3 g = gas(p, 11., .15, 3., .1); q = g.z;
    float e = oval(g.x, g.y, .5, .36, .34, .1); if (e < .5) q = .3; else if (e < 1.) q = .16; else if (e < 1.7) q = -.16;
    if (oval(g.x, g.y, -.75, -.3, .16, .055) < 1.) q = .2;
    if (g.y < -.84) q = .1; else if (g.y > .86) q = -.12;
  } else if (uKind == 6){                           // 모래 하늘: 폭풍 하나, 고리 그림자
    vec3 g = gas(p, 10., .15, 7., .08); q = g.z * .9;
    float e = oval(g.x, g.y, -.45, -.34, .26, .08); if (e < 1.) q = .2; else if (e < 1.8) q = -.14;
    if (g.y < -.82) q = .12;
    if (uLObj.y * p.y < 0.){ float s = -p.y / uLObj.y; vec3 h = p + uLObj * s; float rr = length(h.xz); // 해 쪽으로 가다 고리 면에 닿으면 그늘
      if (s > 0. && rr > 1.42 && rr < 1.98 && fract(rr * 6.) > .25) q -= .26; }
  } else if (uKind == 1){                           // 녹색 별: 끓는 얼룩
    float m = fbm(p * 4.2 + vec3(3., 8., uT * .12)); q = m > .62 ? .1 : m < .36 ? -.12 : 0.;
  } else if (uKind == 2){                           // 두 얼굴의 별: 수소 면 / 헬륨 면 / 흰 이음선
    vec3 s3 = vec3(n.x * .94 + n.y * .34, -n.x * .34 + n.y * .94, n.z); float lon = atan(s3.x, s3.z) + .55 * sin(uT * .35 + 2.6), f = sin(lon);
    if (abs(f) < fwidth(f) * 1.1){ gl_FragColor = vec4(1.); return; }
    if (f < 0.){ float m = fbm(p * 3.4 + 4.); q = m > .64 ? .09 : m < .34 ? -.08 : 0.; }
    else { R = 1; float m = fbm(p * 7. + 9.); q = m > .6 ? .2 : m < .42 ? -.2 : 0.; }
  } else if (uKind == 3){                           // 철의 저녁: 낮 면 · 저녁 경계의 철 방울 · 밤 면
    vec3 g = gas(p, 9., .15, 5., .06); float sun = dot(n, uSunV);
    if (sun > .05){ if (edge){ gl_FragColor = vec4(rA(sun > .4 ? 5. : sun > .2 ? 4. : 2.), 1.); return; }
      gl_FragColor = vec4(toneGA(.16 + .84 * pow(sun, .85) + g.z * .55), 1.); return; }
    if (sun > -.5){ float col = floor(gl_FragCoord.x), hh = h11(col * 3.1);
      if (hh < .3 * (1. + sun * 1.6)){ float ph = mod(floor(-gl_FragCoord.y) - floor(uT * 12.) + floor(h11(col * 7.7) * 30.), 9.);
        if (ph == 2.){ gl_FragColor = vec4(uC1, 1.); return; } if (ph < 2.){ gl_FragColor = vec4(uC0, 1.); return; } } }
    if (sun > -.05){ gl_FragColor = vec4((sun + .05) * 10. + g.z > bayer(gl_FragCoord.xy) ? rA(1.) : rA(0.), 1.); return; }
    if (sun > -.14 && (sun + .14) / .09 > bayer(gl_FragCoord.xy)){ gl_FragColor = vec4(rA(0.), 1.); return; }
    if (edge){ gl_FragColor = vec4(rB(n.x - n.y > .5 ? 2. : 1.), 1.); return; }
    gl_FragColor = vec4(toneB(.1 + .62 * nz + .5 * sun + g.z * .9, .12), 1.); return;
  } else if (uKind == 4){                           // 레몬 세계: 흑연빛 몸, 노란 그을음 띠, 다이아몬드 반짝이
    float u = vU.x, nv = vU.y / max(.05, sqrt(1. - u * u)), m = fbm(vec3(u * 2.2 + uT * .05 + 2., nv * 4.6 + 6., vU.z * 2.));
    if (edge){ vec3 c = lam > .34 ? rA(5.) : lam > .2 ? rA(4.) : u > .82 ? rB(3.) : u > .45 ? rB(2.) : (u > .1 && n.y < 0.) ? rA(2.) : vec3(-1.);
      if (c.x >= 0.){ gl_FragColor = vec4(c, 1.); return; } }
    float val = .04 + .94 * lam + max(0., u - .4) * .22, band = sin(nv * 8.5 + m * 4.4 + u * 1.2);
    if (band > .72){ gl_FragColor = vec4(toneB(val * 1.05 + (band - .72) * 1.2 + max(0., u - .3) * .3, .14), 1.); return; }
    if (lam > .16 && h31(floor(vU * 34.)) < .02 && sin(uT * 2.4 + vU.x * 19. + vU.y * 10.) > -.2){ gl_FragColor = vec4(rA(5.), 1.); return; }
    gl_FragColor = vec4(toneGA(val + (m - .5) * .2 + (band < -.6 ? -.08 : 0.)), 1.); return;
  } else if (uKind == 5){                           // 붉은 왜성: 흑점과 밝은 얼룩
    float m = fbm(p * vec3(2., 2.6, 2.) + vec3(uT * .12 + 2., 5., 0.)); q = m < .36 ? -.3 : m < .42 ? -.12 : m > .66 ? .16 : 0.;
  }
  v += q * wgt;
  float nn = R == 0 ? uN : uN2; top = nn - 1.;
  if (edge){
    if (lam > .36){ gl_FragColor = vec4(R == 0 ? rA(top) : rB(top), 1.); return; }
    if (lam > .2){ gl_FragColor = vec4(R == 0 ? rA(top - 1.) : rB(top - 1.), 1.); return; }
    if (!star && lam < .02 && n.x - n.y > .45){ gl_FragColor = vec4(rA(1.), 1.); return; }
  }
  gl_FragColor = vec4(R == 0 ? toneGA(v) : toneGB(v), 1.);
}`;

/* 헤일로·대기: 몸을 감싼 뒷면 구에서, 화면 위 중심까지의 거리로 두 단 디더 */
const SHELL_VS = /* glsl */`varying vec3 vPosV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vPosV = mv.xyz; gl_Position = projectionMatrix * mv; }`;
const SHELL_FS = /* glsl */`
${COMMON}
varying vec3 vPosV; uniform vec3 uCV; uniform float uR; uniform float uRa; uniform int uMode; uniform float uPulse; uniform vec3 uL;
uniform vec3 uC0; uniform vec3 uC1;
void main(){
  vec3 dir = normalize(vPosV); float tca = dot(uCV, dir); vec3 cp = dir * tca - uCV; float b = length(cp);
  if (b < uR) discard;
  float q = clamp((uRa - b) / (uRa - uR), 0., 1.); vec2 off = normalize(cp.xy); float by = bayer(gl_FragCoord.xy);
  if (uMode == 0){ float lit = dot(off, normalize(uL.xy));            // 모래 하늘의 얇은 푸른 대기
    if (q > .55){ gl_FragColor = vec4(lit > -.1 ? uC1 : uC0, 1.); return; }
    if (q * (.6 + .5 * lit) > by){ gl_FragColor = vec4(uC0, 1.); return; } discard; }
  if (uMode == 1){ float k = q * uPulse; if (k * k * .8 > by){ gl_FragColor = vec4(k > .6 ? uC1 : uC0, 1.); return; } discard; } // 녹색 별 헤일로
  if (q * q * .6 > by){ gl_FragColor = vec4(off.x + off.y * .35 < 0. ? uC0 : uC1, 1.); return; } discard;                         // 두 얼굴 별: 왼쪽 푸름, 오른쪽 보라
}`;

/* 점 스프라이트: 십자 별(core·arm·tip), 화면 칸에 맞춰 놓는다 */
const SPRITE_VS = /* glsl */`
attribute float aArm; attribute float aPhase; attribute float aKind;
uniform float uT; uniform float uPx; uniform vec2 uRes; uniform float uTw;
varying float vArm; varying float vSize; varying float vKind;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.); vec4 cp = projectionMatrix * mv;
  float arm = floor(aArm * uPx / max(.001, -mv.z) + .5);
  if (uTw > 0.){ float w = sin(uT * 1.6 + aPhase); if (w < .1) arm = -1.; else arm = min(arm, w > .7 ? 2. : 1.); }
  arm = clamp(arm, -1., 40.); vArm = arm; vKind = aKind;
  vec2 px = (cp.xy / cp.w * .5 + .5) * uRes; px = floor(px) + .5; cp.xy = ((px / uRes) * 2. - 1.) * cp.w; // 칸 가운데로
  gl_Position = cp; vSize = arm < 0. ? 0. : 2. * arm + 1.; gl_PointSize = vSize;
}`;
const SPRITE_FS = /* glsl */`
varying float vArm; varying float vSize; varying float vKind;
uniform vec3 uCore; uniform vec3 uArmC; uniform vec3 uTip; uniform vec3 uCore2; uniform int uMode; uniform float uBr;
void main(){
  if (vSize < .5) discard;
  ivec2 c = ivec2(floor(gl_PointCoord * vSize)) - int(vArm); int ax = abs(c.x), ay = abs(c.y);
  if (uMode == 1){                                   // 녹색 별 광채: 밝음 → 어두움 → 점선, 세로는 짧게, 짧은 대각 점선
    float L = vArm, br = uBr;
    if (ax == ay && ax > 0){ if (float(ax) > br * .72 + L * .16 || (ax & 1) == 1) discard; gl_FragColor = vec4(float(ax) < br * .72 + L * .16 - 3. ? uArmC : uTip, 1.); return; }
    if (ax != 0 && ay != 0) discard;
    float d = float(max(ax, ay)); if (d < br) discard; if (ay > 0 && d > br + (L - br) * .74) discard;
    float k = (d - br) / max(1., L - br); if (k > .8 && (int(d) & 1) == 1) discard;
    gl_FragColor = vec4(k < .25 ? uCore2 : k < .5 ? uCore : k < .75 ? uArmC : uTip, 1.); return;
  }
  if (ax != 0 && ay != 0) discard;
  int d = max(ax, ay), arm = int(vArm);
  vec3 core = vKind > .5 ? uCore2 : uCore;
  gl_FragColor = vec4(d == 0 ? core : (d == arm && arm > 1 ? uTip : uArmC), 1.);
}`;

/* 1px 선(고리·궤도·전파·빛줄기): 화면 칸 기준 점선, 각도에 따른 반짝임 */
const LINE_VS = /* glsl */`attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const LINE_FS = /* glsl */`
varying float vA; uniform vec3 uC0; uniform vec3 uC1; uniform float uGap; uniform int uMode; uniform float uPh;
void main(){
  vec2 f = floor(gl_FragCoord.xy);
  if (uGap > 0. && mod(f.x + f.y, uGap + 1.) > .5) discard;
  if (uMode == 1){ gl_FragColor = vec4(cos(vA - 2.5 + uPh) > .93 ? uC1 : uC0, 1.); return; }        // 모래 고리 반짝임
  if (uMode == 2){ if (vA > .5 && mod(f.x + f.y, 2.) > .5) discard; gl_FragColor = vec4(vA < .5 ? uC1 : uC0, 1.); return; } // 빛줄기: 멀수록 점선
  gl_FragColor = vec4(uC0, 1.);
}`;

/* 점 구름(먼지 나선·우주 먼지): 점마다 색 */
const DOTS_VS = /* glsl */`attribute vec3 aCol; varying vec3 vCol; uniform vec2 uRes;
void main(){ vCol = aCol; vec4 cp = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  vec2 px = floor((cp.xy / cp.w * .5 + .5) * uRes) + .5; cp.xy = ((px / uRes) * 2. - 1.) * cp.w; gl_Position = cp; gl_PointSize = 1.; }`;
const DOTS_FS = /* glsl */`varying vec3 vCol; void main(){ gl_FragColor = vec4(vCol, 1.); }`;

/* 하늘: 높이에 따른 띠(예전 홈의 SKY 램프와 문턱), 은하수, 은하수 속 점 */
const SKY_VS = /* glsl */`varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }`;
const SKY_FS = /* glsl */`
${COMMON}
varying vec3 vDir; uniform vec3 uSky[9]; uniform float uAt[10]; uniform vec3 uMilk[5]; uniform vec3 uMW; uniform float uCells; uniform vec3 uHome; uniform float uHor;
void main(){
  vec3 d = normalize(vDir); float e = sin(acos(clamp(dot(d, uHome), -1., 1.)) - uHor);
  float v = clamp(1. - abs(e + .015) / .62, 0., 1.);
  int k = 0; for (int j = 0; j < 9; j++){ if (v >= uAt[j + 1]) k = j + 1; } k = min(k, 8);
  float a0 = uAt[k], a1 = min(1., uAt[k + 1]), fr = (v - a0) / max(.0001, a1 - a0), w = .15; int i = k;
  float by = bayer(gl_FragCoord.xy);
  if (k < 8){ if (fr > 1. - w * .4) i++; else if (fr > 1. - w * 2. && by < (fr - (1. - w * 2.)) / (w * 1.6)) i++; }
  vec3 c = uSky[min(8, i)];
  float dm = abs(dot(d, uMW)) / .17, fade = clamp((e - .02) / .25, 0., 1.);
  if (dm < 2.2 && fade > 0.){
    float g = exp(-dm * dm) * fade, m = fbm(d * 7. + 3.), s = h31(floor(d * uCells) + .5);
    if (g * m > .4 && by < .07 && i < 8) c = uSky[i + 1];
    if (s < .03 * g * (.35 + m)) c = uMilk[s < .0012 ? 4 : s < .004 ? 3 : s < .012 ? 2 : s < .026 ? 1 : 0];
  }
  gl_FragColor = vec4(c, 1.);
}`;

/* 배경 별: 세 겹, 반짝임, 밝은 별은 십자 */
const STAR_VS = /* glsl */`
attribute float aLayer; attribute float aTint; attribute float aLum; attribute float aPh; attribute float aSp; attribute float aTw;
uniform float uT; uniform float uStill; uniform vec2 uRes;
varying float vV; varying float vArm; varying float vTint; varying float vSize;
void main(){
  vec4 cp = projectionMatrix * modelViewMatrix * vec4(position, 1.); cp.z = cp.w * .9999;
  vec2 px = floor((cp.xy / cp.w * .5 + .5) * uRes) + .5; cp.xy = ((px / uRes) * 2. - 1.) * cp.w; gl_Position = cp;
  float b = uStill > .5 ? .6 : .5 + .5 * sin(uT * 1.2 * aSp + aPh);
  float v = aLayer < .5 ? (aLum < .7 ? 0. : 1.) : aLayer < 1.5 ? (aLum < .5 ? 1. : 2.) : 3.;
  if (aTw > .5 && b < .35) v -= 1.; if (normalize(position).y < .08) v -= 1.;
  float arm = (aLayer > 1.5 && v >= 3. && b > .3) ? (b > .86 ? 2. : 1.) : 0.;
  vV = v; vArm = arm; vTint = aTint; vSize = v < 0. ? 0. : 2. * arm + 1.; gl_PointSize = vSize;
}`;
const STAR_FS = /* glsl */`
uniform vec3 uTint[12];
varying float vV; varying float vArm; varying float vTint; varying float vSize;
void main(){
  if (vSize < .5) discard;
  ivec2 c = ivec2(floor(gl_PointCoord * vSize)) - int(vArm); int ax = abs(c.x), ay = abs(c.y);
  if (ax != 0 && ay != 0) discard;
  int d = max(ax, ay), t = int(vTint) * 4;
  int v = d == 0 ? int(vV) : (d == 1 ? 2 : 1);
  gl_FragColor = vec4(uTint[t + clamp(v, 0, 3)], 1.);
}`;

/* 땅(관측 언덕)·관측자·망원경: 실루엣 두 단 + 지평선 쪽 1px 테 */
const GROUND_VS = /* glsl */`varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const GROUND_FS = /* glsl */`
${COMMON}
varying vec3 vW; varying vec3 vN; uniform vec3 uCam; uniform vec3 uNear; uniform vec3 uFar; uniform vec3 uRim; uniform float uD0; uniform float uD1; uniform float uRimAll;
void main(){
  float d = length(vW - uCam), k = clamp((d - uD0) / (uD1 - uD0), 0., 1.);
  vec3 c = k > bayer(gl_FragCoord.xy) ? uFar : uNear;
  vec3 vd = normalize(uCam - vW); float nz = dot(normalize(vN), vd);
  if (nz < fwidth(nz) * 1.2 && (vN.y > .2 || uRimAll > .5)) c = uRim;
  gl_FragColor = vec4(c, 1.);
}`;

/* ───────── 장면 ───────── */
const IDS = ['sand-cycle', 'green-star', 'apep', 'iron-rain', 'carbon-world', 'salt-clouds', 'janus', 'long-pulse'];
const SPOT = { // 자리, 화면에 담을 반지름(고리·헤일로 포함)
  'sand-cycle': [[-16, 12, -30], 4.2], 'green-star': [[13, 20, -58], 2.8], 'apep': [[-8, 29, -98], 8.5], 'iron-rain': [[25, 16, -126], 2.6],
  'carbon-world': [[-24, 26, -152], 2.9], 'salt-clouds': [[9, 42, -184], 3.8], 'janus': [[-15, 20, -214], 2.2], 'long-pulse': [[19, 32, -244], 2.8],
};
const L_VIEW = new THREE.Vector3(-.56, .5, .66).normalize(); // 화면 왼쪽 위 앞에서 오는 빛

let renderer, scene, camera, canvas, U = 3, CW = 1, CH = 1, pxPerUnit = 200, still = false, mode = 'title', clock = 0;
const mats = [];                    // 시간·화면 크기를 넘겨줄 재질
const tick = [];                    // 매 프레임 할 일
const worlds = [];                  // { id, pos, R, group, focus }
const listeners = { arrive: [], leave: [], move: [] };
const emit = (k, ...a) => listeners[k].forEach(f => { try { f(...a); } catch (e) { console.error(e); } });

function mat(vs, fs, uniforms, opts = {}){
  const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: Object.assign({ uT: { value: 0 }, uPx: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) }, uL: { value: L_VIEW } }, uniforms), ...opts });
  m.extensions = { derivatives: true }; mats.push(m); return m;
}
const rampU = (a, b) => ({ uRamp: { value: ramp(a) }, uN: { value: a.length }, uRamp2: { value: ramp(b || a) }, uN2: { value: (b || a).length } });
const v3 = h => ({ value: hx(h) });

function sphereGeo(seg = 48){ const g = new THREE.SphereGeometry(1, seg, Math.round(seg * .7)); g.setAttribute('aU', g.attributes.position.clone()); return g; }
function globe(kind, a, b, extra = {}){
  const m = mat(GLOBE_VS, GLOBE_FS, Object.assign(rampU(a, b), { uKind: { value: kind }, uSunV: { value: new THREE.Vector3(-1, 0, 0) }, uLObj: { value: new THREE.Vector3(0, 1, 0) }, uAmb: { value: 0 }, uC0: v3('#000000'), uC1: v3('#000000'), uC2: v3('#000000') }, extra));
  return m;
}
function shell(r, ra, modeN, c0, c1){
  const m = mat(SHELL_VS, SHELL_FS, { uCV: { value: new THREE.Vector3() }, uR: { value: r }, uRa: { value: ra }, uMode: { value: modeN }, uPulse: { value: 1 }, uC0: v3(c0), uC1: v3(c1) }, { side: THREE.BackSide });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(ra, 40, 28), m);
  mesh.onBeforeRender = () => { const w = new THREE.Vector3(); mesh.getWorldPosition(w); m.uniforms.uCV.value.copy(w.applyMatrix4(camera.matrixWorldInverse)); };
  return mesh;
}
function sprites(list, colors, mode = 0){ // list: [x,y,z,arm,phase,kind]
  const g = new THREE.BufferGeometry(), P = [], A = [], Ph = [], K = [];
  list.forEach(s => { P.push(s[0], s[1], s[2]); A.push(s[3]); Ph.push(s[4] || 0); K.push(s[5] || 0); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aArm', new THREE.Float32BufferAttribute(A, 1));
  g.setAttribute('aPhase', new THREE.Float32BufferAttribute(Ph, 1)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(K, 1));
  const m = mat(SPRITE_VS, SPRITE_FS, { uCore: v3(colors[0]), uArmC: v3(colors[1]), uTip: v3(colors[2] || colors[1]), uCore2: v3(colors[3] || colors[0]), uMode: { value: mode }, uTw: { value: 0 }, uBr: { value: 2 } });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts;
}
function loop(r1, r2, segs, c0, c1, gap = 0, modeN = 0, closed = true){
  const P = [], A = []; for (let i = 0; i < segs; i++){ const a = i / segs * Math.PI * 2; P.push(Math.cos(a) * r1, 0, Math.sin(a) * r2); A.push(a); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 1));
  const m = mat(LINE_VS, LINE_FS, { uC0: v3(c0), uC1: v3(c1 || c0), uGap: { value: gap }, uMode: { value: modeN }, uPh: { value: 0 } });
  return closed ? new THREE.LineLoop(g, m) : new THREE.Line(g, m);
}
function dots(P, C){
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 3));
  const p = new THREE.Points(g, mat(DOTS_VS, DOTS_FS, {})); p.frustumCulled = false; return p;
}
const rnd = (() => { let s = 20261215; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

/* ── 여덟 천체 ── */
const BUILD = {
  'sand-cycle'(G){ // 부푼 주황 몸, 얇은 푸른 대기, 기울어진 모래 고리(1px 선 넷 + 성긴 먼지)
    const body = new THREE.Mesh(sphereGeo(56), globe(6, PAL.SD)); body.scale.setScalar(2); G.add(body);
    G.add(shell(2, 2.34, 0, PAL.SD_A[0], PAL.SD_A[1]));
    const tilt = new THREE.Group(); tilt.rotation.set(.38, 0, -.3); G.add(tilt); tilt.add(body);
    const rings = new THREE.Group(); tilt.add(rings);
    const r0 = loop(3.92, 3.92, 320, PAL.SD_R[2], PAL.SD_R[3], 0, 1), r1 = loop(3.6, 3.6, 300, PAL.SD_R[1], null, 1), r2 = loop(3.24, 3.24, 280, PAL.SD_R[1]), r3 = loop(2.92, 2.92, 260, PAL.SD_R[0]);
    rings.add(r0, r1, r2, r3);
    const grains = sprites([[3.6, 0, 0, 0, 0], [-3.24, 0, .4, 0, 2]], [PAL.SD_R[3], PAL.SD_R[2]]); rings.add(grains);
    const lo = new THREE.Vector3();
    tick.push(t => { body.rotation.y = t * .05; rings.rotation.y = t * .02; r0.material.uniforms.uPh.value = -rings.rotation.y;
      body.updateMatrixWorld(); lo.copy(L_VIEW).transformDirection(camera.matrixWorld).transformDirection(new THREE.Matrix4().copy(body.matrixWorld).invert()); body.material.uniforms.uLObj.value.copy(lo); });
  },
  'green-star'(G){ // 작고 단단한 연두 백색왜성, 헤일로, 십자 광채, 점선 암석 고리
    const body = new THREE.Mesh(sphereGeo(40), globe(1, PAL.GS)); body.scale.setScalar(.72); G.add(body);
    const halo = shell(.72, 1.75, 1, PAL.GS_H[0], PAL.GS_H[1]); G.add(halo);
    const burst = sprites([[0, 0, 0, 2.7, 0]], [PAL.GS[3], PAL.GS[2], PAL.GS[1], PAL.GS[4]], 1); G.add(burst);
    const ringG = new THREE.Group(); ringG.rotation.set(.32, 0, -.22); G.add(ringG);
    ringG.add(loop(1.85, 1.85, 200, PAL.GS_D[0], null, 1));
    const deb = []; for (let i = 0; i < 7; i++){ const a = i * 1.05 + rnd(); deb.push([Math.cos(a) * 1.85, 0, Math.sin(a) * 1.85, 0, 0]); }
    const debris = sprites(deb, [PAL.GS_D[1], PAL.GS_D[1]]); ringG.add(debris);
    tick.push(t => { const pulse = .9 + .1 * Math.sin(t * 2.2); body.rotation.y = t * .1; halo.material.uniforms.uPulse.value = pulse;
      burst.geometry.attributes.aArm.array[0] = 2.7 * pulse; burst.geometry.attributes.aArm.needsUpdate = true;
      burst.material.uniforms.uBr.value = Math.max(2, .72 * pxPerUnit / Math.max(.1, camera.position.distanceTo(G.position)));
      ringG.rotation.y = t * .3; });
  },
  'apep'(G){ // 호박색 먼지 나선 (점 3만 개), 가운데 쌍성과 북쪽의 셋째 별
    const P = [], C = [], AP = PAL.AP.map(hx), turns = 2.6, R = 8;
    const toneIdx = (v, s) => { const f = Math.max(0, Math.min(1, v)) * 5; let i = Math.floor(f); const fr = f - i; if (fr > .63 || (fr > .37 && s < (fr - .37) / .26)) i++; return Math.min(5, i); };
    let n = 0;
    while (n < 30000){
      const d = .09 + .91 * Math.sqrt(rnd()), th = rnd() * Math.PI * 2;
      let ph = d * turns - th / (Math.PI * 2); const turn = Math.floor(ph); ph -= turn;
      const px = (1 - ph) * (R / turns);
      let v = Math.pow(ph, 2.4) * (1.16 - d * .6) * (.68 + .64 * rnd());
      if (d > .84) v *= (1 - d) / .16; if (px < .12 && v > .2) v += .22;
      if (v < .12 || rnd() > Math.min(1, v * 1.6)) continue;
      const y = (rnd() - .5) * .5 * (1 - d) * (1 + (1 - ph));
      P.push(Math.cos(th) * d * R, y, Math.sin(th) * d * R);
      const c = AP[toneIdx((v - .12) * 1.22, rnd())]; C.push(c.x, c.y, c.z); n++;
    }
    for (let i = 0; i < 260; i++){ const d = .2 + .7 * rnd(), th = rnd() * 6.283; P.push(Math.cos(th) * d * R, (rnd() - .5) * .2, Math.sin(th) * d * R); C.push(AP[5].x, AP[5].y, AP[5].z); } // 먼지 속 반짝이
    const disk = new THREE.Group(); G.add(disk); { const to = new THREE.Vector3(1, .25, .6).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to); disk.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), .5)); }
    const cloud = dots(P, C); disk.add(cloud);
    const pair = sprites([[.36, 0, 0, .18, 0, 1], [-.36, 0, 0, .18, 0, 0]], [PAL.AP[5], PAL.AP[4], PAL.AP[2], PAL.AP_S[1]]); disk.add(pair);
    const third = sprites([[.15, .2, -1.05, .06, 0]], [PAL.AP_S[1], PAL.AP_S[0]]); disk.add(third);
    tick.push(t => { cloud.rotation.y = -t * .035; pair.rotation.y = t * 1.4; });
  },
  'iron-rain'(G){ // 별을 향한 주황 낮 면, 푸른 밤 면, 저녁 경계에 내리는 철 방울
    const m = globe(3, PAL.IR_D, PAL.IR_N, { uC0: v3(PAL.IR_DROP[0]), uC1: v3(PAL.IR_DROP[1]) });
    const body = new THREE.Mesh(sphereGeo(56), m); body.scale.setScalar(2.35); body.rotation.set(.26, 0, .12); G.add(body);
    m.uniforms.uSunV.value.set(-.9, .2, .3).normalize();
    tick.push(t => { body.rotation.y = t * .03; });
  },
  'carbon-world'(G){ // 펄서 쪽으로 늘어난 흑연빛 레몬, 노란 그을음 띠, 다이아몬드 반짝이, 빛줄기를 돌리는 펄서
    const geo = sphereGeo(64), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++){ const x = p.getX(i), k = Math.pow(Math.max(0, 1 - x * x), .32); p.setXYZ(i, x * 2.3 * (x > 0 ? 1.12 : 1), p.getY(i) * 1.6 * k, p.getZ(i) * 1.6 * k); }
    geo.computeVertexNormals();
    const body = new THREE.Mesh(geo, globe(4, PAL.CW, PAL.CW_Y)); G.add(body);
    const pulsar = new THREE.Group(); pulsar.position.set(3.55, -.1, 0); G.add(pulsar);
    pulsar.add(sprites([[0, 0, 0, .12, 0]], [PAL.CW_P[2], PAL.CW_P[1]]));
    const beamG = new THREE.BufferGeometry(), BP = [], BA = [];
    for (const k of [1, -1]){ BP.push(.25 * k, 0, 0, 1.3 * k, 0, 0); BA.push(0, 1); }
    beamG.setAttribute('position', new THREE.Float32BufferAttribute(BP, 3)); beamG.setAttribute('aA', new THREE.Float32BufferAttribute(BA, 1));
    const beams = new THREE.LineSegments(beamG, mat(LINE_VS, LINE_FS, { uC0: v3(PAL.CW_P[0]), uC1: v3(PAL.CW_P[1]), uGap: { value: 0 }, uMode: { value: 2 }, uPh: { value: 0 } }));
    pulsar.add(beams); body.rotation.set(0, .5, 0);
    tick.push(t => { beams.rotation.set(.4, 0, t * 1.9); body.rotation.x = Math.sin(t * .05) * .1; });
  },
  'salt-clouds'(G){ // 분홍 띠 구름 거대 행성, 흰 소금 폭풍, 소금 결정 반짝이
    const body = new THREE.Mesh(sphereGeo(60), globe(0, PAL.SC)); body.scale.setScalar(3.05); body.rotation.set(.34, 0, .2); G.add(body);
    const salt = []; [-2.5, -.5, 1.1, 2.4, -1.6, .3].forEach((a, i) => { const d = 3.4 + .3 * (i % 3); salt.push([Math.cos(a) * d, Math.sin(a) * d, (i % 2 ? 1 : -1) * .6, .2, i * 2.1]); });
    const sp = sprites(salt, [PAL.SC[6], PAL.SC[4], PAL.SC[3]]); sp.material.uniforms.uTw.value = 1; G.add(sp);
    tick.push(t => { body.rotation.y = t * .04; });
  },
  'janus'(G){ // 두 얼굴의 별: 수소 면(하늘)과 헬륨 면(분홍), 흰 이음선
    const body = new THREE.Mesh(sphereGeo(48), globe(2, PAL.JH, PAL.JE)); body.scale.setScalar(1.35); body.rotation.set(.18, 0, .34); G.add(body);
    G.add(shell(1.35, 2.05, 2, PAL.JG[0], PAL.JG[1]));
  },
  'long-pulse'(G){ // 붉은 왜성 + 백색왜성, 점선 궤도, 21분마다 퍼지는 전파 고리
    const orbit = new THREE.Group(); orbit.rotation.set(.35, 0, .05); G.add(orbit);
    orbit.add(loop(1.75, 1.75, 180, PAL.LP_O, null, 2));
    const m = new THREE.Mesh(sphereGeo(40), globe(5, PAL.LP_R, null, { uAmb: { value: .1 } })); m.scale.setScalar(.86); orbit.add(m);
    const w = sprites([[0, 0, 0, .14, 0]], [PAL.LP_W[2], PAL.LP_W[1], PAL.LP_W[0]]); orbit.add(w);
    const bb = new THREE.Group(); G.add(bb); const rings = [0, 1, 2].map(() => { const r = loop(1, 1, 120, PAL.LP_P[2]); bb.add(r); return r; });
    const flashG = new THREE.BufferGeometry(); flashG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3)); flashG.setAttribute('aA', new THREE.Float32BufferAttribute([0, 0], 1));
    const flash = new THREE.LineSegments(flashG, mat(LINE_VS, LINE_FS, { uC0: v3(PAL.LP_W[0]), uC1: v3(PAL.LP_W[0]), uGap: { value: 1 }, uMode: { value: 0 }, uPh: { value: 0 } })); orbit.add(flash);
    const tmp = new THREE.Vector3();
    tick.push(t => {
      const a = t * .4, P = 2.6, age = (t % P) / P;
      w.position.set(Math.cos(a) * 1.75, 0, Math.sin(a) * 1.75); m.position.set(-Math.cos(a) * 1.05, 0, -Math.sin(a) * 1.05); m.rotation.y = t * .1;
      w.geometry.attributes.aArm.array[0] = age < .18 ? .22 : .14; w.geometry.attributes.aArm.needsUpdate = true;
      orbit.updateMatrixWorld(); tmp.copy(w.position).applyMatrix4(orbit.matrix); bb.position.copy(tmp); bb.quaternion.copy(camera.quaternion);
      rings.forEach((r, i) => { const k = (age + i / 3) % 1, rr = .15 + k * 3.1; r.scale.set(rr, 1, rr * .86); r.rotation.x = Math.PI / 2;
        r.material.uniforms.uC0.value.copy(hx(PAL.LP_P[k < .35 ? 2 : k < .7 ? 1 : 0])); r.material.uniforms.uGap.value = k < .35 ? 0 : k < .7 ? 1 : 2; });
      const fp = flash.geometry.attributes.position.array; fp[0] = w.position.x; fp[1] = 0; fp[2] = w.position.z;
      fp[3] = age < .18 ? m.position.x : w.position.x; fp[5] = age < .18 ? m.position.z : w.position.z; flash.geometry.attributes.position.needsUpdate = true;
    });
  },
};

/* ── 관측 언덕: 어두운 작은 행성 위의 언덕, 관측자와 망원경, 등불 ── */
let ground, observer, GROUND_Y = 0, CAM_Y = 2; const HOME_R = 170;
function buildHome(PX){
  const R = HOME_R, geo = new THREE.IcosahedronGeometry(R, 52), p = geo.attributes.position, v = new THREE.Vector3();
  const nz = (x, y) => (PX ? PX.fbm(x, y) : .5);
  for (let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i); const n = v.clone().normalize(), x = n.x * R, z = n.z * R;
    let h = (nz(x * .03 + 4, z * .03 + 9) - .5) * 9 + (nz(x * .1 + 1, z * .1 + 3) - .5) * 2.6;
    const far = Math.hypot(x, z - 6); h += Math.max(0, Math.min(1, (far - 18) / 40)) * 4 * nz(x * .05, z * .05 + 7); // 멀리 뒤쪽 능선이 조금 높다
    v.copy(n).multiplyScalar(R + h); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals();
  const gm = mat(GROUND_VS, GROUND_FS, { uCam: { value: new THREE.Vector3() }, uNear: v3(PAL.RIDGE), uFar: v3(PAL.RIDGE_BACK), uRim: v3(PAL.RIDGE_RIM), uD0: { value: 16 }, uD1: { value: 46 }, uRimAll: { value: 0 } });
  ground = new THREE.Mesh(geo, gm); ground.position.set(0, -R, 0); scene.add(ground);
  const rc = new THREE.Raycaster(new THREE.Vector3(-1.4, 50, 6), new THREE.Vector3(0, -1, 0)); ground.updateMatrixWorld();
  const hit = rc.intersectObject(ground)[0]; GROUND_Y = hit ? hit.point.y : 0;
  rc.set(new THREE.Vector3(1.2, 50, 14.5), new THREE.Vector3(0, -1, 0)); const h2 = rc.intersectObject(ground)[0]; CAM_Y = Math.max(GROUND_Y + 1.05, (h2 ? h2.point.y : 0) + .7);
  // 관측자와 망원경: 예전 홈의 실루엣 스프라이트를 입체로
  const sil = mat(GROUND_VS, GROUND_FS, { uCam: { value: new THREE.Vector3() }, uNear: v3(PAL.RIDGE), uFar: v3(PAL.RIDGE), uRim: v3('#3d1b5c'), uD0: { value: 99 }, uD1: { value: 100 }, uRimAll: { value: 1 } });
  observer = new THREE.Group(); observer.position.set(-1.4, GROUND_Y, 6); scene.add(observer);
  const add = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(g, sil); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); observer.add(m); return m; };
  add(new THREE.CapsuleGeometry(.2, .55, 3, 8), 0, .62, 0);            // 몸
  add(new THREE.SphereGeometry(.17, 10, 8), 0, 1.16, 0);               // 머리
  add(new THREE.CylinderGeometry(.06, .06, .5, 6), -.1, .22, 0);      // 다리
  add(new THREE.CylinderGeometry(.06, .06, .5, 6), .1, .22, 0);
  const scope = new THREE.Group(); scope.position.set(.55, 0, -.15); observer.add(scope);
  for (let k = 0; k < 3; k++){ const a = k * 2.094, l = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1.15, 4), sil); l.position.set(Math.cos(a) * .2, .52, Math.sin(a) * .2); l.rotation.set(Math.sin(a) * .35, 0, -Math.cos(a) * .35); scope.add(l); }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(.09, .13, 1.25, 8), sil); tube.position.set(.05, 1.25, -.25); tube.rotation.set(-.95, 0, -.25); scope.add(tube);
  tick.push(() => { gm.uniforms.uCam.value.copy(camera.position); sil.uniforms.uCam.value.copy(camera.position); });
  const lamp = sprites([[.95, .18, .25, .035, 0]], [PAL.LAMP[0], PAL.LAMP[1]]); observer.add(lamp);
  tick.push(t => { lamp.material.uniforms.uCore.value.copy(hx(!still && Math.floor(t / .42) % 5 === 0 ? PAL.LAMP[1] : PAL.LAMP[0])); });
}

/* ── 하늘과 별 ── */
let skyMesh, starPts;
function buildSky(){
  const sm = mat(SKY_VS, SKY_FS, { uSky: { value: SKY.map(hx) }, uAt: { value: SKY_AT }, uMilk: { value: MILK.map(hx) }, uMW: { value: new THREE.Vector3(.42, .62, .66).normalize() }, uCells: { value: 200 }, uHome: { value: new THREE.Vector3(0, -1, 0) }, uHor: { value: 1.5 } }, { side: THREE.BackSide, depthWrite: false });
  skyMesh = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), sm); skyMesh.renderOrder = -2; skyMesh.frustumCulled = false; scene.add(skyMesh);
  const N = [140, 70, 18], P = [], A = { l: [], t: [], m: [], p: [], s: [], w: [] };
  N.forEach((cnt, layer) => { for (let i = 0; i < cnt * 3; i++){ const u = rnd() * 2 - 1, th = rnd() * 6.283, r = Math.sqrt(1 - u * u), y = u * .9 + .1;
    if (y < -.15 && rnd() < .7) continue; P.push(Math.cos(th) * r * 480, y * 480, Math.sin(th) * r * 480);
    A.l.push(layer); A.t.push(i % 7 === 2 ? 1 : i % 9 === 4 ? 2 : 0); A.m.push(rnd()); A.p.push(rnd() * 6.28); A.s.push(.5 + rnd() * 1.4); A.w.push(layer > 0 && rnd() < .6 ? 1 : 0); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  [['aLayer', A.l], ['aTint', A.t], ['aLum', A.m], ['aPh', A.p], ['aSp', A.s], ['aTw', A.w]].forEach(([k, a]) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, 1)));
  const stm = mat(STAR_VS, STAR_FS, { uTint: { value: TINT.flat().map(hx) }, uStill: { value: 0 } }, { depthWrite: false });
  starPts = new THREE.Points(g, stm); starPts.frustumCulled = false; starPts.renderOrder = -1; scene.add(starPts);
}
function buildDust(){ // 길을 따라 떠 있는 먼지: 날아갈 때 시차로 속도가 느껴진다
  const P = [], C = [], c0 = hx(PAL.DUST[0]), c1 = hx(PAL.DUST[1]);
  for (let i = 0; i < 1500; i++){ const z = -12 - rnd() * 250, x = (rnd() - .5) * 90, y = 8 + rnd() * 48; P.push(x, y, z); const c = rnd() < .16 ? c1 : c0; C.push(c.x, c.y, c.z); }
  scene.add(dots(P, C));
}

/* ───────── 카메라: 정거장(타이틀 + 행성 여덟)과 그 사이의 비행 ───────── */
const stations = []; let curve, cur = -1, target = -1, vel = 0, arrived = -1, ox = 0, oy = 0, tw = null;
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const pointer = new THREE.Vector2(), look = new THREE.Vector2();
const narrow = () => innerWidth < 720;
function buildStations(){
  stations.length = 0;
  const title = { pos: new THREE.Vector3(1.2, CAM_Y, 14.5), look: new THREE.Vector3(2.4, CAM_Y + 15.5, -110), ox: 0, oy: 0 };
  stations.push(title);
  const K = narrow() ? 6.1 : 5.0;
  worlds.forEach(w => { const d = new THREE.Vector3(w.pos.x < 0 ? 1 : -1, .25, .6).normalize();
    stations.push({ pos: w.pos.clone().addScaledVector(d, w.R * K), look: w.pos.clone(), ox: narrow() ? 0 : .14, oy: narrow() ? .16 : 0 }); });
  curve = new THREE.CatmullRomCurve3(stations.map(s => s.pos), false, 'catmullrom', .5);
}
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tmpL = new THREE.Vector3();
function placeCamera(){
  const c = Math.max(-1, Math.min(worlds.length - 1, cur)), k = Math.min(stations.length - 2, Math.floor(c + 1)), s = c + 1 - k;
  const A = stations[k], B = stations[k + 1], w = sstep(.12, .82, s);
  camera.position.copy(curve.getPoint((c + 1) / (stations.length - 1)));
  tmpL.copy(A.look).lerp(B.look, w);
  camera.lookAt(tmpL);
  camera.rotateY(-look.x * .05); camera.rotateX(look.y * .035);   // 마우스로 살짝 둘러보기
  ox = A.ox + (B.ox - A.ox) * w; oy = A.oy + (B.oy - A.oy) * w;
  camera.setViewOffset(CW, CH, Math.round(ox * CW), Math.round(oy * CH), CW, CH);
}

/* ───────── 크기 ───────── */
function resize(){
  const PX = window.CosmicPixel; U = PX ? PX.unit() : (innerWidth <= 760 ? 2 : 3);
  CW = Math.ceil(innerWidth / U); CH = Math.ceil(innerHeight / U);
  renderer.setSize(CW, CH, false); canvas.style.width = CW * U + 'px'; canvas.style.height = CH * U + 'px';
  camera.fov = narrow() ? 60 : 50; camera.aspect = CW / CH; camera.updateProjectionMatrix();
  pxPerUnit = CH / (2 * Math.tan(camera.fov * Math.PI / 360));
  mats.forEach(m => { m.uniforms.uPx.value = pxPerUnit; m.uniforms.uRes.value.set(CW, CH); });
  skyMesh.material.uniforms.uCells.value = pxPerUnit;
  buildStations(); placeCamera();
}

/* ───────── 매 프레임 ───────── */
let last = 0, raf = 0, t0 = performance.now();
function frame(){
  raf = requestAnimationFrame(frame); const now = performance.now();
  if (document.hidden) return;
  const dt = Math.max(.001, Math.min(.05, (now - last) / 1000 || .016)), moving = !!tw;
  if (!moving && now - last < (still ? 250 : 1000 / 30)) return;
  last = now; clock = still ? 0 : (now - t0) / 1000;
  look.lerp(pointer, still ? 1 : .06);
  if (still || !tw){ cur = target; vel = 0; tw = null; }
  else { const q = Math.min(1, (now - tw.t0) / tw.dur), prev = cur; cur = tw.from + (tw.to - tw.from) * ease(q); vel = (cur - prev) / dt; if (q >= 1){ cur = tw.to; vel = 0; tw = null; } } // 천천히 출발해 순항하다 천천히 멈춘다
  const near = Math.round(cur);
  if (!tw && Math.abs(cur - target) < .001 && target >= 0){ if (arrived !== target){ arrived = target; emit('arrive', target); } }
  else if (arrived >= 0 && Math.abs(cur - arrived) > .02){ const a = arrived; arrived = -1; emit('leave', a); }
  placeCamera();
  skyMesh.position.copy(camera.position); starPts.position.copy(camera.position);
  { const hc = ground.position, dd = camera.position.distanceTo(hc), su = skyMesh.material.uniforms; su.uHome.value.copy(hc).sub(camera.position).normalize(); su.uHor.value = Math.asin(Math.min(1, (HOME_R + 3) / dd)); }
  mats.forEach(m => { m.uniforms.uT.value = clock; });
  starPts.material.uniforms.uStill.value = still ? 1 : 0;
  camera.updateMatrixWorld();
  tick.forEach(f => f(clock));
  renderer.render(scene, camera);
  emit('move', cur, near);
}

/* ───────── 바깥에 내놓는 것 ───────── */
const v = new THREE.Vector3();
const api = {
  ids: IDS, ok: false,
  init(cv){
    canvas = cv;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
    } catch (e) { return false; }
    if (!renderer.getContext()) return false;
    renderer.setPixelRatio(1); renderer.setClearColor(0x07051a, 1); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(50, 16 / 9, .1, 2000);
    buildSky(); buildHome(window.CosmicPixel); buildDust();
    IDS.forEach(id => { const [p, R] = SPOT[id], G = new THREE.Group(); G.position.set(...p); scene.add(G); BUILD[id](G); worlds.push({ id, pos: G.position, R, group: G }); });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); });
    addEventListener('resize', () => { clearTimeout(api._rs); api._rs = setTimeout(resize, 100); });
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') pointer.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)); });
    resize(); api.ok = true; raf = requestAnimationFrame(frame); return true;
  },
  setMode(m){ mode = m; if (m === 'title') api.goTo(-1); else if (target < 0) api.goTo(0); },
  goTo(i, instant){ const to = Math.max(-1, Math.min(IDS.length - 1, i)); if (to === target && (tw || cur === to)) return; target = to;
    if (instant || still){ cur = target; vel = 0; tw = null; return; }
    const span = Math.abs(to - cur); tw = { from: cur, to, t0: performance.now(), dur: 1000 * Math.min(4.6, 1.55 + .5 * Math.max(0, span - 1) + (cur < 0 || to < 0 ? .5 : 0)) }; },
  step(d){ api.goTo(Math.max(0, Math.min(IDS.length - 1, Math.round(target) + d))); },
  get current(){ return cur; }, get target(){ return target; }, get arrived(){ return arrived; },
  anchor(i){ // 행성 i의 화면 위치(CSS px)와 반지름
    const w = worlds[i]; if (!w || !camera) return null;
    v.copy(w.pos).applyMatrix4(camera.matrixWorldInverse); if (v.z > -.1) return null; const dist = -v.z;
    v.copy(w.pos).project(camera);
    const x = (v.x * .5 + .5) * CW * U, y = (-v.y * .5 + .5) * CH * U, r = w.R / dist * pxPerUnit * U * .82;
    return { x, y, r, dist };
  },
  pick(cx, cy){ let best = -1, bd = 1e9; worlds.forEach((w, i) => { const a = api.anchor(i); if (!a) return; const d = Math.hypot(a.x - cx, a.y - cy); if (d < Math.max(14, a.r) && a.dist < bd){ bd = a.dist; best = i; } }); return best; },
  on(k, f){ listeners[k].push(f); },
  setStill(s){ still = !!s; },
};
window.CosmicWorld = api;
