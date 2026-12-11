/* SHŌKAN · Beta: anonymous play stats, quick feedback (no account needed) and the About note.
   Stats hold no name or account: a random id per browser, how far you got and whether you came back. */
'use strict';
const PT_PAGES = ['home', 'collection', 'binder', 'sets', 'set', 'tradeup', 'history', 'play', 'battle', 'draft', 'arcade', 'friends', 'feedback', 'profile', 'u', 'trade'];
const PT_KEY = 'shokan-pt';
const pt = (() => { let p = null; try { p = JSON.parse(localStorage.getItem(PT_KEY)); } catch {} return p && p.first ? p : { first: Date.now(), days: [], sess: 0, mins: 0, pages: {}, steps: {}, fb: 0, asked: 0 }; })();
const ptSave = () => { try { localStorage.setItem(PT_KEY, JSON.stringify(pt)); } catch {} };
const ptDay = () => new Date().toISOString().slice(0, 10);
const ptDevice = () => (matchMedia('(pointer: coarse)').matches ? (Math.min(innerWidth, innerHeight) < 600 ? 'phone' : 'tablet') : 'desktop');
let ptDirty = true, ptLastSend = 0;
// a new session after 30 quiet minutes
{ const now = Date.now(); if (!pt.lastSeen || now - pt.lastSeen > 30 * 60000) pt.sess++; pt.lastSeen = now; if (!pt.days.includes(ptDay())) pt.days = [...pt.days, ptDay()].slice(-90); ptSave(); }
// minutes since the first visit when each milestone was first reached
function ptStep(k) { if (pt.steps[k] == null && Object.keys(pt.steps).length < 20) { pt.steps[k] = Math.round((Date.now() - pt.first) / 6000) / 10; ptDirty = true; ptSave(); } }
function ptPage() {
  const k = (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || 'home');
  if (PT_PAGES.includes(k) && !pt.pages[k]) { pt.pages[k] = Math.round((Date.now() - pt.first) / 6000) / 10; ptDirty = true; ptSave(); }
}
function ptCheck() {
  const p = S.packs || 0;
  if (p >= 1) ptStep('pack1'); if (p >= 10) ptStep('pack10'); if (p >= 50) ptStep('pack50');
  if ((S.best || []).length) ptStep('bigpull');
  for (const k of ['arcade', 'draft', 'street', 'battle']) if (S.unl?.[k]) ptStep(`unl_${k}`);
  if ((arc?.().total || 0) > 0) ptStep('arcadeplay');
  if (S.draft?.daily?.k) ptStep('dailydraft');
  if ((btS?.().w || 0) + (btS?.().l || 0) > 0) ptStep('battle1');
}
const ptOn = () => typeof db !== 'undefined' && !!db && hosted && !/^(localhost|127\.|192\.168\.)/.test(location.hostname) && !isDev();
async function ptSend(force) {
  if (!ptOn() || (!ptDirty && !force) || Date.now() - ptLastSend < 20000) return;
  ptLastSend = Date.now(); ptDirty = false;
  try {
    await db.doc(`pt/${DEV}`).set({ first: pt.first, last: fb.firestore.FieldValue.serverTimestamp(), days: pt.days, sess: pt.sess, mins: Math.round(pt.mins), packs: S.packs || 0, chars: ownedCount(),
      pages: pt.pages, steps: pt.steps, unl: Object.keys(S.unl || {}).filter((k) => S.unl[k]).slice(0, 10), v: String(APP_VERSION).slice(0, 12), w: ptDevice() });
  } catch { ptDirty = true; }
}
// active minutes: only while the tab is visible
setInterval(() => { if (document.visibilityState === 'visible') { pt.mins += 0.5; pt.lastSeen = Date.now(); ptSave(); ptCheck(); if (pt.mins % 2 === 0) ptDirty = true; ptSend(); ptAsk(); } }, 30000);
addEventListener('hashchange', () => { ptPage(); ptCheck(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { ptDirty = true; ptLastSend = 0; ptSend(true); } });
setTimeout(() => { ptPage(); ptCheck(); ptSend(true); }, 6000);

// ---------- crash log: up to 10 different errors per browser, with the screen they happened on ----------
const ERR_KEY = 'shokan-err';
const errSeen = (() => { try { return JSON.parse(localStorage.getItem(ERR_KEY)) || []; } catch { return []; } })();
const ptBrowser = () => { const u = navigator.userAgent, b = /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Firefox\//.test(u) ? 'Firefox' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : 'Other';
  const os = /iPhone|iPad|iPod/.test(u) || (/Mac/.test(u) && navigator.maxTouchPoints > 1) ? 'iOS' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : /CrOS/.test(u) ? 'ChromeOS' : 'Other';
  return `${b} · ${os}`; };
function ptErr(msg, stack) {
  msg = String(msg || 'unknown error').replace(/\s+/g, ' ').slice(0, 300);
  if (errSeen.includes(msg) || errSeen.length >= 10) return;
  errSeen.push(msg); try { localStorage.setItem(ERR_KEY, JSON.stringify(errSeen)); } catch {}
  if (!ptOn()) return;
  db.doc(`pterr/${DEV}_${errSeen.length - 1}`).set({ msg, stack: String(stack || '').replace(/https?:\/\/[^\s)]*\//g, '').slice(0, 600), page: (location.hash || '#/').slice(0, 40),
    v: String(APP_VERSION).slice(0, 12), w: ptDevice(), b: ptBrowser(), t: fb.firestore.FieldValue.serverTimestamp() }).catch(() => {});
}
addEventListener('error', (e) => { if (e.message) ptErr(e.message, e.error?.stack || `${e.filename || ''}:${e.lineno || ''}`); });
addEventListener('unhandledrejection', (e) => { const r = e.reason; ptErr(r?.message || String(r), r?.stack); });

// ---------- the Beta chip: About + feedback ----------
const FB_Q = [
  ['fun', 'How fun was it?', [[1, '😴'], [2, '😐'], [3, '🙂'], [4, '😄'], [5, '🤩']]],
  ['clear', 'Did you always know what to do next?', [['yes', 'Yes'], ['mostly', 'Mostly'], ['no', 'Not really']]],
  ['again', 'Would you come back tomorrow?', [['yes', 'Yes'], ['maybe', 'Maybe'], ['no', 'Probably not']]],
];
function aboutHTML() {
  return `<p>SHŌKAN is made by one student with a lot of help from AI (Claude). I'm not skilled enough to build something like this on my own, and I wanted to make something people could have fun with.</p>
    <p><b>It's free and always will be.</b> No ads, no payments, nothing to buy. It isn't for profit.</p>
    <p class="muted small">Character data and art come from <a href="https://anilist.co" target="_blank" rel="noopener">AniList</a>. Not affiliated with AniList or any anime studio. To help improve the game, it counts anonymous play stats (how far you got and whether you came back). No names or accounts.</p>`;
}
function betaOpen(tab = 'fb') {
  if ($('.beta-bg')) return;
  const bg = document.createElement('div'); bg.className = 'modal-bg beta-bg'; const ans = {};
  const done = pt.fb >= 5;
  bg.innerHTML = `<div class="modal beta" role="dialog" aria-modal="true" aria-label="SHŌKAN beta">
    <div class="beta-tabs"><button data-tab="fb" aria-pressed="${tab === 'fb'}">💬 Feedback</button><button data-tab="about" aria-pressed="${tab === 'about'}">About</button><button class="x" data-x aria-label="Close">✕</button></div>
    <div class="beta-pane" data-pane="fb"${tab === 'fb' ? '' : ' hidden'}>${done ? '<p>Thanks, you’ve sent plenty of feedback already! 💜</p>' : `<p class="muted small">SHŌKAN is in beta. Thirty seconds of feedback helps a lot. No account needed.</p>
      ${FB_Q.map(([k, q, opts]) => `<div class="beta-q"><b>${q}</b><div class="beta-opts" data-q="${k}">${opts.map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div></div>`).join('')}
      <label class="beta-q"><b>What confused you, or what would you change?</b><textarea id="betaTxt" maxlength="600" rows="3" placeholder="Optional"></textarea></label>
      <button class="btn neon" id="betaSend" disabled>Send</button><p class="muted small" id="betaMsg"></p>`}</div>
    <div class="beta-pane" data-pane="about"${tab === 'about' ? '' : ' hidden'}>${aboutHTML()}</div></div>`;
  document.body.append(bg);
  const close = () => bg.remove();
  bg.addEventListener('click', (e) => { if (e.target === bg || e.target.closest('[data-x]')) close(); });
  $$('[data-tab]', bg).forEach((b) => (b.onclick = () => { $$('[data-tab]', bg).forEach((x) => x.setAttribute('aria-pressed', x === b)); $$('[data-pane]', bg).forEach((p) => (p.hidden = p.dataset.pane !== b.dataset.tab)); }));
  $$('.beta-opts', bg).forEach((g) => g.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]'); if (!b) return; sfx.tap?.();
    $$('[data-v]', g).forEach((x) => x.classList.toggle('on', x === b)); ans[g.dataset.q] = b.dataset.v;
    $('#betaSend', bg).disabled = FB_Q.some(([k]) => ans[k] == null);
  }));
  $('#betaSend', bg)?.addEventListener('click', async () => {
    const msg = $('#betaMsg', bg), btn = $('#betaSend', bg), text = $('#betaTxt', bg).value.trim().slice(0, 600);
    if (!ptOn() && !isDev()) { msg.textContent = 'Feedback works once the site is online.'; return; }
    btn.disabled = true; msg.textContent = 'Sending…';
    try {
      await db.doc(`ptfb/${DEV}_${pt.fb}`).set({ fun: +ans.fun, clear: ans.clear, again: ans.again, text, v: String(APP_VERSION).slice(0, 12), w: ptDevice(), packs: S.packs || 0,
        page: (location.hash || '#/').slice(0, 40), t: fb.firestore.FieldValue.serverTimestamp() });
      pt.fb++; pt.asked = 1; ptSave(); toast('Thanks for the feedback! 💜'); close();
    } catch (e) { btn.disabled = false; msg.textContent = /permission/i.test(e.message || '') ? 'That couldn’t be sent. Try removing any strong language.' : 'Couldn’t send. Check your connection and try again.'; }
  });
}
// one gentle nudge after about 8 active minutes, never during a pack opening or another popup
function ptAsk() {
  if (pt.asked || pt.fb || pt.mins < 8 || opening || document.querySelector('.ov, .modal-bg, .tour, .cine')) return;
  pt.asked = 1; ptSave();
  const t = document.createElement('div'); t.className = 'beta-nudge'; t.innerHTML = '<span>Got 30 seconds? Tell me how SHŌKAN is going.</span><button class="btn sm neon">Give feedback</button><button class="btn sm" aria-label="Dismiss">✕</button>';
  document.body.append(t); const [go, no] = $$('button', t); go.onclick = () => { t.remove(); betaOpen('fb'); }; no.onclick = () => t.remove(); setTimeout(() => t.remove(), 20000);
}
// the BETA chip next to the logo
{ const lg = $('.top .logo'); if (lg && !$('.beta-chip')) { lg.insertAdjacentHTML('afterend', '<button class="beta-chip" type="button" title="SHŌKAN is in beta: about and feedback">BETA</button>'); $('.beta-chip').onclick = () => betaOpen('fb'); } }

// ---------- owner-only: what testers did (#/ptstats) ----------
const PT_WORD = { yes: 'Yes', mostly: 'Mostly', no: 'No', maybe: 'Maybe' };
const ptWhere = (h) => { const k = (h || '#/').replace(/^#\/?/, '').split(/[/?]/)[0]; return k ? k[0].toUpperCase() + k.slice(1) : 'Home'; };
async function pageBetaStats() {
  main().innerHTML = '<div class="page-head"><h1>Playtest stats</h1></div><p class="muted">Loading…</p>';
  if (!isDev() || !db) { main().innerHTML = '<p class="muted">Sign in as the owner to see playtest stats.</p>'; return; }
  let ps = [], fs = [], es = [];
  try { [ps, fs, es] = await Promise.all(['pt', 'ptfb', 'pterr'].map((c) => db.collection(c).get().then((q) => q.docs.map((d) => ({ id: d.id, ...d.data() }))))); }
  catch (e) { main().innerHTML = `<p class="muted">Couldn’t load: ${esc(e.message)}. Are the new Firestore rules published?</p>`; return; }
  const n = ps.length, pct = (k) => (n ? Math.round((100 * k) / n) : 0), med = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : '—'; };
  const back = (d) => ps.filter((p) => { const f = new Date(p.first).toISOString().slice(0, 10); return p.days?.some((x) => (new Date(x) - new Date(f)) / 864e5 >= d); }).length;
  const old = (d) => ps.filter((p) => Date.now() - p.first > d * 864e5).length;
  const rate = (d) => { const o = old(d); return o ? `${Math.round((100 * back(d)) / o)}% <span class="muted small">(${back(d)}/${o})</span>` : '—'; };
  const steps = ['pack1', 'pack10', 'bigpull', 'unl_arcade', 'arcadeplay', 'unl_draft', 'dailydraft', 'unl_street', 'unl_battle', 'battle1', 'pack50'];
  const dev = ps.reduce((a, p) => ((a[p.w] = (a[p.w] || 0) + 1), a), {});
  const avg = (k) => (fs.length ? (fs.reduce((a, f) => a + (+f[k] || 0), 0) / fs.length).toFixed(1) : '—'), cnt = (k, v) => fs.filter((f) => f[k] === v).length;
  main().innerHTML = `<div class="page-head"><h1>Playtest stats</h1><p class="muted">${n} testers · ${Object.entries(dev).map(([k, v]) => `${v} ${k}`).join(' · ')}</p></div>
    <section class="section pt-grid">
      <div class="pt-k"><b>${rate(1)}</b><span>came back a day or more later</span></div><div class="pt-k"><b>${rate(7)}</b><span>came back a week or more later</span></div>
      <div class="pt-k"><b>${med(ps.map((p) => p.mins))}</b><span>median active minutes</span></div><div class="pt-k"><b>${med(ps.map((p) => p.packs))}</b><span>median packs opened</span></div>
    </section>
    <section class="section"><h2>How far they got</h2><p class="muted small">Share of testers reaching each step, and the median minutes after their first visit.</p>
      <div class="pt-funnel">${steps.map((k) => { const h = ps.filter((p) => p.steps?.[k] != null); return `<div><span>${k}</span><i style="--p:${pct(h.length)}%"></i><b>${pct(h.length)}%</b><small>${med(h.map((p) => p.steps[k]))} min</small></div>`; }).join('')}</div></section>
    <section class="section"><h2>Pages visited</h2><div class="pt-funnel">${PT_PAGES.map((k) => { const h = ps.filter((p) => p.pages?.[k] != null).length; return `<div><span>${k}</span><i style="--p:${pct(h)}%"></i><b>${pct(h)}%</b></div>`; }).join('')}</div></section>
    <section class="section"><h2>Crashes and freezes (${es.length})</h2>${es.length ? `<div class="pt-fb">${es.sort((a, b) => (b.t?.seconds || 0) - (a.t?.seconds || 0)).map((e) => `<div>
        <p><b>${esc(e.msg)}</b></p>${e.stack ? `<pre class="pt-stack">${esc(e.stack)}</pre>` : ''}
        <small class="muted">${e.t?.seconds ? new Date(e.t.seconds * 1000).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' · ' : ''}on ${ptWhere(e.page)} · ${esc(e.b || '')} · ${esc(e.w || '')} · v${esc(e.v || '')}</small></div>`).join('')}</div>` : '<p class="muted">None reported.</p>'}</section>
    <section class="section"><h2>Feedback (${fs.length})</h2>
      <div class="pt-sum"><span>Average fun <b>${avg('fun')} / 5</b></span><span>Knew what to do next <b>${cnt('clear', 'yes')} yes · ${cnt('clear', 'mostly')} mostly · ${cnt('clear', 'no')} no</b></span><span>Would come back tomorrow <b>${cnt('again', 'yes')} yes · ${cnt('again', 'maybe')} maybe · ${cnt('again', 'no')} no</b></span></div>
      <div class="pt-fb">${fs.sort((a, b) => (b.t?.seconds || 0) - (a.t?.seconds || 0)).map((f) => `<div>
        <div class="pt-ans"><span>Fun <b class="st">${'★'.repeat(+f.fun || 0)}<i>${'★'.repeat(5 - (+f.fun || 0))}</i></b></span><span>Knew what to do <b>${PT_WORD[f.clear] || esc(f.clear)}</b></span><span>Come back tomorrow <b>${PT_WORD[f.again] || esc(f.again)}</b></span></div>
        ${f.text ? `<p>“${esc(f.text)}”</p>` : '<p class="muted small">No comment.</p>'}
        <small class="muted">${f.t?.seconds ? new Date(f.t.seconds * 1000).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' · ' : ''}${esc(f.w || '')} · ${f.packs} pack${f.packs === 1 ? '' : 's'} opened · sent from ${ptWhere(f.page)} · v${esc(f.v || '')}</small></div>`).join('') || '<p class="muted">None yet.</p>'}</div></section>`;
}
