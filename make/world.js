/* COSMIC ATLAS · 내 행성 만들기 — 계산과 행성 그림 (방명록 피드에서도 쓴다)
   window.CosmicWorld = { draw(canvas, w, sizePx, t), describe(w, lang), STARS, TWINS, starColor(T), skyColor(T), calc(w) }
   w = { s:'red'|'sun'|'blue', a:<AU 0.01~50>, at:0|1|2, nm:'<16자 이하>', lk?:{c,p,r,m,g,f} }  — lk = 생김새(색조·무늬·고리·달·대기 빛·장식)
   look(w) 물리에 맞춘 lk · lookInfo(w, lang) 고를 수 있는 값과 잠금 이유 · randomLook(w) · palette(w) · featureIcon(canvas, f, scale)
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
    var o = { s: s, a: a, at: at, nm: String(w.nm || '').slice(0, 16) };
    if (w.lk && typeof w.lk === 'object') { var lk = {}, any = false; ['c', 'p', 'r', 'm', 'g', 'f'].forEach(function (k) { var v = w.lk[k]; if (v === (v | 0) && v >= 0 && v <= 15) { lk[k] = v; any = true; } }); if (any) o.lk = lk; }
    return o;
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

  /* ---------- 생김새(lk): 물리가 정한 종류 안에서 고르는 꾸미기 [상상] ----------
     lk = { c 색조 0~7, p 무늬 0~7, r 고리 0~3, m 달 0~2, g 대기 빛 0~5, f 장식 0~7 } — 없는 값은 0(물리가 정한 기본 모습).
     물리와 어긋나는 값은 look() 이 0 으로 되돌린다(잠금 근거는 research.md 7). */
  var LOOK_N = { c: 8, p: 8, r: 4, m: 3, g: 6, f: 8 }, LOOK_KEYS = ['c', 'p', 'r', 'm', 'g', 'f'];
  function kindOf(c) { return c.w.at === 2 ? 'cloud' : c.state === 'rock' ? (c.w.at === 0 ? 'rock0' : 'rock1') : c.state; }
  /* 팔레트: 이름 | 주 색(어두움 중간 밝음) | 둘째 색(어두움 중간 밝음). 용암의 둘째 색은 스스로 빛난다 */
  var PALS = {
    lava: ['주황 용암|Ember|160b16 3d1d26 5a2a2a|8a1c12 ff9a3c ffe9a0', '황금|Gold|14101a 2e2630 4a4048|a85a10 ffc23c fff6c0', '진홍|Crimson|1a0a10 421420 6a2430|7a0c1c e8243c ff9a8a', '푸른 불꽃|Blue flame|0c1020 1c2640 34405e|2040b0 5aa0ff d8f2ff',
      '자수정|Amethyst|140a20 30184a 4c2c6a|7a1c9a e05ae0 ffc8fa', '에메랄드|Emerald|0a1614 143630 245248|0c7a4a 3ce08a d0ffd8', '잿빛|Ash|26222a 4c4650 787078|9a2c10 ff7a2c ffd89a', '백열|White-hot|100808 2c1414 482020|d07030 ffe0a0 ffffff'],
    rock0: ['달빛 회색|Moon grey|1d1830 5f5666 bdb3b8|2a2438 453c50 6e6474', '수성 갈색|Mercury brown|221a20 6a5a50 c4b09a|30241e 4e4036 7a6a5a', '녹슨 붉은색|Rust|2a1420 8a3c28 e09868|3a1818 5e2a1e 8e4a30', '숯|Charcoal|0e0c16 2e2a36 5a5560|6a6470 9a94a0 d0cad4',
      '유황 노랑|Sulfur|2a2010 a08a2c f0e07a|6a2c10 c85a1c ff9a3c', '푸른 돌|Slate|141a30 44587a a0b4d0|1c2440 2e3c5e 4c6088', '장미|Rose|2a1428 8a4a6a e8b0c0|3a1c34 5e2e50 8a4a70', '올리브|Olive|1a1c14 5a6038 b4b888|262a1a 3e4428 5e663c'],
    rock1: ['화성 주황|Mars|2a1628 a85a34 f4c890|3a1c24 6a3426 8e4a30', '황토|Ochre|2a1c14 b08030 f6dc90|4a2c14 7a4c1c a87028', '붉은 모래|Red sand|2a0c14 a02c24 f08a60|3a1014 64181a 8a2a24', '소금 사막|Salt flat|3a3040 b0a4a8 fff6ea|5a4a50 8a7878 b8a8a0',
      '보라 모래|Violet|1e1030 6a4496 d0a8f0|2a183e 44286a 6a4496', '검은 모래|Black sand|100c14 3a3238 80747a|a85a34 d99258 f4c890', '옥빛|Jade|0e1e1a 3e7a5a b0e0b0|16302a 285040 3e7a5a', '분홍 모래|Pink|2a1424 b05a7a ffc0c8|4a2038 7a3858 a85a7a'],
    ocean: ['지구 파랑|Earth blue|0a0f3a 1b56a0 8ccfee|1a2a26 5e8a42 b8a86a', '청록 바다|Turquoise|062a34 14909a 8cf0e0|3a2a1a a88a4a f0e0a0', '깊은 남색|Deep navy|05061e 14206a 5070d0|14201e 2e5a44 7ab08a', '보라 바다|Purple sea|1a0a3a 5a2aa0 c0a0f0|2a1420 8a3c50 f0a0a0',
      '초록 바다|Green sea|06241a 1a7a4a 90e8a0|2a1c10 8a5a2a e0b070', '붉은 숲|Red forest|0a1030 204a90 80b8e8|2a0c14 a02c34 f08a70', '검은 숲|Black forest|081428 1a4a7a 7ab8d8|0a0a10 24242e 4a4a58', '금빛 바다|Golden sea|2a1a0a b07a20 ffe08a|1a2a26 3e6638 8eae5a'],
    ice: ['흰 얼음|White ice|2a2f66 9cbbe2 ffffff|1c2050 3c5088 7090c0', '유로파|Europa|3a3040 c8b8a8 fff8ec|4a1c14 8a4428 c07a50', '빙하 청록|Glacier|0a2a3a 3aa0b8 d0fff8|08202e 1c5a70 3a8aa0', '분홍 얼음|Pink ice|3a1c3a c890b8 fff0f8|2a1430 6a3a6a a068a0',
      '라벤더|Lavender|20184a 8a7ad6 ece6ff|181040 3c2e80 6a5ab8', '민트|Mint|0e2a24 6ac8a0 e8fff0|0a2018 2a6a50 4a9a78', '깊은 파랑|Deep blue|0a1040 2a5ad0 a8d0ff|060a2a 142a80 2a4ab0', '금빛 서리|Gold frost|3a2a1a d8b070 fff4d0|2a1c10 8a6030 c09050'],
    frost: ['명왕성|Pluto|3a2440 c08a8a fff2e6|2a1a30 5c3a52 94606a', '트리톤|Triton|3a2a3a d0a0a8 fff0f0|1e2a3a 4a6a80 8ab0c0', '질소 얼음|Nitrogen ice|2a2a4a b0b8d8 ffffff|20203a 50587a 8088a8', '톨린 붉은색|Tholin red|2a0e14 8a3424 e08a5a|1a0a10 4a1a1a 7a2a20',
      '메테인 파랑|Methane blue|0a1a3a 3a80c0 c0eaff|081230 1c3a80 3a60a8', '보라 서리|Violet frost|1c1038 7050b0 dcc8ff|140a2a 3a2470 5a3c98', '노란 서리|Yellow frost|2a2410 b0a040 fff8b0|201a0a 5a4c1c 8a7830', '이아페투스|Iapetus|0c0a10 2a2630 504a58|8a8490 c8c2cc ffffff'],
    cloud: ['금성 구름|Venus|3a2420 d4a050 fff0c0|2a1a28 a87034 f0c878', '타이탄 안개|Titan|2a1408 c87a1c ffc864|1e0e06 8a4a10 d08a30', '천왕성 청록|Uranus|0a2a34 5ac0c8 e0fffa|08222c 3a98a8 a0e0e0', '해왕성 파랑|Neptune|0a1040 3060d0 a8c8ff|060a30 1c3aa0 5a80e0',
      '목성 띠|Jupiter|3a2018 c89060 fff0d8|2a1410 9a4a2a e09868', '분홍 구름|Pink|3a1430 d070a0 ffd8e8|2a0e28 9a3c80 e088c0', '보라 구름|Purple|1a0e3a 7a50c0 dcc0ff|120830 4a2c90 9a70d8', '폭풍 회색|Storm grey|16161e 6a6a7a d0d0dc|0e0e16 44444e 8a8a98']
  };
  var ramp3 = function (s) { var a = s.split(' ').map(function (h) { return hex('#' + h); }); return [a[0], mix(a[0], a[1], 0.5), a[1], mix(a[1], a[2], 0.5), a[2]]; };
  var palCache = {};
  function palOf(kind, ci) { var k = kind + ci; if (palCache[k]) return palCache[k]; var p = PALS[kind][ci].split('|'); return (palCache[k] = { ko: p[0], en: p[1], A: ramp3(p[2]), B: ramp3(p[3]) }); }
  var WHITE_R = R(['#3a4070', '#7c9cd0', '#c8dcf4', '#eef6ff', '#ffffff']);
  var LNAMES = {
    p: [['자연 그대로', 'Natural'], ['줄무늬', 'Stripes'], ['대륙', 'Continents'], ['소용돌이', 'Storm'], ['크레이터', 'Craters'], ['점박이', 'Spots'], ['갈라진 금', 'Cracks'], ['극관', 'Polar caps']],
    r: [['고리 없음', 'No ring'], ['가는 고리', 'Thin ring'], ['넓은 고리', 'Wide rings'], ['기울어진 고리', 'Tilted ring']],
    m: [['달 없음', 'No moon'], ['달 하나', 'One moon'], ['달 둘', 'Two moons']],
    g: [['맑음', 'Clear'], ['오로라', 'Aurora'], ['안개', 'Haze'], ['대기광', 'Airglow'], ['번개', 'Lightning'], ['꼬리', 'Tail']],
    f: [['장식 없음', 'None'], ['깃발', 'Flag'], ['돔', 'Dome'], ['등대', 'Lighthouse'], ['망원경', 'Telescope'], ['로켓', 'Rocket'], ['나무', 'Tree'], ['도시 불빛', 'City lights']]
  };
  /* 잠금 이유(한 줄, 사실 문장) */
  var WHY = {
    air: ['대기가 없으면 생기지 않습니다.', 'Requires an atmosphere.'],
    wind: ['대기가 없으면 폭풍이 생기지 않습니다.', 'No atmosphere, no storms.'],
    sea: ['바다에는 충돌 자국이 남지 않습니다. 물은 기억력이 짧습니다.', 'An ocean keeps no impact scars. Water has a short memory.'],
    melt: ['용암이 충돌 자국을 덮습니다.', 'Lava covers impact scars.'],
    veil: ['두꺼운 구름이 표면을 가립니다.', 'Thick clouds hide the surface.'],
    hot: ['이 온도에서는 극지방 얼음이 남지 않습니다.', 'Polar ice does not survive at this temperature.'],
    hill: ['별이 가까워 달을 붙잡지 못합니다. 별이 먼저 데려갑니다.', 'Too close to the star to hold a moon. The star takes it first.'],
    hill2: ['달 둘이 안정하게 돌 자리가 부족합니다.', 'Too little stable room for two moons.'],
    ring: ['별의 조석력이 고리를 흩어 놓습니다.', 'Stellar tides disperse a ring here.'],
    tail: ['꼬리는 별빛이 지구의 6배보다 강할 때 생깁니다.', 'A tail needs more than 6× Earth’s starlight.'],
    water: ['나무는 액체 물이 있어야 자랍니다.', 'Trees need liquid water.']
  };
  /* 힐 반지름 ÷ 로슈 한계(지구 같은 행성·암석 달): 태양 둘레 1 AU 에서 약 78.5(Kane 2017), 거리에 비례·별 질량의 세제곱근에 반비례 */
  var hillRoche = function (c) { return 78.5 * c.w.a / Math.pow(c.star.M, 1 / 3); };
  function locksOf(c) {
    var at = c.w.at, k = kindOf(c), hr = hillRoche(c), L = { c: {}, p: {}, r: {}, m: {}, g: {}, f: {} };
    if (at === 0) { L.p[3] = 'wind'; L.g[1] = L.g[2] = L.g[3] = L.g[4] = 'air'; }
    if (k === 'ocean') L.p[4] = 'sea'; else if (k === 'lava') L.p[4] = 'melt'; else if (k === 'cloud') L.p[4] = 'veil';
    if (c.ts > 330) L.p[7] = 'hot';
    if (hr < 1.3) L.r[1] = L.r[2] = L.r[3] = 'ring';
    if (hr * 0.49 < 1) L.m[1] = L.m[2] = 'hill'; else if (hr * 0.49 < 2) L.m[2] = 'hill2';   // 순행 달은 힐 반지름의 약 0.49배 안에서 안정(Domingos et al. 2006)
    if (c.S < 6) L.g[5] = 'tail';
    if (c.state !== 'ocean') L.f[6] = 'water';
    return L;
  }
  function rawLook(lk) { var o = {}; LOOK_KEYS.forEach(function (k) { var v = lk && lk[k]; o[k] = (v === (v | 0) && v >= 0 && v < LOOK_N[k]) ? v : 0; }); return o; }
  function look(w, c) { c = c || calc(w); var o = rawLook(w && w.lk), L = locksOf(c); LOOK_KEYS.forEach(function (k) { if (L[k][o[k]]) o[k] = 0; }); return o; }
  function lookInfo(w, lang) {
    var c = calc(w), en = lang === 'en' || (lang == null && document.documentElement.getAttribute('data-lang') === 'en'), i = en ? 1 : 0, kind = kindOf(c), L = locksOf(c), out = { kind: kind, look: look(w, c), opts: {} };
    LOOK_KEYS.forEach(function (k) {
      out.opts[k] = []; for (var v = 0; v < LOOK_N[k]; v++) out.opts[k].push({ v: v, name: k === 'c' ? palOf(kind, v)[en ? 'en' : 'ko'] : LNAMES[k][v][i], lock: L[k][v] ? WHY[L[k][v]][i] : null });
    });
    return out;
  }
  function randomLook(w) {
    var c = calc(w), L = locksOf(c), o = {};
    LOOK_KEYS.forEach(function (k) { var ok = []; for (var v = 0; v < LOOK_N[k]; v++) if (!L[k][v]) ok.push(v); o[k] = ok[Math.floor(Math.random() * ok.length)]; if ((k === 'r' || k === 'm' || k === 'g' || k === 'f') && Math.random() < 0.3) o[k] = 0; });
    return o;
  }
  function palette(w) { var c = calc(w), l = look(w, c), p = palOf(kindOf(c), l.c); return { kind: kindOf(c), c: l.c, A: p.A, B: p.B }; }

  /* 장식 그림(5×6) */
  var FPAL = { w: '#fff3d6', r: '#ff5a5a', t: '#7fe0d0', l: '#b6aeea', y: '#ffd36e', o: '#ff8a4c', g: '#6fd07a', G: '#2e8a4a', b: '#8a5a34', k: '#3a3050' };
  var FSPR = [null,
    ['.wrr.', '.wrrr', '.wrr.', '.w...', '.w...', '.w...'],
    ['.....', '.ttt.', 'ttwtt', 'twttt', 'ttttt', 'lllll'],
    ['..y..', '.yyy.', '..w..', '..r..', '..w..', '.www.'],
    ['...ww', '..wwl', '.ww..', '..l..', '.l.l.', 'l...l'],
    ['..w..', '.wtw.', '.www.', '.www.', 'rwwwr', 'r.o.r'],
    ['.ggg.', 'ggGgg', 'gGggg', '.ggg.', '..b..', '..b..'],
    ['.....', 'y...y', '.....', '..y..', 'y....', '...y.']];
  var FTOP = [null, 'r', 't', 'y', 'w', 'w', 'g', 'y'];
  function featureIcon(cv, f, s) {
    var sp = FSPR[f]; s = s || 1; cv.width = 7 * s; cv.height = 7 * s; var x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height);
    if (!sp) { x.fillStyle = '#4b3f8f'; for (var i = 1; i < 6; i++) { x.fillRect(i * s, i * s, s, s); x.fillRect((6 - i) * s, i * s, s, s); } return; }
    sp.forEach(function (row, y) { for (var i = 0; i < 5; i++) if (row[i] !== '.') { x.fillStyle = FPAL[row[i]]; x.fillRect((i + 1) * s, y * s + (s > 0 ? 0 : 0), s, s); } });
  }

  /* ---------- 표면 지도(경도 × 위도). 한 번 만들어 두고 돌려 쓴다 ---------- */
  var TEX = {}, TEXN = 0, STAT = {}, STATN = 0;
  function buildTex(c, lk, kind, seed, TW, TH, small) {
    var n = TW * TH, code = new Uint8Array(n), dv = new Int8Array(n), at = c.w.at, st = c.state;
    var cloudy = at === 1 && st !== 'lava' && st !== 'frost', cl = cloudy || lk.g === 4 || lk.f === 7 ? new Uint8Array(n) : null;
    var fr = small ? 1.6 : 2.2, p = lk.p, s = seed * 9301 + 49297, rnd = function () { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    var pts = [], i, j;
    if (p === 4 || p === 5) for (i = 0; i < (p === 4 ? (small ? 7 : 12) : (small ? 12 : 22)); i++) {
      var u = rnd() * 2 - 1, ph = rnd() * 6.2832, q = Math.sqrt(1 - u * u), rad = p === 4 ? (small ? 0.34 : 0.16) + rnd() * (small ? 0.2 : 0.3) : (small ? 0.24 : 0.13) + rnd() * 0.1;
      pts.push([Math.cos(ph) * q, u, Math.sin(ph) * q, Math.cos(rad), Math.cos(rad * 0.72)]);
    }
    var stLon = 1.2 + (seed % 5), stLat = -0.32;
    for (j = 0; j < TH; j++) {
      var la = ((j + 0.5) / TH - 0.5) * Math.PI, uy = Math.sin(la), cq = Math.cos(la);
      for (i = 0; i < TW; i++) {
        var lo = (i + 0.5) / TW * 6.2832, ux = Math.cos(lo) * cq, uz = Math.sin(lo) * cq, o = j * TW + i;
        var nx = ux * fr + seed, ny = uy * fr, nz = uz * fr, n1 = fbm3(nx, ny, nz), k = 0, d = 0;
        /* 종류가 정하는 바탕 */
        if (kind === 'cloud') { d = (Math.sin(uy * 9 + n1 * 4 + seed) * 0.5) * 0.3; if (st === 'lava' && n1 > 0.64) k = 3; }
        else if (kind === 'lava') {
          var cr = Math.abs(fbm3(nx * 1.6, ny * 1.6, nz * 1.6) - 0.5);
          if (cr < 0.05 + (c.ts > 2000 ? 0.06 : 0)) k = cr < 0.025 ? 6 : 5; else if (n1 > 0.6) k = c.ts > 1800 ? 5 : 4; else d = (n1 - 0.45) * 0.9;
        }
        else if (kind === 'ocean') { if (p !== 2 && n1 > 0.58) { k = 1; d = (n1 - 0.58) * 1.6 - 0.05; } else d = (n1 - 0.5) * 0.25; }
        else if (kind === 'ice') { d = 0.12 + (n1 - 0.5) * 0.3; if (Math.abs(n1 - 0.5) < 0.025) { k = 1; d = 0; } }
        else if (kind === 'frost') d = (n1 - 0.5) * 0.7;
        else { d = (n1 - 0.5) * 0.6; if (kind === 'rock0' && !small && fbm3(nx * 3, ny * 3, nz * 3) > 0.7) d -= 0.25; }
        /* 고른 무늬 */
        if (p === 1) { if (Math.sin(la * (small ? 6 : 9) + (n1 - 0.5) * 2.2) > 0.2) { k = kind === 'lava' ? 5 : 1; d = (n1 - 0.5) * 0.3; } else if (k >= 3 && kind === 'lava') { k = 0; d = 0; } }
        else if (p === 2) { var n2 = fbm3(ux * 1.15 + seed * 1.7, uy * 1.15 + 4, uz * 1.15); if (n2 > 0.52) { k = kind === 'lava' ? 4 : 1; d = (n2 - 0.52) * 1.6; } else if (kind === 'lava') { k = 0; } }
        else if (p === 3) {
          var dl = Math.atan2(Math.sin(lo - stLon), Math.cos(lo - stLon)) * cq, ex = dl / 0.62, ey = (la - stLat) / 0.34, rr = Math.sqrt(ex * ex + ey * ey);
          if (kind === 'cloud') { var wv = Math.sin(la * 7 + 1.6 * Math.sin(lo * 2 + la * 3)); if (wv > 0.1) { k = 1; d = 0; } if (rr < 1) { k = rr < 0.5 ? 0 : 1; d = rr < 0.5 ? 0.3 : -0.12; } else if (rr < 1.25) { k = 0; d = 0.22; } }
          else if (rr < 1.9 && Math.sin(Math.atan2(ey, ex) * 2 + rr * 5.5) > 0.15 - (rr < 0.35 ? 2 : 0) && rr > 0.16) { k = 2; d = 0.25 - rr * 0.1; }
        }
        else if (p === 4 || p === 5) {
          for (var m = 0; m < pts.length; m++) { var P = pts[m], dt = ux * P[0] + uy * P[1] + uz * P[2]; if (dt > P[3]) { if (p === 5) { k = kind === 'lava' ? 5 : 1; d = 0.1; } else if (dt > P[4]) { k = 0; d = -0.34; } else { k = 0; d = 0.36; } break; } }
        }
        else if (p === 6) { var c6 = Math.abs(fbm3(nx * 1.25 + 9, ny * 1.25, nz * 1.25 + 3) - 0.5); if (c6 < (small ? 0.045 : 0.03)) { k = kind === 'lava' ? 6 : 1; d = kind === 'lava' ? 0 : -0.3; } }
        else if (p === 7) { if (Math.abs(la) > 0.98 - (n1 - 0.5) * 0.5) { k = 2; d = 0.3; } }
        code[o] = k; dv[o] = Math.max(-127, Math.min(127, Math.round(d * 200)));
        if (cl) {
          var cn = fbm3(nx * 1.3, ny * 2.2, nz * 1.3 + 7), b = 0;
          if (cloudy && cn > (st === 'ocean' ? 0.6 : 0.68)) b |= 1;
          if (h3(i * 7 + seed, j * 13, 5) > (small ? 0.8 : 0.9) && n1 > 0.42) b |= 2;      // 도시 불빛 자리
          if (h3(i * 3, j * 11 + seed, 9) > (small ? 0.9 : 0.955)) b |= 4;                 // 번개 자리
          cl[o] = b;
        }
      }
    }
    return { TW: TW, TH: TH, code: code, dv: dv, cl: cl };
  }

  /* ---------- 행성 그림: draw(canvas, w, sizePx, t) ----------
     둥근 행성(왼쪽 위에서 별빛) + 고리 · 달 · 대기 빛 · 장식. t 가 없거나 0 이면 멈춘 그림(완성본을 캐시), 숫자면 자전·공전. */
  function draw(cv, w, size, t) {
    if (!cv) return;
    var c = calc(w), N = Math.max(12, Math.round(size || cv.width || 48)), lk = look(w, c), still = !t;
    if (cv.width !== N) cv.width = N; if (cv.height !== N) cv.height = N;
    var g = cv.getContext('2d');
    var key = c.w.s + '|' + c.w.a + '|' + c.w.at + '|' + (w && w.lk ? '' : c.w.nm) + '|' + lk.c + lk.p + lk.r + lk.m + lk.g + lk.f + '|' + N;
    if (!cv.classList.contains('px')) cv.classList.add('px');
    cv.style.imageRendering = 'pixelated';
    if (still && STAT[key]) { g.putImageData(STAT[key], 0, 0); return; }
    var img = g.createImageData(N, N), d = img.data, kind = kindOf(c), pal = palOf(kind, lk.c);
    var seed = (w && w.lk ? hashStr(c.w.s + kind + lk.c + '.' + lk.p) : hashStr(c.w.nm + c.w.s)) % 997, time = t || 0, rot = time * 0.06 + seed * 0.37;
    var at = c.w.at, st = c.state, hot = c.ts > 400;
    /* 자리 잡기: 고리·달·꼬리·장식이 있으면 행성을 줄여 캔버스 안에 담는다 */
    var E = 1, ox = 0, oy = 0;
    if (lk.f && lk.f < 7) E = 1.15;
    if (lk.g === 5) { E = Math.max(E, 1.42); ox = oy = -0.2; }
    if (lk.r) E = Math.max(E, 1.7);
    if (lk.m >= 1) E = Math.max(E, 1.62); if (lk.m >= 2) E = Math.max(E, 1.86);
    var hazeG = lk.g === 2, haloF = at === 2 ? 0.06 : at === 1 ? 0.035 : 0; if (hazeG) haloF = Math.max(haloF * 1.9, 0.1);
    var halo = haloF ? Math.max(at === 2 || hazeG ? 1.5 : 1, N * haloF / E) : 0, glowR = lk.g === 3 ? 1 : 0;
    var r = (N / 2 - 0.5 - halo - glowR) / E, cx = N / 2 + ox * r, cy = N / 2 + oy * r + (lk.f && lk.f < 7 && E < 1.2 ? r * 0.1 : 0);
    var small = r < 13;
    var lx = -0.62, ly = -0.42, lz = 0.66, ln = Math.hypot(lx, ly, lz); lx /= ln; ly /= ln; lz /= ln;
    var sc = c.starRGB, tint = [0.55 + 0.45 * sc[0] / 255, 0.55 + 0.45 * sc[1] / 255, 0.55 + 0.45 * sc[2] / 255];
    var sky = c.skyRGB, bright = clamp(0.55 + 0.18 * Math.log10(Math.max(1e-4, c.light)) + 0.45, 0.45, 1.05);
    var TW = clamp(Math.round(6.2832 * r), 24, 420), TH = Math.max(12, TW >> 1), tk = key.slice(0, key.lastIndexOf('|')) + '|' + TW;
    var tex = TEX[tk]; if (!tex) { if (TEXN++ > 160) { TEX = {}; TEXN = 0; } tex = TEX[tk] = buildTex(c, lk, kind, seed, TW, TH, small); }
    var hazeC = kind === 'cloud' ? pal.A[3] : mix(pal.A[3], [255, 255, 255], 0.45), haloC = hazeG ? hazeC : at === 2 ? pal.A[3] : mix(sky, [255, 255, 255], 0.2);
    var GLOW = kind === 'lava' ? pal.B : PAL.glow.concat([PAL.glow[3]]), AUR = [[110, 255, 176], [255, 122, 217]], AGC = [127, 224, 208];
    var cloff = Math.floor(time * 0.035 * TW / 6.2832), flash = Math.floor(time * 5);
    var put = function (x, y, col) { if (x < 0 || y < 0 || x >= N || y >= N) return; var o = (y * N + x) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255; };
    var tx = 0.83, ty = 0.56;   // 꼬리 방향(별 반대쪽)
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var dx = (x + 0.5 - cx) / r, dy = (y + 0.5 - cy) / r, q = 1 - dx * dx - dy * dy, o = (y * N + x) * 4, col = null, emit = false;
      if (q < 0) {
        var dd = Math.sqrt(dx * dx + dy * dy), kk = (dd - 1) * r;
        if (halo && kk < halo) {
          var side = hazeG ? 0.85 : clamp(0.45 + (dx * lx + dy * ly) * 0.9, 0.08, 1);
          if ((1 - kk / halo) * side > bay(x, y) * 0.9) { col = mix(haloC, NIGHT, 0.25); put(x, y, [col[0] * tint[0], col[1] * tint[1], col[2] * tint[2]]); continue; }
        }
        if (lk.g === 1 && Math.abs(dy) > 0.5 && kk < Math.max(1.2, r * 0.045) && Math.sin(dx * 9 + time * 1.3 + (dy > 0 ? 2 : 0)) > -0.2) { put(x, y, AUR[dy < 0 ? 0 : 1]); continue; }
        if (glowR && kk >= halo && kk < halo + 1.1) { put(x, y, AGC); continue; }
        if (lk.g === 5) { var al = dx * tx + dy * ty, pe = Math.abs(-dx * ty + dy * tx), wd = 0.8 * (1 - (al - 0.4) / 2.2); if (al > 0.4 && al < 2.5 && pe < wd && (1 - (al - 0.6) / 2.0) * (1 - pe / wd * 0.6) > bay(x + Math.floor(time * 3), y) * 0.8) put(x, y, mix(hazeC, [255, 255, 255], al < 1.3 ? 0.5 : 0.15)); }
        continue;
      }
      var nz = Math.sqrt(q), lam = dx * lx + dy * ly + nz * lz;
      var lon = Math.atan2(dx, nz) + rot, ti = Math.floor(((lon / 6.2832) % 1 + 1) % 1 * TW), tj = Math.min(TH - 1, Math.floor((Math.asin(clamp(dy, -1, 1)) / Math.PI + 0.5) * TH)), ix = tj * TW + ti;
      var k = tex.code[ix], v = 0.15 + 0.85 * clamp(lam, 0, 1) + tex.dv[ix] / 200, ramp = k === 1 ? pal.B : k === 2 ? WHITE_R : pal.A;
      if (kind === 'ice') v = v * 0.85 + 0.1;
      if (k >= 3) { col = GLOW[k === 3 ? 1 : k === 4 ? 2 : k === 5 ? 3 : 4]; emit = kind !== 'cloud' || lam < 0.15; if (!emit) col = null; }
      var cb = tex.cl ? tex.cl[tj * TW + (ti + cloff) % TW] : 0;
      if ((cb & 1) && lam > -0.05 && !emit) { ramp = WHITE_R; v = 0.35 + 0.6 * clamp(lam, 0, 1); }
      if (!col) {
        v = v * bright;
        if (lam < 0.02) v = Math.min(v, 0.08);
        col = shadeIdx(ramp, v, x, y);
        if (hazeG) col = mix(col, hazeC, lam > 0 ? 0.38 : 0.12);
        if (lam < 0.12 && lam > -0.02 && bay(x, y) > (lam + 0.02) * 7) col = mix(col, NIGHT, 0.55);
        if (lam < -0.02) col = mix(col, NIGHT, 0.6);
        col = [col[0] * tint[0], col[1] * tint[1], col[2] * tint[2]];
        if (halo && (1 - nz) < 0.12 && lam > 0.05) col = mix(col, at === 2 && !hazeG ? col : haloC, 0.3);
        if (lk.f === 7 && lam < 0.04 && (tex.cl[ix] & 2)) col = [255, 211, 110];
        if (lk.g === 4 && lam < 0.25 && (tex.cl[ix] & 4) && (still || h3(ti, tj, flash) > 0.55)) col = [222, 240, 255];
      }
      if (lk.g === 1) { var ab = Math.abs(dy), a0 = small ? 0.5 : r > 40 ? 0.7 : 0.64, wob = Math.sin(dx * 7 + time * 1.1) * 0.04; if (ab > a0 + wob && ab < (small ? 0.86 : r > 40 ? 0.79 : 0.8) + wob && (lam < 0.2 || bay(x, y) < 0.6)) col = AUR[dy < 0 ? 0 : 1]; }
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    /* 고리: 뒤쪽 반은 행성 뒤로, 앞쪽 반은 행성 위로. 차가우면 얼음(밝음), 따뜻하면 암석(어두움) */
    if (lk.r) {
      var icy = c.teq < 170, RC = icy ? [hex('#fff3d6'), hex('#b6c4f0'), hex('#8a7fd6')] : [hex('#e0b88a'), hex('#a87850'), hex('#6a4a3c')];
      var tl = lk.r === 3 ? -0.6 : -0.14, flat = lk.r === 3 ? 0.4 : 0.3, ct = Math.cos(tl), sn = Math.sin(tl);
      var bands = lk.r === 1 ? [[1.5, 1.6, 0]] : lk.r === 2 ? (r < 9 ? [[1.24, 1.68, 0]] : [[1.22, 1.4, 1], [1.47, 1.68, 0]]) : [[1.28, 1.62, 0]];
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
        var px = x + 0.5 - cx, py = y + 0.5 - cy, rx = px * ct + py * sn, ry = -px * sn + py * ct, rho = Math.hypot(rx, ry / flat) / r;
        if (rho < 1.1 || rho > 1.8) continue;
        var inDisc = px * px + py * py < (r + halo) * (r + halo); if (inDisc && ry < 0) continue;
        var gsc = Math.hypot(rx, ry) / Math.max(1e-6, Math.hypot(rx, ry / flat)) * r;
        for (var b = 0; b < bands.length; b++) {
          var B = bands[b], mid = (B[0] + B[1]) / 2, hw = Math.max((B[1] - B[0]) / 2 * gsc, 0.55);
          if (Math.abs(rho - mid) * gsc <= hw) { var rc = RC[B[2] + ((rho > mid && lk.r !== 1 && r > 9) ? 1 : 0)]; if (inDisc || ry > 0) rc = mix(rc, [255, 255, 255], 0.12); else rc = mix(rc, NIGHT, 0.25); put(x, y, [rc[0] * tint[0], rc[1] * tint[1], rc[2] * tint[2]]); break; }
        }
      }
    }
    /* 달: 기울어진 궤도를 돈다. 뒤쪽을 지날 때는 행성에 가린다 */
    for (var mi = 0; mi < lk.m; mi++) {
      var Rm = (mi ? 1.72 : 1.42) * r, th = still ? (mi ? 2.55 : 0.7) : (mi ? 2.55 + time * 0.23 : 0.7 + time * 0.4), mt = mi ? 0.42 : -0.3, mf = 0.34;
      var ex = Math.cos(th) * Rm, ey = Math.sin(th) * Rm * mf, mx = cx + ex * Math.cos(mt) - ey * Math.sin(mt), my = cy + ex * Math.sin(mt) + ey * Math.cos(mt);
      var mr = Math.max(mi ? 0.75 : 1, r * (mi ? 0.12 : 0.17)), back = Math.sin(th) < 0, MC = mi ? [hex('#f0c098'), hex('#8a5444')] : [hex('#e8e2f2'), hex('#7a7090')];
      for (y = Math.floor(my - mr - 1); y <= my + mr + 1; y++) for (x = Math.floor(mx - mr - 1); x <= mx + mr + 1; x++) {
        var ax = x + 0.5 - mx, ay = y + 0.5 - my; if (ax * ax + ay * ay > mr * mr + 0.2) continue;
        if (back && (x + 0.5 - cx) * (x + 0.5 - cx) + (y + 0.5 - cy) * (y + 0.5 - cy) < (r + halo) * (r + halo)) continue;
        var mc = (ax * lx + ay * ly) / mr > -0.25 || mr < 1.2 ? MC[0] : MC[1]; put(x, y, [mc[0] * tint[0], mc[1] * tint[1], mc[2] * tint[2]]);
      }
    }
    /* 장식: 행성 꼭대기에 선 작은 그림 */
    if (lk.f && lk.f < 7) {
      var sp = FSPR[lk.f], fs = Math.max(1, Math.min(4, Math.floor(r / 14))), bx = Math.round(cx + r * 0.26), by = Math.round(cy - r * 0.74);
      if (r < 10) { var tc = hex(FPAL[FTOP[lk.f]]); put(bx, by, hex(FPAL.w)); put(bx, by - 1, hex(FPAL.w)); put(bx, by - 2, tc); put(bx + 1, by - 2, tc); if (lk.f === 2 || lk.f === 6) put(bx - 1, by - 2, tc); }
      else for (var sy = 0; sy < 6; sy++) for (var sx = 0; sx < 5; sx++) { var ch = sp[sy][sx]; if (ch === '.') continue; var fc = hex(FPAL[ch]); for (var a = 0; a < fs; a++) for (var b2 = 0; b2 < fs; b2++) put(bx + (sx - 2) * fs + a, by + (sy - 5) * fs + b2, fc); }
      if (lk.f === 3 && !still && r >= 10 && Math.sin(time * 2.2) > 0) for (var bi = 1; bi < 5 * fs; bi++) if (bi % 2) put(bx + bi + fs, by - 5 * fs + (fs >> 1) - (bi >> 2), hex('#fff4c8'));
    }
    g.putImageData(img, 0, 0);
    if (still) { if (STATN++ > 400) { STAT = {}; STATN = 0; } STAT[key] = img; }
  }

  window.CosmicWorld = { draw: draw, look: look, lookInfo: lookInfo, randomLook: randomLook, palette: palette, featureIcon: featureIcon, kindOf: function (w) { return kindOf(calc(w)); }, LOOK_N: LOOK_N, LOOK_KEYS: LOOK_KEYS, describe: describe, calc: calc, norm: norm, STARS: STARS, TWINS: TWINS, starColor: starColor, skyColor: skyColor, visFrac: visFrac, hzOf: hzOf, lum: lum, yearText: yearText, fmt: fmtNum, STATE_NAMES: SN, ATM_NAMES: AN };
})();
