/* SHŌKAN · Draft Battle. Plain scripts sharing one scope: load order is set in index.html. */
'use strict';
// ---------- Draft Battle: roll a character, place it in an empty category, highest total wins ----------
const RT = window.SHOKAN_RATINGS || {};
const CATS = [
  { k: 'str', name: 'Strength', icon: '💪', desc: 'Raw power and destruction' },
  { k: 'spd', name: 'Speed', icon: '⚡', desc: 'Movement and reactions' },
  { k: 'abi', name: 'Ability', icon: '✦', desc: 'Powers, techniques, hax' },
  { k: 'biq', name: 'Battle IQ', icon: '⚔', desc: 'Instinct and tactics in a fight' },
  { k: 'int', name: 'Intelligence', icon: '🧠', desc: 'Smarts outside a fight' },
  { k: 'dur', name: 'Durability', icon: '🛡', desc: 'Toughness and healing' },
];
const BOTS = [{ name: 'Easy', pay: 40, noise: 26 }, { name: 'Normal', pay: 80, noise: 12 }, { name: 'Hard', pay: 150, noise: 4 }, { name: 'Par', noise: 0 }];
const DR_RANK = 1200, DR_FRIEND_PAY = 100, DR_PAID = 5, DR_K = 32;
// unrated characters: estimated from their series' rated characters (side characters a bit weaker), else from genres
const SER_AVG = new Map();
for (const id in RT) { const c = BY_ID.get(+id); if (!c || c.s < 0) continue; const a = SER_AVG.get(c.s) || { n: 0, v: [0, 0, 0, 0, 0, 0] }; a.n++; RT[id].forEach((x, i) => (a.v[i] += x)); SER_AVG.set(c.s, a); }
const G_FIGHT = gbit(['Action', 'Adventure', 'Fantasy', 'Supernatural', 'Mecha', 'Sci-Fi', 'Mahou Shoujo']), G_SPORT = gbit(['Sports']), G_MIND = gbit(['Mystery', 'Psychological', 'Thriller']);
const RCACHE = new Map();
function rateOf(c) {
  let o = RCACHE.get(c.id); if (o) return o;
  if (RT[c.id]) o = { v: RT[c.id], est: false };
  else {
    const r = seeded('rate' + c.id), g = c.s >= 0 ? SERIES[c.s].g : 0, a = SER_AVG.get(c.s);
    let base;
    if (a) base = a.v.map((x, i) => (x / a.n) * (i === 4 ? 0.95 : 0.72));
    else if (g & G_FIGHT) base = [42, 48, 48, 48, 50, 42];
    else if (g & G_SPORT) base = [24, 48, 20, 52, 45, 26];
    else base = [12, 18, 10, 18, 50, 14];
    if (!a && g & G_MIND) { base[3] += 12; base[4] += 14; }
    o = { v: base.map((x, i) => Math.round(Math.min(94, Math.max(3, x + (r() - 0.5) * 26 + (i === 4 ? 0 : c.t * 1.2))))), est: true };
  }
  RCACHE.set(c.id, o); return o;
}
const DR_POOL = CHARS.filter((c) => c.rank <= DR_RANK || RT[c.id]);
const DR_W = DR_POOL.map((c) => (RT[c.id] ? 2 : 1)), DR_WT = DR_W.reduce((a, b) => a + b, 0);
const DR_MEAN = CATS.map((_, i) => DR_POOL.reduce((a, c) => a + rateOf(c).v[i], 0) / DR_POOL.length);
// 7 different characters: 6 placements plus the one reroll. Seeded drafts give everyone the same rolls.
function drSeq(rng = Math.random) {
  const out = [], used = new Set();
  while (out.length < 7) { let r = rng() * DR_WT, i = 0; for (; i < DR_POOL.length - 1; i++) { r -= DR_W[i]; if (r < 0) break; } if (!used.has(i)) { used.add(i); out.push(DR_POOL[i]); } }
  return out;
}
const drBonus = (c) => lvlOf(own(c)); // +1 per ★ level of your copy (0 if you don't own it)
const drVal = (id, i, bonus) => { const c = BY_ID.get(id); return c ? rateOf(c).v[i] + Math.max(0, Math.min(5, bonus?.[i] || 0)) : 0; };
const drScore = (picks, bonus) => (picks || []).reduce((a, id, i) => a + drVal(id, i, bonus), 0);
function botDraft(lv, seq) {
  const slots = Array(6).fill(null), order = [], N = BOTS[lv].noise; let idx = 0, rr = false;
  while (slots.includes(null)) {
    const v = rateOf(seq[idx]).v, open = CATS.map((_, i) => i).filter((i) => slots[i] === null);
    const sc = open.map((i) => ({ i, rel: v[i] - DR_MEAN[i], s: v[i] - DR_MEAN[i] + (Math.random() - 0.5) * N * 2 })).sort((a, b) => b.s - a.s);
    if (!rr && lv > 0 && open.length > 1 && sc[0].rel < (lv >= 2 ? -4 : -14)) { rr = true; idx++; continue; }
    const pickI = lv === 0 && Math.random() < 0.35 ? open[(Math.random() * open.length) | 0] : sc[0].i;
    slots[pickI] = seq[idx++].id; order.push(pickI);
  }
  slots.order = order; return slots;
}
function drS() {
  S.draft ||= { elo: 1000, w: 0, l: 0, d: 0, bw: [0, 0, 0], best: 0, games: 0, daily: {}, dailyN: 0, rated: {}, day: { k: '', paid: 0 }, sweep: 0 };
  const k = dayKey(); if (S.draft.day.k !== k) S.draft.day = { k, paid: 0 };
  return S.draft;
}
const draftPublic = () => { const d = drS(); return { elo: d.elo, w: d.w, l: d.l, dk: d.daily.k || '', ds: d.daily.k ? d.daily.score : 0 }; };
function drPayWin(amt) { const d = drS(); if (d.day.paid >= DR_PAID) return 0; d.day.paid++; S.shards += amt; persist(); tickShards(); return amt; }
MISSION_KINDS.push(Object.assign(() => ({ k: 'draft', goal: 2, text: 'Win 2 Draft Battles', reward: 150 }), { req: 'draft' }));
ACH.push(
  { id: 'dr1', name: 'First pick', desc: 'Win a Draft Battle', reward: 100, test: () => (S.draft?.bw || []).some(Boolean) || (S.draft?.w || 0) > 0 },
  { id: 'drHard', name: 'Bot breaker', desc: 'Beat the Hard bot in a Draft Battle', reward: 300, test: () => (S.draft?.bw?.[2] || 0) > 0 },
  { id: 'dr500', name: 'Dream team', desc: 'Score 500 or more in one draft', reward: 400, test: () => (S.draft?.best || 0) >= 500 },
  { id: 'drSweep', name: 'Clean sweep', desc: 'Win all six categories in one Draft Battle', reward: 500, test: () => (S.draft?.sweep || 0) > 0 },
  { id: 'drDaily7', name: 'Daily drafter', desc: 'Play 7 Daily Drafts', reward: 300, test: () => (S.draft?.dailyN || 0) >= 7 },
  { id: 'drFriend', name: 'Friendly fire', desc: 'Beat a friend in a Draft Battle', reward: 200, test: () => (S.draft?.w || 0) > 0 },
);
// after a battle: record the result. Returns 1 win, 0 draw, -1 loss.
function drRecord(my, opp, pA, pB, bA, bB) {
  const d = drS(), res = my > opp ? 1 : my < opp ? -1 : 0;
  d.games++; d.best = Math.max(d.best, my);
  if (res > 0 && CATS.every((_, i) => drVal(pA[i], i, bA) > drVal(pB[i], i, bB))) d.sweep++;
  if (res > 0) bumpMission('draft', () => 1);
  persist(); return res;
}

// ----- online battles with friends (async: each side drafts the same rolls on their own time) -----
var bat = { in: [], out: [] };
function drListen() {
  bat = { in: [], out: [] };
  const sort = (q) => q.docs.map((x) => ({ id: x.id, ...x.data() })).sort((a, b) => b.t - a.t).slice(0, 40);
  const onChange = () => { bat.in.concat(bat.out).forEach(drSettle); if (location.hash.split('?')[0] === '#/draft') refresh(); else if (/^#\/draft\/(answer|r)\//.test(location.hash) && $('#main .empty')) route(); setBadge('#/draft', bat.in.filter((b) => b.status === 'open').length); };
  unsub.push(db.collection('battles').where('to', '==', me.uid).onSnapshot((q) => { bat.in = sort(q); onChange(); }));
  unsub.push(db.collection('battles').where('from', '==', me.uid).onSnapshot((q) => { bat.out = sort(q); onChange(); }));
}
// both picks must come from the battle's own rolls, or that side scores 0
const drSides = (b) => {
  const seq = new Set(drSeq(seeded(b.seed)).map((c) => c.id)), ok = (x) => x && x.p?.length === 6 && x.p.every((id) => seq.has(id));
  const A = { name: b.fromName, uid: b.from, p: b.a?.p || [], b: b.a?.b || [] }, B = { name: b.toName, uid: b.to, p: b.b?.p || [], b: b.b?.b || [] };
  A.s = ok(b.a) ? drScore(A.p, A.b) : 0; B.s = ok(b.b) ? drScore(B.p, B.b) : 0;
  return b.from === me.uid ? [A, B] : [B, A];
};
function drSettle(b) {
  const d = drS();
  if (b.status !== 'done' || d.rated[b.id]) return;
  const [mine, theirs] = drSides(b), f = friends.find((x) => x.uid === theirs.uid), oe = f?.draft?.elo || 1000;
  seasonPlayed('draft');
  const res = drRecord(mine.s, theirs.s, mine.p, theirs.p, mine.b, theirs.b), exp = 1 / (1 + 10 ** ((oe - d.elo) / 400));
  d.elo = Math.max(100, Math.round(d.elo + DR_K * ((res + 1) / 2 - exp)));
  if (res > 0) d.w++; else if (res < 0) d.l++; else d.d++;
  d.rated[b.id] = 1;
  const pay = res > 0 ? drPayWin(DR_FRIEND_PAY) : 0;
  if (b.from === me.uid) toast(`⚔ ${theirs.name} answered your draft: ${res > 0 ? 'you won' : res < 0 ? 'you lost' : 'a draw'} ${mine.s}–${theirs.s}${pay ? ` (+${pay} 欠片)` : ''}`);
  persist(); checkAch(); syncUp();
}

// ----- the draft screen -----
function drPlay(o) {
  arcStop();
  const slots = Array(6).fill(null), opp = o.opp || { name: 'Opponent', mode: 'later' }; let idx = 0, rr = false, busy = false, flipAt = -1;
  const done = () => slots.every(Boolean), placedN = () => slots.filter(Boolean).length;
  // the opponent's board: picks appear once both sides have made that pick (face-down when they'd give the rolls away)
  const oppSlot = (i, n) => {
    const cat = CATS[i], j = opp.order ? opp.order.indexOf(i) : -1, shown = opp.mode === 'done' || (j >= 0 && j < n), c = shown && BY_ID.get(opp.slots[i]);
    const inner = !shown ? `<span class="dt-empty">${opp.mode === 'later' ? '?' : '·'}</span>`
      : opp.mode === 'live' ? `<span class="dt-card${j === n - 1 && flipAt === n ? ' flip' : ''}">${cardHTML(c, { tag: 'div' })}</span><small class="dt-nm">${esc(c.name)}</small>`
      : `<span class="dt-card${j === n - 1 && flipAt === n ? ' flip' : ''}">${backHTML()}</span><small class="dt-nm">Hidden</small>`;
    return `<div class="dt-slot${shown ? ' full' : ''}"><span class="dt-cat">${cat.icon} ${cat.name}</span>${inner}</div>`;
  };
  const oppNote = { live: '', hidden: 'Their picks stay face-down until the reveal.', done: 'Already drafted. Their team stays face-down until the reveal.', later: 'They draft these same rolls after you.' }[opp.mode];
  const draw = (fresh) => {
    const c = o.seq[idx], n = placedN(), b = o.bonus && c ? drBonus(c) : 0;
    main().innerHTML = `<div class="dr-arena">${arenaBG()}<div class="dr-in">
      <div class="arc-head"><a class="btn sm" href="#/draft">← Draft</a><h1>${o.title}</h1><span class="arc-score">Pick ${Math.min(n + 1, 6)} / 6</span></div>
      <p class="sub">${o.sub}</p>
      <div class="dr-field">
        <section class="dr-team you"><h3 class="dt-head"><span>${avHTML(look(), signedIn() ? prof.name : 'You')}</span><b>${esc(signedIn() ? prof.name : 'You')}</b><i>${n}/6</i></h3>
          <div class="dt-grid">${CATS.map((cat, i) => { const p = slots[i] && BY_ID.get(slots[i]);
            return `<button class="dt-slot mine${p ? ' full' : ''}" data-cat="${i}"${p || done() ? ' disabled' : ''}><span class="dt-cat">${cat.icon} ${cat.name}</span>${p ? `<span class="dt-card">${cardHTML(p, { tag: 'div' })}</span><small class="dt-nm">${esc(p.name)}</small>` : `<span class="dt-empty">${i + 1}</span><small class="dt-nm">${cat.desc}</small>`}</button>`; }).join('')}</div></section>
        <div class="dr-center">${done() ? '<div class="dr-ready"><b>Teams locked in</b><span class="muted">Revealing…</span></div>' : `<div class="dr-cardwrap${fresh ? ' fresh' : ''}" style="--tc:${TIER_HEX[c.t]}">${cardHTML(c, { tag: 'div' })}</div>
          <div class="dr-who"><b>${esc(c.name)}</b><span class="muted small">${esc(seriesName(seriesOf(c)))}</span>${b ? `<span class="tag setp">★ Your copy: +${b}</span>` : ''}
          <button class="btn cyan sm" id="drRe"${rr ? ' disabled' : ''}>↻ Reroll <small>${rr ? 'used' : '1 left'}</small></button></div>`}</div>
        <section class="dr-team opp"><h3 class="dt-head"><span>${opp.bot ? '<span class="av">🤖</span>' : avHTML(opp.look, opp.name)}</span><b>${esc(opp.name)}</b><i>${opp.mode === 'later' ? 'later' : opp.mode === 'done' ? 'ready' : `${Math.min(n, 6)}/6`}</i></h3>
          <div class="dt-grid">${CATS.map((_, i) => oppSlot(i, n)).join('')}</div>${oppNote ? `<p class="dt-note">${oppNote}</p>` : ''}</section>
      </div>
      <p class="muted small dr-keys">Ratings stay hidden until the reveal. Keys: 1–6 to place, R to reroll.</p></div></div>`;
    $$('.dt-slot.mine:not([disabled])').forEach((el) => (el.onclick = () => place(+el.dataset.cat)));
    const re = $('#drRe'); if (re) re.onclick = reroll;
  };
  const place = async (i) => {
    if (busy || slots[i] || done()) return; busy = true;
    slots[i] = o.seq[idx].id; idx++; flipAt = placedN(); sfx.flip(); draw(false);
    $(`.dt-slot.mine[data-cat="${i}"]`)?.classList.add('just');
    if (done()) { await wait(900); arcStop(); o.onDone(slots.slice(), o.bonus ? slots.map((id) => drBonus(BY_ID.get(id))) : []); return; }
    await wait(420); flipAt = -1; draw(true); sfx.whoosh(); busy = false;
    if (innerWidth < 900) $('.dr-center')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  const reroll = () => { if (busy || rr || done()) return; rr = true; idx++; sfx.whoosh(); draw(true); };
  const key = (e) => { if (e.target.closest('input, textarea')) return; if (/^[1-6]$/.test(e.key)) place(+e.key - 1); else if (e.key === 'r' || e.key === 'R') reroll(); };
  addEventListener('keydown', key); arcCleanup = () => removeEventListener('keydown', key);
  draw(true); sfx.whoosh();
}
// the arena: neon showdown stage behind the draft and the reveal
const arenaBG = () => `<div class="ar-bg" aria-hidden="true"><div class="ar-sky"></div><div class="ar-sign">対決</div><div class="ar-crowd"></div><div class="ar-spot l"></div><div class="ar-spot r"></div><div class="ar-floor"></div><div class="ar-dust"></div></div>`;

// ----- the reveal: category by category -----
async function drReveal(A, B, o) {
  let fast = reduce();
  const side = (X, i, cls) => { const c = BY_ID.get(X.p[i]); if (!c) return `<div class="dr-side ${cls}"></div>`; const r = rateOf(c), bn = Math.max(0, Math.min(5, X.b?.[i] || 0));
    return `<div class="dr-side ${cls}"><div class="dr-flip"><div class="dr-back">${backHTML()}</div><div class="dr-front">${cardHTML(c, { tag: 'div' })}</div></div><div class="dr-val"><b data-v="${r.v[i] + bn}">0</b><small>${esc(c.name)}</small><small class="muted">${r.est ? '≈ estimated' : 'rated'}${bn ? ` · ★+${bn}` : ''}</small></div></div>`; };
  main().innerHTML = `<div class="dr-arena">${arenaBG()}<div class="dr-in"><div class="arc-head"><a class="btn sm" href="#/draft">← Draft</a><h1>${o.title}</h1><button class="btn sm" id="drSkip">Skip ⏭</button></div>
    <div class="dr-vs section"><div class="dv-side">${avHTML(A.look, A.name)}<b>${esc(A.name)}</b><span class="dv-tot" id="dvA">0</span></div><span class="dv-x">VS</span><div class="dv-side r"><span class="dv-tot" id="dvB">0</span><b>${esc(B.name)}</b>${avHTML(B.look, B.name)}</div></div>
    <div class="dr-rows">${CATS.map((cat, i) => `<div class="dr-row" data-i="${i}">${side(A, i, 'a')}<div class="dr-cat"><span>${cat.icon}</span><b>${cat.name}</b></div>${side(B, i, 'b')}</div>`).join('')}</div><div id="drEnd"></div></div></div>`;
  $('#drSkip').onclick = () => { fast = true; };
  // the result is settled (and paid) before the show, so leaving mid-reveal changes nothing
  const fin = [drScore(A.p, A.b), drScore(B.p, B.b)], res = fin[0] > fin[1] ? 1 : fin[0] < fin[1] ? -1 : 0, endHTML = o.end ? o.end(res, fin) : '';
  const tot = [0, 0], here = main().firstElementChild;
  for (let i = 0; i < 6; i++) {
    if (!here.isConnected) return;
    const row = $(`.dr-row[data-i="${i}"]`), [va, vb] = $$('.dr-val b', row).map((b) => +b.dataset.v);
    if (!fast) await wait(i ? 650 : 400);
    if (!here.isConnected) return;
    row.classList.add('on'); if (!fast) sfx.flip();
    const steps = fast ? 1 : 14;
    for (let s = 1; s <= steps; s++) { $$('.dr-val b', row).forEach((b) => (b.textContent = Math.round((+b.dataset.v * s) / steps))); if (!fast) await wait(28); }
    if (!here.isConnected) return;
    tot[0] += va; tot[1] += vb; $('#dvA').textContent = tot[0]; $('#dvB').textContent = tot[1];
    row.classList.add(va > vb ? 'wa' : va < vb ? 'wb' : 'tie');
    if (!fast && va !== vb) sfx.tap();
  }
  if (!here.isConnected) return;
  $('.dr-vs').classList.add(res > 0 ? 'wa' : res < 0 ? 'wb' : 'tie');
  if (res > 0) sfx.setDone(); else sfx.done();
  $('#drEnd').innerHTML = `<div class="arc-result"><h2 class="dr-verdict ${res > 0 ? 'w' : res < 0 ? 'l' : ''}">${res > 0 ? 'Victory' : res < 0 ? 'Defeat' : 'Draw'}</h2><p class="muted">${tot[0]} – ${tot[1]}</p>${endHTML}
    <div class="row" style="justify-content:center">${o.again ? `<a class="btn neon" href="${o.again[0]}" data-again>${o.again[1]}</a>` : ''}<a class="btn" href="#/draft">Back to Draft</a></div></div>`;
  $('[data-again]')?.addEventListener('click', (e) => { if (location.hash === o.again[0]) { e.preventDefault(); route(); } });
  checkAch();
}

// ----- pages -----
const youSide = (p, b) => ({ name: signedIn() ? prof.name : 'You', look: look(), p, b });
function drBot(lv) {
  lv = Math.max(0, Math.min(2, lv | 0));
  const bt = BOTS[lv], botP = botDraft(lv, drSeq());
  drPlay({ title: `vs ${bt.name} Bot`, sub: `Your own collection helps: every ★ level on a card you own adds 1. A win pays ${bt.pay} 欠片 (${DR_PAID} paid wins a day).`, seq: drSeq(), bonus: true, opp: { name: `${bt.name} Bot`, bot: true, slots: botP, order: botP.order, mode: 'live' },
    onDone: (p, b) => drReveal(youSide(p, b), { name: `${bt.name} Bot`, p: botP, b: [] }, { title: `vs ${bt.name} Bot`, again: [`#/draft/bot/${lv}`, 'Play again'],
      end: (res, t) => { const d = drS(); drRecord(t[0], t[1], p, botP, b, []); if (res > 0) d.bw[lv]++; const pay = res > 0 ? drPayWin(bt.pay) : 0; persist(); checkAch();
        return res > 0 ? (pay ? `<div class="arc-pay">+${fmt(pay)} 欠片</div>` : `<p class="muted small">You’ve used today’s ${DR_PAID} paid wins. Wins pay again tomorrow.</p>`) : ''; } }) });
}
function drDaily() {
  const d = drS(), k = dayKey(), seq = drSeq(seeded('draft' + k)), par = botDraft(3, seq);
  const show = () => drReveal(youSide(d.daily.picks, []), { name: 'Par', p: par, b: [] }, { title: 'Daily Draft', end: () => `<p class="muted small">Par is what a perfect-knowledge drafter scores with today’s rolls. New rolls tomorrow.</p>${dailyBoard()}` });
  if (d.daily.k === k) return show();
  drPlay({ title: 'Daily Draft', sub: 'Everyone gets the same rolls today, and owned cards give no bonus. One try: beat Par and your friends.', seq, bonus: false, opp: { name: 'Par', bot: true, slots: par, order: par.order, mode: 'hidden' },
    onDone: (p) => {
      const score = drScore(p), parS = drScore(par), pay = Math.min(150, Math.round(score / 4)) + (score > parS ? 50 : 0);
      d.daily = { k, picks: p, score }; d.dailyN++; d.best = Math.max(d.best, score); d.games++; S.shards += pay; persist(); tickShards(); if (signedIn()) syncUp();
      toast(`Daily Draft: ${score} (+${pay} 欠片)`); show();
    } });
}
function dailyBoard() {
  const d = drS(), k = dayKey(), rows = [];
  if (d.daily.k === k) rows.push({ name: signedIn() ? prof.name : 'You', look: look(), s: d.daily.score, me: true });
  for (const f of friends) if (f.draft?.dk === k) rows.push({ name: f.name, look: f.look, s: f.draft.ds });
  if (rows.length < 2 && !signedIn()) return '';
  rows.sort((a, b) => b.s - a.s);
  return `<div class="board dr-board-today">${rows.map((u, i) => `<div class="brow${u.me ? ' me' : ''}"><span class="bpos">${i + 1}</span>${avHTML(u.look, u.name)}<b>${esc(u.name)}</b><span class="bval">${u.s}</span></div>`).join('')}${rows.length < 2 ? '<p class="muted small">None of your friends have played today’s draft yet.</p>' : ''}</div>`;
}
function drChallenge(uid) {
  const f = friends.find((x) => x.uid === uid);
  if (!signedIn() || !f) { location.hash = '#/draft'; return; }
  const seed = Math.random().toString(36).slice(2, 12);
  drPlay({ title: `vs ${esc(f.name)}`, sub: `${esc(f.name)} drafts the same rolls later without seeing your team. Owned cards add their ★ level.`, seq: drSeq(seeded(seed)), bonus: true, opp: { name: f.name, look: f.look, mode: 'later' },
    onDone: async (p, b) => {
      main().innerHTML = '<p class="muted">Sending your draft…</p>';
      try {
        await db.collection('battles').add({ from: me.uid, to: uid, fromName: prof.name, toName: f.name, seed, a: { p, b, s: drScore(p, b) }, status: 'open', t: Date.now() });
        sfx.done();
        main().innerHTML = `<div class="arc-result"><h2>Draft sent ⚔</h2><p class="muted">Your team scores <b>${drScore(p, b)}</b>. You’ll see the reveal when ${esc(f.name)} answers.</p>
          <div class="dr-mini-team">${p.map((id, i) => `<div><span class="muted small">${CATS[i].icon} ${CATS[i].name}</span>${mini({ id, f: 'n' })}</div>`).join('')}</div><a class="btn" href="#/draft">Back to Draft</a></div>`;
      } catch (e) { toast('Couldn’t send the challenge: ' + e.message, true); location.hash = '#/draft'; }
    } });
}
function drAnswer(id) {
  const b = bat.in.find((x) => x.id === id);
  if (!b) { main().innerHTML = '<div class="empty">That challenge isn’t here. <a href="#/draft">Back</a></div>'; return; }
  if (b.status !== 'open') return drResult(id);
  drPlay({ title: `vs ${esc(b.fromName)}`, sub: `${esc(b.fromName)} already drafted these rolls. Owned cards add their ★ level.`, seq: drSeq(seeded(b.seed)), bonus: true, opp: { name: b.fromName, look: friends.find((x) => x.uid === b.from)?.look, slots: b.a?.p || [], mode: 'done' },
    onDone: async (p, bn) => {
      try { await db.doc(`battles/${id}`).update({ b: { p, b: bn, s: drScore(p, bn) }, status: 'done', doneT: Date.now() }); }
      catch (e) { toast('Couldn’t send your draft: ' + e.message, true); return; }
      b.b = { p, b: bn }; b.status = 'done'; drSettle(b); drResult(id);
    } });
}
function drResult(id) {
  const b = bat.in.concat(bat.out).find((x) => x.id === id);
  if (!b) { main().innerHTML = '<div class="empty">Battle not found. <a href="#/draft">Back</a></div>'; return; }
  if (b.status !== 'done') { main().innerHTML = `<div class="arc-result"><h2>Waiting for ${esc(b.toName)}</h2><p class="muted">Your team scores ${drScore(b.a.p, b.a.b)}.</p><a class="btn" href="#/draft">Back to Draft</a></div>`; return; }
  const [mine, theirs] = drSides(b), f = friends.find((x) => x.uid === theirs.uid);
  if (b.from === me.uid && !b.aSeen) db.doc(`battles/${id}`).update({ aSeen: true }).catch(() => {});
  drReveal({ ...mine, look: look() }, { ...theirs, look: f?.look }, { title: `vs ${esc(theirs.name)}`, again: f ? [`#/draft/vs/${f.uid}`, 'Rematch'] : null,
    end: (res) => `<p class="muted small">Draft rating: <b>${drS().elo}</b></p>` });
}
function pageDraft(sub, arg) {
  if (sub === 'bot') return drBot(+arg);
  if (sub === 'daily') return drDaily();
  if (sub === 'vs') return drChallenge(arg);
  if (sub === 'answer') return drAnswer(arg);
  if (sub === 'r') return drResult(arg);
  const d = drS(), k = dayKey(), played = d.daily.k === k;
  const incoming = bat.in.filter((b) => b.status === 'open'), waiting = bat.out.filter((b) => b.status === 'open');
  const recent = bat.in.concat(bat.out).filter((b) => b.status === 'done').sort((a, b) => (b.doneT || b.t) - (a.doneT || a.t)).slice(0, 8);
  let friendsHTML;
  if (!cfgOK() || (!hosted && !EMU)) friendsHTML = '<p class="muted">Friend battles turn on once the site is online.</p>';
  else if (!signedIn()) friendsHTML = '<p class="muted">Sign in to challenge your friends.</p><a class="btn sm neon" href="#/friends">Sign in</a>';
  else {
    const res = (b) => { const [m, t] = drSides(b); return `<a class="dr-res ${m.s > t.s ? 'w' : m.s < t.s ? 'l' : ''}" href="#/draft/r/${b.id}"><b>${m.s > t.s ? 'W' : m.s < t.s ? 'L' : 'D'}</b><span>vs ${esc(t.name)}</span><span class="muted">${m.s}–${t.s}</span></a>`; };
    const ladder = [{ uid: me.uid, name: prof.name, look: look(), elo: d.elo, me: true }, ...friends.map((f) => ({ uid: f.uid, name: f.name, look: f.look, elo: f.draft?.elo || 1000 }))].sort((a, b) => b.elo - a.elo);
    friendsHTML = `${incoming.length ? `<div class="dr-list"><span class="muted small">Challenges for you</span>${incoming.map((b) => `<div class="dr-li"><b>${esc(b.fromName)}</b><span class="muted small">drafted ${dateStr(b.t)}</span><a class="btn sm neon" href="#/draft/answer/${b.id}">Play</a></div>`).join('')}</div>` : ''}
      <div class="dr-list"><span class="muted small">Challenge a friend</span>${friends.length ? friends.map((f) => { const w = waiting.find((b) => b.to === f.uid); return `<div class="dr-li">${avHTML(f.look, f.name)}<b>${esc(f.name)}</b><span class="muted small">${f.draft?.elo || 1000}</span>${w ? '<span class="muted small">waiting…</span>' : `<a class="btn sm" href="#/draft/vs/${f.uid}">Challenge</a>`}</div>`; }).join('') : '<p class="muted small">Add friends on the <a href="#/friends">Friends</a> tab first.</p>'}</div>
      ${recent.length ? `<div class="dr-list"><span class="muted small">Recent</span><div class="dr-recent">${recent.map(res).join('')}</div></div>` : ''}
      <div class="dr-list"><span class="muted small">Ladder (draft rating) · season ends in ${seasonLeft()}</span><div class="board">${ladder.map((u, i) => `<div class="brow${u.me ? ' me' : ''}"><span class="bpos">${i + 1}</span>${avHTML(u.look, u.name)}<b>${esc(u.name)}</b><span class="bval">${eloBadge(u.elo)} ${u.elo}</span></div>`).join('')}</div></div>`;
  }
  main().innerHTML = `<h1>Draft Battle</h1><p class="sub">Roll a character and put it in one of six empty categories. Repeat until all six are filled (you get one reroll). Then both teams are revealed category by category, and the highest total wins.</p>
    <div class="dr-cats section">${CATS.map((c) => `<span class="dr-catchip"><i>${c.icon}</i><b>${c.name}</b><small>${c.desc}</small></span>`).join('')}</div>
    <div class="section stats"><div class="stat"><b>${d.bw.reduce((a, b) => a + b, 0)}</b><span>Wins vs bots</span></div><div class="stat"><b>${d.w}–${d.l}</b><span>Record vs friends</span></div><div class="stat"><b>${d.elo}</b><span>Draft rating</span></div><div class="stat"><b>${d.best}</b><span>Best score</span></div><div class="stat"><b>${d.day.paid} / ${DR_PAID}</b><span>Paid wins today</span></div></div>
    <div class="dr-modes section">
      <section class="panel dr-mode"><h2>🤖 vs Bot</h2><p class="muted small">The bot drafts its own rolls. Owned cards add 1 per ★ level.</p><div class="dr-bots">${BOTS.slice(0, 3).map((b, i) => `<a class="btn${i === 1 ? ' neon' : ''}" href="#/draft/bot/${i}">${b.name}<small>win +${b.pay}</small></a>`).join('')}</div></section>
      <section class="panel dr-mode"><h2>📅 Daily Draft</h2><p class="muted small">Same rolls for everyone today, no owned-card bonus. One try, paid by score (+50 for beating Par).</p>
        ${played ? `<div class="dr-daily-done"><b>${d.daily.score}</b><span class="muted small">Your score today</span><a class="btn sm" href="#/draft/daily">See reveal</a></div>${dailyBoard()}` : '<a class="btn neon" href="#/draft/daily">Play today’s draft</a>'}</section>
      <section class="panel dr-mode"><h2>⚔ vs Friends</h2><p class="muted small">You draft first; your friend drafts the same rolls later. Wins pay ${DR_FRIEND_PAY} 欠片 and move your draft rating.</p>${friendsHTML}</section>
    </div>
    <details class="section panel dr-how"><summary>How ratings work</summary><p class="muted small">The ${fmt(Object.keys(RT).length)} most popular characters are hand-rated from 1 to 100 in each category, on one scale across every anime. Everyone else gets an estimate from the rated characters in their series (or their genres), marked ≈ in the reveal. Rolls come from the top ${fmt(DR_RANK)} characters, and hand-rated characters come up twice as often.</p></details>`;
  refresh = () => pageDraft();
}
