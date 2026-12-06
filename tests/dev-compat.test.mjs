import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../js/core.js';
import * as R from '../js/reading.js';
import { devCompat, stateRows, ruleInfo } from '../js/dev.js';

const filled = v => typeof v === 'string' && v.trim().length > 0;
const chart = (date, time) => C.saju(R.birthOf({ date, time }));

test('stateRows never leaves a value empty', () => {
  assert.deepEqual(stateRows({ a: true, b: false, c: '', d: null, e: 0, f: 'x' }), [['a', '예'], ['b', '아니오'], ['c', '없음'], ['d', '없음'], ['e', '0'], ['f', 'x']]);
});

test('devCompat shows compatScore as it is: terms add up to the raw score, every rule is labelled', () => {
  const people = [['1993-04-17', '09:40'], ['1991-10-03', ''], ['1983-06-16', '16:25'], ['1990-05-15', '12:00'], ['2000-01-01', '03:10']].map(([d, t]) => chart(d, t));
  for (const A of people) for (const B of people) {
    const s = R.compatScore(A, B), d = devCompat(A, B);
    assert.equal(d.terms.reduce((n, t) => n + Number(t[1]), 0), s.rawScore);
    assert.equal(d.score, String(s.score));
    assert.ok(d.total.startsWith(String(s.rawScore)));
    for (const row of [...d.rows, ...d.terms]) assert.ok(row.every(filled), String(row));
    for (const r of d.rules) assert.ok(r.name && r.says && !r.source.includes('없음'), r.id);
    for (const t of d.terms) for (const id of t[2].split(', ')) assert.ok(ruleInfo(id).name, id);
  }
});
