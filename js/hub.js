/* SHŌKAN · Navigation, unlocks, Today panel, tips, seasons, training, sharing, router, start. Plain scripts sharing one scope: load order is set in index.html. */
'use strict';
// ---------- navigation groups, unlocks and the Today panel (keeps the site simple as modes are added) ----------
const NAV_GROUPS = [
  { h: '#/', t: 'Home', svg: 'M3 11.5 12 4l9 7.5M5.5 9.8V20h13V9.8M10 20v-5.5h4V20', keys: [''] },
  { h: '#/collection', t: 'Collection', svg: 'M8.5 5.5h9.5a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H8.500A1.5 1.5 0 0 1 7 19V7a1.500 1.500 0 0 1 1.500-1.500zM4.500 17V4.500A1.500 1.500 0 0 1 6 3h9M13.300 9.500l1 2.200 2.400.2-1.800 1.600.5 2.300-2.100-1.200-2.100 1.200.5-2.300-1.800-1.600 2.400-.2z', keys: ['collection', 'binder', 'sets', 'set', 'tradeup', 'history'], sub: [['#/collection', 'Cards'], ['#/binder', 'Binder'], ['#/sets', 'Sets'], ['#/tradeup', 'Trade-up'], ['#/history', 'History']] },
  { h: '#/play', t: 'Play', svg: 'M7.500 7.500h9a5 5 0 0 1 4.900 4.200l.7 4.100a2.400 2.400 0 0 1-4.200 2L16 15.500H8l-1.900 2.300a2.400 2.400 0 0 1-4.200-2l.7-4.100a5 5 0 0 1 4.900-4.200zM8 10v3M6.500 11.500h3M15 12.500h.01M17.500 10.500h.01', keys: ['play', 'battle', 'draft', 'arcade'], sub: [['#/play', 'All modes'], ['#/battle', 'Battle', 'battle'], ['#/battle/tower', 'Tower', 'battle'], ['#/draft', 'Draft', 'draft'], ['#/arcade', 'Arcade', 'arcade']] },
  { h: '#/friends', t: 'Friends', svg: 'M9 11.500a3.700 3.700 0 1 0 0-7.500 3.700 3.700 0 0 0 0 7.500zM2.500 20c.3-3.800 2.900-6 6.500-6s6.200 2.200 6.500 6M15.500 4.300a3.700 3.700 0 0 1 0 6.900M18 14.500c2 .8 3.300 2.700 3.500 5.500', keys: ['friends', 'u', 'trade'] },
  { h: '#/feedback', t: 'Feedback', ic: '⚑', keys: ['feedback'] },
  { h: '#/profile', t: 'Profile', svg: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c.4-4.200 3.300-6.500 7.500-6.500s7.100 2.300 7.500 6.500', keys: ['profile'] },
];
// modes open up as you play, each with a short intro the first time
const ownedCount = () => { let n = 0; for (const id in S.owned) if (tot(S.owned[id])) n++; return n; };
const UNLOCKS = [
  { k: 'arcade', name: 'Arcade', icon: '🎮', href: '#/arcade', need: 'Open 3 packs', prog: () => [S.packs || 0, 3], desc: 'Five quick mini-games that pay shards from a daily pool.' },
  { k: 'draft', name: 'Draft Battle', icon: '🎲', href: '#/draft', need: 'Open 10 packs', prog: () => [S.packs || 0, 10], desc: 'Roll characters one at a time and place each in one of eight categories. Highest total wins. Play bots, friends and a Daily Draft.' },
  { k: 'street', name: 'The Street', icon: '🏙', href: '#/play', need: 'Open 10 packs', prog: () => [S.packs || 0, 10], desc: 'Play turns into a neon street. Walk between the Arcade, Dojo and Draft Hall, and each mode gets its own room. Prefer plain menus? Turn on Simple menus in Settings.' },
  { k: 'battle', name: 'Battle & Tower', icon: '⚔', href: '#/battle', need: 'Collect 25 characters', prog: () => [ownedCount(), 25], desc: 'Build decks of 5 of your cards and fight turn-based battles against bots, friends and the 50-floor Tower.' },
];
const UNL = Object.fromEntries(UNLOCKS.map((u) => [u.k, u]));
const isUnl = (k) => !!S.unl?.[k] || (() => { const [a, b] = UNL[k].prog(); return a >= b; })();
// existing players keep everything they already qualify for, without a pile of intros
// players who already had the street keep it, without an intro or tour
if (!S.settings.unl2) { S.settings.unl2 = 1; if ((S.packs || 0) >= 10) { (S.unl ||= {}).street = 1; (S.tours ||= {}).street = 1; } persist(); }
if (!S.settings.unl1) { S.settings.unl1 = 1; S.unl ||= {}; for (const u of UNLOCKS) { const [a, b] = u.prog(); if (a >= b) S.unl[u.k] = 1; } persist(); }
let unlockQ = [];
function checkUnlocks() {
  S.unl ||= {};
  for (const u of UNLOCKS) if (!S.unl[u.k]) { const [a, b] = u.prog(); if (a >= b) { S.unl[u.k] = Date.now(); unlockQ.push(u); } }
  if (unlockQ.length) { persist(); navRender(); showUnlock(); }
}
function showUnlock() {
  if (!unlockQ.length || document.querySelector('.ov, .modal-bg, .unl-bg')) { if (unlockQ.length) setTimeout(showUnlock, 1500); return; }
  const all = unlockQ.splice(0), u = all[0], bg = document.createElement('div'); bg.className = 'modal-bg unl-bg';
  if (all.length > 1) bg.innerHTML = `<div class="modal unl" role="dialog" aria-modal="true"><span class="unl-tag">${all.length} NEW THINGS UNLOCKED</span><div class="unl-list">${all.map((x) => `<div><i>${x.icon}</i><b>${x.name}</b></div>`).join('')}</div>
    <div class="row" style="justify-content:center"><a class="btn neon" href="#/play" data-x>Take a look</a><button class="btn" data-x>Later</button></div><p class="muted small">Find them any time under Play.</p></div>`; // several at once: one pop-up, not a queue of them
  else bg.innerHTML = `<div class="modal unl" role="dialog" aria-modal="true"><span class="unl-tag">NEW MODE UNLOCKED</span><div class="unl-ic">${u.icon}</div><h2>${u.name}</h2><p>${u.desc}</p>
    <div class="row" style="justify-content:center"><a class="btn neon" href="${u.href}" data-x>Try it</a><button class="btn" data-x>Later</button></div><p class="muted small">Find it any time under Play.</p></div>`;
  document.body.append(bg); sfx.setDone();
  $$('[data-x]', bg).forEach((x) => x.addEventListener('click', () => { bg.remove(); setTimeout(showUnlock, 400); }));
}
const BADGE = {};
function setBadge(href, n) { BADGE[href] = n || 0; navBadges(); }
function navBadges() {
  for (const g of NAV_GROUPS) {
    const own = (g.sub || []).reduce((a, s) => a + (s[0] === g.h ? 0 : BADGE[s[0]] || 0), BADGE[g.h] || 0), el = $(`nav.main a[href="${g.h}"]`); if (el) el.dataset.badge = own || '';
    for (const s of g.sub || []) { const e = $(`#navSub a[href="${s[0]}"]`); if (e) e.dataset.badge = BADGE[s[0]] || ''; }
  }
}
function navRender(parts = (location.hash.slice(1).split('?')[0] || '/').split('/').filter(Boolean)) {
  const key = parts[0] || '', g = NAV_GROUPS.find((x) => x.keys.includes(key)), h = '#/' + parts.join('/');
  $('#navMain').innerHTML = NAV_GROUPS.map((x) => `<a href="${x.h}"${x === g ? ' aria-current="page"' : ''}${x.ic ? ` data-ic="${x.ic}" aria-label="${x.t}"` : ''}>${x.svg ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${x.svg}"/></svg>` : ''}<span class="nt">${x.t}</span></a>`).join('');
  let sub = $('#navSub'); if (!sub) { sub = document.createElement('nav'); sub.id = 'navSub'; sub.className = 'subnav'; sub.setAttribute('aria-label', 'Section'); $('header.top').after(sub); }
  sub.hidden = !g?.sub;
  if (g?.sub) {
    const best = g.sub.filter((s) => h === s[0] || h.startsWith(s[0] + '/') || (key === 'set' && s[0] === '#/sets')).sort((a, b) => b[0].length - a[0].length)[0];
    sub.innerHTML = g.sub.map((s) => `<a href="${s[0]}"${s === best ? ' aria-current="page"' : ''}${s[2] && !isUnl(s[2]) ? ' class="locked"' : ''}>${s[2] && !isUnl(s[2]) ? '🔒 ' : ''}${s[1]}</a>`).join('');
  }
  navBadges();
}
function pageLocked(k) {
  const u = UNL[k], [a, b] = u.prog();
  main().innerHTML = `<div class="arc-result locked-page"><div class="unl-ic">🔒</div><h2>${u.name}</h2><p class="muted">${u.desc}</p><p><b>Unlocks when you: ${u.need}</b></p>
    <div class="pity" style="width:min(360px,90%)"><div class="meta"><span>${fmt(Math.min(a, b))} / ${fmt(b)}</span></div><div class="bar"><i style="width:${Math.min(100, (a / b) * 100)}%"></i></div></div><a class="btn neon" href="#/">Open packs</a></div>`;
}
// Play hub: every mode in one place, with what's waiting today
function pagePlay() {
  const tile = (k, icon, name, desc, href, extra = '') => { const lock = k && !isUnl(k), u = k && UNL[k], p = lock ? u.prog() : null;
    return `<a class="play-tile${lock ? ' locked' : ''}" href="${href}"><span class="pt-ic">${lock ? '🔒' : icon}</span><b>${name}</b><span class="muted small">${desc}</span>${lock ? `<small class="pt-need">${u.need} · ${fmt(Math.min(p[0], p[1]))}/${fmt(p[1])}</small>` : extra ? `<small class="pt-x">${extra}</small>` : ''}</a>`; };
  const dd = S.draft?.daily?.k === dayKey();
  main().innerHTML = `<h1>Play</h1><p class="sub">Every way to use your cards. New modes unlock as your collection grows.</p>
    <div class="play-grid section">
      ${tile('battle', '⚔', 'Battle', 'Decks of 5, turn-based fights vs bots and friends.', '#/battle', isUnl('battle') ? `${BT_PAID - btS().day.paid} paid wins left today` : '')}
      ${tile('battle', '🗼', 'Tower', 'Climb a painted tower floor by floor. A boss every 10.', '#/battle/tower', isUnl('battle') ? `Next: ${towerNextText()} · 🎟 ${towerTixText()}` : '')}
      ${tile('draft', '🎲', 'Draft Battle', 'Roll characters into eight categories. Highest total wins.', '#/draft', isUnl('draft') ? `${DR_PAID - drS().day.paid} paid wins left today` : '')}
      ${tile('draft', '📅', 'Daily Draft', 'Same rolls for everyone today. One try.', '#/draft/daily', isUnl('draft') ? (dd ? `Today: ${S.draft.daily.score}` : 'Not played yet today') : '')}
      ${tile('arcade', '🎮', 'Arcade', 'Five quick mini-games that pay shards.', '#/arcade', isUnl('arcade') ? `${fmt(Math.max(0, arcCap() - arc().earned))} 欠片 left at full rate` : '')}
    </div>`;
}
// Home: one panel with what's worth doing today
function todayHTML() {
  const items = [], d = daily(), done = d.list.filter((m) => m.claimed || m.prog >= m.goal).length, mid = new Date(); mid.setHours(24, 0, 0, 0);
  const claim = d.list.some((m) => !m.claimed && m.prog >= m.goal);
  items.push(['📋', `Daily missions <b>${done}/3</b>`, 'scroll', { p: done / 3, sub: claim ? 'Reward ready to claim!' : `Resets in ${leftStr(mid - new Date())}`, hot: claim }]);
  if (giftsReady()) items.push(['🎁', `<b>${giftsReady()}</b> gift${giftsReady() > 1 ? 's' : ''} to open`, 'gifts', { sub: '12 days of gifts', hot: true }]);
  const e = eventAt(new Date()); if (e.active) items.push([e.icon, `<b>${e.name}</b> is live`, '', { sub: `Ends in ${leftStr(e.end - new Date())}`, hot: true }]);
  if (isUnl('draft')) { const dd = S.draft?.daily?.k === dayKey(); items.push(['📅', dd ? `Daily Draft done: <b>${S.draft.daily.score}</b>` : '<b>Daily Draft</b> is waiting', '#/draft/daily', { sub: dd ? `New rolls in ${leftStr(mid - new Date())}` : 'One try · same rolls for everyone', hot: !dd }]); }
  if (isUnl('battle')) { const k = twTop(); items.push(['🗼', `Tower: next is <b>${towerNextText()}</b>`, '#/battle/tower', { p: twBest(k) / TOWER_N, sub: `🎟 ${towerTixText()}` }]); }
  const inv = (typeof duels !== 'undefined' ? duels.in.filter((x) => x.status === 'invite').length : 0) + (typeof bat !== 'undefined' ? bat.in.filter((x) => x.status === 'open').length : 0);
  if (inv) items.push(['⚔', `<b>${inv}</b> challenge${inv > 1 ? 's' : ''} from friends`, '#/play', { hot: true }]);
  const next = UNLOCKS.find((u) => !isUnl(u.k)); if (next) { const [a, b] = next.prog(); items.push(['🔒', `Next unlock: <b>${next.name}</b>`, '', { p: Math.min(1, a / b), sub: `${next.need} (${fmt(Math.min(a, b))}/${fmt(b)})` }]); }
  const body = (i, t, o) => `<span>${i}</span><span class="td-t"><ins class="td-h">${t}</ins>${o.sub ? `<small>${o.sub}</small>` : ''}${o.p !== undefined ? `<em class="td-bar"><u style="width:${(o.p * 100).toFixed(1)}%"></u></em>` : ''}</span>`;
  return `<section class="section today"><h2>Today</h2><div class="today-list">${items.map(([i, t, h, o = {}], n) => {
    const a = `class="td${o.hot ? ' hot' : ''}" style="--n:${n}"`;
    return h === 'scroll' || h === 'gifts' ? `<button ${a} data-scroll="${h === 'gifts' ? '.gifts' : '.missions'}">${body(i, t, o)}<i>›</i></button>` : h ? `<a ${a} href="${h}">${body(i, t, o)}<i>›</i></a>` : `<div ${a}>${body(i, t, o)}</div>`;
  }).join('')}</div></section>`;
}

unlReady = true;

// ---------- guided tips: a short tour for new players and a mini tutorial the first time each mode opens ----------
const TOURS = {
  home: [
    ['#packchip', 'Shards', 'Packs cost shards (欠片). You get 100 every 10 minutes, stored for up to 3 hours, plus more from duplicates, missions and games.'],
    ['.today', 'Today', 'Your to-do list: daily missions, events and anything waiting for you.'],
    ['#navMain', 'Find your way', 'Collection holds your cards, binder and sets. Play has the game modes, which unlock as your collection grows.'],
  ],
  battle: [
    ['.bt-decks, .sec-head .btn.neon', 'Decks', 'Make a deck of 5 cards. Every card’s stats come from its character, boosted by tier, ★ level, finish and training.'],
    ['.bt-fight', 'Fight bots', 'Bots match your deck’s power. Easy, Normal or Hard: harder bots pay more.'],
    ['.tw-cta', 'Tower', '50 floors of fixed teams, with a boss every 10. Each floor pays once.'],
  ],
  tower2: [
    ['.tw-fb', 'The climb', 'Your 5 stand on your landing, the next floor’s team waits above. Win to climb a floor. Cleared floors stay cleared.'],
    ['.tw-tix', 'Tickets', 'A loss costs a 🎟 ticket, a win doesn’t. You hold up to 5 and get 1 back every 3 hours. Each boss gives +2.'],
    ['.tw-go', 'Fight', 'Fights run on Auto. Every 10th floor is a boss; beat it to pick 1 of 3 buffs for the rest of this tower.'],
  ],
  fight: [
    ['#btActs', 'Your move', 'When it’s your card’s turn, pick Attack, its Skill (once the yellow energy bar is full) or Guard, then tap a target.'],
    ['.bt-ctl', 'Auto and speed', 'Auto plays for you, the speed button goes up to 4×, and Skip finishes the fight instantly.'],
  ],
  draft: [
    ['.dr-cats', 'Eight categories', 'Every character is rated 1–100 in each. You’ll place one character in each category.'],
    ['.dr-modes', 'Three ways to play', 'Bots, a Daily Draft with the same rolls for everyone, or a friend.'],
  ],
  drafting: [
    ['.dr-center', 'Your roll', 'This is the character you rolled. You get one reroll per draft.'],
    ['.dr-team.you', 'Place it', 'Tap a category to put the character there. Ratings stay hidden until the reveal, so trust your anime knowledge.'],
  ],
  street: [
    ['.w-bld.on', 'Your street', 'Each building is a game mode. Tap one to look at it, tap it again to go in.'],
    ['.w-dots', 'Jump around', 'Drag or scroll to walk, or use these buttons to jump straight to a place.'],
    ['#wCard', 'What it is', 'This card says what the place is, what you can earn there today, and goes in.'],
    ['.w-alt', 'Prefer lists?', 'List view shows plain menus for any place. Settings has Simple menus to turn the street off.'],
  ],
  arcade: [['.arc-grid', 'Arcade', 'Quick games that pay shards. The first part of each day’s earnings pays in full.']],
};
function tourFor(key) {
  if (!TOURS[key] || S.tours?.[key]) return;
  const steps = TOURS[key].filter(([sel]) => $(sel)); if (!steps.length) return;
  (S.tours ||= {})[key] = 1; persist();
  let i = 0; const ov = document.createElement('div'); ov.className = 'tour';
  ov.innerHTML = '<div class="tour-hole"></div><div class="tour-tip" role="dialog" aria-live="polite"></div>'; document.body.append(ov);
  const show = () => {
    const [sel, title, text] = steps[i], el = $(sel); if (!el) return next();
    el.scrollIntoView({ block: 'center', behavior: reduce() ? 'auto' : 'smooth' });
    const tip = $('.tour-tip', ov);
    tip.innerHTML = `<span class="muted small">${i + 1} / ${steps.length}</span><b>${title}</b><p>${text}</p><div class="row"><button class="btn sm" data-tskip>Skip</button><button class="btn sm neon" data-tnext>${i < steps.length - 1 ? 'Next' : 'Got it'}</button></div>`;
    $('[data-tnext]', tip).onclick = next; $('[data-tskip]', tip).onclick = close;
    cur = el; setTimeout(place, reduce() ? 0 : 350);
  };
  // the highlight hugs what it points at (for the pack wheel, the packs themselves) and follows it when the page scrolls
  let cur = null;
  const rectOf = (el) => {
    const r = el.getBoundingClientRect(); let { left, top, right, bottom } = r;
    if (el.id === 'carousel') for (const p of $$('.cslot .pack', el)) { const q = p.getBoundingClientRect(); if (!q.width) continue; left = Math.min(left, q.left); top = Math.min(top, q.top); right = Math.max(right, q.right); bottom = Math.max(bottom, q.bottom); }
    return { left: Math.max(4, left), top: Math.max(4, top), right: Math.min(innerWidth - 4, right), bottom: Math.min(innerHeight - 4, bottom) };
  };
  function place() {
    if (!cur || !ov.isConnected) return;
    const r = rectOf(cur), hole = $('.tour-hole', ov), tip = $('.tour-tip', ov), pad = 8;
    Object.assign(hole.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.right - r.left + pad * 2}px`, height: `${r.bottom - r.top + pad * 2}px` });
    const th = tip.offsetHeight || 190, below = r.bottom + th + 24 < innerHeight;
    tip.style.top = below ? `${r.bottom + 16}px` : r.top - th - 16 > 0 ? `${r.top - th - 16}px` : `${Math.max(10, innerHeight - th - 10)}px`;
    tip.style.left = `${Math.max(10, Math.min(innerWidth - Math.min(340, innerWidth - 20) - 10, (r.left + r.right) / 2 - 170))}px`;
  }
  addEventListener('scroll', place, { passive: true }); addEventListener('resize', place);
  const next = () => { i++; if (i >= steps.length) close(); else { sfx.tap(); show(); } };
  const close = () => { ov.remove(); removeEventListener('scroll', place); removeEventListener('resize', place); };
  show();
}
// existing players already know their way around: no tours for them
if (!S.settings.tour1) { S.settings.tour1 = 1; if ((S.packs || 0) > 0) S.tours = Object.fromEntries(Object.keys(TOURS).map((k) => [k, 1])); persist(); }
function tourAfterRoute(parts) {
  const k = parts[0] || '', s = parts[1];
  const key = !k ? (S.packs ? 'home' : null) : k === 'battle' ? (!s ? 'battle' : s === 'tower' ? 'tower2' : ['bot'].includes(s) ? 'fight' : null)
    : k === 'draft' ? (!s ? 'draft' : ['bot', 'daily', 'vs', 'answer'].includes(s) ? 'drafting' : null) : k === 'arcade' && !s ? 'arcade' : null;
  const at = location.hash;
  if (key) setTimeout(() => { if (location.hash === at && !document.querySelector('.modal-bg, .ov, .tour')) tourFor(key); }, key === 'fight' ? 900 : 600);
}

// ---------- seasons: draft and battle ratings reset each month, with rewards by rank ----------
const SEASON_TIERS = [[1400, 'Legend', '🌈', 4000], [1250, 'Diamond', '💎', 2000], [1150, 'Gold', '🥇', 1000], [1050, 'Silver', '🥈', 500], [0, 'Bronze', '🥉', 200]];
const tierOfElo = (e) => SEASON_TIERS.find((t) => e >= t[0]);
const seasonKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const seasonName = (k) => new Date(+k.slice(0, 4), +k.slice(5) - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
const seasonLeft = () => { const n = new Date(), e = new Date(n.getFullYear(), n.getMonth() + 1, 1); return leftStr(e - n); };
const eloBadge = (e) => { const t = tierOfElo(e || 1000); return `<span class="etier" title="${t[1]}">${t[2]}</span>`; };
function seasonCheck() {
  const k = seasonKey(); S.season ||= { k, played: {} };
  if (S.season.k === k) return;
  const old = S.season, lines = []; let pay = 0; S.titles ||= [];
  for (const [id, name, get, reset] of [['draft', 'Draft', () => S.draft?.elo, () => { if (S.draft) S.draft.elo = 1000; }], ['battle', 'Battle', () => S.btl?.elo, () => { if (S.btl) S.btl.elo = 1000; }]]) {
    if (!old.played?.[id]) continue;
    const e = get() || 1000, t = tierOfElo(e); pay += t[3]; lines.push(`${name}: ${t[2]} ${t[1]} (${e}) +${fmt(t[3])} 欠片`);
    const title = `${seasonName(old.k)} ${name} ${t[1]}`; if (t[0] >= 1050 && !S.titles.includes(title)) S.titles.push(title);
    reset();
  }
  S.season = { k, played: {} };
  if (pay) { S.shards += pay; setTimeout(() => toast(`Season over! ${lines.join(' · ')}`), 1500); }
  persist();
}
const seasonPlayed = (id) => { (S.season ||= { k: seasonKey(), played: {} }).played[id] = 1; persist(); };

// ---------- training: spend spare copies and shards to make a card stronger in battles ----------
const TRAIN_MAX = 10;
const upOf = (c) => own(c)?.up || 0;
const trainCost = (k) => [k + 1, (k + 1) * 50];
const mine = (c, f) => fighter(c, f, lvlOf(own(c)), 1, upOf(c));
function trainHTML(c) {
  const o = own(c); if (!o || !tot(o) || !isUnl('battle')) return '';
  const k = o.up || 0, [n, sh] = trainCost(k), spare = spareN(o), cost = Math.round(sh * (1 + c.t));
  return `<div class="train"><b>⚔ Battle training</b> <span class="muted small">+${k * 2}% stats · level ${k} / ${TRAIN_MAX}</span>
    <div class="train-bar"><i style="width:${(k / TRAIN_MAX) * 100}%"></i></div>
    ${k >= TRAIN_MAX ? '<span class="muted small">Fully trained.</span>' : `<div class="row"><button class="btn sm cyan" data-train${spare >= n && S.shards >= cost ? '' : ' disabled'}>Train +2%</button><span class="muted small">Costs ${n} spare normal cop${n > 1 ? 'ies' : 'y'} (you have ${spare}) and ${fmt(cost)} 欠片</span></div>`}</div>`;
}
function wireTrain(bg, c, render) {
  $('[data-train]', bg)?.addEventListener('click', () => {
    const o = own(c), k = o.up || 0, [n, sh] = trainCost(k), cost = Math.round(sh * (1 + c.t));
    if (spareN(o) < n || S.shards < cost || k >= TRAIN_MAX) return;
    o.n -= n; S.shards -= cost; o.up = k + 1; persist(); tickShards(); sfx.setDone(); toast(`${c.name} trained to +${o.up * 2}%`); render();
  });
}

// ---------- sharing: a link anyone can open that shows a card, a deck or a Tower run ----------
async function shareLink(data, text) {
  const url = `${location.origin}${location.pathname}#/share?d=${b64u(unescape(encodeURIComponent(JSON.stringify(data))))}`;
  try { if (navigator.share) { await navigator.share({ title: 'SHŌKAN', text, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied. Paste it anywhere to share.'); } catch { prompt('Copy this link:', url); }
}
const shareCard = (c, f) => shareLink({ t: 'card', u: signedIn() ? prof.name : '', c: [[c.id, f, lvlOf(own(c))]] }, `My ${FIN[f].name === 'Normal' ? '' : FIN[f].name + ' '}${c.name} on SHŌKAN`);
const shareDeck = (d) => shareLink({ t: 'deck', u: signedIn() ? prof.name : '', n: d.name, c: d.cards.map((x) => [x.id, x.f, lvlOf(own(BY_ID.get(x.id)))]), p: deckPower(d) }, `My SHŌKAN deck “${d.name}”`);
const shareTower = () => shareLink({ t: 'tower', u: signedIn() ? prof.name : '', f: twBest(twTop()), k: twTop(), c: (btS().decks.find((d) => d.id === btS().sel)?.cards || []).map((x) => [x.id, x.f, lvlOf(own(BY_ID.get(x.id)))]) }, `I cleared floor ${twBest(twTop())} of${twTop() > 1 ? ` Tower ${twTop()} in` : ''} the SHŌKAN Tower`);
function pageShare(params) {
  let d; try { d = JSON.parse(decodeURIComponent(escape(unb64u(params.get('d') || '')))); } catch { d = null; }
  const cards = (d?.c || []).map(([id, f, lv]) => ({ c: BY_ID.get(+id), f: FIN[f] ? f : 'n', lv: Math.max(0, Math.min(5, lv | 0)) })).filter((x) => x.c).slice(0, 5);
  if (!d || !cards.length && d.t !== 'tower') { main().innerHTML = '<div class="empty">This share link doesn’t work. <a href="#/">Go home</a></div>'; return; }
  const who = d.u ? esc(String(d.u).slice(0, 16)) : 'Someone';
  const head = d.t === 'card' ? `${who} pulled this` : d.t === 'deck' ? `${who}’s deck · ${esc(String(d.n || '').slice(0, 24))}` : `${who} cleared ${(d.k | 0) > 1 ? `Tower ${d.k | 0} · ` : 'Tower '}floor ${Math.max(0, Math.min(TOWER_N, d.f | 0))}`;
  main().innerHTML = `<div class="dr-arena">${arenaBG()}<div class="dr-in share-page"><span class="unl-tag">SHARED FROM SHŌKAN</span><h1>${head}</h1>
    <div class="share-cards n${cards.length}">${cards.map((x) => `<div class="share-c">${cardHTML(x.c, { tag: 'div', fin: x.f, lv: x.lv })}<small>${esc(x.c.name)}${x.f !== 'n' ? ` · ${FIN[x.f].name}` : ''}</small></div>`).join('')}</div>
    ${d.t === 'deck' && d.p ? `<p class="muted">Deck power ${fmt(d.p | 0)}</p>` : ''}${d.t === 'tower' && cards.length ? '<p class="muted">With this deck</p>' : ''}
    <a class="btn neon" href="#/">Open your own packs</a></div></div>`;
}

// ---------- router ----------
function pageHistory() {
  const H = S.hist || [], tn = S.tierN || TIERS.map(() => 0), te = S.tierExp || TIERS.map(() => 0), fn = S.finN || FINS.map(() => 0), total = tn.reduce((a, b) => a + b, 0);
  const hiA = tn.slice(4).reduce((a, b) => a + b, 0), hiE = te.slice(4).reduce((a, b) => a + b, 0), luck = hiE ? hiA / hiE : 0;
  const verdict = !total ? '' : luck >= 1.25 ? 'Very lucky' : luck >= 1.05 ? 'Lucky' : luck > 0.95 ? 'Right on average' : luck > 0.75 ? 'A bit unlucky' : 'Unlucky';
  main().innerHTML = `<h1>Pull history</h1><p class="sub">Every card you’ve pulled is counted here; the list keeps your last 500.</p>
    <div class="section stats"><div class="stat"><b>${fmt(total)}</b><span>Cards pulled (all time)</span></div>
      <div class="stat"><b>${total ? (luck * 100).toFixed(0) + '%' : '–'}</b><span>Luck: Legendary+ vs. expected${verdict ? ` · ${verdict}` : ''}</span></div>
      <div class="stat"><b>${fmt(hiA)}</b><span>Legendary or better (expected ${hiE.toFixed(1)})</span></div>
      <div class="stat"><b>${pityOf(curPack())} / ${PITY}</b><span>${esc(curPack().name)} pity (each pack type counts separately)</span></div></div>
    <section class="section panel"><h2 style="margin-bottom:12px">You vs. the odds</h2><table class="luck"><tr><th>Tier</th><th>Pulled</th><th>Expected</th><th></th></tr>
      ${TIERS.map((t, i) => `<tr style="--tc:${TIER_HEX[i]}"><td><b>${t.kanji} ${t.name}</b></td><td>${fmt(tn[i])}</td><td>${te[i] < 10 ? te[i].toFixed(1) : fmt(Math.round(te[i]))}</td><td>${te[i] ? `<span class="${tn[i] >= te[i] ? 'up' : 'down'}">${tn[i] >= te[i] ? '▲' : '▼'} ${Math.abs((tn[i] / te[i] - 1) * 100).toFixed(0)}%</span>` : ''}</td></tr>`).join('')}
      <tr><td colspan="4" class="muted small" style="padding-top:10px">Finishes: ${FINS.map((f, i) => `${f.name} ${fmt(fn[i])}`).join(' · ')}</td></tr></table></section>
    ${luckHTML()}
    <section class="section"><h2 style="margin-bottom:12px">Recent pulls</h2>${H.length ? `<div class="hist">${H.slice(-200).reverse().map(([id, fi, pi, t, how]) => { const c = BY_ID.get(id); if (!c) return ''; const f = FINS[fi];
      return `<button class="hrow" data-char="${c.id}"${fi ? ` data-fin="${f.k}"` : ''} style="--tc:${TIER_HEX[c.t]}"><img src="${esc(c.img)}" alt="" loading="lazy"><span class="hn">${esc(c.name)}<small>${esc(seriesName(seriesOf(c)))}</small></span><span class="ht">${TIERS[c.t].name}</span><span class="hf fin-${f.k}">${fi ? f.name : ''}</span><span class="hp">${PACKS[pi]?.name || ''}${how === 1 ? ' · 神' : how === 2 ? ' · pity' : ''}</span><span class="hd">${new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span></button>`; }).join('')}</div>` : '<div class="empty">No pulls yet.</div>'}</section>`;
}
const NAV = [['#/', 'Home'], ['#/collection', 'Collection'], ['#/binder', 'Binder'], ['#/sets', 'Sets'], ['#/tradeup', 'Trade-up'], ['#/battle', 'Battle'], ['#/draft', 'Draft'], ['#/arcade', 'Arcade'], ['#/friends', 'Friends'], ['#/history', 'History'], ['#/profile', 'Profile']];
function route() {
  const [path, qs] = (location.hash.slice(1) || '/').split('?'), params = new URLSearchParams(qs || ''), parts = path.split('/').filter(Boolean);
  navRender(parts); checkUnlocks();
  refresh = () => {}; arcStop();
  if (parts[0] === 'ptstats' && typeof pageBetaStats === 'function') pageBetaStats();
  else if (typeof worldRoute === 'function' && worldRoute(parts, params)) { /* the street and the rooms (js/world.js) */ }
  else if (!parts.length) pageHome();
  else if (parts[0] === 'collection') pageCollection(params);
  else if (parts[0] === 'sets') pageSets();
  else if (parts[0] === 'set') pageSet(+parts[1]);
  else if (parts[0] === 'profile') pageProfile();
  else if (parts[0] === 'history') pageHistory();
  else if (parts[0] === 'binder') pageBinder();
  else if (parts[0] === 'tradeup') pageTradeup();
  else if (parts[0] === 'play') pagePlay();
  else if (parts[0] === 'share') pageShare(params);
  else if (['arcade', 'draft', 'battle'].includes(parts[0]) && !isUnl(parts[0])) pageLocked(parts[0]);
  else if (parts[0] === 'arcade') pageArcade(parts[1]);
  else if (parts[0] === 'draft') pageDraft(parts[1], parts[2]);
  else if (parts[0] === 'battle') pageBattle(parts[1], parts[2], params);
  else if (parts[0] === 'friends') pageFriends(parts[1]);
  else if (parts[0] === 'feedback') pageFeedback(params);
  else if (parts[0] === 'u') pageUser(parts[1]);
  else if (parts[0] === 'trade') pageTrade(parts[1], params);
  else main().innerHTML = '<div class="empty">Page not found. <a href="#/">Go home</a></div>';
  if (!parts.length) refresh = pageHome;
  else if (parts[0] === 'profile') refresh = pageProfile;
  tourAfterRoute(parts); window.SCENE?.wake();
  document.title = `SHŌKAN · ${NAV_GROUPS.find((g) => g.keys.includes(parts[0] || ''))?.t || 'Anime gacha'}`;
}
let lastPath = '';
addEventListener('hashchange', () => { const p = location.hash.split('?')[0]; if (p !== lastPath) scrollTo(0, 0); lastPath = p; route(); });

// speed: cards scrolled out of view pause their foil and border animations
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('zz', !e.isIntersecting)), { rootMargin: '120px' });
  let ioQ = 0; // one scan per frame, however many nodes were added
  new MutationObserver(() => { if (!ioQ) ioQ = requestAnimationFrame(() => { ioQ = 0; for (const c of document.querySelectorAll('.card:not([data-io])')) { c.dataset.io = 1; io.observe(c); } }); }).observe(document.body, { childList: true, subtree: true });
}
// visual test hook (only with ?fxtest=1 in the address)
if (/[?&]fxtest=1/.test(location.search)) window.__fx = { specialReveal, fxCanvas, BY_ID, CHARS };
// ---------- start ----------
seasonCheck(); route(); tickShards(); setInterval(tickShards, 1000); setTimeout(checkAch, 500);
if (S.econGift) { delete S.econGift; persist(); setTimeout(() => toast('Packs now cost shards. Here’s 1,000 欠片 to start you off.'), 1200); }
addEventListener('pointerdown', () => sfx.unlock(), { once: true });
window.__bootDone?.();
