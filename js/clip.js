/* SHŌKAN · Save a clip: replays a pull as a short vertical video (pack rips open, card makes its entrance) and films it. Nothing is uploaded.
   The 3D canvas is copied onto a 720 x 1280 canvas with the words on top, and that is what gets recorded. */
'use strict';
const CLIP = { W: 720, H: 1280, URL: 'tarnishedshura.github.io/shokan' };
CLIP.type = () => (window.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? ['video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.4D401F,opus', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t)) : null);
CLIP.ok = () => !!CLIP.type() && G3.ok();
async function filmClip(c, fin, pk = PACK.std) {
  if (document.querySelector('.clip')) return; const type = CLIP.type(); if (!type) { toast('This browser can’t record video', true); return; }
  sfx.unlock(); const { W, H } = CLIP, el = document.createElement('div'); el.className = 'clip'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Save a clip');
  el.innerHTML = '<div class="clip-box"><div class="clip-view"><div class="g3-host"></div><canvas class="clip-cv"></canvas><div class="clip-rec"><i></i><span>Getting ready</span></div></div><div class="clip-bar"><b></b></div><div class="row clip-acts"><button class="btn" data-cx>Cancel</button></div></div>'; document.body.append(el);
  const out = $('.clip-cv', el), g = out.getContext('2d'), label = $('.clip-rec span', el); out.width = W; out.height = H; let over = false, rec = null, h = null, url = '', timers = [], stream = null;
  const v = G3.view(), at = (f, ms) => timers.push(setTimeout(() => !over && f(), ms));
  const release = () => { timers.forEach(clearTimeout); if (v) { v.opt.onFrame = null; v.opt.res = 0; v.state.gx = v.state.gy = 0; } stream?.getTracks().forEach((t) => t.stop()); sfx.capture(false); h?.unmount(); h = null; };
  const close = () => { if (over) return; over = true; release(); if (rec?.state === 'recording') rec.stop(); removeEventListener('keydown', key, true); el.remove(); if (url) setTimeout(() => URL.revokeObjectURL(url), 5000); };
  const key = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } }; addEventListener('keydown', key, true); $('[data-cx]', el).onclick = close;
  const bad = (m) => { close(); toast(m || 'Couldn’t film that one. Try again', true); };
  try {
    const col = TIER_HEX[c.t], sc = await G3.pack({ pk, god: false, n: 1, best: c.t, tier: col, byHand: false }); if (over) return; if (!sc) return bad();
    const shown = await v.show(G3.card(c), G3.kind(c, fin), true); if (over) return; if (!shown) return bad();
    const box = $('.clip-view', el); h = G3.mountScene($('.g3-host', el), sc, { area: () => { const w = box.clientWidth, hh = box.clientHeight; if (v.scene) { const pw = w * 0.64, ph = pw * 1.52; return { x: (w - pw) / 2, y: hh * 0.45 - ph / 2, w: pw, h: ph }; } return { x: 0, y: hh * 0.155, w, h: hh * 0.51 }; }, onFail: () => bad() });
    Object.assign(v.opt, { res: W, pad: 0.97, still: false, clear: false }); sc.S.on = { rip(dp, sp) { if (Math.random() < 0.5) sfx.grain(Math.min(1, sp / 3)); }, torn: () => { sfx.tear(); sc.S.lit = 0.5 + c.t * 0.12; sc.S.shake = Math.max(0, c.t - 3) * 0.4; if (c.t >= 4) sfx.rumble(c.t - 3); at(reveal, 620); } };
    // ----- the words, in the part of a vertical video that apps leave uncovered -----
    let white = 0, wv = 0, hit = 0; const D = '"Dela Gothic One"', B = '"Zen Kaku Gothic New"', tier = `${fin !== 'n' ? FIN[fin].name + ' ' : ''}${TIERS[c.t].name}`.toUpperCase(), odds = `${oneIn(c.p * FIN[fin].p)} per card`, ser = seriesName(seriesOf(c));
    const text = (t, y, size, font, color, max, glow) => { let s = size; do g.font = font.replace('$', s); while (g.measureText(t).width > max && (s -= 2) > 18); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.shadowColor = glow || 'rgba(0,0,0,.9)'; g.shadowBlur = glow ? 34 : 12; g.fillStyle = color; g.fillText(t, W / 2, y); g.shadowBlur = 0; };
    const pop = (t, d, y, f) => { const k = Math.min(1, Math.max(0, (t - d) / 0.32)); if (k <= 0) return; const s = 1 + 0.35 * (1 - k) ** 2 * (k < 1); g.save(); g.globalAlpha = Math.min(1, k * 1.6); g.translate(W / 2, y); g.scale(s, s); g.translate(-W / 2, -y); f(); g.restore(); };
    let last = 0; v.opt.onFrame = (cv, now) => {
      const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now; white = Math.max(0, Math.min(1, white + wv * dt)); g.globalAlpha = 1; g.drawImage(cv, 0, 0, W, H);
      const sh = g.createLinearGradient(0, H * 0.62, 0, H); sh.addColorStop(0, 'rgba(5,4,13,0)'); sh.addColorStop(0.35, 'rgba(5,4,13,.62)'); sh.addColorStop(1, 'rgba(5,4,13,.85)'); g.fillStyle = sh; g.fillRect(0, H * 0.62, W, H * 0.38);
      if (hit) { const t = (now - hit) / 1000; pop(t, 0.05, 158, () => text(tier, 158, 76, `400 $px ${D}`, '#fff', 640, col)); pop(t, 0.25, 890, () => text(c.name, 890, 58, `900 $px ${B}`, '#fff', 620)); pop(t, 0.32, 942, () => text(ser, 942, 30, `700 $px ${B}`, '#cfcae6', 600)); pop(t, 0.45, 992, () => text(odds, 992, 36, `900 $px ${B}`, '#ffe14d', 600)); const s = v.state; s.gx = s.hx = Math.sin(t * 1.9) * 0.95 * Math.min(1, t); s.gy = s.hy = Math.cos(t * 1.4) * 0.35 * Math.min(1, t); }
      text('SHŌKAN', 1062, 40, `400 $px ${D}`, '#fff', 500, '#ff2e88'); text(`Free anime card packs · ${CLIP.URL}`, 1104, 24, `700 $px ${B}`, '#e6e2f6', 640); if (white > 0) { g.globalAlpha = white; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    };
    const reveal = () => { wv = 7; at(() => { v.scene = null; v.opt.onBeat = (n) => { if (n !== 'hit') { sfx.whoosh(); return; } if (hit) return; hit = performance.now(); if (c.t >= 4) sfx.rumble(3); else sfx.holo(); }; const hh = v.enter(c.t, fin); at(() => sfx.special(c.t), Math.max(0, hh * 1000 - 420)); wv = -3.2; at(done, hh * 1000 + 3600); }, 170); };
    const done = () => { if (rec?.state === 'recording') rec.stop(); };
    at(() => {
      stream = out.captureStream(30); const snd = sfx.capture(true); if (snd) for (const t of snd.getAudioTracks()) stream.addTrack(t);
      const bits = []; rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 9e6 }); rec.ondataavailable = (e) => e.data?.size && bits.push(e.data); rec.onerror = () => bad();
      rec.onstop = () => { if (over) return; release(); const mp4 = /mp4/.test(rec.mimeType || type), blob = new Blob(bits, { type: mp4 ? 'video/mp4' : 'video/webm' }); if (blob.size < 2000) return bad(); ready(blob, mp4); };
      rec.start(500); label.textContent = 'Filming'; el.classList.add('rolling'); $('.clip-bar b', el).style.transitionDuration = `${(2600 + { 4: 1120, 5: 1950, 6: 2350 }[c.t] || 3150) + 3600}ms`; requestAnimationFrame(() => el.classList.add('go')); at(() => sc.auto(1.5), 650);
    }, 420);
    const ready = (blob, mp4) => {
      const file = new File([blob], `shokan-${(c.en || c.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.${mp4 ? 'mp4' : 'webm'}`, { type: blob.type }), can = !!navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches; url = URL.createObjectURL(blob); CLIP.last = file;
      el.classList.add('ready'); box.innerHTML = `<video src="${url}" autoplay loop playsinline controls></video>`; $('.clip-acts', el).innerHTML = `${can ? '<button class="btn neon" data-cs>Share or save</button>' : `<a class="btn neon" href="${url}" download="${file.name}">Download video</a>`}<button class="btn" data-ca>Film again</button><button class="btn" data-cx>Close</button>`;
      $('[data-cx]', el).onclick = close; $('[data-ca]', el).onclick = () => { close(); filmClip(c, fin, pk); }; if (can) $('[data-cs]', el).onclick = () => navigator.share({ files: [file] }).catch((e) => { if (e.name !== 'AbortError') toast('Couldn’t open the share menu', true); }); sfx.done();
    };
  } catch (e) { console.error(e); bad(); }
}
