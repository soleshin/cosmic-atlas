'use strict';
/* COSMIC ATLAS note pages: the per-planet pixel header art.
   Art rules (SITE_SPEC): low-res buffer, one art pixel = --u CSS px, nearest scaling,
   ≤16 colours per scene, steps by 4×4 Bayer dithering or flat colour. Each planet has its own palette and style.
   The scenes move (about 14 frames a second) with motion taken from each note's own science. */
(() => {
  /* ---------- header art ---------- */
  const CP = window.CosmicPixel;
  const arts = document.querySelectorAll('canvas[data-note-art]');
  if (!CP || !arts.length) return;
  const { bay, hex2u, pick, fbm, hsh } = CP;
  const TAU = Math.PI * 2;

  const PAL = {
    // flat NES-like: hard colour rings, checker dither only at the edge of the glow, a spectrum bar with gaps
    'green-star': ['#07051a', '#0e1f1a', '#1f5a33', '#3f8f3f', '#8fd14f', '#c8eb85', '#eefbd2', '#fffbea', '#6a3fc0', '#2f5fe0', '#2fc0d0', '#5fe04f', '#f0e040', '#ff9030', '#e03020'],
    // heavy Bayer dithering, pastel haze, crystal flecks
    'salt-clouds': ['#07051a', '#1c1030', '#3a1f4f', '#6b3a6e', '#a8608f', '#d98ab0', '#f6b8d4', '#ffe0ee', '#fffbea', '#b8f3ff', '#e6e0ff'],
    // painterly pixel: warm bands, backlit puffy atmosphere in front of its star, sand streaks
    'sand-cycle': ['#07051a', '#1d1238', '#3d2350', '#6e3a3a', '#8a4a2a', '#a85a2e', '#c98a2e', '#ff8a4c', '#ffd36e', '#fff4c8', '#fffbea', '#2f2475'],
    // sparse line-art: dithered spiral shells thinning outward
    'apep': ['#07051a', '#140b1c', '#2a1420', '#4a1f1f', '#7a2f22', '#a8452a', '#ff6a4c', '#ffb35a', '#ffe2b8', '#fffbea', '#8a7fd6'],
    // bold two-tone flat shapes with a checkered seam
    'janus': ['#07051a', '#101a3a', '#2f2475', '#3f8fb0', '#8fe3ff', '#dff8ff', '#fffbea', '#b05a8a', '#ff9bd0', '#ffd6ec', '#5a4bb0'],
    // oscilloscope: scanlines, 1-px pulse rings, waveform
    'long-pulse': ['#07051a', '#140c33', '#241b5c', '#3a2a80', '#6e4bc8', '#b98cff', '#e6d8ff', '#8dffb8', '#3fae6e', '#dcffe9', '#fffbea', '#ff5a4a', '#a82a2a', '#ffb0a0'],
    // painterly sphere with a dithered day/night terminator and orange droplets
    'iron-rain': ['#07051a', '#0f1430', '#1a2450', '#2f3f80', '#6f80c4', '#b8c8ff', '#fffbea', '#ffe0b0', '#ffb77a', '#ff7a3d', '#b0451a', '#5a2018'],
    // graphite monochrome with one yellow rim and a pulsar beam
    'carbon-world': ['#07051a', '#15142a', '#2a2a40', '#45455e', '#6a6a84', '#8a8aa6', '#d0d0e0', '#fffbea', '#fff27a', '#bfb030', '#8dd6ff']
  };

  /* t = seconds. Every scene is a pure function of (size, t), so a still frame is just scene(id, W, H, STILL[id]).
     Motion per planet follows the note text only (see each block). Shared: twinkling stars on two slow parallax layers. */
  const STILL = { 'green-star': 0, 'salt-clouds': 0, 'sand-cycle': 3, 'apep': 0, 'janus': 0, 'long-pulse': 18 * 0.57, 'iron-rain': 1, 'carbon-world': 2.354 };
  const fr = v => v - Math.floor(v);

  function scene(id, W, H, t = STILL[id] || 0) {
    const P = PAL[id].map(hex2u), buf = new Uint32Array(W * H), S = Math.min(W, H);
    const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) buf[y * W + x] = c; };
    const fill = c => buf.fill(c);
    // 0 none · 1 dim · 2 bright · 3 bright at the peak of its twinkle
    const starAt = (x, y, rate, seed, speed) => {
      const xs = ((x + Math.floor(t * speed)) % W + W) % W; if (hsh(xs + seed, y + 3.1) >= rate) return 0;
      const q = hsh(y, xs + seed), tw = Math.sin(t * (0.7 + q * 1.5) + q * 40);
      if (q > 0.7) return tw < -0.7 ? 1 : tw > 0.93 ? 3 : 2;
      return tw > 0.88 ? 2 : tw < -0.82 ? 0 : 1;
    };
    const stars = (rate, cols, seed = 0) => {
      for (const [k, sd, sp] of [[0.6, seed, 0.22], [0.4, seed + 57, 0.55]]) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const s = starAt(x, y, rate * k, sd, sp); if (!s) continue;
        buf[y * W + x] = cols[s > 1 ? 1 : 0];
        if (s === 3) { put(x - 1, y, cols[0]); put(x + 1, y, cols[0]); put(x, y - 1, cols[0]); put(x, y + 1, cols[0]); }
      }
    };
    const line = (x0, y0, x1, y1, c, every = 1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let i = 0; i <= n; i++) if (i % every === 0) put(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); };
    const each = f => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = f(x, y); if (c != null) buf[y * W + x] = c; } };

    if (id === 'green-star') { // gentle breathing glow; rocky fragments of the lost planetary system spiral in and glint
      fill(P[0]); stars(0.01, [P[3], P[6]]);
      const cx = W * 0.5, cy = H * 0.4, r0 = S * 0.07, br = Math.sin(t * TAU / 6.5), r = r0 * (1 + 0.035 * br);
      each((x, y) => { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d < r0) return P[7]; if (d < r * 1.5) return P[6]; if (d < r * 2.2) return P[5]; if (d < r * 3.1) return P[4];
        if (d < r * 4.2) return P[3]; if (d < r * 5.4) return ((x + y) & 1) ? P[2] : P[3]; if (d < r * 6.8) return ((x + y) & 1) ? P[1] : P[2];
        if (d < r * 8.4) return ((x & 1) && (y & 1)) ? P[1] : null; return null; });
      const L = Math.round(r0 * (7.5 + 0.8 * br)); for (let i = -L; i <= L; i++) { if (Math.abs(i) < r0 * 1.6) continue; if (Math.abs(i) % 3 === 0) continue; put(cx + i, cy, P[5]); put(cx, cy + i * 0.8, P[5]); }
      for (let i = 0; i < 16; i++) {
        const per = 9 + hsh(i, 1.3) * 8, p = fr(t / per + hsh(2.7, i)), a0 = hsh(i, 5.9) * TAU;
        const pos = q => { const rr = r0 * (9.2 - 7.6 * Math.pow(q, 1.6)), a = a0 + q * 2.6; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8]; };
        const [x, y] = pos(p), [x2, y2] = pos(Math.max(0, p - 0.012));
        if (p > 0.96) { put(x, y, P[7]); if (p < 0.985) { put(x - 1, y, P[6]); put(x + 1, y, P[6]); put(x, y - 1, P[6]); put(x, y + 1, P[6]); } continue; }
        if (p < 0.06 && bay(i, Math.floor(t * 6)) > p * 16) continue;
        put(x2, y2, P[4]); put(x, y, hsh(i, Math.floor(t * 5)) > 0.6 ? P[7] : P[6]);
      }
      const x0 = Math.round(W * 0.1), x1 = Math.round(W * 0.9), y0 = Math.round(H * 0.76), y1 = Math.round(H * 0.88), bw = (x1 - x0) / 7;
      for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1; x++) put(x, y, P[2]);
      for (let y = y0; y <= y1; y++) for (let x = x0; x < x1; x++) put(x, y, P[8 + Math.min(6, Math.floor((x - x0) / bw))]);
      // absorption: the light that went missing (broad violet/blue, a few narrow lines elsewhere)
      const gaps = [[0.02, 0.12], [0.14, 0.27], [0.36, 0.38], [0.62, 0.64], [0.66, 0.68], [0.78, 0.86], [0.93, 0.97]];
      for (const [a, b] of gaps) for (let x = Math.round(x0 + a * (x1 - x0)); x < x0 + b * (x1 - x0); x++) for (let y = y0; y <= y1; y++) put(x, y, P[0]);
      for (let i = 0; i <= 7; i++) put(x0 + i * bw, y1 + 3, P[3]);
    }

    if (id === 'salt-clouds') { // salt-cloud bands flow across the disc, haze drifts the other way, crystal flecks glint
      const pcx = W * 0.62, pcy = H * 1.02, R = W * 0.58;
      each((x, y) => {
        const nx = x / W, ny = y / H, d = Math.hypot(x + 0.5 - pcx, y + 0.5 - pcy);
        if (d < R) {
          const k = 1 - d / R, band = Math.sin((y - pcy) / R * 22 + fbm(x * 0.05 + t * 0.09, y * 0.2) * 5) * 0.12;
          const light = 0.45 + 0.35 * ((pcx - x) / R) * 0.5 + 0.35 * Math.min(1, k * 3) + band + fbm(x * 0.03 + 7 + t * 0.05, y * 0.12) * 0.2 - 0.1;
          return pick([P[3], P[4], P[5], P[6], P[7]], light, x, y);
        }
        if (d < R + 2.2) return pick([P[5], P[6], P[7]], 0.6 - (d - R) / 4, x, y);
        let v = 0.1 + 0.55 * ny + 0.1 * nx;
        const haze = fbm(x * 0.035 + 3 - t * 0.035, y * 0.09 + 1) * 1.3 - 0.45 - Math.abs(ny - 0.42) * 0.8;
        if (haze > 0) return pick([P[1], P[2], P[3], P[4]], haze * 1.6 + v * 0.2, x, y);
        const s = starAt(x, y, 0.004, 21, 0.22); if (s) return P[s > 1 ? 4 : 3];
        return pick([P[0], P[1], P[2]], v * 0.8, x, y);
      });
      // distant host star
      const sx = W * 0.14, sy = H * 0.2, hr = 4.5 + 0.6 * Math.sin(t * 1.1); each((x, y) => { const d = Math.hypot(x + 0.5 - sx, y + 0.5 - sy); if (d < 2.2) return P[8]; if (d < hr && bay(x, y) < 0.5) return P[7]; return null; });
      // salt crystal flecks
      for (let i = 0; i < 22; i++) {
        const x = Math.floor(fr(hsh(i, 1.7) + t * 0.004) * W), y = Math.floor(hsh(2.3, i) * H * 0.85), tw = Math.sin(t * (0.9 + hsh(i, 8.8) * 1.4) + i * 2.1);
        if (tw < -0.55) continue;
        if (i % 3 === 0 && tw > 0.25) { put(x, y, P[8]); put(x - 1, y, P[9]); put(x + 1, y, P[9]); put(x, y - 1, P[10]); put(x, y + 1, P[10]); } else put(x, y, i % 2 ? P[9] : P[10]);
      }
    }

    if (id === 'sand-cycle') { // the cycle: grains fall through the disc, evaporate lower down, rise back up as vapour; cloud bands flow
      fill(P[0]); stars(0.008, [P[2], P[9]], 4);
      const scx = W * 0.3, scy = H * 0.48, sR = H * 0.44, pcx = W * 0.6, pcy = H * 0.54, R = H * 0.3, atm = R * 1.28;
      each((x, y) => {
        const ds = Math.hypot(x + 0.5 - scx, y + 0.5 - scy), dp = Math.hypot(x + 0.5 - pcx, y + 0.5 - pcy);
        if (dp < R) {
          const ny = (y - pcy) / R, swirl = fbm(x * 0.06 + 2 - t * 0.08, y * 0.22) * 4;
          const v = 0.42 + 0.22 * Math.sin(ny * 9 + swirl) + 0.3 * ((scx - x) / R) * 0.35 - 0.25 * (dp / R) ** 3;
          return pick([P[1], P[2], P[3], P[4], P[5], P[6]], v, x, y);
        }
        if (dp < atm) { // puffy atmosphere lit from behind
          const k = 1 - (dp - R) / (atm - R), back = ds < sR ? 0.35 : 0;
          return pick([P[2], P[5], P[7], P[8], P[9]], k * 0.75 + back + (fbm(x * 0.1 + t * 0.12, y * 0.1) - 0.5) * 0.18, x, y);
        }
        if (ds < sR) { const k = 1 - ds / sR; return pick([P[7], P[8], P[9], P[10]], 0.25 + k * 1.1 + fbm(x * 0.08, y * 0.08 - t * 0.1) * 0.15, x, y); }
        if (ds < sR + 3) return bay(x, y) < 0.5 - (ds - sR) / 6 ? P[7] : null;
        return null;
      });
      for (let i = 0; i < 30; i++) {
        const xn = hsh(i, 9.1) * 1.64 - 0.82, h = Math.sqrt(1 - xn * xn) * R, per = 5.5 + hsh(3.3, i) * 4, p = fr(t / per + hsh(i, 6.6));
        const x = pcx + xn * R, top = pcy - h * 0.78, bot = pcy + h * 0.7;
        if (p < 0.5) { const q = p / 0.5, y = top + (bot - top) * q * q; for (let k = 0; k < 3; k++) put(x + q * 3 - k * 0.5, y - k, k ? P[6] : P[8]); } // falling grain, leaning with the wind
        else if (p < 0.58) { if ((Math.floor(t * 7) + i) & 1) put(x + 3, bot + 1, P[5]); put(x + 4, bot, P[4]); }                                    // evaporates in the hotter layer
        else { const q = (p - 0.58) / 0.42, y = bot - (bot - (pcy - h - (atm - R) * 0.9)) * q, wx = x + 5 + Math.sin(q * 9 + i) * 1.5;               // vapour rises back into the cloud tops
          if (bay(i, Math.floor(y)) > 0.3) put(wx, y, q > 0.8 ? P[9] : q > 0.45 ? P[7] : P[5]); }
      }
    }

    if (id === 'apep') { // dust shells widen outward as the two central stars circle each other; the third star's gap stays put
      fill(P[0]); stars(0.012, [P[2], P[4]], 7);
      const cx = W * 0.5, cy = H * 0.52, base = S * 0.07, spacing = S * 0.105, gapA = -0.6, s = t / 26;
      each((x, y) => {
        const dx = (x + 0.5 - cx), dy = (y + 0.5 - cy) * 1.12, r = Math.hypot(dx, dy), th = Math.atan2(dy, dx), rn = (r - base) / spacing;
        if (rn < 0.12 || rn > 4.7) return null;
        const ph = rn - (th + Math.PI) / TAU - s, k = Math.floor(ph), f = ph - k, thick = 0.33 - rn * 0.035; if (f > thick) return null;
        const gd = Math.abs(((th - gapA + Math.PI * 3) % TAU) - Math.PI); if (gd < 0.3 + rn * 0.03) return null; // the third star's gap
        const fade = Math.min(1, (rn - 0.12) * 3, (4.7 - rn) * 1.4);
        const v = ((1 - f / thick) * (1 - rn * 0.17) + fbm(Math.cos(th) * 2.4 + k * 5.1, Math.sin(th) * 2.4 + f * 2) * 0.3 - 0.12) * fade;
        if (v < bay(x, y) * 0.35) return null;
        return pick([P[2], P[3], P[4], P[5], P[6], P[7], P[8]], v, x, y);
      });
      // the two central stars and the third star
      const st = (x, y, c, h) => { x = Math.round(x); y = Math.round(y); put(x, y, c); put(x + 1, y, c); put(x, y + 1, c); put(x + 1, y + 1, c); for (const [a, b] of [[-1, 0], [2, 0], [0, -1], [0, 2], [1, -1], [1, 2], [-1, 1], [2, 1]]) put(x + a, y + b, h); };
      const oa = Math.PI * 0.9 - s * TAU, ox = Math.cos(oa) * 2.6, oy = Math.sin(oa) * 1.7;
      st(cx - 0.5 + ox, cy - 0.5 + oy, P[9], P[8]); st(cx - 0.5 - ox, cy - 0.5 - oy, P[9], P[7]);
      const tx = cx + Math.cos(gapA) * S * 0.2, ty = cy + Math.sin(gapA) * S * 0.2 / 1.12, tc = Math.sin(t * 1.7) > -0.4 ? P[10] : P[2]; put(tx, ty, P[9]); put(tx - 1, ty, tc); put(tx + 1, ty, tc); put(tx, ty - 1, tc); put(tx, ty + 1, tc);
    }

    if (id === 'janus') { // the two faces take turns facing us: a slow spin standing in for the 15-minute rotation
      fill(P[0]); stars(0.01, [P[2], P[5]], 11);
      const cx = W * 0.5, cy = H * 0.5, R = S * 0.3, rot = t * TAU / 22;
      each((x, y) => {
        const nx = (x + 0.5 - cx) / R, ny = (y + 0.5 - cy) / R, d = Math.hypot(nx, ny);
        if (d > 1.06) { if (Math.abs(d - 1.42) < 0.02 * (W / S) + 0.012 && (Math.floor((Math.atan2(ny, nx) + Math.PI - rot * 0.5) * 10 / Math.PI) & 1)) return P[2]; return null; }
        if (d > 1) return P[2];
        const side = Math.sin(Math.atan2(nx, Math.sqrt(1 - d * d)) - rot + 0.34 * Math.sin(ny * 3.2) - 0.08);
        const hl = Math.hypot(nx + 0.38, ny + 0.38) < 0.42, rim = d > 0.84;
        if (Math.abs(side) < 0.075) return ((x + y) & 1) ? P[4] : P[8];
        if (side < 0) return hl ? P[5] : rim ? P[3] : P[4];
        return hl ? P[9] : rim ? P[7] : P[8];
      });
      // rotation arcs with arrow heads
      const arc = (a0, a1, rr, c) => { for (let a = a0; a <= a1; a += 0.5 / (R * rr)) put(cx + Math.cos(a) * R * rr, cy + Math.sin(a) * R * rr, c); const ax = cx + Math.cos(a1) * R * rr, ay = cy + Math.sin(a1) * R * rr; for (let i = 1; i <= 3; i++) { put(ax - i * Math.cos(a1 + 0.9), ay - i * Math.sin(a1 + 0.9), c); put(ax - i * Math.cos(a1 - 0.6), ay - i * Math.sin(a1 - 0.6), c); } };
      arc(-2.6, -1.6, 1.22, P[10]); arc(0.55, 1.55, 1.22, P[10]);
      if (Math.sin(t * 2.3) > -0.5) put(cx - R * 0.42, cy - R * 0.52, P[6]); if (Math.sin(t * 1.7 + 2) > -0.5) put(cx + R * 0.3, cy - R * 0.55, P[6]);
    }

    if (id === 'long-pulse') { // long silence, then a group of four or five pulses: the dwarf flashes, a ring leaves, the trace lights up
      const wx = Math.round(W * 0.42), wy = Math.round(H * 0.44), rx = W * 0.6, ry = H * 0.38, rR = S * 0.075, SWEEP = 18;
      const groups = [[0.12, 5], [0.48, 4], [0.8, 5]], u = fr(t / SWEEP), ages = [];
      for (const [g, n] of groups) for (let j = 0; j < n; j++) ages.push(fr(u - (g + j * 0.022)) * SWEEP);
      const young = Math.min(...ages), flash = Math.max(0, 1 - young / 0.22);
      each((x, y) => { const d = Math.hypot(x - wx, y - wy) / S; let v = 0.75 - d * 1.1 + flash * 0.16; if (y % 3 === 0) v -= 0.2;
        if (v < 0.3) { const s = starAt(x, y, 0.004, 31, 0.22); if (s) return P[s > 1 ? 5 : 3]; }
        return pick([P[0], P[1], P[2], P[3]], v, x, y); });
      // pulse rings (dashed, 1 px) travelling outward and thinning
      for (const age of ages) { if (age > 4.6) continue; const rr = S * (0.035 + age * 0.105), k = age / 4.6, c = k < 0.3 ? P[7] : P[8];
        for (let a = 0; a < TAU; a += 0.6 / rr) { if (Math.floor(a * rr / 3) % 3 === 2) continue; const px = Math.round(wx + Math.cos(a) * rr), py = Math.round(wy + Math.sin(a) * rr); if (k > 0.7 && bay(px, py) < (k - 0.7) * 3.3) continue; put(px, py, c); } }
      // beam from the white dwarf sweeping past the companion: on while a pulse is arriving
      const ba = Math.atan2(ry - wy, rx - wx) - 0.12;
      if (young < 0.5) { const c = young < 0.2 ? P[9] : P[8], ev = young < 0.2 ? 1 : young < 0.35 ? 2 : 3; line(wx, wy, wx + Math.cos(ba) * S * 0.6, wy + Math.sin(ba) * S * 0.6, c, ev); line(wx, wy, wx - Math.cos(ba) * S * 0.25, wy - Math.sin(ba) * S * 0.25, P[8], ev + 1); }
      const wind = 0.3 + 0.12 * Math.sin(t * 1.3);
      each((x, y) => { const d = Math.hypot(x + 0.5 - rx, y + 0.5 - ry); if (d < rR) return Math.hypot(x - rx + rR * 0.35, y - ry + rR * 0.35) < rR * 0.4 ? P[13] : d > rR * 0.75 ? P[12] : P[11]; if (d < rR + 2 && bay(x, y) < wind) return P[12]; return null; });
      const core = flash > 0.3 ? P[10] : P[6], halo = flash > 0 ? P[9] : P[5];
      put(wx, wy, core); put(wx + 1, wy, core); put(wx, wy + 1, core); put(wx + 1, wy + 1, core); put(wx - 1, wy, halo); put(wx + 2, wy + 1, halo); put(wx, wy - 1, halo); put(wx + 1, wy + 2, halo);
      if (flash > 0.5) { put(wx - 2, wy, P[9]); put(wx + 3, wy + 1, P[9]); put(wx, wy - 2, P[9]); put(wx + 1, wy + 3, P[9]); }
      // waveform: pulses in groups of four or five, read by a travelling cursor
      const by = Math.round(H * 0.87), x0 = Math.round(W * 0.06), x1 = Math.round(W * 0.94), cur = Math.round(x0 + (x1 - x0) * u);
      for (let x = x0; x <= x1; x++) put(x, by, x <= cur ? P[8] : P[3]);
      let n = 0;
      for (const [g, m] of groups) for (let j = 0; j < m; j++, n++) { const x = Math.round(x0 + (x1 - x0) * (g + j * 0.022)), h = Math.round(S * (0.05 + 0.05 * hsh(j, g * 10))), a = ages[n], done = x <= cur;
        for (let k = 1; k <= h; k++) put(x, by - k, !done ? P[3] : a < 0.25 ? P[10] : k > h - 2 ? P[9] : P[7]); }
      for (let k = -2; k <= 2; k++) if (k) put(cur, by + k, P[5]);
    }

    if (id === 'iron-rain') { // always-day and always-night: wind carries haze across the evening edge, where iron drops condense and fall
      const scx = -W * 0.12, scy = H * 0.45, sR = H * 0.55, cx = W * 0.62, cy = H * 0.5, R = S * 0.37;
      const Lx = -0.92, Lz = 0.38;
      each((x, y) => {
        const ds = Math.hypot(x + 0.5 - scx, y + 0.5 - scy);
        const nx = (x + 0.5 - cx) / R, ny = (y + 0.5 - cy) / R, d2 = nx * nx + ny * ny;
        if (d2 < 1) {
          const nz = Math.sqrt(1 - d2), lam = nx * Lx + nz * Lz + fbm(x * 0.07 - t * 0.14, y * 0.25) * 0.18 - 0.09;
          if (lam > 0.1) return pick([P[10], P[9], P[8], P[7], P[6]], (lam - 0.1) * 1.25, x, y);
          if (lam > -0.08) return pick([P[11], P[10], P[9]], (lam + 0.08) * 5, x, y);
          return pick([P[3], P[2], P[1]], Math.min(1, -lam * 1.6), x, y);
        }
        const d = Math.sqrt(d2);
        if (d < 1 + 2.2 / R) return nx < 0.1 ? (bay(x, y) < 0.6 ? P[8] : P[9]) : (bay(x, y) < 0.5 ? P[2] : null);
        if (ds < sR) return pick([P[8], P[7], P[6]], 0.3 + (1 - ds / sR) * 1.2 + (fbm(x * 0.09, y * 0.09 + t * 0.2) - 0.5) * 0.25, x, y);
        if (ds < sR + 4) return bay(x, y) < 0.55 - (ds - sR) / 8 ? P[9] : P[0];
        const s = starAt(x, y, 0.008, 9, 0.22); return s ? P[s > 1 ? 5 : 4] : P[0];
      });
      for (let i = 0; i < 38; i++) {
        const per = 1.9 + hsh(i, 7.7) * 1.8, p = fr(t / per + hsh(4.2, i));
        const ny0 = hsh(i, 2.2) * 1.6 - 0.85, span = Math.sqrt(Math.max(0, 1 - ny0 * ny0)), nx = 0.05 + hsh(6.1, i) * 0.55 * span, ny = ny0 + p * p * 0.3;
        if (nx * nx + ny * ny > 0.9) continue;
        const x = cx + nx * R + p * 1.5, y = cy + ny * R;
        if (p < 0.12) { put(x, y, P[7]); continue; }                       // a bead condenses
        if (p > 0.78) { if (bay(i, Math.floor(y)) > (p - 0.78) * 4) put(x, y, P[10]); continue; }
        put(x, y, P[8]); put(x, y - 1, P[9]); if (p > 0.4) put(x, y - 2, P[10]);
      }
    }

    if (id === 'carbon-world') { // the pulsar spins like a lighthouse; the lemon-shaped world rides its 7.8-hour orbit
      fill(P[0]); stars(0.009, [P[3], P[5]], 13);
      const px_ = Math.round(W * 0.17), py = Math.round(H * 0.52), cx = W * 0.6, cy = H * 0.52, a = S * 0.4, b = S * 0.21;
      const phi = t * TAU / 2.8, ex = Math.cos(phi), ey = Math.sin(phi) * 0.45, blen = Math.hypot(ex, ey), bang = Math.atan2(ey, ex) - 0.5;
      // dotted orbit, dots marching the way the world goes round
      for (let q = 0; q < TAU; q += 0.02) { const ox = px_ + Math.cos(q) * (cx - px_), oy = py + Math.sin(q) * (cx - px_) * 0.28; if (Math.floor(q * 50 + t * 2.5) % 4 === 0) put(ox, oy, P[2]); }
      // pulsar beams: two narrow dithered cones
      const reach = S * 0.46 * blen;
      for (const ang of [bang, Math.PI + bang]) for (let k = 3; k < reach; k++) { const spread = 0.6 + k * 0.07; for (let j = -spread; j <= spread; j += 0.5) { const x = Math.round(px_ + Math.cos(ang) * k - Math.sin(ang) * j), y = Math.round(py + Math.sin(ang) * k + Math.cos(ang) * j); if (bay(x, y) < 0.9 - k / reach * 0.93 - Math.abs(j) / (spread * 2.2)) put(x, y, P[10]); } }
      const hc = blen < 0.6 ? P[7] : P[10];
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(px_ + dx, py + dy, P[7]); for (const [dx, dy] of [[-1, 0], [2, 1], [0, -1], [1, 2], [-2, 0], [3, 1]]) put(px_ + dx, py + dy, hc);
      // lemon world, stretched toward the pulsar
      const glow = 0.82 + 0.18 * Math.cos(phi);
      each((x, y) => {
        const u = (x + 0.5 - cx) / a, v = (y + 0.5 - cy) / b; if (Math.abs(u) >= 1) return null;
        const lim = Math.pow(1 - u * u, 0.85); if (Math.abs(v) > lim) return null;
        const vn = v / lim, nz = Math.sqrt(Math.max(0, 1 - vn * vn)) * Math.sqrt(Math.max(0, 1 - u * u));
        const lam = (-u * 0.85 + nz * 0.55) + fbm(x * 0.03 - t * 0.035, y * 0.22) * 0.16 - 0.08;
        const edge = Math.max(Math.abs(vn) - 0.72, (-u - 0.8) * 1.4) / 0.28; // 0 inside → 1 at the rim
        const lit = Math.min(1, Math.max(0, (0.2 - u) / 0.7)) * (0.45 + edge * 0.55) * glow;
        if (edge > 0 && bay(x, y) < lit) return lit > 0.6 ? P[8] : P[9];
        return pick([P[1], P[2], P[3], P[4], P[5], P[6]], lam * 0.75 + 0.2, x, y);
      });
    }
    return buf;
  }

  /* ---------- sizing + frame loop: ~14 fps, paused off-screen / in a hidden tab, one still frame under reduced motion ---------- */
  const FPS = 14, mq = matchMedia('(prefers-reduced-motion:reduce)'), live = new Map();
  let raf = 0, last = 0, t0 = performance.now();
  function size(cv) {
    const id = cv.dataset.noteArt; if (!PAL[id]) return null;
    const box = cv.parentElement, u = CP.unit();
    const cw = Math.max(120, box.clientWidth || 360);
    const W = Math.max(96, Math.min(220, Math.floor(cw / u))), H = Math.round(W * 0.72);
    cv.width = W; cv.height = H; cv.style.width = `${W * u}px`; cv.style.height = `${H * u}px`;
    const g = cv.getContext('2d'), st = live.get(cv) || { on: true };
    Object.assign(st, { id, W, H, g, img: g.createImageData(W, H) }); live.set(cv, st); return st;
  }
  function draw(st, t) { new Uint32Array(st.img.data.buffer).set(scene(st.id, st.W, st.H, t)); st.g.putImageData(st.img, 0, 0); }
  function tick(now) {
    raf = 0; if (mq.matches || document.hidden) return;
    let any = false; for (const st of live.values()) any = any || st.on;
    if (!any) return;
    raf = requestAnimationFrame(tick);
    if (now - last < 1000 / FPS - 2) return; last = now;
    const t = (now - t0) / 1000; for (const st of live.values()) if (st.on) draw(st, STILL[st.id] + t);
  }
  const wake = () => { if (!raf && !mq.matches && !document.hidden) raf = requestAnimationFrame(tick); };
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { for (const e of es) { const st = live.get(e.target); if (st) st.on = e.isIntersecting; } wake(); }, { rootMargin: '40px' }) : null;
  const all = () => { arts.forEach(cv => { const st = size(cv); if (!st) return; draw(st, mq.matches ? STILL[st.id] : STILL[st.id] + (performance.now() - t0) / 1000); if (io) io.observe(cv); }); wake(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(all, 150); });
  document.addEventListener('visibilitychange', wake);
  (mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(() => { if (mq.matches) live.forEach(st => draw(st, STILL[st.id])); else wake(); });
  window.CosmicNoteArt = { scene, palettes: PAL };
})();
