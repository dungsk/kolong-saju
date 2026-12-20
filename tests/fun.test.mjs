// The sums behind the pages made for fun: card.html, next.html, balance.html
import test from 'node:test';
import assert from 'node:assert/strict';
import { saju, cardOf, fight, packPillars, unpackPillars, TIERS, yearStory, balanceType, packPicks, unpackPicks, island } from '../js/core.js';
import { ODDS } from '../js/odds.js';
import * as T from '../js/fun-texts.js';
import { SOLO, DUO } from '../js/island-texts.js';
import { ASK, KIND, KNOW, HIT, MISS } from '../js/balance-texts.js';

const people = [[1995, 12, 29, 8], [1972, 4, 10, 3], [1990, 5, 12, null], [2001, 7, 7, 23], [1988, 2, 4, 0], [2012, 10, 31, 12]].map(([y, m, d, h]) => saju({ y, m, d, h, min: 30, sex: '' }));
// a fixed run of birthdays, so the test says the same thing every time
const crowd = Array.from({ length: 1500 }, (_, i) => new Date(Date.UTC(1960, 0, 1 + i * 12))).map((t, i) => cardOf(saju({ y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), h: (i * 7) % 24, min: 0, sex: '' }), ODDS));

test('a card is as rare as it says: about 1% legends and mostly plain ones', () => {
  const n = TIERS.map((_, i) => crowd.filter(c => c.tier === i).length / crowd.length * 100);
  assert.ok(n[0] < 3, `legend ${n[0]}%`); assert.ok(n[1] > 2 && n[1] < 11, `hero ${n[1]}%`); assert.ok(n[3] > 65, `plain ${n[3]}%`);
});
test('the five powers are places among everybody, so the middle of the crowd is near 50', () => {
  for (let j = 0; j < 5; j++) { const mean = crowd.reduce((s, c) => s + c.stats[j], 0) / crowd.length; assert.ok(mean > 38 && mean < 62, `stat ${j}: ${mean}`); }
});
test('every card has its words', () => {
  for (const c of crowd) { assert.ok(T.WHO[c.stem] && T.HABIT[c.branch] && T.BORN[c.stem] && T.TOP[c.top][c.level] && T.LOW[c.low]); for (const s of c.stars) assert.equal(T.STAR[s]?.length, 2); for (const x of c.none) assert.ok(T.NONE[x]); if (c.much >= 0) assert.ok(T.MUCH[c.much]); }
});
test('the link carries the eight letters there and back, and a broken one is refused', () => {
  for (const P of people) assert.deepEqual(cardOf(unpackPillars(packPillars(P)), ODDS).stats, cardOf(P, ODDS).stats);
  for (const s of ['', 'zz', '99.99.99.99', '<b>', undefined]) assert.equal(unpackPillars(s), null);
});
test('who sits on which side does not change who wins', () => {
  const cards = people.map(P => cardOf(P, ODDS));
  for (const a of cards) for (const b of cards) if (a !== b) {
    const x = fight(a, b), y = fight(b, a); assert.equal(x.rounds.length, 5); assert.equal(x.edge, -y.edge || 0);
    if (a.stats.every((v, j) => v !== b.stats[j])) x.rounds.forEach(r => { const o = y.rounds.find(q => q.stat === r.stat); if (r.a !== r.b) assert.notEqual(r.win, o.win); });
  }
});
test('2027 has twelve months, six good ones, no line told twice', () => {
  for (const P of people) {
    const S = yearStory(P, 2027), said = S.months.filter(x => !x.same).map(x => x.about + x.mood); assert.equal(S.months.length, 12); assert.equal(S.months.filter(x => x.mood === 'good').length, 6);
    assert.equal(new Set(said).size, said.length); assert.notEqual(S.best, S.worst); assert.equal(S.months[S.best - 1].mood, 'good'); assert.equal(S.months[S.worst - 1].mood, 'bad'); assert.ok(T.FILM[S.genre] && T.GENRE[S.genre]);
    for (const x of S.months) { assert.equal(T.FUTURE[x.about][x.mood].length, 2); if (x.same) assert.ok(x.same < x.m); }
  }
});
test('the scale: two of three decide an axis', () => {
  const p = (a, b, c) => [...[0, 1, 2].map(q => [0, q, q < a ? 1 : 0]), ...[0, 1, 2].map(q => [1, q, q < b ? 1 : 0]), ...[0, 1, 2].map(q => [2, q, q < c ? 1 : 0]), [3, 0, 1]];
  assert.equal(balanceType(p(0, 0, 0)), 0); assert.equal(balanceType(p(1, 1, 2)), 1); assert.equal(balanceType(p(2, 0, 1)), 4); assert.equal(balanceType(p(3, 3, 3)), 7); assert.equal(KIND.length, 8);
});
test('ten answers survive the link, and a broken link is refused', () => {
  const sizes = ASK.map(x => x.length), picks = [[0, 13, 1], [1, 2, 0], [2, 3, 1], [0, 1, 0], [1, 11, 1], [2, 0, 0], [0, 5, 1], [1, 0, 0], [2, 12, 1], [3, 5, 0]], s = packPicks(picks);
  assert.equal(s.length, 30); assert.deepEqual(unpackPicks(s, sizes), picks); for (const bad of ['', s.slice(1), s.replace('0d1', '0z1'), s.slice(0, 27) + '0d1', s.replace('0d1', '0d7')]) assert.equal(unpackPicks(bad, sizes), null);
});
test('every question has two different sides short enough for a pan', () => {
  for (const q of ASK.flat()) { assert.equal(q.length, 2); assert.notEqual(q[0], q[1]); for (const s of q) assert.ok(s.length <= 24, s); }
  assert.equal(new Set(ASK.flat(2)).size, ASK.flat(2).length); assert.equal(KNOW.length, 11); assert.equal(HIT.length, 5); assert.equal(MISS.length, 5);
});
const LIB = { solo: SOLO.map(x => x[0]), duo: DUO.map(x => x[0]) }, dice = seed => { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; };
test('the island: everybody goes home once, one stays, and it ends soon', () => {
  let lines = 0; for (let k = 1; k <= 300; k++) { const S = island(people.map(P => cardOf(P, ODDS).stats), dice(k * 977), LIB), outs = S.days.flat().filter(e => e.out !== undefined).map(e => e.out); assert.deepEqual([...S.rank].sort(), [0, 1, 2, 3, 4, 5]); assert.equal(outs.length, 5); assert.deepEqual([...outs].reverse(), S.rank.slice(1)); lines += S.days.flat().length; for (const e of S.days.flat()) if (e.b !== undefined) assert.notEqual(e.a, e.b); }
  assert.ok(lines / 300 > 12 && lines / 300 < 26, `${lines / 300} lines`);
});
test('strong powers help on the island but do not decide it', () => {
  let n = 0; for (let k = 1; k <= 1000; k++) if (island([[90, 90, 90, 90, 90], ...Array(5).fill([40, 40, 40, 40, 40])], dice(k * 977), LIB).rank[0] === 0) n++; assert.ok(n > 350 && n < 850, `${n} of 1000`);
});
