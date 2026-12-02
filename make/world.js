/* COSMIC ATLAS · 내 행성 만들기 — 계산과 행성 그림 (방명록 피드에서도 쓴다)
   window.CosmicWorld = { draw(canvas, w, sizePx, t), describe(w, lang), STARS, TWINS, starColor(T), skyColor(T), calc(w) }
   w = { s:'red'|'sun'|'blue', a:<AU 0.01~50>, at:0|1|2, nm:'<16자 이하>' }
   [계산] 평형 온도 · 케플러 3법칙 · 별의 겉보기 크기 · 흑체 색 · 생명가능지대(Kopparapu et al. 2013)
   [근사] 대기 온실 효과(회색 대기, 실제 행성 값으로 맞춤) · 반사율 · 표면 상태 문턱 · 조석 고정 시간(Gladman et al. 1996)
   출처와 손계산 검증은 research.md. 다른 스크립트 없이 혼자 돈다(pixel.js 없어도 됨). */
(function () {
  'use strict';
  var RSUN_AU = 0.00465047, TSUN = 5772;
  var STARS = {
    red:  { T: 3000, R: 0.3, M: 0.3, ko: '붉은 왜성', en: 'Red dwarf' },
    sun:  { T: 5800, R: 1.0, M: 1.0, ko: '태양 같은 별', en: 'Sun-like star' },
    blue: { T: 9500, R: 1.8, M: 2.0, ko: '푸른 흰 별', en: 'Blue-white star' }
  };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lum = function (st) { return st.R * st.R * Math.pow(st.T / TSUN, 4); };          // L/L☉ = R²(T/T☉)⁴

  /* ---------- 흑체 색: Planck × CIE 1931 → sRGB (green-star/engine.js 와 같은 모델) ---------- */
  var g2 = function (l, m, s1, s2) { var u = (l - m) / (l < m ? s1 : s2); return Math.exp(-0.5 * u * u); };
  var cmf = function (l) { return [
    1.056 * g2(l, 599.8, 37.9, 31.0) + 0.362 * g2(l, 442.0, 16.0, 26.7) - 0.065 * g2(l, 501.1, 20.4, 26.2),
    0.821 * g2(l, 568.8, 46.9, 40.5) + 0.286 * g2(l, 530.9, 16.3, 31.1),
    1.217 * g2(l, 437.0, 11.8, 36.0) + 0.681 * g2(l, 459.0, 26.0, 13.8)]; };
  var planck = function (l, T) { var lm = l * 1e-9; return 1 / (Math.pow(lm, 5) * (Math.exp(1.4388e-2 / (lm * T)) - 1)); };
  var LAM = []; for (var l0 = 380; l0 <= 780; l0 += 5) LAM.push(l0);
  var CMF = LAM.map(cmf);
  var gam = function (u) { return u <= 0.0031308 ? 12.92 * u : 1.055 * Math.pow(u, 1 / 2.4) - 0.055; };
  function spec2rgb(f) {          // f(λnm) → 가장 밝은 채널을 255로 맞춘 sRGB 와 밝기 Y
    var X = 0, Y = 0, Z = 0;
    LAM.forEach(function (l, i) { var v = f(l), c = CMF[i]; X += v * c[0]; Y += v * c[1]; Z += v * c[2]; });
    var R = 3.2406 * X - 1.5372 * Y - 0.4986 * Z, G = -0.9689 * X + 1.8758 * Y + 0.0415 * Z, B = 0.0557 * X - 0.2040 * Y + 1.0570 * Z;
    var mn = Math.min(R, G, B); if (mn < 0) { R -= mn; G -= mn; B -= mn; }
    var mx = Math.max(R, G, B) || 1;
    return { rgb: [R, G, B].map(function (v) { return Math.round(gam(v / mx) * 255); }), Y: Y };
  }
  var cacheC = {};
  function starColor(T) { var k = 's' + Math.round(T); return cacheC[k] || (cacheC[k] = spec2rgb(function (l) { return planck(l, T); }).rgb); }
  /* 맑은 하늘 빛: 별빛 × λ⁻⁴ (레일리 산란) */
  function skyColor(T) { var k = 'k' + Math.round(T); return cacheC[k] || (cacheC[k] = spec2rgb(function (l) { return planck(l, T) * Math.pow(550 / l, 4); }).rgb); }
  /* 같은 에너지를 받을 때 눈에 보이는 빛의 비율(태양 = 1): ∫B·ȳ / σT⁴ */
  function visFrac(T) {
    var k = 'v' + Math.round(T); if (cacheC[k]) return cacheC[k];
    var f = function (TT) { var y = 0; LAM.forEach(function (l, i) { y += planck(l, TT) * CMF[i][1]; }); return y / Math.pow(TT, 4); };
    return (cacheC[k] = f(T) / f(TSUN));
  }

  /* ---------- 생명가능지대: Kopparapu et al. 2013 (ApJ 765, 131) 표 3 — 폭주 온실 ~ 최대 온실 ---------- */
  var HZC = { rg: [1.0512, 1.3242e-4, 1.5418e-8, -7.9895e-12, -1.8328e-15], mg: [0.3438, 5.8942e-5, 1.6558e-9, -3.0045e-12, -5.2983e-16] };
  function seff(c, T) { var t = clamp(T, 2600, 7200) - 5780; return c[0] + c[1] * t + c[2] * t * t + c[3] * t * t * t + c[4] * t * t * t * t; }
  function hzOf(st) { var L = lum(st); return { sIn: seff(HZC.rg, st.T), sOut: seff(HZC.mg, st.T), inner: Math.sqrt(L / seff(HZC.rg, st.T)), outer: Math.sqrt(L / seff(HZC.mg, st.T)), extrap: st.T > 7200 || st.T < 2600 }; }

  /* ---------- [근사] 대기: 반사율 A 와 회색 대기 광학 두께 τ → Ts = Teq·(1 + ¾τ)^¼ ----------
     τ 와 A 는 받는 빛 S(지구=1)에 따라 실제 행성 값 사이를 로그로 잇는다.
     얇음: 지구(S=1, A=0.30, τ=0.84 → 15 °C) ~ 아주 차가운 곳(S≤0.01, τ=0.05: 수증기·CO₂ 가 얼어 빠짐)
     두꺼움: 금성(S≈1.9, A=0.75, τ=140 → 약 470 °C) ~ 타이탄(S≈0.011, A=0.27, τ=0.8 → 약 −180 °C) */
  var lerpLog = function (S, S0, S1, v0, v1, logv) { var f = clamp((Math.log(S) - Math.log(S0)) / (Math.log(S1) - Math.log(S0)), 0, 1); return logv ? Math.exp(Math.log(v0) + f * (Math.log(v1) - Math.log(v0))) : v0 + f * (v1 - v0); };
  function atmOf(at, S, st, hz) {
    if (at === 0) return { A: 0.12, tau: 0 };
    if (at === 1) {
      /* 얇은 대기 = 지구 같은 공기 + 탄산염-규산염 온도 조절(Walker et al. 1981): 빛이 약할수록 CO₂ 가 쌓여 τ 가 커진다.
         최대 온실선(hz.sOut) 밖에서는 CO₂ 가 얼어 대기에서 빠진다. 붉은 별빛은 레일리 산란이 약해 반사율이 낮다(Shields et al. 2013). */
      var A = st.T < 4000 ? 0.22 : st.T > 7000 ? 0.32 : 0.30, k = 1.4, tOut = 0.84 * Math.pow(1 / hz.sOut, k), tau;
      if (S >= 1) tau = 0.84; else if (S >= hz.sOut) tau = 0.84 * Math.pow(1 / S, k); else tau = Math.max(0.05, tOut * Math.pow(S / hz.sOut, 2.5));
      return { A: A, tau: tau };
    }
    var tau2 = S > 1.9 ? Math.max(0.3, 140 * Math.pow(1.9 / S, 0.8)) : lerpLog(S, 0.011, 1.9, 0.8, 140, true);   // 아주 뜨거우면 대기가 깎여 나간다[근사]
    return { A: lerpLog(S, 0.011, 1.9, 0.27, 0.75), tau: tau2 };
  }
  var teqOf = function (st, a, A) { return st.T * Math.sqrt(st.R * RSUN_AU / (2 * a)) * Math.pow(1 - A, 0.25); };
  var gh = function (tau) { return Math.pow(1 + 0.75 * tau, 0.25); };

  /* ---------- 계산 전체 ---------- */
  function norm(w) {
    w = w || {}; var s = STARS[w.s] ? w.s : 'sun', a = clamp(Number(w.a) || 1, 0.01, 50), at = [0, 1, 2].indexOf(Number(w.at)) >= 0 ? Number(w.at) : 1;
    return { s: s, a: a, at: at, nm: String(w.nm || '').slice(0, 16) };
  }
  function calc(w0) {
    var w = norm(w0), st = STARS[w.s], L = lum(st), S = L / (w.a * w.a), hz = hzOf(st), at = w.at;
    var m = atmOf(at, S, st, hz), A = m.A, teq = teqOf(st, w.a, A), ts = teq * gh(m.tau), state;
    var runaway = S > hz.sIn;                       // 폭주 온실선 안쪽: 바다가 끓어 날아간다
    function pick(T) {
      if (T >= 1300) return 'lava';                 // 현무암이 녹는 온도 근처(약 1,100~1,250 °C)
      if (T < 60) return 'frost';                   // 질소(63 K)·일산화탄소·메테인이 언다
      if (at === 0) return T < 150 ? 'ice' : 'rock'; // 진공에서는 물이 액체로 있을 수 없다. 150 K 위에서는 얼음도 승화
      if (T < 273) return 'ice';
      if (!runaway && T < (at === 2 ? 500 : 373)) return 'ocean';
      return 'rock';
    }
    state = pick(ts);
    if (state === 'ice' || state === 'frost') {     // 얼음-반사율 되먹임: 얼면 더 하얘져 더 차가워진다(눈덩이 지구)
      var A2 = at === 2 ? A : Math.max(A, at === 0 ? 0.5 : st.T < 4000 ? 0.4 : (state === 'frost' ? 0.65 : 0.6));   // 붉은 별빛은 얼음이 더 잘 흡수(Shields et al. 2013)
      if (A2 !== A) { A = A2; teq = teqOf(st, w.a, A); ts = teq * gh(m.tau); state = pick(ts); }
    }
    var Pd = 365.256 * Math.sqrt(Math.pow(w.a, 3) / st.M);                       // 케플러 3법칙(행성 질량 무시)
    var Rau = st.R * RSUN_AU, ang = w.a > Rau ? 2 * Math.asin(Rau / w.a) * 180 / Math.PI : 180, size = st.R / w.a;   // 지구에서 본 해 = 1
    /* 조석 고정 시간(Gladman et al. 1996): t ≈ ω a⁶ I Q / (3 G M*² k₂ R⁵), 지구 같은 행성(Q=100, k₂=0.3, 처음 자전 12시간) */
    var aM = w.a * 1.496e11, Mk = st.M * 1.989e30, tLock = 1.454e-4 * 0.33 * 5.97e24 * 100 * Math.pow(aM, 6) / (3 * 6.674e-11 * Mk * Mk * 0.3 * Math.pow(6.371e6, 3)) / 3.156e16; // Gyr
    var lock = tLock < 0.1 ? 'yes' : tLock < 4.5 ? 'likely' : 'no';
    var hzIn = w.a >= hz.inner && w.a <= hz.outer, hzWhere = hzIn ? 'in' : w.a < hz.inner ? 'hot' : 'cold';
    var light = S * visFrac(st.T);
    return { w: w, star: st, L: L, S: S, A: A, tau: m.tau, teq: teq, ts: ts, tC: ts - 273.15, state: state, runaway: runaway,
      vapor: ts >= 2500, dayT: at === 0 && lock !== 'no' ? teq * Math.pow(8 / 3, 0.25) : null,
      Pd: Pd, size: size, ang: ang, hz: hz, hzIn: hzIn, hzWhere: hzWhere, tLock: tLock, lock: lock, light: light,
      starRGB: starColor(st.T), skyRGB: skyColor(st.T) };
  }

  /* ---------- 실제 행성 (사실: 값과 출처는 research.md) ---------- */
  var SUNX = { T: 5772, R: 1, M: 1 };
  var TWINS = [
    { id: 'mercury', ko: '수성', en: 'Mercury', st: SUNX, a: 0.387, at: 0, state: 'rock', tC: 167, tk: 's', P: 88, src: 'NASA' },
    { id: 'venus', ko: '금성', en: 'Venus', st: SUNX, a: 0.723, at: 2, state: 'rock', tC: 464, tk: 's', P: 225, src: 'NASA' },
    { id: 'earth', ko: '지구', en: 'Earth', st: SUNX, a: 1.0, at: 1, state: 'ocean', tC: 15, tk: 's', P: 365.25, src: 'NASA' },
    { id: 'mars', ko: '화성', en: 'Mars', st: SUNX, a: 1.524, at: 0, state: 'rock', tC: -63, tk: 's', P: 687, src: 'NASA' },
    { id: 'titan', ko: '타이탄', en: 'Titan', st: SUNX, a: 9.58, at: 2, state: 'ice', tC: -179, tk: 's', P: 10759, src: 'NASA · Cassini-Huygens' },
    { id: 'pluto', ko: '명왕성', en: 'Pluto', st: SUNX, a: 39.5, at: 1, state: 'frost', tC: -229, tk: 's', P: 90560, src: 'NASA · New Horizons' },
    { id: '55cnce', ko: '55 Cancri e', en: '55 Cancri e', st: { T: 5172, R: 0.94, M: 0.91 }, a: 0.0154, at: 1, state: 'lava', tC: 1540, tk: 'd', P: 0.737, src: 'NASA Webb · Hu+2024' },
    { id: 'lhs3844b', ko: 'LHS 3844 b', en: 'LHS 3844 b', st: { T: 3036, R: 0.19, M: 0.15 }, a: 0.00622, at: 0, state: 'rock', tC: 767, tk: 'd', P: 0.4629, src: 'Kreidberg+2019' },
    { id: 'trappist1e', ko: 'TRAPPIST-1e', en: 'TRAPPIST-1e', st: { T: 2566, R: 0.119, M: 0.09 }, a: 0.02925, at: 1, state: '?', tC: -23, tk: 'e', P: 6.10, src: 'Agol+2021' },
    { id: 'proximab', ko: '프록시마 b', en: 'Proxima b', st: { T: 3042, R: 0.154, M: 0.122 }, a: 0.0485, at: 1, state: '?', tC: -39, tk: 'e', P: 11.19, src: 'Anglada-Escudé+2016' },
    { id: 'wasp107b', ko: 'WASP-107 b', en: 'WASP-107 b', st: { T: 4425, R: 0.67, M: 0.68 }, a: 0.055, at: 2, state: 'gas', tC: 467, tk: 'e', P: 5.72, src: 'NASA · Dyrek+2024' },
    { id: 'kelt9b', ko: 'KELT-9 b', en: 'KELT-9 b', st: { T: 10170, R: 2.36, M: 2.52 }, a: 0.0346, at: 2, state: 'gas', tC: 4330, tk: 'd', P: 1.48, src: 'Gaudi+2017' }
  ];
  TWINS.forEach(function (p) { p.S = lum(p.st) / (p.a * p.a); p.cls = p.st.T < 4000 ? 'red' : p.st.T < 7000 ? 'sun' : 'blue'; });
  /* 닮은꼴: 받는 빛(로그) + 별 종류 + 대기 + 표면 상태 */
  function twinOf(c) {
    var best = null, bd = 1e9;
    TWINS.forEach(function (p) {
      var d = Math.abs(Math.log(c.S) - Math.log(p.S)) + (p.cls !== c.w.s ? 0.7 : 0) + Math.abs(p.at - c.w.at) * 0.45 + (p.state === '?' ? 0.3 : p.state !== c.state ? 0.8 : 0);
      if (d < bd) { bd = d; best = p; }
    });
    return { p: best, d: bd, close: bd < 0.9 };
  }

  /* ---------- 글 ---------- */
  var SN = { lava: ['녹은 암석', 'Molten rock'], rock: ['메마른 땅', 'Dry rock'], ocean: ['바다', 'Ocean'], ice: ['얼음', 'Ice'], frost: ['얼어붙은 기체', 'Frozen gas'] };
  var AN = [['대기 없음', 'No air'], ['얇은 대기', 'Thin air'], ['두꺼운 대기', 'Thick air']];
  function fmtNum(v) { return v >= 100 ? String(Math.round(v)) : v >= 10 ? v.toFixed(1).replace(/\.0$/, '') : v >= 1 ? v.toFixed(2).replace(/0$/, '').replace(/\.0?$/, '') : v.toFixed(v >= 0.1 ? 2 : 3); }
  function yearText(Pd, en) {
    if (Pd < 2) { var h = Pd * 24; return en ? fmtNum(h) + ' h' : fmtNum(h) + '시간'; }
    if (Pd < 730) return en ? Math.round(Pd) + ' days' : Math.round(Pd) + '일';
    var y = Pd / 365.256; return en ? fmtNum(y) + ' yr' : fmtNum(y) + '년';
  }
  function describe(w, lang) {
    var c = calc(w), en = lang === 'en' || (lang == null && document.documentElement.getAttribute('data-lang') === 'en'), i = en ? 1 : 0;
    var tw = twinOf(c), tC = Math.round(c.tC);
    var line = (tC > 0 ? '' : '') + tC + '°C · ' + SN[c.state][i] + ' · ' + (en ? '1 yr = ' : '1년 = ') + yearText(c.Pd, en);
    return {
      teq: c.teq, tsurf: c.ts, tC: c.tC, state: c.state, stateName: SN[c.state][i], atmName: AN[c.w.at][i], starName: STARS[c.w.s][en ? 'en' : 'ko'],
      year: c.Pd, yearText: yearText(c.Pd, en), starSize: c.size, starAngle: c.ang, hz: c.hzWhere, hzIn: c.hzIn, hzRange: [c.hz.inner, c.hz.outer],
      lock: c.lock, tLockGyr: c.tLock, S: c.S, L: c.L, albedo: c.A, tau: c.tau, runaway: c.runaway, vapor: c.vapor, dayT: c.dayT,
      twin: { id: tw.p.id, name: tw.p[en ? 'en' : 'ko'], close: tw.close, d: tw.d, data: tw.p },
      line: line, calc: c
    };
  }

  /* ---------- 그림 도구 ---------- */
  var B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (v) { return (v + 0.5) / 16; });
  var bay = function (x, y) { return B4[((y & 3) << 2) | (x & 3)]; };
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  var PRM = new Uint8Array(512); (function () { var s = 4242, a = []; for (var i = 0; i < 256; i++) a.push(i); for (i = 255; i > 0; i--) { s = (s * 1103515245 + 12345) & 0x7fffffff; var j = s % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } for (i = 0; i < 512; i++) PRM[i] = a[i & 255]; })();
  var h3 = function (i, j, k) { return PRM[(PRM[(PRM[i & 255] + j) & 255] + k) & 255] / 255; };
  function vn3(x, y, z) {
    var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), q = zf * zf * (3 - 2 * zf);
    var L1 = function (a, b, t) { return a + (b - a) * t; };
    var c = function (dx, dy, dz) { return h3(xi + dx, yi + dy, zi + dz); };
    return L1(L1(L1(c(0, 0, 0), c(1, 0, 0), u), L1(c(0, 1, 0), c(1, 1, 0), u), v), L1(L1(c(0, 0, 1), c(1, 0, 1), u), L1(c(0, 1, 1), c(1, 1, 1), u), v), q);
  }
  var fbm3 = function (x, y, z) { return vn3(x, y, z) * 0.55 + vn3(x * 2.1 + 3.1, y * 2.1, z * 2.1 + 1.7) * 0.3 + vn3(x * 4.3, y * 4.3 + 5.5, z * 4.3) * 0.15; };
  var hex = function (c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; };
  var mix = function (a, b, p) { return [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p]; };
  var R = function (arr) { return arr.map(hex); };
  /* 표면 팔레트(어두움 → 밝음). 그늘은 보라 쪽으로 */
  var PAL = {
    lava: R(['#160b16', '#2a1420', '#3d1d26', '#5a2a2a']), glow: R(['#8a1c12', '#e0461c', '#ff9a3c', '#ffe9a0']),
    rock0: R(['#1d1830', '#3a3346', '#5f5666', '#8c8290', '#bdb3b8']),
    rock1: R(['#2a1628', '#6a3426', '#a85a34', '#d99258', '#f4c890']),
    rock2: R(['#2a1420', '#6a3418', '#b0661e', '#e09a3a', '#ffd27a']),
    sea: R(['#0a0f3a', '#10306e', '#1b56a0', '#3488cc', '#8ccfee']), land: R(['#1a2a26', '#2e5a34', '#5e8a42', '#b8a86a']),
    ice: R(['#2a2f66', '#5670a8', '#9cbbe2', '#d8ecff', '#ffffff']),
    frost: R(['#3a2440', '#7a5068', '#c08a8a', '#e8c8b4', '#fff2e6']),
    cloud2: R(['#3a2420', '#8a5a30', '#d4a050', '#f0d48a', '#fff0c0']),
    haze2c: R(['#2a1a28', '#6a4426', '#a87034', '#d8a050', '#f0c878'])
  };
  var NIGHT = hex('#0b0822');
  function shadeIdx(ramp, v, x, y) { var n = ramp.length, f = clamp(v, 0, 1) * (n - 1), i = Math.floor(f), fr = f - i; if (fr > 0.3 && bay(x, y) < (fr - 0.3) / 0.4) i++; return ramp[Math.min(n - 1, i)]; }

  /* ---------- 행성 그림: draw(canvas, w, sizePx, t) ----------
     둥근 행성 하나(왼쪽 위에서 별빛), 표면은 상태에 따라, 대기는 테두리 빛, 별빛 색으로 물든다. 24~64 px 썸네일에서도 빠르다. */
  function draw(cv, w, size, t) {
    if (!cv) return;
    var c = calc(w), N = Math.max(12, Math.round(size || cv.width || 48));
    if (cv.width !== N) cv.width = N; if (cv.height !== N) cv.height = N;
    var g = cv.getContext('2d'), img = g.createImageData(N, N), d = img.data;
    var seed = hashStr(c.w.nm + c.w.s) % 997, rot = (t || 0) * 0.06 + seed * 0.37, cx = N / 2, cy = N / 2;
    var halo = c.w.at === 2 ? Math.max(1.5, N * 0.06) : c.w.at === 1 ? Math.max(1, N * 0.035) : 0;
    var r = N / 2 - 1 - halo;
    var lx = -0.62, ly = -0.42, lz = 0.66, ln = Math.hypot(lx, ly, lz); lx /= ln; ly /= ln; lz /= ln;
    var sc = c.starRGB, tint = [0.55 + 0.45 * sc[0] / 255, 0.55 + 0.45 * sc[1] / 255, 0.55 + 0.45 * sc[2] / 255];
    var sky = c.skyRGB, st = c.state, at = c.w.at, hot = c.ts > 400;
    var bright = clamp(0.55 + 0.18 * Math.log10(Math.max(1e-4, c.light)) + 0.45, 0.45, 1.05);
    var fr = N < 30 ? 1.6 : 2.2;       // 작은 그림은 무늬를 크게
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var dx = (x + 0.5 - cx) / r, dy = (y + 0.5 - cy) / r, q = 1 - dx * dx - dy * dy, o = (y * N + x) * 4, col = null, emit = false;
      if (q < 0) {
        if (halo) {        // 대기 테두리
          var dd = Math.sqrt(dx * dx + dy * dy), k = (dd - 1) * r / halo;
          if (k < 1) {
            var side = clamp(0.45 + (dx * lx + dy * ly) * 0.9, 0.08, 1);   // 별 쪽 가장자리가 더 밝다
            if ((1 - k) * side > bay(x, y) * 0.9) { var hc = at === 2 ? (hot ? PAL.cloud2[3] : PAL.haze2c[3]) : mix(sky, [255, 255, 255], 0.2); col = mix(hc, NIGHT, 0.25); d[o] = col[0] * tint[0]; d[o + 1] = col[1] * tint[1]; d[o + 2] = col[2] * tint[2]; d[o + 3] = 255; }
          }
        }
        continue;
      }
      var nz = Math.sqrt(q), lam = dx * lx + dy * ly + nz * lz;
      var lon = Math.atan2(dx, nz) + rot, ux = Math.cos(lon) * Math.sqrt(1 - dy * dy), uz = Math.sin(lon) * Math.sqrt(1 - dy * dy);
      var nx = ux * fr + seed, ny = dy * fr, nzz = uz * fr;
      var n1 = fbm3(nx, ny, nzz), v = 0.15 + 0.85 * clamp(lam, 0, 1), ramp;
      if (at === 2) {                       // 두꺼운 구름: 띠 무늬, 표면은 안 보인다
        var band = Math.sin(dy * 9 + n1 * 4 + seed) * 0.5 + 0.5;
        ramp = hot ? PAL.cloud2 : PAL.haze2c; v = v * (0.82 + 0.25 * band);
        if (st === 'lava' && n1 > 0.62 && lam < 0.15) { col = PAL.glow[1]; emit = true; }
      } else if (st === 'lava') {
        var cr = Math.abs(fbm3(nx * 1.6, ny * 1.6, nzz * 1.6) - 0.5);
        if (cr < 0.05 + (c.ts > 2000 ? 0.06 : 0)) { col = PAL.glow[cr < 0.025 ? 3 : 2]; emit = true; }
        else if (n1 > 0.6) { col = PAL.glow[c.ts > 1800 ? 2 : 1]; emit = true; }
        ramp = PAL.lava;
      } else if (st === 'ocean') {
        ramp = n1 > 0.58 ? PAL.land : PAL.sea; if (n1 > 0.58) v += (n1 - 0.58) * 1.2;
      } else if (st === 'ice') {
        ramp = PAL.ice; v = v * 0.85 + 0.15; if (Math.abs(n1 - 0.5) < 0.025) v -= 0.3;
      } else if (st === 'frost') {
        ramp = PAL.frost; v += (n1 - 0.5) * 0.7;
      } else {
        ramp = at === 0 ? PAL.rock0 : PAL.rock1; v += (n1 - 0.5) * 0.6;
        if (at === 0 && N >= 28) { var cz = fbm3(nx * 3, ny * 3, nzz * 3); if (cz > 0.7) v -= 0.25; }
      }
      if (at === 1 && st !== 'lava' && st !== 'frost') {   // 흰 구름
        var cl = fbm3(nx * 1.3 + rot * 0.5, ny * 2.2, nzz * 1.3 + 7);
        if (cl > (st === 'ocean' ? 0.6 : 0.68) && lam > -0.05) { ramp = PAL.ice; v = 0.35 + 0.6 * clamp(lam, 0, 1); }
      }
      if (!col) {
        v = v * bright;
        if (lam < 0.02) v = Math.min(v, 0.08);
        col = shadeIdx(ramp, v, x, y);
        if (lam < 0.12 && lam > -0.02 && bay(x, y) > (lam + 0.02) * 7) col = mix(col, NIGHT, 0.55);   // 낮밤 경계 디더
        if (lam < -0.02) col = mix(col, NIGHT, 0.6);
      }
      if (!emit) col = [col[0] * tint[0], col[1] * tint[1], col[2] * tint[2]];
      if (!emit && halo && (1 - nz) < 0.12 && lam > 0.05) col = mix(col, at === 2 ? col : sky, 0.3);  // 대기 가장자리 빛
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    if (!cv.classList.contains('px')) cv.classList.add('px');
    cv.style.imageRendering = 'pixelated';
  }

  window.CosmicWorld = { draw: draw, describe: describe, calc: calc, norm: norm, STARS: STARS, TWINS: TWINS, starColor: starColor, skyColor: skyColor, visFrac: visFrac, hzOf: hzOf, lum: lum, yearText: yearText, fmt: fmtNum, STATE_NAMES: SN, ATM_NAMES: AN };
})();
