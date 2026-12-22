/* SHŌKAN · Sculpts one fighter away from the page, so the game never freezes while a fight is being prepared. */
importScripts('fighter3d.js' + location.search);
onmessage = (e) => { const { look, Q, slim, cut, palm, kind } = e.data, m = FIGHTER.sculpt(FIGHTER.BIND, look, Q, slim, cut, palm, kind); postMessage(m, [m.v.buffer, m.ix.buffer]); };
