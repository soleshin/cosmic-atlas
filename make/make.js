/* COSMIC ATLAS · 내 행성 만들기
   별 · 거리 · 대기를 고르면 world.js 가 실제 물리로 온도와 모습을 계산하고, 이 파일은 그 행성의 지평선 장면을 픽셀로 그린다.
   올리기 = POST /api/guestbook {n, m, i, p:-1, k:'imagine', w:{s,a,at,nm}} */
(function () {
  'use strict';
  var CW = window.CosmicWorld, PX = window.CosmicPixel; if (!CW) return;
  var $ = function (id) { return document.getElementById(id); };
  var en = function () { return document.documentElement.getAttribute('data-lang') === 'en'; };
  var L = function (ko, e) { return en() ? e : ko; };
  var track = function (t, v) { try { window.caTrack && caTrack('ui', v == null ? { t: t } : { t: t, v: v }); } catch (e) {} };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var API = '/api/guestbook', K_LAST = 'cosmic-atlas-make-last', K_BADGE = 'cosmic-atlas-make-badges', K_WHO = 'cosmic-atlas-make-who';
  var get = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  var put = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  /* ---------- 거리 슬라이더: 0~1000 ↔ 0.01~50 AU (로그) ---------- */
  var LMIN = -2, LSPAN = Math.log10(50) + 2;
  var v2a = function (v) { return Math.pow(10, LMIN + v / 1000 * LSPAN); };
  var a2v = function (a) { return Math.round((Math.log10(a) - LMIN) / LSPAN * 1000); };
  var roundA = function (a) { return Math.round(clamp(a, 0.01, 50) * 1000) / 1000; };

  /* ---------- 상태 ----------
     mode: create(만들기 3단계) · home(내 행성) · lab(실험실, 저장 안 함) · visit(남의 행성 구경)
     내 행성은 이 기기에 산다: localStorage 'cosmic-atlas-myplanet' = { w, created, gb?(방명록 글 id) } */
  var K_MY = 'cosmic-atlas-myplanet', K_DRAFT = 'cosmic-atlas-make-draft', K_TOK = 'cosmic-atlas-guestbook-tok';
  function myLoad() { var o = get(K_MY, null); return o && o.w && CW.STARS[o.w.s] ? o : null; }
  function mySave(w, extra) {
    var o = myLoad() || { created: Date.now() }, k; o.w = w; if (extra) for (k in extra) o[k] = extra[k];
    put(K_MY, o); try { dispatchEvent(new CustomEvent('cosmic:myplanet', { detail: o })); } catch (e) {}
    syncPosts(o.w);
    return o;
  }
  var syncT = 0;
  function syncPosts(w) {      // 방명록에 올린 내 행성 글도 지금 모습으로 (글쓴이 토큰이 있는 글만, 서버는 행성 글만 바꾼다)
    clearTimeout(syncT);
    syncT = setTimeout(function () {
      var tk = get(K_TOK, {}) || {}, ids = Object.keys(tk).map(Number).sort(function (a, b) { return b - a; }).slice(0, 20);
      ids.reduce(function (pr, id) { return pr.then(function () {
        return fetch('/api/guestbook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ edit: id, tok: tk[id], w: w }) }).catch(function () {});
      }); }, Promise.resolve());
    }, 1200);
  }
  var main = $('main'), my = myLoad(), mode = 'create', step = 1, editing = false, visitIt = null, homeOK = false;
  var cur = CW.norm({ s: 'sun', a: 1, at: 1, nm: '' });
  var info = null, browsing = null;
  var big = function () { return (mode === 'create' && step > 1) || mode === 'home'; };
  var wOut = function () { return { s: cur.s, a: roundA(cur.a), at: cur.at, nm: (cur.nm || '').slice(0, 16), lk: CW.look(cur) }; };

  /* ---------- 색 도구 ---------- */
  var hx = function (c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; };
  var mix = function (a, b, p) { return [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p]; };
  var mul = function (a, k) { return [a[0] * k[0], a[1] * k[1], a[2] * k[2]]; };
  var sc = function (a, k) { return [a[0] * k, a[1] * k, a[2] * k]; };
  var css = function (c) { return 'rgb(' + Math.round(clamp(c[0], 0, 255)) + ',' + Math.round(clamp(c[1], 0, 255)) + ',' + Math.round(clamp(c[2], 0, 255)) + ')'; };
  var u32 = function (c) { return ((255 << 24) | (Math.round(clamp(c[2], 0, 255)) << 16) | (Math.round(clamp(c[1], 0, 255)) << 8) | Math.round(clamp(c[0], 0, 255))) >>> 0; };
  var bay = PX ? PX.bay : function () { return 0.5; };
  var fbm = PX ? PX.fbm : function () { return 0.5; };
  var hsh = PX ? PX.hsh : function (x, y) { var s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
  var R = function (a) { return a.map(hx); };
  var G = {     // 땅 팔레트(어두움 → 밝음)
    rock0: R(['#16121f', '#2c2636', '#4a4252', '#6e6474', '#9a8f9a', '#c7bcc0']),
    rock1: R(['#2a1424', '#5a2a26', '#8e4a30', '#c07444', '#e0a466', '#f6d29a']),
    rock2: R(['#2a1216', '#5c2a14', '#94481a', '#c87228', '#eaa244', '#ffd27a']),
    sea: R(['#081032', '#0e2a62', '#174c94', '#2a74bc', '#58a6dc', '#a8dcf4']),
    isle: R(['#14241e', '#24402c', '#3e6638', '#6e8e4a']),
    ice: R(['#2a3266', '#4a62a0', '#7c9cd0', '#b4d0f0', '#e2f0ff', '#ffffff']),
    frost: R(['#2c1c34', '#5c3a52', '#94606a', '#c89488', '#ecc8b4', '#fff0e4']),
    crust: R(['#0c0710', '#1a0e18', '#2a1620', '#3e2028']), glow: R(['#7a1408', '#c8320e', '#f26a1c', '#ffa83c', '#ffe08a', '#fffbe0'])
  };
  /* 생김새에서 고른 색조를 땅에도 입힌다(기본 색조 0 은 그대로) */
  function resamp(r, n) { var o = []; for (var i = 0; i < n; i++) { var f = i / (n - 1) * (r.length - 1), a = Math.floor(f), b = Math.min(r.length - 1, a + 1); o.push(mix(r[a], r[b], f - a)); } return o; }
  function groundPal(c) {
    var p = CW.palette(c.w); if (!p.c) return G;
    var o = {}, k; for (k in G) o[k] = G[k];
    if (p.kind === 'rock0') o.rock0 = resamp(p.A, 6); else if (p.kind === 'rock1') o.rock1 = resamp(p.A, 6); else if (p.kind === 'cloud') o.rock2 = resamp(p.B, 6);
    else if (p.kind === 'ocean') { o.sea = resamp(p.A, 6); o.isle = resamp(p.B, 4); } else if (p.kind === 'ice') o.ice = resamp(p.A, 6); else if (p.kind === 'frost') o.frost = resamp(p.A, 6);
    else if (p.kind === 'lava') { o.crust = resamp(p.A, 4); o.glow = resamp(p.B, 6); }
    return o;
  }
  var INK = hx('#07051a'), NIGHT = hx('#0b0826'), WHITE = [255, 255, 255];

  /* ---------- 장면 ---------- */
  var cv = $('mkScene'), g = cv.getContext('2d'), W = 130, H = 96, HY = 60, base = null, bandTex = null, fx = {};
  function size() {
    var w = cv.clientWidth || 360, s = w >= 600 ? 4 : 3;
    var nW = Math.max(96, Math.round(w / s)), nH = Math.round(nW * (w >= 600 ? 0.68 : 0.74));
    if (nW !== W || nH !== H || !base) { W = nW; H = nH; cv.width = W; cv.height = H; HY = Math.round(H * 0.62); return true; }
    return false;
  }
  function ramp(r, v, x, y) { var n = r.length, f = clamp(v, 0, 1) * (n - 1), i = Math.floor(f), fr = f - i; if (fr > 0.32 && bay(x, y) < (fr - 0.32) / 0.36) i++; return r[Math.min(n - 1, i)]; }

  /* 정적 바탕: 하늘 + 별 원반 + 땅. 설정이 바뀔 때만 다시 그린다 */
  function paintBase() {
    var c = info.calc, w = c.w, st = c.state, at = w.at, seed = (w.s === 'red' ? 3 : w.s === 'blue' ? 7 : 5) + (st.length * 1.7);
    var star = c.starRGB, tint = [0.45 + 0.55 * star[0] / 255, 0.45 + 0.55 * star[1] / 255, 0.45 + 0.55 * star[2] / 255];
    var ls = clamp(1 + 0.15 * Math.log(Math.max(1e-6, c.light)), 0.2, 1.08), hot = c.ts > 420;
    var bc = document.createElement('canvas'); bc.width = W; bc.height = H;
    var bg = bc.getContext('2d'), img = bg.createImageData(W, H), buf = new Uint32Array(img.data.buffer);
    /* 하늘 색 */
    var top, hor;
    if (at === 0) { top = hx('#04030c'); hor = hx('#0c0920'); }
    else if (at === 1) { var sk = c.skyRGB; top = mix(NIGHT, sc(sk, 0.62), ls); hor = mix(hx('#1a1240'), mix(sk, WHITE, 0.5), ls); hor = mix(hor, star, 0.18 * ls); }
    else { var hz = hot ? hx('#d89a48') : hx('#a86a30'); hz = mix(hz, star, 0.3); top = mix(NIGHT, sc(hz, 0.55), clamp(ls * 1.1, 0.25, 1)); hor = mix(hx('#2a1828'), mix(hz, WHITE, 0.25), clamp(ls * 1.1, 0.25, 1)); }
    if (st === 'lava') hor = mix(hor, hx('#ff5a1e'), at === 0 ? 0.25 : 0.4);
    if (c.vapor) { top = mix(top, hx('#5a1a10'), 0.4); hor = mix(hor, hx('#ff8a3c'), 0.5); }
    fx.dark = at === 0 ? 1 : clamp((0.62 - ls) * 2.2, 0, 1) * (at === 2 ? 0.3 : 1);
    var SKY = []; for (var i = 0; i < 9; i++) SKY.push(mix(top, hor, Math.pow(i / 8, 1.5)));
    for (var y = 0; y < HY + 2; y++) for (var x = 0; x < W; x++) buf[y * W + x] = u32(ramp(SKY, y / (HY + 1), x, y));
    /* 달(생김새에서 고른 수만큼) [상상] */
    var lk0 = CW.look(w, c); fx.lk = lk0;
    for (i = 0; i < lk0.m; i++) { var mx0 = Math.round(W * (i ? 0.36 : 0.2)), my0 = Math.round(HY * (i ? 0.2 : 0.34)), mr0 = (i ? 2.2 : 3.6) * W / 130, mcA = i ? hx('#f0c098') : hx('#e8e2f2'), mcB = i ? hx('#8a5444') : hx('#7a7090'); for (var mj = -4; mj <= 4; mj++) for (var mk = -4; mk <= 4; mk++) if (mk * mk + mj * mj <= mr0 * mr0 && my0 + mj < HY) buf[(my0 + mj) * W + mx0 + mk] = u32(mix(mk - mj * 0.4 > -mr0 * 0.25 ? mcA : mcB, hor, at ? 0.3 : 0)); }
    /* 별(먼 배경) */
    fx.bg = []; if (fx.dark > 0.05) for (i = 0; i < Math.round(W * H / 140); i++) { var bx = Math.floor(hsh(i * 1.3, 2.1) * W), by = Math.floor(hsh(i * 2.7, 5.3) * (HY - 4)); fx.bg.push({ x: bx, y: by, p: hsh(i, 9) * 6.28, c: hsh(i, 3) < 0.2 ? '#ffd6a0' : hsh(i, 4) < 0.5 ? '#c8bff5' : '#8a7fd6' }); }
    /* 별 원반: 크기 = 하늘에서 보이는 지름(지구에서 본 해 = 1)의 제곱근에 비례[표현] */
    var rs = clamp(2.5 * Math.sqrt(c.size) * W / 130, 0.4, W * 0.75), sx = Math.round(W * 0.68), sy = Math.round(HY * (rs > HY * 0.5 ? 0.62 : 0.42));
    fx.sx = sx; fx.sy = sy; fx.rs = rs;
    var cHi = mix(star, WHITE, 0.75), cMid = mix(star, WHITE, 0.25), cLo = star;
    var glow = at === 2 ? rs * 2.6 + 10 : rs * (at === 1 ? 2.1 : 1.45) + (at === 1 ? 5 : 2), R2 = Math.ceil(glow) + 1;
    for (var j = -R2; j <= R2; j++) for (var k = -R2; k <= R2; k++) {
      var X = sx + k, Y = sy + j; if (X < 0 || Y < 0 || X >= W || Y > HY + 1) continue;
      var d = Math.hypot(k + 0.5, j + 0.5) - 0.5, o = Y * W + X;
      if (at === 2) { var a2 = Math.pow(clamp(1 - d / glow, 0, 1), 1.6) * clamp(ls * 1.3, 0.3, 1); if (a2 > bay(X, Y) * 0.9) buf[o] = u32(mix(hor, cHi, Math.min(1, a2 * 1.2))); continue; }
      if (d <= rs) { var li = 1 - Math.pow(d / Math.max(rs, 0.8), 2) * (w.s === 'red' ? 0.55 : 0.35) + (bay(X, Y) - 0.5) * 0.12; buf[o] = u32(li > 0.8 ? cHi : li > 0.62 ? cMid : cLo); }
      else if (d < glow) { var a1 = Math.pow(1 - (d - rs) / (glow - rs), 1.8) * (at === 1 ? 0.95 : 0.7); if (a1 > bay(X, Y)) buf[o] = u32(mix(at === 1 ? hor : INK, cLo, a1 > 0.5 ? 0.75 : 0.45)); }
    }
    /* 땅 */
    var lit = function (col, v) { return sc(mul(col, tint), v); };
    var far = function (col) { return at === 0 ? col : mix(col, hor, 0.45); };
    var hf = [], hn = [];
    for (x = 0; x < W; x++) {
      var n1 = fbm(x * 0.035 + seed, seed * 0.7), n2 = fbm(x * 0.11 + seed * 2, 3.3);
      var amp = st === 'ocean' ? (n1 > 0.62 ? (n1 - 0.62) * 22 : 0) : st === 'lava' ? 2 + n1 * 9 + Math.max(0, 10 - Math.abs(x - W * 0.25) * 0.6) * (at === 0 ? 0 : 1) : st === 'frost' ? 3 + Math.pow(n1, 2) * 26 : st === 'ice' ? 2 + n1 * 10 : 2 + n1 * 14 + n2 * 4;
      hf.push(Math.round(amp * H / 96));
    }
    fx.cracks = []; fx.lavaPix = []; fx.sea = st === 'ocean';
    var gl2 = Math.max(ls, 0.5);                 // 땅은 너무 어둡지 않게(어두움은 하늘이 말해 준다)
    var cells = []; if (st === 'frost') for (i = 0; i < 90; i++) { var cZ = 1 / (0.07 + 0.93 * hsh(i, 7.7)); cells.push([(hsh(i, 1.1) - 0.5) * cZ * 3.4, cZ]); }   // 화면에 고르게 흩은 얼음 세포(명왕성 스푸트니크 평원)
    var G = groundPal(c), lk = CW.look(w, c);
    var GR = at === 0 ? G.rock0 : at === 2 ? G.rock2 : G.rock1;
    for (x = 0; x < W; x++) {
      for (y = HY - hf[x]; y < HY; y++) {          // 먼 산
        var shadeM = 0.5 + 0.3 * (fbm(x * 0.2 + 1.3, y * 0.2) - 0.5) + ((x + y * 0.5) % 9 < 4 ? 0.06 : 0) - (y - (HY - hf[x])) * 0.012, mc;
        if (st === 'ocean') mc = lit(ramp(G.isle, shadeM * 0.8, x, y), gl2);
        else if (st === 'lava') mc = lit(G.crust[2], 1);
        else if (st === 'frost') mc = lit(ramp(G.frost, shadeM * 0.55, x, y), gl2);
        else if (st === 'ice') mc = lit(ramp(G.ice, shadeM * 0.9, x, y), gl2);
        else mc = lit(ramp(GR, shadeM * 0.8, x, y), gl2);
        buf[y * W + x] = u32(far(mc));
      }
      for (y = HY; y < H; y++) {
        var z = (y - HY + 0.5) / (H - HY), o2 = y * W + x, col, v;
        var Z = 1 / (0.07 + z * 0.93), X = (x - W / 2) / W * Z * 3;      // 땅 위 좌표(원근): 멀수록 Z 가 크다
        var haze = at ? (1 - z) * (1 - z) * 0.55 : 0;
        if (st === 'ocean') {
          v = 0.3 + z * 0.4 + 0.1 * Math.sin(Z * 7 + fbm(X * 0.6, Z * 0.8) * 5);
          col = lit(ramp(G.sea, v, x, y), gl2); col = mix(col, hor, haze * 1.2);
        } else if (st === 'lava') {
          var n = fbm(X * 0.35 + 2, Z * 0.45), cr = Math.abs(fbm(X * 0.8 + 9, Z * 0.9) - 0.5);
          if (n > 0.62 - (c.ts > 2000 ? 0.12 : 0)) { col = G.glow[clamp(Math.round((n - 0.5) * 10), 1, 4)]; fx.lavaPix.push(o2); }
          else if (cr < 0.022 + z * 0.012) { col = G.glow[cr < 0.01 ? 3 : 2]; fx.cracks.push(o2); }
          else { col = ramp(G.crust, 0.25 + z * 0.55 + (n - 0.45) * 0.8, x, y); col = mix(col, G.glow[1], haze * 0.5 + 0.05); }
        } else if (st === 'ice') {
          var ck = Math.abs(fbm(X * 0.7 + 4, Z * 0.7) - 0.5), sg = Math.sin(Z * 5 + fbm(X * 0.4, Z * 0.3) * 6);
          v = 0.62 + z * 0.25 + (sg > 0.75 ? 0.12 : sg < -0.8 ? -0.1 : 0); if (ck < 0.012 + z * 0.006) v = 0.28;
          col = lit(ramp(G.ice, v, x, y), gl2); col = mix(col, hor, haze);
        } else if (st === 'frost') {
          var bd = 1e9, b2 = 1e9; for (i = 0; i < cells.length; i++) { var ex = cells[i][0] - X, ez = (cells[i][1] - Z) * 0.9, dd = ex * ex + ez * ez; if (dd < bd) { b2 = bd; bd = dd; } else if (dd < b2) b2 = dd; }
          v = 0.7 + z * 0.22 + (fbm(X, Z) - 0.5) * 0.2; if ((Math.sqrt(b2) - Math.sqrt(bd)) / Z < 0.05) v = 0.4;
          col = lit(ramp(G.frost, v, x, y), gl2); col = mix(col, hor, haze);
        } else {
          var nn = fbm(X * 0.5, Z * 0.5);
          if (at === 1) { var dn = Z * 1.3 + fbm(X * 0.25 + 4, Z * 0.2) * 3.2, fr2 = dn - Math.floor(dn); v = 0.36 + z * 0.24 + (fr2 < 0.55 ? 0.2 : 0) + (fr2 < 0.08 ? 0.1 : 0); }   // 모래 언덕: 별 쪽 비탈은 밝게
          else if (at === 2) { v = 0.42 + z * 0.28 + (nn - 0.5) * 0.35; if (Math.abs(fbm(X * 0.9 + 3, Z * 0.9) - 0.5) < 0.016 + z * 0.008) v -= 0.28; }   // 금성 같은 판 모양 바위
          else v = 0.4 + z * 0.3 + (nn - 0.5) * 0.45;
          col = lit(ramp(GR, v, x, y), gl2); col = mix(col, hor, haze * 0.8);
        }
        if (st !== 'ocean' && st !== 'lava' && hsh(x * 1.7, y * 2.3) < 0.006 + z * 0.01) { col = lit(GR === G.rock0 || st !== 'rock' ? (st === 'rock' ? G.rock0[1] : st === 'ice' ? G.ice[1] : G.frost[1]) : GR[1], gl2); if (y > HY) buf[o2 - W] = u32(lit(st === 'rock' ? GR[4] : st === 'ice' ? G.ice[5] : G.frost[5], gl2)); }   // 자갈 한 알 + 윗면 빛
        buf[o2] = u32(col);
      }
    }
    /* 크레이터(대기 없는 바위): 별 쪽(오른쪽) 안벽은 어둡고, 반대쪽 안벽과 바깥 테가 밝다 */
    if (at === 0 && st === 'rock') for (i = 0; i < 4; i++) {
      var cz = 0.25 + hsh(i, 4.4) * 0.65, cyy = Math.round(HY + cz * (H - HY)), cxx = Math.round(W * (0.12 + 0.76 * hsh(i, 8.8))), rx = (2.5 + cz * 9) * H / 96, ry = rx * (0.25 + cz * 0.12);
      if (Math.abs(cxx - W * 0.2) < rx + 4 && cz > 0.45) continue;
      for (j = -Math.ceil(ry) - 1; j <= ry + 1; j++) for (k = -Math.ceil(rx) - 1; k <= rx + 1; k++) {
        var X2 = cxx + k, Y2 = cyy + j; if (X2 < 0 || X2 >= W || Y2 < HY || Y2 >= H) continue;
        var e = Math.hypot(k / rx, j / ry); if (e > 1.15) continue;
        var cc = e > 0.95 ? (j < 0 ? G.rock0[4] : G.rock0[3]) : (k > rx * 0.15 + j * 0.3 ? G.rock0[1] : G.rock0[3]);
        buf[Y2 * W + X2] = u32(lit(cc, gl2));
      }
    }
    img && bg.putImageData(img, 0, 0);
    /* 탐험가 한 명(크기 비교용) — 별 반대쪽으로 그림자 */
    var ax = Math.round(W * 0.2), ay = Math.round(HY + (H - HY) * 0.62), body = lit(hx('#e8e4f0'), Math.max(0.6, ls)), dark = sc(body, 0.55);
    if (st === 'ocean') { for (j = 0; j < 4; j++) { bg.fillStyle = css(lit(j ? G.rock0[2 - (j > 2 ? 1 : 0)] : G.rock0[4], gl2)); bg.fillRect(ax - 3 - j * 2, ay + 1 + j, 7 + j * 4, 1); } bg.fillStyle = css(mix(lit(G.sea[5], gl2), WHITE, 0.4)); bg.fillRect(ax - 11, ay + 4, 2, 1); bg.fillRect(ax + 9, ay + 4, 3, 1); }   // 바위섬 + 물거품
    bg.fillStyle = css(sc(lit(at === 0 ? G.rock0[0] : hx('#1a1030'), 1), 1)); bg.fillRect(ax - 5, ay + 1, 5, 1);
    var A = [[2, 0, 'b'], [1, 1, 'b'], [2, 1, 'v'], [3, 1, 'b'], [1, 2, 'b'], [2, 2, 'b'], [3, 2, 'b'], [0, 3, 'b'], [1, 3, 'b'], [2, 3, 'b'], [3, 3, 'b'], [4, 3, 'd'], [1, 4, 'd'], [2, 4, 'b'], [3, 4, 'b'], [1, 5, 'b'], [3, 5, 'd'], [1, 6, 'd'], [3, 6, 'd']];
    A.forEach(function (p) { bg.fillStyle = css(p[2] === 'v' ? mix(star, WHITE, 0.3) : p[2] === 'd' ? dark : body); bg.fillRect(ax - 2 + p[0], ay - 6 + p[1], 1, 1); });
    if (lk.f && lk.f < 7) { var fc = document.createElement('canvas'); CW.featureIcon(fc, lk.f, 1); bg.drawImage(fc, ax + 6, ay - 5); }   // 대표 장식 [상상]
    base = bc;
    /* 구름 · 두꺼운 대기 띠 (움직이는 것) */
    fx.clouds = []; if (at === 1 && st !== 'lava' && st !== 'frost' && c.ts > 220) for (i = 0; i < 5; i++) fx.clouds.push({ x: hsh(i, 6.1) * W * 1.4, y: 4 + hsh(i, 2.9) * HY * 0.55, w: 8 + hsh(i, 1.5) * 18 * W / 130, sp: 0.4 + hsh(i, 3.3) * 0.8 });
    fx.cloudCol = mul(mix(WHITE, star, 0.25), [ls, ls, ls]); fx.cloudSh = mix(fx.cloudCol, hor, 0.45);
    bandTex = null;
    if (at === 2) {
      bandTex = document.createElement('canvas'); bandTex.width = W * 2; bandTex.height = HY;
      var tg = bandTex.getContext('2d'), ti = tg.createImageData(W * 2, HY), tb = new Uint32Array(ti.data.buffer), bcol = sc(mix(hot ? hx('#f0c070') : hx('#c88a40'), star, 0.25), clamp(ls * 1.15, 0.35, 1));
      for (y = 0; y < HY; y++) for (x = 0; x < W * 2; x++) { var q = Math.sin(y * 0.45 + fbm((x % W) * 0.04, y * 0.12) * 5) * 0.5 + 0.5, aa = q * (0.35 + 0.65 * (1 - y / HY)); tb[y * W * 2 + x] = (aa > 0.5 || (aa > 0.36 && bay(x, y) < (aa - 0.36) / 0.14)) ? u32(mix(bcol, hor, (1 - q) * 0.8)) : 0; }
      tg.putImageData(ti, 0, 0);
    }
    fx.hor = hor; fx.star = star; fx.ls = ls; fx.st = st; fx.at = at; fx.ice = st === 'ice' || st === 'frost';
  }

  function frame(t) {
    if (!base) return;
    g.drawImage(base, 0, 0);
    var i, x, y;
    if (fx.lk && fx.lk.g === 1) for (x = 0; x < W; x += 1) { var ah = 5 + 5 * Math.sin(x * 0.11 + (reduce ? 0 : t * 0.5)) + 3 * Math.sin(x * 0.31 - (reduce ? 0 : t * 0.8)), a0 = Math.round(HY * 0.12 + 4 * Math.sin(x * 0.05 + 1)); for (y = 0; y < ah; y++) if (bay(x, y + a0) < 0.75 - y / ah * 0.6) { g.fillStyle = y < 2 ? '#ff7ad9' : '#6effb0'; g.fillRect(x, a0 + y, 1, 1); } }   // 오로라
    if (fx.bg.length) for (i = 0; i < fx.bg.length; i++) { var s = fx.bg[i], b = reduce ? 0.7 : 0.5 + 0.5 * Math.sin(t * 1.4 + s.p); if (b * fx.dark < 0.3) continue; g.fillStyle = s.c; g.fillRect(s.x, s.y, 1, 1); }
    if (bandTex) { var off = reduce ? 0 : Math.floor(t * 2) % W; g.globalAlpha = 0.85; g.drawImage(bandTex, -off, 0); g.globalAlpha = 1; }
    if (fx.clouds.length) fx.clouds.forEach(function (c, k) {
      var cx = ((c.x + (reduce ? 0 : t * c.sp)) % (W + c.w * 2)) - c.w, cy = Math.round(c.y);
      for (var j = 0; j < 4; j++) { var ww = Math.round(c.w * (1 - Math.abs(j - 1.4) * 0.28)), x0 = Math.round(cx + (c.w - ww) / 2 + (j === 0 ? 2 : 0)); g.fillStyle = css(j >= 2 ? fx.cloudSh : fx.cloudCol); g.fillRect(x0, cy + j, ww, 1); }
    });
    if (fx.sea) {          // 물결 + 별빛 길
      var stc = css(mix(fx.star, WHITE, 0.6)), wc = css(mix(fx.hor, WHITE, 0.25));
      for (y = HY + 1; y < H; y++) {
        var z = (y - HY) / (H - HY), spread = fx.rs * 0.9 + 1 + z * 10;
        for (x = 0; x < W; x++) {
          var ph = Math.sin(x * (0.5 - z * 0.3) + y * 1.7 + t * 2.2) + Math.sin(x * 0.13 - t * 1.1 + y);
          if (Math.abs(x - fx.sx) < spread && ph > 1.0 - z * 0.3 && bay(x, y) < 0.6) { g.fillStyle = stc; g.fillRect(x, y, 1, 1); }
          else if (ph > 1.85 && (x * 3 + y) % 7 === 0) { g.fillStyle = wc; g.fillRect(x, y, 1, 1); }
        }
      }
    }
    if (fx.st === 'lava') {
      var flick = reduce ? 0 : t;
      for (i = 0; i < fx.lavaPix.length; i += 1) { var o = fx.lavaPix[i], px = o % W, py = (o / W) | 0, f = Math.sin(flick * 2.4 + hsh(px, py) * 6.28 + px * 0.15); if (f > 0.82) { g.fillStyle = f > 0.97 ? '#fffbe0' : '#ffe08a'; g.fillRect(px, py, 1, 1); } }
      for (i = 0; i < fx.cracks.length; i += 3) { var o3 = fx.cracks[i]; if (hsh(o3, Math.floor(flick * 6)) < 0.25) { g.fillStyle = '#ffd36e'; g.fillRect(o3 % W, (o3 / W) | 0, 1, 1); } }
      if (!reduce) for (i = 0; i < 14; i++) { var life = (t * 0.5 + hsh(i, 1)) % 1, ex = Math.round(hsh(i, 2) * W + Math.sin(t + i) * 2), ey = Math.round(H - life * (H - HY * 0.6)); g.fillStyle = life < 0.5 ? '#ffa83c' : '#c8320e'; g.fillRect(ex, ey, 1, 1); }
    }
    if (fx.ice && !reduce) {     // 반짝이는 얼음 · 내리는 눈(대기 있을 때)
      for (i = 0; i < 18; i++) { var sxp = Math.floor(hsh(i, 5) * W), syp = HY + 2 + Math.floor(hsh(i, 6) * (H - HY - 3)); if (Math.sin(t * 3 + i * 1.7) > 0.85) { g.fillStyle = '#ffffff'; g.fillRect(sxp, syp, 1, 1); } }
      if (fx.at > 0) for (i = 0; i < 22; i++) { var fl = (t * 0.08 + hsh(i, 8)) % 1, fx2 = Math.round((hsh(i, 9) * W + t * 3 + Math.sin(t + i) * 3) % W), fy = Math.round(fl * H); g.fillStyle = css(sc(mix(WHITE, fx.star, 0.2), Math.max(0.6, fx.ls))); g.fillRect(fx2, fy, 1, 1); }
    }
    if (!fx.ice && fx.st === 'rock' && fx.at === 1 && !reduce) {   // 모래 바람
      for (i = 0; i < 10; i++) { var dl = (t * 0.35 + hsh(i, 3)) % 1, dx = Math.round(dl * W * 1.2 - 10), dy = Math.round(HY + 3 + hsh(i, 4) * (H - HY - 6) + Math.sin(t * 2 + i) * 1.5); g.fillStyle = css(mix(fx.hor, WHITE, 0.2)); g.fillRect(dx, dy, 2, 1); }
    }
    if (fx.pop) {                 // 올리기 연출: 행성이 하늘 위로
      var p = (t - fx.pop.t0) / 1.6;
      if (p >= 1) fx.pop = null;
      else { var e = p * p, gx = fx.pop.x + (W * 0.12) * e, gy = fx.pop.y - (fx.pop.y + 20) * e, gs = fx.pop.c.width; for (i = 1; i < 10; i++) { g.globalAlpha = (1 - i / 10) * 0.8 * (1 - p); g.fillStyle = '#fff3d6'; g.fillRect(Math.round(gx + gs / 2 - i * 1.2 * (1 - e)), Math.round(gy + gs / 2 + i * 2.2), 1, 1); } g.globalAlpha = 1; g.drawImage(fx.pop.c, Math.round(gx), Math.round(gy)); }
    }
  }

  /* ---------- 위쪽 정보 ---------- */
  var gl = $('mkGlobe');
  function hud() {
    var d = info, tC = Math.round(d.tC);
    $('mkTemp').innerHTML = '<b>' + (tC > 0 ? '' : '') + tC + '<small>°C</small></b><span class="mk-state s-' + d.state + '">' + d.stateName + '</span>';
    $('mkName').textContent = cur.nm || '';
    $('mkKind').textContent = d.stateName + ' · ' + d.atmName;
    var c = d.calc, hzT = { in: L('안', 'inside'), hot: L('안쪽(뜨거움)', 'too close'), cold: L('바깥(차가움)', 'too far') }[d.hz]; if (d.hz === 'in' && (d.state === 'ice' || d.state === 'frost')) hzT = L('안 · 얼음', 'inside · frozen');
    var lockT = d.lock === 'no' ? L('낮과 밤', 'day & night') : L('한쪽만 낮', 'one side lit');
    $('mkStats').innerHTML =
      tile('yr', L('1년', '1 year'), d.yearText) +
      tile('sz', L('해 크기', 'Star size'), '×' + CW.fmt(d.starSize)) +
      tile('hz', L('생명가능지대', 'Habitable'), hzT, d.hzIn ? ' on' : '') +
      tile('lk', L('자전', 'Spin'), lockT, d.lock !== 'no' ? ' on2' : '');
    var dist = (cur.a >= 10 ? cur.a.toFixed(1) : cur.a >= 1 ? cur.a.toFixed(2) : cur.a >= 0.1 ? cur.a.toFixed(3) : cur.a.toFixed(3)) + ' AU';
    $('mkA').setAttribute('aria-valuetext', dist + ' · ' + tC + '°C · ' + d.stateName);
    cv.setAttribute('aria-label', L(d.starName + ', ' + dist + ', ' + d.atmName + ' — ' + d.line, d.starName + ', ' + dist + ', ' + d.atmName + ' — ' + d.line));
    $('mkDistV') && ($('mkDistV').textContent = dist);
    var tw = d.twin, b = $('mkTwin');
    b.innerHTML = '<canvas class="px" id="mkTwinC" aria-hidden="true"></canvas><span class="mk-tw-t"><small>' + (tw.close ? L('닮은 실제 행성', 'Real-world twin') : L('가장 가까운 실제 행성', 'Closest real world')) + '</small><b>' + esc(tw.name) + '</b></span><i aria-hidden="true"></i>';
    var tp = tw.data; CW.draw($('mkTwinC'), { s: tp.cls, a: tp.a * Math.sqrt(CW.lum(CW.STARS[tp.cls]) / CW.lum(tp.st)), at: tp.at, nm: tp.id }, 32, 0);
    if (!$('mkWhy').hidden) why();
  }
  function tile(k, lab, val, on) { return '<div class="mk-tile t-' + k + (on || '') + '"><small>' + lab + '</small><b>' + val + '</b></div>'; }
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  /* 계산 보기: [계산] [근사] [사실] 구분 */
  function why() {
    var d = info, c = d.calc, st = c.star, tw = d.twin.data, f = CW.fmt, tagC = '<span class="px-tag is-gold">' + L('계산', 'Calc') + '</span>', tagA = '<span class="px-tag">' + L('근사', 'Approx.') + '</span>', tagF = '<span class="px-tag is-ember">' + L('사실', 'Fact') + '</span>';
    var rows = [
      [tagC, L('평형 온도', 'Equilibrium temp.'), 'T<sub>eq</sub> = T<sub>★</sub>·√(R<sub>★</sub>/2a)·(1−A)<sup>¼</sup> = ' + st.T + '·√(' + st.R + 'R☉/2·' + f(cur.a) + 'AU)·(1−' + c.A.toFixed(2) + ')<sup>¼</sup> = <b>' + Math.round(c.teq) + ' K</b>'],
      [tagA, L('온실 효과', 'Greenhouse'), 'T<sub>s</sub> = T<sub>eq</sub>·(1+¾τ)<sup>¼</sup>, τ = ' + (c.tau >= 10 ? Math.round(c.tau) : c.tau.toFixed(2)) + ' → <b>' + Math.round(c.ts) + ' K (' + Math.round(c.tC) + '°C)</b>'],
      [tagC, L('받는 별빛', 'Starlight received'), 'S = L/a² = ' + f(c.L) + '/' + f(cur.a) + '² = <b>' + f(c.S) + L(' × 지구', ' × Earth') + '</b>'],
      [tagC, L('1년', 'Year'), 'P = √(a³/M<sub>★</sub>) = <b>' + d.yearText + '</b>'],
      [tagC, L('생명가능지대', 'Habitable zone'), f(d.hzRange[0]) + '–' + f(d.hzRange[1]) + ' AU' + (c.hz.extrap ? L(' (7,200 K 넘는 별은 외삽)', ' (extrapolated above 7,200 K)') : '') + ' · Kopparapu+2013'],
      [tagA, L('조석 고정까지', 'Time to tidal lock'), lockTime(d.tLockGyr) + ' · Gladman+1996'],
      [tagF, esc(d.twin.name), twinFact(tw)]
    ];
    if (c.runaway && (c.ts >= 273 && c.ts < 600) && cur.at > 0) rows.splice(2, 0, [tagA, L('바다', 'Oceans'), L('폭주 온실선보다 안쪽 → 물이 수증기가 되어 날아간다', 'Inside the runaway-greenhouse line → water boils off to space')]);
    if (d.hz === 'in' && (d.state === 'ice' || d.state === 'frost')) rows.splice(2, 0, [tagA, L('얼음 되먹임', 'Ice feedback'), L('생명가능지대 안이지만 얼었다 → 얼음이 별빛을 반사해 더 식는다 (눈덩이 지구)', 'Inside the habitable zone yet frozen → ice reflects starlight and cools the planet further (snowball Earth)')]);
    if (c.vapor) rows.splice(2, 0, [tagA, L('암석 증기', 'Rock vapour'), L('2,500 K 넘음 → 암석이 증발해 대기가 된다', 'Above 2,500 K → rock evaporates into the air')]);
    $('mkWhy').innerHTML = '<dl>' + rows.map(function (r) { return '<div><dt>' + r[0] + r[1] + '</dt><dd>' + r[2] + '</dd></div>'; }).join('') + '</dl>';
  }
  function lockTime(gyr) {
    var y = gyr * 1e9, f = CW.fmt;
    if (en()) return y >= 1e9 ? f(gyr) + ' Gyr' : y >= 1e6 ? f(y / 1e6) + ' Myr' : y >= 1e3 ? f(y / 1e3) + ' kyr' : f(Math.max(1, y)) + ' yr';
    return y >= 1e12 ? f(y / 1e12) + '조 년' : y >= 1e8 ? f(y / 1e8) + '억 년' : y >= 1e4 ? f(y / 1e4) + '만 년' : f(Math.max(1, y)) + '년';
  }
  function twinFact(p) {
    var y = CW.yearText(p.P, en()), kind = { s: L('평균 ', 'mean '), d: L('낮쪽 ', 'dayside '), e: L('평형 온도 ', 'equilibrium ') }[p.tk] || '';
    return kind + Math.round(p.tC) + '°C · ' + L('1년 = ', '1 yr = ') + y + ' · ' + CW.fmt(p.a) + ' AU · ' + L('받는 빛 ', 'light ') + CW.fmt(p.S) + '×' + (p.state === '?' ? L(' · 표면은 아직 모름', ' · surface unknown') : p.state === 'gas' ? L(' · 가스 행성', ' · gas giant') : '') + ' <small class="mk-cite">' + esc(p.src || '') + '</small>';
  }

  /* ---------- 거리 트랙(상태 색 + 생명가능지대) ---------- */
  var tc = $('mkTrack'), SC = { lava: '#ff6a2a', rock: '#c98a4e', ocean: '#3a8fd8', ice: '#cfe6ff', frost: '#e8c0b0' };
  function paintTrack() {
    var w = Math.max(60, Math.round((tc.clientWidth || 300) / 3)), h = 7; tc.width = w; tc.height = h; var tg = tc.getContext('2d');
    var hz = CW.hzOf(CW.STARS[cur.s]);
    for (var x = 0; x < w; x++) {
      var a = v2a((x + 0.5) / w * 1000), d = CW.calc({ s: cur.s, a: a, at: cur.at });
      tg.fillStyle = d.state === 'rock' && cur.at === 0 ? '#8c8290' : SC[d.state]; tg.fillRect(x, 3, 1, 4);
      if (a >= hz.inner && a <= hz.outer) { tg.fillStyle = '#55d3a6'; tg.fillRect(x, 0, 1, 2); }
    }
  }

  /* ---------- 고르기 단추 ---------- */
  function starIcon(T, r) { var c = document.createElement('canvas'), n = 15; c.width = c.height = n; c.className = 'px'; c.setAttribute('aria-hidden', 'true'); var x = c.getContext('2d'), col = CW.starColor(T); for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) { var d = Math.hypot(i - 7, j - 7); if (d <= r) { x.fillStyle = css(d < r * 0.45 ? mix(col, WHITE, 0.7) : col); x.fillRect(i, j, 1, 1); } else if (d < r + 2.6 && bay(i, j) < 0.55 - (d - r) * 0.18) { x.fillStyle = css(sc(col, 0.6)); x.fillRect(i, j, 1, 1); } } return c; }
  function atmIcon(k) { var c = document.createElement('canvas'), n = 15; c.width = c.height = n; c.className = 'px'; c.setAttribute('aria-hidden', 'true'); CW.draw(c, { s: 'sun', a: k === 2 ? 0.72 : k === 1 ? 1 : 1.52, at: k, nm: 'icon' + k }, n, 0); return c; }
  function buildPickers() {
    var sb = $('mkStars'); sb.textContent = '';
    ['red', 'sun', 'blue'].forEach(function (s) {
      var st = CW.STARS[s], b = document.createElement('button'); b.type = 'button'; b.className = 'mk-pick'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(cur.s === s));
      b.append(starIcon(st.T, s === 'red' ? 3 : s === 'sun' ? 4.2 : 5.2)); var sp = document.createElement('span'); sp.textContent = en() ? st.en : st.ko; b.append(sp);
      var sm = document.createElement('small'); sm.textContent = st.T.toLocaleString('en-US') + ' K'; b.append(sm);
      b.addEventListener('click', function () { if (cur.s === s) return;
        cur.a = roundA(cur.a * Math.sqrt(CW.lum(CW.STARS[s]) / CW.lum(CW.STARS[cur.s])));   // 같은 양의 빛을 받는 거리로 옮긴다 → 생명가능지대가 별 따라 움직이는 게 보인다
        cur.s = s; slider.value = a2v(cur.a); changed(); buildPickers(); track('make-star', s); settle(); });
      sb.append(b);
    });
    var ab = $('mkAtm'); ab.textContent = '';
    [0, 1, 2].forEach(function (k) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'mk-pick mk-pa'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(cur.at === k));
      b.append(atmIcon(k)); var sp = document.createElement('span'); sp.textContent = CW.ATM_NAMES[k][en() ? 1 : 0]; b.append(sp);
      b.addEventListener('click', function () { if (cur.at === k) return; cur.at = k; changed(); buildPickers(); track('make-atm', ['none', 'thin', 'thick'][k]); settle(); });
      ab.append(b);
    });
  }

  /* ---------- 바뀌면 ---------- */
  var lastState = null;
  function changed(noBase) {
    info = CW.describe(cur, en() ? 'en' : 'ko');
    if (lastState && lastState !== info.state && !big()) { cv.parentNode.classList.remove('flash'); void cv.offsetWidth; cv.parentNode.classList.add('flash'); }
    lastState = info.state;
    paintBase(); paintTrack(); hud();
    if (mode === 'lab') put(K_LAST, { s: cur.s, a: cur.a, at: cur.at });
    else if (mode === 'create') put(K_DRAFT, { w: wOut(), step: step, edit: editing ? 1 : 0 });
    $('mkLine').placeholder = linePh();
    if (mode === 'create' && step === 2) buildLook();
    if (reduce) paintStill();
  }
  var slider = $('mkA');
  slider.addEventListener('input', function () { cur.a = roundA(v2a(+slider.value)); changed(); });
  slider.addEventListener('change', function () { track('make-dist'); settle(); });

  /* ---------- 발견 배지 (분류 근거는 research.md) ---------- */
  var BADGES = [
    { id: 'first', ko: '첫 행성', en: 'First world', px: ['...y...', '..yyy..', 'yyywyyy', '.yywyy.', '.yy.yy.', 'y.....y', '.......'] },
    { id: 'hz', ko: '생명가능지대', en: 'Habitable zone', px: ['.......', '.g...g.', 'g.ggg.g', 'g.gtg.g', 'g.ggg.g', '.g...g.', '.......'] },
    { id: 'ocean', ko: '바다 행성', en: 'Ocean world', px: ['..ttt..', '.tbbbt.', 'tbbgbbt', 'tbggbbt', 'tbbbbbt', '.tbbbt.', '..ttt..'] },
    { id: 'lava', ko: '용암 행성', en: 'Lava world', px: ['..kkk..', '.kokkk.', 'kkookyk', 'kyokkok', 'kkkooyk', '.kkyok.', '..kkk..'] },
    { id: 'snow', ko: '눈덩이 행성', en: 'Snowball', px: ['..www..', '.wwwlw.', 'wwlwwww', 'wwwwwlw', 'wlwwwww', '.wwwww.', '..www..'] },
    { id: 'frost', ko: '얼어붙은 기체', en: 'Frozen-gas world', px: ['..ppp..', '.pwwpp.', 'pwwwppp', 'ppwppwp', 'pppppwp', '.pppwp.', '..ppp..'] },
    { id: 'lock', ko: '조석 고정', en: 'Tidally locked', px: ['..yyy..', '.yyykk.', 'yyyykkk', 'yyyykkk', 'yyyykkk', '.yyykk.', '..yyy..'] },
    { id: 'twin', ko: '실제 행성 재현', en: 'Real-world match', px: ['.......', 'yy...yy', 'yyy.yyy', '.yyyyy.', 'yyy.yyy', 'yy...yy', '.......'] }
  ];
  var BPAL = { y: '#ffd36e', o: '#ff8a4c', w: '#fff3d6', g: '#55d3a6', t: '#8fe3ff', b: '#2a74bc', k: '#2a1620', l: '#b4d0f0', p: '#e8c0b0' };
  var got = get(K_BADGE, {}) || {};
  function earned(d) {
    var c = d.calc, out = [];
    if (d.hzIn) out.push('hz');
    if (d.state === 'ocean') out.push('ocean');
    if (d.state === 'lava') out.push('lava');
    if (d.state === 'ice' && cur.at > 0 && d.hz !== 'hot' && cur.a <= c.hz.outer * 1.6) out.push('snow');
    if (d.state === 'frost') out.push('frost');
    if (d.lock !== 'no') out.push('lock');
    if (d.twin.d < 0.2 && d.twin.id !== 'earth') out.push('twin');
    return out;
  }
  function award(ids) {
    var fresh = ids.filter(function (id) { return !got[id]; });
    if (!fresh.length) return;
    fresh.forEach(function (id) { got[id] = Date.now(); track('make-badge', id); });
    put(K_BADGE, got); renderBadges(fresh);
    var b = BADGES.filter(function (x) { return x.id === fresh[0]; })[0], pop = $('mkPop');
    pop.innerHTML = ''; pop.append(spr(b.px, BPAL, 'mk-pop-i')); var s = document.createElement('span'); s.innerHTML = '<small>' + L('발견', 'Discovered') + '</small><b>' + esc(b[en() ? 'en' : 'ko']) + '</b>'; pop.append(s);
    pop.hidden = false; pop.classList.remove('show'); void pop.offsetWidth; pop.classList.add('show');
    clearTimeout(award.t); award.t = setTimeout(function () { pop.hidden = true; }, 2600);
  }
  function settle() { if (mode === 'create' || mode === 'lab') award(earned(info)); }
  function spr(rows, pal, cls) { var c = document.createElement('canvas'); c.width = c.height = rows.length; c.className = 'px' + (cls ? ' ' + cls : ''); c.setAttribute('aria-hidden', 'true'); var x = c.getContext('2d'); rows.forEach(function (r, y) { for (var i = 0; i < r.length; i++) if (r[i] !== '.') { x.fillStyle = pal[r[i]]; x.fillRect(i, y, 1, 1); } }); return c; }
  function renderBadges(fresh) {
    var ul = $('mkBadges'); ul.textContent = ''; var n = 0;
    BADGES.forEach(function (b) {
      var li = document.createElement('li'), on = !!got[b.id]; if (on) n++;
      li.className = 'mk-badge' + (on ? ' on' : '') + (fresh && fresh.indexOf(b.id) >= 0 ? ' new' : '');
      li.append(spr(b.px, on ? BPAL : { y: '#3a2f6a', o: '#3a2f6a', w: '#3a2f6a', g: '#3a2f6a', t: '#3a2f6a', b: '#2a2260', k: '#2a2260', l: '#3a2f6a', p: '#3a2f6a' }));
      var s = document.createElement('span'); s.textContent = on ? b[en() ? 'en' : 'ko'] : '?'; li.append(s); li.title = b[en() ? 'en' : 'ko'];
      li.setAttribute('aria-label', (on ? '' : L('아직 못 찾음: ', 'Not found yet: ')) + b[en() ? 'en' : 'ko']);
      ul.append(li);
    });
    $('mkBadgeN').textContent = n + ' / ' + BADGES.length;
  }

  /* ---------- 이름 뽑기: 실제 명명법(별 이름 + 발견 순서 b, c, d…) ---------- */
  var PRE = ['Kepler-', 'TOI-', 'K2-', 'GJ ', 'HD ', 'LHS ', 'WASP-', 'Gliese ', 'TRAPPIST-', 'KOI-'];
  function rollName() {
    var who = ($('mkWho').value || '').trim(), letter = 'bcdefgh'[Math.floor(Math.random() * 7)];
    if (who && Math.random() < 0.35) return Array.from(who).slice(0, 10).join('') + '-' + (1 + Math.floor(Math.random() * 99)) + ' ' + letter;
    var p = PRE[Math.floor(Math.random() * PRE.length)], num = p === 'TRAPPIST-' ? (2 + Math.floor(Math.random() * 8)) : Math.floor(10 + Math.random() * (p === 'HD ' ? 220000 : 4000));
    return (p + num + ' ' + letter).slice(0, 16);
  }
  var PH = {
    lava: [['밤에는 땅의 금이 등불처럼 빛난다', 'At night the cracks in the ground glow like lanterns'], ['녹은 바위 바다 위로 금속 눈이 내린다', 'Metal snow falls over a sea of molten rock']],
    rock: [['바람이 모래로 별의 노래를 쓴다', 'The wind writes the star’s song in sand'], ['그림자가 아주 길고 아주 검다', 'Shadows here are very long and very black']],
    ocean: [['파도가 별빛에 맞춰 출렁인다', 'The waves sway in time with the starlight'], ['섬마다 다른 색 해가 진다', 'Every island has a different-coloured sunset']],
    ice: [['얼음 밑에서 무언가 노래한다', 'Something sings beneath the ice'], ['발자국이 백 년 동안 남는다', 'Footprints stay for a hundred years']],
    frost: [['질소 눈사람은 해가 뜨면 사라진다', 'Nitrogen snowmen vanish at sunrise'], ['별이 너무 멀어 낮에도 별자리가 보인다', 'The star is so far that constellations show at noon']]
  };
  function linePh() { var a = PH[info.state] || PH.rock, i = Math.floor(cur.a * 7) % a.length; return a[i][en() ? 1 : 0] + '…'; }
  $('mkDice').append(spr(['.lllll.', 'lwwwwwl', 'lwkwkwl', 'lwwwwwl', 'lwkwkwl', 'lwwwwwl', '.lllll.'], { l: '#b6aeea', w: '#fff3d6', k: '#07051a' }));
  $('mkDice').addEventListener('click', function () { cur.nm = rollName(); $('mkNm').value = cur.nm; hud(); this.classList.remove('roll'); void this.offsetWidth; this.classList.add('roll'); });
  $('mkNm').addEventListener('input', function () { cur.nm = this.value.slice(0, 16); $('mkName').textContent = cur.nm; put(K_DRAFT, { w: wOut(), step: step, edit: editing ? 1 : 0 }); });
  $('mkWho').value = get(K_WHO, '') || '';

  /* ---------- 생김새 고르기(②): 종류 탭 + 견본 칩. 물리와 어긋나는 칩은 잠기고 이유 한 줄 ---------- */
  var LKEYS = ['c', 'p', 'r', 'm', 'g', 'f'], LTAB = 'c';
  var LT = { c: ['색', 'Color'], p: ['무늬', 'Pattern'], r: ['고리', 'Ring'], m: ['달', 'Moons'], g: ['빛', 'Glow'], f: ['장식', 'Decor'] };
  var LPIC = {
    c: ['.......', '.rr.yy.', '.rr.yy.', '.......', '.tt.pp.', '.tt.pp.', '.......'], p: ['..www..', '.lllll.', 'wwwwwww', 'lllllll', 'wwwwwww', '.lllll.', '..www..'],
    r: ['.......', '..yyy..', 'lyyyyyl', 'lllllll', '.yyyyl.', '..yyy..', '.......'], m: ['.......', '.yyy...', 'yyyyy..', 'yyyyy.w', 'yyyyyww', '.yyy...', '.......'],
    g: ['t.ttt.t', '.t...t.', 't.yyy.t', 't.yyy.t', 't.yyy.t', '.t...t.', 't.ttt.t'], f: ['.wrrr..', '.wrrrr.', '.wrrr..', '.w.....', '.w.....', '.w.....', 'www....']
  };
  var TPAL = { y: '#ffd36e', o: '#ff8a4c', w: '#fff3d6', p: '#ff9ec4', l: '#b6aeea', t: '#7fe0d0', r: '#ff6b6b' };
  function buildLook() {
    var inf = CW.lookInfo(cur, en() ? 'en' : 'ko'); cur.lk = inf.look;
    var tabs = $('mkTabs'), chips = $('mkChips'), note = $('mkLockWhy'); tabs.textContent = ''; chips.textContent = '';
    LKEYS.forEach(function (k) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'mk-tab'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(LTAB === k));
      b.append(spr(LPIC[k], TPAL)); var sp = document.createElement('span'); sp.textContent = LT[k][en() ? 1 : 0]; b.append(sp);
      if (cur.lk[k]) b.classList.add('set');
      b.addEventListener('click', function () { LTAB = k; buildLook(); });
      tabs.append(b);
    });
    chips.setAttribute('aria-label', LT[LTAB][en() ? 1 : 0]);
    inf.opts[LTAB].forEach(function (o) {
      var b = document.createElement('button'), c = document.createElement('canvas'), on = cur.lk[LTAB] === o.v; b.type = 'button'; b.className = 'mk-chip' + (o.lock ? ' locked' : '');
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(on)); b.setAttribute('aria-label', o.name + (o.lock ? ' · ' + o.lock : '')); b.title = o.name; if (o.lock) b.setAttribute('aria-disabled', 'true');
      if (LTAB === 'f') CW.featureIcon(c, o.v, 2);
      else { var lk = { c: cur.lk.c, p: cur.lk.p }; lk[LTAB] = o.v; CW.draw(c, { s: cur.s, a: cur.a, at: cur.at, nm: '', lk: lk }, 26); }
      c.className = 'px'; c.setAttribute('aria-hidden', 'true'); b.append(c);
      b.addEventListener('click', function () {
        if (o.lock) { note.textContent = o.lock; note.className = 'mk-lockwhy is-lock'; b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); track('make-look', LTAB + o.v + '-locked'); return; }
        cur.lk[LTAB] = o.v; track('make-look', LTAB + o.v); put(K_DRAFT, { w: wOut(), step: step, edit: editing ? 1 : 0 }); buildLook(); if (reduce) paintStill();
      });
      chips.append(b);
    });
    var sel = inf.opts[LTAB][cur.lk[LTAB]]; note.className = 'mk-lockwhy'; note.textContent = sel ? sel.name : '';
  }
  $('mkLookDice').append(spr(['.lllll.', 'lwwwwwl', 'lwkwkwl', 'lwwwwwl', 'lwkwkwl', 'lwwwwwl', '.lllll.'], { l: '#b6aeea', w: '#fff3d6', k: '#07051a' }));
  $('mkLookDice').addEventListener('click', function () { cur.lk = CW.randomLook(cur); track('make-look', 'dice'); put(K_DRAFT, { w: wOut(), step: step, edit: editing ? 1 : 0 }); buildLook(); this.classList.remove('roll'); void this.offsetWidth; this.classList.add('roll'); if (reduce) paintStill(); });

  /* ---------- 위 띠 · 단계 점 · 화면 바꾸기 ---------- */
  var STEPS = [['별 · 거리 · 대기', 'Star · Orbit · Air'], ['생김새', 'Look'], ['이름', 'Name']];
  function btn(cls, ko, e, fn) { var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = L(ko, e); b.addEventListener('click', fn); return b; }
  function buildBar() {
    var bar = $('mkBar'); bar.textContent = ''; bar.className = 'mk-bar is-' + mode;
    if (mode === 'create') {
      var ol = document.createElement('ol'); ol.className = 'mk-steps';
      STEPS.forEach(function (s, i) {
        var li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.className = 'mk-step' + (i + 1 === step ? ' on' : i + 1 < step ? ' done' : '');
        b.innerHTML = '<i>' + (i + 1) + '</i><span>' + s[en() ? 1 : 0] + '</span>'; if (i + 1 === step) b.setAttribute('aria-current', 'step');
        b.addEventListener('click', function () { if (i + 1 !== step) go('create', i + 1); }); li.append(b); ol.append(li);
      });
      bar.append(ol);
      if (editing) bar.append(btn('mk-barbtn', '취소', 'Cancel', function () { editing = false; put(K_DRAFT, null); go('home'); }));
    } else if (mode === 'home') {
      var h = document.createElement('b'); h.className = 'mk-bartitle'; h.textContent = L('내 행성', 'My planet'); bar.append(h);
      bar.append(btn('mk-barbtn', '생김새 변경', 'Edit look', function () { editing = true; cur = CW.norm(my.w); go('create', 2); track('make-edit'); }));
      bar.append(btn('mk-barbtn', '실험실', 'Lab', function () { go('lab'); track('make-lab'); }));
    } else if (mode === 'lab') {
      bar.append(btn('mk-barbtn is-back', '내 행성', 'My planet', function () { go('home'); }));
      var lb = document.createElement('b'); lb.className = 'mk-bartitle'; lb.innerHTML = esc(L('실험실', 'Lab')) + ' <small>' + esc(L('저장 안 함', 'not saved')) + '</small>'; bar.append(lb);
    } else if (mode === 'visit') {
      var a = document.createElement('a'); a.className = 'mk-barbtn is-back'; a.href = './index.html'; a.textContent = my ? L('내 행성', 'My planet') : L('행성 만들기', 'Make a planet'); bar.append(a);
      var vb = document.createElement('b'); vb.className = 'mk-bartitle'; vb.textContent = visitIt ? (visitIt.w.nm || L('이름 없는 행성', 'Unnamed planet')) : ''; bar.append(vb);
    }
  }
  function buildNav() {
    var nav = $('mkNav'); nav.textContent = ''; nav.hidden = mode !== 'create'; if (nav.hidden) return;
    if (step > 1) nav.append(btn('px-btn is-ghost', '뒤로', 'Back', function () { go('create', step - 1); }));
    if (step < 3 && !(editing && step === 2)) nav.append(btn('px-btn mk-next', '다음', 'Next', function () { go('create', step + 1); }));
    else nav.append(btn('px-btn mk-next', editing ? '저장' : '완성', editing ? 'Save' : 'Finish', finish));
  }
  function mountHome() {
    var root = $('homeRoot'), H = window.CosmicHome; homeOK = false;
    if (H && typeof H.unmount === 'function') { try { H.unmount(); } catch (e) {} }
    if (mode === 'home' && H && typeof H.mount === 'function') { try { root.textContent = ''; root.hidden = false; H.mount(root, my); homeOK = true; } catch (e) { root.textContent = ''; } }
    else if (mode === 'visit' && visitIt && H && typeof H.visit === 'function') { try { root.textContent = ''; root.hidden = false; H.visit(root, visitIt); homeOK = true; } catch (e) { root.textContent = ''; } }
    else root.textContent = '';
    root.hidden = !homeOK;
  }
  function layout(keep) {
    var c = mode === 'create', b = big();
    main.setAttribute('data-mode', mode); main.setAttribute('data-step', c ? step : ''); main.classList.toggle('is-big', b);
    if (!keep) mountHome();
    main.classList.toggle('has-home', homeOK);
    $('mkView').hidden = homeOK; cv.hidden = b; $('mkBigBox').hidden = !b;
    $('mkStats').hidden = (c && step === 2) || homeOK;
    $('mkPhys').hidden = !((c && step === 1) || mode === 'lab');
    $('mkLook').hidden = !(c && step === 2);
    $('mkNameBox').hidden = !(c && step === 3);
    $('mkTwin').hidden = (c && step > 1); if ($('mkTwin').hidden) { $('mkWhy').hidden = true; $('mkTwin').setAttribute('aria-expanded', 'false'); }
    $('mkForm').hidden = !(mode === 'home' && !my.gb);
    $('mkPosted').hidden = !(mode === 'home' && my.gb);
    $('mkVisit').hidden = mode !== 'visit' || homeOK;
    $('mkBadgeBox').hidden = (c && step > 1) || mode === 'visit';
    $('mkOthBox').hidden = !others.length || (c && step > 1);
    buildBar(); buildNav();
    if (b) { var bs = $('mkBigStar'); bs.textContent = ''; var st = CW.STARS[cur.s]; bs.append(starIcon(st.T, cur.s === 'red' ? 3 : cur.s === 'sun' ? 4.2 : 5.2)); }
    if (mode === 'visit' && visitIt) {
      $('mkVisitBy').textContent = (visitIt.n || L('익명', 'Anonymous'));
      $('mkVisitLine').textContent = visitIt.m || '';
      $('mkVisitRe').href = '../guestbook/index.html?id=' + visitIt.id;
      $('mkVisitMake').hidden = !!my;
    }
    if (mode === 'home' && my.gb) $('mkPostedA').href = '../guestbook/index.html?id=' + my.gb;
  }
  function go(m, s) {
    var from = mode; mode = m; if (m === 'create') step = clamp(s || 1, 1, 3);
    if (m === 'home') { my = myLoad() || my; cur = CW.norm(my.w); }
    if (m === 'lab') { var last = get(K_LAST, null); cur = CW.norm(from === 'lab' && last ? last : { s: my.w.s, a: my.w.a, at: my.w.at }); delete cur.lk; cur.nm = ''; }
    if (m === 'create' && step === 3) $('mkNm').value = cur.nm || '';
    slider.value = a2v(cur.a); lastState = null;
    layout(); if (size()) base = null; changed(); buildPickers();
    if (from !== m || m === 'create') { try { scrollTo(0, 0); } catch (e) {} }
  }

  /* ---------- 완성: 이 기기에 저장 + 한 줄 축하 ---------- */
  function finish() {
    var nm = $('mkNm').value.replace(/\s+/g, ' ').trim() || (cur.nm || '').trim(); if (!nm) nm = rollName();
    cur.nm = nm.slice(0, 16);
    var first = !my, was = editing; my = mySave(wOut()); editing = false; put(K_DRAFT, null);
    track('make-done', was ? 'edit' : 'new');
    go('home');
    if (first) {
      try { window.CosmicFun && CosmicFun.unlock && CosmicFun.unlock('my-planet'); } catch (e) {}
      celebrate(); award(['first'].concat(earned(info)));
    }
  }
  function celebrate() {
    var box = document.createElement('div'); box.className = 'mk-cele'; box.setAttribute('role', 'status');
    var fxc = document.createElement('canvas'), pc = document.createElement('canvas'), p = document.createElement('p');
    fxc.className = 'px mk-cele-fx'; pc.className = 'px mk-cele-p'; p.innerHTML = '<b>' + esc(my.w.nm || '') + '</b><span>' + esc(L('행성 완성. 우주에 주소가 하나 늘었습니다.', 'Planet complete. The universe has one more address.')) + '</span>';
    box.append(fxc, pc, p); document.body.append(box);
    var Wc = Math.ceil(innerWidth / 4), Hc = Math.ceil(innerHeight / 4); fxc.width = Wc; fxc.height = Hc; var x = fxc.getContext('2d'), t1 = performance.now(), COL = ['#ffd36e', '#ff8a4c', '#fff3d6', '#8fe3ff', '#ff9ec4', '#b6aeea'];
    var parts = []; for (var i = 0; i < 70; i++) { var a = hsh(i, 1.7) * 6.2832, v = 18 + hsh(i, 3.1) * 46; parts.push([Math.cos(a) * v, Math.sin(a) * v - 14, COL[i % COL.length], hsh(i, 5) < 0.3]); }
    CW.draw(pc, my.w, 120, 0);
    var end = function () { if (box.parentNode) box.remove(); };
    box.addEventListener('click', end);
    if (reduce) { setTimeout(end, 1800); return; }
    (function tick(ts) {
      var t = (ts - t1) / 1000; if (!box.parentNode) return; if (t > 2.6) return end();
      x.clearRect(0, 0, Wc, Hc);
      parts.forEach(function (q) { var px = Wc / 2 + q[0] * t, py = Hc * 0.42 + q[1] * t + 16 * t * t; x.fillStyle = q[2]; if (q[3]) { x.fillRect(Math.round(px) - 1, Math.round(py), 3, 1); x.fillRect(Math.round(px), Math.round(py) - 1, 1, 3); } else x.fillRect(Math.round(px), Math.round(py), 1, 1); });
      CW.draw(pc, my.w, 120, t + 0.01);
      requestAnimationFrame(tick);
    })(t1);
  }

  /* ---------- 방명록에 소개하기: POST {n, m, i:0, p:-1, k:'imagine', w} — 한 번 올리면 다시 권하지 않는다 ---------- */
  function status(t) { $('mkStatus').textContent = t || ''; }
  function nudge(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); el.focus(); }
  $('mkForm').addEventListener('submit', function (e) {
    e.preventDefault(); status(''); if (!my) return;
    var m = $('mkLine').value.replace(/\s+/g, ' ').trim(), n = $('mkWho').value.replace(/\s+/g, ' ').trim();
    if (!m) { nudge($('mkLine')); return; }
    put(K_WHO, n);
    var bt = $('mkGo'); bt.disabled = true;
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ n: n, m: m, i: 0, p: -1, k: 'imagine', w: my.w, hp: $('mkForm').elements.hp.value }) })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }, function () { return { s: r.status, j: {} }; }); })
      .then(function (r) {
        bt.disabled = false;
        if (r.s === 200 && r.j.ok && r.j.item) {
          my = mySave(my.w, { gb: r.j.item.id }); track('make-post');
          if (r.j.tok) { var tk = get(K_TOK, {}) || {}; tk[r.j.item.id] = r.j.tok; put(K_TOK, tk); }     // 방명록에서 내 글로 알아보고 고치거나 지울 수 있게
          try { window.CosmicFun && CosmicFun.addDust && CosmicFun.addDust(5, 'make-post'); } catch (e2) {}
          $('mkLine').value = ''; layout(true); return;
        }
        if (r.s === 429) return status(r.j.error === 'daily' ? L('하루 등록 한도에 도달했습니다.', 'Daily limit reached.') : L('30초 뒤에 다시 보낼 수 있습니다. 빛도 달까지 1.3초는 걸립니다.', 'Available again in 30 seconds. Even light takes 1.3 s to reach the Moon.'));
        if (r.s === 400 && r.j.error === 'blocked') return status(L('링크와 거친 표현은 등록되지 않습니다.', 'Links and abusive words are not accepted.'));
        status(L('등록되지 않았습니다.', 'Not posted.'));
      })
      .catch(function () { bt.disabled = false; status(L('연결되지 않았습니다.', 'No connection.')); });
  });

  /* ---------- 다른 사람들 행성: 누르면 그 행성 구경(?visit=글 id) ---------- */
  var others = [];
  function loadOthers() {
    fetch(API, { headers: { Accept: 'application/json' } }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) { others = (j.items || []).filter(function (it) { return it && it.w && it.w.s && !it.r && !(visitIt && it.id === visitIt.id); }).slice(0, 12); renderOthers(); layout(true); })
      .catch(function () {});
  }
  function renderOthers() {
    var ul = $('mkOthers'); ul.textContent = '';
    others.forEach(function (it) {
      var li = document.createElement('li'), a = document.createElement('a'); a.className = 'mk-card'; a.href = './index.html?visit=' + it.id;
      var c = document.createElement('canvas'); CW.draw(c, it.w, 48, 0); a.append(c);
      var s = document.createElement('span'); s.textContent = it.w.nm || '—'; a.append(s);
      var d = CW.describe(it.w, en() ? 'en' : 'ko'), sm = document.createElement('small'); sm.textContent = Math.round(d.tC) + '°C'; a.append(sm);
      a.setAttribute('aria-label', (it.w.nm || '') + ' · ' + d.line); a.addEventListener('click', function () { track('make-browse'); }); li.append(a); ul.append(li);
    });
  }

  /* ---------- 남의 행성 구경: ?visit=<방명록 글 id> (읽기 전용) ---------- */
  function startVisit(id) {
    fetch(API + '?id=' + id, { headers: { Accept: 'application/json' } }).then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok || !j.item || !j.item.w) throw 0;
        visitIt = j.item; visitIt.w = CW.norm(visitIt.w); cur = CW.norm(visitIt.w); track('make-visit');
        document.title = (cur.nm || L('행성', 'Planet')) + ' — COSMIC ATLAS';
        go('visit'); loadOthers();
      })
      .catch(function () { $('mkGone').hidden = false; $('mkGoneA').textContent = my ? L('내 행성', 'My planet') : L('행성 만들기', 'Make a planet'); main.setAttribute('data-mode', 'gone'); });
  }

  /* ---------- 돌리기 ---------- */
  var t0 = performance.now(), lastF = 0, vis = true, bigC = $('mkBig');
  var now = function () { return (performance.now() - t0) / 1000; };
  var glN = function () { return mode === 'visit' ? 48 : 22; };
  function paintStill() { if (homeOK) return; if (big()) CW.draw(bigC, cur, 120, 0); else { frame(1); CW.draw(gl, cur, glN(), 0); } }
  function loop(ts) {
    requestAnimationFrame(loop);
    if (!vis || homeOK || !info || ts - lastF < 1000 / 13) return; lastF = ts;
    var t = now() + 0.01;
    if (big()) CW.draw(bigC, cur, 120, t); else { frame(t); CW.draw(gl, cur, glN(), t); }
  }
  document.addEventListener('visibilitychange', function () { vis = !document.hidden; });
  var rz; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (!info || big() || homeOK) return; if (size()) { paintBase(); } paintTrack(); if (reduce) frame(1); }, 120); });

  var lastLang = null, ready = false;
  function relang() {
    if (!ready || mode === 'gone') return;
    var l = en() ? 'en' : 'ko'; if (l === lastLang) return; lastLang = l;
    layout(homeOK); buildPickers(); renderBadges(); changed(); renderOthers();
  }
  addEventListener('cosmic:lang', relang);
  new MutationObserver(relang).observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] });
  $('mkTwin').addEventListener('click', function () { var w = $('mkWhy'), open = w.hidden; w.hidden = !open; this.setAttribute('aria-expanded', String(open)); if (open) why(); });

  function boot() {
    ready = true; lastLang = en() ? 'en' : 'ko';
    $('mkWho').value = get(K_WHO, '') || '';
    renderBadges();
    var vid = parseInt(new URLSearchParams(location.search).get('visit'), 10);
    if (vid > 0) { main.setAttribute('data-mode', 'load'); startVisit(vid); }
    else if (my) { go('home'); loadOthers(); }
    else { var dr = get(K_DRAFT, null); if (dr && dr.w && !dr.edit) { cur = CW.norm(dr.w); step = clamp(+dr.step || 1, 1, 3); } go('create', step); loadOthers(); }
    if (!reduce) requestAnimationFrame(loop);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.CosmicMake = { planet: myLoad, save: function (w) { my = mySave(CW.norm(w)); return my; } };
})();
