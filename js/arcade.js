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
// ---------- arcade cabinet frame (v21.12): neon marquee, LED readout, CRT screen, start + result screens ----------
const ARC_COL = { guess: 'var(--cyan)', hilo: 'var(--pink)', memory: 'var(--yellow)', mines: '#3ee08f', clicker: '#b66bff' };
const ARC_RULES = {
  guess: ['A blurry, glitchy face slowly clears up.', 'Pick the right name before the timer runs out.', 'Faster answers and streaks score more.'],
  hilo: ['Who has more fans on AniList?', 'Guess ▲ More or ▼ Fewer for each new challenger.', 'One wrong guess ends the run.'],
  memory: ['16 cards, 8 pairs.', 'Flip two at a time to find the matches.', 'Fewer moves pay more.'],
  mines: ['Clear every safe cell without hitting a mine.', 'Right-click, long-press or use Flag mode to flag.', 'Tap a number to clear around it. Beat par time for +25%.'],
};
const arcSfx = () => sfx.preload(['slash', 'scratch', 'victory', 'punch', 'lightning', 'flip']);
const scr = () => $('.cab-scr');
const led = (h) => { const e = $('#cabLed'); if (e) e.innerHTML = h; };
const pad = (n, l = 3) => (n < 0 ? '-' + String(-n).padStart(l - 1, '0') : String(n).padStart(l, '0'));
const cab = (k, body = '', score = '') => `<div class="cab" style="--ac:${ARC_COL[k]}"><div class="cab-marq"><a class="btn sm" href="#/arcade">← Arcade</a><h1><i>${GAMES[k].icon}</i>${GAMES[k].name}</h1><span class="cab-led" id="cabLed">${score}</span></div>${poolBar()}<div class="cab-scr">${body}</div><div class="cab-deck" aria-hidden="true"><span class="cd-stick"><i></i></span><span class="cd-lbl">SHŌKAN ARCADE</span><span class="cd-btns">${'<i></i>'.repeat(6)}</span></div></div>`;
const zap = (c, el = scr()) => { if (!el || reduce()) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
function pop(txt, cls = '', host = scr(), x, y) {
  if (!host) return;
  const e = document.createElement('span'); e.className = `cab-pop ${cls}`; e.innerHTML = txt;
  if (x !== undefined) { e.style.left = `${x}px`; e.style.top = `${y}px`; }
  host.append(e); setTimeout(() => e.remove(), 1100);
}
function arcStart(k, go, extra = '') {
  arcSfx();
  const b = arc().best[k], best = b === undefined ? '' : ({ guess: `${b} / 10`, hilo: `${b} streak`, memory: `${b} moves` })[k];
  main().innerHTML = cab(k, `<div class="cab-title"><em>${GAMES[k].icon}</em><h2>${GAMES[k].name}</h2><ul>${ARC_RULES[k].map((r) => `<li>${r}</li>`).join('')}</ul>${extra}${best ? `<p class="ct-best">HIGH SCORE · ${best}</p>` : ''}<button class="btn neon ct-go" id="ctGo">▶ PRESS START</button><span class="ct-coin">INSERT COIN · PAYS ${GAMES[k].pays.toUpperCase()}</span></div>`, 'READY');
  let went = false;
  const kd = (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button, a, input')) { e.preventDefault(); start(); } };
  const start = () => { if (went) return; went = true; document.removeEventListener('keydown', kd); arcCleanup = null; sfx.coin(); go(); };
  document.addEventListener('keydown', kd); arcCleanup = () => document.removeEventListener('keydown', kd);
  $('#ctGo').onclick = start;
}
function arcResult(k, { ban, title, lines = '', amt, nb, again = 'Play again', onAgain }) {
  const clear = ban !== 'GAME OVER';
  main().innerHTML = cab(k, `<div class="arc-result cab-res${clear ? ' clear' : ''}"><div class="cr-ban">${ban}</div>${nb ? '<div class="cr-hi">★ NEW HIGH SCORE ★</div>' : ''}<h2>${title}</h2>${lines}<div class="arc-pay">+<b id="payN">${reduce() || !amt ? fmt(amt) : 0}</b> 欠片</div>${arc().earned > arcCap() ? '<p class="muted small">Today’s full-rate pool is used up, so rewards are at 10% until midnight.</p>' : ''}<div class="row" style="justify-content:center"><button class="btn neon" data-again>${again}</button><a class="btn" href="#/arcade">Back to Arcade</a></div></div>`, clear ? 'CLEAR' : 'GAME OVER');
  $('[data-again]').onclick = () => { arcStop(); onAgain(); };
  if (clear || nb) sfx.sample('victory', { gain: 0.45 }); else sfx.done();
  if (reduce() || !amt) return;
  const el = $('#payN'), t0 = performance.now(); let last = 0;
  const roll = (now) => {
    if (!el.isConnected) return;
    const p = Math.min(1, (now - t0) / 900); el.textContent = fmt(Math.round(amt * (1 - (1 - p) ** 3)));
    if (p < 1 && now - last > 75) { last = now; sfx.blip((p * 9) | 0); }
    if (p < 1) requestAnimationFrame(roll);
  };
  requestAnimationFrame(roll);
}
function pageArcade(game) {
  arcStop();
  if (game === 'clicker') return gClicker();
  if (game && GAMES[game]) {
    const lv = game === 'mines' ? `<div class="row ct-lv">${Object.keys(MINES).map((k) => `<button class="chip" data-lv="${k}" aria-pressed="${k === minesLevel}">${k[0].toUpperCase() + k.slice(1)} · ${MINES[k].pay} 欠片</button>`).join('')}</div>` : '';
    arcStart(game, { guess: gGuess, hilo: gHilo, memory: gMemory, mines: gMines }[game], lv);
    $$('.ct-lv [data-lv]').forEach((b) => (b.onclick = () => { minesLevel = b.dataset.lv; sfx.tap(); $$('.ct-lv [data-lv]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
    return;
  }
  const a = arc();
  main().innerHTML = `<h1>Arcade</h1><p class="sub">Quick games for a break. They pay shards from a shared daily pool.</p>${poolBar()}
    <div class="arc-grid section">${Object.entries(GAMES).map(([k, g]) => `<a class="arc-tile" href="#/arcade/${k}"><span class="ai">${g.icon}</span><b>${g.name}</b><span>${g.desc}</span><small>Pays ${g.pays}${a.best[k] !== undefined && k !== 'mines' ? ` · best ${fmt(a.best[k])}${k === 'memory' ? ' moves' : ''}` : ''}</small><i class="ap">▶ PLAY</i><em class="abg">${g.icon}</em></a>`).join('')}</div>
    <p class="muted small">Lifetime arcade earnings: ${fmt(a.total)} 欠片</p>`;
  refresh = () => pageArcade();
}

// ---------- Guess the Character ----------
function gGuess() {
  const ROUNDS = 10, TIME = 9000;
  let round = 0, score = 0, right = 0, streak = 0, timer = 0, raf = 0, live = true;
  arcCleanup = () => { live = false; clearTimeout(timer); cancelAnimationFrame(raf); };
  const qs = shuffle(KNOWN.slice()).slice(0, ROUNDS);
  qs.forEach((c) => (new Image().src = c.img));
  main().innerHTML = cab('guess');
  const hud = () => led(`R${round + 1}/${ROUNDS} · <b>${pad(score)}</b>${streak > 1 ? ` · 🔥${streak}` : ''}`);
  const pips = () => $$('.gq-combo i').forEach((p, i) => p.classList.toggle('on', streak > i));
  const ask = () => {
    if (!live) return;
    if (round >= ROUNDS) return finish();
    const c = qs[round], near = KNOWN.filter((x) => x !== c && Math.abs(x.rank - c.rank) < 400 && x.name !== c.name);
    const opts = shuffle([c, ...shuffle(near).slice(0, 3)]);
    hud();
    scr().innerHTML = `<div class="gq"><div class="gq-img crt"><img src="${c.img}" alt="" draggable="false"><i class="gq-static"></i></div>
      <div class="gq-combo"><span>STREAK</span>${'<i></i>'.repeat(4)}</div><div class="gq-time"><i></i></div>
      <div class="gq-opts">${opts.map((o, i) => `<button class="btn" data-o="${o.id}"><em>${'ABCD'[i]}</em>${esc(o.name)}<small>${esc(seriesName(seriesOf(o)))}</small></button>`).join('')}</div></div>`;
    pips();
    const crt = $('.gq-img'), img = $('.gq-img img'), bar = $('.gq-time i'), t0 = performance.now(); let hot = false;
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / TIME);
      img.style.filter = `blur(${(1 - p) ** 1.4 * 13}px) saturate(${0.45 + p * 0.55})`; crt.style.setProperty('--n', ((1 - p) ** 1.2).toFixed(2)); bar.style.width = `${(1 - p) * 100}%`;
      if (p > 0.72 && !hot) { hot = true; bar.parentNode.classList.add('hot'); }
      if (p < 1 && live) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const answer = (id) => {
      cancelAnimationFrame(raf); clearTimeout(timer);
      const ok = id === c.id, remain = Math.max(0, 1 - (performance.now() - t0) / TIME);
      img.style.filter = 'none'; crt.style.setProperty('--n', 0); crt.classList.add('done');
      $$('[data-o]').forEach((b) => { b.disabled = true; if (+b.dataset.o === c.id) b.classList.add('ok'); else if (+b.dataset.o === id) b.classList.add('bad'); });
      if (ok) {
        const gain = 5 + Math.round(6 * remain) + Math.min(streak, 4); score += gain; right++; streak++;
        pop(`CORRECT!<small>+${gain}</small>`, 'ok', crt); sfx.sample('slash', { gain: 0.35, rate: 1.1 + Math.min(streak, 6) * 0.05 });
      } else { streak = 0; pop(id === -1 ? 'TIME UP' : 'MISS', 'bad', crt); zap('hurt'); sfx.sample('scratch', { gain: 0.4 }); }
      pips(); hud(); round++; timer = setTimeout(ask, ok ? 900 : 1600);
    };
    $$('[data-o]').forEach((b) => (b.onclick = () => answer(+b.dataset.o)));
    timer = setTimeout(() => answer(-1), TIME);
  };
  const finish = () => {
    const amt = arcPay('guess', Math.min(150, score)); const nb = arcBest('guess', right);
    arcResult('guess', { ban: right === ROUNDS ? 'PERFECT!' : right >= 5 ? 'STAGE CLEAR' : 'GAME OVER', title: `${right} / ${ROUNDS} correct`, lines: `<p class="muted">${score} points</p>`, amt, nb, onAgain: gGuess });
  };
  ask();
}

// ---------- Higher or Lower ----------
function gHilo() {
  const POOL = CHARS.filter((c) => c.rank <= 2500);
  const next = (a) => { for (let i = 0; i < 30; i++) { const b = pick(POOL); const r = b.fav / a.fav; if (b !== a && r > 0.33 && r < 3) return b; } return pick(POOL); };
  let L = pick(POOL), R = next(L), streak = 0, busy = false, live = true, t = 0, first = true;
  arcCleanup = () => { live = false; clearTimeout(t); };
  main().innerHTML = cab('hilo');
  const side = (c, show, cls) => `<div class="hl-side ${cls}"><div class="hl-img" style="background-image:url('${c.img}')"></div><b>${esc(c.name)}</b><span class="muted small">${esc(seriesName(seriesOf(c)))}</span><div class="hl-fans">${show ? `${fmt(c.fav)}<small>fans</small>` : '<span class="q">???</span>'}</div></div>`;
  const draw = () => {
    led(`STREAK <b>${pad(streak, 2)}</b>${arc().best.hilo ? ` · HI ${arc().best.hilo}` : ''}`);
    scr().innerHTML = `<div class="hl${first ? ' intro' : ''}">${side(L, true, first ? 'enter-l' : 'slide')}<div class="hl-mid"><i></i><span>VS</span></div>${side(R, false, 'enter')}</div>
      <p class="hl-q">Does <b>${esc(R.name)}</b> have more or fewer fans?</p>
      <div class="row" style="justify-content:center"><button class="btn neon" data-g="1">▲ More</button><button class="btn cyan" data-g="-1">▼ Fewer</button></div>`;
    if (first) { sfx.sample('slash', { gain: 0.3 }); first = false; }
    $$('[data-g]').forEach((b) => (b.onclick = () => guess(+b.dataset.g)));
  };
  const guess = (g) => {
    if (busy) return; busy = true; $$('[data-g]').forEach((b) => (b.disabled = true));
    const ok = R.fav === L.fav || Math.sign(R.fav - L.fav) === g, el = $$('.hl-fans')[1], t0 = performance.now();
    el.classList.add('roll');
    const count = (now) => { const p = Math.min(1, (now - t0) / 700); el.innerHTML = `${fmt(Math.round(R.fav * (1 - (1 - p) ** 3)))}<small>fans</small>`; if (p < 1 && live) requestAnimationFrame(count); else if (live) done(); };
    const done = () => {
      el.classList.remove('roll'); el.classList.add(ok ? 'ok' : 'bad');
      const rs = $$('.hl-side')[1];
      if (ok) { streak++; led(`STREAK <b>${pad(streak, 2)}</b>`); pop(streak > 1 ? `COMBO ×${streak}` : 'NICE!', 'ok', rs); sfx.sample('slash', { gain: 0.35, rate: 1.1 + Math.min(streak, 8) * 0.04 }); t = setTimeout(() => { L = R; R = next(L); busy = false; draw(); }, 850); }
      else { rs.classList.add('shatter'); zap('hurt'); sfx.sample('scratch', { gain: 0.45 }); t = setTimeout(over, 1200); }
    };
    requestAnimationFrame(count);
  };
  const over = () => {
    const amt = streak ? arcPay('hilo', Math.min(150, streak * 8)) : 0; const nb = arcBest('hilo', streak) && streak > 0;
    arcResult('hilo', { ban: 'GAME OVER', title: `Streak: ${streak}`, lines: `<p class="muted">${esc(R.name)} has ${fmt(R.fav)} fans, ${esc(L.name)} has ${fmt(L.fav)}.</p>`, amt, nb, onAgain: gHilo });
  };
  draw();
}

// ---------- Memory Match ----------
function gMemory() {
  const mine = CHARS.filter((c) => have(c)), src = mine.length >= 8 ? mine : KNOWN;
  const deck = shuffle(shuffle(src.slice()).slice(0, 8).flatMap((c) => [c, c]));
  let open = [], moves = 0, found = 0, combo = 0, t0 = 0, iv = 0, lock = false;
  arcCleanup = () => clearInterval(iv);
  deck.forEach((c) => (new Image().src = c.img));
  main().innerHTML = cab('memory', `<div class="mem">${deck.map((c, i) => `<button class="mem-card" data-i="${i}" aria-label="Card ${i + 1}"><div class="mem-in"><div class="mem-f mem-back">${backHTML()}</div><div class="mem-f mem-front" style="background-image:url('${c.img}')"><span>${esc(c.name)}</span></div></div></button>`).join('')}</div>`);
  const info = () => { const s = t0 ? Math.floor((Date.now() - t0) / 1000) : 0; led(`<b>${pad(moves, 2)}</b> MOVES · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · ${found}/8`); };
  info();
  const grid = $('.mem'), at = (b) => [b.offsetLeft + b.offsetWidth / 2, b.offsetTop + b.offsetHeight / 2];
  $$('.mem-card').forEach((b) => (b.onclick = () => {
    if (lock || b.classList.contains('up')) return;
    if (!t0) { t0 = Date.now(); iv = setInterval(info, 500); }
    b.classList.add('up'); sfx.sample('flip', { gain: 0.45, rate: 0.95 + Math.random() * 0.2 }); open.push(b);
    if (open.length < 2) return;
    moves++; info();
    const [a, c] = open; open = [];
    if (deck[a.dataset.i] === deck[c.dataset.i]) {
      found++; combo++; a.classList.add('got'); c.classList.add('got'); info();
      sfx.sample('punch', { gain: 0.3, rate: 1.3 + Math.min(combo, 4) * 0.05 });
      pop(combo > 1 ? `COMBO ×${combo}` : '+PAIR', 'ok', grid, ...at(c));
      if (found === 8) setTimeout(finish, 700);
    } else {
      combo = 0; lock = true;
      setTimeout(() => { if (!a.isConnected) return; a.classList.add('miss'); c.classList.add('miss'); sfx.tap(); }, 300);
      setTimeout(() => { a.classList.remove('up', 'miss'); c.classList.remove('up', 'miss'); lock = false; }, 850);
    }
  }));
  const finish = () => {
    clearInterval(iv); const secs = Math.round((Date.now() - t0) / 1000);
    const amt = arcPay('memory', Math.max(30, Math.min(140, 140 - (moves - 8) * 6))); const nb = arcBest('memory', moves, false);
    arcResult('memory', { ban: 'STAGE CLEAR', title: `Cleared in ${moves} moves`, lines: `<p class="muted">${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</p>`, amt, nb, onAgain: gMemory });
  };
}

// ---------- Minesweeper ----------
const MINES = { easy: { w: 9, h: 9, m: 10, pay: 40, par: 60 }, medium: { w: 12, h: 12, m: 22, pay: 90, par: 150 }, hard: { w: 16, h: 16, m: 40, pay: 160, par: 300 } };
let minesLevel = 'easy';
function gMines() {
  const L = MINES[minesLevel], N = L.w * L.h;
  let mine = null, state = new Array(N).fill(0), left = N - L.m, flags = 0, over = false, flagMode = false, t0 = 0, iv = 0, live = true;
  arcCleanup = () => { live = false; clearInterval(iv); };
  const nb = (i) => { const x = i % L.w, y = (i / L.w) | 0, out = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if ((dx || dy) && nx >= 0 && ny >= 0 && nx < L.w && ny < L.h) out.push(ny * L.w + nx); } return out; };
  const count = (i) => nb(i).reduce((a, j) => a + mine[j], 0);
  const dist = (a, b) => Math.max(Math.abs((a % L.w) - (b % L.w)), Math.abs(((a / L.w) | 0) - ((b / L.w) | 0)));
  main().innerHTML = cab('mines', `<div class="row ms-bar">${Object.keys(MINES).map((k) => `<button class="chip" data-lv="${k}" aria-pressed="${k === minesLevel}">${k[0].toUpperCase() + k.slice(1)} · ${MINES[k].pay} 欠片</button>`).join('')}<button class="btn sm" id="msFlag" aria-pressed="false">🚩 Flag mode</button></div>
    <div class="ms-wrap" style="--w:${L.w}"><div class="ms-lcd"><span class="seg7" id="msLeft"></span><button class="ms-face" id="msFace" aria-label="New game">🙂</button><span class="seg7" id="msTime"></span></div>
    <div class="ms">${Array.from({ length: N }, (_, i) => `<button class="ms-c" data-i="${i}" aria-label="Cell"></button>`).join('')}</div></div>
    <p class="muted small" style="text-align:center">Right-click or long-press to flag · click a number to clear around it · under ${L.par}s pays +25%</p>`, minesLevel.toUpperCase());
  const cells = $$('.ms-c'), face = $('#msFace'), info = () => { const s = t0 ? Math.floor((Date.now() - t0) / 1000) : 0; $('#msLeft').textContent = pad(L.m - flags); $('#msTime').textContent = pad(Math.min(999, s)); };
  info();
  const place = (safe) => { mine = new Array(N).fill(0); const ban = new Set([safe, ...nb(safe)]); let k = 0; while (k < L.m) { const i = (Math.random() * N) | 0; if (!mine[i] && !ban.has(i)) { mine[i] = 1; k++; } } };
  const open = (i, from = i) => {
    const st = [i];
    while (st.length) {
      const j = st.pop(); if (state[j]) continue;
      state[j] = 1; left--; const n = count(j), el = cells[j];
      el.style.animationDelay = `${Math.min(dist(j, from), 12) * 28}ms`; el.classList.add('open');
      if (n) { el.textContent = n; el.dataset.n = n; } else st.push(...nb(j).filter((k) => !state[k]));
    }
  };
  const click = (i) => {
    if (over) return;
    if (!mine) { place(i); t0 = Date.now(); iv = setInterval(info, 1000); }
    if (state[i] === 2) return;
    if (state[i] === 1) { // chord
      const n = count(i), around = nb(i); if (around.filter((k) => state[k] === 2).length !== n) return;
      for (const k of around) if (!state[k]) { if (mine[k]) return lose(k); open(k, i); }
    } else { if (mine[i]) return lose(i); open(i); }
    sfx.tap(); if (left === 0) win();
  };
  const flag = (i) => { if (over || state[i] === 1 || !mine) return; state[i] = state[i] === 2 ? 0 : 2; flags += state[i] === 2 ? 1 : -1; cells[i].classList.toggle('flag', state[i] === 2); sfx.sample('flip', { gain: 0.35, rate: 1.3 }); info(); };
  const lose = (i) => {
    over = true; clearInterval(iv); face.textContent = '😵';
    sfx.sample('punch', { gain: 0.6, rate: 0.75 }); sfx.sample('lightning', { gain: 0.3, at: 0.05 }); sfx.rumble(3);
    cells[i].classList.add('boom'); $('.ms').classList.add('lost'); zap('hurt');
    mine.forEach((m, k) => { if (m && k !== i) { cells[k].style.animationDelay = `${Math.min(dist(k, i) * 70, 1100)}ms`; cells[k].classList.add('mine'); } });
    setTimeout(() => {
      if (!live) return;
      $('.ms-wrap').insertAdjacentHTML('afterend', `<div class="arc-result small cab-res"><div class="cr-ban">GAME OVER</div><div class="row" style="justify-content:center"><button class="btn neon" data-again>Try again</button><a class="btn" href="#/arcade">Back to Arcade</a></div></div>`);
      $('[data-again]').onclick = () => { arcStop(); gMines(); };
    }, 900);
  };
  const win = () => {
    over = true; clearInterval(iv); face.textContent = '😎'; $('.ms').classList.add('won');
    const secs = Math.round((Date.now() - t0) / 1000), fast = secs <= L.par;
    const amt = arcPay('mines', L.pay * (fast ? 1.25 : 1)); if (minesLevel === 'hard') { arc().best.minesH = 1; persist(); checkAch(); }
    setTimeout(() => live && arcResult('mines', { ban: 'STAGE CLEAR', title: `Cleared ${minesLevel} in ${secs}s`, lines: `<p class="muted">${fast ? 'Under par: +25%!' : `Par is ${L.par}s for the speed bonus.`}</p>`, amt, onAgain: gMines }), 1000);
  };
  let press = 0, pressI = -1, longed = false;
  const grid = $('.ms');
  grid.addEventListener('contextmenu', (e) => { e.preventDefault(); const c = e.target.closest('.ms-c'); if (c) flag(+c.dataset.i); });
  grid.addEventListener('pointerdown', (e) => { const c = e.target.closest('.ms-c'); if (!c || e.button > 0) return; if (!over) face.textContent = '😮'; longed = false; pressI = +c.dataset.i; clearTimeout(press); press = setTimeout(() => { longed = true; flag(pressI); navigator.vibrate?.(20); }, 420); });
  const up = () => { clearTimeout(press); if (!over) face.textContent = '🙂'; };
  grid.addEventListener('pointerup', up); grid.addEventListener('pointerleave', up);
  grid.addEventListener('click', (e) => { const c = e.target.closest('.ms-c'); if (!c || longed) return; const i = +c.dataset.i; if (flagMode && state[i] !== 1) flag(i); else click(i); });
  face.onclick = () => { sfx.coin(); arcStop(); gMines(); };
  $$('.ms-bar [data-lv]').forEach((b) => (b.onclick = () => { minesLevel = b.dataset.lv; sfx.tap(); arcStop(); gMines(); }));
  $('#msFlag').onclick = (e) => { flagMode = !flagMode; e.currentTarget.setAttribute('aria-pressed', flagMode); };
}

// ---------- Shard Clicker (sparks keep coming while the site is open) ----------
const UPS = [
  ['pick', 'Sharper pick', '+1 spark per click', 50, 1.6, '⛏️'],
  ['miner', 'Spark miner', '+0.5 sparks a second', 100, 1.55, '👷'],
  ['drill', 'Neon drill', '+4 sparks a second', 1200, 1.6, '🔩'],
  ['shrine', 'Crystal shrine', '+25 sparks a second', 15000, 1.65, '⛩️'],
];
const upCost = (u) => Math.round(u[3] * u[4] ** arc().clk.up[u[0]]);
const perClick = () => 1 + arc().clk.up.pick;
const perSec = () => { const u = arc().clk.up; return u.miner * 0.5 + u.drill * 4 + u.shrine * 25; };
let clkAcc = 0;
setInterval(() => { const ps = perSec(); if (!ps) return; const k = arc().clk; k.sp += ps; k.tot += ps; clkAcc++; if (clkAcc % 10 === 0) persist(); document.dispatchEvent(new Event('sparks')); }, 1000);
// the crew around the crystal: every power-up you buy shows up and works (capped so it never gets crowded)
function clkCrew(k) {
  const wrap = $('.crwrap'), cr = $('#crystal'), bk = $('.clk-bk', wrap), fr = $('.clk-fr', wrap), gb = bk.getContext('2d'), gf = fr.getContext('2d');
  const CAP = { pick: 24, miner: 8, drill: 4, shrine: 3 }, seen = { ...k.up }, born = {}, parts = [];
  let w = 0, h = 0, cx = 0, cy = 0, cw = 0, ch = 0, raf = 0, last = 0, alive = true, inc = 0;
  const size = () => {
    const d = Math.min(2, devicePixelRatio || 1), r = wrap.getBoundingClientRect(), c = cr.getBoundingClientRect(); w = r.width; h = r.height;
    for (const cv of [bk, fr]) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.getContext('2d').setTransform(d, 0, 0, d, 0, 0); }
    cw = c.width; ch = c.height; cx = c.left - r.left + cw / 2; cy = c.top - r.top + ch / 2;
  };
  const n = (key) => Math.min(CAP[key], k.up[key]);
  const POLY = [[0.5, 0], [0.92, 0.3], [0.76, 1], [0.24, 1], [0.08, 0.3]];
  const edge = (a) => { // distance from the crystal's centre to its outline along angle a
    const dx = Math.cos(a), dy = Math.sin(a); let best = 1e9;
    for (let i = 0; i < 5; i++) { const [ax, ay] = POLY[i], [bx, by] = POLY[(i + 1) % 5], px = (ax - 0.5) * cw, py = (ay - 0.5) * ch, ex = (bx - ax) * cw, ey = (by - ay) * ch, den = dx * ey - dy * ex; if (Math.abs(den) < 1e-6) continue;
      const tt = (px * ey - py * ex) / den, u = (px * dy - py * dx) / den; if (tt > 0 && u >= 0 && u <= 1) best = Math.min(best, tt); }
    return best;
  };
  const pop = (key, i, now) => (born[key] === i && now - born.t < 500 ? 1 - (now - born.t) / 500 : 0); // newest helper scales in
  const spark = (x, y, tx, ty, col) => { if (parts.length < 90) parts.push({ x, y, tx, ty, t: 0, col }); };
  const badge = (g, x, y, txt) => { g.font = '800 12px ui-monospace, monospace'; const tw = g.measureText(txt).width + 12; g.fillStyle = 'rgba(10,6,24,.85)'; g.beginPath(); g.roundRect(x - tw / 2, y - 10, tw, 20, 10); g.fill(); g.strokeStyle = '#b66bff'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#f0e2ff'; g.textAlign = 'center'; g.fillText(txt, x, y + 4); g.textAlign = 'left'; };
  function torii(g, x, y, s, glow) {
    g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = 0.9;
    g.shadowColor = '#ff3b3b'; g.shadowBlur = 14 + glow * 16; g.fillStyle = '#d8262a';
    g.fillRect(-34, -78, 10, 78); g.fillRect(24, -78, 10, 78); g.fillRect(-44, -66, 88, 8);
    g.beginPath(); g.moveTo(-52, -86); g.quadraticCurveTo(0, -78, 52, -86); g.lineTo(48, -76); g.quadraticCurveTo(0, -70, -48, -76); g.closePath(); g.fill();
    g.shadowBlur = 0; g.fillStyle = '#1a0a10'; g.fillRect(-36, -4, 14, 6); g.fillRect(22, -4, 14, 6); g.fillStyle = `rgba(255,220,150,${0.5 + glow * 0.5})`; g.fillRect(-6, -64, 12, 10); g.restore();
  }
  function drill(g, x, y, ang, t, s) {
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s);
    g.fillStyle = '#2a1e44'; g.beginPath(); g.roundRect(-46, -11, 34, 22, 5); g.fill(); g.strokeStyle = '#22e4ff'; g.lineWidth = 2; g.shadowColor = '#22e4ff'; g.shadowBlur = 8; g.stroke(); g.shadowBlur = 0;
    g.fillStyle = '#c8d0e8'; g.beginPath(); g.moveTo(-12, -9); g.lineTo(14, 0); g.lineTo(-12, 9); g.closePath(); g.fill();
    g.strokeStyle = '#5a6488'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { const o = ((t * 30 + i * 9) % 26) - 12; g.beginPath(); g.moveTo(o, -9 + Math.max(0, o + 12) * 0.34); g.lineTo(o + 4, 9 - Math.max(0, o + 12) * 0.34); g.stroke(); }
    g.restore();
  }
  function miner(g, x, y, t, ph, s) {
    const raw = Math.sin(t * 5 + ph), sw = Math.sign(raw) * Math.abs(raw) ** 0.6, up = Math.max(0, sw);
    g.save(); g.translate(x, y - up * 1.5); g.scale(s, s);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, 1.5, 10, 3, 0, 0, 7); g.fill();
    g.fillStyle = '#3a4a8a'; g.beginPath(); g.roundRect(-7, -18, 14, 16, 4); g.fill();
    g.fillStyle = '#f4c89a'; g.beginPath(); g.arc(0, -24, 7, 0, 7); g.fill();
    g.fillStyle = '#ffd84d'; g.beginPath(); g.arc(0, -27, 7.5, Math.PI, 0); g.fill(); g.fillRect(-9, -27, 18, 2.5);
    g.fillStyle = '#fff6b0'; g.shadowColor = '#ffe14d'; g.shadowBlur = 8; g.beginPath(); g.arc(0, -30, 2, 0, 7); g.fill(); g.shadowBlur = 0;
    g.fillStyle = '#1a1a1a'; g.fillRect(-3, -25, 1.6, 2); g.fillRect(1.6, -25, 1.6, 2);
    g.save(); g.translate(5, -12); g.rotate(0.2 + sw * 1.4); g.strokeStyle = '#8a5a30'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -16); g.stroke(); g.strokeStyle = '#c8d0e8'; g.lineWidth = 3; g.beginPath(); g.moveTo(-7, -15); g.quadraticCurveTo(0, -20, 7, -15); g.stroke(); g.restore();
    g.restore();
    return raw > 0.985;
  }
  function shard(g, x, y, s, i) {
    g.save(); g.translate(x, y); g.scale(s, s); g.shadowColor = '#22e4ff'; g.shadowBlur = 8; const sg = g.createLinearGradient(-6, -18, 6, 0); sg.addColorStop(0, '#b9f6ff'); sg.addColorStop(1, i % 3 ? '#2a6bff' : '#b66bff'); g.fillStyle = sg;
    g.beginPath(); g.moveTo(-7, 0); g.lineTo(-5, -10); g.lineTo(0, -18); g.lineTo(5, -11); g.lineTo(7, 0); g.closePath(); g.fill(); g.restore();
  }
  function pick(g, x, y, ang, s) {
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s);
    g.strokeStyle = '#c8894a'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(-14, 0); g.lineTo(9, 0); g.stroke(); g.lineCap = 'butt';
    g.fillStyle = '#e8eefc'; g.shadowColor = '#b66bff'; g.shadowBlur = 6; g.beginPath(); g.moveTo(4, -12); g.quadraticCurveTo(14, -4, 13, 0); g.quadraticCurveTo(14, 4, 4, 12); g.quadraticCurveTo(10, 4, 9, 0); g.quadraticCurveTo(10, -4, 4, -12); g.fill(); g.shadowBlur = 0; g.restore();
  }
  function frame(now) {
    if (!alive) return; raf = requestAnimationFrame(frame); if (now - last < 33) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; const t = now / 1000;
    for (const key in CAP) if (k.up[key] > seen[key]) { seen[key] = k.up[key]; born[key] = Math.min(CAP[key], k.up[key]) - 1; born.t = now; }
    gb.clearRect(0, 0, w, h); gf.clearRect(0, 0, w, h);
    const base = cy + ch / 2, R = Math.min(Math.max(cw, ch) * 0.6, w / 2 - 22), s = Math.min(1.2, cw / 200), TX = Math.min(R * 1.4, w / 2 - 40 * s);
    // shrines behind the crystal
    const ns = n('shrine'), sx = [[-0.95, 0.9], [0.95, 0.9], [0, 0.75]];
    for (let i = 0; i < ns; i++) { const [ox, sc] = sx[i]; torii(gb, cx + ox * TX, base + 6 - (i === 2 ? ch * 0.55 : 0), s * sc * (i === 2 ? 1 : 1.15) * (1 - pop('shrine', i, now) * 0.6), 0.5 + 0.5 * Math.sin(t * 2 + i)); }
    if (k.up.shrine > 3) badge(gb, cx, base - ch * 0.55 - 96 * s, `⛩ ×${k.up.shrine}`);
    // pickaxes orbit and tap in, like cursors round a cookie
    const np = n('pick');
    const A0 = Math.PI / 2 + 1.15, SPAN = Math.PI * 2 - 2.3;
    for (let i = 0; i < np; i++) { const a = A0 + ((i + 0.5) / np) * SPAN + Math.sin(t * 0.4 + i) * 0.02, tap = Math.max(0, Math.sin(t * 3.2 - i * 0.9)) ** 8, e = edge(a), rr = e + 13 * s + (1 - tap) * 14 * s, sc = s * (1 - pop('pick', i, now)); pick(gf, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, a + Math.PI, sc); if (tap > 0.93 && Math.random() < 0.35) { const hx = cx + Math.cos(a) * e, hy = cy + Math.sin(a) * e; spark(hx, hy, hx + Math.cos(a) * 26, hy + Math.sin(a) * 26, '#e8d8ff'); } }
    if (k.up.pick > CAP.pick) badge(gf, cx + R * 0.75, cy - R * 0.8, `⛏ ×${k.up.pick}`);
    // drills bite into the base
    const nd = n('drill'), DA = [Math.PI - 0.52, 0.52, Math.PI - 0.74, 0.74];
    for (let i = 0; i < nd; i++) { const a = DA[i], e = edge(a), jit = Math.sin(t * 40 + i) * 0.7, rr = e + 12 * s, x = cx + Math.cos(a) * rr + jit, y = cy + Math.sin(a) * rr; drill(gf, x, y, a + Math.PI, t, s * (1 - pop('drill', i, now))); if (Math.random() < 0.35) { const hx = cx + Math.cos(a) * e, hy = cy + Math.sin(a) * e; spark(hx, hy, hx + Math.cos(a) * (14 + Math.random() * 26), hy - 10 - Math.random() * 26, '#22e4ff'); } }
    if (k.up.drill > CAP.drill) badge(gf, cx - R, base + 4, `🔩 ×${k.up.drill}`);
    // miners along the floor
    const nm = n('miner'), fy = base;
    gb.fillStyle = 'rgba(182,107,255,.18)'; gb.fillRect(cx - R * 1.15, fy, R * 2.3, 2);
    for (let i = 0; i < nm; i++) {
      const sd = i % 2 ? 1 : -1, j = Math.floor(i / 2), reach = 21 * s, x = cx + sd * (cw * 0.26 + reach + 2 + j * 44 * s), sc = s * (1 - pop('miner', i, now));
      if (j) shard(gf, x - sd * reach, fy, s, i);
      gf.save(); gf.translate(x, 0); gf.scale(-sd, 1); const hit = miner(gf, 0, fy, t, i * 1.3, sc); gf.restore();
      if (hit && Math.random() < 0.6) { const hx = x - sd * reach, hy = fy - 12 * s; spark(hx, hy, hx + sd * (8 + Math.random() * 14), hy - 16 - Math.random() * 20, j ? '#9ff3ff' : '#ffe14d'); }
    }
    if (k.up.miner > CAP.miner) badge(gf, cx + R * 1.05, fy - 52 * s, `👷 ×${k.up.miner}`);
    // passive income: a puff of sparks into the crystal each second
    inc += dt; if (inc >= 1) { inc = 0; const ps = perSec(); if (ps) for (let i = 0; i < Math.min(6, 1 + Math.log2(ps + 1)); i++) { const a = Math.random() * Math.PI * 2; spark(cx + Math.cos(a) * R * 1.1, cy + Math.sin(a) * R, cx, cy, '#b66bff'); } }
    gf.save(); gf.globalCompositeOperation = 'lighter';
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt * 1.6; if (p.t >= 1) { parts.splice(i, 1); continue; } const e = 1 - (1 - p.t) ** 2, x = p.x + (p.tx - p.x) * e, y = p.y + (p.ty - p.y) * e; gf.globalAlpha = 1 - p.t; gf.fillStyle = p.col; gf.fillRect(x - 1.5, y - 1.5, 3, 3); }
    gf.restore();
  }
  size(); addEventListener('resize', size);
  if (reduce()) { const once = () => { last = 0; frame(performance.now()); cancelAnimationFrame(raf); }; once(); var iv = setInterval(once, 1000); }
  else raf = requestAnimationFrame(frame);
  return { stop() { alive = false; cancelAnimationFrame(raf); clearInterval(iv); removeEventListener('resize', size); } };
}
function gClicker() {
  const k = arc().clk; arcSfx();
  main().innerHTML = cab('clicker', `<div class="clk"><div class="clk-main"><div class="clk-sp"><b id="spN"></b><span>sparks</span><small id="spRate"></small></div>
      <div class="crwrap"><canvas class="clk-bk" aria-hidden="true"></canvas><button class="crystal" id="crystal" aria-label="Mine the crystal"><i></i></button><canvas class="clk-fr" aria-hidden="true"></canvas><span class="clk-combo" id="clkCombo"></span></div>
      <button class="btn neon" id="refine"></button><p class="muted small">Sparks build up while the site is open, on any page.</p></div>
      <div class="clk-ups" id="ups"><h3>⚡ Power-ups</h3>${UPS.map((u) => `<button class="clk-up" data-up="${u[0]}"><em>${u[5]}</em><b>${u[1]}</b><span>${u[2]}</span><span class="clk-lv"><small></small><span>${'<i></i>'.repeat(10)}</span></span><strong></strong></button>`).join('')}</div></div>`);
  const ups = $$('.clk-up');
  const draw = () => {
    $('#spN').textContent = fmt(Math.floor(k.sp)); $('#spRate').textContent = `${fmt(perClick())} per click · ${fmt(perSec())} per second`;
    led(`<b>${fmt(perSec())}</b>/s`);
    const can = Math.floor(k.sp / 100); const rb = $('#refine'); rb.textContent = can ? `Refine ${fmt(can * 100)} sparks → ${fmt(can)} 欠片` : 'Refine (needs 100 sparks)'; rb.disabled = !can;
    ups.forEach((b, i) => {
      const u = UPS[i], lv = k.up[u[0]], c = upCost(u), on = lv ? lv % 10 || 10 : 0;
      b.disabled = k.sp < c; b.querySelector('.clk-lv small').textContent = `LV ${lv}`; b.querySelector('strong').textContent = `${fmt(c)} sparks`;
      b.querySelectorAll('.clk-lv i').forEach((p, j) => p.classList.toggle('on', j < on));
    });
  };
  const onSparks = () => { if ($('#spN')) draw(); };
  let cmb = 0, lastT = 0, cmbT = 0;
  document.addEventListener('sparks', onSparks); const crew = clkCrew(k); arcCleanup = () => { document.removeEventListener('sparks', onSparks); clearTimeout(cmbT); crew.stop(); };
  const wrap = $('.crwrap'), cr = $('#crystal'), cbox = $('#clkCombo');
  cr.onclick = (e) => {
    const g = perClick(), now = performance.now(); k.sp += g; k.tot += g; draw();
    cmb = now - lastT < 400 ? cmb + 1 : 1; lastT = now; sfx.blip(Math.min(9, (cmb / 3) | 0));
    if (cmb >= 5) { cbox.textContent = `COMBO ×${cmb}`; zap('bump', cbox); cbox.classList.add('on'); }
    clearTimeout(cmbT); cmbT = setTimeout(() => cbox.classList.remove('on'), 700);
    const r = wrap.getBoundingClientRect(), x = e.clientX ? e.clientX - r.left : r.width / 2, y = e.clientY ? e.clientY - r.top : r.height / 2;
    const f = document.createElement('span'); f.className = 'clk-float'; f.textContent = `+${g}`; f.style.left = `${x}px`; f.style.top = `${y}px`; wrap.append(f); setTimeout(() => f.remove(), 800);
    if (!reduce() && wrap.childElementCount < 60) {
      zap('hit', cr);
      const ring = document.createElement('span'); ring.className = 'clk-ring'; wrap.append(ring); setTimeout(() => ring.remove(), 600);
      for (let i = 0; i < 6; i++) { const s = document.createElement('i'); s.className = 'spk'; const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 50; s.style.cssText = `left:${x}px;top:${y}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px`; wrap.append(s); setTimeout(() => s.remove(), 600); }
    }
    if (k.tot % 50 < g) persist();
  };
  $('#refine').onclick = () => { const can = Math.floor(k.sp / 100); if (!can) return; k.sp -= can * 100; const amt = arcPay('clicker', can); pop(`+${fmt(amt)} 欠片`, 'gold', wrap); zap('melt', cr); sfx.sample('slash', { gain: 0.35, rate: 0.9 }); draw(); };
  $('#ups').onclick = (e) => {
    const b = e.target.closest('[data-up]'); if (!b) return; const u = UPS.find((x) => x[0] === b.dataset.up), c = upCost(u); if (k.sp < c) return;
    k.sp -= c; k.up[u[0]]++; persist(); zap('pow', b); pop('POWER UP!', 'ok', b); sfx.sample('lightning', { gain: 0.25, rate: 1.2 }); draw();
  };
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
const APP_VERSION = '31.1';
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
// opened with an old copy: load the new one right away (once), before anything is going on
(async () => {
  if (!hosted) return;
  try {
    const v = (await (await fetch('version.json', { cache: 'no-store' })).json()).v; if (!v || v === APP_VERSION || sessionStorage.getItem('shokan-up') === v || performance.now() > 9000) return;
    sessionStorage.setItem('shokan-up', v); await fetch(location.pathname, { cache: 'reload' }); location.reload();
  } catch { /* offline, or no storage: the bar offers it instead */ }
})();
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
  const now = new Date(), e = eventAt(now), strip = (x, cls, when, desc) => `<section class="evstrip ${cls}"><span class="ev-i">${x.icon}</span><b>${x.name}</b><span class="ev-d">${desc}</span><small>${when}</small></section>`;
  if (e.active) return strip(e, 'live', `ends in ${leftStr(e.end - now)}`, e.desc);
  const nx = eventAt(new Date(+e.start + 7 * 864e5 + 3600000));
  return strip(nx, '', `starts in ${leftStr(nx.start - now)}`, nx.desc);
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
