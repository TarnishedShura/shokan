/* SHŌKAN · Firebase: accounts, cloud save, friends, trades, profile look, activity feed. Plain scripts sharing one scope: load order is set in index.html. */
'use strict';
// ---------- online: accounts, cloud save, friends, trades (Firebase) ----------
const FB_CFG = { apiKey: 'AIzaSyCDW00OAuFBXUxyYNSjkd3flNw5I5hNVcY', authDomain: 'shokan-5e935.firebaseapp.com', projectId: 'shokan-5e935', storageBucket: 'shokan-5e935.firebasestorage.app', messagingSenderId: '90428540607', appId: '1:90428540607:web:2d877c8e2386236920a80a' };
const FBV = '10.14.1', EMU = /[?&]emu=1/.test(location.search);
const EMU_CFG = { apiKey: 'demo-key', authDomain: 'localhost', projectId: 'demo-shokan' };
var fb = null, auth = null, db = null, me = null, prof = null, fbReady = false, fbErr = '';
var friends = [], inbox = { req: [], tradesIn: [], tradesOut: [] }, unsub = [];
const DEV = (() => { try { let d = localStorage.getItem('shokan-dev'); if (!d) { d = Math.random().toString(36).slice(2, 10); localStorage.setItem('shokan-dev', d); } return d; } catch { return 'x'; } })();
const cfgOK = () => !!(EMU ? EMU_CFG : FB_CFG);
const signedIn = () => !!(me && prof?.name);
const loadJS = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load')); document.head.append(s); });
async function fbInit() {
  if (!cfgOK() || (!hosted && !EMU)) return;
  try {
    for (const m of ['app', 'auth', 'firestore']) await loadJS(`https://www.gstatic.com/firebasejs/${FBV}/firebase-${m}-compat.js`);
    fb = window.firebase; fb.initializeApp(EMU ? EMU_CFG : FB_CFG); auth = fb.auth(); db = fb.firestore();
    if (EMU) { auth.useEmulator('http://localhost:9099', { disableWarnings: true }); db.useEmulator('localhost', 8080); }
    auth.getRedirectResult().catch((e) => { if (e?.code && !/no-auth-event/.test(e.code)) toast('Sign-in didn’t finish. Try again, or open the site in Safari or Chrome.', true); });
    loadRatingOverrides();
    auth.onAuthStateChanged(async (u) => {
      unsub.forEach((f) => f()); unsub = []; me = u; prof = null; friends = []; inbox = { req: [], tradesIn: [], tradesOut: [] };
      if (u) { try { const d = await db.doc(`users/${u.uid}`).get(); prof = d.exists ? d.data() : null; if (signedIn()) await afterLogin(); } catch (e) { fbErr = e.message; } }
      fbReady = true; acctChip(); tickShards(); if (isDev() && !/^#\/(battle\/|draft\/)/.test(location.hash)) route(); else if (/^#\/(friends|feedback|u|trade|draft$|draft\/(answer|r)\/|battle$|battle\/duel\/)/.test(location.hash)) route();
    });
    if (EMU) window.__shokanTest = { signIn: (email) => auth.createUserWithEmailAndPassword(email, 'test1234').catch(() => auth.signInWithEmailAndPassword(email, 'test1234')), signOut: () => auth.signOut() };
  } catch (e) { fbErr = 'Couldn’t reach the online service. Check your connection.'; fbReady = true; acctChip(); }
}
// apps like TikTok, Instagram and the Google app open links in their own browser, where Google sign-in is blocked
const inAppBrowser = () => /GSA\/|FBAN|FBAV|Instagram|musical_ly|Bytedance|TikTok|Snapchat|Line\/|Twitter|Discord/i.test(navigator.userAgent);
function inAppHelp() {
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal beta" role="dialog" aria-modal="true"><h2 style="margin:0">Open in your browser to sign in</h2>
    <p>Google sign-in doesn't work inside this app's built-in browser. Open SHŌKAN in Safari or Chrome to sign in. You can keep playing here without an account, and your progress saves on this device.</p>
    <div class="row"><button class="btn neon" data-copy>Copy link</button><button class="btn" data-x>Close</button></div>
    <p class="muted small">Tip: tap ••• or the share icon, then "Open in browser".</p></div>`;
  document.body.append(bg);
  bg.addEventListener('click', async (e) => {
    if (e.target === bg || e.target.closest('[data-x]')) bg.remove();
    if (e.target.closest('[data-copy]')) { try { await navigator.clipboard.writeText(location.origin + location.pathname); toast('Link copied. Paste it in Safari or Chrome.'); } catch { toast(location.origin + location.pathname); } }
  });
}
async function signIn() {
  if (inAppBrowser()) return inAppHelp();
  const p = new fb.auth.GoogleAuthProvider();
  try { await auth.signInWithPopup(p); }
  catch (e) {
    if (/popup-closed|cancelled-popup/.test(e.code || '')) return;
    if (/popup-blocked|operation-not-supported/.test(e.code || '')) { try { await auth.signInWithRedirect(p); } catch (e2) { toast(e2.message, true); } }
    else toast(e.message, true);
  }
}
function acctChip() {
  let b = $('#acctBtn');
  if (!b) { b = document.createElement('a'); b.id = 'acctBtn'; b.className = 'acct-btn'; b.href = '#/friends'; $('#musBtn').before(b); }
  const n = inbox.req.length + inbox.tradesIn.filter((t) => t.status === 'pending').length;
  b.innerHTML = signedIn() ? `${avHTML(look(), prof.name)}<span class="an">${esc(prof.name)}</span>${n ? `<i>${n}</i>` : ''}` : '<span class="an">Sign in</span>';
  b.hidden = !cfgOK() || (!hosted && !EMU);
  setBadge('#/friends', n);
}

// ----- cloud save -----
var upT = 0, applying = false;
// auto-save: upload 12s after the last change, but never wait more than a minute while you keep playing
var dirtySince = 0;
function cloudDirty() { if (applying) return; S.editedAt = Date.now(); if (me && prof && prof.name) { dirtySince ||= Date.now(); clearTimeout(upT); upT = setTimeout(syncUp, Math.max(0, Math.min(12000, dirtySince + 60000 - Date.now()))); } }
function invMap() { const m = {}; for (const id in S.owned) { const o = S.owned[id]; if (tot(o)) m[(+id).toString(36)] = FINS.map((f) => o[f.k] || 0).join(','); } return m; }
function publicStats() {
  const st = stats();
  return { unique: st.unique, points: st.score, sets: st.sets, packs: S.packs, divines: ownedInTier(6), mythics: ownedInTier(5), ach: Object.keys(S.ach || {}).length, elo: S.draft?.elo || 1000, belo: S.btl?.elo || 1000, tower: typeof towerTotal === 'function' ? towerTotal() : S.tower?.best || 0, lv5: CHARS.reduce((a, c) => a + (lvlOf(own(c)) >= 5 ? 1 : 0), 0) };
}
async function syncUp() {
  if (!signedIn()) return; clearTimeout(upT);
  const t = Date.now(); S.syncedAt = t; dirtySince = 0;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(S));
    const batch = db.batch();
    batch.set(db.doc(`saves/${me.uid}`), { data: JSON.stringify(S), updated: t, device: DEV });
    batch.set(db.doc(`users/${me.uid}`), { stats: publicStats(), look: look(), draft: draftPublic(), recent: recentPulls(), showcase: S.showcase || [], bounty: (S.bounty || []).map((b) => ({ id: b.id, f: b.f })), inv: invMap(), updated: t }, { merge: true });
    await batch.commit();
  } catch (e) { console.warn('sync failed', e); }
}
function adopt(data) {
  applying = true;
  const keep = S.settings; S = Object.assign(blank(), JSON.parse(data)); S.settings = Object.assign(blank().settings, keep); migrate();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* ignore */ }
  applying = false; applyCos(); tickShards(); route();
}
async function syncDown(ask = true) {
  const d = await db.doc(`saves/${me.uid}`).get();
  if (!d.exists) return syncUp();
  const r = d.data(), mine = S.syncedAt || 0;
  if (r.updated <= mine) { if ((S.editedAt || 0) > mine) syncUp(); return; }
  const remote = JSON.parse(r.data), localChanged = (S.editedAt || 0) > mine && (S.packs || 0) > 0;
  if (!localChanged) { adopt(r.data); S.syncedAt = r.updated; persist(); toast('☁ Loaded your cloud save'); return; }
  if (!ask) return;
  const ru = Object.values(remote.owned || {}).filter((o) => tot(o)).length, lu = stats().unique;
  const box = document.createElement('div'); box.className = 'modal-bg';
  box.innerHTML = `<div class="modal pick-save" role="dialog" aria-modal="true"><h2>Which save do you want to keep?</h2><p class="muted">This device and your account both have progress. Pick one: the other is replaced.</p>
    <div class="save-opts"><button class="btn" data-pick="cloud"><b>☁ Account save</b><span>${fmt(ru)} characters · ${fmt(remote.packs || 0)} packs<br>saved ${dateStr(r.updated)}</span></button>
    <button class="btn" data-pick="local"><b>💻 This device</b><span>${fmt(lu)} characters · ${fmt(S.packs || 0)} packs</span></button></div></div>`;
  document.body.append(box);
  await new Promise((res) => $$('[data-pick]', box).forEach((b) => (b.onclick = async () => {
    box.remove();
    if (b.dataset.pick === 'cloud') { adopt(r.data); S.syncedAt = r.updated; persist(); } else await syncUp();
    res();
  })));
}
addEventListener('pagehide', () => { if (signedIn() && (S.editedAt || 0) > (S.syncedAt || 0)) syncUp(); });
document.addEventListener('visibilitychange', () => { if (!signedIn()) return; if (document.visibilityState === 'hidden') { if ((S.editedAt || 0) > (S.syncedAt || 0)) syncUp(); } else syncDown(false).catch(() => {}); });

// ----- after login: listeners -----
async function afterLogin() {
  await syncDown();
  drListen();
  duelListen();
  fbListen();
  unsub.push(db.collection('requests').where('to', '==', me.uid).onSnapshot((q) => { inbox.req = q.docs.map((d) => ({ id: d.id, ...d.data() })); acctChip(); if (location.hash.startsWith('#/friends')) refresh(); }));
  unsub.push(db.collection(`users/${me.uid}/friends`).onSnapshot(() => loadFriends()));
  unsub.push(db.collection('trades').where('to', '==', me.uid).onSnapshot((q) => { inbox.tradesIn = q.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.t - a.t); acctChip(); if (location.hash.startsWith('#/friends')) refresh(); }));
  unsub.push(db.collection('trades').where('from', '==', me.uid).onSnapshot((q) => { inbox.tradesOut = q.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.t - a.t); settleOutgoing(); if (location.hash.startsWith('#/friends')) refresh(); }));
}
async function loadFriends() {
  const q = await db.collection(`users/${me.uid}/friends`).get();
  const docs = await Promise.all(q.docs.map((d) => db.doc(`users/${d.id}`).get()));
  friends = docs.filter((d) => d.exists).map((d) => ({ uid: d.id, ...d.data() }));
  if (/^#\/(friends|trade)/.test(location.hash)) refresh();
}

// ----- usernames and friends -----
const NAME_RE = /^[A-Za-z0-9_]{3,16}$/;
async function claimName(name) {
  if (!NAME_RE.test(name)) throw new Error('Use 3–16 letters, numbers or _');
  const lower = name.toLowerCase();
  await db.runTransaction(async (tx) => {
    const n = await tx.get(db.doc(`usernames/${lower}`));
    if (n.exists) throw new Error('That username is taken');
    tx.set(db.doc(`usernames/${lower}`), { uid: me.uid });
    tx.set(db.doc(`users/${me.uid}`), { name, nameLower: lower, created: Date.now() }, { merge: true });
  });
  prof = { ...(prof || {}), name, nameLower: lower };
  await afterLogin(); acctChip();
}
async function findUser(name) { const d = await db.doc(`usernames/${name.trim().toLowerCase()}`).get(); return d.exists ? d.data().uid : null; }
async function sendRequest(name) {
  const uid = await findUser(name);
  if (!uid) throw new Error(`No player called “${name}”`);
  if (uid === me.uid) throw new Error('That’s you!');
  if (friends.some((f) => f.uid === uid)) throw new Error('You’re already friends');
  const back = inbox.req.find((r) => r.from === uid);
  if (back) return acceptRequest(back);
  const u = (await db.doc(`users/${uid}`).get()).data();
  await db.doc(`requests/${me.uid}_${uid}`).set({ from: me.uid, to: uid, fromName: prof.name, toName: u.name, t: Date.now() });
  toast(`Friend request sent to ${u.name}`);
}
async function acceptRequest(r) {
  const b = db.batch(), t = Date.now();
  b.set(db.doc(`users/${me.uid}/friends/${r.from}`), { since: t });
  b.set(db.doc(`users/${r.from}/friends/${me.uid}`), { since: t });
  b.delete(db.doc(`requests/${r.id || r.from + '_' + me.uid}`));
  await b.commit(); toast(`You and ${r.fromName} are now friends`); sfx.setDone();
}
async function removeFriend(uid) { const b = db.batch(); b.delete(db.doc(`users/${me.uid}/friends/${uid}`)); b.delete(db.doc(`users/${uid}/friends/${me.uid}`)); await b.commit(); }

// ----- trades: your offered cards are held until the trade finishes -----
const invOf = (u, id) => { const s = u.inv?.[(+id).toString(36)]; return s ? s.split(',').map(Number) : null; };
const takeCopy = (id, f) => { const o = S.owned[id]; if (!o || !o[f] || tot(o) <= 1) return false; o[f]--; if (!o[f] && pinned(+id, f)) togglePin(+id, f); return true; };
async function sendTrade(to, give, want) {
  if (!give.length && !want.length) throw new Error('Add at least one card');
  for (const g of give) { const o = own(BY_ID.get(g.id)); if (!o?.[g.f]) throw new Error('You don’t own one of those cards anymore'); }
  for (const g of give) takeCopy(g.id, g.f);
  persist();
  await db.collection('trades').add({ from: me.uid, to: to.uid, fromName: prof.name, toName: to.name, give, want, status: 'pending', t: Date.now() });
  await syncUp(); toast(`Trade sent to ${to.name}`); sfx.done();
}
async function answerTrade(t, yes) {
  if (yes) {
    for (const w of t.want) { const o = own(BY_ID.get(w.id)); if (!o?.[w.f] || tot(o) <= 1) { toast('You no longer have a spare copy of one of the cards they asked for', true); return; } }
    t.want.forEach((w) => takeCopy(w.id, w.f)); t.give.forEach((g) => addCard(BY_ID.get(g.id), g.f, `${t.want.length ? 'Traded' : 'Gift'} from ${t.fromName}`));
    S.trades2 = (S.trades2 || 0) + 1;
  }
  await db.doc(`trades/${t.id}`).update({ status: yes ? 'accepted' : 'declined', doneT: Date.now() });
  persist(); await syncUp(); checkAch();
  toast(yes ? `🤝 Trade with ${t.fromName} done` : 'Trade declined'); if (yes) sfx.setDone();
}
async function cancelTrade(t) { await db.doc(`trades/${t.id}`).update({ status: 'cancelled', doneT: Date.now() }); }
var settling = false;
async function settleOutgoing() {
  if (settling) return; settling = true;
  try {
    for (const t of inbox.tradesOut) {
      if (t.status === 'pending' || t.fromDone) continue;
      if (t.status === 'accepted') { t.want.forEach((w) => addCard(BY_ID.get(w.id), w.f, `Traded from ${t.toName}`)); S.trades2 = (S.trades2 || 0) + 1; toast(`🤝 ${t.toName} accepted your trade`); sfx.setDone(); }
      else t.give.forEach((g) => addCard(BY_ID.get(g.id), g.f));
      t.fromDone = true; await db.doc(`trades/${t.id}`).update({ fromDone: true });
      persist(); checkAch();
    }
    await syncUp();
  } finally { settling = false; }
}
ACH.push({ id: 'trade1', name: 'Deal!', desc: 'Complete a trade with a friend', reward: 200, test: () => (S.trades2 || 0) >= 1 });

// ----- pages -----
const mini = (x) => { const c = BY_ID.get(x.id); return c ? `<div class="mini" title="${esc(c.name)} · ${FIN[x.f].name}">${cardHTML(c, { fin: x.f, tag: 'div' })}</div>` : ''; };
const finTags = (arr) => FINS.map((f, i) => (arr[i] ? `<span class="tag fin-${f.k}${f.k === 'h' ? ' holo' : ''}">${f.k === 'n' ? 'Normal' : f.name} ×${arr[i]}</span>` : '')).join('');
function pageFriends(sub) {
  if (!cfgOK() || (!hosted && !EMU)) { main().innerHTML = '<h1>Friends</h1><p class="sub">Online features turn on once the site is online with its account service set up.</p>'; return; }
  if (!fbReady) { main().innerHTML = '<h1>Friends</h1><p class="muted">Connecting…</p>'; return; }
  if (fbErr && !me) { main().innerHTML = `<h1>Friends</h1><p class="sub">${esc(fbErr)}</p>`; return; }
  if (!me) {
    main().innerHTML = `<h1>Friends</h1><section class="section panel signin"><h2>Play with friends</h2><p class="muted">Sign in to sync your collection across devices, add friends, visit their profiles, trade cards and climb the leaderboard.</p><button class="btn neon" id="gsign">Sign in with Google</button></section>`;
    $('#gsign').onclick = signIn; return;
  }
  if (!prof?.name) {
    main().innerHTML = `<h1>Pick a username</h1><section class="section panel"><p class="muted">Friends find you by this name. 3–16 letters, numbers or _.</p><form class="row" id="nameF"><input class="field" id="nameIn" maxlength="16" autocomplete="off" placeholder="e.g. TarnishedShura" style="flex:1 1 220px"><button class="btn neon">Claim it</button></form><p class="muted small">Your current collection will be saved to your account.</p></section>`;
    $('#nameF').onsubmit = async (e) => { e.preventDefault(); try { await claimName($('#nameIn').value.trim()); toast(`Welcome, ${prof.name}!`); route(); } catch (err) { toast(err.message, true); } };
    return;
  }
  const keep = { add: $('#addIn')?.value || '', mk: $('#mkQ')?.value || '', focus: document.activeElement?.id };
  const tab = sub || 'friends', reqs = inbox.req, tin = inbox.tradesIn.filter((t) => t.status === 'pending'), tout = inbox.tradesOut.filter((t) => t.status === 'pending');
  const tabs = [['friends', 'Friends'], ['trades', `Trades${tin.length ? ` (${tin.length})` : ''}`], ['market', 'Card market'], ['board', 'Leaderboard']];
  let body = '';
  if (tab === 'friends') body = `<section class="section panel"><form class="row" id="addF"><input class="field" id="addIn" placeholder="Add a friend by username" autocomplete="off" style="flex:1 1 220px"><button class="btn neon">Send request</button></form>
      ${reqs.length ? `<div class="reqs">${reqs.map((r) => `<div class="req"><b>${esc(r.fromName)}</b> wants to be friends<span class="row"><button class="btn sm neon" data-acc="${r.from}">Accept</button><button class="btn sm" data-dec="${r.from}">Decline</button></span></div>`).join('')}</div>` : ''}</section>
    ${feedHTML()}<section class="section"><h2>Your friends</h2><div class="flist">${friends.length ? friends.map((f) => `<div class="fcard"><a href="#/u/${f.uid}" class="fhead">${avHTML(f.look, f.name, 'big')}<span><b>${esc(f.name || '…')}</b><small class="muted">${fmt(f.stats?.unique || 0)} characters · ${fmt(f.stats?.points || 0)} pts</small></span></a>
        <div class="fshow">${(f.showcase || []).slice(0, 3).map(mini).join('')}</div><div class="row"><a class="btn sm" href="#/u/${f.uid}">Profile</a><a class="btn sm neon" href="#/trade/${f.uid}">Trade</a><button class="btn sm" data-unf="${f.uid}" title="Remove friend">✕</button></div></div>`).join('') : '<p class="muted">No friends yet. Send a request above: your friend needs to sign in and pick a username first.</p>'}</div></section>`;
  else if (tab === 'trades') {
    const row = (t, dir) => `<div class="trow ${t.status}"><div class="tside"><span class="muted small">${dir === 'in' ? `${esc(t.fromName)} ${t.want.length ? 'gives' : 'sent you a gift 🎁'}` : 'You give'}</span><div class="tcards">${(dir === 'in' ? t.give : t.give).map(mini).join('') || '<span class="muted small">nothing</span>'}</div></div><span class="tarrow">⇄</span>
      <div class="tside"><span class="muted small">${dir === 'in' ? 'You give' : `${esc(t.toName)} gives`}</span><div class="tcards">${t.want.map(mini).join('') || '<span class="muted small">nothing</span>'}</div></div>
      <div class="tact">${t.status !== 'pending' ? `<span class="tstat">${t.status}</span>` : dir === 'in' ? `<button class="btn sm neon" data-tyes="${t.id}">Accept</button><button class="btn sm" data-tno="${t.id}">Decline</button>` : `<span class="muted small">waiting…</span><button class="btn sm" data-tcan="${t.id}">Cancel</button>`}</div></div>`;
    const done = [...inbox.tradesIn, ...inbox.tradesOut].filter((t) => t.status !== 'pending').sort((a, b) => (b.doneT || b.t) - (a.doneT || a.t)).slice(0, 10);
    body = `<section class="section"><h2>Incoming</h2>${tin.length ? tin.map((t) => row(t, 'in')).join('') : '<p class="muted">No trade offers right now.</p>'}</section>
      <section class="section"><h2>Sent</h2>${tout.length ? tout.map((t) => row(t, 'out')).join('') : '<p class="muted">Open a friend and press Trade to make an offer. Cards you offer are held until they answer.</p>'}</section>
      ${done.length ? `<section class="section"><h2>Recent</h2>${done.map((t) => row(t, t.to === me.uid ? 'in' : 'out')).join('')}</section>` : ''}`;
  } else if (tab === 'market') {
    const wants = []; for (const f of friends) for (const b of f.bounty || []) { const c = BY_ID.get(b.id), o = own(c); if (c && o && tot(o) > 1 && (b.f === 'n' ? true : o[b.f] > 0)) wants.push({ f, b, c }); }
    const mine = []; for (const b of S.bounty || []) for (const f of friends) { const v = invOf(f, b.id); if (v && v.reduce((a, x) => a + x, 0) > 1 && (b.f === 'n' || v[FIN[b.f].i])) mine.push({ f, b, c: BY_ID.get(b.id), v }); }
    body = `<section class="section panel"><h2>Find a card</h2><input class="field" id="mkQ" placeholder="Search a character to see which friends have it" autocomplete="off" style="width:100%"><div id="mkRes"></div></section>
      <section class="section"><h2>🎯 Friends who have cards you’re hunting</h2>${mine.length ? `<div class="mk">${mine.map((x) => `<div class="mk-row">${mini({ id: x.c.id, f: x.b.f === 'n' ? 'n' : x.b.f })}<div><b>${esc(x.c.name)}</b><span class="muted small">${esc(x.f.name)} has ${finTags(x.v)}</span></div><a class="btn sm neon" href="#/trade/${x.f.uid}?want=${x.c.id}.${x.b.f === 'n' ? 'n' : x.b.f}">Ask for it</a></div>`).join('')}</div>` : '<p class="muted">None of your friends have spares of your hunted cards yet.</p>'}</section>
      <section class="section"><h2>Friends hunting cards you have</h2>${wants.length ? `<div class="mk">${wants.map((x) => `<div class="mk-row">${mini({ id: x.c.id, f: x.b.f === 'n' ? bestFin(own(x.c)) : x.b.f })}<div><b>${esc(x.c.name)}</b><span class="muted small">${esc(x.f.name)} is hunting ${x.b.f === 'n' ? 'any copy' : FIN[x.b.f].name}</span></div><a class="btn sm" href="#/trade/${x.f.uid}?give=${x.c.id}.${x.b.f === 'n' ? bestFin(own(x.c)) : x.b.f}">Offer it</a></div>`).join('')}</div>` : '<p class="muted">Nobody is hunting your spares right now.</p>'}</section>`;
  } else {
    const all = [{ uid: me.uid, name: prof.name, stats: publicStats(), look: look() }, ...friends];
    const cols = [['points', 'Points'], ['unique', 'Characters'], ['divines', 'Divines'], ['lv5', '5★ cards'], ['packs', 'Packs'], ['elo', 'Draft rating'], ['belo', 'Battle rating'], ['tower', 'Tower floors']];
    const key = board.k; all.sort((a, b) => (b.stats?.[key] || 0) - (a.stats?.[key] || 0));
    body = `<section class="section"><div class="row">${cols.map(([k, n]) => `<button class="chip" data-lb="${k}" aria-pressed="${k === key}">${n}</button>`).join('')}</div>
      <div class="board">${all.map((u, i) => `<a class="brow${u.uid === me.uid ? ' me' : ''}" href="#/u/${u.uid}"><span class="bpos">${i + 1}</span>${avHTML(u.look, u.name)}<b>${esc(u.name || '…')}</b><span class="bval">${fmt(u.stats?.[key] || 0)}</span></a>`).join('')}</div></section>`;
  }
  main().innerHTML = `<div class="sec-head"><h1>Friends</h1><span class="muted">Signed in as <b>${esc(prof.name)}</b> · <a href="#" id="sout">sign out</a></span></div>
    <div class="row section">${tabs.map(([k, n]) => `<a class="chip" href="#/friends/${k}" aria-pressed="${k === tab}">${n}</a>`).join('')}</div>${body}`;
  $('#sout').onclick = async (e) => { e.preventDefault(); await syncUp(); await auth.signOut(); toast('Signed out. Your collection stays on this device.'); };
  $('#addF')?.addEventListener('submit', async (e) => { e.preventDefault(); try { await sendRequest($('#addIn').value); $('#addIn').value = ''; } catch (err) { toast(err.message, true); } });
  $$('[data-acc]').forEach((b) => (b.onclick = () => acceptRequest(inbox.req.find((r) => r.from === b.dataset.acc)).catch((e) => toast(e.message, true))));
  $$('[data-dec]').forEach((b) => (b.onclick = () => db.doc(`requests/${b.dataset.dec}_${me.uid}`).delete()));
  $$('[data-unf]').forEach((b) => (b.onclick = () => { if (b.dataset.sure) removeFriend(b.dataset.unf).then(loadFriends); else { b.dataset.sure = 1; b.textContent = 'Remove?'; } }));
  $$('[data-tyes]').forEach((b) => (b.onclick = () => answerTrade(inbox.tradesIn.find((t) => t.id === b.dataset.tyes), true).catch((e) => toast(e.message, true))));
  $$('[data-tno]').forEach((b) => (b.onclick = () => answerTrade(inbox.tradesIn.find((t) => t.id === b.dataset.tno), false)));
  $$('[data-tcan]').forEach((b) => (b.onclick = () => cancelTrade(inbox.tradesOut.find((t) => t.id === b.dataset.tcan))));
  $$('[data-lb]').forEach((b) => (b.onclick = () => { board.k = b.dataset.lb; pageFriends('board'); }));
  $('#mkQ')?.addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase(), out = $('#mkRes');
    if (q.length < 2) { out.innerHTML = ''; return; }
    const hits = CHARS.filter((c) => nameHit(c, q)).slice(0, 8);
    out.innerHTML = hits.map((c) => { const who = friends.map((f) => ({ f, v: invOf(f, c.id) })).filter((x) => x.v); return `<div class="mk-row">${mini({ id: c.id, f: 'n' })}<div><b>${esc(c.name)}</b><span class="muted small">${who.length ? who.map((x) => `${esc(x.f.name)}: ${finTags(x.v)}`).join('<br>') : 'No friends own this one'}</span></div>${who.length ? `<a class="btn sm" href="#/trade/${who[0].f.uid}?want=${c.id}.n">Trade</a>` : ''}</div>`; }).join('') || '<p class="muted">No matches.</p>';
  });
  if ($('#addIn')) $('#addIn').value = keep.add;
  if ($('#mkQ') && keep.mk) { $('#mkQ').value = keep.mk; $('#mkQ').dispatchEvent(new Event('input')); }
  if (keep.focus && $('#' + keep.focus)) $('#' + keep.focus).focus();
  refresh = () => pageFriends(tab);
}
const board = { k: 'points' };
async function pageUser(uid) {
  if (!signedIn()) { location.hash = '#/friends'; return; }
  main().innerHTML = '<p class="muted">Loading…</p>';
  const d = uid === me.uid ? { exists: true, data: () => ({ name: prof.name, stats: publicStats(), showcase: S.showcase, bounty: S.bounty, look: look() }) } : await db.doc(`users/${uid}`).get();
  if (!d.exists) { main().innerHTML = '<div class="empty">Player not found.</div>'; return; }
  const u = d.data(), st = u.stats || {}, isFriend = friends.some((f) => f.uid === uid);
  main().innerHTML = `<div class="sec-head"><div class="uhead ubanner" style="background:${bannerBg(u.look?.banner)}">${avHTML(u.look, u.name, 'huge')}<div><h1>${esc(u.name)}</h1>${u.look?.title ? `<span class="ptitle">${esc(u.look.title)}</span>` : ''}<p class="sub">${fmt(st.unique || 0)} characters · ${fmt(st.points || 0)} points · ${fmt(st.ach || 0)} achievements</p></div></div>${isFriend ? `<a class="btn neon" href="#/trade/${uid}">Trade</a>` : ''}</div>
    <div class="section stats">${[['Divines', st.divines], ['Mythics', st.mythics], ['Sets complete', st.sets], ['5★ cards', st.lv5], ['Packs opened', st.packs]].map(([n, v]) => `<div class="stat"><b>${fmt(v || 0)}</b><span>${n}</span></div>`).join('')}</div>
    <section class="section"><h2>Showcase</h2><div class="shelf">${(u.showcase || []).map((x, i) => `<div class="shelf-slot" style="--d:${i}">${mini(x)}</div>`).join('') || '<p class="muted">Nothing on the shelf yet.</p>'}</div></section>
    <section class="section"><h2>🎯 Hunting</h2><div class="scroller">${(u.bounty || []).map((b) => `<div class="hunt-item">${mini({ id: b.id, f: b.f === 'n' ? 'n' : b.f })}<div class="hunt-meta"><span>${finLabel(b.f)}</span></div></div>`).join('') || '<p class="muted">Not hunting anything.</p>'}</div></section>`;
}
async function pageTrade(uid, params) {
  if (!signedIn()) { location.hash = '#/friends'; return; }
  const f = friends.find((x) => x.uid === uid);
  if (!f) { main().innerHTML = '<div class="empty">You can only trade with friends. <a href="#/friends">Back</a></div>'; return; }
  const give = [], want = [], MAX = 5;
  const pre = (s, arr) => { if (!s) return; const [id, fk] = s.split('.'); if (BY_ID.get(+id) && FIN[fk]) arr.push({ id: +id, f: fk }); };
  pre(params.get('give'), give); pre(params.get('want'), want);
  const q = { mine: '', theirs: '' };
  const myList = () => ownedStacks().filter((x) => tot(own(x.c)) > 1 && (!q.mine || nameHit(x.c, q.mine)))
    .sort((a, b) => b.c.t - a.c.t || FIN[b.fin].i - FIN[a.fin].i).slice(0, lim.mine);
  const theirList = () => { const out = []; for (const k in f.inv || {}) { const c = BY_ID.get(parseInt(k, 36)); if (!c || (q.theirs && !nameHit(c, q.theirs))) continue; const v = f.inv[k].split(',').map(Number); if (v.reduce((a, x) => a + x, 0) < 2) continue; FINS.forEach((fn, i) => { if (v[i]) out.push({ c, fin: fn.k, count: v[i] }); }); } return out.sort((a, b) => b.c.t - a.c.t || FIN[b.fin].i - FIN[a.fin].i).slice(0, lim.theirs); };
  const lim = { mine: 48, theirs: 48 };
  const pick = (x) => `<button class="tpick" data-id="${x.c.id}" data-f="${x.fin}">${cardHTML(x.c, { fin: x.fin, tag: 'div', count: x.count })}</button>`;
  const draw = () => {
    main().innerHTML = `<div class="sec-head"><h1>Trade with ${esc(f.name)}</h1><a class="btn sm" href="#/friends/trades">← Trades</a></div>
      <div class="tbuild"><div class="tbox"><h2>You give <span class="muted small">${give.length}/${MAX}</span></h2><div class="tcards">${give.map(mini).join('') || '<span class="muted small">Pick from your spares below</span>'}</div></div><span class="tarrow">⇄</span>
        <div class="tbox"><h2>You get <span class="muted small">${want.length}/${MAX}</span></h2><div class="tcards">${want.map(mini).join('') || '<span class="muted small">Pick from their cards below</span>'}</div></div></div>
      <div class="row" style="justify-content:center"><button class="btn neon" id="tsend" ${give.length + want.length ? '' : 'disabled'}>${give.length && !want.length ? '🎁 Send gift' : 'Send offer'}</button><button class="btn" id="tclear">Clear</button></div>
      <div class="tpickers"><section><h2>Your spares</h2><input class="field" id="tqm" placeholder="Search your cards" value="${esc(q.mine)}"><div class="tgrid" id="tgm">${myList().map(pick).join('') || '<p class="muted">No spare copies.</p>'}</div><button class="btn sm tmore" data-more="mine">Show more</button></section>
        <section><h2>${esc(f.name)}’s spares</h2><input class="field" id="tqt" placeholder="Search their cards" value="${esc(q.theirs)}"><div class="tgrid" id="tgt">${theirList().map(pick).join('') || '<p class="muted">Nothing to show.</p>'}</div><button class="btn sm tmore" data-more="theirs">Show more</button></section></div>
      <p class="muted small" style="text-align:center">Only spare copies show: everyone always keeps at least one copy of each character. Your offered cards are held until ${esc(f.name)} answers.</p>`;
    const toggle = (arr, el) => { const id = +el.dataset.id, fk = el.dataset.f, i = arr.findIndex((x) => x.id === id && x.f === fk); if (i >= 0) arr.splice(i, 1); else if (arr.length < MAX) arr.push({ id, f: fk }); else toast(`Up to ${MAX} cards each side`, true); sfx.tap(); draw(); };
    $$('#tgm .tpick').forEach((b) => (b.onclick = () => toggle(give, b))); $$('#tgt .tpick').forEach((b) => (b.onclick = () => toggle(want, b)));
    $$('.tbox .mini').forEach((m, i) => (m.onclick = () => { const all = [...give, ...want], x = all[i]; const arr = i < give.length ? give : want; arr.splice(arr.indexOf(x), 1); draw(); }));
    let qt; $('#tqm').oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { q.mine = e.target.value.toLowerCase(); draw(); $('#tqm').focus(); }, 300); };
    $('#tqt').oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { q.theirs = e.target.value.toLowerCase(); draw(); $('#tqt').focus(); }, 300); };
    $$('[data-more]').forEach((b) => (b.onclick = () => { lim[b.dataset.more] += 48; draw(); }));
    $('#tclear').onclick = () => { give.length = 0; want.length = 0; draw(); };
    $('#tsend').onclick = async () => { try { await sendTrade(f, give.slice(), want.slice()); location.hash = '#/friends/trades'; } catch (e) { toast(e.message, true); } };
  };
  draw();
}
fbInit();

// ---------- card titles: labels a card earns from how you got it ----------
function addTitle(c, t) { const o = own(c); if (!o) return; o.tt ||= []; if (!o.tt.includes(t)) { o.tt.unshift(t); o.tt.length = Math.min(o.tt.length, 6); } }
const titlesHTML = (c) => { const tt = own(c)?.tt || []; return tt.length ? `<div class="ctitles">${tt.map((t) => `<span class="ctitle">${esc(t)}</span>`).join('')}</div>` : ''; };

// ---------- AniList bio in the card popup ----------
const BIO = new Map();
async function bioOf(id) {
  if (BIO.has(id)) return BIO.get(id);
  try {
    const r = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query: 'query($id:Int){Character(id:$id){description}}', variables: { id } }) });
    let d = (await r.json()).data?.Character?.description || '';
    d = d.replace(/~![\s\S]*?!~/g, '').replace(/<[^>]+>/g, ' ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/__|\*\*|[_*]/g, '').replace(/^\s*[\w ]+:.*$/gm, '').replace(/\s+/g, ' ').trim();
    { const ta = document.createElement('textarea'); ta.innerHTML = d; d = ta.value; }
    const s = d.match(/[^.!?]+[.!?]+/g) || (d ? [d] : []); let out = '';
    for (const x of s) { if ((out + x).length > 260 && out) break; out += x; }
    BIO.set(id, out.trim()); return out.trim();
  } catch { return ''; }
}
async function fillBio(bg, c) { const el = $('.bio', bg); if (!el) return; const t = await bioOf(c.id); if (!el.isConnected) return; el.innerHTML = t ? `${esc(t)} <a href="https://anilist.co/character/${c.id}" target="_blank" rel="noopener">More on AniList ↗</a>` : ''; el.classList.toggle('empty', !t); }

// ---------- profile look: avatar, banner, title ----------
const BANNERS = [
  ['neon', 'Neon city', 'linear-gradient(120deg, #2a0b30, #07101f 55%, #062a33)'], ['sakura', 'Sakura', 'linear-gradient(120deg, #5a1236, #b2386f 50%, #ffb7d5)'],
  ['dusk', 'Dusk', 'linear-gradient(120deg, #1e0b3a, #b24a2f 60%, #ffb02e)'], ['ocean', 'Deep sea', 'linear-gradient(120deg, #02121f, #06425e 55%, #22e4ff)'],
  ['ink', 'Manga ink', 'repeating-linear-gradient(135deg, #f1ebdc 0 14px, #e4dccb 14px 15px)'], ['gold', 'Gold foil', 'linear-gradient(120deg, #6b470c, #f6d77a 40%, #a87a1e 70%, #ffe9a6)'],
  ['void', 'Starfield', 'radial-gradient(circle at 20% 30%, #fff 0 1px, transparent 2px) 0 0 / 40px 40px, radial-gradient(60% 80% at 50% 50%, #2a1660, #05040c)'],
  ['prism', 'Prism', 'linear-gradient(120deg, #ff2e88, #ffe14d, #3dff9a, #22e4ff, #b66bff)'],
];
const look = () => (S.look ||= { avatar: null, avf: 'n', banner: 'neon', title: '' });
const bannerBg = (k) => (BANNERS.find((b) => b[0] === k) || BANNERS[0])[2];
function avHTML(lk, name, size = '') {
  const c = lk?.avatar ? BY_ID.get(lk.avatar) : null;
  return c ? `<span class="av img ${size}" style="background-image:url('${c.img}')"></span>` : `<span class="av ${size}">${esc((name || '?')[0].toUpperCase())}</span>`;
}
function setAvatar(c, fin) { const l = look(); l.avatar = c.id; l.avf = fin; persist(); toast(`${c.name} is now your avatar`); if (signedIn()) syncUp(); acctChip(); }
function lookHTML() {
  const l = look(), ach = ACH.filter((a) => S.ach?.[a.id]);
  return `<section class="section panel look"><div class="look-prev" style="background:${bannerBg(l.banner)}">${avHTML(l, signedIn() ? prof.name : 'You', 'huge')}<div><b>${esc(signedIn() ? prof.name : 'Your profile')}</b>${l.title ? `<span class="ptitle">${esc(l.title)}</span>` : ''}</div></div>
    <div class="look-opts"><div><span class="muted small">Banner</span><div class="row">${BANNERS.map(([k, n, bg]) => `<button class="bsw${k === l.banner ? ' on' : ''}" data-ban="${k}" title="${n}" style="background:${bg}"></button>`).join('')}</div></div>
      <div><span class="muted small">Title (from your achievements)</span><select class="select" id="ptitle"><option value="">No title</option>${[...ach.map((a) => a.name), ...(S.titles || [])].map((t) => `<option${t === l.title ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      <div><span class="muted small">Avatar</span><p class="muted small" style="margin:4px 0 0">Open any card you own and press <b>🖼 Make avatar</b>.</p></div></div></section>`;
}
// redraws only the look panel and wires it again, so every banner or title change shows (not just the first)
function redrawLook() { const el = $('.look'); if (!el) return; el.outerHTML = lookHTML(); wireLook(); acctChip(); }
function wireLook() {
  $$('[data-ban]').forEach((b) => (b.onclick = () => { look().banner = b.dataset.ban; persist(); sfx.tap(); if (signedIn()) syncUp(); redrawLook(); }));
  $('#ptitle')?.addEventListener('change', (e) => { look().title = e.target.value; persist(); if (signedIn()) syncUp(); redrawLook(); });
}

// ---------- activity feed from friends’ recent big pulls ----------
const recentPulls = () => (S.best || []).slice(0, 8).map((b) => ({ id: b.id, f: b.f, t: b.t }));
function feedHTML() {
  const ev = [];
  for (const f of friends) for (const r of f.recent || []) ev.push({ f, r });
  ev.sort((a, b) => b.r.t - a.r.t);
  if (!ev.length) return '';
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
  return `<section class="section"><h2>Activity</h2><div class="feed">${ev.slice(0, 12).map(({ f, r }) => { const c = BY_ID.get(r.id); if (!c) return ''; return `<div class="fev">${avHTML(f.look, f.name)}<span><b>${esc(f.name)}</b> pulled ${r.f !== 'n' ? `a <b>${FIN[r.f].name}</b> ` : ''}<b style="color:${TIER_HEX[c.t]}">${TIERS[c.t].name}</b> ${esc(c.name)}<small class="muted"> · ${ago(r.t)}</small></span>${mini({ id: c.id, f: r.f })}</div>`; }).join('')}</div></section>`;
}
