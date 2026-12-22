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
    try { v = Card3D(cv, { back: 'art/back.svg', frost: 'art/frost.svg', paused: true, skin: cos().back, onLost: () => { const h = top(); if (h) { h.host.classList.remove('is3d'); h.live = false; } } }); } catch (e) { log(e); v = null; }
    if (!v) dead = true; else if (COARSE && window.DeviceOrientationEvent && !DeviceOrientationEvent.requestPermission) tilt();
    return v;
  }
  async function tilt() { if (!tilting && v) tilting = await v.tilt(true); return tilting; }
  function attach(h) {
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
  return { ok, mount, tilt, get tilting() { return tilting; }, needsAsk: () => COARSE && !tilting && !!window.DeviceOrientationEvent?.requestPermission,
    // start the engine and fetch pictures before they are needed
    warm(list = []) { if (!engine()) return; for (const x of list.slice(0, 8)) v.load(x.c.img).catch(() => {}); } };
})();

// ---------- the big reveal in 3D; resolves false when it could not run, so the flat one can take over ----------
function special3(ov, x, skip) {
  return new Promise((resolve) => {
    const c = x.c, sp = document.createElement('div'); let hit = 0, over = false, timers = [], down = null, h = null;
    sp.className = `special in3d t-${c.t} f-${x.fin}`; sp.style.setProperty('--tc', TIER_HEX[c.t]);
    sp.innerHTML = `<div class="g3-host"></div><div class="big-kanji">${TIERS[c.t].kanji}</div><div class="sp-head"><div class="sp-tier">${x.fin !== 'n' ? FIN[x.fin].name.toUpperCase() + ' ' : ''}${TIERS[c.t].name.toUpperCase()}</div>${x.bounty ? '<div class="sp-bounty">🎯 BOUNTY CLAIMED</div>' : ''}</div>
      <div class="sp-foot"><div class="sp-name">${esc(c.name)}<small>${esc(seriesName(seriesOf(c)))} · ${oneIn(c.p * FIN[x.fin].p)} per card</small></div><div class="sp-tap">Drag to look · tap to continue</div></div>`;
    const end = (r) => { if (over) return; over = true; timers.forEach(clearTimeout); h?.unmount(); sp.remove(); resolve(r); };
    const land = () => { if (hit || over) return; hit = performance.now(); sp.classList.add('hit'); if (c.t >= 4) { sfx.rumble(3); navigator.vibrate?.(c.t >= 6 ? [80, 40, 160] : [60, 30, 90]); } else { sfx.holo(); navigator.vibrate?.(30); } };
    ov.append(sp);
    h = G3.mount($('.g3-host', sp), c, x.fin, { pad: 0.97, area: (w, H) => ({ x: 0, y: H * 0.15, w, h: H * 0.65 }), onFail: () => end(false), onBeat: (n) => { if (n === 'hit') land(); else { sfx.whoosh(); navigator.vibrate?.([20, 20, 60]); } },
      onReady: (me) => { if (over) return; if (reduce()) { sfx.special(c.t); land(); return; } const at = me.enter(c.t, x.fin); if (c.t >= 4) sfx.rumble(c.t - 3); timers.push(setTimeout(() => sfx.special(c.t), Math.max(0, at * 1000 - 420))); } });
    if (!h) return end(false);
    timers.push(setTimeout(() => { if (!h.live) end(false); }, 3500)); // slow connection: show the flat reveal instead of waiting
    sp.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    sp.addEventListener('click', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 10) return; if (!hit) { if (h.live) h.skipTo(); return; } if (performance.now() - hit > 450) { sfx.tap(); end(true); } });
    skip.then(() => end(true));
  });
}

// ---------- Inspect in 3D: the card fills the screen ----------
function inspect3(c, fin) {
  const o = own(c); let f = fin, h = null;
  const ov = document.createElement('div'); ov.className = 'inspect in3d'; ov.style.setProperty('--tc', TIER_HEX[c.t]);
  const info = () => `<div class="ins-info"><div class="tier-pill t-${c.t}">${TIERS[c.t].kanji} ${TIERS[c.t].name.toUpperCase()}</div><h2>${esc(c.name)}</h2>${c.native ? `<div class="native">${esc(c.native)}</div>` : ''}<div class="muted">${esc(seriesName(seriesOf(c)))}</div>${titlesHTML(c)}
    <div class="ins-kv"><span>Popularity</span><b>#${fmt(c.rank)} · ${fmt(c.fav)} fans</b><span>This finish</span><b>${oneIn(c.p * FIN[f].p)} per card</b><span>First pulled</span><b>${o?.first ? dateStr(o.first / 1000) : '—'}</b></div>
    <div class="owned-row">${FINS.filter((x) => o?.[x.k]).map((x) => `<button class="btn sm${x.k === f ? ' cyan' : ''}" data-if="${x.k}">${x.name} ×${o[x.k]}</button>`).join('')}<button class="btn sm" data-iflip>Flip</button>${G3.needsAsk() ? '<button class="btn sm" data-igyro>Tilt with phone</button>' : ''}</div><div class="muted small ins-hint">Drag to spin · ${matchMedia('(pointer: coarse)').matches ? 'pinch' : 'scroll'} to zoom${matchMedia('(pointer: coarse)').matches ? '' : ' · Esc to close'}</div></div>`;
  ov.innerHTML = `<div class="g3-host"></div><button class="close" aria-label="Close">✕</button>${info()}`;
  document.body.append(ov); document.body.style.overflow = 'hidden';
  const narrow = () => innerWidth <= 760;
  h = G3.mount($('.g3-host', ov), c, f, { area: (w, H) => { if (!narrow()) return { x: 0, y: 0, w: w * 0.6, h: H }; const i = $('.ins-info', ov).offsetHeight; return { x: 0, y: 34, w, h: Math.max(180, H - i - 34) }; }, onFail: () => { close(); inspect.flat = true; inspect(c, f); inspect.flat = false; } });
  if (!h) { ov.remove(); return false; }
  const close = () => { removeEventListener('keydown', onKey, true); ov.remove(); h.unmount(); if (!document.querySelector('.modal-bg, .ov')) document.body.style.overflow = ''; };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } else if (/^f$/i.test(e.key)) { sfx.flip(); h.flip(); } };
  addEventListener('keydown', onKey, true);
  ov.addEventListener('click', async (e) => {
    if (e.target.closest('.close')) return close(); if (e.target.closest('[data-iflip]')) { sfx.flip(); h.flip(); }
    const b = e.target.closest('[data-if]'); if (b && b.dataset.if !== f) { f = b.dataset.if; sfx.flip(); h.show(f); $('.ins-info', ov).outerHTML = info(); }
    if (e.target.closest('[data-igyro]')) { if (await G3.tilt()) $('[data-igyro]', ov)?.remove(); else toast('Motion access is off for this site', true); }
  });
  sfx.whoosh(); return true;
}
