/* SHŌKAN · The basic poses fights are made of (fightmake.js puts them in order). Every key is [time, changes to the pose, how it gets there].
   x is the place on the street, F/U/S are how far forward, up and to its left a hand (R, L) or foot (r, l) reaches. gr/gl: that foot is on the ground. */
'use strict';
window.POSES = (() => {
  const PI = Math.PI, on = { gr: 1, gl: 1 }, off = { gr: 0, gl: 0 };
  const stand = { face: 0, y: 0.965, rot: 0, roll: 0, hip: -0.30, hr: 0.10, lean: 0.0, tw: 0.06, bend: -0.085, hp: 0.04, hy: 0.06, RF: 0.05, RU: -0.505, RS: -0.20, LF: 0.13, LU: -0.455, LS: 0.215, rf: -0.09, ry: 0, rs: -0.125, lf: 0.17, ly: 0, ls: 0.16, ...on };
  const guard = { face: 0, y: 0.875, rot: 0, roll: 0, hip: -0.55, hr: 0.05, lean: 0.24, tw: -0.62, bend: 0.05, hp: -0.06, hy: 0.42, RF: 0.19, RU: 0.03, RS: -0.07, LF: 0.37, LU: 0.0, LS: 0.05, rf: -0.34, ry: 0.035, rs: -0.14, lf: 0.32, ly: 0, ls: 0.12, ...on };
  const coil = { ...guard, y: 0.68, lean: 0.62, tw: -0.8, hip: -0.5, hp: -0.4, RF: -0.12, RU: -0.24, RS: -0.24, LF: 0.36, LU: -0.12, rf: -0.58, ry: 0.05, lf: 0.34 };
  const dash = { face: 1, y: 0.80, rot: 0.30, lean: 0.72, tw: -0.25, hip: 0, hp: -0.72, hy: 0.1, RF: -0.46, RU: -0.16, RS: -0.22, LF: -0.40, LU: -0.22, LS: 0.26, rf: -0.62, ry: -0.58, rs: -0.10, lf: 0.26, ly: -0.58, ls: 0.10, ...off };
  const windR = { ...guard, y: 0.80, lean: 0.12, tw: -1.15, hip: -0.7, hy: 0.7, RF: -0.26, RU: 0.02, RS: -0.24, LF: 0.44, LU: 0.02, rf: -0.46, lf: 0.36 };
  const punchR = { ...guard, face: 1, y: 0.79, lean: 0.38, tw: 0.85, hip: 0.5, hy: -0.4, RF: 0.70, RU: 0.04, RS: 0.02, LF: -0.02, LU: -0.14, LS: 0.22, rf: -0.60, ry: 0.06, lf: 0.46 };
  const jabL = { ...guard, face: 1, y: 0.84, lean: 0.30, tw: -1.05, hip: -0.7, hy: 0.6, LF: 0.70, LU: 0.05, LS: 0.0, RF: 0.10, RU: -0.02, RS: -0.12, rf: -0.48, lf: 0.40 };
  const block = { ...guard, y: 0.80, lean: 0.16, tw: 0, hip: 0, hy: 0, hp: 0.12, RF: 0.27, RU: 0.12, RS: 0.05, LF: 0.31, LU: 0.10, LS: -0.05, rf: -0.42, lf: 0.36 };
  const hurt = { face: 2, y: 1.0, rot: -0.35, lean: -0.42, tw: 0.3, hip: 0.1, hp: -0.7, hy: 0, bend: 0.1, RF: 0.18, RU: 0.10, RS: -0.42, LF: 0.24, LU: 0.18, LS: 0.40, rf: 0.18, ry: -0.72, rs: -0.14, lf: -0.10, ly: -0.80, ls: 0.16, ...off };
  const fold = { ...hurt, rot: 0.1, lean: 0.75, hp: 0.35, RF: 0.42, RU: -0.18, LF: 0.44, LU: -0.12, rf: 0.38, ry: -0.60, lf: 0.30, ly: -0.68 };
  const upWind = { ...guard, y: 0.60, lean: 0.52, tw: -0.75, hip: -0.4, hy: 0.4, hp: -0.4, RF: 0.02, RU: -0.52, RS: -0.12, LF: 0.30, LU: 0.02, rf: -0.46, lf: 0.36 };
  const upper = { ...guard, face: 1, y: 1.04, lean: -0.14, tw: 0.75, hip: 0.5, hy: -0.4, hp: -0.4, RF: 0.36, RU: 0.52, RS: 0.03, LF: -0.10, LU: -0.36, LS: 0.24, rf: -0.24, ry: 0.10, lf: 0.18 };
  const land = { ...guard, y: 0.44, lean: 0.80, tw: 0.3, hip: 0.1, hy: 0, hp: -0.75, RF: 0.34, RU: -0.72, RS: -0.10, LF: -0.36, LU: 0.18, LS: 0.40, rf: -0.52, ry: 0.10, rs: -0.16, lf: 0.32, ls: 0.20 };
  const flat = { face: 2, y: 0.17, rot: -1.45, lean: -0.05, tw: 0.1, hip: 0, hp: 0.1, hy: 0.5, bend: 0, RF: 0.05, RU: 0.25, RS: -0.50, LF: 0.0, LU: -0.30, LS: 0.48, rf: 0.24, ry: -0.70, rs: -0.16, lf: 0.02, ly: -0.88, ls: 0.20, ...off };
  const kneel = { ...guard, face: 2, y: 0.50, lean: 0.62, tw: 0.1, hip: 0, hy: 0, hp: 0.45, RF: 0.26, RU: -0.56, RS: -0.12, LF: 0.24, LU: -0.34, LS: 0.14, rf: -0.42, ry: 0.06, lf: 0.34 };
  const power = { ...stand, face: 1, y: 0.89, lean: -0.10, tw: 0.12, bend: 0.04, hr: -0.04, hip: -0.12, hy: 0, hp: -0.18, RF: 0.10, RU: -0.36, RS: -0.42, LF: 0.10, LU: -0.36, LS: 0.42, rf: -0.12, rs: -0.32, lf: 0.10, ls: 0.32 };
  return { PI, on, off, stand, guard, coil, dash, windR, punchR, jabL, block, hurt, fold, upWind, upper, land, flat, kneel, power };
})();
window.FIGHTS = {}; // filled by fightmake.js
