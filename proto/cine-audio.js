// Cinematic audio: real music (looped on the beat) and a small set of sound effects, only at the big moments.
(function () {
  const BASE = new URL('../audio/', document.currentScript.src).href;
  const TRACKS = {
    rooftop: { file: 'music-rooftop.mp3', drop: 15.335, loopStart: 15.335, loopEnd: 114.553 }, // phonk, 125.8 bpm, 52 bars
    temple: { file: 'music-temple.mp3', drop: 13.96, loopStart: 13.96, loopEnd: 40.44 },
  };
  const SFX = { punch: 'sfx-punch.mp3', slash: 'sfx-slash.mp3', flip: 'sfx-flip.mp3', lightning: 'sfx-lightning.mp3', scratch: 'sfx-scratch.mp3', victory: 'sfx-victory.mp3' };
  let ctx, master, musGain, musFilter, sfxGain, buf = {}, src = null, rec = null, loading = null;
  function init() {
    if (ctx) return loading;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.connect(ctx.destination);
    musFilter = ctx.createBiquadFilter(); musFilter.type = 'lowpass'; musFilter.frequency.value = 20000;
    musGain = ctx.createGain(); musGain.gain.value = 0.7; musFilter.connect(musGain).connect(master);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.85; sfxGain.connect(master);
    const get = (name, file) => fetch(BASE + file).then((r) => r.arrayBuffer()).then((a) => ctx.decodeAudioData(a)).then((b) => (buf[name] = b)).catch(() => {});
    loading = Promise.all([...Object.entries(SFX).map(([k, f]) => get(k, f)), ...Object.entries(TRACKS).map(([k, t]) => get('m_' + k, t.file))]);
    return loading;
  }
  // start a track: from its intro, or straight from the drop
  function play(name, at = 0) {
    stopSrc(0.05); const t = TRACKS[name], b = buf['m_' + name]; if (!b) return;
    src = ctx.createBufferSource(); src.buffer = b; src.loop = true; src.loopStart = t.loopStart; src.loopEnd = t.loopEnd;
    src.connect(musFilter); const g = musGain.gain; g.cancelScheduledValues(ctx.currentTime); g.setValueAtTime(0, ctx.currentTime); g.linearRampToValueAtTime(0.7, ctx.currentTime + 0.4);
    src.start(ctx.currentTime, at); src._t0 = ctx.currentTime - at;
  }
  function stopSrc(fade = 0.5) { if (!src) return; const s = src; src = null; const g = musGain.gain; g.cancelScheduledValues(ctx.currentTime); g.setValueAtTime(g.value, ctx.currentTime); g.linearRampToValueAtTime(0, ctx.currentTime + fade); s.stop(ctx.currentTime + fade + 0.05); }
  const pos = () => (src ? ctx.currentTime - src._t0 : 0);
  function fx(name, vol = 1, rate = 1) { const b = buf[name]; if (!b || !ctx) return; const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = vol; s.buffer = b; s.playbackRate.value = rate; s.connect(g).connect(sfxGain); s.start(); if (vol > 0.5) duck(); }
  // the music dips a little under a hit, then comes back
  function duck() { if (!src) return; const g = musGain.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.45, t + 0.03); g.linearRampToValueAtTime(0.7, t + 0.45); }
  function filt(hz) { musFilter.frequency.cancelScheduledValues(ctx.currentTime); musFilter.frequency.setTargetAtTime(hz, ctx.currentTime, 0.12); }
  let arena = 'rooftop';
  const api = {
    ready: () => loading,
    init() { const p = init(); if (ctx.state !== 'running') ctx.resume(); return p; },
    arena(n) { arena = n; },
    // intro = the song's opening; full = jump to the drop if still in the intro; tense = slightly muffled; gag = heavily muffled
    music(sec) {
      if (!ctx) return; const t = TRACKS[arena];
      if (sec === 'intro') { play(arena, 0); filt(20000); }
      else if (sec === 'full') { if (!src || pos() < t.drop - 0.5) play(arena, t.drop); filt(20000); }
      else if (sec === 'tense') { if (!src) play(arena, t.drop); filt(4200); }
      else if (sec === 'gag') filt(700);
    },
    stop() { stopSrc(0.5); },
    impact() { fx('punch', 0.9); },
    // a punch with a slightly different pitch each time, so repeats don't sound identical
    hit(vol = 0.5) { fx('punch', vol, 0.88 + Math.random() * 0.24); },
    stamp() { fx('punch', 0.7); },
    slash() { fx('slash', 1); },
    flip() { fx('flip', 0.9); },
    place() { fx('flip', 0.55); },
    thunder() { fx('lightning', 0.8); },
    scratch() { fx('scratch', 0.9); },
    sadTrombone() { fx('scratch', 0.8); },
    fanfare() { fx('victory', 1); },
    // the rest stay quiet on purpose
    swish() {}, whoosh() {}, tick() {}, win() {}, rumble() {}, fire() {}, tech() {}, aura() {}, sparkle() {},
    // the preview records its own sound so the exported video has audio
    record() { init(); const dst = ctx.createMediaStreamDestination(); master.connect(dst); const mr = new MediaRecorder(dst.stream, { mimeType: 'audio/webm' }); const chunks = []; mr.ondataavailable = (e) => chunks.push(e.data); mr.start(250);
      rec = { mr, chunks, t0: performance.now() }; return rec.t0; },
    async finish() { if (!rec) return null; rec.mr.stop(); await new Promise((r) => (rec.mr.onstop = r)); const b = new Blob(rec.chunks, { type: 'audio/webm' }); const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return { t0: rec.t0, b64: btoa(s) }; },
  };
  window.CA = api;
})();
