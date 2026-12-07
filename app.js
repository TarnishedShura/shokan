/* SHŌKAN — anime card gacha. Plain script (no modules), so index.html also opens straight from disk. */
(function () {
'use strict';
const D = window.SHOKAN_DATA;
const TIERS = [
  { name: 'Common', kanji: '並', pts: 10 }, { name: 'Uncommon', kanji: '良', pts: 30 }, { name: 'Rare', kanji: '稀', pts: 100 },
  { name: 'Epic', kanji: '極', pts: 300 }, { name: 'Legendary', kanji: '伝説', pts: 1000 }, { name: 'Mythic', kanji: '神話', pts: 3000 },
  { name: 'Divine', kanji: '神', pts: 10000 },
];
const TIER_HEX = ['#a3abbd', '#3ee08f', '#3aa0ff', '#b66bff', '#ffc53d', '#ff3d6e', '#ffd84d'];
const RAINBOW = ['#ff2e88', '#ffb02e', '#ffe14d', '#3ee08f', '#22e4ff', '#8a6bff'];
const PER_PACK = 5, HOLO = 0.1, MULTI = [10, 100, 1000], PAGE = 60, MIN_SET = 3;
const SAVE_KEY = 'shokan-save-v1';

// ---------- data ----------
const SERIES = D.series.map(([id, title, english, type, format, g = 0], i) => ({ i, id, title, english, type, format, g, members: [] }));
const CHARS = D.chars.map(([id, name, native, fav, img, s, t, p], i) => ({ i, id, name, native, fav, img: D.imgBase + img, s, t, p, rank: i + 1 }));
const BY_ID = new Map(CHARS.map((c) => [c.id, c]));
for (const c of CHARS) if (c.s >= 0) SERIES[c.s].members.push(c);
const SETS = SERIES.filter((s) => s.members.length >= MIN_SET);
const seriesOf = (c) => (c.s >= 0 ? SERIES[c.s] : null);
const seriesName = (s) => (s ? s.english || s.title : 'Original');
const CUM = []; let TOTAL = 0;
for (const c of CHARS) { TOTAL += c.p; CUM.push(TOTAL); }
const TIER_COUNT = TIERS.map((_, t) => CHARS.filter((c) => c.t === t).length);
const TIER_P = TIERS.map((_, t) => CHARS.reduce((a, c) => a + (c.t === t ? c.p : 0), 0));
const GENRES = D.genres || [];
const gbit = (names) => names.reduce((m, g) => m | (GENRES.indexOf(g) >= 0 ? 1 << GENRES.indexOf(g) : 0), 0);
const PACKS = [
  { k: 'std', name: 'Standard', kanji: '召喚', sub: 'SHŌKAN', cost: 100, a: '#2a0b30', b: '#07101f', g: '#ff2e88', desc: 'Every character in the pool.' },
  { k: 'battle', name: 'Battle', kanji: '戦', sub: 'BATTLE', cost: 150, a: '#3a0a06', b: '#120404', g: '#ff6b3d', genres: ['Action', 'Adventure'], desc: 'Action and adventure series.' },
  { k: 'romance', name: 'Romance', kanji: '恋', sub: 'ROMANCE', cost: 150, a: '#3a0a26', b: '#14050f', g: '#ff7ab8', genres: ['Romance', 'Drama'], desc: 'Romance and drama series.' },
  { k: 'comedy', name: 'Slice & Comedy', kanji: '笑', sub: 'COMEDY', cost: 150, a: '#2f2a06', b: '#0f0d03', g: '#ffe14d', genres: ['Comedy', 'Slice of Life'], desc: 'Comedy and slice-of-life series.' },
  { k: 'fantasy', name: 'Fantasy', kanji: '幻', sub: 'FANTASY', cost: 150, a: '#1e0b3a', b: '#090416', g: '#b66bff', genres: ['Fantasy', 'Supernatural', 'Mahou Shoujo'], desc: 'Fantasy, isekai and supernatural series.' },
  { k: 'dark', name: 'Dark', kanji: '闇', sub: 'DARK', cost: 150, a: '#170708', b: '#050203', g: '#e0233b', genres: ['Horror', 'Thriller', 'Mystery', 'Psychological'], desc: 'Horror, thriller and mystery series.' },
  { k: 'scifi', name: 'Sci-Fi', kanji: '機', sub: 'SCI-FI', cost: 150, a: '#061f2e', b: '#030b12', g: '#22e4ff', genres: ['Sci-Fi', 'Mecha'], desc: 'Sci-fi and mecha series.' },
  { k: 'sports', name: 'Sports & Music', kanji: '競', sub: 'SPORTS', cost: 150, a: '#062a14', b: '#020d06', g: '#3ee08f', genres: ['Sports', 'Music'], desc: 'Sports and music series.' },
  { k: 'prem', name: 'Premium', kanji: '極', sub: 'PREMIUM', cost: 600, a: '#3a2a06', b: '#120c02', g: '#ffd84d', minTier: 2, boost: 2, desc: 'Every card Rare or better, and rare finishes are twice as likely.' },
];
// a featured anime each week (changes Monday): its characters are 3x as likely, tier odds unchanged
const WEEK0 = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; })();
const FEAT_POOL = SERIES.filter((s) => s.members.length >= 8).sort((a, b) => a.id - b.id);
const FEAT_S = FEAT_POOL[(((Math.round((WEEK0 - new Date(2026, 0, 5)) / 6048e5) * 7919) % FEAT_POOL.length) + FEAT_POOL.length) % FEAT_POOL.length];
const FEAT_DAYS = Math.ceil((+WEEK0 + 6048e5 - Date.now()) / 864e5);
PACKS.splice(1, 0, { k: 'feat', name: 'Featured', kanji: '旬', sub: 'FEATURED', cost: 200, a: '#08252a', b: '#03090c', g: '#5effd8', feat: FEAT_S.i, face: FEAT_S.members[0].img,
  desc: `<span class="feat-anime">${seriesName(FEAT_S).replace(/[<>&]/g, '')}</span>This week’s anime: its characters are 3× as likely. A new anime in ${FEAT_DAYS} day${FEAT_DAYS === 1 ? '' : 's'}.` });
if (D.season?.ids?.length) {
  const ids = new Set(D.season.ids), top = CHARS.filter((c) => ids.has(c.id)).sort((a, b) => b.fav - a.fav)[0];
  PACKS.splice(2, 0, { k: 'season', name: 'New Season', kanji: '新', sub: D.season.name.toUpperCase(), cost: 150, a: '#2e1604', b: '#0e0602', g: '#ff9a3d', ids, face: top?.img,
    desc: `Characters from ${D.season.name}’s most popular anime, including ones just added.` });
}
const PACK = Object.fromEntries(PACKS.map((p, i) => [p.k, Object.assign(p, { i })]));
const GOD_CHANCE = 1 / 250, PITY = 50;
for (const p of PACKS) {
  const mask = p.genres ? gbit(p.genres) : 0;
  p.pool = CHARS.filter((c) => (!p.ids || p.ids.has(c.id)) && (!p.minTier || c.t >= p.minTier) && (!mask || (c.s >= 0 && (SERIES[c.s].g & mask))));
  // same tier odds as Standard in every pack: weights are rescaled per tier within the pack's pool
  const base = (c) => c.p * (p.feat !== undefined && c.s === p.feat ? 3 : 1);
  const inTier = TIERS.map((_, t) => p.pool.reduce((a, c) => a + (c.t === t ? base(c) : 0), 0));
  p.w = p.pool.map((c) => base(c) * TIER_P[c.t] / inTier[c.t]);
  p.total = p.w.reduce((a, b) => a + b, 0);
  p.tierP = TIERS.map((_, t) => p.pool.reduce((a, c, i) => a + (c.t === t ? p.w[i] : 0), 0) / p.total);
  p.sub_ = {}; // pools restricted to a minimum tier, built when needed
}
{ const used = new Set();
  for (const p of PACKS.slice().sort((a, b) => (a.k === 'feat' ? -1 : b.k === 'feat' ? 1 : a.pool.length - b.pool.length))) {
    const src = (p.k === 'feat' ? FEAT_S.members : p.pool).slice().sort((a, b) => b.fav - a.fav).filter((c) => !used.has(c.id)).slice(0, 4);
    src.forEach((c) => used.add(c.id)); p.covers = src.map((c) => c.img);
  } }
function poolFor(p, minT) {
  if (!minT || minT <= (p.minTier || 0)) return p;
  if (!p.sub_[minT]) { let pool = p.pool.filter((c) => c.t >= minT), w = p.w.filter((_, i) => p.pool[i].t >= minT); if (!pool.length) { pool = CHARS.filter((c) => c.t >= minT); w = pool.map((c) => c.p); } p.sub_[minT] = { pool, w, total: w.reduce((a, b) => a + b, 0) }; }
  return p.sub_[minT];
}
function drawFrom(p, minT = 0) {
  const q = poolFor(p, minT);
  if (!q.cum) { let t = 0; q.cum = q.w.map((x) => (t += x)); }
  const r = Math.random() * q.total; let a = 0, b = q.cum.length - 1;
  while (a < b) { const m = (a + b) >> 1; if (q.cum[m] < r) a = m + 1; else b = m; }
  return q.pool[a];
}
const draw = () => drawFrom(PACK.std);

// ---------- save ----------
const blank = () => ({ v: 1, owned: {}, packs: 0, cards: 0, best: [], setsDone: {}, seq: 0, shards: 300, shardT: 0, settings: { sound: true, volume: 0.6, tear: true, handpull: true, autoflip: false, motion: false, unlimited: false, music: false, musicVol: 0.35, montage: true } });
let S;
try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); } catch { S = blank(); }
S.settings = Object.assign(blank().settings, S.settings);
// shards-only from v14: playtest packs switch off once, and existing players get a starting top-up
if (!S.settings.econ1) { S.settings.econ1 = 1; S.settings.unlimited = false; if ((S.packs || 0) > 0) { S.shards = (S.shards || 0) + 1000; S.econGift = 1; } }
let saveT = 0;
const persist = () => { if (typeof cloudDirty === 'function') cloudDirty(); clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { toast('Couldn’t save: browser storage is full', true); } }, 120); };
addEventListener('pagehide', () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* ignore */ } });
const own = (c) => S.owned[c.id];
// unlimited packs only work for the owner's account (dev tools)
function unl() { return !!S.settings.unlimited && isDev(); }
// finishes, rarest last. Each card rolls one finish; chances are per card.
const FINS = [
  { k: 'n', name: 'Normal', p: 0, mult: 1 }, { k: 'h', name: 'Holo', p: 0.1, mult: 3 }, { k: 'fa', name: 'Full Art', p: 0.025, mult: 5 },
  { k: 'alt', name: 'Alt Color', p: 0.015, mult: 8 }, { k: 'sig', name: 'Signed', p: 0.003, mult: 20 }, { k: 'fas', name: 'Full Art Signed', p: 0.0008, mult: 40 },
];
const FIN = Object.fromEntries(FINS.map((f, i) => [f.k, { ...f, i }]));
FIN.n.p = 1 - FINS.reduce((a, f) => a + f.p, 0);
const rollFin = (boost = 1, holo2 = false) => { let r = Math.random(); for (let i = FINS.length - 1; i > 0; i--) { const q = FINS[i].p * boost * (holo2 && i === 1 ? 2 : 1); if (r < q) return FINS[i].k; r -= q; } return 'n'; };
const tot = (o) => (o ? o.n + o.h + o.fa + o.alt + o.sig + (o.fas || 0) : 0);
const bestFin = (o) => { for (let i = FINS.length - 1; i > 0; i--) if (o?.[FINS[i].k]) return FINS[i].k; return 'n'; };
const anyFav = (o) => !!o && Object.values(o.fav || {}).some(Boolean);
const altStyle = (c) => (c.id % 2 ? 'noir' : 'neon');
// older saves only had normal/holo
const migrate = () => { for (const id in S.owned) { const o = S.owned[id]; o.fas ||= 0; o.got = Math.max(o.got || 0, (o.n || 0) + (o.h || 0) + (o.fa || 0) + (o.alt || 0) + (o.sig || 0)); o.fa ||= 0; o.alt ||= 0; o.sig ||= 0; o.fav ||= { n: !!o.fn, h: !!o.fh }; delete o.fn; delete o.fh; } };
migrate();
const have = (c) => tot(own(c));
const applyMotion = () => document.documentElement.classList.toggle('rm', !!S.settings.motion);
const reduce = () => S.settings.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
sfx.config({ on: S.settings.sound, volume: S.settings.volume });
applyMotion();

// ---------- helpers ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const fmt = (n) => Number(n).toLocaleString();
const pct = (p) => (p >= 0.01 ? (p * 100).toFixed(2) : p >= 0.0001 ? (p * 100).toFixed(4) : (p * 100).toPrecision(2)) + '%';
const oneIn = (p) => '1 in ' + fmt(Math.round(1 / p));
const perPack = (p) => 1 - (1 - p) ** PER_PACK;
const wait = (ms) => new Promise((r) => setTimeout(r, reduce() ? Math.min(ms, 60) : ms));
const dateStr = (t) => new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
function toast(msg, err = false) {
  const el = document.createElement('div'); el.className = 'toast' + (err ? ' err' : ''); el.textContent = msg;
  $('#toasts').append(el); setTimeout(() => el.remove(), 3200);
}
// ---------- shards (欠片): earned over time and from duplicates; packs cost them when unlimited is off ----------
const PACK_COST = 100, EARN = 100, EARN_MS = 600000, CAP = 1800, DUPE = [1, 2, 5, 15, 50, 150, 500];
function tickShards() {
  const now = Date.now(); if (!S.shardT) S.shardT = now;
  if (S.shards >= CAP) S.shardT = now;
  const k = Math.floor((now - S.shardT) / EARN_MS);
  if (k > 0) { S.shardT += k * EARN_MS; S.shards = Math.min(CAP, S.shards + k * EARN); persist(); }
  const chip = $('#packchip'), left = EARN_MS - (now - S.shardT), mm = Math.floor(left / 60000), ss = String(Math.floor(left / 1000) % 60).padStart(2, '0');
  if (chip) chip.innerHTML = unl() ? `<i>∞</i> packs <span class="sh">欠片 ${fmt(S.shards)}</span>` : `<span class="sh">欠片 ${fmt(S.shards)}</span><small>${S.shards >= CAP ? 'full' : `+${EARN} in ${mm}:${ss}`}</small>`;
  $$('[data-open], [data-again]').forEach((b) => { const n = +(b.dataset.open || b.dataset.again); b.disabled = !canAfford(n); });
  const pb = $('#pityBar'); if (pb) pityHTML(pb);
}
const curPack = () => PACK[S.packSel] || PACK.std;
const canAfford = (n, p = curPack()) => unl() || S.shards >= n * costOf(p);
const pityOf = (p) => { if (typeof S.pity !== 'object' || !S.pity) S.pity = { std: +S.pity || 0 }; return S.pity[p.k] || 0; };
const pityHTML = (el) => { const p = curPack(), v = pityOf(p); el.innerHTML = `<div class="meta"><span>${esc(p.name)} pity: Legendary+ guaranteed within <b>${PITY - v}</b> pack${PITY - v === 1 ? '' : 's'}</span><span>${v} / ${PITY}</span></div><div class="bar"><i style="width:${v / PITY * 100}%"></i></div>`; };

// ---------- spring physics: packs and cards lean, follow the pointer, and wobble back ----------
const bodies = new Set(); let physRaf = 0, physLast = 0;
const spring = (x, v, to, k, c, dt) => { v += ((to - x) * k - v * c) * dt; return [x + v * dt, v]; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function physTick(now) {
  physRaf = 0; const dt = Math.min(0.04, (now - (physLast || now)) / 1000); physLast = now;
  for (const b of bodies) { if (!b.el.isConnected) { bodies.delete(b); continue; } if (b.step(dt) && !b.drag) bodies.delete(b); }
  if (bodies.size) physRaf = requestAnimationFrame(physTick); else physLast = 0;
}
const wake = (b) => { bodies.add(b); if (!physRaf) physRaf = requestAnimationFrame(physTick); };
const tiltables = new Set();
addEventListener('deviceorientation', (e) => {
  if (e.gamma == null || reduce()) return;
  for (const b of tiltables) { if (!b.el.isConnected) { tiltables.delete(b); continue; } if (b.drag || b.hover) continue; b.ttx = clamp(e.gamma, -30, 30) * 0.7; b.tty = -clamp(e.beta - 45, -30, 30) * 0.6; wake(b); }
});
// a free body: tilt toward a point, drag/toss with momentum, then spring home
function physBody(el, render) {
  const b = { el, tx: 0, vtx: 0, ttx: 0, ty: 0, vty: 0, tty: 0, x: 0, vx: 0, y: 0, vy: 0, rz: 0, vrz: 0, drag: null, dvx: 0, dvy: 0, hover: false };
  b.step = (dt) => {
    [b.tx, b.vtx] = spring(b.tx, b.vtx, b.ttx, 170, 14, dt); [b.ty, b.vty] = spring(b.ty, b.vty, b.tty, 170, 14, dt);
    if (!b.drag) { [b.x, b.vx] = spring(b.x, b.vx, 0, 65, 8, dt); [b.y, b.vy] = spring(b.y, b.vy, 0, 65, 8, dt); }
    [b.rz, b.vrz] = spring(b.rz, b.vrz, b.drag ? clamp(b.dvx * 0.025, -28, 28) : 0, 110, 9, dt);
    if (b.tf !== undefined) [b.f, b.vf] = spring(b.f, b.vf, b.tf, 120, 11, dt);
    render(b);
    return (b.tf !== undefined ? Math.abs(b.f - b.tf) + Math.abs(b.vf) : 0) + Math.abs(b.tx - b.ttx) + Math.abs(b.ty - b.tty) + Math.abs(b.x) + Math.abs(b.y) + Math.abs(b.rz) + Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.vtx) + Math.abs(b.vty) + Math.abs(b.vrz) < 0.04;
  };
  b.aim = (cx, cy, k = 1) => { if (reduce()) return; const r = el.getBoundingClientRect(); b.ttx = clamp((cx - r.left) / r.width - 0.5, -0.8, 0.8) * 34 * k; b.tty = -clamp((cy - r.top) / r.height - 0.5, -0.8, 0.8) * 30 * k; b.hover = true; wake(b); };
  b.rest = () => { b.ttx = b.tty = 0; b.hover = false; wake(b); };
  b.grab = (e) => { b.drag = { px: e.clientX, py: e.clientY, x0: b.x, y0: b.y, lx: e.clientX, ly: e.clientY, lt: performance.now(), moved: 0 }; b.dvx = b.dvy = 0; wake(b); };
  b.move = (e) => {
    const d = b.drag; if (!d) return;
    const now = performance.now(), dt = Math.max(8, now - d.lt), mix = Math.min(1, dt / 50);
    b.dvx += ((e.clientX - d.lx) / dt * 1000 - b.dvx) * mix; b.dvy += ((e.clientY - d.ly) / dt * 1000 - b.dvy) * mix;
    d.moved += Math.abs(e.clientX - d.lx) + Math.abs(e.clientY - d.ly);
    b.x = d.x0 + e.clientX - d.px; b.y = d.y0 + e.clientY - d.py; d.lx = e.clientX; d.ly = e.clientY; d.lt = now;
    b.ttx = clamp(b.dvx * 0.02, -30, 30); b.tty = clamp(-b.dvy * 0.02, -30, 30); wake(b);
  };
  b.drop = () => { const d = b.drag; if (!d) return 0; const age = performance.now() - d.lt, k = age < 80 ? 1 : 0; b.vx = clamp(b.dvx, -3000, 3000) * k; b.vy = clamp(b.dvy, -3000, 3000) * k; b.drag = null; b.ttx = b.tty = 0; wake(b); return d.moved; };
  tiltables.add(b);
  return b;
}
const packRender = (b) => {
  b.el.style.transform = `translate(${b.x}px, ${b.y}px) rotate(${b.rz}deg) perspective(900px) rotateX(${b.ty}deg) rotateY(${b.tx}deg)`;
  b.el.style.setProperty('--gx', `${50 + b.tx * 2.2}%`); b.el.style.setProperty('--gy', `${40 - b.ty * 2.2}%`);
  b.el.style.setProperty('--go', Math.min(1, 0.25 + (Math.abs(b.tx) + Math.abs(b.ty)) / 30).toFixed(2));
};
// card level: lifetime copies ever pulled (trading or fusing copies away never lowers it)
const LV = [1, 3, 6, 12, 25];
const gotOf = (o) => (o ? Math.max(o.got || 0, tot(o)) : 0);
const lvlOf = (o) => LV.reduce((a, n) => a + (gotOf(o) >= n ? 1 : 0), 0);
const points = (c, o = own(c)) => { if (!o) return 0; let s = 0, k = 1; const v = TIERS[c.t].pts; for (let i = FINS.length - 1; i >= 0; i--) for (let j = 0; j < o[FINS[i].k]; j++) s += (v * FINS[i].mult) / k++; return s * (1 + 0.1 * (lvlOf(o) - 1)); };
function stats() {
  let unique = 0, holos = 0, score = 0;
  for (const id in S.owned) { const c = BY_ID.get(+id); if (!c) continue; const o = S.owned[id]; if (tot(o)) unique++; if (bestFin(o) !== 'n') holos++; score += points(c, o); }
  return { unique, holos, score: Math.round(score), sets: Object.keys(S.setsDone).length };
}
const setProgress = (s) => s.members.reduce((a, c) => a + (have(c) ? 1 : 0), 0);

// ---------- the card ----------
function cardHTML(c, o = {}) {
  const tag = o.tag || 'button', k = TIERS[c.t].kanji, cls = ['card', 't-' + c.t], fin = o.fin || (o.holo ? 'h' : 'n');
  if (fin === 'h') cls.push('holo'); else if (fin === 'fa') cls.push('fullart'); else if (fin === 'alt') cls.push('alt', 'alt-' + altStyle(c)); else if (fin === 'sig') cls.push('signed'); else if (fin === 'fas') cls.push('fullart', 'signed', 'fas');
  if (o.missing) cls.push('missing');
  const lvl = o.missing ? 0 : o.lv ?? lvlOf(own(c)); if (lvl >= 2) cls.push('lv-' + lvl);
  const hunt = (S.bounty || []).some((b) => b.id === c.id); if (hunt) cls.push('hunted');
  const attrs = tag === 'button' ? ` type="button" data-char="${c.id}"${fin !== 'n' ? ` data-fin="${fin}"` : ''} aria-label="${esc(c.name)}, ${TIERS[c.t].name}${fin !== 'n' ? ', ' + FIN[fin].name : ''}${o.missing ? ', not collected' : ''}"` : '';
  return `<${tag} class="${cls.join(' ')}"${attrs} style="--sd:${c.id % 7}">
    <span class="c-frame"><span class="c-art"><img src="${esc(c.img)}" alt="" loading="lazy" decoding="async" draggable="false"><span class="c-tone"></span></span>
    <span class="c-text"><span class="c-name">${esc(c.name)}</span><span class="c-rank">#${c.rank}</span><span class="c-series">${esc(seriesName(seriesOf(c)))}</span></span></span>
    <span class="c-stamp${k.length > 1 ? ' two' : ''}">${k}</span>${c.native ? `<span class="c-native">${esc(c.native)}</span>` : ''}
    <span class="c-count">${o.count > 1 ? '×' + fmt(o.count) : ''}</span>${lvl >= 2 ? `<span class="c-lv">${'★'.repeat(lvl)}</span>` : ''}${o.fav ? '<span class="c-fav">★</span>' : ''}${hunt ? '<span class="c-hunt">🎯</span>' : ''}
    ${fin === 'sig' || fin === 'fas' ? `<span class="c-sig" style="--n:${[...(c.native || c.name)].length}">${esc(c.native || c.name)}</span><span class="c-seal">印</span>` : ''}${fin !== 'n' && fin !== 'h' ? `<span class="c-fin">${FIN[fin].name.toUpperCase()}</span>` : ''}
    <span class="c-foil"></span><span class="c-glare"></span></${tag}>`;
}
const backHTML = () => '<div class="card-back"></div>';

// hover tilt: the hovered card leans toward the pointer and its shine follows
let tiltEl = null;
document.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const card = e.target.closest?.('.card');
  if (tiltEl && tiltEl !== card) untilt();
  if (!card || card.closest('.v-face, .flip, .special') || reduce()) return;
  const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  tiltEl = card; card.classList.add('tilting');
  card.style.setProperty('--rx', `${(x - 0.5) * 18}deg`); card.style.setProperty('--ry', `${(0.5 - y) * 18}deg`);
  card.style.setProperty('--mx', `${x * 100}%`); card.style.setProperty('--my', `${y * 100}%`);
  card.style.setProperty('--fx', `${x * 100}%`); card.style.setProperty('--fy', `${y * 100}%`);
});
function untilt() { if (!tiltEl) return; tiltEl.classList.remove('tilting'); for (const p of ['--rx', '--ry']) tiltEl.style.removeProperty(p); tiltEl = null; }
document.addEventListener('pointerleave', untilt);

// ---------- pulling ----------
function roll(n, pk) {
  const out = [], touched = new Set(); let gained = 0, gods = 0, pities = 0;
  S.hist ||= []; S.tierN ||= TIERS.map(() => 0); S.tierExp ||= TIERS.map(() => 0); S.finN ||= FINS.map(() => 0); while (S.finN.length < FINS.length) S.finN.push(0);
  const ev = EV()?.k;
  for (let k = 0; k < n * PER_PACK; k++) {
    const slot = k % PER_PACK;
    if (slot === 0) { pk.god = Math.random() < GOD_CHANCE * (ev === 'god' ? 2 : 1); pk.hit = false; if (pk.god) gods++; }
    const forced = !pk.god && !pk.hit && slot === PER_PACK - 1 && pityOf(pk) >= PITY - 1;
    if (forced) pities++;
    const c = pk.god ? drawFrom(pk, 3) : forced ? drawFrom(pk, 4) : ev === 'divine' && Math.random() < TIER_P[6] * 2 ? drawFrom(pk, 6) : drawFrom(pk), fin = rollFin(pk.boost || 1, ev === 'holo'), holo = fin === 'h';
    if (c.t >= 4) pk.hit = true;
    if (slot === PER_PACK - 1) S.pity[pk.k] = pk.hit ? 0 : pityOf(pk) + 1;
    S.tierN[c.t]++; S.finN[FIN[fin].i]++; pk.tierP.forEach((q, t) => (S.tierExp[t] += q));
    const L = (S.luck ||= { since: [0, 0, 0], worst: [0, 0, 0], days: {} });
    for (let j = 0; j < 3; j++) { if (c.t >= 4 + j) L.since[j] = 0; else if (++L.since[j] > L.worst[j]) L.worst[j] = L.since[j]; }
    const dd = (L.days[dayKey()] ||= [0, 0, 0]); dd[0]++; if (c.t >= 4) dd[1]++; dd[2] += TIERS[c.t].pts * FIN[fin].mult;
    S.hist.push([c.id, FIN[fin].i, pk.i, Date.now(), pk.god ? 1 : forced ? 2 : 0]);
    const o = (S.owned[c.id] ??= { n: 0, h: 0, fa: 0, alt: 0, sig: 0, fas: 0, fav: {}, first: 0, last: 0 });
    const isNew = !tot(o) ? 'new' : fin !== 'n' && !o[fin] ? fin : '';
    if (tot(o)) { const dg = DUPE[c.t] * (ev === 'dupe' ? 2 : 1); S.shards += dg; gained += dg; }
    const t = Date.now() * 1000 + (S.seq++ % 1000);
    const lv0 = lvlOf(o); o[fin]++; o.got = (o.got ?? tot(o) - 1) + 1; o.first ||= t; o.last = t; (o.lastF ||= {})[fin] = t; const lv1 = lvlOf(o);
    if (c.s >= 0) touched.add(c.s);
    out.push({ c, fin, holo, isNew, lvUp: lv0 && lv1 > lv0 ? lv1 : 0, bounty: claimBounty(c, fin) });
    if (pk.god) addTitle(c, 'God pack'); if (forced) addTitle(c, 'Pity pull'); if (out[out.length - 1].bounty) addTitle(c, 'Bounty'); if (ev) addTitle(c, EVENTS.find((e) => e.k === ev).name); if (c.t === 6 && S.tierN[6] === 1) addTitle(c, 'First Divine'); if (S.packs === 0 && k < PER_PACK) addTitle(c, 'First pack');
    if (c.t >= 4 || FIN[fin].i >= 3) S.best.unshift({ id: c.id, f: fin, t: Date.now() });
  }
  S.best.length = Math.min(S.best.length, 60);
  if (S.luck) { const ks = Object.keys(S.luck.days); if (ks.length > 60) ks.sort((a, b) => dayMs(a) - dayMs(b)).slice(0, ks.length - 60).forEach((k) => delete S.luck.days[k]); }
  if (S.hist.length > 600) S.hist.splice(0, S.hist.length - 500);
  S.packs += n; S.cards += n * PER_PACK;
  const completed = [];
  for (const si of touched) { const s = SERIES[si]; if (s.members.length >= MIN_SET && !S.setsDone[s.id] && setProgress(s) === s.members.length) { S.setsDone[s.id] = Date.now(); completed.push(s); } }
  onPulls(out, pk, n, gods);
  persist();
  return { cards: out, completed, gained, gods, pities };
}

// ---------- particles ----------
function fxCanvas(host) {
  const cv = document.createElement('canvas'); cv.className = 'fx'; host.append(cv);
  const g = cv.getContext('2d'); let parts = [], raf = 0, alive = true;
  const size = () => { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0); };
  size(); addEventListener('resize', size);
  const loop = () => {
    raf = 0; if (!alive) return;
    g.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter((p) => p.life-- > 0);
    for (const p of parts) {
      p.vx *= 0.985; p.vy = p.vy * 0.985 + p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      g.globalAlpha = Math.min(1, p.life / 40); g.fillStyle = p.color;
      if (p.rect) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-p.s, -p.s * 0.45, p.s * 2, p.s * 0.9); g.restore(); }
      else { g.beginPath(); g.arc(p.x, p.y, p.s, 0, 6.3); g.fill(); }
    }
    g.globalAlpha = 1;
    if (parts.length) raf = requestAnimationFrame(loop);
  };
  return {
    burst(x, y, colors, n = 60, confetti = false) {
      if (reduce() || parts.length > 1400) return;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, s = (confetti ? 4 : 2) + Math.random() * (confetti ? 9 : 6);
        parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (confetti ? 5 : 0), g: confetti ? 0.16 : 0.03, life: 70 + Math.random() * 70, s: confetti ? 4 + Math.random() * 3 : 1.5 + Math.random() * 2.2, rect: confetti, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, color: colors[i % colors.length] });
      }
      if (!raf) raf = requestAnimationFrame(loop);
    },
    spray(x, y, dir = 1, n = 3) {
      if (reduce() || parts.length > 1400) return;
      for (let i = 0; i < n; i++) parts.push({ x, y, vx: dir * (1 + Math.random() * 3) + (Math.random() - 0.5) * 2, vy: -1 - Math.random() * 3, g: 0.2, life: 40 + Math.random() * 30, s: 1.5 + Math.random() * 2, rect: true, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.6, color: ['#ece9ff', '#ff2e88', '#22e4ff', '#c9c4ff', '#ffffff'][(Math.random() * 5) | 0] });
      if (!raf) raf = requestAnimationFrame(loop);
    },
    stop() { alive = false; removeEventListener('resize', size); },
  };
}
const centerOf = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const tierColors = (t) => (t >= 6 ? RAINBOW : [TIER_HEX[t], '#ffffff', TIER_HEX[t]]);

// ---------- the pack ----------
{ // zigzag (crimped) edges for the pack's seals
  const T = 26, top = [], bot = [];
  for (let i = 0; i <= T; i++) top.push(`${(i / T * 100).toFixed(2)}% ${i % 2 ? 0 : 9}%`);
  for (let i = T; i >= 0; i--) bot.push(`${(i / T * 100).toFixed(2)}% ${i % 2 ? 100 : 97.6}%`);
  document.documentElement.style.setProperty('--zz-top', `polygon(${top.join(',')}, 100% 100%, 0% 100%)`);
  document.documentElement.style.setProperty('--zz-bot', `polygon(0% 0%, 100% 0%, ${bot.join(',')})`);
}
const packHTML = (stack = 0, p = PACK.std, god = false) => `<div class="pack${god ? ' god' : ''}" style="--pa:${p.a};--pb:${p.b};--pg:${p.g}">${stack ? `<div class="pack-stack">${Array.from({ length: stack }, (_, i) => `<span style="transform:translate(${(i + 1) * 5}px,${(i + 1) * -4}px) rotate(${(i + 1) * 2.2}deg);opacity:${0.85 - i * 0.12}"></span>`).join('')}</div>` : ''}
  <div class="p-side l"></div><div class="p-side r"></div>
  <div class="p-body"><div class="p-skin"></div><div class="p-motif m-${god ? 'god' : p.k}"></div>
    <div class="p-window">${god ? '<div class="p-godart">神</div>' : (p.covers || []).map((u, i) => `<img src="${u}" alt="" draggable="false" style="--i:${i}">`).join('')}<div class="p-gloss"></div></div><div class="p-frame"></div>
    <div class="p-wrinkle"></div><div class="p-puff"></div><div class="p-glare"></div><div class="p-art"><div class="p-kanji${p.kanji.length < 2 ? ' one' : ''}">${god ? '神' : p.kanji}</div><div class="p-name">${god ? 'GOD PACK' : p.sub}</div><div class="p-tag">5 CARDS</div></div><div class="p-crimp"></div></div>
  <div class="p-top"><div class="p-skin"></div><div class="p-wrinkle"></div><div class="p-puff"></div><div class="p-glare"></div><div class="p-crimp"></div><div class="p-tearhint"></div></div><div class="p-cut"></div></div>`;

// Tear the top off: swipe across the top edge (either way), or tap the pack and it tears itself.
function tearOpen(stage, ov, skip, fx, body) {
  const pack = $('.pack', stage), top = $('.p-top', pack), cut = $('.p-cut', pack);
  let p = 0, dir = 0, track = null, done = false, grain = 0, autoing = false, resolve;
  const finished = new Promise((r) => (resolve = r));
  const band = () => { const r = pack.getBoundingClientRect(); return { l: r.left - 20, r: r.right + 20, t: r.top - r.height * 0.18, b: r.top + r.height * 0.34, w: r.width }; };
  const show = () => {
    const d = dir || 1;
    cut.style.clipPath = d > 0 ? `inset(0 ${(1 - p) * 100}% 0 0)` : `inset(0 0 0 ${(1 - p) * 100}%)`;
    top.style.transformOrigin = d > 0 ? '100% 100%' : '0% 100%';
    top.style.transform = `translateY(${-p * 7}px) perspective(300px) rotateX(${p * 34}deg) rotate(${d * p * p * 11}deg)`;
  };
  const finish = () => {
    if (done) return; done = true; cleanup(); p = 1; show();
    sfx.tear(); navigator.vibrate?.([10, 30, 16]);
    const d = dir || 1, w = pack.offsetWidth;
    if (!reduce()) {
      top.animate([{ transform: top.style.transform, opacity: 1 }, { transform: `translate(${d * w * 0.5}px, ${-w * 0.45}px) rotate(${d * 38}deg)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${d * w * 1.3}px, ${w * 0.9}px) rotate(${d * 120}deg)`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
      pack.animate([{ scale: 1 }, { scale: 1.07, offset: 0.25 }, { scale: 0.97, offset: 0.6 }, { scale: 1 }], { duration: 460 });
      $('.ov-stage', ov).animate([{ transform: 'none' }, { transform: 'translate(-7px, 5px)' }, { transform: 'translate(6px, -4px)' }, { transform: 'translate(-3px, 2px)' }, { transform: 'none' }], { duration: 320 });
      const r = pack.getBoundingClientRect(); for (let i = 0; i < 12; i++) fx.spray(r.left + (i / 11) * r.width, r.top + r.height * 0.15, d, 3);
    } else top.style.opacity = '0';
    cut.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: 'forwards' });
    resolve();
  };
  const advance = (dp, speed) => {
    p = Math.min(1, p + dp); grain += dp * 30;
    while (grain >= 1) { grain -= 1; sfx.grain(Math.min(1, speed)); const r = pack.getBoundingClientRect(), d = dir || 1; fx.spray(d > 0 ? r.left + p * r.width : r.right - p * r.width, r.top + r.height * 0.15, d, 2); }
    show(); if (p >= 1) finish();
  };
  const auto = async () => {
    if (autoing || done) return; autoing = true; if (!dir) dir = 1;
    const from = p, t0 = performance.now(), ms = reduce() ? 1 : 180 + 420 * (1 - p);
    while (!done) {
      const k = Math.min(1, (performance.now() - t0) / ms), next = from + (1 - from) * (1 - (1 - k) ** 2);
      advance(next - p, 0.6); if (k >= 1) { finish(); break; }
      await new Promise(requestAnimationFrame);
    }
  };
  const down = (e) => {
    if (e.target.closest('button')) return;
    sfx.unlock(); ov.setPointerCapture?.(e.pointerId);
    const B = band(), inBand = e.clientX >= B.l && e.clientX <= B.r && e.clientY >= B.t && e.clientY <= B.b;
    track = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), inBand, onPack: pack.contains(e.target), moved: 0, grab: !inBand && pack.contains(e.target) && !autoing };
    if (track.grab) body.grab(e);
  };
  const move = (e) => {
    if (!track) { if (!done && e.pointerType === 'mouse') body.aim(e.clientX, e.clientY, 0.7); return; }
    if (done) return;
    if (track.grab) { track.moved += Math.abs(e.clientX - track.x) + Math.abs(e.clientY - track.y); track.x = e.clientX; track.y = e.clientY; body.move(e); return; }
    const B = band(), dx = e.clientX - track.x, now = performance.now(), dt = Math.max(1, now - track.t);
    track.moved += Math.abs(dx) + Math.abs(e.clientY - track.y);
    const inBand = e.clientY >= B.t && e.clientY <= B.b && e.clientX >= B.l && e.clientX <= B.r;
    if (inBand || (dir && track.inBand)) {
      track.inBand = true;
      if (!dir && Math.abs(e.clientX - track.sx) > 8) dir = Math.sign(e.clientX - track.sx);
      if (dir && dir * dx > 0) advance((dir * dx) / (B.w * 0.75), Math.abs(dx) / dt);
    }
    track.x = e.clientX; track.y = e.clientY; track.t = now;
  };
  const up = () => {
    if (!track) return;
    if (track.grab) body.drop();
    const wasTap = track.moved < 12 && track.onPack; track = null;
    if (done) return;
    if (wasTap || p >= 0.45) auto();
  };
  const key = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); auto(); } };
  ov.addEventListener('pointerdown', down); ov.addEventListener('pointermove', move); ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', up);
  document.addEventListener('keydown', key);
  const cleanup = () => { ov.removeEventListener('pointerdown', down); ov.removeEventListener('pointermove', move); ov.removeEventListener('pointerup', up); ov.removeEventListener('pointercancel', up); document.removeEventListener('keydown', key); };
  skip.then(() => { if (!done) { done = true; cleanup(); resolve(); } });
  if (!S.settings.tear) setTimeout(auto, reduce() ? 0 : 450);
  return finished;
}

// ---------- the opening ----------
let opening = false;
async function openPacks(n) {
  if (opening) return;
  const pk = curPack();
  if (!canAfford(n, pk)) { toast(`Not enough shards: ${fmt(n)} ${pk.name} pack${n > 1 ? 's' : ''} cost ${fmt(n * costOf(pk))} 欠片`, true); return; }
  opening = true; sfx.unlock(); untilt();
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
  const close = () => { fx.stop(); ov.remove(); document.body.style.overflow = ''; opening = false; route(); SCENE.wake(); if (achQueue.length) flushAch(); const ups = cards.filter((x) => x.lvUp), maxed = ups.filter((x) => x.lvUp === 5).length; if (ups.length) setTimeout(() => toast(`★ ${fmt(ups.length)} card${ups.length > 1 ? 's' : ''} leveled up${maxed ? ` · ${maxed} hit 5★!` : ''}`), 400); };
  const stage = $('.stage-pack', ov), packBody = physBody($('.pack', stage), packRender);
  ov.addEventListener('pointerleave', () => packBody.rest());

  if (god) {
    stage.classList.add('lit', 'slam'); sfx.whoosh();
    setTimeout(() => { sfx.rumble(3); sfx.special(6); fx.burst(...centerOf(stage), RAINBOW, 160, true); ov.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-12px,8px)' }, { transform: 'translate(10px,-6px)' }, { transform: 'translate(-6px,4px)' }, { transform: 'none' }], { duration: 420 }); navigator.vibrate?.([60, 40, 120]); }, reduce() ? 0 : 560);
    toast('神 GOD PACK: every card is Epic or better!');
  }
  await tearOpen(stage, ov, skip, fx, packBody);
  $('.hint', ov).textContent = '';
  // anticipation: the rarer the best card, the longer it glows and shakes
  if (!skipped && best >= 3) {
    stage.classList.add('lit', 'shake' + Math.min(3, best - 2)); sfx.rumble(best - 2);
    await pause(350 + (best - 3) * 320);
    stage.classList.remove('shake1', 'shake2', 'shake3');
  } else await pause(220);

  if (n === 1 && !skipped) {
    await revealRow(ov, stage, cards, fx, skip, pause, () => skipped);
    if (!skipped) { showActions(ov, close, completed, gained); return; }
  } else if (!skipped) {
    stage.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-30px) scale(1.15)', opacity: 0 }], { duration: 420, fill: 'forwards' });
    fx.burst(...centerOf(stage), tierColors(best), 90);
    sfx.whoosh(); await pause(350);
    const big = cards.filter((x) => isSpecial(x, n)).sort((a, b) => b.c.t - a.c.t || FIN[b.fin].i - FIN[a.fin].i || a.c.rank - b.c.rank);
    if (n >= 10 && S.settings.montage && !skipped) await montage(ov, cards, fx, skip);
    for (const x of big) { if (skipped) break; await specialReveal(ov, x, fx, skip); }
  }
  showSummary(ov, cards, n, completed, close, gained, gods, pities);
}

async function revealRow(ov, stage, cards, fx, skip, pause, isSkipped) {
  const order = cards.map((x, i) => ({ ...x, i })).sort((a, b) => a.c.t - b.c.t || FIN[a.fin].i - FIN[b.fin].i || b.c.rank - a.c.rank); // rarest last
  const row = document.createElement('div'); row.className = 'reveal';
  row.innerHTML = order.map((x) => `<div class="slot"><div class="flip pre-${x.c.t}" style="--tc:${TIER_HEX[x.c.t]}" tabindex="0" role="button" aria-label="Reveal card"><div class="face">${backHTML()}</div><div class="face front">${cardHTML(x.c, { fin: x.fin, tag: 'div' })}</div></div>
    <div class="tagline">${x.bounty ? '<span class="tag bounty">🎯 BOUNTY</span>' : ''}${x.lvUp ? `<span class="tag lvup">★${x.lvUp} LEVEL UP</span>` : ''}${(x.isNew === 'new' ? '<span class="tag new">NEW</span>' : x.isNew ? `<span class="tag new">NEW ${FIN[x.isNew].name.toUpperCase()}</span>` : '')}${(x.fin !== 'n' ? `<span class="tag fin-${x.fin}${x.fin === 'h' ? ' holo' : ''}">${FIN[x.fin].name.toUpperCase()}</span>` : '')}${setTag(x.c)}</div></div>`).join('');
  const slots = $$('.slot', row);
  slots.forEach((s) => (s.style.visibility = 'hidden'));
  if (S.settings.handpull && !isSkipped()) {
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
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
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
const isSpecial = (x, n) => !!x.bounty || x.c.t >= (n <= 10 ? 4 : 5) || x.fin === 'sig' || x.fin === 'fas' || (n <= 10 && x.fin === 'alt');
const setList = (l) => l.slice(0, 4).map((s) => esc(seriesName(s))).join(', ') + (l.length > 4 ? ` and ${fmt(l.length - 4)} more` : '');
const setTag = (c) => { const s = seriesOf(c); if (!s || s.members.length < MIN_SET) return ''; return `<span class="tag setp">${setProgress(s)}/${s.members.length}</span>`; };

function specialReveal(ov, x, fx, skip) {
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

function actionsHTML() {
  return `<button class="btn neon" data-again="1">Open another</button>${MULTI.map((k) => `<button class="btn" data-again="${k}">Open ${fmt(k)}</button>`).join('')}<a class="btn" href="#/collection" data-closeov>Collection</a><button class="btn cyan" data-closeov>Done</button>`;
}
function wireActions(box, close) {
  $$('[data-again]', box).forEach((b) => (b.onclick = () => { sfx.tap(); const k = +b.dataset.again; close(); setTimeout(() => openPacks(k), 60); }));
  $$('[data-closeov]', box).forEach((b) => (b.onclick = () => { sfx.tap(); close(); }));
}
function showActions(ov, close, completed, gained) {
  const b = $('.ov-bottom', ov);
  b.innerHTML = `${gained ? `<div class="muted small">+${fmt(gained)} 欠片 from duplicates</div>` : ''}${completed.length ? `<div class="hint">🏮 Set${completed.length > 1 ? 's' : ''} complete: <b>${setList(completed)}</b></div>` : ''}<div class="row" style="justify-content:center">${actionsHTML()}</div>`;
  wireActions(b, close); tickShards(); sfx.done();
  if (completed.length) { sfx.setDone(); toast(`Set complete: ${seriesName(completed[0])}${completed.length > 1 ? ` +${completed.length - 1} more` : ''}`); }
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
  const list = [...stacks.values()].sort((a, b) => b.c.t - a.c.t || FIN[b.fin].i - FIN[a.fin].i || a.c.rank - b.c.rank);
  const bestX = list[0];
  const cell = (x, i) => `<div class="cell" style="animation-delay:${Math.min(i, 30) * 25}ms">${cardHTML(x.c, { fin: x.fin, count: x.count })}<div class="tagline" style="opacity:1">${x.bounty ? '<span class="tag bounty">🎯 BOUNTY</span>' : ''}${x.lvUp ? `<span class="tag lvup">★${x.lvUp} LEVEL UP</span>` : ''}${(x.isNew === 'new' ? '<span class="tag new">NEW</span>' : x.isNew ? `<span class="tag new">NEW ${FIN[x.isNew].name.toUpperCase()}</span>` : '')}</div></div>`;
  const FIRST = 40;
  const sum = document.createElement('div'); sum.className = 'summary';
  sum.innerHTML = `<div class="summary-head"><h2>Opened ${fmt(n)} ${curPack().name} pack${n > 1 ? 's' : ''}</h2>${gods ? `<div class="godline">神 ${gods > 1 ? fmt(gods) + ' GOD PACKS' : 'GOD PACK'}!</div>` : ''}${pities ? `<div class="muted small">Pity kicked in ${pities}×</div>` : ''}
    <div class="muted">Best pull: <b style="color:${TIER_HEX[bestX.c.t]}">${TIERS[bestX.c.t].name}</b> ${esc(bestX.c.name)} · ${fmt(cards.length)} cards saved</div>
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
  sfx.done(); if (completed.length) sfx.setDone();
}

// ---------- 3D viewer ----------
function viewerHTML(c, fin) {
  return `<div class="viewer" tabindex="0" aria-label="3D view: drag or use arrow keys to turn, F to flip, R to reset">
    <div class="v-stage"><div class="v-card"><div class="v-face front">${cardHTML(c, { fin, tag: 'div' })}<div class="v-shade"></div></div><div class="v-face back">${backHTML()}<div class="v-shade"></div></div></div></div>
    <div class="v-floor" style="--tc:${TIER_HEX[c.t]}"></div>
    <div class="row"><button class="btn sm" data-v="flip">Flip</button><button class="btn sm" data-v="reset">Reset</button><span class="muted small">Drag to spin</span></div></div>`;
}
function wireViewer(box) {
  const stage = $('.v-stage', box), body = $('.v-card', box), front = $('.v-face.front', box), back = $('.v-face.back', box), card = $('.card', front);
  const R = Math.PI / 180, IDLE = reduce() ? 0 : 0.014;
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
    raf = 0; if (!box.isConnected) return;
    const dt = Math.min(50, now - (last || now)); last = now;
    if (target) { const k = 1 - Math.exp(-dt / 90); rx += (target.rx - rx) * k; ry += (target.ry - ry) * k; if (Math.abs(target.rx - rx) + Math.abs(target.ry - ry) < 0.05) { rx = target.rx; ry = target.ry; target = null; } }
    else if (!drag && (vx || vy)) { rx += vx * dt; ry += vy * dt; const f = Math.exp(-dt / 400); vx *= f; vy *= f; if (Math.hypot(vx, vy) < 0.004) vx = vy = 0; }
    else if (!drag && IDLE && now - touched > 2500) ry += IDLE * dt;
    paint();
    if (target || drag || vx || vy || IDLE) raf = requestAnimationFrame(tick); else last = 0;
  };
  const go = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const turn = (x, y) => { vx = vy = 0; target = { rx: x, ry: y }; touched = performance.now(); go(); };
  stage.addEventListener('pointerdown', (e) => { e.preventDefault(); if (drag) return; stage.setPointerCapture(e.pointerId); drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; target = null; vx = vy = 0; samples = []; touched = performance.now(); go(); });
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
  const flip = () => { sfx.flip(); turn(Math.round(rx / 360) * 360, Math.round((ry + 180) / 180) * 180); };
  const reset = () => turn(Math.round(rx / 360) * 360 - 6, Math.round(ry / 360) * 360 - 20);
  box.addEventListener('click', (e) => { const v = e.target.closest('[data-v]')?.dataset.v; if (v === 'flip') flip(); else if (v === 'reset') reset(); });
  box.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [0, -25], ArrowRight: [0, 25], ArrowUp: [25, 0], ArrowDown: [-25, 0] }[e.key];
    if (k) { e.preventDefault(); turn((target?.rx ?? rx) + k[0], (target?.ry ?? ry) + k[1]); } else if (e.key === 'f' || e.key === 'F') flip(); else if (e.key === 'r' || e.key === 'R') reset();
  });
  paint(); go();
}

// ---------- character popup ----------
function openChar(id, preferFin) {
  const c = BY_ID.get(id); if (!c) return;
  sfx.unlock(); sfx.tap();
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  const render = () => {
    const o = own(c), s = seriesOf(c), fin = preferFin && o?.[preferFin] ? preferFin : bestFin(o), setOk = s && s.members.length >= MIN_SET;
    bg.innerHTML = `<div class="modal t-${c.t}" role="dialog" aria-modal="true" aria-labelledby="mName" style="--tc:${TIER_HEX[c.t]}"><button class="close" aria-label="Close">✕</button>
      <div>${have(c) ? viewerHTML(c, fin) : `<div class="viewer"><div class="v-stage" style="cursor:default">${cardHTML(c, { tag: 'div', missing: true })}</div><p class="muted small">Not collected yet</p></div>`}</div>
      <div class="details"><h2 id="mName">${esc(c.name)}</h2>${c.native ? `<div class="native">${esc(c.native)}</div>` : ''}
        <div class="tier-pill t-${c.t}">${TIERS[c.t].kanji} ${TIERS[c.t].name.toUpperCase()}</div>${titlesHTML(c)}<p class="bio loading">Loading bio…</p>
        <dl class="kv"><dt>Series</dt><dd>${setOk ? `<a href="#/set/${s.id}" data-closemodal>${esc(seriesName(s))}</a>` : esc(seriesName(s))}${s && s.english && s.title !== s.english ? `<div class="muted small">${esc(s.title)}</div>` : ''}</dd>
        ${tot(o) ? `<dt>Level</dt><dd><span class="lv-stars">${'★'.repeat(lvlOf(o))}<i>${'★'.repeat(5 - lvlOf(o))}</i></span>${lvlOf(o) < 5 ? `<div class="muted small">${fmt(gotOf(o))} copies pulled · ${fmt(LV[lvlOf(o)] - gotOf(o))} more for ${lvlOf(o) + 1}★</div>` : '<div class="muted small">Max level · +40% points</div>'}</dd>` : ''}
        <dt>Popularity</dt><dd>#${fmt(c.rank)} of ${fmt(CHARS.length)} · ${fmt(c.fav)} favorites on AniList</dd>
        <dt>Drop chance</dt><dd>${pct(c.p)} per card (${oneIn(c.p)})<div class="muted small">${pct(perPack(c.p))} per pack</div></dd>
        <dt>Finishes</dt><dd><table class="fins"><tr><th></th><th>Chance per card</th><th>Value</th><th>Owned</th></tr>${FINS.map((f) => `<tr><td class="fin-${f.k}">${f.name}</td><td>${oneIn(c.p * FIN[f.k].p)}</td><td>${fmt(TIERS[c.t].pts * f.mult)}</td><td>${fmt(o?.[f.k] || 0)}</td></tr>`).join('')}</table></dd>
        <dt>You own</dt><dd>${tot(o) ? `${fmt(tot(o))} ${tot(o) > 1 ? 'copies' : 'copy'}<div class="muted small">${fmt(Math.round(points(c)))} pts · first pulled ${dateStr(o.first / 1000)}</div>` : 'None yet'}</dd>
        ${setOk ? `<dt>Set</dt><dd>${setProgress(s)} / ${s.members.length} collected${S.setsDone[s.id] ? ' · <span style="color:var(--yellow)">complete</span>' : ''}</dd>` : ''}</dl>
        ${tot(o) ? `<div class="owned-row">${FINS.filter((f) => o[f.k]).map((f) => `<button class="btn sm${f.k === fin ? ' cyan' : ''}" data-show="${f.k}" aria-pressed="${f.k === fin}">${f.name}${o[f.k] > 1 ? ' ×' + o[f.k] : ''}</button>`).join('')}</div>` : ''}
        <div class="owned-row">${tot(o) ? `<button class="btn sm" data-fav="${fin}" aria-pressed="${!!o.fav[fin]}">${o.fav[fin] ? '★' : '☆'} Favorite this ${FIN[fin].name.toLowerCase()}</button>` : ''}
          ${tot(o) ? `<button class="btn sm" data-pin aria-pressed="${pinned(c.id, fin)}">${pinned(c.id, fin) ? '📌 On your shelf' : '📌 Add to showcase'}</button>` : ''}
          ${tot(o) ? '<button class="btn sm" data-inspect>⛶ Inspect</button><button class="btn sm" data-gift>🎁 Send to a friend</button><button class="btn sm" data-avatar>🖼 Make avatar</button><button class="btn sm" data-sharec>🔗 Share</button>' : `<button class="btn sm neon" data-craft>⚒ Craft for ${fmt(CRAFT[c.t])} 欠片</button>`}
          ${bountyControls(c)}<a class="btn sm" href="https://anilist.co/character/${c.id}" target="_blank" rel="noopener">AniList ↗</a></div><div class="giftbox"></div>${trainHTML(c)}${isDev() ? devRateHTML(c) : ''}</div></div>`;
    $('.close', bg).onclick = closeM;
    $$('[data-closemodal]', bg).forEach((a) => (a.onclick = closeM));
    $$('[data-fav]', bg).forEach((b) => (b.onclick = () => { const k = b.dataset.fav; o.fav[k] = !o.fav[k]; persist(); sfx.tap(); render(); }));
    $$('[data-show]', bg).forEach((b) => (b.onclick = () => { preferFin = b.dataset.show; sfx.flip(); render(); }));
    $$('[data-pin]', bg).forEach((b) => (b.onclick = () => { togglePin(c.id, fin); sfx.tap(); render(); }));
    $('[data-inspect]', bg)?.addEventListener('click', () => inspect(c, fin));
    wireBounty(bg, c, render); fillBio(bg, c); if (isDev()) wireDevRate(bg, c); wireTrain(bg, c, render); $('[data-sharec]', bg)?.addEventListener('click', () => shareCard(c, fin));
    $('[data-avatar]', bg)?.addEventListener('click', () => setAvatar(c, fin));
    $('[data-craft]', bg)?.addEventListener('click', () => { if (craft(c)) render(); });
    $('[data-gift]', bg)?.addEventListener('click', () => {
      const box = $('.giftbox', bg);
      if (!signedIn()) { box.innerHTML = '<div class="gift"><span class="muted">Sign in on the <a href="#/friends" data-closemodal>Friends</a> tab to send cards to friends.</span></div>'; $$('[data-closemodal]', box).forEach((a) => (a.onclick = closeM)); return; }
      box.innerHTML = friends.length ? `<div class="gift"><b>Send ${esc(c.name)} to…</b><div class="row">${friends.map((f) => `<a class="btn sm" href="#/trade/${f.uid}?give=${c.id}.${fin}" data-closemodal>${avHTML(f.look, f.name)} ${esc(f.name)}</a>`).join('')}</div><span class="muted small">Opens a trade with this card added. Leave their side empty to send it as a gift.</span></div>` : '<div class="gift"><span class="muted">Add friends on the Friends tab first.</span></div>';
      $$('[data-closemodal]', box).forEach((a) => (a.onclick = closeM));
    });
    const v = $('.viewer[tabindex]', bg); if (v) wireViewer(v);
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

// ---------- pages ----------
const main = () => $('#main');
let refresh = () => {};
function heroHTML() {
  return `${eventHTML()}<section class="hero"><div class="hero-l"><h1>Summon the <em>whole</em> anime world.</h1><p>Rip open packs of the ${fmt(CHARS.length)} most-loved anime characters on AniList. Rarer for more popular faces. You earn a free pack’s worth of shards every 10 minutes.</p></div>

    <div class="hero-r">${unl() ? `<span class="muted small" style="font-weight:800;letter-spacing:.12em">PACKS READY</span><div class="inf">∞</div><span class="muted small">Playtest mode: unlimited packs. Every pack holds 5 cards. Watch for Holo, Full Art, Alt Color and Signed finishes.</span>`
      : `<span class="muted small" style="font-weight:800;letter-spacing:.12em">欠片 SHARDS</span><div class="inf sh">${fmt(S.shards)}</div><span class="muted small">A pack costs ${PACK_COST}. You earn ${EARN} every 10 minutes (up to ${fmt(CAP)}), plus more for duplicates.</span>`}</div>
    <div class="carousel" id="carousel" tabindex="0" role="listbox" aria-label="Pack type: drag or use arrow keys to spin, Enter to open"><div class="ring">${PACKS.map((p, i) => `<div class="cslot" data-i="${i}" style="--pg:${p.g}" role="option" aria-label="${esc(p.name)} pack"><div class="cspin">${packHTML(0, p)}</div></div>`).join('')}</div></div>
    <div class="pack-label" id="packLabel"></div>
    <div class="open-row"><button class="btn neon" data-open="1">Open pack</button>${MULTI.map((k) => `<button class="btn cyan" data-open="${k}">Open ${fmt(k)}</button>`).join('')}</div><div class="pity" id="pityBar"></div></section>`;
}
// ---------- the pack carousel: a ring of packs seen from above; drag to spin, it coasts and snaps ----------
function initCarousel(box) {
  const ring = $('.ring', box), slots = $$('.cslot', ring), N = slots.length, STEP = 360 / N, R = () => Math.min(600, Math.max(150, box.clientWidth * 0.4)), TILT = 24;
  const packs = slots.map((sl) => physBody($('.pack', sl), packRender));
  const LITE = matchMedia('(pointer: coarse)').matches;
  let a = -curPack().i * STEP, v = 0, target = a, drag = null, raf = 0, last = 0, shown = -1, lastTick = Math.round(-a / STEP);
  const idx = () => ((Math.round(-a / STEP) % N) + N) % N;
  const label = () => {
    const p = PACKS[idx()]; if (shown === p.i) return; shown = p.i;
    if (S.packSel !== p.k) { S.packSel = p.k; persist(); }
    $('#packLabel').innerHTML = `<b style="--pg:${p.g}">${p.kanji} ${esc(p.name)}</b><span>${p.desc}${p.pool.length < CHARS.length ? ` ${fmt(p.pool.length)} characters.` : ''}</span><span class="pc">${unl() ? 'Free while unlimited is on' : `${fmt(costOf(p))} 欠片 per pack${costOf(p) < p.cost ? ' (sale!)' : ''}`}</span>`;
    slots.forEach((sl, i) => sl.setAttribute('aria-selected', i === p.i));
    tickShards();
  };
  const paint = () => {
    const r = R();
    ring.style.transform = `translateZ(${-r * 0.95}px) rotateX(${-TILT}deg) rotateY(${a}deg)`;
    slots.forEach((sl, i) => {
      const rel = ((i * STEP + a) % 360 + 540) % 360 - 180, f = Math.cos(rel * Math.PI / 180);
      sl.style.transform = `rotateY(${i * STEP}deg) translateZ(${r}px) rotateY(${-(i * STEP + a)}deg) rotateX(${TILT}deg)`; // stays upright and faces you
      // opacity only (no per-frame filters): far packs fade into the dark, which phones and tablets can draw smoothly
      sl.style.opacity = (0.3 + 0.7 * ((f + 1) / 2) ** 1.4).toFixed(3);
      const z = Math.round(f * 100) + 100; if (sl._z !== z) { sl._z = z; sl.style.zIndex = z; }
      sl.classList.toggle('front', Math.abs(rel) < STEP / 2);
      if (!LITE || Math.abs(rel) < STEP) packs[i].el.style.setProperty('--gx', `${50 - rel * 1.4}%`); // the foil shine sweeps as the ring turns
    });
    const n = Math.round(-a / STEP); if (n !== lastTick) { lastTick = n; sfx.tap(); }
    label();
  };
  const tick = (now) => {
    raf = 0; if (!box.isConnected) { window.SCENE?.hold(false); return; }
    const dt = Math.min(40, now - (last || now)); last = now;
    if (!drag) {
      if (Math.abs(v) > 0.04) { a += v * dt; v *= Math.exp(-dt / 420); target = Math.round(a / STEP) * STEP; }
      else { v = 0; const k = 1 - Math.exp(-dt / 110); a += (target - a) * k; if (Math.abs(target - a) < 0.02) { a = target; twirl(); } }
    }
    paint();
    if (drag || v || a !== target) raf = requestAnimationFrame(tick); else { last = 0; window.SCENE?.hold(false); }
  };
  let spun = idx();
  const twirl = () => { const i = idx(); if (i === spun || reduce()) { spun = i; return; } spun = i; const w = $('.cspin', slots[i]); w.getAnimations().forEach((x) => x.cancel()); w.animate([{ transform: 'rotateY(0) translateY(0)' }, { transform: 'rotateY(200deg) translateY(-18px)', offset: 0.55 }, { transform: 'rotateY(360deg) translateY(0)' }], { duration: 750, easing: 'cubic-bezier(.3,.7,.3,1)' }); sfx.whoosh(); };
  const go = () => { if (!raf) { raf = requestAnimationFrame(tick); window.SCENE?.hold(true); } }; // the city freezes while the wheel turns
  const spinTo = (i) => { const cur = Math.round(-a / STEP), d = ((i - ((cur % N) + N) % N) % N + N + N / 2) % N - N / 2; target = -(cur + Math.round(d)) * STEP; v = 0; go(); };
  box.addEventListener('pointerdown', (e) => {
    e.preventDefault(); sfx.unlock(); box.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, sx: e.clientX, t: performance.now(), moved: 0, slot: e.target.closest('.cslot') }; v = 0; go();
  });
  box.addEventListener('pointermove', (e) => {
    if (!drag) { const f = e.target.closest('.cslot.front'); if (f && e.pointerType === 'mouse') packs[+f.dataset.i].aim(e.clientX, e.clientY, 0.8); else packs.forEach((p) => p.hover && p.rest()); return; }
    const now = performance.now(), dx = e.clientX - drag.x, dt = Math.max(8, now - drag.t), da = dx * 0.32;
    a += da; v = v * 0.5 + (da / dt) * 0.5; drag.x = e.clientX; drag.t = now; drag.moved += Math.abs(dx);
    packs.forEach((p) => p.hover && p.rest());
  });
  const up = () => {
    if (!drag) return; const d = drag; drag = null;
    if (performance.now() - d.t > 80) v = 0;
    if (d.moved < 6 && d.slot) { const i = +d.slot.dataset.i; if (i === idx() && Math.abs(target - a) < 1) openPacks(1); else spinTo(i); }
    go();
  };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('pointerleave', () => packs.forEach((p) => p.rest()));
  box.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); spinTo((idx() + (e.key === 'ArrowRight' ? 1 : -1) + N) % N); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPacks(1); }
  });
  addEventListener('resize', () => { if (box.isConnected) paint(); });
  paint();
}
function statsHTML() {
  const st = stats();
  return `<div class="stats"><div class="stat"><b>${(st.unique / CHARS.length * 100).toFixed(1)}%</b><span>Collected (${fmt(st.unique)} / ${fmt(CHARS.length)})</span><div class="bar" style="margin-top:8px"><i style="width:${st.unique / CHARS.length * 100}%"></i></div></div>
    <div class="stat"><b>${fmt(st.holos)}</b><span>With a rare finish</span></div><div class="stat"><b>${fmt(st.score)}</b><span>Collection points</span></div>
    <div class="stat"><b>${fmt(st.sets)} / ${fmt(SETS.length)}</b><span>Sets complete</span></div><div class="stat"><b>${fmt(S.packs)}</b><span>Packs opened</span></div></div>`;
}
function ownedStacks() {
  const out = [];
  for (const id in S.owned) { const c = BY_ID.get(+id), o = S.owned[id]; if (!c) continue; for (const f of FINS) if (o[f.k]) out.push({ c, fin: f.k, count: o[f.k], fav: !!o.fav[f.k], last: o.lastF?.[f.k] || o.last }); }
  return out;
}
function pageHome() {
  const stacks = ownedStacks();
  const latest = [...stacks].sort((a, b) => b.last - a.last).slice(0, 16);
  const best = [...stacks].sort((a, b) => b.c.t - a.c.t || FIN[b.fin].i - FIN[a.fin].i || a.c.rank - b.c.rank).slice(0, 16);
  const near = SETS.map((s) => ({ s, got: setProgress(s) })).filter((x) => x.got && x.got < x.s.members.length).sort((a, b) => b.got / b.s.members.length - a.got / a.s.members.length || b.s.members.length - a.s.members.length).slice(0, 4);
  main().innerHTML = `${heroHTML()}${todayHTML()}<div class="section">${statsHTML()}</div>
    ${latest.length ? `<section class="section"><div class="sec-head"><h2>Latest pulls</h2><a href="#/collection?sort=recent">See all →</a></div><div class="scroller">${latest.map((x) => cardHTML(x.c, x)).join('')}</div></section>
    <section class="section"><div class="sec-head"><h2>Rarest in your binder</h2><a href="#/collection">Collection →</a></div><div class="scroller">${best.map((x) => cardHTML(x.c, x)).join('')}</div></section>` :
    `<section class="section empty">Your binder is empty. Tear open your first pack above.</section>`}
    ${missionsHTML()}
    ${bountyHTML()}
    ${near.length ? `<section class="section"><div class="sec-head"><h2>Almost complete</h2><a href="#/sets">All sets →</a></div><div class="sets">${near.map((x) => setTile(x.s)).join('')}</div></section>` : ''}`;
  initCarousel($('#carousel'));
  $('[data-scroll]')?.addEventListener('click', (e) => $(e.currentTarget.dataset.scroll)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  tickShards();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-open]'); if (b) return openPacks(+b.dataset.open);
});

// collection
const col = { q: '', tiers: new Set(), show: 'owned', sort: 'rarity', fin: '', dupes: false, fav: false, page: 1 };
function colItems() {
  const q = col.q.trim().toLowerCase(), out = [];
  for (const c of CHARS) {
    if (col.tiers.size && !col.tiers.has(c.t)) continue;
    if (q && !(c.name.toLowerCase().includes(q) || (c.native || '').includes(q) || seriesName(seriesOf(c)).toLowerCase().includes(q) || (seriesOf(c)?.title || '').toLowerCase().includes(q) || `#${c.rank}` === q)) continue;
    const o = own(c), n = tot(o);
    if (!n) { if (col.show === 'owned' || col.fin || col.dupes || col.fav) continue; out.push({ c, missing: true }); continue; }
    if (col.show === 'missing') continue;
    const fin = col.fin === 'any' ? bestFin(o) : col.fin || bestFin(o);
    if (col.fin === 'any' && fin === 'n') continue;
    if (col.fin && col.fin !== 'any' && !o[col.fin]) continue;
    const count = col.fin && col.fin !== 'any' ? o[col.fin] : n;
    if (col.dupes && count < 2) continue;
    if (col.fav && !anyFav(o)) continue;
    out.push({ c, fin, count, fav: anyFav(o), last: o.last });
  }
  const s = { rarity: (a, b) => b.c.t - a.c.t || a.c.rank - b.c.rank, rank: (a, b) => a.c.rank - b.c.rank, recent: (a, b) => (b.last || 0) - (a.last || 0) || a.c.rank - b.c.rank,
    copies: (a, b) => (b.count || 0) - (a.count || 0) || a.c.rank - b.c.rank, name: (a, b) => a.c.name.localeCompare(b.c.name) }[col.sort];
  return out.sort(s);
}
function pageCollection(params) {
  if (params.get('sort')) col.sort = params.get('sort');
  main().innerHTML = `<h1>Collection</h1><p class="sub">${fmt(stats().unique)} of ${fmt(CHARS.length)} characters · ${fmt(S.cards)} cards pulled</p>
    <div class="toolbar"><div class="row"><input class="field" id="cq" type="search" placeholder="Search a name, series or #rank" value="${esc(col.q)}" aria-label="Search">
      <select class="select" id="cshow" aria-label="Show"><option value="owned">Owned</option><option value="missing">Missing</option><option value="all">All characters</option></select>
      <select class="select" id="csort" aria-label="Sort"><option value="rarity">Rarest first</option><option value="rank">Most popular first</option><option value="recent">Newest pulls</option><option value="copies">Most copies</option><option value="name">A–Z</option></select></div>
      <div class="row">${TIERS.map((t, i) => `<button class="chip" style="--tc:${TIER_HEX[i]}" data-tier="${i}" aria-pressed="${col.tiers.has(i)}">${t.kanji} ${t.name}</button>`).join('')}
      <select class="select" id="cfin" aria-label="Finish" style="min-height:36px"><option value="">All finishes</option><option value="any">Any rare finish</option>${FINS.slice(1).map((f) => `<option value="${f.k}">${f.name}</option>`).join('')}</select><button class="chip" data-flag="dupes" aria-pressed="${col.dupes}">Duplicates</button><button class="chip" data-flag="fav" aria-pressed="${col.fav}">★ Favorites</button></div></div>
    <div class="found" id="cfound"></div><div class="grid" id="cgrid"></div><div class="pager" id="cpager"></div>`;
  $('#cshow').value = col.show; $('#csort').value = col.sort; $('#cfin').value = col.fin;
  $('#cfin').onchange = (e) => { col.fin = e.target.value; col.page = 1; draw(); };
  const draw = () => {
    const items = colItems(), pages = Math.max(1, Math.ceil(items.length / PAGE)); col.page = Math.min(col.page, pages);
    $('#cfound').textContent = `${fmt(items.length)} ${items.length === 1 ? 'card' : 'cards'}`;
    $('#cgrid').innerHTML = items.length ? items.slice((col.page - 1) * PAGE, col.page * PAGE).map((x) => cardHTML(x.c, x)).join('') : `<div class="empty" style="grid-column:1/-1">${S.cards ? 'No cards match these filters.' : 'No cards yet. Go open a pack!'}</div>`;
    $('#cpager').innerHTML = pages > 1 ? `<button class="btn sm" data-pg="-1" ${col.page === 1 ? 'disabled' : ''}>← Prev</button><span class="muted">Page ${col.page} of ${pages}</span><button class="btn sm" data-pg="1" ${col.page === pages ? 'disabled' : ''}>Next →</button>` : '';
  };
  let qt; $('#cq').oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { col.q = e.target.value; col.page = 1; draw(); }, 140); };
  $('#cshow').onchange = (e) => { col.show = e.target.value; col.page = 1; draw(); };
  $('#csort').onchange = (e) => { col.sort = e.target.value; col.page = 1; draw(); };
  $$('[data-tier]').forEach((b) => (b.onclick = () => { const t = +b.dataset.tier; col.tiers.has(t) ? col.tiers.delete(t) : col.tiers.add(t); b.setAttribute('aria-pressed', col.tiers.has(t)); col.page = 1; draw(); }));
  $$('[data-flag]').forEach((b) => (b.onclick = () => { const k = b.dataset.flag; col[k] = !col[k]; b.setAttribute('aria-pressed', col[k]); col.page = 1; draw(); }));
  $('#cpager').onclick = (e) => { const b = e.target.closest('[data-pg]'); if (!b) return; col.page += +b.dataset.pg; draw(); scrollTo({ top: 0, behavior: reduce() ? 'auto' : 'smooth' }); };
  draw(); refresh = draw;
}

// sets
function setTile(s) {
  const got = setProgress(s), total = s.members.length, done = !!S.setsDone[s.id];
  const faces = s.members.filter((c) => have(c)).sort((a, b) => b.t - a.t || a.rank - b.rank).slice(0, 5);
  return `<a class="set${done ? ' done' : ''}" href="#/set/${s.id}">${done ? '<span class="hanko">完全</span>' : ''}<h3>${esc(seriesName(s))}</h3>
    <div class="faces">${faces.length ? faces.map((c) => `<img src="${esc(c.img)}" alt="" loading="lazy">`).join('') : '<span class="none"></span>'}</div>
    <div class="bar"><i style="width:${got / total * 100}%"></i></div><div class="meta"><span>${got} / ${total}</span><span>${(s.format || s.type || '').replace(/_/g, ' ')}</span></div></a>`;
}
const setsState = { q: '', sort: 'progress', started: false };
function pageSets() {
  main().innerHTML = `<h1>Sets</h1><p class="sub">Every anime with ${MIN_SET}+ characters in the pool is a set. Collect them all for the 完全 seal.</p>
    <div class="toolbar"><div class="row"><input class="field" id="sq" type="search" placeholder="Search a series" value="${esc(setsState.q)}" aria-label="Search sets">
      <select class="select" id="ssort" aria-label="Sort sets"><option value="progress">Most complete</option><option value="size">Biggest</option><option value="name">A–Z</option></select>
      <button class="chip" id="sstarted" aria-pressed="${setsState.started}">Started only</button></div></div><div class="found" id="sfound"></div><div class="sets" id="slist"></div>`;
  $('#ssort').value = setsState.sort;
  const draw = () => {
    const q = setsState.q.trim().toLowerCase();
    let list = SETS.filter((s) => !q || seriesName(s).toLowerCase().includes(q) || s.title.toLowerCase().includes(q)).map((s) => ({ s, got: setProgress(s) }));
    if (setsState.started) list = list.filter((x) => x.got);
    list.sort({ progress: (a, b) => b.got / b.s.members.length - a.got / a.s.members.length || b.s.members.length - a.s.members.length, size: (a, b) => b.s.members.length - a.s.members.length, name: (a, b) => seriesName(a.s).localeCompare(seriesName(b.s)) }[setsState.sort]);
    $('#sfound').textContent = `${fmt(list.length)} sets · ${fmt(Object.keys(S.setsDone).length)} complete`;
    $('#slist').innerHTML = list.slice(0, 150).map((x) => setTile(x.s)).join('') || '<div class="empty" style="grid-column:1/-1">No sets match.</div>';
  };
  let qt; $('#sq').oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { setsState.q = e.target.value; draw(); }, 140); };
  $('#ssort').onchange = (e) => { setsState.sort = e.target.value; draw(); };
  $('#sstarted').onclick = (e) => { setsState.started = !setsState.started; e.target.setAttribute('aria-pressed', setsState.started); draw(); };
  draw(); refresh = draw;
}
function pageSet(id) {
  const s = SERIES.find((x) => x.id === id);
  if (!s) { main().innerHTML = '<div class="empty">That set doesn’t exist. <a href="#/sets">All sets</a></div>'; return; }
  const draw = () => {
    const got = setProgress(s), total = s.members.length, done = S.setsDone[s.id];
    main().innerHTML = `<div class="set-hero"><a href="#/sets" class="muted">← All sets</a><h1>${esc(seriesName(s))}</h1>${s.english && s.english !== s.title ? `<p class="sub">${esc(s.title)}</p>` : ''}
      <div class="bar"><i style="width:${got / total * 100}%${done ? ';background:linear-gradient(90deg,#ffe14d,#ffb02e)' : ''}"></i></div>
      <div class="row" style="justify-content:space-between"><b>${got} / ${total} collected${done ? ` · <span style="color:var(--yellow)">complete since ${dateStr(done)}</span>` : ''}</b><span class="muted small">Silhouettes are the ones you still need</span></div></div>
      <div class="grid">${s.members.map((c) => { const o = own(c); return cardHTML(c, tot(o) ? { fin: bestFin(o), count: tot(o), fav: anyFav(o) } : { missing: true }); }).join('')}</div>`;
  };
  draw(); refresh = draw;
}

// profile & settings
function pageProfile() {
  const st = stats();
  const tierOwned = TIERS.map((_, t) => CHARS.filter((c) => c.t === t && have(c)).length);
  main().innerHTML = `<h1>Your profile</h1>${lookHTML()}<div class="section">${statsHTML()}</div>
    <section class="section"><div class="sec-head"><h2>Showcase</h2><span class="muted small">Pin up to 5 cards from their popup</span></div>${shelfHTML()}</section>
    <section class="section"><div class="sec-head"><h2>Achievements</h2><span class="muted small">${fmt(Object.keys(S.ach || {}).length)} / ${ACH.length} unlocked</span></div>${achHTML()}</section>
    ${cosHTML()}
    <section class="section panel"><h2 style="margin-bottom:14px">Rarity breakdown</h2><div class="tiers">${TIERS.map((t, i) => `<div class="tier-row" style="--tc:${TIER_HEX[i]}"><b>${t.kanji} ${t.name}</b><div class="bar"><i style="width:${tierOwned[i] / TIER_COUNT[i] * 100}%"></i></div><span>${fmt(tierOwned[i])} / ${fmt(TIER_COUNT[i])}</span></div>`).join('')}</div>
      <p class="muted small" style="margin:14px 0 0">Odds per card: ${TIERS.map((t, i) => `${t.name} ${pct(TIER_P[i])}`).join(' · ')}.<br>Finishes per card: ${FINS.slice(1).map((f) => `${f.name} ${pct(f.p)}`).join(' · ')}.</p></section>
    ${S.best.length ? `<section class="section"><div class="sec-head"><h2>Big pulls</h2><span class="muted small">Legendary and up, or Alt Color and Signed, newest first</span></div><div class="scroller">${S.best.slice(0, 20).map((b) => { const c = BY_ID.get(b.id); return c ? cardHTML(c, { fin: b.f || (b.h ? 'h' : 'n') }) : ''; }).join('')}</div></section>` : ''}
    ${devPanelHTML()}<div class="section settings-grid"><section class="panel"><h2>Settings</h2>
      <label class="toggle">Sound effects<input type="checkbox" id="setSound" ${S.settings.sound ? 'checked' : ''}></label>
      <label class="toggle">Volume<input type="range" id="setVol" min="0" max="1" step="0.05" value="${S.settings.volume}"></label>
      <label class="toggle">Music<input type="checkbox" id="setMusic" ${S.settings.music ? 'checked' : ''}></label>
      <label class="toggle">Music volume<input type="range" id="setMVol" min="0" max="1" step="0.05" value="${S.settings.musicVol}"></label>
      <label class="toggle">Montage for 10+ packs<input type="checkbox" id="setMont" ${S.settings.montage ? 'checked' : ''}></label>
      <label class="toggle">Tear packs open by hand<input type="checkbox" id="setTear" ${S.settings.tear ? 'checked' : ''}></label>
      <label class="toggle">Pull cards out by hand<input type="checkbox" id="setPull" ${S.settings.handpull ? 'checked' : ''}></label>
      <label class="toggle">Flip all cards automatically<input type="checkbox" id="setFlip" ${S.settings.autoflip ? 'checked' : ''}></label>
      <label class="toggle">Reduce animations<input type="checkbox" id="setMotion" ${S.settings.motion ? 'checked' : ''}></label></section>
    <section class="panel" id="appPanel">${appHTML()}</section>
    <section class="panel"><h2>Your save</h2><p class="muted">Download your collection as a file, or load one back (for another browser or computer).</p>
      <div class="row"><button class="btn" id="exp">Download save</button><label class="btn">Load save<input type="file" id="imp" accept=".json,application/json" hidden></label></div>
      <p class="muted small" style="margin-top:18px">Start over: wipes every card in this browser.</p><button class="btn" id="wipe" style="border-color:rgba(255,46,136,.5);color:var(--pink)">Reset collection</button></section></div>`;
  const set = (k, v) => { S.settings[k] = v; persist(); sfx.config({ on: S.settings.sound, volume: S.settings.volume }); applyMotion(); };
  $('#setSound').onchange = (e) => { set('sound', e.target.checked); sfx.unlock(); sfx.tap(); };
  $('#setVol').oninput = (e) => set('volume', +e.target.value);
  $('#setVol').onchange = () => { sfx.unlock(); sfx.reveal(3); };
  $('#setTear').onchange = (e) => set('tear', e.target.checked);
  $('#setPull').onchange = (e) => set('handpull', e.target.checked);
  wireTrade(); wireApp(); wireLook(); wireDevPanel();
  $('#setMusic').onchange = (e) => { set('music', e.target.checked); musicSync(); };
  $('#setMVol').oninput = (e) => { set('musicVol', +e.target.value); musicSync(); };
  $('#setMont').onchange = (e) => set('montage', e.target.checked);
  $('#setFlip').onchange = (e) => set('autoflip', e.target.checked);
  $('#setMotion').onchange = (e) => { set('motion', e.target.checked); SCENE.refresh(); };
  $('#exp').onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
    a.download = `shokan-save-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  $('#imp').onchange = async (e) => {
    try { const d = JSON.parse(await e.target.files[0].text()); if (!d || typeof d.owned !== 'object') throw new Error(); S = Object.assign(blank(), d); S.settings = Object.assign(blank().settings, d.settings); migrate(); localStorage.setItem(SAVE_KEY, JSON.stringify(S)); toast('Save loaded'); route(); }
    catch { toast('That file isn’t a SHŌKAN save', true); }
  };
  let armed = 0;
  $('#wipe').onclick = (e) => {
    if (Date.now() - armed > 4000) { armed = Date.now(); e.target.textContent = 'Click again to wipe everything'; return; }
    const keep = S.settings; S = blank(); S.settings = keep; persist(); toast('Collection reset'); route();
  };
  refresh = () => {};
}

// ---------- showcase shelf ----------
const pinned = (id, f) => (S.showcase || []).some((x) => x.id === id && x.f === f);
function togglePin(id, f) {
  S.showcase ||= [];
  const i = S.showcase.findIndex((x) => x.id === id && x.f === f);
  if (i >= 0) S.showcase.splice(i, 1);
  else { if (S.showcase.length >= 5) { toast('Your shelf holds 5 cards: unpin one first', true); return; } S.showcase.push({ id, f }); }
  persist(); checkAch();
}
function shelfHTML() {
  const list = (S.showcase || []).map((x) => ({ c: BY_ID.get(x.id), f: x.f })).filter((x) => x.c);
  return `<div class="shelf">${list.length ? list.map((x, i) => `<div class="shelf-slot" style="--d:${i}">${cardHTML(x.c, { fin: x.f })}</div>`).join('') : '<p class="muted" style="grid-column:1/-1;text-align:center;margin:30px 0">Open a card you own and press <b>📌 Add to showcase</b>.</p>'}</div>`;
}

// ---------- achievements ----------
const ownedInTier = (t) => CHARS.reduce((a, c) => a + (c.t === t && have(c) ? 1 : 0), 0);
const ACH = [
  ['first', 'First rip', 'Open your first pack', 50, () => S.packs >= 1],
  ['p100', 'Pack rat', 'Open 100 packs', 200, () => S.packs >= 100],
  ['p1k', 'Pack hoarder', 'Open 1,000 packs', 500, () => S.packs >= 1000],
  ['p10k', 'Pack legend', 'Open 10,000 packs', 1500, () => S.packs >= 10000],
  ['u100', 'Starting a binder', 'Collect 100 characters', 150, () => stats().unique >= 100],
  ['u500', 'Serious collector', 'Collect 500 characters', 400, () => stats().unique >= 500],
  ['u1k', 'Archivist', 'Collect 1,000 characters', 800, () => stats().unique >= 1000],
  ['u2500', 'Curator', 'Collect 2,500 characters', 1500, () => stats().unique >= 2500],
  ['uall', 'Completionist', 'Collect every character', 5000, () => stats().unique >= CHARS.length],
  ['fh', 'Shiny!', 'Pull a Holo', 50, () => (S.finN?.[1] || 0) > 0],
  ['ffa', 'Edge to edge', 'Pull a Full Art', 100, () => (S.finN?.[2] || 0) > 0],
  ['falt', 'Remix', 'Pull an Alt Color', 200, () => (S.finN?.[3] || 0) > 0],
  ['fsig', 'Autograph', 'Pull a Signed card', 500, () => (S.finN?.[4] || 0) > 0],
  ['t4', 'Legend', 'Pull a Legendary', 150, () => (S.tierN?.[4] || 0) > 0],
  ['t5', 'Myth made real', 'Pull a Mythic', 400, () => (S.tierN?.[5] || 0) > 0],
  ['t6', 'Touched by a god', 'Pull a Divine', 1000, () => (S.tierN?.[6] || 0) > 0],
  ['all6', 'Pantheon', 'Own every Divine character', 3000, () => ownedInTier(6) === TIER_COUNT[6]],
  ['god', '神', 'Open a god pack', 500, () => (S.gods || 0) > 0],
  ['s1', 'Full set', 'Complete a set', 150, () => Object.keys(S.setsDone).length >= 1],
  ['s10', 'Set hunter', 'Complete 10 sets', 500, () => Object.keys(S.setsDone).length >= 10],
  ['s50', 'Set master', 'Complete 50 sets', 1500, () => Object.keys(S.setsDone).length >= 50],
  ['op', 'King of the Pirates', 'Complete the ONE PIECE set', 1000, () => SETS.some((s) => s.title === 'ONE PIECE' && S.setsDone[s.id])],
  ['holoset', 'Shining set', 'Own a whole set (3+) in Holo or better', 800, () => SETS.some((s) => s.members.every((c) => bestFin(own(c)) !== 'n' && have(c)))],
  ['fuse1', 'Alchemist', 'Trade up once', 100, () => (S.fuses || 0) >= 1],
  ['fuse100', 'Grand alchemist', 'Trade up 100 times', 1000, () => (S.fuses || 0) >= 100],
  ['shelf', 'On display', 'Fill your showcase shelf', 100, () => (S.showcase || []).length >= 5],
  ['daily', 'Busy day', 'Finish all 3 daily missions', 200, () => (S.dailyDone || 0) >= 1],
  ['streak7', 'Every day', 'Finish your daily missions 7 days in a row', 1000, () => (S.streak || 0) >= 7],
].map(([id, name, desc, reward, test]) => ({ id, name, desc, reward, test }));
var unlReady = false;
let achQueue = [];
function checkAch() {
  S.ach ||= {};
  for (const a of ACH) {
    if (S.ach[a.id]) continue;
    let ok = false; try { ok = a.test(); } catch { ok = false; }
    if (ok) { S.ach[a.id] = Date.now(); S.shards += a.reward; achQueue.push(a); }
  }
  if (achQueue.length) { persist(); if (!document.querySelector('.ov')) flushAch(); }
  if (unlReady) checkUnlocks();
}
function flushAch() {
  const q = achQueue; achQueue = [];
  q.slice(0, 3).forEach((a, i) => setTimeout(() => { toast(`🏆 ${a.name}: +${fmt(a.reward)} 欠片`); sfx.setDone(); }, i * 700));
  if (q.length > 3) setTimeout(() => toast(`🏆 +${q.length - 3} more achievements`), 2200);
  tickShards();
}
function achHTML() {
  S.ach ||= {};
  return `<div class="achs">${ACH.map((a) => { const t = S.ach[a.id]; return `<div class="ach${t ? ' got' : ''}"><span class="ai">${t ? '🏆' : '🔒'}</span><b>${esc(a.name)}</b><span>${esc(a.desc)}</span><small>${t ? `Unlocked ${dateStr(t)}` : `+${fmt(a.reward)} 欠片`}</small></div>`; }).join('')}</div>`;
}

// ---------- daily missions (3 a day, reset at local midnight) ----------
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
function seeded(seed) { let h = 2166136261; for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; }
const GENRE_PACKS = PACKS.filter((p) => p.genres);
const MISSION_KINDS = [
  (r) => { const g = [10, 25, 50][(r() * 3) | 0]; return { k: 'packs', goal: g, text: `Open ${g} packs`, reward: g === 10 ? 100 : g === 25 ? 200 : 300 }; },
  (r) => { const t = [2, 3, 4][(r() * 3) | 0], g = { 2: 5, 3: 2, 4: 1 }[t]; return { k: 'tier', p: t, goal: g, text: `Pull ${g} ${TIERS[t].name}-or-better card${g > 1 ? 's' : ''}`, reward: { 2: 150, 3: 250, 4: 400 }[t] }; },
  (r) => { const f = r() < 0.6 ? 1 : 2, g = f === 1 ? 3 : 1; return { k: 'fin', p: f, goal: g, text: `Pull ${g} ${FINS[f].name}-or-better finish${g > 1 ? 'es' : ''}`, reward: f === 1 ? 150 : 300 }; },
  (r) => { const p = GENRE_PACKS[(r() * GENRE_PACKS.length) | 0], g = r() < 0.5 ? 3 : 5; return { k: 'genre', p: p.k, goal: g, text: `Open ${g} ${p.name} packs`, reward: g === 3 ? 150 : 250 }; },
  (r) => { const g = r() < 0.5 ? 10 : 25; return { k: 'new', goal: g, text: `Collect ${g} new characters`, reward: g === 10 ? 150 : 300 }; },
  (r) => { const g = r() < 0.6 ? 1 : 3; return { k: 'fuse', goal: g, text: `Trade up ${g} time${g > 1 ? 's' : ''}`, reward: g === 1 ? 200 : 400 }; },
];
function daily() {
  const key = dayKey();
  if (S.daily?.key === key) return S.daily;
  const prev = S.daily, r = seeded('shokan' + key), kinds = MISSION_KINDS.map((f, i) => ({ f, o: r() })).filter((x) => !x.f.req || !unlReady || isUnl(x.f.req)).sort((a, b) => a.o - b.o).slice(0, 3);
  // the streak continues only if yesterday's missions were all finished
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (!(prev && prev.key === dayKey(y) && prev.bonus)) S.streak = prev?.key === key ? S.streak : 0;
  S.daily = { key, list: kinds.map((x) => ({ ...x.f(r), prog: 0, claimed: false })), bonus: false };
  persist();
  return S.daily;
}
function bumpMission(k, amt, test = () => true) {
  const d = daily(); let changed = false;
  for (const m of d.list) if (m.k === k && !m.claimed && m.prog < m.goal && test(m)) { m.prog = Math.min(m.goal, m.prog + amt(m)); changed = true; }
  return changed;
}
function onPulls(out, pk, n, gods) {
  S.gods = (S.gods || 0) + gods; if (pk.k === 'feat') S.featN = (S.featN || 0) + n;
  bumpMission('packs', () => n);
  bumpMission('genre', () => n, (m) => m.p === pk.k);
  bumpMission('tier', (m) => out.filter((x) => x.c.t >= m.p).length);
  bumpMission('fin', (m) => out.filter((x) => FIN[x.fin].i >= m.p).length);
  bumpMission('new', () => out.filter((x) => x.isNew === 'new').length);
  setTimeout(checkAch, 0);
}
function missionsHTML() {
  const d = daily(), all = d.list.every((m) => m.claimed), now = new Date(), mid = new Date(now); mid.setHours(24, 0, 0, 0);
  const left = mid - now, hh = Math.floor(left / 3600000), mm = Math.floor(left / 60000) % 60;
  return `<section class="section panel missions"><div class="sec-head"><h2>Daily missions</h2><span class="muted small">New missions in ${hh}h ${mm}m · streak ${S.streak || 0} 🔥</span></div>
    ${d.list.map((m, i) => `<div class="mission${m.claimed ? ' done' : ''}"><div><b>${esc(m.text)}</b><div class="bar"><i style="width:${m.prog / m.goal * 100}%"></i></div></div><span class="mp">${fmt(m.prog)} / ${fmt(m.goal)}</span>
      ${m.claimed ? '<span class="mc">✓</span>' : `<button class="btn sm${m.prog >= m.goal ? ' neon' : ''}" data-claim="${i}" ${m.prog >= m.goal ? '' : 'disabled'}>+${fmt(m.reward)} 欠片</button>`}</div>`).join('')}
    <div class="mission bonus${d.bonus ? ' done' : ''}"><div><b>Finish all three</b><span class="muted small"> · bonus + streak</span></div><span></span>${d.bonus ? '<span class="mc">✓</span>' : `<button class="btn sm${all ? ' neon' : ''}" data-claim="bonus" ${all ? '' : 'disabled'}>+300 欠片</button>`}</div></section>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-claim]'); if (!b) return;
  const d = daily();
  if (b.dataset.claim === 'bonus') { if (d.bonus || !d.list.every((m) => m.claimed)) return; d.bonus = true; S.shards += 300; S.streak = (S.streak || 0) + 1; S.dailyDone = (S.dailyDone || 0) + 1; }
  else { const m = d.list[+b.dataset.claim]; if (!m || m.claimed || m.prog < m.goal) return; m.claimed = true; S.shards += m.reward; }
  sfx.done(); persist(); checkAch(); tickShards(); refresh();
});

// ---------- trade-up: 10 spare copies of one tier become 1 card of the next ----------
const FUSE_N = 10;
// spare copies: normal-finish duplicates only (your first copy and every rare finish are kept)
const spareN = (o) => (o ? (o.h + o.fa + o.alt + o.sig + (o.fas || 0) > 0 ? o.n : Math.max(0, o.n - 1)) : 0);
function spares(t) {
  const out = [];
  for (const c of CHARS) if (c.t === t) { const k = spareN(own(c)); if (k) out.push({ c, k }); }
  return out.sort((a, b) => b.k - a.k || b.c.rank - a.c.rank); // use the most-duplicated, least popular first
}
const tu = { t: 0 };
function pageTradeup() {
  const draw = () => {
    const rows = TIERS.slice(0, 6).map((t, i) => ({ i, n: spares(i).reduce((a, x) => a + x.k, 0) }));
    if (!rows[tu.t]) tu.t = 0;
    const pick = [], sp = spares(tu.t); for (const x of sp) for (let j = 0; j < x.k && pick.length < FUSE_N; j++) pick.push(x.c);
    const ready = pick.length >= FUSE_N;
    main().innerHTML = `<h1>Trade-up</h1><p class="sub">Fuse ${FUSE_N} spare copies of one tier into 1 random card of the next tier. Only extra normal copies are used: you always keep your first copy and every rare finish.</p>
      <div class="row section">${rows.map((r) => `<button class="chip" style="--tc:${TIER_HEX[r.i]}" data-tu="${r.i}" aria-pressed="${r.i === tu.t}">${TIERS[r.i].kanji} ${TIERS[r.i].name} → ${TIERS[r.i + 1].name} · ${fmt(r.n)} spare</button>`).join('')}</div>
      <section class="section panel fuse"><div class="fuse-ring">${pick.map((c, i) => `<div class="fuse-card" style="--a:${i * 36}deg">${cardHTML(c, { tag: 'div' })}</div>`).join('')}${Array.from({ length: FUSE_N - pick.length }, (_, i) => `<div class="fuse-card empty" style="--a:${(pick.length + i) * 36}deg"></div>`).join('')}
        <div class="fuse-core" style="--tc:${TIER_HEX[tu.t + 1]}">${TIERS[tu.t + 1].kanji}</div></div>
        <div class="row" style="justify-content:center"><button class="btn neon" id="fuseBtn" ${ready ? '' : 'disabled'}>Fuse into a ${TIERS[tu.t + 1].name}</button>${ready && spares(tu.t).reduce((a, x) => a + x.k, 0) >= FUSE_N * 2 ? '<button class="btn cyan" id="fuseAll">Fuse all</button>' : ''}</div>
        <p class="muted small" style="text-align:center">${ready ? `Uses: ${[...new Set(pick.map((c) => c.name))].slice(0, 6).map(esc).join(', ')}${new Set(pick).size > 6 ? '…' : ''}` : `You need ${FUSE_N - pick.length} more spare ${TIERS[tu.t].name} copies.`} · Trade-ups so far: ${fmt(S.fuses || 0)}</p></section>`;
    $$('[data-tu]').forEach((b) => (b.onclick = () => { tu.t = +b.dataset.tu; sfx.tap(); draw(); }));
    $('#fuseBtn')?.addEventListener('click', () => fuse(pick, tu.t));
    $('#fuseAll')?.addEventListener('click', () => fuseAll(tu.t));
  };
  draw(); refresh = draw;
}
function consume(list) { for (const c of list) { const o = own(c); o.n--; } }
function fuseResult(t) {
  const c = drawFrom(PACK.std, t + 1); const pool = c.t === t + 1 ? c : CHARS.find((x) => x.t === t + 1);
  const fin = rollFin(), o = (S.owned[pool.id] ??= { n: 0, h: 0, fa: 0, alt: 0, sig: 0, fas: 0, fav: {}, first: 0, last: 0 });
  const isNew = !tot(o) ? 'new' : fin !== 'n' && !o[fin] ? fin : '';
  const ts = Date.now() * 1000 + (S.seq++ % 1000); o[fin]++; o.got = (o.got ?? tot(o) - 1) + 1; o.first ||= ts; o.last = ts; (o.lastF ||= {})[fin] = ts;
  S.fuses = (S.fuses || 0) + 1; bumpMission('fuse', () => 1); addTitle(pool, 'Fused');
  if (pool.s >= 0) { const s = SERIES[pool.s]; if (s.members.length >= MIN_SET && !S.setsDone[s.id] && setProgress(s) === s.members.length) { S.setsDone[s.id] = Date.now(); toast(`🏮 Set complete: ${seriesName(s)}`); } }
  return { c: pool, fin, isNew };
}
async function fuse(pick, t) {
  if (pick.length < FUSE_N || opening) return;
  opening = true; sfx.unlock();
  const ring = $('.fuse-ring'), cards = $$('.fuse-card:not(.empty)', ring), core = $('.fuse-core', ring), [cx, cy] = centerOf(core);
  consume(pick); const x = fuseResult(t); persist();
  sfx.rumble(2);
  await Promise.all(cards.map((el, i) => { const [ex, ey] = centerOf(el); return el.animate([{ transform: getComputedStyle(el).transform, opacity: 1 }, { transform: `translate(${cx - ex}px, ${cy - ey}px) rotate(${360 + i * 20}deg) scale(0.2)`, opacity: 0.2 }], { duration: reduce() ? 1 : 700 + i * 40, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }).finished; }));
  core.animate([{ scale: 1, filter: 'brightness(1)' }, { scale: 1.6, filter: 'brightness(3)' }, { scale: 1, filter: 'brightness(1)' }], { duration: 400 });
  const ov = document.createElement('div'); ov.className = 'ov'; ov.innerHTML = '<div class="ov-top"></div><div class="ov-stage"></div><div class="ov-bottom"></div>'; document.body.append(ov);
  const fx = fxCanvas(ov); fx.burst(innerWidth / 2, innerHeight / 2, tierColors(x.c.t), 140, true);
  await specialReveal(ov, x, fx, new Promise(() => {}));
  fx.stop(); ov.remove(); opening = false; checkAch(); flushAch(); refresh();
}
function fuseAll(t) {
  if (opening) return;
  const got = [];
  for (let guard = 0; guard < 500; guard++) {
    const pick = [], sp = spares(t); for (const x of sp) for (let j = 0; j < x.k && pick.length < FUSE_N; j++) pick.push(x.c);
    if (pick.length < FUSE_N) break; consume(pick); got.push(fuseResult(t));
  }
  persist(); checkAch(); flushAch();
  if (!got.length) return;
  const ov = document.createElement('div'); ov.className = 'ov'; ov.innerHTML = '<div class="ov-top"></div><div class="ov-stage"></div><div class="ov-bottom"></div>'; document.body.append(ov);
  opening = true;
  showSummary(ov, got, 0, [], () => { ov.remove(); document.body.style.overflow = ''; opening = false; refresh(); }, 0, 0, 0);
  $('.summary-head h2', ov).textContent = `Fused ${fmt(got.length)} times`;
  $('.sum-actions', ov).innerHTML = '<button class="btn cyan" data-closeov>Done</button>';
  $('[data-closeov]', ov).onclick = () => { ov.remove(); document.body.style.overflow = ''; opening = false; refresh(); };
}

// ---------- binder: a real book; drag a page to turn it ----------
const bind = { sort: 'rank', show: 'all', spread: 0 };
function binderItems() {
  let list = bind.show === 'owned' ? CHARS.filter((c) => have(c)) : CHARS.slice();
  const by = {
    rank: (a, b) => a.rank - b.rank,
    anime: (a, b) => seriesName(seriesOf(a)).localeCompare(seriesName(seriesOf(b))) || a.rank - b.rank,
    rarity: (a, b) => b.t - a.t || a.rank - b.rank,
    name: (a, b) => a.name.localeCompare(b.name),
    newest: (a, b) => (own(b)?.last || 0) - (own(a)?.last || 0) || a.rank - b.rank,
    fin: (a, b) => FIN[bestFin(own(b))].i - FIN[bestFin(own(a))].i || (have(b) ? 1 : 0) - (have(a) ? 1 : 0) || a.rank - b.rank,
  }[bind.sort];
  return list.sort(by);
}
function pageBinder() {
  const single = () => innerWidth < 760, per = () => (single() ? 9 : 18);
  let items = binderItems(), turning = false;
  const pages = () => Math.max(1, Math.ceil(items.length / per()));
  const pocket = (c) => (c ? `<div class="pocket">${have(c) ? cardHTML(c, { fin: bestFin(own(c)), count: tot(own(c)), fav: anyFav(own(c)) }) : cardHTML(c, { missing: true })}</div>` : '<div class="pocket empty"></div>');
  const pageHTML = (pi) => { const a = pi * 9; return `<div class="pgrid">${Array.from({ length: 9 }, (_, i) => pocket(items[a + i])).join('')}</div><span class="pnum">${pi + 1}</span>`; };
  main().innerHTML = `<div class="sec-head"><div><h1>Binder</h1><p class="sub">${fmt(stats().unique)} of ${fmt(CHARS.length)} pockets filled</p></div></div>
    <div class="toolbar"><div class="row"><select class="select" id="bsort" aria-label="Sort"><option value="rank">Number (1–${fmt(CHARS.length)})</option><option value="anime">Anime A–Z</option><option value="rarity">Rarity</option><option value="fin">Best finish</option><option value="name">Name A–Z</option><option value="newest">Newest pulls</option></select>
      <select class="select" id="bshow" aria-label="Show"><option value="all">Every pocket (missing shown)</option><option value="owned">Only cards I own</option></select>
      <input class="field" id="bjump" type="search" placeholder="Jump to a name, anime or #rank" aria-label="Jump to" style="flex:1 1 220px"></div></div>
    <div class="book-wrap"><div class="book${single() ? ' single' : ''}" id="book"><div class="page left" id="pl"></div>${single() ? '' : '<div class="page right" id="pr"></div>'}<div class="spine"></div></div></div>
    <div class="pager"><button class="btn sm" id="bprev">← Prev</button><span class="muted" id="bpi"></span><button class="btn sm" id="bnext">Next →</button></div>
    <p class="muted small" style="text-align:center">Drag a page to turn it · arrow keys work too</p>`;
  $('#bsort').value = bind.sort; $('#bshow').value = bind.show;
  const book = $('#book');
  const render = () => {
    bind.spread = Math.max(0, Math.min(bind.spread, pages() - 1));
    const s = bind.spread;
    if (single()) $('#pl').innerHTML = pageHTML(s);
    else { $('#pl').innerHTML = pageHTML(s * 2); $('#pr').innerHTML = pageHTML(s * 2 + 1); }
    $('#bpi').textContent = single() ? `Page ${s + 1} of ${fmt(pages())}` : `Pages ${s * 2 + 1}–${s * 2 + 2} of ${fmt(pages() * 2)}`;
    $('#bprev').disabled = s === 0; $('#bnext').disabled = s >= pages() - 1;
  };
  // a page leaf turns around the spine: forward from the right page, back from the left
  function makeLeaf(dir) {
    const s = bind.spread, ns = s + dir, leaf = document.createElement('div');
    leaf.className = `leaf ${dir > 0 ? 'fwd' : 'back'}${single() ? ' single' : ''}`;
    let front, back, under;
    if (single()) { front = pageHTML(dir > 0 ? s : ns); back = ''; under = pageHTML(dir > 0 ? ns : s); }
    else if (dir > 0) { front = pageHTML(s * 2 + 1); back = pageHTML(ns * 2); under = pageHTML(ns * 2 + 1); }
    else { front = pageHTML(s * 2); back = pageHTML(ns * 2 + 1); under = pageHTML(ns * 2); }
    leaf.innerHTML = `<div class="lf front page">${front}</div><div class="lf backf page">${back}</div><div class="lshade"></div>`;
    if (single()) { if (dir > 0) $('#pl').innerHTML = under; else { leaf.style.transform = 'rotateY(-180deg)'; } }
    else (dir > 0 ? $('#pr') : $('#pl')).innerHTML = under;
    book.append(leaf);
    return { leaf, ns, sign: single() || dir > 0 ? -1 : 1, from: single() && dir < 0 ? -180 : 0 };
  }
  const setAng = (L, deg) => { L.leaf.style.transform = `rotateY(${deg}deg)`; $('.lshade', L.leaf).style.opacity = (Math.sin(Math.abs(deg) * Math.PI / 180) * 0.45).toFixed(3); };
  async function finishTurn(L, cur, done) {
    const end = done ? (L.from === -180 ? 0 : L.sign * 180) : L.from;
    const a = L.leaf.animate([{ transform: `rotateY(${cur}deg)` }, { transform: `rotateY(${end}deg)` }], { duration: reduce() ? 1 : 260 + Math.abs(end - cur) * 2.2, easing: 'cubic-bezier(.25,.8,.3,1)', fill: 'forwards' });
    if (done) setTimeout(() => sfx.flip(), 120);
    await a.finished;
    if (done) bind.spread = L.ns;
    L.leaf.remove(); turning = false; if (book.isConnected) render(); // the page may have been left mid-turn
  }
  async function turn(dir) {
    if (turning || bind.spread + dir < 0 || bind.spread + dir > pages() - 1) return;
    turning = true; const L = makeLeaf(dir); setAng(L, L.from); sfx.whoosh(); await finishTurn(L, L.from, true);
  }
  let drag = null;
  book.addEventListener('pointerdown', (e) => {
    if (turning || e.button > 0) return;
    const r = book.getBoundingClientRect(), x = e.clientX - r.left, onRight = single() ? x > r.width * 0.5 : x > r.width / 2;
    drag = { x0: e.clientX, y0: e.clientY, dir: onRight ? 1 : -1, L: null, w: single() ? r.width : r.width / 2, ang: 0, v: 0, t: performance.now(), target: e.target };
  });
  book.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x0;
    if (!drag.L) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - drag.y0)) return;
      const dir = dx < 0 ? 1 : -1;
      if (bind.spread + dir < 0 || bind.spread + dir > pages() - 1) { drag = null; return; }
      drag.dir = dir; turning = true; drag.L = makeLeaf(dir); book.setPointerCapture(e.pointerId); sfx.whoosh();
    }
    const L = drag.L, p = Math.max(0, Math.min(1, (L.from === -180 ? dx : -dx * drag.dir) / (drag.w * 1.6)));
    const ang = L.from === -180 ? -180 + p * 180 : L.sign * 180 * p;
    const now = performance.now(); drag.v = (ang - drag.ang) / Math.max(8, now - drag.t); drag.ang = ang; drag.t = now; setAng(L, ang);
  });
  const up = () => {
    if (!drag) return; const d = drag; drag = null;
    if (!d.L) return;
    const prog = Math.abs(d.ang - d.L.from) / 180, flick = Math.abs(d.v) > 0.25 && Math.sign(d.v) === Math.sign((d.L.from === -180 ? 0 : d.L.sign * 180) - d.L.from);
    finishTurn(d.L, d.ang, prog > 0.4 || flick);
  };
  book.addEventListener('pointerup', up); book.addEventListener('pointercancel', up);
  book.addEventListener('click', (e) => { if (turning) e.stopPropagation(); }, true);
  $('#bprev').onclick = () => turn(-1); $('#bnext').onclick = () => turn(1);
  const key = (e) => { if (!book.isConnected) return removeEventListener('keydown', key); if (document.querySelector('.modal-bg, .ov') || e.target.matches('input, select')) return; if (e.key === 'ArrowRight') turn(1); else if (e.key === 'ArrowLeft') turn(-1); };
  addEventListener('keydown', key);
  $('#bsort').onchange = (e) => { bind.sort = e.target.value; items = binderItems(); bind.spread = 0; render(); };
  $('#bshow').onchange = (e) => { bind.show = e.target.value; items = binderItems(); bind.spread = 0; render(); };
  let jt; $('#bjump').oninput = (e) => { clearTimeout(jt); jt = setTimeout(() => {
    const q = e.target.value.trim().toLowerCase(); if (!q) return;
    const i = items.findIndex((c) => `#${c.rank}` === q || String(c.rank) === q || c.name.toLowerCase().includes(q) || seriesName(seriesOf(c)).toLowerCase().includes(q));
    if (i >= 0) { bind.spread = Math.floor(i / per()); render(); const el = $$('.pocket', book)[i % per()]; el?.classList.add('found'); setTimeout(() => el?.classList.remove('found'), 1600); }
  }, 250); };
  render(); refresh = () => { items = binderItems(); render(); };
}

// ---------- cosmetics: card backs and pack finishes ----------
const BACKS = [['neon', 'Neon', 0], ['ink', 'Manga ink', 800], ['sakura', 'Sakura', 1500], ['gold', 'Gold foil', 3000], ['void', 'Starfield', 5000], ['prism', 'Prism', 10000]];
const PSKINS = [['std', 'Original', 0], ['matte', 'Matte black', 800], ['manga', 'Manga print', 1500], ['chrome', 'Chrome', 3000], ['gold', 'Gold foil', 5000], ['prism', 'Prism', 10000]];
function cos() { S.cos ||= { back: 'neon', pack: 'std', own: { back: { neon: 1 }, pack: { std: 1 } } }; return S.cos; }
function applyCos() { const c = cos(); document.documentElement.dataset.bk = c.back; document.documentElement.dataset.pk = c.pack; }
function cosHTML() {
  const c = cos(), tile = (kind, [k, name, price]) => {
    const got = c.own[kind][k], on = c[kind] === k;
    const prev = kind === 'back' ? `<div class="cos-prev" data-bk="${k}">${backHTML()}</div>` : `<div class="cos-prev" data-pk="${k}">${packHTML(0, PACK.std)}</div>`;
    return `<button class="cos${on ? ' on' : ''}${got ? '' : ' locked'}" data-cos="${kind}:${k}">${prev}<b>${name}</b><small>${on ? 'Equipped' : got ? 'Owned · tap to equip' : `${fmt(price)} 欠片`}</small></button>`;
  };
  return `<div id="cosbox"><section class="section"><div class="sec-head"><h2>Card backs</h2><span class="muted small">Buy with shards, then tap to equip</span></div><div class="cos-row">${BACKS.map((b) => tile('back', b)).join('')}</div></section>
    <section class="section"><div class="sec-head"><h2>Pack finish</h2><span class="muted small">Changes how every pack looks</span></div><div class="cos-row">${PSKINS.map((b) => tile('pack', b)).join('')}</div></section></div>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cos]'); if (!b) return;
  const [kind, k] = b.dataset.cos.split(':'), c = cos(), item = (kind === 'back' ? BACKS : PSKINS).find((x) => x[0] === k);
  if (!c.own[kind][k]) {
    if (S.shards < item[2]) { toast(`${item[1]} costs ${fmt(item[2])} 欠片`, true); return; }
    S.shards -= item[2]; c.own[kind][k] = 1; toast(`Unlocked ${item[1]}`); sfx.setDone();
  } else sfx.tap();
  c[kind] = k; applyCos(); persist(); tickShards(); const box = $('#cosbox'); if (box) box.outerHTML = cosHTML();
});

// ---------- bulk-open montage: every card streams onto a wall while the tally climbs ----------
async function montage(ov, cards, fx, skip) {
  const stg = $('.ov-stage', ov), N = cards.length, TILES = innerWidth < 700 ? 24 : 48;
  const order = cards.slice(); for (let i = N - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  const box = document.createElement('div'); box.className = 'montage';
  box.innerHTML = `<div class="mt-head"><b class="mt-n">0</b><span class="muted"> / ${fmt(N)} cards</span></div>
    <div class="mt-wall">${'<div class="mt-tile"></div>'.repeat(TILES)}</div>
    <div class="mt-tally">${TIERS.map((t, i) => `<span class="count" style="--tc:${TIER_HEX[i]}" data-t="${i}">${t.name} <b>0</b></span>`).reverse().join('')}</div>`;
  stg.append(box); const sp = $('.stage-pack', ov); if (sp) sp.style.visibility = 'hidden';
  const tiles = $$('.mt-tile', box), nEl = $('.mt-n', box), tEl = $$('[data-t]', box).reduce((a, el) => ((a[+el.dataset.t] = $('b', el)), a), {});
  const counts = TIERS.map(() => 0), D = reduce() ? 300 : Math.min(7000, 1600 + N * 9);
  let shown = 0, done = false, lastTick = 0, lastHot = 0; skip.then(() => (done = true));
  order.slice(0, 30).forEach((x) => (new Image().src = x.c.img));
  await wait(reduce() ? 0 : 250);
  const t0 = performance.now(), LITE_M = matchMedia('(pointer: coarse)').matches; let lastText = 0;
  await new Promise((res) => {
    const frame = (now) => {
      const p = done ? 1 : Math.min(1, (now - t0) / D), target = Math.floor(N * (1 - (1 - p) ** 2));
      const from = shown;
      for (; shown < target; shown++) counts[order[shown].c.t]++;
      for (let k = Math.max(from, target - (LITE_M ? 3 : 6)); k < target; k++) {
        const x = order[k], el = tiles[(k * 7) % TILES], hot = x.c.t >= 4 || FIN[x.fin].i >= 3;
        el.style.cssText = `--tc:${TIER_HEX[x.c.t]};background-image:url("${x.c.img}")`;
        const ahead = order[k + 30]; if (ahead) new Image().src = ahead.c.img;
        el.className = `mt-tile t${x.c.t}${x.fin !== 'n' ? ' f-' + x.fin : ''}${hot ? ' hot' : ''}`;
        if (!done && !(LITE_M && !hot)) el.animate([{ transform: 'scale(1.35) rotate(-6deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1.3)' });
        if (hot && !done && now - lastHot > 160) { lastHot = now; sfx.reveal(Math.min(6, x.c.t)); fx.burst(...centerOf(el), tierColors(x.c.t), 24); }
      }
      if (!done && now - lastTick > 55 && target > from) { lastTick = now; sfx.grain(0.4 + p * 0.5); }
      if (p >= 1 || now - lastText > 90) { lastText = now; nEl.textContent = fmt(shown); counts.forEach((v, i) => (tEl[i].textContent = fmt(v))); } // the counters don't need every frame
      if (p >= 1) res(); else requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  sfx.done();
  await Promise.race([wait(done ? 0 : 900), skip]);
  await box.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.96)' }], { duration: done ? 1 : 300, fill: 'forwards' }).finished;
  box.remove();
}

// ---------- music button in the header ----------
function musicSync() { sfx.music({ on: !!S.settings.music, volume: S.settings.musicVol }); const b = $('#musBtn'); if (b) { b.setAttribute('aria-pressed', !!S.settings.music); b.title = S.settings.music ? 'Music on' : 'Music off'; } }
(() => {
  const chip = $('#packchip'), b = document.createElement('button');
  b.id = 'musBtn'; b.className = 'mus-btn'; b.setAttribute('aria-label', 'Music'); b.innerHTML = '<span>♪</span><i></i><i></i><i></i>';
  chip.before(b);
  b.onclick = () => { S.settings.music = !S.settings.music; persist(); musicSync(); if ($('#setMusic')) $('#setMusic').checked = S.settings.music; };
  addEventListener('pointerdown', () => { if (S.settings.music) musicSync(); }, { once: true });
  applyCos(); musicSync();
})();

// ---------- adding a card to the collection (crafting, trades) ----------
function addCard(c, fin, title) {
  const o = (S.owned[c.id] ??= { n: 0, h: 0, fa: 0, alt: 0, sig: 0, fas: 0, fav: {}, first: 0, last: 0 });
  const isNew = !tot(o) ? 'new' : fin !== 'n' && !o[fin] ? fin : '';
  const ts = Date.now() * 1000 + (S.seq++ % 1000); o[fin]++; o.got = (o.got ?? tot(o) - 1) + 1; o.first ||= ts; o.last = ts; (o.lastF ||= {})[fin] = ts;
  if (title) addTitle(c, title);
  if (claimBounty(c, fin)) setTimeout(() => { toast(`🎯 Bounty claimed: ${c.name}`); sfx.setDone(); }, 300);
  const s = seriesOf(c);
  if (s && s.members.length >= MIN_SET && !S.setsDone[s.id] && setProgress(s) === s.members.length) { S.setsDone[s.id] = Date.now(); setTimeout(() => { toast(`🏮 Set complete: ${seriesName(s)}`); sfx.setDone(); }, 600); }
  return isNew;
}

// ---------- crafting: make a missing card for shards ----------
const CRAFT = [300, 600, 1500, 4000, 9000, 16000, 25000];
function craft(c) {
  const price = CRAFT[c.t];
  if (have(c)) return false;
  if (S.shards < price) { toast(`Crafting ${c.name} costs ${fmt(price)} 欠片. You have ${fmt(S.shards)}.`, true); return false; }
  S.shards -= price; addCard(c, 'n', 'Crafted'); S.crafts = (S.crafts || 0) + 1;
  persist(); tickShards(); sfx.reveal(c.t); toast(`⚒ Crafted ${c.name}`); checkAch();
  return true;
}

// ---------- trade codes ----------
const PID_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
if (!S.pid) { S.pid = Array.from({ length: 6 }, () => PID_ABC[(Math.random() * 32) | 0]).join(''); persist(); }
const pidFmt = (p) => `${p.slice(0, 3)}-${p.slice(3)}`;
const pidClean = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
const chk = (s) => { let h = 2166136261; for (const ch of 'shokan-trade:' + s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(-5); };
const b64u = (s) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => atob(s.replace(/-/g, '+').replace(/_/g, '/'));
function makeTrade(c, fin, to) {
  to = pidClean(to);
  if (to.length !== 6) return { err: 'Friend IDs look like ABC-123' };
  if (to === S.pid) return { err: 'That’s your own ID' };
  const o = own(c); if (!o?.[fin]) return { err: `You don’t own a ${FIN[fin].name} copy` };
  const nonce = Math.random().toString(36).slice(2, 8), body = [1, S.pid, to, c.id.toString(36), fin, nonce].join('.');
  o[fin]--;
  if (!o[fin] && pinned(c.id, fin)) togglePin(c.id, fin);
  const code = `SK-${b64u(body)}-${chk(body)}`;
  (S.trades ||= []).unshift({ dir: 'out', who: to, id: c.id, fin, ts: Date.now() }); S.trades.length = Math.min(S.trades.length, 30);
  S.gifts = (S.gifts || 0) + 1;
  persist(); checkAch();
  return { code };
}
function redeemTrade(raw) {
  const m = String(raw).trim().match(/^SK-([A-Za-z0-9_-]+)-([A-Z0-9]{5})$/);
  if (!m) return { err: 'That doesn’t look like a trade code' };
  let body; try { body = unb64u(m[1]); } catch { return { err: 'That code is damaged' }; }
  if (chk(body) !== m[2]) return { err: 'That code is damaged: check you copied all of it' };
  const [v, from, to, id36, fin, nonce] = body.split('.'), c = BY_ID.get(parseInt(id36, 36));
  if (v !== '1' || !c || !FIN[fin]) return { err: 'That code is damaged' };
  if (to !== S.pid) return { err: `That code was made for player ${pidFmt(to)}, not you` };
  S.redeemed ||= {};
  if (S.redeemed[from + nonce]) return { err: 'You already redeemed this code' };
  S.redeemed[from + nonce] = Date.now();
  addCard(c, fin, 'Traded (code)');
  (S.trades ||= []).unshift({ dir: 'in', who: from, id: c.id, fin, ts: Date.now() }); S.trades.length = Math.min(S.trades.length, 30);
  persist(); checkAch();
  return { c, fin, from };
}
function giftPanel(c, fin, box, done) {
  const o = own(c), fins = FINS.filter((f) => o?.[f.k]);
  box.innerHTML = `<div class="gift"><b>Send a copy to a friend</b><span class="muted small">They’ll need to give you their player ID (it’s on their Profile page). The copy leaves your collection as soon as the code is made.</span>
    <div class="row"><input class="field" id="gTo" placeholder="Friend ID, e.g. K7Q-2MX" maxlength="8" autocomplete="off" style="flex:1 1 140px"><select class="select" id="gFin">${fins.map((f) => `<option value="${f.k}"${f.k === fin ? ' selected' : ''}>${f.name} (you have ${o[f.k]})</option>`).join('')}</select></div>
    <div class="row"><button class="btn neon sm" id="gMake">Make trade code</button><button class="btn sm" id="gCancel">Cancel</button></div><div id="gOut"></div></div>`;
  $('#gCancel', box).onclick = () => { box.innerHTML = ''; };
  $('#gMake', box).onclick = () => {
    const k = $('#gFin', box).value;
    if (tot(o) === 1 && !confirmLast(box)) return;
    const r = makeTrade(c, k, $('#gTo', box).value);
    if (r.err) { toast(r.err, true); return; }
    sfx.done();
    box.innerHTML = `<div class="gift"><b>Code ready for ${pidFmt(pidClean($('#gTo', box)?.value || ''))}</b><span class="muted small">Send this to your friend. They paste it on their Profile page under Trading. It works once, and only for them.</span>
      <textarea class="field code" readonly rows="2">${r.code}</textarea><div class="row"><button class="btn cyan sm" id="gCopy">Copy code</button><button class="btn sm" id="gDone">Done</button></div></div>`;
    const ta = $('textarea', box); ta.select();
    $('#gCopy', box).onclick = () => { navigator.clipboard?.writeText(r.code).then(() => toast('Code copied'), () => { ta.select(); document.execCommand('copy'); toast('Code copied'); }); };
    $('#gDone', box).onclick = done;
  };
  // the last copy needs a second press
  function confirmLast(b) { const btn = $('#gMake', b); if (btn.dataset.sure) return true; btn.dataset.sure = 1; btn.textContent = 'This is your last copy: press again to send'; return false; }
}
function tradeHTML() {
  const list = (S.trades || []).slice(0, 8);
  return `<section class="section panel trade"><div class="sec-head"><h2>Trading</h2></div>
    <div class="trade-grid"><div><span class="muted small">Your player ID</span><div class="pid"><b>${pidFmt(S.pid)}</b><button class="btn sm" id="pidCopy">Copy</button></div>
      <p class="muted small">Friends need this to send you cards. To send one, open any card you own and press <b>🎁 Send to a friend</b>.</p></div>
      <div><span class="muted small">Got a code from a friend?</span><textarea class="field code" id="redeemIn" rows="2" placeholder="Paste a trade code (SK-…)"></textarea><button class="btn neon sm" id="redeemBtn" style="margin-top:8px">Redeem</button></div></div>
    ${list.length ? `<div class="trade-log">${list.map((t) => { const c = BY_ID.get(t.id); return c ? `<div><span class="${t.dir}">${t.dir === 'in' ? '⬇ From' : '⬆ To'} ${pidFmt(t.who)}</span> <a href="#" data-char="${c.id}" data-fin="${t.fin}">${esc(c.name)}</a>${t.fin !== 'n' ? ` <span class="tag fin-${t.fin}${t.fin === 'h' ? ' holo' : ''}">${FIN[t.fin].name.toUpperCase()}</span>` : ''} <span class="muted small">${dateStr(t.ts)}</span></div>` : ''; }).join('')}</div>` : ''}</section>`;
}
function wireTrade() {
  $('#pidCopy')?.addEventListener('click', () => navigator.clipboard?.writeText(pidFmt(S.pid)).then(() => toast('ID copied')));
  $('#redeemBtn')?.addEventListener('click', () => {
    const r = redeemTrade($('#redeemIn').value);
    if (r.err) { toast(r.err, true); return; }
    sfx.special(Math.max(3, r.c.t)); toast(`🎁 ${pidFmt(r.from)} sent you ${r.c.name}`); refresh(); setTimeout(() => openChar(r.c.id, r.fin), 300);
  });
  $$('.trade-log [data-char]').forEach((a) => (a.onclick = (e) => e.preventDefault()));
}

// ---------- inspect mode: the card fills the screen and catches the light ----------
function inspect(c, fin) {
  const o = own(c); let f = fin;
  const ov = document.createElement('div'); ov.className = 'inspect'; ov.style.setProperty('--tc', TIER_HEX[c.t]);
  const info = () => `<div class="ins-info"><div class="tier-pill t-${c.t}">${TIERS[c.t].kanji} ${TIERS[c.t].name.toUpperCase()}</div><h2>${esc(c.name)}</h2>${c.native ? `<div class="native">${esc(c.native)}</div>` : ''}
    <div class="muted">${esc(seriesName(seriesOf(c)))}</div>${titlesHTML(c)}
    <div class="ins-kv"><span>Popularity</span><b>#${fmt(c.rank)} · ${fmt(c.fav)} fans</b><span>This finish</span><b>${oneIn(c.p * FIN[f].p)} per card</b><span>First pulled</span><b>${o?.first ? dateStr(o.first / 1000) : '—'}</b></div>
    <div class="owned-row">${FINS.filter((x) => o?.[x.k]).map((x) => `<button class="btn sm${x.k === f ? ' cyan' : ''}" data-if="${x.k}">${x.name} ×${o[x.k]}</button>`).join('')}<button class="btn sm" data-iflip>Flip</button></div>
    <div class="muted small ins-hint">Drag to spin · ${matchMedia('(pointer: coarse)').matches ? 'tilt your phone' : 'move your mouse'} to catch the light · Esc to close</div>${window.DeviceOrientationEvent?.requestPermission && matchMedia('(pointer: coarse)').matches ? '<button class="btn sm" id="gyroBtn">Use phone tilt</button>' : ''}</div>`;
  ov.innerHTML = `<button class="close" aria-label="Close">✕</button><div class="ins-glow"></div><div class="ins-stage"><div class="ins-card"><div class="ins-face front"></div><div class="ins-face back">${backHTML()}</div></div></div>${info()}`;
  document.body.append(ov); document.body.style.overflow = 'hidden';
  let card; const paintCard = () => { $('.ins-face.front', ov).innerHTML = cardHTML(c, { fin: f, tag: 'div' }); card = $('.card', ov); };
  paintCard();
  const body = $('.ins-card', ov), stage = $('.ins-stage', ov);
  // tilt follows the pointer; spin is added on top by dragging, with momentum, then settles on a face
  let tx = 0, ty = 0, rx = 0, ry = 0, sy = 0, sx = 0, vy = 0, vx = 0, drag = null, samples = [], lastIn = 0, last = 0, raf = 0, live = true;
  const loop = (now) => {
    if (!live) return;
    const dt = Math.min(40, now - (last || now)); last = now;
    if (!drag && now - lastIn > 2200 && !reduce()) { const t = now / 1000; tx = Math.sin(t * 0.7) * 0.35; ty = Math.sin(t * 1.1) * 0.25; }
    const k = drag ? 0.3 : 1;
    rx += (ty * -16 * k - rx) * 0.1; ry += (tx * 22 * k - ry) * 0.1;
    if (!drag) {
      if (Math.abs(vy) + Math.abs(vx) > 0.02) { sy += vy * dt; sx += vx * dt; const d = Math.exp(-dt / 380); vy *= d; vx *= d; }
      else { vy = vx = 0; const ty2 = Math.round(sy / 180) * 180; sy += (ty2 - sy) * 0.12; sx += (0 - sx) * 0.12; }
    }
    const X = rx + sx, Y = ry + sy, R = Math.PI / 180, facing = Math.cos(X * R) * Math.cos(Y * R);
    body.style.transform = `rotateX(${X}deg) rotateY(${Y}deg)`;
    $('.ins-face.front', ov).style.visibility = facing >= 0 ? 'visible' : 'hidden'; $('.ins-face.back', ov).style.visibility = facing < 0 ? 'visible' : 'hidden';
    const lx = Math.sin(Y * R), ly = Math.sin(X * R);
    card.style.setProperty('--mx', `${50 + lx * 80}%`); card.style.setProperty('--my', `${45 - ly * 90}%`);
    card.style.setProperty('--fx', `${50 + lx * 55}%`); card.style.setProperty('--fy', `${50 - ly * 60}%`);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  const onMove = (e) => {
    tx = Math.max(-1, Math.min(1, (e.clientX / innerWidth - 0.5) * 2)); ty = Math.max(-1, Math.min(1, (e.clientY / innerHeight - 0.5) * 2)); lastIn = performance.now();
    if (!drag || e.pointerId !== drag.id) return;
    const up = Math.cos((rx + sx) * Math.PI / 180) < 0 ? -1 : 1;
    sy += (e.clientX - drag.x) * 0.5 * up; sx -= (e.clientY - drag.y) * 0.4; drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
    drag.x = e.clientX; drag.y = e.clientY;
    const now = performance.now(); samples.push({ t: now, sx, sy }); samples = samples.filter((p) => now - p.t < 90);
  };
  const onTilt = (e) => { if (e.gamma == null) return; tx = Math.max(-1, Math.min(1, e.gamma / 30)); ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30)); lastIn = performance.now(); };
  stage.addEventListener('pointerdown', (e) => { if (drag) return; e.preventDefault(); stage.setPointerCapture(e.pointerId); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; vx = vy = 0; samples = []; });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const a = samples[0], b = samples[samples.length - 1];
    if (a && b.t > a.t && performance.now() - b.t < 60) { vy = Math.max(-2, Math.min(2, (b.sy - a.sy) / (b.t - a.t))); vx = Math.max(-1.5, Math.min(1.5, (b.sx - a.sx) / (b.t - a.t))); if (Math.abs(vy) > 0.4) sfx.whoosh(); }
    stage.dataset.moved = drag.moved; drag = null;
  };
  ov.addEventListener('pointermove', onMove); stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  addEventListener('deviceorientation', onTilt);
  const close = () => { live = false; cancelAnimationFrame(raf); removeEventListener('deviceorientation', onTilt); removeEventListener('keydown', onKey, true); ov.remove(); if (!document.querySelector('.modal-bg, .ov')) document.body.style.overflow = ''; };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } else if (e.key === 'f' || e.key === 'F') { sfx.flip(); vy = 0; sy = Math.round(sy / 180) * 180 + 180; } };
  addEventListener('keydown', onKey, true);
  ov.addEventListener('click', (e) => {
    if (e.target.closest('.close') || e.target === ov) return close();
    if (e.target === stage && +(stage.dataset.moved || 0) < 6) return close();
    const b = e.target.closest('[data-if]'); if (b) { f = b.dataset.if; sfx.flip(); paintCard(); $('.ins-info', ov).outerHTML = info(); }
    if (e.target.closest('[data-iflip]')) { sfx.flip(); vy = 0; sy = Math.round(sy / 180) * 180 + 180; }
    if (e.target.id === 'gyroBtn') DeviceOrientationEvent.requestPermission().then((r) => { if (r === 'granted') e.target.remove(); }).catch(() => {});
  });
  sfx.whoosh();
}

ACH.push(
  { id: 'craft1', name: 'Made to order', desc: 'Craft a card', reward: 100, test: () => (S.crafts || 0) >= 1 },
  { id: 'gift1', name: 'Generous', desc: 'Send a card to a friend', reward: 100, test: () => (S.gifts || 0) >= 1 },
  { id: 'feat10', name: 'In season', desc: 'Open 10 Featured packs', reward: 200, test: () => (S.featN || 0) >= 10 },
);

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
    <div class="arc-grid section">${Object.entries(GAMES).map(([k, g]) => `<a class="arc-tile" href="#/arcade/${k}"><span class="ai">${g.icon}</span><b>${g.name}</b><span>${g.desc}</span><small>Pays ${g.pays}${a.best[k] !== undefined && k !== 'mines' ? ` · best ${fmt(a.best[k])}${k === 'memory' ? ' moves' : ''}` : ''}</small></a>`).join('')}</div>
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
    <p class="muted small">Bar height is cards pulled that day; the gold number is Legendary-or-better pulls.${best ? ` Your luckiest day so far: <b>${new Date(dayMs(best[0])).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</b> (${fmt(best[1][1])} Legendary+ out of ${fmt(best[1][0])} cards).` : ''} Tracking started with this update.</p></section>`;
}

// ---------- level achievements ----------
ACH.push(
  { id: 'lv5', name: 'Fully powered', desc: 'Get a card to 5★', reward: 200, test: () => CHARS.some((c) => lvlOf(own(c)) >= 5) },
  { id: 'lv5x25', name: 'Power collector', desc: 'Get 25 cards to 5★', reward: 1000, test: () => CHARS.reduce((a, c) => a + (lvlOf(own(c)) >= 5 ? 1 : 0), 0) >= 25 },
  { id: 'season', name: 'Fresh faces', desc: 'Collect 25 characters from the New Season pack', reward: 300, test: () => !!PACK.season && PACK.season.pool.reduce((a, c) => a + (have(c) ? 1 : 0), 0) >= 25 },
);

// ---------- app: install, offline and update notices ----------
const APP_VERSION = '18.2';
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
    auth.getRedirectResult().catch(() => {});
    loadRatingOverrides();
    auth.onAuthStateChanged(async (u) => {
      unsub.forEach((f) => f()); unsub = []; me = u; prof = null; friends = []; inbox = { req: [], tradesIn: [], tradesOut: [] };
      if (u) { try { const d = await db.doc(`users/${u.uid}`).get(); prof = d.exists ? d.data() : null; if (signedIn()) await afterLogin(); } catch (e) { fbErr = e.message; } }
      fbReady = true; acctChip(); tickShards(); if (isDev() && !/^#\/(battle\/|draft\/)/.test(location.hash)) route(); else if (/^#\/(friends|u|trade|draft$|draft\/(answer|r)\/|battle$|battle\/duel\/)/.test(location.hash)) route();
    });
    if (EMU) window.__shokanTest = { signIn: (email) => auth.createUserWithEmailAndPassword(email, 'test1234').catch(() => auth.signInWithEmailAndPassword(email, 'test1234')), signOut: () => auth.signOut() };
  } catch (e) { fbErr = 'Couldn’t reach the online service. Check your connection.'; fbReady = true; acctChip(); }
}
async function signIn() {
  const p = new fb.auth.GoogleAuthProvider();
  try { await auth.signInWithPopup(p); }
  catch (e) { if (/popup|operation-not-supported/.test(e.code || '')) await auth.signInWithRedirect(p); else toast(e.message, true); }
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
function cloudDirty() { if (applying) return; S.editedAt = Date.now(); if (me && prof && prof.name) { clearTimeout(upT); upT = setTimeout(syncUp, 12000); } }
function invMap() { const m = {}; for (const id in S.owned) { const o = S.owned[id]; if (tot(o)) m[(+id).toString(36)] = FINS.map((f) => o[f.k] || 0).join(','); } return m; }
function publicStats() {
  const st = stats();
  return { unique: st.unique, points: st.score, sets: st.sets, packs: S.packs, divines: ownedInTier(6), mythics: ownedInTier(5), ach: Object.keys(S.ach || {}).length, elo: S.draft?.elo || 1000, belo: S.btl?.elo || 1000, tower: S.tower?.best || 0, lv5: CHARS.reduce((a, c) => a + (lvlOf(own(c)) >= 5 ? 1 : 0), 0) };
}
async function syncUp() {
  if (!signedIn()) return; clearTimeout(upT);
  const t = Date.now(); S.syncedAt = t;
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
document.addEventListener('visibilitychange', () => { if (!signedIn()) return; if (document.visibilityState === 'hidden') { if ((S.editedAt || 0) > (S.syncedAt || 0)) syncUp(); } else syncDown(false).catch(() => {}); });

// ----- after login: listeners -----
async function afterLogin() {
  await syncDown();
  drListen();
  duelListen();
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
    const cols = [['points', 'Points'], ['unique', 'Characters'], ['divines', 'Divines'], ['lv5', '5★ cards'], ['packs', 'Packs'], ['elo', 'Draft rating'], ['belo', 'Battle rating'], ['tower', 'Tower floor']];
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
    const hits = CHARS.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 8);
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
  const myList = () => ownedStacks().filter((x) => tot(own(x.c)) > 1 && (!q.mine || x.c.name.toLowerCase().includes(q.mine)))
    .sort((a, b) => b.c.t - a.c.t || FIN[b.fin].i - FIN[a.fin].i).slice(0, lim.mine);
  const theirList = () => { const out = []; for (const k in f.inv || {}) { const c = BY_ID.get(parseInt(k, 36)); if (!c || (q.theirs && !c.name.toLowerCase().includes(q.theirs))) continue; const v = f.inv[k].split(',').map(Number); if (v.reduce((a, x) => a + x, 0) < 2) continue; FINS.forEach((fn, i) => { if (v[i]) out.push({ c, fin: fn.k, count: v[i] }); }); } return out.sort((a, b) => b.c.t - a.c.t || FIN[b.fin].i - FIN[a.fin].i).slice(0, lim.theirs); };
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
const skillOf = (v) => SKILLS[v.reduce((b, x, i) => (x > v[b] ? i : b), 0)];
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
  const b = btS(), ok = b.decks.filter(deckOK), sel = ok.find((d) => d.id === b.sel) || ok[0];
  main().innerHTML = `<h1>Battle</h1><p class="sub">Build decks of 5 cards and fight 5 on 5. Each card’s stats come from its Draft ratings, boosted by its tier, ★ level and finish. Fastest card moves first.</p>
    <div class="section stats"><div class="stat"><b>${b.w}–${b.l}</b><span>Battle record</span></div><div class="stat"><b>${b.bw[2]}</b><span>Hard bots beaten</span></div><div class="stat"><b>${b.day.paid} / ${BT_PAID}</b><span>Paid wins today</span></div></div>
    <section class="section panel bt-fight"><h2>⚔ Fight a bot</h2>${ok.length ? `<div class="row"><span class="muted small">Deck</span><select class="select" id="btDeck">${ok.map((d) => `<option value="${d.id}"${d === sel ? ' selected' : ''}>${esc(d.name)} · ${fmt(deckPower(d))} power</option>`).join('')}</select></div>
      <div class="dr-bots">${BT_BOTS.map((x, i) => `<button class="btn${i === 1 ? ' neon' : ''}" data-bot="${i}">${x.name}<small>win +${x.pay}</small></button>`).join('')}</div><p class="muted small">Bots build a team close to your deck’s power: Easy is weaker, Hard is stronger.</p>`
      : '<p class="muted">Make a deck of 5 cards first.</p>'}</section>
    <a class="section panel tw-cta" href="#/battle/tower"><span class="tw-ic">🗼</span><span><b>Tower</b><small class="muted">Climb 50 floors of fixed teams, with a boss every 10. Floor ${towerS().best} / ${TOWER_N} cleared.</small></span><span class="btn sm neon">Climb</span></a>
    <section class="section panel bt-fight"><h2>🤝 Battle a friend</h2>${duelHubHTML(ok)}</section>
    <section class="section"><div class="sec-head"><h2>Your decks</h2><a class="btn sm neon" href="#/battle/deck/new">+ New deck</a></div>
      <div class="bt-decks">${b.decks.map((d) => `<a class="bt-deck${deckOK(d) ? '' : ' bad'}" href="#/battle/deck/${d.id}"><div class="bt-dh"><b>${esc(d.name)}</b><span class="muted small">${deckOK(d) ? `${fmt(deckPower(d))} power` : 'Incomplete'}</span></div><div class="bt-dc">${d.cards.map((x) => (BY_ID.get(x.id) ? mini(x) : '')).join('')}${Array(Math.max(0, DECK_N - d.cards.length)).fill('<div class="mini bt-ph"></div>').join('')}</div></a>`).join('') || '<p class="muted">No decks yet.</p>'}</div></section>`;
  $('#btDeck')?.addEventListener('change', (e) => { b.sel = e.target.value; persist(); });
  if (signedIn()) wireDuelHub();
  $$('[data-bot]').forEach((x) => (x.onclick = () => { b.sel = $('#btDeck').value; persist(); location.hash = `#/battle/bot/${x.dataset.bot}?deck=${b.sel}`; }));
  refresh = () => pageBattle();
}
function pageDeck(id) {
  const b = btS(); let d = b.decks.find((x) => x.id === id);
  const draft = d ? { name: d.name, cards: d.cards.filter(slotOK).map((x) => ({ ...x })) } : { name: `Deck ${b.decks.length + 1}`, cards: [] };
  const q = { s: '', sort: 'power', lim: 60 };
  const draw = () => {
    const pool = ownedStacks().filter((x) => !q.s || x.c.name.toLowerCase().includes(q.s) || seriesName(seriesOf(x.c)).toLowerCase().includes(q.s))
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
  const here = () => !over && main().contains($('.bt-field'));
  const quick = () => skip || !!o.fast?.();
  const pause = (ms) => (quick() ? Promise.resolve() : wait(ms / speed));
  const unitHTML = (u) => `<div class="bt-u${u.hp <= 0 ? ' ko' : ''}" data-s="${u.side}" data-i="${u.i}" style="--tc:${TIER_HEX[u.c.t]}"><div class="bt-cd">${cardHTML(u.c, { tag: 'div', fin: u.f })}<span class="bt-st"></span></div>
    <div class="bt-bars"><i class="hp"><b></b></i><i class="en"><b></b></i></div><small class="bt-nm">${esc(u.c.name)}</small></div>`;
  const names = [o.nameA, o.nameB];
  main().innerHTML = `<div class="dr-arena">${arenaBG()}<div class="dr-in">
    <div class="arc-head"><a class="btn sm" href="#/battle">← Battle</a><h1>${o.title}</h1><span class="arc-score" id="btRound">Round 1</span></div>
    <div class="bt-field"><div class="bt-team foe"><span class="bt-tn">${esc(names[1 - my])}<small id="btOppSt"></small></span><div class="bt-row">${team(1 - my).map(unitHTML).join('')}</div></div>
      <div class="bt-mid"><p class="bt-log" id="btLog">Get ready…</p><div class="bt-acts" id="btActs"></div>
        <div class="row bt-ctl"><button class="chip" id="btAuto" aria-pressed="${auto}">Auto</button><button class="chip" id="btSpd">${speed}×</button>${o.forfeit ? '<button class="chip" id="btFf">Forfeit</button>' : '<button class="chip" id="btSkip" title="Finish the fight instantly on Auto">Skip ⏭</button>'}</div><details class="bt-hist"><summary>Battle log</summary><ol id="btHist"></ol></details></div>
      <div class="bt-team ally"><div class="bt-row">${team(my).map(unitHTML).join('')}</div><span class="bt-tn">${esc(names[my])}</span></div></div>
    <div id="btEnd"></div></div></div>`;
  { const top = all.reduce((a, u) => Math.max(a, u.c.t), 0); $('.dr-arena')?.style.setProperty('--glow', TIER_HEX[top]); }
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
    const fr = f.getBoundingClientRect(), ra = $('.bt-cd', ea).getBoundingClientRect(), rt = $('.bt-cd', et).getBoundingClientRect();
    const x1 = ra.left + ra.width / 2 - fr.left, y1 = ra.top + ra.height / 2 - fr.top, x2 = rt.left + rt.width / 2 - fr.left, y2 = rt.top + rt.height / 2 - fr.top;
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
    t.hp = Math.max(0, t.hp - dmg); t.en = Math.min(100, t.en + 8); anim(t, 'hurt'); anim(t, crit ? 'hitc' : 'hit'); if (dmg) pop(t, (crit ? '💥' : '') + fmt(dmg), crit ? 'crit' : '');
    if (t.hp <= 0) { pop(t, 'KO', 'ko'); fx(t, 'ko'); shatter(t); note(`${nm(t)} is knocked out!`); if (!quick()) sfx.tap(); }
    if (t.st.counter && t.hp > 0 && a.hp > 0) { const c = Math.round(t.atk * 0.8 * DM * (100 / (100 + a.def))); a.hp = Math.max(0, a.hp - c); pop(a, `⚔${c}`, 'crit'); anim(a, 'hurt'); }
    paint(t); paint(a); return dmg;
  }
  const targetable = (u) => { const f = alive(foes(u)), t = f.filter((x) => x.st.taunt); return t.length ? t : f; };
  async function act(u, kind, t) {
    if (kind === 'guard') { u.st.guard = 1; u.en = Math.min(100, u.en + 15); note(`${nm(u)} guards.`); anim(u, 'pulse'); fx(u, 'guard'); paint(u); return pause(500); }
    anim(u, u.side === my ? 'lunge-u' : 'lunge-d'); if (!quick()) sfx.whoosh();
    if (kind === 'attack') { note(`${nm(u)} attacks ${nm(t)}.`); streak(u, t); await pause(220); hit(u, t, u.atk); return pause(520); }
    u.en = 0; const s = u.sk; note(`${nm(u)} uses <b>${s.icon} ${esc(u.mv)}</b>${t && ['heavy', 'strat'].includes(s.k) ? ` on ${nm(t)}` : ''}!`); fx(u, 'cast'); cutIn(u); await pause(380); if (!quick()) sfx.flip(); pop(u, u.mv, 'skill'); await pause(300);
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
  $('#btAuto').onclick = (e) => { auto = !auto; S.btlAuto = auto; persist(); e.target.setAttribute('aria-pressed', auto); o.onAuto?.(auto); if (auto && waiting) waiting(); };
  $('#btSpd').onclick = (e) => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; S.btlSpeed = speed; persist(); e.target.textContent = speed + '×'; };
  $('#btSkip')?.addEventListener('click', (e) => { skip = true; auto = true; e.target.disabled = true; const a = $('#btAuto'); a.setAttribute('aria-pressed', true); if (waiting) waiting(); });
  $('#btFf')?.addEventListener('click', (e) => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Forfeit?'; return; } o.forfeit(); });
  arcCleanup = () => { over = true; if (waiting) waiting(['guard']); o.cleanup?.(); };
  const api = { ask, think, targetable, auto: () => auto, pause, log, cancel: (r) => waiting && waiting(r), finish: (win, why) => finish(win, why) };
  let finished = false;
  function finish(win, why) {
    if (finished) return; finished = true; over = true; cur = null; paintAll(); const acts = $('#btActs'); if (acts) acts.innerHTML = '';
    if (!main().contains($('.bt-field'))) { o.end(win); return; }
    if (win) sfx.setDone(); else sfx.done();
    const extra = o.end(win);
    $('#btEnd').innerHTML = `<div class="arc-result"><h2 class="dr-verdict ${win ? 'w' : 'l'}">${win ? 'Victory' : 'Defeat'}</h2><p class="muted">${why}</p>${extra}
      <div class="row" style="justify-content:center">${o.again ? `<a class="btn neon" href="${o.again}" data-again>Fight again</a>` : ''}<a class="btn" href="#/battle">Back to Battle</a></div></div>`;
    $('[data-again]')?.addEventListener('click', (e) => { if (location.hash === o.again) { e.preventDefault(); route(); } });
    $('#btEnd').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  (async () => {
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
    if (finished || !main().contains($('.bt-field'))) return;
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
  let doc = d0, n = 0, wake = null, timer = 0, submitting = false;
  const acts = () => doc.acts || [];
  const enc = (k, t) => (k === 'guard' ? 'g' : `${k === 'skill' ? 's' : 'a'}${t ? `,${t.side},${t.i}` : ''}`);
  const dec = (s, A, B) => { const [k, ts, ti] = s.split(','); const t = ts != null ? (+ts ? B : A)[+ti] : null; return [k === 'g' ? 'guard' : k === 's' ? 'skill' : 'attack', t]; };
  const A = snapTeam(d0.a.cards), B = snapTeam(d0.b.cards);
  const stop = db.doc(`duels/${id}`).onSnapshot((s) => {
    if (!s.exists) return; doc = { id, ...s.data() };
    const st = $('#btOppSt'); if (st) st.textContent = (mySide ? doc.autoA : doc.autoB) ? ' · Auto' : '';
    if (doc.status === 'done' && doc.ff != null) api.finish(doc.ff !== mySide, doc.ff === mySide ? 'You forfeited.' : `${esc(oppName)} forfeited.`);
    if (acts().length > n && wake) { const w = wake; wake = null; w(); }
  });
  const push = async (s) => {
    if (submitting) return; submitting = true;
    try { await db.runTransaction(async (tx) => { const r = await tx.get(db.doc(`duels/${id}`)), x = r.data(); if (x.status !== 'live' || (x.acts || []).length !== n) return; tx.update(r.ref, { acts: [...(x.acts || []), s], lt: Date.now() }); }); }
    catch (e) { console.warn('move failed', e); } finally { submitting = false; }
  };
  const nextAct = () => new Promise((res) => { if (acts().length > n) return res(); wake = res; });
  const api = btRun({ A, B, mySide, rng: rngOf(d0.seed), nameA: d0.a.name + ` (${d0.fromName})`, nameB: d0.b.name + ` (${d0.toName})`, title: `vs ${esc(oppName)}`,
    fast: () => acts().length - n > 1,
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
function duelHubHTML(ok) {
  if (!cfgOK() || (!hosted && !EMU)) return '<p class="muted">Friend battles turn on once the site is online.</p>';
  if (!signedIn()) return '<p class="muted">Sign in to battle your friends.</p><a class="btn sm neon" href="#/friends">Sign in</a>';
  const b = btS(), sel = (ok.find((d) => d.id === b.sel) || ok[0])?.id, deckSel = (attr) => `<select class="select" ${attr}>${ok.map((d) => `<option value="${d.id}"${d.id === sel ? ' selected' : ''}>${esc(d.name)}</option>`).join('')}</select>`;
  const inv = duels.in.filter((x) => x.status === 'invite'), live = duelAll().filter((x) => x.status === 'live'), sent = duels.out.filter((x) => x.status === 'invite');
  const done = duelAll().filter((x) => x.status === 'done').sort((a, z) => (z.doneT || z.t) - (a.doneT || a.t)).slice(0, 8);
  const ladder = [{ name: prof.name, look: look(), elo: b.elo || 1000, me: true }, ...friends.map((f) => ({ name: f.name, look: f.look, elo: f.stats?.belo || 1000 }))].sort((x, y) => y.elo - x.elo);
  return `${inv.length ? `<div class="dr-list"><span class="muted small">Battle invites</span>${inv.map((x) => `<div class="dr-li"><b>${esc(x.fromName)}</b>${ok.length ? deckSel(`data-accdeck="${x.id}"`) + `<button class="btn sm neon" data-dacc="${x.id}">Accept</button>` : '<span class="muted small">make a deck first</span>'}<button class="btn sm" data-ddec="${x.id}">✕</button></div>`).join('')}</div>` : ''}
    ${live.length ? `<div class="dr-list"><span class="muted small">In progress</span>${live.map((x) => `<div class="dr-li"><b>vs ${esc(x.from === me.uid ? x.toName : x.fromName)}</b><span class="muted small">${(x.acts || []).length} moves</span><a class="btn sm neon" href="#/battle/duel/${x.id}">Join</a></div>`).join('')}</div>` : ''}
    <div class="dr-list"><span class="muted small">Challenge a friend</span>${!ok.length ? '<p class="muted small">Make a deck first.</p>' : friends.length ? `<div class="row">${deckSel('id="duelDeck"')}</div>` + friends.map((f) => { const w = sent.find((x) => x.to === f.uid); return `<div class="dr-li">${avHTML(f.look, f.name)}<b>${esc(f.name)}</b><span class="muted small">${f.stats?.belo || 1000}</span>${w ? `<span class="muted small">invited…</span><button class="btn sm" data-dcan="${w.id}">Cancel</button>` : `<button class="btn sm" data-duel="${f.uid}">Challenge</button>`}</div>`; }).join('') : '<p class="muted small">Add friends on the <a href="#/friends">Friends</a> tab first.</p>'}</div>
    ${done.length ? `<div class="dr-list"><span class="muted small">Recent</span><div class="dr-recent">${done.map((x) => { const ms = x.from === me.uid ? 0 : 1, w = x.win === ms; return `<span class="dr-res ${w ? 'w' : 'l'}"><b>${w ? 'W' : 'L'}</b><span>vs ${esc(ms ? x.fromName : x.toName)}</span></span>`; }).join('')}</div></div>` : ''}
    <div class="dr-list"><span class="muted small">Ladder (battle rating)</span><div class="board">${ladder.map((u, i) => `<div class="brow${u.me ? ' me' : ''}"><span class="bpos">${i + 1}</span>${avHTML(u.look, u.name)}<b>${esc(u.name)}</b><span class="bval">${eloBadge(u.elo)} ${u.elo}</span></div>`).join('')}</div></div>
    <p class="muted small">Season ends in ${seasonLeft()}: ratings reset and pay out by rank (🥉 Bronze to 🌈 Legend).</p>
    <p class="muted small">Live: you take turns in real time (${DUEL_TURN / 1000}s per move, then Auto moves for you). If you both turn on Auto, it plays itself.</p>`;
}
function wireDuelHub() {
  $$('[data-duel]').forEach((x) => (x.onclick = () => duelInvite(x.dataset.duel, $('#duelDeck').value).catch((e) => toast(e.message, true))));
  $$('[data-dacc]').forEach((x) => (x.onclick = () => duelAccept(x.dataset.dacc, $(`[data-accdeck="${x.dataset.dacc}"]`).value).catch((e) => toast(e.message, true))));
  $$('[data-ddec]').forEach((x) => (x.onclick = () => db.doc(`duels/${x.dataset.ddec}`).update({ status: 'declined' }).catch((e) => toast(e.message, true))));
  $$('[data-dcan]').forEach((x) => (x.onclick = () => db.doc(`duels/${x.dataset.dcan}`).delete().catch((e) => toast(e.message, true))));
}

// ---------- Tower: 50 fixed floors of bot fights, a boss every 10, one-time rewards ----------
const TOWER_N = 50;
const towerS = () => (S.tower ||= { best: 0 });
const towerPow = (n) => Math.round((780 + (n - 1) * 24) * (n % 10 ? 1 : 1.06));
const BOSS_SERIES = SERIES.filter((s) => s.members.filter((c) => c.rank <= 1500).length >= 5);
// the same floor is the same team for everyone
function towerFloor(n) {
  const r = rngOf('tower' + n), boss = n % 10 === 0;
  let picks, name;
  if (boss) {
    const s = BOSS_SERIES[Math.floor(r() * BOSS_SERIES.length)];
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
    <p class="sub">Fifty floors of fixed teams that get stronger as you climb, with a boss team every 10 floors. Each floor pays once, the first time you clear it.</p>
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
  btRun({ A, B, auto: true, minSpeed: 2, dmg: 1.8, nameA: d.name, nameB: f.name, title: `🗼 ${f.boss ? 'Boss · ' : ''}Floor ${n}`, again: `#/battle/tfloor/${n}`,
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
    <div class="dev-grid">${CATS.map((k, i) => `<label>${k.icon} ${k.name}<input type="number" min="1" max="100" value="${r.v[i]}" data-rv="${i}"></label>`).join('')}</div>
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
    <div class="row"><button class="btn sm" data-dev="shards">+10,000 欠片</button><button class="btn sm" data-dev="caps">Reset today’s paid wins</button><button class="btn sm" data-dev="tower">Tower: clear all floors</button><button class="btn sm" data-dev="tower0">Tower: reset</button></div>
    <div class="row"><button class="btn sm" data-dev="tours">Replay tutorials</button><button class="btn sm" data-dev="season">End season now (test)</button></div>
    <div class="row"><span class="muted small">${Object.keys(ROVR).length} rating edits saved online.</span><button class="btn sm" data-dev="export">Copy rating edits</button></div></section>`;
}
function wireDevPanel() {
  if (!isDev()) return;
  $('#setUnl')?.addEventListener('change', (e) => { S.settings.unlimited = e.target.checked; persist(); tickShards(); });
  $$('[data-dev]').forEach((x) => (x.onclick = async () => {
    const k = x.dataset.dev;
    if (k === 'shards') { S.shards += 10000; tickShards(); }
    if (k === 'caps') { btS().day.paid = 0; drS().day.paid = 0; arc().earned = 0; }
    if (k === 'tower') towerS().best = TOWER_N;
    if (k === 'tower0') towerS().best = 0;
    if (k === 'tours') S.tours = {};
    if (k === 'season') { S.season = { k: '2000-01', played: { draft: 1, battle: 1 } }; seasonCheck(); }
    if (k === 'export') { try { await navigator.clipboard.writeText(JSON.stringify(ROVR)); toast('Copied. Paste it to Claude to bake into ratings.js.'); } catch { toast('Couldn’t copy', true); } return; }
    persist(); toast('Done'); refresh();
  }));
}

// ---------- navigation groups, unlocks and the Today panel (keeps the site simple as modes are added) ----------
const NAV_GROUPS = [
  { h: '#/', t: 'Home', keys: [''] },
  { h: '#/collection', t: 'Collection', keys: ['collection', 'binder', 'sets', 'set', 'tradeup', 'history'], sub: [['#/collection', 'Cards'], ['#/binder', 'Binder'], ['#/sets', 'Sets'], ['#/tradeup', 'Trade-up'], ['#/history', 'History']] },
  { h: '#/play', t: 'Play', keys: ['play', 'battle', 'draft', 'arcade'], sub: [['#/play', 'All modes'], ['#/battle', 'Battle', 'battle'], ['#/battle/tower', 'Tower', 'battle'], ['#/draft', 'Draft', 'draft'], ['#/arcade', 'Arcade', 'arcade']] },
  { h: '#/friends', t: 'Friends', keys: ['friends', 'u', 'trade'] },
  { h: '#/profile', t: 'Profile', keys: ['profile'] },
];
// modes open up as you play, each with a short intro the first time
const ownedCount = () => { let n = 0; for (const id in S.owned) if (tot(S.owned[id])) n++; return n; };
const UNLOCKS = [
  { k: 'arcade', name: 'Arcade', icon: '🎮', href: '#/arcade', need: 'Open 3 packs', prog: () => [S.packs || 0, 3], desc: 'Five quick mini-games that pay shards from a daily pool.' },
  { k: 'draft', name: 'Draft Battle', icon: '🎲', href: '#/draft', need: 'Open 10 packs', prog: () => [S.packs || 0, 10], desc: 'Roll characters one at a time and place each in one of six categories. Highest total wins. Play bots, friends and a Daily Draft.' },
  { k: 'battle', name: 'Battle & Tower', icon: '⚔', href: '#/battle', need: 'Collect 25 characters', prog: () => [ownedCount(), 25], desc: 'Build decks of 5 of your cards and fight turn-based battles against bots, friends and the 50-floor Tower.' },
];
const UNL = Object.fromEntries(UNLOCKS.map((u) => [u.k, u]));
const isUnl = (k) => !!S.unl?.[k] || (() => { const [a, b] = UNL[k].prog(); return a >= b; })();
// existing players keep everything they already qualify for, without a pile of intros
if (!S.settings.unl1) { S.settings.unl1 = 1; S.unl ||= {}; for (const u of UNLOCKS) { const [a, b] = u.prog(); if (a >= b) S.unl[u.k] = 1; } persist(); }
let unlockQ = [];
function checkUnlocks() {
  S.unl ||= {};
  for (const u of UNLOCKS) if (!S.unl[u.k]) { const [a, b] = u.prog(); if (a >= b) { S.unl[u.k] = Date.now(); unlockQ.push(u); } }
  if (unlockQ.length) { persist(); navRender(); showUnlock(); }
}
function showUnlock() {
  if (!unlockQ.length || document.querySelector('.ov, .modal-bg, .unl-bg')) { if (unlockQ.length) setTimeout(showUnlock, 1500); return; }
  const u = unlockQ.shift(), bg = document.createElement('div'); bg.className = 'modal-bg unl-bg';
  bg.innerHTML = `<div class="modal unl" role="dialog" aria-modal="true"><span class="unl-tag">NEW MODE UNLOCKED</span><div class="unl-ic">${u.icon}</div><h2>${u.name}</h2><p>${u.desc}</p>
    <div class="row" style="justify-content:center"><a class="btn neon" href="${u.href}" data-x>Try it</a><button class="btn" data-x>Later</button></div><p class="muted small">Find it any time under Play.</p></div>`;
  document.body.append(bg); sfx.setDone();
  $$('[data-x]', bg).forEach((x) => x.addEventListener('click', () => { bg.remove(); setTimeout(showUnlock, 400); }));
}
const BADGE = {};
function setBadge(href, n) { BADGE[href] = n || 0; navBadges(); }
function navBadges() {
  for (const g of NAV_GROUPS) {
    const own = (g.sub || []).reduce((a, s) => a + (BADGE[s[0]] || 0), BADGE[g.h] || 0), el = $(`nav.main a[href="${g.h}"]`); if (el) el.dataset.badge = own || '';
    for (const s of g.sub || []) { const e = $(`#navSub a[href="${s[0]}"]`); if (e) e.dataset.badge = BADGE[s[0]] || ''; }
  }
}
function navRender(parts = (location.hash.slice(1).split('?')[0] || '/').split('/').filter(Boolean)) {
  const key = parts[0] || '', g = NAV_GROUPS.find((x) => x.keys.includes(key)), h = '#/' + parts.join('/');
  $('#navMain').innerHTML = NAV_GROUPS.map((x) => `<a href="${x.h}"${x === g ? ' aria-current="page"' : ''}>${x.t}</a>`).join('');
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
      ${tile('battle', '🗼', 'Tower', '50 floors, a boss every 10, one-time rewards.', '#/battle/tower', isUnl('battle') ? `Next: floor ${Math.min(TOWER_N, towerS().best + 1)}` : '')}
      ${tile('draft', '🎲', 'Draft Battle', 'Roll characters into six categories. Highest total wins.', '#/draft', isUnl('draft') ? `${DR_PAID - drS().day.paid} paid wins left today` : '')}
      ${tile('draft', '📅', 'Daily Draft', 'Same rolls for everyone today. One try.', '#/draft/daily', isUnl('draft') ? (dd ? `Today: ${S.draft.daily.score}` : 'Not played yet today') : '')}
      ${tile('arcade', '🎮', 'Arcade', 'Five quick mini-games that pay shards.', '#/arcade', isUnl('arcade') ? `${fmt(Math.max(0, arcCap() - arc().earned))} 欠片 left at full rate` : '')}
    </div>`;
}
// Home: one panel with what's worth doing today
function todayHTML() {
  const items = [], d = daily(), done = d.list.filter((m) => m.claimed || m.prog >= m.goal).length;
  items.push(['📋', `Daily missions <b>${done}/3</b>`, 'scroll']);
  const e = eventAt(new Date()); if (e.active) items.push([e.icon, `<b>${e.name}</b> is live · ends in ${leftStr(e.end - new Date())}`, '']);
  if (isUnl('draft')) items.push(['📅', S.draft?.daily?.k === dayKey() ? `Daily Draft done: <b>${S.draft.daily.score}</b>` : '<b>Daily Draft</b> is waiting', '#/draft/daily']);
  if (isUnl('battle')) items.push(['🗼', `Tower: next is <b>floor ${Math.min(TOWER_N, towerS().best + 1)}</b>`, '#/battle/tower']);
  const inv = (typeof duels !== 'undefined' ? duels.in.filter((x) => x.status === 'invite').length : 0) + (typeof bat !== 'undefined' ? bat.in.filter((x) => x.status === 'open').length : 0);
  if (inv) items.push(['⚔', `<b>${inv}</b> challenge${inv > 1 ? 's' : ''} from friends`, '#/play']);
  const next = UNLOCKS.find((u) => !isUnl(u.k)); if (next) { const [a, b] = next.prog(); items.push(['🔒', `Next unlock: <b>${next.name}</b> · ${next.need} (${fmt(Math.min(a, b))}/${fmt(b)})`, '']); }
  return `<section class="section today"><h2>Today</h2><div class="today-list">${items.map(([i, t, h]) => (h === 'scroll' ? `<button class="td" data-scroll=".missions"><span>${i}</span><span>${t}</span><i>›</i></button>` : h ? `<a class="td" href="${h}"><span>${i}</span><span>${t}</span><i>›</i></a>` : `<div class="td"><span>${i}</span><span>${t}</span></div>`)).join('')}</div></section>`;
}

unlReady = true;

// ---------- guided tips: a short tour for new players and a mini tutorial the first time each mode opens ----------
const TOURS = {
  home: [
    ['#carousel', 'Pick a pack', 'Swipe or drag the wheel to choose a pack, then tap the one in front to open it.'],
    ['#packchip', 'Shards', 'Packs cost shards (欠片). You get 100 every 10 minutes, stored for up to 3 hours, plus more from duplicates, missions and games.'],
    ['.today', 'Today', 'Your to-do list: daily missions, events and anything waiting for you.'],
    ['#navMain', 'Find your way', 'Collection holds your cards, binder and sets. Play has the game modes, which unlock as your collection grows.'],
  ],
  battle: [
    ['.bt-decks, .sec-head .btn.neon', 'Decks', 'Make a deck of 5 cards. Every card’s stats come from its character, boosted by tier, ★ level, finish and training.'],
    ['.bt-fight', 'Fight bots', 'Bots match your deck’s power. Easy, Normal or Hard: harder bots pay more.'],
    ['.tw-cta', 'Tower', '50 floors of fixed teams, with a boss every 10. Each floor pays once.'],
  ],
  tower: [
    ['.tw-map', 'The floors', 'Clear a floor to open the next. Every 10th floor (👑) is a boss team from one anime.'],
    ['.tw-floor', 'Scout first', 'See the enemy team and its power next to yours before you fight. Tower fights run on Auto, so they’re quick.'],
  ],
  fight: [
    ['#btActs', 'Your move', 'When it’s your card’s turn, pick Attack, its Skill (once the yellow energy bar is full) or Guard, then tap a target.'],
    ['.bt-ctl', 'Auto and speed', 'Auto plays for you, the speed button goes up to 4×, and Skip finishes the fight instantly.'],
  ],
  draft: [
    ['.dr-cats', 'Six categories', 'Every character is rated 1–100 in each. You’ll place one character in each category.'],
    ['.dr-modes', 'Three ways to play', 'Bots, a Daily Draft with the same rolls for everyone, or a friend.'],
  ],
  drafting: [
    ['.dr-center', 'Your roll', 'This is the character you rolled. You get one reroll per draft.'],
    ['.dr-team.you', 'Place it', 'Tap a category to put the character there. Ratings stay hidden until the reveal, so trust your anime knowledge.'],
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
    setTimeout(() => {
      const r = el.getBoundingClientRect(), hole = $('.tour-hole', ov), tip = $('.tour-tip', ov), pad = 8;
      Object.assign(hole.style, { left: `${r.left - pad}px`, top: `${Math.max(4, r.top - pad)}px`, width: `${r.width + pad * 2}px`, height: `${Math.min(innerHeight - 8, r.height + pad * 2)}px` });
      tip.innerHTML = `<span class="muted small">${i + 1} / ${steps.length}</span><b>${title}</b><p>${text}</p><div class="row"><button class="btn sm" data-tskip>Skip</button><button class="btn sm neon" data-tnext>${i < steps.length - 1 ? 'Next' : 'Got it'}</button></div>`;
      const below = r.bottom + 200 < innerHeight; tip.style.top = below ? `${Math.min(innerHeight - 190, r.bottom + 16)}px` : `${Math.max(10, r.top - 200)}px`;
      tip.style.left = `${Math.max(10, Math.min(innerWidth - Math.min(340, innerWidth - 20) - 10, r.left + r.width / 2 - 170))}px`;
      $('[data-tnext]', tip).onclick = next; $('[data-tskip]', tip).onclick = close;
    }, reduce() ? 0 : 350);
  };
  const next = () => { i++; if (i >= steps.length) close(); else { sfx.tap(); show(); } };
  const close = () => ov.remove();
  show();
}
// existing players already know their way around: no tours for them
if (!S.settings.tour1) { S.settings.tour1 = 1; if ((S.packs || 0) > 0) S.tours = Object.fromEntries(Object.keys(TOURS).map((k) => [k, 1])); persist(); }
function tourAfterRoute(parts) {
  const k = parts[0] || '', s = parts[1];
  const key = !k ? ((S.packs || 0) === 0 ? 'home' : null) : k === 'battle' ? (!s ? 'battle' : s === 'tower' ? 'tower' : ['bot', 'tfloor'].includes(s) ? 'fight' : null)
    : k === 'draft' ? (!s ? 'draft' : ['bot', 'daily', 'vs', 'answer'].includes(s) ? 'drafting' : null) : k === 'arcade' && !s ? 'arcade' : null;
  if (key) setTimeout(() => { if (!document.querySelector('.modal-bg, .ov, .tour')) tourFor(key); }, key === 'fight' ? 900 : 600);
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
const shareTower = () => shareLink({ t: 'tower', u: signedIn() ? prof.name : '', f: towerS().best, c: (btS().decks.find((d) => d.id === btS().sel)?.cards || []).map((x) => [x.id, x.f, lvlOf(own(BY_ID.get(x.id)))]) }, `I cleared floor ${towerS().best} of the SHŌKAN Tower`);
function pageShare(params) {
  let d; try { d = JSON.parse(decodeURIComponent(escape(unb64u(params.get('d') || '')))); } catch { d = null; }
  const cards = (d?.c || []).map(([id, f, lv]) => ({ c: BY_ID.get(+id), f: FIN[f] ? f : 'n', lv: Math.max(0, Math.min(5, lv | 0)) })).filter((x) => x.c).slice(0, 5);
  if (!d || !cards.length && d.t !== 'tower') { main().innerHTML = '<div class="empty">This share link doesn’t work. <a href="#/">Go home</a></div>'; return; }
  const who = d.u ? esc(String(d.u).slice(0, 16)) : 'Someone';
  const head = d.t === 'card' ? `${who} pulled this` : d.t === 'deck' ? `${who}’s deck · ${esc(String(d.n || '').slice(0, 24))}` : `${who} cleared Tower floor ${Math.max(0, Math.min(TOWER_N, d.f | 0))}`;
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
  if (!parts.length) pageHome();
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
  new MutationObserver(() => { for (const c of document.querySelectorAll('.card:not([data-io])')) { c.dataset.io = 1; io.observe(c); } }).observe(document.body, { childList: true, subtree: true });
}
// visual test hook (only with ?fxtest=1 in the address)
if (/[?&]fxtest=1/.test(location.search)) window.__fx = { specialReveal, fxCanvas, BY_ID, CHARS };
// ---------- start ----------
seasonCheck(); route(); tickShards(); setInterval(tickShards, 1000); setTimeout(checkAch, 500);
if (S.econGift) { delete S.econGift; persist(); setTimeout(() => toast('Packs now cost shards. Here’s 1,000 欠片 to start you off.'), 1200); }
addEventListener('pointerdown', () => sfx.unlock(), { once: true });
window.__bootDone?.();
})();
