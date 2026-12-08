// Cinematic audio for the previews: a hype battle track and hit sounds, all synthesized (no audio files).
(function () {
  let ctx, master, musBus, sfxBus, rec = null, noiseBuf;
  function init() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    musBus = ctx.createGain(); musBus.gain.value = 1.25; musBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.75; sfxBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // a short reverb for size
    const ir = ctx.createBuffer(2, ctx.sampleRate * 1.6, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3); }
    verb = ctx.createConvolver(); verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = 0.25; verb.connect(vg).connect(master);
  }
  let verb;
  const now = () => ctx.currentTime;
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  function osc(bus, f, t, dur, { type = 'sine', gain = 0.2, attack = 0.005, slide = 0, lp = 0, wet = 0, detune = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let n = o.connect(g); if (lp) { const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = lp; n = g.connect(f2); }
    n.connect(bus); if (wet) { const w = ctx.createGain(); w.gain.value = wet; n.connect(w).connect(verb); }
    o.start(t); o.stop(t + dur + 0.05);
  }
  function nz(bus, t, dur, { gain = 0.2, freq = 2000, q = 1, type = 'bandpass', sweep = 0, wet = 0 } = {}) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(bus);
    if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w).connect(verb); }
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  const kick = (t, g = 0.9) => { osc(musBus, 150, t, 0.35, { gain: g, slide: 40 }); nz(musBus, t, 0.03, { gain: 0.25, freq: 3000 }); };
  const snare = (t, g = 0.35) => { nz(musBus, t, 0.2, { gain: g, freq: 1800, q: 0.8, wet: 0.4 }); osc(musBus, 220, t, 0.12, { type: 'triangle', gain: 0.15, slide: 160 }); };
  const hat = (t, g = 0.08) => nz(musBus, t, 0.05, { gain: g, freq: 9000, type: 'highpass' });
  const taiko = (t, g = 0.8) => { osc(musBus, 90, t, 0.6, { gain: g, slide: 50, wet: 0.5 }); nz(musBus, t, 0.08, { gain: 0.3, freq: 600, q: 0.7 }); };
  // ---------- the track: D minor, sections switch at bar lines ----------
  const BPM = 140, B8 = 60 / BPM / 2;
  const PROG = [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]]; // Dm Bb C A
  const ARP = [62, 65, 69, 74, 69, 65, 62, 57];
  let section = 'off', step = 0, next = 0, timer = null;
  const SECT = {
    // ambient: pad + slow taiko, for the arena title
    intro(t, s, ch) { if (s % 16 === 0) ch.forEach((m) => { osc(musBus, hz(m), t, B8 * 16, { type: 'sawtooth', gain: 0.03, attack: 0.8, lp: 700, wet: 0.6 }); osc(musBus, hz(m + 12), t, B8 * 16, { type: 'triangle', gain: 0.025, attack: 1, wet: 0.6 }); });
      if (s % 8 === 0) taiko(t, 0.55); if (s % 16 === 14) taiko(t, 0.35); },
    // full beat for entrances / draws
    full(t, s, ch) { if (s % 8 === 0) ch.forEach((m) => osc(musBus, hz(m), t, B8 * 8, { type: 'sawtooth', gain: 0.035, attack: 0.05, lp: 1400, detune: 8 }));
      if ([0, 3, 6, 10, 12].includes(s % 16)) kick(t); if (s % 8 === 4) snare(t); hat(t, s % 2 ? 0.05 : 0.09);
      osc(musBus, hz(ch[0] - 24), t, B8 * 0.9, { type: 'square', gain: 0.07, lp: 500 });
      osc(musBus, hz(ARP[s % 8] + (s % 32 >= 16 ? 12 : 0)), t, B8 * 0.9, { type: 'square', gain: 0.022, lp: 2600, wet: 0.2 });
      if (s % 32 === 0) [0, 7, 12].forEach((iv) => osc(musBus, hz(ch[0] + iv), t, B8 * 3, { type: 'sawtooth', gain: 0.05, attack: 0.01, lp: 2200, wet: 0.3 })); },
    // tension: half-time, pulsing bass, for the category reveal
    tense(t, s, ch) { if (s % 16 === 0) ch.forEach((m) => osc(musBus, hz(m), t, B8 * 16, { type: 'sawtooth', gain: 0.03, attack: 0.3, lp: 900 }));
      if (s % 8 === 0) kick(t); if (s % 16 === 8) snare(t, 0.4); if (s % 2 === 0) hat(t, 0.05);
      osc(musBus, hz(ch[0] - 24), t, B8 * 0.6, { type: 'sawtooth', gain: 0.06, lp: 300 + (s % 16) * 40 });
      if (s % 4 === 2) osc(musBus, hz(81 + (s % 8 === 2 ? 0 : 1)), t, B8 * 0.5, { type: 'triangle', gain: 0.02 }); },
    // the gag: a bouncy oom-pah while the Bum-off plays
    gag(t, s) { const bass = [38, 45, 38, 45, 43, 45, 43, 38][s % 8]; if (s % 2 === 0) osc(musBus, hz(bass), t, B8 * 0.9, { type: 'triangle', gain: 0.12 });
      if (s % 2 === 1) [62, 65, 69].forEach((m) => osc(musBus, hz(m), t, B8 * 0.6, { type: 'square', gain: 0.018, lp: 1800 })); if (s % 4 === 0) hat(t, 0.06); },
  };
  function tick() {
    while (next < now() + 0.3) { const bar = Math.floor(step / 8) % 4, f = SECT[section]; if (f) f(next, step, PROG[bar]); next += B8; step++; }
  }
  const api = {
    init() { init(); if (ctx.state !== 'running') ctx.resume(); },
    music(sec) { init(); if (sec === section) return; section = sec; step = Math.ceil(step / 8) * 8; if (!timer) { next = now() + 0.05; timer = setInterval(tick, 60); } },
    stop() { section = 'off'; },
    // ---------- sfx ----------
    whoosh(d = 0.35) { const t = now(); nz(sfxBus, t, d, { gain: 0.35, freq: 400, sweep: 5000, q: 1.2 }); },
    swish() { const t = now(); nz(sfxBus, t, 0.18, { gain: 0.3, freq: 6000, sweep: 1500, q: 2 }); },
    impact(big = 1) { const t = now(); osc(sfxBus, 120, t, 0.6 * big, { gain: 0.9, slide: 30, wet: 0.4 }); nz(sfxBus, t, 0.35, { gain: 0.5 * big, freq: 1200, q: 0.5, sweep: 200, wet: 0.5 }); nz(sfxBus, t, 0.06, { gain: 0.4, freq: 5000, type: 'highpass' }); },
    slash() { const t = now(); nz(sfxBus, t, 0.25, { gain: 0.5, freq: 9000, sweep: 2000, q: 3 }); osc(sfxBus, 2400, t, 0.3, { type: 'sawtooth', gain: 0.05, slide: 600 }); api.impact(1.3); },
    stamp() { const t = now(); osc(sfxBus, 90, t, 0.25, { gain: 0.8, slide: 45 }); nz(sfxBus, t, 0.08, { gain: 0.4, freq: 800, q: 0.6 }); },
    flip() { const t = now(); nz(sfxBus, t, 0.08, { gain: 0.3, freq: 3500, q: 2 }); },
    place() { const t = now(); osc(sfxBus, 300, t, 0.12, { type: 'triangle', gain: 0.2, slide: 520 }); nz(sfxBus, t, 0.05, { gain: 0.2, freq: 2500 }); },
    tick(i) { osc(sfxBus, 900 + i * 40, now(), 0.04, { type: 'square', gain: 0.03 }); },
    win() { const t = now(); [659, 784, 988].forEach((f, i) => osc(sfxBus, f, t + i * 0.05, 0.35, { type: 'triangle', gain: 0.1, wet: 0.4 })); },
    rumble(d = 1.5) { const t = now(); osc(sfxBus, 45, t, d, { gain: 0.5, attack: 0.2 }); nz(sfxBus, t, d, { gain: 0.15, freq: 150, type: 'lowpass' }); },
    thunder() { const t = now(); nz(sfxBus, t, 0.9, { gain: 0.7, freq: 3000, sweep: 120, q: 0.4, wet: 0.6 }); osc(sfxBus, 60, t, 0.8, { gain: 0.5, slide: 30 }); },
    fire() { const t = now(); nz(sfxBus, t, 1.6, { gain: 0.25, freq: 500, sweep: 2500, q: 0.5, wet: 0.3 }); },
    tech() { const t = now(); for (let i = 0; i < 6; i++) osc(sfxBus, 1200 + i * 300, t + i * 0.05, 0.08, { type: 'square', gain: 0.04 }); osc(sfxBus, 80, t, 0.8, { type: 'sawtooth', gain: 0.15, slide: 300, lp: 800 }); },
    aura() { const t = now(); osc(sfxBus, 70, t, 1.6, { type: 'sawtooth', gain: 0.2, slide: 140, lp: 600, attack: 0.3 }); nz(sfxBus, t, 1.6, { gain: 0.2, freq: 400, sweep: 3000, q: 0.6 }); },
    scratch() { const t = now(); nz(sfxBus, t, 0.12, { gain: 0.6, freq: 2500, sweep: 600, q: 2 }); nz(sfxBus, t + 0.12, 0.2, { gain: 0.6, freq: 700, sweep: 3500, q: 2 }); },
    sparkle() { const t = now(); [2093, 2637, 3136, 3951, 4699].forEach((f, i) => osc(sfxBus, f, t + i * 0.06, 0.4, { gain: 0.04, wet: 0.5 })); },
    sadTrombone() { const t = now(); [[55, 0.35], [54, 0.35], [53, 0.35], [52, 1.1]].reduce((a, [m, d]) => { osc(sfxBus, hz(m), t + a, d, { type: 'sawtooth', gain: 0.12, attack: 0.03, lp: 1100, slide: d > 1 ? hz(m) * 0.94 : 0 }); return a + d; }, 0); },
    fanfare() { const t = now(); [[62, 0], [65, 0.12], [69, 0.24], [74, 0.42]].forEach(([m, a]) => { osc(sfxBus, hz(m), t + a, a === 0.42 ? 1.6 : 0.2, { type: 'sawtooth', gain: 0.1, lp: 2600, wet: 0.5 }); osc(sfxBus, hz(m - 12), t + a, a === 0.42 ? 1.6 : 0.2, { type: 'triangle', gain: 0.1 }); }); taiko(t + 0.42, 1); },
    // the preview can record its own sound so the exported video has audio
    record() { init(); const dst = ctx.createMediaStreamDestination(); master.connect(dst); const mr = new MediaRecorder(dst.stream, { mimeType: 'audio/webm' }); const chunks = []; mr.ondataavailable = (e) => chunks.push(e.data); mr.start(250);
      rec = { mr, chunks, t0: performance.now() }; return rec.t0; },
    async finish() { if (!rec) return null; rec.mr.stop(); await new Promise((r) => (rec.mr.onstop = r)); const b = new Blob(rec.chunks, { type: 'audio/webm' }); const buf = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000)); return { t0: rec.t0, b64: btoa(s) }; },
  };
  window.CA = api;
})();
