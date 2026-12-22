/* SHŌKAN · the Tower: one tall painted tower climbed floor by floor, styled after Capybara Go's tower.
   Fights use the card battle engine (btRun) with a token view on the landings. Attempts cost tickets.
   After floor 50 the next tower opens: same height bands, a new palette and one new signature band. */
'use strict';
// ---------- rules ----------
const TOWER_N = 50, TW_TIX_MAX = 5, TW_TIX_MS = 3 * 36e5, TW_TIX_BUY = [200, 400, 800];
function towerS() {
  const t = (S.tower ||= { best: 0 });
  t.more ||= []; t.buffs ||= {};
  if (t.tix == null) { t.tix = TW_TIX_MAX; t.tixT = Date.now(); }
  return t;
}
const twBest = (k) => (k === 1 ? towerS().best || 0 : towerS().more[k - 2] || 0);
const twSetBest = (k, v) => { const t = towerS(); if (k === 1) t.best = v; else t.more[k - 2] = v; };
const twTop = () => { let k = 1; while (twBest(k) >= TOWER_N) k++; return k; };
const towerTotal = () => { let s = 0; for (let k = 1; ; k++) { const b = twBest(k); s += b; if (b < TOWER_N) return s; } };
const towerNextText = () => { const k = twTop(); return `${k > 1 ? `Tower ${k} · ` : ''}floor ${Math.min(TOWER_N, twBest(k) + 1)}`; };
// tickets: up to 5, +1 every 3 hours below that; bonus and bought tickets can go past 5
function tixNow() {
  const t = towerS(), now = Date.now();
  if (t.tix >= TW_TIX_MAX) { t.tixT = now; return t.tix; }
  const g = Math.floor((now - (t.tixT || now)) / TW_TIX_MS);
  if (g > 0) { t.tix = Math.min(TW_TIX_MAX, t.tix + g); t.tixT = t.tix >= TW_TIX_MAX ? now : t.tixT + g * TW_TIX_MS; persist(); }
  return t.tix;
}
const tixLeftMs = () => { const t = towerS(); return t.tix >= TW_TIX_MAX ? 0 : Math.max(0, TW_TIX_MS - (Date.now() - t.tixT)); };
const towerTixText = () => (isDev() ? '∞' : `${tixNow()}/${TW_TIX_MAX}`);
const hms = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const twBuyN = () => { const t = towerS(); return t.buy?.k === dayKey() ? t.buy.n : 0; };

// ---------- floors ----------
// Tower 1 keeps its old curve; later towers start harder and climb a little slower
function towerPow(n, k = 1) {
  const [b, sl] = k === 1 ? [780, 24] : k === 2 ? [1650, 17] : [1900 + Math.min(4, k - 3) * 60, 18];
  return Math.round((b + (n - 1) * sl) * (n % 10 ? 1 : 1.06));
}
// boss floors of Tower 1 are pinned to their anime so data updates don't reshuffle them
const TOWER_BOSS = { 10: 14813, 20: 3588, 30: 97986, 40: 6045, 50: 108465 };
const BOSS_SERIES = SERIES.filter((s) => s.members.filter((c) => c.rank <= 1500).length >= 5);
// the same floor is the same team for everyone (Tower 1 floors are unchanged from before the revamp)
function towerFloor(n, k = 1) {
  const r = rngOf(k === 1 ? 'tower' + n : `tower${k}-${n}`), boss = n % 10 === 0, g = (k - 1) * TOWER_N + n;
  let picks, name;
  if (boss) {
    const pin = k === 1 && TOWER_BOSS[n] && SERIES.find((x) => x.id === TOWER_BOSS[n]);
    const pool = k === 1 ? BOSS_SERIES : BOSS_SERIES.filter((s) => !Object.values(TOWER_BOSS).includes(s.id));
    const s = pin || pool[Math.floor(r() * pool.length)];
    picks = s.members.filter((c) => c.rank <= 1500).sort((a, b) => a.rank - b.rank).slice(0, 5); name = seriesName(s);
  } else {
    const lo = Math.max(1, 1200 - g * 22), pool = DR_POOL.filter((c) => c.rank >= lo - 400 && c.rank <= lo + 400), used = new Set(); picks = [];
    while (picks.length < 5) { const c = pool[Math.floor(r() * pool.length)]; if (!used.has(c.id)) { used.add(c.id); picks.push(c); } }
    name = `Floor ${n}`;
  }
  const fins = picks.map(() => (r() < 0.1 + g / 120 ? ['h', 'fa', 'alt'][Math.floor(r() * 3)] : 'n')), lvs = picks.map(() => 1 + Math.floor(r() * Math.min(5, 1 + g / 10)));
  const raw = picks.reduce((a, c, i) => a + powerOf(c, fins[i], lvs[i]), 0), boost = towerPow(n, k) / raw;
  const pay = 40 + n * 8 + (boss ? 500 * (n / 10) : 0);
  return { n, k, boss, name, smart: boss || g > 30 ? 2 : 1, cards: picks.map((c, i) => ({ c, f: fins[i], lv: lvs[i] })), boost, reward: Math.round(pay * (1 + 0.5 * (k - 1))) };
}
// tower buffs: after each boss, pick 1 of 3. They last for that tower.
const TW_BUFFS = {
  atk: { icon: '⚔', name: 'Sharpened', desc: '+12% attack', v: 1.06, f: (u) => { u.atk *= 1.12; } },
  hp: { icon: '❤', name: 'Fortified', desc: '+15% max HP', v: 1.06, f: (u) => { u.hp = u.max = Math.round(u.max * 1.15); } },
  en: { icon: '⚡', name: 'Charged', desc: 'Start every fight with +40 skill energy', v: 1.05, f: (u) => { u.en = Math.min(100, u.en + 40); } },
  abi: { icon: '✦', name: 'Focus', desc: '+18% skill power', v: 1.05, f: (u) => { u.abi *= 1.18; } },
  crit: { icon: '🎯', name: 'Keen eye', desc: '+8% critical hit chance', v: 1.04, f: (u) => { u.crit += 8; } },
  spd: { icon: '💨', name: 'Swift', desc: '+8% speed: act sooner, dodge more', v: 1.04, f: (u) => { u.spd *= 1.08; } },
  egain: { icon: '🔋', name: 'Battery', desc: '+25% energy gain', v: 1.04, f: (u) => { u.egain *= 1.25; } },
  def: { icon: '🛡', name: 'Iron skin', desc: '+35% defense', v: 1.03, f: (u) => { u.def *= 1.35; } },
};
const TW_BUFF_PRIO = ['atk', 'hp', 'en', 'abi', 'crit', 'spd', 'egain', 'def'];
const twBuffs = (k) => towerS().buffs[k] || [];
const twBuffOffer = (k, n) => { const r = rngOf(`twbuff${k}-${n}`), ks = Object.keys(TW_BUFFS); for (let i = ks.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ks[i], ks[j]] = [ks[j], ks[i]]; } return ks.slice(0, 3); };
const twBuffMult = (k) => twBuffs(k).reduce((a, b) => a * (TW_BUFFS[b]?.v || 1), 1);
ACH.push(
  { id: 'tw10', name: 'Tower climber', desc: 'Clear Tower floor 10', reward: 300, test: () => twBest(1) >= 10 },
  { id: 'tw20', name: 'Sky walker', desc: 'Clear Tower floor 20', reward: 500, test: () => twBest(1) >= 20 },
  { id: 'tw30', name: 'Cloud breaker', desc: 'Clear Tower floor 30', reward: 800, test: () => twBest(1) >= 30 },
  { id: 'tw40', name: 'Heaven’s gate', desc: 'Clear Tower floor 40', reward: 1200, test: () => twBest(1) >= 40 },
  { id: 'tw50', name: 'Tower master', desc: 'Clear all 50 Tower floors', reward: 2500, test: () => twBest(1) >= 50 },
  { id: 'tw2x', name: 'Second ascent', desc: 'Clear all 50 floors of Tower 2', reward: 3000, test: () => twBest(2) >= 50 },
);

// ---------- the painting: palettes, height bands and layer contents ----------
// world units: 600 wide (the tower is centred at 300), floors 300 apart. Layers scroll at their depth for parallax.
const TWG = { W: 600, X0: 0, CX: 300, FH: 300, GROUND: 170, PAD: 1300, CH: 900 };
TWG.yF = (f) => TWG.GROUND + f * TWG.FH;
TWG.WH = TWG.yF(TOWER_N) + 1100;
const TW_PAL = [
  { name: 'Tower 1', kanji: '壱', arena: 'rooftop', sig: 'town', aur: [[60, 255, 190], [80, 160, 255]],
    sky: [[-3, '#bfe6ff'], [4, '#8fd0ff'], [10, '#73bdfb'], [17, '#5aa4f0'], [21, '#a9d3ff'], [25, '#e4f2ff'], [29, '#c9e3ff'], [31.5, '#ffc98a'], [34, '#ff9a6e'], [37, '#e0607a'], [39.5, '#7b3a86'], [42.5, '#2c2669'], [48, '#121238'], [56, '#05051a']],
    mat: ['#8d9a7c', '#c4a886', '#eef2f8', '#e2ae80', '#3d3d62'], trim: ['#5d6b4c', '#8a5a3c', '#a9b8d4', '#a8613f', '#25243f'], roof: '#c9573e', leaf: ['#3faa5c', '#2e8c4c', '#5cc66f', '#237a43'], trunk: '#5c3b2a', hill: ['#5fae70', '#3f8d5a', '#2c6e48'], lamp: '#ffd27a', flag: '#e0263c' },
  { name: 'Tower 2', kanji: '弐', arena: 'temple', sig: 'shrine', aur: [[255, 120, 190], [255, 190, 120]],
    sky: [[-3, '#ffd6a8'], [4, '#f7b07a'], [10, '#eb8a63'], [17, '#c45a62'], [21, '#e7b2c4'], [25, '#f6dce6'], [29, '#e6c2d8'], [31.5, '#ff9e6b'], [34, '#f0624f'], [37, '#a33a5e'], [39.5, '#5a2050'], [42.5, '#2c1238'], [48, '#160a24'], [56, '#07040f']],
    mat: ['#6e4c3d', '#8c3a33', '#f3e7ee', '#b8674c', '#2f1d36'], trim: ['#3f2a22', '#5c1f1c', '#c4a6b8', '#7a3a2a', '#1a0f20'], roof: '#2a1622', leaf: ['#ff9cc2', '#ffc7dc', '#f07aa8', '#e45d93'], trunk: '#3b2026', hill: ['#b5667c', '#8a4560', '#5e2c48'], lamp: '#ffb070', flag: '#b3262e' },
  { name: 'Tower 3', kanji: '参', arena: 'rooftop', sig: 'neon', aur: [[34, 228, 255], [255, 46, 136]],
    sky: [[-3, '#6a4a9a'], [4, '#4f3a86'], [10, '#3a2d78'], [17, '#24205e'], [21, '#4a4a92'], [25, '#7a78b8'], [29, '#5a5aa0'], [31.5, '#ff6aa8'], [34, '#c23f8a'], [37, '#6a2a86'], [39.5, '#33206a'], [42.5, '#16154a'], [48, '#0a0a2a'], [56, '#02020c']],
    mat: ['#3c4262', '#2c3150', '#d4dbff', '#6a4a86', '#171a30'], trim: ['#22e4ff', '#ff2e88', '#8f9ad8', '#ffb02e', '#22e4ff'], roof: '#14162e', leaf: ['#3be0b4', '#22b4ff', '#8a5cff', '#1f8fa0'], trunk: '#1c1d38', hill: ['#3a3a7a', '#2a2a60', '#1c1c48'], lamp: '#22e4ff', flag: '#ff2e88' },
];
const twPal = (k) => TW_PAL[(k - 1) % TW_PAL.length];
const TWC = (() => {
  const cache = {};
  const hex = (h) => cache[h] ||= [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));
  const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const sm = (t) => t * t * (3 - 2 * t);
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const at = (stops, f) => { if (f <= stops[0][0]) return hex(stops[0][1]); for (let i = 1; i < stops.length; i++) if (f <= stops[i][0]) { const [f0, c0] = stops[i - 1], [f1, c1] = stops[i]; return mix(hex(c0), hex(c1), sm((f - f0) / (f1 - f0))); } return hex(stops[stops.length - 1][1]); };
  // band weights: 0 trees, 1 town/signature, 2 clouds, 3 sunset, 4 night (and the summit), blended over ±1.5 floors
  const bw = (f, b) => Math.min(b === 0 ? 1 : clamp((f - (b * 10 - 1.5)) / 3), b === 4 ? 1 : clamp((b * 10 + 11.5 - f) / 3));
  const band = (f, list) => { let s = 0, c = [0, 0, 0]; for (let b = 0; b < 5; b++) { const w = bw(f, b); if (!w) continue; s += w; const h = hex(list[b]); c = c.map((x, i) => x + h[i] * w); } return c.map((x) => Math.round(x / s)); };
  const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  return { hex, mix, rgba, at, bw, band, hash, clamp, sm };
})();
const twFloorAt = (alt) => (alt - TWG.GROUND) / TWG.FH;

// layer painters. Coordinates: x in world units, y = altitude (up). Each object is drawn by every chunk it touches, so seams match.
function twPainter(k) {
  const P = twPal(k), C = TWC, G = TWG, rnd = mulberryTw(k * 977 + 13);
  const L = { sky: { d: 0.22, objs: [] }, far: { d: 0.55, objs: [] }, world: { d: 1, objs: [] }, fg: { d: 1.18, objs: [] } };
  const add = (lay, a0, a1, draw, o = {}) => L[lay].objs.push({ a0, a1, draw, ...o });
  const fAlt = (lay, f) => G.yF(f) * L[lay].d; // layer altitude where world floor f is seen
  // ----- sky: gradient, sun, moon, stars, clouds, aurora -----
  { const d = L.sky.d;
    for (let i = 0; i < 700; i++) { const a = -G.PAD + rnd() * (G.WH * d + G.PAD * 2), x = rnd() * G.W, s = rnd(); add('sky', a - 2, a + 2, (g) => { const f = twFloorAt(a / d), al = C.clamp((f - 37) / 7) * (0.35 + s * 0.65) + (P.sig === 'neon' ? 0.15 * s : 0); if (al < 0.03) return; g.fillStyle = `rgba(255,255,255,${al})`; const z = s > 0.93 ? 2.4 : s > 0.7 ? 1.6 : 1.1; g.fillRect(x, a, z, z); }); }
    const sun = { x: 400, a: fAlt('sky', 34.2), r: 46 };
    add('sky', sun.a - 300, sun.a + 300, (g) => { glowTw(g, sun.x, sun.a, 300, 'rgba(255,170,110,A)', 0.4); glowTw(g, sun.x, sun.a, 130, 'rgba(255,220,160,A)', 0.55); const gr = g.createRadialGradient(sun.x, sun.a + 10, 4, sun.x, sun.a, sun.r); gr.addColorStop(0, '#fff6dc'); gr.addColorStop(0.6, '#ffc58a'); gr.addColorStop(1, '#ff7b52'); g.fillStyle = gr; g.beginPath(); g.arc(sun.x, sun.a, sun.r, 0, 7); g.fill(); }, { solo: 1 });
    const moon = { x: 170, a: fAlt('sky', 46), r: 26 };
    add('sky', moon.a - 200, moon.a + 200, (g) => { glowTw(g, moon.x, moon.a, 190, 'rgba(160,170,255,A)', 0.25); const gr = g.createRadialGradient(moon.x - 8, moon.a + 8, 2, moon.x, moon.a, moon.r); gr.addColorStop(0, '#fffdf2'); gr.addColorStop(1, '#cfcaf2'); g.fillStyle = gr; g.beginPath(); g.arc(moon.x, moon.a, moon.r, 0, 7); g.fill(); g.fillStyle = 'rgba(150,140,210,.3)'; for (const [dx, dy, r] of [[-7, 5, 6], [8, -6, 4], [3, 9, 3]]) { g.beginPath(); g.arc(moon.x + dx, moon.a + dy, r, 0, 7); g.fill(); } }, { solo: 1 });
    for (let i = 0; i < 34; i++) { const f = -2 + rnd() * 31, a = fAlt('sky', f), x = rnd() * G.W, w = 60 + rnd() * 120, h = 8 + rnd() * 10; add('sky', a - h * 3, a + h * 3, (g) => { const fl = twFloorAt(a / d), col = fl > 29 ? [255, 190, 170] : [255, 255, 255]; for (let j = 0; j < 3; j++) { g.fillStyle = C.rgba(col, 0.16); g.beginPath(); g.ellipse(x + j * w * 0.3, a + j * 2, w * (1 - j * 0.25), h * (1 + j * 0.4), 0, 0, 7); g.fill(); } }); }
    const au = fAlt('sky', 49.5);
    add('sky', au - 40, au + 900, (g) => { for (let j = 0; j < 4; j++) { const c = P.aur[j % 2]; g.beginPath(); for (let x = -20; x <= G.W + 20; x += 20) { const y = au + 160 + j * 110 + Math.sin(x / 70 + j * 1.7) * 40 + Math.sin(x / 23 + j) * 10; x ? g.lineTo(x, y) : g.moveTo(x, y); } for (let x = G.W + 20; x >= -20; x -= 20) { const y = au + 160 + j * 110 + Math.sin(x / 70 + j * 1.7) * 40 + Math.sin(x / 23 + j) * 10 + 70 + Math.sin(x / 40) * 20; g.lineTo(x, y); } const gr = g.createLinearGradient(0, au + 120 + j * 110, 0, au + 260 + j * 110); gr.addColorStop(0, C.rgba(c, 0)); gr.addColorStop(0.5, C.rgba(c, 0.22)); gr.addColorStop(1, C.rgba(c, 0)); g.fillStyle = gr; g.fill(); } });
  }
  // ----- far: hills and forest, the signature band, cloud banks, the sunset cloud sea, distant peaks -----
  { const d = L.far.d, haze = (f) => C.at(P.sky, f);
    const ridge = (base, amp, seed, col, f) => add('far', -G.PAD, base + amp + 10, (g) => { const h = C.mix(C.hex(col), haze(f), 0.35); g.fillStyle = C.rgba(h); g.beginPath(); g.moveTo(-10, -G.PAD); for (let x = -10; x <= G.W + 10; x += 12) g.lineTo(x, base + Math.abs(Math.sin(x / (90 + seed * 7) + seed)) * amp + Math.sin(x / 31 + seed) * amp * 0.15); g.lineTo(G.W + 10, -G.PAD); g.fill();
      g.fillStyle = C.rgba(C.mix(h, [0, 0, 0], 0.18)); for (let x = (seed * 13) % 17; x < G.W; x += 11 + C.hash(x, seed) * 9) { const y = base + Math.abs(Math.sin(x / (90 + seed * 7) + seed)) * amp + Math.sin(x / 31 + seed) * amp * 0.15 - 2, r = 6 + C.hash(x, seed + 9) * 8; g.beginPath(); g.ellipse(x, y + r * 0.6, r * 0.75, r * 1.25, 0, 0, 7); g.fill(); } });
    ridge(fAlt('far', 2.2), 70, 3, P.hill[0], 3); ridge(fAlt('far', 0.8), 60, 9, P.hill[1], 1); ridge(fAlt('far', -0.4), 40, 15, P.hill[2], 0);
    if (P.sig === 'town') {
      for (let x = -10, i = 0; x < G.W; x += 34 + C.hash(i, 3) * 30, i++) { const w = 30 + C.hash(i, 5) * 34, top = fAlt('far', 9 + C.hash(i, 7) * 8), base = fAlt('far', 4); add('far', base - 300, top + 40, (g) => { const f = twFloorAt(top / d), wall = C.mix([236, 224, 204], haze(f), 0.45), roof = C.mix(C.hex(P.roof), haze(f), 0.4);
        g.fillStyle = C.rgba(wall); g.fillRect(x, base - 300, w, top - base + 300); g.fillStyle = C.rgba(C.mix(wall, [0, 0, 0], 0.15)); g.fillRect(x + w * 0.65, base - 300, w * 0.35, top - base + 300);
        g.fillStyle = C.rgba(roof); g.beginPath(); g.moveTo(x - 5, top); g.lineTo(x + w / 2, top + 22); g.lineTo(x + w + 5, top); g.fill();
        g.fillStyle = C.rgba(C.mix(haze(f), [255, 240, 200], 0.4), 0.8); for (let wy = top - 16; wy > top - 160; wy -= 18) for (let wx = x + 5; wx < x + w - 6; wx += 10) if (C.hash(wx, wy) < 0.5) g.fillRect(wx, wy, 4, 7); }); }
    } else if (P.sig === 'shrine') {
      const pk = fAlt('far', 18.5), base = fAlt('far', 5);
      add('far', base - 200, pk + 160, (g) => { const col = C.mix([90, 40, 70], haze(13), 0.35); g.fillStyle = C.rgba(col); g.beginPath(); g.moveTo(-10, base - 200); g.lineTo(-10, base + 40); g.quadraticCurveTo(160, pk - 80, 300, pk); g.quadraticCurveTo(440, pk - 80, 610, base + 40); g.lineTo(610, base - 200); g.fill();
        g.strokeStyle = C.rgba(C.mix(col, [255, 190, 150], 0.35)); g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 12; i++) { const t = i / 12, y = base + 60 + (pk - base - 70) * t, w = 200 * (1 - t) + 18; g.lineTo(300 + (i % 2 ? w : -w) * 0.55, y); } g.stroke();
        for (let i = 1; i < 12; i += 2) { const t = i / 12, y = base + 60 + (pk - base - 70) * t, x = 300 + (i % 2 ? 1 : -1) * (200 * (1 - t) + 18) * 0.55; g.fillStyle = '#c23030'; g.fillRect(x - 9, y, 2.5, 14); g.fillRect(x + 7, y, 2.5, 14); g.fillRect(x - 12, y + 13, 24, 3); }
        g.fillStyle = C.rgba(C.mix([40, 15, 35], haze(18), 0.25)); for (let i = 0; i < 4; i++) { const y = pk - 10 + i * 22, w = 46 - i * 8; g.fillRect(300 - w * 0.3, y, w * 0.6, 14); g.beginPath(); g.moveTo(300 - w / 2 - 8, y + 14); g.quadraticCurveTo(300, y + 24, 300 + w / 2 + 8, y + 14); g.lineTo(300, y + 22); g.fill(); }
        glowTw(g, 300, pk + 40, 120, 'rgba(255,190,140,A)', 0.25); });
      for (let i = 0; i < 26; i++) { const x = C.hash(i, 1) * G.W, a = fAlt('far', 6 + C.hash(i, 2) * 9); if (Math.abs(x - 300) < 110 + (a - fAlt('far', 6)) * 0.4) continue; add('far', a - 10, a + 60, (g) => { g.fillStyle = C.rgba(C.mix(C.hex(P.leaf[i % 4]), haze(twFloorAt(a / d)), 0.4)); for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(x + (j - 2) * 7, a + 26 + Math.sin(j * 2) * 8, 14, 0, 7); g.fill(); } }); }
    } else {
      for (let x = -10, i = 0; x < G.W; x += 26 + C.hash(i, 3) * 26, i++) { const w = 26 + C.hash(i, 5) * 36, top = fAlt('far', 9 + C.hash(i, 7) * 9), base = fAlt('far', 4), neon = ['#22e4ff', '#ff2e88', '#ffe14d'][i % 3]; add('far', base - 300, top + 60, (g) => { const f = twFloorAt(top / d);
        g.fillStyle = C.rgba(C.mix([26, 24, 70], haze(f), 0.25)); g.fillRect(x, base - 300, w, top - base + 300); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + w * 0.62, base - 300, w * 0.38, top - base + 300);
        for (let wy = top - 10; wy > top - 260; wy -= 11) for (let wx = x + 4; wx < x + w - 4; wx += 7) { const h = C.hash(wx * 3, wy); if (h < 0.42) { g.fillStyle = h < 0.06 ? neon : `rgba(255,${200 + h * 90 | 0},170,${0.35 + h})`; g.fillRect(wx, wy, 3, 5); } }
        if (C.hash(i, 9) < 0.4) { g.fillStyle = neon; g.fillRect(x + w / 2 - 1, top, 2, 26); glowTw(g, x + w / 2, top + 28, 10, 'rgba(255,60,80,A)', 0.9); } }); }
    }
    // cloud banks between floors 19 and 30
    for (let i = 0; i < 26; i++) { const f = 18.5 + C.hash(i, 21) * 11.5, a = fAlt('far', f), x = C.hash(i, 22) * G.W, w = 70 + C.hash(i, 23) * 110; add('far', a - 60, a + 90, (g) => cloudTw(g, x, a, w, C.mix([255, 255, 255], haze(f), 0.2), [150, 170, 210], 1)); }
    // the cloud sea below the sunset band, and distant peaks rising out of it
    const sea = fAlt('far', 30.2);
    add('far', fAlt('far', 26.5), sea + 50, (g) => { const lit = C.at(P.sky, 33), top = C.mix(lit, [255, 255, 255], 0.35), low = C.mix(lit, [60, 40, 90], 0.45); const gr = g.createLinearGradient(0, sea, 0, fAlt('far', 26.5)); gr.addColorStop(0, C.rgba(top)); gr.addColorStop(1, C.rgba(low, 0)); g.fillStyle = gr;
      g.beginPath(); g.moveTo(-10, fAlt('far', 26.5)); for (let x = -10; x <= G.W + 10; x += 8) g.lineTo(x, sea + Math.abs(Math.sin(x / 26)) * 14 + Math.sin(x / 9) * 3); g.lineTo(G.W + 10, fAlt('far', 26.5)); g.fill();
      g.strokeStyle = C.rgba([255, 240, 220], 0.45); g.lineWidth = 2; g.beginPath(); for (let x = -10; x <= G.W + 10; x += 8) g.lineTo(x, sea + Math.abs(Math.sin(x / 26)) * 14 + Math.sin(x / 9) * 3); g.stroke(); });
    for (const [x, h, w] of [[80, 4.2, 90], [210, 2.4, 70], [470, 5.2, 110], [570, 2.8, 60]]) { const top = fAlt('far', 30.2 + h); add('far', sea - 10, top + 10, (g) => { const f = twFloorAt(top / d), col = C.mix([70, 50, 100], haze(f), 0.35); g.fillStyle = C.rgba(col); g.beginPath(); g.moveTo(x - w, sea); g.lineTo(x - w * 0.15, top - 8); g.lineTo(x, top); g.lineTo(x + w * 0.2, top - 10); g.lineTo(x + w, sea); g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.moveTo(x - w * 0.15, top - 8); g.lineTo(x, top); g.lineTo(x + w * 0.2, top - 10); g.lineTo(x + w * 0.1, top - 22); g.lineTo(x - w * 0.05, top - 16); g.fill(); }); }
  }
  // ----- the tower itself and the scenery right beside it -----
  { const sx0 = 165, sx1 = 435, top = G.yF(TOWER_N);
    const mat = (f) => C.band(f, P.mat), trim = (f) => C.band(f, P.trim);
    // giant trees on both sides in the first band; their canopies open out around floors 8-12
    if (P.sig !== 'neon') for (const [x, w, lean] of [[38, 58, 0.02], [562, 64, -0.03], [118, 30, 0.05], [488, 34, -0.04]]) { const ta = G.yF(12.5); add('world', -G.PAD, ta + 40, (g) => { const tc = C.hex(P.trunk);
      g.fillStyle = C.rgba(tc); g.beginPath(); g.moveTo(x - w / 2 - 14, -G.PAD); g.lineTo(x - w / 2, 0); for (let a = 0; a <= ta; a += 300) g.lineTo(x - w / 2 + a * lean + Math.sin(a / 500) * 6, a); g.lineTo(x + w / 2 + ta * lean, ta); for (let a = ta; a >= 0; a -= 300) g.lineTo(x + w / 2 + a * lean + Math.sin(a / 500) * 6, a); g.lineTo(x + w / 2 + 14, -G.PAD); g.fill();
      g.fillStyle = C.rgba(C.mix(tc, [0, 0, 0], 0.3)); g.beginPath(); for (let a = 0; a <= ta; a += 300) g.lineTo(x + w * 0.15 + a * lean, a); for (let a = ta; a >= 0; a -= 300) g.lineTo(x + w / 2 + a * lean, a); g.fill();
      g.strokeStyle = C.rgba(C.mix(tc, [0, 0, 0], 0.45)); g.lineWidth = 2; for (let a = 40; a < ta; a += 37) { const ox = x + a * lean + (C.hash(a, x) - 0.5) * w * 0.6; g.beginPath(); g.moveTo(ox, a); g.quadraticCurveTo(ox + 3, a + 14, ox - 1, a + 26); g.stroke(); } }); }
    if (P.sig !== 'neon') for (let i = 0; i < 70; i++) { const f = 4 + Math.pow(C.hash(i, 31), 0.6) * 8.5, a = G.yF(f), side = i % 2, x = side ? 470 + C.hash(i, 32) * 140 : -10 + C.hash(i, 32) * 140, r = 30 + C.hash(i, 33) * 40 + (f - 4) * 4; add('world', a - r * 1.3, a + r * 1.3, (g) => { const lf = P.leaf; for (let j = 0; j < 6; j++) { const c = C.hex(lf[(i + j) % 4]); g.fillStyle = C.rgba(j < 2 ? C.mix(c, [0, 0, 0], 0.25) : c); g.beginPath(); g.ellipse(x + Math.cos(j * 2.1 + i) * r * 0.55, a + Math.sin(j * 1.7 + i) * r * 0.4 + (j - 2) * 3, r * (0.7 - j * 0.05), r * (0.55 - j * 0.04), 0, 0, 7); g.fill(); } g.fillStyle = 'rgba(255,255,240,.18)'; g.beginPath(); g.ellipse(x + 8, a + r * 0.3, r * 0.4, r * 0.18, 0, 0, 7); g.fill(); }); }
    // signature band beside the tower (floors 10-20): rooftops, a shrine path, or neon towers
    for (let i = 0; i < 16; i++) { const side = i % 2, f = 9.5 + (i >> 1) * 1.3 + C.hash(i, 41) * 0.8, a = G.yF(f), x = side ? 452 + C.hash(i, 42) * 120 : 18 + C.hash(i, 42) * 120 - 0, w = 70 + C.hash(i, 43) * 50;
      add('world', a - 900, a + 90, (g) => { const fl = f, hz = C.at(P.sky, fl);
        if (P.sig === 'town') { const wall = C.mix(C.mix(C.hex(['#e8cfa8', '#d9a48a', '#b9cfc0', '#d8c0d8'][i % 4]), hz, 0.3), [40, 30, 40], 0.18), roof = C.hex(P.roof), beam = C.rgba(C.mix(wall, [50, 30, 20], 0.55));
          g.fillStyle = C.rgba(wall); g.fillRect(x - w / 2, a - 900, w, 900); g.fillStyle = 'rgba(30,20,30,.22)'; g.fillRect(x + w * 0.18, a - 900, w * 0.32, 900);
          for (let wy = a - 4; wy > a - 900; wy -= 64) { g.fillStyle = beam; g.fillRect(x - w / 2 - 4, wy - 6, w + 8, 6); g.fillStyle = 'rgba(40,25,30,.6)'; g.fillRect(x - w / 2 + 10, wy - 46, 15, 24); g.fillRect(x + w / 2 - 25, wy - 46, 15, 24); if (C.hash(i, wy) < 0.4) { g.fillStyle = 'rgba(255,214,140,.75)'; g.fillRect(x - w / 2 + 12, wy - 44, 11, 20); } g.fillStyle = beam; g.fillRect(x - w / 2 + 8, wy - 24, 19, 3); g.fillRect(x + w / 2 - 27, wy - 24, 19, 3); }
          g.fillStyle = C.rgba(roof); g.beginPath(); g.moveTo(x - w / 2 - 12, a); g.lineTo(x, a + 46); g.lineTo(x + w / 2 + 12, a); g.fill(); g.fillStyle = C.rgba(C.mix(roof, [0, 0, 0], 0.3)); g.beginPath(); g.moveTo(x, a + 46); g.lineTo(x + w / 2 + 12, a); g.lineTo(x + w / 2 + 12, a - 6); g.lineTo(x, a + 38); g.fill();
          g.fillStyle = C.rgba(C.mix(roof, [0, 0, 0], 0.4)); g.fillRect(x + w * 0.2, a + 20, 10, 34); }
        else if (P.sig === 'shrine') { const st = C.mix([120, 100, 110], hz, 0.2);
          g.fillStyle = C.rgba(st); g.beginPath(); g.moveTo(x - w, a - 900); g.lineTo(x - w * 0.7, a); g.lineTo(x + w * 0.7, a); g.lineTo(x + w, a - 900); g.fill(); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; for (let y = a - 14; y > a - 900; y -= 14) { g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); g.stroke(); }
          if (i % 3 === 0) { g.fillStyle = '#c42a30'; g.fillRect(x - 30, a, 7, 78); g.fillRect(x + 23, a, 7, 78); g.fillRect(x - 38, a + 62, 76, 7); g.fillStyle = '#3a0a12'; g.beginPath(); g.moveTo(x - 46, a + 72); g.quadraticCurveTo(x, a + 80, x + 46, a + 72); g.lineTo(x + 46, a + 79); g.quadraticCurveTo(x, a + 88, x - 46, a + 79); g.fill(); }
          else { g.fillStyle = '#3a2a3a'; g.fillRect(x - 6, a, 12, 34); g.fillRect(x - 15, a + 32, 30, 16); g.fillStyle = C.rgba(C.hex(P.lamp), 0.9); g.fillRect(x - 8, a + 35, 16, 10); g.fillStyle = '#3a2a3a'; g.beginPath(); g.moveTo(x - 22, a + 48); g.lineTo(x, a + 62); g.lineTo(x + 22, a + 48); g.fill(); } }
        else { const neon = ['#22e4ff', '#ff2e88', '#ffe14d', '#b66bff'][i % 4];
          g.fillStyle = '#1b1c38'; g.fillRect(x - w / 2, a - 900, w, 900); g.fillStyle = '#121328'; g.fillRect(x + w * 0.1, a - 900, w * 0.4, 900);
          for (let wy = a - 12; wy > a - 880; wy -= 14) for (let wx = x - w / 2 + 6; wx < x + w / 2 - 6; wx += 10) { const h = C.hash(wx, wy); if (h < 0.4) { g.fillStyle = `rgba(255,${210 + h * 80 | 0},180,${0.25 + h})`; g.fillRect(wx, wy, 5, 7); } }
          g.fillStyle = 'rgba(8,8,20,.96)'; g.fillRect(x - 16, a - 220, 32, 150); g.save(); g.shadowColor = neon; g.shadowBlur = 16; g.strokeStyle = neon; g.lineWidth = 3; g.strokeRect(x - 16, a - 220, 32, 150); g.restore(); glowTw(g, x, a - 145, 70, C.rgba(C.hex(neon), 'A'), 0.3);
          g.fillStyle = neon; g.fillRect(x - w / 2, a, w, 3); } }); }
    // cloud layer you climb through (floors 21-29): puffs hugging the tower
    for (let i = 0; i < 40; i++) { const f = 20.5 + C.hash(i, 51) * 9, a = G.yF(f), side = i % 2, x = side ? 420 + C.hash(i, 52) * 200 : -20 + C.hash(i, 52) * 200, w = 60 + C.hash(i, 53) * 70; add('world', a - 70, a + 90, (g) => cloudTw(g, x, a, w, [255, 255, 255], C.at(P.sky, f + 2).map((v) => v * 0.8), 0.95)); }
    // the shaft: stone that changes with height, brick rows, windows, stairs zig-zagging up its face
    add('world', -G.PAD, top + 40, (g, a0, a1) => {
      const lo = Math.max(-G.PAD, a0), hi = Math.min(top + 40, a1), gr = g.createLinearGradient(0, lo, 0, hi);
      for (let a = lo; a <= hi + 1; a += 50) gr.addColorStop(C.clamp((a - lo) / (hi - lo || 1)), C.rgba(mat(twFloorAt(a))));
      g.fillStyle = gr; g.fillRect(sx0, lo, sx1 - sx0, hi - lo);
      const sh = g.createLinearGradient(sx0, 0, sx1, 0); sh.addColorStop(0, 'rgba(0,0,0,.34)'); sh.addColorStop(0.18, 'rgba(0,0,0,.06)'); sh.addColorStop(0.6, 'rgba(255,255,255,.05)'); sh.addColorStop(0.9, 'rgba(0,0,0,.14)'); sh.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = sh; g.fillRect(sx0, lo, sx1 - sx0, hi - lo);
      g.strokeStyle = 'rgba(0,0,0,.13)'; g.lineWidth = 1.5; const r0 = Math.floor(lo / 26) * 26;
      for (let a = r0; a < hi; a += 26) { g.beginPath(); g.moveTo(sx0, a); g.lineTo(sx1, a); g.stroke(); const off = (a / 26) % 2 ? 0 : 27; for (let x = sx0 + off; x < sx1; x += 54) { g.beginPath(); g.moveTo(x, a); g.lineTo(x, a + 26); g.stroke(); } }
      // sunset rim light and night cool-down
      for (let a = r0; a < hi; a += 26) { const f = twFloorAt(a), w3 = C.bw(f, 3), w4 = C.bw(f, 4); if (w3) { g.fillStyle = `rgba(255,150,90,${0.28 * w3})`; g.fillRect(sx1 - 34, a, 34, 26); } if (w4) { g.fillStyle = `rgba(20,20,60,${0.25 * w4})`; g.fillRect(sx0, a, sx1 - sx0, 26); } }
    }, { solo: 1 });
    for (let f = 0; f < TOWER_N; f++) { const a = G.yF(f), b = G.yF(f + 1), right = f % 2 === 0, xs = right ? 405 : 195, xe = right ? 195 : 405;
      add('world', a - 10, b + 10, (g) => { const fl = f + 0.5, tr = trim(fl), m = mat(fl);
        // windows between the stairs
        for (const wx of right ? [230, 370] : [230, 370]) { const wy = a + 120 + (wx === 230 ? 20 : -10) * (right ? 1 : -1); g.fillStyle = C.rgba(C.mix(m, [0, 0, 0], 0.55)); g.beginPath(); g.moveTo(wx - 14, wy); g.lineTo(wx - 14, wy + 34); g.arc(wx, wy + 34, 14, Math.PI, 0, true); g.lineTo(wx + 14, wy); g.fill();
          const lit = C.bw(fl, 4) + C.bw(fl, 3) * 0.6 + (P.sig === 'neon' ? 0.6 : 0); if (lit > 0.05) { g.fillStyle = C.rgba(C.hex(P.lamp), Math.min(0.9, lit)); g.fillRect(wx - 9, wy + 4, 18, 30); } g.fillStyle = C.rgba(tr); g.fillRect(wx - 17, wy - 4, 34, 5); }
        // the stair: a sloped band of steps from this landing to the next
        const n = 14; for (let s = 0; s < n; s++) { const t0 = s / n, x0 = xs + (xe - xs) * t0, y0 = a + 6 + (b - a - 6) * t0, dx = (xe - xs) / n, dy = (b - a - 6) / n;
          g.fillStyle = C.rgba(C.mix(tr, [0, 0, 0], 0.35)); g.fillRect(Math.min(x0, x0 + dx), y0 - 10, Math.abs(dx) + 1, dy + 10);
          g.fillStyle = C.rgba(C.mix(tr, [255, 255, 255], 0.18)); g.fillRect(Math.min(x0, x0 + dx), y0 + dy - 3, Math.abs(dx) + 1, 4); }
        g.strokeStyle = C.rgba(C.mix(tr, [0, 0, 0], 0.5)); g.lineWidth = 3; g.beginPath(); g.moveTo(xs, a + 40); g.lineTo(xe, b + 34); g.stroke();
        for (let s = 1; s < 7; s++) { const t = s / 7, x = xs + (xe - xs) * t, y = a + 6 + (b - a - 6) * t; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 34); g.stroke(); } }, { solo: 1 }); }
    // landings: a wide ledge with brackets underneath; boss landings get a gate
    for (let f = 0; f <= TOWER_N; f++) { const a = G.yF(f), boss = f && f % 10 === 0, wide = f === 0 ? 320 : 228;
      add('world', a - 70, a + (boss ? 290 : 20), (g) => { const fl = f, tr = trim(fl), m = C.mix(mat(fl), tr, 0.35);
        if (f === 0) { const gc = P.sig === 'neon' ? [34, 30, 70] : C.hex(P.hill[1]); g.fillStyle = C.rgba(gc); g.fillRect(-20, a - 70, G.W + 40, 70); g.fillStyle = C.rgba(C.mix(gc, [255, 255, 255], 0.2)); g.fillRect(-20, a - 8, G.W + 40, 8); }
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(G.CX, a - 30, wide * 0.95, 16, 0, 0, 7); g.fill();
        for (const bx of [-0.72, -0.36, 0.36, 0.72]) { const x = G.CX + bx * wide; g.fillStyle = C.rgba(C.mix(tr, [0, 0, 0], 0.4)); g.beginPath(); g.moveTo(x - 8, a - 22); g.lineTo(x + 8, a - 22); g.lineTo(x + (bx < 0 ? 26 : -26) * Math.sign(bx) * -1, a - 64); g.lineTo(x + (bx < 0 ? 18 : -18) * Math.sign(bx) * -1, a - 64); g.fill(); }
        g.fillStyle = C.rgba(C.mix(m, [0, 0, 0], 0.3)); g.fillRect(G.CX - wide, a - 22, wide * 2, 22);
        g.fillStyle = C.rgba(m); g.fillRect(G.CX - wide - 6, a - 4, wide * 2 + 12, 10);
        g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(G.CX - wide - 6, a + 4, wide * 2 + 12, 2);
        g.fillStyle = 'rgba(0,0,0,.18)'; for (let x = G.CX - wide + 20; x < G.CX + wide; x += 40) g.fillRect(x, a - 22, 2, 18);
        // night lamps at both ends
        const nl = C.bw(fl, 4) + (P.sig === 'neon' ? 0.7 : 0) + (P.sig === 'shrine' ? C.bw(fl, 3) * 0.7 : 0);
        if (nl > 0.05 && f) for (const x of [G.CX - wide + 12, G.CX + wide - 12]) { g.fillStyle = C.rgba(C.mix(tr, [0, 0, 0], 0.4)); g.fillRect(x - 2, a + 4, 4, 40); glowTw(g, x, a + 50, 40, C.rgba(C.hex(P.lamp), 'A'), 0.45 * Math.min(1, nl)); g.fillStyle = C.rgba(C.hex(P.lamp), Math.min(1, nl)); g.beginPath(); g.arc(x, a + 50, 6, 0, 7); g.fill(); }
        if (boss) { const gc = C.hex(P.flag), dk = C.mix(gc, [0, 0, 0], 0.5);
          for (const x of [G.CX - 205, G.CX + 205]) { g.fillStyle = C.rgba(gc); g.fillRect(x - 9, a + 4, 18, 250); g.fillStyle = C.rgba(dk); g.fillRect(x + 2, a + 4, 7, 250); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x - 13, a + 4, 26, 12); }
          g.fillStyle = C.rgba(gc); g.fillRect(G.CX - 232, a + 214, 464, 14);
          g.beginPath(); g.moveTo(G.CX - 262, a + 248); g.quadraticCurveTo(G.CX, a + 232, G.CX + 262, a + 248); g.lineTo(G.CX + 254, a + 264); g.quadraticCurveTo(G.CX, a + 250, G.CX - 254, a + 264); g.fill();
          g.fillStyle = C.rgba(dk); g.beginPath(); g.moveTo(G.CX - 270, a + 262); g.quadraticCurveTo(G.CX, a + 248, G.CX + 270, a + 262); g.lineTo(G.CX + 266, a + 272); g.quadraticCurveTo(G.CX, a + 258, G.CX - 266, a + 272); g.fill();
          g.fillStyle = C.rgba(C.mix(gc, [255, 255, 255], 0.15)); g.fillRect(G.CX - 24, a + 226, 48, 26); } }, { solo: f > 0 }); }
    // the summit: a crown roof and the top banner pole
    add('world', top - 10, top + 520, (g) => { const m = mat(50), tr = trim(50), rf = C.mix(C.hex(P.roof), [30, 20, 40], 0.3);
      for (let i = 0; i < 3; i++) { const y = top + 280 + i * 70, w = 250 - i * 70; g.fillStyle = C.rgba(m); g.fillRect(G.CX - w * 0.45, y - 50, w * 0.9, 50); g.fillStyle = C.rgba(rf); g.beginPath(); g.moveTo(G.CX - w - 20, y - 6); g.quadraticCurveTo(G.CX - w * 0.4, y + 10, G.CX - w * 0.2, y + 36); g.lineTo(G.CX + w * 0.2, y + 36); g.quadraticCurveTo(G.CX + w * 0.4, y + 10, G.CX + w + 20, y - 6); g.lineTo(G.CX + w * 0.6, y - 2); g.lineTo(G.CX - w * 0.6, y - 2); g.fill(); g.fillStyle = C.rgba(tr); g.fillRect(G.CX - w * 0.6, y - 4, w * 1.2, 4); }
      g.fillStyle = C.rgba(tr); g.fillRect(G.CX - 3, top + 490, 6, 30); glowTw(g, G.CX, top + 520, 60, 'rgba(255,225,120,A)', 0.6); }, { solo: 1 });
  }
  // ----- foreground: leaves in the first band, a cloud blanket around floors 22-27 -----
  { const d = L.fg.d;
    if (P.sig !== 'neon') for (let i = 0; i < 26; i++) { const f = 2 + C.hash(i, 61) * 9.5, a = G.yF(f) * d, side = i % 2, x = side ? 560 + C.hash(i, 62) * 70 : -30 + C.hash(i, 62) * 70, r = 40 + C.hash(i, 63) * 36; add('fg', a - r, a + r, (g) => { for (let j = 0; j < 5; j++) { g.fillStyle = C.rgba(C.mix(C.hex(P.leaf[(i + j) % 4]), [0, 0, 0], 0.35), 0.95); g.beginPath(); g.ellipse(x + Math.cos(j * 2.3) * r * 0.5, a + Math.sin(j * 1.9) * r * 0.4, r * 0.6, r * 0.45, j, 0, 7); g.fill(); } }); }
    for (let i = 0; i < 22; i++) { const f = 22 + C.hash(i, 71) * 5.5, a = G.yF(f) * d, x = C.hash(i, 72) < 0.5 ? -40 + C.hash(i, 73) * 120 : 520 + C.hash(i, 73) * 120, w = 90 + C.hash(i, 74) * 80; add('fg', a - 80, a + 100, (g) => cloudTw(g, x, a, w, [255, 255, 255], [190, 205, 235], 0.92)); }
  }
  for (const k2 in L) L[k2].objs.forEach((o) => { o.a0 -= 2; o.a1 += 2; });
  return { L, P };
}
function mulberryTw(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function glowTw(g, x, y, r, col, a = 1) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
function cloudTw(g, x, a, w, col, shade, al) {
  const C = TWC, puffs = 7;
  g.fillStyle = C.rgba(shade.map((v) => Math.round(v)), 0.55 * al); g.beginPath(); g.ellipse(x, a - w * 0.08, w, w * 0.22, 0, 0, 7); g.fill();
  for (let i = 0; i < puffs; i++) { const t = i / (puffs - 1) - 0.5, r = w * (0.32 - Math.abs(t) * 0.28) + 6; g.fillStyle = C.rgba(C.mix(col, shade.map((v) => Math.round(v)), 0.25), al); g.beginPath(); g.arc(x + t * w * 1.5, a + r * 0.35, r, 0, 7); g.fill(); }
  for (let i = 1; i < puffs - 1; i++) { const t = i / (puffs - 1) - 0.5, r = w * (0.26 - Math.abs(t) * 0.24) + 4; g.fillStyle = C.rgba(col, al); g.beginPath(); g.arc(x + t * w * 1.4, a + r * 0.6 + 6, r, 0, 7); g.fill(); }
}
// the sky gradient is painted straight into each sky chunk (no objects needed)
const TW_RES = { sky: 0.45, far: 0.75, world: 1, fg: 0.7 };
function twPaintChunk(lay, Pt, k, i, R0, side) { // side: the scenery only, for the strips beside the tower on wide screens
  const G = TWG, C = TWC, cv = document.createElement('canvas'), a0 = -G.PAD + i * G.CH, a1 = a0 + G.CH, R = R0 * TW_RES[lay];
  cv.width = Math.ceil(G.W * R); cv.height = Math.ceil(G.CH * R);
  const g = cv.getContext('2d'); { const rx = cv.width / G.W, ry = cv.height / G.CH; g.setTransform(rx, 0, 0, -ry, 0, a1 * ry); } // whole pixels, so no pale line where two pieces meet
  if (lay === 'sky') { const gr = g.createLinearGradient(0, a0, 0, a1), d = Pt.L.sky.d; for (let s = 0; s <= 12; s++) { const a = a0 + (G.CH * s) / 12; gr.addColorStop(s / 12, C.rgba(C.at(Pt.P.sky, twFloorAt(a / d)))); } g.fillStyle = gr; g.fillRect(0, a0, G.W, G.CH); }
  for (const o of Pt.L[lay].objs) if (o.a1 >= a0 && o.a0 <= a1 && !(side && o.solo)) { g.save(); o.draw(g, a0, a1); g.restore(); }
  cv.style.cssText = `position:absolute;left:0;bottom:${i * G.CH}px;width:${G.W}px;height:${G.CH + 0.8}px`;
  return cv;
}

// ---------- the page ----------
// the tower in 3D (js/tower3d.js), loaded the first time; without 3D the painted one above is used
let TW3; const twCan3 = () => !S.settings.flat3d && !/[?&]flat=1/.test(location.search) && !!window.City3D && 'WebGL2RenderingContext' in window;
async function twLoad3() {
  try {
    const js = (f) => new Promise((ok, no) => { const e = document.createElement('script'); e.src = `js/${f}.js?v=${APP_VERSION}`; e.onload = ok; e.onerror = no; document.head.append(e); });
    if (!window.KIT3D) await js('rooms3d'); if (!window.TOWER3D) await js('tower3d');
    const c = document.createElement('canvas'); c.className = 'tw-3d'; const v = TOWER3D(c); if (v) { v.cv = c; c.addEventListener('webglcontextlost', () => { TW3 = undefined; }); } TW3 = v || null;
  } catch (e) { console.error(e); TW3 = null; }
}
function pageTower(arg) {
  if (twCan3() && TW3 === undefined) { const at = location.hash; main().innerHTML = '<div class="tw2 tw-wait"><p>Opening the Tower…</p></div>'; twLoad3().then(() => { if (location.hash === at) pageTower(arg); }); return {}; }
  const t = towerS(), b = btS();
  const k = Math.max(1, Math.min(twTop(), (+arg | 0) || twTop()));
  const P = twPal(k), G = TWG, best = () => twBest(k), ok = b.decks.filter(deckOK);
  let deck = ok.find((d) => d.id === b.sel) || ok[0];
  const T3 = twCan3() ? TW3 : null, Pt = twPainter(k);
  // ----- shell -----
  document.body.classList.add('tw-on'); window.SCENE?.hold(true);
  main().innerHTML = `<div class="tw2 sig-${P.sig}" id="tw2"><div class="tw-col">
    <div class="tw-view"><div class="tw-lay" data-l="sky"></div><div class="tw-lay" data-l="far"></div><div class="tw-lay" data-l="world"><div class="tw-dom"></div></div><div class="tw-lay tw-fgl" data-l="fg"></div><canvas class="tw-dyn"></canvas><i class="tw-red"></i></div>
    <div class="tw-top"><a class="tw-back" href="#/battle" aria-label="Back to Battle">←</a><div class="tw-title"><b>${P.kanji}</b><span>${P.name.toUpperCase()}</span></div>
      <div class="tw-towers">${twTop() > 1 ? Array.from({ length: twTop() }, (_, i) => `<a class="tw-tk${i + 1 === k ? ' on' : ''}${i + 1 < twTop() ? ' done' : ''}" href="#/battle/tower/${i + 1}" aria-label="Tower ${i + 1}${i + 1 < twTop() ? ', cleared' : ''}" title="Tower ${i + 1}">${twPal(i + 1).kanji}</a>`).join('') : ''}</div>
      <button class="tw-tix" id="twTix" type="button"></button></div>
    <div class="tw-buffs" id="twBuffs"></div>
    <div class="tw-bot" id="twBot"></div><div class="tw-ov" id="twOv"></div></div></div>`;
  const root = $('#tw2'), view = $('.tw-view', root), dom = $('.tw-dom', root), dyn = $('.tw-dyn', root), dg = dyn.getContext('2d');
  const lays = Object.fromEntries($$('.tw-lay', root).map((e) => [e.dataset.l, { el: e, d: Pt.L[e.dataset.l].d, ch: new Map() }]));
  let WIDE = false, TILES = 0, laid = false, s = 1, Vw = 0, Vh = 0, R = 1, C = 0, alive = true, raf = 0, last = performance.now(), busy = false, tmr = [], dragC = null, idleT = 0, autoClimb = !!t.ac;
  if (T3) { root.classList.add('d3'); view.prepend(T3.cv); T3.show(k, P, xmasOn()); }
  const later = (fn, ms) => { const id = setTimeout(() => alive && fn(), ms); tmr.push(id); return id; };
  const sleepT = (ms) => new Promise((r) => later(r, ms));
  // ----- layout and camera -----
  // frame your landing and the floor above (with room for a boss card) between the top bar and the bottom panel
  const BAND = () => (WIDE ? [70, Vh - 26] : [70, Vh - 165]);
  const camFor = (m) => { const [t0, t1] = BAND(), lo = G.yF(m) - 20, hi = G.yF(Math.min(TOWER_N, m + 1)) + 300; return (lo + hi) / 2 - (Vh * 0.5 - (t0 + t1) / 2) / s; };
  const clampC = (c) => Math.max(Vh * 0.5 / s + (WIDE ? 104 : -30), Math.min(G.WH - Vh * 0.5 / s, c));
  let t3 = 0; const draw3 = (now) => { const ms = t3 ? now - t3 : 33; if (matchMedia('(pointer: coarse)').matches && ms < 30 && !camAnim && !dragC) return; t3 = now; if (document.hidden || document.querySelector('.ov, .fight3d')) return; T3.look({ s, w: Vw, h: Vh }); T3.draw(reduce() ? 0 : ms, C); };
  function layout() {
    const sn = $('#navSub'), top = Math.max($('.top')?.getBoundingClientRect().bottom || 60, sn && sn.offsetHeight ? sn.getBoundingClientRect().bottom : 0); root.style.top = `${Math.max(0, top)}px`;
    const col = $('.tw-col', root); Vh = root.clientHeight; WIDE = root.clientWidth >= 900; root.classList.toggle('wide', WIDE); Vw = WIDE ? root.clientWidth : Math.min(root.clientWidth, 640); col.style.width = `${Vw}px`;
    const s0 = s, tiles0 = TILES; if (WIDE) { s = Math.min(1.5, (Vh - 96) / (G.FH + 320)); TILES = Math.ceil((Vw / s - G.W) / 2 / G.W); } else { s = Math.min(Vw / 470, Vh / 700, (Vh - 235) / (G.FH + 320)); Vw = Math.min(Vw, Math.floor(G.W * s)); TILES = 0; col.style.width = `${Vw}px`; } // narrow screens: the column is only as wide as the painting, so nothing hangs past it
    R = Math.min(matchMedia('(pointer: coarse)').matches ? 1.25 : 1.6, Math.min(2, devicePixelRatio || 1) * s);
    if (laid && Math.abs(s0 - s) < 0.01 && TILES === tiles0) { dyn.style.width = `${Vw}px`; place(true); return; } laid = true;
    dyn.width = Math.round(Vw * Math.min(2, devicePixelRatio || 1)); dyn.height = Math.round(Vh * Math.min(2, devicePixelRatio || 1)); dyn.style.width = `${Vw}px`; dyn.style.height = `${Vh}px`;
    for (const L of Object.values(lays)) { L.el.style.height = `${G.WH * L.d + G.PAD * 2}px`; L.el.style.width = `${G.W}px`; L.ch.forEach((c) => c.remove()); L.ch.clear(); }
    dom.style.height = `${G.WH}px`; dom.style.bottom = `${G.PAD}px`; place(true);
  }
  function place(sync) {
    C = clampC(C);
    for (const [name, L] of Object.entries(lays)) {
      if (T3 && name !== 'world') continue; const Hd = G.WH * L.d + G.PAD * 2, ox = (Vw - G.W * s) / 2, oy = Vh * 0.5 - (Hd - G.PAD - C * L.d) * s;
      L.el.style.transform = `translate(${ox}px, ${oy}px) scale(${s})`;
      if (T3) continue; // paint chunks near the camera; drop far ones
      const lo = C * L.d - Vh * 0.6 / s - 200, hi = C * L.d + Vh * 0.6 / s + 200, i0 = Math.max(0, Math.floor((lo + G.PAD) / G.CH)), i1 = Math.floor((hi + G.PAD) / G.CH);
      for (const [i, c] of L.ch) if (i < i0 - 1 || i > i1 + 1) { c.remove(); L.ch.delete(i); }
      for (let i = i0; i <= i1; i++) if (!L.ch.has(i)) { if (sync || name === 'sky') addChunk(name, i); else queue.add(`${name}:${i}`); }
      for (const i of [i0 - 1, i1 + 1]) if (i >= 0 && !L.ch.has(i)) queue.add(`${name}:${i}`);
    }
    const f = twFloorAt(C); root.classList.toggle('night', f > 40.5); root.dataset.band = Math.max(0, Math.min(4, Math.floor((f + 0.5) / 10)));
  }
  const queue = new Set();
  function addChunk(name, i) { const L = lays[name]; if (L.ch.has(i)) return; let cv = twPaintChunk(name, Pt, k, i, R);
    if (TILES > 0) { // the scenery carries on to both sides, mirrored so the edges meet
      const one = twPaintChunk(name, Pt, k, i, R, true), box = document.createElement('div'); box.style.cssText = cv.style.cssText; cv.style.bottom = 0; box.append(cv);
      for (let q = -TILES; q <= TILES; q++) if (q) { const c = q === 1 ? one : document.createElement('canvas'); if (c !== one) { c.width = one.width; c.height = one.height; c.getContext('2d').drawImage(one, 0, 0); } c.style.cssText = `position:absolute;left:${q * G.W - Math.sign(q) * 0.6}px;bottom:0;width:${G.W}px;height:${G.CH + 0.8}px${q % 2 ? ';transform:scaleX(-1)' : ''}`; box.append(c); } cv = box;
    }
    L.ch.set(i, cv); L.el.insertBefore(cv, L.el.firstChild); }
  let camAnim = null;
  const camTo = (c, ms = 900) => new Promise((res) => { const from = C, to = clampC(c), t0 = performance.now(); camAnim = { from, to, t0, ms, res }; if (ms <= 0) { C = to; camAnim = null; place(); res(); } });
  // ----- dynamic layer: particles by band -----
  const parts = []; let star = null;
  function tick(now) {
    if (!alive) return; raf = requestAnimationFrame(tick);
    const dt = Math.min(50, now - last) / 16.67; last = now;
    if (camAnim) { const q = Math.min(1, (now - camAnim.t0) / camAnim.ms), e = q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2; C = camAnim.from + (camAnim.to - camAnim.from) * e; place(); if (q >= 1) { const r = camAnim.res; camAnim = null; r(); } }
    if (T3) draw3(now);
    if (queue.size) { // the piece nearest to the middle of the screen first, the tower itself before what is behind it
      let key, w = 1e9; for (const q of queue) { const [n, i] = q.split(':'), far = Math.abs(-G.PAD + (+i + 0.5) * G.CH - C * lays[n].d); if (far > G.CH * 2.4) { queue.delete(q); continue; } const v = far + (n === 'world' ? 0 : 500); if (v < w) { w = v; key = q; } }
      if (key) { queue.delete(key); const [n, i] = key.split(':'); addChunk(n, +i); } }
    if (dragC == null && !busy && idleT && now > idleT) { idleT = 0; camTo(camFor(Math.min(best(), TOWER_N)), 700); }
    const D = Math.min(2, devicePixelRatio || 1); dg.setTransform(D, 0, 0, D, 0, 0); dg.clearRect(0, 0, Vw, Vh);
    if (reduce()) return;
    const f = twFloorAt(C), bd = (x) => TWC.bw(f, x);
    const spawn = (o) => parts.length < 70 && parts.push(o);
    if (bd(0) > 0.3 && Math.random() < 0.12 * dt) spawn({ k: 'leaf', x: Math.random() * Vw, y: -10, vx: 0.4 + Math.random(), vy: 0.8 + Math.random() * 0.8, r: Math.random() * 6, s: 3 + Math.random() * 4, c: P.sig === 'shrine' ? '#ffc0d8' : P.leaf[Math.random() * 4 | 0] });
    if (bd(1) > 0.3 && Math.random() < 0.01 * dt) { const y = 40 + Math.random() * Vh * 0.4; for (let j = 0; j < 3; j++) spawn({ k: 'bird', x: -20 - j * 18, y: y + j * 9, vx: 1.6, vy: 0, r: Math.random() * 6, s: 5 }); }
    if (bd(2) > 0.3 && Math.random() < 0.05 * dt) spawn({ k: 'wisp', x: -160, y: Math.random() * Vh, vx: 0.6 + Math.random() * 0.8, vy: 0, r: 0, s: 70 + Math.random() * 90 });
    if (bd(3) > 0.3 && Math.random() < 0.15 * dt) spawn({ k: 'mote', x: Math.random() * Vw, y: Vh + 5, vx: (Math.random() - 0.5) * 0.4, vy: -(0.3 + Math.random() * 0.6), r: Math.random() * 6, s: 1.5 + Math.random() * 2 });
    if ((bd(4) > 0.3 || P.sig === 'neon') && Math.random() < 0.1 * dt) spawn({ k: 'fly', x: Math.random() * Vw, y: Math.random() * Vh, vx: 0, vy: 0, r: Math.random() * 6, s: 1.5 + Math.random() * 1.5, life: 1 });
    if (bd(4) > 0.5 && !star && Math.random() < 0.004 * dt) star = { x: Vw * (0.3 + Math.random() * 0.7), y: Math.random() * Vh * 0.35, t: 0 };
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.r += 0.04 * dt;
      if (p.k === 'leaf') { p.x += Math.sin(p.y / 30) * 0.5; dg.save(); dg.translate(p.x, p.y); dg.rotate(p.r); dg.fillStyle = p.c; dg.beginPath(); dg.ellipse(0, 0, p.s, p.s * 0.5, 0, 0, 7); dg.fill(); dg.restore(); }
      else if (p.k === 'bird') { const w = Math.sin(p.r * 6) * 4; dg.strokeStyle = 'rgba(30,30,50,.7)'; dg.lineWidth = 1.6; dg.beginPath(); dg.moveTo(p.x - p.s, p.y - w); dg.quadraticCurveTo(p.x - 2, p.y - 3, p.x, p.y); dg.quadraticCurveTo(p.x + 2, p.y - 3, p.x + p.s, p.y - w); dg.stroke(); }
      else if (p.k === 'wisp') { const gr = dg.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s); gr.addColorStop(0, 'rgba(255,255,255,.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); dg.fillStyle = gr; dg.beginPath(); dg.ellipse(p.x, p.y, p.s * 1.6, p.s * 0.5, 0, 0, 7); dg.fill(); }
      else if (p.k === 'mote') { dg.fillStyle = `rgba(255,${190 + Math.sin(p.r) * 50 | 0},120,${0.5 + Math.sin(p.r * 2) * 0.3})`; dg.fillRect(p.x, p.y, p.s, p.s); }
      else if (p.k === 'fly') { p.life -= 0.006 * dt; const a = Math.max(0, Math.sin(p.life * Math.PI)); dg.fillStyle = P.sig === 'neon' ? `rgba(34,228,255,${a * 0.7})` : `rgba(255,240,180,${a * 0.8})`; dg.beginPath(); dg.arc(p.x, p.y, p.s, 0, 7); dg.fill(); if (p.life <= 0) p.y = 1e9; }
      if (p.x > Vw + 200 || p.y > Vh + 20 || p.y < -30) parts.splice(i, 1); }
    if (star) { star.t += dt; const q = star.t / 40, x = star.x - q * 220, y = star.y + q * 110, gr = dg.createLinearGradient(x, y, x + 60, y - 30); gr.addColorStop(0, `rgba(255,255,255,${1 - q})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); dg.strokeStyle = gr; dg.lineWidth = 2; dg.beginPath(); dg.moveTo(x, y); dg.lineTo(x + 60, y - 30); dg.stroke(); if (q >= 1) star = null; }
  }
  // ----- floor plaques and boss flags (DOM so they can show cleared / current) -----
  function drawDom() {
    dom.innerHTML = Array.from({ length: TOWER_N + 1 }, (_, f) => { if (!f) return ''; const y = G.yF(f), boss = f % 10 === 0, done = f <= best();
      return `<div class="tw-plq${boss ? ' boss' : ''}${done ? ' done' : ''}${f === best() + 1 ? ' next' : ''}" style="bottom:${y - 40}px">${done ? '✓ ' : ''}${f}</div>${boss ? `<div class="tw-flag${done ? ' done' : ''}" style="bottom:${y + 4}px"><i></i><b>${f === TOWER_N ? '頂' : '王'}</b></div>` : ''}`; }).join('')
      + `<div class="tw-fb" id="twFB"></div>`;
  }
  // ----- tokens -----
  const TX = [180, 240, 300, 360, 420], TY = [6, 1, -2, 1, 6];
  const tokHTML = (u, side, i, x, y) => `<div class="bt-u tw-tok${side ? ' foe' : ''}" data-s="${side}" data-i="${i}" style="left:${x - 34}px;bottom:${y}px;--tc:${TIER_HEX[u.c.t]};--hp:${Math.max(0, u.hp) / u.max}"><div class="bt-cd"><div class="tw-face" style="background-image:url('${esc(u.c.img)}')"></div></div><i class="tw-ring"></i><span class="bt-st"></span>${u.lv > 1 ? `<b class="tw-lv">${'★'.repeat(Math.min(5, u.lv))}</b>` : ''}</div>`;
  const bossHTML = (u, x, y) => `<div class="bt-u tw-boss" data-s="1" data-i="0" style="left:${x - 64}px;bottom:${y}px;--tc:${TIER_HEX[u.c.t]};--hp:${Math.max(0, u.hp) / u.max}"><div class="bt-cd">${cardHTML(u.c, { tag: 'div', fin: u.f, lv: u.lv })}</div><i class="tw-bhp"><b></b></i><span class="bt-st"></span></div>`;
  // the fight box covers your landing (m) and the next one (m+1); rel(alt) is its local height
  let fb = null, m = 0, A = [], B = [], fl = null;
  const rel = (alt) => alt - (G.yF(m) - 80);
  const posOf = (side, i) => { const boss = fl?.boss && side === 1; if (boss && i === 0) return [G.CX, rel(G.yF(m + 1)) + 92]; const xs = boss ? [0, 130, 196, 404, 470] : TX; return [xs[i], rel(G.yF(side ? m + 1 : m)) + 2 + TY[i] + (boss ? -2 : 0)]; };
  function fieldHTML() {
    const top = m + 1 <= TOWER_N;
    return `<div class="bt-field tw-field" style="height:${G.FH + 420}px">${A.map((u, i) => tokHTML(u, 0, i, ...posOf(0, i))).join('')}${top ? B.map((u, i) => (fl.boss && i === 0 ? bossHTML(u, ...posOf(1, 0)) : tokHTML(u, 1, i, ...posOf(1, i)))).join('') : ''}</div>`;
  }
  function team() {
    deck = ok.find((d) => d.id === b.sel) || ok[0];
    A = deck ? deck.cards.map((x) => { const c = BY_ID.get(x.id), u = mine(c, x.f); u.lv = lvlOf(own(c)); twBuffs(k).forEach((q) => TW_BUFFS[q]?.f(u)); return u; }) : [];
    fl = m + 1 <= TOWER_N ? towerFloor(m + 1, k) : null;
    B = fl ? fl.cards.map((x) => { const u = fighter(x.c, x.f, x.lv, fl.boost); u.hp = u.max = Math.round(u.max * 0.85); return u; }) : [];
  }
  function setField() { fb = $('#twFB'); fb.style.bottom = `${G.yF(m) - 80}px`; fb.style.height = `${G.FH + 420}px`; fb.innerHTML = fieldHTML(); }
  const tokEl = (side, i) => $(`.bt-u[data-s="${side}"][data-i="${i}"]`, fb);
  // ----- HUD -----
  function hudTop() {
    const el = $('#twTix'), dev = isDev(), n = dev ? 0 : tixNow(), left = tixLeftMs();
    el.innerHTML = `<span>🎟</span><b>${dev ? '∞' : n}</b><small>${dev ? 'dev' : n >= TW_TIX_MAX ? 'full' : `+1 ${hms(left)}`}</small>${dev ? '' : '<i>+</i>'}`;
    const bf = twBuffs(k); $('#twBuffs').innerHTML = bf.map((q) => `<span title="${esc(TW_BUFFS[q].name)}: ${esc(TW_BUFFS[q].desc)}">${TW_BUFFS[q].icon}</span>`).join('');
  }
  function hudIdle() {
    if (busy) return; const bot = $('#twBot'), n = best() + 1, dev = isDev(), have = dev || tixNow() > 0;
    if (!deck) { bot.innerHTML = `<div class="tw-card"><b>Make a deck first</b><p class="muted small">Pick 5 of your cards on the Battle page.</p><a class="btn neon" href="#/battle/deck/new">+ New deck</a></div>`; return; }
    if (n > TOWER_N) {
      const nx = k + 1; bot.innerHTML = `<div class="tw-card done"><b>${P.name} conquered!</b><p class="muted small">All ${TOWER_N} floors cleared.${twBuffs(k).length ? ' Its buffs stay here.' : ''}</p><a class="btn neon" href="#/battle/tower/${nx}">Climb Tower ${nx} →</a></div>`; return;
    }
    const pw = Math.round(deckPower(deck) * twBuffMult(k)), ep = towerPow(n, k), odds = pw >= ep * 1.1 ? ['You’re stronger', 'g'] : pw >= ep * 0.95 ? ['An even fight', 'e'] : pw >= ep * 0.8 ? ['Tough', 't'] : ['Very tough', 'v'];
    bot.innerHTML = `<div class="tw-card${fl?.boss ? ' boss' : ''}"><div class="tw-fl"><b>${fl?.boss ? '👑 ' : ''}Floor ${n}</b><span>${fl?.boss ? esc(fl.name) : `+${fmt(fl.reward)} 欠片`}</span></div>
      <div class="tw-vs"><span>You <b>${fmt(pw)}</b></span><i class="o-${odds[1]}">${odds[0]}</i><span><b>${fmt(ep)}</b> Them</span></div>
      <div class="tw-acts">${ok.length > 1 ? `<select class="select" id="twDeck" aria-label="Deck">${ok.map((d) => `<option value="${d.id}"${d === deck ? ' selected' : ''}>${esc(d.name)}</option>`).join('')}</select>` : `<span class="muted small tw-dn">${esc(deck.name)}</span>`}
        <button class="chip" id="twAC" aria-pressed="${autoClimb}" title="Keep climbing on its own until a loss">Auto-climb</button>
        <button class="btn neon tw-go" id="twGo"${have ? '' : ' disabled'}>${have ? `Fight${fl?.boss ? ' boss' : ''}` : `🎟 in ${hms(tixLeftMs())}`}</button></div>
      ${fl?.boss ? `<p class="muted small tw-note">Boss clear: +${fmt(fl.reward)} 欠片, +2 🎟 and a tower buff.</p>` : ''}</div>`;
    $('#twDeck')?.addEventListener('change', (e) => { b.sel = e.target.value; persist(); team(); setField(); hudIdle(); });
    $('#twAC').onclick = (e) => { autoClimb = !autoClimb; t.ac = autoClimb; persist(); e.currentTarget.setAttribute('aria-pressed', autoClimb); };
    $('#twGo').onclick = () => fight();
  }
  function hudFight() {
    $('#twBot').innerHTML = `<div class="tw-card fight"><div class="tw-fl"><b>${fl.boss ? '👑 ' : ''}Floor ${m + 1}</b><span id="btRound">Round 1</span></div><p class="bt-log tw-log" id="btLog">Get ready…</p><div class="bt-acts" id="btActs"></div>
      <div class="row bt-ctl"><button class="chip" id="btAuto" aria-pressed="true">Auto</button><button class="chip" id="btSpd">${Math.max(2, S.btlSpeed || 1)}×</button><button class="chip" id="btSkip">Skip ⏭</button><button class="chip" id="twAC2" aria-pressed="${autoClimb}">Auto-climb</button></div></div>`;
    $('#twAC2').onclick = (e) => { autoClimb = !autoClimb; t.ac = autoClimb; persist(); e.currentTarget.setAttribute('aria-pressed', autoClimb); };
  }
  // tickets: tap to see the timer and buy more
  $('#twTix').onclick = () => {
    if (isDev()) return toast('Dev account: unlimited tickets');
    const nb = twBuyN(), price = TW_TIX_BUY[nb], ov = $('#twOv');
    ov.innerHTML = `<div class="tw-modal"><b class="tw-mh">🎟 Tickets</b><p>A loss uses a ticket, a win doesn’t. You hold up to ${TW_TIX_MAX} and get 1 back every 3 hours${tixNow() < TW_TIX_MAX ? ` (next in ${hms(tixLeftMs())})` : ''}. Each boss clear gives +2.</p>
      ${nb < TW_TIX_BUY.length ? `<button class="btn neon" id="twBuy"${S.shards >= price ? '' : ' disabled'}>Buy 1 for ${fmt(price)} 欠片</button><p class="muted small">${TW_TIX_BUY.length - nb} left to buy today. The price goes up with each one.</p>` : '<p class="muted small">You’ve bought today’s 3 extra tickets.</p>'}
      <button class="btn sm" id="twX">Close</button></div>`;
    ov.classList.add('on'); $('#twX').onclick = () => ov.classList.remove('on');
    $('#twBuy')?.addEventListener('click', () => { if (S.shards < price || twBuyN() !== nb) return; S.shards -= price; tickShards(); t.buy = { k: dayKey(), n: nb + 1 }; t.tix = tixNow() + 1; persist(); sfx.setDone(); toast(`+1 🎟 ticket`); ov.classList.remove('on'); hudTop(); hudIdle(); });
  };
  // drag or scroll to look around the tower; it drifts back to your floor
  view.addEventListener('pointerdown', (e) => { if (busy || e.target.closest('button, a, select')) return; dragC = { y: e.clientY, c: C }; view.setPointerCapture(e.pointerId); });
  view.addEventListener('pointermove', (e) => { if (!dragC) return; camAnim = null; C = dragC.c + (e.clientY - dragC.y) / s; place(); });
  const endDrag = () => { if (!dragC) return; dragC = null; idleT = performance.now() + 2500; };
  view.addEventListener('pointerup', endDrag); view.addEventListener('pointercancel', endDrag);
  view.addEventListener('wheel', (e) => { if (busy) return; e.preventDefault(); camAnim = null; C -= e.deltaY / s * 0.8; place(); idleT = performance.now() + 2500; }, { passive: false });
  // ----- audio -----
  const CA = CINE.audio, snd = () => !!S.settings.sound;
  const audioOn = () => { if (!snd()) return; CA.config({ on: true, volume: S.settings.volume ?? 0.8 }); CA.init(); };
  // ----- the fight -----
  const V = {
    html: () => fieldHTML(),
    dash(u, tg, kind, sp) {
      const e = tokEl(u.side, u.i); if (!e || !tg || kind === 'guard') return;
      const [x1, y1] = posOf(u.side, u.i), [x2, y2] = posOf(tg.side, tg.i), dx = (x2 - x1) * 0.62, dy = -(y2 - y1) * 0.62, ms = 380 / sp;
      e.animate([{ translate: '0 0' }, { translate: `${dx * 0.15}px ${-dy * 0.1 + 10}px`, offset: 0.25 }, { translate: `${dx}px ${dy}px`, offset: 0.55 }, { translate: '0 0' }], { duration: ms, easing: 'cubic-bezier(.3,.7,.3,1)' });
      later(() => { const te = tokEl(tg.side, tg.i); te?.animate([{ translate: '0 0' }, { translate: `${Math.sign(dx) * 7}px ${Math.sign(dy) * 9}px` }, { translate: '0 0' }], { duration: 220 / sp }); }, ms * 0.5);
    },
    hit(tg, dmg, crit) { if (!snd()) return; if (tg.hp <= 0) CA.impact(); else CA.hit(crit ? 0.6 : 0.32); if (crit) view.animate([{ translate: '0 0' }, { translate: '4px -3px' }, { translate: '-3px 2px' }, { translate: '0 0' }], { duration: 180 }); },
    cut(u, sp) { const d = document.createElement('div'); d.className = `tw-cut ${u.side ? 'theirs' : 'mine'}`; d.style.setProperty('--tc', TIER_HEX[u.c.t]); d.style.setProperty('--dur', `${0.95 / sp}s`);
      d.innerHTML = `<div class="bc-art" style="background-image:url('${esc(u.c.img)}')"></div><div class="bc-txt"><b>${u.sk.icon} ${esc(u.mv)}</b><small>${esc(u.c.name)}</small></div>`; root.append(d); later(() => d.remove(), 1000 / sp); if (snd()) CA.place(); },
    end: (win, why) => afterFight(win, why),
  };
  let spent = false;
  async function fight() {
    if (busy || !deck || best() >= TOWER_N) return;
    if (!isDev()) { if (tixNow() < 1) return toast('No tickets left. One comes back every 3 hours.', true); if (t.tix >= TW_TIX_MAX) t.tixT = Date.now(); t.tix--; spent = true; persist(); } else spent = false;
    busy = true; idleT = 0; audioOn(); team(); await camTo(camFor(m), 400); setField(); hudTop(); hudFight();
    if (fl.boss) await bossIntro();
    if (!alive) return;
    arcCleanup = null;
    btRun({ A, B, auto: true, tower: true, minSpeed: 2, dmg: 1.8, view: V, box: fb, nameA: deck.name, nameB: fl.name, title: `Floor ${m + 1}`, noStage: true,
      decide: async (cur, api) => (cur.side === 0 && !api.auto() ? api.ask(cur) : (await api.pause(250), api.think(cur, cur.side ? fl.smart : 2))),
      end: (win) => {
        const n = m + 1, first = win && n > best(); res = { first, boss: fl.boss, pay: 0 };
        if (win && spent) t.tix = Math.min(99, t.tix + 1);
        if (first) { twSetBest(k, n); S.shards += fl.reward; res.pay = fl.reward; tickShards(); if (fl.boss && !isDev()) t.tix = Math.min(99, t.tix + 2); }
        persist(); checkAch(); if (signedIn()) syncUp(); return '';
      } });
    const bc = arcCleanup; arcCleanup = () => { bc?.(); cleanup(); };
  }
  let res = null;
  async function bossIntro() {
    root.classList.add('boss'); const ov = $('#twOv');
    ov.innerHTML = `<div class="tw-slam"><small>FLOOR ${m + 1}</small><b>BOSS</b><span>${esc(fl.name)}</span></div>`; ov.classList.add('on', 'clear');
    if (snd()) { CA.arena(P.arena); CA.music('full'); sfx.music({ on: false }); later(() => CA.impact(), 120); }
    view.animate([{ translate: '0 0' }, { translate: '0 10px' }, { translate: '0 -6px' }, { translate: '0 0' }], { duration: 380, delay: 140 });
    const be = tokEl(1, 0); be?.animate([{ translate: '0 -420px', opacity: 0 }, { translate: '0 0', opacity: 1, offset: 0.7 }, { translate: '0 -14px' }, { translate: '0 0' }], { duration: 700, easing: 'cubic-bezier(.5,0,.6,1)' });
    await sleepT(reduce() ? 300 : 1500); ov.classList.remove('on', 'clear'); ov.innerHTML = '';
  }
  async function afterFight(win, why) {
    if (!alive) return;
    const r = res || {}; res = null; const wasBoss = fl.boss;
    if (fl.boss) { if (snd()) { CA.stop(1.2); later(() => musicSync(), 1300); } root.classList.remove('boss'); }
    if (!win) {
      if (snd()) CA.impact(); else sfx.done();
      const ov = $('#twOv'); ov.innerHTML = `<div class="tw-res l"><b>DEFEAT</b><small>${esc(why)}</small>${spent ? '<span>−1 🎟</span>' : ''}</div>`; ov.classList.add('on', 'clear');
      A.forEach((u, i) => tokEl(0, i)?.animate([{ translate: '0 0' }, { translate: '0 18px', opacity: 0.4 }], { duration: 500, fill: 'forwards' }));
      await sleepT(1700); ov.classList.remove('on', 'clear'); ov.innerHTML = '';
      busy = false; autoClimb = false; t.ac = false; persist(); team(); setField(); hudTop(); hudIdle(); return;
    }
    if (fl.boss && snd()) CA.fanfare(); else sfx.setDone();
    if (r.pay) floatText(`+${fmt(r.pay)} 欠片`, 'pay');
    if (fl.boss && r.first && !isDev()) later(() => floatText('+2 🎟', 'tix'), 500);
    await sleepT(500); await climb();
    if (r.first && wasBoss && m < TOWER_N && twBuffs(k).length < 4) await pickBuff(m);
    busy = false; team(); setField(); hudTop(); hudIdle(); drawDomState();
    if (m >= TOWER_N) { summit(); return; }
    if (autoClimb && (isDev() || tixNow() > 0)) later(() => fight(), 700);
  }
  function floatText(txt, cls) { const d = document.createElement('div'); d.className = `tw-float ${cls}`; d.textContent = txt; root.append(d); later(() => d.remove(), 1600); }
  function drawDomState() { $$('.tw-plq', dom).forEach((e, i) => { const f = i + 1; e.classList.toggle('done', f <= best()); e.classList.toggle('next', f === best() + 1); e.textContent = `${f <= best() ? '✓ ' : ''}${f}`; }); $$('.tw-flag', dom).forEach((e, i) => e.classList.toggle('done', (i + 1) * 10 <= best())); }
  // climbing: your tokens hop up the stairs while the camera pans, then the next team drops in
  async function climb() {
    const from = m; m = Math.min(TOWER_N, m + 1); team(); setField();
    const right = from % 2 === 0, sx = right ? 405 : 195, ex = right ? 195 : 405, H = G.FH, quick = reduce();
    if (snd()) later(() => CA.place(), 150);
    camTo(camFor(m), quick ? 0 : 1100);
    A.forEach((u, i) => { const e = tokEl(0, i); if (!e) return; const [x, y] = posOf(0, i), ky = (dy) => `${-dy}px`;
      const fx = TX[i] - x, path = [[fx, -H], [sx - x, -H + 4], [(sx + ex) / 2 - x, -H / 2 + 10], [ex - x, 4], [0, 0]];
      e.animate(path.flatMap(([px, py], j) => (j ? [{ translate: `${(path[j - 1][0] + px) / 2}px ${ky((path[j - 1][1] + py) / 2 + 26)}`, offset: (j - 0.5) / (path.length - 1) }, { translate: `${px}px ${ky(py)}`, offset: j / (path.length - 1) }] : [{ translate: `${px}px ${ky(py)}`, offset: 0 }])),
        { duration: quick ? 1 : 1050, delay: quick ? 0 : i * 70, easing: 'linear', fill: 'backwards' }); });
    if (m < TOWER_N) B.forEach((u, i) => tokEl(1, i)?.animate([{ translate: '0 -520px', opacity: 0 }, { translate: '0 0', opacity: 1, offset: 0.75 }, { translate: '0 -10px', offset: 0.88 }, { translate: '0 0' }], { duration: quick ? 1 : 650, delay: quick ? 0 : 900 + i * 60, easing: 'cubic-bezier(.5,0,.7,1)', fill: 'backwards' }));
    await sleepT(quick ? 50 : 1650);
  }
  function pickBuff(n) {
    return new Promise((done) => {
      const opts = twBuffOffer(k, n), ov = $('#twOv'); let left = 3, iv = 0;
      const take = (q) => { clearInterval(iv); (t.buffs[k] ||= []).push(q); persist(); sfx.setDone(); toast(`${TW_BUFFS[q].icon} ${TW_BUFFS[q].name} for the rest of ${P.name}`); ov.classList.remove('on'); ov.innerHTML = ''; hudTop(); done(); };
      ov.innerHTML = `<div class="tw-modal tw-pick"><b class="tw-mh">Pick a tower buff</b><p class="muted small">It lasts for the rest of ${P.name}.</p><div class="tw-bopts">${opts.map((q) => `<button class="tw-bo" data-b="${q}"><span>${TW_BUFFS[q].icon}</span><b>${TW_BUFFS[q].name}</b><small>${TW_BUFFS[q].desc}</small></button>`).join('')}</div><p class="muted small" id="twAP">${autoClimb ? 'Auto-climb picks in 3…' : ''}</p></div>`;
      ov.classList.add('on'); $$('[data-b]', ov).forEach((e) => (e.onclick = () => take(e.dataset.b)));
      if (autoClimb) iv = setInterval(() => { if (!alive) return clearInterval(iv); left--; const ap = $('#twAP'); if (ap) ap.textContent = `Auto-climb picks in ${left}…`; if (left <= 0) take(TW_BUFF_PRIO.find((q) => opts.includes(q))); }, 1000);
    });
  }
  function summit() { hudIdle(); const ov = $('#twOv'); ov.innerHTML = `<div class="tw-res w"><b>${P.kanji} CONQUERED</b><small>${P.name} · all ${TOWER_N} floors</small><a class="btn neon" href="#/battle/tower/${k + 1}">Tower ${k + 1} →</a></div>`; ov.classList.add('on', 'clear'); if (snd()) CA.fanfare(); later(() => { ov.classList.remove('on', 'clear'); ov.innerHTML = ''; }, 3200); }
  // ----- lifecycle -----
  const onResize = () => { layout(); };
  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => alive && laid && layout()) : null; ro?.observe($('.top')); if ($('#navSub')) ro?.observe($('#navSub'));
  let hudIv = 0;
  function cleanup() { if (!alive) return; alive = false; cancelAnimationFrame(raf); tmr.forEach(clearTimeout); clearInterval(hudIv); removeEventListener('resize', onResize); ro?.disconnect(); document.body.classList.remove('tw-on'); window.SCENE?.hold(false); if (snd()) CA.stop(0.3); }
  arcCleanup = cleanup;
  addEventListener('resize', onResize);
  m = Math.min(best(), TOWER_N); team(); drawDom(); layout(); C = clampC(camFor(m)); place(true); setField(); hudTop(); hudIdle();
  hudIv = setInterval(() => { if (!alive || !root.isConnected) return cleanup(); hudTop(); if (!busy && !(isDev() || tixNow() > 0)) { const g = $('#twGo'); if (g) g.textContent = `🎟 in ${hms(tixLeftMs())}`; else hudIdle(); } }, 1000);
  raf = requestAnimationFrame(tick);
  if (snd() && (m + 1) % 10 >= 7) audioOn();
  refresh = () => { if (!busy) { hudTop(); hudIdle(); } };
  // first visit: start at the bottom and sweep up to your floor
  if (!t.seen?.[k]) { (t.seen ||= {})[k] = 1; persist(); C = clampC(Vh * 0.5 / s); place(true); later(() => camTo(camFor(m), 1600 + m * 25), 400); }
  return { fight };
}
