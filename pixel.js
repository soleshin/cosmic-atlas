/* COSMIC ATLAS 공통 스크립트: 언어 전환, 디더링 밤하늘, 머리띠 로고. 모든 페이지가 맨 먼저 불러온다. */
(function(){
  /* ---------- 언어 ---------- */
  const KEY = 'cosmic-atlas-lang';
  const root = document.documentElement;
  function stored(){ try { return localStorage.getItem(KEY); } catch(e){ return null; } }
  let lang = stored() || ((navigator.language||'ko').toLowerCase().startsWith('ko') ? 'ko' : 'en');
  if (lang !== 'ko' && lang !== 'en') lang = 'ko';
  function apply(){
    root.setAttribute('data-lang', lang); root.lang = lang;
    // 속성 번역: data-ko-aria-label="…" data-en-aria-label="…" 처럼 쓴다
    document.querySelectorAll('[data-i18n-attr]').forEach(el => {
      el.getAttribute('data-i18n-attr').split(',').map(s=>s.trim()).filter(Boolean).forEach(attr => {
        const v = el.getAttribute(`data-${lang}-${attr}`); if (v != null) el.setAttribute(attr, v);
      });
    });
    const t = root.getAttribute(`data-title-${lang}`); if (t) document.title = t;
    document.querySelectorAll('.lang-toggle button[data-set-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.setLang === lang)));
  }
  root.setAttribute('data-lang', lang); root.lang = lang;
  window.CosmicLang = {
    get: () => lang,
    set(l){ if (l !== 'ko' && l !== 'en' || l === lang) return; lang = l; try { localStorage.setItem(KEY, l); } catch(e){} apply(); window.dispatchEvent(new CustomEvent('cosmic:lang', { detail:{ lang } })); },
    t(obj){ if (obj == null) return ''; if (typeof obj === 'string') return obj; return obj[lang] ?? obj.ko ?? obj.en ?? ''; }
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-set-lang]'); if (b) window.CosmicLang.set(b.dataset.setLang); });
  document.addEventListener('DOMContentLoaded', apply);

  /* ---------- 픽셀 도구 ---------- */
  const B4 = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+0.5)/16);
  const bay = (x,y) => B4[((y&3)<<2)|(x&3)];
  const hex2u = h => { const n = parseInt(h.slice(1),16); return ((255<<24)|((n&255)<<16)|(((n>>8)&255)<<8)|((n>>16)&255))>>>0; };
  const pick = (r,v,x,y) => { const n=r.length; let i=Math.floor(Math.max(0,Math.min(1,v))*(n-1)+bay(x,y)); return r[Math.max(0,Math.min(n-1,i))]; };
  const P = new Uint8Array(512); (()=>{ let s=1337; const a=[...Array(256).keys()]; for (let i=255;i>0;i--){ s=(s*1103515245+12345)&0x7fffffff; const j=s%(i+1); [a[i],a[j]]=[a[j],a[i]]; } for (let i=0;i<512;i++) P[i]=a[i&255]; })();
  const h2 = (i,j) => P[(i + P[j & 255]) & 255] / 255;
  function vn(x,y){ const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi, u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf); const a=h2(xi,yi), b=h2(xi+1,yi), c=h2(xi,yi+1), d=h2(xi+1,yi+1); return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v; }
  const fbm = (x,y) => vn(x,y)*0.55 + vn(x*2.03+5.2,y*2.03+1.3)*0.3 + vn(x*4.07+9.1,y*4.07+3.7)*0.15;
  const hsh = (x,y) => { const s = Math.sin(x*12.9898 + y*78.233)*43758.5453; return s - Math.floor(s); };
  const unit = () => matchMedia('(max-width:760px)').matches ? 2 : 3;
  window.CosmicPixel = { bay, hex2u, pick, fbm, hsh, unit };

  /* ---------- 공통 하늘: 깊은 보라 그라데이션(디더링 3단) + 드문 작은 별 + 십자 반짝이 몇 개 + 드문 혜성 ----------
     성운 구름은 없다. 색 단 사이의 좁은 띠에서만 디더링하고 나머지는 평평하게 칠해 글이 잘 읽히게 한다.
     바탕은 한 번만 그려 두고, 그 위에 반짝이와 혜성만 초당 12번 덧그린다. 저해상도(1/4) 캔버스. */
  const SPACE = ['#07051a','#0b0822','#100b2e','#17113f'].map(hex2u);   // 위(칠흑) → 아래(깊은 보라)
  const STAR  = ['#8a7fd6','#c8bff5','#fffbea'].map(hex2u);
  const DIM   = ['#2f2475','#4b3d8a','#8a7fd6'].map(hex2u);
  const WARMPINK = ['#8a7fd6','#b8a06a','#b07aa8'].map(hex2u);
  const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  const sky = { cv:null, g:null, base:null, W:0, H:0, sparks:[], comet:null, nextComet:0, last:0, raf:0 };
  function paintSkyBase(){
    const { W, H } = sky; const base = document.createElement('canvas'); base.width = W; base.height = H;
    const g = base.getContext('2d'), img = g.createImageData(W,H), buf = new Uint32Array(img.data.buffer);
    const n = SPACE.length - 1, w = 0.17;
    for (let y=0;y<H;y++) for (let x=0;x<W;x++){
      const f = Math.max(0, Math.min(1, 0.04 + 0.92 * (y / H) + 0.06 * (x / W - 0.5))) * n; let i = Math.floor(f); const fr = f - i;
      if (fr > 0.5 + w) i++; else if (fr > 0.5 - w && bay(x,y) < (fr - 0.5 + w) / (2 * w)) i++;
      let c = SPACE[Math.min(n, i)];
      const s = hsh(x+0.3,y+0.7); if (s < 0.0026) c = s < 0.0003 ? WARMPINK[(x + y) % 3] : DIM[s < 0.0011 ? 1 : 0]; // 밝은 별은 흰보라·연노랑·연분홍 세 가지
      buf[y*W+x] = c;
    }
    g.putImageData(img,0,0); sky.base = base;
  }
  function seedSparks(){
    const { W, H } = sky, n = W < 160 ? 4 : 7; sky.sparks = [];
    for (let i=0;i<n;i++){ const r1 = hsh(i*1.7+W, i*3.1+H), r2 = hsh(i*2.3+H, i*5.7+W);
      sky.sparks.push({ x: Math.floor(4 + r1 * (W - 8)), y: Math.floor(3 + r2 * (H * 0.9)), ph: r1 * 6.28, per: 2600 + r2 * 3200 }); }
  }
  function u2css(u){ return '#' + [u & 255, (u >> 8) & 255, (u >> 16) & 255].map(v => v.toString(16).padStart(2,'0')).join(''); }
  const CSS_STAR = STAR.map(u2css);
  function cross(g, x, y, arm, ramp){ // 십자 반짝이: 가운데 밝고 팔은 한 단계 어둡게
    g.fillStyle = ramp[2]; g.fillRect(x, y, 1, 1);
    for (let k=1;k<=arm;k++){ g.fillStyle = ramp[k === 1 ? 1 : 0]; g.fillRect(x+k,y,1,1); g.fillRect(x-k,y,1,1); g.fillRect(x,y+k,1,1); g.fillRect(x,y-k,1,1); }
  }
  function drawSkyFrame(t){
    const { g, W, H } = sky; if (!g || !sky.base) return;
    g.drawImage(sky.base, 0, 0);
    const still = reduced();
    for (const s of sky.sparks){
      const b = still ? 0.55 : Math.max(0, Math.sin(t / s.per * 6.2832 + s.ph)), ramp = CSS_STAR;
      if (b < 0.18) continue;
      if (b < 0.55){ g.fillStyle = ramp[1]; g.fillRect(s.x, s.y, 1, 1); }
      else cross(g, s.x, s.y, b > 0.86 ? 2 : 1, ramp);
    }
    if (still) return;
    if (!sky.comet && t > sky.nextComet){ const r = hsh(t, 1.3); sky.comet = { x0: W * (0.45 + r * 0.6), y0: -2 + hsh(t, 2.2) * H * 0.3, t0: t, len: W * (0.28 + r * 0.2) }; }
    if (sky.comet){
      const c = sky.comet, p = (t - c.t0) / 1300;
      if (p > 1){ sky.comet = null; sky.nextComet = t + 40000 + hsh(t, 4.4) * 40000; }
      else { const hx = c.x0 - c.len * p, hy = c.y0 + c.len * 0.62 * p;
        for (let k=0;k<9;k++){ const q = k / 9; g.fillStyle = CSS_STAR[k === 0 ? 2 : k < 4 ? 1 : 0]; if (k > 5 && bay(k, Math.floor(hy)) > 0.5) continue; g.fillRect(Math.round(hx + c.len * 0.11 * q), Math.round(hy - c.len * 0.068 * q), 1, 1); } }
    }
  }
  function skyLoop(t){
    sky.raf = requestAnimationFrame(skyLoop);
    if (document.hidden || t - sky.last < 1000/12) return; sky.last = t; drawSkyFrame(t);
  }
  function paintSky(){
    const cv = document.getElementById('sky'); if (!cv) return;
    const q = 4; sky.cv = cv; sky.W = Math.ceil(innerWidth/q); sky.H = Math.ceil(innerHeight/q);
    cv.width = sky.W; cv.height = sky.H; sky.g = cv.getContext('2d'); sky.g.imageSmoothingEnabled = false;
    paintSkyBase(); seedSparks(); sky.nextComet = performance.now() + 20000; drawSkyFrame(performance.now());
    if (!sky.raf && !reduced()) sky.raf = requestAnimationFrame(skyLoop);
  }
  function dither(){
    const S = unit(), c = document.createElement('canvas'); c.width = c.height = 4*S; const g = c.getContext('2d');
    for (let y=0;y<4;y++) for (let x=0;x<4;x++){ g.fillStyle = bay(x,y) < 0.22 ? '#16103b' : '#0e0a2a'; g.fillRect(x*S,y*S,S,S); }
    root.style.setProperty('--dither', `url(${c.toDataURL()})`);
  }
  function logo(){ // 머리띠의 작은 픽셀 행성 (12×12)
    document.querySelectorAll('canvas[data-logo]').forEach(cv => {
      cv.width = cv.height = 12; const g = cv.getContext('2d');
      const acc = getComputedStyle(cv).getPropertyValue('--accent').trim() || '#ffd36e';
      for (let y=0;y<12;y++) for (let x=0;x<12;x++){ const d = Math.hypot(x+0.5-6, y+0.5-6);
        if (d < 4.2){ g.fillStyle = (x+y < 9) ? '#fff4c8' : (d < 3 && bay(x,y) < 0.5 ? acc : '#c98a2e'); g.fillRect(x,y,1,1); } }
      g.fillStyle = '#8a7fd6'; for (let x=0;x<12;x++){ const y = Math.round(7 - (x-6)*0.35); if (Math.hypot(x+0.5-6,y+0.5-6) > 3.6) g.fillRect(x,y,1,1); }
      cv.classList.add('px');
    });
  }
  let rs; function boot(){ dither(); paintSky(); logo(); apply(); }
  document.addEventListener('DOMContentLoaded', boot);
  addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { dither(); paintSky(); }, 200); });
})();
