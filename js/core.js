/* SHŌKAN · Data, save, helpers, shards, physics, the card and the pack. Plain scripts sharing one scope: load order is set in index.html. */
'use strict';
const D = window.SHOKAN_DATA;
const TIERS = [
  { name: 'Common', kanji: '並', pts: 10 }, { name: 'Uncommon', kanji: '良', pts: 30 }, { name: 'Rare', kanji: '稀', pts: 100 },
  { name: 'Epic', kanji: '極', pts: 300 }, { name: 'Legendary', kanji: '伝説', pts: 1000 }, { name: 'Mythic', kanji: '神話', pts: 3000 },
  { name: 'Divine', kanji: '神', pts: 10000 },
];
const TIER_HEX = ['#a3abbd', '#3ee08f', '#3aa0ff', '#b66bff', '#ffc53d', '#ff3d6e', '#ffd84d'];
const RAINBOW = ['#ff2e88', '#ffb02e', '#ffe14d', '#3ee08f', '#22e4ff', '#8a6bff'];
const PER_PACK = 5, HOLO = 0.1, PAGE = 60, MIN_SET = 3;
// bulk-open buttons: everyone gets 10 and "max" (as many as your shards cover, up to 100); 100 and 1,000 are dev-only
const multiOpts = () => (unl() ? [10, 100, 1000] : [10, 'max']);
const maxN = () => Math.min(100, Math.floor(S.shards / costOf(curPack())));
const packN = (v) => (v === 'max' ? maxN() : +v);
const multiLabel = (k, verb = 'Open') => (k === 'max' ? `${verb} max${maxN() > 1 ? ` (${fmt(maxN())})` : ''}` : `${verb} ${fmt(k)}`);
const SAVE_KEY = 'shokan-save-v1';

// ---------- data ----------
const SERIES = D.series.map(([id, title, english, type, format, g = 0], i) => ({ i, id, title, english, type, format, g, members: [] }));
const CHARS = D.chars.map(([id, name, native, fav, img, s, t, p], i) => ({ i, id, name, native, fav, img: D.imgBase + img, s, t, p, rank: i + 1 }));
const BY_ID = new Map(CHARS.map((c) => [c.id, c]));
for (const c of CHARS) if (c.s >= 0) SERIES[c.s].members.push(c);
const SETS = SERIES.filter((s) => s.members.length >= MIN_SET);
const seriesOf = (c) => (c.s >= 0 ? SERIES[c.s] : null);
var ROMAJI = false;
const seriesName = (s) => (s ? (ROMAJI ? s.title : s.english || s.title) : 'Original');
const nameHit = (c, q) => c.en.toLowerCase().includes(q) || (c.jp || '').includes(q);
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
// v19.4 data fix changed the pool mid-week: keep that week's anime
const FEAT_PIN = { '2026-12-7': 13601 }[`${WEEK0.getFullYear()}-${WEEK0.getMonth() + 1}-${WEEK0.getDate()}`];
const FEAT_S = (FEAT_PIN && SERIES.find((s) => s.id === FEAT_PIN)) || FEAT_POOL[(((Math.round((WEEK0 - new Date(2026, 0, 5)) / 6048e5) * 7919) % FEAT_POOL.length) + FEAT_POOL.length) % FEAT_POOL.length];
const FEAT_DAYS = Math.ceil((+WEEK0 + 6048e5 - Date.now()) / 864e5);
PACKS.splice(1, 0, { k: 'feat', name: 'Featured', kanji: '旬', sub: 'FEATURED', cost: 200, a: '#08252a', b: '#03090c', g: '#5effd8', feat: FEAT_S.i, face: FEAT_S.members[0].img,
  desc: `<span class="feat-anime">${seriesName(FEAT_S).replace(/[<>&]/g, '')}</span>This week’s anime: its characters are 3× as likely. A new anime in ${FEAT_DAYS} day${FEAT_DAYS === 1 ? '' : 's'}.` });
if (D.season?.ids?.length) {
  const ids = new Set(D.season.ids), top = CHARS.filter((c) => ids.has(c.id)).sort((a, b) => b.fav - a.fav)[0];
  PACKS.splice(2, 0, { k: 'season', name: 'New Season', kanji: '新', sub: D.season.name.toUpperCase(), cost: 150, a: '#2e1604', b: '#0e0602', g: '#ff9a3d', ids, face: top?.img,
    desc: `Characters from ${D.season.name}’s most popular anime, including ones just added.` });
}
// ---------- winter festival: Dec 21 – Jan 5, gifts from Dec 25 (?xmas=1 previews it, ?xmas=0 turns the preview off) ----------
const XMAS = { start: new Date(2026, 11, 21), end: new Date(2027, 0, 6), gifts: new Date(2026, 11, 25) };
try { const q = location.search.match(/[?&]xmas=([01])/); if (q) q[1] === '1' ? localStorage.setItem('shokan-xmas', '1') : localStorage.removeItem('shokan-xmas'); } catch {}
const xmasPeek = (() => { try { return localStorage.getItem('shokan-xmas') === '1'; } catch { return false; } })();
const xmasOn = (d = new Date()) => xmasPeek || (d >= XMAS.start && d < XMAS.end);
if (xmasOn()) PACKS.push({ k: 'xmas', name: 'Holly Jolly', kanji: '聖', sub: 'HOLIDAY', cost: 150, a: '#3a0a10', b: '#06160c', g: '#ff4d5e', boost: 1.5, xmas: 1,
  desc: 'Every character. Rare finishes, Frost included, are 1.5× as likely. Legendary or better earns the Holly Jolly title.' });
window.SCENE?.snow?.(xmasOn());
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
// name display (Profile → Settings): c.en / c.jp keep both; c.name / c.native are what's shown big / small
ROMAJI = !!S.settings.romaji;
for (const c of CHARS) { c.en = c.name; c.jp = c.native; if (S.settings.jpNames && c.jp) { c.name = c.jp; c.native = c.en; } }
// shards-only from v14: playtest packs switch off once, and existing players get a starting top-up
if (!S.settings.econ1) { S.settings.econ1 = 1; S.settings.unlimited = false; if ((S.packs || 0) > 0) { S.shards = (S.shards || 0) + 1000; S.econGift = 1; } }
let saveT = 0;
const persist = () => { if (typeof cloudDirty === 'function') cloudDirty(); clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { toast('Couldn’t save: browser storage is full', true); } }, 120); };
// fill for the neon sliders
const fillRange = (r) => r.style.setProperty('--p', `${((r.value - (r.min || 0)) / ((r.max || 100) - (r.min || 0))) * 100}%`);
document.addEventListener('input', (e) => e.target.matches?.('input[type=range]') && fillRange(e.target));
addEventListener('pagehide', () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* ignore */ } });
const own = (c) => S.owned[c.id];
// unlimited packs only work for the owner's account (dev tools)
function unl() { return !!S.settings.unlimited && isDev(); }
// finishes, rarest last. Each card rolls one finish; chances are per card.
const FINS = [
  { k: 'n', name: 'Normal', p: 0, mult: 1 }, { k: 'h', name: 'Holo', p: 0.1, mult: 3 }, { k: 'fa', name: 'Full Art', p: 0.025, mult: 5 },
  { k: 'alt', name: 'Alt Color', p: 0.015, mult: 8 }, { k: 'sig', name: 'Signed', p: 0.003, mult: 20 }, { k: 'fas', name: 'Full Art Signed', p: 0.0008, mult: 40 },
  { k: 'fr', name: 'Frost', p: 0.004, mult: 12, ev: 1 }, // holiday only; kept last so saved arrays keep their order
];
const FIN = Object.fromEntries(FINS.map((f, i) => [f.k, { ...f, i }]));
FIN.n.p = 1 - FINS.reduce((a, f) => a + (f.ev ? 0 : f.p), 0);
// rarity order (FINS order is storage order)
const FIN_ORDER = ['n', 'h', 'fa', 'alt', 'fr', 'sig', 'fas'];
FIN_ORDER.forEach((k, r) => (FIN[k].r = r));
const rollFin = (boost = 1, holo2 = false) => { let r = Math.random(); for (let i = FINS.length - 1; i > 0; i--) { if (FINS[i].ev && !xmasOn()) continue; const q = FINS[i].p * boost * (holo2 && i === 1 ? 2 : 1); if (r < q) return FINS[i].k; r -= q; } return 'n'; };
const tot = (o) => (o ? FINS.reduce((a, f) => a + (o[f.k] || 0), 0) : 0);
// the real chance of a copy: this card, in this finish
const copyOdds = (x) => x.c.p * FIN[x.fin].p;
const bestFin = (o) => { for (let i = FIN_ORDER.length - 1; i > 0; i--) if (o?.[FIN_ORDER[i]]) return FIN_ORDER[i]; return 'n'; };
const anyFav = (o) => !!o && Object.values(o.fav || {}).some(Boolean);
const altStyle = (c) => (c.id % 2 ? 'noir' : 'neon');
// older saves only had normal/holo
const migrate = () => { for (const id in S.owned) { const o = S.owned[id]; o.fas ||= 0; o.fr ||= 0; o.got = Math.max(o.got || 0, (o.n || 0) + (o.h || 0) + (o.fa || 0) + (o.alt || 0) + (o.sig || 0)); o.fa ||= 0; o.alt ||= 0; o.sig ||= 0; o.fav ||= { n: !!o.fn, h: !!o.fh }; delete o.fn; delete o.fh; } };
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
const pct = (p) => (p >= 0.01 ? (p * 100).toFixed(2) : (p * 100).toPrecision(2)) + '%'; // 7.00%, 0.65%, 0.0018%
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
  $$('[data-open], [data-again]').forEach((b) => { const v = b.dataset.open || b.dataset.again, n = packN(v); if (v === 'max') { b.disabled = n < 2; b.textContent = multiLabel('max'); } else b.disabled = !canAfford(n); });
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
const points = (c, o = own(c)) => { if (!o) return 0; let s = 0, k = 1; const v = TIERS[c.t].pts; for (let i = FIN_ORDER.length - 1; i >= 0; i--) { const f = FIN[FIN_ORDER[i]]; for (let j = 0; j < (o[f.k] || 0); j++) s += (v * f.mult) / k++; } return s * (1 + 0.1 * (lvlOf(o) - 1)); };
function stats() {
  let unique = 0, holos = 0, score = 0;
  for (const id in S.owned) { const c = BY_ID.get(+id); if (!c) continue; const o = S.owned[id]; if (tot(o)) unique++; if (bestFin(o) !== 'n') holos++; score += points(c, o); }
  return { unique, holos, score: Math.round(score), sets: Object.keys(S.setsDone).length };
}
const setProgress = (s) => s.members.reduce((a, c) => a + (have(c) ? 1 : 0), 0);

// ---------- the card ----------
function cardHTML(c, o = {}) {
  const tag = o.tag || 'button', k = TIERS[c.t].kanji, cls = ['card', 't-' + c.t], fin = o.fin || (o.holo ? 'h' : 'n');
  if (fin === 'h') cls.push('holo'); else if (fin === 'fa') cls.push('fullart'); else if (fin === 'alt') cls.push('alt', 'alt-' + altStyle(c)); else if (fin === 'sig') cls.push('signed'); else if (fin === 'fas') cls.push('fullart', 'signed', 'fas'); else if (fin === 'fr') cls.push('frost');
  if (o.missing) cls.push('missing');
  const lvl = o.missing ? 0 : o.lv ?? lvlOf(own(c)); if (lvl >= 2) cls.push('lv-' + lvl);
  const hunt = (S.bounty || []).some((b) => b.id === c.id); if (hunt) cls.push('hunted');
  const attrs = tag === 'button' ? ` type="button" data-char="${c.id}"${fin !== 'n' ? ` data-fin="${fin}"` : ''} aria-label="${esc(c.name)}, ${TIERS[c.t].name}${fin !== 'n' ? ', ' + FIN[fin].name : ''}${o.missing ? ', not collected' : ''}"` : '';
  return `<${tag} class="${cls.join(' ')}"${attrs} style="--sd:${c.id % 7}">
    <span class="c-frame"><span class="c-art"><img src="${esc(c.img)}" alt="" loading="lazy" decoding="async" draggable="false"><span class="c-tone"></span></span>
    <span class="c-text"><span class="c-name">${esc(c.name)}</span><span class="c-rank">#${c.rank}</span><span class="c-series">${esc(seriesName(seriesOf(c)))}</span></span></span>
    <span class="c-stamp${k.length > 1 ? ' two' : ''}">${k}</span>${c.native ? `<span class="c-native">${esc(c.native)}</span>` : ''}
    <span class="c-count">${o.count > 1 ? '×' + fmt(o.count) : ''}</span>${lvl >= 2 ? `<span class="c-lv">${'★'.repeat(lvl)}</span>` : ''}${o.fav ? '<span class="c-fav">★</span>' : ''}${hunt ? '<span class="c-hunt">🎯</span>' : ''}
    ${fin === 'sig' || fin === 'fas' ? `<span class="c-sig" style="--n:${[...(c.jp || c.en)].length}">${esc(c.jp || c.en)}</span><span class="c-seal">印</span>` : ''}${fin !== 'n' && fin !== 'h' ? `<span class="c-fin">${FIN[fin].name.toUpperCase()}</span>` : ''}
    <span class="c-foil"></span><span class="c-glare"></span></${tag}>`;
}
const backHTML = () => '<div class="card-back"></div>';

// hover tilt: the hovered card leans toward the pointer and its shine follows
let tiltEl = null;
document.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const card = e.target.closest?.('.card');
  if (tiltEl && tiltEl !== card) untilt();
  if (!card || card.closest('.v-face, .ins-face, .flip, .special') || reduce()) return;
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
    const o = (S.owned[c.id] ??= { n: 0, h: 0, fa: 0, alt: 0, sig: 0, fas: 0, fr: 0, fav: {}, first: 0, last: 0 });
    const isNew = !tot(o) ? 'new' : fin !== 'n' && !o[fin] ? fin : '';
    if (tot(o)) { const dg = DUPE[c.t] * (ev === 'dupe' ? 2 : 1); S.shards += dg; gained += dg; }
    const t = Date.now() * 1000 + (S.seq++ % 1000);
    const lv0 = lvlOf(o); o[fin] = (o[fin] || 0) + 1; o.got = (o.got ?? tot(o) - 1) + 1; o.first ||= t; o.last = t; (o.lastF ||= {})[fin] = t; const lv1 = lvlOf(o);
    if (c.s >= 0) touched.add(c.s);
    out.push({ c, fin, holo, isNew, lvUp: lv0 && lv1 > lv0 ? lv1 : 0, bounty: claimBounty(c, fin) });
    if (pk.xmas && c.t >= 4) addTitle(c, 'Holly Jolly'); if (pk.god) addTitle(c, 'God pack'); if (forced) addTitle(c, 'Pity pull'); if (out[out.length - 1].bounty) addTitle(c, 'Bounty'); if (ev) addTitle(c, EVENTS.find((e) => e.k === ev).name); if (c.t === 6 && S.tierN[6] === 1) addTitle(c, 'First Divine'); if (S.packs === 0 && k < PER_PACK) addTitle(c, 'First pack');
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
  // the seam is a ragged line: the foil strip and the pack share it, so it only shows where it has been torn
  const N = 30, jag = Array.from({ length: N + 1 }, (_, i) => (i % 2 ? 0.55 : 0.1) + Math.random() * 0.4), yAt = (x) => { const k = Math.min(N - 0.001, Math.max(0, x * N)), i = k | 0; return jag[i] + (jag[i + 1] - jag[i]) * (k - i); };
  const line = (a, b) => { const o = [[a, yAt(a)]]; for (let i = Math.ceil(a * N + 1e-6); i < b * N; i++) o.push([i / N, jag[i]]); o.push([b, yAt(b)]); return o; }; // x across the pack, y 0..1 inside the ragged band
  const poly = (pts) => `polygon(${pts.map(([x, y]) => `${(x * 100).toFixed(2)}% ${y.toFixed(2)}%`).join(',')})`;
  const strip = (a, b) => (b - a < 0.002 ? 'inset(0 0 100% 0)' : poly([[a, 0], [b, 0], ...line(a, b).reverse().map(([x, y]) => [x, (15 + 1.6 * y) / 0.166])]));
  const rip = top.cloneNode(true); rip.className = 'p-rip'; top.after(rip); $('.p-tearhint', rip)?.remove();
  const light = document.createElement('div'); light.className = 'p-light'; pack.prepend(light);
  $('.p-body', pack).style.clipPath = poly([...line(0, 1).map(([x, y]) => [x, (1.6 * y) / 0.85]), [1, 100], [0, 100]]);
  const show = () => {
    if (p > 0) stage.classList.add('tearing');
    const d = dir || 1, a = d > 0 ? 0 : 1 - p, b = d > 0 ? p : 1; // the torn stretch
    top.style.clipPath = d > 0 ? strip(p, 1) : strip(0, 1 - p); rip.style.clipPath = strip(a, b);
    // the loose end lifts and swings from the point your finger has reached
    rip.style.transformOrigin = `${(d > 0 ? p : 1 - p) * 100}% 90%`; rip.style.transform = `translateZ(3px) rotate(${d * Math.min(34, 6 + p * 34)}deg) translateY(${-p * 5}px)`;
    const ln = line(a, b); cut.style.clipPath = b - a < 0.002 ? 'inset(0 0 100% 0)' : poly([...ln.map(([x, y]) => [x, y * 66]), ...ln.reverse().map(([x, y]) => [x, y * 66 + 24])]);
    // light spills out of the opening, and picks up the colour of the best card inside near the end
    light.style.opacity = Math.min(0.95, p * 1.3); light.style.transformOrigin = d > 0 ? '22% 100%' : '78% 100%'; light.style.transform = `translateZ(0.5px) scaleX(${Math.max(0.01, p)})`; light.style.setProperty('--lk', `${Math.max(0, Math.min(1, (p - 0.35) / 0.6)) * 100}%`);
  };
  show();
  const finish = () => {
    if (done) return; done = true; cleanup(); p = 1; show(); stage.classList.add('torn');
    sfx.tear(); navigator.vibrate?.([10, 30, 16]);
    const d = dir || 1, w = pack.offsetWidth;
    if (!reduce()) {
      rip.animate([{ transform: rip.style.transform, opacity: 1 }, { transform: `translateZ(3px) translate(${d * w * 0.4}px, ${-w * 0.5}px) rotate(${d * 80}deg)`, opacity: 1, offset: 0.4 },
        { transform: `translateZ(3px) translate(${d * w * 1.2}px, ${w * 0.8}px) rotate(${d * 210}deg)`, opacity: 0 }], { duration: 950, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
      pack.animate([{ scale: 1 }, { scale: 1.07, offset: 0.25 }, { scale: 0.97, offset: 0.6 }, { scale: 1 }], { duration: 460 });
      $('.ov-stage', ov).animate([{ transform: 'none' }, { transform: 'translate(-7px, 5px)' }, { transform: 'translate(6px, -4px)' }, { transform: 'translate(-3px, 2px)' }, { transform: 'none' }], { duration: 320 });
      const r = pack.getBoundingClientRect(); for (let i = 0; i < 12; i++) fx.spray(r.left + (i / 11) * r.width, r.top + r.height * 0.15, d, 3);
    } else rip.style.opacity = '0';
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
