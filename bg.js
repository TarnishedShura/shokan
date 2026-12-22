// Night-city backdrop: layered skyline with parallax, flickering windows and neon, a passing train,
// cars on a wet street with reflections, fog and rain. One canvas; layers are pre-rendered on resize.
(function () {
  // the 3D city (js/city3d.js) takes over when it can; this painted one is the fallback
  let cv = document.getElementById('scene'), flat = /[?&]flat=1/.test(location.search); try { flat ||= !!JSON.parse(localStorage.getItem('shokan-save-v1'))?.settings?.flat3d; } catch { /* no save yet */ }
  if (!flat && window.City3D && 'WebGL2RenderingContext' in window) { let s = null; try { s = City3D(cv); } catch (e) { console.error(e); } if (s) { window.SCENE = s; return; } const n = cv.cloneNode(); cv.replaceWith(n); cv = n; }
  const g = cv.getContext('2d');
  const SIGNS = ['ラーメン', 'カラオケ', '居酒屋', 'ホテル', '書店', '喫茶', '薬', '焼肉', 'ゲーム', '寿司', 'BAR', '24H'];
  const NEON = ['#ff2e88', '#22e4ff', '#ffe14d', '#b66bff', '#3ee08f', '#ff6b3d'];
  let W = 0, H = 0, DPR = 1, layers = [], street = null, dyn = [], signs = [], cars = [], drops = [], splashes = [], train = null;
  let mx = 0, smx = 0, raf = 0, on = true, last = 0, nextTrain = 4000;
  let snow = false; // winter festival: snowfall and white rooftops instead of rain
  const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];
  const off = (w, h) => { const c = document.createElement('canvas'); c.width = w * DPR; c.height = h * DPR; const x = c.getContext('2d'); x.scale(DPR, DPR); return [c, x]; };
  const reduce = () => document.documentElement.classList.contains('rm') || matchMedia('(prefers-reduced-motion: reduce)').matches;

  // one skyline layer: buildings with rooftop details and windows (some windows stay dynamic so they can flicker)
  function layer(depth) {
    const pad = 60 * (depth + 1), w = W + pad * 2, base = H * (0.86 - depth * 0.02), [c, x] = off(w, H);
    const tone = ['#120f28', '#0d0b1e', '#08070f'][depth], lit = [0.05, 0.08, 0.1][depth];
    const minH = H * [0.26, 0.16, 0.08][depth], maxH = H * [0.52, 0.4, 0.3][depth], minW = [26, 50, 90][depth], maxW = [70, 120, 200][depth];
    let bx = -10;
    while (bx < w) {
      const bw = rnd(minW, maxW), bh = rnd(minH, maxH), top = base - bh;
      const grad = x.createLinearGradient(0, top, 0, base);
      grad.addColorStop(0, tone); grad.addColorStop(1, depth === 2 ? '#050409' : tone);
      x.fillStyle = grad; x.fillRect(bx, top, bw, bh + H);
      // rooftops: stepped tops, antennas with blinking lights, water tanks
      const r = Math.random();
      if (r < 0.3) { x.fillRect(bx + bw * 0.2, top - bh * 0.08, bw * 0.6, bh * 0.08); }
      else if (r < 0.5) { x.fillRect(bx + bw * 0.48, top - bh * 0.22, 2, bh * 0.22); if (depth < 2) dyn.push({ d: depth, x: bx + bw * 0.48 + 1 - pad, y: top - bh * 0.22, blink: rnd(0, 6), red: true }); }
      else if (r < 0.62) { x.fillRect(bx + bw * 0.6, top - 14, 16, 12); x.fillRect(bx + bw * 0.6 + 2, top - 2, 2, 4); x.fillRect(bx + bw * 0.6 + 12, top - 2, 2, 4); }
      if (snow) { const sh = [2, 3, 5][depth]; x.fillStyle = ['rgba(150,160,205,.75)', 'rgba(190,200,235,.8)', 'rgba(225,232,250,.85)'][depth]; x.beginPath(); x.moveTo(bx, top + 1); const m = Math.max(2, Math.round(bw / (sh * 7))); for (let i = 0; i < m; i++) x.quadraticCurveTo(bx + bw * (i + 0.5) / m, top - sh * rnd(1.2, 2.4), bx + bw * (i + 1) / m, top - (i === m - 1 ? -1 : sh * 0.4)); x.lineTo(bx + bw, top + sh); x.lineTo(bx, top + sh); x.fill(); }
      // windows
      const cw = depth === 0 ? 3 : depth === 1 ? 4 : 6, chh = cw * 1.4, gx = cw * 2.3, gy = chh * 1.9;
      for (let wy = top + 10; wy < base - 8; wy += gy) for (let wx = bx + 6; wx < bx + bw - 8; wx += gx) {
        const p = Math.random();
        if (p < lit) { x.fillStyle = Math.random() < 0.75 ? '#ffcf7a' : '#8fe9ff'; x.globalAlpha = rnd(0.18, 0.6); x.fillRect(wx, wy, cw, chh); x.globalAlpha = 1; }
        else if (p < lit + 0.006 && dyn.length < 140) dyn.push({ d: depth, x: wx - pad, y: wy, w: cw, h: chh, c: Math.random() < 0.7 ? '#ffcf7a' : '#8fe9ff', on: Math.random() < 0.5, t: rnd(1, 9) });
      }
      // neon signs on the middle and near layers
      if (depth > 0 && bh > H * 0.18 && Math.random() < (depth === 1 ? 0.28 : 0.45)) signs.push({ d: depth, x: bx + bw * rnd(0.15, 0.6) - pad, y: top + bh * rnd(0.08, 0.25), text: pick(SIGNS), c: pick(NEON), size: depth === 1 ? 13 : 19, flick: Math.random() < 0.35, ph: rnd(0, 10) });
      bx += bw + rnd(-4, depth === 2 ? 40 : 6);
    }
    return { c, pad, par: [8, 18, 36][depth] };
  }
  function signImg(s) { // pre-rendered glowing vertical sign
    const chars = [...s.text], fs = s.size, w = fs + 18, h = chars.length * (fs + 3) + 18, [c, x] = off(w + 40, h + 40);
    x.translate(20, 20); x.strokeStyle = s.c; x.lineWidth = 2; x.shadowColor = s.c; x.shadowBlur = 14;
    x.fillStyle = 'rgba(10,6,20,.85)'; x.fillRect(0, 0, w, h); x.strokeRect(0, 0, w, h);
    x.font = `900 ${fs}px "Zen Kaku Gothic New", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'top'; x.fillStyle = '#fff';
    chars.forEach((ch, i) => { x.shadowBlur = 12; x.fillText(ch, w / 2, 9 + i * (fs + 3)); });
    s.img = c; s.w = w + 40; s.h = h + 40;
  }
  function build() {
    DPR = matchMedia('(pointer: coarse)').matches ? 0.75 : Math.min(1.5, devicePixelRatio || 1); W = innerWidth; H = innerHeight; // a soft background doesn't need retina pixels on phones
    cv.width = W * DPR; cv.height = H * DPR; g.setTransform(DPR, 0, 0, DPR, 0, 0);
    dyn = []; signs = [];
    layers = [layer(0), layer(1), layer(2)];
    signs.forEach(signImg);
    cars = Array.from({ length: 5 }, () => car(true));
    drops = Array.from({ length: Math.round(W / 9) }, () => ({ x: rnd(0, W), y: rnd(0, H), v: rnd(9, 16), l: rnd(10, 22) }));
    splashes = [];
  }
  const car = (anywhere) => { const dir = Math.random() < 0.5 ? 1 : -1; return { dir, x: anywhere ? rnd(0, W) : dir > 0 ? -80 : W + 80, v: rnd(1.6, 3.4) * dir, lane: dir > 0 ? 0.955 : 0.93 }; };

  // phones and tablets draw the city at 30 fps, and it pauses entirely while a full-screen page (arena, pack opening) covers it
  const LITE = matchMedia('(pointer: coarse)').matches; let lastDraw = 0, held = false; // held: the page asks the city to freeze while something big animates
  function frame(t) {
    raf = 0; if (!on || !layers.length) return; // not built yet (fonts still loading)
    if (held || document.querySelector('.ov, .dr-arena')) { setTimeout(() => go(), held ? 200 : 700); return; }
    if (LITE && t - lastDraw < 31) { raf = requestAnimationFrame(frame); return; }
    lastDraw = t;
    const dt = Math.min(50, t - (last || t)); last = t;
    smx += (mx - smx) * 0.05;
    g.clearRect(0, 0, W, H);
    // sky: deep gradient with a city glow near the horizon
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#07061a'); sky.addColorStop(0.55, '#140a2a'); sky.addColorStop(0.8, '#2a0d34'); sky.addColorStop(1, '#07070f');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(W * 0.7, H * 0.85, 0, W * 0.7, H * 0.85, W * 0.7);
    glow.addColorStop(0, 'rgba(255,46,136,.16)'); glow.addColorStop(1, 'rgba(255,46,136,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
    const glow2 = g.createRadialGradient(W * 0.15, H * 0.8, 0, W * 0.15, H * 0.8, W * 0.5);
    glow2.addColorStop(0, 'rgba(34,228,255,.1)'); glow2.addColorStop(1, 'rgba(34,228,255,0)'); g.fillStyle = glow2; g.fillRect(0, 0, W, H);
    layers.forEach((L, d) => {
      const ox = -L.pad - smx * L.par;
      g.drawImage(L.c, ox, 0, L.c.width / DPR, H);
      // dynamic windows and blinking roof lights on this layer
      for (const w of dyn) if (w.d === d) {
        if (w.red) { const a = (Math.sin(t / 500 + w.blink) + 1) / 2; g.fillStyle = `rgba(255,60,60,${0.2 + a * 0.8})`; g.fillRect(w.x + L.pad + ox - 1, w.y - 2, 3, 3); continue; }
        w.t -= dt / 1000; if (w.t < 0) { w.on = !w.on; w.t = rnd(2, 14); }
        if (w.on) { g.fillStyle = w.c; g.globalAlpha = 0.55; g.fillRect(w.x + L.pad + ox, w.y, w.w, w.h); g.globalAlpha = 1; }
      }
      for (const s of signs) if (s.d === d) {
        let a = 1; if (s.flick) { const k = (t / 1000 + s.ph) % 7; a = k > 6.6 ? (Math.random() < 0.5 ? 0.15 : 0.9) : 1; }
        g.globalAlpha = a; g.drawImage(s.img, s.x + L.pad + ox - 20, s.y - 20, s.w, s.h); g.globalAlpha = 1;
      }
      // fog between layers
      const fy = H * (0.6 + d * 0.06), fog = g.createLinearGradient(0, fy, 0, H * 0.9);
      fog.addColorStop(0, 'rgba(40,20,70,0)'); fog.addColorStop(1, `rgba(40,20,70,${0.22 - d * 0.05})`); g.fillStyle = fog; g.fillRect(0, fy, W, H);
      // the elevated train runs between the far and middle layers
      if (d === 0) drawTrain(dt, ox);
    });
    // wet street with reflections of the neon above
    const sy = H * 0.9;
    g.fillStyle = '#06050b'; g.fillRect(0, sy, W, H - sy);
    g.save(); g.globalAlpha = 0.22; g.translate(0, sy * 2); g.scale(1, -1);
    const L = layers[2]; g.drawImage(L.c, -L.pad - smx * L.par, 0, L.c.width / DPR, H); g.restore();
    for (const s of signs) if (s.d === 2) { g.fillStyle = s.c; g.globalAlpha = 0.18; g.fillRect(s.x - smx * L.par + s.w / 2 - 23, sy + 4, 6, H - sy); g.globalAlpha = 1; }
    const wet = g.createLinearGradient(0, sy, 0, H); wet.addColorStop(0, 'rgba(7,7,15,.2)'); wet.addColorStop(1, 'rgba(7,7,15,.85)'); g.fillStyle = wet; g.fillRect(0, sy, W, H - sy);
    // cars: headlights one way, taillights the other, with streaks on the wet road
    for (const c of cars) {
      c.x += c.v * dt / 16; if (c.x < -120 || c.x > W + 120) Object.assign(c, car(false));
      const y = H * c.lane, col = c.dir > 0 ? '255,240,210' : '255,50,70';
      g.fillStyle = `rgba(${col},.95)`; g.fillRect(c.x, y, 4, 2); g.fillRect(c.x + 14 * -c.dir, y, 4, 2);
      const st = g.createLinearGradient(c.x, y, c.x - c.dir * 90, y); st.addColorStop(0, `rgba(${col},.35)`); st.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = st; g.fillRect(Math.min(c.x, c.x - c.dir * 90), y + 3, 90, 2);
    }
    // rain and splashes
    if (snow && !reduce()) {
      g.fillStyle = 'rgba(235,242,255,.7)'; g.beginPath();
      for (const r of drops) { const s = (r.l - 8) * 0.14; r.y += r.v * 0.09 * dt / 16 * (1 + s); r.x += Math.sin(t / 1100 + r.l * 5) * 0.3; if (r.y > H + 4) { r.y = -6; r.x = rnd(0, W); } g.moveTo(r.x + s, r.y); g.arc(r.x, r.y, s, 0, 6.3); }
      g.fill();
    } else if (!reduce()) {
      g.strokeStyle = 'rgba(170,200,255,.16)'; g.lineWidth = 1; g.beginPath();
      for (const r of drops) {
        r.y += r.v * dt / 16; r.x -= r.v * 0.15 * dt / 16;
        if (r.y > sy + rnd(0, H - sy)) { if (splashes.length < 60) splashes.push({ x: r.x, y: r.y, r: 0 }); r.y = -r.l; r.x = rnd(0, W + 60); }
        g.moveTo(r.x, r.y); g.lineTo(r.x + r.l * 0.15, r.y - r.l);
      }
      g.stroke();
      g.strokeStyle = 'rgba(170,200,255,.25)';
      splashes = splashes.filter((s) => (s.r += dt / 40) < 6);
      for (const s of splashes) { g.globalAlpha = 1 - s.r / 6; g.beginPath(); g.ellipse(s.x, s.y, s.r, s.r * 0.3, 0, 0, 6.3); g.stroke(); }
      g.globalAlpha = 1;
    }
    raf = requestAnimationFrame(frame);
  }
  function drawTrain(dt, ox) {
    nextTrain -= dt;
    if (!train && nextTrain < 0) { const dir = Math.random() < 0.5 ? 1 : -1; train = { dir, x: dir > 0 ? -900 : W + 900, v: 0.5 * dir }; }
    const ty = H * 0.7;
    g.fillStyle = '#0a0916'; g.fillRect(0, ty + 14, W, 4); // the track
    if (!train) return;
    train.x += train.v * dt;
    for (let i = 0; i < 6; i++) {
      const cx = train.x - train.dir * i * 132;
      g.fillStyle = '#15122a'; g.fillRect(cx, ty, 126, 14);
      g.fillStyle = 'rgba(255,225,160,.75)'; for (let k = 0; k < 8; k++) g.fillRect(cx + 6 + k * 15, ty + 4, 9, 5);
    }
    g.fillStyle = 'rgba(34,228,255,.8)'; g.fillRect(train.x + (train.dir > 0 ? 124 : 0), ty + 3, 2, 8);
    if ((train.dir > 0 && train.x - 800 > W) || (train.dir < 0 && train.x + 800 < 0)) { train = null; nextTrain = rnd(18000, 34000); }
  }
  const go = () => { if (on && !raf) raf = requestAnimationFrame(frame); };
  addEventListener('resize', () => { clearTimeout(build.t); build.t = setTimeout(() => { build(); go(); }, 150); });
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; }, { passive: true });
  document.addEventListener('visibilitychange', go);
  window.SCENE = { snow(v) { if (snow === !!v) return; snow = !!v; if (layers.length) { build(); go(); } }, refresh() { on = true; go(); }, wake: go, hold(v) { held = !!v; if (!held) go(); } };
  const start = () => { build(); go(); };
  if (document.fonts?.ready) document.fonts.ready.then(start); else start();
})();
