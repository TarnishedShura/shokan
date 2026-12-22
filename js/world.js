/* SHŌKAN · The world (v22): the Play street and the mode rooms (Dojo, Draft Hall, Arcade, Daily kiosk).
   Painted once into canvases, then the camera only slides them. "Simple menus" in Settings, or ☰ List view, shows the classic pages. */
(() => {
  'use strict';
  const W = 1600, H = 900;
  const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const glow = (g, x, y, r, col, a = 1) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const outline = (g, w = 3, c = 'rgba(8,4,14,.85)') => { g.lineWidth = w; g.strokeStyle = c; g.lineJoin = 'round'; g.stroke(); };
  const COARSE = matchMedia('(pointer: coarse)').matches, K = Math.min(COARSE ? 1.15 : 1.5, devicePixelRatio || 1);
  const cv = (el, w = W, h = H) => { el.width = Math.round(w * K); el.height = Math.round(h * K); el.style.width = `${w}px`; el.style.height = `${h}px`; const g = el.getContext('2d'); g.scale(K, K); return g; };
  const rgbA = (hex) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},A)`;
  const GCOL = { guess: '#22e4ff', hilo: '#ff2e88', memory: '#ffe14d', mines: '#3ee08f', clicker: '#b66bff' };
  const lockText = (k) => { const u = UNL[k]; if (!u) return ''; const [a, b] = u.prog(); return `Opens: ${u.need} (${fmt(Math.min(a, b))}/${fmt(b)})`; };
  const WD = { last: 'battle' };
  let XL = 0, XW = W; // the painted extent: wider than the room on wide screens


  // ---------- side dressing: props painted only in the extra space wide screens show beside a room ----------
  // fn gets X(k) = k px outward from the room's edge, and d = -1 (left) or 1 (right)
  const sides = (g, fn) => { if (XL >= 0) return; for (const [e, d] of [[0, -1], [W, 1]]) { g.save(); fn((k) => e + d * k, d); g.restore(); } };
  const span = (a, b) => [Math.min(a, b), Math.abs(b - a)];
  function pLantern(g, x, y, rw, rh, c = '#ff5a3a', lit = 1, kan = '') {
    g.strokeStyle = '#120806'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 40); g.lineTo(x, y - rh); g.stroke();
    if (lit) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, rw * 3.2, 'rgba(255,150,70,A)', 0.22 * lit); g.restore(); }
    const lg = g.createRadialGradient(x, y + rh * 0.1, 4, x, y, rw * 1.1); lg.addColorStop(0, lit ? '#fff0c0' : '#b86a40'); lg.addColorStop(0.5, c); lg.addColorStop(1, '#5a140a'); g.fillStyle = lg; g.beginPath(); g.ellipse(x, y, rw, rh, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(60,10,4,.45)'; g.lineWidth = 1.5; for (let k = -0.7; k <= 0.71; k += 0.35) { g.beginPath(); g.ellipse(x, y + k * rh, rw * Math.sqrt(1 - k * k), 2, 0, 0, 7); g.stroke(); }
    g.fillStyle = '#1a0c06'; g.fillRect(x - rw * 0.5, y - rh - 6, rw, 8); g.fillRect(x - rw * 0.5, y + rh - 2, rw, 8);
    if (kan) { g.fillStyle = 'rgba(40,8,4,.8)'; g.font = `${Math.round(rh * 0.7)}px 'Yuji Syuku', serif`; g.textAlign = 'center'; g.fillText(kan, x, y + rh * 0.25); g.textAlign = 'left'; }
  }
  function pPlant(g, x, y, sc, pot = '#6a3a2a') {
    g.fillStyle = pot; g.beginPath(); g.moveTo(x - 26 * sc, y - 50 * sc); g.lineTo(x + 26 * sc, y - 50 * sc); g.lineTo(x + 20 * sc, y); g.lineTo(x - 20 * sc, y); g.fill();
    for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k - 4) * 0.32; g.strokeStyle = k % 2 ? '#2f8a4a' : '#3ea85a'; g.lineWidth = 9 * sc; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y - 50 * sc); g.quadraticCurveTo(x + Math.cos(a) * 40 * sc, y - 50 * sc + Math.sin(a) * 70 * sc, x + Math.cos(a) * 70 * sc, y - 50 * sc + Math.sin(a) * 110 * sc); g.stroke(); }
    g.lineCap = 'butt';
  }
  const shadowE = (g, x, y, rx, ry) => { g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };

  // ---------- the shell every scene sits in: fixed under the nav, with HUD, info card and fade ----------
  function shell(cls, bg, title, sub, back, list) {
    const [bh, bl] = Array.isArray(back) ? back : [back, '← Street'];
    main().innerHTML = `<div class="w ${cls}" id="w" style="--w-bg:${bg}"><div class="w-view"><div class="w-stage"></div></div><div class="w-vig"></div><div class="w-band"></div>
      <div class="w-hud">${bh ? `<a href="${bh}">${bl}</a>` : ''}${list ? `<a class="w-alt" href="${list}">☰ List view</a>` : ''}</div>
      <div class="w-title"><b>${title}</b><small>${sub}</small></div><div class="w-cardw"><div class="w-card" id="wCard"></div></div><div class="w-fade"><b></b><span></span></div></div>`;
    document.body.classList.add('w-on'); window.SCENE?.hold(true);
    const root = $('#w'), place = () => { const t = $('.top')?.getBoundingClientRect().bottom || 60; root.style.top = `${Math.max(0, t)}px`; root.classList.toggle('land', root.clientWidth > root.clientHeight); root.classList.toggle('roomy', (root.clientWidth - W * Math.min(root.clientHeight / H, root.clientWidth / W)) / 2 >= 440); root.style.setProperty('--cz', cardZoom(root)); };
    place(); return { root, place };
  }
  // big screens: the card grows. If the room leaves a wide side margin, the card sizes itself to sit in it, clear of the art
  function cardZoom(root) {
    const w = root.clientWidth, h = root.clientHeight; if (w <= h || COARSE) return 1;
    if (root.classList.contains('w-street')) return Math.max(1, Math.min(1.35, w / 1500)).toFixed(2);
    const m = (w - W * Math.min(h / H, w / W)) / 2;
    return (m >= 440 ? Math.min(1.55, (m - 24) / 420) : Math.max(1, Math.min(1.25, w / 1500))).toFixed(2);
  }
  function card(root, i, onAct) {
    const c = $('#wCard', root); c.style.setProperty('--oc', i.c); c.classList.remove('swap'); void c.offsetWidth; c.classList.add('swap');
    const btns = i.btns || [{ t: i.b, go: () => onAct() , off: i.off }];
    c.innerHTML = `<h2>${i.t}</h2><p>${i.p}</p><small>${i.s || ''}</small><div class="w-btns${btns.length > 1 ? ' many' : ''}">${btns.map((b, n) => `<button data-n="${n}"${b.off ? ' disabled' : ''}>${b.t} ▶</button>`).join('')}</div>`;
    $$('button', c).forEach((el) => (el.onclick = () => { sfx.tap?.(); btns[+el.dataset.n].go(); }));
  }
  // push the camera in on a point (stage coordinates), flash a glyph and a line, then go somewhere
  function fadeTo(root, { glyph = '', line = '', col = '#fff', stage, from, z = 2.1, px, py, s, left = 0, href, back }) {
    const f = $('.w-fade', root); f.style.setProperty('--fc', col); $('b', f).textContent = glyph; $('span', f).textContent = line;
    if (stage && !reduce()) stage.animate([{ transform: from }, { transform: `translate(${root.clientWidth / 2 - left - px * s * z}px, ${root.clientHeight * 0.5 - py * s * z}px) scale(${s * z})` }], { duration: 650, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' });
    f.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: reduce() ? 1 : 650, fill: 'forwards' });
    if (glyph) $('b', f).animate([{ scale: 3, opacity: 0 }, { scale: 3, opacity: 0, offset: 0.55 }, { scale: 1, opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'forwards' });
    if (href) setTimeout(() => { if ($('#w') === root) location.hash = href; }, reduce() ? 100 : 820);
    if (back) setTimeout(() => { stage?.getAnimations().forEach((a) => a.cancel()); f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }); }, 1700);
  }

  // ---------- rooms: one 1600×900 painting; the whole room on wide screens, zoom-and-pan on phones ----------
  // d3: [which 3D room, its options, { selector: how far away that thing is }] — without 3D the room is painted as before
  function room({ cls, bg, title, sub, list, paint, build, info, order, first, act, life, back = '#/play', wide, d3 }) {
    const { root, place } = shell(cls, bg, title, sub, back, list), r3 = (d3 && R3) || null, stage = $('.w-stage', root), view = $('.w-view', root);
    stage.innerHTML = '<canvas class="w-paint w-bg"></canvas><canvas class="w-paint w-fx"></canvas><div class="w-dom"></div>';
    let s = 1, cam = 0, VW = W, TOP = 0, left = 0, target = null, raf = 0, drag = null, sel = first, alive = true, lraf = 0, objs = [];
    const portrait = () => VW < W - 2, clampC = (c) => Math.max(0, Math.min(W - VW, c)), base = () => `translate(${-cam * s}px, ${TOP}px) scale(${s})`;
    const apply = () => (stage.style.transform = base());
    function layout() {
      place(); const w = root.clientWidth, h = root.clientHeight;
      s = w > h ? Math.min(h / H, w / W) : Math.min(h / H, w / 700); VW = Math.min(W, w / s); const sh = H * s;
      TOP = portrait() ? Math.max(70, (h - sh - 160) / 2 + 40) : Math.min(Math.max(0, h - sh), 112);
      left = portrait() ? 0 : (w - W * s) / 2; stage.style.left = `${left}px`; cam = clampC(cam); apply();
    }
    const tick = () => { raf = 0; if (target === null) return; cam += (target - cam) * 0.16; if (Math.abs(target - cam) < 0.5) { cam = target; target = null; } apply(); if (target !== null) raf = requestAnimationFrame(tick); };
    const go = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const R = {
      root, stage, d3: !!r3, get s() { return s; }, get cam() { return cam; },
      select(k, quiet) {
        sel = k; if (r3) r3.live.sel = k; $$('.w-o', stage).forEach((e) => e.classList.toggle('on', e.dataset.o === k));
        const i = info[k](); if (!quiet || !$('#wCard', root).innerHTML) card(root, i, () => act(k, i));
        const o = objs.find((x) => x.k === k); if (portrait() && o) { target = clampC(o.cx - VW / 2); go(); }
      },
      refresh() { R.select(sel); },
      enter(k, opts) { const o = objs.find((x) => x.k === k); fadeTo(root, { stage, from: base(), s, left, px: o.cx, py: o.cy, ...opts }); if (r3 && !reduce()) { const z = opts?.z || 2.1, px = opts?.px ?? o.cx, py = opts?.py ?? o.cy; r3.zoom = r3.cv.animate([{ transform: 'none' }, { transform: `translate(${root.clientWidth / 2 - px * s * z - z * left + z * cam * s}px,${root.clientHeight * 0.5 - py * s * z - z * TOP}px) scale(${z})` }], { duration: 650, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' }); } },
    };
    view.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, m: 0, t: e.target }; target = null; });
    view.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x; drag.m += Math.abs(dx); drag.x = e.clientX; if (portrait() && drag.m > 6) { cam = clampC(cam - dx / s); apply(); } });
    view.addEventListener('pointerup', () => { const d = drag; drag = null; if (!d || d.m > 6) return; const o = d.t.closest?.('.w-o'); if (!o || o.dataset.noact) return; if (o.dataset.o === sel) { const i = info[sel](); if (!i.off && !i.btns) act(sel, i); else R.select(sel); } else { sfx.tap?.(); R.select(o.dataset.o); } });
    const key = (e) => { if (e.target.matches?.('input, select, textarea')) return; const i = order.indexOf(sel); if (e.key === 'ArrowRight') R.select(order[Math.min(order.length - 1, i + 1)]); else if (e.key === 'ArrowLeft') R.select(order[Math.max(0, i - 1)]); else if (e.key === 'Enter') { const inf = info[sel](); if (!inf.off) (inf.btns ? inf.btns[0].go : () => act(sel, inf))(); } };
    addEventListener('keydown', key); addEventListener('resize', layout);
    arcCleanup = () => { alive = false; cancelAnimationFrame(raf); cancelAnimationFrame(lraf); removeEventListener('keydown', key); removeEventListener('resize', layout); document.body.classList.remove('w-on'); window.SCENE?.hold(false); };
    if (r3) { root.classList.add('d3'); r3.zoom?.cancel(); r3.zoom = null; $('.w-bg', stage).style.display = 'none'; view.prepend(r3.cv); r3.show(d3[0], d3[1], xmasOn()); }
    else { // wide screens: the walls, floor and sky carry on past the 1600px room instead of leaving black bars
      const vw = root.clientWidth, vh = root.clientHeight, EX = vw > vh ? Math.min(700, Math.max(0, Math.ceil((vw * H / Math.max(1, vh) - W) / 2) + 20)) : 0;
      const el = $('.w-bg', stage), g = cv(el, W + EX * 2, H); el.style.left = `${-EX}px`; g.translate(EX, 0); XL = -EX; XW = W + EX * 2; try { paint(g, EX); } finally { XL = 0; XW = W; }
      if (EX) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const px = EX * (el.width / (W + EX * 2)), wd = el.width;
        for (const [x0, x1] of [[px, 0], [wd - px, wd]]) { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = gr; g.fillRect(Math.min(x0, x1), 0, px, el.height); }
        g.restore(); }
    }
    build($('.w-dom', stage), R);
    objs = $$('.w-o', stage).map((el) => ({ el, k: el.dataset.o, cx: el.offsetLeft + el.offsetWidth / 2, cy: el.offsetTop + el.offsetHeight / 2 }));
    layout(); R.select(first, true); { const o = objs.find((x) => x.k === first); if (portrait() && o) { cam = clampC(o.cx - VW / 2); apply(); } }
    if (r3) { // everything drawn over the picture moves with the thing it sits on
      const deep = Object.entries(d3[2] || {}), items = [...$('.w-dom', stage).children].map((e) => [e, deep.find(([q]) => e.matches(q))?.[1] || 9]); let lt3 = 0; const loop3 = (now) => { if (!alive) return; if (!reduce()) requestAnimationFrame(loop3); const ms = now - (lt3 || now); if (COARSE && ms > 0 && ms < 30 && target === null && !drag) return; lt3 = now; if (document.hidden || document.querySelector('.ov, .fight3d')) return; r3.look({ s, cam, left, top: TOP, w: root.clientWidth, h: root.clientHeight }); const mv = r3.draw(reduce() ? 0 : COARSE && ms > 30 && ms < 45 ? 29 : ms); for (const [e, d] of items) e.style.translate = `${mv(d).toFixed(2)}px 0`; };
      requestAnimationFrame(loop3); if (reduce()) { R.redraw = () => requestAnimationFrame(loop3); addEventListener('resize', R.redraw); const old = arcCleanup; arcCleanup = () => { removeEventListener('resize', R.redraw); old(); }; }
    }
    if (life && !reduce()) { const fx = cv($('.w-fx', stage)); let lt = 0; const loop = (now) => { if (!alive) return; lraf = requestAnimationFrame(loop); if (now - lt < 33) return; const dt = Math.min(0.1, (now - lt) / 1000); lt = now; life(fx, now, dt); }; lraf = requestAnimationFrame(loop); }
    return R;
  }

  // =================================================================================================
  // THE STREET
  // =================================================================================================
  const SW = 3850, MAXV = 3400, PER = (d) => Math.round(SW * d);
  const PLACES = [
    { k: 'arcade', x: 280, w: 520, c: '#ff2e88', icon: '🎮', name: 'Arcade', desc: 'Five quick mini-games that pay shards.', href: '#/arcade', lock: 'arcade', status: () => `${fmt(Math.max(0, arcCap() - arc().earned))} 欠片 left at full rate today` },
    { k: 'battle', x: 1000, w: 540, c: '#ff5a3a', icon: '⚔', name: 'Battle Dojo', desc: 'Decks of 5, turn-based fights vs bots and friends.', href: '#/battle', lock: 'battle', status: () => `${Math.max(0, BT_PAID - btS().day.paid)} paid wins left today` },
    { k: 'draft', x: 1740, w: 600, c: '#b66bff', icon: '🎲', name: 'Draft Hall', desc: 'Roll characters into eight categories. Highest total wins.', href: '#/draft', lock: 'draft', status: () => `${Math.max(0, DR_PAID - drS().day.paid)} paid wins left today` },
    { k: 'daily', x: 2500, w: 320, c: '#ffe14d', icon: '📅', name: 'Daily Draft', desc: 'Same rolls for everyone today. One try.', href: '#/draft/kiosk', lock: 'draft', status: () => (dailyDone() ? `Done today: ${drS().daily.score} · back tomorrow` : 'Open now · not played yet') },
    { k: 'tower', x: 3170, w: 470, c: '#22e4ff', icon: '🗼', name: 'The Tower', desc: 'Climb floor by floor. A boss every 10.', href: '#/battle/tower', lock: 'battle', status: () => `Next: ${towerNextText()} · 🎟 ${towerTixText()}` },
    { k: 'board', x: 830, w: 140, c: '#ffe14d', icon: '📌', name: 'Notice Board', desc: 'Ideas, bugs and replies, pinned up for everyone.', href: '#/feedback', status: () => 'Read and reply to everyone’s notes' },
    { k: 'home', x: 2880, w: 230, c: '#22e4ff', icon: '🏠', name: 'Your Room', desc: 'Your profile: look, favourite cards, trophies and stats.', href: '#/profile', status: () => `${fmt(stats().unique)} characters collected` },
  ];
  const ORDER = PLACES.map((_, i) => i).sort((a, b) => PLACES[a].x - PLACES[b].x);
  const dailyDone = () => drS().daily.k === dayKey();
  const locked = (p) => p.lock && !isUnl(p.lock);
  let srnd = mulberry(77);
  // festival snow: a lumpy white cap sitting on a ledge from x to x + w, h thick
  function snowCap(g, x, y, w, h) {
    g.save(); const gr = g.createLinearGradient(0, y - h, 0, y + h * 0.7); gr.addColorStop(0, '#f4f8ff'); gr.addColorStop(1, '#9fb0dc'); g.fillStyle = gr; g.beginPath(); g.moveTo(x, y);
    const n = Math.max(3, Math.round(w / 26)); for (let i = 0; i < n; i++) { const a = x + (w * i) / n, b = x + (w * (i + 1)) / n, k = 0.75 + 0.5 * Math.abs(Math.sin(x * 0.7 + i * 2.3)); g.quadraticCurveTo((a + b) / 2, y - h * 1.7 * k, b, y - (i === n - 1 ? 0 : h * 0.45)); }
    for (let i = n; i > 0; i--) { const a = x + (w * i) / n, b = x + (w * (i - 1)) / n, k = Math.abs(Math.sin(x + i * 1.9)); g.quadraticCurveTo((a + b) / 2, y + h * (0.2 + 1.1 * k), b, y); }
    g.fill(); g.restore();
  }
  function block(g, x, top, w, base, col, dark, opt = {}) {
    g.fillStyle = col; g.fillRect(x, top, w, base - top); g.fillStyle = dark; g.fillRect(x + w * (opt.split || 0.7), top, w * (1 - (opt.split || 0.7)), base - top);
    if (opt.rim) { g.fillStyle = opt.rim; g.fillRect(x, top, w, 2); g.fillRect(x, top, 2, base - top); }
    const ww = opt.ww || 7, wh = opt.wh || 9, gx = opt.gx || 13, gy = opt.gy || 17;
    for (let y = top + 14; y < (opt.wBase || base) - 12; y += gy) for (let xx = x + 8; xx < x + w - 10; xx += gx) {
      if (srnd() < (opt.p ?? 0.25)) { const warm = srnd() < 0.75; g.fillStyle = warm ? `rgba(255,${190 + srnd() * 50 | 0},${120 + srnd() * 70 | 0},${0.4 + srnd() * 0.5})` : `rgba(140,220,255,${0.5 + srnd() * 0.4})`; } else g.fillStyle = 'rgba(0,0,12,.3)';
      g.fillRect(xx, y, ww, wh);
    }
    if (xmasOn() && w > 60) snowCap(g, x - 3, top + 2, w + 6, Math.min(13, 5 + w / 40));
    if (opt.fade) { const f = g.createLinearGradient(0, top, 0, base); f.addColorStop(0, opt.fade); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(x, top, w, base - top); }
  }
  function glass(g, x, y, w, h, c1, c2) { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.35, y); g.lineTo(x + w * 0.1, y + h); g.lineTo(x, y + h); g.fill(); }
  function roof(g, x, y, w, h, col, rim) { const p = () => { g.beginPath(); g.moveTo(x, y + h); g.quadraticCurveTo(x + 30, y + h * 0.2, x + 60, y); g.lineTo(x + w - 60, y); g.quadraticCurveTo(x + w - 30, y + h * 0.2, x + w, y + h); }; p(); g.closePath(); g.fillStyle = col; g.fill(); p(); g.strokeStyle = rim; g.lineWidth = 3; g.stroke(); g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = x + 70; i < x + w - 70; i += 14) g.fillRect(i, y + 4, 2, h - 8); }
  const PAINT = {
    arcade(g, { x, w }) {
      block(g, x, 230, w, 720, '#2a1242', '#1e0c33', { p: 0.4, rim: 'rgba(255,120,200,.5)', wBase: 470 });
      g.fillStyle = '#12061f'; g.fillRect(x - 10, 470, w + 20, 26);
      for (let i = 0; i < w + 20; i += 36) { g.fillStyle = i / 36 % 2 ? '#ff2e88' : '#3a0d2e'; g.beginPath(); g.moveTo(x - 10 + i, 496); g.lineTo(x + 26 + i, 496); g.lineTo(x + 26 + i, 520); g.quadraticCurveTo(x + 8 + i, 530, x - 10 + i, 520); g.fill(); }
      glass(g, x + 20, 530, w - 40, 190, '#3b0f46', '#12051c');
      ['#22e4ff', '#ff2e88', '#ffe14d', '#3ee08f', '#b66bff', '#ff8a3d'].forEach((col, i) => { const cx = x + 50 + i * 76; g.fillStyle = '#0a0412'; g.fillRect(cx, 570, 50, 150); g.fillStyle = col; g.globalAlpha = 0.85; g.fillRect(cx + 7, 585, 36, 30); g.globalAlpha = 1; g.fillStyle = '#26122e'; g.fillRect(cx + 4, 640, 42, 10); });
      glow(g, x + w / 2, 640, 260, 'rgba(255,46,136,A)', 0.25);
      g.fillStyle = '#1a0a24'; g.fillRect(x + w - 10, 590, 70, 130); glass(g, x + w - 4, 596, 58, 70, 'rgba(120,230,255,.35)', 'rgba(60,40,120,.3)'); ['#ffb3d1', '#ffe14d', '#9af', '#aef', '#fca'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(x + w + 4 + i * 11, 655 - (i % 2) * 6, 7, 0, 7); g.fill(); });
    },
    battle(g, { x, w }) {
      g.fillStyle = '#20140e'; g.fillRect(x + 40, 330, w - 80, 120); roof(g, x + 10, 330, w - 20, 70, '#191a2e', '#2b2c48');
      g.fillStyle = '#2b1a12'; g.fillRect(x + 20, 440, w - 40, 280); g.fillStyle = '#1e110b'; g.fillRect(x + w * 0.7, 440, w * 0.3 - 20, 280); roof(g, x - 30, 440, w + 60, 80, '#14152a', '#2a2b46');
      for (let i = 0; i < 4; i++) { const sx = x + 50 + i * 112; g.fillStyle = '#ffd9a0'; g.fillRect(sx, 540, 100, 180); glow(g, sx + 50, 630, 120, 'rgba(255,190,110,A)', 0.25); g.fillStyle = '#3a2214'; for (let gx = 0; gx <= 100; gx += 25) g.fillRect(sx + gx - 1, 540, 3, 180); for (let gy = 0; gy <= 180; gy += 30) g.fillRect(sx, 540 + gy - 1, 100, 3); }
      g.fillStyle = '#3a2214'; g.fillRect(x + 40, 528, w - 80, 12); g.fillRect(x + 36, 520, 14, 200); g.fillRect(x + w - 50, 520, 14, 200);
      g.fillStyle = '#7a0f14'; g.fillRect(x + 160, 540, 220, 64); g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 1; i < 4; i++) g.fillRect(x + 160 + i * 55, 540, 3, 64);
    },
    draft(g, { x, w }) {
      g.fillStyle = '#1c1e52'; g.fillRect(x, 260, w, 460); g.fillStyle = '#15163f'; g.fillRect(x + w * 0.72, 260, w * 0.28, 460);
      g.fillStyle = '#2a2d6e'; g.fillRect(x - 14, 250, w + 28, 26); g.fillRect(x - 6, 420, w + 12, 14);
      for (let i = 0; i < 6; i++) { const cx = x + 40 + i * ((w - 80) / 5); g.fillStyle = '#262968'; g.fillRect(cx - 14, 434, 28, 286); g.fillStyle = 'rgba(200,190,255,.3)'; g.fillRect(cx - 14, 434, 3, 286); }
      for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { g.fillStyle = srnd() < 0.6 ? 'rgba(190,150,255,.75)' : 'rgba(10,8,30,.6)'; g.fillRect(x + 60 + i * 104, 300 + j * 58, 60, 38); }
      const ax = x + w / 2, ay = 520; g.fillStyle = '#0a0a22'; g.beginPath(); g.moveTo(ax - 120, 720); g.lineTo(ax - 120, ay); g.arc(ax, ay, 120, Math.PI, 0); g.lineTo(ax + 120, 720); g.fill();
      const lg = g.createLinearGradient(0, 420, 0, 720); lg.addColorStop(0, '#ffcf7a'); lg.addColorStop(1, '#ff8a3d'); g.fillStyle = lg; g.beginPath(); g.moveTo(ax - 100, 720); g.lineTo(ax - 100, ay); g.arc(ax, ay, 100, Math.PI, 0); g.lineTo(ax + 100, 720); g.fill();
      g.fillStyle = 'rgba(80,30,10,.55)'; for (let i = 0; i < 4; i++) g.fillRect(ax - 80 + i * 44, 600, 30, 120); glow(g, ax, 640, 260, 'rgba(255,190,90,A)', 0.3);
      g.fillStyle = '#2a2d6e'; for (let i = 0; i < 4; i++) g.fillRect(ax - 160 + i * 8, 720 - (i + 1) * 8, 320 - i * 16, 8);
    },
    daily(g, { x, w }) {
      block(g, x - 20, 360, w + 40, 720, '#2a2040', '#1f1832', { p: 0.35, rim: 'rgba(255,230,150,.4)', wBase: 500 });
      g.fillStyle = '#ffe14d'; g.fillRect(x, 500, w, 18); g.fillStyle = '#7a5a00'; for (let i = 0; i < w; i += 26) g.fillRect(x + i, 500, 13, 18);
      glass(g, x + 16, 530, w - 32, 190, '#ffe9b0', '#ffb84a'); g.fillStyle = 'rgba(80,50,10,.6)'; for (let i = 0; i < 3; i++) g.fillRect(x + 26, 570 + i * 46, w - 52, 6);
      for (let i = 0; i < 14; i++) { g.fillStyle = ['#ff2e88', '#22e4ff', '#b66bff', '#3ee08f'][i % 4]; g.fillRect(x + 32 + (i % 7) * 36, 540 + ((i / 7) | 0) * 46, 24, 30); }
      glow(g, x + w / 2, 640, 200, 'rgba(255,210,120,A)', 0.35);
    },
    tower(g, { x, w }) {
      const cx = x + w / 2;
      g.fillStyle = '#1d1b40'; g.beginPath(); g.moveTo(cx - 70, 560); g.lineTo(cx + 70, 560); g.lineTo(cx + 200, 720); g.lineTo(cx - 200, 720); g.fill();
      g.fillStyle = 'rgba(160,150,230,.12)'; for (let i = 0; i < 6; i++) { const y = 570 + i * 26, k = (y - 560) / 160; g.fillRect(cx - 70 - k * 130, y, 140 + k * 260, 3); }
      for (const sd of [-1, 1]) { const lx = cx + sd * 230; g.fillStyle = '#2a2850'; g.fillRect(lx - 10, 640, 20, 80); g.fillRect(lx - 26, 620, 52, 22); g.fillStyle = '#ffd27a'; g.fillRect(lx - 14, 598, 28, 22); glow(g, lx, 609, 70, 'rgba(255,200,110,A)', 0.4); g.fillStyle = '#2a2850'; g.beginPath(); g.moveTo(lx - 30, 600); g.lineTo(lx, 578); g.lineTo(lx + 30, 600); g.fill(); }
      const red = '#d23a2a', dark = '#8a1c14'; g.fillStyle = red; g.fillRect(cx - 170, 400, 26, 320); g.fillRect(cx + 144, 400, 26, 320); g.fillStyle = dark; g.fillRect(cx - 152, 400, 8, 320); g.fillRect(cx + 162, 400, 8, 320);
      g.fillStyle = red; g.fillRect(cx - 200, 430, 400, 22); g.fillStyle = '#1a1a2e'; g.beginPath(); g.moveTo(cx - 240, 372); g.quadraticCurveTo(cx, 392, cx + 240, 372); g.lineTo(cx + 230, 396); g.quadraticCurveTo(cx, 410, cx - 230, 396); g.fill();
      g.fillStyle = red; g.beginPath(); g.moveTo(cx - 226, 394); g.quadraticCurveTo(cx, 408, cx + 226, 394); g.lineTo(cx + 222, 410); g.quadraticCurveTo(cx, 422, cx - 222, 410); g.fill(); g.fillStyle = '#0d0d1e'; g.fillRect(cx - 20, 452, 40, 66);
    },
    board(g, { x, w }) {
      g.fillStyle = '#1a0e08'; g.fillRect(x + 20, 520, 10, 200); g.fillRect(x + w - 30, 520, 10, 200); g.fillStyle = '#6a4a2a'; g.fillRect(x + 6, 520, w - 12, 120); g.strokeStyle = '#2a1a10'; g.lineWidth = 6; g.strokeRect(x + 6, 520, w - 12, 120);
      g.fillStyle = '#1a0e08'; g.beginPath(); g.moveTo(x - 6, 524); g.lineTo(x + w / 2, 500); g.lineTo(x + w + 6, 524); g.fill();
      [['#fbf7ea', 16, 532, -4], ['#fff0f4', 56, 528, 3], ['#eef8ff', 92, 534, -2], ['#fffbe6', 30, 580, 2], ['#f6f0ff', 74, 582, -3]].forEach(([c, dx, dy, r]) => { g.save(); g.translate(x + dx + 16, dy + 20); g.rotate(r * Math.PI / 180); g.fillStyle = c; g.fillRect(-16, -20, 32, 42); g.fillStyle = 'rgba(40,30,60,.5)'; for (let k = 0; k < 4; k++) g.fillRect(-11, -10 + k * 7, 22 - (k % 2) * 6, 2); g.fillStyle = '#ff2e55'; g.beginPath(); g.arc(0, -17, 3, 0, 7); g.fill(); g.restore(); });
      glow(g, x + w / 2, 560, 120, 'rgba(255,230,170,A)', 0.18);
    },
    home(g, { x, w }) {
      const cx = x + w / 2, lx = cx - 46;
      block(g, x, 300, w, 720, '#24244a', '#1a1a3a', { p: 0.45, rim: 'rgba(190,200,255,.35)', wBase: 520, gx: 15, gy: 22, ww: 9, wh: 12 });
      g.fillStyle = '#2e2e56'; g.fillRect(x, 520, w, 200); g.fillStyle = 'rgba(0,0,0,.18)'; for (let yy = 528; yy < 720; yy += 14) g.fillRect(x, yy, w, 1); for (let xx = x + 14; xx < x + w; xx += 14) g.fillRect(xx, 520, 1, 200);
      g.fillStyle = '#0c0c1c'; g.fillRect(lx - 6, 578, 104, 132); const lg = g.createLinearGradient(0, 584, 0, 708); lg.addColorStop(0, '#ffe2a8'); lg.addColorStop(1, '#e8a85a'); g.fillStyle = lg; g.fillRect(lx, 584, 92, 124);
      g.fillStyle = 'rgba(120,70,30,.55)'; for (let k = 0; k < 5; k++) g.fillRect(lx + 52 + k * 8, 690 - k * 14, 40 - k * 8, 6);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(lx, 584); g.lineTo(lx + 26, 584); g.lineTo(lx + 8, 708); g.lineTo(lx, 708); g.fill();
      g.fillStyle = '#16162a'; g.fillRect(lx + 44, 584, 4, 124); g.fillRect(lx - 6, 578, 104, 6); g.fillStyle = '#c8c8d8'; g.fillRect(lx + 36, 640, 3, 18); g.fillRect(lx + 53, 640, 3, 18); glow(g, cx, 650, 110, 'rgba(255,200,120,A)', 0.35);
      g.fillStyle = '#1a3a6a'; g.beginPath(); g.moveTo(lx - 22, 556); g.lineTo(lx + 114, 556); g.lineTo(lx + 104, 578); g.lineTo(lx - 12, 578); g.fill(); g.fillStyle = '#e8ecf8'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.fillText('SHŌKAN HEIGHTS', cx, 571); g.textAlign = 'left';
      g.fillStyle = '#3a3a5e'; g.fillRect(lx - 14, 708, 120, 6); g.fillStyle = '#2e2e50'; g.fillRect(lx - 20, 714, 132, 6);
      g.fillStyle = '#9a9ab8'; g.fillRect(x + 6, 600, 20, 56); g.fillStyle = '#5a5a78'; for (let k = 0; k < 4; k++) g.fillRect(x + 8, 604 + k * 13, 16, 9);
      g.fillStyle = '#5a3a22'; g.beginPath(); g.moveTo(x + w - 30, 690); g.lineTo(x + w - 8, 690); g.lineTo(x + w - 12, 712); g.lineTo(x + w - 26, 712); g.fill(); g.fillStyle = '#2a6a3a'; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + w - 19 + Math.sin(k * 1.4) * 8, 676 - k * 5, 8, 4, k * 0.7, 0, 7); g.fill(); }
      g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(cx, 540, 5, 0, 7); g.fill(); glow(g, cx, 540, 40, 'rgba(255,230,170,A)', 0.5);
    },
  };
  // the painted layers are made once per visit to the site and reused; only the camera moves
  const SC = {};
  async function paintStreet() {
    if (SC.done) return SC; srnd = mulberry(77);
    const mk = (w) => { const c = document.createElement('canvas'); return [c, cv(c, w)]; };
    const toURL = (c) => new Promise((res) => c.toBlob((b) => res(URL.createObjectURL(b))));
    // sky (fixed, not tiled)
    { const [c, g] = mk(MAXV); const sk = g.createLinearGradient(0, 0, 0, H); sk.addColorStop(0, '#04051a'); sk.addColorStop(0.45, '#121446'); sk.addColorStop(0.72, '#2c2264'); sk.addColorStop(1, '#4b2c6a'); g.fillStyle = sk; g.fillRect(0, 0, MAXV, H);
      for (let i = 0; i < 220; i++) { const a = srnd(); g.fillStyle = `rgba(255,255,255,${0.2 + a * 0.7})`; g.fillRect(srnd() * MAXV, srnd() * H * 0.55, a > 0.92 ? 2 : 1, a > 0.92 ? 2 : 1); }
      glow(g, 1250, 170, 380, 'rgba(120,110,255,A)', 0.2); glow(g, 1250, 170, 180, 'rgba(225,220,255,A)', 0.35); const mg = g.createRadialGradient(1228, 150, 8, 1250, 170, 84); mg.addColorStop(0, '#fffdf4'); mg.addColorStop(0.7, '#ebe7ff'); mg.addColorStop(1, '#bcb5ee'); g.fillStyle = mg; g.beginPath(); g.arc(1250, 170, 80, 0, 7); g.fill();
      g.save(); g.filter = 'blur(16px)'; for (const [x, y, w, h, a] of [[400, 260, 300, 24, 0.45], [900, 220, 260, 20, 0.35], [1400, 300, 320, 26, 0.4], [200, 380, 260, 22, 0.3]]) { g.fillStyle = `rgba(80,66,150,${a})`; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill(); } g.restore(); SC.sky = await toURL(c); }
    // far skyline
    { const P = PER(0.14), [c, g] = mk(P); for (let x = 4; x < P - 50; x += 40 + srnd() * 50) { const bw = Math.min(40 + srnd() * 80, P - 4 - x), h = 120 + srnd() * 240; block(g, x, 600 - h, bw, 760, '#20245e', '#1a1d52', { p: 0.12, fade: 'rgba(80,70,160,.5)', ww: 5, wh: 7, gx: 11, gy: 15 }); if (srnd() < 0.25) { g.fillStyle = '#20245e'; g.fillRect(x + bw / 2, 600 - h - 34, 2, 34); g.fillStyle = 'rgba(255,60,80,.9)'; g.fillRect(x + bw / 2 - 1, 600 - h - 36, 4, 4); } }
      const hz = g.createLinearGradient(0, 460, 0, 760); hz.addColorStop(0, 'rgba(70,56,140,0)'); hz.addColorStop(1, 'rgba(100,64,150,.65)'); g.fillStyle = hz; g.fillRect(0, 460, P, 300); SC.far = await toURL(c); }
    // mid buildings with vertical signs
    { const P = PER(0.45), [c, g] = mk(P); for (let x = 6; x < P - 70; x += 70 + srnd() * 60) { const bw = Math.min(80 + srnd() * 110, P - 6 - x), h = 220 + srnd() * 260; block(g, x, 720 - h, bw, 760, '#161842', '#101233', { p: 0.28, rim: 'rgba(180,170,255,.35)' }); if (srnd() < 0.35) { const sx = x + 10, sy = 720 - h + 40, col = ['#ff2e88', '#22e4ff', '#ffb84a', '#b66bff'][(srnd() * 4) | 0]; g.save(); g.shadowColor = col; g.shadowBlur = 14; g.fillStyle = 'rgba(8,6,20,.95)'; g.fillRect(sx, sy, 24, 86); g.strokeStyle = col; g.lineWidth = 2; g.strokeRect(sx, sy, 24, 86); g.fillStyle = col; g.font = "18px 'Yuji Syuku', serif"; ['居', '酒', '屋', '薬', '湯', '店', '麺'].sort(() => srnd() - 0.5).slice(0, 3).forEach((ch, i) => g.fillText(ch, sx + 3, sy + 24 + i * 26)); g.restore(); } }
      g.fillStyle = 'rgba(12,10,32,.4)'; g.fillRect(0, 0, P, H); SC.mid = await toURL(c); }
    // the street itself
    { const [c, g] = mk(SW); for (let x = 0; x < SW - 140; x += 140 + srnd() * 120) { const bw = Math.min(150 + srnd() * 120, SW - x), h = 300 + srnd() * 260; block(g, x, 720 - h, bw, 720, '#14143a', '#0e0e2c', { p: 0.3, rim: 'rgba(190,180,255,.3)' }); }
      for (const p of PLACES) PAINT[p.k](g, p);
      const pv = g.createLinearGradient(0, 720, 0, 772); pv.addColorStop(0, '#2a2850'); pv.addColorStop(1, '#17162f'); g.fillStyle = pv; g.fillRect(0, 720, SW, 52); g.fillStyle = 'rgba(0,0,0,.3)'; for (let x = 0; x < SW; x += 60) g.fillRect(x, 722, 2, 48);
      g.fillStyle = '#3c3a66'; g.fillRect(0, 768, SW, 6); const rd = g.createLinearGradient(0, 774, 0, H); rd.addColorStop(0, '#0d0c22'); rd.addColorStop(1, '#05040e'); g.fillStyle = rd; g.fillRect(0, 774, SW, H - 774);
      g.fillStyle = 'rgba(230,220,255,.22)'; for (let x = 0; x < SW; x += 140) g.fillRect(x, 842, 70, 5);
      g.save(); g.globalCompositeOperation = 'lighter'; g.filter = 'blur(8px)'; for (const p of PLACES.slice(0, 5)) { const cx = p.x + p.w / 2, rg = g.createLinearGradient(0, 774, 0, H); rg.addColorStop(0, p.c + '66'); rg.addColorStop(1, p.c + '00'); g.fillStyle = rg; for (let k = 0; k < 3; k++) { g.beginPath(); const sx = cx - 90 + k * 90 + (srnd() - 0.5) * 30; g.moveTo(sx - 10, 774); g.lineTo(sx + 10, 774); g.lineTo(sx + 26, H); g.lineTo(sx - 26, H); g.fill(); } } g.restore();
      for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(120,110,200,.12)'; g.beginPath(); g.ellipse(srnd() * SW, 790 + srnd() * 90, 60 + srnd() * 80, 6 + srnd() * 6, 0, 0, 7); g.fill(); }
      if (xmasOn()) { // festival: snow on ledges and the kerb, and a string of lights along the shops
        for (const p of PLACES) { const y = { arcade: 470, battle: 330, draft: 250, daily: 500, board: 508, home: 520 }[p.k]; if (y) snowCap(g, p.x + (p.k === 'battle' ? 66 : -8), y + 2, p.w + (p.k === 'battle' ? -132 : 16), 12); }
        for (let x = 0; x < SW; x += 170) snowCap(g, x - 20, 724 + (x % 3), 210, 9 + (x % 5));
        const cols = ['#ff4d5e', '#ffe14d', '#3ee08f', '#22e4ff', '#ff8ad8'];
        for (let x = 0, k = 0; x < SW; x += 260) { g.strokeStyle = 'rgba(10,20,14,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 522); g.quadraticCurveTo(x + 130, 570, x + 260, 522); g.stroke();
          for (let i = 0; i < 9; i++, k++) { const t = (i + 0.5) / 9, lx = x + 260 * t, ly = 522 + 96 * t * (1 - t) + 6, c2 = cols[k % 5]; g.save(); g.shadowColor = c2; g.shadowBlur = 16; g.fillStyle = c2; g.beginPath(); g.ellipse(lx, ly, 4, 6, 0, 0, 7); g.fill(); g.fill(); g.restore(); } }
      }
      SC.st = await toURL(c); }
    // the tower behind its gate
    { const tc = document.createElement('canvas'), g = cv(tc, 240, 820), th = 820; const gr = g.createLinearGradient(70, 0, 170, 0); gr.addColorStop(0, '#3b3a6e'); gr.addColorStop(0.55, '#2c2b5c'); gr.addColorStop(1, '#1b1a40'); g.fillStyle = gr; g.fillRect(70, 90, 100, th - 90);
      g.strokeStyle = 'rgba(15,12,40,.8)'; g.lineWidth = 3; g.beginPath(); for (let y = th; y > 110; y -= 90) { g.moveTo(80, y); g.lineTo(160, y - 45); g.lineTo(80, y - 90); } g.stroke();
      for (let f = 0; f < 10; f++) { const y = th - 30 - f * 70; g.fillStyle = '#16153a'; g.fillRect(58, y, 124, 7); g.fillStyle = 'rgba(180,170,255,.35)'; g.fillRect(58, y, 124, 1); }
      for (let y = 130; y < th - 40; y += 46) { const lit = srnd() < 0.5; g.fillStyle = lit ? 'rgba(255,210,140,.85)' : 'rgba(10,8,30,.7)'; g.fillRect(108, y, 12, 18); }
      g.fillStyle = '#4a2236'; g.beginPath(); g.moveTo(48, 96); g.lineTo(120, 34); g.lineTo(192, 96); g.fill(); g.fillStyle = '#16153a'; g.fillRect(118, 0, 3, 36); g.fillStyle = '#ff2e88'; g.beginPath(); g.moveTo(121, 2); g.lineTo(150, 10); g.lineTo(121, 18); g.fill();
      const hz = g.createLinearGradient(0, th - 260, 0, th); hz.addColorStop(0, 'rgba(100,64,150,0)'); hz.addColorStop(1, 'rgba(100,64,150,.7)'); g.fillStyle = hz; g.fillRect(0, th - 260, 240, 260); SC.tower = await toURL(tc); }
    // cars: taxi, sedan, van, sports car
    SC.cars = {}; for (const c of CARS) SC.cars[c.k] = paintCar(c);
    SC.done = true; return SC;
  }
  const CARS = [{ k: 'taxi', body: '#f2c230', dark: '#a87e10', roof: 'taxi' }, { k: 'sedan', body: '#2a2f4a', dark: '#141728' }, { k: 'van', body: '#e8e6ef', dark: '#9a98a8', tall: true }, { k: 'sport', body: '#d4243a', dark: '#7a0a18', low: true }];
  function paintCar(c) {
    const el = document.createElement('canvas'), g = cv(el, 340, 130), base = 104, top = c.tall ? 26 : c.low ? 56 : 44, c0 = c.tall ? 70 : 96, c1 = c.tall ? 262 : c.low ? 220 : 236;
    g.beginPath(); g.moveTo(18, base - 8); g.quadraticCurveTo(14, base - 40, 40, base - 46); g.lineTo(c0, base - 48); g.lineTo(c.tall ? c0 + 6 : c0 + 34, top); g.lineTo(c1 - 20, top); g.lineTo(c1 + 18, base - 48); g.lineTo(304, base - 44); g.quadraticCurveTo(326, base - 40, 324, base - 10); g.lineTo(18, base - 8); g.closePath();
    const bg = g.createLinearGradient(0, top, 0, base); bg.addColorStop(0, c.body); bg.addColorStop(0.55, c.body); bg.addColorStop(1, c.dark); g.fillStyle = bg; g.fill(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(0,0,0,.7)'; g.stroke();
    g.strokeStyle = 'rgba(255,120,220,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(42, base - 46); g.lineTo(c0, base - 48); g.stroke(); g.strokeStyle = 'rgba(120,230,255,.6)'; g.beginPath(); g.moveTo(c1 + 18, base - 48); g.lineTo(304, base - 44); g.stroke();
    g.beginPath(); g.moveTo(c0 + 8, base - 50); g.lineTo(c.tall ? c0 + 12 : c0 + 38, top + 6); g.lineTo(c1 - 24, top + 6); g.lineTo(c1 + 8, base - 50); g.closePath(); const wg = g.createLinearGradient(c0, top, c1, base); wg.addColorStop(0, '#2a1a4a'); wg.addColorStop(0.45, '#8a4aa8'); wg.addColorStop(0.55, '#22e4ff'); wg.addColorStop(0.62, '#3a2a6a'); wg.addColorStop(1, '#120c28'); g.fillStyle = wg; g.fill();
    g.fillStyle = c.dark; g.fillRect((c0 + c1) / 2 - 3, top + 4, 6, base - 50 - top - 2); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(30, base - 34, 280, 3);
    if (c.roof) { g.fillStyle = '#fff4c0'; g.beginPath(); g.roundRect((c0 + c1) / 2 - 22, top - 14, 44, 14, 4); g.fill(); g.fillStyle = '#7a5a00'; g.font = 'bold 10px sans-serif'; g.fillText('TAXI', (c0 + c1) / 2 - 13, top - 3); g.fillStyle = '#2a2a2a'; for (let x = 24; x < 320; x += 16) g.fillRect(x, base - 26, 8, 4); }
    g.fillStyle = '#fff8dc'; g.beginPath(); g.roundRect(310, base - 38, 14, 10, 3); g.fill(); g.fillStyle = '#ff2a40'; g.beginPath(); g.roundRect(16, base - 38, 10, 12, 3); g.fill();
    for (const wx of [76, 266]) { g.fillStyle = '#05050a'; g.beginPath(); g.arc(wx, base - 6, 21, 0, 7); g.fill(); const r2 = g.createRadialGradient(wx - 4, base - 10, 2, wx, base - 6, 12); r2.addColorStop(0, '#d8d8e8'); r2.addColorStop(1, '#4a4a5a'); g.fillStyle = r2; g.beginPath(); g.arc(wx, base - 6, 11, 0, 7); g.fill(); }
    return el.toDataURL();
  }
  function fgSVG() {
    const d = 1.12, P = PER(d), srt = PLACES.slice().sort((a, b) => a.x - b.x);
    const gaps = [srt[0].x / 2, ...srt.slice(1).map((p, i) => [srt[i].x + srt[i].w, p.x]).filter(([a, b]) => b - a > 120).map(([a, b]) => (a + b) / 2), (srt[srt.length - 1].x + srt[srt.length - 1].w + SW) / 2], poles = gaps.map((x) => x * d - 640 * (d - 1));
    let s = '';
    poles.forEach((x, i) => {
      s += `<rect x="${x - 9}" y="40" width="18" height="${H}" fill="#03030a"/><rect x="${x - 60}" y="96" width="120" height="8" fill="#03030a"/><rect x="${x - 44}" y="130" width="88" height="6" fill="#03030a"/>`;
      if (i % 2) s += `<path d="M${x} 300 q40 -10 70 10" stroke="#03030a" stroke-width="6" fill="none"/><circle cx="${x + 74}" cy="318" r="120" fill="url(#wlg)"/><rect x="${x + 60}" y="308" width="28" height="10" rx="4" fill="#ffe9b0"/>`;
      const nx = poles[i + 1]; if (nx) for (const [y, sag] of [[100, 70], [104, 90], [132, 60]]) s += `<path d="M${x + (y === 132 ? 40 : 56)} ${y} Q${(x + nx) / 2} ${y + sag} ${nx - (y === 132 ? 40 : 56)} ${y}" stroke="#05050f" stroke-width="2.5" fill="none"/>`;
    });
    return `<svg width="${P * 2}" height="${H}" viewBox="0 0 ${P * 2} ${H}"><defs><radialGradient id="wlg"><stop offset="0" stop-color="#fff2c8" stop-opacity=".9"/><stop offset=".25" stop-color="#ffcf7a" stop-opacity=".35"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient></defs>${s}<g transform="translate(${P} 0)">${s}</g></svg>`;
  }
  function streetDom(d3) {
    const sign = (x, y, txt, c, size, cls = '') => `<span class="w-neon ${cls}" style="left:${x}px;top:${y}px;--nc:${c};font-size:${size}px">${txt}</span>`;
    let h = '';
    for (const p of PLACES) {
      let inner = '<i class="w-lit"></i>'; if (d3) { if (p.k === 'daily') inner += '<div class="w-shutter"><span>また明日 · back tomorrow</span></div>'; if (p.k === 'tower') inner += `<span class="w-neon always w-gfloor" style="left:50%;translate:-50% 0;top:150px;--nc:#ffe14d;font-size:30px"></span>`; } else {
      if (p.k === 'arcade') inner += sign(70, 130, 'ARCADE', p.c, 64, 'w-flick') + sign(-40, -30, 'ゲーセン', '#22e4ff', 34, 'v');
      if (p.k === 'battle') inner += sign(150, 30, 'BATTLE', p.c, 54) + `<span class="w-neon always" style="left:${p.w / 2 - 40}px;top:300px;font:400 58px 'Yuji Syuku',serif;color:#ffe9d0;text-shadow:0 2px 0 #000">戦</span>` + [60, 170, 360, 470].map((lx, i) => `<i class="w-lan" style="left:${lx}px;top:186px;animation-delay:${-i * 0.7}s;--cord:16px"></i>`).join('') + sign(-6, 80, '道場', '#ffb84a', 34, 'v');
      if (p.k === 'draft') inner += sign(p.w / 2 - 150, 40, 'DRAFT 🎲', p.c, 60) + `<div class="w-bulbs" style="left:-10px;right:-10px;top:4px">${Array.from({ length: 30 }, (_, i) => `<i style="--k:${i % 3}"></i>`).join('')}</div>` + sign(p.w - 30, 90, '籤', '#ffe14d', 40, 'v');
      if (p.k === 'daily') inner += sign(20, 60, 'DAILY', p.c, 46, 'w-flick') + sign(p.w - 10, 20, '今日', '#ff2e88', 32, 'v') + '<div class="w-shutter"><span>また明日 · back tomorrow</span></div>' + `<span class="w-neon w-open" style="left:${p.w / 2 - 40}px;top:190px;--nc:#3ee08f;font-size:26px">OPEN</span>`;
      if (p.k === 'tower') inner += sign(p.w / 2 - 110, 40, 'TOWER 塔', p.c, 50) + `<span class="w-neon always w-gfloor" style="left:${p.w / 2 - 38}px;top:126px;--nc:#ffe14d;font-size:22px"></span>`;
      if (p.k === 'board') inner += sign(-40, 40, '掲示板', p.c, 24, 'v');
      if (p.k === 'home') inner += sign(p.w - 34, -10, '部屋', p.c, 26, 'v') + sign(18, 88, 'ROOM', p.c, 26);
      }
      if (p.lock) inner += `<div class="w-lock"><b>🔒</b><span class="w-lt"></span></div>`;
      const top = d3 ? { arcade: 240, battle: 270, draft: 260, daily: 410, tower: 350, board: 550, home: 190 }[p.k] : { arcade: 300, battle: 300, draft: 250, daily: 400, tower: 360, board: 480, home: 420 }[p.k];
      h += `<div class="w-bld" data-k="${p.k}" style="left:${p.x}px;top:${top}px;width:${p.w}px;height:${720 - top}px;--c:${p.c}">${inner}</div>`;
    }
    return d3 ? h : h + '<i class="w-steam" style="left:880px;top:620px"></i><i class="w-steam" style="left:2380px;top:640px;animation-delay:-2s"></i>';
  }
  // the 3D street (street3d.js): made once per visit to the site and kept. null = this device paints the flat one instead
  let R3; const can3 = () => !S.settings.flat3d && !/[?&]flat=1/.test(location.search) && !!window.City3D && 'WebGL2RenderingContext' in window;
  function roomed(fn) { // open a room; the first time, fetch the 3D rooms before it
    if (!can3()) { const keep = R3; R3 = null; fn(); R3 = keep; return; } if (R3 !== undefined) return fn(); const at = location.hash;
    main().innerHTML = '<div class="w" id="w"><div class="w-load">Opening the door…</div></div>'; document.body.classList.add('w-on'); arcCleanup = () => document.body.classList.remove('w-on');
    (async () => { try { if (!window.ROOM3D) await new Promise((ok, no) => { const e = document.createElement('script'); e.src = `js/rooms3d.js?v=${APP_VERSION}`; e.onload = ok; e.onerror = no; document.head.append(e); }); await Promise.race([Promise.all(['Dela Gothic One', 'Yuji Syuku'].map((n) => document.fonts.load(`400 40px "${n}"`, 'DRAFT武道魂必勝挑戦状今日福酒千万両掲示板ラーメンゲーム奉納鍛冶火'))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}); const c = document.createElement('canvas'); c.className = 'w-3d'; const v = ROOM3D(c); if (v) { v.cv = c; c.addEventListener('webglcontextlost', () => { R3 = undefined; }); } R3 = v || null; } catch (e) { console.error(e); R3 = null; } if (location.hash === at) fn(); })();
  }
  let T3; async function three() {
    if (S.settings.flat3d || /[?&]flat=1/.test(location.search) || !window.City3D || !('WebGL2RenderingContext' in window)) return null; if (T3 !== undefined) return T3 || null;
    try {
      if (!window.STREET3D) await new Promise((ok, no) => { const e = document.createElement('script'); e.src = `js/street3d.js?v=${APP_VERSION}`; e.onload = ok; e.onerror = no; document.head.append(e); });
      await Promise.race([Promise.all(['Dela Gothic One', 'Yuji Syuku'].map((n) => document.fonts.load(`400 40px "${n}"`, 'ARCADE戦道場籤今日掲示板部屋塔ゲーセン'))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
      const c = document.createElement('canvas'); c.className = 'w-3d'; const v = STREET3D(c, PLACES); if (v) { v.cv = c; c.addEventListener('webglcontextlost', () => { T3 = undefined; }); } T3 = v || false;
    } catch (e) { console.error(e); T3 = false; } return T3 || null;
  }
  async function street() {
    const { root, place } = shell('w-street', '#05040e', 'PLAY', 'Walk the street · tap a building to go in', '', '#/play?list=1'), stage = $('.w-stage', root), view = $('.w-view', root);
    $('.w-title', root).style.top = '52px';
    root.insertAdjacentHTML('beforeend', '<canvas class="w-rain"></canvas><div class="w-dots"></div><div class="w-hint">← drag to walk →</div>');
    root.style.background = 'linear-gradient(#04051a 50%, #05040e 50%)';
    let alive = true, raf = 0, lraf = 0, key = null;
    root.insertAdjacentHTML('beforeend', SC.done || T3 ? '' : '<div class="w-load">Lighting up the street…</div>');
    arcCleanup = () => { alive = false; cancelAnimationFrame(raf); cancelAnimationFrame(lraf); if (key) removeEventListener('keydown', key); removeEventListener('resize', layout); document.body.classList.remove('w-on'); window.SCENE?.hold(false); };
    if (!SC.done && !T3) await new Promise((r) => setTimeout(r, 30)); // let the page show before the painting starts
    const d3 = await three(); if (!alive) return; const sc = d3 ? null : await paintStreet(); if (!alive) return; $('.w-load', root)?.remove();
    const lay = (id, d, bgURL, extra = '') => { const P = PER(d); return `<div class="w-L" id="${id}" style="background:url(${bgURL}) repeat-x 0 0 / ${P}px ${H}px;width:${P * (Math.ceil(MAXV / P) + 1)}px">${extra}</div>`; };
    stage.style.width = '1600px';
    if (d3) { root.classList.add('d3'); $('.w-rain', root).style.display = 'none'; d3.zoom?.cancel(); d3.zoom = null; view.prepend(d3.cv); d3.snow(xmasOn()); stage.innerHTML = `<div class="w-L" id="wLst" style="width:${SW * 2}px"><div>${streetDom(true)}</div><div style="position:absolute;left:${SW}px;top:0">${streetDom(true)}</div></div>`; }
    else stage.innerHTML = `<div class="w-L" style="background:url(${sc.sky}) 0 0 / ${MAXV}px ${H}px no-repeat;width:${MAXV}px"></div>${lay('wLfar', 0.14, sc.far)}
      <div class="w-L" id="wLtw"><img src="${sc.tower}" alt="" style="position:absolute;top:0;width:240px;height:820px" id="wTwr"><i class="w-beacon" id="wBeacon"></i><span class="w-tagf" id="wFloor"></span></div>
      ${lay('wLmid', 0.45, sc.mid)}<div class="w-L" id="wLst" style="background:url(${sc.st}) repeat-x 0 0 / ${SW}px ${H}px;width:${SW * 2}px"><div>${streetDom()}</div><div style="position:absolute;left:${SW}px;top:0">${streetDom()}</div></div>
      <div class="w-L" id="wLcar"></div><div class="w-L" id="wLfg">${fgSVG()}</div>`;
    const lays = d3 ? [] : [['#wLfar', 0.14], ['#wLmid', 0.45], ['#wLst', 1], ['#wLfg', 1.12]].map(([q, d]) => ({ el: $(q, stage), d, P: PER(d) }));
    // live state on the buildings
    for (const p of PLACES) { const lk = locked(p); $$(`.w-bld[data-k="${p.k}"]`, stage).forEach((b) => { b.classList.toggle('locked', lk); const lt = $('.w-lt', b); if (lt) lt.textContent = lockText(p.lock); if (p.k === 'daily') b.classList.toggle('done', !lk && dailyDone()); }); }
    const floor = isUnl('battle') ? twBest(twTop()) : 0; $$('.w-gfloor', stage).forEach((e) => (e.textContent = `${floor} / ${TOWER_N}`));
    let s = 1, VW = 1200, TOP = 0, cam = 0, vel = 0, target = null, drag = null, focus = -1, last = 0;
    const mod = (a, n) => ((a % n) + n) % n, wrapD = (dd) => mod(dd + SW / 2, SW) - SW / 2, centre = (i) => PLACES[i].x + PLACES[i].w / 2;
    const camOf = (i) => cam + wrapD(centre(i) - mod(cam + VW / 2, SW)), GC = centre(4);
    const dots = $('.w-dots', root); dots.innerHTML = ORDER.map((i) => `<button data-i="${i}" aria-label="${PLACES[i].name}" title="${PLACES[i].name}">${PLACES[i].icon}</button>`).join('');
    $$('button', dots).forEach((b) => (b.onclick = () => jump(+b.dataset.i)));
    function layout() {
      place(); const w = root.clientWidth, h = root.clientHeight;
      s = Math.min(h / H, w / 640); VW = w / s; if (VW > MAXV) { s = w / MAXV; VW = MAXV; }
      TOP = h - H * s < 40 ? 0 : Math.max(40, h - H * s - 200);
      stage.style.transform = `translate(0,${TOP}px) scale(${s})`; stage.style.width = `${VW}px`;
      if (!d3) { $('#wTwr', stage).style.left = `${VW / 2 - 120}px`; const y = 800 - 30 - (floor / TOWER_N) * 680;
      Object.assign($('#wBeacon', stage).style, { left: `${VW / 2}px`, top: `${y}px` }); Object.assign($('#wFloor', stage).style, { left: `${VW / 2 + 70}px`, top: `${y - 34}px` }); $('#wFloor', stage).textContent = floor >= TOWER_N ? 'TOP!' : `${floor}F`; }
      rain.size(); apply();
    }
    function apply() {
      for (const L of lays) L.el.style.transform = `translate3d(${(-mod(cam * L.d, L.P)).toFixed(1)}px,0,0)`;
      if (d3) { $('#wLst', stage).style.transform = `translate3d(${(-mod(cam, SW)).toFixed(1)}px,0,0)`; d3.look({ cam, s, top: TOP, w: root.clientWidth, h: root.clientHeight }); if (reduce()) d3.draw(0); }
      else { const d0 = wrapD(mod(cam + VW / 2, SW) - GC), tw = $('#wLtw', stage); tw.style.transform = `translate3d(${(-d0 * 0.14).toFixed(1)}px,0,0)`; tw.style.opacity = isUnl('battle') ? Math.max(0, Math.min(1, (1700 - Math.abs(d0)) / 500)).toFixed(2) : 0; }
      const mid = mod(cam + VW / 2, SW); let best = 0, bd = 1e9; PLACES.forEach((p, i) => { const dd = Math.abs(wrapD(centre(i) - mid)); if (dd < bd) { bd = dd; best = i; } });
      if (best !== focus) { focus = best; WD.last = PLACES[best].k; $$('.w-bld', stage).forEach((b) => b.classList.toggle('on', b.dataset.k === PLACES[best].k)); showCard(); }
    }
    function showCard() {
      const p = PLACES[focus], lk = locked(p);
      card(root, { t: `${p.icon} ${p.name}`, p: p.desc, s: lk ? `🔒 ${lockText(p.lock)}` : p.status(), c: p.c, b: p.k === 'daily' && dailyDone() ? 'View' : 'Enter', off: lk }, () => enter(focus));
      $$('button', dots).forEach((b) => { const i = +b.dataset.i; b.classList.toggle('on', i === focus); b.style.setProperty('--c', PLACES[i].c); });
    }
    function tick(now) {
      raf = 0; const dt = Math.min(40, now - (last || now)); last = now;
      if (!drag) { if (target !== null) { cam += (target - cam) * (1 - Math.exp(-dt / 140)); if (Math.abs(target - cam) < 0.5) { cam = target; target = null; } } else if (Math.abs(vel) > 0.02) { cam += vel * dt; vel *= Math.exp(-dt / 380); if (Math.abs(vel) <= 0.06) { vel = 0; snap(); } } }
      apply(); if (alive && (drag || target !== null || vel)) raf = requestAnimationFrame(tick); else last = 0;
    }
    const go = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const snap = () => { const t = camOf(focus); if (Math.abs(t - cam) < VW * 0.35) { target = t; go(); } };
    let hinted = false; const hideHint = () => { if (!hinted) { hinted = true; $('.w-hint', root).style.opacity = 0; } };
    const jump = (i, dir) => { hideHint(); let t = camOf(i); if (dir && Math.sign(t - cam) !== dir && Math.abs(t - cam) > 1) t += dir * SW; target = t; vel = 0; go(); };
    function enter(i) {
      const p = PLACES[i]; if (locked(p)) return; cam = camOf(i); target = null; vel = 0; apply(); WD.last = p.k;
      fadeTo(root, { stage, from: `translate(0,${TOP}px) scale(${s})`, s, px: VW / 2, py: 640, z: 2.2, line: p.name, col: p.c, href: p.href });
      if (d3 && !reduce()) { const z = 2.2; d3.zoom = d3.cv.animate([{ transform: 'none' }, { transform: `translate(${root.clientWidth / 2 - (VW / 2) * s * z}px,${root.clientHeight * 0.5 - 640 * s * z - TOP * z}px) scale(${z})` }], { duration: 650, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' }); }
    }
    view.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, t: performance.now(), moved: 0, id: e.pointerId }; vel = 0; target = null; go(); });
    view.addEventListener('pointermove', (e) => { if (!drag) return; const dx = (e.clientX - drag.x) / s, now = performance.now(); drag.moved += Math.abs(e.clientX - drag.x); if (drag.moved > 6 && !view.classList.contains('drag')) { view.classList.add('drag'); view.setPointerCapture?.(drag.id); hideHint(); } cam -= dx; vel = vel * 0.4 + (-dx / Math.max(8, now - drag.t)) * 0.6; drag.x = e.clientX; drag.t = now; });
    const up = (e) => { if (!drag) return; const d = drag; drag = null; view.classList.remove('drag'); if (performance.now() - d.t > 90) vel = 0; if (d.moved < 6) { const b = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.classList?.contains('w-bld')); if (b) { const i = PLACES.findIndex((p) => p.k === b.dataset.k); if (i === focus) enter(i); else { sfx.tap?.(); hideHint(); target = camOf(i); } } } else if (!vel) snap(); go(); };
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
    view.addEventListener('wheel', (e) => { e.preventDefault(); hideHint(); target = null; vel = 0; cam += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / s; apply(); clearTimeout(view._w); view._w = setTimeout(snap, 180); }, { passive: false });
    const N = ORDER.length; key = (e) => { if (e.target.matches?.('input, select, textarea')) return; const j = ORDER.indexOf(focus); if (e.key === 'ArrowRight') jump(ORDER[(j + 1) % N], 1); else if (e.key === 'ArrowLeft') jump(ORDER[(j + N - 1) % N], -1); else if (e.key === 'Enter') enter(focus); };
    addEventListener('keydown', key); addEventListener('resize', layout);
    // rain and passing cars (cars live in world space and leave once off your screen)
    const rc = $('.w-rain', root), rg = rc.getContext('2d'), cars = []; let drops = [], nextCar = 2500, lastL = 0;
    const rain = { size() { rc.width = root.clientWidth; rc.height = root.clientHeight; drops = Array.from({ length: COARSE ? 60 : 130 }, () => ({ x: Math.random() * rc.width, y: Math.random() * rc.height, v: 0.6 + Math.random() * 0.5, l: 10 + Math.random() * 14 })); } };
    const spawnCar = () => { const dir = Math.random() < 0.5 ? 1 : -1, kind = CARS[(Math.random() * CARS.length) | 0], near = dir < 0, el = document.createElement('div'); el.className = 'w-car'; el.innerHTML = `<i class="beam"></i><img src="${sc.cars[kind.k]}" alt=""><i class="tail"></i><i class="refl"></i>`; el.style.top = `${near ? 758 : 736}px`; el.style.setProperty('--sc', near ? 1.08 : 0.9); el.style.setProperty('--fl', dir); $('#wLcar', stage).append(el); cars.push({ el, x: dir > 0 ? cam - 420 : cam + VW + 420, v: (0.32 + Math.random() * 0.2) * dir }); };
    const life = (now) => {
      if (!alive) return; lraf = requestAnimationFrame(life);
      if (d3) { const ms = now - (lastL || now); if (COARSE && !drag && target === null && !vel && ms > 0 && ms < 30) return; lastL = now; if (!document.hidden && !document.querySelector('.ov, .fight3d')) d3.draw(COARSE && ms < 45 && ms > 30 ? 29 : ms); return; }
      const dt = Math.min(50, now - (lastL || now)); lastL = now;
      nextCar -= dt; if (nextCar <= 0 && cars.length < 2) { spawnCar(); nextCar = 5000 + Math.random() * 8000; }
      for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; c.x += c.v * dt; if (c.x < cam - 700 || c.x > cam + VW + 700) { c.el.remove(); cars.splice(i, 1); continue; } c.el.style.transform = `translate3d(${(c.x - cam).toFixed(1)}px,0,0)`; }
      if (xmasOn()) { // snow instead of rain
        rg.clearRect(0, 0, rc.width, rc.height); rg.fillStyle = 'rgba(240,246,255,.85)'; rg.beginPath();
        for (const d of drops) { d.y += d.v * dt * 0.075; d.x += Math.sin(now / 900 + d.l * 3) * 0.35 - 0.12; if (d.y > rc.height) { d.y = -6; d.x = Math.random() * rc.width; } const r = 0.8 + (d.l - 10) * 0.16; rg.moveTo(d.x + r, d.y); rg.arc(d.x, d.y, r, 0, 6.3); } rg.fill(); return;
      }
      rg.clearRect(0, 0, rc.width, rc.height); rg.strokeStyle = 'rgba(190,200,255,.28)'; rg.lineWidth = 1; rg.beginPath();
      for (const d of drops) { d.y += d.v * 16; d.x -= d.v * 3; if (d.y > rc.height) { d.y = -20; d.x = Math.random() * (rc.width + 100); } rg.moveTo(d.x, d.y); rg.lineTo(d.x - d.l * 0.2, d.y + d.l); } rg.stroke();
    };
    if (!S.tours?.street) WD.last = 'arcade'; // first visit: start at the Arcade, the first mode a new player has
    layout(); const from = PLACES.findIndex((p) => p.k === WD.last); cam = centre(from >= 0 ? from : 1) - VW / 2; apply();
    if (!reduce()) lraf = requestAnimationFrame(life);
    setTimeout(() => { if (alive && !document.querySelector('.modal-bg, .ov, .tour')) tourFor('street'); }, 900);
  }

  // =================================================================================================
  // THE BATTLE DOJO
  // =================================================================================================
  const cylG = (g, x0, x1, c0, c1, c2, rim = 'rgba(150,170,255,.55)') => { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, c0); gr.addColorStop(0.42, c1); gr.addColorStop(0.86, c2); gr.addColorStop(0.95, rim); gr.addColorStop(1, c2); return gr; };
  function dummyShadow(g, cx, by, w) { const sh = g.createRadialGradient(cx, by, 4, cx, by, w); sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.save(); g.translate(cx, by); g.scale(1, 0.22); g.translate(-cx, -by); g.beginPath(); g.arc(cx, by, w, 0, 7); g.fill(); g.restore(); }
  function rope(g, x0, x1, y, sag, knot) { g.beginPath(); g.moveTo(x0, y); g.quadraticCurveTo((x0 + x1) / 2, y + sag, x1, y); g.lineWidth = 9; g.strokeStyle = '#5a3a16'; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#8a6228'; g.setLineDash([5, 5]); g.stroke(); g.setLineDash([]); if (knot) { g.fillStyle = '#6a4418'; g.beginPath(); g.ellipse((x0 + x1) / 2 + 4, y + sag / 2 + 2, 9, 7, 0.3, 0, 7); g.fill(); } }
  function strawDummy(g, cx, by) {
    dummyShadow(g, cx, by, 120); g.fillStyle = '#2a1a0c'; g.beginPath(); g.roundRect(cx - 70, by - 16, 140, 16, 4); g.fill(); g.fillStyle = cylG(g, cx - 10, cx + 10, '#8a5a30', '#6a4222', '#2e1a0a'); g.fillRect(cx - 10, by - 470, 20, 456);
    const ay = by - 352; g.beginPath(); g.roundRect(cx - 128, ay - 15, 256, 30, 15); const ag = g.createLinearGradient(0, ay - 15, 0, ay + 15); ag.addColorStop(0, '#f2d78a'); ag.addColorStop(0.6, '#c99c4c'); ag.addColorStop(1, '#7a5622'); g.fillStyle = ag; g.fill(); outline(g, 2.5);
    for (const ex of [cx - 128, cx + 128]) for (let k = -3; k <= 3; k++) { g.strokeStyle = k % 2 ? '#d9b464' : '#a87c36'; g.lineWidth = 2; g.beginPath(); g.moveTo(ex, ay + k * 4); g.lineTo(ex + (ex < cx ? -18 : 18), ay + k * 7); g.stroke(); }
    const top = by - 400, bot = by - 170, body = () => { g.beginPath(); g.moveTo(cx - 46, top); g.bezierCurveTo(cx - 76, top + 70, cx - 70, bot - 40, cx - 52, bot); g.lineTo(cx + 52, bot); g.bezierCurveTo(cx + 70, bot - 40, cx + 76, top + 70, cx + 46, top); g.closePath(); };
    for (let i = -26; i <= 26; i++) { const x = cx + i * 2.1, len = 26 + Math.abs(Math.sin(i * 1.7)) * 22; g.strokeStyle = i % 3 ? '#c49a48' : '#e9c878'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, bot - 4); g.quadraticCurveTo(x + i * 0.4, bot + len * 0.6, x + i * 0.9, bot + len); g.stroke(); }
    body(); g.fillStyle = cylG(g, cx - 72, cx + 72, '#f4dc94', '#cfa452', '#6e4c1c'); g.fill(); g.save(); body(); g.clip();
    for (let i = -36; i <= 36; i++) { const x = cx + i * 2; g.strokeStyle = i % 2 ? 'rgba(255,240,190,.35)' : 'rgba(110,70,20,.35)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x * 0.9 + cx * 0.1, top); g.bezierCurveTo(x * 1.25 - cx * 0.25, top + 90, x * 1.2 - cx * 0.2, bot - 60, x * 1.08 - cx * 0.08, bot); g.stroke(); }
    g.restore(); body(); outline(g, 3); rope(g, cx - 54, cx + 54, top + 34, 10); rope(g, cx - 72, cx + 72, by - 290, 16, true); rope(g, cx - 60, cx + 60, bot - 26, 12);
    const hy = by - 452; g.beginPath(); g.ellipse(cx, hy, 46, 50, 0, 0, 7); const hg = g.createRadialGradient(cx - 16, hy - 18, 6, cx, hy, 54); hg.addColorStop(0, '#e2c592'); hg.addColorStop(0.7, '#b48a52'); hg.addColorStop(1, '#6a4a22'); g.fillStyle = hg; g.fill(); outline(g, 3);
    g.strokeStyle = '#2a1608'; g.lineWidth = 4; g.lineCap = 'round'; for (const ex of [cx - 17, cx + 17]) { g.beginPath(); g.moveTo(ex - 7, hy - 4); g.lineTo(ex + 7, hy + 10); g.moveTo(ex + 7, hy - 4); g.lineTo(ex - 7, hy + 10); g.stroke(); }
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx - 18, hy + 24); g.quadraticCurveTo(cx, hy + 34, cx + 18, hy + 24); g.stroke(); g.lineCap = 'butt';
    g.fillStyle = '#d42a2a'; g.beginPath(); g.moveTo(cx - 46, hy - 24); g.quadraticCurveTo(cx, hy - 34, cx + 46, hy - 24); g.lineTo(cx + 46, hy - 10); g.quadraticCurveTo(cx, hy - 20, cx - 46, hy - 10); g.fill();
    g.fillStyle = '#b81e1e'; g.beginPath(); g.moveTo(cx + 44, hy - 20); g.quadraticCurveTo(cx + 80, hy - 30, cx + 96, hy - 6); g.lineTo(cx + 86, hy - 2); g.quadraticCurveTo(cx + 72, hy - 18, cx + 44, hy - 12); g.fill();
  }
  function woodDummy(g, cx, by) {
    dummyShadow(g, cx, by, 140);
    for (const px of [cx - 118, cx + 118]) { g.fillStyle = cylG(g, px - 9, px + 9, '#6a4222', '#4a2c14', '#1e1008'); g.fillRect(px - 9, by - 520, 18, 520); }
    for (const sy of [by - 470, by - 92]) { g.fillStyle = '#3a2410'; g.fillRect(cx - 134, sy - 9, 268, 18); g.fillStyle = 'rgba(255,190,120,.25)'; g.fillRect(cx - 134, sy - 9, 268, 3); }
    const tx0 = cx - 44, tt = by - 500, tb = by - 76; g.beginPath(); g.roundRect(tx0, tt, 88, tb - tt, [40, 40, 10, 10]); g.fillStyle = cylG(g, tx0, cx + 44, '#e0a066', '#a8683a', '#4a2810'); g.fill();
    g.save(); g.clip(); g.strokeStyle = 'rgba(80,40,12,.35)'; g.lineWidth = 1.5; for (let i = 0; i < 9; i++) { const x = tx0 + 8 + i * 9; g.beginPath(); g.moveTo(x, tt); for (let y = tt; y < tb; y += 20) g.quadraticCurveTo(x + Math.sin(y / 30 + i) * 4, y + 10, x + Math.sin(y / 40 + i * 2) * 3, y + 20); g.stroke(); } g.restore();
    g.beginPath(); g.roundRect(tx0, tt, 88, tb - tt, [40, 40, 10, 10]); outline(g, 3);
    const rod = (x0, y0, x1, y1, w) => { g.save(); g.translate(x0, y0); g.rotate(Math.atan2(y1 - y0, x1 - x0)); g.beginPath(); g.roundRect(0, -w / 2, Math.hypot(x1 - x0, y1 - y0), w, w / 2); const gr = g.createLinearGradient(0, -w / 2, 0, w / 2); gr.addColorStop(0, '#d49058'); gr.addColorStop(0.5, '#9a5c2e'); gr.addColorStop(1, '#4a2810'); g.fillStyle = gr; g.fill(); outline(g, 2.5); g.restore(); };
    rod(cx - 30, by - 392, cx - 122, by - 428, 20); rod(cx + 30, by - 392, cx + 122, by - 428, 20); g.beginPath(); g.ellipse(cx + 6, by - 318, 15, 13, 0, 0, 7); g.fillStyle = '#c7844c'; g.fill(); outline(g, 2.5);
    rod(cx + 20, by - 160, cx + 96, by - 150, 24); rod(cx + 96, by - 150, cx + 108, by - 96, 22);
    g.fillStyle = '#7a4a1e'; g.beginPath(); g.moveTo(tx0 - 2, by - 262); g.quadraticCurveTo(cx, by - 252, cx + 46, by - 262); g.lineTo(cx + 46, by - 244); g.quadraticCurveTo(cx, by - 234, tx0 - 2, by - 244); g.fill(); outline(g, 2);
  }
  function oniDummy(g, cx, by) {
    dummyShadow(g, cx, by, 140); const au = g.createRadialGradient(cx, by - 330, 20, cx, by - 330, 230); au.addColorStop(0, 'rgba(255,40,40,.28)'); au.addColorStop(1, 'rgba(255,40,40,0)'); g.fillStyle = au; g.fillRect(cx - 240, by - 560, 480, 480);
    g.fillStyle = '#1a1010'; g.beginPath(); g.roundRect(cx - 80, by - 24, 160, 24, 6); g.fill(); g.fillStyle = cylG(g, cx - 10, cx + 10, '#3a2a24', '#241814', '#0c0606'); g.fillRect(cx - 10, by - 180, 20, 160);
    const plates = (x, y, w, rows) => { for (let r = 0; r < rows; r++) { const yy = y + r * 15; g.beginPath(); g.roundRect(x, yy, w, 16, 3); const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, '#8a1a20'); gr.addColorStop(1, '#3a0a0e'); g.fillStyle = gr; g.fill(); outline(g, 1.6, 'rgba(0,0,0,.8)'); g.fillStyle = '#e0b050'; for (let k = x + 6; k < x + w - 3; k += 9) g.fillRect(k, yy + 6, 2, 5); } };
    for (let i = 0; i < 4; i++) plates(cx - 86 + i * 43, by - 256 + (i % 3 === 0 ? 6 : 0), 42, 5);
    const dT = by - 430, dB = by - 250, dS = () => { g.beginPath(); g.moveTo(cx - 62, dT); g.quadraticCurveTo(cx, dT - 16, cx + 62, dT); g.bezierCurveTo(cx + 84, dT + 60, cx + 78, dB - 30, cx + 66, dB); g.lineTo(cx - 66, dB); g.bezierCurveTo(cx - 78, dB - 30, cx - 84, dT + 60, cx - 62, dT); g.closePath(); };
    dS(); g.fillStyle = cylG(g, cx - 80, cx + 80, '#d0343c', '#8a141c', '#300508', 'rgba(255,140,160,.5)'); g.fill(); g.save(); dS(); g.clip(); for (let y = dT + 26; y < dB; y += 24) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(cx - 90, y, 180, 4); g.fillStyle = '#e8b848'; for (let x = cx - 74; x < cx + 76; x += 10) g.fillRect(x, y - 9, 2, 8); } g.restore(); dS(); outline(g, 3);
    g.fillStyle = '#0c0a0e'; g.beginPath(); g.moveTo(cx - 70, dB - 6); g.quadraticCurveTo(cx, dB + 4, cx + 70, dB - 6); g.lineTo(cx + 70, dB + 12); g.quadraticCurveTo(cx, dB + 22, cx - 70, dB + 12); g.fill();
    for (const sd of [-1, 1]) { g.save(); g.translate(cx + sd * 74, dT + 8); g.rotate(sd * 0.32); for (let r = 0; r < 5; r++) { g.beginPath(); g.roundRect(sd > 0 ? 0 : -58, r * 17, 58, 18, 3); const gr = g.createLinearGradient(0, r * 17, 0, r * 17 + 18); gr.addColorStop(0, '#a01e26'); gr.addColorStop(1, '#3a0a0e'); g.fillStyle = gr; g.fill(); outline(g, 1.6, '#000'); } g.restore(); }
    const hy = by - 486; for (let r = 0; r < 3; r++) { g.beginPath(); g.ellipse(cx, hy + 40 + r * 12, 74 - r * 4, 22, 0, 0, Math.PI); g.fillStyle = r % 2 ? '#2a2630' : '#1a1820'; g.fill(); }
    g.beginPath(); g.arc(cx, hy + 26, 56, Math.PI, 0); g.closePath(); g.fillStyle = cylG(g, cx - 56, cx + 56, '#5a5664', '#2a2832', '#0e0c12'); g.fill(); outline(g, 3);
    g.fillStyle = '#e8b848'; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(cx + sd * 6, hy - 6); g.bezierCurveTo(cx + sd * 40, hy - 40, cx + sd * 64, hy - 70, cx + sd * 58, hy - 108); g.bezierCurveTo(cx + sd * 50, hy - 70, cx + sd * 30, hy - 44, cx + sd * 4, hy - 20); g.fill(); outline(g, 2); }
    const fy = hy + 66; g.beginPath(); g.moveTo(cx - 46, fy - 30); g.quadraticCurveTo(cx, fy - 40, cx + 46, fy - 30); g.quadraticCurveTo(cx + 52, fy + 20, cx + 26, fy + 48); g.quadraticCurveTo(cx, fy + 58, cx - 26, fy + 48); g.quadraticCurveTo(cx - 52, fy + 20, cx - 46, fy - 30); g.closePath();
    const fg = g.createRadialGradient(cx - 14, fy - 10, 4, cx, fy, 60); fg.addColorStop(0, '#ff5a4a'); fg.addColorStop(0.6, '#c01a1a'); fg.addColorStop(1, '#5a0606'); g.fillStyle = fg; g.fill(); outline(g, 3);
    for (const sd of [-1, 1]) { const ex = cx + sd * 20, gr = g.createRadialGradient(ex, fy - 4, 1, ex, fy - 4, 20); gr.addColorStop(0, 'rgba(255,240,140,1)'); gr.addColorStop(0.35, 'rgba(255,200,60,.8)'); gr.addColorStop(1, 'rgba(255,80,20,0)'); g.fillStyle = gr; g.fillRect(ex - 20, fy - 24, 40, 40); }
    g.fillStyle = '#2a0202'; g.beginPath(); g.moveTo(cx - 26, fy + 20); g.quadraticCurveTo(cx, fy + 12, cx + 26, fy + 20); g.quadraticCurveTo(cx, fy + 40, cx - 26, fy + 20); g.fill();
    g.fillStyle = '#f4ecd8'; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(cx + sd * 18, fy + 18); g.lineTo(cx + sd * 12, fy + 34); g.lineTo(cx + sd * 8, fy + 19); g.fill(); }
    g.strokeStyle = '#f2efe6'; g.lineWidth = 2; for (let k = -6; k <= 6; k++) { g.beginPath(); g.moveTo(cx + k * 3.5, fy + 50); g.quadraticCurveTo(cx + k * 4.5, fy + 66, cx + k * 3 + Math.sin(k) * 4, fy + 84); g.stroke(); }
  }
  function paintDojo(g) {
    const r = mulberry(9);
    g.fillStyle = '#1d130d'; g.fillRect(XL, 0, XW, 590);
    for (let x = Math.floor(XL / 200) * 200; x < XL + XW; x += 200) { g.fillStyle = '#2b1d14'; g.fillRect(x + 14, 40, 172, 520); const pl = g.createLinearGradient(0, 40, 0, 560); pl.addColorStop(0, '#3a2c22'); pl.addColorStop(1, '#2a1e16'); g.fillStyle = pl; g.fillRect(x + 22, 48, 156, 504); }
    for (let x = Math.floor(XL / 200) * 200; x <= XL + XW; x += 200) { g.fillStyle = '#120a06'; g.fillRect(x - 9, 0, 18, 600); }
    g.fillStyle = '#120a06'; g.fillRect(XL, 0, XW, 42); g.fillRect(XL, 560, XW, 30);
    const sx = 1230, sy = 90, sw = 320, sh = 380, mg = g.createLinearGradient(0, sy, 0, sy + sh); mg.addColorStop(0, '#b9c8ff'); mg.addColorStop(1, '#7d8cd8'); g.fillStyle = mg; g.fillRect(sx, sy, sw, sh);
    g.fillStyle = 'rgba(30,40,90,.35)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(sx + 60 + i * 40, sy + 70 + (i % 3) * 30, 26, 8, -0.4, 0, 7); g.fill(); }
    g.fillStyle = '#1a0f08'; for (let x = 0; x <= sw; x += 40) g.fillRect(sx + x - 3, sy, 6, sh); for (let y = 0; y <= sh; y += 48) g.fillRect(sx, sy + y - 3, sw, 6);
    g.save(); g.globalCompositeOperation = 'lighter'; const beam = g.createLinearGradient(sx, sy, sx - 500, 900); beam.addColorStop(0, 'rgba(150,170,255,.22)'); beam.addColorStop(1, 'rgba(150,170,255,0)'); g.fillStyle = beam; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + sw, sy); g.lineTo(sx + sw - 360, 900); g.lineTo(sx - 520, 900); g.fill(); g.restore();
    const kx = 520, ky = 210, kw = 560;
    g.fillStyle = '#0e0805'; g.fillRect(kx - 30, ky - 70, kw + 60, 34); g.fillStyle = '#3a2414'; g.beginPath(); g.moveTo(kx - 60, ky - 36); g.quadraticCurveTo(kx + kw / 2, ky - 80, kx + kw + 60, ky - 36); g.lineTo(kx + kw + 40, ky - 20); g.quadraticCurveTo(kx + kw / 2, ky - 58, kx - 40, ky - 20); g.fill();
    g.fillStyle = '#2a1a0e'; g.fillRect(kx, ky - 20, kw, 190); g.fillStyle = '#1a0f08'; g.fillRect(kx + 16, ky - 6, kw - 32, 162); glow(g, kx + kw / 2, ky + 80, 320, 'rgba(255,180,90,A)', 0.28);
    g.fillStyle = '#4a2e18'; g.fillRect(kx - 20, ky + 168, kw + 40, 16);
    g.strokeStyle = '#d9c08a'; g.lineWidth = 9; g.beginPath(); g.moveTo(kx - 10, ky - 14); g.quadraticCurveTo(kx + kw / 2, ky + 30, kx + kw + 10, ky - 14); g.stroke();
    for (const x of [kx - 30, kx + kw + 30]) { g.fillStyle = '#2a1a0e'; g.fillRect(x - 16, 430, 32, 130); g.fillStyle = '#f0e6cc'; g.fillRect(x - 6, 400, 12, 32); glow(g, x, 392, 60, 'rgba(255,190,100,A)', 0.55); }
    g.fillStyle = '#2a1a0e'; g.fillRect(70, 200, 290, 300); g.fillStyle = '#1a0f08'; g.fillRect(82, 212, 266, 276); g.fillStyle = '#3a2414'; g.fillRect(60, 180, 310, 26); g.fillRect(90, 240, 250, 6); g.fillRect(90, 360, 250, 6);
    g.font = "26px 'Yuji Syuku', serif"; g.fillStyle = '#e8c58e'; g.fillText('挑戦状', 172, 200);
    const fl = g.createLinearGradient(0, 590, 0, H); fl.addColorStop(0, '#5a5126'); fl.addColorStop(1, '#3a331a'); g.fillStyle = fl; g.fillRect(XL, 590, XW, H - 590);
    const vx = 800, vy = 200, t0 = (590 - vy) / (H - vy); g.strokeStyle = 'rgba(20,14,6,.55)'; g.lineWidth = 3; for (let i = -12; i <= 12; i++) { const bx = vx + i * 170; g.beginPath(); g.moveTo(vx + (bx - vx) * t0, 590); g.lineTo(bx, H); g.stroke(); }
    for (const y of [640, 715, 810]) { g.beginPath(); g.moveTo(XL, y); g.lineTo(XL + XW, y); g.stroke(); }
    for (const x of [330, 800, 1270]) { g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x, 800, 160, 34, 0, 0, 7); g.fill(); g.strokeStyle = '#7a1a14'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, 800, 150, 30, 0, 0, 7); g.stroke(); }
    g.save(); g.globalCompositeOperation = 'lighter'; for (const x of [260, 640, 960, 1340]) glow(g, x, 620, 260, 'rgba(255,130,60,A)', 0.09); g.restore(); void r;
    sides(g, (X, d) => {
      // nobori banner
      g.fillStyle = '#120a06'; g.fillRect(X(110) - 4, 70, 8, 520); const [bx, bw] = span(X(114), X(184)); const bn = g.createLinearGradient(bx, 0, bx + bw, 0); bn.addColorStop(0, '#6a0e0a'); bn.addColorStop(0.5, '#a8201a'); bn.addColorStop(1, '#6a0e0a'); g.fillStyle = bn; g.fillRect(bx, 96, bw, 380); g.fillRect(bx - 2, 92, bw + 4, 6);
      g.fillStyle = '#f4e6c8'; g.font = "46px 'Yuji Syuku', serif"; g.textAlign = 'center'; ['武', '道', '魂'].forEach((ch, i) => g.fillText(ch, bx + bw / 2, 170 + i * 100)); g.textAlign = 'left';
      // weapon rack with bokken
      const rx = X(300); g.fillStyle = '#2a1a10'; g.fillRect(rx - 110, 250, 220, 14); g.fillRect(rx - 110, 440, 220, 14); g.fillRect(rx - 114, 230, 12, 300); g.fillRect(rx + 102, 230, 12, 300);
      for (let i = 0; i < 5; i++) { const x = rx - 80 + i * 40; g.strokeStyle = i % 2 ? '#c8a070' : '#a87a48'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, 200); g.lineTo(x + 6, 500); g.stroke(); g.strokeStyle = '#1a1a1a'; g.lineWidth = 11; g.beginPath(); g.moveTo(x + 4, 420); g.lineTo(x + 6, 500); g.stroke(); } g.lineCap = 'butt';
      pLantern(g, X(40), 150, 26, 36, '#ff5a3a', 1, '力');
      // taiko drum
      const tx = X(560); shadowE(g, tx, 812, 120, 18); g.fillStyle = '#2a1a10'; for (const dx of [-80, 80]) { g.fillRect(tx + dx - 6, 650, 12, 160); } g.fillRect(tx - 90, 700, 180, 10);
      const dr = g.createLinearGradient(tx - 90, 0, tx + 90, 0); dr.addColorStop(0, '#4a1a0a'); dr.addColorStop(0.5, '#8a3a14'); dr.addColorStop(1, '#3a1208'); g.fillStyle = dr; g.beginPath(); g.ellipse(tx, 660, 92, 110, 0, 0, 7); g.fill();
      g.fillStyle = '#e8dcc0'; g.beginPath(); g.ellipse(tx, 660, 30, 104, 0, 0, 7); g.fill(); g.fillStyle = '#c41a1a'; g.beginPath(); g.arc(tx, 660, 18, 0, 7); g.fill();
      g.fillStyle = '#d4af37'; for (let a = 0; a < 12; a++) { const yy = 660 + Math.sin(a / 12 * Math.PI * 2) * 100; g.beginPath(); g.arc(tx + Math.cos(a / 12 * Math.PI * 2) * 34, yy, 3, 0, 7); g.fill(); }
      void d;
    });
  }
  function dojo() {
    starterDeck(); const b = btS(), ok = () => b.decks.filter(deckOK), online = cfgOK() && (hosted || EMU) && signedIn();
    const cardOf = (x) => BY_ID.get(x.id);
    const deckSel = () => { const o = ok(); return o.find((d) => d.id === b.sel) || o[0]; };
    const plaques = () => {
      if (!online) return [{ who: signedIn() ? 'Friends' : 'Sign in', what: signedIn() ? 'Challenge one' : 'to battle friends', go: signedIn() ? '#/battle?list=1' : '#/friends' }];
      const inv = duels.in.filter((x) => x.status === 'invite').map((x) => ({ who: x.fromName, what: 'Wants to battle', hot: 1, go: '#/battle?list=1' }));
      const live = duelAll().filter((x) => x.status === 'live').map((x) => ({ who: x.from === me.uid ? x.toName : x.fromName, what: 'In progress', hot: 1, go: `#/battle/duel/${x.id}` }));
      const all = [...inv, ...live].slice(0, 3); if (all.length < 3) all.push({ who: 'Challenge', what: 'a friend', go: '#/battle?list=1' }); return all;
    };
    let R;
    const info = {
      deck: () => { const d = deckSel(); return d ? { t: '🎴 Your deck', p: `${esc(d.name)} · ${fmt(deckPower(d))} power.${ok().length > 1 ? ' Switch to cycle through your decks.' : ''}`, s: `${b.decks.length} deck${b.decks.length === 1 ? '' : 's'}`, c: '#ffb84a', btns: [...(ok().length > 1 ? [{ t: 'Switch', go: () => { const o = ok(), i = o.indexOf(d); b.sel = o[(i + 1) % o.length].id; persist(); drawDeck(); R.select('deck', false); } }] : []), { t: 'Edit decks', go: () => (location.hash = '#/battle/decks') }] } : { t: '🎴 No deck yet', p: 'Pick 5 of your cards. Every battle mode uses it.', s: '', c: '#ffb84a', b: 'New deck' }; },
      record: () => ({ t: '📜 Battle record', p: `${b.w} wins, ${b.l} losses · ${b.bw[2]} Hard bot${b.bw[2] === 1 ? '' : 's'} beaten.`, s: `${Math.max(0, BT_PAID - b.day.paid)} paid wins left today`, b: 'All options', c: '#ffe14d' }),
      friends: () => { const p = plaques(); return { t: '🪧 Challenges', p: p.filter((x) => x.hot).length ? `${p.filter((x) => x.hot).map((x) => esc(x.who)).join(', ')} ${p.filter((x) => x.hot).length > 1 ? 'are' : 'is'} waiting.` : 'Live battles with friends: you each get a short time per move.', s: online ? '' : 'Needs an account', b: 'Open', c: '#ff2e88' }; },
      ...Object.fromEntries(BT_BOTS.map((x, i) => [`bot${i}`, () => ({ t: `${i === 2 ? '👹' : '🥋'} ${x.name} bot`, p: ['A straw sparring dummy. Good for warming up.', 'A wooden dummy that hits back sensibly.', 'An armoured oni dummy. Focuses your weakest card.'][i], s: deckSel() ? `Win: +${x.pay} 欠片${b.day.paid >= BT_PAID ? ' (paid wins used up today)' : ''}` : 'Make a deck first', b: 'Fight', c: ['#3ee08f', '#ffb84a', '#ff3d55'][i], off: !deckSel() })])),
    };
    function drawDeck() {
      const d = deckSel(), el = $('#wDeck', R.stage); if (!el) return;
      el.innerHTML = d ? d.cards.map((x, i) => { const c = cardOf(x); return `<i class="w-dc" style="--i:${i};--tc:${TIER_HEX[c?.t || 0]};background-image:url('${esc(c?.img || '')}')"></i>`; }).join('') : Array.from({ length: 5 }, () => '<i class="w-dc empty"></i>').join('');
      $('#wDname', R.stage).textContent = d ? `${d.name} · ${fmt(deckPower(d))}` : 'No deck yet';
    }
    R = room({
      cls: 'w-dojo', bg: '#07050c', title: 'BATTLE DOJO', sub: '道場 · tap something to look at it, tap again to go', list: '#/battle?list=1', paint: paintDojo, d3: ['dojo', null, { '[data-o=deck]': 8.6, '[data-o=friends]': 8.6, '[data-o=record]': 8.5, '.w-dummy': 4.7 }], first: 'bot1', order: ['friends', 'bot0', 'deck', 'bot1', 'record', 'bot2'], info,
      build(dom) {
        let h = [[300, 130, '戦'], [640, 116, '道'], [960, 116, '場'], [1300, 130, '力']].map(([x, y, t], i) => `<i class="w-lan" style="left:${x - 25}px;top:${y}px;width:50px;height:66px;--cord:90px;animation-delay:${-i * 0.9}s"><span>${t}</span></i>`).join('');
        h += `<div class="w-o" data-o="deck" style="left:540px;top:216px;width:520px;height:170px;--oc:#ffb84a"><div class="w-deck" id="wDeck"></div><span class="w-dname" id="wDname"></span></div>`;
        h += `<div class="w-o w-scroll" data-o="record" style="left:522px;top:434px;width:122px;height:62px;--oc:#ffe14d"><span class="big">${b.w}勝</span><small>${b.w}–${b.l}</small></div>`;
        h += `<div class="w-o" data-o="friends" style="left:70px;top:200px;width:290px;height:300px;--oc:#ff2e88">${plaques().map((f, i) => `<div class="w-ema${f.hot ? ' hot' : ''}" style="left:${18 + (i % 2) * 140}px;top:${52 + Math.floor(i / 2) * 120}px;animation-delay:${-i * 1.3}s"><b>${esc(f.who)}</b>${esc(f.what)}</div>`).join('')}</div>`;
        BT_BOTS.forEach((x, i) => { const top = [292, 396, 246][i]; h += `<div class="w-o w-dummy" data-o="bot${i}" style="left:${[330, 800, 1270][i] - 130}px;top:${top}px;width:260px;height:${890 - top}px;--oc:${['#3ee08f', '#ffb84a', '#ff3d55'][i]}"><canvas data-i="${i}" style="left:-20px;top:${240 - top}px"></canvas><div class="w-plq"><b>${x.name}</b><small>+${x.pay} 欠片</small></div></div>`; });
        dom.innerHTML = h;
        $$('.w-dummy canvas', dom).forEach((c) => { const i = +c.dataset.i, g = cv(c, 300, 600); if (i === 1) { g.translate(150, 560); g.scale(0.78, 0.78); g.translate(-150, -560); } [strawDummy, woodDummy, oniDummy][i](g, 150, 560); });
        R = { stage: dom.parentNode }; drawDeck();
      },
      act(k) {
        if (k === 'deck') { location.hash = '#/battle/deck/new'; return; }
        if (k === 'record') { location.hash = '#/battle?list=1'; return; }
        if (k === 'friends') { const p = plaques().find((x) => x.hot) || plaques()[0]; location.hash = p.go; return; }
        const i = +k[3], el = $(`.w-dummy[data-o="${k}"]`, R.stage); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); if (R3) R3.live.hit[k] = performance.now(); sfx.sample?.('punch', { gain: 0.4 });
        R.enter(k, { glyph: '戦', line: `vs ${BT_BOTS[i].name} bot · ${deckSel().name}`, col: '#ff2e2e', z: 1.9, href: `#/battle/bot/${i}?deck=${b.sel}` });
      },
      life(g, now) {
        g.clearRect(0, 0, W, H);
        for (const x of [490, 1110]) { const f = 0.85 + Math.sin(now / 90 + x) * 0.08 + Math.sin(now / 37 + x) * 0.05; glow(g, x, 392, 34 * f, 'rgba(255,220,150,A)', 0.6); g.fillStyle = '#fff4d0'; g.beginPath(); g.ellipse(x, 386, 4 * f, 9 * f, 0, 0, 7); g.fill(); }
        for (let i = 0; i < (COARSE ? 24 : 48); i++) { const y = (900 - ((now / 60 + i * 97) % 820)), x = 700 + ((i * 131) % 800) + Math.sin(now / 1500 + i) * 6; g.fillStyle = `rgba(200,210,255,${0.2 + 0.3 * Math.abs(Math.sin(now / 900 + i))})`; g.fillRect(x, y, 2, 2); }
      },
    });
    sfx.preload?.(['punch', 'slash']);
  }

  // =================================================================================================
  // THE DRAFT HALL
  // =================================================================================================
  function paintHall(g) {
    const r = mulberry(31), wall = g.createLinearGradient(0, 0, 0, 580); wall.addColorStop(0, '#120c2a'); wall.addColorStop(1, '#1e1440'); g.fillStyle = wall; g.fillRect(XL, 0, XW, 580);
    for (const px of [70, 520, 1080, 1530]) { const pg = g.createLinearGradient(px - 22, 0, px + 22, 0); pg.addColorStop(0, '#6a4a14'); pg.addColorStop(0.4, '#f4d070'); pg.addColorStop(0.6, '#c9962e'); pg.addColorStop(1, '#4a320c'); g.fillStyle = pg; g.fillRect(px - 20, 60, 40, 520); g.save(); g.translate(px, 64); for (let a = -80; a <= 80; a += 16) { g.save(); g.rotate(a * Math.PI / 180); g.fillStyle = a % 32 ? 'rgba(232,184,72,.55)' : 'rgba(255,225,140,.8)'; g.beginPath(); g.moveTo(-4, 0); g.lineTo(4, 0); g.lineTo(2, -70); g.lineTo(-2, -70); g.fill(); g.restore(); } g.restore(); }
    g.fillStyle = '#0c0820'; g.fillRect(XL, 0, XW, 30); const cr = g.createLinearGradient(0, 30, 0, 58); cr.addColorStop(0, '#c9962e'); cr.addColorStop(1, '#5a3a0c'); g.fillStyle = cr; g.fillRect(XL, 30, XW, 26);
    const ax = 800, aw = 380, atop = 96, abot = 470, arch = () => { g.beginPath(); g.moveTo(ax - aw / 2, abot); g.lineTo(ax - aw / 2, atop + aw / 2); g.arc(ax, atop + aw / 2, aw / 2, Math.PI, 0); g.lineTo(ax + aw / 2, abot); g.closePath(); };
    arch(); const sk = g.createLinearGradient(0, atop, 0, abot); sk.addColorStop(0, '#0a0c34'); sk.addColorStop(0.7, '#3a2470'); sk.addColorStop(1, '#6a3a80'); g.fillStyle = sk; g.fill(); g.save(); arch(); g.clip();
    for (let i = 0; i < 80; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; g.fillRect(ax - aw / 2 + r() * aw, atop + r() * 200, 1.5, 1.5); }
    glow(g, ax + 90, 200, 120, 'rgba(220,215,255,A)', 0.3); g.fillStyle = '#f2eeff'; g.beginPath(); g.arc(ax + 90, 200, 34, 0, 7); g.fill();
    for (let x = ax - aw / 2; x < ax + aw / 2; x += 18 + r() * 22) { const bw = 16 + r() * 30, bh = 60 + r() * 140; g.fillStyle = '#1a1640'; g.fillRect(x, abot - bh, bw, bh); for (let y = abot - bh + 6; y < abot - 4; y += 9) for (let xx = x + 3; xx < x + bw - 3; xx += 6) if (r() < 0.3) { g.fillStyle = r() < 0.7 ? 'rgba(255,210,140,.8)' : 'rgba(140,230,255,.8)'; g.fillRect(xx, y, 3, 4); } }
    g.restore(); const mul = g.createLinearGradient(0, atop, 0, abot); mul.addColorStop(0, '#f4d070'); mul.addColorStop(1, '#8a5a14'); g.strokeStyle = mul; g.lineWidth = 7; arch(); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(ax - aw / 2, atop + aw / 2); g.lineTo(ax + aw / 2, atop + aw / 2); g.stroke(); g.beginPath(); g.arc(ax, atop + aw / 2, 60, Math.PI, 0); g.stroke(); for (const dx of [-95, 95]) { g.beginPath(); g.moveTo(ax + dx, abot); g.lineTo(ax + dx, atop + aw / 2); g.stroke(); }
    g.fillStyle = '#2a1a4a'; g.fillRect(ax - aw / 2 - 20, abot, aw + 40, 18);
    for (const sd of [-1, 1]) { const cx0 = ax + sd * (aw / 2 + 20), cg = g.createLinearGradient(cx0 - 60, 0, cx0 + 60, 0); cg.addColorStop(0, '#3a0a24'); cg.addColorStop(0.5, '#8a1a4a'); cg.addColorStop(1, '#3a0a24'); g.fillStyle = cg; g.beginPath(); g.moveTo(cx0 - sd * 10, 70); g.lineTo(cx0 + sd * 70, 70); g.quadraticCurveTo(cx0 + sd * 40, 300, cx0 + sd * 60, 560); g.lineTo(cx0 + sd * 10, 560); g.quadraticCurveTo(cx0 - sd * 30, 300, cx0 - sd * 10, 70); g.fill(); }
    const dx = 1260, dw = 170, dt = 250; g.fillStyle = '#0c0818'; g.fillRect(dx - 14, dt - 14, dw + 28, 580 - dt + 14); g.fillStyle = '#c9962e'; g.fillRect(dx - 14, dt - 14, dw + 28, 6);
    const dg = g.createLinearGradient(0, dt, 0, 580); dg.addColorStop(0, '#ffe9b0'); dg.addColorStop(1, '#ffb84a'); g.fillStyle = dg; g.fillRect(dx, dt, dw, 580 - dt); g.fillStyle = '#ffe14d'; g.fillRect(dx, dt, dw, 90); g.fillStyle = '#7a4a00'; g.font = "40px 'Yuji Syuku', serif"; g.fillText('今', dx + 44, dt + 62); g.fillText('日', dx + 92, dt + 62); glow(g, dx + dw / 2, 500, 180, 'rgba(255,200,100,A)', 0.3);
    const vx = 800, vy = 250, xAt = (bx, y) => vx + (bx - vx) * (y - vy) / (H - vy), rows = [580, 604, 634, 672, 720, 782, 860, 960];
    for (let j = 0; j < rows.length - 1; j++) for (let i = -44; i < 44; i++) { const b0 = vx + i * 120, b1 = b0 + 120, y0 = rows[j], y1 = rows[j + 1]; g.beginPath(); g.moveTo(xAt(b0, y0), y0); g.lineTo(xAt(b1, y0), y0); g.lineTo(xAt(b1, y1), y1); g.lineTo(xAt(b0, y1), y1); g.closePath(); g.fillStyle = (i + j) % 2 ? '#1a1430' : '#3a3058'; g.fill(); }
    g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 800, 640, 420, 'rgba(255,200,120,A)', 0.12); g.restore();
    const cp = g.createLinearGradient(0, 700, 0, H); cp.addColorStop(0, '#7a0a24'); cp.addColorStop(1, '#a8143a'); g.fillStyle = cp; g.beginPath(); g.moveTo(xAt(740, 700), 700); g.lineTo(xAt(860, 700), 700); g.lineTo(xAt(980, H), H); g.lineTo(xAt(620, H), H); g.fill();
    g.fillStyle = '#0c0820'; g.fillRect(XL, 572, XW, 12);
    const table = (cx, cy, rx, ry, felt) => { g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(cx, cy + ry + 60, rx * 0.8, ry * 0.5, 0, 0, 7); g.fill(); g.fillStyle = '#8a5a14'; g.fillRect(cx - 16, cy, 32, ry + 56); g.fillStyle = '#2a1a06'; g.beginPath(); g.ellipse(cx, cy + 10, rx, ry, 0, 0, 7); g.fill(); const rim = g.createLinearGradient(cx - rx, 0, cx + rx, 0); rim.addColorStop(0, '#8a5a14'); rim.addColorStop(0.35, '#f4d070'); rim.addColorStop(1, '#6a420e'); g.fillStyle = rim; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.fill(); g.fillStyle = felt; g.beginPath(); g.ellipse(cx, cy, rx - 12, ry - 6, 0, 0, 7); g.fill(); };
    table(800, 700, 230, 52, '#1a5a3a'); table(250, 790, 150, 34, '#3a1a5a'); table(1350, 790, 150, 34, '#3a1a5a');
    sides(g, (X) => {
      for (const k of [230, 640]) { const px = X(k), pg = g.createLinearGradient(px - 22, 0, px + 22, 0); pg.addColorStop(0, '#6a4a14'); pg.addColorStop(0.4, '#f4d070'); pg.addColorStop(0.6, '#c9962e'); pg.addColorStop(1, '#4a320c'); g.fillStyle = pg; g.fillRect(px - 20, 56, 40, 524); g.fillStyle = '#c9962e'; g.fillRect(px - 30, 56, 60, 12); g.fillRect(px - 30, 566, 60, 14); }
      for (const k of [420]) { const cx = X(k); g.save(); g.globalCompositeOperation = 'lighter'; glow(g, cx, 260, 160, 'rgba(255,200,120,A)', 0.2); g.restore(); g.fillStyle = '#e8b848'; g.beginPath(); g.moveTo(cx - 22, 270); g.lineTo(cx + 22, 270); g.lineTo(cx + 12, 300); g.lineTo(cx - 12, 300); g.fill(); g.fillStyle = '#fff4d0'; g.beginPath(); g.arc(cx, 262, 10, 0, 7); g.fill();
        const cg = g.createLinearGradient(cx - 120, 0, cx + 120, 0); cg.addColorStop(0, '#3a0a24'); cg.addColorStop(0.5, '#7a1a42'); cg.addColorStop(1, '#3a0a24'); g.fillStyle = cg; g.beginPath(); g.moveTo(cx - 150, 70); g.quadraticCurveTo(cx, 150, cx + 150, 70); g.lineTo(cx + 150, 90); g.quadraticCurveTo(cx, 180, cx - 150, 90); g.fill(); }
      table(X(330), 790, 150, 34, '#3a1a5a'); pPlant(g, X(560), 690, 1.5, '#c9962e'); pPlant(g, X(130), 620, 1.1, '#c9962e');
    });
    g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 800, 40, 300, 'rgba(255,210,140,A)', 0.25); g.restore(); g.fillStyle = '#e8b848'; g.beginPath(); g.ellipse(800, 44, 120, 14, 0, 0, 7); g.fill();
    for (let i = -5; i <= 5; i++) { const x = 800 + i * 22, y = 58 + (5 - Math.abs(i)) * 4; g.fillStyle = '#fff8e0'; g.beginPath(); g.moveTo(x, y + 12); g.lineTo(x - 4, y + 4); g.lineTo(x, y); g.lineTo(x + 4, y + 4); g.fill(); glow(g, x, y + 6, 14, 'rgba(255,240,200,A)', 0.6); }
  }
  function paintStand(g, cx, cy) {
    g.strokeStyle = '#3a240a'; g.lineWidth = 12; g.lineCap = 'round'; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(cx + sd * 66, cy + 104); g.lineTo(cx + sd * 10, cy); g.stroke(); } g.strokeStyle = '#e8b848'; g.lineWidth = 6; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(cx + sd * 66, cy + 104); g.lineTo(cx + sd * 10, cy); g.stroke(); }
    g.lineCap = 'butt'; g.fillStyle = '#2a1a06'; g.beginPath(); g.roundRect(cx - 90, cy + 98, 180, 16, 5); g.fill();
    g.fillStyle = '#5a1020'; g.beginPath(); g.moveTo(cx + 40, cy + 40); g.lineTo(cx + 100, cy + 82); g.lineTo(cx + 92, cy + 92); g.lineTo(cx + 34, cy + 52); g.fill(); g.fillStyle = '#e8b848'; g.beginPath(); g.ellipse(cx + 112, cy + 96, 26, 8, 0, 0, 7); g.fill();
  }
  function paintDrum(g, c) {
    const r = 86, oct = (rr) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; g[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * rr, c + Math.sin(a) * rr); } g.closePath(); };
    oct(r + 10); g.fillStyle = '#3a1a06'; g.fill(); oct(r); const fg = g.createRadialGradient(c - 30, c - 30, 10, c, c, r * 1.2); fg.addColorStop(0, '#ff4a5a'); fg.addColorStop(0.6, '#c01a2a'); fg.addColorStop(1, '#5a0610'); g.fillStyle = fg; g.fill(); outline(g, 3);
    for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; g.strokeStyle = 'rgba(232,184,72,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); g.stroke(); }
    g.fillStyle = '#f4d070'; g.beginPath(); g.arc(c, c, 26, 0, 7); g.fill(); g.fillStyle = '#8a1020'; g.font = "30px 'Yuji Syuku', serif"; g.textAlign = 'center'; g.fillText('福', c, c + 11); g.textAlign = 'left';
    g.strokeStyle = '#e8b848'; g.lineWidth = 6; g.beginPath(); g.moveTo(c, c); g.lineTo(c + 60, c - 70); g.stroke(); g.fillStyle = '#5a3a0c'; g.beginPath(); g.roundRect(c + 52, c - 92, 18, 32, 8); g.fill();
  }
  function flaps(row, text, gold) {
    const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', t = text.toUpperCase().slice(0, 9).padEnd(9);
    row.innerHTML = [...t].map(() => `<span class="w-flap${gold ? ' gold' : ''}"></span>`).join('');
    [...t].forEach((ch, i) => { const el = row.children[i]; let n = reduce() ? 0 : 6 + i * 2 + ((Math.random() * 4) | 0); const step = () => { if (!el.isConnected) return; if (n-- <= 0) { el.textContent = ch.trim(); return; } el.textContent = CH[(Math.random() * CH.length) | 0]; setTimeout(step, 60); }; setTimeout(step, 250); });
  }
  function hall() {
    const d = drS(), online = cfgOK() && (hosted || EMU) && signedIn(), tier = tierOfElo(d.elo);
    const tables = () => {
      if (!online) return [{ who: signedIn() ? 'Friends' : 'Sign in', what: signedIn() ? 'Challenge one' : 'to draft friends', go: signedIn() ? '#/draft?list=1' : '#/friends' }];
      const inc = bat.in.filter((x) => x.status === 'open').map((x) => ({ who: x.fromName, what: 'Your turn to draft', hot: 1, go: `#/draft/answer/${x.id}` }));
      const wait = bat.out.filter((x) => x.status === 'open').map((x) => ({ who: x.toName, what: 'Waiting for them', go: '#/draft?list=1' }));
      const all = [...inc, ...wait].slice(0, 2); if (all.length < 2) all.push({ who: 'Challenge', what: 'a friend', go: '#/draft?list=1' }); return all;
    };
    let R;
    const tb = tables(), info = {
      bot: () => ({ t: '🎲 Draft vs a bot', p: 'Roll characters into eight categories, one reroll. Highest total wins.', s: `${Math.max(0, DR_PAID - d.day.paid)} paid wins left today`, c: '#b66bff', btns: BOTS.slice(0, 3).map((x, i) => ({ t: `${x.name} +${x.pay}`, go: () => crank(i) })) }),
      season: () => ({ t: `${tier[2]} Draft rating`, p: `${tier[1]} · ${d.elo}. Ranks reset each month and pay out by tier.`, s: `Season ends in ${seasonLeft()}`, b: 'Ladder', c: '#e8b848' }),
      daily: () => ({ t: '📅 Daily Draft', p: 'Same rolls for everyone today. One try.', s: dailyDone() ? `Done today: ${d.daily.score}` : 'Open now · not played yet', b: 'Go in', c: '#ffe14d' }),
      ...Object.fromEntries(tb.map((x, i) => [`f${i}`, () => ({ t: `🃏 ${x.who === 'Challenge' || x.who === 'Sign in' || x.who === 'Friends' ? 'Friend drafts' : 'vs ' + esc(x.who)}`, p: x.hot ? 'They’ve drafted; same rolls for you now.' : x.what, s: x.hot ? 'Needs you' : '', b: x.hot ? 'Play' : 'Open', c: x.hot ? '#ff2e55' : '#22e4ff' })])),
    };
    function crank(lv) {
      const gp = $('.w-gara', R.stage); if (gp.classList.contains('spin')) return; gp.classList.add('spin'); sfx.sample?.('flip', { gain: 0.4, rate: 0.7 }); if (R3) { const t0 = performance.now(), turn = (t) => { const q = Math.min(1, (t - t0) / 1300); R3.live.crank = (q < 0.5 ? 2 * q * q : 1 - (-2 * q + 2) ** 2 / 2) * Math.PI * 4; if (q < 1) requestAnimationFrame(turn); }; requestAnimationFrame(turn); }
      const col = ['#ffd84d', '#ff3d6e', '#b66bff', '#22e4ff', '#3ee08f'][(Math.random() * 5) | 0], ball = document.createElement('i'); ball.className = 'w-ball'; ball.style.setProperty('--bc', col); gp.append(ball);
      ball.animate([{ left: '190px', top: '150px', opacity: 0 }, { left: '196px', top: '156px', opacity: 1, offset: 0.55 }, { left: '250px', top: '196px', offset: 0.78 }, { left: '258px', top: '205px', offset: 0.88 }, { left: '259px', top: '204px' }], { duration: reduce() ? 1 : 1500, easing: 'ease-in', fill: 'forwards' });
      setTimeout(() => R.enter('bot', { glyph: '籤', line: `Draft vs ${BOTS[lv].name} bot · rolling…`, col, z: 2, href: `#/draft/bot/${lv}` }), reduce() ? 0 : 1500);
    }
    R = room({
      cls: 'w-hall', bg: '#06050e', title: 'DRAFT HALL', sub: '籤 · tap something to look at it, tap again to go', list: '#/draft?list=1', paint: paintHall, d3: ['hall', null, { '[data-o=season]': 8.7, '[data-o=daily]': 8.5, '.w-gara': 4.4, '[data-o^=f]': 4.3 }], first: 'bot', order: ['f0', 'season', 'bot', 'daily', 'f1'].filter((k) => info[k]), info,
      build(dom) {
        let h = `<div class="w-o w-gara on" data-o="bot" style="left:640px;top:440px;width:320px;height:280px;--oc:#b66bff"><canvas class="stand" style="left:0;top:0"></canvas><canvas class="drum" style="left:60px;top:22px"></canvas><div class="w-gplq"><b>BOT DRAFT</b><small>${Math.max(0, DR_PAID - d.day.paid)} paid wins left</small></div></div>`;
        h += `<span class="w-neon w-flick" style="left:640px;top:58px;--nc:#b66bff;font-size:46px">DRAFT 🎲</span><div class="w-bulbs" style="left:600px;width:400px;top:116px">${Array.from({ length: 22 }, (_, i) => `<i style="--k:${i % 3}"></i>`).join('')}</div>`;
        h += `<div class="w-o w-flapb" data-o="season" style="left:150px;top:170px;--oc:#e8b848"><div class="lbl">DRAFT RATING</div><div class="w-flaps" id="wR1"></div><div class="w-flaps" id="wR2"></div><div class="lbl">ENDS IN ${esc(seasonLeft().toUpperCase())}</div></div>`;
        h += `<div class="w-o${dailyDone() ? ' done' : ''}" data-o="daily" style="left:1246px;top:236px;width:198px;height:344px;--oc:#ffe14d"><span class="w-neon v" style="left:-56px;top:20px;--nc:#ffe14d;font-size:30px">今日</span><span class="w-neon" style="left:30px;top:-62px;--nc:#ffe14d;font-size:30px">DAILY</span><div class="w-closed"><span>${d.daily.score || ''} · また明日</span></div></div>`;
        tb.forEach((x, i) => { h += `<div class="w-o" data-o="f${i}" style="left:${[250, 1350][i] - 120}px;top:640px;width:240px;height:220px;--oc:${x.hot ? '#ff2e55' : '#22e4ff'}"><div class="w-tent${x.hot ? ' hot' : ''}"><b>${x.who === 'Challenge' || x.who === 'Sign in' || x.who === 'Friends' ? esc(x.who) : 'vs ' + esc(x.who)}</b>${esc(x.what)}</div></div>`; });
        dom.innerHTML = h; paintStand(cv($('.w-gara .stand', dom), 320, 280), 160, 122); paintDrum(cv($('.w-gara .drum', dom), 200, 200), 100);
        flaps($('#wR1', dom), tier[1], true); flaps($('#wR2', dom), `${d.elo}`);
      },
      act(k) {
        if (k === 'season') location.hash = '#/draft?list=1';
        else if (k === 'daily') R.enter('daily', { line: 'Daily Draft', col: '#ffe14d', href: '#/draft/kiosk' });
        else if (k[0] === 'f') location.hash = tb[+k[1]].go;
      },
      life(g, now) { g.clearRect(0, 0, W, H); for (let i = -5; i <= 5; i++) { const tw = Math.max(0, Math.sin(now / 400 + i * 1.7)) ** 8; if (tw > 0.05) glow(g, 800 + i * 22, 64 + (5 - Math.abs(i)) * 4, 18, 'rgba(255,255,255,A)', tw * 0.8); } },
    });
  }

  // =================================================================================================
  // THE ARCADE
  // =================================================================================================
  function paintArcade(g) {
    const r = mulberry(5); g.fillStyle = '#0a0614'; g.fillRect(XL, 0, XW, 660);
    for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.4})`; g.fillRect((XL + r() * XW), 130 + r() * 480, 1.5, 1.5); }
    for (const [y, c] of [[138, '255,46,136'], [150, '34,228,255']]) { g.fillStyle = `rgba(${c},.9)`; g.fillRect(XL, y, XW, 4); }
    g.fillStyle = '#05030a'; g.fillRect(XL, 0, XW, 60); g.fillStyle = '#0e0a2a'; g.fillRect(XL, 660, XW, H - 660);
    for (let i = 0; i < 160; i++) { const x = (XL + r() * XW), y = 668 + r() * 230, c = ['#ff2e88', '#22e4ff', '#ffe14d', '#3ee08f', '#b66bff'][(r() * 5) | 0], k = r(); g.globalAlpha = 0.55; g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 3; if (k < 0.3) { g.beginPath(); g.arc(x, y, 6 + r() * 8, 0, 7); g.stroke(); } else if (k < 0.55) { g.beginPath(); g.moveTo(x, y); for (let j = 1; j < 5; j++) g.lineTo(x + j * 8, y + (j % 2 ? -7 : 7)); g.stroke(); } else if (k < 0.75) { g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + 7, y + 6); g.lineTo(x - 7, y + 6); g.closePath(); g.fill(); } else { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } }
    g.globalAlpha = 1;
    ARCK.forEach((k, i) => {
      const cx = ARCX[i], col = GCOL[k], x0 = cx - 110, w = 220, top = 150, base = 690;
      g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.ellipse(cx, base + 4, 130, 16, 0, 0, 7); g.fill();
      const body = g.createLinearGradient(x0, 0, x0 + w, 0); body.addColorStop(0, '#1e1430'); body.addColorStop(0.5, '#2a1c40'); body.addColorStop(1, '#150e22'); g.fillStyle = body;
      g.beginPath(); g.moveTo(x0, top); g.lineTo(x0 + w, top); g.lineTo(x0 + w, top + 300); g.lineTo(x0 + w + 12, top + 320); g.lineTo(x0 + w + 12, top + 380); g.lineTo(x0 + w, top + 392); g.lineTo(x0 + w, base); g.lineTo(x0, base); g.lineTo(x0, top + 392); g.lineTo(x0 - 12, top + 380); g.lineTo(x0 - 12, top + 320); g.lineTo(x0, top + 300); g.closePath(); g.fill(); outline(g, 3, '#000');
      g.fillStyle = col; g.globalAlpha = 0.7; g.fillRect(x0 - 8, top + 120, 6, base - top - 160); g.fillRect(x0 + w + 2, top + 120, 6, base - top - 160); g.globalAlpha = 1;
      g.fillStyle = '#05030a'; g.fillRect(x0 + 6, top + 6, w - 12, 70); glow(g, cx, top + 40, 150, rgbA(col), 0.22);
      g.fillStyle = '#0a0612'; g.beginPath(); g.roundRect(x0 + 14, top + 88, w - 28, 156, 12); g.fill();
      const cp = g.createLinearGradient(0, top + 318, 0, top + 382); cp.addColorStop(0, '#3a2a54'); cp.addColorStop(1, '#1a1228'); g.fillStyle = cp; g.fillRect(x0 - 10, top + 320, w + 20, 62);
      g.strokeStyle = '#d8d8e0'; g.lineWidth = 5; g.beginPath(); g.moveTo(x0 + 52, top + 352); g.lineTo(x0 + 48, top + 326); g.stroke(); g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(x0 + 48, top + 324, 10, 0, 7); g.fill();
      [[110, '#22e4ff'], [140, '#ffe14d'], [170, '#3ee08f'], [125, '#ff2e88', 16], [155, '#b66bff', 16]].forEach(([bx, bc, dy = 0]) => { g.fillStyle = bc; g.beginPath(); g.ellipse(x0 + bx, top + 341 + dy, 10, 6, 0, 0, 7); g.fill(); });
      g.fillStyle = '#0e0818'; g.beginPath(); g.roundRect(cx - 50, top + 420, 100, 96, 6); g.fill();
      g.save(); g.globalCompositeOperation = 'lighter'; glow(g, cx, base + 40, 170, rgbA(col), 0.16); g.restore();
    });
    sides(g, (X, d) => {
      // a dim spare cabinet with an attract screen
      const cx = X(470), x0 = cx - 90, top = 210, base = 690; shadowE(g, cx, base + 4, 110, 14);
      const body = g.createLinearGradient(x0, 0, x0 + 180, 0); body.addColorStop(0, '#1a1228'); body.addColorStop(0.5, '#241838'); body.addColorStop(1, '#120c1e'); g.fillStyle = body; g.fillRect(x0, top, 180, base - top);
      g.fillStyle = '#05030a'; g.fillRect(x0 + 6, top + 6, 168, 54); g.fillStyle = '#ff8a3d'; g.font = "400 22px 'Bungee', 'Arial Black', sans-serif"; g.textAlign = 'center'; g.fillText('BONUS', cx, top + 42);
      g.fillStyle = '#0a0612'; g.beginPath(); g.roundRect(x0 + 14, top + 72, 152, 120, 10); g.fill(); glow(g, cx, top + 132, 90, 'rgba(255,138,61,A)', 0.3);
      g.fillStyle = '#ff8a3d'; for (let i = 0; i < 5; i++) g.fillRect(cx - 50 + i * 22, top + 150 - (i % 3) * 18, 14, 14);
      g.fillStyle = '#2a1e40'; g.fillRect(x0 - 8, top + 250, 196, 50); g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(x0 + 40, top + 266, 9, 0, 7); g.fill(); g.fillStyle = '#22e4ff'; g.beginPath(); g.ellipse(x0 + 110, top + 276, 9, 6, 0, 0, 7); g.fill(); g.fillStyle = '#ffe14d'; g.beginPath(); g.ellipse(x0 + 138, top + 276, 9, 6, 0, 0, 7); g.fill();
      // claw machine
      const mx = X(200), mt = 260; shadowE(g, mx, 694, 120, 14); g.fillStyle = '#ff2e88'; g.fillRect(mx - 100, mt, 200, 40); g.fillStyle = '#fff'; g.font = "400 22px 'Bungee', 'Arial Black', sans-serif"; g.fillText('CLAW', mx, mt + 30); g.textAlign = 'left';
      g.fillStyle = 'rgba(140,220,255,.12)'; g.fillRect(mx - 96, mt + 40, 192, 220); g.strokeStyle = '#ff2e88'; g.lineWidth = 6; g.strokeRect(mx - 98, mt + 40, 196, 222);
      for (let i = 0; i < 14; i++) { const px = mx - 80 + (i * 37) % 160, py = mt + 236 - Math.floor(i / 5) * 26; g.fillStyle = ['#ffe14d', '#22e4ff', '#3ee08f', '#b66bff', '#ff8a3d'][i % 5]; g.beginPath(); g.arc(px, py, 14, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(px - 5, py - 3, 3, 3); g.fillRect(px + 2, py - 3, 3, 3); }
      g.strokeStyle = '#c8c8d8'; g.lineWidth = 3; g.beginPath(); g.moveTo(mx + 20, mt + 40); g.lineTo(mx + 20, mt + 120); g.moveTo(mx + 8, mt + 140); g.lineTo(mx + 20, mt + 120); g.lineTo(mx + 32, mt + 140); g.stroke();
      g.fillStyle = '#2a1238'; g.fillRect(mx - 100, mt + 262, 200, 170); g.fillStyle = '#0a0612'; g.fillRect(mx + 30, mt + 300, 50, 50); g.fillStyle = '#ff2e88'; g.fillRect(mx - 100, mt + 262, 200, 6);
      g.save(); g.globalCompositeOperation = 'lighter'; glow(g, mx, mt + 150, 200, 'rgba(255,46,136,A)', 0.16); g.restore();
      void d;
    });
  }
  const ARCK = ['guess', 'hilo', 'memory', 'mines', 'clicker'], ARCX = [200, 500, 800, 1100, 1400];
  function arcadeRoom() {
    const a = arc(), hi = { guess: a.best.guess !== undefined ? `HI ${a.best.guess}/10` : 'NEW', hilo: a.best.hilo !== undefined ? `HI ${a.best.hilo}` : 'NEW', memory: a.best.memory !== undefined ? `HI ${a.best.memory} MOVES` : 'NEW', mines: a.best.minesH ? 'HARD ✓' : 'NEW', clicker: `${fmt(Math.floor(a.clk?.sp || 0))} SPARKS` };
    const short = { guess: 'GUESS<br>WHO?', hilo: 'HIGHER<br>LOWER', memory: 'MEMORY<br>MATCH', mines: 'MINE<br>SWEEPER', clicker: 'SHARD<br>CLICKER' }, scr = [];
    const left = Math.max(0, arcCap() - a.earned);
    let R; R = room({
      cls: 'w-arc', bg: '#07040f', title: 'ARCADE', sub: 'ゲーセン · tap a cabinet to look, tap again to play', list: '#/arcade?list=1', paint: paintArcade, d3: ['arcade', { cols: ARCK.map((k) => GCOL[k]) }, { '.w-cab': 6.8, '.w-ticker': 8.4 }], first: 'guess', order: ARCK,
      info: Object.fromEntries(ARCK.map((k) => [k, () => ({ t: `${GAMES[k].icon} ${GAMES[k].name}`, p: GAMES[k].desc, s: `Pays ${GAMES[k].pays} · ${fmt(left)} 欠片 left at full rate`, b: 'Play', c: GCOL[k] })])),
      build(dom) {
        let h = `<div class="w-ticker"><span>TODAY'S ARCADE POOL ★ ${fmt(left)} / ${fmt(arcCap())} 欠片 LEFT AT FULL RATE ★ LIFETIME ${fmt(a.total || 0)} 欠片 ★ INSERT COIN ★</span></div><span class="w-neon w-flick" style="left:640px;top:-6px;--nc:#ff2e88;font-size:46px">ARCADE</span>`;
        ARCK.forEach((k, i) => { h += `<div class="w-o w-cab" data-o="${k}" style="left:${ARCX[i] - 110}px;top:150px;width:220px;height:540px;--oc:${GCOL[k]};--gc:${GCOL[k]}"><div class="mq">${short[k]}</div><div class="scr"><canvas></canvas></div><span class="hi">${hi[k]}</span><div class="coin"><i></i><i></i></div></div>`; });
        dom.innerHTML = h; $$('.scr canvas', dom).forEach((c) => scr.push(cv(c, 170, 132)));
      },
      act(k) { const el = $(`.w-cab[data-o="${k}"]`, R.stage); el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); sfx.coin?.(); R.enter(k, { glyph: '▶', line: `INSERT COIN · ${GAMES[k].name}`, col: GCOL[k], z: 2, href: `#/arcade/${k}` }); },
      life(_g, now) {
        const t = now / 1000;
        scr.forEach((g, i) => {
          const c = GCOL[ARCK[i]]; g.fillStyle = '#05040c'; g.fillRect(0, 0, 170, 132); g.textAlign = 'center';
          if (i === 0) { const p = (t % 4) / 4; g.save(); g.filter = `blur(${(1 - p) * 8}px)`; g.fillStyle = '#ffcfae'; g.beginPath(); g.arc(85, 58, 30, 0, 7); g.fill(); g.fillStyle = '#2a1a3a'; g.beginPath(); g.arc(85, 46, 32, Math.PI, 0); g.fill(); g.restore(); g.fillStyle = c; g.font = "15px 'Dela Gothic One'"; if ((t * 2 | 0) % 2) g.fillText('WHO IS IT?', 85, 118); g.fillRect(20, 102, 130 * (1 - p), 4); }
          else if (i === 1) { const x = 30 + Math.abs(Math.sin(t * 1.3)) * 60, y = 30 + Math.abs(Math.cos(t * 1.1)) * 60; g.fillStyle = '#22e4ff'; g.fillRect(40, 110 - x, 30, x); g.fillStyle = c; g.fillRect(100, 110 - y, 30, y); g.fillStyle = '#fff'; g.font = "18px 'Dela Gothic One'"; g.fillText(x > y ? '▲' : '▼', 85, 60); }
          else if (i === 2) { for (let k = 0; k < 12; k++) { const x = 14 + (k % 4) * 37, y = 10 + Math.floor(k / 4) * 38, up = Math.sin(t * 2 + k * 1.7) > 0.4, sx = Math.abs(Math.cos(t * 2 + k * 1.7)); g.fillStyle = up ? ['#22e4ff', '#ff2e88', '#ffe14d', '#3ee08f', '#b66bff', '#ff8a3d'][k % 6] : '#2a2440'; g.fillRect(x + 15 * (1 - sx), y, 30 * sx, 32); } }
          else if (i === 3) { const p = (t % 5) / 5; for (let y = 0; y < 7; y++) for (let x = 0; x < 9; x++) { const dd = Math.max(Math.abs(x - 4), Math.abs(y - 3)); g.fillStyle = dd < p * 9 ? '#0c2a1c' : '#2b6447'; g.fillRect(6 + x * 18, 4 + y * 18, 16, 16); } if (p > 0.9) { g.fillStyle = `rgba(255,80,40,${(p - 0.9) * 8})`; g.fillRect(0, 0, 170, 132); } }
          else { const pu = 1 + Math.sin(t * 6) * 0.06; g.save(); g.translate(85, 62); g.scale(pu, pu); g.fillStyle = c; g.beginPath(); g.moveTo(0, -38); g.lineTo(28, -6); g.lineTo(0, 38); g.lineTo(-28, -6); g.closePath(); g.fill(); g.restore(); for (let k = 0; k < 8; k++) { const an = k * 0.8 + t, rr = ((t * 60 + k * 20) % 60); g.fillStyle = '#f0e2ff'; g.fillRect(85 + Math.cos(an) * (30 + rr), 62 + Math.sin(an) * (30 + rr), 3, 3); } }
        });
      },
    });
    sfx.preload?.(['slash', 'scratch', 'victory', 'punch', 'lightning', 'flip']);
  }

  // =================================================================================================
  // THE DAILY DRAFT KIOSK
  // =================================================================================================
  function paintKiosk(g) {
    const r = mulberry(12), wl = g.createLinearGradient(0, 0, 0, 600); wl.addColorStop(0, '#2a1a12'); wl.addColorStop(1, '#3a2418'); g.fillStyle = wl; g.fillRect(XL, 0, XW, 600);
    for (let x = Math.floor(XL / 260) * 260; x <= XL + XW; x += 260) { g.fillStyle = '#1a0e08'; g.fillRect(x - 10, 0, 20, 600); } g.fillStyle = '#140a06'; g.fillRect(XL, 0, XW, 50);
    for (const sy of [190, 330, 470]) { g.fillStyle = '#5a3a1e'; g.fillRect(40, sy, 820, 16); for (let x = 52; x < 840;) { const bw = 26 + r() * 34, bh = 50 + r() * 66, c = ['#ff2e88', '#22e4ff', '#b66bff', '#3ee08f', '#ffe14d', '#ff8a3d', '#e8e6ef'][(r() * 7) | 0]; g.fillStyle = c; g.fillRect(x, sy - bh, bw, bh); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + bw * 0.6, sy - bh, bw * 0.4, bh); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 4, sy - bh + 8, bw - 8, 3); x += bw + 4 + r() * 6; } }
    const wx = 1180, wy = 110, ww = 300, wh = 250, sk = g.createLinearGradient(0, wy, 0, wy + wh); sk.addColorStop(0, '#0c0c34'); sk.addColorStop(1, '#3a2466'); g.fillStyle = sk; g.fillRect(wx, wy, ww, wh);
    for (let x = wx; x < wx + ww; x += 30 + r() * 30) { const bh = 60 + r() * 120; g.fillStyle = '#1a1640'; g.fillRect(x, wy + wh - bh, 26, bh); }
    g.fillStyle = '#1a0e08'; g.fillRect(wx - 12, wy - 12, ww + 24, 14); g.fillRect(wx - 12, wy + wh - 2, ww + 24, 14); g.fillRect(wx + ww / 2 - 4, wy, 8, wh); g.fillRect(wx, wy + wh / 2 - 4, ww, 8);
    const ct = 560, top = g.createLinearGradient(0, ct, 0, ct + 70); top.addColorStop(0, '#8a5a30'); top.addColorStop(1, '#5a3418'); g.fillStyle = top; g.beginPath(); g.moveTo(0, ct + 70); g.lineTo(60, ct); g.lineTo(W - 60, ct); g.lineTo(W, ct + 70); g.fill();
    const front = g.createLinearGradient(0, ct + 70, 0, H); front.addColorStop(0, '#3a2010'); front.addColorStop(1, '#1a0c06'); g.fillStyle = front; g.fillRect(XL, ct + 70, XW, H - ct - 70);
    g.save(); g.globalCompositeOperation = 'lighter'; for (const x of [350, 800, 1250]) glow(g, x, ct + 20, 300, 'rgba(255,190,100,A)', 0.16); g.restore();
    g.fillStyle = '#0c0604'; g.fillRect(900, 60, 220, 430); g.fillStyle = '#1e3a6a'; g.fillRect(900, 60, 220, 120); g.fillStyle = '#f2ead6'; g.font = "44px 'Yuji Syuku', serif"; g.fillText('福', 985, 140);
    sides(g, (X) => {
      { const [lx, lw] = span(X(0), X(720)); g.fillStyle = '#2a1408'; g.fillRect(lx, 600, lw, 30); } // ledge under the wall
      const sx = X(190); for (const sy of [190, 330, 470]) { g.fillStyle = '#5a3a1e'; g.fillRect(sx - 150, sy, 300, 16); for (let x = sx - 140; x < sx + 130;) { const q = Math.abs(Math.round(x)), bw = 24 + ((q * 7) % 30), bh = 50 + ((q * 13) % 60), c = ['#ff2e88', '#22e4ff', '#b66bff', '#3ee08f', '#ffe14d', '#ff8a3d', '#e8e6ef'][q % 7]; g.fillStyle = c; g.fillRect(x, sy - bh, Math.min(bw, sx + 140 - x), bh); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + bw - 4, sy - bh, 4, bh); x += bw + 3; } }
      pLantern(g, X(400), 200, 30, 40, '#ffb84a', 1, '福'); pLantern(g, X(30), 120, 22, 30, '#ff5a3a', 0.7);
      // sake barrels on the ledge
      const kx = X(560); for (const [dx, dy] of [[-50, 0], [50, 0], [0, -84]]) { const bx = kx + dx, by = 520 + dy; g.fillStyle = '#e8dcc0'; g.beginPath(); g.roundRect(bx - 44, by, 88, 84, 10); g.fill(); g.fillStyle = '#3a2418'; g.fillRect(bx - 44, by + 8, 88, 6); g.fillRect(bx - 44, by + 70, 88, 6); g.fillStyle = '#c41a1a'; g.font = "30px 'Yuji Syuku', serif"; g.textAlign = 'center'; g.fillText('酒', bx, by + 52); g.textAlign = 'left'; }
    });
  }
  function paintBell(g) { g.fillStyle = '#1a0e06'; g.beginPath(); g.ellipse(60, 92, 50, 10, 0, 0, 7); g.fill(); const dome = g.createRadialGradient(44, 40, 4, 60, 60, 50); dome.addColorStop(0, '#fff6d0'); dome.addColorStop(0.4, '#e8c060'); dome.addColorStop(1, '#7a5418'); g.fillStyle = dome; g.beginPath(); g.moveTo(20, 84); g.bezierCurveTo(20, 30, 100, 30, 100, 84); g.closePath(); g.fill(); outline(g, 2); g.fillStyle = '#e8c060'; g.fillRect(56, 24, 8, 14); g.beginPath(); g.ellipse(60, 22, 9, 5, 0, 0, 7); g.fill(); }
  function paintCat(b, p) {
    b.fillStyle = '#fbf7ee'; b.beginPath(); b.ellipse(80, 150, 56, 50, 0, 0, 7); b.fill(); outline(b, 3); b.fillStyle = '#d42a2a'; b.beginPath(); b.ellipse(80, 108, 40, 10, 0, 0, 7); b.fill(); b.fillStyle = '#ffd84d'; b.beginPath(); b.arc(80, 122, 12, 0, 7); b.fill();
    b.fillStyle = '#ffd84d'; b.beginPath(); b.roundRect(56, 150, 48, 30, 6); b.fill(); outline(b, 2); b.fillStyle = '#7a4a00'; b.font = "18px 'Yuji Syuku', serif"; b.textAlign = 'center'; b.fillText('千万両', 80, 172);
    b.fillStyle = '#fbf7ee'; b.beginPath(); b.ellipse(80, 66, 54, 44, 0, 0, 7); b.fill(); outline(b, 3);
    for (const sd of [-1, 1]) { b.fillStyle = '#fbf7ee'; b.beginPath(); b.moveTo(80 + sd * 18, 30); b.lineTo(80 + sd * 46, 4); b.lineTo(80 + sd * 50, 44); b.fill(); outline(b, 3); b.fillStyle = '#ffb3c6'; b.beginPath(); b.moveTo(80 + sd * 26, 30); b.lineTo(80 + sd * 44, 14); b.lineTo(80 + sd * 46, 38); b.fill(); }
    b.fillStyle = '#e8a030'; b.beginPath(); b.ellipse(104, 40, 14, 10, 0.4, 0, 7); b.fill(); b.strokeStyle = '#1a1a1a'; b.lineWidth = 3.5; b.lineCap = 'round'; for (const sd of [-1, 1]) { b.beginPath(); b.arc(80 + sd * 20, 66, 9, Math.PI * 1.1, Math.PI * 1.9); b.stroke(); }
    b.fillStyle = '#ff7a9a'; b.beginPath(); b.moveTo(74, 78); b.lineTo(86, 78); b.lineTo(80, 84); b.fill();
    p.fillStyle = '#fbf7ee'; p.beginPath(); p.roundRect(14, 10, 26, 58, 13); p.fill(); outline(p, 3); p.fillStyle = '#ffb3c6'; p.beginPath(); p.arc(27, 22, 6, 0, 7); p.fill();
  }
  function kiosk() {
    const d = drS(), done = dailyDone(), picks = done ? d.daily.picks || [] : [];
    const rows = []; if (done) rows.push({ n: signedIn() ? prof.name : 'You', s: d.daily.score, me: 1 });
    for (const f of (typeof friends !== 'undefined' ? friends : [])) if (f.draft?.dk === dayKey()) rows.push({ n: f.name, s: f.draft.ds });
    rows.sort((a, b) => b.s - a.s);
    const myRank = rows.findIndex((x) => x.me) + 1;
    let R;
    const info = {
      bell: () => (done ? { t: '🧾 Today’s draft', p: `You scored ${d.daily.score}${rows.length > 1 ? ` · #${myRank} of ${rows.length} with friends` : ''}. New rolls at midnight.`, s: 'Come back tomorrow', b: 'See reveal', c: '#ffe14d' } : { t: '🛎 Ring for today’s draft', p: 'Same rolls for everyone today. One try, one reroll, no owned-card bonus.', s: 'Open now · not played yet', b: 'Ring', c: '#ffe14d' }),
      cards: () => ({ t: '🎴 Today’s rolls', p: done ? 'Your picks for today, one per category.' : 'Face down until you play. Everyone gets the same ones.', s: `${CATS.length} categories · 1 reroll`, b: done ? 'See reveal' : 'Start', c: '#e8b848' }),
      board: () => ({ t: '📋 Today’s best', p: rows.length ? 'Scores from you and your friends for today’s rolls.' : 'Nobody you know has played today yet.', s: 'Resets at midnight', b: 'Full board', c: '#9be0b0' }),
      cat: () => ({ t: '🐱 Maneki-neko', p: 'The shop’s lucky cat. It waves for luck (no actual luck bonus).', s: '', b: 'Pet', c: '#ff8aa8' }),
    };
    R = room({
      cls: 'w-kiosk', bg: '#0c0706', title: 'DAILY DRAFT', sub: '今日 · tap something to look at it, tap again to go', list: '#/draft?list=1', paint: paintKiosk, d3: ['kiosk', null, { '[data-o=cards]': 4.2, '.w-bell': 5.4, '.w-cat': 5, '[data-o=board]': 8.2 }], first: 'bell', order: ['cat', 'board', 'cards', 'bell'], info,
      build(dom) {
        let h = [[200, 120], [600, 120], [1100, 120], [1440, 400]].map(([x, y], i) => `<i class="w-lan" style="left:${x - 25}px;top:${y}px;width:50px;height:66px;--cord:80px;--l1:#fff2c0;--l2:#ffb02e;--l3:#8a4a0a;animation-delay:${-i}s"><span style="color:#5a2a00">${'今日福籤'[i]}</span></i>`).join('');
        h += `<span class="w-neon w-flick" style="left:930px;top:200px;--nc:#ffe14d;font-size:38px">DAILY</span>`;
        h += `<div class="w-o${done ? ' done' : ''}" data-o="cards" style="left:300px;top:590px;width:1000px;height:200px;--oc:#e8b848"><div class="w-cats">${CATS.map((c, i) => { const ch = BY_ID.get(picks[i]); return `<div class="w-kc" style="--i:${i}"><div class="in"><div class="f back">${c.icon}<small>${c.name.toUpperCase()}</small></div><div class="f front" style="--tc:${TIER_HEX[ch?.t || 0]};background-image:url('${esc(ch?.img || '')}')"><small>${c.name}</small></div></div></div>`; }).join('')}</div></div>`;
        h += `<div class="w-o w-bell${done ? ' done' : ''}" data-o="bell" style="left:1330px;top:470px;width:180px;height:130px;--oc:#ffe14d"><canvas class="bellc" style="position:absolute;left:30px;top:10px"></canvas><div class="w-receipt">TODAY'S DRAFT<b>${d.daily.score || ''}</b>${rows.length > 1 ? `#${myRank} of ${rows.length}<br>` : ''}また明日</div></div>`;
        h += `<div class="w-o w-chalk" data-o="board" style="left:380px;top:70px;width:360px;--oc:#9be0b0"><h3>今日の番付 · Today's best</h3><ol>${rows.slice(0, 5).map((x, i) => `<li${x.me ? ' class="me"' : ''}><span>${i + 1}. ${esc(x.n)}</span><span>${x.s}</span></li>`).join('') || '<li><span>No scores yet</span><span>—</span></li>'}${done ? '' : '<li class="me"><span>· you</span><span>—</span></li>'}</ol></div>`;
        h += `<div class="w-o w-cat" data-o="cat" style="left:80px;top:395px;width:170px;height:205px;--oc:#ff8aa8"><canvas class="body"></canvas><canvas class="paw" style="left:20px;top:56px"></canvas></div>`;
        dom.innerHTML = h; paintBell(cv($('.bellc', dom), 120, 100)); paintCat(cv($('.w-cat .body', dom), 160, 205), cv($('.w-cat .paw', dom), 54, 80));
      },
      act(k) {
        if (k === 'cat') { const c = $('.w-cat', R.stage); c.classList.add('fast'); if (R3) R3.live.wave = 4; const ht = document.createElement('i'); ht.className = 'w-heart'; ht.textContent = '❤'; c.append(ht); setTimeout(() => { c.classList.remove('fast'); if (R3) R3.live.wave = 1; ht.remove(); }, 1200); return; }
        if (k === 'board') { location.hash = '#/draft?list=1'; return; }
        const b = $('.w-bell', R.stage); b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring'); if (R3) R3.live.hit.bell = performance.now(); sfx.coin?.();
        setTimeout(() => R.enter('cards', { glyph: '今日', line: done ? 'Your daily reveal' : 'Daily Draft · same rolls for everyone', col: '#ffe14d', href: '#/draft/daily' }), done ? 0 : 420);
      },
    });
  }

  // =================================================================================================
  // YOUR ROOM (profile)
  // =================================================================================================
  const THEME = { neon: '#ff2e88', sakura: '#ff7ab8', dusk: '#ff9a3c', ocean: '#22e4ff', ink: '#e8dcc0', gold: '#ffd166', void: '#8a7bff', prism: '#b66bff' };
  // the real hour picks the sky outside: dawn, day, dusk or night
  const dayPart = () => { const h = new Date().getHours(); return h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night'; };
  function paintRoom(g, EX, tc, dp) {
    const r = mulberry(44), L = -EX, R2 = W + EX, night = dp === 'night' || dp === 'dusk';
    // wall: tinted by your banner, with wainscot and a skirting board
    const wl = g.createLinearGradient(0, 0, 0, 620); wl.addColorStop(0, night ? '#15132a' : '#2a2846'); wl.addColorStop(1, night ? '#241e3a' : '#3a3456'); g.fillStyle = wl; g.fillRect(L, 0, R2 - L, 620);
    g.fillStyle = rgbA(tc).replace('A', night ? 0.07 : 0.1); g.fillRect(L, 0, R2 - L, 620);
    for (let x = Math.floor(L / 60) * 60; x < R2; x += 60) { g.fillStyle = 'rgba(255,255,255,.025)'; g.fillRect(x, 0, 30, 470); }
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(L, 470, R2 - L, 150); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(L, 470, R2 - L, 4);
    for (let x = Math.floor(L / 120) * 120; x < R2; x += 120) { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.strokeRect(x + 14, 492, 92, 104); }
    g.fillStyle = '#100c18'; g.fillRect(L, 604, R2 - L, 18);
    // window with the city at the real time of day
    const wx = 600, wy = 70, ww = 400, wh = 300, SKY = { dawn: ['#3a2a6a', '#ff9a7a'], day: ['#4a8ae8', '#bfe2ff'], dusk: ['#2a1450', '#ff6a3a'], night: ['#05061e', '#3a1e5a'] }[dp];
    const sk = g.createLinearGradient(0, wy, 0, wy + wh); sk.addColorStop(0, SKY[0]); sk.addColorStop(1, SKY[1]); g.fillStyle = sk; g.fillRect(wx, wy, ww, wh);
    if (night) for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.5})`; g.fillRect(wx + r() * ww, wy + r() * 110, 1.5, 1.5); }
    if (dp === 'night') { glow(g, wx + 310, wy + 60, 70, 'rgba(230,225,255,A)', 0.4); g.fillStyle = '#f4f0ff'; g.beginPath(); g.arc(wx + 310, wy + 60, 22, 0, 7); g.fill(); }
    else { const sy = { dawn: wy + 230, day: wy + 60, dusk: wy + 220 }[dp]; glow(g, wx + 110, sy, 120, dp === 'day' ? 'rgba(255,250,210,A)' : 'rgba(255,170,90,A)', 0.6); g.fillStyle = dp === 'day' ? '#fff8d8' : '#ffcf8a'; g.beginPath(); g.arc(wx + 110, sy, 26, 0, 7); g.fill(); }
    for (let x = wx; x < wx + ww; x += 20 + r() * 22) { const bw = 20 + r() * 34, bh = 80 + r() * 170; g.fillStyle = dp === 'day' ? (r() < 0.5 ? '#6a78a8' : '#5a6898') : r() < 0.5 ? '#1a1844' : '#141238'; g.fillRect(x, wy + wh - bh, bw, bh); for (let y = wy + wh - bh + 6; y < wy + wh - 4; y += 10) for (let xx = x + 4; xx < x + bw - 4; xx += 7) if (r() < (night ? 0.32 : 0.08)) { g.fillStyle = r() < 0.75 ? 'rgba(255,205,140,.85)' : 'rgba(140,230,255,.85)'; g.fillRect(xx, y, 4, 5); } }
    if (night) { g.save(); g.shadowColor = '#ff2e88'; g.shadowBlur = 16; g.fillStyle = '#ff6ab0'; g.font = "26px 'Yuji Syuku', serif"; ['カ', 'ラ', 'オ', 'ケ'].forEach((ch, i) => g.fillText(ch, wx + 340, wy + 140 + i * 30)); g.restore(); }
    g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(wx + 40, wy); g.lineTo(wx + 120, wy); g.lineTo(wx + 20, wy + wh); g.lineTo(wx - 60 + 40, wy + wh); g.fill();
    g.fillStyle = '#e8e4f4'; g.fillRect(wx - 14, wy - 12, ww + 28, 12); g.fillRect(wx - 22, wy + wh, ww + 44, 16); g.fillRect(wx - 14, wy, 12, wh); g.fillRect(wx + ww + 2, wy, 12, wh); g.fillRect(wx + ww / 2 - 4, wy, 8, wh); g.fillRect(wx, wy + wh / 2 - 4, ww, 8);
    for (const [cx, d] of [[wx - 50, 1], [wx + ww + 50, -1]]) { const cg = g.createLinearGradient(cx - 40, 0, cx + 40, 0); cg.addColorStop(0, rgbA(tc).replace('A', 0.55)); cg.addColorStop(0.5, rgbA(tc).replace('A', 0.85)); cg.addColorStop(1, rgbA(tc).replace('A', 0.5)); g.fillStyle = cg; g.beginPath(); g.moveTo(cx - 40, wy - 30); g.lineTo(cx + 40, wy - 30); g.quadraticCurveTo(cx + 20 * d, wy + 200, cx + 34, wy + wh + 40); g.lineTo(cx - 34, wy + wh + 40); g.quadraticCurveTo(cx - 20 * d, wy + 200, cx - 40, wy - 30); g.fill(); g.fillStyle = 'rgba(0,0,0,.2)'; for (let k = -24; k <= 24; k += 16) g.fillRect(cx + k, wy - 30, 3, wh + 70); }
    g.fillStyle = '#2a2236'; g.fillRect(wx - 120, wy - 40, ww + 240, 10);
    if (dp !== 'night') { g.save(); g.globalCompositeOperation = 'lighter'; const sl = g.createLinearGradient(wx, wy, wx - 100, 800); sl.addColorStop(0, dp === 'day' ? 'rgba(255,250,220,.16)' : 'rgba(255,170,110,.14)'); sl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sl; g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx + ww, wy + wh); g.lineTo(wx + ww - 140, 860); g.lineTo(wx - 260, 860); g.fill(); g.restore(); }
    // floor
    const fl = g.createLinearGradient(0, 620, 0, H); fl.addColorStop(0, '#5a3c26'); fl.addColorStop(1, '#2e1c10'); g.fillStyle = fl; g.fillRect(L, 620, R2 - L, H - 620);
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; for (let y = 640; y < H; y += 24 + (y - 620) * 0.08) { g.beginPath(); g.moveTo(L, y); g.lineTo(R2, y); g.stroke(); for (let x = L + ((y * 7) % 180); x < R2; x += 180) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 24 + (y - 620) * 0.08); g.stroke(); } }
    // rug in your colour
    g.fillStyle = '#2a2040'; g.beginPath(); g.ellipse(780, 800, 330, 68, 0, 0, 7); g.fill(); g.strokeStyle = tc; g.lineWidth = 5; g.beginPath(); g.ellipse(780, 800, 300, 58, 0, 0, 7); g.stroke(); g.strokeStyle = rgbA(tc).replace('A', 0.4); g.lineWidth = 3; g.beginPath(); g.ellipse(780, 800, 250, 46, 0, 0, 7); g.stroke();
    // desk + chair
    g.fillStyle = '#2a1e16'; g.fillRect(50, 520, 400, 22); g.fillStyle = '#1a120c'; g.fillRect(66, 542, 16, 200); g.fillRect(418, 542, 16, 200); g.fillRect(290, 542, 128, 110); g.fillStyle = 'rgba(255,255,255,.06)'; for (const y of [568, 604]) g.fillRect(300, y, 108, 2);
    g.fillStyle = '#0a0a12'; g.fillRect(96, 340, 250, 162); g.fillRect(208, 502, 26, 18); g.fillRect(176, 516, 90, 6);
    g.fillStyle = '#1e1e2a'; g.fillRect(270, 508, 100, 10); g.fillStyle = tc; g.fillRect(272, 510, 96, 2);
    g.fillStyle = '#2a2a3a'; g.beginPath(); g.ellipse(390, 512, 20, 8, 0, 0, 7); g.fill();
    g.fillStyle = '#16162a'; g.beginPath(); g.roundRect(160, 560, 120, 130, 16); g.fill(); g.fillStyle = '#22223a'; g.beginPath(); g.roundRect(150, 664, 140, 26, 8); g.fill(); g.fillStyle = '#0e0e18'; g.fillRect(214, 690, 12, 50); g.fillRect(170, 736, 100, 8);
    g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 220, 420, 240, 'rgba(80,200,255,A)', 0.16); g.restore();
    // manga stacks + plant by the desk
    let my = 742; for (let i = 0; i < 6; i++) { g.fillStyle = ['#ff3d55', '#22e4ff', '#ffe14d', '#3ee08f', '#b66bff', '#fff'][i]; g.fillRect(470 + (i % 2) * 4, my - 14, 64, 13); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(470 + (i % 2) * 4, my - 3, 64, 2); my -= 14; }
    const plant = (x, y, sc) => { g.fillStyle = '#6a3a2a'; g.beginPath(); g.moveTo(x - 26 * sc, y - 50 * sc); g.lineTo(x + 26 * sc, y - 50 * sc); g.lineTo(x + 20 * sc, y); g.lineTo(x - 20 * sc, y); g.fill(); for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k - 4) * 0.32; g.strokeStyle = k % 2 ? '#2f8a4a' : '#3ea85a'; g.lineWidth = 9 * sc; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y - 50 * sc); g.quadraticCurveTo(x + Math.cos(a) * 40 * sc, y - 50 * sc + Math.sin(a) * 70 * sc, x + Math.cos(a) * 70 * sc, y - 50 * sc + Math.sin(a) * 110 * sc); g.stroke(); } };
    plant(24, 760, 0.9); plant(1660, 760, 1.1);
    // beanbag
    g.fillStyle = rgbA(tc).replace('A', 0.55); g.beginPath(); g.ellipse(560, 820, 70, 46, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.ellipse(540, 800, 34, 14, -0.3, 0, 7); g.fill();
    // bed
    g.fillStyle = '#e8e2f0'; g.beginPath(); g.roundRect(960, 690, 360, 80, 16); g.fill(); g.fillStyle = '#1a1422'; g.fillRect(970, 770, 18, 26); g.fillRect(1292, 770, 18, 26);
    const bd = g.createLinearGradient(1020, 0, 1320, 0); bd.addColorStop(0, rgbA(tc).replace('A', 0.95)); bd.addColorStop(1, rgbA(tc).replace('A', 0.65)); g.fillStyle = bd; g.beginPath(); g.roundRect(1040, 672, 282, 84, 18); g.fill(); g.fillStyle = 'rgba(0,0,0,.15)'; for (let x = 1070; x < 1310; x += 40) g.fillRect(x, 676, 3, 76);
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(970, 664, 92, 44, 18); g.fill(); g.fillStyle = '#2a1e30'; g.fillRect(950, 600, 20, 196); g.beginPath(); g.roundRect(944, 588, 32, 24, 8); g.fill();
    // floor lamp (lit in the evening)
    g.fillStyle = '#1a1414'; g.fillRect(1338, 560, 6, 210); g.fillRect(1316, 766, 50, 8); g.fillStyle = '#f0d8a8'; g.beginPath(); g.moveTo(1314, 560); g.lineTo(1368, 560); g.lineTo(1356, 516); g.lineTo(1326, 516); g.fill();
    if (night) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 1341, 550, 260, 'rgba(255,190,110,A)', 0.24); g.restore(); }
    // fairy lights along the ceiling
    for (let x = Math.floor(L / 54) * 54; x < R2; x += 54) { const y = 26 + Math.sin(x * 0.02) * 10, c = [tc, '#ffd27a', '#22e4ff'][Math.abs(Math.round(x / 54)) % 3]; glow(g, x, y, 16, rgbA(c), night ? 0.85 : 0.45); g.fillStyle = c; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.5; g.beginPath(); for (let x = L; x < R2; x += 8) g.lineTo(x, 26 + Math.sin(x * 0.02) * 10); g.stroke();
    // CRT on a low stand + console
    g.fillStyle = '#1a1420'; g.fillRect(680, 660, 200, 70); g.fillStyle = '#100c16'; g.fillRect(690, 730, 12, 40); g.fillRect(858, 730, 12, 40); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(690, 680, 180, 2);
    g.fillStyle = '#2a2632'; g.beginPath(); g.roundRect(686, 520, 188, 146, 14); g.fill(); g.fillStyle = '#16131c'; g.beginPath(); g.roundRect(700, 532, 160, 120, 22); g.fill();
    g.fillStyle = '#3a3646'; g.fillRect(820, 702, 46, 14); g.fillStyle = '#22e4ff'; g.fillRect(826, 708, 6, 3);
    g.fillStyle = '#e8e4f0'; g.beginPath(); g.roundRect(714, 740, 56, 24, 10); g.fill(); g.fillStyle = '#ff3d55'; g.beginPath(); g.arc(752, 750, 4, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.moveTo(742, 740); g.quadraticCurveTo(760, 716, 820, 712); g.stroke();
    // glass cabinet frame (cards are DOM, so they shimmer)
    g.fillStyle = '#1a1220'; g.fillRect(1380, 110, 200, 520); g.fillStyle = 'rgba(140,200,255,.08)'; g.fillRect(1392, 124, 176, 490);
    g.fillStyle = '#2a2030'; for (const y of [262, 418, 574]) g.fillRect(1392, y, 176, 8);
    g.save(); g.globalCompositeOperation = 'lighter'; for (const y of [130, 286, 442]) { const lg = g.createLinearGradient(0, y, 0, y + 130); lg.addColorStop(0, rgbA(tc).replace('A', 0.28)); lg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = lg; g.fillRect(1392, y, 176, 130); } g.restore();
    g.fillStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.moveTo(1400, 124); g.lineTo(1430, 124); g.lineTo(1400, 300); g.fill();
    // wall shelf under the window for the trophies
    g.fillStyle = '#4a3020'; g.fillRect(580, 470, 440, 14); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(580, 484, 440, 8); g.fillStyle = '#2a1a10'; g.fillRect(610, 484, 10, 26); g.fillRect(980, 484, 10, 26);
  }
  function profileRoom() {
    const st = stats(), b = btS(), lk = look(), name = signedIn() ? prof.name : 'Guest', ach = Object.keys(S.ach || {}).length;
    const tc = THEME[lk.banner] || THEME.neon, dp = dayPart();
    const ownedTop = () => CHARS.filter((c) => have(c)).map((c) => ({ c, fin: bestFin(own(c)) })).sort((x, y) => copyOdds(x) - copyOdds(y) || y.c.t - x.c.t || x.c.rank - y.c.rank).map((x) => x.c);
    const pins = (S.showcase || []).map((x) => ({ c: BY_ID.get(x.id), f: x.f })).filter((x) => x.c);
    const favs = [...pins, ...ownedTop().filter((c) => !pins.some((p) => p.c === c)).map((c) => ({ c, f: bestFin(own(c)) }))].slice(0, 3);
    const seen = new Set(), best = [...(S.best || []).map((x) => ({ c: BY_ID.get(x.id), f: x.f || 'n' })), ...ownedTop().map((c) => ({ c, f: bestFin(own(c)) }))].filter((x) => x.c && !seen.has(x.c.id) && seen.add(x.c.id)).slice(0, 6);
    const last = (S.best || []).map((x) => ({ c: BY_ID.get(x.id), f: x.f || 'n', t: x.t })).find((x) => x.c) || (best[0] && { ...best[0], t: 0 });
    const posters = SETS.map((s) => ({ s, got: setProgress(s) })).filter((x) => x.got).sort((a, b) => b.got / b.s.members.length - a.got / a.s.members.length || b.got - a.got).slice(0, 2)
      .map((x) => ({ ...x, c: x.s.members.filter((c) => have(c)).sort((p, q) => q.t - p.t)[0] || x.s.members[0] }));
    const floor = twBest(twTop()), tier = tierOfElo(drS().elo), wins = b.w;
    const acc = ach >= 50 ? '👑' : ach >= 25 ? '🎩' : ach >= 10 ? '🎀' : '';
    let pcG, tvG, petT = 0;
    const FL = (f) => (f && f !== 'n' ? ` · ${FIN[f]?.name || ''}` : '');
    room({
      cls: 'w-room', bg: '#07060f', title: 'YOUR ROOM', sub: `部屋 · ${{ dawn: 'early morning', day: 'daytime', dusk: 'evening', night: 'late night' }[dp]} in your room`, list: '#/profile?list=1', paint: (g, EX) => paintRoom(g, EX, tc, dp), wide: true, d3: ['room', { tc, dp }, { '[data-o=tv]': 6.6, '[data-o=pc]': 7.7, '[data-o=pet]': 6.2, '[data-o=case]': 8.2, '[data-o=trophies]': 8.5, '[data-o=name]': 8.9 }],
      first: 'favs', order: ['favs', 'pc', 'tv', 'trophies', 'posters', 'name', 'pet', 'case'],
      info: {
        favs: () => ({ t: '🖼 Favourite cards', p: pins.length ? 'Your pinned showcase, framed. Visitors see these first.' : 'Pin cards from their popup (Showcase) to frame them here. Until then: your rarest.', s: favs.map((x) => esc(x.c.name)).join(' · '), b: 'Collection', c: '#ffd84d' }),
        case: () => ({ t: '✨ Display case', p: 'Your best pulls on stands, newest first.', s: best.map((x) => esc(x.c.name)).slice(0, 3).join(' · '), c: tc, btns: [{ t: 'Collection', go: () => (location.hash = '#/collection') }, { t: 'History', go: () => (location.hash = '#/history') }] }),
        trophies: () => ({ t: '🏆 Trophy shelf', p: `The tower grows with your best floor (${floor}/${TOWER_N}). Draft rank ${tier[1]}. Battle record ${b.w}–${b.l}.`, s: `${ach} of ${ACH.length} achievements · ${st.sets} sets complete`, c: '#ffc53d', btns: [{ t: 'Achievements', go: () => (location.hash = '#/profile?list=1') }, { t: 'Tower', go: () => (location.hash = '#/tower') }] }),
        pc: () => ({ t: '🖥 Stats & settings', p: 'Your collection at a glance, plus all your settings.', s: `${fmt(st.score)} collection points`, c: '#22e4ff', btns: [{ t: 'History', go: () => (location.hash = '#/history') }, { t: 'Settings', go: () => { location.hash = '#/profile?list=1'; setTimeout(() => $('.settings-grid')?.scrollIntoView({ block: 'start' }), 300); } }] }),
        tv: () => (last ? { t: '📺 Last big pull', p: `${esc(last.c.name)}${FL(last.f)}, on loop.`, s: last.t ? new Date(last.t).toLocaleDateString() : '', b: 'Big pulls', c: TIER_HEX[last.c.t] } : { t: '📺 Last big pull', p: 'Pull a Legendary or a rare finish and it plays here.', s: '', b: 'Open packs', c: '#22e4ff' }),
        posters: () => (posters.length ? { t: '🎞 Posters', p: 'Your two best-progress series, up on the wall.', s: posters.map((x) => `${esc(seriesName(x.s))} ${x.got}/${x.s.members.length}`).join(' · '), c: '#ff7ab8', btns: posters.map((x) => ({ t: esc(seriesName(x.s)).slice(0, 22), go: () => (location.hash = `#/set/${x.s.id}`) })) } : { t: '🎞 Posters', p: 'Start a set and its poster goes up here.', s: '', b: 'Sets', c: '#ff7ab8' }),
        name: () => ({ t: `🪪 ${esc(name)}`, p: 'Your name, avatar, banner and title. The banner colours the whole room.', s: lk.title ? esc(lk.title) : '', b: 'Edit look', c: tc }),
        pet: () => ({ t: '🐣 Mochi', p: `Your room's blob. Earns ${acc ? 'its ' + acc + ' from' : 'accessories from'} achievements (10, 25, 50). Tap to pet.`, s: `${ach} achievements`, b: 'Pet', c: '#ffd84d' }),
      },
      build(dom) {
        const P = (x) => x.replace(/'/g, '%27');
        let h = `<div class="w-o" data-o="favs" style="left:56px;top:66px;width:470px;height:262px;--oc:#ffd84d">${favs.map((x, i) => `<div class="w-frame" style="left:${14 + i * 150}px;top:${i === 1 ? 10 : 26}px;width:132px;height:176px"><div class="art" style="--tc:${TIER_HEX[x.c.t]};background-image:url('${P(x.c.img)}')"></div><small>${esc(x.c.name)}</small></div>`).join('')}</div>`;
        h += `<div class="w-o" data-o="posters" style="left:1050px;top:70px;width:300px;height:260px;--oc:#ff7ab8">${posters.map((x, i) => `<div class="w-poster" style="left:${i * 150}px;top:${i ? 20 : 0}px;--r:${i ? 3 : -3}deg;--tc:${tc}"><div class="img" style="background-image:url('${P(x.c.img)}')"></div><b>${esc(seriesName(x.s))}</b><i></i></div>`).join('') || '<div class="w-poster blank" style="left:70px;top:10px;--r:-2deg"><b>your poster here</b></div>'}</div>`;
        h += `<div class="w-o" data-o="case" style="left:1376px;top:106px;width:208px;height:528px;--oc:${tc}">${best.map((x, i) => `<div class="w-stand${x.f !== 'n' || x.c.t >= 5 ? ' holo' : ''}" style="left:${24 + (i % 2) * 86}px;top:${30 + Math.floor(i / 2) * 156}px;--tc:${TIER_HEX[x.c.t]};--d:${-i * 0.8}s"><i style="background-image:url('${P(x.c.img)}')"></i></div>`).join('')}</div>`;
        const tw = Math.max(1, Math.round((floor / TOWER_N) * 12));
        h += `<div class="w-o" data-o="trophies" style="left:586px;top:360px;width:428px;height:116px;--oc:#ffc53d"><div class="w-tshelf">
          <div class="w-twm" title="Tower floor ${floor}">${Array.from({ length: 12 }, (_, i) => `<i class="${i < tw ? 'on' : ''}" style="--w:${30 - i * 1.4}px"></i>`).join('')}<small>${floor}F</small></div>
          <div class="w-medal"><b>${tier[2]}</b><small>${tier[1]}</small></div>
          <div class="w-belt${wins ? '' : ' dim'}"><b>${b.w}–${b.l}</b><small>BATTLE</small></div>
          <div class="w-ribbon"><b>${ach}</b><small>/ ${ACH.length}</small></div></div></div>`;
        h += `<div class="w-o" data-o="pc" style="left:84px;top:330px;width:274px;height:194px;--oc:#22e4ff"><div class="w-pc"><canvas></canvas></div></div>`;
        h += `<div class="w-o" data-o="tv" style="left:676px;top:510px;width:208px;height:168px;--oc:${last ? TIER_HEX[last.c.t] : '#22e4ff'}"><div class="w-tv"><canvas></canvas></div></div>`;
        h += `<div class="w-o" data-o="name" style="left:1030px;top:380px;width:320px;height:110px;--oc:${tc}"><div class="w-pennant" style="--tc:${tc}"><span class="w-ava">${avHTML(lk, name)}</span><div><b>${esc(name)}</b><small>${lk.title ? esc(lk.title) : 'no title yet'}</small><small>${fmt(st.unique)} collected · ${st.sets} sets</small></div></div></div>`;
        h += `<div class="w-o" data-o="pet" style="left:1000px;top:600px;width:100px;height:90px;--oc:#ffd84d"><div class="w-pet" id="wPet"><i class="eye l"></i><i class="eye r"></i><i class="blush"></i>${acc ? `<span class="acc">${acc}</span>` : ''}</div></div>`;
        dom.innerHTML = h;
        pcG = cv($('.w-pc canvas', dom), 230, 140); tvG = cv($('.w-tv canvas', dom), 156, 116);
        if (last) { const im = new Image(); im.src = last.c.img; tvG.im = im; }
      },
      act(k) {
        if (k === 'pet') { petT = performance.now(); const p = $('#wPet'); p.classList.remove('hop'); void p.offsetWidth; p.classList.add('hop'); sfx.blip?.(); return; }
        location.hash = { favs: '#/collection', name: '#/profile?list=1', tv: last ? '#/history' : '#/', posters: '#/sets' }[k] || '#/profile?list=1';
      },
      life(_g, now) {
        const g = pcG, t = now / 1000;
        g.fillStyle = '#060a18'; g.fillRect(0, 0, 230, 140); g.fillStyle = '#22e4ff'; g.font = 'bold 11px ui-monospace, monospace'; g.fillText('SHŌKAN // PROFILE', 10, 17);
        [['COLLECTED', st.unique / CHARS.length, '#3ee08f', fmt(st.unique)], ['SETS', st.sets / Math.max(1, SETS.length), '#ffe14d', `${st.sets}`], ['BATTLES', b.w / Math.max(1, b.w + b.l), '#ff2e88', `${b.w}–${b.l}`], ['TOWER', floor / TOWER_N, '#b66bff', `${floor}/${TOWER_N}`], ['ACHIEVE', ach / ACH.length, '#ffb04a', `${ach}`]].forEach(([l, p, c, v], i) => {
          const y = 38 + i * 20; g.fillStyle = '#8a8aa8'; g.font = '10px ui-monospace, monospace'; g.fillText(l, 10, y); g.fillStyle = '#1a2038'; g.fillRect(82, y - 9, 80, 9); g.fillStyle = c; g.fillRect(82, y - 9, 80 * Math.min(1, p * Math.min(1, t / 1.5)), 9); g.fillStyle = '#e8e8f8'; g.fillText(v, 168, y);
        });
        if (Math.floor(t * 2) % 2) { g.fillStyle = '#22e4ff'; g.fillRect(10, 128, 7, 2); }
        // the TV: last pull, slow zoom with a sweeping shine and scanlines
        const v = tvG; v.fillStyle = '#050508'; v.fillRect(0, 0, 156, 116);
        if (last && v.im?.complete && v.im.naturalWidth) { const z = 1.05 + 0.06 * Math.sin(t * 0.8), iw = 156 * z, ih = iw * (v.im.naturalHeight / v.im.naturalWidth); v.drawImage(v.im, (156 - iw) / 2, (116 - ih) * 0.3 + Math.sin(t * 0.5) * 6, iw, ih);
          const sx = ((t * 60) % 300) - 70, sh = v.createLinearGradient(sx, 0, sx + 50, 0); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,.35)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); v.fillStyle = sh; v.fillRect(0, 0, 156, 116);
          v.fillStyle = 'rgba(0,0,0,.55)'; v.fillRect(0, 96, 156, 20); v.fillStyle = TIER_HEX[last.c.t]; v.font = 'bold 10px ui-monospace, monospace'; v.fillText(`★ ${last.c.name}`.slice(0, 24), 6, 110); }
        else { v.fillStyle = '#22e4ff'; v.font = 'bold 11px ui-monospace, monospace'; v.fillText('NO SIGNAL', 46, 62); }
        v.fillStyle = 'rgba(0,0,0,.18)'; for (let y = (t * 20) % 3; y < 116; y += 3) v.fillRect(0, y, 156, 1);
        void petT;
      },
    });
  }

  // =================================================================================================
  // THE NOTICE BOARD (feedback)
  // =================================================================================================
  function paintBoard(g) {
    const r = mulberry(21), sk = g.createLinearGradient(0, 0, 0, 700); sk.addColorStop(0, '#0a0a24'); sk.addColorStop(1, '#2a1c44'); g.fillStyle = sk; g.fillRect(XL, 0, XW, 700);
    for (let y = 0; y < 700; y += 28) for (let x = Math.floor(XL / 60) * 60 + (y / 28 % 2) * 30; x < XL + XW; x += 60) { g.fillStyle = `rgba(${60 + r() * 30 | 0},${30 + r() * 16 | 0},${50 + r() * 20 | 0},.55)`; g.fillRect(x + 2, y + 2, 56, 24); }
    g.fillStyle = 'rgba(10,8,24,.35)'; g.fillRect(XL, 0, XW, 700); const fl = g.createLinearGradient(0, 700, 0, H); fl.addColorStop(0, '#1e1a30'); fl.addColorStop(1, '#0a0812'); g.fillStyle = fl; g.fillRect(XL, 700, XW, H - 700);
    g.fillStyle = '#2a1a10'; g.fillRect(230, 110, 26, 640); g.fillRect(1214, 110, 26, 640);
    g.fillStyle = '#1a0e08'; g.beginPath(); g.moveTo(190, 120); g.lineTo(735, 60); g.lineTo(1280, 120); g.lineTo(1260, 140); g.lineTo(735, 84); g.lineTo(210, 140); g.fill();
    const cork = g.createLinearGradient(0, 140, 0, 660); cork.addColorStop(0, '#7a5434'); cork.addColorStop(1, '#5a3a20'); g.fillStyle = cork; g.fillRect(256, 140, 958, 520);
    for (let i = 0; i < 1600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,220,170,.08)'; g.fillRect(256 + r() * 958, 140 + r() * 520, 2, 2); }
    g.strokeStyle = '#2a1a10'; g.lineWidth = 12; g.strokeRect(250, 134, 970, 532);
    g.fillStyle = '#e8d8b0'; g.fillRect(600, 92, 270, 36); g.fillStyle = '#2a1a0a'; g.font = "26px 'Yuji Syuku', serif"; g.textAlign = 'center'; g.fillText('掲 示 板', 735, 120); g.textAlign = 'left';
    g.fillStyle = '#0a0a12'; g.fillRect(1380, 120, 14, 640); g.fillRect(1330, 116, 64, 10); g.fillStyle = '#ffe9b0'; g.fillRect(1326, 126, 40, 12);
    g.save(); g.globalCompositeOperation = 'lighter'; const cone = g.createLinearGradient(1346, 130, 1100, 700); cone.addColorStop(0, 'rgba(255,230,170,.35)'); cone.addColorStop(1, 'rgba(255,230,170,0)'); g.fillStyle = cone; g.beginPath(); g.moveTo(1330, 136); g.lineTo(1362, 136); g.lineTo(1500, 760); g.lineTo(700, 760); g.fill(); g.restore();
    g.fillStyle = '#d8dce8'; g.fillRect(1430, 420, 140, 300); g.fillStyle = '#1a2a6a'; g.fillRect(1442, 432, 116, 150); for (let a = 0; a < 3; a++) for (let c = 0; c < 4; c++) { g.fillStyle = ['#ff3b3b', '#ffe14d', '#3ee08f', '#22e4ff'][(a + c) % 4]; g.fillRect(1450 + c * 27, 444 + a * 46, 16, 30); }
    sides(g, (X, d) => {
      // old flyers pasted on the bricks
      for (let i = 0; i < 6; i++) { const fx = X(90 + (i % 3) * 70), fy = 200 + Math.floor(i / 3) * 130 + (i % 2) * 20; g.save(); g.translate(fx, fy); g.rotate((i % 2 ? 1 : -1) * 0.06); g.fillStyle = ['rgba(240,230,210,.55)', 'rgba(255,200,220,.45)', 'rgba(200,230,255,.45)'][i % 3]; g.fillRect(-30, -40, 60, 84); g.fillStyle = 'rgba(40,30,60,.35)'; for (let l = 0; l < 4; l++) g.fillRect(-22, -28 + l * 14, 44 - (l % 2) * 14, 5); g.restore(); }
      // street lamp
      const lx = X(300); g.fillStyle = '#0a0a12'; g.fillRect(lx - 7, 180, 14, 580); g.fillRect(lx - 7, 176, 50 * d, 10); g.fillStyle = '#ffe9b0'; g.fillRect(lx + 30 * d - 18, 186, 36, 10);
      g.save(); g.globalCompositeOperation = 'lighter'; glow(g, lx + 30 * d, 200, 260, 'rgba(255,220,150,A)', 0.22); const cone = g.createLinearGradient(0, 196, 0, 760); cone.addColorStop(0, 'rgba(255,230,170,.22)'); cone.addColorStop(1, 'rgba(255,230,170,0)'); g.fillStyle = cone; g.beginPath(); g.moveTo(lx + 30 * d - 16, 196); g.lineTo(lx + 30 * d + 16, 196); g.lineTo(lx + 30 * d + 160, 760); g.lineTo(lx + 30 * d - 160, 760); g.fill(); g.restore();
      // bin + bike
      const tx = X(600); shadowE(g, tx, 772, 50, 8); g.fillStyle = '#2a3a4a'; g.beginPath(); g.moveTo(tx - 34, 680); g.lineTo(tx + 34, 680); g.lineTo(tx + 28, 770); g.lineTo(tx - 28, 770); g.fill(); g.fillStyle = '#3a4a5a'; g.fillRect(tx - 38, 672, 76, 10);
      const bx = X(150); g.strokeStyle = '#6a6a8a'; g.lineWidth = 5; for (const wx of [-50, 50]) { g.beginPath(); g.arc(bx + wx, 740, 34, 0, 7); g.stroke(); } g.strokeStyle = '#ff2e55'; g.lineWidth = 5; g.beginPath(); g.moveTo(bx - 50, 740); g.lineTo(bx - 10, 690); g.lineTo(bx + 40, 690); g.lineTo(bx + 50, 740); g.moveTo(bx - 10, 690); g.lineTo(bx, 740); g.lineTo(bx + 40, 690); g.stroke(); g.fillStyle = '#111'; g.fillRect(bx - 22, 680, 24, 6);
    });
  }
  function boardRoom() {
    const ok = cfgOK() && (hosted || EMU) && typeof fbReady !== 'undefined' && fbReady && signedIn();
    const posts = ok ? fbPosts.slice().sort((a, b) => fbScore(b) - fbScore(a) || TS(b.lastT) - TS(a.lastT)).slice(0, 6) : [];
    const POS = [[300, 170, -4], [520, 150, 3], [740, 172, -2], [960, 150, 4], [400, 420, 2], [640, 430, -3], [880, 410, 3]];
    const tagC = { bug: '#ff3d55', idea: '#22e4ff', other: '#b66bff' }, paper = ['#fbf7ea', '#fff0f4', '#eef8ff', '#fffbe6', '#f6f0ff', '#fbf7ea'];
    const openPost = (id) => { location.hash = '#/feedback?list=1'; setTimeout(() => { if (typeof fbOpenThread === 'function') { fbOpenThread(id); fbList(); } $(`[data-p="${id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 250); };
    const info = Object.fromEntries([...posts.map((p, i) => [`p${i}`, () => { const [ic, kn] = FB_KINDS[p.kind] || FB_KINDS.other; return { t: `${ic} ${kn} · ${esc(p.name)}`, p: esc((p.text || '').slice(0, 140)) + ((p.text || '').length > 140 ? '…' : ''), s: `▲ ${fbVotes(p)} · ${p.n || 0} repl${(p.n || 0) === 1 ? 'y' : 'ies'} · ${(FB_STATUS[p.status] || FB_STATUS.open)[0]}`, b: 'Read', c: tagC[p.kind] || '#b66bff' }; }]),
      ['new', () => (ok ? { t: '📌 Pin a new note', p: 'Bugs, ideas, anything. Screenshots welcome; everyone can read and reply.', s: '', b: 'Write', c: '#ffe14d' } : { t: '📌 The notice board', p: 'Leave quick feedback with no account, or sign in to read the board and reply.', s: '', c: '#ffe14d', btns: [{ t: 'Quick feedback', go: () => betaOpen('fb') }, { t: 'Sign in', go: () => (location.hash = '#/friends') }] })]]);
    room({
      cls: 'w-board', bg: '#05040c', title: 'NOTICE BOARD', sub: '掲示板 · ideas, bugs and replies, pinned up for everyone', list: '#/feedback?list=1', paint: paintBoard, d3: ['board', null, { '.w-o': 7.2 }], first: posts.length ? 'p0' : 'new', order: [...posts.map((_, i) => `p${i}`), 'new'], info,
      build(dom) {
        let h = posts.map((p, i) => { const [x, y, r] = POS[i], [ic, kn] = FB_KINDS[p.kind] || FB_KINDS.other; return `<div class="w-o w-flyer" data-o="p${i}" style="left:${x}px;top:${y}px;--r:${r}deg;--pc:${paper[i]};--oc:${tagC[p.kind] || '#b66bff'};--pin:${['#ff2e55', '#22e4ff', '#ffe14d', '#3ee08f'][i % 4]}"><span class="tag" style="--tg:${tagC[p.kind] || '#b66bff'}">${ic} ${kn.toUpperCase()}</span><b>${esc((p.text || '').slice(0, 54))}${(p.text || '').length > 54 ? '…' : ''}</b>${p.img ? '<div class="shot"></div>' : ''}<div class="meta"><span>▲ ${fbVotes(p)}</span><span>💬 ${p.n || 0}</span><span>— ${esc(p.name)}</span></div></div>`; }).join('');
        const [x, y, r] = POS[Math.min(6, posts.length)]; h += `<div class="w-o w-flyer new" data-o="new" style="left:${x + 20}px;top:${y + 10}px;--r:${r}deg;--oc:#ffe14d">${ok ? '+ pin a new note' : 'leave quick<br>feedback'}</div>`;
        dom.innerHTML = h;
      },
      act(k) { if (k === 'new') { if (!ok) { betaOpen('fb'); return; } location.hash = '#/feedback?list=1'; setTimeout(() => $('#fbText')?.focus(), 300); return; } openPost(posts[+k.slice(1)].id); },
      life: (() => { const dr = Array.from({ length: COARSE ? 50 : 100 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 500 + Math.random() * 300 })); return (g, now, dt) => { g.clearRect(0, 0, W, H); g.strokeStyle = 'rgba(190,200,255,.25)'; g.lineWidth = 1.2; g.beginPath(); for (const d of dr) { d.y += d.v * dt; d.x -= d.v * dt * 0.15; if (d.y > H) { d.y = -20; d.x = Math.random() * (W + 100); } g.moveTo(d.x, d.y); g.lineTo(d.x - 3, d.y + 16); } g.stroke(); }; })(),
    });
    if (ok) fbSeenNow?.();
  }

  // =================================================================================================
  // THE SETS LANTERN WALL
  // =================================================================================================
  function paintLanterns(g) {
    const r = mulberry(8), sk = g.createLinearGradient(0, 0, 0, 300); sk.addColorStop(0, '#05040e'); sk.addColorStop(1, '#1a1030'); g.fillStyle = sk; g.fillRect(XL, 0, XW, 300);
    glow(g, 1380, 90, 180, 'rgba(220,210,255,A)', 0.25); g.fillStyle = '#f4f0ff'; g.beginPath(); g.arc(1380, 90, 40, 0, 7); g.fill();
    g.fillStyle = '#120a08'; g.beginPath(); g.moveTo(XL, 80); g.lineTo(0, 70); g.quadraticCurveTo(800, 20, W, 70); g.lineTo(XL + XW, 80); g.lineTo(XL + XW, 100); g.lineTo(XL, 100); g.fill();
    const wl = g.createLinearGradient(0, 100, 0, 760); wl.addColorStop(0, '#24140c'); wl.addColorStop(1, '#3a2214'); g.fillStyle = wl; g.fillRect(XL, 100, XW, 660);
    for (let x = Math.floor(XL / 200) * 200; x < XL + XW; x += 200) { g.fillStyle = '#140a06'; g.fillRect(x - 8, 100, 16, 660); } for (const y of [108, 312, 522, 730]) { g.fillStyle = '#140a06'; g.fillRect(XL, y, XW, 12); }
    for (let i = 0; i < 400; i++) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect((XL + r() * XW), 100 + r() * 660, 1, 8 + r() * 30); }
    const fl = g.createLinearGradient(0, 760, 0, H); fl.addColorStop(0, '#2a2632'); fl.addColorStop(1, '#16141c'); g.fillStyle = fl; g.fillRect(XL, 760, XW, H - 760);
    for (const y of [120, 330, 540]) { g.strokeStyle = '#120806'; g.lineWidth = 3; g.beginPath(); g.moveTo(Math.floor(XL / 200) * 200, y - 34); for (let x = Math.floor(XL / 200) * 200; x <= XL + XW; x += 200) g.quadraticCurveTo(x + 100, y - 14, x + 200, y - 34); g.stroke(); }
    sides(g, (X) => {
      for (const [row, y] of [[0, 120], [1, 330], [2, 540]]) for (const k of [110, 296, 482, 668]) { const x = X(k + (row % 2) * 40); pLantern(g, x, y + 70, 46, 62, '#c86a30', 0.35 + 0.15 * ((k + row) % 3)); }
      // stone toro on the floor
      const tx = X(380); shadowE(g, tx, 884, 70, 10); g.fillStyle = '#5a5a62'; g.fillRect(tx - 50, 860, 100, 22); g.fillRect(tx - 14, 790, 28, 72); g.fillRect(tx - 44, 776, 88, 18);
      g.fillStyle = '#6a6a74'; g.fillRect(tx - 34, 726, 68, 52); g.fillStyle = '#ffcf7a'; g.fillRect(tx - 18, 738, 36, 30); g.save(); g.globalCompositeOperation = 'lighter'; glow(g, tx, 752, 90, 'rgba(255,180,90,A)', 0.4); g.restore();
      g.fillStyle = '#4a4a52'; g.beginPath(); g.moveTo(tx - 64, 728); g.lineTo(tx, 690); g.lineTo(tx + 64, 728); g.fill(); g.fillRect(tx - 6, 676, 12, 16);
    });
  }
  function lanternRoom() {
    const all = SETS.map((s) => ({ s, got: setProgress(s), n: s.members.length }));
    const started = all.filter((x) => x.got).sort((a, b) => b.got / b.n - a.got / a.n || b.n - a.n), rest = all.filter((x) => !x.got).sort((a, b) => b.n - a.n);
    const wall = [...started, ...rest].slice(0, 24), ROWS = [120, 330, 540];
    room({
      cls: 'w-lant', bg: '#07050a', title: 'SETS', sub: `提灯 · ${fmt(Object.keys(S.setsDone).length)} of ${fmt(SETS.length)} complete · each lantern fills as you collect`, list: '#/sets?list=1', back: ['#/collection', '← Collection'], paint: paintLanterns, d3: ['lant', { f: wall.map((x) => (x.got >= x.n ? 1 : Math.min(0.95, Math.round((x.got / x.n) * 20) / 20 || 0.05 * Math.sign(x.got)))) }, { '.w-lanw': 5.6 }], first: 'l0', order: wall.map((_, i) => `l${i}`),
      info: Object.fromEntries(wall.map((x, i) => [`l${i}`, () => ({ t: `🏮 ${esc(seriesName(x.s))}`, p: x.got >= x.n ? 'Set complete. The lantern burns at full light.' : x.got ? `${x.n - x.got} more to light it fully.` : 'Not started yet.', s: `${x.got} / ${x.n} collected`, c: '#ffb04a', btns: [{ t: 'Open', go: () => (location.hash = `#/set/${x.s.id}`) }, { t: 'All sets', go: () => (location.hash = '#/sets?list=1') }] })])),
      build(dom) {
        dom.innerHTML = wall.map((x, i) => { const y = ROWS[Math.floor(i / 8)], c = i % 8, lx = 70 + c * 186 + (Math.floor(i / 8) % 2) * 40, p = x.got / x.n; return `<div class="w-o w-lanw${p >= 1 ? ' full' : ''}" data-o="l${i}" style="left:${lx}px;top:${y}px;--p:${Math.max(0.06, p).toFixed(2)};--d:${(-i * 0.7).toFixed(1)}s;--oc:#ffb04a"><i class="cap t"></i><div class="body"><div class="light"></div><div class="ribs"></div><div class="ttl"><span>${esc(seriesName(x.s))}</span></div></div><i class="cap b"></i><span class="n">${x.got}/${x.n}</span>${p >= 1 ? '<i class="seal">完</i>' : ''}</div>`; }).join('');
      },
      act() {},
      life: (() => { const e = Array.from({ length: COARSE ? 20 : 40 }, () => ({ x: Math.random() * W, y: 760 * Math.random(), v: 10 + Math.random() * 16 })); return (g, now, dt) => { g.clearRect(0, 0, W, H); for (const p of e) { p.y -= p.v * dt; p.x += Math.sin(now / 700 + p.v) * 0.3; if (p.y < 80) { p.y = 760; p.x = Math.random() * W; } g.fillStyle = `rgba(255,${170 + (p.v * 3 | 0)},90,${0.35 + 0.3 * Math.sin(now / 300 + p.x)})`; g.fillRect(p.x, p.y, 2, 2); } }; })(),
    });
  }

  // =================================================================================================
  // THE FORGE (trade-up)
  // =================================================================================================
  function paintForge(g) {
    const r = mulberry(3), wl = g.createLinearGradient(0, 0, 0, 700); wl.addColorStop(0, '#120a0a'); wl.addColorStop(1, '#2a1410'); g.fillStyle = wl; g.fillRect(XL, 0, XW, 700);
    for (let i = 0; i < 260; i++) { const x = (XL + r() * XW), y = r() * 680, w = 30 + r() * 70, h = 20 + r() * 40; g.fillStyle = `rgba(${40 + r() * 30 | 0},${20 + r() * 14 | 0},${16 + r() * 10 | 0},.5)`; g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 2; g.stroke(); }
    g.fillStyle = '#8a1a14'; g.fillRect(200, 80, 1200, 30); g.fillStyle = '#1a0a06'; g.fillRect(240, 110, 26, 600); g.fillRect(1334, 110, 26, 600);
    const fl = g.createLinearGradient(0, 700, 0, H); fl.addColorStop(0, '#2a1a14'); fl.addColorStop(1, '#120a08'); g.fillStyle = fl; g.fillRect(XL, 700, XW, H - 700);
    g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 800, 520, 600, 'rgba(255,110,40,A)', 0.22); glow(g, 800, 560, 250, 'rgba(255,170,80,A)', 0.25); g.restore();
    g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.ellipse(800, 700, 200, 26, 0, 0, 7); g.fill();
    g.fillStyle = '#2a2224'; for (const dx of [-110, 0, 110]) { g.beginPath(); g.moveTo(800 + dx - 16, 600); g.lineTo(800 + dx + 16, 600); g.lineTo(800 + dx * 1.2 + 10, 700); g.lineTo(800 + dx * 1.2 - 10, 700); g.fill(); }
    const bw = g.createLinearGradient(640, 0, 960, 0); bw.addColorStop(0, '#4a3e40'); bw.addColorStop(0.4, '#6a5a5c'); bw.addColorStop(1, '#1a1416'); g.fillStyle = bw; g.beginPath(); g.moveTo(630, 540); g.quadraticCurveTo(800, 700, 970, 540); g.closePath(); g.fill(); outline(g, 3);
    const em = g.createRadialGradient(800, 540, 10, 800, 540, 160); em.addColorStop(0, '#ffd27a'); em.addColorStop(0.4, '#ff6a2a'); em.addColorStop(1, '#5a0e06'); g.fillStyle = em; g.beginPath(); g.ellipse(800, 540, 156, 20, 0, 0, 7); g.fill();
    g.strokeStyle = '#e8b848'; g.lineWidth = 3; g.beginPath(); g.ellipse(800, 540, 170, 26, 0, 0, 7); g.stroke();
    sides(g, (X, d) => {
      // tool rack
      const rx = X(220); g.fillStyle = '#3a2418'; g.fillRect(rx - 120, 250, 240, 16);
      for (let i = 0; i < 5; i++) { const x = rx - 90 + i * 45; g.fillStyle = '#5a3a24'; g.fillRect(x - 4, 266, 8, 150); g.fillStyle = '#4a4a54'; if (i % 2) g.fillRect(x - 20, 404, 40, 26); else { g.strokeStyle = '#4a4a54'; g.lineWidth = 6; g.beginPath(); g.moveTo(x, 410); g.lineTo(x - 12, 450); g.moveTo(x, 410); g.lineTo(x + 12, 450); g.stroke(); } }
      // hanging chains
      g.strokeStyle = '#3a3a44'; g.lineWidth = 4; for (const k of [300, 340]) { const cx = X(k); for (let y = 110; y < 360; y += 16) { g.beginPath(); g.ellipse(cx, y, 5, 8, 0, 0, 7); g.stroke(); } } g.fillStyle = '#4a4a54'; g.beginPath(); g.moveTo(X(300) - 10, 360); g.lineTo(X(300) + 10, 360); g.lineTo(X(300), 390); g.fill();
      // anvil
      const ax = X(190); shadowE(g, ax, 790, 110, 14); g.fillStyle = '#2a1a12'; g.fillRect(ax - 50, 720, 100, 70); const an = g.createLinearGradient(0, 640, 0, 720); an.addColorStop(0, '#6a6a78'); an.addColorStop(1, '#2a2a34'); g.fillStyle = an;
      g.beginPath(); g.moveTo(ax - 90 * d, 650); g.lineTo(ax + 70 * d, 650); g.quadraticCurveTo(ax + 130 * d, 652, ax + 150 * d, 666); g.lineTo(ax + 70 * d, 676); g.lineTo(ax + 40 * d, 700); g.lineTo(ax + 50 * d, 722); g.lineTo(ax - 60 * d, 722); g.lineTo(ax - 50 * d, 700); g.lineTo(ax - 90 * d, 680); g.closePath(); g.fill(); outline(g, 3);
      g.save(); g.globalCompositeOperation = 'lighter'; glow(g, ax, 600, 220, 'rgba(255,110,40,A)', 0.1); g.restore();
      // barrel + bucket
      const bx = X(380); shadowE(g, bx, 790, 70, 10); const br = g.createLinearGradient(bx - 56, 0, bx + 56, 0); br.addColorStop(0, '#3a1e10'); br.addColorStop(0.5, '#7a4a24'); br.addColorStop(1, '#2a140a'); g.fillStyle = br; g.beginPath(); g.moveTo(bx - 50, 640); g.quadraticCurveTo(bx - 62, 715, bx - 50, 790); g.lineTo(bx + 50, 790); g.quadraticCurveTo(bx + 62, 715, bx + 50, 640); g.closePath(); g.fill();
      g.fillStyle = '#2a2a30'; for (const y of [660, 770]) g.fillRect(bx - 54, y, 108, 8); g.fillStyle = '#1a2a3a'; g.beginPath(); g.ellipse(bx, 640, 50, 10, 0, 0, 7); g.fill();
    });
  }
  function forgeRoom() {
    // ten offering spots in an arc around the fire
    const half = [[-500, 556], [-478, 428], [-398, 308], [-262, 222], [-92, 182]], SL = [...half, ...half.map(([x, y]) => [-x, y]).reverse()].map(([x, y]) => [800 + x, y]);
    let burst = 0, R, busy = false;
    const rows = () => TIERS.slice(0, 6).map((t, i) => ({ i, n: spareSum(i) }));
    const pickOf = (t) => { const pick = [], sp = spares(t); for (const x of sp) for (let j = 0; j < x.k && pick.length < FUSE_N; j++) pick.push(x.c); return pick; };
    if (!rows()[tu.t]?.n) { const best = rows().find((r) => r.n >= FUSE_N) || rows().find((r) => r.n); if (best) tu.t = best.i; }
    const info = {
      fire: () => { const p = pickOf(tu.t), ready = p.length >= FUSE_N; return { t: '🔥 The forge', p: `${FUSE_N} spare ${TIERS[tu.t].name} copies in, 1 random ${TIERS[tu.t + 1].name} out. You always keep ${tuKeep() === 1 ? 'one copy' : `${tuKeep()} copies`} of every card and every rare finish.`, s: ready ? `Ready · trade-ups so far: ${fmt(S.fuses || 0)}` : `Need ${FUSE_N - p.length} more spare ${TIERS[tu.t].name}`, b: 'Forge', c: '#ff6a2a', off: !ready || busy }; },
      tray: () => ({ t: `🎴 Spare ${TIERS[tu.t].name} cards`, p: 'Pick which rarity to forge. Options (copies to keep, favourites, fuse everything) are in List view.', s: `${fmt(spareSum(tu.t))} spare`, c: TIER_HEX[tu.t], btns: rows().filter((r) => r.n).map((r) => ({ t: `${TIERS[r.i].kanji} ${TIERS[r.i].name} · ${fmt(r.n)}`, go: () => { tu.t = r.i; fill(); R.select('tray', false); } })).concat(rows().some((r) => r.n) ? [] : [{ t: 'No spares yet', go: () => {}, off: true }]) }),
    };
    function fill() {
      const p = pickOf(tu.t), dom = $('.w-dom', R.stage);
      $$('.w-slot', dom).forEach((sl, i) => { const c = p[i]; sl.classList.toggle('full', !!c); sl.style.setProperty('--tc', TIER_HEX[tu.t]); sl.innerHTML = c ? `<i class="w-cardi" style="background-image:url('${esc(c.img)}')"></i>` : ''; if (c && !reduce()) sl.firstChild.animate([{ opacity: 0, transform: 'translateY(60px) scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 400, delay: i * 50, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'backwards' }); });
      $('#wTray', dom).innerHTML = spares(tu.t).slice(0, 12).map((x) => `<i class="w-tc" style="--tc:${TIER_HEX[x.c.t]};background-image:url('${esc(x.c.img)}')">${x.k > 1 ? `<b>×${x.k}</b>` : ''}</i>`).join('') || '<span class="w-empty">No spare cards of this rarity</span>';
      $('#wHint', dom).textContent = p.length >= FUSE_N ? 'Ready. Tap the fire, then Forge.' : `${FUSE_N - p.length} more spare ${TIERS[tu.t].name} needed`;
    }
    function forge() {
      const t = tu.t, pick = pickOf(t); if (pick.length < FUSE_N || busy || opening) return; busy = true;
      consume(pick); const x = fuseResult(t); persist(); sfx.rumble?.(2);
      $$('.w-slot', R.stage).forEach((sl, i) => { const ci = sl.firstChild; if (!ci) return; ci.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${800 - SL[i][0]}px, ${540 - SL[i][1]}px) scale(.2) rotate(${360 * (i % 2 ? 1 : -1)}deg)`, opacity: 0.2 }], { duration: reduce() ? 1 : 700, delay: reduce() ? 0 : i * 60, easing: 'ease-in', fill: 'forwards' }); });
      setTimeout(() => { burst = performance.now(); sfx.sample?.('lightning', { gain: 0.35, rate: 0.9 }); }, reduce() ? 0 : 900);
      setTimeout(() => {
        const rv = $('#wReveal', R.stage), fl = $('.w-flashf', R.root); fl.animate([{ opacity: 0 }, { opacity: 0.9 }, { opacity: 0 }], { duration: 700 });
        rv.style.setProperty('--tc', TIER_HEX[x.c.t]); rv.style.backgroundImage = `url('${x.c.img}')`; $('small', rv).textContent = `${x.isNew ? 'NEW · ' : ''}${x.fin !== 'n' ? FIN[x.fin].name + ' · ' : ''}${TIERS[x.c.t].name} · ${x.c.name}`;
        rv.classList.remove('up'); void rv.offsetWidth; rv.classList.add('up'); sfx.sample?.('victory', { gain: 0.4 }); sfx.reveal?.(x.c.t);
        checkAch(); flushAch(); tickShards?.();
        setTimeout(() => { busy = false; fill(); R.select('fire', false); }, 1400);
      }, reduce() ? 50 : 1700);
    }
    R = room({
      cls: 'w-forge', bg: '#0a0505', title: 'THE FORGE', sub: `鍛冶 · ${FUSE_N} spares of one rarity in, 1 of the next out`, list: '#/tradeup?list=1', back: ['#/collection', '← Collection'], paint: paintForge, d3: ['forge', { sl: SL }, { '.w-slot': 6.9, '[data-o=fire]': 6.5, '[data-o=tray]': 4.3, '.w-hint2': 4.3 }], first: 'tray', order: ['tray', 'fire'], info,
      build(dom) {
        let h = SL.map(([x, y], i) => `<div class="w-slot" data-i="${i}" style="left:${x}px;top:${y}px"></div>`).join('');
        h += `<div class="w-o" data-o="fire" style="left:620px;top:380px;width:360px;height:320px;--oc:#ff6a2a"></div>`;
        h += `<div class="w-o" data-o="tray" style="left:250px;top:756px;width:1100px;height:140px;--oc:#3aa0ff"><div class="w-trayr" id="wTray"></div></div>`;
        h += `<div class="w-reveal" id="wReveal"><small></small></div><span class="w-hint2" id="wHint"></span>`;
        dom.innerHTML = h;
      },
      act(k) { if (k === 'fire') forge(); },
      life(g, now, dt) {
        g.clearRect(0, 0, W, H); const big = Math.max(0, 1 - (now - burst) / 1400);
        g.save(); g.globalCompositeOperation = 'lighter';
        if (!R.d3 || big > 0) for (let k = 0; k < 9; k++) { const x = 800 + Math.sin(now / 300 + k * 2) * 90 * (k / 9), hg = (70 + Math.sin(now / 120 + k) * 20) * (1 + big * 2.5), f = g.createRadialGradient(x, 540 - hg * 0.4, 4, x, 540 - hg * 0.3, hg * 0.8); f.addColorStop(0, 'rgba(255,230,160,.5)'); f.addColorStop(0.5, 'rgba(255,120,40,.25)'); f.addColorStop(1, 'rgba(255,60,20,0)'); g.fillStyle = f; g.beginPath(); g.ellipse(x, 540 - hg * 0.4, 40 + big * 30, hg * 0.6, 0, 0, 7); g.fill(); }
        for (let i = 0; i < (COARSE ? 18 : 36); i++) { const ph = (now / 900 + i * 0.37) % 1, x = 800 + Math.sin(i * 12.9) * 120 * (1 + big), y = 540 - ph * (240 + big * 300); g.fillStyle = `rgba(255,${150 + (1 - ph) * 100 | 0},80,${1 - ph})`; g.fillRect(x + Math.sin(now / 200 + i) * 10, y, 2.5, 2.5); }
        g.restore(); void dt;
      },
    });
    R.root.insertAdjacentHTML('beforeend', '<div class="w-flashf"></div>'); fill();
    sfx.preload?.(['lightning', 'victory']);
  }

  // ---------- routing: called by the router before the classic pages ----------
  window.worldRoute = (parts, params) => {
    if (S.settings.simple || params.get('list') || !isUnl('street')) return false;
    const [a, b] = parts;
    if (a === 'play' && !b) { street(); return true; }
    if (a === 'battle' && !b && isUnl('battle')) { roomed(dojo); return true; }
    if (a === 'draft' && !b && isUnl('draft')) { roomed(hall); return true; }
    if (a === 'draft' && b === 'kiosk' && isUnl('draft')) { roomed(kiosk); return true; }
    if (a === 'arcade' && !b && isUnl('arcade')) { roomed(arcadeRoom); return true; }
    if (a === 'profile') { roomed(profileRoom); return true; }
    if (a === 'feedback' && !params.get('card')) { roomed(boardRoom); return true; }
    if (a === 'sets') { roomed(lanternRoom); return true; }
    if (a === 'tradeup') { roomed(forgeRoom); return true; }
    return false;
  };
})();
