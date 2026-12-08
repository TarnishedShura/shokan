// shared by the room previews: painting helpers, the camera (whole room on wide screens, pan on phones), picking things and going in
'use strict';
const W = 1600, H = 900, $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const glow = (g, x, y, r, col, a = 1) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
const outline = (g, w = 3, c = 'rgba(8,4,14,.85)') => { g.lineWidth = w; g.strokeStyle = c; g.lineJoin = 'round'; g.stroke(); };
const COARSE = matchMedia('(pointer: coarse)').matches, REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches, K = Math.min(COARSE ? 1.2 : 1.5, devicePixelRatio || 1);
function cv(el, w = W, h = H) { el.width = Math.round(w * K); el.height = Math.round(h * K); el.style.width = `${w}px`; el.style.height = `${h}px`; const g = el.getContext('2d'); g.scale(K, K); return g; }

const ROOM = { info: {}, order: [], act: () => {}, sel: null, objs: [] };
let s = 1, cam = 0, VW = W, TOP = 0, target = null, raf = 0, drag = null;
const portrait = () => VW < W - 2, clampC = (c) => Math.max(0, Math.min(W - VW, c));
const base = () => `translate(${-cam * s}px, ${TOP}px) scale(${s})`;
function layout() {
  s = innerWidth > innerHeight ? Math.min(innerHeight / H, innerWidth / W) : Math.min(innerHeight / H, innerWidth / 700);
  VW = Math.min(W, innerWidth / s); const sh = H * s;
  TOP = portrait() ? Math.max(70, (innerHeight - sh - 170) / 2 + 40) : Math.min(Math.max(0, innerHeight - sh), 100);
  $('#stage').style.left = `${portrait() ? 0 : (innerWidth - W * s) / 2}px`; cam = clampC(cam); apply();
}
const apply = () => ($('#stage').style.transform = base());
function tick() { raf = 0; if (target === null) return; cam += (target - cam) * 0.16; if (Math.abs(target - cam) < 0.5) { cam = target; target = null; } apply(); if (target !== null) raf = requestAnimationFrame(tick); }
const go = () => { if (!raf) raf = requestAnimationFrame(tick); };
function select(k, quiet) {
  ROOM.sel = k; $$('.obj').forEach((e) => e.classList.toggle('on', e.dataset.o === k));
  const i = ROOM.info[k](), card = $('#cardIn'); card.style.setProperty('--oc', i.c);
  if (!quiet) { card.classList.remove('swap'); void card.offsetWidth; card.classList.add('swap'); }
  card.innerHTML = `<h2>${i.t}</h2><p>${i.p}</p><small>${i.s || ''}</small><button id="go"${i.off ? ' disabled' : ''}>${i.b} ▶</button>`; $('#go').onclick = () => !i.off && ROOM.act(k);
  ROOM.onSelect?.(k);
  const o = ROOM.objs.find((x) => x.k === k); if (portrait() && o) { target = clampC(o.cx - VW / 2); go(); }
}
// push the camera in on a spot, flash a big glyph and a line, then come back (or go somewhere)
function zoomIn(k, glyph, line, col, href) {
  const o = ROOM.objs.find((x) => x.k === k), st = $('#stage'), f = $('#fade'), z = 2.1, oy = o.cy;
  f.style.setProperty('--c', col); $('b', f).textContent = glyph; $('span', f).textContent = line;
  st.animate([{ transform: base() }, { transform: `translate(${innerWidth / 2 - (o.cx - cam) * s * z + (portrait() ? 0 : -parseFloat(st.style.left || 0))}px, ${innerHeight * 0.5 - oy * s * z}px) scale(${s * z})` }], { duration: 650, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' });
  f.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: 650, fill: 'forwards' });
  $('b', f).animate([{ scale: 3, opacity: 0 }, { scale: 3, opacity: 0, offset: 0.55 }, { scale: 1, opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'forwards' });
  if (href) { setTimeout(() => (location.href = href), 900); return; }
  setTimeout(() => { st.getAnimations().forEach((a) => a.cancel()); f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }); }, 1900);
}
function flash(t, col = '#fff') { const f = $('#fade'); f.style.setProperty('--c', col); $('b', f).textContent = ''; $('span', f).textContent = t; f.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 1300 }); }
function startRoom({ info, order, act, first, paint, build, life, onSelect }) {
  Object.assign(ROOM, { info, order, act, onSelect });
  const view = $('#view');
  view.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, m: 0, t: e.target }; target = null; });
  view.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x; drag.m += Math.abs(dx); drag.x = e.clientX; if (portrait() && drag.m > 6) { cam = clampC(cam - dx / s); apply(); } });
  view.addEventListener('pointerup', () => { const d = drag; drag = null; if (!d || d.m > 6) return; const o = d.t.closest?.('.obj'); if (!o) return; if (o.dataset.o === ROOM.sel) act(ROOM.sel); else select(o.dataset.o); });
  addEventListener('keydown', (e) => { const i = order.indexOf(ROOM.sel); if (e.key === 'ArrowRight') select(order[Math.min(order.length - 1, i + 1)]); else if (e.key === 'ArrowLeft') select(order[Math.max(0, i - 1)]); else if (e.key === 'Enter') act(ROOM.sel); });
  addEventListener('resize', layout);
  (document.fonts?.ready || Promise.resolve()).then(() => {
    paint(); build();
    ROOM.objs = $$('.obj').map((el) => ({ el, k: el.dataset.o, cx: el.offsetLeft + el.offsetWidth / 2, cy: el.offsetTop + el.offsetHeight / 2 }));
    layout(); select(first, true); const o = ROOM.objs.find((x) => x.k === first); if (portrait() && o) { cam = clampC(o.cx - VW / 2); apply(); }
    if (life && !REDUCE) { let lt = 0; const loop = (now) => { requestAnimationFrame(loop); if (now - lt < 33) return; const dt = Math.min(0.1, (now - lt) / 1000); lt = now; life(now, dt); }; requestAnimationFrame(loop); }
  });
}
