// node tools/odds.mjs   count every chart of 1960-2012 (each day, each of the twelve hours) and write js/odds.js. Takes a minute.
import { writeFileSync } from 'node:fs';
import * as C from '../js/core.js';
const make = () => ({ n: 0, groups: Array.from({ length: 5 }, () => Array(10).fill(0)), combos: {} }), full = make(), short = make();
const put = (O, P) => { O.n++; C.godGroups(P).forEach((v, j) => O.groups[j][v]++); const k = C.comboOf(P); O.combos[k] = (O.combos[k] || 0) + 1; };
for (let J = C.jdn(C.ODDS_YEARS[0], 1, 1); J < C.jdn(C.ODDS_YEARS[1] + 1, 1, 1); J++) { const { y, m, d } = C.fromJdn(J); put(short, C.saju({ y, m, d })); for (let h = 0; h < 24; h += 2) put(full, C.saju({ y, m, d, h, min: 0 })); }
for (const O of [full, short]) { // share of people whose combination is this common or rarer
  const by = new Map(); for (const c of Object.values(O.combos)) by.set(c, (by.get(c) || 0) + c); let sum = 0; O.rarer = [...by].sort((a, b) => a[0] - b[0]).map(([c, n]) => { sum += n; return [c, Math.round(sum / O.n * 1e4) / 100]; });
}
const out = '// Made by tools/odds.mjs, do not edit: how many of the charts of 1960-2012 have this many letters of a kind, and this mix of elements and stars.\nexport const ODDS = ' + JSON.stringify({ full, short }) + ';\n';
writeFileSync(new URL('../js/odds.js', import.meta.url), out); console.log(full.n, short.n, Object.keys(full.combos).length, out.length, full.rarer.length);
