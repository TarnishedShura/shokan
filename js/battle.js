/* SHŌKAN · Card battles, live friend battles, Tower, dev tools. Plain scripts sharing one scope: load order is set in index.html. */
'use strict';
// ---------- Card Battles: named decks of 5, turn-based 5v5, stats from the Draft ratings ----------
const BT_TIER = [0, 0.04, 0.08, 0.12, 0.17, 0.21, 0.25], BT_FIN = { n: 0, h: 0.02, fa: 0.03, alt: 0.04, sig: 0.06, fas: 0.08 };
const BT_BOTS = [{ name: 'Easy', pay: 60, pow: 0.92, smart: 0 }, { name: 'Normal', pay: 120, pow: 1, smart: 1 }, { name: 'Hard', pay: 200, pow: 1.04, smart: 2 }];
const BT_PAID = 5, DECK_N = 5;
const SKILLS = [
  { k: 'heavy', name: 'Heavy Blow', icon: '💥', desc: 'A huge hit on one enemy that ignores half its defense.', target: true },
  { k: 'flurry', name: 'Flurry', icon: '⚡', desc: 'Three fast hits on random enemies.' },
  { k: 'sig', name: 'Signature', icon: '✦', desc: 'Hits every enemy with their technique.' },
  { k: 'counter', name: 'Counter Stance', icon: '⚔', desc: 'For 2 rounds: takes half damage and strikes back when hit.' },
  { k: 'strat', name: 'Strategize', icon: '🧠', desc: 'Your team deals +40% damage for 2 rounds and gains energy; strikes an enemy and drains its energy.', target: true },
  { k: 'taunt', name: 'Taunt', icon: '🛡', desc: 'Gains a shield and forces enemies to attack it for 2 rounds.' },
];
const skillOf = (v) => SKILLS[v.slice(0, 6).reduce((b, x, i) => (x > v[b] ? i : b), 0)];
// each character's signature move name: hand-named for the most popular, otherwise picked from names that fit the skill
const MOVES = window.SHOKAN_MOVES || {}, MOVE_POOL = {
  heavy: ['Heavy Blow', 'Crushing Strike', 'Full-Power Smash', 'Breaker', 'Meteor Fist', 'Earthsplitter'], flurry: ['Flurry', 'Rapid Barrage', 'Blitz', 'Thousand Cuts', 'Afterimage Rush', 'Storm Strikes'],
  sig: ['Ultimate Technique', 'Secret Art', 'Final Form', 'Hidden Power', 'Forbidden Technique', 'Awakening'], counter: ['Counter Stance', 'Perfect Parry', 'Read and React', 'Mirror Guard', 'Riposte'],
  strat: ['Master Plan', 'Mind Game', 'Calculated Move', 'Gambit', 'Checkmate', 'Battle Plan'], taunt: ['Iron Wall', 'Stand Firm', 'Unbreakable', 'Come At Me', 'Fortress', 'Last Stand'] };
const moveOf = (c, sk) => MOVES[c.id] || MOVE_POOL[sk.k][c.id % MOVE_POOL[sk.k].length];
// one fighter: character ratings scaled by tier, ★ level and finish
function fighter(c, f = 'n', lv = 1, boost = 1, up = 0) {
  const v = rateOf(c).v, m = (1 + BT_TIER[c.t]) * (1 + 0.03 * (Math.max(1, lv) - 1)) * (1 + (BT_FIN[f] || 0)) * (1 + 0.02 * Math.max(0, Math.min(10, up))) * boost;
  const hp = Math.round((200 + v[5] * 4.5) * m);
  const sk = skillOf(v);
  return { c, f, lv, m, v, sk, mv: moveOf(c, sk), hp, max: hp, atk: (24 + v[0] * 0.8) * m, abi: (24 + v[2] * 0.85) * m, def: v[5] * 0.35 * m, spd: v[1] * m, crit: 5 + v[3] / 5, egain: 20 + v[4] / 4, en: 0, st: {} };
}
const powerOf = (c, f, lv, up = 0) => { const x = fighter(c, f, lv, 1, up); return x.hp / 8 + x.atk + x.abi * 0.7 + x.spd * 0.5 + x.def; };
function btS() {
  S.btl ||= { decks: [], sel: null, w: 0, l: 0, bw: [0, 0, 0], day: { k: '', paid: 0 }, n: 0 };
  const k = dayKey(); if (S.btl.day.k !== k) S.btl.day = { k, paid: 0 };
  return S.btl;
}
// a deck slot is a specific copy: character + finish. It stays valid only while you own that finish.
const slotOK = (x) => { const c = x && BY_ID.get(x.id), o = c && own(c); return !!(o && o[x.f] > 0); };
const deckOK = (d) => d && d.cards.length === DECK_N && d.cards.every(slotOK);
const deckPower = (d) => Math.round(d.cards.reduce((a, x) => { const c = BY_ID.get(x.id); return a + (c ? powerOf(c, x.f, lvlOf(own(c)), upOf(c)) : 0); }, 0));
ACH.push(
  { id: 'bt1', name: 'First blood', desc: 'Win a card battle', reward: 100, test: () => (S.btl?.w || 0) > 0 },
  { id: 'btHard', name: 'Boss fight', desc: 'Beat a Hard bot in a card battle', reward: 300, test: () => (S.btl?.bw?.[2] || 0) > 0 },
  { id: 'bt25', name: 'Veteran', desc: 'Win 25 card battles', reward: 500, test: () => (S.btl?.w || 0) >= 25 },
);
MISSION_KINDS.push(Object.assign(() => ({ k: 'battle', goal: 2, text: 'Win 2 card battles', reward: 150 }), { req: 'battle' }));

// ----- hub and decks -----
function pageBattle(sub, arg, params) {
  if (sub === 'deck') return pageDeck(arg);
  if (sub === 'bot') return btBot(+arg, params.get('deck'));
  if (sub === 'duel') return pageDuel(arg);
  if (sub === 'tower') return pageTower(arg);
  if (sub === 'tfloor') return towerFight(arg);
  if (sub === 'decks') return pageDecks();
  const b = btS(), ok = b.decks.filter(deckOK), sel = ok.find((d) => d.id === b.sel) || ok[0];
  if (sel && b.sel !== sel.id) { b.sel = sel.id; persist(); }
  const tw = towerS().best, online = cfgOK() && (hosted || EMU);
  main().innerHTML = `<h1>Battle</h1><p class="sub">Pick a deck of 5 cards, then fight bots, climb the Tower or battle your friends.</p>
    <div class="section stats"><div class="stat"><b>${b.w}–${b.l}</b><span>Battle record</span></div><div class="stat"><b>${b.bw[2]}</b><span>Hard bots beaten</span></div><div class="stat"><b>${b.day.paid} / ${BT_PAID}</b><span>Paid wins today</span></div></div>
    <section class="section panel bt-deckbar">${ok.length ? `<span class="muted small">Your deck</span><select class="select" id="btDeck">${ok.map((d) => `<option value="${d.id}"${d === sel ? ' selected' : ''}>${esc(d.name)} · ${fmt(deckPower(d))} power</option>`).join('')}</select>
        <div class="bt-dc">${sel.cards.map((x) => mini(x)).join('')}</div><a class="btn sm" href="#/battle/decks">Decks (${b.decks.length})</a>`
      : `<span><b>Make your first deck</b><br><span class="muted small">Pick 5 of your cards. Every mode uses it.</span></span><a class="btn neon" href="#/battle/deck/new">+ New deck</a>`}</section>
    ${online && signedIn() ? duelAlertsHTML(ok) : ''}
    <div class="dr-modes section">
      <section class="panel dr-mode"><h2>🤖 vs Bot</h2><p class="muted small">The bot builds a team near your deck’s power. Harder bots pay more.</p>
        <div class="dr-bots">${BT_BOTS.map((x, i) => `<button class="btn${i === 1 ? ' neon' : ''}" data-bot="${i}"${ok.length ? '' : ' disabled'}>${x.name}<small>win +${x.pay}</small></button>`).join('')}</div></section>
      <section class="panel dr-mode"><h2>🗼 Tower</h2><p class="muted small">50 floors of fixed teams, with a boss every 10.</p>
        <div class="tw-prog"><span style="width:${(tw / TOWER_N) * 100}%"></span></div><div class="row"><span class="muted small">Floor ${tw} / ${TOWER_N} cleared</span><span style="flex:1"></span><a class="btn neon" href="#/battle/tower">Climb</a></div></section>
      <section class="panel dr-mode"><h2>🤝 vs Friend</h2>${duelHubHTML(ok)}</section>
    </div>
    <details class="section panel dr-how"><summary>How battles work</summary><p class="muted small">Each card’s stats come from its Draft ratings, boosted by its tier, ★ level, finish and training. The fastest card moves first. Each turn a card can Attack, use its signature skill, or Guard.</p>
      <p class="muted small">Friend battles are live: you get ${DUEL_TURN / 1000} seconds per move, then Auto moves for you. If you both turn on Auto, it plays itself. Battle rating resets each season and pays out by rank (🥉 Bronze to 🌈 Legend).</p></details>`;
  $('#btDeck')?.addEventListener('change', (e) => { b.sel = e.target.value; persist(); pageBattle(); });
  if (signedIn()) wireDuelHub();
  $$('[data-bot]').forEach((x) => (x.onclick = () => { location.hash = `#/battle/bot/${x.dataset.bot}?deck=${b.sel}`; }));
  refresh = () => pageBattle();
}
function pageDecks() {
  const b = btS();
  main().innerHTML = `<div class="arc-head"><a class="btn sm" href="#/battle">← Battle</a><h1>Your decks</h1><span style="flex:1"></span><a class="btn sm neon" href="#/battle/deck/new">+ New deck</a></div>
    <div class="bt-decks section">${b.decks.map((d) => `<a class="bt-deck${deckOK(d) ? '' : ' bad'}${d.id === b.sel ? ' sel' : ''}" href="#/battle/deck/${d.id}"><div class="bt-dh"><b>${esc(d.name)}</b><span class="muted small">${d.id === b.sel ? 'In use · ' : ''}${deckOK(d) ? `${fmt(deckPower(d))} power` : 'Incomplete'}</span></div><div class="bt-dc">${d.cards.map((x) => (BY_ID.get(x.id) ? mini(x) : '')).join('')}</div></a>`).join('') || '<div class="empty">No decks yet.</div>'}</div>`;
  refresh = () => pageDecks();
}
function pageDeck(id) {
  const b = btS(); let d = b.decks.find((x) => x.id === id);
  const draft = d ? { name: d.name, cards: d.cards.filter(slotOK).map((x) => ({ ...x })) } : { name: `Deck ${b.decks.length + 1}`, cards: [] };
  const q = { s: '', sort: 'power', lim: 60 };
  const draw = () => {
    const pool = ownedStacks().filter((x) => !q.s || nameHit(x.c, q.s) || seriesName(seriesOf(x.c)).toLowerCase().includes(q.s))
      .map((x) => ({ ...x, p: powerOf(x.c, x.fin, lvlOf(own(x.c)), upOf(x.c)) })).sort((a, z) => (q.sort === 'power' ? z.p - a.p : a.c.rank - z.c.rank)).slice(0, q.lim);
    const inDeck = (x) => draft.cards.some((y) => y.id === x.c.id);
    main().innerHTML = `<div class="arc-head"><a class="btn sm" href="#/battle">← Battle</a><h1>${d ? 'Edit deck' : 'New deck'}</h1></div>
      <section class="section panel bt-edit"><input class="field" id="dkName" maxlength="24" value="${esc(draft.name)}" placeholder="Deck name">
        <div class="bt-slots">${Array.from({ length: DECK_N }, (_, i) => { const x = draft.cards[i], c = x && BY_ID.get(x.id); if (!c) return '<div class="bt-slot empty"><span>Empty</span></div>';
          const fx = mine(c, x.f); return `<button class="bt-slot" data-rm="${i}" title="Remove">${cardHTML(c, { tag: 'div', fin: x.f })}<small title="${esc(fx.sk.name)}: ${esc(fx.sk.desc)}">${fx.sk.icon} ${esc(fx.mv)}</small><small class="muted">❤ ${fmt(fx.hp)} · ⚔ ${Math.round(fx.atk)}</small></button>`; }).join('')}</div>
        <div class="row"><span class="muted">Power <b>${fmt(deckPower(draft))}</b></span><span style="flex:1"></span>${d ? '<button class="btn sm" id="dkShare">🔗 Share</button><button class="btn sm" id="dkDel">Delete</button>' : ''}<button class="btn neon" id="dkSave"${draft.cards.length === DECK_N ? '' : ' disabled'}>Save deck</button></div>
        <p class="muted small">Tap a card below to add it, tap a slot to remove it. One copy of each character per deck.</p></section>
      <section class="section"><div class="row"><input class="field" id="dkQ" placeholder="Search your cards or anime" value="${esc(q.s)}" style="flex:1 1 220px">
        <button class="chip" data-sort="power" aria-pressed="${q.sort === 'power'}">Strongest</button><button class="chip" data-sort="rank" aria-pressed="${q.sort === 'rank'}">Most popular</button></div>
        <div class="tgrid bt-pick">${pool.map((x) => { const fx = mine(x.c, x.fin); return `<button class="tpick${inDeck(x) ? ' used' : ''}" data-id="${x.c.id}" data-f="${x.fin}"${inDeck(x) ? ' disabled' : ''}>${cardHTML(x.c, { fin: x.fin, tag: 'div' })}<small title="${esc(fx.mv)} · ${esc(fx.sk.name)}">${fx.sk.icon} ${fmt(Math.round(x.p))}</small></button>`; }).join('') || '<p class="muted">No cards found. Open some packs first.</p>'}</div>
        <button class="btn sm tmore" id="dkMore">Show more</button></section>`;
    $$('.bt-pick .tpick:not([disabled])').forEach((el) => (el.onclick = () => { if (draft.cards.length >= DECK_N) { toast(`A deck holds ${DECK_N} cards`, true); return; } draft.cards.push({ id: +el.dataset.id, f: el.dataset.f }); sfx.tap(); draw(); }));
    $$('[data-rm]').forEach((el) => (el.onclick = () => { draft.cards.splice(+el.dataset.rm, 1); sfx.tap(); draw(); }));
    $('#dkName').oninput = (e) => { draft.name = e.target.value; };
    let qt; $('#dkQ').oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { q.s = e.target.value.trim().toLowerCase(); draw(); const f = $('#dkQ'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }, 250); };
    $$('[data-sort]').forEach((el) => (el.onclick = () => { q.sort = el.dataset.sort; draw(); }));
    $('#dkMore').onclick = () => { q.lim += 60; draw(); };
    $('#dkSave').onclick = () => {
      const name = draft.name.trim() || 'Deck';
      if (d) Object.assign(d, { name, cards: draft.cards }); else { d = { id: Math.random().toString(36).slice(2, 9), name, cards: draft.cards }; b.decks.push(d); }
      b.sel = d.id; persist(); sfx.done(); toast(`Saved “${name}”`); location.hash = '#/battle';
    };
    $('#dkShare')?.addEventListener('click', () => shareDeck(d));
    $('#dkDel')?.addEventListener('click', (e) => { const el = e.currentTarget; if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Delete?'; return; } b.decks.splice(b.decks.indexOf(d), 1); persist(); location.hash = '#/battle'; });
  };
  draw();
}

// ----- the bot's team: random characters, then scaled so its power sits near yours -----
function botTeam(lv, target) {
  const team = [], used = new Set();
  while (team.length < DECK_N) { const c = DR_POOL[(Math.random() * DR_POOL.length) | 0]; if (used.has(c.id)) continue; used.add(c.id); team.push({ c, f: rollFin(4), lv: 1 + ((Math.random() * 3) | 0) }); }
  const raw = team.reduce((a, x) => a + powerOf(x.c, x.f, x.lv), 0), boost = (target * BT_BOTS[lv].pow) / raw;
  return team.map((x) => fighter(x.c, x.f, x.lv, boost));
}

// ----- the battle engine -----
// a seeded random stream: both players' screens replay the same fight from the same seed and moves
function rngOf(seed) { const r = seeded(String(seed)); return () => r(); }
function btRun(o) {
  arcStop();
  const A = o.A, B = o.B, R = o.rng || Math.random, my = o.mySide || 0; A.forEach((u, i) => Object.assign(u, { side: 0, i })); B.forEach((u, i) => Object.assign(u, { side: 1, i }));
  const all = [...A, ...B], alive = (t) => t.filter((u) => u.hp > 0), foes = (u) => (u.side ? A : B), mates = (u) => (u.side ? B : A), team = (s) => (s ? B : A);
  let auto = o.auto ?? !!S.btlAuto, speed = Math.max(o.minSpeed || 1, S.btlSpeed || 1), round = 0, skip = false, DM = o.dmg || 1, queue = [], cur = null, waiting = null, over = false;
  const here = () => !over && box.isConnected && box.contains($('.bt-field'));
  const quick = () => skip || !!o.fast?.();
  const pause = (ms) => (quick() ? Promise.resolve() : wait(ms / speed));
  const unitHTML = (u) => `<div class="bt-u${u.hp <= 0 ? ' ko' : ''}" data-s="${u.side}" data-i="${u.i}" style="--tc:${TIER_HEX[u.c.t]}"><div class="bt-cd">${cardHTML(u.c, { tag: 'div', fin: u.f })}<span class="bt-st"></span></div>
    <div class="bt-bars"><i class="hp"><b></b></i><i class="en"><b></b></i></div><small class="bt-nm">${esc(u.c.name)}</small></div>`;
  const names = [o.nameA, o.nameB];
  // on the cinematic stage (bigger screens, Cinematics on), else the page layout
  const mode = cineMode(), onStage = mode !== 'off' && !o.noStage && !matchMedia('(orientation: portrait) and (max-width: 700px)').matches;
  let box = main();
  const ctlHTML = `<div class="row bt-ctl"><button class="chip" id="btAuto" aria-pressed="${auto}">Auto</button><button class="chip" id="btSpd">${speed}×</button>${o.forfeit ? '<button class="chip" id="btFf">Forfeit</button>' : ''}</div>`;
  const stageHTML = () => `<div class="cnb-head"><span class="who l">${esc(names[my])}</span><b id="btRound">Round 1</b><span class="who r">${esc(names[1 - my])}<small id="btOppSt"></small></span></div>
    <div class="bt-field"><div class="bt-team ally"><div class="bt-row">${team(my).map(unitHTML).join('')}</div></div><div class="bt-team foe"><div class="bt-row">${team(1 - my).map(unitHTML).join('')}</div></div>
      <div class="bt-mid"><p class="bt-log" id="btLog">Get ready…</p><div class="bt-acts" id="btActs"></div>${ctlHTML}<ol id="btHist" hidden></ol></div></div>`;
  const pageHTML = () => `<div class="dr-arena">${arenaBG()}<div class="dr-in">
    <div class="arc-head"><a class="btn sm" href="#/battle">← Battle</a><h1>${o.title}</h1><span class="arc-score" id="btRound">Round 1</span></div>
    <div class="bt-field"><div class="bt-team foe"><span class="bt-tn">${esc(names[1 - my])}<small id="btOppSt"></small></span><div class="bt-row">${team(1 - my).map(unitHTML).join('')}</div></div>
      <div class="bt-mid"><p class="bt-log" id="btLog">Get ready…</p><div class="bt-acts" id="btActs"></div>
        <div class="row bt-ctl"><button class="chip" id="btAuto" aria-pressed="${auto}">Auto</button><button class="chip" id="btSpd">${speed}×</button>${o.forfeit ? '<button class="chip" id="btFf">Forfeit</button>' : '<button class="chip" id="btSkip" title="Finish the fight instantly on Auto">Skip ⏭</button>'}</div><details class="bt-hist"><summary>Battle log</summary><ol id="btHist"></ol></details></div>
      <div class="bt-team ally"><div class="bt-row">${team(my).map(unitHTML).join('')}</div><span class="bt-tn">${esc(names[my])}</span></div></div>
    <div id="btEnd"></div></div></div>`;
  const render = () => { box.innerHTML = onStage ? stageHTML() : pageHTML(); if (!onStage) { const top = all.reduce((a, u) => Math.max(a, u.c.t), 0); $('.dr-arena')?.style.setProperty('--glow', TIER_HEX[top]); } wire(); };
  const el = (u) => $(`.bt-u[data-s="${u.side}"][data-i="${u.i}"]`);
  const paint = (u) => {
    const e = el(u); if (!e) return;
    e.classList.toggle('ko', u.hp <= 0); e.classList.toggle('turn', u === cur);
    $('.hp b', e).style.width = `${(Math.max(0, u.hp) / u.max) * 100}%`; $('.en b', e).style.width = `${Math.min(100, u.en)}%`; e.classList.toggle('full', u.en >= 100);
    const s = u.st; $('.bt-st', e).textContent = [s.guard && '🛡', s.counter && '⚔', s.taunt && '📢', s.shield > 0 && '🔰', s.buff && '🔺'].filter(Boolean).join('');
  };
  const paintAll = () => all.forEach(paint);
  const log = (t) => { const l = $('#btLog'); if (l) l.innerHTML = t; };
  // battle log history: every move and KO, newest first
  const note = (t) => { log(t); const h = $('#btHist'); if (!h) return; h.insertAdjacentHTML('afterbegin', `<li><span class="muted">R${round}</span> ${t}</li>`); if (h.children.length > 60) h.lastElementChild.remove(); };
  // visuals: a streak from attacker to target, and an effect layer on a card
  const streak = (a, t, cls = '') => {
    if (quick()) return; const f = $('.bt-field'), ea = el(a), et = el(t); if (!f || !ea || !et) return;
    const fr = f.getBoundingClientRect(), ra = $('.bt-cd', ea).getBoundingClientRect(), rt = $('.bt-cd', et).getBoundingClientRect(), k = fr.width / (f.offsetWidth || fr.width) || 1;
    const x1 = (ra.left + ra.width / 2 - fr.left) / k, y1 = (ra.top + ra.height / 2 - fr.top) / k, x2 = (rt.left + rt.width / 2 - fr.left) / k, y2 = (rt.top + rt.height / 2 - fr.top) / k;
    const d = document.createElement('i'); d.className = `bt-streak ${a.side === my ? 'mine' : 'theirs'} ${cls}`;
    d.style.cssText = `left:${x1}px;top:${y1}px;width:${Math.hypot(x2 - x1, y2 - y1)}px;rotate:${Math.atan2(y2 - y1, x2 - x1)}rad;--dur:${0.45 / speed}s`;
    f.append(d); setTimeout(() => d.remove(), 700 / speed);
  };
  // a skill gets a quick anime-style cut-in; a knockout shatters the card
  const cutIn = (u) => {
    if (quick()) return; const f = $('.bt-field'); if (!f) return; const d = document.createElement('div');
    d.className = `bt-cut ${u.side === my ? 'mine' : 'theirs'}`; d.style.setProperty('--tc', TIER_HEX[u.c.t]); d.style.setProperty('--dur', `${0.95 / speed}s`);
    d.innerHTML = `<div class="bc-art" style="background-image:url('${u.c.img}')"></div><div class="bc-txt"><b>${u.sk.icon} ${esc(u.mv)}</b><small>${esc(u.c.name)} · ${esc(u.sk.name)}</small></div>`;
    f.append(d); setTimeout(() => d.remove(), 1000 / speed);
  };
  const shatter = (u) => {
    if (quick()) return; const e = el(u), cd = e && $('.bt-cd', e); if (!cd) return;
    const P = ['0 0,55% 0,30% 45%', '55% 0,100% 0,100% 35%,30% 45%', '0 0,30% 45%,0 60%', '30% 45%,100% 35%,100% 70%,50% 65%', '0 60%,30% 45%,50% 65%,20% 100%,0 100%', '50% 65%,100% 70%,100% 100%,20% 100%'];
    P.forEach((poly, k) => { const s = document.createElement('i'); s.className = 'bt-shard'; s.style.cssText = `background-image:url('${u.c.img}');clip-path:polygon(${poly});--dx:${(k % 2 ? 1 : -1) * (20 + Math.random() * 50)}px;--dy:${-30 + k * 14 + Math.random() * 20}px;--r:${(Math.random() - 0.5) * 80}deg`; cd.append(s); setTimeout(() => s.remove(), 900); });
  };
  const fx = (u, kind) => { if (quick()) return; const e = el(u); if (!e) return; const x = document.createElement('i'); x.className = 'bt-fx fx-' + kind; $('.bt-cd', e).append(x); setTimeout(() => x.remove(), 1000); };
  const pop = (u, text, cls = '') => { if (quick()) return; const e = el(u); if (!e) return; const p = document.createElement('span'); p.className = 'bt-pop ' + cls; p.textContent = text; e.append(p); setTimeout(() => p.remove(), 1100); };
  const anim = (u, cls) => { if (quick()) return; const e = el(u); if (!e) return; e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); };
  const nm = (u) => `<b style="color:${u.side === my ? 'var(--cyan)' : 'var(--pink)'}">${esc(u.c.name)}</b>`;
  // damage with dodge, crit, defense, buffs, guard, shield and counters (all luck comes from R, so replays match)
  function hit(a, t, base, pierce = 0) {
    if (t.hp <= 0) return 0;
    const dodge = R() * 100 < Math.max(2, Math.min(25, 5 + (t.spd - a.spd) / 4)), crit = R() * 100 < Math.min(30, a.crit), vr = 0.9 + R() * 0.2;
    if (dodge) { pop(t, 'Dodge', 'miss'); anim(t, 'dodge'); return 0; }
    let dmg = base * DM * (crit ? 1.5 : 1) * (a.st.buff ? 1.4 : 1) * (100 / (100 + t.def * (1 - pierce))) * vr;
    if (t.st.guard) dmg *= 0.5; if (t.st.counter) dmg *= 0.5;
    dmg = Math.max(1, Math.round(dmg));
    if (t.st.shield > 0) { const s = Math.min(t.st.shield, dmg); t.st.shield -= s; dmg -= s; if (s) pop(t, `🔰${s}`, 'shield'); }
    t.hp = Math.max(0, t.hp - dmg); t.en = Math.min(100, t.en + 8); if (onStage && !quick() && dmg) CINE.hitFx(crit, base > a.atk * 1.5); anim(t, 'hurt'); anim(t, crit ? 'hitc' : 'hit'); if (dmg) pop(t, (crit ? '💥' : '') + fmt(dmg), crit ? 'crit' : '');
    if (t.hp <= 0) { pop(t, 'KO', 'ko'); fx(t, 'ko'); shatter(t); note(`${nm(t)} is knocked out!`); if (!quick()) { if (onStage) CINE.koFx(); else sfx.tap(); } }
    if (t.st.counter && t.hp > 0 && a.hp > 0) { const c = Math.round(t.atk * 0.8 * DM * (100 / (100 + a.def))); a.hp = Math.max(0, a.hp - c); pop(a, `⚔${c}`, 'crit'); anim(a, 'hurt'); }
    paint(t); paint(a); return dmg;
  }
  const targetable = (u) => { const f = alive(foes(u)), t = f.filter((x) => x.st.taunt); return t.length ? t : f; };
  async function act(u, kind, t) {
    if (kind === 'guard') { u.st.guard = 1; u.en = Math.min(100, u.en + 15); note(`${nm(u)} guards.`); anim(u, 'pulse'); fx(u, 'guard'); paint(u); return pause(500); }
    anim(u, u.side === my ? 'lunge-u' : 'lunge-d'); if (!quick() && !onStage) sfx.whoosh();
    if (kind === 'attack') { note(`${nm(u)} attacks ${nm(t)}.`); streak(u, t); await pause(220); hit(u, t, u.atk); return pause(520); }
    u.en = 0; const s = u.sk; note(`${nm(u)} uses <b>${s.icon} ${esc(u.mv)}</b>${t && ['heavy', 'strat'].includes(s.k) ? ` on ${nm(t)}` : ''}!`); fx(u, 'cast'); if (onStage) { if (!quick()) await CINE.skillCut({ ...cineChar(u.c), move: u.mv, skill: `${s.icon} ${s.name}` }, 1100 / speed, u.side === my); } else { cutIn(u); await pause(380); } if (!quick() && !onStage) sfx.flip(); pop(u, u.mv, 'skill'); await pause(300);
    if (s.k === 'heavy') { streak(u, t, 'heavy'); fx(t, 'heavy'); hit(u, t, u.atk * 2.2, 0.5); }
    else if (s.k === 'flurry') for (let k = 0; k < 3; k++) { const f = targetable(u); if (!f.length) break; const x = f[Math.floor(R() * f.length)]; streak(u, x, 'thin'); hit(u, x, u.atk * 0.8); await pause(180); }
    else if (s.k === 'sig') alive(foes(u)).forEach((f) => { fx(f, 'sig'); hit(u, f, u.abi * 0.95); });
    else if (s.k === 'counter') { u.st.counter = 2; fx(u, 'counter'); paint(u); }
    else if (s.k === 'strat') { alive(mates(u)).forEach((m) => { m.st.buff = 2; if (m !== u) m.en = Math.min(100, m.en + 20); fx(m, 'buff'); paint(m); pop(m, '+40%', 'buff'); }); if (t) { streak(u, t, 'thin'); hit(u, t, u.abi * 0.9, 0.5); t.en = Math.max(0, t.en - 40); pop(t, '−40 ⚡', 'miss'); paint(t); } }
    else if (s.k === 'taunt') { u.st.taunt = 2; u.st.shield = Math.round(u.max * 0.22); fx(u, 'shield'); paint(u); }
    paintAll(); return pause(650);
  }
  // AI: 0 = random, 1 = sensible, 2 = focuses the weakest and uses skills well (its own luck isn't part of the replay)
  function think(u, smart) {
    const f = targetable(u), weakest = f.slice().sort((x, y) => x.hp - y.hp)[0], rnd = f[(Math.random() * f.length) | 0];
    if (u.en >= 100 && (smart > 0 || Math.random() < 0.6)) {
      const k = u.sk.k;
      if (k === 'counter' && smart > 1 && u.st.counter) return ['attack', weakest];
      if (k === 'strat') return ['skill', f.slice().sort((x, y) => y.en - x.en)[0]];
      return ['skill', smart ? weakest : rnd];
    }
    if (smart > 1 && u.hp < u.max * 0.25 && !u.st.guard && Math.random() < 0.35) return ['guard'];
    return ['attack', smart === 0 ? rnd : smart === 1 && Math.random() < 0.4 ? rnd : weakest];
  }
  const clearTargets = () => $$('.bt-u.tgt').forEach((e) => { e.classList.remove('tgt'); e.onclick = null; });
  // your choice for your own card. Resolves early if something else (Auto, a timeout, the other player's screen) decides first.
  const ask = (u) => new Promise((res) => {
    const acts = $('#btActs'), ready = u.en >= 100, s = u.sk;
    acts.innerHTML = `<button class="btn" data-a="attack">⚔ Attack</button><button class="btn${ready ? ' neon' : ''}" data-a="skill"${ready ? '' : ' disabled'} title="${esc(s.name)}: ${esc(s.desc)}">${s.icon} ${esc(u.mv)}${ready ? '' : ` <small>${Math.floor(u.en)}%</small>`}</button><button class="btn" data-a="guard">🛡 Guard</button>`;
    log(`${nm(u)}’s turn. <span class="muted small">${esc(u.mv)} (${esc(s.name)}): ${esc(s.desc)}</span>`);
    const done = (r) => { clearTargets(); acts.innerHTML = ''; waiting = null; res(r); };
    const pickTarget = (kind) => { const f = targetable(u); log(`Pick a target for ${kind === 'skill' ? esc(u.mv) : 'Attack'}.`); clearTargets(); f.forEach((t) => { el(t).classList.add('tgt'); el(t).onclick = () => done([kind, t]); }); };
    $$('[data-a]', acts).forEach((bn) => (bn.onclick = () => { const k = bn.dataset.a; sfx.tap(); if (k === 'guard' || (k === 'skill' && !['heavy', 'strat'].includes(s.k))) return done([k]); pickTarget(k); }));
    waiting = (r) => done(r || think(u, 2));
  });
  const skipAll = () => { skip = true; auto = true; const a = $('#btAuto'); a?.setAttribute('aria-pressed', true); if (waiting) waiting(); };
  function wire() {
  $('#btAuto').onclick = (e) => { auto = !auto; S.btlAuto = auto; persist(); e.target.setAttribute('aria-pressed', auto); o.onAuto?.(auto); if (auto && waiting) waiting(); };
  $('#btSpd').onclick = (e) => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; S.btlSpeed = speed; persist(); e.target.textContent = speed + '×'; };
  $('#btSkip')?.addEventListener('click', (e) => { skip = true; auto = true; e.target.disabled = true; const a = $('#btAuto'); a.setAttribute('aria-pressed', true); if (waiting) waiting(); });
  $('#btFf')?.addEventListener('click', (e) => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Forfeit?'; return; } o.forfeit(); });
  }
  arcCleanup = () => { over = true; if (waiting) waiting(['guard']); o.cleanup?.(); if (onStage) { CINE.close(true); musicSync(); } };
  const api = { skipAll, ask, think, targetable, auto: () => auto, pause, log, cancel: (r) => waiting && waiting(r), finish: (win, why) => finish(win, why) };
  let finished = false;
  function finish(win, why) {
    if (finished) return; finished = true; over = true; cur = null; paintAll(); const acts = $('#btActs'); if (acts) acts.innerHTML = '';
    if (!box.isConnected || !box.contains($('.bt-field'))) { o.end(win); return; }
    const extra = o.end(win);
    if (onStage) { CINE.slam(win, why).then(() => { if (location.hash.split('?')[0] !== startHash) return; musicSync(); main().innerHTML = `<div class="dr-arena cn">${CINE.pageBG()}<div class="dr-in"><div class="arc-head"><a class="btn sm" href="#/battle">← Battle</a><h1>${o.title}</h1></div><div id="btEnd"></div></div></div>`; showEnd(win, why, extra); }); return; }
    if (win) sfx.setDone(); else sfx.done();
    showEnd(win, why, extra);
  }
  function showEnd(win, why, extra) {
    $('#btEnd').innerHTML = `<div class="arc-result"><h2 class="dr-verdict ${win ? 'w' : 'l'}">${win ? 'Victory' : 'Defeat'}</h2><p class="muted">${why}</p>${extra}
      <div class="row" style="justify-content:center">${o.again ? `<a class="btn neon" href="${o.again}" data-again>Fight again</a>` : ''}<a class="btn" href="#/battle">Back to Battle</a></div></div>`;
    $('[data-again]')?.addEventListener('click', (e) => { if (location.hash === o.again) { e.preventDefault(); route(); } });
    $('#btEnd').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  const startHash = location.hash.split('?')[0];
  (async () => {
    if (onStage) {
      CINE.pickArena(); const f = isDev() && S.settings.arenaDev; if (f && f !== 'random') CINE.arena(f);
      CINE.open({ keep: true, leave: '#/battle', onSkip: o.skipGate ? () => o.skipGate(1) : null });
      const face = (t) => t.slice().sort((x, y) => y.c.t - x.c.t || x.c.rank - y.c.rank)[0].c.img;
      if (!(o.tower && auto)) await CINE.intro({ name: names[my], img: face(team(my)) }, { name: names[1 - my], img: face(team(1 - my)) }, { short: mode === 'short' || o.tower, keep: true, word: 'BATTLE', seal: '戦' });
      if (over || location.hash.split('?')[0] !== startHash) return;
      box = CINE.battleScene(); CINE.audio.music('full'); CINE.setOnSkip(o.skipGate ? () => o.skipGate(2) : skipAll);
    }
    render();
    paintAll(); await pause(700);
    while (here()) {
      if (!alive(A).length || !alive(B).length || round > 40) break;
      if (!queue.length) { round++; $('#btRound').textContent = `Round ${round}`; queue = alive(all).sort((x, y) => y.spd - x.spd || x.side - y.side || x.i - y.i); }
      cur = queue.shift(); if (cur.hp <= 0) continue;
      const s = cur.st; s.guard = 0; for (const k of ['counter', 'taunt', 'buff']) if (s[k]) s[k]--; if (!s.taunt) s.shield = 0;
      cur.en = Math.min(100, cur.en + cur.egain); paintAll();
      const [kind, t] = await o.decide(cur, api);
      if (!here()) return;
      await act(cur, kind, t && t.hp > 0 ? t : targetable(cur)[0]);
    }
    if (finished || !box.isConnected || !box.contains($('.bt-field'))) return;
    const hp = (s) => alive(team(s)).reduce((a, u) => a + u.hp / u.max, 0), mine = alive(team(my)).length, theirs = alive(team(1 - my)).length;
    const win = !theirs || (mine > 0 && hp(my) > hp(1 - my));
    finish(win, round > 40 ? 'Time! Decided by remaining HP.' : `${mine} of your cards still standing.`);
  })();
  return api;
}
function btBot(lv, deckId) {
  lv = Math.max(0, Math.min(2, lv | 0));
  const b = btS(), d = b.decks.find((x) => x.id === deckId);
  if (!deckOK(d)) { location.hash = '#/battle'; return; }
  const A = d.cards.map((x) => { const c = BY_ID.get(x.id); return mine(c, x.f); });
  const B = botTeam(lv, deckPower(d));
  btRun({ A, B, nameA: d.name, nameB: `${BT_BOTS[lv].name} Bot`, title: `vs ${BT_BOTS[lv].name} Bot`, again: `#/battle/bot/${lv}?deck=${d.id}`,
    decide: async (cur, api) => (cur.side === 0 && !api.auto() ? api.ask(cur) : (await api.pause(250), api.think(cur, cur.side ? BT_BOTS[lv].smart : 2))),
    end: (win) => {
      b.n++; if (win) { b.w++; b.bw[lv]++; bumpMission('battle', () => 1); } else b.l++;
      let pay = 0; if (win && b.day.paid < BT_PAID) { b.day.paid++; pay = BT_BOTS[lv].pay; S.shards += pay; tickShards(); }
      persist(); checkAch();
      return win ? (pay ? `<div class="arc-pay">+${fmt(pay)} 欠片</div>` : `<p class="muted small">You’ve used today’s ${BT_PAID} paid wins.</p>`) : '';
    } });
}

// ----- live battles with friends: the doc holds both decks, a seed and the list of moves; both screens replay it -----
const DUEL_TURN = 40000, DUEL_PAY = 150;
var duels = { in: [], out: [] };
const duelAll = () => duels.in.concat(duels.out);
const deckSnap = (d) => d.cards.map((x) => ({ id: x.id, f: x.f, lv: lvlOf(own(BY_ID.get(x.id))), u: upOf(BY_ID.get(x.id)) }));
const snapTeam = (cards) => (cards || []).map((x) => { const c = BY_ID.get(x.id); return c ? fighter(c, FIN[x.f] ? x.f : 'n', Math.max(1, Math.min(5, x.lv | 0)), 1, x.u | 0) : null; }).filter(Boolean);
function duelListen() {
  duels = { in: [], out: [] };
  const sort = (q) => q.docs.map((x) => ({ id: x.id, ...x.data() })).filter((x) => x.status !== 'invite' || Date.now() - x.t < 864e5).sort((a, b) => b.t - a.t).slice(0, 30);
  const onChange = () => {
    duelAll().forEach(duelSettle);
    const n = duels.in.filter((x) => x.status === 'invite').length, x0 = setBadge('#/battle', n);
    const h = location.hash.split('?')[0];
    if (h === '#/battle') { const go = duels.out.find((x) => x.status === 'live' && !x.acts?.length && Date.now() - (x.lt || 0) < 60000); if (go) { location.hash = `#/battle/duel/${go.id}`; return; } refresh(); }
  };
  unsub.push(db.collection('duels').where('to', '==', me.uid).onSnapshot((q) => { duels.in = sort(q); onChange(); }));
  unsub.push(db.collection('duels').where('from', '==', me.uid).onSnapshot((q) => { duels.out = sort(q); onChange(); }));
}
// record a finished duel once on this device: record, battle rating and pay
function duelSettle(d) {
  const b = btS(); b.rated ||= {}; b.elo ||= 1000; b.fw ||= 0; b.fl ||= 0;
  if (d.status !== 'done' || b.rated[d.id] || d.win == null) return;
  const mySide = d.from === me.uid ? 0 : 1, res = d.win === mySide ? 1 : 0, oppUid = mySide ? d.from : d.to, f = friends.find((x) => x.uid === oppUid), oe = f?.stats?.belo || 1000;
  seasonPlayed('battle');
  b.elo = Math.max(100, Math.round(b.elo + 32 * (res - 1 / (1 + 10 ** ((oe - b.elo) / 400)))));
  if (res) { b.fw++; b.w++; bumpMission('battle', () => 1); } else { b.fl++; b.l++; }
  b.rated[d.id] = 1;
  let pay = 0; if (res && b.day.paid < BT_PAID) { b.day.paid++; pay = DUEL_PAY; S.shards += pay; tickShards(); }
  d._pay = pay; persist(); checkAch(); syncUp();
}
async function duelInvite(uid, deckId) {
  const f = friends.find((x) => x.uid === uid), d = btS().decks.find((x) => x.id === deckId);
  if (!f || !deckOK(d)) return toast('Pick a full deck first', true);
  await db.collection('duels').add({ from: me.uid, to: uid, fromName: prof.name, toName: f.name, a: { name: d.name, cards: deckSnap(d) }, seed: Math.random().toString(36).slice(2, 12), status: 'invite', acts: [], t: Date.now() });
  toast(`Battle invite sent to ${f.name}. It starts when they accept.`); sfx.done();
}
async function duelAccept(id, deckId) {
  const d = btS().decks.find((x) => x.id === deckId);
  if (!deckOK(d)) return toast('Pick a full deck first', true);
  await db.doc(`duels/${id}`).update({ b: { name: d.name, cards: deckSnap(d) }, status: 'live', lt: Date.now() });
  location.hash = `#/battle/duel/${id}`;
}
function pageDuel(id) {
  const d0 = duelAll().find((x) => x.id === id);
  if (!signedIn() || !d0) { main().innerHTML = '<div class="empty">Battle not found. <a href="#/battle">Back</a></div>'; return; }
  if (d0.status === 'invite') { main().innerHTML = `<div class="arc-result"><h2>Waiting for ${esc(d0.toName)}</h2><p class="muted">The battle starts when they accept.</p><a class="btn" href="#/battle">Back to Battle</a></div>`; return; }
  const mySide = d0.from === me.uid ? 0 : 1, oppName = mySide ? d0.fromName : d0.toName;
  let doc = d0, n = 0, wake = null, timer = 0, submitting = false, skDone = 0;
  const skipCheck = () => { const g = Math.min(doc.skA || 0, doc.skB || 0); if (g > skDone) { skDone = g; CINE.waitNote(''); if (g === 1) CINE.doSkip(); else { try { api.skipAll(); } catch { /* not started */ } } } };
  const acts = () => doc.acts || [];
  const enc = (k, t) => (k === 'guard' ? 'g' : `${k === 'skill' ? 's' : 'a'}${t ? `,${t.side},${t.i}` : ''}`);
  const dec = (s, A, B) => { const [k, ts, ti] = s.split(','); const t = ts != null ? (+ts ? B : A)[+ti] : null; return [k === 'g' ? 'guard' : k === 's' ? 'skill' : 'attack', t]; };
  const A = snapTeam(d0.a.cards), B = snapTeam(d0.b.cards);
  const stop = db.doc(`duels/${id}`).onSnapshot((s) => {
    if (!s.exists) return; doc = { id, ...s.data() };
    const st = $('#btOppSt'); if (st) st.textContent = (mySide ? doc.autoA : doc.autoB) ? ' · Auto' : '';
    if (doc.status === 'done' && doc.ff != null) api.finish(doc.ff !== mySide, doc.ff === mySide ? 'You forfeited.' : `${esc(oppName)} forfeited.`);
    if (acts().length > n && wake) { const w = wake; wake = null; w(); }
    skipCheck();
  });
  const push = async (s) => {
    if (submitting) return; submitting = true;
    try { await db.runTransaction(async (tx) => { const r = await tx.get(db.doc(`duels/${id}`)), x = r.data(); if (x.status !== 'live' || (x.acts || []).length !== n) return; tx.update(r.ref, { acts: [...(x.acts || []), s], lt: Date.now() }); }); }
    catch (e) { console.warn('move failed', e); } finally { submitting = false; }
  };
  const nextAct = () => new Promise((res) => { if (acts().length > n) return res(); wake = res; });
  const api = btRun({ A, B, mySide, rng: rngOf(d0.seed), nameA: d0.a.name + ` (${d0.fromName})`, nameB: d0.b.name + ` (${d0.toName})`, title: `vs ${esc(oppName)}`,
    fast: () => acts().length - n > 1,
    skipGate: (seg) => { if ((mySide ? doc.skB : doc.skA) >= seg) return; CINE.waitNote(`Waiting for ${oppName} to skip…`); db.doc(`duels/${id}`).update({ [mySide ? 'skB' : 'skA']: seg }).catch(() => {}); },
    onAuto: (on) => db.doc(`duels/${id}`).update({ [mySide ? 'autoB' : 'autoA']: on }).catch(() => {}),
    forfeit: () => db.doc(`duels/${id}`).update({ status: 'done', ff: mySide, win: 1 - mySide, doneT: Date.now() }).catch((e) => toast(e.message, true)),
    cleanup: () => { stop(); clearTimeout(timer); },
    decide: async (cur, api) => {
      if (acts().length <= n) {
        if (cur.side === mySide) {
          // your card: you (or Auto) choose; if your time runs out, your opponent's screen moves for you
          const choice = api.auto() ? (await wait(300 / (S.btlSpeed || 1)), api.think(cur, 2)) : await Promise.race([api.ask(cur), nextAct().then(() => null)]);
          if (choice && acts().length <= n) await push(enc(choice[0], choice[1]));
          if (choice === null) api.cancel(['guard']);
        } else {
          api.log(`Waiting for <b>${esc(oppName)}</b>…`);
          const left = Math.max(0, DUEL_TURN - (Date.now() - (doc.lt || Date.now())));
          timer = setTimeout(() => { if (acts().length <= n) { api.log(`${esc(oppName)} ran out of time. Auto moves for them.`); const [k, t] = api.think(cur, 1); push(enc(k, t)); } }, left);
        }
        await nextAct(); clearTimeout(timer);
      }
      const r = dec(acts()[n], A, B); n++; return r;
    },
    end: (win) => {
      if (doc.status !== 'done') db.doc(`duels/${id}`).update({ status: 'done', win: win ? mySide : 1 - mySide, doneT: Date.now() }).catch(() => {});
      doc = { ...doc, status: 'done', win: win ? mySide : 1 - mySide }; duelSettle(doc);
      return `<p class="muted small">Battle rating: <b>${btS().elo}</b></p>${doc._pay ? `<div class="arc-pay">+${fmt(doc._pay)} 欠片</div>` : ''}`;
    } });
  if (doc.status === 'done' && doc.ff != null) api.finish(doc.ff !== mySide, doc.ff === mySide ? 'You forfeited.' : `${esc(oppName)} forfeited.`);
}
function duelAlertsHTML(ok) {
  const inv = duels.in.filter((x) => x.status === 'invite'), live = duelAll().filter((x) => x.status === 'live');
  if (!inv.length && !live.length) return '';
  return `<section class="section panel bt-alerts">${inv.map((x) => `<div class="dr-li"><span>⚔</span><b>${esc(x.fromName)}</b><span class="muted small">wants to battle</span><span style="flex:1"></span>${ok.length ? `<button class="btn sm neon" data-dacc="${x.id}">Accept</button>` : '<span class="muted small">make a deck first</span>'}<button class="btn sm" data-ddec="${x.id}" aria-label="Decline">✕</button></div>`).join('')}
    ${live.map((x) => `<div class="dr-li"><span>🔴</span><b>vs ${esc(x.from === me.uid ? x.toName : x.fromName)}</b><span class="muted small">in progress · ${(x.acts || []).length} moves</span><span style="flex:1"></span><a class="btn sm neon" href="#/battle/duel/${x.id}">Join</a></div>`).join('')}</section>`;
}
function duelHubHTML(ok) {
  if (!cfgOK() || (!hosted && !EMU)) return '<p class="muted small">Friend battles turn on once the site is online.</p>';
  if (!signedIn()) return '<p class="muted small">Sign in to battle your friends.</p><a class="btn sm neon" href="#/friends">Sign in</a>';
  const b = btS(), sent = duels.out.filter((x) => x.status === 'invite');
  const done = duelAll().filter((x) => x.status === 'done').sort((a, z) => (z.doneT || z.t) - (a.doneT || a.t)).slice(0, 6);
  const ladder = [{ name: prof.name, look: look(), elo: b.elo || 1000, me: true }, ...friends.map((f) => ({ name: f.name, look: f.look, elo: f.stats?.belo || 1000 }))].sort((x, y) => y.elo - x.elo);
  return `<p class="muted small">Live turn-based battles. Wins move your battle rating.</p>
    ${friends.length ? `<div class="dr-list">${friends.map((f) => { const w = sent.find((x) => x.to === f.uid); return `<div class="dr-li">${avHTML(f.look, f.name)}<b>${esc(f.name)}</b><span style="flex:1"></span>${w ? `<span class="muted small">invited…</span><button class="btn sm" data-dcan="${w.id}" aria-label="Cancel invite">✕</button>` : `<button class="btn sm neon" data-duel="${f.uid}"${ok.length ? '' : ' disabled'}>Challenge</button>`}</div>`; }).join('')}</div>` : '<p class="muted small">Add friends to challenge them. <a href="#/friends">Friends →</a></p>'}
    ${done.length ? `<div class="dr-recent">${done.map((x) => { const ms = x.from === me.uid ? 0 : 1, w = x.win === ms; return `<span class="dr-res ${w ? 'w' : 'l'}"><b>${w ? 'W' : 'L'}</b><span>vs ${esc(ms ? x.fromName : x.toName)}</span></span>`; }).join('')}</div>` : ''}
    <details class="bt-rank"><summary>🏆 Ladder · ${eloBadge(b.elo || 1000)} ${b.elo || 1000} · season ends in ${seasonLeft()}</summary><div class="board">${ladder.map((u, i) => `<div class="brow${u.me ? ' me' : ''}"><span class="bpos">${i + 1}</span>${avHTML(u.look, u.name)}<b>${esc(u.name)}</b><span class="bval">${eloBadge(u.elo)} ${u.elo}</span></div>`).join('')}</div></details>`;
}
function wireDuelHub() {
  $$('[data-duel]').forEach((x) => (x.onclick = () => duelInvite(x.dataset.duel, btS().sel).catch((e) => toast(e.message, true))));
  $$('[data-dacc]').forEach((x) => (x.onclick = () => duelAccept(x.dataset.dacc, btS().sel).catch((e) => toast(e.message, true))));
  $$('[data-ddec]').forEach((x) => (x.onclick = () => db.doc(`duels/${x.dataset.ddec}`).update({ status: 'declined' }).catch((e) => toast(e.message, true))));
  $$('[data-dcan]').forEach((x) => (x.onclick = () => db.doc(`duels/${x.dataset.dcan}`).delete().catch((e) => toast(e.message, true))));
}

// ---------- Tower: 50 fixed floors of bot fights, a boss every 10, one-time rewards ----------
const TOWER_N = 50;
const towerS = () => (S.tower ||= { best: 0 });
const towerPow = (n) => Math.round((780 + (n - 1) * 24) * (n % 10 ? 1 : 1.06));
// boss floors are pinned to their anime so data updates don't reshuffle the Tower
const TOWER_BOSS = { 10: 14813, 20: 3588, 30: 97986, 40: 6045, 50: 108465 };
const BOSS_SERIES = SERIES.filter((s) => s.members.filter((c) => c.rank <= 1500).length >= 5);
// the same floor is the same team for everyone
function towerFloor(n) {
  const r = rngOf('tower' + n), boss = n % 10 === 0;
  let picks, name;
  if (boss) {
    const pin = TOWER_BOSS[n] && SERIES.find((x) => x.id === TOWER_BOSS[n]);
    const s = pin || BOSS_SERIES[Math.floor(r() * BOSS_SERIES.length)];
    picks = s.members.filter((c) => c.rank <= 1500).sort((a, b) => a.rank - b.rank).slice(0, 5); name = `👑 ${seriesName(s)}`;
  } else {
    const lo = Math.max(1, 1200 - n * 22), pool = DR_POOL.filter((c) => c.rank >= lo - 400 && c.rank <= lo + 400), used = new Set(); picks = [];
    while (picks.length < 5) { const c = pool[Math.floor(r() * pool.length)]; if (!used.has(c.id)) { used.add(c.id); picks.push(c); } }
    name = `Floor ${n}`;
  }
  const fins = picks.map(() => (r() < 0.1 + n / 120 ? ['h', 'fa', 'alt'][Math.floor(r() * 3)] : 'n')), lvs = picks.map(() => 1 + Math.floor(r() * Math.min(5, 1 + n / 10)));
  const raw = picks.reduce((a, c, i) => a + powerOf(c, fins[i], lvs[i]), 0), boost = towerPow(n) / raw;
  return { n, boss, name, smart: boss || n > 30 ? 2 : 1, cards: picks.map((c, i) => ({ c, f: fins[i], lv: lvs[i] })), boost, reward: 40 + n * 8 + (boss ? 500 * (n / 10) : 0) };
}
ACH.push(
  { id: 'tw10', name: 'Tower climber', desc: 'Clear Tower floor 10', reward: 300, test: () => towerS().best >= 10 },
  { id: 'tw20', name: 'Sky walker', desc: 'Clear Tower floor 20', reward: 500, test: () => towerS().best >= 20 },
  { id: 'tw30', name: 'Cloud breaker', desc: 'Clear Tower floor 30', reward: 800, test: () => towerS().best >= 30 },
  { id: 'tw40', name: 'Heaven’s gate', desc: 'Clear Tower floor 40', reward: 1200, test: () => towerS().best >= 40 },
  { id: 'tw50', name: 'Tower master', desc: 'Clear all 50 Tower floors', reward: 2500, test: () => towerS().best >= 50 },
);
function pageTower(sel) {
  const t = towerS(), b = btS(), ok = b.decks.filter(deckOK), deck = ok.find((d) => d.id === b.sel) || ok[0];
  const next = Math.min(TOWER_N, t.best + 1), n = Math.max(1, Math.min(next, +sel || next)), f = towerFloor(n), cleared = n <= t.best;
  const pw = deck ? deckPower(deck) : 0, ep = towerPow(n), odds = !pw ? '' : pw >= ep * 1.1 ? 'You’re stronger' : pw >= ep * 0.95 ? 'An even fight' : pw >= ep * 0.8 ? 'Tough' : 'Very tough';
  main().innerHTML = `<div class="dr-arena">${arenaBG()}<div class="dr-in">
    <div class="arc-head"><a class="btn sm" href="#/battle">← Battle</a><h1>🗼 Tower</h1><span class="arc-score">Best: floor ${t.best} / ${TOWER_N}</span>${t.best ? '<button class="btn sm" id="twShare">🔗 Share</button>' : ''}</div>
    <p class="sub">50 floors of fixed teams that get stronger as you climb, with a boss team every 10 floors. Each floor pays once, the first time you clear it.</p>
    <div class="tw-wrap section">
      <section class="panel tw-floor${f.boss ? ' boss' : ''}"><h2>${esc(f.name)}${f.boss ? ` <small>Floor ${n} boss</small>` : ''}</h2>
        <div class="tw-team">${f.cards.map((x) => `<div class="tw-c">${cardHTML(x.c, { tag: 'div', fin: x.f, lv: x.lv })}</div>`).join('')}</div>
        <p class="muted small">Enemy power <b>${fmt(ep)}</b>${pw ? ` · your deck <b>${fmt(pw)}</b> · <b>${odds}</b>` : ''} · ${f.smart > 1 ? 'smart AI' : 'normal AI'}</p>
        ${ok.length ? `<div class="row"><select class="select" id="twDeck">${ok.map((d) => `<option value="${d.id}"${d === deck ? ' selected' : ''}>${esc(d.name)} · ${fmt(deckPower(d))}</option>`).join('')}</select>
          <button class="btn neon" id="twGo">${cleared ? 'Replay' : `Fight · +${fmt(f.reward)} 欠片`}</button></div>` : '<p class="muted">Make a deck on the <a href="#/battle">Battle</a> page first.</p>'}</section>
      <div class="tw-map" aria-label="Floors">${Array.from({ length: TOWER_N }, (_, i) => TOWER_N - i).map((k) => `<button class="tw-f${k <= t.best ? ' done' : ''}${k === next && t.best < TOWER_N ? ' next' : ''}${k % 10 ? '' : ' boss'}${k === n ? ' on' : ''}" data-fl="${k}"${k > next ? ' disabled' : ''}>${k % 10 ? k : '👑'}</button>`).join('')}</div>
    </div></div></div>`;
  $$('[data-fl]').forEach((x) => (x.onclick = () => pageTower(+x.dataset.fl)));
  $('#twShare')?.addEventListener('click', shareTower);
  { const m = $('.tw-map'), on = $('.tw-f.on'); if (m && on) m.scrollTop = on.offsetTop - m.clientHeight / 2; }
  $('#twDeck')?.addEventListener('change', (e) => { b.sel = e.target.value; persist(); pageTower(n); });
  $('#twGo')?.addEventListener('click', () => { b.sel = $('#twDeck').value; persist(); location.hash = `#/battle/tfloor/${n}`; });
  refresh = () => pageTower(n);
}
function towerFight(n) {
  const t = towerS(), b = btS(), d = b.decks.find((x) => x.id === b.sel) || b.decks.find(deckOK);
  n = +n; if (!deckOK(d) || !(n >= 1 && n <= Math.min(TOWER_N, t.best + 1))) { location.hash = '#/battle/tower'; return; }
  const f = towerFloor(n), A = d.cards.map((x) => { const c = BY_ID.get(x.id); return mine(c, x.f); }), B = f.cards.map((x) => fighter(x.c, x.f, x.lv, f.boost));
  // Tower fights are quick: Auto on, at least 2× speed, hits land harder, and enemies have a bit less HP
  B.forEach((u) => { u.hp = u.max = Math.round(u.max * 0.85); });
  btRun({ A, B, auto: true, tower: true, minSpeed: 2, dmg: 1.8, nameA: d.name, nameB: f.name, title: `🗼 ${f.boss ? 'Boss · ' : ''}Floor ${n}`, again: `#/battle/tfloor/${n}`,
    decide: async (cur, api) => (cur.side === 0 && !api.auto() ? api.ask(cur) : (await api.pause(250), api.think(cur, cur.side ? f.smart : 2))),
    end: (win) => {
      let html = '';
      if (win && n > t.best) { t.best = n; S.shards += f.reward; tickShards(); html = `<div class="arc-pay">+${fmt(f.reward)} 欠片</div>${n < TOWER_N ? `<a class="btn cyan" href="#/battle/tfloor/${n + 1}">Next floor →</a>` : '<p>You conquered the Tower!</p>'}`; }
      else if (win) html = '<p class="muted small">Already cleared: no reward this time.</p>';
      persist(); checkAch(); if (signedIn()) syncUp();
      return html + '<p><a href="#/battle/tower">Back to the Tower</a></p>';
    } });
}

// ---------- dev tools: only the owner's account sees them ----------
function isDev() { return !!(prof && prof.nameLower === 'tarnishedshura'); }
var ROVR = {};
async function loadRatingOverrides() {
  try { const d = await db.doc('config/ratings').get(); ROVR = d.exists ? d.data().o || {} : {}; Object.assign(RT, ROVR); RCACHE.clear(); } catch { /* offline or no access */ }
}
function devRateHTML(c) {
  const r = rateOf(c);
  return `<div class="dev-rate"><b>🛠 Ratings</b> <span class="muted small">${r.est ? 'estimated' : ROVR[c.id] ? 'edited' : 'hand-rated'}</span>
    <div class="dev-grid">${CATS.slice(0, 7).map((k, i) => `<label>${k.icon} ${k.name}<input type="number" min="1" max="100" value="${r.v[i]}" data-rv="${i}"></label>`).join('')}</div>
    <button class="btn sm cyan" data-rsave>Save for everyone</button></div>`;
}
function wireDevRate(bg, c) {
  $('[data-rsave]', bg)?.addEventListener('click', async () => {
    const v = $$('[data-rv]', bg).map((x) => Math.max(1, Math.min(100, Math.round(+x.value) || 1)));
    try { await db.doc('config/ratings').set({ o: { [c.id]: v }, t: Date.now() }, { merge: true }); ROVR[c.id] = v; RT[c.id] = v; RCACHE.delete(c.id); toast(`Saved ${c.name}’s ratings`); sfx.done(); }
    catch (e) { toast('Couldn’t save: ' + e.message, true); }
  });
}
function devPanelHTML() {
  if (!isDev()) return '';
  return `<section class="section panel dev-panel"><h2>🛠 Dev tools</h2><p class="muted small">Only your account sees this.</p>
    <label class="toggle">Unlimited packs<input type="checkbox" id="setUnl" ${S.settings.unlimited ? 'checked' : ''}></label>
    <label class="toggle">Arena<select class="select" id="setArena">${['random', ...CINE.arenas()].map((k) => `<option value="${k}"${(S.settings.arenaDev || 'random') === k ? ' selected' : ''}>${k[0].toUpperCase() + k.slice(1)}</option>`).join('')}</select></label>
    <div class="row"><button class="btn sm" data-dev="shards">+10,000 欠片</button><button class="btn sm" data-dev="caps">Reset today’s paid wins</button><button class="btn sm" data-dev="tower">Tower: clear all floors</button><button class="btn sm" data-dev="tower0">Tower: reset</button></div>
    <div class="row"><button class="btn sm" data-dev="tours">Replay tutorials</button><button class="btn sm" data-dev="season">End season now (test)</button><button class="btn sm" data-dev="boot">Preview loading screen</button></div>
    <div class="row"><span class="muted small">${Object.keys(ROVR).length} rating edits saved online.</span><button class="btn sm" data-dev="export">Copy rating edits</button></div>${fbBanListHTML()}</section>`;
}
function wireDevPanel() {
  if (!isDev()) return;
  wireBanList();
  $('#setArena')?.addEventListener('change', (e) => { S.settings.arenaDev = e.target.value; persist(); });
  $('#setUnl')?.addEventListener('change', (e) => { S.settings.unlimited = e.target.checked; persist(); tickShards(); });
  $$('[data-dev]').forEach((x) => (x.onclick = async () => {
    const k = x.dataset.dev;
    if (k === 'shards') { S.shards += 10000; tickShards(); }
    if (k === 'caps') { btS().day.paid = 0; drS().day.paid = 0; arc().earned = 0; }
    if (k === 'tower') towerS().best = TOWER_N;
    if (k === 'tower0') towerS().best = 0;
    if (k === 'boot') { persist(); location.href = location.pathname + '?boothold=1' + location.hash; return; }
    if (k === 'tours') S.tours = {};
    if (k === 'season') { S.season = { k: '2000-01', played: { draft: 1, battle: 1 } }; seasonCheck(); }
    if (k === 'export') { try { await navigator.clipboard.writeText(JSON.stringify(ROVR)); toast('Copied. Paste it to Claude to bake into ratings.js.'); } catch { toast('Couldn’t copy', true); } return; }
    persist(); toast('Done'); refresh();
  }));
}
