/* SHŌKAN · Opening packs, the 3D viewer and the character popup. Plain scripts sharing one scope: load order is set in index.html. */
'use strict';
// ---------- the opening ----------
let opening = false;
async function openPacks(n) {
  if (opening || !(n >= 1)) return;
  const pk = curPack();
  if (!canAfford(n, pk)) { toast(`Not enough shards: ${fmt(n)} ${pk.name} pack${n > 1 ? 's' : ''} cost ${fmt(n * costOf(pk))} 欠片`, true); return; }
  opening = true; sfx.unlock(); untilt(); $('.tour [data-tskip]')?.click();
  if (!unl()) S.shards -= n * costOf(pk);
  const { cards, completed, gained, gods, pities } = roll(n, pk), god = n === 1 && gods > 0;
  const best = cards.reduce((a, x) => Math.max(a, x.c.t), 0);
  const ov = document.createElement('div'); ov.className = 'ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', `Opening ${n} pack${n > 1 ? 's' : ''}`);
  ov.innerHTML = `<div class="ov-top"><span class="ov-title">${god ? '神 GOD PACK' : `${n > 1 ? fmt(n) + ' ' : ''}${pk.name.toUpperCase()} PACK${n > 1 ? 'S' : ''}`}</span><button class="btn sm" id="skipBtn">Skip ⏭</button></div>
    <div class="ov-stage"><div class="stage-pack" style="--tc:${TIER_HEX[best]}"><div class="rays"></div>${packHTML(n > 1 ? Math.min(4, n - 1) : 0, pk, god)}</div></div>
    <div class="ov-bottom"><div class="hint">${S.settings.tear ? '<b>Swipe across the top</b> to tear it open, or tap the pack' : 'Opening…'}</div></div>`;
  document.body.append(ov); document.body.style.overflow = 'hidden';
  const fx = fxCanvas(ov);
  let skipNow; const skip = new Promise((r) => (skipNow = r)); let skipped = false;
  skip.then(() => (skipped = true));
  const pause = (ms) => Promise.race([wait(ms), skip]);
  $('#skipBtn', ov).onclick = () => { sfx.tap(); skipNow(); };
  // following any link out of the pack screen (Report, a set, Friends) closes it too
  const onHash = () => { if (ov.isConnected) close(); };
  addEventListener('hashchange', onHash);
  const close = () => { removeEventListener('hashchange', onHash); fx.stop(); ov.remove(); document.body.style.overflow = ''; opening = false; route(); SCENE.wake(); if (achQueue.length) flushAch(); const ups = cards.filter((x) => x.lvUp), maxed = ups.filter((x) => x.lvUp === 5).length; if (ups.length) setTimeout(() => toast(`★ ${fmt(ups.length)} card${ups.length > 1 ? 's' : ''} leveled up${maxed ? ` · ${maxed} hit 5★!` : ''}`), 400); };
  const stage = $('.stage-pack', ov), packBody = physBody($('.pack', stage), packRender);
  ov.addEventListener('pointerleave', () => packBody.rest());

  const boom = () => { sfx.rumble(3); sfx.special(6); fx.burst(...centerOf(stage), RAINBOW, 160, true); ov.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-12px,8px)' }, { transform: 'translate(10px,-6px)' }, { transform: 'translate(-6px,4px)' }, { transform: 'none' }], { duration: 420 }); navigator.vibrate?.([60, 40, 120]); };
  let p3 = await pack3(ov, stage, { pk, god, n, best, tier: TIER_HEX[best], byHand: S.settings.tear, onLand: () => { boom(); sfx.whoosh(); } }, skip, fx);
  if (skipped) p3 = null; else if (p3) { if (S.settings.tear) $('.hint', ov).innerHTML = '<b>Swipe across the pack</b> at any height to rip it open, or tap it'; }
  if (god && !skipped) { if (!p3) { stage.classList.add('lit', 'slam'); sfx.whoosh(); setTimeout(boom, reduce() ? 0 : 560); } toast('神 GOD PACK: every card is Epic or better!'); }
  G3.warm(cards.filter((x) => isSpecial(x, n)));
  if (p3 && !(await p3.tear())) p3 = null;
  if (!p3 && !skipped) await tearOpen(stage, ov, skip, fx, packBody);
  $('.hint', ov).textContent = '';
  // anticipation: the rarer the best card, the longer it glows and shakes
  if (!skipped && best >= 3) {
    if (p3) p3.charge(Math.min(3, best - 2)); else stage.classList.add('lit', 'shake' + Math.min(3, best - 2)); sfx.rumble(best - 2);
    await pause(350 + (best - 3) * 320);
    stage.classList.remove('shake1', 'shake2', 'shake3'); p3?.calm();
  } else await pause(220);

  pulled = [...new Map(cards.map((x) => [x.c.id, x.c])).values()].sort((a, b) => a.rank - b.rank).slice(0, 2); if (canFight()) FIGHT.warm(pulled);
  if (n === 1 && !skipped) {
    await revealRow(ov, stage, cards, fx, skip, pause, () => skipped, p3);
    if (!skipped) { showActions(ov, close, completed, gained); return; }
  } else if (!skipped) {
    if (p3 && !p3.dead) p3.burst(Math.min(26, 8 + n)); else stage.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-30px) scale(1.15)', opacity: 0 }], { duration: 420, fill: 'forwards' });
    fx.burst(...centerOf(stage), tierColors(best), 90);
    sfx.whoosh(); await pause(p3 ? 760 : 350);
    const big = cards.filter((x) => isSpecial(x, n)).sort((a, b) => copyOdds(a) - copyOdds(b) || b.c.t - a.c.t || a.c.rank - b.c.rank);
    if (n >= 10 && S.settings.montage && !skipped) await montage(ov, cards, fx, skip);
    for (const x of big) { if (skipped) break; await specialReveal(ov, x, fx, skip); }
  }
  showSummary(ov, cards, n, completed, close, gained, gods, pities);
}

async function revealRow(ov, stage, cards, fx, skip, pause, isSkipped, p3) {
  const order = cards.map((x, i) => ({ ...x, i })).sort((a, b) => copyOdds(b) - copyOdds(a) || a.c.t - b.c.t || b.c.rank - a.c.rank); // rarest last
  const row = document.createElement('div'); row.className = 'reveal';
  row.innerHTML = order.map((x) => `<div class="slot"><div class="flip pre-${x.c.t}" style="--tc:${TIER_HEX[x.c.t]}" tabindex="0" role="button" aria-label="Reveal card"><div class="face">${backHTML()}</div><div class="face front" style="visibility:hidden">${cardHTML(x.c, { fin: x.fin, tag: 'div' })}</div></div>
    <div class="tagline">${x.bounty ? '<span class="tag bounty">🎯 BOUNTY</span>' : ''}${x.lvUp ? `<span class="tag lvup">★${x.lvUp} LEVEL UP</span>` : ''}${(x.isNew === 'new' ? '<span class="tag new">NEW</span>' : x.isNew ? `<span class="tag new">NEW ${FIN[x.isNew].name.toUpperCase()}</span>` : '')}${(x.fin !== 'n' ? `<span class="tag fin-${x.fin}${x.fin === 'h' ? ' holo' : ''}">${FIN[x.fin].name.toUpperCase()}</span>` : '')}${setTag(x.c)}</div></div>`).join('');
  const slots = $$('.slot', row);
  slots.forEach((s) => (s.style.visibility = 'hidden'));
  if (p3 && !isSkipped()) {
    const ovs = $('.ov-stage', ov); ovs.classList.add('pulling'); ovs.prepend(row); await p3.deal(slots, S.settings.handpull, $('.ov-bottom', ov));
    // the row glides from above the pack to the middle
    const a = row.getBoundingClientRect(); stage.remove(); ovs.classList.remove('pulling'); const b = row.getBoundingClientRect(), k = a.width / b.width;
    if (!isSkipped()) row.animate([{ transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${k})` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,.8,.3,1)' });
  } else if (S.settings.handpull && !isSkipped()) {
    const ovs = $('.ov-stage', ov); ovs.classList.add('pulling'); ovs.prepend(row);
    await pullByHand(ov, stage, slots, skip);
    stage.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(50px) scale(0.9)' }], { duration: 380, fill: 'forwards' });
    setTimeout(() => { stage.remove(); ovs.classList.remove('pulling'); }, 380);
  } else {
    // the cards fly out of the pack into their slots
    const from = stage.getBoundingClientRect();
    stage.replaceWith(row);
    const ghost = stage; ghost.style.cssText += `;position:fixed;left:${from.left}px;top:${from.top}px;width:${from.width}px;margin:0;z-index:4`; ov.append(ghost);
    ghost.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(60px) scale(0.92)' }], { duration: 600, delay: 250, fill: 'forwards' });
    await Promise.all(slots.map((s, i) => {
      const to = $('.flip', s).getBoundingClientRect(), f = document.createElement('div');
      f.className = 'flying'; f.innerHTML = backHTML();
      Object.assign(f.style, { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px' });
      const dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.top + from.height * 0.25 - (to.top + to.height / 2), k = (from.width * 0.8) / to.width;
      ov.append(f); setTimeout(() => sfx.whoosh(), i * 90);
      const a = f.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${k})`, opacity: 0 }, { transform: `translate(${dx * 0.5}px, ${dy - 140}px) scale(${(k + 1) / 2}) rotate(${(i - 2) * 8}deg)`, opacity: 1, offset: 0.45 }, { transform: 'none', opacity: 1 }],
        { duration: reduce() ? 1 : 650, delay: reduce() ? 0 : i * 90, easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'both' });
      skip.then(() => a.finish());
      return a.finished.then(() => { s.style.visibility = ''; f.remove(); });
    }));
    ghost.remove();
  }
  slots.forEach((s) => (s.style.visibility = ''));
  const bottom = $('.ov-bottom', ov);
  bottom.innerHTML = `<div class="hint">Tap or flick the cards to flip them · drag them around</div><button class="btn cyan" id="flipAll">Reveal all</button>`;
  let left = order.length, chain = Promise.resolve(), allDone;
  const finished = new Promise((r) => (allDone = r));
  const bodiesRow = slots.map((s) => {
    const el = $('.flip', s);
    const body = physBody(el, (b) => {
      el.style.transform = `translate3d(${b.x}px, ${b.y}px, 0) rotate(${b.rz}deg) rotateX(${b.ty}deg) rotateY(${b.f + b.tx}deg)`;
      // iOS Safari can ignore backface-visibility (a mirrored back shows instead of the face), so show only the side facing you
      const facing = Math.cos(b.ty * Math.PI / 180) * Math.cos((b.f + b.tx) * Math.PI / 180), fs = el.children;
      if (fs[0]) fs[0].style.visibility = facing >= 0 ? 'visible' : 'hidden'; if (fs[1]) fs[1].style.visibility = facing < 0 ? 'visible' : 'hidden';
      const c = $('.face.front .card', el), sx = Math.sin((b.f + b.tx) * Math.PI / 180), sy = Math.sin(b.ty * Math.PI / 180);
      if (c) { c.style.setProperty('--mx', `${50 + sx * 80}%`); c.style.setProperty('--my', `${40 - sy * 80}%`); c.style.setProperty('--fx', `${50 + sx * 60}%`); c.style.setProperty('--fy', `${50 - sy * 60}%`); }
    });
    body.f = body.vf = body.tf = 0;
    return body;
  });
  const flipOne = (idx, dir = 1) => (chain = chain.then(async () => {
    const s = slots[idx], el = $('.flip', s), x = order[idx], b = bodiesRow[idx];
    if (el.classList.contains('up')) return;
    el.classList.add('up');
    if (isSpecial(x, 1) && !isSkipped()) await specialReveal(ov, x, fx, skip);
    b.tf = 180 * dir; b.vf += 300 * dir; wake(b); s.classList.add('shown'); sfx.flip();
    if (x.fin !== 'n' && !reduce()) { s.classList.add('pop-' + x.fin); setTimeout(() => s.classList.remove('pop-' + x.fin), 1400); }
    setTimeout(() => { sfx.reveal(x.c.t); if (x.fin !== 'n') sfx.holo(); if (x.c.t >= 2 || x.fin !== 'n') fx.burst(...centerOf(el), x.fin !== 'n' ? RAINBOW : tierColors(x.c.t), 24 + x.c.t * 14 + FIN[x.fin].i * 20); }, reduce() ? 0 : 220);
    if (--left === 0) { bottom.innerHTML = ''; allDone(); }
  }));
  slots.forEach((s, i) => {
    const el = $('.flip', s), b = bodiesRow[i];
    el.addEventListener('pointermove', (e) => { if (b.drag) b.move(e); else if (e.pointerType === 'mouse') b.aim(e.clientX, e.clientY, el.classList.contains('up') ? -1 : 1); });
    el.addEventListener('pointerleave', () => { if (!b.drag) b.rest(); });
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); s.style.zIndex = 3; b.grab(e); });
    const up = () => {
      if (!b.drag) return;
      const d = b.drag, dx = d.lx - d.px, vx = b.dvx, moved = b.drop(); setTimeout(() => (s.style.zIndex = ''), 600);
      if (el.classList.contains('up')) return;
      if (moved < 10) flipOne(i, 1); else if (Math.abs(vx) > 700 || Math.abs(dx) > 90) flipOne(i, Math.sign(vx || dx));
    };
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, up);
    el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flipOne(i); } };
  });
  const flipAll = async () => { $('#flipAll', ov)?.remove(); for (let i = 0; i < slots.length; i++) { flipOne(i); await chain; await pause(170); } };
  $('#flipAll', ov).onclick = flipAll;
  if (S.settings.autoflip) flipAll();
  skip.then(() => { slots.forEach((s, i) => { const b = bodiesRow[i]; $('.flip', s).classList.add('up'); b.tf = b.f = 180; wake(b); s.classList.add('shown'); }); allDone(); });
  await finished;
}
function pullByHand(ov, stage, slots, skip) {
  return new Promise((resolve) => {
    const pack = $('.pack', stage), stack = document.createElement('div'); stack.className = 'pull-stack';
    stack.innerHTML = slots.map((_, i) => `<div class="pull-card" style="--i:${i}">${backHTML()}</div>`).join('');
    pack.append(stack);
    const bottom = $('.ov-bottom', ov);
    bottom.innerHTML = `<div class="hint"><b>Drag a card up</b> to pull it out, or tap the pack</div><button class="btn cyan" id="pullAll">Pull all</button>`;
    let next = 0, drag = null, finished = false, busy = 0;
    const top = () => $$('.pull-card:not([data-out])', stack).at(-1);
    const finish = () => { if (finished) return; finished = true; ov.removeEventListener('pointerdown', down); ov.removeEventListener('pointermove', move); ov.removeEventListener('pointerup', up); bottom.innerHTML = ''; resolve(); };
    const fly = (el, rot = 0) => {
      const i = next++, slot = slots[i], to = $('.flip', slot).getBoundingClientRect(), r = el.getBoundingClientRect();
      const f = document.createElement('div'); f.className = 'flying'; f.innerHTML = backHTML();
      Object.assign(f.style, { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px' });
      const dx = r.left - to.left, dy = r.top - to.top, k = r.width / to.width;
      el.classList.add('gone'); el.style.visibility = 'hidden'; ov.append(f); sfx.whoosh(); busy++;
      const a = f.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(${rot}deg)` }, { transform: `translate(${dx * 0.4}px, ${dy * 0.6 - 60}px) scale(${(k + 1) / 2}) rotate(${rot / 2}deg)`, offset: 0.4 }, { transform: 'none' }],
        { duration: reduce() ? 1 : 520, easing: 'cubic-bezier(.25,.9,.3,1.1)', fill: 'both' });
      a.finished.then(() => { slot.style.visibility = ''; f.remove(); busy--; if (next >= slots.length && !busy) finish(); });
    };
    const auto = (el) => { if (!el || el.dataset.out) return; el.dataset.out = 1; el.animate([{ transform: getComputedStyle(el).transform }, { transform: 'translateY(-55%)' }], { duration: reduce() ? 1 : 170, easing: 'ease-out', fill: 'forwards' }).finished.then(() => fly(el)); };
    const down = (e) => {
      if (e.target.closest('button') || finished) return;
      const el = top(); if (!el || !pack.contains(e.target)) return;
      ov.setPointerCapture?.(e.pointerId);
      drag = { el, sx: e.clientX, sy: e.clientY, x: 0, y: 0, lt: performance.now(), vy: 0, moved: 0 };
    };
    const move = (e) => {
      if (!drag) return;
      const now = performance.now(), dt = Math.max(8, now - drag.lt), dx = e.clientX - drag.sx, dy = Math.min(0, e.clientY - drag.sy);
      drag.vy = (dy - drag.y) / dt; drag.moved += Math.abs(dy - drag.y) + Math.abs(dx - drag.x); drag.x = dx; drag.y = dy; drag.lt = now;
      drag.el.style.transform = `translate(${dx * 0.5}px, ${dy}px) rotate(${dx * 0.06}deg)`;
      if (dy < -pack.offsetHeight * 0.4) { const el = drag.el; drag = null; el.dataset.out = 1; fly(el, dx * 0.06); }
    };
    const up = () => {
      if (!drag) return; const d = drag; drag = null;
      if (d.moved < 8) return auto(d.el);
      if (d.y < -45 || d.vy < -0.7) { d.el.dataset.out = 1; return fly(d.el, d.x * 0.06); }
      d.el.animate([{ transform: d.el.style.transform }, { transform: 'translateY(6px)' }, { transform: '' }], { duration: 320, easing: 'ease-out' }); d.el.style.transform = '';
    };
    ov.addEventListener('pointerdown', down); ov.addEventListener('pointermove', move); ov.addEventListener('pointerup', up);
    $('#pullAll', ov).onclick = async () => { $('#pullAll', ov)?.remove(); for (let k = 0; k < slots.length; k++) { auto(top()); await wait(150); } };
    skip.then(() => { stack.remove(); slots.forEach((s) => (s.style.visibility = '')); finish(); });
  });
}
const isSpecial = (x, n) => !!x.bounty || x.c.t >= (n <= 10 ? 4 : 5) || x.fin === 'sig' || x.fin === 'fas' || x.fin === 'fr' || (n <= 10 && x.fin === 'alt');
const setList = (l) => l.slice(0, 4).map((s) => esc(seriesName(s))).join(', ') + (l.length > 4 ? ` and ${fmt(l.length - 4)} more` : '');
const setTag = (c) => { const s = seriesOf(c); if (!s || s.members.length < MIN_SET) return ''; return `<span class="tag setp">${setProgress(s)}/${s.members.length}</span>`; };

async function specialReveal(ov, x, fx, skip) {
  if (G3.ok() && (await special3(ov, x, skip))) return;
  return new Promise((resolve) => {
    const c = x.c, sp = document.createElement('div');
    const charge = c.t >= 4 && !reduce(), CH = charge ? (c.t >= 6 ? 1100 : 700) : 0; // Legendary and up build up before the card bursts out
    sp.className = `special t-${c.t} f-${x.fin}${c.t >= 5 && !reduce() ? ' slowmo' : ''}${x.bounty ? ' is-bounty' : ''}${charge ? ' charge' : ''}`; sp.style.setProperty('--tc', TIER_HEX[c.t]);
    sp.innerHTML = `${charge ? '<div class="sp-charge"><i></i><i></i><i></i></div>' : ''}<div class="lines"></div><div class="sp-fx"></div>${c.t >= 5 ? '<div class="sp-bars"></div>' : ''}<div class="big-kanji">${TIERS[c.t].kanji}</div>${x.bounty ? '<div class="sp-bounty">🎯 BOUNTY CLAIMED</div>' : ''}
      <div class="sp-tier">${x.fin !== 'n' ? FIN[x.fin].name.toUpperCase() + ' ' : ''}${TIERS[c.t].name.toUpperCase()}</div>
      <div class="sp-card">${cardHTML(c, { fin: x.fin, tag: 'div' })}</div>
      <div class="sp-name">${esc(c.name)}<small>${esc(seriesName(seriesOf(c)))} · ${oneIn(c.p * FIN[x.fin].p)} per card</small></div>
      <div class="sp-tap">Tap to continue</div>`;
    ov.append(sp); if (charge) { sfx.rumble?.(); setTimeout(() => { sp.classList.add('go'); sfx.special(c.t); }, CH); } else sfx.special(c.t);
    const colors = x.fin !== 'n' || c.t >= 6 ? RAINBOW : tierColors(c.t);
    setTimeout(() => { fx.burst(innerWidth / 2, innerHeight / 2, colors, 120, true); navigator.vibrate?.([30, 40, 60]); }, reduce() ? 0 : 520 + CH);
    if (c.t >= 6) setTimeout(() => fx.burst(innerWidth / 2, innerHeight / 2, RAINBOW, 160, true), 1100 + CH);
    const done = () => { sp.remove(); resolve(); };
    let ready = false; setTimeout(() => (ready = true), reduce() ? 0 : (c.t >= 5 ? 1500 : 700) + CH);
    sp.onclick = () => { if (ready) { sfx.tap(); done(); } };
    skip.then(done);
  });
}

// two of the cards just pulled fight each other: only for show, no rewards
let pulled = []; const canFight = () => pulled.length > 1 && typeof FIGHT !== 'undefined' && FIGHT.on();
function actionsHTML() {
  return `<button class="btn neon" data-again="1">Open another</button>${multiOpts().map((k) => `<button class="btn" data-again="${k}">${multiLabel(k)}</button>`).join('')}${canFight() ? `<button class="btn${(S.packs || 0) <= 3 ? ' gold' : ''}" data-clash>⚔ Watch two fight</button>` : ''}<a class="btn" href="#/collection" data-closeov>Collection</a><button class="btn cyan" data-closeov>Done</button>`;
}
function wireActions(box, close) {
  $$('[data-again]', box).forEach((b) => (b.onclick = () => { sfx.tap(); const k = packN(b.dataset.again); close(); setTimeout(() => openPacks(k), 60); }));
  $('[data-clash]', box)?.addEventListener('click', async (e) => { const b = e.currentTarget, [x, y] = pulled; if (b.disabled) return; b.disabled = true; sfx.tap(); await FIGHT.play({ a: x, b: y, win: Math.random() < 0.5 ? 'a' : 'b', place: FIGHT.places[(Math.random() * 3) | 0], music: true }); b.disabled = false; });
  $$('[data-closeov]', box).forEach((b) => (b.onclick = () => { sfx.tap(); close(); }));
}
function showActions(ov, close, completed, gained) {
  const b = $('.ov-bottom', ov);
  b.innerHTML = `${gained ? `<div class="muted small">+${fmt(gained)} 欠片 from duplicates</div>` : ''}${completed.length ? `<div class="hint">🏮 Set${completed.length > 1 ? 's' : ''} complete: <b>${setList(completed)}</b></div>` : ''}<div class="row" style="justify-content:center">${actionsHTML()}</div>`;
  wireActions(b, close); tickShards(); sfx.done();
  if (completed.length) setCelebrate(completed);
}

function showSummary(ov, cards, n, completed, close, gained = 0, gods = 0, pities = 0) {
  $('.ov-stage', ov).innerHTML = ''; $('.ov-bottom', ov).innerHTML = ''; $('#skipBtn', ov)?.remove();
  const counts = TIERS.map(() => 0), fins = {}; let news = 0;
  const stacks = new Map();
  for (const x of cards) {
    counts[x.c.t]++; if (x.fin !== 'n') fins[x.fin] = (fins[x.fin] || 0) + 1; if (x.isNew) news++;
    const key = x.c.id + x.fin;
    const st = stacks.get(key) || { ...x, count: 0 }; st.count++; if (x.isNew) st.isNew = st.isNew || x.isNew; st.lvUp = Math.max(st.lvUp || 0, x.lvUp || 0); st.bounty ||= x.bounty; stacks.set(key, st);
  }
  const list = [...stacks.values()].sort((a, b) => copyOdds(a) - copyOdds(b) || b.c.t - a.c.t || a.c.rank - b.c.rank);
  const bestX = list[0];
  const cell = (x, i) => `<div class="cell" style="animation-delay:${Math.min(i, 30) * 25}ms">${cardHTML(x.c, { fin: x.fin, count: x.count })}<div class="tagline" style="opacity:1">${x.bounty ? '<span class="tag bounty">🎯 BOUNTY</span>' : ''}${x.lvUp ? `<span class="tag lvup">★${x.lvUp} LEVEL UP</span>` : ''}${(x.isNew === 'new' ? '<span class="tag new">NEW</span>' : x.isNew ? `<span class="tag new">NEW ${FIN[x.isNew].name.toUpperCase()}</span>` : '')}</div></div>`;
  const FIRST = matchMedia('(pointer: coarse)').matches ? 20 : 40; // phones and tablets build fewer heavy cards up front
  const sum = document.createElement('div'); sum.className = 'summary';
  sum.innerHTML = `<div class="summary-head"><h2>Opened ${fmt(n)} ${curPack().name} pack${n > 1 ? 's' : ''}</h2>${gods ? `<div class="godline">神 ${gods > 1 ? fmt(gods) + ' GOD PACKS' : 'GOD PACK'}!</div>` : ''}${pities ? `<div class="muted small">Pity kicked in ${pities}×</div>` : ''}
    <div class="muted">Best pull: <b style="color:${TIER_HEX[bestX.c.t]}">${bestX.fin && bestX.fin !== 'n' ? FIN[bestX.fin].name + ' ' : ''}${TIERS[bestX.c.t].name}</b> ${esc(bestX.c.name)} · ${fmt(cards.length)} cards saved</div>
    ${news ? `<div style="color:var(--yellow);font-weight:900">✦ ${fmt(news)} new for your collection</div>` : ''}${gained ? `<div class="muted">+${fmt(gained)} 欠片 from duplicates</div>` : ''}
    ${completed.length ? `<div class="hint">🏮 Set${completed.length > 1 ? 's' : ''} complete: <b>${setList(completed)}</b></div>` : ''}
    <div class="counts">${TIERS.map((t, i) => counts[i] ? `<span class="count" style="--tc:${TIER_HEX[i]}">${t.name} ×${fmt(counts[i])}</span>` : '').reverse().join('')}${FINS.slice(1).reverse().map((f) => fins[f.k] ? `<span class="count tag fin-${f.k}${f.k === 'h' ? ' holo' : ''}" style="padding:7px 11px">${f.name.toUpperCase()} ×${fmt(fins[f.k])}</span>` : '').join('')}</div></div>
    <div class="grid small">${list.slice(0, FIRST).map(cell).join('')}</div>
    ${list.length > FIRST ? `<div class="row" style="justify-content:center;margin-top:16px"><button class="btn" id="showRest">Show the other ${fmt(list.length - FIRST)}</button></div>` : ''}
    <div class="sum-actions">${actionsHTML()}</div>`;
  $('.ov-stage', ov).append(sum);
  wireActions(sum, close); tickShards();
  $('#showRest', sum)?.addEventListener('click', (e) => { $('.grid', sum).insertAdjacentHTML('beforeend', list.slice(FIRST).map((x) => cell(x, 0)).join('')); e.target.closest('.row').remove(); });
  sum.addEventListener('click', (e) => { const c = e.target.closest('[data-char]'); if (c) openChar(+c.dataset.char, c.dataset.fin); });
  sfx.done(); if (completed.length) setTimeout(() => setCelebrate(completed), 500);
}

// ---------- 3D viewer ----------
function viewerHTML(c, fin) {
  return `<div class="viewer" tabindex="0" aria-label="3D view: drag or use arrow keys to turn, F to flip, R to reset">
    <div class="v-stage"><div class="v-card"><div class="v-face front">${cardHTML(c, { fin, tag: 'div' })}<div class="v-shade"></div></div><div class="v-face back">${backHTML()}<div class="v-shade"></div></div></div></div>
    <div class="v-floor" style="--tc:${TIER_HEX[c.t]}"></div>
    <div class="row"><button class="btn sm" data-v="flip">Flip</button><button class="btn sm" data-v="reset">Reset</button><span class="muted small">Drag to spin</span></div></div>`;
}
function wireViewer(box, c, fin) {
  const stage = $('.v-stage', box), body = $('.v-card', box), front = $('.v-face.front', box), back = $('.v-face.back', box), card = $('.card', front);
  const R = Math.PI / 180, IDLE = reduce() ? 0 : 0.014;
  const host = document.createElement('div'); host.className = 'g3-host'; stage.append(host);
  const g3 = G3.mount(host, c, fin, { clear: true, pad: 0.8 }); if (!g3) host.remove(); const in3 = () => !!g3?.live; // the flat card below shows until the 3D one is ready, and stays if it can't be
  let rx = -6, ry = -20, vx = 0, vy = 0, drag = null, target = null, raf = 0, last = 0, touched = -1e9, samples = [];
  const paint = () => {
    body.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
    const facing = Math.cos(rx * R) * Math.cos(ry * R);
    front.style.visibility = facing > 0 ? 'visible' : 'hidden'; back.style.visibility = facing < 0 ? 'visible' : 'hidden';
    $('.v-shade', front).style.setProperty('--shade', (0.5 * (1 - Math.max(0, facing))).toFixed(3));
    $('.v-shade', back).style.setProperty('--shade', (0.5 * (1 - Math.max(0, -facing))).toFixed(3));
    const sx = Math.sin(ry * R), sy = Math.sin(rx * R);
    card.style.setProperty('--mx', `${50 - sx * 90}%`); card.style.setProperty('--my', `${45 + sy * 90}%`);
    card.style.setProperty('--fx', `${50 - sx * 60}%`); card.style.setProperty('--fy', `${50 + sy * 60}%`);
  };
  const tick = (now) => {
    raf = 0; if (!box.isConnected) return; if (in3()) { raf = requestAnimationFrame(tick); return; }
    const dt = Math.min(50, now - (last || now)); last = now;
    if (target) { const k = 1 - Math.exp(-dt / 90); rx += (target.rx - rx) * k; ry += (target.ry - ry) * k; if (Math.abs(target.rx - rx) + Math.abs(target.ry - ry) < 0.05) { rx = target.rx; ry = target.ry; target = null; } }
    else if (!drag && (vx || vy)) { rx += vx * dt; ry += vy * dt; const f = Math.exp(-dt / 400); vx *= f; vy *= f; if (Math.hypot(vx, vy) < 0.004) vx = vy = 0; }
    else if (!drag && IDLE && now - touched > 2500) ry += IDLE * dt;
    paint();
    if (target || drag || vx || vy || IDLE) raf = requestAnimationFrame(tick); else last = 0;
  };
  const go = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const turn = (x, y) => { vx = vy = 0; target = { rx: x, ry: y }; touched = performance.now(); go(); };
  stage.addEventListener('pointerdown', (e) => { if (in3()) return; /* the 3D card takes its own drags */ e.preventDefault(); if (drag) return; stage.setPointerCapture(e.pointerId); drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; target = null; vx = vy = 0; samples = []; touched = performance.now(); go(); });
  stage.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const upside = Math.cos(rx * R) < 0 ? -1 : 1;
    ry += (e.clientX - drag.x) * 0.5 * upside; rx -= (e.clientY - drag.y) * 0.5;
    drag.x = e.clientX; drag.y = e.clientY;
    const now = performance.now(); samples.push({ t: now, rx, ry }); samples = samples.filter((s) => now - s.t < 90);
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return; drag = null; touched = performance.now();
    const a = samples[0], b = samples[samples.length - 1];
    if (a && b.t > a.t && performance.now() - b.t < 60) { const cap = 1.5; vx = Math.max(-cap, Math.min(cap, (b.rx - a.rx) / (b.t - a.t))); vy = Math.max(-cap, Math.min(cap, (b.ry - a.ry) / (b.t - a.t))); if (Math.hypot(vx, vy) > 0.3) sfx.whoosh(); }
    go();
  };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  const flip = () => { sfx.flip(); if (in3()) return g3.flip(); turn(Math.round(rx / 360) * 360, Math.round((ry + 180) / 180) * 180); };
  const reset = () => in3() ? g3.reset() : turn(Math.round(rx / 360) * 360 - 6, Math.round(ry / 360) * 360 - 20);
  box.addEventListener('click', (e) => { const v = e.target.closest('[data-v]')?.dataset.v; if (v === 'flip') flip(); else if (v === 'reset') reset(); });
  box.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [0, -25], ArrowRight: [0, 25], ArrowUp: [25, 0], ArrowDown: [-25, 0] }[e.key];
    if (k && in3()) { e.preventDefault(); g3.nudge(k[1] / 5, -k[0] / 5); } else if (k) { e.preventDefault(); turn((target?.rx ?? rx) + k[0], (target?.ry ?? ry) + k[1]); } else if (e.key === 'f' || e.key === 'F') flip(); else if (e.key === 'r' || e.key === 'R') reset();
  });
  paint(); go();
}

// ---------- character popup ----------
function openChar(id, preferFin) {
  let moreOpen = false;
  const c = BY_ID.get(id); if (!c) return;
  sfx.unlock(); sfx.tap();
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  const render = () => {
    const o = own(c), s = seriesOf(c), fin = preferFin && o?.[preferFin] ? preferFin : bestFin(o), setOk = s && s.members.length >= MIN_SET;
    bg.innerHTML = `<div class="modal t-${c.t}" role="dialog" aria-modal="true" aria-labelledby="mName" style="--tc:${TIER_HEX[c.t]}"><button class="close" aria-label="Close">✕</button>
      <div>${have(c) ? viewerHTML(c, fin) : `<div class="viewer"><div class="v-stage" style="cursor:default">${cardHTML(c, { tag: 'div', missing: true })}</div><p class="muted small">Not collected yet</p></div>`}</div>
      <div class="details"><h2 id="mName">${esc(c.name)}</h2>${c.native ? `<div class="native">${esc(c.native)}</div>` : ''}
        <div class="tier-pill t-${c.t}">${TIERS[c.t].kanji} ${TIERS[c.t].name.toUpperCase()}</div>${titlesHTML(c)}<p class="bio loading">Loading bio…</p>
        <dl class="kv"><dt>Series</dt><dd>${setOk ? `<a href="#/set/${s.id}" data-closemodal>${esc(seriesName(s))}</a>` : esc(seriesName(s))}${s && s.english && s.title !== s.english ? `<div class="muted small">${esc(ROMAJI ? s.english : s.title)}</div>` : ''}</dd>
        ${tot(o) ? `<dt>Level</dt><dd><span class="lv-stars">${'★'.repeat(lvlOf(o))}<i>${'★'.repeat(5 - lvlOf(o))}</i></span>${lvlOf(o) < 5 ? `<div class="muted small">${fmt(gotOf(o))} copies pulled · ${fmt(LV[lvlOf(o)] - gotOf(o))} more for ${lvlOf(o) + 1}★</div>` : '<div class="muted small">Max level · +40% points</div>'}</dd>` : ''}
        <dt>Popularity</dt><dd>#${fmt(c.rank)} of ${fmt(CHARS.length)} · ${fmt(c.fav)} favorites on AniList</dd>
        <dt>Drop chance</dt><dd>${pct(c.p)} per card (${oneIn(c.p)})<div class="muted small">${pct(perPack(c.p))} per pack</div></dd>
        <dt>Finishes</dt><dd><table class="fins"><tr><th></th><th>Chance per card</th><th>Value</th><th>Owned</th></tr>${FINS.filter((f) => !f.ev || xmasOn() || o?.[f.k]).sort((a, b) => FIN[a.k].r - FIN[b.k].r).map((f) => `<tr><td class="fin-${f.k}">${f.name}</td><td>${oneIn(c.p * FIN[f.k].p)}</td><td>${fmt(TIERS[c.t].pts * f.mult)}</td><td>${fmt(o?.[f.k] || 0)}</td></tr>`).join('')}</table></dd>
        <dt>You own</dt><dd>${tot(o) ? `${fmt(tot(o))} ${tot(o) > 1 ? 'copies' : 'copy'}<div class="muted small">${fmt(Math.round(points(c)))} pts · first pulled ${dateStr(o.first / 1000)}</div>` : 'None yet'}</dd>
        ${setOk ? `<dt>Set</dt><dd>${setProgress(s)} / ${s.members.length} collected${S.setsDone[s.id] ? ' · <span style="color:var(--yellow)">complete</span>' : ''}</dd>` : ''}</dl>
        ${tot(o) ? `<div class="owned-row">${FINS.filter((f) => o[f.k]).map((f) => `<button class="btn sm${f.k === fin ? ' cyan' : ''}" data-show="${f.k}" aria-pressed="${f.k === fin}">${f.name}${o[f.k] > 1 ? ' ×' + o[f.k] : ''}</button>`).join('')}</div>` : ''}
        <div class="owned-row acts">${tot(o) ? `<button class="btn sm" data-fav="${fin}" aria-pressed="${!!o.fav[fin]}" title="Favorite this ${FIN[fin].name.toLowerCase()}">${o.fav[fin] ? '★ Favorited' : '☆ Favorite'}</button>
          <button class="btn sm" data-pin aria-pressed="${pinned(c.id, fin)}" title="Show it on your profile shelf">${pinned(c.id, fin) ? '📌 On shelf' : '📌 Showcase'}</button>
          <button class="btn sm" data-gift>🎁 Send</button><button class="btn sm" data-sharec>🔗 Share</button>` : `<button class="btn sm neon" data-craft>⚒ Craft for ${fmt(CRAFT[c.t])} 欠片</button>`}
          <details class="more-acts"${moreOpen ? ' open' : ''}><summary class="btn sm">⋯ More</summary><div class="more-pop">
            ${tot(o) ? '<button class="btn sm" data-inspect>⛶ Inspect</button><button class="btn sm" data-avatar>🖼 Make avatar</button>' : ''}${bountyControls(c)}
            <a class="btn sm" href="#/feedback?card=${c.id}&fin=${fin}" data-closemodal>⚑ Report</a><a class="btn sm" href="https://anilist.co/character/${c.id}" target="_blank" rel="noopener">AniList ↗</a></div></details></div><div class="giftbox"></div>${trainHTML(c)}${isDev() ? devRateHTML(c) : ''}</div></div>`;
    $('.close', bg).onclick = closeM;
    $$('[data-closemodal]', bg).forEach((a) => (a.onclick = closeM));
    $$('[data-fav]', bg).forEach((b) => (b.onclick = () => { const k = b.dataset.fav; o.fav[k] = !o.fav[k]; persist(); sfx.tap(); render(); }));
    $$('[data-show]', bg).forEach((b) => (b.onclick = () => { preferFin = b.dataset.show; sfx.flip(); render(); }));
    $$('[data-pin]', bg).forEach((b) => (b.onclick = () => { togglePin(c.id, fin); sfx.tap(); render(); }));
    $('[data-inspect]', bg)?.addEventListener('click', () => inspect(c, fin));
    $('.more-acts', bg)?.addEventListener('toggle', (e) => { const d = e.target; moreOpen = d.open; if (d.open) { const r = d.getBoundingClientRect(); d.classList.toggle('right', r.left > innerWidth / 2); } });
    if (!bg._more) bg._more = 1, bg.addEventListener('click', (e) => { const d = $('.more-acts[open]', bg); if (d && !d.contains(e.target)) d.open = false; });
    wireBounty(bg, c, render); fillBio(bg, c); if (isDev()) wireDevRate(bg, c); wireTrain(bg, c, render); $('[data-sharec]', bg)?.addEventListener('click', () => shareCard(c, fin));
    $('[data-avatar]', bg)?.addEventListener('click', () => setAvatar(c, fin));
    $('[data-craft]', bg)?.addEventListener('click', () => { if (craft(c)) render(); });
    $('[data-gift]', bg)?.addEventListener('click', () => {
      const box = $('.giftbox', bg);
      if (!signedIn()) { box.innerHTML = '<div class="gift"><span class="muted">Sign in on the <a href="#/friends" data-closemodal>Friends</a> tab to send cards to friends.</span></div>'; $$('[data-closemodal]', box).forEach((a) => (a.onclick = closeM)); box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); toast('Sign in on the Friends tab to send cards'); return; }
      box.innerHTML = friends.length ? `<div class="gift"><b>Send ${esc(c.name)} to…</b><div class="row">${friends.map((f) => `<a class="btn sm" href="#/trade/${f.uid}?give=${c.id}.${fin}" data-closemodal>${avHTML(f.look, f.name)} ${esc(f.name)}</a>`).join('')}</div><span class="muted small">Opens a trade with this card added. Leave their side empty to send it as a gift.</span></div>` : '<div class="gift"><span class="muted">Add friends on the Friends tab first.</span></div>';
      $$('[data-closemodal]', box).forEach((a) => (a.onclick = closeM));
    });
    const v = $('.viewer[tabindex]', bg); if (v) wireViewer(v, c, fin);
  };
  const closeM = () => { bg.remove(); document.removeEventListener('keydown', onKey); if (!document.querySelector('.ov')) document.body.style.overflow = ''; refresh(); };
  const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.inspect')) closeM(); };
  bg.addEventListener('click', (e) => { if (e.target === bg) closeM(); });
  document.addEventListener('keydown', onKey);
  render(); document.body.append(bg); document.body.style.overflow = 'hidden';
  $('.close', bg).focus({ preventScroll: true });
}
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-char]');
  if (c && !c.closest('.summary, .modal')) openChar(+c.dataset.char, c.dataset.fin);
});
// set complete: a gold stamp, the set's faces fanning into a row, rays and confetti. Tap to close.
function setCelebrate(list) {
  if (!list?.length || $('.setc')) return;
  const s = list[0], faces = s.members.slice().sort((a, b) => b.fav - a.fav).slice(0, 7), more = list.length - 1;
  const d = document.createElement('div'); d.className = 'setc'; d.setAttribute('role', 'dialog');
  d.innerHTML = `<i class="setc-rays"></i><canvas class="setc-cf"></canvas><div class="setc-in"><b class="setc-k">完成</b><small>SET COMPLETE</small><h2>${esc(seriesName(s))}</h2>
    <div class="setc-faces">${faces.map((c, i) => `<span style="--i:${i};--n:${faces.length};--tc:${TIER_HEX[c.t]};background-image:url('${esc(c.img)}')"></span>`).join('')}</div>
    <p>${s.members.length} / ${s.members.length} collected${more ? ` · +${more} more set${more > 1 ? 's' : ''}` : ''}</p><a class="btn sm" href="#/set/${s.id}">View set</a></div>`;
  document.body.append(d); sfx.setDone();
  const cv = $('.setc-cf', d), g = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const P = Array.from({ length: reduce() ? 0 : 120 }, () => ({ x: innerWidth / 2, y: innerHeight * 0.4, vx: (Math.random() - 0.5) * 16, vy: -4 - Math.random() * 12, r: Math.random() * 6, c: ['#ffe14d', '#ffb02e', '#ff2e88', '#22e4ff', '#fff'][Math.random() * 5 | 0], s: 4 + Math.random() * 5 }));
  let raf = 0; const step = () => { g.clearRect(0, 0, cv.width, cv.height); for (const p of P) { p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += 0.15; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); } if (P.some((p) => p.y < cv.height + 20)) raf = requestAnimationFrame(step); };
  raf = requestAnimationFrame(step);
  const close = () => { cancelAnimationFrame(raf); d.classList.add('out'); setTimeout(() => d.remove(), 300); };
  d.addEventListener("click", close);
  setTimeout(() => d.isConnected && close(), 5000);
}
