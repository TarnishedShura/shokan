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
  { k: 'hrt', name: 'Heart', icon: '💗', desc: 'Charisma, bonds, plot armor' },
  { k: 'bum', name: 'Bum', icon: '🗑', desc: 'Weaker scores more' },
];
// v1 drafts (before v20) had the first six categories and the old roll odds; old battles keep replaying with those
const DR_VER = 2, drN = (v) => (v >= 2 ? 8 : 6);
const CAT_COL = ['#ff6a5a', '#ffe14d', '#c58bff', '#8fd6ff', '#5ad1ff', '#ff9a5a', '#ff8fc8', '#b8b39a'];
const BOTS = [{ name: 'Easy', pay: 40, noise: 26 }, { name: 'Normal', pay: 80, noise: 12 }, { name: 'Hard', pay: 150, noise: 4 }, { name: 'Par', noise: 0 }];
const DR_RANK = 1200, DR_FRIEND_PAY = 100, DR_PAID = 5, DR_K = 32;
// unrated characters: estimated from their series' rated characters (side characters a bit weaker), else from genres
const SER_AVG = new Map();
for (const id in RT) { const c = BY_ID.get(+id); if (!c || c.s < 0 || RT[id].length < 7) continue; const a = SER_AVG.get(c.s) || { n: 0, v: [0, 0, 0, 0, 0, 0, 0] }; a.n++; RT[id].slice(0, 7).forEach((x, i) => (a.v[i] += x)); SER_AVG.set(c.s, a); }
// Bum: the weaker in a fight, the more it scores (Intelligence and Heart don't count)
const bumOf = (v) => Math.max(1, Math.min(99, Math.round(100 - (v[0] + v[1] + v[2] + v[3] + v[5]) / 5)));
const G_HEART = gbit(['Romance', 'Slice of Life', 'Drama', 'Music']);
const G_FIGHT = gbit(['Action', 'Adventure', 'Fantasy', 'Supernatural', 'Mecha', 'Sci-Fi', 'Mahou Shoujo']), G_SPORT = gbit(['Sports']), G_MIND = gbit(['Mystery', 'Psychological', 'Thriller']);
const RCACHE = new Map();
function rateOf(c) {
  let o = RCACHE.get(c.id); if (o) return o;
  const h = RT[c.id];
  if (h) { const v = h.slice(0, 7); if (v.length < 7) v.push(heartEst(c, v)); v.push(bumOf(v)); o = { v, est: false }; }
  else {
    const r = seeded('rate' + c.id), g = c.s >= 0 ? SERIES[c.s].g : 0, a = SER_AVG.get(c.s);
    let base;
    if (a) base = a.v.map((x, i) => (x / a.n) * (i === 4 ? 0.95 : 0.72));
    else if (g & G_FIGHT) base = [42, 48, 48, 48, 50, 42];
    else if (g & G_SPORT) base = [24, 48, 20, 52, 45, 26];
    else base = [12, 18, 10, 18, 50, 14];
    if (!a && g & G_MIND) { base[3] += 12; base[4] += 14; }
    const v = base.slice(0, 6).map((x, i) => Math.round(Math.min(94, Math.max(3, x + (r() - 0.5) * 26 + (i === 4 ? 0 : c.t * 1.2)))));
    v.push(heartEst(c, v, a, r)); v.push(bumOf(v));
    o = { v, est: true };
  }
  RCACHE.set(c.id, o); return o;
}
// Heart for characters without a hand rating: from their series, else their genres, nudged by popularity
function heartEst(c, v, a, r = seeded('hrt' + c.id)) {
  const g = c.s >= 0 ? SERIES[c.s].g : 0;
  const base = a && a.v[6] ? (a.v[6] / a.n) * 0.85 : g & G_HEART ? 55 : g & G_FIGHT ? 45 : 40;
  return Math.round(Math.min(92, Math.max(5, base + (r() - 0.5) * 24 + Math.max(0, 12 - c.rank / 100))));
}
const DR_POOL = CHARS.filter((c) => c.rank <= DR_RANK || RT[c.id]);
// fighters: anyone who can hold their own in a fight. v2 odds make about 3 in 4 rolls fighters.
const isFighter = (c) => { const v = rateOf(c).v; return (v[0] + v[1] + v[2] + v[3] + v[5]) / 5 >= 38; };
const DR_W1 = DR_POOL.map((c) => (RT[c.id] ? 2 : 1));
const DR_W2 = (() => { const f = DR_POOL.map(isFighter); let F = 0, N = 0; DR_W1.forEach((w, i) => (f[i] ? (F += w) : (N += w))); const k = N ? Math.min(1, F / (3 * N)) : 1; return DR_W1.map((w, i) => (f[i] ? w : w * k)); })();
const DR_WT1 = DR_W1.reduce((a, b) => a + b, 0), DR_WT2 = DR_W2.reduce((a, b) => a + b, 0);
const DR_MEAN = CATS.map((_, i) => DR_POOL.reduce((a, c) => a + rateOf(c).v[i], 0) / DR_POOL.length);
// one roll per category plus the one reroll. Seeded drafts give everyone the same rolls.
function drSeq(rng = Math.random, ver = DR_VER) {
  const out = [], used = new Set(), W = ver >= 2 ? DR_W2 : DR_W1, WT = ver >= 2 ? DR_WT2 : DR_WT1, n = drN(ver) + 1;
  while (out.length < n) { let r = rng() * WT, i = 0; for (; i < DR_POOL.length - 1; i++) { r -= W[i]; if (r < 0) break; } if (!used.has(i)) { used.add(i); out.push(DR_POOL[i]); } }
  return out;
}
const drBonus = (c) => lvlOf(own(c)); // +1 per ★ level of your copy (0 if you don't own it)
const drVal = (id, i, bonus) => { const c = BY_ID.get(id); return c ? rateOf(c).v[i] + Math.max(0, Math.min(5, bonus?.[i] || 0)) : 0; };
const drScore = (picks, bonus) => (picks || []).reduce((a, id, i) => a + drVal(id, i, bonus), 0);
const drAfter = (ms) => new Promise((r) => setTimeout(r, ms));
const drFail = (e) => { console.error(e); if (typeof ptErr === 'function') ptErr('Draft: ' + (e?.message || e), e?.stack); };
function botDraft(lv, seq, n = drN(DR_VER)) {
  const slots = Array(n).fill(null), order = [], N = BOTS[lv].noise; let idx = 0, rr = false;
  while (slots.includes(null)) {
    const v = rateOf(seq[idx]).v, open = slots.map((_, i) => i).filter((i) => slots[i] === null);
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
  { id: 'dr500', name: 'Dream team', desc: 'Score 650 or more in one draft', reward: 400, test: () => (S.draft?.best || 0) >= 650 },
  { id: 'drSweep', name: 'Clean sweep', desc: 'Win every category in one Draft Battle', reward: 500, test: () => (S.draft?.sweep || 0) > 0 },
  { id: 'drDaily7', name: 'Daily drafter', desc: 'Play 7 Daily Drafts', reward: 300, test: () => (S.draft?.dailyN || 0) >= 7 },
  { id: 'drFriend', name: 'Friendly fire', desc: 'Beat a friend in a Draft Battle', reward: 200, test: () => (S.draft?.w || 0) > 0 },
);
// after a battle: record the result. Returns 1 win, 0 draw, -1 loss.
function drRecord(my, opp, pA, pB, bA, bB) {
  const d = drS(), res = my > opp ? 1 : my < opp ? -1 : 0;
  d.games++; d.best = Math.max(d.best, my);
  if (res > 0 && pA.every((_, i) => drVal(pA[i], i, bA) > drVal(pB[i], i, bB))) d.sweep++;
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
  const v = b.v || 1, seq = new Set(drSeq(seeded(b.seed), v).map((c) => c.id)), ok = (x) => x && x.p?.length === drN(v) && x.p.every((id) => seq.has(id));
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

// ----- cinematics: who gets a full splash, and in what style (hand-picked by vibe, not rarity) -----
// [style, extra]: aura takes [r,g,b] and a kanji; everyone else gets the quick reveal
const FEAT = (() => {
  const m = {}, set = (style, ids, ex) => ids.forEach((id) => (m[id] = { style, ...ex }));
  set('fire', [129133, 68, 5187, 2072, 130848, 120462, 126378, 2075, 90202, 124522, 88892, 497]);
  set('fire', [133701], { kanji: '伏魔御廚子' });
  set('bolt', [27, 129131, 13, 85, 13701, 2535, 162722, 908, 124449, 132494, 1, 147, 63351]);
  set('tech', [124142, 80, 71, 417, 2007, 34470, 82523, 82525, 13917, 121700, 151486, 89201, 1742, 210, 1086, 123212, 138101, 46496, 2780, 89198, 719, 120649]);
  set('aura', [306, 307], { kanji: '八門遁甲' });
  set('aura', [246, 2093, 73935, 89224], { col: [255, 200, 60], kanji: '限界突破' });
  set('aura', [913, 123962, 176754, 2257], { col: [70, 150, 255], kanji: '覚醒' });
  set('aura', [127691], { col: [160, 90, 255], kanji: '無量空処' });
  set('aura', [89616, 53901, 23277], { col: [160, 90, 255], kanji: '覚醒' });
  set('aura', [909, 422, 72921, 601, 4004], { col: [255, 50, 60], kanji: '狂戦士' });
  set('aura', [40, 17, 89028, 126071, 127212, 123285, 130102, 4003, 10529, 162, 672, 62, 727, 14489, 45627, 40881], { kanji: '覚醒' });
  set('love', [207, 37832, 2030, 69411, 121725, 88575, 172759, 136072, 124381, 138102, 127518, 2671, 90169, 184311, 7373, 1555]);
  set('gag', [257562, 138100, 121103, 87511, 89362, 89361, 89334, 183, 3568, 2169, 50057, 19565, 89363, 137079, 291639, 90112, 123182, 65865, 266041]);
  m[89616].kanji = '???%'; m[23277].kanji = '王'; m[53901].kanji = '輪廻眼';
  return m;
})();
// the arena for a match: random, or the dev's pick
const drArena = () => { const f = isDev() && S.settings.arenaDev; return f && f !== 'random' ? CINE.arena(f) : CINE.pickArena(); };
const cineMode = () => (reduce() ? 'off' : S.settings.cine || 'full');
const boardStyle = () => S.settings.board || 'socket';
const cineChar = (c, who) => ({ n: c.name, a: seriesName(seriesOf(c)), img: c.img, tier: TIERS[c.t].name.toUpperCase(), tc: TIER_HEX[c.t], who, ...(FEAT[c.id] || {}) });
// the picture each player enters with: their avatar, else their best card. Bots have mascots.
const BOT_FACE = [87511, 89334, 23277, 71];
function faceOf(x) {
  if (x.bot != null) return BY_ID.get(BOT_FACE[x.bot] || 71)?.img;
  const a = x.look?.avatar && BY_ID.get(x.look.avatar); if (a) return a.img;
  if (x.me) { let best = null; for (const id in S.owned) { const c = BY_ID.get(+id); if (c && tot(S.owned[id]) && (!best || c.t > best.t || (c.t === best.t && c.rank < best.rank))) best = c; } if (best) return best.img; }
  return CHARS[Math.floor(seeded('face' + x.name)() * 60)].img;
}
// start each Draft's audio from a tap, so phones allow it
document.addEventListener('click', (e) => { if (e.target.closest?.('a[href^="#/draft/"], [data-again]')) CINE.audio.init(); }, true);

// ----- the draft screen -----
function drPlay(o) {
  arcStop();
  const N = o.n || drN(DR_VER), slots = Array(N).fill(null), opp = o.opp || { name: 'Opponent', mode: 'later' }, cats = CATS.slice(0, N);
  let idx = 0, rr = false, busy = true, flipAt = -1, live = true, splashes = 0, bumShown = false;
  const mode = cineMode(), here = location.hash, alive = () => live && location.hash === here;
  // the board lives inside the cinematic stage, except on portrait phones (too small to tap) and with cinematics off
  const onStage = mode !== 'off' && !matchMedia('(orientation: portrait) and (max-width: 700px)').matches;
  let BDc = null;
  const oppState = (i, n) => { const j = opp.order ? opp.order.indexOf(i) : -1, shown = opp.mode === 'done' || (j >= 0 && j < n);
    return !shown ? (opp.mode === 'later' ? '?' : null) : opp.mode === 'live' ? BY_ID.get(opp.slots[i])?.img : 'back'; };
  const syncStage = () => { const n = placedN(); cats.forEach((_, i) => BDc.opp(i, oppState(i, n))); BDc.pick(n, N); };
  const showRoll = () => { const c = o.seq[idx]; BDc.roll(c && { ...cineChar(c), bonus: o.bonus ? drBonus(c) : 0, gag: !isFighter(c), rrUsed: rr }); CINE.idle(true); };
  const done = () => slots.every(Boolean), placedN = () => slots.filter(Boolean).length;
  const A = { name: signedIn() ? prof.name : 'You', look: look(), me: true }, B = { name: opp.name, look: opp.look, bot: opp.botLv };
  const oppSlot = (i, n) => {
    const cat = CATS[i], j = opp.order ? opp.order.indexOf(i) : -1, shown = opp.mode === 'done' || (j >= 0 && j < n), c = shown && BY_ID.get(opp.slots[i]);
    const inner = !shown ? `<span class="dt-empty">${opp.mode === 'later' ? '?' : cat.icon}</span><small class="dt-nm">${opp.mode === 'later' ? '' : '·'}</small>`
      : opp.mode === 'live' ? `<span class="dt-card${j === n - 1 && flipAt === n ? ' flip' : ''}">${cardHTML(c, { tag: 'div' })}</span><small class="dt-nm">${esc(c.name)}</small>`
      : `<span class="dt-card${j === n - 1 && flipAt === n ? ' flip' : ''}">${backHTML()}</span><small class="dt-nm">Hidden</small>`;
    return `<div class="dt-slot${shown ? ' full' : ''}" style="--c:${CAT_COL[i]}"><span class="dt-cat">${cat.icon} ${cat.name}</span>${inner}</div>`;
  };
  const oppNote = { live: '', hidden: 'Their picks stay face-down until the reveal.', done: 'Already drafted. Their team stays face-down until the reveal.', later: 'They draft these same rolls after you.' }[opp.mode];
  const draw = (fresh) => {
    const c = o.seq[idx], n = placedN(), b = o.bonus && c ? drBonus(c) : 0, gag = c && !isFighter(c);
    main().innerHTML = `<div class="dr-arena cn">${CINE.pageBG()}<div class="dr-in">
      <div class="arc-head"><a class="btn sm" href="#/draft">← Draft</a><h1>${o.title}</h1><span class="arc-score">Pick ${Math.min(n + 1, N)} / ${N}</span></div>
      <p class="sub">${o.sub}</p>
      <div class="dr-field bs-${boardStyle()}">
        <section class="dr-team you"><h3 class="dt-head"><span>${avHTML(look(), A.name)}</span><b>${esc(A.name)}</b><i>${n}/${N}</i></h3>
          <div class="dt-grid">${cats.map((cat, i) => { const p = slots[i] && BY_ID.get(slots[i]);
            return `<button class="dt-slot mine${p ? ' full' : ''}" data-cat="${i}" style="--c:${CAT_COL[i]}"${p || done() ? ' disabled' : ''}><span class="dt-cat">${cat.icon} ${cat.name}</span>${p ? `<span class="dt-card">${cardHTML(p, { tag: 'div' })}</span><small class="dt-nm">${esc(p.name)}</small>` : `<span class="dt-empty">${i + 1}</span><small class="dt-nm">${cat.desc}</small>`}</button>`; }).join('')}</div></section>
        <div class="dr-center">${done() ? '<div class="dr-ready"><b>Teams locked in</b><span class="muted">Revealing…</span></div>' : `<div class="dr-cardwrap${fresh ? ' fresh' : ''}${gag ? ' gag' : ''}" style="--tc:${TIER_HEX[c.t]}"><i class="dr-strip"></i>${cardHTML(c, { tag: 'div' })}${gag ? '<span class="dr-sweat">💧</span>' : ''}</div>
          <div class="dr-who"><b>${esc(c.name)}</b><span class="muted small">${esc(seriesName(seriesOf(c)))}</span>${gag ? '<span class="tag dr-gagtag">Non-fighter · try Heart or Bum</span>' : ''}${b ? `<span class="tag setp">★ Your copy: +${b}</span>` : ''}
          <button class="btn cyan sm" id="drRe"${rr ? ' disabled' : ''}>↻ Reroll <small>${rr ? 'used' : '1 left'}</small></button></div>`}</div>
        <section class="dr-team opp"><h3 class="dt-head"><span>${opp.bot ? '<span class="av">🤖</span>' : avHTML(opp.look, opp.name)}</span><b>${esc(opp.name)}</b><i>${opp.mode === 'later' ? 'later' : opp.mode === 'done' ? 'ready' : `${Math.min(n, N)}/${N}`}</i></h3>
          <div class="dt-grid">${cats.map((_, i) => oppSlot(i, n)).join('')}</div>${oppNote ? `<p class="dt-note">${oppNote}</p>` : ''}</section>
      </div>
      <p class="muted small dr-keys">Ratings stay hidden until the reveal. Keys: 1–${N} to place, R to reroll.</p></div></div>`;
    $$('.dt-slot.mine:not([disabled])').forEach((el) => (el.onclick = () => place(+el.dataset.cat)));
    const re = $('#drRe'); if (re) re.onclick = reroll;
  };
  // a new roll: a full splash for hand-picked characters (two per draft at most) and the odd perfect bum, else the quick reveal
  const roll = async () => {
    const c = o.seq[idx]; if (!c) return;
    const f = FEAT[c.id], bumV = rateOf(c).v[7];
    let style = null;
    if (mode === 'full' && f && splashes < 2) { style = f.style; splashes++; }
    else if (mode === 'full' && N > 6 && !bumShown && bumV >= 90) { style = 'bum'; bumShown = true; }
    if (style) { busy = true; try { await Promise.race([CINE.splash(cineChar(c), style, { board: boardStyle(), keep: true }), drAfter(15000).then(() => { throw new Error('draft splash timed out'); })]); } catch (e) { drFail(e); } if (!alive()) return; CINE.audio.music('tense'); }
    if (onStage) { showRoll(); busy = false; CINE.audio.flip(); return; }
    draw(true); busy = false; CINE.audio.flip();
    if (innerWidth < 900) $('.dr-center')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  // the card flies from the middle into its slot
  const fly = (from, i) => {
    const to = $(`.dt-slot.mine[data-cat="${i}"] .dt-card`); if (!from || !to || reduce()) return;
    const a = from.getBoundingClientRect(), z = to.getBoundingClientRect(), g = from.cloneNode(true);
    Object.assign(g.style, { position: 'fixed', left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', margin: 0, zIndex: 60, pointerEvents: 'none' }); g.className = 'dr-fly'; document.body.append(g);
    to.style.visibility = 'hidden';
    g.animate([{ transform: 'none' }, { transform: `translate(${z.left - a.left}px, ${z.top - a.top}px) scale(${z.width / a.width})` }], { duration: 380, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' })
      .finished.then(() => { g.remove(); to.style.visibility = ''; to.closest('.dt-slot')?.classList.add('just'); CINE.audio.place(); });
  };
  const place = async (i) => {
    if (busy || slots[i] || done()) return; busy = true;
    try { await place1(i); } catch (e) { drFail(e); if (alive() && !done()) { busy = false; try { onStage ? showRoll() : draw(true); } catch {} } }
  };
  const place1 = async (i) => {
    const from = $('.dr-cardwrap .card'), pc = o.seq[idx];
    slots[i] = pc.id; idx++; flipAt = placedN();
    if (onStage) { CINE.idle(false); await Promise.race([BDc.place(i, pc.img), drAfter(5000)]); if (!alive()) return; syncStage(); if (done()) BDc.roll(null); }
    else { draw(false); fly(from, i); }
    if (done()) { await wait(900); if (!alive()) return; live = false; removeEventListener('keydown', key); arcCleanup = null; o.onDone(slots.slice(), o.bonus ? slots.map((id) => drBonus(BY_ID.get(id))) : []); return; }
    if (!onStage) await wait(420); if (!alive()) return; flipAt = -1; await roll();
  };
  const reroll = () => { if (busy || rr || done()) return; rr = true; idx++; roll().catch((e) => { drFail(e); busy = false; }); };
  // safety net: if a pick stays locked for 20s, log it and unlock
  let stuckAt = 0; const guard = setInterval(() => { if (!live || !alive()) return clearInterval(guard); if (!busy || done()) { stuckAt = 0; return; } if (!stuckAt) stuckAt = Date.now(); else if (Date.now() - stuckAt > 20000) { stuckAt = 0; drFail(new Error('draft pick stuck for 20s')); busy = false; try { onStage ? showRoll() : draw(true); } catch {} } }, 1000);
  const key = (e) => { if (e.target.closest('input, textarea')) return; const k = +e.key; if (k >= 1 && k <= N) place(k - 1); else if (e.key === 'r' || e.key === 'R') reroll(); };
  addEventListener('keydown', key); sfx.music({ on: false });
  arcCleanup = () => { live = false; removeEventListener('keydown', key); CINE.close(true); CINE.audio.stop(0.3); musicSync(); };
  drArena();
  main().innerHTML = `<div class="dr-arena cn">${CINE.pageBG()}</div>`;
  (async () => {
    const iA = { name: A.name, img: faceOf(A) }, iB = { name: B.name, img: faceOf(B), bot: opp.bot };
    if (onStage) CINE.open({ board: boardStyle(), keep: true, leave: true });
    if (mode !== 'off') { await CINE.intro(iA, iB, { short: mode === 'short', board: boardStyle(), keep: true }); if (!alive()) return; CINE.audio.music('tense'); }
    if (onStage) { BDc = CINE.draftBoard(iA, iB, cats.map((c, i) => ({ name: c.name, icon: c.icon, col: CAT_COL[i] })), { place: (i) => place(i), reroll: () => reroll() }); syncStage(); }
    await roll();
  })();
}

// the arena behind card battles: neon showdown stage
const arenaBG = () => `<div class="ar-bg" aria-hidden="true"><div class="ar-sky"></div><div class="ar-sign">対決</div><div class="ar-crowd"></div><div class="ar-spot l"></div><div class="ar-spot r"></div><div class="ar-floor"></div><div class="ar-dust"></div></div>`;

// ----- the reveal: category by category -----
async function drReveal(A, B, o) {
  const n = Math.min(A.p.length || 8, B.p.length || 8), cats = CATS.slice(0, n), mode = cineMode();
  // the result is settled (and paid) before the show, so leaving mid-reveal changes nothing
  const fin = [drScore(A.p, A.b), drScore(B.p, B.b)], res = fin[0] > fin[1] ? 1 : fin[0] < fin[1] ? -1 : 0, endHTML = o.end ? o.end(res, fin) : '';
  if (!CINE.isOpen()) drArena();
  if (mode !== 'off' && !o.instant) {
    const here = location.hash, val = (X, i) => { const c = BY_ID.get(X.p[i]); return c ? { n: c.name, img: c.img, v: drVal(X.p[i], i, X.b) } : { n: '—', img: '', v: 0 }; };
    const rows = cats.map((_, i) => ({ a: val(A, i), b: val(B, i) }));
    arcCleanup = () => { CINE.close(true); CINE.audio.stop(0.3); musicSync(); };
    const bumWin = n > 6 && rows[7].a.v > rows[7].b.v && res > 0 && fin[0] - fin[1] <= rows[7].a.v - rows[7].b.v;
    await CINE.reveal({ name: A.name }, { name: B.name }, rows, cats.map((c, i) => ({ name: c.name, icon: c.icon, col: CAT_COL[i], bum: c.k === 'bum' })),
      { short: mode === 'short', board: boardStyle(), note: bumWin ? `Won on the Bum-off. ${rows[7].a.n} carried.` : '' });
    arcCleanup = null; musicSync();
    if (location.hash !== here) return;
  }
  drRevealPage(A, B, o, cats, fin, res, endHTML, mode !== 'off');
}
// the full breakdown: plays as a quick flip-through when cinematics are off, shown complete after a cinematic
async function drRevealPage(A, B, o, cats, finS, res, endHTML, instant) {
  let fast = instant || reduce();
  const side = (X, i, cls) => { const c = BY_ID.get(X.p[i]); if (!c) return `<div class="dr-side ${cls}"></div>`; const r = rateOf(c), bn = Math.max(0, Math.min(5, X.b?.[i] || 0));
    return `<div class="dr-side ${cls}"><div class="dr-flip"><div class="dr-back">${backHTML()}</div><div class="dr-front">${cardHTML(c, { tag: 'div' })}</div></div><div class="dr-val"><b data-v="${r.v[i] + bn}">0</b><small>${esc(c.name)}</small><small class="muted">${CATS[i].k === 'bum' ? 'weaker = more' : r.est ? '≈ estimated' : 'rated'}${bn ? ` · ★+${bn}` : ''}</small></div></div>`; };
  main().innerHTML = `<div class="dr-arena cn">${CINE.pageBG()}<div class="dr-in"><div class="arc-head"><a class="btn sm" href="#/draft">← Draft</a><h1>${o.title}</h1>${fast ? '' : '<button class="btn sm" id="drSkip">Skip ⏭</button>'}</div>
    <div class="dr-vs section"><div class="dv-side">${avHTML(A.look, A.name)}<b>${esc(A.name)}</b><span class="dv-tot" id="dvA">0</span></div><span class="dv-x">VS</span><div class="dv-side r"><span class="dv-tot" id="dvB">0</span><b>${esc(B.name)}</b>${avHTML(B.look, B.name)}</div></div>
    <div class="dr-rows">${cats.map((cat, i) => `<div class="dr-row" data-i="${i}" style="--c:${CAT_COL[i]}">${side(A, i, 'a')}<div class="dr-cat"><span>${cat.icon}</span><b>${cat.name}</b></div>${side(B, i, 'b')}</div>`).join('')}</div><div id="drEnd"></div></div></div>`;
  $('#drSkip')?.addEventListener('click', () => { fast = true; });
  const tot = [0, 0], here = main().firstElementChild;
  for (let i = 0; i < cats.length; i++) {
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
  if (!instant) { if (res > 0) sfx.setDone(); else sfx.done(); }
  $('#drEnd').innerHTML = `<div class="arc-result"><h2 class="dr-verdict ${res > 0 ? 'w' : res < 0 ? 'l' : ''}">${res > 0 ? 'Victory' : res < 0 ? 'Defeat' : 'Draw'}</h2><p class="muted">${finS[0]} – ${finS[1]}</p>${endHTML}
    <div class="row" style="justify-content:center">${res && FIGHT.able() ? '<button class="btn" type="button" data-fight>▶ Watch your best fighters settle it</button>' : ''}${o.again ? `<a class="btn neon" href="${o.again[0]}" data-again>${o.again[1]}</a>` : ''}<a class="btn" href="#/draft">Back to Draft</a></div></div>`;
  $('[data-again]')?.addEventListener('click', (e) => { if (location.hash === o.again[0]) { e.preventDefault(); route(); } });
  $('[data-fight]')?.addEventListener('click', () => { const best = (X) => X.p.map((id, i) => (cats[i]?.k === 'bum' ? null : BY_ID.get(id))).filter(Boolean).sort((x, y) => { const s = (c) => { const v = rateOf(c).v; return v[0] + v[1] + v[2] + v[3]; }; return s(y) - s(x); })[0], a = best(A), b = best(B); if (a && b) FIGHT.play({ a, b, win: res > 0 ? 'a' : 'b', moveA: MOVES[a.id], moveB: MOVES[b.id], place: CINE.place, music: true }); });
  if (instant) $('#drEnd').scrollIntoView({ block: 'nearest' });
  checkAch();
}

// ----- pages -----
const youSide = (p, b) => ({ name: signedIn() ? prof.name : 'You', look: look(), p, b });
function drBot(lv) {
  lv = Math.max(0, Math.min(2, lv | 0));
  const bt = BOTS[lv], botP = botDraft(lv, drSeq());
  drPlay({ title: `vs ${bt.name} Bot`, sub: `Your own collection helps: every ★ level on a card you own adds 1. A win pays ${bt.pay} 欠片 (${DR_PAID} paid wins a day).`, seq: drSeq(), bonus: true, opp: { name: `${bt.name} Bot`, bot: true, botLv: lv, slots: botP, order: botP.order, mode: 'live' },
    onDone: (p, b) => drReveal(youSide(p, b), { name: `${bt.name} Bot`, p: botP, b: [] }, { title: `vs ${bt.name} Bot`, again: [`#/draft/bot/${lv}`, 'Play again'],
      end: (res, t) => { const d = drS(); drRecord(t[0], t[1], p, botP, b, []); if (res > 0) d.bw[lv]++; const pay = res > 0 ? drPayWin(bt.pay) : 0; persist(); checkAch();
        return res > 0 ? (pay ? `<div class="arc-pay">+${fmt(pay)} 欠片</div>` : `<p class="muted small">You’ve used today’s ${DR_PAID} paid wins. Wins pay again tomorrow.</p>`) : ''; } }) });
}
function drDaily() {
  const d = drS(), k = dayKey(), ver = d.daily.k === k ? d.daily.v || 1 : DR_VER, seq = drSeq(seeded('draft' + k), ver), par = botDraft(3, seq, drN(ver));
  const show = () => drReveal(youSide(d.daily.picks, []), { name: 'Par', p: par, b: [] }, { title: 'Daily Draft', end: () => `<p class="muted small">Par is what a perfect-knowledge drafter scores with today’s rolls. New rolls tomorrow.</p>${dailyBoard()}` });
  if (d.daily.k === k) return show();
  drPlay({ title: 'Daily Draft', sub: 'Everyone gets the same rolls today, and owned cards give no bonus. One try: beat Par and your friends.', seq, n: drN(ver), bonus: false, opp: { name: 'Par', bot: true, botLv: 3, slots: par, order: par.order, mode: 'hidden' },
    onDone: (p) => {
      const score = drScore(p), parS = drScore(par), pay = Math.min(150, Math.round(score / 4)) + (score > parS ? 50 : 0);
      d.daily = { k, picks: p, score, v: ver }; d.dailyN++; d.best = Math.max(d.best, score); d.games++; S.shards += pay; persist(); tickShards(); if (signedIn()) syncUp();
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
        await db.collection('battles').add({ from: me.uid, to: uid, fromName: prof.name, toName: f.name, seed, v: DR_VER, a: { p, b, s: drScore(p, b) }, status: 'open', t: Date.now() });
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
  drPlay({ title: `vs ${esc(b.fromName)}`, sub: `${esc(b.fromName)} already drafted these rolls. Owned cards add their ★ level.`, seq: drSeq(seeded(b.seed), b.v || 1), n: drN(b.v || 1), bonus: true, opp: { name: b.fromName, look: friends.find((x) => x.uid === b.from)?.look, slots: b.a?.p || [], mode: 'done' },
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
  main().innerHTML = `<h1>Draft Battle</h1><p class="sub">Roll a character and put it in an empty category. Repeat until all eight are filled (you get one reroll). Then both teams are revealed category by category, ending with the Bum-off, and the highest total wins.</p>
    <div class="dr-cats section">${CATS.map((c) => `<span class="dr-catchip"><i>${c.icon}</i><b>${c.name}</b><small>${c.desc}</small></span>`).join('')}</div>
    <div class="section stats"><div class="stat"><b>${d.bw.reduce((a, b) => a + b, 0)}</b><span>Wins vs bots</span></div><div class="stat"><b>${d.w}–${d.l}</b><span>Record vs friends</span></div><div class="stat"><b>${d.elo}</b><span>Draft rating</span></div><div class="stat"><b>${d.best}</b><span>Best score</span></div><div class="stat"><b>${d.day.paid} / ${DR_PAID}</b><span>Paid wins today</span></div></div>
    <div class="dr-modes section">
      <section class="panel dr-mode"><h2>🤖 vs Bot</h2><p class="muted small">The bot drafts its own rolls. Owned cards add 1 per ★ level.</p><div class="dr-bots">${BOTS.slice(0, 3).map((b, i) => `<a class="btn${i === 1 ? ' neon' : ''}" href="#/draft/bot/${i}">${b.name}<small>win +${b.pay}</small></a>`).join('')}</div></section>
      <section class="panel dr-mode"><h2>📅 Daily Draft</h2><p class="muted small">Same rolls for everyone today, no owned-card bonus. One try, paid by score (+50 for beating Par).</p>
        ${played ? `<div class="dr-daily-done"><b>${d.daily.score}</b><span class="muted small">Your score today</span><a class="btn sm" href="#/draft/daily">See reveal</a></div>${dailyBoard()}` : '<a class="btn neon" href="#/draft/daily">Play today’s draft</a>'}</section>
      <section class="panel dr-mode"><h2>⚔ vs Friends</h2><p class="muted small">You draft first; your friend drafts the same rolls later. Wins pay ${DR_FRIEND_PAY} 欠片 and move your draft rating.</p>${friendsHTML}</section>
    </div>
    <section class="section panel dr-set"><b>🎬 Cinematics</b>
      <label>Show<select class="select" id="drCine">${[['full', 'Full'], ['short', 'Short'], ['off', 'Off']].map(([k, t]) => `<option value="${k}"${(S.settings.cine || 'full') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Board<select class="select" id="drBoard">${[['socket', 'Card sockets'], ['manga', 'Manga frames']].map(([k, t]) => `<option value="${k}"${boardStyle() === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <span class="muted small">${reduce() ? 'Off while Reduce animations is on.' : 'Full plays the intro and hand-picked splashes. Skip is always there.'}</span></section>
    <details class="section panel dr-how"><summary>How ratings work</summary><p class="muted small">The ${fmt(Object.keys(RT).length)} most popular characters are hand-rated from 1 to 100 in each category, on one scale across every anime. Heart is charisma, bonds and plot armor. Bum is the odd one out: the weaker a character is in a fight, the more it scores, so it's the place for your worst roll. Everyone else gets an estimate from the rated characters in their series (or their genres), marked ≈ in the reveal. Rolls come from the top ${fmt(DR_RANK)} characters, and hand-rated characters come up twice as often.</p></details>`;
  $('#drCine').onchange = (e) => { S.settings.cine = e.target.value; persist(); };
  $('#drBoard').onchange = (e) => { S.settings.board = e.target.value; persist(); };
  refresh = () => pageDraft();
}
