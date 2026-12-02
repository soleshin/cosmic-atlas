'use strict';
/* COSMIC ATLAS note pages: save button (bilingual) and the per-planet pixel header art.
   Art rules (SITE_SPEC): low-res buffer, one art pixel = --u CSS px, nearest scaling,
   ≤16 colours per scene, steps by 4×4 Bayer dithering or flat colour. Each planet has its own palette and style. */
(() => {
  const lang = () => (window.CosmicLang && window.CosmicLang.get() === 'en') ? 'en' : 'ko';
  const tr = (ko, en) => lang() === 'en' ? en : ko;

  /* ---------- save ---------- */
  const save = document.querySelector('[data-save-note]');
  if (save) {
    const id = save.dataset.saveNote, toast = document.querySelector('.reading-toast'); let saved = new Set(), timer = 0;
    try { const value = JSON.parse(localStorage.getItem('cosmic-atlas-saved') || '[]'); if (Array.isArray(value)) saved = new Set(value); } catch {}
    const sync = () => { save.setAttribute('aria-pressed', String(saved.has(id))); save.textContent = saved.has(id) ? tr('저장한 노트', 'Saved') : tr('이 노트 저장', 'Save this note'); };
    sync();
    save.addEventListener('click', () => {
      saved.has(id) ? saved.delete(id) : saved.add(id);
      let message = saved.has(id) ? tr('노트를 저장했습니다. 아카이브의 저장 필터에서 볼 수 있어요.', 'Note saved. You can find it with the Saved filter in the archive.') : tr('저장한 노트에서 해제했습니다.', 'Removed from saved notes.');
      try { localStorage.setItem('cosmic-atlas-saved', JSON.stringify([...saved])); } catch { message = tr('현재 방문 중에만 저장됩니다.', 'Saved for this visit only.'); }
      sync();
      if (toast) { toast.textContent = message; toast.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => toast.classList.remove('show'), 2600); }
    });
    window.addEventListener('cosmic:lang', sync);
  }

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

  function scene(id, W, H) {
    const P = PAL[id].map(hex2u), buf = new Uint32Array(W * H), S = Math.min(W, H);
    const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) buf[y * W + x] = c; };
    const fill = c => buf.fill(c);
    const stars = (rate, cols, seed = 0) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (hsh(x + seed, y + 3.1) < rate) buf[y * W + x] = cols[hsh(y, x + seed) > 0.7 ? cols.length - 1 : 0]; };
    const line = (x0, y0, x1, y1, c, every = 1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let i = 0; i <= n; i++) if (i % every === 0) put(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); };
    const each = f => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = f(x, y); if (c != null) buf[y * W + x] = c; } };

    if (id === 'green-star') {
      fill(P[0]); stars(0.01, [P[3], P[6]]);
      const cx = W * 0.5, cy = H * 0.4, r = S * 0.07;
      each((x, y) => { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d < r) return P[7]; if (d < r * 1.5) return P[6]; if (d < r * 2.2) return P[5]; if (d < r * 3.1) return P[4];
        if (d < r * 4.2) return P[3]; if (d < r * 5.4) return ((x + y) & 1) ? P[2] : P[3]; if (d < r * 6.8) return ((x + y) & 1) ? P[1] : P[2];
        if (d < r * 8.4) return ((x & 1) && (y & 1)) ? P[1] : null; return null; });
      const L = Math.round(r * 7.5); for (let i = -L; i <= L; i++) { if (Math.abs(i) < r * 1.6) continue; if (Math.abs(i) % 3 === 0) continue; put(cx + i, cy, P[5]); put(cx, cy + i * 0.8, P[5]); }
      const x0 = Math.round(W * 0.1), x1 = Math.round(W * 0.9), y0 = Math.round(H * 0.76), y1 = Math.round(H * 0.88), bw = (x1 - x0) / 7;
      for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1; x++) put(x, y, P[2]);
      for (let y = y0; y <= y1; y++) for (let x = x0; x < x1; x++) put(x, y, P[8 + Math.min(6, Math.floor((x - x0) / bw))]);
      // absorption: the light that went missing (broad violet/blue, a few narrow lines elsewhere)
      const gaps = [[0.02, 0.12], [0.14, 0.27], [0.36, 0.38], [0.62, 0.64], [0.66, 0.68], [0.78, 0.86], [0.93, 0.97]];
      for (const [a, b] of gaps) for (let x = Math.round(x0 + a * (x1 - x0)); x < x0 + b * (x1 - x0); x++) for (let y = y0; y <= y1; y++) put(x, y, P[0]);
      for (let i = 0; i <= 7; i++) put(x0 + i * bw, y1 + 3, P[3]);
    }

    if (id === 'salt-clouds') {
      const pcx = W * 0.62, pcy = H * 1.02, R = W * 0.58;
      each((x, y) => {
        const nx = x / W, ny = y / H, d = Math.hypot(x + 0.5 - pcx, y + 0.5 - pcy);
        if (d < R) {
          const k = 1 - d / R, band = Math.sin((y - pcy) / R * 22 + fbm(x * 0.05, y * 0.2) * 5) * 0.12;
          const light = 0.45 + 0.35 * ((pcx - x) / R) * 0.5 + 0.35 * Math.min(1, k * 3) + band + fbm(x * 0.03 + 7, y * 0.12) * 0.2 - 0.1;
          return pick([P[3], P[4], P[5], P[6], P[7]], light, x, y);
        }
        if (d < R + 2.2) return pick([P[5], P[6], P[7]], 0.6 - (d - R) / 4, x, y);
        let v = 0.1 + 0.55 * ny + 0.1 * nx;
        const haze = fbm(x * 0.035 + 3, y * 0.09 + 1) * 1.3 - 0.45 - Math.abs(ny - 0.42) * 0.8;
        if (haze > 0) return pick([P[1], P[2], P[3], P[4]], haze * 1.6 + v * 0.2, x, y);
        return pick([P[0], P[1], P[2]], v * 0.8, x, y);
      });
      // distant host star
      const sx = W * 0.14, sy = H * 0.2; each((x, y) => { const d = Math.hypot(x + 0.5 - sx, y + 0.5 - sy); if (d < 2.2) return P[8]; if (d < 4.5 && bay(x, y) < 0.5) return P[7]; return null; });
      // salt crystal flecks
      for (let i = 0; i < 22; i++) { const x = Math.floor(hsh(i, 1.7) * W), y = Math.floor(hsh(2.3, i) * H * 0.85); if (i % 3 === 0) { put(x, y, P[8]); put(x - 1, y, P[9]); put(x + 1, y, P[9]); put(x, y - 1, P[10]); put(x, y + 1, P[10]); } else put(x, y, i % 2 ? P[9] : P[10]); }
    }

    if (id === 'sand-cycle') {
      fill(P[0]); stars(0.008, [P[2], P[9]], 4);
      const scx = W * 0.3, scy = H * 0.48, sR = H * 0.44, pcx = W * 0.6, pcy = H * 0.54, R = H * 0.3, atm = R * 1.28;
      each((x, y) => {
        const ds = Math.hypot(x + 0.5 - scx, y + 0.5 - scy), dp = Math.hypot(x + 0.5 - pcx, y + 0.5 - pcy);
        if (dp < R) {
          const ny = (y - pcy) / R, swirl = fbm(x * 0.06 + 2, y * 0.22) * 4;
          const v = 0.42 + 0.22 * Math.sin(ny * 9 + swirl) + 0.3 * ((scx - x) / R) * 0.35 - 0.25 * (dp / R) ** 3;
          return pick([P[1], P[2], P[3], P[4], P[5], P[6]], v, x, y);
        }
        if (dp < atm) { // puffy atmosphere lit from behind
          const k = 1 - (dp - R) / (atm - R), back = ds < sR ? 0.35 : 0;
          return pick([P[2], P[5], P[7], P[8], P[9]], k * 0.75 + back, x, y);
        }
        if (ds < sR) { const k = 1 - ds / sR; return pick([P[7], P[8], P[9], P[10]], 0.25 + k * 1.1 + fbm(x * 0.08, y * 0.08) * 0.15, x, y); }
        if (ds < sR + 3) return bay(x, y) < 0.5 - (ds - sR) / 6 ? P[7] : null;
        return null;
      });
      // falling sand streaks on the planet (painterly diagonal strokes)
      for (let i = 0; i < 26; i++) { const a = hsh(i, 9.1) * TAU, rr = Math.sqrt(hsh(3.3, i)) * R * 0.85, x = pcx + Math.cos(a) * rr, y = pcy + Math.sin(a) * rr; for (let k = 0; k < 3; k++) put(x - k * 0.5, y + k, k ? P[6] : P[8]); }
      // rising vapour dots above the limb
      for (let i = 0; i < 10; i++) put(pcx - R * 0.6 + hsh(i, 4.4) * R * 1.2, pcy - atm - 2 - hsh(5.5, i) * 6, P[9]);
    }

    if (id === 'apep') {
      fill(P[0]); stars(0.012, [P[2], P[4]], 7);
      const cx = W * 0.5, cy = H * 0.52, base = S * 0.07, spacing = S * 0.105, gapA = -0.6;
      each((x, y) => {
        const dx = (x + 0.5 - cx), dy = (y + 0.5 - cy) * 1.12, r = Math.hypot(dx, dy); let th = Math.atan2(dy, dx);
        const ph = (r - base - spacing * ((th + Math.PI) / TAU)) / spacing; const k = Math.floor(ph); if (k < 0 || k > 3) return null;
        const f = ph - k, thick = 0.32 - k * 0.04; if (f > thick) return null;
        let gd = Math.abs(((th - gapA + Math.PI * 3) % TAU) - Math.PI); if (gd < 0.32 + k * 0.03) return null; // the third star's gap
        const v = (1 - f / thick) * (1 - k * 0.2) + fbm(x * 0.12, y * 0.12) * 0.25 - 0.1;
        if (v < bay(x, y) * 0.35) return null;
        return pick([P[2], P[3], P[4], P[5], P[6], P[7], P[8]], v, x, y);
      });
      // the two central stars and the third star
      const st = (x, y, c, h) => { put(x, y, c); put(x + 1, y, c); put(x, y + 1, c); put(x + 1, y + 1, c); for (const [a, b] of [[-1, 0], [2, 0], [0, -1], [0, 2], [1, -1], [1, 2], [-1, 1], [2, 1]]) put(x + a, y + b, h); };
      st(cx - 2.5, cy - 1, P[9], P[8]); st(cx + 1.5, cy, P[9], P[7]);
      const tx = cx + Math.cos(gapA) * S * 0.2, ty = cy + Math.sin(gapA) * S * 0.2 / 1.12; put(tx, ty, P[9]); put(tx - 1, ty, P[10]); put(tx + 1, ty, P[10]); put(tx, ty - 1, P[10]); put(tx, ty + 1, P[10]);
    }

    if (id === 'janus') {
      fill(P[0]); stars(0.01, [P[2], P[5]], 11);
      const cx = W * 0.5, cy = H * 0.5, R = S * 0.3;
      each((x, y) => {
        const nx = (x + 0.5 - cx) / R, ny = (y + 0.5 - cy) / R, d = Math.hypot(nx, ny);
        if (d > 1.06) { if (Math.abs(d - 1.42) < 0.02 * (W / S) + 0.012 && ((Math.atan2(ny, nx) * 10 / Math.PI) & 1)) return P[2]; return null; }
        if (d > 1) return P[2];
        const side = nx + 0.32 * Math.sin(ny * 3.2) - 0.08;
        const hl = Math.hypot(nx + 0.38, ny + 0.38) < 0.42, rim = d > 0.84;
        if (Math.abs(side) < 0.07) return ((x + y) & 1) ? P[4] : P[8];
        if (side < 0) return hl ? P[5] : rim ? P[3] : P[4];
        return hl ? P[9] : rim ? P[7] : P[8];
      });
      // rotation arcs with arrow heads
      const arc = (a0, a1, rr, c) => { for (let a = a0; a <= a1; a += 0.5 / (R * rr)) put(cx + Math.cos(a) * R * rr, cy + Math.sin(a) * R * rr, c); const ax = cx + Math.cos(a1) * R * rr, ay = cy + Math.sin(a1) * R * rr; for (let i = 1; i <= 3; i++) { put(ax - i * Math.cos(a1 + 0.9), ay - i * Math.sin(a1 + 0.9), c); put(ax - i * Math.cos(a1 - 0.6), ay - i * Math.sin(a1 - 0.6), c); } };
      arc(-2.6, -1.6, 1.22, P[10]); arc(0.55, 1.55, 1.22, P[10]);
      put(cx - R * 0.42, cy - R * 0.52, P[6]); put(cx + R * 0.3, cy - R * 0.55, P[6]);
    }

    if (id === 'long-pulse') {
      const wx = W * 0.42, wy = H * 0.44, rx = W * 0.6, ry = H * 0.38, rR = S * 0.075;
      each((x, y) => { const d = Math.hypot(x - wx, y - wy) / S; let v = 0.75 - d * 1.1; if (y % 3 === 0) v -= 0.2; return pick([P[0], P[1], P[2], P[3]], v, x, y); });
      // pulse rings (dashed, 1 px)
      for (let i = 0; i < 4; i++) { const rr = S * (0.13 + i * 0.1), c = i < 2 ? P[7] : P[8]; for (let a = 0; a < TAU; a += 0.6 / rr) { if (Math.floor(a * rr / 3) % 3 === 2) continue; put(wx + Math.cos(a) * rr, wy + Math.sin(a) * rr, c); } }
      // beam from the white dwarf sweeping past the companion
      const ba = Math.atan2(ry - wy, rx - wx) - 0.12; line(wx, wy, wx + Math.cos(ba) * S * 0.6, wy + Math.sin(ba) * S * 0.6, P[9]); line(wx, wy, wx - Math.cos(ba) * S * 0.25, wy - Math.sin(ba) * S * 0.25, P[8], 2);
      each((x, y) => { const d = Math.hypot(x + 0.5 - rx, y + 0.5 - ry); if (d < rR) return Math.hypot(x - rx + rR * 0.35, y - ry + rR * 0.35) < rR * 0.4 ? P[13] : d > rR * 0.75 ? P[12] : P[11]; if (d < rR + 2 && bay(x, y) < 0.3) return P[12]; return null; });
      put(wx, wy, P[10]); put(wx + 1, wy, P[10]); put(wx, wy + 1, P[10]); put(wx + 1, wy + 1, P[10]); put(wx - 1, wy, P[9]); put(wx + 2, wy + 1, P[9]); put(wx, wy - 1, P[9]); put(wx + 1, wy + 2, P[9]);
      // waveform: pulses in groups of four or five
      const by = Math.round(H * 0.87), x0 = Math.round(W * 0.06), x1 = Math.round(W * 0.94);
      for (let x = x0; x <= x1; x++) put(x, by, P[8]);
      const groups = [[0.12, 5], [0.48, 4], [0.8, 5]];
      for (const [g, n] of groups) for (let j = 0; j < n; j++) { const x = Math.round(x0 + (x1 - x0) * (g + j * 0.022)), h = Math.round(S * (0.05 + 0.05 * hsh(j, g * 10))); for (let k = 1; k <= h; k++) put(x, by - k, k > h - 2 ? P[9] : P[7]); }
    }

    if (id === 'iron-rain') {
      const scx = -W * 0.12, scy = H * 0.45, sR = H * 0.55, cx = W * 0.62, cy = H * 0.5, R = S * 0.37;
      const Lx = -0.92, Lz = 0.38;
      each((x, y) => {
        const ds = Math.hypot(x + 0.5 - scx, y + 0.5 - scy);
        const nx = (x + 0.5 - cx) / R, ny = (y + 0.5 - cy) / R, d2 = nx * nx + ny * ny;
        if (d2 < 1) {
          const nz = Math.sqrt(1 - d2), lam = nx * Lx + nz * Lz + fbm(x * 0.07, y * 0.25) * 0.18 - 0.09;
          if (lam > 0.1) return pick([P[10], P[9], P[8], P[7], P[6]], (lam - 0.1) * 1.25, x, y);
          if (lam > -0.08) return pick([P[11], P[10], P[9]], (lam + 0.08) * 5, x, y);
          return pick([P[3], P[2], P[1]], Math.min(1, -lam * 1.6), x, y);
        }
        const d = Math.sqrt(d2);
        if (d < 1 + 2.2 / R) return nx < 0.1 ? (bay(x, y) < 0.6 ? P[8] : P[9]) : (bay(x, y) < 0.5 ? P[2] : null);
        if (ds < sR) return pick([P[8], P[7], P[6]], 0.3 + (1 - ds / sR) * 1.2, x, y);
        if (ds < sR + 4) return bay(x, y) < 0.55 - (ds - sR) / 8 ? P[9] : P[0];
        return hsh(x, y + 9) < 0.008 ? P[4] : P[0];
      });
      // iron droplets condensing past the evening edge
      for (let i = 0; i < 34; i++) {
        const ny = (hsh(i, 2.2) * 1.7 - 0.85), span = Math.sqrt(Math.max(0, 1 - ny * ny)), nx = 0.05 + hsh(6.1, i) * 0.55 * span;
        const x = cx + nx * R, y = cy + ny * R; if ((nx * nx + ny * ny) > 0.9) continue;
        put(x, y, P[8]); put(x, y + 1, P[9]); if (i % 3 === 0) put(x, y + 2, P[10]);
      }
    }

    if (id === 'carbon-world') {
      fill(P[0]); stars(0.009, [P[3], P[5]], 13);
      const px_ = W * 0.17, py = H * 0.52, cx = W * 0.6, cy = H * 0.52, a = S * 0.4, b = S * 0.21;
      // dotted orbit
      for (let t = 0; t < TAU; t += 0.02) { const ox = px_ + Math.cos(t) * (cx - px_), oy = py + Math.sin(t) * (cx - px_) * 0.28; if (Math.floor(t * 50) % 4 === 0) put(ox, oy, P[2]); }
      // pulsar beams: two narrow dithered cones
      for (const ang of [-1.15, Math.PI - 1.15]) for (let k = 3; k < S * 0.42; k++) { const spread = 0.6 + k * 0.07; for (let j = -spread; j <= spread; j += 0.5) { const x = Math.round(px_ + Math.cos(ang) * k - Math.sin(ang) * j), y = Math.round(py + Math.sin(ang) * k + Math.cos(ang) * j); if (bay(x, y) < 0.9 - k / (S * 0.45) - Math.abs(j) / (spread * 2.2)) put(x, y, P[10]); } }
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(px_ + dx, py + dy, P[7]); for (const [dx, dy] of [[-1, 0], [2, 1], [0, -1], [1, 2], [-2, 0], [3, 1]]) put(px_ + dx, py + dy, P[10]);
      // lemon world, stretched toward the pulsar
      each((x, y) => {
        const u = (x + 0.5 - cx) / a, v = (y + 0.5 - cy) / b; if (Math.abs(u) >= 1) return null;
        const lim = Math.pow(1 - u * u, 0.85); if (Math.abs(v) > lim) return null;
        const vn = v / lim, nz = Math.sqrt(Math.max(0, 1 - vn * vn)) * Math.sqrt(Math.max(0, 1 - u * u));
        const lam = (-u * 0.85 + nz * 0.55) + fbm(x * 0.03, y * 0.22) * 0.16 - 0.08;
        const edge = Math.max(Math.abs(vn) - 0.72, (-u - 0.8) * 1.4) / 0.28; // 0 inside → 1 at the rim
        const lit = Math.min(1, Math.max(0, (0.2 - u) / 0.7)) * (0.45 + edge * 0.55);
        if (edge > 0 && bay(x, y) < lit) return lit > 0.6 ? P[8] : P[9];
        return pick([P[1], P[2], P[3], P[4], P[5], P[6]], lam * 0.75 + 0.2, x, y);
      });
    }
    return buf;
  }

  function paint(cv) {
    const id = cv.dataset.noteArt; if (!PAL[id]) return;
    const box = cv.parentElement, u = CP.unit();
    const cw = Math.max(120, box.clientWidth || 360);
    const W = Math.max(96, Math.min(220, Math.floor(cw / u))), H = Math.round(W * 0.72);
    cv.width = W; cv.height = H; cv.style.width = `${W * u}px`; cv.style.height = `${H * u}px`;
    const g = cv.getContext('2d'), img = g.createImageData(W, H);
    new Uint32Array(img.data.buffer).set(scene(id, W, H));
    g.putImageData(img, 0, 0);
  }
  const all = () => arts.forEach(paint);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(all, 150); });
  window.CosmicNoteArt = { scene, palettes: PAL };
})();
