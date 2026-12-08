/* SHŌKAN · Feedback board: posts, replies, screenshots, word filter, flags, owner status/ban. Plain scripts sharing one scope: load order is set in index.html. */
'use strict';
// keep in step with BAD in firestore.rules (tools: see README "Feedback")
const BAD_STEMS = ['fuck', 'fuk', 'shit', 'bitch', 'cunt', 'nigg', 'fagg', 'faggot', 'retard', 'whore', 'slut', 'kike', 'chink', 'tranny', 'porn', 'pussy', 'asshole', 'motherf', 'dickhead', 'jerkoff', 'rapist'];
const BAD_WORDS = ['fag', 'fags', 'cock', 'cocks', 'dick', 'dicks', 'spic', 'kys', 'rape', 'raped', 'raping', 'cum', 'tits', 'twat', 'wank', 'wanker'];
const BAD_RE = new RegExp(`(^|[^a-z])((${BAD_STEMS.join('|')})|(${BAD_WORDS.join('|')})([^a-z]|$)|kill ?(yo)?u?r ?self)`);
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
function isBad(s) {
  const n = s.toLowerCase().replace(/[013457@$!]/g, (c) => LEET[c]), squash = (x) => x.replace(/([a-z])\1+/g, '$1');
  return BAD_RE.test(n) || BAD_RE.test(n.replace(/\b([a-z])[\s.\-_*]+(?=[a-z]\b)/g, '$1')) || BAD_RE.test(squash(n)) || BAD_RE.test(n.replace(/[^a-z\s]/g, '')) || new RegExp(BAD_RE.source.replace(/[a-z]+/g, (w) => squash(w))).test(squash(n));
}
const FB_KINDS = { bug: ['🐞', 'Bug'], idea: ['💡', 'Idea'], other: ['💬', 'Other'] };
const FB_STATUS = { open: ['Open', 'var(--mute)'], fixed: ['Fixed', '#3ee08f'], wont: ['Won’t fix', '#ff8a5c'] };
const TS = (v) => (v && v.toMillis ? v.toMillis() : +v || Date.now());
const agoT = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'just now' : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
let fbPosts = [], fbBanned = {}, fbOpen = new Set(), fbReplies = {}, fbRUnsub = {}, fbImgs = {}, fbFilter = 'all', fbSort = 'new', fbEdit = '', fbLastPost = 0;
const fbDraft = { kind: 'bug', text: '', card: 0, fin: 'n', img: '' };
const fbBan = () => !!(me && fbBanned[me.uid]);

function fbListen() {
  unsub.push(db.collection('feedback').orderBy('lastT', 'desc').limit(150).onSnapshot((q) => {
    fbPosts = q.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
    fbBadge(); if (location.hash.startsWith('#/feedback') && !document.activeElement?.matches('[data-rtext], [data-edit]')) fbList();
  }, () => {}));
  unsub.push(db.doc('config/mod').onSnapshot((d) => { fbBanned = (d.exists && d.data().banned) || {}; if (location.hash.startsWith('#/feedback')) { fbComposer(); if (!document.activeElement?.matches('[data-rtext], [data-edit]')) fbList(); } }, () => {}));
}
function fbBadge() {
  const seen = S.fbSeen || 0;
  setBadge('#/feedback', fbPosts.filter((p) => TS(p.lastT) > seen && p.lastBy !== me?.uid).length + (isDev() ? fbPosts.filter((p) => p.flags?.length).length : 0));
}
function fbSeenNow() { S.fbSeen = Date.now(); persist(); fbBadge(); }

function pageFeedback(params) {
  if (params?.get('card')) { fbDraft.card = +params.get('card'); fbDraft.fin = params.get('fin') || 'n'; fbDraft.kind = 'bug'; history.replaceState(null, '', '#/feedback'); }
  const head = '<h1>Feedback</h1><p class="sub">Report bugs, suggest ideas and reply to other players. Keep it kind: posts are checked for bad language, and you can 🚩 flag anything that gets through.</p>';
  if (!cfgOK() || (!hosted && !EMU)) { main().innerHTML = head + '<p class="muted">The feedback board works once the site is online.</p>'; return; }
  if (!fbReady) { main().innerHTML = head + '<p class="muted">Connecting…</p>'; return; }
  const quick = '<section class="section panel"><p><b>Quick feedback, no account needed.</b> Three questions and an optional comment.</p><button class="btn neon" type="button" onclick="betaOpen(\'fb\')">Give quick feedback</button></section>';
  if (!signedIn()) { main().innerHTML = head + quick + `<section class="section panel signin"><p class="muted">To read the board, reply to others or post with screenshots, sign in and pick a username.</p><a class="btn" href="#/friends">Sign in</a></section>`; return; }
  main().innerHTML = head + `<div id="fbComposer"></div><div class="row section fb-filters" id="fbFilters"></div><div id="fbList"></div>`;
  fbComposer(); fbList(); fbSeenNow();
}
function fbComposer() {
  const el = $('#fbComposer'); if (!el) return;
  if (fbBan()) { el.innerHTML = '<section class="section panel"><p class="muted">Your account can’t post or reply on the feedback board.</p></section>'; return; }
  const c = fbDraft.card && BY_ID.get(fbDraft.card), wait = Math.ceil((fbLastPost + 15000 - Date.now()) / 1000);
  el.innerHTML = `<section class="section panel fb-new"><div class="row">${Object.entries(FB_KINDS).map(([k, [i, n]]) => `<button class="chip" data-kind="${k}" aria-pressed="${fbDraft.kind === k}">${i} ${n}</button>`).join('')}</div>
    <textarea class="field fb-ta" id="fbText" maxlength="1000" rows="4" placeholder="${fbDraft.kind === 'bug' ? 'What happened, and what did you expect? Which page or mode?' : fbDraft.kind === 'idea' ? 'What would you add or change?' : 'Say something…'}">${esc(fbDraft.text)}</textarea>
    <div class="row fb-attach">${c ? `<span class="fb-card">🃏 ${esc(c.name)}${fbDraft.fin !== 'n' ? ` · ${esc(FIN[fbDraft.fin]?.name || '')}` : ''}<button class="btn sm" data-uncard aria-label="Remove card">✕</button></span>` : ''}
      ${fbDraft.img ? `<span class="fb-thumb"><img src="${fbDraft.img}" alt="Screenshot to attach"><button class="btn sm" data-unimg aria-label="Remove screenshot">✕</button></span>` : '<label class="btn sm">📷 Add screenshot<input type="file" accept="image/*" id="fbFile" hidden></label>'}
      <span class="muted small" id="fbCount">${fbDraft.text.length} / 1000</span><button class="btn neon" id="fbPost"${wait > 0 ? ' disabled' : ''}>${wait > 0 ? `Wait ${wait}s` : 'Post'}</button></div></section>`;
  if (wait > 0) setTimeout(() => location.hash.startsWith('#/feedback') && fbComposer(), 1000);
  $$('[data-kind]', el).forEach((b) => (b.onclick = () => { fbDraft.kind = b.dataset.kind; fbComposer(); }));
  $('#fbText').oninput = (e) => { fbDraft.text = e.target.value; $('#fbCount').textContent = `${fbDraft.text.length} / 1000`; };
  $('[data-uncard]', el)?.addEventListener('click', () => { fbDraft.card = 0; fbComposer(); });
  $('[data-unimg]', el)?.addEventListener('click', () => { fbDraft.img = ''; fbComposer(); });
  $('#fbFile')?.addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; try { fbDraft.img = await shrinkImg(f); fbComposer(); } catch { toast('Couldn’t read that image', true); } });
  $('#fbPost').onclick = fbSubmit;
}
async function shrinkImg(file) {
  const url = URL.createObjectURL(file), im = new Image();
  await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = url; });
  let side = 1100, q = 0.72, out = '';
  for (let i = 0; i < 6; i++) {
    const k = Math.min(1, side / Math.max(im.width, im.height)), cv = document.createElement('canvas');
    cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    out = cv.toDataURL('image/jpeg', q); if (out.length < 560000) break; side *= 0.8; q -= 0.06;
  }
  URL.revokeObjectURL(url); if (out.length >= 560000) throw new Error('big'); return out;
}
const fbErrMsg = (e) => (e?.code === 'permission-denied' ? 'Couldn’t post. Wait a few seconds between posts, and check the text for blocked words.' : 'Couldn’t post: ' + (e?.message || 'try again'));
async function fbSubmit() {
  const text = fbDraft.text.trim();
  if (text.length < 2) return toast('Write a little more first', true);
  if (isBad(text)) return toast('Please reword that. It has language that isn’t allowed here.', true);
  const b = $('#fbPost'); b.disabled = true;
  try {
    const ref = db.collection('feedback').doc(), now = fb.firestore.FieldValue.serverTimestamp(), batch = db.batch();
    batch.set(db.doc(`rate/${me.uid}`), { t: now });
    batch.set(ref, { uid: me.uid, name: prof.name, kind: fbDraft.kind, text, card: fbDraft.card || null, fin: fbDraft.card ? fbDraft.fin : null, v: APP_VERSION, t: now, status: 'open', fixedV: '', flags: [], up: [], down: [], n: 0, lastT: now, lastBy: me.uid, img: !!fbDraft.img });
    if (fbDraft.img) batch.set(db.doc(`feedbackImg/${ref.id}`), { uid: me.uid, img: fbDraft.img });
    await batch.commit();
    Object.assign(fbDraft, { text: '', card: 0, fin: 'n', img: '' }); fbLastPost = Date.now(); sfx.done(); toast('Posted. Thanks!'); fbComposer();
  } catch (e) { b.disabled = false; toast(fbErrMsg(e), true); }
}
function fbList() {
  const L = $('#fbList'), F = $('#fbFilters'); if (!L) return;
  const flagged = fbPosts.filter((p) => p.flags?.length).length;
  const filters = [['all', 'All'], ['bug', '🐞 Bugs'], ['idea', '💡 Ideas'], ['other', '💬 Other'], ['open', 'Open'], ['fixed', 'Fixed'], ...(isDev() ? [['flag', `🚩 Flagged${flagged ? ` (${flagged})` : ''}`]] : [])];
  F.innerHTML = filters.map(([k, n]) => `<button class="chip" data-fl="${k}" aria-pressed="${fbFilter === k}">${n}</button>`).join('')
    + `<span class="fb-sort">${[['new', 'Newest'], ['top', 'Top']].map(([k, n]) => `<button class="chip" data-so="${k}" aria-pressed="${fbSort === k}">${n}</button>`).join('')}</span>`;
  $$('[data-fl]', F).forEach((b) => (b.onclick = () => { fbFilter = b.dataset.fl; fbList(); }));
  $$('[data-so]', F).forEach((b) => (b.onclick = () => { fbSort = b.dataset.so; fbList(); }));
  const show = fbPosts.filter((p) => fbFilter === 'all' || p.kind === fbFilter || p.status === fbFilter || (fbFilter === 'flag' && p.flags?.length));
  if (fbSort === 'top') show.sort((a, b) => fbScore(b) - fbScore(a) || TS(b.lastT) - TS(a.lastT));
  L.innerHTML = show.length ? show.map(fbPostHTML).join('') : '<div class="empty">Nothing here yet.</div>';
  for (const p of show) fbWirePost(p);
}
// Top: votes count fully, replies half
const fbVotes = (p) => (p.up?.length || 0) - (p.down?.length || 0), fbScore = (p) => fbVotes(p) + (p.n || 0) / 2;
const fbWho = (o) => `<b class="fb-name">${esc(o.name)}</b>${fbBanned[o.uid] ? ' <span class="fb-tag bad">banned</span>' : ''}${o.name.toLowerCase() === 'tarnishedshura' ? ' <span class="fb-tag dev">dev</span>' : ''}`;
function fbItemTools(o, kind) {
  const mine = o.uid === me.uid, t = [];
  if (mine && !fbBan()) t.push(`<button class="btn sm" data-a="edit">✏️ Edit</button>`);
  if (!mine && !(o.flags || []).includes(me.uid)) t.push(`<button class="btn sm" data-a="flag">🚩 Flag</button>`);
  if (mine || isDev()) t.push(`<button class="btn sm" data-a="del">🗑 Delete</button>`);
  if (isDev() && !mine) t.push(`<button class="btn sm" data-a="ban">${fbBanned[o.uid] ? '✅ Unban' : '⛔ Ban'} ${esc(o.name)}</button>`);
  if (isDev() && kind === 'post' && o.flags?.length) t.push(`<button class="btn sm" data-a="unflag">Clear flags</button>`);
  return t.join('');
}
function fbBody(o, max) {
  return fbEdit === o.id ? `<textarea class="field fb-ta" data-edit maxlength="${max}" rows="3">${esc(o.text)}</textarea><div class="row"><button class="btn sm neon" data-a="save">Save</button><button class="btn sm" data-a="cancel">Cancel</button></div>`
    : `<p class="fb-text">${esc(o.text)}</p>`;
}
function fbPostHTML(p) {
  const c = p.card && BY_ID.get(p.card), [ic, kn] = FB_KINDS[p.kind] || FB_KINDS.other, [sn, sc] = FB_STATUS[p.status] || FB_STATUS.open, open = fbOpen.has(p.id);
  const flagN = p.flags?.length || 0;
  return `<article class="section panel fb-post" data-p="${p.id}"><header class="fb-head"><span class="fb-kind" title="${kn}">${ic}</span>${fbWho(p)}<span class="muted small">${agoT(TS(p.t))} · v${esc(p.v)}${p.edited ? ' · edited' : ''}</span>
      ${isDev() ? `<select class="select fb-status" data-a="status" aria-label="Status">${Object.entries(FB_STATUS).map(([k, [n]]) => `<option value="${k}"${p.status === k ? ' selected' : ''}>${n}</option>`).join('')}</select>` : `<span class="fb-tag" style="--sc:${sc}">${sn}${p.status === 'fixed' && p.fixedV ? ` in v${esc(p.fixedV)}` : ''}</span>`}
      ${flagN && (isDev() || p.flags.includes(me.uid)) ? `<span class="fb-tag bad">🚩 ${isDev() ? flagN : 'flagged'}</span>` : ''}</header>
    ${fbBody(p, 1000)}
    ${c ? `<button class="fb-card" data-char="${c.id}"${p.fin && p.fin !== 'n' ? ` data-fin="${esc(p.fin)}"` : ''}><img src="${esc(c.img)}" alt="" loading="lazy">${esc(c.name)}<small>${esc(seriesName(seriesOf(c)))}</small></button>` : ''}
    ${p.img ? `<div class="fb-img">${fbImgs[p.id] ? `<img src="${fbImgs[p.id]}" alt="Screenshot from ${esc(p.name)}">` : '<button class="btn sm" data-a="img">📷 Show screenshot</button>'}</div>` : ''}
    <div class="row fb-tools"><span class="fb-vote">${p.uid === me.uid ? '<span class="muted small">Votes</span>' : `<button class="btn sm${p.up?.includes(me.uid) ? ' cyan' : ''}" data-a="up" aria-label="Upvote" aria-pressed="${!!p.up?.includes(me.uid)}">▲</button>`}<b>${fbVotes(p)}</b>${p.uid === me.uid ? '' : `<button class="btn sm${p.down?.includes(me.uid) ? ' pinkb' : ''}" data-a="down" aria-label="Downvote" aria-pressed="${!!p.down?.includes(me.uid)}">▼</button>`}</span><button class="btn sm${open ? ' cyan' : ''}" data-a="thread">💬 ${p.n ? `${p.n} ${p.n === 1 ? 'reply' : 'replies'}` : 'Reply'}</button>${fbItemTools(p, 'post')}</div>
    ${open ? `<div class="fb-thread">${(fbReplies[p.id] || []).map((r) => `<div class="fb-reply" data-r="${r.id}"><div class="fb-head">${fbWho(r)}<span class="muted small">${agoT(TS(r.t))}${r.edited ? ' · edited' : ''}</span>${r.flags?.length && (isDev() || r.flags.includes(me.uid)) ? `<span class="fb-tag bad">🚩 ${isDev() ? r.flags.length : 'flagged'}</span>` : ''}</div>${fbBody(r, 500)}<div class="row fb-tools">${fbItemTools(r, 'reply')}</div></div>`).join('') || '<p class="muted small">No replies yet.</p>'}
      ${fbBan() ? '' : `<div class="row fb-rnew"><textarea class="field fb-ta" data-rtext maxlength="500" rows="2" placeholder="Write a reply…"></textarea><button class="btn sm neon" data-a="reply">Reply</button></div>`}</div>` : ''}</article>`;
}
function fbWirePost(p) {
  const el = $(`[data-p="${p.id}"]`); if (!el) return;
  const act = async (a, r, node) => {
    const ref = r ? db.doc(`feedback/${p.id}/replies/${r.id}`) : db.doc(`feedback/${p.id}`), o = r || p, max = r ? 500 : 1000;
    try {
      if (a === 'thread') { fbOpen.has(p.id) ? fbCloseThread(p.id) : fbOpenThread(p.id); return fbList(); }
      if (a === 'up' || a === 'down') {
        const F = fb.firestore.FieldValue, on = (p[a] || []).includes(me.uid), other = a === 'up' ? 'down' : 'up';
        await ref.update(on ? { [a]: F.arrayRemove(me.uid) } : { [a]: F.arrayUnion(me.uid), [other]: F.arrayRemove(me.uid) }); sfx.tap(); return;
      }
      if (a === 'img') { const d = await db.doc(`feedbackImg/${p.id}`).get(); fbImgs[p.id] = d.exists ? d.data().img : ''; if (!d.exists) toast('That screenshot was removed', true); return fbList(); }
      if (a === 'edit') { fbEdit = o.id; return fbList(); }
      if (a === 'cancel') { fbEdit = ''; return fbList(); }
      if (a === 'save') {
        const text = $('[data-edit]', node).value.trim();
        if (text.length < 2 || text.length > max) return toast('That’s too short', true);
        if (isBad(text)) return toast('Please reword that. It has language that isn’t allowed here.', true);
        await ref.update({ text, edited: true }); fbEdit = ''; if (r) fbList(); return;
      }
      if (a === 'flag') {
        const add = fb.firestore.FieldValue.arrayUnion(me.uid), b = db.batch();
        b.update(ref, { flags: add }); if (r && !(p.flags || []).includes(me.uid)) b.update(db.doc(`feedback/${p.id}`), { flags: add });
        await b.commit(); return toast('Flagged. The owner will take a look.');
      }
      if (a === 'unflag') {
        const b = db.batch(); b.update(ref, { flags: [] });
        for (const x of fbReplies[p.id] || (await ref.collection('replies').get()).docs.map((d) => ({ id: d.id, ...d.data() }))) if (x.flags?.length) b.update(db.doc(`feedback/${p.id}/replies/${x.id}`), { flags: [] });
        await b.commit(); return toast('Flags cleared');
      }
      if (a === 'del') {
        if (!node.querySelector('[data-a="del"]').dataset.sure) { const btn = node.querySelector('[data-a="del"]'); btn.dataset.sure = 1; btn.textContent = '🗑 Tap again to delete'; return; }
        if (r) return await ref.delete();
        const b = db.batch(); if (p.img) b.delete(db.doc(`feedbackImg/${p.id}`));
        if (isDev()) (await ref.collection('replies').get()).docs.forEach((d) => b.delete(d.ref));
        b.delete(ref); await b.commit(); fbCloseThread(p.id); return toast('Deleted');
      }
      if (a === 'ban') {
        const F = fb.firestore.FieldValue;
        await db.doc('config/mod').set({ banned: { [o.uid]: fbBanned[o.uid] ? F.delete() : o.name } }, { merge: true });
        return toast(fbBanned[o.uid] ? `${o.name} can post again` : `${o.name} can’t post or reply now`);
      }
      if (a === 'reply') {
        const ta = $('[data-rtext]', node), text = ta.value.trim();
        if (text.length < 2) return toast('Write a little more first', true);
        if (isBad(text)) return toast('Please reword that. It has language that isn’t allowed here.', true);
        const now = fb.firestore.FieldValue.serverTimestamp(), b = db.batch();
        b.set(db.doc(`rate/${me.uid}`), { t: now });
        b.set(ref.collection('replies').doc(), { uid: me.uid, name: prof.name, text, t: now, flags: [] });
        b.update(ref, { n: fb.firestore.FieldValue.increment(1), lastT: now, lastBy: me.uid });
        await b.commit(); ta.value = ''; sfx.tap(); return;
      }
    } catch (e) { toast(fbErrMsg(e), true); }
  };
  el.addEventListener('change', (e) => {
    if (e.target.dataset.a !== 'status') return;
    const s = e.target.value; db.doc(`feedback/${p.id}`).update({ status: s, fixedV: s === 'fixed' ? APP_VERSION : '' }).then(() => toast(`Marked ${FB_STATUS[s][0].toLowerCase()}`)).catch((er) => toast(er.message, true));
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const rEl = b.closest('[data-r]'), r = rEl && (fbReplies[p.id] || []).find((x) => x.id === rEl.dataset.r);
    act(b.dataset.a, r, rEl || el);
  });
}
function fbOpenThread(id) {
  fbOpen.add(id);
  fbRUnsub[id] = db.collection(`feedback/${id}/replies`).orderBy('t').onSnapshot((q) => {
    fbReplies[id] = q.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
    if (location.hash.startsWith('#/feedback') && !document.activeElement?.matches('[data-rtext], [data-edit]')) fbList();
  }, () => {});
}
// seen-state while on the page
setInterval(() => { if (location.hash.startsWith('#/feedback') && document.visibilityState === 'visible' && signedIn()) { S.fbSeen = Date.now(); fbBadge(); } }, 5000);
function fbCloseThread(id) { fbOpen.delete(id); fbRUnsub[id]?.(); delete fbRUnsub[id]; }
function fbBanListHTML() {
  const b = Object.entries(fbBanned);
  return `<div class="row"><span class="muted small">Feedback bans: ${b.length ? b.map(([uid, n]) => `${esc(n)} <button class="btn sm" data-unban="${uid}">Unban</button>`).join(' ') : 'none'}</span></div>`;
}
function wireBanList() {
  $$('[data-unban]').forEach((x) => (x.onclick = async () => {
    try { await db.doc('config/mod').set({ banned: { [x.dataset.unban]: fb.firestore.FieldValue.delete() } }, { merge: true }); toast('Unbanned'); refresh(); } catch (e) { toast(e.message, true); }
  }));
}
