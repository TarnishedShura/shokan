/* SHŌKAN · Arcade games, luck stats, install/update, weekend events, hunt list. Plain scripts sharing one scope: load order is set in index.html. */
'use strict';
// ---------- arcade: mini-games that pay shards from a shared daily pool ----------
const ARC_POOL = 1500; // full rate until this much is earned in a day, then 10%
const GAMES = {
  guess: { name: 'Guess the Character', icon: '❓', desc: 'A blurry face sharpens. Pick the right name, fast.', pays: 'up to 150' },
  hilo: { name: 'Higher or Lower', icon: '⇅', desc: 'Who has more fans on AniList? Keep the streak alive.', pays: '8 per streak, up to 150' },
  memory: { name: 'Memory Match', icon: '🂠', desc: 'Find all 8 pairs in as few flips as you can.', pays: '30–140' },
  mines: { name: 'Minesweeper', icon: '💣', desc: 'Classic. Clear the board without hitting a mine.', pays: '40 / 90 / 160' },
  clicker: { name: 'Shard Clicker', icon: '💎', desc: 'Mine sparks, buy upgrades, refine them into shards.', pays: '100 sparks = 1 欠片' },
};
function arc() {
  S.arc ||= { key: '', earned: 0, plays: {}, best: {}, total: 0, clk: { sp: 0, tot: 0, up: { pick: 0, miner: 0, drill: 0, shrine: 0 } } };
  const k = dayKey(); if (S.arc.key !== k) { S.arc.key = k; S.arc.earned = 0; }
  return S.arc;
}
function arcPay(game, base) {
  const a = arc(); base = Math.max(0, Math.round(base));
  const full = Math.max(0, Math.min(base, arcCap() - a.earned)), amt = full + Math.round((base - full) * 0.1);
  a.earned += base; a.total += amt; a.plays[game] = (a.plays[game] || 0) + 1; S.shards += amt;
  if (game !== 'clicker') bumpMission('arc', () => 1, (m) => m.p === game);
  persist(); tickShards(); checkAch();
  return amt;
}
const arcBest = (game, v, higher = true) => { const a = arc(), b = a.best[game]; if (b === undefined || (higher ? v > b : v < b)) { a.best[game] = v; persist(); return true; } return false; };
MISSION_KINDS.push(Object.assign((r) => { const g = ['guess', 'hilo', 'memory', 'mines'][(r() * 4) | 0]; return { k: 'arc', p: g, goal: 2, text: `Finish 2 games of ${GAMES[g].name}`, reward: 150 }; }, { req: 'arcade' }));
ACH.push(
  { id: 'arc1', name: 'Break time', desc: 'Play an arcade game', reward: 50, test: () => Object.keys(arc().plays).length > 0 },
  { id: 'arc1k', name: 'Arcade regular', desc: 'Earn 1,000 shards in the Arcade', reward: 200, test: () => arc().total >= 1000 },
  { id: 'arc10k', name: 'Arcade legend', desc: 'Earn 10,000 shards in the Arcade', reward: 1000, test: () => arc().total >= 10000 },
  { id: 'guess10', name: 'Know them all', desc: 'Get 10 / 10 in Guess the Character', reward: 300, test: () => (arc().best.guess || 0) >= 10 },
  { id: 'hilo15', name: 'Fan expert', desc: 'Reach a 15 streak in Higher or Lower', reward: 300, test: () => (arc().best.hilo || 0) >= 15 },
  { id: 'mem12', name: 'Photographic', desc: 'Clear Memory Match in 12 moves or fewer', reward: 200, test: () => (arc().best.memory ?? 99) <= 12 },
  { id: 'minesH', name: 'Bomb squad', desc: 'Win Minesweeper on Hard', reward: 300, test: () => !!arc().best.minesH },
  { id: 'clk1m', name: 'Crystal tycoon', desc: 'Mine 1,000,000 sparks', reward: 500, test: () => arc().clk.tot >= 1e6 },
);
let arcCleanup = null;
const arcStop = () => { if (arcCleanup) { const f = arcCleanup; arcCleanup = null; f(); } };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[(Math.random() * a.length) | 0];
const KNOWN = CHARS.filter((c) => c.rank <= 1500);
function poolBar() {
  const a = arc(), p = Math.min(1, a.earned / arcCap());
  return `<div class="pity arc-pool"><div class="meta"><span>Today’s arcade pool: <b>${fmt(Math.min(a.earned, arcCap()))} / ${fmt(arcCap())}</b> 欠片 at full rate${evIs('dupe') ? ' (doubled this weekend)' : ''}${a.earned >= arcCap() ? ' · now paying 10%' : ''}</span><span class="muted">resets at midnight</span></div><div class="bar"><i style="width:${p * 100}%"></i></div></div>`;
}
function rewardHTML(title, lines, amt, again) {
  return `<div class="arc-result"><h2>${title}</h2>${lines}<div class="arc-pay">+${fmt(amt)} 欠片</div>${arc().earned > arcCap() ? '<p class="muted small">Today’s full-rate pool is used up, so rewards are at 10% until midnight.</p>' : ''}<div class="row" style="justify-content:center"><button class="btn neon" data-again>${again}</button><a class="btn" href="#/arcade">Back to Arcade</a></div></div>`;
}
function pageArcade(game) {
  arcStop();
  if (game && GAMES[game]) return ({ guess: gGuess, hilo: gHilo, memory: gMemory, mines: gMines, clicker: gClicker })[game]();
  const a = arc();
  main().innerHTML = `<h1>Arcade</h1><p class="sub">Quick games for a break. They pay shards from a shared daily pool.</p>${poolBar()}
    <div class="arc-grid section">${Object.entries(GAMES).map(([k, g]) => `<a class="arc-tile" href="#/arcade/${k}"><span class="ai">${g.icon}</span><b>${g.name}</b><span>${g.desc}</span><small>Pays ${g.pays}${a.best[k] !== undefined && k !== 'mines' ? ` · best ${fmt(a.best[k])}${k === 'memory' ? ' moves' : ''}` : ''}</small><i class="ap">▶ PLAY</i><em class="abg">${g.icon}</em></a>`).join('')}</div>
    <p class="muted small">Lifetime arcade earnings: ${fmt(a.total)} 欠片</p>`;
  refresh = () => pageArcade();
}
const gameHead = (k, extra = '') => `<div class="arc-head"><a class="btn sm" href="#/arcade">← Arcade</a><h1>${GAMES[k].icon} ${GAMES[k].name}</h1>${extra}</div>${poolBar()}`;

// ---------- Guess the Character ----------
function gGuess() {
  const ROUNDS = 10, TIME = 9000;
  let round = 0, score = 0, right = 0, streak = 0, timer = 0, raf = 0, live = true;
  arcCleanup = () => { live = false; clearTimeout(timer); cancelAnimationFrame(raf); };
  const qs = shuffle(KNOWN.slice()).slice(0, ROUNDS);
  qs.forEach((c) => (new Image().src = c.img));
  const ask = () => {
    if (!live) return;
    if (round >= ROUNDS) return finish();
    const c = qs[round], near = KNOWN.filter((x) => x !== c && Math.abs(x.rank - c.rank) < 400 && x.name !== c.name);
    const opts = shuffle([c, ...shuffle(near).slice(0, 3)]);
    main().innerHTML = `${gameHead('guess', `<span class="arc-score">Round ${round + 1}/${ROUNDS} · ${score} pts${streak > 1 ? ` · 🔥${streak}` : ''}</span>`)}
      <div class="gq"><div class="gq-img"><img src="${c.img}" alt="" draggable="false"></div><div class="bar gq-time"><i></i></div>
      <div class="gq-opts">${opts.map((o) => `<button class="btn" data-o="${o.id}">${esc(o.name)}<small>${esc(seriesName(seriesOf(o)))}</small></button>`).join('')}</div></div>`;
    const img = $('.gq-img img'), bar = $('.gq-time i'), t0 = performance.now();
    const tick = (now) => { const p = Math.min(1, (now - t0) / TIME); img.style.filter = `blur(${(1 - p) ** 1.4 * 13}px) saturate(${0.45 + p * 0.55})`; bar.style.width = `${(1 - p) * 100}%`; if (p < 1 && live) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    const answer = (id) => {
      cancelAnimationFrame(raf); clearTimeout(timer);
      const ok = id === c.id, remain = Math.max(0, 1 - (performance.now() - t0) / TIME);
      img.style.filter = 'none';
      $$('[data-o]').forEach((b) => { b.disabled = true; if (+b.dataset.o === c.id) b.classList.add('ok'); else if (+b.dataset.o === id) b.classList.add('bad'); });
      if (ok) { score += 5 + Math.round(6 * remain) + Math.min(streak, 4); right++; streak++; sfx.reveal(Math.min(4, 1 + streak)); } else { streak = 0; sfx.rumble(1); }
      round++; timer = setTimeout(ask, ok ? 900 : 1600);
    };
    $$('[data-o]').forEach((b) => (b.onclick = () => answer(+b.dataset.o)));
    timer = setTimeout(() => answer(-1), TIME);
  };
  const finish = () => {
    const amt = arcPay('guess', Math.min(150, score)); const nb = arcBest('guess', right);
    main().innerHTML = gameHead('guess') + rewardHTML(`${right} / ${ROUNDS} correct`, `<p class="muted">${score} points${nb ? ' · new best!' : ''}</p>`, amt, 'Play again');
    sfx.done(); $('[data-again]').onclick = () => pageArcade('guess');
  };
  ask();
}

// ---------- Higher or Lower ----------
function gHilo() {
  const POOL = CHARS.filter((c) => c.rank <= 2500);
  const next = (a) => { for (let i = 0; i < 30; i++) { const b = pick(POOL); const r = b.fav / a.fav; if (b !== a && r > 0.33 && r < 3) return b; } return pick(POOL); };
  let L = pick(POOL), R = next(L), streak = 0, busy = false, live = true, t = 0;
  arcCleanup = () => { live = false; clearTimeout(t); };
  const side = (c, show) => `<div class="hl-side"><div class="hl-img" style="background-image:url('${c.img}')"></div><b>${esc(c.name)}</b><span class="muted small">${esc(seriesName(seriesOf(c)))}</span><div class="hl-fans">${show ? `${fmt(c.fav)}<small>fans</small>` : '<span class="q">?</span>'}</div></div>`;
  const draw = () => {
    main().innerHTML = `${gameHead('hilo', `<span class="arc-score">Streak ${streak}${arc().best.hilo ? ` · best ${arc().best.hilo}` : ''}</span>`)}
      <div class="hl">${side(L, true)}<div class="hl-mid"><span>vs</span></div>${side(R, false)}</div>
      <p class="hl-q">Does <b>${esc(R.name)}</b> have more or fewer fans?</p>
      <div class="row" style="justify-content:center"><button class="btn neon" data-g="1">▲ More</button><button class="btn cyan" data-g="-1">▼ Fewer</button></div>`;
    $$('[data-g]').forEach((b) => (b.onclick = () => guess(+b.dataset.g)));
  };
  const guess = (g) => {
    if (busy) return; busy = true; $$('[data-g]').forEach((b) => (b.disabled = true));
    const ok = R.fav === L.fav || Math.sign(R.fav - L.fav) === g, el = $$('.hl-fans')[1], t0 = performance.now();
    const count = (now) => { const p = Math.min(1, (now - t0) / 700); el.innerHTML = `${fmt(Math.round(R.fav * (1 - (1 - p) ** 3)))}<small>fans</small>`; if (p < 1 && live) requestAnimationFrame(count); else done(); };
    const done = () => {
      el.classList.add(ok ? 'ok' : 'bad');
      if (ok) { streak++; sfx.reveal(Math.min(5, 1 + Math.floor(streak / 3))); t = setTimeout(() => { L = R; R = next(L); busy = false; draw(); }, 800); }
      else { sfx.rumble(1); t = setTimeout(over, 1100); }
    };
    requestAnimationFrame(count);
  };
  const over = () => {
    const amt = streak ? arcPay('hilo', Math.min(150, streak * 8)) : 0; const nb = arcBest('hilo', streak);
    main().innerHTML = gameHead('hilo') + rewardHTML(`Streak: ${streak}`, `<p class="muted">${esc(R.name)} has ${fmt(R.fav)} fans, ${esc(L.name)} has ${fmt(L.fav)}.${nb && streak ? ' New best!' : ''}</p>`, amt, 'Play again');
    sfx.done(); $('[data-again]').onclick = () => pageArcade('hilo');
  };
  draw();
}

// ---------- Memory Match ----------
function gMemory() {
  const mine = CHARS.filter((c) => have(c)), src = mine.length >= 8 ? mine : KNOWN;
  const deck = shuffle(shuffle(src.slice()).slice(0, 8).flatMap((c) => [c, c]));
  let open = [], moves = 0, found = 0, t0 = 0, iv = 0, lock = false;
  arcCleanup = () => clearInterval(iv);
  deck.forEach((c) => (new Image().src = c.img));
  main().innerHTML = `${gameHead('memory', '<span class="arc-score" id="memInfo">0 moves · 0:00</span>')}
    <div class="mem">${deck.map((c, i) => `<button class="mem-card" data-i="${i}" aria-label="Card ${i + 1}"><div class="mem-in"><div class="mem-f mem-back">${backHTML()}</div><div class="mem-f mem-front" style="background-image:url('${c.img}')"><span>${esc(c.name)}</span></div></div></button>`).join('')}</div>`;
  const info = () => { const s = t0 ? Math.floor((Date.now() - t0) / 1000) : 0; $('#memInfo').textContent = `${moves} moves · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  $$('.mem-card').forEach((b) => (b.onclick = () => {
    if (lock || b.classList.contains('up')) return;
    if (!t0) { t0 = Date.now(); iv = setInterval(info, 500); }
    b.classList.add('up'); sfx.flip(); open.push(b);
    if (open.length < 2) return;
    moves++; info();
    const [a, c] = open; open = [];
    if (deck[a.dataset.i] === deck[c.dataset.i]) { found++; a.classList.add('got'); c.classList.add('got'); sfx.reveal(2); if (found === 8) setTimeout(finish, 600); }
    else { lock = true; setTimeout(() => { a.classList.remove('up'); c.classList.remove('up'); lock = false; }, 800); }
  }));
  const finish = () => {
    clearInterval(iv); const secs = Math.round((Date.now() - t0) / 1000);
    const amt = arcPay('memory', Math.max(30, Math.min(140, 140 - (moves - 8) * 6))); const nb = arcBest('memory', moves, false);
    main().innerHTML = gameHead('memory') + rewardHTML(`Cleared in ${moves} moves`, `<p class="muted">${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}${nb ? ' · new best!' : ''}</p>`, amt, 'Play again');
    sfx.done(); $('[data-again]').onclick = () => pageArcade('memory');
  };
}

// ---------- Minesweeper ----------
const MINES = { easy: { w: 9, h: 9, m: 10, pay: 40, par: 60 }, medium: { w: 12, h: 12, m: 22, pay: 90, par: 150 }, hard: { w: 16, h: 16, m: 40, pay: 160, par: 300 } };
let minesLevel = 'easy';
function gMines() {
  const L = MINES[minesLevel], N = L.w * L.h;
  let mine = null, state = new Array(N).fill(0), left = N - L.m, flags = 0, over = false, flagMode = false, t0 = 0, iv = 0;
  arcCleanup = () => clearInterval(iv);
  const nb = (i) => { const x = i % L.w, y = (i / L.w) | 0, out = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if ((dx || dy) && nx >= 0 && ny >= 0 && nx < L.w && ny < L.h) out.push(ny * L.w + nx); } return out; };
  const count = (i) => nb(i).reduce((a, j) => a + mine[j], 0);
  main().innerHTML = `${gameHead('mines', '<span class="arc-score" id="msInfo"></span>')}
    <div class="row ms-bar">${Object.keys(MINES).map((k) => `<button class="chip" data-lv="${k}" aria-pressed="${k === minesLevel}">${k[0].toUpperCase() + k.slice(1)} · ${MINES[k].pay} 欠片</button>`).join('')}<button class="btn sm" id="msFlag" aria-pressed="false">🚩 Flag mode</button></div>
    <div class="ms" style="--w:${L.w}">${Array.from({ length: N }, (_, i) => `<button class="ms-c" data-i="${i}" aria-label="Cell"></button>`).join('')}</div>
    <p class="muted small" style="text-align:center">Right-click or long-press to flag · click a number to clear around it · under ${L.par}s pays +25%</p>`;
  const cells = $$('.ms-c'), info = () => { const s = t0 ? Math.floor((Date.now() - t0) / 1000) : 0; $('#msInfo').textContent = `💣 ${L.m - flags} · ${s}s`; };
  info();
  const place = (safe) => { mine = new Array(N).fill(0); const ban = new Set([safe, ...nb(safe)]); let k = 0; while (k < L.m) { const i = (Math.random() * N) | 0; if (!mine[i] && !ban.has(i)) { mine[i] = 1; k++; } } };
  const open = (i) => {
    const st = [i];
    while (st.length) {
      const j = st.pop(); if (state[j]) continue;
      state[j] = 1; left--; const n = count(j), el = cells[j];
      el.classList.add('open'); if (n) { el.textContent = n; el.dataset.n = n; } else st.push(...nb(j).filter((k) => !state[k]));
    }
  };
  const click = (i) => {
    if (over) return;
    if (!mine) { place(i); t0 = Date.now(); iv = setInterval(info, 1000); }
    if (state[i] === 2) return;
    if (state[i] === 1) { // chord
      const n = count(i), around = nb(i); if (around.filter((k) => state[k] === 2).length !== n) return;
      for (const k of around) if (!state[k]) { if (mine[k]) return lose(k); open(k); }
    } else { if (mine[i]) return lose(i); open(i); }
    sfx.tap(); if (left === 0) win();
  };
  const flag = (i) => { if (over || state[i] === 1 || !mine) return; state[i] = state[i] === 2 ? 0 : 2; flags += state[i] === 2 ? 1 : -1; cells[i].classList.toggle('flag', state[i] === 2); sfx.flip(); info(); };
  const lose = (i) => {
    over = true; clearInterval(iv); sfx.rumble(3); cells[i].classList.add('boom');
    mine.forEach((m, k) => { if (m) cells[k].classList.add('mine'); });
    setTimeout(() => { $('.ms').insertAdjacentHTML('afterend', `<div class="arc-result small"><h2>Boom.</h2><div class="row" style="justify-content:center"><button class="btn neon" data-again>Try again</button><a class="btn" href="#/arcade">Back to Arcade</a></div></div>`); $('[data-again]').onclick = () => gMines(); }, 700);
  };
  const win = () => {
    over = true; clearInterval(iv); const secs = Math.round((Date.now() - t0) / 1000), fast = secs <= L.par;
    const amt = arcPay('mines', L.pay * (fast ? 1.25 : 1)); if (minesLevel === 'hard') { arc().best.minesH = 1; persist(); checkAch(); }
    main().innerHTML = gameHead('mines') + rewardHTML(`Cleared ${minesLevel} in ${secs}s`, `<p class="muted">${fast ? 'Under par: +25%!' : `Par is ${L.par}s for the speed bonus.`}</p>`, amt, 'Play again');
    sfx.setDone(); $('[data-again]').onclick = () => gMines();
  };
  let press = 0, pressI = -1, longed = false;
  const grid = $('.ms');
  grid.addEventListener('contextmenu', (e) => { e.preventDefault(); const c = e.target.closest('.ms-c'); if (c) flag(+c.dataset.i); });
  grid.addEventListener('pointerdown', (e) => { const c = e.target.closest('.ms-c'); if (!c || e.button > 0) return; longed = false; pressI = +c.dataset.i; clearTimeout(press); press = setTimeout(() => { longed = true; flag(pressI); navigator.vibrate?.(20); }, 420); });
  grid.addEventListener('pointerup', () => clearTimeout(press)); grid.addEventListener('pointerleave', () => clearTimeout(press));
  grid.addEventListener('click', (e) => { const c = e.target.closest('.ms-c'); if (!c || longed) return; const i = +c.dataset.i; if (flagMode && state[i] !== 1) flag(i); else click(i); });
  $$('[data-lv]').forEach((b) => (b.onclick = () => { minesLevel = b.dataset.lv; sfx.tap(); gMines(); }));
  $('#msFlag').onclick = (e) => { flagMode = !flagMode; e.currentTarget.setAttribute('aria-pressed', flagMode); };
}

// ---------- Shard Clicker (sparks keep coming while the site is open) ----------
const UPS = [
  ['pick', 'Sharper pick', '+1 spark per click', 50, 1.6],
  ['miner', 'Spark miner', '+0.5 sparks a second', 100, 1.55],
  ['drill', 'Neon drill', '+4 sparks a second', 1200, 1.6],
  ['shrine', 'Crystal shrine', '+25 sparks a second', 15000, 1.65],
];
const upCost = (u) => Math.round(u[3] * u[4] ** arc().clk.up[u[0]]);
const perClick = () => 1 + arc().clk.up.pick;
const perSec = () => { const u = arc().clk.up; return u.miner * 0.5 + u.drill * 4 + u.shrine * 25; };
let clkAcc = 0;
setInterval(() => { const ps = perSec(); if (!ps) return; const k = arc().clk; k.sp += ps; k.tot += ps; clkAcc++; if (clkAcc % 10 === 0) persist(); document.dispatchEvent(new Event('sparks')); }, 1000);
function gClicker() {
  const k = arc().clk;
  main().innerHTML = `${gameHead('clicker')}
    <div class="clk"><div class="clk-main"><div class="clk-sp"><b id="spN"></b><span>sparks</span><small id="spRate"></small></div>
      <button class="crystal" id="crystal" aria-label="Mine the crystal"><i></i></button>
      <button class="btn neon" id="refine"></button><p class="muted small">Sparks build up while the site is open, on any page.</p></div>
      <div class="clk-ups" id="ups"></div></div>`;
  const draw = () => {
    $('#spN').textContent = fmt(Math.floor(k.sp)); $('#spRate').textContent = `${fmt(perClick())} per click · ${fmt(perSec())} per second`;
    const can = Math.floor(k.sp / 100); const rb = $('#refine'); rb.textContent = can ? `Refine ${fmt(can * 100)} sparks → ${fmt(can)} 欠片` : 'Refine (needs 100 sparks)'; rb.disabled = !can;
    $('#ups').innerHTML = UPS.map((u) => `<button class="clk-up" data-up="${u[0]}" ${k.sp >= upCost(u) ? '' : 'disabled'}><b>${u[1]} <span class="muted">×${k.up[u[0]]}</span></b><span>${u[2]}</span><small>${fmt(upCost(u))} sparks</small></button>`).join('');
  };
  const onSparks = () => { if ($('#spN')) draw(); };
  document.addEventListener('sparks', onSparks); arcCleanup = () => document.removeEventListener('sparks', onSparks);
  $('#crystal').onclick = (e) => {
    const g = perClick(); k.sp += g; k.tot += g; draw(); sfx.tap();
    const f = document.createElement('span'); f.className = 'clk-float'; f.textContent = `+${g}`; f.style.left = `${e.offsetX || 80}px`; f.style.top = `${e.offsetY || 80}px`; e.currentTarget.append(f); setTimeout(() => f.remove(), 800);
    if (k.tot % 50 < g) persist();
  };
  $('#refine').onclick = () => { const can = Math.floor(k.sp / 100); if (!can) return; k.sp -= can * 100; const amt = arcPay('clicker', can); toast(`💎 Refined into ${fmt(amt)} 欠片`); sfx.done(); draw(); };
  $('#ups').onclick = (e) => { const b = e.target.closest('[data-up]'); if (!b) return; const u = UPS.find((x) => x[0] === b.dataset.up), c = upCost(u); if (k.sp < c) return; k.sp -= c; k.up[u[0]]++; persist(); sfx.reveal(2); draw(); };
  draw();
}

// ---------- luck stats ----------
const dayMs = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
function luckHTML() {
  const L = S.luck || { since: [0, 0, 0], worst: [0, 0, 0], days: {} }, tn = S.tierN || [], hi = tn.slice(4).reduce((a, b) => a + b, 0), cards = tn.reduce((a, b) => a + b, 0);
  const names = ['Legendary+', 'Mythic+', 'Divine'];
  const days = [], today = new Date(); today.setHours(0, 0, 0, 0);
  for (let i = 13; i >= 0; i--) { const d = new Date(today); d.setDate(d.getDate() - i); const k = dayKey(d); days.push({ k, d, v: L.days[k] || [0, 0, 0] }); }
  const maxC = Math.max(1, ...days.map((x) => x.v[0]));
  const best = Object.entries(L.days).sort((a, b) => b[1][2] - a[1][2])[0];
  return `<section class="section panel"><h2 style="margin-bottom:12px">Streaks and droughts</h2>
    <div class="drought">${names.map((n, j) => `<div><span class="muted small">Cards since your last ${n}</span><b>${fmt(L.since[j])}</b><span class="muted small">Longest wait: ${fmt(L.worst[j])}</span></div>`).join('')}
      <div><span class="muted small">Average gap between Legendary+</span><b>${hi ? fmt(Math.round(cards / hi)) : '–'}</b><span class="muted small">Expected: about ${fmt(Math.round(1 / TIER_P.slice(4).reduce((a, b) => a + b, 0)))}</span></div></div>
    <h3 class="small-h">Last 14 days</h3>
    <div class="days">${days.map((x) => `<div class="day" title="${x.d.toLocaleDateString()} · ${fmt(x.v[0])} cards · ${fmt(x.v[1])} Legendary+"><div class="dbar"><i style="height:${x.v[0] / maxC * 100}%"></i>${x.v[1] ? `<em>${fmt(x.v[1])}</em>` : ''}</div><span>${x.d.toLocaleDateString(undefined, { weekday: 'narrow' })}</span></div>`).join('')}</div>
    <p class="muted small">Bar height is cards pulled that day; the gold number is Legendary-or-better pulls.${best ? ` Your luckiest day so far: <b>${new Date(dayMs(best[0])).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</b> (${fmt(best[1][1])} Legendary+ out of ${fmt(best[1][0])} cards).` : ''} Days before tracking began show as empty.</p></section>`;
}

// ---------- level achievements ----------
ACH.push(
  { id: 'lv5', name: 'Fully powered', desc: 'Get a card to 5★', reward: 200, test: () => CHARS.some((c) => lvlOf(own(c)) >= 5) },
  { id: 'lv5x25', name: 'Power collector', desc: 'Get 25 cards to 5★', reward: 1000, test: () => CHARS.reduce((a, c) => a + (lvlOf(own(c)) >= 5 ? 1 : 0), 0) >= 25 },
  { id: 'season', name: 'Fresh faces', desc: 'Collect 25 characters from the New Season pack', reward: 300, test: () => !!PACK.season && PACK.season.pool.reduce((a, c) => a + (have(c) ? 1 : 0), 0) >= 25 },
);

// ---------- app: install, offline and update notices ----------
const APP_VERSION = '21.11';
const hosted = /^https?:$/.test(location.protocol);
let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; const p = $('#appPanel'); if (p) { p.innerHTML = appHTML(); wireApp(); } });
addEventListener('appinstalled', () => { installEvt = null; toast('Installed! SHŌKAN is now an app on this device.'); });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
function appHTML() {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  return `<h2>App</h2>${!hosted ? '<p class="muted">Installing works once the site is online (not from a local folder).</p>'
    : standalone() ? '<p class="muted">You’re using the installed app. It updates itself whenever the site changes.</p>'
    : installEvt ? '<p class="muted">Install SHŌKAN as an app: it gets its own icon and window, works offline, and updates itself.</p><button class="btn neon" id="installBtn">Install app</button>'
    : ios ? '<p class="muted">On iPhone or iPad: tap <b>Share</b>, then <b>Add to Home Screen</b>.</p>'
    : '<p class="muted">Use your browser’s menu: <b>Install app</b> or <b>Add to Home screen</b>.</p>'}
    <p class="muted small" style="margin-top:10px">Version ${APP_VERSION}</p>`;
}
function wireApp() { $('#installBtn')?.addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; const p = $('#appPanel'); if (p) p.innerHTML = appHTML(); }); }
if (hosted && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
let updateShown = false;
async function checkUpdate() {
  if (!hosted || updateShown) return;
  try {
    const v = (await (await fetch('version.json', { cache: 'no-store' })).json()).v;
    if (v && v !== APP_VERSION) {
      updateShown = true;
      const b = document.createElement('div'); b.className = 'update-bar'; b.innerHTML = '<span>✨ A new version of SHŌKAN is ready.</span><button class="btn sm neon">Refresh</button>';
      $('button', b).onclick = async () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* ignore */ } try { await (await navigator.serviceWorker.getRegistration())?.update(); const ks = await caches.keys(); await Promise.all(ks.filter((k) => k.includes('shell')).map((k) => caches.delete(k))); } catch { /* ignore */ } location.reload(); };
      document.body.append(b);
    }
  } catch { /* offline */ }
}
setInterval(checkUpdate, 10 * 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });

// ---------- weekend events (Fri–Sun), rotating every week ----------
const EVENTS = [
  { k: 'holo', name: 'Holo Weekend', icon: '✨', desc: 'Holo finishes are twice as likely.' },
  { k: 'divine', name: 'Divine Descent', icon: '神', desc: 'Divine cards are 3× as likely.' },
  { k: 'prem', name: 'Premium Sale', icon: '極', desc: 'Premium packs cost half: 300 欠片.' },
  { k: 'god', name: 'Blessed Weekend', icon: '⛩', desc: 'God packs are twice as likely.' },
  { k: 'dupe', name: 'Shard Rush', icon: '💎', desc: 'Duplicates give double shards, and the Arcade pool is doubled.' },
];
function eventAt(d = new Date()) {
  const fri = new Date(d); fri.setHours(0, 0, 0, 0); fri.setDate(fri.getDate() - ((d.getDay() + 2) % 7));
  const wk = Math.round((fri - new Date(2026, 0, 2)) / 6048e5), ev = EVENTS[((wk % EVENTS.length) + EVENTS.length) % EVENTS.length];
  const end = new Date(fri); end.setDate(end.getDate() + 3);
  return { ...ev, start: fri, end, active: d >= fri && d < end };
}
const EV = () => { const e = eventAt(); return e.active ? e : null; };
const evIs = (k) => EV()?.k === k;
const costOf = (p) => (p.k === 'prem' && evIs('prem') ? Math.round(p.cost / 2) : p.cost);
const arcCap = () => ARC_POOL * (evIs('dupe') ? 2 : 1);
const leftStr = (ms) => { const h = Math.floor(ms / 3600000), d = Math.floor(h / 24); return d ? `${d}d ${h % 24}h` : `${h}h ${Math.floor(ms / 60000) % 60}m`; };
function eventHTML() {
  const now = new Date(), e = eventAt(now);
  if (e.active) return `<section class="section event live"><span class="ev-icon">${e.icon}</span><div><span class="ev-tag">EVENT LIVE · ends in ${leftStr(e.end - now)}</span><b>${e.name}</b><span>${e.desc}</span></div></section>`;
  const nx = eventAt(new Date(+e.start + 7 * 864e5 + 3600000));
  return `<section class="section event"><span class="ev-icon">${nx.icon}</span><div><span class="ev-tag">NEXT EVENT · starts in ${leftStr(nx.start - now)}</span><b>${nx.name}</b><span>${nx.desc} Every weekend, Friday to Sunday.</span></div></section>`;
}

// ---------- bounty list: cards you’re hunting ----------
const BOUNTY_MAX = 10;
const bounties = () => (S.bounty ||= []);
const hunted = (id) => bounties().some((b) => b.id === id);
function claimBounty(c, fin) {
  const i = bounties().findIndex((b) => b.id === c.id && (b.f === 'n' || b.f === fin));
  if (i < 0) return false;
  S.bounty.splice(i, 1); S.bountyN = (S.bountyN || 0) + 1; return true;
}
const finLabel = (f) => (f === 'n' ? 'Any finish' : FIN[f].name);
function bountyControls(c) {
  const mine = bounties().filter((b) => b.id === c.id), taken = new Set(mine.map((b) => b.f));
  const opts = FINS.filter((f) => !taken.has(f.k) && !(f.k === 'n' && have(c)));
  return `${mine.map((b) => `<button class="btn sm cyan" data-unhuntf="${b.f}" title="Stop hunting">🎯 ${finLabel(b.f)} ✕</button>`).join('')}${opts.length ? `<span class="hunt-pick"><select class="select sm" data-hf>${opts.map((f) => `<option value="${f.k}">${f.k === 'n' ? 'Any finish' : f.name}</option>`).join('')}</select><button class="btn sm" data-hunt="on">🎯 Hunt</button></span>` : ''}`;
}
function wireBounty(bg, c, rerender) {
  $$('[data-unhuntf]', bg).forEach((b) => b.addEventListener('click', () => { S.bounty = bounties().filter((x) => !(x.id === c.id && x.f === b.dataset.unhuntf)); persist(); sfx.tap(); rerender(); }));
  $('[data-hunt="on"]', bg)?.addEventListener('click', () => {
    if (bounties().length >= BOUNTY_MAX) { toast(`Your hunt list holds ${BOUNTY_MAX} entries: remove one first`, true); return; }
    const f = $('[data-hf]', bg).value; bounties().push({ id: c.id, f, t: Date.now() }); persist(); sfx.reveal(2); toast(`🎯 Now hunting ${c.name}${f === 'n' ? '' : ` (${FIN[f].name})`}`); rerender();
  });
}
function bountyHTML() {
  const list = bounties().map((b) => ({ b, c: BY_ID.get(b.id) })).filter((x) => x.c);
  return `<section class="section panel bounty"><div class="sec-head"><h2>🎯 Hunt list</h2><span class="muted small">${list.length} / ${BOUNTY_MAX} · open any card and press 🎯 Hunt</span></div>
    ${list.length ? `<div class="scroller">${list.map(({ b, c }) => `<div class="hunt-item">${have(c) ? cardHTML(c, { fin: b.f !== 'n' && own(c)[b.f] ? b.f : bestFin(own(c)) }) : cardHTML(c, { missing: true })}<div class="hunt-meta"><span>${finLabel(b.f)}</span><button class="chip" data-unhunt="${c.id}" data-uf="${b.f}" aria-label="Stop hunting ${esc(c.name)}">✕</button></div></div>`).join('')}</div>`
    : '<p class="muted" style="margin:0">Nothing on your list yet. Pin cards you want, and pulling one gets its own big moment.</p>'}</section>`;
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-unhunt]'); if (!b) return; e.stopPropagation(); S.bounty = bounties().filter((x) => !(x.id === +b.dataset.unhunt && x.f === b.dataset.uf)); persist(); sfx.tap(); refresh(); });
ACH.push(
  { id: 'ffas', name: 'Masterpiece', desc: 'Pull a Full Art Signed card', reward: 1000, test: () => (S.finN?.[5] || 0) > 0 },
  { id: 'bounty1', name: 'Bounty hunter', desc: 'Claim a card from your hunt list', reward: 100, test: () => (S.bountyN || 0) >= 1 },
  { id: 'bounty10', name: 'Most wanted', desc: 'Claim 10 cards from your hunt list', reward: 500, test: () => (S.bountyN || 0) >= 10 },
);
