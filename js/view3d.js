/* SHŌKAN · Puts the 3D card (js/card3d.js) into the game: one shared view that moves to wherever it is needed.
   G3.mount(host, c, fin, opts) returns a handle, or null when 3D is off or unsupported; callers then keep the flat card. */
'use strict';
const G3 = (() => {
  let v = null, cv = null, dead = false, stack = [], slow = 0, tilting = false;
  const COARSE = matchMedia('(pointer: coarse)').matches;
  const kind = (c, f) => (f === 'alt' ? altStyle(c) : f);
  const data = (c) => ({ id: c.id, name: c.name, native: c.native, img: c.img, t: c.t, rank: c.rank, series: seriesName(seriesOf(c)), lv: lvlOf(own(c)) });
  const ok = () => !dead && !S.settings.flat3d && 'WebGL2RenderingContext' in window && !/[?&]flat=1/.test(location.search);
  const top = () => stack[stack.length - 1];
  const log = (e) => { console.error(e); if (typeof ptErr === 'function') ptErr('3D: ' + (e?.message || e), e?.stack); };
  function engine() {
    if (!ok()) return null; if (v?.lost) { cv.remove(); v = null; } if (v) return v;
    cv = document.createElement('canvas'); cv.className = 'g3'; cv.setAttribute('aria-hidden', 'true');
    try { v = Card3D(cv, { back: 'art/back.svg', frost: 'art/frost.svg', paused: true, skin: cos().back, onLost: () => { const h = top(); if (h?.scene) h.fail(); else if (h) { h.host.classList.remove('is3d'); h.live = false; } } }); } catch (e) { log(e); v = null; }
    if (!v) dead = true; else if (COARSE && window.DeviceOrientationEvent && !DeviceOrientationEvent.requestPermission) tilt();
    return v;
  }
  async function tilt() { if (!tilting && v) tilting = await v.tilt(true); return tilting; }
  // the foil pack (js/pack3d.js) is a second scene on the same canvas
  let pks = null, pkv = null; const picks = {}, cover = (p) => (picks[p.k] ||= p.covers?.length ? p.covers[Math.floor(Math.random() * p.covers.length)] : '');
  const packs = () => { if (!engine() || !window.Pack3D) return null; if (pkv !== v) { pks = null; pkv = v; try { pks = Pack3D(v); } catch (e) { log(e); } } return pks; };
  async function pack(o) { const s = packs(); if (!s) return null; try { const r = await s.setup({ ...o, cover: cover(o.pk), skin: cos().pack }); picks[o.pk.k] = prepped = ''; return r ? s : null; } catch (e) { log(e); return null; } }
  function attachScene(h) { const o = h.o; v.scene = h.scene; Object.assign(v.opt, { clear: false, skin: cos().back, area: () => { if (!h.host.isConnected) queueMicrotask(() => unmount(h)); return o.area(); } }); cv.style.opacity = 0; h.host.append(cv); h.live = true; v.start(); requestAnimationFrame(() => requestAnimationFrame(() => { if (top() === h) { cv.style.opacity = 1; h.host.classList.add('is3d'); o.onReady?.(h); } })); }
  function mountScene(host, scene, o) { const h = { host, scene, o, live: false, fail() { if (stack.includes(h)) { unmount(h); o.onFail?.(); } }, unmount: () => unmount(h) }; stack = stack.filter((x) => x.host.isConnected && x.host !== host); stack.push(h); v.pause(); attachScene(h); return h; }
  // build the engine while nothing is happening, so the first pack opens without a wait
  let prepped = ''; const idle = (f, ms) => setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 2000 }) : f()), ms);
  function prep(p, ms = 1200) { if (!ok() || reduce() || prepped === p.k) return; prepped = p.k; idle(() => { if (engine()) idle(() => { if (packs()) { const c = cover(p); if (c) v.load(c).catch(() => {}); } }, 250); }, ms); }
  function attach(h) {
    if (h.scene) return attachScene(h); v.scene = null;
    const o = h.o, st = v.state; v.pause(); Object.assign(v.opt, { clear: !!o.clear, still: reduce(), pad: o.pad || 0.86, skin: cos().back, onBeat: o.onBeat || null, area: () => { if (!h.host.isConnected) queueMicrotask(() => unmount(h)); return o.area ? o.area(cv.clientWidth, cv.clientHeight) : { x: 0, y: 0, w: cv.clientWidth, h: cv.clientHeight }; } });
    const d = data(h.c), f = kind(h.c, h.fin), same = v.key === v.keyOf(d, f);
    if (!same) Object.assign(st, { yaw: 0, pitch: 0, vy: 0, vp: 0, base: 0, zoom: 1 }); cv.style.opacity = same ? 1 : 0; h.host.append(cv);
    const up = () => { if (top() !== h || !h.host.isConnected) return; h.live = true; o.onReady?.(h); v.start(); requestAnimationFrame(() => requestAnimationFrame(() => { if (top() === h) { cv.style.opacity = 1; h.host.classList.add('is3d'); } })); };
    if (same) { h.host.classList.add('is3d'); up(); return; }
    v.show(d, f, true).then((r) => { if (r) up(); else h.fail(); }).catch((e) => { if (!/^image/.test(e?.message)) log(e); h.fail(); });
  }
  function mount(host, c, fin, o = {}) {
    if (!engine()) return null;
    const h = { host, c, fin, o, live: false, fail() { if (stack.includes(h)) { h.failed = true; host.classList.remove('is3d'); unmount(h); o.onFail?.(); } },
      show(f) { h.fin = f; return v.show(data(c), kind(c, f)).catch(() => h.fail()); }, unmount: () => unmount(h), enter: (t, f) => v.enter(t, f), skipTo: () => v.skipTo(), flip: () => v.flip(), reset: () => v.reset(), nudge: (x, y) => v.nudge(x, y), get busy() { return v?.busy; } };
    stack = stack.filter((x) => x.host.isConnected && x.host !== host); stack.push(h); attach(h); return h;
  }
  function unmount(h) {
    const was = top() === h; stack = stack.filter((x) => x !== h && x.host.isConnected); h.live = false; if (!was || !v) return;
    v.pause(); cv.remove(); if (top()) attach(top());
  }
  // a device that is still struggling at the lowest quality goes back to the flat cards for this visit
  setInterval(() => { if (!v || !top()?.live || document.hidden) { slow = 0; return; } const i = v.info; slow = i.lvl >= i.max && i.fps < 22 ? slow + 1 : 0; if (slow > 4) { dead = true; const h = top(); h.fail(); stack = []; } }, 1000);
  return { ok, mount, mountScene, view: engine, card: data, kind, pack, prep, tilt, get tilting() { return tilting; }, needsAsk: () => COARSE && !tilting && !!window.DeviceOrientationEvent?.requestPermission,
    // start the engine and fetch pictures before they are needed
    warm(list = []) { if (!engine()) return; for (const x of list.slice(0, 8)) v.load(x.c.img).catch(() => {}); } };
})();

// ---------- opening a pack in 3D; null when it can't run, so the flat pack does it ----------
async function pack3(ov, stage, o, skip, fx) {
  if (!G3.ok() || reduce()) return null; let skipped = false; skip.then(() => (skipped = true));
  const sc = await Promise.race([G3.pack(o), wait(2600).then(() => null), skip.then(() => null)]); if (!sc || skipped || !ov.isConnected) return null;
  const host = document.createElement('div'); host.className = 'g3-host pk3-host'; ov.prepend(host); ov.classList.add('pk3');
  let R = null, dead = false, phase = 'wait', track = null, grain = 0, wake = () => {}, left = 0, allIn = null, slots = [];
  const rect = () => { if (stage.isConnected) { const r = stage.getBoundingClientRect(); if (r.width) R = { x: r.left, y: r.top, w: r.width, h: r.width * 1.52 }; } return R; };
  const S = () => sc.S, unit = () => (S().rect?.[2] || 400) / 1.824;
  const off = () => { for (const [k, f] of EV) ov.removeEventListener(k, f); document.removeEventListener('keydown', key); };
  const end = (fade = 0) => { if (dead) return; dead = true; off(); wake(false); if (allIn) { slots.forEach((s) => (s.style.visibility = '')); allIn(); } const gone = () => { h.unmount(); host.remove(); ov.classList.remove('pk3'); }; if (fade) { host.style.transition = `opacity ${fade}ms`; host.style.opacity = 0; setTimeout(gone, fade); } else gone(); };
  // ----- your hands -----
  const pt = (e) => sc.toPack(e.clientX, e.clientY), onPack = (q) => Math.abs(q[0]) < 0.64 && Math.abs(q[1]) < 0.96;
  const nextCard = () => S().cards.find((c) => c.st === 'in');
  const send = (c) => { if (!c || c.sent) return; c.sent = 1; const s = slots[c.i], el = $('.flip', s); sfx.whoosh(); navigator.vibrate?.(12); sc.send(c.i, () => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; }, 0.56, () => { s.style.visibility = ''; if (--left === 0) allIn?.(); }); };
  const down = (e) => {
    if (e.target.closest('button, a') || track || (phase !== 'tear' && phase !== 'pull')) return; const q = pt(e); sfx.unlock(); try { ov.setPointerCapture(e.pointerId); } catch { /* already released */ }
    track = { id: e.pointerId, q0: q, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, on: onPack(q), k: '', q };
    if (phase === 'pull') { const c = nextCard(); if (c && Math.abs(q[0]) < 0.75 && q[1] < 1.35 && q[1] > -1) { track.k = 'card'; track.c = c; c.st = 'drag'; } return; }
    if (phase !== 'tear') return; const inZone = Math.abs(q[0]) < 1.1 && q[1] > -0.62 && q[1] < 1.3;
    if (S().tear) { if (inZone) { track.k = 'tear'; S().tear.on = true; } } else if (track.on) track.k = Math.abs(q[0]) > 0.33 || q[1] > 0.45 ? 'maybe' : 'turn'; // pressed off the pack: enter() starts the cut when you reach it
    if (track.on && (track.k === 'turn' || track.k === 'maybe')) { const p = S().press; p[0] = q[0]; p[1] = q[1]; p[3] = 0.055; }
  };
  const startCut = (d, y) => { const st = S(); track.k = 'tear'; st.press[3] = 0; sc.begin(d, y); st.yaw = Math.round(st.yaw / (Math.PI * 2)) * Math.PI * 2; st.vy = 0; };
  const enter = (g, a, b) => { // a press that began elsewhere has moved from a to b
    if (S().tear) { if (Math.abs(b[0]) < 1.1 && b[1] > -0.62 && b[1] < 1.3) { g.k = 'tear'; S().tear.on = true; } return; }
    const d = Math.sign(b[0] - a[0]), x = -0.6 * d; if (d && (a[0] - x) * d <= 0 && (b[0] - x) * d > 0) { const y = a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); if (y > -0.62 && y < 0.96) return startCut(d, y); }
    if (onPack(b) && Math.abs(b[0]) < 0.6) { g.k = 'maybe'; g.in = 1; g.x0 = g.x; g.y0 = g.y; } // came in over the top or bottom
  };
  const move = (e) => {
    const st = S(); if (!track && phase === 'tear' && e.buttons & 1) { const q = pt(e); track = { id: e.pointerId, q0: q, q, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), moved: 99, on: false, in: 1, k: S().tear ? '' : onPack(q) ? 'maybe' : '' }; } // held since before the pack appeared
    if (!track) { if (e.pointerType === 'mouse') { const q = pt(e); st.hx = clamp(q[0] / 1.1, -1, 1); st.hy = clamp(-q[1] / 1.4, -1, 1); } return; } if (e.pointerId !== track.id) return;
    const g = track, now = performance.now(), dt = Math.max(8, now - g.t), dx = e.clientX - g.x, dy = e.clientY - g.y, q = pt(e); g.moved += Math.abs(dx) + Math.abs(dy); g.x = e.clientX; g.y = e.clientY; g.t = now; const was = g.q; g.q = q; if (g.k === '' && phase === 'tear') enter(g, was, q);
    if (g.k === 'card') { const c = g.c; if (c.sent) return; c.y = Math.max(-0.03, (g.y0 - e.clientY) / unit()); c.x = clamp(((e.clientX - g.x0) / unit()) * 0.4, -0.16, 0.16) * Math.min(1, c.y * 3); c.r = c.x * -0.9; g.v = g.v * 0.5 + (-dy / dt) * 0.5 || 0; const nx = st.cards[c.i + 1]; if (nx) nx.want = Math.min(0.05, c.y * 0.12); if (c.y > 0.66) { if (nx) nx.want = 0; send(c); } return; }
    if (g.k === 'maybe' && Math.abs(e.clientX - g.x0) + Math.abs(e.clientY - g.y0) > 9) { const d = Math.sign(e.clientX - g.x0) || 1, side = Math.abs(e.clientX - g.x0) > Math.abs(e.clientY - g.y0) * 0.6; if (g.in) { if (side) startCut(d, q[1]); else { g.x0 = e.clientX; g.y0 = e.clientY; } } else if (side && (g.q0[1] > 0.45 || g.q0[0] * d < -0.33)) startCut(d, g.q0[1]); else g.k = 'turn'; }
    if (g.k === 'tear') { sc.pull(q[0], q[1]); return; }
    if (g.k === 'turn') { st.turn = 1; const s = 3.6 / R.h * 1.3; st.press[3] *= 0.9; st.yaw += dx * s; st.pitch = clamp(st.pitch + dy * s, -1, 1); st.vy = st.vy * 0.5 + (dx * s / dt) * 0.5; st.vp = st.vp * 0.5 + (dy * s / dt) * 0.5; st.crush = Math.min(0.5, st.crush + g.moved * 0.00003); }
  };
  const up = (e) => {
    if (!track || e.pointerId !== track.id) return; const g = track, st = S(); track = null; st.press[3] = 0; const tap = g.moved < 11;
    if (g.k === 'card') { const c = g.c, nx = st.cards[c.i + 1]; if (nx) nx.want = 0; if (c.sent) return; if (tap || c.y > 0.24 || g.v > 0.6) send(c); else c.st = 'in'; return; }
    if (st.turn) { st.turn = null; if (performance.now() - g.t > 80) st.vy = st.vp = 0; } if (g.k === 'tear') sc.let(); if (phase === 'tear' && tap && g.on) sc.auto();
  };
  const key = (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; if (e.target.closest?.('button, a, [role=button]')) return; if (phase === 'tear') { e.preventDefault(); sc.auto(); } else if (phase === 'pull') { e.preventDefault(); send(nextCard()); } };
  const EV = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]]; for (const [k, f] of EV) ov.addEventListener(k, f); document.addEventListener('keydown', key);
  rect(); const h = G3.mountScene(host, sc, { area: rect, onReady: () => stage.classList.add('in3d'), onFail: () => { stage.classList.remove('in3d'); end(); } });
  S().on = {
    rip(dp, sp) { grain += dp * 26; let k = 0; while (grain >= 1) { grain -= 1; if (k++ > 2) continue; sfx.grain(Math.min(1, sp / 3)); const s = S(), r = s.rect, u = unit(); fx.spray(r[0] + clamp(s.front, -0.6, 0.6) * u, r[1] - sc.lineAt(clamp(s.front, -0.6, 0.6)) * u, s.tear.d, 2); if (k === 1) navigator.vibrate?.(4); } },
    torn() { sfx.tear(); navigator.vibrate?.([10, 30, 16]); const s = S(), r = s.rect, u = unit(); for (let i = 0; i < 10; i++) fx.spray(r[0] + (i / 9 - 0.5) * 1.2 * u, r[1] - sc.lineAt((i / 9 - 0.5) * 1.2) * u, s.tear.d, 3); setTimeout(() => wake(true), 160); },
    land: () => o.onLand?.(),
  };
  skip.then(() => end());
  return {
    get dead() { return dead; },
    // resolves true once it is open, false if 3D stopped working before that
    tear: () => new Promise((r) => { if (dead) return r(false); wake = r; phase = 'tear'; if (!o.byHand) setTimeout(() => !dead && sc.auto(), 700); }),
    charge(k) { S().lit = 0.35 + k * 0.28; S().shake = k * 0.55; }, calm() { if (!dead) S().shake = S().lit = 0; },
    burst(num) { sfx.tear(); sc.burst(num); setTimeout(() => end(260), 640); },
    // the cards leave the pack for their slots, by hand or by themselves
    deal: (list, hand, bottom) => new Promise((r) => {
      if (dead) { list.forEach((s) => (s.style.visibility = '')); return r(); }
      slots = list; left = list.length; allIn = () => { allIn = null; phase = 'done'; off(); /* the table's cards take over: a leftover listener here would steal their drags */ if (bottom) bottom.innerHTML = ''; r(); if (!dead) { sc.leave(); sfx.whoosh(); setTimeout(() => end(320), 560); } };
      const all = async () => { $('#pullAll', ov)?.remove(); for (const c of S().cards) { if (dead) return; if (!c.sent) { send(c); await wait(120); } } };
      if (hand) { phase = 'pull'; bottom.innerHTML = '<div class="hint"><b>Drag a card up</b> to pull it out, or tap the pack</div><button class="btn cyan" id="pullAll">Pull all</button>'; $('#pullAll', bottom).onclick = all; } else setTimeout(all, 260);
    }),
  };
}

// ---------- the big reveal in 3D; resolves false when it could not run, so the flat one can take over ----------
function special3(ov, x, skip) {
  return new Promise((resolve) => {
    const c = x.c, sp = document.createElement('div'); let hit = 0, over = false, timers = [], down = null, h = null;
    sp.className = `special in3d t-${c.t} f-${x.fin}`; sp.style.setProperty('--tc', TIER_HEX[c.t]);
    sp.innerHTML = `<div class="g3-host"></div><div class="big-kanji">${TIERS[c.t].kanji}</div><div class="sp-head"><div class="sp-tier">${x.fin !== 'n' ? FIN[x.fin].name.toUpperCase() + ' ' : ''}${TIERS[c.t].name.toUpperCase()}</div>${x.bounty ? '<div class="sp-bounty">🎯 BOUNTY CLAIMED</div>' : ''}</div>
      <div class="sp-foot"><div class="sp-name">${esc(c.name)}<small>${esc(seriesName(seriesOf(c)))} · ${oneIn(c.p * FIN[x.fin].p)} per card</small></div><div class="sp-tap">Drag to look · tap to continue</div>${CLIP.ok() ? '<button class="btn sm sp-clip">Save clip</button>' : ''}</div>`;
    const end = (r) => { if (over) return; over = true; timers.forEach(clearTimeout); h?.unmount(); sp.remove(); resolve(r); };
    const land = () => { if (hit || over) return; hit = performance.now(); sp.classList.add('hit'); if (c.t >= 4) { sfx.rumble(3); navigator.vibrate?.(c.t >= 6 ? [80, 40, 160] : [60, 30, 90]); } else { sfx.holo(); navigator.vibrate?.(30); } };
    ov.append(sp);
    h = G3.mount($('.g3-host', sp), c, x.fin, { pad: 0.97, area: (w, H) => ({ x: 0, y: H * 0.15, w, h: H * 0.65 }), onFail: () => end(false), onBeat: (n) => { if (n === 'hit') land(); else { sfx.whoosh(); navigator.vibrate?.([20, 20, 60]); } },
      onReady: (me) => { if (over || hit) return; if (reduce()) { sfx.special(c.t); land(); return; } const at = me.enter(c.t, x.fin); if (c.t >= 4) sfx.rumble(c.t - 3); timers.push(setTimeout(() => sfx.special(c.t), Math.max(0, at * 1000 - 420))); } });
    if (!h) return end(false);
    timers.push(setTimeout(() => { if (!h.live) end(false); }, 3500)); // slow connection: show the flat reveal instead of waiting
    sp.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    sp.addEventListener('click', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 10) return; if (!hit) { if (h.live) h.skipTo(); return; } if (performance.now() - hit > 450) { sfx.tap(); end(true); } });
    $('.sp-clip', sp)?.addEventListener('click', (e) => { e.stopPropagation(); filmClip(c, x.fin, curPack()); });
    skip.then(() => end(true));
  });
}

// ---------- Inspect in 3D: the card fills the screen ----------
function inspect3(c, fin) {
  const o = own(c); let f = fin, h = null;
  const ov = document.createElement('div'); ov.className = 'inspect in3d'; ov.style.setProperty('--tc', TIER_HEX[c.t]);
  const info = () => `<div class="ins-info"><div class="tier-pill t-${c.t}">${TIERS[c.t].kanji} ${TIERS[c.t].name.toUpperCase()}</div><h2>${esc(c.name)}</h2>${c.native ? `<div class="native">${esc(c.native)}</div>` : ''}<div class="muted">${esc(seriesName(seriesOf(c)))}</div>${titlesHTML(c)}
    <div class="ins-kv"><span>Popularity</span><b>#${fmt(c.rank)} · ${fmt(c.fav)} fans</b><span>This finish</span><b>${oneIn(c.p * FIN[f].p)} per card</b><span>First pulled</span><b>${o?.first ? dateStr(o.first / 1000) : '—'}</b></div>
    <div class="owned-row">${FINS.filter((x) => o?.[x.k]).map((x) => `<button class="btn sm${x.k === f ? ' cyan' : ''}" data-if="${x.k}">${x.name} ×${o[x.k]}</button>`).join('')}<button class="btn sm" data-iflip>Flip</button>${CLIP.ok() ? '<button class="btn sm" data-iclip>Save clip</button>' : ''}${G3.needsAsk() ? '<button class="btn sm" data-igyro>Tilt with phone</button>' : ''}</div><div class="muted small ins-hint">Drag to spin · ${matchMedia('(pointer: coarse)').matches ? 'pinch' : 'scroll'} to zoom${matchMedia('(pointer: coarse)').matches ? '' : ' · Esc to close'}</div></div>`;
  ov.innerHTML = `<div class="g3-host"></div><button class="close" aria-label="Close">✕</button>${info()}`;
  document.body.append(ov); document.body.style.overflow = 'hidden';
  const narrow = () => innerWidth <= 760;
  h = G3.mount($('.g3-host', ov), c, f, { area: (w, H) => { if (!narrow()) return { x: 0, y: 0, w: w * 0.6, h: H }; const i = $('.ins-info', ov).offsetHeight; return { x: 0, y: 34, w, h: Math.max(180, H - i - 34) }; }, onFail: () => { close(); inspect.flat = true; inspect(c, f); inspect.flat = false; } });
  if (!h) { ov.remove(); return false; }
  const close = () => { removeEventListener('keydown', onKey, true); ov.remove(); h.unmount(); if (!document.querySelector('.modal-bg, .ov')) document.body.style.overflow = ''; };
  const onKey = (e) => { if (document.querySelector('.clip')) return; if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } else if (/^f$/i.test(e.key)) { sfx.flip(); h.flip(); } };
  addEventListener('keydown', onKey, true);
  ov.addEventListener('click', async (e) => {
    if (e.target.closest('.close')) return close(); if (e.target.closest('[data-iclip]')) return filmClip(c, f); if (e.target.closest('[data-iflip]')) { sfx.flip(); h.flip(); }
    const b = e.target.closest('[data-if]'); if (b && b.dataset.if !== f) { f = b.dataset.if; sfx.flip(); h.show(f); $('.ins-info', ov).outerHTML = info(); }
    if (e.target.closest('[data-igyro]')) { if (await G3.tilt()) $('[data-igyro]', ov)?.remove(); else toast('Motion access is off for this site', true); }
  });
  sfx.whoosh(); return true;
}
