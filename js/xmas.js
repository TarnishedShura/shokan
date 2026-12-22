/* SHŌKAN · Winter festival: 12 days of gifts, Dec 25 – Jan 5. Plain scripts sharing one scope: load order is set in index.html. */
'use strict';
// shards, or a card with a guaranteed finish at minT or better
const GIFTS = [{ fin: 'fr', minT: 3 }, { sh: 300 }, { fin: 'h', minT: 2 }, { sh: 500 }, { fin: 'fa', minT: 2 }, { sh: 700 }, { fin: 'fr', minT: 2 }, { sh: 900 }, { fin: 'alt', minT: 3 }, { sh: 1200 }, { fin: 'fr', minT: 3 }, { fin: 'fr', minT: 4 }];
const giftText = (g) => (g.sh ? `${fmt(g.sh)} 欠片` : `${FIN[g.fin].name} · ${TIERS[g.minT].name}+`);
const giftDate = (i) => new Date(XMAS.gifts.getFullYear(), XMAS.gifts.getMonth(), XMAS.gifts.getDate() + i);
const giftDay = () => { const n = new Date(); n.setHours(0, 0, 0, 0); return Math.min(GIFTS.length, Math.round((n - XMAS.gifts) / 864e5) + 1); }; // how many are open so far; 0 or less before Dec 25
const giftGot = () => (S.gifts?.y === 2026 ? S.gifts : (S.gifts = { y: 2026, got: {} })).got;
const giftsReady = () => { if (!xmasOn()) return 0; let n = 0; for (let i = 0; i < giftDay(); i++) if (!giftGot()[i]) n++; return n; };

function xmasBanner() {
  const left = XMAS.end - new Date();
  return `<section class="evstrip xmas"><span class="ev-i">聖</span><b>Winter Festival</b><span class="ev-d">Holly Jolly packs, and the holiday-only Frost finish in every pack</span><small>${left > 0 ? `ends in ${leftStr(left)}` : 'preview'}</small></section>`;
}
function giftsHTML() {
  if (!xmasOn()) return '';
  const day = giftDay(), got = giftGot(), ready = giftsReady(), opened = Object.keys(got).length;
  const line = day < 1 ? `The first one opens ${giftDate(0).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}.` : ready ? `${ready} ready to open. Missed a day? It waits for you until ${giftDate(11).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}.` : opened >= GIFTS.length ? 'All opened. Happy new year!' : 'Next one opens at midnight.';
  return `<section class="section gifts" id="gifts"><div class="sec-head"><h2>12 days of gifts</h2><span class="muted small">${opened} / 12 opened</span></div><p class="muted small gf-line">${line}</p>
    <div class="gf-row">${GIFTS.map((g, i) => { const st = got[i] ? 'open' : i < day ? 'ready' : 'wait';
      return `<button class="gf ${st} g${i % 4}${i === 11 ? ' last' : ''}" data-gift-day="${i}"${st === 'ready' ? '' : ' disabled'} aria-label="Gift ${i + 1}: ${st === 'open' ? 'opened, ' + giftText(g) : st === 'ready' ? 'ready to open' : 'opens ' + giftDate(i).toLocaleDateString()}"><span class="gf-box"><i class="gf-lid"></i><i class="gf-bow"></i><b>${i + 1}</b></span><small>${st === 'open' ? giftText(g) : st === 'ready' ? 'Open!' : giftDate(i).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</small></button>`; }).join('')}</div></section>`;
}
async function openGift(i, el) {
  const g = GIFTS[i], got = giftGot(); if (!g || got[i] || i >= giftDay() || opening || !xmasOn()) return;
  opening = true; got[i] = Date.now(); sfx.unlock(); el.classList.add('pop'); sfx.rumble(1);
  if (g.sh) {
    S.shards += g.sh; persist(); await wait(520); opening = false; sfx.setDone(); toast(`🎁 +${fmt(g.sh)} 欠片`); tickShards(); refresh(); return;
  }
  const c = drawFrom(PACK.std, g.minT); addCard(c, g.fin, 'Holly Jolly'); persist(); await wait(520);
  const ov = document.createElement('div'); ov.className = 'ov'; ov.innerHTML = '<div class="ov-top"></div><div class="ov-stage"></div><div class="ov-bottom"></div>'; document.body.append(ov);
  const fx = fxCanvas(ov); await specialReveal(ov, { c, fin: g.fin }, fx, new Promise(() => {}));
  fx.stop(); ov.remove(); opening = false; checkAch(); flushAch(); refresh();
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-gift-day]'); if (b) openGift(+b.dataset.giftDay, b); });
