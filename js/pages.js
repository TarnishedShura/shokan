/* SHŌKAN · Home, collection, sets, profile, achievements, missions, trade-up, binder, cosmetics, montage, crafting, inspect. Plain scripts sharing one scope: load order is set in index.html. */
'use strict';
// ---------- pages ----------
const main = () => $('#main');
let refresh = () => {};
function heroHTML() {
  return `${eventHTML()}<section class="hero"><div class="hero-l"><h1>Summon the <em>whole</em> anime world.</h1><p>Rip open packs of the ${fmt(CHARS.length)} most-loved anime characters on AniList. Rarer for more popular faces. You earn a free pack’s worth of shards every 10 minutes.</p></div>

    <div class="hero-r">${unl() ? `<span class="muted small" style="font-weight:800;letter-spacing:.12em">PACKS READY</span><div class="inf">∞</div><span class="muted small">Playtest mode: unlimited packs. Every pack holds 5 cards. Watch for Holo, Full Art, Alt Color and Signed finishes.</span>`
      : `<span class="muted small" style="font-weight:800;letter-spacing:.12em">欠片 SHARDS</span><div class="inf sh">${fmt(S.shards)}</div><span class="muted small">A pack costs ${PACK_COST}. You earn ${EARN} every 10 minutes (up to ${fmt(CAP)}), plus more for duplicates.</span>`}</div>
    <div class="carousel" id="carousel" tabindex="0" role="listbox" aria-label="Pack type: drag or use arrow keys to spin, Enter to open"><div class="ring">${PACKS.map((p, i) => `<div class="cslot" data-i="${i}" style="--pg:${p.g}" role="option" aria-label="${esc(p.name)} pack"><div class="cspin">${packHTML(0, p)}</div></div>`).join('')}</div></div>
    <div class="pack-label" id="packLabel"></div>
    <div class="open-row"><button class="btn neon" data-open="1">Open pack</button>${multiOpts().map((k) => `<button class="btn cyan" data-open="${k}">${multiLabel(k)}</button>`).join('')}</div><div class="pity" id="pityBar"></div></section>`;
}
// ---------- the pack carousel: a ring of packs seen from above; drag to spin, it coasts and snaps ----------
function initCarousel(box) {
  const ring = $('.ring', box), slots = $$('.cslot', ring), N = slots.length, STEP = 360 / N, R = () => Math.min(600, Math.max(150, box.clientWidth * 0.4)), TILT = 24;
  const packs = slots.map((sl) => physBody($('.pack', sl), packRender));
  const LITE = matchMedia('(pointer: coarse)').matches;
  let a = -curPack().i * STEP, v = 0, target = a, drag = null, raf = 0, last = 0, shown = -1, lastTick = Math.round(-a / STEP);
  const idx = () => ((Math.round(-a / STEP) % N) + N) % N;
  const label = () => {
    const p = PACKS[idx()]; if (shown === p.i) return; shown = p.i;
    if (S.packSel !== p.k) { S.packSel = p.k; persist(); }
    $('#packLabel').innerHTML = `<b style="--pg:${p.g}">${p.kanji} ${esc(p.name)}</b><span>${p.desc}${p.pool.length < CHARS.length ? ` ${fmt(p.pool.length)} characters.` : ''}</span><span class="pc">${unl() ? 'Free while unlimited is on' : `${fmt(costOf(p))} 欠片 per pack${costOf(p) < p.cost ? ' (sale!)' : ''}`}</span>`;
    slots.forEach((sl, i) => sl.setAttribute('aria-selected', i === p.i));
    tickShards();
  };
  const paint = () => {
    const r = R();
    ring.style.transform = `translateZ(${-r * 0.95}px) rotateX(${-TILT}deg) rotateY(${a}deg)`;
    slots.forEach((sl, i) => {
      const rel = ((i * STEP + a) % 360 + 540) % 360 - 180, f = Math.cos(rel * Math.PI / 180);
      sl.style.transform = `rotateY(${i * STEP}deg) translateZ(${r}px) rotateY(${-(i * STEP + a)}deg) rotateX(${TILT}deg)`; // stays upright and faces you
      // opacity only (no per-frame filters): far packs fade into the dark, which phones and tablets can draw smoothly
      sl.style.opacity = (0.3 + 0.7 * ((f + 1) / 2) ** 1.4).toFixed(3);
      const z = Math.round(f * 100) + 100; if (sl._z !== z) { sl._z = z; sl.style.zIndex = z; }
      sl.classList.toggle('front', Math.abs(rel) < STEP / 2);
      if (!LITE || (!box.classList.contains('spin') && Math.abs(rel) < STEP / 2)) packs[i].el.style.setProperty('--gx', `${50 - rel * 1.4}%`); // the foil shine sweeps as the ring turns
    });
    const n = Math.round(-a / STEP); if (n !== lastTick) { lastTick = n; sfx.tap(); }
    label();
  };
  const tick = (now) => {
    raf = 0; if (!box.isConnected) { window.SCENE?.hold(false); return; }
    const dt = Math.min(40, now - (last || now)); last = now;
    if (!drag) {
      if (Math.abs(v) > 0.04) { a += v * dt; v *= Math.exp(-dt / 420); target = Math.round(a / STEP) * STEP; }
      else { v = 0; const k = 1 - Math.exp(-dt / 110); a += (target - a) * k; if (Math.abs(target - a) < 0.02) { a = target; twirl(); } }
    }
    paint();
    if (drag || v || a !== target) raf = requestAnimationFrame(tick); else { last = 0; window.SCENE?.hold(false); box.classList.remove('spin'); if (LITE) paint(); }
  };
  let spun = idx();
  const twirl = () => { const i = idx(); if (i === spun || reduce()) { spun = i; return; } spun = i; const w = $('.cspin', slots[i]); w.getAnimations().forEach((x) => x.cancel()); w.animate([{ transform: 'rotateY(0) translateY(0)' }, { transform: 'rotateY(200deg) translateY(-18px)', offset: 0.55 }, { transform: 'rotateY(360deg) translateY(0)' }], { duration: 750, easing: 'cubic-bezier(.3,.7,.3,1)' }); sfx.whoosh(); };
  const go = () => { if (!raf) { raf = requestAnimationFrame(tick); window.SCENE?.hold(true); box.classList.add('spin'); } }; // the city freezes while the wheel turns
  const spinTo = (i) => { const cur = Math.round(-a / STEP), d = ((i - ((cur % N) + N) % N) % N + N + N / 2) % N - N / 2; target = -(cur + Math.round(d)) * STEP; v = 0; go(); };
  box.addEventListener('pointerdown', (e) => {
    e.preventDefault(); sfx.unlock(); box.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, sx: e.clientX, t: performance.now(), moved: 0, slot: e.target.closest('.cslot') }; v = 0; go();
  });
  box.addEventListener('pointermove', (e) => {
    if (!drag) { const f = e.target.closest('.cslot.front'); if (f && e.pointerType === 'mouse') packs[+f.dataset.i].aim(e.clientX, e.clientY, 0.8); else packs.forEach((p) => p.hover && p.rest()); return; }
    const now = performance.now(), dx = e.clientX - drag.x, dt = Math.max(8, now - drag.t), da = dx * 0.32;
    a += da; v = v * 0.5 + (da / dt) * 0.5; drag.x = e.clientX; drag.t = now; drag.moved += Math.abs(dx);
    packs.forEach((p) => p.hover && p.rest());
  });
  const up = () => {
    if (!drag) return; const d = drag; drag = null;
    if (performance.now() - d.t > 80) v = 0;
    if (d.moved < 6 && d.slot) { const i = +d.slot.dataset.i; if (i === idx() && Math.abs(target - a) < 1) openPacks(1); else spinTo(i); }
    go();
  };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('pointerleave', () => packs.forEach((p) => p.rest()));
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); spinTo((idx() + (e.key === 'ArrowRight' ? 1 : -1) + N) % N); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPacks(1); }
  });
  addEventListener('resize', () => { if (box.isConnected) paint(); });
  paint();
}
function statsHTML() {
  const st = stats();
  return `<div class="stats"><div class="stat"><b>${(st.unique / CHARS.length * 100).toFixed(1)}%</b><span>Collected (${fmt(st.unique)} / ${fmt(CHARS.length)})</span><div class="bar" style="margin-top:8px"><i style="width:${st.unique / CHARS.length * 100}%"></i></div></div>
    <div class="stat"><b>${fmt(st.holos)}</b><span>With a rare finish</span></div><div class="stat"><b>${fmt(st.score)}</b><span>Collection points</span></div>
    <div class="stat"><b>${fmt(st.sets)} / ${fmt(SETS.length)}</b><span>Sets complete</span></div><div class="stat"><b>${fmt(S.packs)}</b><span>Packs opened</span></div></div>`;
}
function ownedStacks() {
  const out = [];
  for (const id in S.owned) { const c = BY_ID.get(+id), o = S.owned[id]; if (!c) continue; for (const f of FINS) if (o[f.k]) out.push({ c, fin: f.k, count: o[f.k], fav: !!o.fav[f.k], last: o.lastF?.[f.k] || o.last }); }
  return out;
}
// ---------- the pack shop: a painted backdrop behind the pack wheel (static, painted on load and resize) ----------
function shopBackdrop(hero) {
  if (!hero) return; let bg = $('.shop-bg', hero);
  if (!bg) { hero.insertAdjacentHTML('afterbegin', '<div class="shop-bg" aria-hidden="true"><canvas></canvas><i class="shop-dais"></i></div>'); bg = $('.shop-bg', hero); }
  const box = $('#carousel', hero), cv = $('canvas', bg), hr = hero.getBoundingClientRect(), br = box.getBoundingClientRect();
    const top = 0, w = document.documentElement.clientWidth, h = hr.height + 60, L = Math.max(0, hr.left), Rr = Math.min(w, hr.right); bg.style.top = `${top}px`; bg.style.height = `${h}px`;
  const D = Math.min(matchMedia('(pointer: coarse)').matches ? 1.25 : 2, devicePixelRatio || 1); cv.width = Math.round(w * D); cv.height = Math.round(h * D);
  const g = cv.getContext('2d'); g.setTransform(D, 0, 0, D, 0, 0);
  const cx = w / 2, dy = br.top - hr.top + br.height * 0.8, rx = Math.max(110, Math.min((br.width || hr.width) * 0.5, 700)), ry = rx * 0.17, fl = Math.max(h * 0.42, dy - ry * 3.2);
  const r = (() => { let a = 99; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
  const glow = (x, y, rad, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0)); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
  // back wall
  const wl = g.createLinearGradient(0, 0, 0, fl); wl.addColorStop(0, '#07040f'); wl.addColorStop(1, '#1a0f2e'); g.fillStyle = wl; g.fillRect(0, 0, w, fl);
  for (let x = 0; x < w; x += 46) { g.fillStyle = 'rgba(255,255,255,.018)'; g.fillRect(x, 0, 23, fl); }
  // the shop window behind the wheel, with the city outside
  const P0 = Math.max(26, L - 34), P1 = Math.min(w - 26, Rr + 34), wx = P0 + 40, ww = P1 - 40 - wx, wy = Math.min(fl - 120, Math.max(30, br.top - hr.top - 10)), wh = fl - wy - 18;
  const sk = g.createLinearGradient(0, wy, 0, wy + wh); sk.addColorStop(0, '#05061c'); sk.addColorStop(1, '#2a1650'); g.fillStyle = sk; g.fillRect(wx, wy, ww, wh);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`; g.fillRect(wx + r() * ww, wy + r() * wh * 0.4, 1.2, 1.2); }
  glow(wx + ww * 0.86, wy + wh * 0.28, 90, 'rgba(220,215,255,A)', 0.3); g.fillStyle = '#efeaff'; g.beginPath(); g.arc(wx + ww * 0.86, wy + wh * 0.28, Math.min(26, wh * 0.1), 0, 7); g.fill();
  for (let x = wx; x < wx + ww; x += 18 + r() * 26) { const bw = 18 + r() * 40, bh = wh * (0.25 + r() * 0.5); g.fillStyle = r() < 0.5 ? '#151438' : '#100f2e'; g.fillRect(x, wy + wh - bh, bw, bh); for (let y = wy + wh - bh + 6; y < wy + wh - 4; y += 9) for (let xx = x + 3; xx < x + bw - 3; xx += 6) if (r() < 0.25) { g.fillStyle = r() < 0.7 ? 'rgba(255,205,140,.75)' : 'rgba(140,230,255,.75)'; g.fillRect(xx, y, 3, 4); } }
  g.strokeStyle = 'rgba(180,190,255,.16)'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 60; i++) { const x = wx + r() * ww, y = wy + r() * wh; g.moveTo(x, y); g.lineTo(x - 3, y + 14); } g.stroke();
  g.fillStyle = 'rgba(8,4,18,.35)'; g.fillRect(wx, wy, ww, wh);
  g.fillStyle = '#120a1e'; g.fillRect(wx - 14, wy - 14, ww + 28, 14); g.fillRect(wx - 14, wy + wh, ww + 28, 14); g.fillRect(wx - 14, wy, 14, wh); g.fillRect(wx + ww, wy, 14, wh);
  for (let k = 1; k < 4; k++) g.fillRect(wx + (ww * k) / 4 - 3, wy, 6, wh);
  g.fillStyle = 'rgba(255,255,255,.05)'; g.beginPath(); g.moveTo(wx + ww * 0.1, wy); g.lineTo(wx + ww * 0.22, wy); g.lineTo(wx + ww * 0.05, wy + wh); g.lineTo(wx - ww * 0.07, wy + wh); g.fill();
  // neon pillars either side of the window
  for (const [px, col, txt] of [[P0, '#22e4ff', '召喚屋'], [P1, '#ff2e88', 'パック']]) {
    g.fillStyle = '#0c0716'; g.fillRect(px - 22, 0, 44, fl); g.save(); g.shadowColor = col; g.shadowBlur = 18; g.fillStyle = col; g.fillRect(px - 2, 0, 4, fl); g.restore();
    if (w < 700) continue; const sy = Math.max(70, wy - 160), sh = 34 * txt.length + 24; g.fillStyle = 'rgba(6,4,14,.92)'; g.beginPath(); g.roundRect(px - 24, sy, 48, sh, 6); g.fill(); g.save(); g.shadowColor = col; g.shadowBlur = 14; g.strokeStyle = col; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#fff'; g.font = "26px 'Yuji Syuku', serif"; g.textAlign = 'center'; [...txt].forEach((ch, i) => g.fillText(ch, px, sy + 42 + i * 34)); g.restore(); g.textAlign = 'left';
  }
  // shelves of pack boxes on both side walls
  const box1 = (x, y, p, s) => { const bw = 22 * s, bh = 32 * s, gr = g.createLinearGradient(x, y, x + bw, y + bh); gr.addColorStop(0, p.a); gr.addColorStop(1, p.b); g.fillStyle = gr; g.fillRect(x, y - bh, bw, bh); g.fillStyle = p.g; g.fillRect(x, y - bh, bw, 4 * s); g.fillRect(x + bw * 0.25, y - bh * 0.55, bw * 0.5, bh * 0.28); g.globalAlpha = 0.5; g.fillRect(x, y - 2 * s, bw, 2 * s); g.globalAlpha = 1; };
  for (const [x0, x1] of [[0, P0 - 30], [P1 + 30, w]]) {
    if (x1 - x0 < 60) continue; const rows = 5, sp = (fl - 70) / rows;
    for (let row = 0; row < rows; row++) { const y = 70 + sp * (row + 1) - 10; g.fillStyle = '#2a1830'; g.fillRect(x0, y, x1 - x0, 7); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x0, y + 7, x1 - x0, 6);
      const s = Math.min(1.3, sp / 46); for (let x = x0 + 14; x < x1 - 26 * s; x += 26 * s + 4) if (r() < 0.86) box1(x, y, PACKS[Math.floor(r() * PACKS.length)], s);
      const lg = g.createLinearGradient(0, y - sp + 14, 0, y); lg.addColorStop(0, 'rgba(255,200,140,.10)'); lg.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = lg; g.fillRect(x0, y - sp + 14, x1 - x0, sp - 14); }
  }
  // gacha capsule machines on wide screens
  if (P0 > 220) for (const mx of [Math.min(150, P0 * 0.4), w - Math.min(150, P0 * 0.4)]) {
    const my = fl + 8; g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.ellipse(mx, my + 6, 70, 12, 0, 0, 7); g.fill();
    g.fillStyle = '#c41a3a'; g.beginPath(); g.roundRect(mx - 50, my - 110, 100, 110, 10); g.fill(); g.fillStyle = '#e8e2f0'; g.fillRect(mx - 34, my - 86, 68, 30); g.fillStyle = '#1a1022'; g.beginPath(); g.arc(mx, my - 40, 14, 0, 7); g.fill(); g.fillStyle = '#ffe14d'; g.fillRect(mx - 3, my - 52, 6, 24);
    g.fillStyle = 'rgba(160,220,255,.18)'; g.beginPath(); g.arc(mx, my - 160, 58, 0, 7); g.fill(); g.strokeStyle = 'rgba(220,240,255,.5)'; g.lineWidth = 2; g.stroke();
    for (let i = 0; i < 16; i++) { const a = r() * Math.PI * 2, d = r() * 42; g.fillStyle = ['#ff2e88', '#22e4ff', '#ffe14d', '#3ee08f', '#b66bff'][i % 5]; g.beginPath(); g.arc(mx + Math.cos(a) * d, my - 150 + Math.abs(Math.sin(a)) * d * 0.7, 9, 0, 7); g.fill(); }
    g.fillStyle = '#c41a3a'; g.fillRect(mx - 30, my - 222, 60, 12); g.fillStyle = '#fff'; g.font = '800 11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('ガチャ', mx, my - 230); g.textAlign = 'left';
  }
  // floor: glossy perspective tiles with neon reflections
  const flg = g.createLinearGradient(0, fl, 0, h); flg.addColorStop(0, '#160c26'); flg.addColorStop(1, '#0a0614'); g.fillStyle = flg; g.fillRect(0, fl, w, h - fl);
  const vx = cx, vy = fl - (h - fl) * 1.6, xAt = (bx, y) => vx + (bx - vx) * (y - vy) / (h - vy);
  g.strokeStyle = 'rgba(182,107,255,.10)'; g.lineWidth = 1; for (let i = -40; i <= 40; i++) { const b = cx + i * 90; g.beginPath(); g.moveTo(xAt(b, fl), fl); g.lineTo(b, h); g.stroke(); }
  for (let y = fl + 8, k = 8; y < h; k *= 1.28, y += k) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.save(); g.globalCompositeOperation = 'lighter'; for (const [px, col] of [[P0, '34,228,255'], [P1, '255,46,136']]) { const rg = g.createLinearGradient(0, fl, 0, Math.min(h, fl + 260)); rg.addColorStop(0, `rgba(${col},.22)`); rg.addColorStop(1, `rgba(${col},0)`); g.fillStyle = rg; g.fillRect(px - 10, fl, 20, 260); } g.restore();
  g.fillStyle = '#0c0716'; g.fillRect(0, fl - 4, w, 6);
  // pendant lights and spotlight cones onto the dais
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const dx of [-0.55, 0, 0.55]) { const lx = cx + dx * rx * 0.9, ly = wy + 8; g.strokeStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.moveTo(lx, wy - 40); g.lineTo(lx, ly); g.stroke();
    const cone = g.createLinearGradient(0, ly, 0, dy); cone.addColorStop(0, 'rgba(255,225,170,.16)'); cone.addColorStop(1, 'rgba(255,225,170,0)'); g.fillStyle = cone; g.beginPath(); g.moveTo(lx - 10, ly); g.lineTo(lx + 10, ly); g.lineTo(lx + rx * 0.32, dy); g.lineTo(lx - rx * 0.32, dy); g.fill(); glow(lx, ly + 4, 40, 'rgba(255,230,180,A)', 0.6); }
  g.restore();
  // the dais the wheel stands on
  g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.ellipse(cx, dy + ry * 0.5, rx * 1.08, ry * 1.25, 0, 0, 7); g.fill();
  const dg = g.createLinearGradient(0, dy - ry, 0, dy + ry); dg.addColorStop(0, '#2a1840'); dg.addColorStop(1, '#120a20'); g.fillStyle = dg; g.beginPath(); g.ellipse(cx, dy, rx, ry, 0, 0, 7); g.fill();
  g.fillStyle = '#0a0614'; g.beginPath(); g.ellipse(cx, dy + 10, rx, ry, 0, 0, Math.PI); g.lineTo(cx - rx, dy); g.fill();
  g.save(); g.shadowColor = '#ff2e88'; g.shadowBlur = 16; g.strokeStyle = '#ff2e88'; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, dy, rx - 4, ry - 2, 0, 0, 7); g.stroke(); g.shadowColor = '#22e4ff'; g.strokeStyle = 'rgba(34,228,255,.7)'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, dy, rx * 0.78, ry * 0.78, 0, 0, 7); g.stroke(); g.restore();
  // keep the headline and shard count readable, and melt into the page below
  const tl = g.createLinearGradient(0, 0, w * 0.5, 0); tl.addColorStop(0, 'rgba(5,3,12,.7)'); tl.addColorStop(1, 'rgba(5,3,12,0)'); g.fillStyle = tl; g.fillRect(0, 0, w * 0.5, fl);
  const tr = g.createLinearGradient(w, 0, w * 0.55, 0); tr.addColorStop(0, 'rgba(5,3,12,.55)'); tr.addColorStop(1, 'rgba(5,3,12,0)'); g.fillStyle = tr; g.fillRect(w * 0.55, 0, w * 0.45, fl);
  g.save(); g.globalCompositeOperation = 'destination-out';
  const bt = g.createLinearGradient(0, h - 140, 0, h); bt.addColorStop(0, 'rgba(0,0,0,0)'); bt.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = bt; g.fillRect(0, h - 140, w, 140);
  const tp = g.createLinearGradient(0, 0, 0, 90); tp.addColorStop(0, 'rgba(0,0,0,1)'); tp.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = tp; g.fillRect(0, 0, w, 90); g.restore();
  Object.assign($('.shop-dais', bg).style, { left: `${cx - rx}px`, top: `${dy - ry}px`, width: `${rx * 2}px`, height: `${ry * 2}px` });
}
let shopRT = 0; addEventListener('resize', () => { clearTimeout(shopRT); shopRT = setTimeout(() => { const h = $('.hero'); if (h && $('.shop-bg', h)) shopBackdrop(h); }, 200); });
function pageHome() {
  const stacks = ownedStacks();
  const latest = [...stacks].sort((a, b) => b.last - a.last).slice(0, 16);
  const best = [...stacks].sort((a, b) => b.c.t - a.c.t || FIN[b.fin].i - FIN[a.fin].i || a.c.rank - b.c.rank).slice(0, 16);
  const near = SETS.map((s) => ({ s, got: setProgress(s) })).filter((x) => x.got && x.got < x.s.members.length).sort((a, b) => b.got / b.s.members.length - a.got / a.s.members.length || b.s.members.length - a.s.members.length).slice(0, 4);
  main().innerHTML = `${heroHTML()}${todayHTML()}<div class="section">${statsHTML()}</div>
    ${latest.length ? `<section class="section"><div class="sec-head"><h2>Latest pulls</h2><a href="#/collection?sort=recent">See all →</a></div><div class="scroller">${latest.map((x) => cardHTML(x.c, x)).join('')}</div></section>
    <section class="section"><div class="sec-head"><h2>Rarest in your binder</h2><a href="#/collection">Collection →</a></div><div class="scroller">${best.map((x) => cardHTML(x.c, x)).join('')}</div></section>` :
    `<section class="section empty">Your binder is empty. Tear open your first pack above.</section>`}
    ${missionsHTML()}
    ${bountyHTML()}
    ${near.length ? `<section class="section"><div class="sec-head"><h2>Almost complete</h2><a href="#/sets">All sets →</a></div><div class="sets">${near.map((x) => setTile(x.s)).join('')}</div></section>` : ''}`;
  initCarousel($('#carousel')); if (!S.settings.simple) requestAnimationFrame(() => shopBackdrop($('.hero')));
  $('[data-scroll]')?.addEventListener('click', (e) => $(e.currentTarget.dataset.scroll)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  tickShards();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-open]'); if (b) return openPacks(packN(b.dataset.open));
});

// collection
const col = { q: '', tiers: new Set(), show: 'owned', sort: 'rarity', fin: '', dupes: false, fav: false, page: 1 };
function colItems() {
  const q = col.q.trim().toLowerCase(), out = [];
  for (const c of CHARS) {
    if (col.tiers.size && !col.tiers.has(c.t)) continue;
    if (q && !(nameHit(c, q) || (c.native || '').includes(q) || seriesName(seriesOf(c)).toLowerCase().includes(q) || (seriesOf(c)?.title || '').toLowerCase().includes(q) || `#${c.rank}` === q)) continue;
    const o = own(c), n = tot(o);
    if (!n) { if (col.show === 'owned' || col.fin || col.dupes || col.fav) continue; out.push({ c, missing: true }); continue; }
    if (col.show === 'missing') continue;
    const fin = col.fin === 'any' ? bestFin(o) : col.fin || bestFin(o);
    if (col.fin === 'any' && fin === 'n') continue;
    if (col.fin && col.fin !== 'any' && !o[col.fin]) continue;
    const count = col.fin && col.fin !== 'any' ? o[col.fin] : n;
    if (col.dupes && count < 2) continue;
    if (col.fav && !anyFav(o)) continue;
    out.push({ c, fin, count, fav: anyFav(o), last: o.last });
  }
  const s = { rarity: (a, b) => b.c.t - a.c.t || a.c.rank - b.c.rank, rank: (a, b) => a.c.rank - b.c.rank, recent: (a, b) => (b.last || 0) - (a.last || 0) || a.c.rank - b.c.rank,
    copies: (a, b) => (b.count || 0) - (a.count || 0) || a.c.rank - b.c.rank, name: (a, b) => a.c.name.localeCompare(b.c.name) }[col.sort];
  return out.sort(s);
}
function pageCollection(params) {
  if (params.get('sort')) col.sort = params.get('sort');
  main().innerHTML = `<h1>Collection</h1><p class="sub">${fmt(stats().unique)} of ${fmt(CHARS.length)} characters · ${fmt(S.cards)} cards pulled</p>
    <div class="toolbar"><div class="row"><input class="field" id="cq" type="search" placeholder="Search a name, series or #rank" value="${esc(col.q)}" aria-label="Search">
      <select class="select" id="cshow" aria-label="Show"><option value="owned">Owned</option><option value="missing">Missing</option><option value="all">All characters</option></select>
      <select class="select" id="csort" aria-label="Sort"><option value="rarity">Rarest first</option><option value="rank">Most popular first</option><option value="recent">Newest pulls</option><option value="copies">Most copies</option><option value="name">A–Z</option></select></div>
      <div class="row">${TIERS.map((t, i) => `<button class="chip" style="--tc:${TIER_HEX[i]}" data-tier="${i}" aria-pressed="${col.tiers.has(i)}">${t.kanji} ${t.name}</button>`).join('')}
      <select class="select" id="cfin" aria-label="Finish" style="min-height:36px"><option value="">All finishes</option><option value="any">Any rare finish</option>${FINS.slice(1).map((f) => `<option value="${f.k}">${f.name}</option>`).join('')}</select><button class="chip" data-flag="dupes" aria-pressed="${col.dupes}">Duplicates</button><button class="chip" data-flag="fav" aria-pressed="${col.fav}">★ Favorites</button></div></div>
    <div class="found" id="cfound"></div><div class="grid" id="cgrid"></div><div class="pager" id="cpager"></div>`;
  $('#cshow').value = col.show; $('#csort').value = col.sort; $('#cfin').value = col.fin;
  $('#cfin').onchange = (e) => { col.fin = e.target.value; col.page = 1; draw(); };
  const draw = () => {
    const items = colItems(), pages = Math.max(1, Math.ceil(items.length / PAGE)); col.page = Math.min(col.page, pages);
    $('#cfound').textContent = `${fmt(items.length)} ${items.length === 1 ? 'card' : 'cards'}`;
    $('#cgrid').innerHTML = items.length ? items.slice((col.page - 1) * PAGE, col.page * PAGE).map((x) => cardHTML(x.c, x)).join('') : `<div class="empty" style="grid-column:1/-1">${S.cards ? 'No cards match these filters.' : 'No cards yet. Go open a pack!'}</div>`;
    $('#cpager').innerHTML = pages > 1 ? `<button class="btn sm" data-pg="-1" ${col.page === 1 ? 'disabled' : ''}>← Prev</button><span class="muted">Page ${col.page} of ${pages}</span><button class="btn sm" data-pg="1" ${col.page === pages ? 'disabled' : ''}>Next →</button>` : '';
  };
  let qt; $('#cq').oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { col.q = e.target.value; col.page = 1; draw(); }, 140); };
  $('#cshow').onchange = (e) => { col.show = e.target.value; col.page = 1; draw(); };
  $('#csort').onchange = (e) => { col.sort = e.target.value; col.page = 1; draw(); };
  $$('[data-tier]').forEach((b) => (b.onclick = () => { const t = +b.dataset.tier; col.tiers.has(t) ? col.tiers.delete(t) : col.tiers.add(t); b.setAttribute('aria-pressed', col.tiers.has(t)); col.page = 1; draw(); }));
  $$('[data-flag]').forEach((b) => (b.onclick = () => { const k = b.dataset.flag; col[k] = !col[k]; b.setAttribute('aria-pressed', col[k]); col.page = 1; draw(); }));
  $('#cpager').onclick = (e) => { const b = e.target.closest('[data-pg]'); if (!b) return; col.page += +b.dataset.pg; draw(); scrollTo({ top: 0, behavior: reduce() ? 'auto' : 'smooth' }); };
  draw(); refresh = draw;
}

// sets
function setTile(s) {
  const got = setProgress(s), total = s.members.length, done = !!S.setsDone[s.id];
  const faces = s.members.filter((c) => have(c)).sort((a, b) => b.t - a.t || a.rank - b.rank).slice(0, 5);
  return `<a class="set${done ? ' done' : ''}" href="#/set/${s.id}">${done ? '<span class="hanko">完全</span>' : ''}<h3>${esc(seriesName(s))}</h3>
    <div class="faces">${faces.length ? faces.map((c) => `<img src="${esc(c.img)}" alt="" loading="lazy">`).join('') : '<span class="none"></span>'}</div>
    <div class="bar"><i style="width:${got / total * 100}%"></i></div><div class="meta"><span>${got} / ${total}</span><span>${(s.format || s.type || '').replace(/_/g, ' ')}</span></div></a>`;
}
const setsState = { q: '', sort: 'progress', started: false };
function pageSets() {
  main().innerHTML = `<h1>Sets</h1><p class="sub">Every anime with ${MIN_SET}+ characters in the pool is a set. Collect them all for the 完全 seal.</p>
    <div class="toolbar"><div class="row"><input class="field" id="sq" type="search" placeholder="Search a series" value="${esc(setsState.q)}" aria-label="Search sets">
      <select class="select" id="ssort" aria-label="Sort sets"><option value="progress">Most complete</option><option value="size">Biggest</option><option value="name">A–Z</option></select>
      <button class="chip" id="sstarted" aria-pressed="${setsState.started}">Started only</button></div></div><div class="found" id="sfound"></div><div class="sets" id="slist"></div>`;
  $('#ssort').value = setsState.sort;
  const draw = () => {
    const q = setsState.q.trim().toLowerCase();
    let list = SETS.filter((s) => !q || seriesName(s).toLowerCase().includes(q) || s.title.toLowerCase().includes(q)).map((s) => ({ s, got: setProgress(s) }));
    if (setsState.started) list = list.filter((x) => x.got);
    list.sort({ progress: (a, b) => b.got / b.s.members.length - a.got / a.s.members.length || b.s.members.length - a.s.members.length, size: (a, b) => b.s.members.length - a.s.members.length, name: (a, b) => seriesName(a.s).localeCompare(seriesName(b.s)) }[setsState.sort]);
    $('#sfound').textContent = `${fmt(list.length)} sets · ${fmt(Object.keys(S.setsDone).length)} complete`;
    $('#slist').innerHTML = list.slice(0, 150).map((x) => setTile(x.s)).join('') || '<div class="empty" style="grid-column:1/-1">No sets match.</div>';
  };
  let qt; $('#sq').oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { setsState.q = e.target.value; draw(); }, 140); };
  $('#ssort').onchange = (e) => { setsState.sort = e.target.value; draw(); };
  $('#sstarted').onclick = (e) => { setsState.started = !setsState.started; e.target.setAttribute('aria-pressed', setsState.started); draw(); };
  draw(); refresh = draw;
}
function pageSet(id) {
  const s = SERIES.find((x) => x.id === id);
  if (!s) { main().innerHTML = '<div class="empty">That set doesn’t exist. <a href="#/sets">All sets</a></div>'; return; }
  const draw = () => {
    const got = setProgress(s), total = s.members.length, done = S.setsDone[s.id];
    main().innerHTML = `<div class="set-hero"><a href="#/sets" class="muted">← All sets</a><h1>${esc(seriesName(s))}</h1>${s.english && s.english !== s.title ? `<p class="sub">${esc(s.title)}</p>` : ''}
      <div class="bar"><i style="width:${got / total * 100}%${done ? ';background:linear-gradient(90deg,#ffe14d,#ffb02e)' : ''}"></i></div>
      <div class="row" style="justify-content:space-between"><b>${got} / ${total} collected${done ? ` · <span style="color:var(--yellow)">complete since ${dateStr(done)}</span>` : ''}</b><span class="muted small">Silhouettes are the ones you still need</span></div></div>
      <div class="grid">${s.members.map((c) => { const o = own(c); return cardHTML(c, tot(o) ? { fin: bestFin(o), count: tot(o), fav: anyFav(o) } : { missing: true }); }).join('')}</div>`;
  };
  draw(); refresh = draw;
}

// profile & settings
function pageProfile() {
  const st = stats();
  const tierOwned = TIERS.map((_, t) => CHARS.filter((c) => c.t === t && have(c)).length);
  main().innerHTML = `<h1>Your profile</h1>${lookHTML()}<div class="section">${statsHTML()}</div>
    <section class="section"><div class="sec-head"><h2>Showcase</h2><span class="muted small">Pin up to 5 cards from their popup</span></div>${shelfHTML()}</section>
    <section class="section"><details class="achd"><summary class="sec-head"><h2>Achievements</h2><span class="muted small">${fmt(Object.keys(S.ach || {}).length)} / ${ACH.length} unlocked</span><i class="achd-bar"><b style="width:${(Object.keys(S.ach || {}).length / ACH.length) * 100}%"></b></i></summary>${achHTML()}</details></section>
    ${cosHTML()}
    <section class="section panel"><h2 style="margin-bottom:14px">Rarity breakdown</h2><div class="tiers">${TIERS.map((t, i) => `<div class="tier-row" style="--tc:${TIER_HEX[i]}"><b>${t.kanji} ${t.name}</b><div class="bar"><i style="width:${tierOwned[i] / TIER_COUNT[i] * 100}%"></i></div><span>${fmt(tierOwned[i])} / ${fmt(TIER_COUNT[i])}</span></div>`).join('')}</div>
      <p class="muted small" style="margin:14px 0 0">Odds per card: ${TIERS.map((t, i) => `${t.name} ${pct(TIER_P[i])}`).join(' · ')}.<br>Finishes per card: ${FINS.slice(1).map((f) => `${f.name} ${pct(f.p)}`).join(' · ')}.</p></section>
    ${S.best.length ? `<section class="section"><div class="sec-head"><h2>Big pulls</h2><span class="muted small">Legendary and up, or Alt Color and Signed, newest first</span></div><div class="scroller">${S.best.slice(0, 20).map((b) => { const c = BY_ID.get(b.id); return c ? cardHTML(c, { fin: b.f || (b.h ? 'h' : 'n') }) : ''; }).join('')}</div></section>` : ''}
    ${devPanelHTML()}<div class="section settings-grid"><section class="panel"><h2>Settings</h2>
      <label class="toggle">Sound effects<input type="checkbox" id="setSound" ${S.settings.sound ? 'checked' : ''}></label>
      <label class="toggle">Volume<input type="range" id="setVol" min="0" max="1" step="0.05" value="${S.settings.volume}"></label>
      <label class="toggle">Music<input type="checkbox" id="setMusic" ${S.settings.music ? 'checked' : ''}></label>
      <label class="toggle">Music volume<input type="range" id="setMVol" min="0" max="1" step="0.05" value="${S.settings.musicVol}"></label>
      <label class="toggle">Montage for 10+ packs<input type="checkbox" id="setMont" ${S.settings.montage ? 'checked' : ''}></label>
      <label class="toggle">Tear packs open by hand<input type="checkbox" id="setTear" ${S.settings.tear ? 'checked' : ''}></label>
      <label class="toggle">Pull cards out by hand<input type="checkbox" id="setPull" ${S.settings.handpull ? 'checked' : ''}></label>
      <label class="toggle">Flip all cards automatically<input type="checkbox" id="setFlip" ${S.settings.autoflip ? 'checked' : ''}></label>
      <label class="toggle">Reduce animations<input type="checkbox" id="setMotion" ${S.settings.motion ? 'checked' : ''}></label>
      <label class="toggle" title="Show Play, Battle, Draft and Arcade as plain button pages instead of the street and rooms">Simple menus<input type="checkbox" id="setSimple" ${S.settings.simple ? 'checked' : ''}></label>
      <label class="toggle">Draft cinematics<select class="select" id="setCine">${[['full', 'Full'], ['short', 'Short'], ['off', 'Off']].map(([k, t]) => `<option value="${k}"${(S.settings.cine || 'full') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="toggle">Draft board<select class="select" id="setBoard">${[['socket', 'Card sockets'], ['manga', 'Manga frames']].map(([k, t]) => `<option value="${k}"${(S.settings.board || 'socket') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="toggle">Character names<select class="select" id="setJp"><option value="0">Romanized</option><option value="1"${S.settings.jpNames ? ' selected' : ''}>Japanese</option></select></label>
      <label class="toggle">Anime titles<select class="select" id="setRomaji"><option value="0">English</option><option value="1"${S.settings.romaji ? ' selected' : ''}>Romaji</option></select></label></section>
    <section class="panel" id="appPanel">${appHTML()}</section>
    <section class="panel"><h2>Your save</h2><p class="muted">Download your collection as a file, or load one back (for another browser or computer).</p>
      <div class="row"><button class="btn" id="exp">Download save</button><label class="btn">Load save<input type="file" id="imp" accept=".json,application/json" hidden></label></div>
      <p class="muted small" style="margin-top:18px">Start over: wipes every card in this browser.</p><button class="btn" id="wipe" style="border-color:rgba(255,46,136,.5);color:var(--pink)">Reset collection</button></section></div>`;
  const set = (k, v) => { S.settings[k] = v; persist(); sfx.config({ on: S.settings.sound, volume: S.settings.volume }); applyMotion(); };
  $('#setSound').onchange = (e) => { set('sound', e.target.checked); sfx.unlock(); sfx.tap(); };
  $('#setVol').oninput = (e) => set('volume', +e.target.value);
  $('#setVol').onchange = () => { sfx.unlock(); sfx.reveal(3); };
  $('#setTear').onchange = (e) => set('tear', e.target.checked);
  $('#setCine').onchange = (e) => set('cine', e.target.value); $('#setBoard').onchange = (e) => set('board', e.target.value);
  $$('input[type=range]').forEach(fillRange);
  $('#setPull').onchange = (e) => set('handpull', e.target.checked);
  const nameOpt = (k) => (e) => { S.settings[k] = e.target.value === '1'; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* ignore */ } location.reload(); };
  $('#setJp').onchange = nameOpt('jpNames'); $('#setRomaji').onchange = nameOpt('romaji');
  wireTrade(); wireApp(); wireLook(); wireDevPanel();
  $('#setMusic').onchange = (e) => { set('music', e.target.checked); musicSync(); };
  $('#setMVol').oninput = (e) => { set('musicVol', +e.target.value); musicSync(); };
  $('#setMont').onchange = (e) => set('montage', e.target.checked);
  $('#setFlip').onchange = (e) => set('autoflip', e.target.checked);
  $('#setMotion').onchange = (e) => { set('motion', e.target.checked); SCENE.refresh(); };
  $('#setSimple').onchange = (e) => set('simple', e.target.checked);
  $('#exp').onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
    a.download = `shokan-save-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  $('#imp').onchange = async (e) => {
    try { const d = JSON.parse(await e.target.files[0].text()); if (!d || typeof d.owned !== 'object') throw new Error(); S = Object.assign(blank(), d); S.settings = Object.assign(blank().settings, d.settings); migrate(); localStorage.setItem(SAVE_KEY, JSON.stringify(S)); toast('Save loaded'); route(); }
    catch { toast('That file isn’t a SHŌKAN save', true); }
  };
  let armed = 0;
  $('#wipe').onclick = (e) => {
    if (Date.now() - armed > 4000) { armed = Date.now(); e.target.textContent = 'Click again to wipe everything'; return; }
    const keep = S.settings; S = blank(); S.settings = keep; persist(); toast('Collection reset'); route();
  };
  refresh = () => {};
}

// ---------- showcase shelf ----------
const pinned = (id, f) => (S.showcase || []).some((x) => x.id === id && x.f === f);
function togglePin(id, f) {
  S.showcase ||= [];
  const i = S.showcase.findIndex((x) => x.id === id && x.f === f);
  if (i >= 0) S.showcase.splice(i, 1);
  else { if (S.showcase.length >= 5) { toast('Your shelf holds 5 cards: unpin one first', true); return; } S.showcase.push({ id, f }); }
  persist(); checkAch();
}
function shelfHTML() {
  const list = (S.showcase || []).map((x) => ({ c: BY_ID.get(x.id), f: x.f })).filter((x) => x.c);
  return `<div class="shelf">${list.length ? list.map((x, i) => `<div class="shelf-slot" style="--d:${i}">${cardHTML(x.c, { fin: x.f })}</div>`).join('') : '<p class="muted" style="grid-column:1/-1;text-align:center;margin:30px 0">Open a card you own and press <b>📌 Add to showcase</b>.</p>'}</div>`;
}

// ---------- achievements ----------
const ownedInTier = (t) => CHARS.reduce((a, c) => a + (c.t === t && have(c) ? 1 : 0), 0);
const ACH = [
  ['first', 'First rip', 'Open your first pack', 50, () => S.packs >= 1],
  ['p100', 'Pack rat', 'Open 100 packs', 200, () => S.packs >= 100],
  ['p1k', 'Pack hoarder', 'Open 1,000 packs', 500, () => S.packs >= 1000],
  ['p10k', 'Pack legend', 'Open 10,000 packs', 1500, () => S.packs >= 10000],
  ['u100', 'Starting a binder', 'Collect 100 characters', 150, () => stats().unique >= 100],
  ['u500', 'Serious collector', 'Collect 500 characters', 400, () => stats().unique >= 500],
  ['u1k', 'Archivist', 'Collect 1,000 characters', 800, () => stats().unique >= 1000],
  ['u2500', 'Curator', 'Collect 2,500 characters', 1500, () => stats().unique >= 2500],
  ['uall', 'Completionist', 'Collect every character', 5000, () => stats().unique >= CHARS.length],
  ['fh', 'Shiny!', 'Pull a Holo', 50, () => (S.finN?.[1] || 0) > 0],
  ['ffa', 'Edge to edge', 'Pull a Full Art', 100, () => (S.finN?.[2] || 0) > 0],
  ['falt', 'Remix', 'Pull an Alt Color', 200, () => (S.finN?.[3] || 0) > 0],
  ['fsig', 'Autograph', 'Pull a Signed card', 500, () => (S.finN?.[4] || 0) > 0],
  ['t4', 'Legend', 'Pull a Legendary', 150, () => (S.tierN?.[4] || 0) > 0],
  ['t5', 'Myth made real', 'Pull a Mythic', 400, () => (S.tierN?.[5] || 0) > 0],
  ['t6', 'Touched by a god', 'Pull a Divine', 1000, () => (S.tierN?.[6] || 0) > 0],
  ['all6', 'Pantheon', 'Own every Divine character', 3000, () => ownedInTier(6) === TIER_COUNT[6]],
  ['god', '神', 'Open a god pack', 500, () => (S.gods || 0) > 0],
  ['s1', 'Full set', 'Complete a set', 150, () => Object.keys(S.setsDone).length >= 1],
  ['s10', 'Set hunter', 'Complete 10 sets', 500, () => Object.keys(S.setsDone).length >= 10],
  ['s50', 'Set master', 'Complete 50 sets', 1500, () => Object.keys(S.setsDone).length >= 50],
  ['op', 'King of the Pirates', 'Complete the ONE PIECE set', 1000, () => SETS.some((s) => s.title === 'ONE PIECE' && S.setsDone[s.id])],
  ['holoset', 'Shining set', 'Own a whole set (3+) in Holo or better', 800, () => SETS.some((s) => s.members.every((c) => bestFin(own(c)) !== 'n' && have(c)))],
  ['fuse1', 'Alchemist', 'Trade up once', 100, () => (S.fuses || 0) >= 1],
  ['fuse100', 'Grand alchemist', 'Trade up 100 times', 1000, () => (S.fuses || 0) >= 100],
  ['shelf', 'On display', 'Fill your showcase shelf', 100, () => (S.showcase || []).length >= 5],
  ['daily', 'Busy day', 'Finish all 3 daily missions', 200, () => (S.dailyDone || 0) >= 1],
  ['streak7', 'Every day', 'Finish your daily missions 7 days in a row', 1000, () => (S.streak || 0) >= 7],
].map(([id, name, desc, reward, test]) => ({ id, name, desc, reward, test }));
var unlReady = false;
let achQueue = [];
function checkAch() {
  S.ach ||= {};
  for (const a of ACH) {
    if (S.ach[a.id]) continue;
    let ok = false; try { ok = a.test(); } catch { ok = false; }
    if (ok) { S.ach[a.id] = Date.now(); S.shards += a.reward; achQueue.push(a); }
  }
  if (achQueue.length) { persist(); if (!document.querySelector('.ov')) flushAch(); }
  if (unlReady) checkUnlocks();
}
function flushAch() {
  const q = achQueue; achQueue = [];
  q.slice(0, 3).forEach((a, i) => setTimeout(() => { toast(`🏆 ${a.name}: +${fmt(a.reward)} 欠片`); sfx.setDone(); }, i * 700));
  if (q.length > 3) setTimeout(() => toast(`🏆 +${q.length - 3} more achievements`), 2200);
  tickShards();
}
function achHTML() {
  S.ach ||= {};
  return `<div class="achs">${ACH.map((a) => { const t = S.ach[a.id]; return `<div class="ach${t ? ' got' : ''}"><span class="ai">${t ? '🏆' : '🔒'}</span><b>${esc(a.name)}</b><span>${esc(a.desc)}</span><small>${t ? `Unlocked ${dateStr(t)}` : `+${fmt(a.reward)} 欠片`}</small></div>`; }).join('')}</div>`;
}

// ---------- daily missions (3 a day, reset at local midnight) ----------
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
function seeded(seed) { let h = 2166136261; for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; }
const GENRE_PACKS = PACKS.filter((p) => p.genres);
const MISSION_KINDS = [
  (r) => { const g = [10, 25, 50][(r() * 3) | 0]; return { k: 'packs', goal: g, text: `Open ${g} packs`, reward: g === 10 ? 100 : g === 25 ? 200 : 300 }; },
  (r) => { const t = [2, 3, 4][(r() * 3) | 0], g = { 2: 5, 3: 2, 4: 1 }[t]; return { k: 'tier', p: t, goal: g, text: `Pull ${g} ${TIERS[t].name}-or-better card${g > 1 ? 's' : ''}`, reward: { 2: 150, 3: 250, 4: 400 }[t] }; },
  (r) => { const f = r() < 0.6 ? 1 : 2, g = f === 1 ? 3 : 1; return { k: 'fin', p: f, goal: g, text: `Pull ${g} ${FINS[f].name}-or-better finish${g > 1 ? 'es' : ''}`, reward: f === 1 ? 150 : 300 }; },
  (r) => { const p = GENRE_PACKS[(r() * GENRE_PACKS.length) | 0], g = r() < 0.5 ? 3 : 5; return { k: 'genre', p: p.k, goal: g, text: `Open ${g} ${p.name} packs`, reward: g === 3 ? 150 : 250 }; },
  (r) => { const g = r() < 0.5 ? 10 : 25; return { k: 'new', goal: g, text: `Collect ${g} new characters`, reward: g === 10 ? 150 : 300 }; },
  (r) => { const g = r() < 0.6 ? 1 : 3; return { k: 'fuse', goal: g, text: `Trade up ${g} time${g > 1 ? 's' : ''}`, reward: g === 1 ? 200 : 400 }; },
];
function daily() {
  const key = dayKey();
  if (S.daily?.key === key) return S.daily;
  const prev = S.daily, r = seeded('shokan' + key), kinds = MISSION_KINDS.map((f, i) => ({ f, o: r() })).filter((x) => !x.f.req || !unlReady || isUnl(x.f.req)).sort((a, b) => a.o - b.o).slice(0, 3);
  // the streak continues only if yesterday's missions were all finished
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (!(prev && prev.key === dayKey(y) && prev.bonus)) S.streak = prev?.key === key ? S.streak : 0;
  S.daily = { key, list: kinds.map((x) => ({ ...x.f(r), prog: 0, claimed: false })), bonus: false };
  persist();
  return S.daily;
}
function bumpMission(k, amt, test = () => true) {
  const d = daily(); let changed = false;
  for (const m of d.list) if (m.k === k && !m.claimed && m.prog < m.goal && test(m)) { m.prog = Math.min(m.goal, m.prog + amt(m)); changed = true; }
  return changed;
}
function onPulls(out, pk, n, gods) {
  S.gods = (S.gods || 0) + gods; if (pk.k === 'feat') S.featN = (S.featN || 0) + n;
  bumpMission('packs', () => n);
  bumpMission('genre', () => n, (m) => m.p === pk.k);
  bumpMission('tier', (m) => out.filter((x) => x.c.t >= m.p).length);
  bumpMission('fin', (m) => out.filter((x) => FIN[x.fin].i >= m.p).length);
  bumpMission('new', () => out.filter((x) => x.isNew === 'new').length);
  setTimeout(checkAch, 0);
}
function missionsHTML() {
  const d = daily(), all = d.list.every((m) => m.claimed), now = new Date(), mid = new Date(now); mid.setHours(24, 0, 0, 0);
  const left = mid - now, hh = Math.floor(left / 3600000), mm = Math.floor(left / 60000) % 60;
  return `<section class="section panel missions"><div class="sec-head"><h2>Daily missions</h2><span class="muted small">New missions in ${hh}h ${mm}m · streak ${S.streak || 0} 🔥</span></div>
    ${d.list.map((m, i) => `<div class="mission${m.claimed ? ' done' : ''}"><div><b>${esc(m.text)}</b><div class="bar"><i style="width:${m.prog / m.goal * 100}%"></i></div></div><span class="mp">${fmt(m.prog)} / ${fmt(m.goal)}</span>
      ${m.claimed ? '<span class="mc">✓</span>' : `<button class="btn sm${m.prog >= m.goal ? ' neon' : ''}" data-claim="${i}" ${m.prog >= m.goal ? '' : 'disabled'}>+${fmt(m.reward)} 欠片</button>`}</div>`).join('')}
    <div class="mission bonus${d.bonus ? ' done' : ''}"><div><b>Finish all three</b><span class="muted small"> · bonus + streak</span></div><span></span>${d.bonus ? '<span class="mc">✓</span>' : `<button class="btn sm${all ? ' neon' : ''}" data-claim="bonus" ${all ? '' : 'disabled'}>+300 欠片</button>`}</div></section>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-claim]'); if (!b) return;
  const d = daily();
  if (b.dataset.claim === 'bonus') { if (d.bonus || !d.list.every((m) => m.claimed)) return; d.bonus = true; S.shards += 300; S.streak = (S.streak || 0) + 1; S.dailyDone = (S.dailyDone || 0) + 1; }
  else { const m = d.list[+b.dataset.claim]; if (!m || m.claimed || m.prog < m.goal) return; m.claimed = true; S.shards += m.reward; }
  sfx.done(); persist(); checkAch(); tickShards(); refresh();
});

// ---------- trade-up: 10 spare copies of one tier become 1 card of the next ----------
const FUSE_N = 10;
// spare copies: normal copies above what you keep (Trade-up page setting, also used by training). Rare finishes count toward what you keep and are never used.
const tuKeep = () => S.settings.tuKeep || 1;
const spareN = (o) => {
  if (!o || (S.settings.tuFav && anyFav(o))) return 0;
  const rare = o.h + o.fa + o.alt + o.sig + (o.fas || 0);
  return Math.max(0, o.n - Math.max(0, tuKeep() - rare));
};
function spares(t) {
  const out = [];
  for (const c of CHARS) if (c.t === t) { const k = spareN(own(c)); if (k) out.push({ c, k }); }
  return out.sort((a, b) => b.k - a.k || b.c.rank - a.c.rank); // use the most-duplicated, least popular first
}
const spareSum = (t) => spares(t).reduce((a, x) => a + x.k, 0);
const tu = { t: 0, plan: null };
function pageTradeup() {
  const draw = () => {
    const rows = TIERS.slice(0, 6).map((t, i) => ({ i, n: spareSum(i) }));
    if (!rows[tu.t]) tu.t = 0;
    const pick = [], sp = spares(tu.t); for (const x of sp) for (let j = 0; j < x.k && pick.length < FUSE_N; j++) pick.push(x.c);
    const ready = pick.length >= FUSE_N, any = rows.some((r) => r.n >= FUSE_N), k = tuKeep();
    main().innerHTML = `<h1>Trade-up</h1><p class="sub">Fuse ${FUSE_N} spare copies of one tier into 1 random card of the next tier. Only extra normal copies are used: you always keep ${k === 1 ? 'one copy' : `${k} copies`} of every card, and every rare finish.</p>
      <section class="section panel tu-opts"><label class="toggle">Copies to keep of each card<select class="select" id="tuKeep">${[1, 2, 3].map((n) => `<option value="${n}"${n === k ? ' selected' : ''}>Keep ${n}</option>`).join('')}</select></label>
        <label class="toggle">Never use favorited cards<input type="checkbox" id="tuFav" ${S.settings.tuFav ? 'checked' : ''}></label>
        <p class="muted small">These also decide which copies card training can use.</p></section>
      <div class="row section">${rows.map((r) => `<button class="chip" style="--tc:${TIER_HEX[r.i]}" data-tu="${r.i}" aria-pressed="${r.i === tu.t}">${TIERS[r.i].kanji} ${TIERS[r.i].name} → ${TIERS[r.i + 1].name} · ${fmt(r.n)} spare</button>`).join('')}</div>
      <section class="section panel fuse"><div class="fuse-ring">${pick.map((c, i) => `<div class="fuse-card" style="--a:${i * 36}deg">${cardHTML(c, { tag: 'div' })}</div>`).join('')}${Array.from({ length: FUSE_N - pick.length }, (_, i) => `<div class="fuse-card empty" style="--a:${(pick.length + i) * 36}deg"></div>`).join('')}
        <div class="fuse-core" style="--tc:${TIER_HEX[tu.t + 1]}">${TIERS[tu.t + 1].kanji}</div></div>
        <div class="row" style="justify-content:center"><button class="btn neon" id="fuseBtn" ${ready ? '' : 'disabled'}>Fuse into ${/^[AEIOU]/.test(TIERS[tu.t + 1].name) ? 'an' : 'a'} ${TIERS[tu.t + 1].name}</button>${spareSum(tu.t) >= FUSE_N * 2 ? `<button class="btn cyan" data-plan="tier">Fuse all ${TIERS[tu.t].name}</button>` : ''}${any ? '<button class="btn cyan" data-plan="all">Fuse everything</button>' : ''}</div>
        <p class="muted small" style="text-align:center">${ready ? `Uses: ${[...new Set(pick.map((c) => c.name))].slice(0, 6).map(esc).join(', ')}${new Set(pick).size > 6 ? '…' : ''}` : `You need ${FUSE_N - pick.length} more spare ${TIERS[tu.t].name} copies.`} · Trade-ups so far: ${fmt(S.fuses || 0)}</p>
        ${tu.plan ? planHTML(tu.plan) : ''}</section>`;
    $$('[data-tu]').forEach((b) => (b.onclick = () => { tu.t = +b.dataset.tu; tu.plan = null; sfx.tap(); draw(); }));
    $('#tuKeep').onchange = (e) => { S.settings.tuKeep = +e.target.value; tu.plan = null; persist(); draw(); };
    $('#tuFav').onchange = (e) => { S.settings.tuFav = e.target.checked; tu.plan = null; persist(); draw(); };
    $('#fuseBtn')?.addEventListener('click', () => fuse(pick, tu.t));
    $$('[data-plan]').forEach((b) => (b.onclick = () => { tu.plan = b.dataset.plan === 'all' ? [0, 1, 2, 3, 4, 5] : [tu.t]; sfx.tap(); draw(); $('.tu-plan')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }));
    $('[data-plancancel]')?.addEventListener('click', () => { tu.plan = null; draw(); });
    $('[data-planok]')?.addEventListener('click', () => { const p = tu.plan; tu.plan = null; fuseAll(p); });
  };
  draw(); refresh = draw;
}
// preview: what the first pass will use per tier (new cards made by "everything" can be fused again in the same run)
function planHTML(tiers) {
  let copies = 0, cards = 0, made = 0;
  const lines = tiers.map((t) => { const sp = spares(t), n = spareSum(t), f = Math.floor(n / FUSE_N); if (!f) return '';
    copies += f * FUSE_N; made += f; let left = f * FUSE_N; for (const x of sp) { if (left <= 0) break; cards++; left -= x.k; }
    return `<li>${TIERS[t].kanji} ${fmt(f * FUSE_N)} ${TIERS[t].name} spares → <b>${fmt(f)} ${TIERS[t + 1].name}</b></li>`; }).join('');
  const k = tuKeep();
  return `<div class="tu-plan"><h3>Before you fuse</h3><ul>${lines}</ul>
    <p>Uses <b>${fmt(copies)}</b> copies of <b>${fmt(cards)}</b> cards and makes <b>${fmt(made)}</b> new cards${tiers.length > 1 ? ', plus more if the new cards can be fused too' : ''}.
    You keep at least ${k === 1 ? 'one copy' : `${k} copies`} of every card and every rare finish${S.settings.tuFav ? ', and favorited cards aren’t touched' : ''}.</p>
    <div class="row"><button class="btn neon" data-planok>Confirm</button><button class="btn" data-plancancel>Cancel</button></div></div>`;
}
function consume(list) { for (const c of list) { const o = own(c); o.n--; } }
function fuseResult(t) {
  const c = drawFrom(PACK.std, t + 1); const pool = c.t === t + 1 ? c : CHARS.find((x) => x.t === t + 1);
  const fin = rollFin(), o = (S.owned[pool.id] ??= { n: 0, h: 0, fa: 0, alt: 0, sig: 0, fas: 0, fav: {}, first: 0, last: 0 });
  const isNew = !tot(o) ? 'new' : fin !== 'n' && !o[fin] ? fin : '';
  const ts = Date.now() * 1000 + (S.seq++ % 1000); o[fin]++; o.got = (o.got ?? tot(o) - 1) + 1; o.first ||= ts; o.last = ts; (o.lastF ||= {})[fin] = ts;
  S.fuses = (S.fuses || 0) + 1; bumpMission('fuse', () => 1); addTitle(pool, 'Fused');
  if (pool.s >= 0) { const s = SERIES[pool.s]; if (s.members.length >= MIN_SET && !S.setsDone[s.id] && setProgress(s) === s.members.length) { S.setsDone[s.id] = Date.now(); toast(`🏮 Set complete: ${seriesName(s)}`); } }
  return { c: pool, fin, isNew };
}
async function fuse(pick, t) {
  if (pick.length < FUSE_N || opening) return;
  opening = true; sfx.unlock();
  const ring = $('.fuse-ring'), cards = $$('.fuse-card:not(.empty)', ring), core = $('.fuse-core', ring), [cx, cy] = centerOf(core);
  consume(pick); const x = fuseResult(t); persist();
  sfx.rumble(2);
  await Promise.all(cards.map((el, i) => { const [ex, ey] = centerOf(el); return el.animate([{ transform: getComputedStyle(el).transform, opacity: 1 }, { transform: `translate(${cx - ex}px, ${cy - ey}px) rotate(${360 + i * 20}deg) scale(0.2)`, opacity: 0.2 }], { duration: reduce() ? 1 : 700 + i * 40, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }).finished; }));
  core.animate([{ scale: 1, filter: 'brightness(1)' }, { scale: 1.6, filter: 'brightness(3)' }, { scale: 1, filter: 'brightness(1)' }], { duration: 400 });
  const ov = document.createElement('div'); ov.className = 'ov'; ov.innerHTML = '<div class="ov-top"></div><div class="ov-stage"></div><div class="ov-bottom"></div>'; document.body.append(ov);
  const fx = fxCanvas(ov); fx.burst(innerWidth / 2, innerHeight / 2, tierColors(x.c.t), 140, true);
  await specialReveal(ov, x, fx, new Promise(() => {}));
  fx.stop(); ov.remove(); opening = false; checkAch(); flushAch(); refresh();
}
function fuseAll(tiers) {
  if (opening) return;
  const got = [];
  for (const t of tiers) for (let guard = 0; guard < 20000; guard++) {
    const pick = [], sp = spares(t); for (const x of sp) for (let j = 0; j < x.k && pick.length < FUSE_N; j++) pick.push(x.c);
    if (pick.length < FUSE_N) break; consume(pick); got.push(fuseResult(t));
  }
  persist(); checkAch(); flushAch();
  if (!got.length) return refresh();
  const ov = document.createElement('div'); ov.className = 'ov'; ov.innerHTML = '<div class="ov-top"></div><div class="ov-stage"></div><div class="ov-bottom"></div>'; document.body.append(ov);
  opening = true;
  const done = () => { ov.remove(); document.body.style.overflow = ''; opening = false; refresh(); };
  showSummary(ov, got, 0, [], done, 0, 0, 0);
  $('.summary-head h2', ov).textContent = `Fused ${fmt(got.length)} times`;
  $('.sum-actions', ov).innerHTML = '<button class="btn cyan" data-closeov>Done</button>';
  $('[data-closeov]', ov).onclick = done;
}

// ---------- binder: a real book; drag a page to turn it ----------
const bind = { sort: 'rank', show: 'all', spread: 0 };
function binderItems() {
  let list = bind.show === 'owned' ? CHARS.filter((c) => have(c)) : CHARS.slice();
  const by = {
    rank: (a, b) => a.rank - b.rank,
    anime: (a, b) => seriesName(seriesOf(a)).localeCompare(seriesName(seriesOf(b))) || a.rank - b.rank,
    rarity: (a, b) => b.t - a.t || a.rank - b.rank,
    name: (a, b) => a.name.localeCompare(b.name),
    newest: (a, b) => (own(b)?.last || 0) - (own(a)?.last || 0) || a.rank - b.rank,
    fin: (a, b) => FIN[bestFin(own(b))].i - FIN[bestFin(own(a))].i || (have(b) ? 1 : 0) - (have(a) ? 1 : 0) || a.rank - b.rank,
  }[bind.sort];
  return list.sort(by);
}
function pageBinder() {
  const single = () => innerWidth < 760, per = () => (single() ? 9 : 18);
  let items = binderItems(), turning = false;
  const pages = () => Math.max(1, Math.ceil(items.length / per()));
  const pocket = (c) => (c ? `<div class="pocket${have(c) ? ' own' : ''}" style="--tc:${TIER_HEX[c.t]}">${have(c) && S.setsDone?.[seriesOf(c)?.id] ? '<i class="pk-set" title="Set complete">完</i>' : ''}${have(c) ? cardHTML(c, { fin: bestFin(own(c)), count: tot(own(c)), fav: anyFav(own(c)) }) : cardHTML(c, { missing: true })}</div>` : '<div class="pocket empty"></div>');
  // binder pictures load and decode right away so a turning page never shows blank cards
  const pageHTML = (pi) => { const a = pi * 9; return `<div class="pgrid">${Array.from({ length: 9 }, (_, i) => pocket(items[a + i])).join('')}</div><span class="pnum">${pi + 1}</span>`.replaceAll('loading="lazy" decoding="async"', 'decoding="sync"'); };
  main().innerHTML = `<div class="sec-head"><div><h1>Binder</h1><p class="sub">${fmt(stats().unique)} of ${fmt(CHARS.length)} pockets filled · ${fmt(Object.keys(S.setsDone || {}).length)} sets complete</p></div></div>
    <div class="bd-prog" role="presentation"><i style="width:${(stats().unique / CHARS.length * 100).toFixed(2)}%"></i></div>
    <div class="toolbar"><div class="row"><select class="select" id="bsort" aria-label="Sort"><option value="rank">Number (1–${fmt(CHARS.length)})</option><option value="anime">Anime A–Z</option><option value="rarity">Rarity</option><option value="fin">Best finish</option><option value="name">Name A–Z</option><option value="newest">Newest pulls</option></select>
      <select class="select" id="bshow" aria-label="Show"><option value="all">Every pocket (missing shown)</option><option value="owned">Only cards I own</option></select>
      <input class="field" id="bjump" type="search" placeholder="Jump to a name, anime or #rank" aria-label="Jump to" style="flex:1 1 220px"></div></div>
    <div class="book-wrap"><div class="book${single() ? ' single' : ''}" id="book"><div class="page left" id="pl"></div>${single() ? '' : '<div class="page right" id="pr"></div>'}<div class="spine"></div></div></div>
    <div class="pager"><button class="btn sm" id="bprev">← Prev</button><span class="bd-led" id="bpi"></span><button class="btn sm" id="bnext">Next →</button></div>
    <p class="muted small" style="text-align:center">Drag a page to turn it · arrow keys work too</p>`;
  $('#bsort').value = bind.sort; $('#bshow').value = bind.show;
  const book = $('#book');
  const render = () => {
    bind.spread = Math.max(0, Math.min(bind.spread, pages() - 1));
    const s = bind.spread;
    // load the pictures of the pages either side so a turn doesn't land on blank cards
    const pre = single() ? [s - 1, s + 1] : [s * 2 - 2, s * 2 - 1, s * 2 + 2, s * 2 + 3];
    pre.forEach((pi) => items.slice(pi * 9, pi * 9 + 9).forEach((c) => { if (c?.img && pi >= 0) new Image().src = c.img; }));
    if (single()) $('#pl').innerHTML = pageHTML(s);
    else { $('#pl').innerHTML = pageHTML(s * 2); $('#pr').innerHTML = pageHTML(s * 2 + 1); }
    $('#bpi').textContent = single() ? `Page ${s + 1} of ${fmt(pages())}` : `Pages ${s * 2 + 1}–${s * 2 + 2} of ${fmt(pages() * 2)}`;
    $('#bprev').disabled = s === 0; $('#bnext').disabled = s >= pages() - 1;
  };
  // a page leaf turns around the spine: forward from the right page, back from the left
  function makeLeaf(dir) {
    const s = bind.spread, ns = s + dir, leaf = document.createElement('div');
    leaf.className = `leaf ${dir > 0 ? 'fwd' : 'back'}${single() ? ' single' : ''}`;
    let front, back, under;
    if (single()) { front = pageHTML(dir > 0 ? s : ns); back = ''; under = pageHTML(dir > 0 ? ns : s); }
    else if (dir > 0) { front = pageHTML(s * 2 + 1); back = pageHTML(ns * 2); under = pageHTML(ns * 2 + 1); }
    else { front = pageHTML(s * 2); back = pageHTML(ns * 2 + 1); under = pageHTML(ns * 2); }
    leaf.innerHTML = `<div class="lf front page">${front}</div><div class="lf backf page">${back}</div><div class="lshade"></div>`;
    if (single()) { if (dir > 0) $('#pl').innerHTML = under; else { leaf.style.transform = `${LP}rotateY(-180deg)`; } }
    else (dir > 0 ? $('#pr') : $('#pl')).innerHTML = under;
    book.append(leaf);
    return { leaf, ns, sign: single() || dir > 0 ? -1 : 1, from: single() && dir < 0 ? -180 : 0 };
  }
  // each leaf carries its own perspective, so it always draws above the flat pages instead of slipping under them
  const LP = 'perspective(1800px) ';
  const setAng = (L, deg) => { L.leaf.style.transform = `${LP}rotateY(${deg}deg)`; $('.lshade', L.leaf).style.opacity = (Math.sin(Math.abs(deg) * Math.PI / 180) * 0.45).toFixed(3); };
  async function finishTurn(L, cur, done) {
    const end = done ? (L.from === -180 ? 0 : L.sign * 180) : L.from;
    const a = L.leaf.animate([{ transform: `${LP}rotateY(${cur}deg)` }, { transform: `${LP}rotateY(${end}deg)` }], { duration: reduce() ? 1 : 260 + Math.abs(end - cur) * 2.2, easing: 'cubic-bezier(.25,.8,.3,1)', fill: 'forwards' });
    if (done) setTimeout(() => sfx.flip(), 120);
    await a.finished;
    if (done) bind.spread = L.ns;
    L.leaf.remove(); turning = false; if (book.isConnected) render(); // the page may have been left mid-turn
  }
  async function turn(dir) {
    if (turning || bind.spread + dir < 0 || bind.spread + dir > pages() - 1) return;
    turning = true; const L = makeLeaf(dir); setAng(L, L.from); sfx.whoosh(); await finishTurn(L, L.from, true);
  }
  let drag = null;
  book.addEventListener('pointerdown', (e) => {
    if (turning || e.button > 0) return;
    const r = book.getBoundingClientRect(), x = e.clientX - r.left, onRight = single() ? x > r.width * 0.5 : x > r.width / 2;
    drag = { x0: e.clientX, y0: e.clientY, dir: onRight ? 1 : -1, L: null, w: single() ? r.width : r.width / 2, ang: 0, v: 0, t: performance.now(), target: e.target };
  });
  book.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x0;
    if (!drag.L) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - drag.y0)) return;
      const dir = dx < 0 ? 1 : -1;
      if (bind.spread + dir < 0 || bind.spread + dir > pages() - 1) { drag = null; return; }
      drag.dir = dir; turning = true; drag.L = makeLeaf(dir); book.setPointerCapture(e.pointerId); sfx.whoosh();
    }
    const L = drag.L, p = Math.max(0, Math.min(1, (L.from === -180 ? dx : -dx * drag.dir) / (drag.w * 1.6)));
    const ang = L.from === -180 ? -180 + p * 180 : L.sign * 180 * p;
    const now = performance.now(); drag.v = (ang - drag.ang) / Math.max(8, now - drag.t); drag.ang = ang; drag.t = now; setAng(L, ang);
  });
  const up = () => {
    if (!drag) return; const d = drag; drag = null;
    if (!d.L) return;
    const prog = Math.abs(d.ang - d.L.from) / 180, flick = Math.abs(d.v) > 0.25 && Math.sign(d.v) === Math.sign((d.L.from === -180 ? 0 : d.L.sign * 180) - d.L.from);
    finishTurn(d.L, d.ang, prog > 0.4 || flick);
  };
  book.addEventListener('pointerup', up); book.addEventListener('pointercancel', up);
  book.addEventListener('click', (e) => { if (turning) e.stopPropagation(); }, true);
  $('#bprev').onclick = () => turn(-1); $('#bnext').onclick = () => turn(1);
  const key = (e) => { if (!book.isConnected) return removeEventListener('keydown', key); if (document.querySelector('.modal-bg, .ov') || e.target.matches('input, select')) return; if (e.key === 'ArrowRight') turn(1); else if (e.key === 'ArrowLeft') turn(-1); };
  addEventListener('keydown', key);
  $('#bsort').onchange = (e) => { bind.sort = e.target.value; items = binderItems(); bind.spread = 0; render(); };
  $('#bshow').onchange = (e) => { bind.show = e.target.value; items = binderItems(); bind.spread = 0; render(); };
  let jt; $('#bjump').oninput = (e) => { clearTimeout(jt); jt = setTimeout(() => {
    const q = e.target.value.trim().toLowerCase(); if (!q) return;
    const i = items.findIndex((c) => `#${c.rank}` === q || String(c.rank) === q || nameHit(c, q) || seriesName(seriesOf(c)).toLowerCase().includes(q));
    if (i >= 0) { bind.spread = Math.floor(i / per()); render(); const el = $$('.pocket', book)[i % per()]; el?.classList.add('found'); setTimeout(() => el?.classList.remove('found'), 1600); }
  }, 250); };
  render(); refresh = () => { items = binderItems(); render(); };
}

// ---------- cosmetics: card backs and pack finishes ----------
const BACKS = [['neon', 'Neon', 0], ['ink', 'Manga ink', 800], ['sakura', 'Sakura', 1500], ['gold', 'Gold foil', 3000], ['void', 'Starfield', 5000], ['prism', 'Prism', 10000]];
const PSKINS = [['std', 'Original', 0], ['matte', 'Matte black', 800], ['manga', 'Manga print', 1500], ['chrome', 'Chrome', 3000], ['gold', 'Gold foil', 5000], ['prism', 'Prism', 10000]];
function cos() { S.cos ||= { back: 'neon', pack: 'std', own: { back: { neon: 1 }, pack: { std: 1 } } }; return S.cos; }
function applyCos() { const c = cos(); document.documentElement.dataset.bk = c.back; document.documentElement.dataset.pk = c.pack; }
function cosHTML() {
  const c = cos(), tile = (kind, [k, name, price]) => {
    const got = c.own[kind][k], on = c[kind] === k;
    const prev = kind === 'back' ? `<div class="cos-prev" data-bk="${k}">${backHTML()}</div>` : `<div class="cos-prev" data-pk="${k}">${packHTML(0, PACK.std)}</div>`;
    return `<button class="cos${on ? ' on' : ''}${got ? '' : ' locked'}" data-cos="${kind}:${k}">${prev}<b>${name}</b><small>${on ? 'Equipped' : got ? 'Owned · tap to equip' : `${fmt(price)} 欠片`}</small></button>`;
  };
  return `<div id="cosbox"><section class="section"><div class="sec-head"><h2>Card backs</h2><span class="muted small">Buy with shards, then tap to equip</span></div><div class="cos-row">${BACKS.map((b) => tile('back', b)).join('')}</div></section>
    <section class="section"><div class="sec-head"><h2>Pack finish</h2><span class="muted small">Changes how every pack looks</span></div><div class="cos-row">${PSKINS.map((b) => tile('pack', b)).join('')}</div></section></div>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cos]'); if (!b) return;
  const [kind, k] = b.dataset.cos.split(':'), c = cos(), item = (kind === 'back' ? BACKS : PSKINS).find((x) => x[0] === k);
  if (!c.own[kind][k]) {
    if (S.shards < item[2]) { toast(`${item[1]} costs ${fmt(item[2])} 欠片`, true); return; }
    S.shards -= item[2]; c.own[kind][k] = 1; toast(`Unlocked ${item[1]}`); sfx.setDone();
  } else sfx.tap();
  c[kind] = k; applyCos(); persist(); tickShards(); const box = $('#cosbox'); if (box) box.outerHTML = cosHTML();
});

// ---------- bulk-open montage: every card streams onto a wall while the tally climbs ----------
async function montage(ov, cards, fx, skip) {
  const stg = $('.ov-stage', ov), N = cards.length, TILES = innerWidth < 700 ? 24 : 48;
  const order = cards.slice(); for (let i = N - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  const box = document.createElement('div'); box.className = 'montage';
  box.innerHTML = `<div class="mt-head"><b class="mt-n">0</b><span class="muted"> / ${fmt(N)} cards</span></div>
    <div class="mt-wall">${'<div class="mt-tile"></div>'.repeat(TILES)}</div>
    <div class="mt-tally">${TIERS.map((t, i) => `<span class="count" style="--tc:${TIER_HEX[i]}" data-t="${i}">${t.name} <b>0</b></span>`).reverse().join('')}</div>`;
  stg.append(box); const sp = $('.stage-pack', ov); if (sp) sp.style.visibility = 'hidden';
  const tiles = $$('.mt-tile', box), nEl = $('.mt-n', box), tEl = $$('[data-t]', box).reduce((a, el) => ((a[+el.dataset.t] = $('b', el)), a), {});
  const counts = TIERS.map(() => 0), D = reduce() ? 300 : Math.min(7000, 1600 + N * 9);
  let shown = 0, done = false, lastTick = 0, lastHot = 0; skip.then(() => (done = true));
  order.slice(0, 30).forEach((x) => (new Image().src = x.c.img));
  await wait(reduce() ? 0 : 250);
  const t0 = performance.now(), LITE_M = matchMedia('(pointer: coarse)').matches; let lastText = 0;
  await new Promise((res) => {
    const frame = (now) => {
      const p = done ? 1 : Math.min(1, (now - t0) / D), target = Math.floor(N * (1 - (1 - p) ** 2));
      const from = shown;
      for (; shown < target; shown++) counts[order[shown].c.t]++;
      for (let k = Math.max(from, target - (LITE_M ? 3 : 6)); k < target; k++) {
        const x = order[k], el = tiles[(k * 7) % TILES], hot = x.c.t >= 4 || FIN[x.fin].i >= 3;
        el.style.cssText = `--tc:${TIER_HEX[x.c.t]};background-image:url("${x.c.img}")`;
        const ahead = order[k + 30]; if (ahead) new Image().src = ahead.c.img;
        el.className = `mt-tile t${x.c.t}${x.fin !== 'n' ? ' f-' + x.fin : ''}${hot ? ' hot' : ''}`;
        if (!done && !(LITE_M && !hot)) el.animate([{ transform: 'scale(1.35) rotate(-6deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1.3)' });
        if (hot && !done && now - lastHot > 160) { lastHot = now; sfx.reveal(Math.min(6, x.c.t)); fx.burst(...centerOf(el), tierColors(x.c.t), 24); }
      }
      if (!done && now - lastTick > 55 && target > from) { lastTick = now; sfx.grain(0.4 + p * 0.5); }
      if (p >= 1 || now - lastText > 90) { lastText = now; nEl.textContent = fmt(shown); counts.forEach((v, i) => (tEl[i].textContent = fmt(v))); } // the counters don't need every frame
      if (p >= 1) res(); else requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  sfx.done();
  await Promise.race([wait(done ? 0 : 900), skip]);
  await box.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.96)' }], { duration: done ? 1 : 300, fill: 'forwards' }).finished;
  box.remove();
}

// ---------- music button in the header ----------
function musicSync() { sfx.music({ on: !!S.settings.music, volume: S.settings.musicVol }); const b = $('#musBtn'); if (b) { b.setAttribute('aria-pressed', !!S.settings.music); b.title = S.settings.music ? 'Music on' : 'Music off'; } }
(() => {
  const chip = $('#packchip'), b = document.createElement('button');
  b.id = 'musBtn'; b.className = 'mus-btn'; b.setAttribute('aria-label', 'Music'); b.innerHTML = '<span>♪</span><i></i><i></i><i></i>';
  chip.before(b);
  b.onclick = () => { S.settings.music = !S.settings.music; persist(); musicSync(); if ($('#setMusic')) $('#setMusic').checked = S.settings.music; };
  addEventListener('pointerdown', () => { if (S.settings.music) musicSync(); }, { once: true });
  applyCos(); musicSync();
})();

// ---------- adding a card to the collection (crafting, trades) ----------
function addCard(c, fin, title) {
  const o = (S.owned[c.id] ??= { n: 0, h: 0, fa: 0, alt: 0, sig: 0, fas: 0, fav: {}, first: 0, last: 0 });
  const isNew = !tot(o) ? 'new' : fin !== 'n' && !o[fin] ? fin : '';
  const ts = Date.now() * 1000 + (S.seq++ % 1000); o[fin]++; o.got = (o.got ?? tot(o) - 1) + 1; o.first ||= ts; o.last = ts; (o.lastF ||= {})[fin] = ts;
  if (title) addTitle(c, title);
  if (claimBounty(c, fin)) setTimeout(() => { toast(`🎯 Bounty claimed: ${c.name}`); sfx.setDone(); }, 300);
  const s = seriesOf(c);
  if (s && s.members.length >= MIN_SET && !S.setsDone[s.id] && setProgress(s) === s.members.length) { S.setsDone[s.id] = Date.now(); setTimeout(() => { toast(`🏮 Set complete: ${seriesName(s)}`); sfx.setDone(); }, 600); }
  return isNew;
}

// ---------- crafting: make a missing card for shards ----------
const CRAFT = [300, 600, 1500, 4000, 9000, 16000, 25000];
function craft(c) {
  const price = CRAFT[c.t];
  if (have(c)) return false;
  if (S.shards < price) { toast(`Crafting ${c.name} costs ${fmt(price)} 欠片. You have ${fmt(S.shards)}.`, true); return false; }
  S.shards -= price; addCard(c, 'n', 'Crafted'); S.crafts = (S.crafts || 0) + 1;
  persist(); tickShards(); sfx.reveal(c.t); toast(`⚒ Crafted ${c.name}`); checkAch();
  return true;
}

// ---------- trade codes ----------
const PID_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
if (!S.pid) { S.pid = Array.from({ length: 6 }, () => PID_ABC[(Math.random() * 32) | 0]).join(''); persist(); }
const pidFmt = (p) => `${p.slice(0, 3)}-${p.slice(3)}`;
const pidClean = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
const chk = (s) => { let h = 2166136261; for (const ch of 'shokan-trade:' + s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(-5); };
const b64u = (s) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => atob(s.replace(/-/g, '+').replace(/_/g, '/'));
function makeTrade(c, fin, to) {
  to = pidClean(to);
  if (to.length !== 6) return { err: 'Friend IDs look like ABC-123' };
  if (to === S.pid) return { err: 'That’s your own ID' };
  const o = own(c); if (!o?.[fin]) return { err: `You don’t own a ${FIN[fin].name} copy` };
  const nonce = Math.random().toString(36).slice(2, 8), body = [1, S.pid, to, c.id.toString(36), fin, nonce].join('.');
  o[fin]--;
  if (!o[fin] && pinned(c.id, fin)) togglePin(c.id, fin);
  const code = `SK-${b64u(body)}-${chk(body)}`;
  (S.trades ||= []).unshift({ dir: 'out', who: to, id: c.id, fin, ts: Date.now() }); S.trades.length = Math.min(S.trades.length, 30);
  S.gifts = (S.gifts || 0) + 1;
  persist(); checkAch();
  return { code };
}
function redeemTrade(raw) {
  const m = String(raw).trim().match(/^SK-([A-Za-z0-9_-]+)-([A-Z0-9]{5})$/);
  if (!m) return { err: 'That doesn’t look like a trade code' };
  let body; try { body = unb64u(m[1]); } catch { return { err: 'That code is damaged' }; }
  if (chk(body) !== m[2]) return { err: 'That code is damaged: check you copied all of it' };
  const [v, from, to, id36, fin, nonce] = body.split('.'), c = BY_ID.get(parseInt(id36, 36));
  if (v !== '1' || !c || !FIN[fin]) return { err: 'That code is damaged' };
  if (to !== S.pid) return { err: `That code was made for player ${pidFmt(to)}, not you` };
  S.redeemed ||= {};
  if (S.redeemed[from + nonce]) return { err: 'You already redeemed this code' };
  S.redeemed[from + nonce] = Date.now();
  addCard(c, fin, 'Traded (code)');
  (S.trades ||= []).unshift({ dir: 'in', who: from, id: c.id, fin, ts: Date.now() }); S.trades.length = Math.min(S.trades.length, 30);
  persist(); checkAch();
  return { c, fin, from };
}
function giftPanel(c, fin, box, done) {
  const o = own(c), fins = FINS.filter((f) => o?.[f.k]);
  box.innerHTML = `<div class="gift"><b>Send a copy to a friend</b><span class="muted small">They’ll need to give you their player ID (it’s on their Profile page). The copy leaves your collection as soon as the code is made.</span>
    <div class="row"><input class="field" id="gTo" placeholder="Friend ID, e.g. K7Q-2MX" maxlength="8" autocomplete="off" style="flex:1 1 140px"><select class="select" id="gFin">${fins.map((f) => `<option value="${f.k}"${f.k === fin ? ' selected' : ''}>${f.name} (you have ${o[f.k]})</option>`).join('')}</select></div>
    <div class="row"><button class="btn neon sm" id="gMake">Make trade code</button><button class="btn sm" id="gCancel">Cancel</button></div><div id="gOut"></div></div>`;
  $('#gCancel', box).onclick = () => { box.innerHTML = ''; };
  $('#gMake', box).onclick = () => {
    const k = $('#gFin', box).value;
    if (tot(o) === 1 && !confirmLast(box)) return;
    const r = makeTrade(c, k, $('#gTo', box).value);
    if (r.err) { toast(r.err, true); return; }
    sfx.done();
    box.innerHTML = `<div class="gift"><b>Code ready for ${pidFmt(pidClean($('#gTo', box)?.value || ''))}</b><span class="muted small">Send this to your friend. They paste it on their Profile page under Trading. It works once, and only for them.</span>
      <textarea class="field code" readonly rows="2">${r.code}</textarea><div class="row"><button class="btn cyan sm" id="gCopy">Copy code</button><button class="btn sm" id="gDone">Done</button></div></div>`;
    const ta = $('textarea', box); ta.select();
    $('#gCopy', box).onclick = () => { navigator.clipboard?.writeText(r.code).then(() => toast('Code copied'), () => { ta.select(); document.execCommand('copy'); toast('Code copied'); }); };
    $('#gDone', box).onclick = done;
  };
  // the last copy needs a second press
  function confirmLast(b) { const btn = $('#gMake', b); if (btn.dataset.sure) return true; btn.dataset.sure = 1; btn.textContent = 'This is your last copy: press again to send'; return false; }
}
function tradeHTML() {
  const list = (S.trades || []).slice(0, 8);
  return `<section class="section panel trade"><div class="sec-head"><h2>Trading</h2></div>
    <div class="trade-grid"><div><span class="muted small">Your player ID</span><div class="pid"><b>${pidFmt(S.pid)}</b><button class="btn sm" id="pidCopy">Copy</button></div>
      <p class="muted small">Friends need this to send you cards. To send one, open any card you own and press <b>🎁 Send to a friend</b>.</p></div>
      <div><span class="muted small">Got a code from a friend?</span><textarea class="field code" id="redeemIn" rows="2" placeholder="Paste a trade code (SK-…)"></textarea><button class="btn neon sm" id="redeemBtn" style="margin-top:8px">Redeem</button></div></div>
    ${list.length ? `<div class="trade-log">${list.map((t) => { const c = BY_ID.get(t.id); return c ? `<div><span class="${t.dir}">${t.dir === 'in' ? '⬇ From' : '⬆ To'} ${pidFmt(t.who)}</span> <a href="#" data-char="${c.id}" data-fin="${t.fin}">${esc(c.name)}</a>${t.fin !== 'n' ? ` <span class="tag fin-${t.fin}${t.fin === 'h' ? ' holo' : ''}">${FIN[t.fin].name.toUpperCase()}</span>` : ''} <span class="muted small">${dateStr(t.ts)}</span></div>` : ''; }).join('')}</div>` : ''}</section>`;
}
function wireTrade() {
  $('#pidCopy')?.addEventListener('click', () => navigator.clipboard?.writeText(pidFmt(S.pid)).then(() => toast('ID copied')));
  $('#redeemBtn')?.addEventListener('click', () => {
    const r = redeemTrade($('#redeemIn').value);
    if (r.err) { toast(r.err, true); return; }
    sfx.special(Math.max(3, r.c.t)); toast(`🎁 ${pidFmt(r.from)} sent you ${r.c.name}`); refresh(); setTimeout(() => openChar(r.c.id, r.fin), 300);
  });
  $$('.trade-log [data-char]').forEach((a) => (a.onclick = (e) => e.preventDefault()));
}

// ---------- inspect mode: the card fills the screen and catches the light ----------
function inspect(c, fin) {
  const o = own(c); let f = fin;
  const ov = document.createElement('div'); ov.className = 'inspect'; ov.style.setProperty('--tc', TIER_HEX[c.t]);
  const info = () => `<div class="ins-info"><div class="tier-pill t-${c.t}">${TIERS[c.t].kanji} ${TIERS[c.t].name.toUpperCase()}</div><h2>${esc(c.name)}</h2>${c.native ? `<div class="native">${esc(c.native)}</div>` : ''}
    <div class="muted">${esc(seriesName(seriesOf(c)))}</div>${titlesHTML(c)}
    <div class="ins-kv"><span>Popularity</span><b>#${fmt(c.rank)} · ${fmt(c.fav)} fans</b><span>This finish</span><b>${oneIn(c.p * FIN[f].p)} per card</b><span>First pulled</span><b>${o?.first ? dateStr(o.first / 1000) : '—'}</b></div>
    <div class="owned-row">${FINS.filter((x) => o?.[x.k]).map((x) => `<button class="btn sm${x.k === f ? ' cyan' : ''}" data-if="${x.k}">${x.name} ×${o[x.k]}</button>`).join('')}<button class="btn sm" data-iflip>Flip</button></div>
    <div class="muted small ins-hint">Drag to spin · ${matchMedia('(pointer: coarse)').matches ? 'tilt your phone' : 'move your mouse'} to catch the light · Esc to close</div>${window.DeviceOrientationEvent?.requestPermission && matchMedia('(pointer: coarse)').matches ? '<button class="btn sm" id="gyroBtn">Use phone tilt</button>' : ''}</div>`;
  ov.innerHTML = `<button class="close" aria-label="Close">✕</button><div class="ins-glow"></div><div class="ins-stage"><div class="ins-card"><div class="ins-face front"></div><div class="ins-face back">${backHTML()}</div></div></div>${info()}`;
  document.body.append(ov); document.body.style.overflow = 'hidden';
  let card; const paintCard = () => { $('.ins-face.front', ov).innerHTML = cardHTML(c, { fin: f, tag: 'div' }); card = $('.card', ov); };
  paintCard();
  const body = $('.ins-card', ov), stage = $('.ins-stage', ov);
  // tilt follows the pointer; spin is added on top by dragging, with momentum, then settles on a face
  let tx = 0, ty = 0, rx = 0, ry = 0, sy = 0, sx = 0, vy = 0, vx = 0, drag = null, samples = [], lastIn = 0, last = 0, raf = 0, live = true;
  const loop = (now) => {
    if (!live) return;
    const dt = Math.min(40, now - (last || now)); last = now;
    if (!drag && now - lastIn > 2200 && !reduce()) { const t = now / 1000; tx = Math.sin(t * 0.7) * 0.35; ty = Math.sin(t * 1.1) * 0.25; }
    const k = drag ? 0.3 : 1;
    rx += (ty * -16 * k - rx) * 0.1; ry += (tx * 22 * k - ry) * 0.1;
    if (!drag) {
      if (Math.abs(vy) + Math.abs(vx) > 0.02) { sy += vy * dt; sx += vx * dt; const d = Math.exp(-dt / 380); vy *= d; vx *= d; }
      else { vy = vx = 0; const ty2 = Math.round(sy / 180) * 180; sy += (ty2 - sy) * 0.12; sx += (0 - sx) * 0.12; }
    }
    const X = rx + sx, Y = ry + sy, R = Math.PI / 180, facing = Math.cos(X * R) * Math.cos(Y * R);
    body.style.transform = `rotateX(${X}deg) rotateY(${Y}deg)`;
    $('.ins-face.front', ov).style.visibility = facing >= 0 ? 'visible' : 'hidden'; $('.ins-face.back', ov).style.visibility = facing < 0 ? 'visible' : 'hidden';
    const lx = Math.sin(Y * R), ly = Math.sin(X * R);
    card.style.setProperty('--mx', `${50 + lx * 80}%`); card.style.setProperty('--my', `${45 - ly * 90}%`);
    card.style.setProperty('--fx', `${50 + lx * 55}%`); card.style.setProperty('--fy', `${50 - ly * 60}%`);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  const onMove = (e) => {
    tx = Math.max(-1, Math.min(1, (e.clientX / innerWidth - 0.5) * 2)); ty = Math.max(-1, Math.min(1, (e.clientY / innerHeight - 0.5) * 2)); lastIn = performance.now();
    if (!drag || e.pointerId !== drag.id) return;
    const up = Math.cos((rx + sx) * Math.PI / 180) < 0 ? -1 : 1;
    sy += (e.clientX - drag.x) * 0.5 * up; sx -= (e.clientY - drag.y) * 0.4; drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
    drag.x = e.clientX; drag.y = e.clientY;
    const now = performance.now(); samples.push({ t: now, sx, sy }); samples = samples.filter((p) => now - p.t < 90);
  };
  const onTilt = (e) => { if (e.gamma == null) return; tx = Math.max(-1, Math.min(1, e.gamma / 30)); ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30)); lastIn = performance.now(); };
  stage.addEventListener('pointerdown', (e) => { if (drag) return; e.preventDefault(); stage.setPointerCapture(e.pointerId); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; vx = vy = 0; samples = []; });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const a = samples[0], b = samples[samples.length - 1];
    if (a && b.t > a.t && performance.now() - b.t < 60) { vy = Math.max(-2, Math.min(2, (b.sy - a.sy) / (b.t - a.t))); vx = Math.max(-1.5, Math.min(1.5, (b.sx - a.sx) / (b.t - a.t))); if (Math.abs(vy) > 0.4) sfx.whoosh(); }
    stage.dataset.moved = drag.moved; drag = null;
  };
  ov.addEventListener('pointermove', onMove); stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  addEventListener('deviceorientation', onTilt);
  const close = () => { live = false; cancelAnimationFrame(raf); removeEventListener('deviceorientation', onTilt); removeEventListener('keydown', onKey, true); ov.remove(); if (!document.querySelector('.modal-bg, .ov')) document.body.style.overflow = ''; };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } else if (e.key === 'f' || e.key === 'F') { sfx.flip(); vy = 0; sy = Math.round(sy / 180) * 180 + 180; } };
  addEventListener('keydown', onKey, true);
  ov.addEventListener('click', (e) => {
    if (e.target.closest('.close') || e.target === ov) return close();
    if (e.target === stage && +(stage.dataset.moved || 0) < 6) return close();
    const b = e.target.closest('[data-if]'); if (b) { f = b.dataset.if; sfx.flip(); paintCard(); $('.ins-info', ov).outerHTML = info(); }
    if (e.target.closest('[data-iflip]')) { sfx.flip(); vy = 0; sy = Math.round(sy / 180) * 180 + 180; }
    if (e.target.id === 'gyroBtn') DeviceOrientationEvent.requestPermission().then((r) => { if (r === 'granted') e.target.remove(); }).catch(() => {});
  });
  sfx.whoosh();
}

ACH.push(
  { id: 'craft1', name: 'Made to order', desc: 'Craft a card', reward: 100, test: () => (S.crafts || 0) >= 1 },
  { id: 'gift1', name: 'Generous', desc: 'Send a card to a friend', reward: 100, test: () => (S.gifts || 0) >= 1 },
  { id: 'feat10', name: 'In season', desc: 'Open 10 Featured packs', reward: 200, test: () => (S.featN || 0) >= 10 },
);
