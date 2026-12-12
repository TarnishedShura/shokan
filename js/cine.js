/* SHŌKAN · cinematics (motion-comic style). Ported from proto/draft-cinematic.html, the approved preview.
   A fixed 1280×720 stage scaled to fit the screen, a 2.5D painted rooftop, a canvas effects layer and real audio.
   Every sequence can be skipped: waits throw SKIP once Skip is pressed, and the caller catches it. */
'use strict';
const CINE = (() => {
  const W = 1280, H = 720, LW = 1600, LH = 900;
  const $c = (s, el) => (el || root)?.querySelector(s);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const SKIP = new Error('skip');
  let keep = false, root = null, stage, cam, scenes, fxC, fxbC, fx, fxb, raf = 0, last = 0, skipped = false, skipRes = null, skipP = null, onSkip = null;
  const ease = { snap: 'cubic-bezier(.1,1.4,.3,1)', out: 'cubic-bezier(.16,1,.3,1)', in: 'cubic-bezier(.7,0,.84,0)' };
  // a wait that ends early (and throws) when Skip is pressed
  const w = (ms) => Promise.race([sleep(ms), skipP]).then(() => { if (skipped) throw SKIP; });
  const fin = (a) => Promise.race([a.finished, skipP]).then(() => { if (skipped) throw SKIP; });
  const anim = (node, kf, o) => node.animate(kf, { fill: 'both', easing: 'cubic-bezier(.2,.8,.2,1)', ...o });
  const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
  const escH = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const tween = (obj, key, to, ms) => new Promise((res) => { const from = obj[key], t0 = performance.now(); const st = (n) => { const k = Math.min(1, (n - t0) / ms); obj[key] = from + (to - from) * (1 - Math.pow(1 - k, 3)); k < 1 ? requestAnimationFrame(st) : res(); }; requestAnimationFrame(st); });
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------- audio: real tracks looped on the beat, sound effects only at key moments ----------
  const CA = (() => {
    const TRACKS = { rooftop: { file: 'music-rooftop.mp3', drop: 15.335, loopStart: 15.335, loopEnd: 114.553 }, temple: { file: 'music-temple.mp3', drop: 13.96, loopStart: 13.96, loopEnd: 40.44 } };
    const SFX = { punch: 'sfx-punch.mp3', slash: 'sfx-slash.mp3', flip: 'sfx-flip.mp3', lightning: 'sfx-lightning.mp3', scratch: 'sfx-scratch.mp3', victory: 'sfx-victory.mp3' };
    let ctx, master, musGain, musFilter, sfxGain, buf = {}, src = null, loading = null, on = true, vol = 0.8;
    function init() {
      if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); return loading; }
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return Promise.resolve(); }
      master = ctx.createGain(); master.gain.value = vol; master.connect(ctx.destination);
      musFilter = ctx.createBiquadFilter(); musFilter.type = 'lowpass'; musFilter.frequency.value = 20000;
      musGain = ctx.createGain(); musGain.gain.value = 0.7; musFilter.connect(musGain).connect(master);
      sfxGain = ctx.createGain(); sfxGain.gain.value = 0.85; sfxGain.connect(master);
      const get = (name, file) => fetch('audio/' + file).then((r) => r.arrayBuffer()).then((a) => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).then((b) => (buf[name] = b)).catch(() => {});
      loading = Promise.all([...Object.entries(SFX).map(([k, f]) => get(k, f)), ...Object.entries(TRACKS).map(([k, t]) => get('m_' + k, t.file))]);
      return loading;
    }
    function play(name, at = 0) {
      stopSrc(0.05); const t = TRACKS[name], b = buf['m_' + name]; if (!b || !on) return;
      src = ctx.createBufferSource(); src.buffer = b; src.loop = true; src.loopStart = t.loopStart; src.loopEnd = t.loopEnd;
      src.connect(musFilter); const g = musGain.gain; g.cancelScheduledValues(ctx.currentTime); g.setValueAtTime(0, ctx.currentTime); g.linearRampToValueAtTime(0.7, ctx.currentTime + 0.4);
      src.start(ctx.currentTime, at); src._t0 = ctx.currentTime - at;
    }
    function stopSrc(fade = 0.5) { if (!src) return; const s = src; src = null; const g = musGain.gain; g.cancelScheduledValues(ctx.currentTime); g.setValueAtTime(g.value, ctx.currentTime); g.linearRampToValueAtTime(0, ctx.currentTime + fade); try { s.stop(ctx.currentTime + fade + 0.05); } catch { /* already stopped */ } }
    const pos = () => (src ? ctx.currentTime - src._t0 : 0);
    function fx(name, v = 1, rate = 1) { const b = buf[name]; if (!b || !ctx || !on) return; const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = v; s.buffer = b; s.playbackRate.value = rate; s.connect(g).connect(sfxGain); s.start(); if (v > 0.5) duck(); }
    function duck() { if (!src) return; const g = musGain.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.45, t + 0.03); g.linearRampToValueAtTime(0.7, t + 0.45); }
    function filt(hz) { if (!ctx) return; musFilter.frequency.cancelScheduledValues(ctx.currentTime); musFilter.frequency.setTargetAtTime(hz, ctx.currentTime, 0.12); }
    let arena = 'rooftop';
    return {
      init, arena(n) { if (TRACKS[n] && n !== arena) { arena = n; if (src) stopSrc(0.2); } }, config(o) { on = o.on; vol = o.volume ?? vol; if (master) master.gain.value = vol; if (!on) stopSrc(0.1); },
      music(sec) {
        if (!ctx) return; const t = TRACKS[arena];
        if (sec === 'intro') { play(arena, 0); filt(20000); }
        else if (sec === 'full') { if (!src || pos() < t.drop - 0.5) play(arena, t.drop); filt(20000); }
        else if (sec === 'tense') { if (!src) play(arena, t.drop); filt(4200); }
        else if (sec === 'gag') filt(700);
        else if (sec === 'soft') { if (!src) play(arena, t.drop); filt(1500); }
      },
      stop(f = 0.5) { if (ctx) stopSrc(f); },
      impact() { fx('punch', 0.9); }, hit(v = 0.5) { fx('punch', v, 0.88 + Math.random() * 0.24); }, stamp() { fx('punch', 0.7); },
      slash() { fx('slash', 1); }, flip() { fx('flip', 0.9); }, place() { fx('flip', 0.55); }, thunder() { fx('lightning', 0.8); },
      scratch() { fx('scratch', 0.9); }, sadTrombone() { fx('scratch', 0.8); }, fanfare() { fx('victory', 1); },
    };
  })();

  // ---------- particles and manga effects ----------
  const P = { lines: 0, linesCol: '#fff', cx: 640, cy: 360, eq: [], bolts: [], fire: [], embers: [], fireOn: false, fx0: 0, fw: 0, fireCol: 0 };
  const X = { aura: [], aurOn: false, ax: 0, ay: 0, auraCol: [60, 230, 120], spark: [], sparkOn: false, sparkCols: null, cloud: null, petals: [], petOn: false };
  const EQ = ['f(x) → ∞', '∇·v = 0', 'Σ F = ma', 'E = mc²', 'v⃗ = −v⃗', 'dθ/dt', '∂/∂x', 'P(win) = 1', '∫ F·dx', 'x ↦ −x', 'λ = h/p', 'Δv'];
  function bolt(x1, y1, x2, y2, d = 0) {
    const pts = [[x1, y1]], n = 10;
    for (let i = 1; i < n; i++) { const t = i / n; pts.push([x1 + (x2 - x1) * t + (Math.random() - 0.5) * 80, y1 + (y2 - y1) * t + (Math.random() - 0.5) * 40]); }
    pts.push([x2, y2]); P.bolts.push({ pts, life: 1 });
    if (d < 1) for (let i = 0; i < 2; i++) { const p = pts[2 + (Math.random() * 6 | 0)]; bolt(p[0], p[1], p[0] + (Math.random() - 0.5) * 300, p[1] + 100 + Math.random() * 200, d + 1); }
  }
  const CAMV = { x: 0, y: 0, z: 1 }; let LAYERS = [], DYN = null, dg = null, steam = [], motes = [], mist = [], leaves = [];
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(50, now - last) / 16.67; last = now;
    fx.clearRect(0, 0, W, H); fxb.clearRect(0, 0, W, H);
    if (P.lines > 0.01) { fx.save(); fx.globalAlpha = P.lines; fx.fillStyle = P.linesCol;
      for (let i = 0; i < 90; i++) { const a = Math.random() * Math.PI * 2, r0 = 170 + Math.random() * 160, ww = 0.006 + Math.random() * 0.012;
        fx.beginPath(); fx.moveTo(P.cx + Math.cos(a) * r0, P.cy + Math.sin(a) * r0); fx.lineTo(P.cx + Math.cos(a - ww) * 1100, P.cy + Math.sin(a - ww) * 1100); fx.lineTo(P.cx + Math.cos(a + ww) * 1100, P.cy + Math.sin(a + ww) * 1100); fx.fill(); }
      fx.restore(); }
    for (const e of P.eq) { e.x += e.vx * dt; e.y += e.vy * dt; e.r += e.vr * dt; e.a = Math.min(1, e.a + 0.04 * dt);
      fx.save(); fx.translate(e.x, e.y); fx.rotate(e.r); fx.globalAlpha = e.a * e.o * 0.85; fx.fillStyle = e.c; fx.font = `700 ${e.s}px 'Zen Kaku Gothic New', serif`; fx.shadowColor = e.c; fx.shadowBlur = 14;
      if (e.arrow) { fx.strokeStyle = e.c; fx.lineWidth = 3; fx.beginPath(); fx.moveTo(-e.s, 0); fx.lineTo(e.s, 0); fx.lineTo(e.s - 14, -9); fx.moveTo(e.s, 0); fx.lineTo(e.s - 14, 9); fx.stroke(); }
      else if (e.ring) { fx.strokeStyle = e.c; fx.lineWidth = 2; fx.beginPath(); fx.arc(0, 0, e.s, 0, Math.PI * 1.6); fx.stroke(); }
      else fx.fillText(e.t, 0, 0); fx.restore(); }
    P.bolts = P.bolts.filter((b) => (b.life -= 0.09 * dt) > 0);
    for (const b of P.bolts) for (const [lw, c] of [[12, 'rgba(80, 170, 255, 0.35)'], [5, 'rgba(160, 230, 255, 0.8)'], [2, '#fff']]) { fx.save(); fx.globalAlpha = b.life; fx.strokeStyle = c; fx.lineWidth = lw; fx.shadowColor = '#5ac8ff'; fx.shadowBlur = 25; fx.beginPath(); b.pts.forEach(([x, y], i) => (i ? fx.lineTo(x, y) : fx.moveTo(x, y))); fx.stroke(); fx.restore(); }
    if (P.fireOn) for (let i = 0; i < 9 * dt; i++) P.fire.push({ x: P.fx0 + Math.random() * P.fw, y: 740, vx: (Math.random() - 0.5) * 2, vy: -(6 + Math.random() * 9), s: 30 + Math.random() * 60, life: 1 });
    fx.save(); fx.globalCompositeOperation = 'lighter';
    P.fire = P.fire.filter((f) => (f.life -= 0.022 * dt) > 0);
    for (const f of P.fire) { f.x += f.vx * dt + Math.sin(f.y / 40) * 0.8; f.y += f.vy * dt; const r = f.s * f.life, g = fx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      g.addColorStop(0, `rgba(255, 230, 150, ${0.5 * f.life})`); g.addColorStop(0.4, `rgba(255, 110, 30, ${0.35 * f.life})`); g.addColorStop(1, 'rgba(200, 20, 0, 0)'); fx.fillStyle = g; fx.fillRect(f.x - r, f.y - r, r * 2, r * 2); }
    if (P.fireOn && Math.random() < 0.6) P.embers.push({ x: P.fx0 + Math.random() * P.fw, y: 720, vx: (Math.random() - 0.5) * 4, vy: -(4 + Math.random() * 7), life: 1 });
    P.embers = P.embers.filter((e) => (e.life -= 0.012 * dt) > 0);
    for (const e of P.embers) { e.x += e.vx * dt; e.y += e.vy * dt; fx.fillStyle = `rgba(255, ${150 + 80 * e.life | 0}, 60, ${e.life})`; fx.fillRect(e.x, e.y, 3, 3); }
    // aura (color per character)
    const [ar, ag, ab] = X.auraCol;
    if (X.aurOn) for (let i = 0; i < 6 * dt; i++) X.aura.push({ x: X.ax + (Math.random() - 0.5) * 360, y: X.ay + 260, vy: -(5 + Math.random() * 7), s: 20 + Math.random() * 40, life: 1 });
    X.aura = X.aura.filter((a) => (a.life -= 0.025 * dt) > 0);
    for (const a of X.aura) { a.y += a.vy * dt; a.x += Math.sin(a.y / 30) * 1.2; const r = a.s * a.life, g = fx.createRadialGradient(a.x, a.y, 0, a.x, a.y, r);
      g.addColorStop(0, `rgba(${(ar + 510) / 3 | 0}, ${(ag + 510) / 3 | 0}, ${(ab + 510) / 3 | 0}, ${0.5 * a.life})`); g.addColorStop(0.5, `rgba(${ar}, ${ag}, ${ab}, ${0.3 * a.life})`); g.addColorStop(1, `rgba(${ar / 2 | 0}, ${ag / 2 | 0}, ${ab / 2 | 0}, 0)`); fx.fillStyle = g; fx.fillRect(a.x - r, a.y - r, r * 2, r * 2); }
    fx.restore();
    // sparkles (gag) and petals (love)
    if (X.sparkOn && Math.random() < 0.5 * dt) X.spark.push({ x: 380 + Math.random() * 860, y: 60 + Math.random() * 600, s: 6 + Math.random() * 14, life: 1, c: (X.sparkCols || ['#ffd1e8', '#fff3a8', '#c8e9ff', '#ffffff'])[Math.random() * 4 | 0] });
    X.spark = X.spark.filter((p) => (p.life -= 0.02 * dt) > 0);
    for (const p of X.spark) { const k = Math.sin(p.life * Math.PI), s = p.s * k; fx.save(); fx.translate(p.x, p.y); fx.globalAlpha = k; fx.fillStyle = p.c; fx.shadowColor = p.c; fx.shadowBlur = 12;
      fx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.28 : s, a = (i / 8) * Math.PI * 2; fx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } fx.fill(); fx.restore(); }
    if (X.petOn && Math.random() < 0.9 * dt) X.petals.push({ x: Math.random() * 1400 - 60, y: -20, vx: 0.6 + Math.random() * 1.4, vy: 1.4 + Math.random() * 1.8, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.08, s: 7 + Math.random() * 8 });
    X.petals = X.petals.filter((p) => p.y < 760);
    for (const p of X.petals) { p.x += (p.vx + Math.sin(p.y / 50)) * dt; p.y += p.vy * dt; p.r += p.vr * dt; fx.save(); fx.translate(p.x, p.y); fx.rotate(p.r); fx.fillStyle = 'rgba(255, 183, 213, .9)'; fx.beginPath(); fx.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, 7); fx.fill(); fx.restore(); }
    if (X.cloud) { const c = X.cloud; c.t += dt; fx.save(); fx.fillStyle = '#3a3f55'; for (const [dx, dy, r] of [[-60, 0, 46], [0, -20, 60], [60, 0, 46], [-20, 20, 44], [30, 18, 44]]) { fx.beginPath(); fx.arc(c.x + dx + Math.sin(c.t / 20) * 4, c.y + dy, r, 0, 7); fx.fill(); }
      fx.strokeStyle = 'rgba(160, 180, 230, 0.7)'; fx.lineWidth = 2; fx.beginPath(); for (let i = 0; i < 14; i++) { const x = c.x - 80 + ((i * 37 + c.t * 9) % 170), y = c.y + 50 + ((i * 53 + c.t * 14) % 220); fx.moveTo(x, y); fx.lineTo(x - 3, y + 16); } fx.stroke(); fx.restore(); }
    // the living rooftop and the parallax camera
    if (DYN) {
      const t = now / 1000; dg.clearRect(0, 0, LW, LH);
      if (AR === 'temple') {
        // lanterns breathe, mist drifts over the stones, petals fall
        for (const l of TEMPLE.lamps) { const f = 0.55 + 0.25 * Math.sin(t * 3 + l.x) + 0.12 * Math.sin(t * 11 + l.y); glow(dg, l.x, l.y, 60 * l.s, 'rgba(255,190,110,A)', f * 0.55); dg.fillStyle = `rgba(255,236,180,${0.35 + f * 0.5})`; dg.fillRect(l.x - 14 * l.s, l.y - 13 * l.s, 28 * l.s, 26 * l.s); }
        if (mist.length < 9 && Math.random() < 0.04 * dt) mist.push({ x: -300, y: 560 + Math.random() * 120, r: 160 + Math.random() * 140, v: 0.25 + Math.random() * 0.35, a: 0.1 + Math.random() * 0.1 });
        for (const m of mist) { m.x += m.v * dt; const gr = fxb.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r); gr.addColorStop(0, `rgba(255,215,220,${m.a})`); gr.addColorStop(1, 'rgba(255,215,220,0)'); fxb.fillStyle = gr; fxb.fillRect(m.x - m.r, m.y - m.r, m.r * 2, m.r * 2); }
        mist = mist.filter((m) => m.x < W + 300);
        if (leaves.length < 50 && Math.random() < 0.5 * dt) leaves.push({ x: Math.random() * 1500 - 200, y: -20, vx: 0.5 + Math.random() * 1.2, vy: 0.9 + Math.random() * 1.2, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.06, s: 4 + Math.random() * 5 });
        for (const p of leaves) { p.x += (p.vx + Math.sin(p.y / 60) * 0.6) * dt; p.y += p.vy * dt; p.r += p.vr * dt; fxb.save(); fxb.translate(p.x, p.y); fxb.rotate(p.r); fxb.fillStyle = 'rgba(255,186,210,.85)'; fxb.beginPath(); fxb.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, 7); fxb.fill(); fxb.restore(); }
        leaves = leaves.filter((p) => p.y < H + 20);
      } else {
      for (const b of ROOF.blink) if (Math.sin(t * 2 + b.p) > 0.6) glow(dg, b.x, b.y, 14, 'rgba(255,40,60,A)', 1);
      for (const f of ROOF.flick) if (Math.sin(t * 9 + f.x) > 0.2) { dg.fillStyle = 'rgba(255,240,200,.95)'; dg.fillRect(f.x, f.y, 6, 8); }
      if (Math.random() < 0.3 * dt) steam.push({ x: 263, y: 455, r: 10, a: 0.35 });
      for (const s of steam) { s.y -= 0.9 * dt; s.x += 0.4 * dt; s.r += 0.35 * dt; s.a -= 0.003 * dt; const px = s.x - 160 - CAMV.x * 0.5, py = s.y - 90 - CAMV.y * 0.5; const gr = fxb.createRadialGradient(px, py, 0, px, py, s.r); gr.addColorStop(0, `rgba(180,175,230,${Math.max(0, s.a)})`); gr.addColorStop(1, 'rgba(180,175,230,0)'); fxb.fillStyle = gr; fxb.fillRect(px - s.r, py - s.r, s.r * 2, s.r * 2); }
      steam = steam.filter((s) => s.a > 0);
      }
      if (AR === 'rooftop') for (const m of motes) { m.y -= m.v * dt; m.x += Math.sin(m.y / 60) * 0.3; if (m.y < -10) { m.y = 730; m.x = Math.random() * W; } fxb.fillStyle = `rgba(200,190,255,${0.25 + 0.35 * Math.abs(Math.sin(t + m.a * 6))})`; fxb.fillRect(m.x, m.y, 2, 2); }
      for (const L of LAYERS) { const k = 1 + (CAMV.z - 1) * L.d; L.el.style.transform = `translate(${-160 - CAMV.x * L.d}px, ${-90 - CAMV.y * L.d}px) scale(${k})`; }
    }
  }
  function glow(g, x, y, r, col, a = 1) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }

  // ---------- the temple courtyard at dusk: same layer depths, its own painting ----------
  const TEMPLE = { urls: null, depth: [0.03, 0.1, 0.25, 0.5, 0.6, 1.0], blur: [0, 0, 0, 0, 0, 2.5], lamps: [], dynD: 0.5 };
  function paintTemple() {
    if (TEMPLE.urls) return TEMPLE.urls;
    const rnd = mulberry(77), urls = [];
    const layer = (paint) => { const cv = document.createElement('canvas'); cv.width = LW; cv.height = LH; const g = cv.getContext('2d'); paint(g); urls.push(cv.toDataURL('image/png')); };
    // 0. dusk sky, a low red sun, thin streaks of cloud
    layer((g) => {
      const sk = g.createLinearGradient(0, 0, 0, LH); sk.addColorStop(0, '#160c2e'); sk.addColorStop(0.35, '#3d1d4f'); sk.addColorStop(0.6, '#8a3550'); sk.addColorStop(0.78, '#e2734f'); sk.addColorStop(1, '#f2a65a'); g.fillStyle = sk; g.fillRect(0, 0, LW, LH);
      for (let i = 0; i < 120; i++) { const a = rnd(); g.fillStyle = `rgba(255,240,230,${0.15 + a * 0.5})`; g.fillRect(rnd() * LW, rnd() * LH * 0.3, 1, 1); }
      glow(g, 800, 360, 480, 'rgba(255,150,90,A)', 0.35); glow(g, 800, 360, 220, 'rgba(255,200,140,A)', 0.4);
      const sg = g.createRadialGradient(780, 340, 10, 800, 360, 125); sg.addColorStop(0, '#fff3d8'); sg.addColorStop(0.6, '#ffb27a'); sg.addColorStop(1, '#f0623f'); g.fillStyle = sg; g.beginPath(); g.arc(800, 360, 120, 0, 7); g.fill();
      g.save(); g.filter = 'blur(6px)'; for (const [x, y, ww, al] of [[600, 300, 420, 0.5], [1050, 270, 380, 0.45], [820, 395, 520, 0.4], [300, 230, 300, 0.35], [1300, 330, 340, 0.35]]) { g.fillStyle = `rgba(90,30,70,${al})`; g.beginPath(); g.ellipse(x, y, ww, 7, 0, 0, 7); g.fill(); } g.restore();
      // a few birds
      g.strokeStyle = 'rgba(40,15,40,.8)'; g.lineWidth = 2; for (const [x, y, s] of [[560, 200, 9], [585, 215, 7], [610, 195, 6], [1040, 180, 8]]) { g.beginPath(); g.moveTo(x - s, y); g.quadraticCurveTo(x - s / 2, y - s / 2, x, y); g.quadraticCurveTo(x + s / 2, y - s / 2, x + s, y); g.stroke(); }
    });
    // 1. mountain ranges in haze
    layer((g) => {
      const ridge = (base, amp, col, seed) => { const r2 = mulberry(seed); g.fillStyle = col; g.beginPath(); g.moveTo(0, LH); let y = base; for (let x = 0; x <= LW; x += 40) { y = base - Math.abs(Math.sin(x / (160 + r2() * 60) + seed)) * amp - r2() * amp * 0.35; g.lineTo(x, y); } g.lineTo(LW, LH); g.fill(); };
      ridge(520, 150, '#6a2d58', 3); ridge(580, 120, '#4c2048', 9); ridge(640, 90, '#35173a', 15);
      const hz = g.createLinearGradient(0, 480, 0, 700); hz.addColorStop(0, 'rgba(240,140,110,0)'); hz.addColorStop(1, 'rgba(240,140,110,.35)'); g.fillStyle = hz; g.fillRect(0, 480, LW, 220);
    });
    // 2. the temple: a pagoda on the left, a hall on the right, a torii in the middle, pines
    layer((g) => {
      const roof = (cx, y, ww, h, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(cx - ww / 2 - 18, y + h); g.quadraticCurveTo(cx - ww / 2 + 10, y + h * 0.55, cx - ww * 0.18, y); g.lineTo(cx + ww * 0.18, y); g.quadraticCurveTo(cx + ww / 2 - 10, y + h * 0.55, cx + ww / 2 + 18, y + h); g.closePath(); g.fill(); };
      const dark = '#1c0d22', rim = 'rgba(255,170,120,.55)';
      // pagoda
      const px = 300; g.fillStyle = dark; g.fillRect(px - 8, 170, 16, 60);
      for (let i = 0; i < 5; i++) { const y = 230 + i * 80, ww = 150 + i * 30; g.fillStyle = '#2a1430'; g.fillRect(px - ww * 0.32, y + 22, ww * 0.64, 58); g.fillStyle = 'rgba(255,190,110,.75)'; for (let k = -1; k <= 1; k++) g.fillRect(px + k * ww * 0.18 - 5, y + 40, 10, 16); roof(px, y, ww, 26, dark); g.fillStyle = rim; g.fillRect(px - ww / 2 - 18, y + 25, ww + 36, 2); }
      g.fillStyle = '#2a1430'; g.fillRect(px - 90, 630, 180, 60);
      // hall
      const hx = 1300; roof(hx, 420, 420, 70, dark); g.fillStyle = '#2a1430'; g.fillRect(hx - 160, 488, 320, 190); g.fillStyle = rim; g.fillRect(hx - 228, 488, 456, 2);
      g.fillStyle = 'rgba(255,190,110,.65)'; for (let k = 0; k < 6; k++) g.fillRect(hx - 140 + k * 50, 520, 30, 110);
      g.fillStyle = dark; for (let k = 0; k < 7; k++) g.fillRect(hx - 158 + k * 52, 500, 8, 180);
      // torii
      const tc = '#b3262e', tx = 800; g.fillStyle = tc; g.fillRect(tx - 190, 380, 24, 290); g.fillRect(tx + 166, 380, 24, 290); g.fillRect(tx - 220, 420, 440, 18);
      g.beginPath(); g.moveTo(tx - 260, 360); g.quadraticCurveTo(tx, 380, tx + 260, 360); g.lineTo(tx + 250, 384); g.quadraticCurveTo(tx, 400, tx - 250, 384); g.fill();
      g.fillStyle = '#3a0a12'; g.beginPath(); g.moveTo(tx - 268, 350); g.quadraticCurveTo(tx, 368, tx + 268, 350); g.lineTo(tx + 262, 362); g.quadraticCurveTo(tx, 380, tx - 262, 362); g.fill();
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(tx - 176, 380, 10, 290); g.fillRect(tx + 180, 380, 10, 290);
      // pines
      const pine = (x, y, s) => { g.fillStyle = '#140818'; g.fillRect(x - 4, y, 8, 120 * s); for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(x + (i % 2 ? 30 : -30) * s, y + i * 28 * s, 70 * s, 16 * s, 0, 0, 7); g.fill(); } };
      pine(520, 470, 1.1); pine(1060, 440, 1.2); pine(80, 420, 1.4); pine(1560, 400, 1.3);
    });
    // 3. stone lanterns on both sides (their windows flicker), a stone path to the torii
    layer((g) => {
      const toro = (x, y, s) => {
        g.fillStyle = '#3a2a3a'; g.fillRect(x - 40 * s, y + 150 * s, 80 * s, 16 * s); g.fillRect(x - 12 * s, y + 70 * s, 24 * s, 82 * s); g.fillRect(x - 32 * s, y + 58 * s, 64 * s, 14 * s);
        g.fillStyle = '#2b1f2d'; g.fillRect(x - 26 * s, y + 18 * s, 52 * s, 42 * s);
        g.fillStyle = '#ffd08a'; g.fillRect(x - 14 * s, y + 26 * s, 28 * s, 26 * s); TEMPLE.lamps.push({ x, y: y + 39 * s, s });
        g.fillStyle = '#3a2a3a'; g.beginPath(); g.moveTo(x - 50 * s, y + 20 * s); g.lineTo(x, y - 16 * s); g.lineTo(x + 50 * s, y + 20 * s); g.fill(); g.fillRect(x - 5 * s, y - 30 * s, 10 * s, 16 * s);
        g.fillStyle = 'rgba(255,190,120,.35)'; g.fillRect(x - 50 * s, y + 18 * s, 100 * s, 3 * s);
      };
      toro(250, 470, 1.25); toro(1350, 480, 1.2); toro(470, 560, 0.85); toro(1130, 565, 0.82);
    });
    // 4. the courtyard: stone tiles in perspective, sunset sheen, the arena ring
    layer((g) => {
      g.save(); const top = 660; const fl = g.createLinearGradient(0, top, 0, LH); fl.addColorStop(0, '#4a2b3a'); fl.addColorStop(1, '#1a0d16'); g.fillStyle = fl; g.fillRect(0, top, LW, LH - top);
      g.strokeStyle = 'rgba(255,190,150,.14)'; g.lineWidth = 1.5; for (let i = -20; i <= 20; i++) { g.beginPath(); g.moveTo(800 + i * 34, top); g.lineTo(800 + i * 180, LH); g.stroke(); }
      for (let y = top, k = 7; y < LH; y += k, k *= 1.33) { g.beginPath(); g.moveTo(0, y); g.lineTo(LW, y); g.stroke(); }
      g.globalCompositeOperation = 'lighter'; g.filter = 'blur(12px)';
      const rg = g.createLinearGradient(0, top, 0, LH); rg.addColorStop(0, 'rgba(255,170,110,.35)'); rg.addColorStop(1, 'rgba(255,170,110,0)'); g.fillStyle = rg; g.beginPath(); g.moveTo(740, top); g.lineTo(860, top); g.lineTo(980, LH); g.lineTo(620, LH); g.fill();
      g.filter = 'none'; g.restore();
      g.save(); g.translate(800, 770); g.scale(1, 0.2); g.lineWidth = 8; g.strokeStyle = 'rgba(255,240,220,.85)'; g.shadowColor = '#ffb070'; g.shadowBlur = 30; g.beginPath(); g.arc(0, 0, 420, 0, 7); g.stroke();
      g.lineWidth = 5; g.strokeStyle = 'rgba(220,40,60,.75)'; g.shadowColor = '#e0263c'; g.beginPath(); g.arc(0, 0, 330, 0, 7); g.stroke(); g.restore();
    });
    // 5. foreground: cherry branches, softly blurred
    layer((g) => {
      const branch = (pts, wdt) => { g.strokeStyle = '#1a0a14'; g.lineCap = 'round'; g.lineWidth = wdt; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
      branch([[-20, 40], [140, 90], [300, 70], [430, 120]], 16); branch([[140, 90], [210, 170], [260, 190]], 8); branch([[1620, 20], [1450, 70], [1330, 60], [1220, 110]], 14); branch([[1450, 70], [1400, 150]], 7);
      for (const [cx, cy, n] of [[300, 80, 26], [420, 120, 22], [230, 175, 18], [80, 60, 16], [1330, 70, 24], [1230, 110, 20], [1400, 150, 16], [1530, 40, 18]]) for (let i = 0; i < n; i++) {
        const a = rnd() * 6.28, r = rnd() * 50; g.fillStyle = ['#ffc7dc', '#ff9cc2', '#ffe3ee'][i % 3]; g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6, 6 + rnd() * 6, 0, 7); g.fill(); }
    });
    TEMPLE.urls = urls; return urls;
  }
  // ---------- the rooftop: six painted layers, painted once and reused (stage and Draft page) ----------
  const ROOF = { urls: null, depth: [0.03, 0.1, 0.25, 0.5, 0.6, 1.0], blur: [0, 0, 0, 0, 0, 2.5], blink: [], flick: [], dynD: 0.25 };
  function paintRoof() {
    if (ROOF.urls) return ROOF.urls;
    const rnd = mulberry(23), urls = [];
    const layer = (paint) => { const cv = document.createElement('canvas'); cv.width = LW; cv.height = LH; const g = cv.getContext('2d'); paint(g); urls.push(cv.toDataURL('image/png')); };
    layer((g) => {
      const sk = g.createLinearGradient(0, 0, 0, LH); sk.addColorStop(0, '#05061c'); sk.addColorStop(0.45, '#14154a'); sk.addColorStop(0.75, '#2d2366'); sk.addColorStop(1, '#4a2f6e'); g.fillStyle = sk; g.fillRect(0, 0, LW, LH);
      for (let i = 0; i < 260; i++) { const a = rnd(); g.fillStyle = `rgba(255,255,255,${0.2 + a * 0.7})`; g.fillRect(rnd() * LW, rnd() * LH * 0.6, a > 0.9 ? 2 : 1, a > 0.9 ? 2 : 1); }
      const mx = 800, my = 210;
      glow(g, mx, my, 420, 'rgba(120,110,255,A)', 0.22); glow(g, mx, my, 220, 'rgba(220,215,255,A)', 0.35);
      const mg = g.createRadialGradient(mx - 25, my - 25, 10, mx, my, 110); mg.addColorStop(0, '#fffdf4'); mg.addColorStop(0.7, '#ece8ff'); mg.addColorStop(1, '#bdb6ee'); g.fillStyle = mg; g.beginPath(); g.arc(mx, my, 105, 0, 7); g.fill();
      g.fillStyle = 'rgba(160,150,220,.25)'; for (const [x, y, r] of [[770, 180, 18], [835, 240, 12], [800, 250, 8], [760, 230, 7]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      g.save(); g.filter = 'blur(18px)'; for (const [x, y, ww, hh, al] of [[520, 300, 260, 26, 0.5], [980, 260, 320, 30, 0.45], [300, 380, 380, 34, 0.4], [1150, 360, 300, 28, 0.35], [700, 120, 200, 16, 0.25]]) { g.fillStyle = `rgba(70,60,140,${al})`; g.beginPath(); g.ellipse(x, y, ww, hh, 0, 0, 7); g.fill(); } g.restore();
    });
    const tower = (g, x, ww, top, base, col, dark, winP, rim, depthFade, li) => {
      g.fillStyle = col; g.fillRect(x, top, ww, base - top);
      g.fillStyle = dark; g.fillRect(x + ww * 0.62, top, ww * 0.38, base - top);
      if (rim) { g.fillStyle = rim; g.fillRect(x + (x + ww / 2 < 800 ? ww - 3 : 0), top, 3, base - top); g.fillRect(x, top, ww, 2); }
      for (let wy = top + 12; wy < base - 10; wy += 16) for (let wx = x + 7; wx < x + ww - 9; wx += 13) {
        const r = rnd(); if (r < winP) { const warm = rnd() < 0.78; g.fillStyle = warm ? `rgba(255,${200 + rnd() * 40 | 0},${130 + rnd() * 60 | 0},${0.45 + rnd() * 0.5})` : 'rgba(140,230,255,.8)'; g.fillRect(wx, wy, 6, 8); if (rnd() < 0.04 && li === 2) ROOF.flick.push({ x: wx, y: wy }); }
        else { g.fillStyle = 'rgba(0,0,10,.25)'; g.fillRect(wx, wy, 6, 8); }
      }
      if (depthFade) { const hz = g.createLinearGradient(0, top, 0, base); hz.addColorStop(0, depthFade); hz.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = hz; g.fillRect(x, top, ww, base - top); }
    };
    layer((g) => {
      for (let x = -20; x < LW; x += 46 + rnd() * 40) { const ww = 40 + rnd() * 70, h = 120 + rnd() * 230; tower(g, x, ww, 560 - h, 700, '#262a66', '#1f2258', 0.16, null, 'rgba(70,70,150,.55)', 1); if (rnd() < 0.3) { g.fillStyle = '#262a66'; g.fillRect(x + ww / 2, 560 - h - 30, 2, 30); } }
      const hz = g.createLinearGradient(0, 420, 0, 700); hz.addColorStop(0, 'rgba(60,50,130,0)'); hz.addColorStop(1, 'rgba(90,60,150,.6)'); g.fillStyle = hz; g.fillRect(0, 420, LW, 280);
    });
    layer((g) => {
      for (const [x, ww, h] of [[0, 150, 330], [170, 120, 260], [330, 170, 380], [1090, 160, 400], [1270, 130, 300], [1420, 180, 350]]) { tower(g, x, ww, 640 - h, 760, '#15173a', '#0f1030', 0.3, 'rgba(190,180,255,.55)', null, 2); g.fillStyle = '#15173a'; g.fillRect(x + ww * 0.3, 640 - h - 50, 3, 50); ROOF.blink.push({ x: x + ww * 0.3 + 1, y: 640 - h - 52, p: rnd() * 6 }); }
      const sign = (x, y, txt, col) => { g.fillStyle = 'rgba(10,8,25,.95)'; g.fillRect(x - 4, y - 6, 46, txt.length * 44 + 10); g.save(); g.shadowColor = col; g.shadowBlur = 22; g.fillStyle = col; g.font = "34px 'Yuji Syuku', serif"; [...txt].forEach((ch, i) => g.fillText(ch, x + 2, y + 34 + i * 44)); g.restore(); glow(g, x + 20, y + txt.length * 22, 90, col.replace(')', ',A)').replace('rgb', 'rgba'), 0.25); };
      sign(250, 300, '居酒屋', 'rgb(255,60,140)'); sign(1180, 260, '召喚', 'rgb(40,230,255)');
    });
    layer((g) => {
      const wt = (x, y) => { g.strokeStyle = '#06061a'; g.lineWidth = 8; for (const lx of [x + 10, x + 150]) { g.beginPath(); g.moveTo(lx, y + 150); g.lineTo(lx, y + 330); g.stroke(); }
        g.lineWidth = 4; g.beginPath(); g.moveTo(x + 10, y + 180); g.lineTo(x + 150, y + 300); g.moveTo(x + 150, y + 180); g.lineTo(x + 10, y + 300); g.stroke();
        g.fillStyle = '#0b0b24'; g.fillRect(x - 10, y + 20, 180, 140); g.fillStyle = '#080818'; g.fillRect(x + 100, y + 20, 70, 140);
        g.fillStyle = 'rgba(200,190,255,.6)'; g.fillRect(x - 10, y + 20, 3, 140); for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 10, y + 45 + i * 30, 180, 4); }
        g.fillStyle = '#0b0b24'; g.beginPath(); g.moveTo(x - 20, y + 22); g.lineTo(x + 80, y - 40); g.lineTo(x + 180, y + 22); g.fill(); g.fillStyle = 'rgba(200,190,255,.5)'; g.beginPath(); g.moveTo(x - 20, y + 22); g.lineTo(x + 80, y - 40); g.lineTo(x + 84, y - 36); g.lineTo(x - 14, y + 22); g.fill(); };
      wt(1260, 300);
      const ac = (x, y, ww, h) => { g.fillStyle = '#0d0d28'; g.fillRect(x, y, ww, h); g.fillStyle = 'rgba(190,180,255,.35)'; g.fillRect(x, y, ww, 2); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; for (let i = 8; i < ww - 6; i += 9) { g.beginPath(); g.moveTo(x + i, y + 8); g.lineTo(x + i, y + h - 6); g.stroke(); } g.fillStyle = '#121236'; g.beginPath(); g.arc(x + ww * 0.7, y + h / 2, h * 0.3, 0, 7); g.fill(); };
      ac(290, 560, 150, 90); ac(440, 590, 110, 70); ac(1180, 600, 130, 80);
      g.fillStyle = '#0b0b24'; g.fillRect(250, 470, 26, 180); g.fillRect(240, 460, 46, 18);
    });
    layer((g) => {
      g.save(); const top = 650; const fl = g.createLinearGradient(0, top, 0, LH); fl.addColorStop(0, '#16163a'); fl.addColorStop(1, '#07071a'); g.fillStyle = fl; g.fillRect(0, top, LW, LH - top);
      g.strokeStyle = 'rgba(120,110,220,.18)'; g.lineWidth = 1.5; for (let i = -20; i <= 20; i++) { g.beginPath(); g.moveTo(800 + i * 30, top); g.lineTo(800 + i * 170, LH); g.stroke(); }
      for (let y = top, k = 6; y < LH; y += k, k *= 1.35) { g.beginPath(); g.moveTo(0, y); g.lineTo(LW, y); g.stroke(); }
      g.globalCompositeOperation = 'lighter'; g.filter = 'blur(10px)';
      for (const [x, col, ww, al] of [[800, 'rgba(220,215,255,A)', 110, 0.22], [270, 'rgba(255,60,140,A)', 34, 0.4], [1200, 'rgba(40,230,255,A)', 34, 0.4]]) { const rg = g.createLinearGradient(0, top, 0, LH); rg.addColorStop(0, col.replace('A', al)); rg.addColorStop(0.6, col.replace('A', al * 0.3)); rg.addColorStop(1, col.replace('A', 0)); g.fillStyle = rg;
        g.beginPath(); g.moveTo(x - ww * 0.3, top); for (let y = top; y <= LH; y += 20) g.lineTo(x - ww * (0.3 + (y - top) / (LH - top) * 0.4) + Math.sin(y / 14) * 6, y); for (let y = LH; y >= top; y -= 20) g.lineTo(x + ww * (0.3 + (y - top) / (LH - top) * 0.4) + Math.sin(y / 14 + 1) * 6, y); g.fill(); }
      g.filter = 'none'; g.restore();
      g.save(); g.translate(800, 760); g.scale(1, 0.2); g.lineWidth = 8; g.strokeStyle = 'rgba(255,255,255,.85)'; g.shadowColor = '#22e4ff'; g.shadowBlur = 30; g.beginPath(); g.arc(0, 0, 420, 0, 7); g.stroke();
      g.lineWidth = 5; g.strokeStyle = 'rgba(255,46,136,.7)'; g.shadowColor = '#ff2e88'; g.beginPath(); g.arc(0, 0, 330, 0, 7); g.stroke(); g.restore();
    });
    layer((g) => {
      g.fillStyle = '#020208'; g.fillRect(0, 800, 380, 14); for (let x = 10; x < 380; x += 40) g.fillRect(x, 800, 8, 100);
      g.fillRect(1260, 790, 340, 14); for (let x = 1270; x < 1600; x += 40) g.fillRect(x, 790, 8, 110);
      g.strokeStyle = '#020208'; g.lineWidth = 6; g.beginPath(); g.moveTo(-10, 60); g.quadraticCurveTo(250, 190, 520, 40); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(1100, -10); g.quadraticCurveTo(1350, 150, 1610, 90); g.stroke();
    });
    ROOF.urls = urls; return urls;
  }
  // the same painted layers as a page background (Draft board): CSS parallax on scroll/pointer is left out on purpose
  // the arenas: picked per match; each has its painting, title, kanji and song
  const ARENAS = { rooftop: { A: ROOF, paint: paintRoof, title: 'ROOFTOP AT NIGHT', kanji: '屋上', col: '#22e4ff' }, temple: { A: TEMPLE, paint: paintTemple, title: 'TEMPLE COURTYARD', kanji: '境内', col: '#ffb070' } };
  let AR = 'rooftop';
  function setArena(n) { if (!ARENAS[n]) n = 'rooftop'; AR = n; CA.arena(n); return n; }
  const pickArena = () => setArena(Object.keys(ARENAS)[Math.floor(Math.random() * Object.keys(ARENAS).length)]);
  function pageBG() {
    const R = ARENAS[AR], u = R.paint();
    return `<div class="cn-pbg ${AR}" aria-hidden="true">${u.slice(0, 5).map((x, i) => `<img src="${x}" alt="" style="--d:${R.A.depth[i]}">`).join('')}<i class="cn-pshade"></i></div>`;
  }

  // ---------- open / close ----------
  function fit() { if (!root) return; const k = Math.min(innerWidth / W, innerHeight / H); stage.style.scale = k; }
  function open(o = {}) {
    if (root) return;
    skipped = false; skipP = new Promise((r) => (skipRes = r)); onSkip = o.onSkip || null; keep = !!o.keep;
    root = el(`<div id="cine" class="${o.board === 'manga' ? 'manga' : ''}" role="dialog" aria-label="Cinematic"><div class="cn-stage"><div class="cn-cam layer"><div class="cn-arena layer"></div>
      <canvas class="cn-fxb layer" width="${W}" height="${H}"></canvas><div class="cn-scenes layer"></div><canvas class="cn-fx layer" width="${W}" height="${H}"></canvas></div>
      <div class="layer cn-half"></div><div class="layer cn-scan"></div><div class="layer cn-vig"></div><div class="layer cn-impact"></div><div class="layer cn-flash"></div></div>
      <button class="cn-skip" type="button">Skip ⏭</button>${o.leave ? `<a class="cn-leave" href="${typeof o.leave === 'string' ? o.leave : '#/draft'}">← Leave</a>` : ''}<span class="cn-wait"></span></div>`);
    document.body.append(root); document.body.classList.add('cine-on');
    stage = $c('.cn-stage'); cam = $c('.cn-cam'); scenes = $c('.cn-scenes'); fxC = $c('.cn-fx'); fxbC = $c('.cn-fxb'); fx = fxC.getContext('2d'); fxb = fxbC.getContext('2d');
    const arena = $c('.cn-arena'); LAYERS = [];
    if (o.arena) setArena(o.arena);
    const R = ARENAS[AR].A;
    ARENAS[AR].paint().forEach((u, i) => { const im = new Image(); im.src = u; im.className = 'plx'; if (R.blur[i]) im.style.filter = `blur(${R.blur[i]}px)`; arena.append(im); LAYERS.push({ el: im, d: R.depth[i] }); });
    DYN = document.createElement('canvas'); DYN.width = LW; DYN.height = LH; DYN.className = 'plx'; arena.insertBefore(DYN, LAYERS[R.dynD > 0.4 ? 4 : 3].el); LAYERS.push({ el: DYN, d: R.dynD }); dg = DYN.getContext('2d');
    steam = []; mist = [];
    motes = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 0.2 + Math.random() * 0.4, a: Math.random() }));
    CAMV.x = 0; CAMV.y = 0; CAMV.z = 1.06;
    clearFx(); fit(); addEventListener('resize', fit);
    CA.config({ on: !!S.settings.sound, volume: S.settings.volume ?? 0.8 }); CA.init(); sfx.music({ on: false });
    $c('.cn-skip').onclick = skip; addEventListener('keydown', keySkip);
    last = performance.now(); raf = requestAnimationFrame(tick);
    anim(root, [{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
  }
  function keySkip(e) { if ((e.key === 'Escape' || e.key === ' ') && !root?.classList.contains('idle')) { e.preventDefault(); skip(); } }
  // Skip: ends what's playing. With onSkip set (live battles), the caller decides when the skip actually happens.
  function skip() { if (onSkip) { onSkip(); return; } doSkip(); }
  function doSkip() { if (skipped || !root) return; skipped = true; skipRes(); }
  function waitNote(t) { const n = root && $c('.cn-wait'); if (n) n.textContent = t || ''; }
  async function close(force) {
    if (!root) return;
    if (force) keep = false;
    skipped = true; skipRes?.();
    const r = root; root = null; cancelAnimationFrame(raf); removeEventListener('resize', fit); removeEventListener('keydown', keySkip);
    if (!keep) { CA.stop(0.4); if (typeof musicSync === 'function') musicSync(); }
    document.body.classList.remove('cine-on'); DYN = null; onSkip = null; BD = null;
    try { await r.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).finished; } catch { /* removed */ }
    r.remove();
  }
  // after a skip, start a fresh skip window for the next sequence
  function rearm() { skipped = false; skipP = new Promise((r) => (skipRes = r)); }
  const isOpen = () => !!root;

  function clearFx() { P.eq = []; P.bolts = []; P.fireOn = false; P.fire = []; P.embers = []; P.lines = 0; X.aurOn = false; X.aura = []; X.sparkOn = false; X.spark = []; X.cloud = null; X.petOn = false; X.petals = []; }
  function scene(html) { const s = el(`<div class="scene">${html}</div>`); scenes.append(s); s.style.opacity = 1; return s; }
  function shake(mag = 14, dur = 380) {
    const f = []; for (let i = 0; i < 9; i++) f.push({ translate: `${(Math.random() - 0.5) * mag * (1 - i / 9)}px ${(Math.random() - 0.5) * mag * (1 - i / 9)}px` });
    f.push({ translate: '0 0' }); stage.animate(f, { duration: dur });
  }
  function flash(o = 0.9, dur = 260) { $c('.cn-flash')?.animate([{ opacity: o }, { opacity: 0 }], { duration: dur, easing: 'ease-out' }); }
  async function impact() { const n = $c('.cn-impact'); if (!n) return; n.style.opacity = 1; await sleep(55); n.style.opacity = 0; await sleep(45); n.style.opacity = 1; await sleep(45); n.style.opacity = 0; }
  const camTo = (x, y, z, ms) => Promise.all([tween(CAMV, 'x', x, ms), tween(CAMV, 'y', y, ms), tween(CAMV, 'z', z, ms)]);
  const preload = (urls) => Promise.race([Promise.all(urls.filter(Boolean).map((u) => new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = u; }))), sleep(2500)]);

  // ---------- intro: arena title, entrances, VS slash, THE DRAFT ----------
  async function arenaIntro() {
    CAMV.x = -120; CAMV.y = 80; CAMV.z = 1.35;
    const R = ARENAS[AR], s = scene(`<div class="ttl" style="--ac:${R.col}"><small>ARENA</small><b class="disp">${R.title}</b><i></i></div><div class="bigk brush">${R.kanji}</div>`);
    camTo(60, -10, 1.0, 4200);
    anim($c('.bigk', s), [{ opacity: 0, transform: 'translateX(60px)' }, { opacity: 1, transform: 'none' }], { duration: 1600, delay: 900 });
    anim($c('.ttl small', s), [{ opacity: 0, letterSpacing: '1em' }, { opacity: 1, letterSpacing: '0.35em' }], { duration: 900, delay: 1300 });
    anim($c('.ttl b', s), [{ opacity: 0, transform: 'translateX(-80px)', filter: 'blur(10px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 900, delay: 1450, easing: ease.out });
    anim($c('.ttl i', s), [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 700, delay: 1800, easing: ease.out });
    await w(4300);
    await fin(anim(s, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 })); s.remove();
    camTo(0, 0, 1.06, 1500);
  }
  async function entrance(who, side) {
    const L = side === 'l', im = escH(who.img);
    const s = scene(`<div class="layer" style="background:#07070f"></div><div class="panels">
        <div class="pn" style="left:${L ? 40 : 520}px;top:60px;width:720px;height:250px;transform:skewX(-8deg)"><img src="${im}" style="object-position:50% 22%;transform:scale(2.2)"><div class="ht"></div></div>
        <div class="pn" style="left:${L ? 40 : 520}px;top:330px;width:340px;height:330px;transform:skewX(-8deg)"><img src="${im}" style="object-position:50% 60%;transform:scale(1.6)"><div class="ht"></div></div>
        <div class="pn" style="left:${L ? 400 : 880}px;top:330px;width:360px;height:330px;transform:skewX(-8deg)"><img src="${im}" style="object-position:50% 35%;transform:scale(1.25) scaleX(-1)"><div class="ht"></div></div>
        <div class="pn" style="left:${L ? 800 : 40}px;top:40px;width:440px;height:640px"><img src="${im}" style="object-position:50% 20%"><div class="ht"></div></div>
      </div>
      <div class="plate" style="${L ? 'left:820px' : 'left:60px'};bottom:70px"><small>${L ? 'PLAYER 1' : who.bot ? 'BOT' : 'PLAYER 2'}</small><b class="disp" style="font-size:${Math.min(40, Math.floor(560 / Math.max(8, who.name.length)))}px">${escH(who.name)}</b></div>
      <div class="sfxk brush" style="${L ? 'left:860px' : 'left:120px'};top:70px">ゴゴゴ</div>`);
    P.cx = L ? 1020 : 260; P.cy = 360; P.lines = 0;
    const pn = [...s.querySelectorAll('.pn')], dir = L ? -1 : 1;
    for (let i = 0; i < 3; i++) anim(pn[i], [{ transform: `translateX(${dir * 900}px) skewX(-8deg)` }, { transform: 'translateX(0) skewX(-8deg)' }], { duration: 380, delay: i * 140, easing: ease.out });
    for (let i = 0; i < 3; i++) anim($c('img', pn[i]), [{ translate: `${-dir * 60}px 0` }, { translate: `${dir * 30}px 0` }], { duration: 2200, delay: i * 140, easing: 'linear' });
    anim(pn[3], [{ transform: 'scale(1.6)', opacity: 0, filter: 'brightness(3)' }, { transform: 'scale(1)', opacity: 1, filter: 'brightness(1)' }], { duration: 320, delay: 560, easing: ease.snap });
    anim($c('img', pn[3]), [{ transform: 'scale(1.18)' }, { transform: 'scale(1.0)' }], { duration: 2200, delay: 560, easing: 'linear' });
    await w(560); CA.impact(); impact(); shake(18); flash(0.7); tween(P, 'lines', 0.55, 200);
    anim($c('.plate', s), [{ transform: `skewX(-12deg) translateX(${-dir * 300}px)`, opacity: 0 }, { transform: 'skewX(-12deg)', opacity: 1 }], { duration: 400, delay: 120, easing: ease.out });
    anim($c('.sfxk', s), [{ opacity: 0, transform: 'rotate(-12deg) scale(2)' }, { opacity: 1, transform: 'rotate(-12deg) scale(1)' }], { duration: 300, delay: 250, easing: ease.snap });
    await w(1500);
    tween(P, 'lines', 0, 200);
    await fin(anim(s, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: L ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' }], { duration: 280, easing: ease.in })); s.remove();
  }
  async function versus(A, B) {
    const s = scene(`<div class="shadow" style="left:170px;top:600px"></div><div class="shadow" style="left:890px;top:600px"></div>
      <div class="fcard" id="cnA" style="left:165px;top:250px;--gl:rgba(255,46,136,.7)"><img src="${escH(A.img)}"><div class="nm">${escH(A.name)}</div></div>
      <div class="fcard" id="cnB" style="left:885px;top:250px;--gl:rgba(34,228,255,.7)"><img src="${escH(B.img)}"><div class="nm">${escH(B.name)}</div></div>
      <div class="cn-vs disp">VS</div>`);
    anim($c('#cnA', s), [{ transform: 'translateX(-500px) rotate(-8deg)' }, { transform: 'rotate(-3deg)' }], { duration: 500, easing: ease.out });
    anim($c('#cnB', s), [{ transform: 'translateX(500px) rotate(8deg)' }, { transform: 'rotate(3deg)' }], { duration: 500, easing: ease.out });
    await w(420); CA.stamp(); shake(10);
    anim($c('.cn-vs', s), [{ transform: 'translate(-50%,-50%) scale(3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 280, easing: ease.snap });
    await w(260); shake(22); flash(0.6); P.cx = 640; P.cy = 300; tween(P, 'lines', 0.35, 150);
    await w(800);
    const sl = el('<div class="slash"></div>'); s.append(sl);
    CA.slash(); await fin(anim(sl, [{ transform: 'rotate(-18deg) scaleX(0)' }, { transform: 'rotate(-18deg) scaleX(1)' }], { duration: 160, easing: ease.in }));
    impact(); shake(26);
    const top = el('<div class="half" style="clip-path:polygon(0 0,100% 0,100% 25%,0 66%)"></div>'), bot = el('<div class="half" style="clip-path:polygon(0 66%,100% 25%,100% 100%,0 100%)"></div>');
    const snap = () => { const c = cam.cloneNode(true); c.querySelectorAll('canvas').forEach((x) => x.remove()); return c; };
    top.append(snap()); bot.append(snap()); stage.append(top, bot); cam.style.visibility = 'hidden';
    try {
      anim(top, [{ transform: 'none' }, { transform: 'translate(-40px,-26px)' }], { duration: 500, easing: ease.out });
      anim(bot, [{ transform: 'none' }, { transform: 'translate(40px,26px)' }], { duration: 500, easing: ease.out });
      await w(650);
      await Promise.all([top, bot].map((h) => fin(anim(h, [{ opacity: 1 }, { opacity: 0 }], { duration: 250 }))));
    } finally { top.remove(); bot.remove(); cam.style.visibility = ''; P.lines = 0; s.remove(); }
  }
  async function draftTitle(word = 'THE DRAFT', seal = '選') {
    const s = scene(`<div class="layer" style="background:rgba(5,4,13,.55)"></div><div class="cn-ink"><svg viewBox="0 0 1100 520"><path fill="#07070f" d="M70,260 C90,120 300,70 520,95 C720,60 960,80 1040,210 C1090,300 1010,420 820,440 C640,470 420,470 240,430 C110,400 55,350 70,260 Z M980,150 l70,-40 l-30,60 z M90,400 l-60,40 l70,-10 z M600,470 l20,45 l10,-45 z"/></svg></div>
      <div class="cn-draftT disp">${word}</div><div class="cn-seal brush">${seal}</div>`);
    anim($c('svg', s), [{ transform: 'scale(0.1) rotate(-10deg)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)' }], { duration: 420, easing: ease.out });
    await w(200);
    anim($c('.cn-draftT', s), [{ clipPath: 'inset(0 100% 0 0)', letterSpacing: '0.3em' }, { clipPath: 'inset(0 0 0 0)', letterSpacing: '0.04em' }], { duration: 520, easing: ease.out });
    await w(600); CA.stamp(); shake(12);
    anim($c('.cn-seal', s), [{ transform: 'scale(2.6) rotate(25deg)', opacity: 0 }, { transform: 'scale(1) rotate(-6deg)', opacity: 1 }], { duration: 220, easing: ease.snap });
    await w(1100);
    await fin(anim(s, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.15)' }], { duration: 300 })); s.remove();
  }
  // full: arena, both entrances, VS, title. short: VS and title only.
  async function intro(A, B, short, word, seal) {
    await preload([A.img, B.img]);
    try {
      if (!short) { CA.music('intro'); await arenaIntro(); CA.music('full'); await entrance(A, 'l'); await entrance(B, 'r'); }
      else CA.music('full');
      await versus(A, B); await draftTitle(word, seal);
    } catch (e) { if (e !== SKIP) throw e; }
    scenes.innerHTML = ''; clearFx(); rearm();
  }

  // ---------- draw splashes: fire, bolt, tech, aura, love, gag, bum ----------
  const BG = { fire: 'radial-gradient(circle at 40% 60%,#3a0c02,#0a0200 70%)', bolt: 'radial-gradient(circle at 40% 50%,#08203a,#02030a 70%)', tech: 'radial-gradient(circle at 40% 50%,#1a1a2e,#05040d 70%)',
    aura: 'radial-gradient(circle at 45% 60%,#0a3a1c,#020a05 70%)', love: 'radial-gradient(circle at 45% 50%,#3a0c26,#0d0208 70%)', gag: 'radial-gradient(circle at 45% 50%,#20203a,#05040d 70%)', bum: 'radial-gradient(circle at 45% 50%,#2a2a34,#08080c 70%)' };
  function splashBase(c, style) {
    const im = escH(c.img), longest = Math.max(...c.n.split(' ').map((x) => x.length));
    const bg = style === 'aura' && c.col ? `radial-gradient(circle at 45% 60%,rgba(${c.col.join(',')},.28),#020205 70%)` : BG[style];
    const s = scene(`<div class="layer" style="background:${bg}"></div><div class="yourdraw">${escH(c.who || 'YOUR DRAW')}</div>
      <div class="panels"><div class="pn" style="left:60px;top:90px;width:300px;height:250px;transform:rotate(-3deg)"><img src="${im}" style="object-position:50% 18%;transform:scale(2.4)"><div class="ht"></div></div>
        <div class="pn" style="left:60px;top:360px;width:300px;height:280px;transform:rotate(2deg)"><img src="${im}" style="object-position:50% 70%;transform:scale(1.7)"><div class="ht"></div></div>
        <div class="pn cn-hero" style="left:385px;top:70px;width:400px;height:580px"><img src="${im}" style="object-position:50% ${c.y ?? 15}%"><div class="ht"></div></div></div>
      <div class="drawlbl" style="--tc:${c.tc}"><small>DRAWN</small><b class="disp" style="font-size:${Math.min(54, Math.floor(390 / (longest * 0.78)))}px">${escH(c.n.toUpperCase())}</b><span>${escH(c.a)}</span><span class="tier">${escH(c.tier)}</span></div>`);
    const pn = [...s.querySelectorAll('.pn')];
    anim(pn[0], [{ transform: 'translateY(-500px) rotate(-3deg)' }, { transform: 'rotate(-3deg)' }], { duration: 300, easing: ease.out });
    anim(pn[1], [{ transform: 'translateY(500px) rotate(2deg)' }, { transform: 'rotate(2deg)' }], { duration: 300, delay: 90, easing: ease.out });
    anim($c('img', pn[0]), [{ translate: '0 20px' }, { translate: '0 -20px' }], { duration: 3000, easing: 'linear' });
    anim($c('img', pn[1]), [{ translate: '-20px 0' }, { translate: '20px 0' }], { duration: 3000, easing: 'linear' });
    return s;
  }
  async function heroIn(s, lineCol) {
    const h = $c('.cn-hero', s); h.style.opacity = '';
    anim(h, [{ transform: 'scale(1.5)', opacity: 0, filter: 'brightness(4) contrast(2)' }, { transform: 'scale(1)', opacity: 1, filter: 'brightness(1)' }], { duration: 300, easing: ease.snap });
    anim($c('img', h), [{ transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 2800, easing: 'linear' });
    await w(120); impact(); shake(18); P.cx = 585; P.cy = 330; P.linesCol = lineCol; tween(P, 'lines', 0.5, 120).then(() => tween(P, 'lines', 0.12, 900));
    const lb = $c('.drawlbl', s); lb.style.opacity = '';
    anim(lb, [{ opacity: 0, transform: 'translateX(-60px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 150, easing: ease.out });
    anim($c('.drawlbl b', s), [{ letterSpacing: '0.25em', filter: 'blur(8px)' }, { letterSpacing: '0.02em', filter: 'blur(0)' }], { duration: 600, delay: 150, easing: ease.out });
  }
  async function splashOut(s) {
    tween(P, 'lines', 0, 200);
    await fin(anim(s, [{ clipPath: 'polygon(0 0,100% 0,100% 100%,0 100%)' }, { clipPath: 'polygon(0 0,0 0,0 100%,0 100%)' }], { duration: 260, easing: ease.in })); s.remove();
  }
  const timers = []; const later = (f, ms) => timers.push(setTimeout(() => { if (root && !skipped) f(); }, ms));
  async function splashFx(c, style) {
    const s = splashBase(c, style);
    if (style === 'gag') {
      await heroIn(s, '#fff'); await w(700);
      const scr = el('<div class="disp" style="position:absolute;left:0;right:0;top:46%;text-align:center;font-size:40px;letter-spacing:.3em;color:#fff">— SCRATCH —</div>'); s.append(scr);
      anim(scr, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], { duration: 500 });
      CA.scratch(); CA.music('gag'); P.lines = 0; anim(s.firstElementChild, [{ background: BG.gag }, { background: 'radial-gradient(circle at 45% 50%,#ffe6f2,#ffc2dc 70%)' }], { duration: 250 });
      anim($c('.cn-hero', s), [{ transform: 'none' }, { transform: 'scaleY(.82) scaleX(1.06) translateY(60px)', filter: 'grayscale(.6)' }], { duration: 900, easing: 'cubic-bezier(.5,0,.5,1)' });
      X.sparkOn = true; X.sparkCols = null;
      const drop = el('<div style="position:absolute;left:720px;top:110px;width:70px;height:100px;background:radial-gradient(circle at 35% 35%,#fff,#9fd8ff 45%,#4aa8ff);border-radius:50% 50% 50% 50%/60% 60% 40% 40%;transform:rotate(15deg);border:4px solid #07070f"></div>'); s.append(drop);
      anim(drop, [{ opacity: 0, transform: 'rotate(15deg) translateY(-60px)' }, { opacity: 1, transform: 'rotate(15deg)' }], { duration: 400, delay: 300, easing: ease.snap });
      const dd = el('<div class="pn" style="left:60px;top:360px;width:300px;height:280px;background:#fff;display:grid;place-items:center;transform:rotate(2deg)"><b class="disp" style="color:#07070f;font-size:90px">…</b></div>'); s.append(dd);
      anim(dd, [{ opacity: 0, transform: 'translateY(300px) rotate(2deg)' }, { opacity: 1, transform: 'rotate(2deg)' }], { duration: 350, delay: 500, easing: ease.out });
      const lab = $c('.drawlbl', s); lab.querySelector('small').textContent = 'GAG PULL'; lab.style.setProperty('--tc', '#ff4fa3'); $c('.drawlbl span', s).style.color = '#5a3048';
      await w(1900); X.sparkOn = false; X.spark = []; await splashOut(s); CA.music('full'); return;
    }
    if (style === 'bum') {
      const tease = el('<div class="disp" style="position:absolute;left:0;right:0;top:40%;text-align:center;font-size:46px;color:#fff;letter-spacing:.08em">A LEGENDARY WARRIOR APPEARS…</div>'); s.append(tease);
      $c('.cn-hero', s).style.opacity = 0; $c('.drawlbl', s).style.opacity = 0; const side = [...s.querySelectorAll('.pn:not(.cn-hero)')]; side.forEach((n) => (n.style.visibility = 'hidden'));
      await fin(anim(tease, [{ opacity: 0, letterSpacing: '.4em' }, { opacity: 1, letterSpacing: '.08em' }], { duration: 800, easing: ease.out }));
      await w(500); tease.remove(); side.forEach((n) => (n.style.visibility = ''));
      await heroIn(s, '#ccc');
      const hero = $c('.cn-hero', s); hero.style.filter = 'grayscale(1) brightness(.85)';
      anim(hero, [{ transform: 'rotate(0)' }, { transform: 'rotate(-2deg)' }, { transform: 'rotate(2deg)' }, { transform: 'rotate(-1deg) translateY(10px)' }], { duration: 900, delay: 200 });
      X.cloud = { x: 585, y: 120, t: 0 }; CA.sadTrombone(); CA.music('gag'); later(() => CA.stamp(), 600);
      const st = el('<div class="disp" style="position:absolute;left:470px;top:300px;font-size:120px;color:#e0263c;border:10px solid #e0263c;padding:0 26px;border-radius:14px;transform:rotate(-14deg);background:rgba(255,255,255,.85)">BUM</div>'); s.append(st);
      anim(st, [{ opacity: 0, transform: 'rotate(-14deg) scale(3)' }, { opacity: 1, transform: 'rotate(-14deg) scale(1)' }], { duration: 260, delay: 600, easing: ease.snap });
      later(() => shake(16, 300), 820);
      const lab = $c('.drawlbl', s); lab.querySelector('small').textContent = 'PERFECT FOR THE BUM SLOT'; lab.style.setProperty('--tc', '#ffe14d');
      await w(2300); X.cloud = null; await splashOut(s); CA.music('full'); return;
    }
    if (style === 'tech') for (let i = 0; i < 26; i++) P.eq.push({ t: EQ[i % EQ.length], x: 60 + Math.random() * 1160, y: 60 + Math.random() * 600, vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.8, r: (Math.random() - 0.5) * 0.4, vr: (Math.random() - 0.5) * 0.006, a: 0, o: 0.5 + Math.random() * 0.5, s: 18 + Math.random() * 22, c: Math.random() < 0.7 ? '#e8e6ff' : '#ff3d5a', arrow: i % 7 === 3, ring: i % 9 === 5 });
    if (style === 'fire') { P.fireOn = true; P.fx0 = 360; P.fw = 560; }
    if (style === 'love') { X.petOn = true; X.sparkOn = true; X.sparkCols = ['#ffd1e8', '#ff8fc8', '#fff', '#ffe0ef']; }
    let kj = null;
    if (style === 'aura') {
      X.ax = 585; X.ay = 330; X.auraCol = c.col || [60, 230, 120]; X.aurOn = true;
      const hex = `rgb(${X.auraCol.map((v) => Math.min(255, v + 100)).join(',')})`;
      kj = el(`<div class="brush" style="position:absolute;left:820px;top:60px;font-size:84px;color:${hex};text-shadow:0 0 20px rgb(${X.auraCol.join(',')});writing-mode:vertical-rl">${escH(c.kanji || '覚醒')}</div>`); s.append(kj);
    }
    await w(250);
    const lc = { fire: '#ffb070', bolt: '#bfe9ff', aura: '#e6ffe9', love: '#ffd1e8' }[style] || '#fff';
    await heroIn(s, lc);
    if (kj) anim(kj, [{ opacity: 0, transform: 'translateY(-40px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: ease.out });
    if (style === 'aura') for (let i = 0; i < 3; i++) later(() => { shake(10, 250); flash(0.2, 120); }, 500 + i * 450);
    if (style === 'bolt') { const strike = () => { bolt(300 + Math.random() * 700, -20, 400 + Math.random() * 500, 700); flash(0.25, 120); CA.thunder(); }; strike(); [350, 800, 1300, 1800].forEach((t) => later(strike, t)); }
    if (style === 'tech') for (let i = 0; i < 10; i++) P.eq.push({ x: 620, y: 360, vx: Math.cos(i / 10 * 6.28) * 7, vy: Math.sin(i / 10 * 6.28) * 7, r: i / 10 * 6.28, vr: 0, a: 1, o: 1, s: 34, c: '#ff3d5a', arrow: true });
    await w(2100);
    P.fireOn = false; X.aurOn = false; X.petOn = false; X.sparkOn = false;
    await splashOut(s); P.eq = [];
  }
  // one full-screen draw splash; opens and closes the stage itself
  async function splash(c, style, o = {}) { return sess(o, () => splash1(c, style)); }
  async function splash1(c, style) {
    idle(false); await preload([c.img]);
    CA.music(style === 'gag' || style === 'bum' ? 'soft' : 'full');
    // a skip can land before the splash slides out: clear its scene too, or it sits over the board and eats every tap
    const had = new Set(scenes.children);
    try { await splashFx(c, style); } catch (e) { if (e !== SKIP) throw e; } finally { [...scenes.children].forEach((x) => had.has(x) || x.remove()); }
    timers.splice(0).forEach(clearTimeout); clearFx(); if (skipped) rearm(); if (BD) CA.music('tense');
  }

  // ---------- the result: both boards, then each category's two cards clash in the middle ----------
  function slotHTML(cat, i, side) { return `<div class="ds ${side}" data-i="${i}" style="--c:${cat.col}"><div class="dl">${cat.icon} ${escH(cat.name.toUpperCase())}</div><div class="dc" data-ic="${cat.icon}"></div><b class="dv"></b></div>`; }
  function boardScene(A, B, cats) {
    return scene(`<div class="layer" style="background:linear-gradient(90deg,rgba(5,4,13,.88),rgba(5,4,13,.35) 40%,rgba(5,4,13,.35) 60%,rgba(5,4,13,.88))"></div>
      <div class="bhead"><span class="who">${escH(A.name)}</span><span class="tot" data-t="a">0</span><span class="vs disp">VS</span><span class="tot" data-t="b">0</span><span class="who">${escH(B.name)}</span></div>
      <div class="bcol l n${cats.length}">${cats.map((c, i) => slotHTML(c, i, 'l')).join('')}</div><div class="bcol r n${cats.length}">${cats.map((c, i) => slotHTML(c, i, 'r')).join('')}</div>`);
  }
  const fillSlot = (slot, src) => { $c('.dc', slot).innerHTML = `<img src="${escH(src)}" alt="">`; slot.classList.add('full'); };
  // rows: [{ a: {n, img, v, est}, b: {...} }], cats: [{name, icon, col, bum}]
  async function reveal(A, B, rows, cats, o = {}) {
    if (!root) open(o); idle(false);
    await preload(rows.flatMap((r) => [r.a.img, r.b.img]));
    const live = BD, bd = live ? live.el : boardScene(A, B, cats), n = cats.length, short = !!o.short;
    if (live) { bd.classList.remove('drafting'); $c('.cn-ctr', bd)?.remove(); $c('.cn-keys', bd)?.remove(); }
    let ta = 0, tb = 0, lead = 0;
    const settle = () => { for (let j = 0; j < n; j++) { fillSlot($c(`.ds.l[data-i="${j}"]`, bd), rows[j].a.img); fillSlot($c(`.ds.r[data-i="${j}"]`, bd), rows[j].b.img); $c(`.ds.l[data-i="${j}"] .dv`, bd).textContent = rows[j].a.v; $c(`.ds.r[data-i="${j}"] .dv`, bd).textContent = rows[j].b.v; if (rows[j].a.v !== rows[j].b.v) $c(`.ds.${rows[j].a.v > rows[j].b.v ? 'l' : 'r'}[data-i="${j}"]`, bd).classList.add('won'); } };
    try {
      CA.music('full');
      if (!live) [...bd.querySelectorAll('.ds')].forEach((x, i) => anim(x, [{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: (i % n) * 40 }));
      await w(500);
      for (let i = 0; i < n; i++) { fillSlot($c(`.ds.l[data-i="${i}"]`, bd), rows[i].a.img); fillSlot($c(`.ds.r[data-i="${i}"]`, bd), rows[i].b.img); CA.place(); await w(short ? 40 : 90); }
      await w(short ? 200 : 500);
      CA.music('tense');
      for (let i = 0; i < n; i++) {
        const R = rows[i], cat = cats[i], bum = !!cat.bum, aWin = R.a.v > R.b.v, tie = R.a.v === R.b.v;
        const ban = el(`<div class="rban${bum ? ' bum' : ''}"><span>${cat.icon}</span><b class="disp">${bum ? 'BUM-OFF' : escH(cat.name.toUpperCase())}</b>${bum ? '<small>the bigger bum scores more</small>' : ''}</div>`); bd.append(ban);
        const ca = el(`<div class="fcard rc" style="left:200px"><img src="${escH(R.a.img)}"><div class="nm">${escH(R.a.n)}</div></div>`), cb = el(`<div class="fcard rc" style="left:830px"><img src="${escH(R.b.img)}"><div class="nm">${escH(R.b.n)}</div></div>`);
        const na = el('<div class="rnum disp" style="left:200px">0</div>'), nb = el('<div class="rnum disp" style="left:830px">0</div>');
        bd.append(ca, cb, na, nb);
        if (bum) { ca.style.filter = cb.style.filter = 'grayscale(.7)'; CA.music('gag'); CA.sadTrombone(); }
        const sp = short ? 0.45 : i < 2 || bum ? 1 : 0.62;
        anim(ban, [{ opacity: 0, transform: 'translate(-50%,-20px) scale(1.3)' }, { opacity: 1, transform: 'translate(-50%,0)' }], { duration: 260 * sp });
        anim(ca, [{ transform: 'translateX(-500px) rotate(-10deg)' }, { transform: 'rotate(-3deg)' }], { duration: 300 * sp, easing: ease.out });
        await fin(anim(cb, [{ transform: 'translateX(500px) rotate(10deg)' }, { transform: 'rotate(3deg)' }], { duration: 300 * sp, easing: ease.out }));
        anim(ca, [{ transform: 'rotate(-3deg)' }, { transform: 'translateX(170px) rotate(2deg)', offset: 0.5 }, { transform: 'translateX(120px) rotate(0)' }], { duration: 260 * sp, easing: ease.in });
        await fin(anim(cb, [{ transform: 'rotate(3deg)' }, { transform: 'translateX(-170px) rotate(-2deg)', offset: 0.5 }, { transform: 'translateX(-120px) rotate(0)' }], { duration: 260 * sp, easing: ease.in }));
        impact(); shake(18); flash(0.5, 180); P.cx = 640; P.cy = 380; P.linesCol = bum ? '#ffe14d' : '#fff'; tween(P, 'lines', 0.45, 80).then(() => tween(P, 'lines', 0, 400));
        if (bum) { const s2 = el('<div class="sfxk brush" style="left:520px;top:120px;font-size:110px;text-shadow:6px 6px 0 #ffe14d">ポテ…</div>'); bd.append(s2); anim(s2, [{ opacity: 0, transform: 'rotate(-12deg) scale(2)' }, { opacity: 1, transform: 'rotate(-12deg) scale(1)', offset: 0.3 }, { opacity: 0 }], { duration: 1400 }); }
        await Promise.all([[na, R.a.v], [nb, R.b.v]].map(([nd, v]) => new Promise((res) => { const ob = { v: 0 }; tween(ob, 'v', v, 500 * sp).then(res); const st = () => { nd.textContent = Math.round(ob.v); if (ob.v < v - 0.5 && !skipped) requestAnimationFrame(st); else nd.textContent = v; }; st(); })));
        if (skipped) throw SKIP;
        const [Wn, Ln, wn] = tie ? [null, null, null] : aWin ? [ca, cb, na] : [cb, ca, nb];
        if (Wn) { anim(Wn, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.8) drop-shadow(0 0 30px #ffe14d)' }, { filter: 'brightness(1.1)' }], { duration: 500 * sp, fill: 'forwards' });
          anim(Ln, [{ opacity: 1 }, { opacity: 0.35, filter: 'grayscale(1)' }], { duration: 400 * sp, fill: 'forwards' }); wn.classList.add('win'); }
        ta += R.a.v; tb += R.b.v; { const nl = Math.sign(ta - tb); if (!bum) CA.hit(i === 0 || (nl && nl !== lead) ? 0.9 : 0.35); if (nl) lead = nl; }
        $c('[data-t="a"]', bd).textContent = ta; $c('[data-t="b"]', bd).textContent = tb;
        $c(`.ds.l[data-i="${i}"] .dv`, bd).textContent = R.a.v; $c(`.ds.r[data-i="${i}"] .dv`, bd).textContent = R.b.v;
        if (!tie) { $c(`.ds.${aWin ? 'l' : 'r'}[data-i="${i}"]`, bd).classList.add('won'); anim($c(`[data-t="${aWin ? 'a' : 'b'}"]`, bd), [{ transform: 'scale(1.5)', color: '#ffe14d' }, { transform: 'scale(1)' }], { duration: 400 }); }
        await w((bum ? 1300 : 700) * sp);
        if (bum) CA.music('full');
        await Promise.all([ca, cb, na, nb, ban].map((x) => fin(anim(x, [{ opacity: getComputedStyle(x).opacity }, { opacity: 0 }], { duration: 180 }))));
        [ca, cb, na, nb, ban].forEach((x) => x.remove());
      }
    } catch (e) {
      if (e !== SKIP) throw e;
      [...bd.querySelectorAll('.rban,.rc,.rnum,.sfxk')].forEach((x) => x.remove()); rearm();
    }
    if (!root) { BD = null; return 0; }
    // the finish always plays (short), even after a skip, so the result lands
    settle(); ta = rows.reduce((a, r) => a + r.a.v, 0); tb = rows.reduce((a, r) => a + r.b.v, 0);
    $c('[data-t="a"]', bd).textContent = ta; $c('[data-t="b"]', bd).textContent = tb;
    const res = ta > tb ? 1 : ta < tb ? -1 : 0, f = el(`<div class="fin"><b class="disp ${res > 0 ? 'v' : res < 0 ? 'd' : ''}">${res > 0 ? 'VICTORY' : res < 0 ? 'DEFEAT' : 'DRAW'}</b><span class="disp">${ta} – ${tb}</span><small>${escH(o.note || '')}</small></div>`); bd.append(f);
    CA.stop(0.3); if (res > 0) CA.fanfare(); else CA.impact();
    impact(); shake(24); flash(0.8);
    anim($c('b', f), [{ transform: 'scale(3)', opacity: 0, letterSpacing: '.5em' }, { transform: 'scale(1)', opacity: 1, letterSpacing: '.04em' }], { duration: 400, easing: ease.snap });
    anim($c('span', f), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 300 }); anim($c('small', f), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 600 });
    try { await w(2200); } catch (e) { if (e !== SKIP) throw e; }
    BD = null; keep = false; clearFx(); await close();
    return res;
  }

  // ---------- the live draft board, inside the stage (the same board the reveal plays on) ----------
  let BD = null;
  const backHTMLc = '<i class="cn-back"></i>';
  function draftBoard(A, B, cats, h) {
    const n = cats.length;
    const mine = (c, i) => `<button type="button" class="ds l mine" data-i="${i}" style="--c:${c.col}"><div class="dl">${c.icon} ${escH(c.name.toUpperCase())}</div><div class="dc" data-ic="${i + 1}"></div><b class="dv"></b></button>`;
    const s = scene(`<div class="layer" style="background:linear-gradient(90deg,rgba(5,4,13,.88),rgba(5,4,13,.35) 40%,rgba(5,4,13,.35) 60%,rgba(5,4,13,.88))"></div>
      <div class="bhead"><span class="who">${escH(A.name)}</span><span class="tot" data-t="a">0</span><span class="vs disp">VS</span><span class="tot" data-t="b">0</span><span class="who">${escH(B.name)}</span><span class="pk"></span></div>
      <div class="bcol l n${n}">${cats.map(mine).join('')}</div><div class="bcol r n${n}">${cats.map((c, i) => slotHTML(c, i, 'r')).join('')}</div>
      <div class="cn-ctr"></div><div class="cn-keys">Tap a slot · keys 1–${n} to place, R to reroll</div>`);
    s.classList.add('cn-board', 'drafting');
    anim(s, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    s.querySelectorAll('button.ds').forEach((b) => (b.onclick = () => h.place(+b.dataset.i)));
    const ctr = $c('.cn-ctr', s);
    BD = {
      el: s,
      roll(c) {
        if (!c) { ctr.innerHTML = '<div class="cn-locked disp">TEAMS LOCKED IN</div>'; return; }
        ctr.innerHTML = `<div class="fcard cn-roll" style="--gl:${c.tc}"><img src="${escH(c.img)}" alt=""><div class="nm">${escH(c.n)}</div></div>
          <div class="cn-rinfo"><span>${escH(c.a)}</span><b style="--tc:${c.tc}">${escH(c.tier)}</b>${c.bonus ? `<em>★ Your copy +${c.bonus}</em>` : ''}${c.gag ? '<em class="g">Non-fighter · try Heart or Bum</em>' : ''}</div>
          <button type="button" class="cn-rr"${c.rrUsed ? ' disabled' : ''}>↻ Reroll <small>${c.rrUsed ? 'used' : '1 left'}</small></button>`;
        $c('.cn-rr', ctr).onclick = h.reroll;
        anim($c('.cn-roll', ctr), [{ transform: 'perspective(900px) rotateY(90deg) scale(.85)' }, { transform: 'none' }], { duration: 380, easing: ease.out });
        anim($c('.cn-rinfo', ctr), [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 150 });
        P.cx = 640; P.cy = 300; P.linesCol = c.tc; tween(P, 'lines', 0.25, 100).then(() => tween(P, 'lines', 0, 500));
      },
      pick(k, N) { $c('.pk', s).textContent = `PICK ${Math.min(k + 1, N)} / ${N}`; },
      async place(i, img) {
        const slot = $c(`.ds.l[data-i="${i}"]`, s), from = $c('.cn-roll', ctr);
        slot.disabled = true;
        if (from) {
          const r = slot.querySelector('.dc').getBoundingClientRect(), f = from.getBoundingClientRect(), sr = stage.getBoundingClientRect(), sc = sr.width / W;
          const card = el(`<div class="fcard" style="z-index:40;left:${(f.left - sr.left) / sc}px;top:${(f.top - sr.top) / sc}px;width:${f.width / sc}px;height:${f.height / sc}px"><img src="${escH(img)}"></div>`); scenes.append(card); from.style.visibility = 'hidden';
          await anim(card, [{}, { left: `${(r.left - sr.left) / sc}px`, top: `${(r.top - sr.top) / sc}px`, width: `${r.width / sc}px`, height: `${r.height / sc}px` }], { duration: 420, easing: 'cubic-bezier(.6,0,.2,1)' }).finished.catch(() => {});
          card.remove();
        }
        fillSlot(slot, img); slot.classList.add('just'); shake(5, 160); CA.place();
      },
      // the opponent's slot: null empty, '?' later, 'back' face-down, or a picture
      opp(i, v) {
        const slot = $c(`.ds.r[data-i="${i}"]`, s), dc = $c('.dc', slot), was = slot.dataset.v || '';
        if (was === (v || '')) return; slot.dataset.v = v || '';
        if (!v) { dc.innerHTML = ''; slot.classList.remove('full'); return; }
        if (v === '?') { dc.innerHTML = '<span class="cn-q disp">?</span>'; return; }
        if (v === 'back') dc.innerHTML = backHTMLc; else dc.innerHTML = `<img src="${escH(v)}" alt="">`;
        slot.classList.add('full'); anim(dc, [{ transform: 'perspective(600px) rotateY(90deg)' }, { transform: 'none' }], { duration: 320 });
      },
    };
    return BD;
  }
  function idle(on) { if (root) root.classList.toggle('idle', !!on); }
  // a sequence that opens the stage itself only when it isn't open already (a whole match keeps it open)
  async function sess(o, f) { const was = !!root; if (!was) open(o); try { return await f(); } finally { if (!was) await close(); } }
  async function intro1(A, B, o = {}) { return sess(o, () => intro(A, B, o.short, o.word, o.seal)); }
  // ---------- card battles on the stage ----------
  function setOnSkip(f) { onSkip = f || null; }
  function battleScene() { const s = scene(''); s.classList.add('cn-battle'); idle(false); return s; }
  // a landed hit: freeze, shake, impact frame and a punch; crits hit harder
  function hitFx(crit, big) { if (!root) return; shake(crit || big ? 20 : 9, crit ? 420 : 260); if (crit || big) { impact(); flash(0.35, 160); } CA.hit(crit || big ? 0.9 : 0.45); }
  function koFx() { if (!root) return; impact(); shake(24, 450); flash(0.6, 220); CA.impact(); }
  // a skill: a slanted manga panel with the character, the move name and their style's effect, then it slides away
  async function skillCut(c, ms, mine) {
    if (!root) return;
    const st = c.style || 'none', dir = mine ? 1 : -1;
    const s = scene(`<div class="cn-cut ${mine ? 'l' : 'r'}" style="--tc:${c.tc}"><div class="cn-cutart"><img src="${escH(c.img)}" alt=""><div class="ht"></div></div>
      <div class="cn-cuttx"><small>${escH(c.skill)}</small><b class="disp">${escH(c.move)}</b><span>${escH(c.n)}</span></div></div>`);
    if (st === 'fire') { P.fireOn = true; P.fx0 = 200; P.fw = 880; }
    if (st === 'aura') { X.ax = 640; X.ay = 300; X.auraCol = c.col || [60, 230, 120]; X.aurOn = true; }
    if (st === 'love') { X.petOn = true; }
    if (st === 'bolt') { bolt(400 + Math.random() * 480, -20, 500 + Math.random() * 300, 700); CA.thunder(); }
    if (st === 'tech') for (let i = 0; i < 14; i++) P.eq.push({ t: EQ[i % EQ.length], x: 200 + Math.random() * 880, y: 160 + Math.random() * 400, vx: (Math.random() - 0.5), vy: (Math.random() - 0.5), r: 0, vr: 0, a: 0, o: 0.8, s: 22, c: '#e8e6ff' });
    P.cx = 640; P.cy = 360; P.linesCol = c.tc; tween(P, 'lines', 0.4, 100);
    impact(); CA.slash();
    const band = s.firstElementChild;
    anim(band, [{ transform: `translateX(${dir * -110}%) skewY(-6deg)` }, { transform: 'skewY(-6deg)', offset: 0.18 }, { transform: 'skewY(-6deg)', offset: 0.82 }, { transform: `translateX(${dir * 110}%) skewY(-6deg)` }], { duration: ms, easing: 'linear' });
    anim(band.querySelector('img'), [{ transform: 'scale(1.25)' }, { transform: 'scale(1.05)' }], { duration: ms, easing: 'linear' });
    await sleep(ms);
    s.remove(); P.fireOn = false; X.aurOn = false; X.petOn = false; P.eq = []; tween(P, 'lines', 0, 200);
  }
  // the finish: VICTORY or DEFEAT slams in, then the stage closes
  async function slam(win, sub) {
    if (!root) return;
    idle(true); CA.stop(0.3); if (win) CA.fanfare(); else CA.impact();
    const f = el(`<div class="fin" style="position:absolute;inset:0;z-index:30"><b class="disp ${win ? 'v' : 'd'}">${win ? 'VICTORY' : 'DEFEAT'}</b><small>${escH(sub || '')}</small></div>`); scenes.append(f);
    impact(); shake(24); flash(0.8);
    anim($c('b', f), [{ transform: 'scale(3)', opacity: 0, letterSpacing: '.5em' }, { transform: 'scale(1)', opacity: 1, letterSpacing: '.04em' }], { duration: 400, easing: ease.snap });
    anim($c('small', f), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 400 });
    await sleep(2200); keep = false; await close();
  }
  return { setOnSkip, battleScene, hitFx, koFx, skillCut, slam, arena: setArena, pickArena, arenas: () => Object.keys(ARENAS), open, close, isOpen, draftBoard, idle, skip, doSkip, waitNote, intro: intro1, splash, reveal, pageBG, audio: CA, paintRoof };
})();
