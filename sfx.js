// Sounds, synthesized live with the Web Audio API (no audio files).
(function () {
  let ctx = null, out = null, cap = null;
  const opt = { on: true, volume: 0.6 };
  const ok = () => ctx && opt.on && opt.volume > 0;
  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC(); out = ctx.createGain(); out.connect(ctx.destination);
    }
    out.gain.value = opt.on ? opt.volume : 0;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  function tone(f, at, dur, { type = 'sine', gain = 0.15, slide = 0, attack = 0.006 } = {}) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  let noiseBuf = null;
  function noise(at, dur, { gain = 0.15, freq = 2000, q = 1, type = 'bandpass', sweep = 0 } = {}) {
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  const SCALE = [440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5, 1568]; // a minor pentatonic-ish climb
  // ---------- music: a slow lo-fi city loop, generated live ----------
  const mopt = { on: false, volume: 0.35 };
  let mus = null, mtimer = null, mnext = 0, mstep = 0, mdelay = null;
  const BPM = 78, STEP = 60 / BPM / 2; // eighth notes
  const CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 65]]; // Am7 Fmaj7 Cmaj7 G7
  const PENTA = [69, 72, 74, 76, 79, 81, 84];
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  function mtone(dest, f, t, dur, { type = 'sine', gain = 0.1, attack = 0.02, lp = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.setTargetAtTime(0, t + dur * 0.6, dur * 0.25);
    let n = o.connect(g); if (lp) { const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = lp; n = g.connect(f2); }
    n.connect(dest); o.start(t); o.stop(t + dur * 1.6);
  }
  function mnoise(t, dur, gain, freq, type) {
    if (!noiseBuf) noise(0, 0.001, { gain: 0 });
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(mus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  function schedule() {
    while (mnext < ctx.currentTime + 0.4) {
      const t = mnext, bar = Math.floor(mstep / 8) % 4, st = mstep % 8, ch = CHORDS[bar];
      if (st === 0) { ch.forEach((m) => { mtone(mus, hz(m), t, STEP * 8.2, { type: 'triangle', gain: 0.035, attack: 0.5, lp: 900 }); mtone(mus, hz(m) * 1.004, t, STEP * 8.2, { type: 'sawtooth', gain: 0.008, attack: 0.6, lp: 700 }); }); mtone(mus, hz(ch[0] - 24), t, STEP * 6, { gain: 0.16, attack: 0.03 }); }
      if (st === 5) mtone(mus, hz(ch[0] - 24), t, STEP * 2.5, { gain: 0.11, attack: 0.03 });
      if (st === 0 || st === 5) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18); g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32); o.connect(g).connect(mus); o.start(t); o.stop(t + 0.35); }
      if (st === 2 || st === 6) mnoise(t, 0.16, 0.08, 1700, 'bandpass');
      mnoise(t + (st % 2 ? STEP * 0.12 : 0), 0.04, st % 2 ? 0.018 : 0.028, 8000, 'highpass');
      if (Math.random() < (st % 2 ? 0.18 : 0.35)) mtone(mdelay, hz(PENTA[(Math.random() * PENTA.length) | 0]), t, STEP * 2.5, { gain: 0.045, attack: 0.01 });
      mnext += STEP; mstep++;
    }
  }
  function musicSync() {
    if (!ctx) return;
    if (!mus) {
      mus = ctx.createGain(); mus.gain.value = 0; mus.connect(ctx.destination);
      mdelay = ctx.createGain(); const d = ctx.createDelay(2), fb = ctx.createGain(), lp = ctx.createBiquadFilter(); d.delayTime.value = STEP * 3; fb.gain.value = 0.38; lp.type = 'lowpass'; lp.frequency.value = 2200;
      mdelay.connect(mus); mdelay.connect(d); d.connect(lp).connect(fb).connect(d); lp.connect(mus);
    }
    mus.gain.setTargetAtTime(mopt.on ? mopt.volume * 0.9 : 0, ctx.currentTime, 0.4);
    if (mopt.on && !mtimer) { mnext = ctx.currentTime + 0.1; mtimer = setInterval(schedule, 100); schedule(); }
    if (!mopt.on && mtimer) { clearInterval(mtimer); mtimer = null; }
  }
  // ---------- real recorded sound files (audio/sfx-*.mp3), loaded on first use ----------
  const SMP = {};
  function loadS(n) { if (!ctx || n in SMP) return; SMP[n] = null; fetch(`audio/sfx-${n}.mp3`).then((r) => r.arrayBuffer()).then((a) => new Promise((y, no) => ctx.decodeAudioData(a, y, no))).then((b) => (SMP[n] = b)).catch(() => delete SMP[n]); }
  window.sfx = {
    preload(list) { unlock(); list.forEach(loadS); },
    sample(n, { gain = 0.7, rate = 1, at = 0 } = {}) {
      if (!ok()) return; const b = SMP[n]; if (!b) return loadS(n);
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g).connect(out); s.start(ctx.currentTime + at);
    },
    coin() { if (ok()) { tone(988, 0, 0.08, { type: 'square', gain: 0.04 }); tone(1319, 0.08, 0.35, { type: 'square', gain: 0.04 }); } },
    blip(i = 0) { if (ok()) tone(SCALE[Math.min(9, i)] * 2, 0, 0.07, { type: 'square', gain: 0.025 }); },
    music(o) { Object.assign(mopt, o); if (mopt.on) unlock(); musicSync(); },
    unlock() { unlock(); musicSync(); },
    config(o) { Object.assign(opt, o); if (out) out.gain.value = opt.on ? opt.volume : 0; },
    tap() { if (ok()) tone(1200, 0, 0.05, { type: 'square', gain: 0.03, slide: 1700 }); },
    // a copy of everything that plays, for filming a clip
    capture(on) { if (!ctx) return null; if (!on) { if (cap) { out.disconnect(cap); cap = null; } return null; } cap = ctx.createMediaStreamDestination(); out.connect(cap); return cap.stream; },
    grain(speed = 0.5) { if (ok()) noise(0, 0.03 + Math.random() * 0.03, { gain: 0.05 + speed * 0.18, freq: 1800 + Math.random() * 3000 + speed * 1500, q: 1.8 }); },
    tear() { if (!ok()) return; noise(0, 0.5, { gain: 0.3, freq: 900, sweep: 7000, q: 0.7 }); tone(180, 0, 0.35, { type: 'triangle', gain: 0.1, slide: 60 }); },
    rumble(level = 1) { if (!ok()) return; noise(0, 0.5, { gain: 0.06 * level, freq: 180 + level * 60, q: 2, type: 'lowpass' }); tone(48 + level * 8, 0, 0.5, { type: 'sine', gain: 0.1 + 0.05 * level }); },
    whoosh(i = 0) { if (ok()) noise(i * 0.06, 0.22, { gain: 0.09, freq: 600, sweep: 3200, q: 1.4 }); },
    flip() { if (ok()) { noise(0, 0.07, { gain: 0.14, freq: 3800, q: 2 }); tone(900, 0, 0.05, { type: 'triangle', gain: 0.03 }); } },
    reveal(tier) {
      if (!ok()) return;
      const n = 1 + tier, len = 0.3 + tier * 0.07;
      for (let i = 0; i < n; i++) tone(SCALE[i + (tier > 3 ? 2 : 0)], i * 0.065, len, { type: tier >= 4 ? 'sawtooth' : 'triangle', gain: 0.05 + tier * 0.01 });
      if (tier >= 2) tone(110, 0, 0.6 + tier * 0.1, { type: 'sine', gain: 0.12 });
    },
    holo() { if (!ok()) return; [2093, 2637, 3136, 3520, 4186].forEach((f, i) => tone(f, i * 0.045, 0.35, { gain: 0.03 })); noise(0, 0.8, { gain: 0.04, freq: 9000, type: 'highpass' }); },
    special(tier) {
      if (!ok()) return;
      tone(55, 0, 2, { type: 'sawtooth', gain: 0.14, attack: 0.25 });
      noise(0.1, 1.4, { gain: 0.1, freq: 300, sweep: 9000, q: 0.6 });
      const chord = tier >= 6 ? [261.6, 329.6, 392, 493.9, 587.3, 784, 987.8] : [220, 277.2, 329.6, 440, 554.4];
      chord.forEach((f, i) => tone(f, 0.45 + i * 0.07, 1.8, { type: 'triangle', gain: 0.06, attack: 0.04 }));
      [2637, 3136, 3951].forEach((f, i) => tone(f, 1 + i * 0.1, 0.9, { gain: 0.025 }));
    },
    done() { if (ok()) [784, 988, 1175].forEach((f, i) => tone(f, i * 0.08, 0.3, { type: 'triangle', gain: 0.05 })); },
    setDone() { if (!ok()) return; [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => tone(f, i * 0.09, 0.6, { type: 'triangle', gain: 0.07 })); tone(130.8, 0, 1.2, { gain: 0.12 }); },
  };
})();
