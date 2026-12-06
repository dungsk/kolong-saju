import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../js/core.js';
import * as R from '../js/reading.js';
import { isDev, devPanel, ruleInfo } from '../js/dev.js';

test('isDev: only dev=1 turns the panel on', () => {
  for (const s of ['?dev=1', '?x=1&dev=1', '?dev=1&x=2', 'dev=1']) assert.equal(isDev(s), true, s);
  for (const s of ['', undefined, '?dev=0', '?dev=true', '?dev=', '?dev', '?DEV=1', '?dev=01', '?dev=1 ', '?x=1', '?devx=1']) assert.equal(isDev(s), false, String(s));
});

test('ruleInfo labels every rule id a reading cites, details after ":" included', () => {
  assert.deepEqual(ruleInfo('C-predict:money:4').source, '[연출용 문장]');
  assert.equal(ruleInfo('T-links').source, '[전통 명리 원리]');
  assert.equal(ruleInfo('A-score').source, '[앱의 해석·단순화]');
  assert.equal(ruleInfo('nope').source, '[규칙 표에 없음]');
});

test('strength items add up to the ratio it reports', () => {
  for (const [date, time] of [['1993-04-17', '09:40'], ['1991-10-03', ''], ['1983-06-16', '16:25']]) {
    const s = C.strength(C.saju(R.birthOf({ date, time })));
    assert.equal(s.items.reduce((n, x) => n + x.w, 0), s.tot);
    assert.equal(s.items.filter(x => x.help).reduce((n, x) => n + x.w, 0), s.sup);
    assert.equal(s.sup / s.tot, s.ratio);
    assert.equal(s.items.length, time ? 7 : 5);
  }
});

const filled = v => typeof v === 'string' && v.trim().length > 0;
test('devPanel: every period of the example has non-empty values and six areas', () => {
  for (const p of [R.SAMPLE.me, R.SAMPLE.p2, { ...R.SAMPLE.me, sex: '' }]) {
    const b = R.birthOf(p), P = C.saju(b), luck = R.readLuck(P, b, p.sex, new Date('2026-12-06T01:00:00Z'));
    for (const kind of ['today', 'month', 'year', 'dae']) {
      const d = devPanel(P, luck, kind), where = `${p.date} ${p.sex} ${kind}`;
      for (const row of [...d.natal, ...d.strength, ...d.chain, ...d.period]) assert.ok(row.every(filled), where + ' ' + row);
      if (kind === 'dae' && !luck.dae?.now) { assert.equal(d.areas.length, 0, where); continue; }
      assert.equal(d.period.length, 5, where);
      assert.equal(d.areas.length, 6, where);
      for (const a of d.areas) {
        assert.ok(filled(a.verdict.id) && filled(a.verdict.name) && filled(a.verdict.says), where);
        assert.equal(a.terms.length, 4, where);
        assert.ok(a.terms.every(r => r.every(filled)) && filled(a.total), where);
        assert.ok(a.steps.length === 4 && a.steps.every(s => s.rules.length && s.rules.every(r => r.name)), where);
      }
    }
  }
});

test('the repeated-god action shows its own copy rule next to A-again, and every step names its sentence source', () => {
  const b = R.birthOf({ date: '1990-05-15', time: '08:30' }), P = C.saju(b), luck = R.readLuck(P, b, 'm', new Date('2026-12-06T01:00:00Z'));
  const money = luck.today.fortune.areas.find(a => a.key === 'money');
  assert.match(money.steps[3].text, /이번 대운에 정해 둔 돈 규칙/);
  assert.deepEqual(money.steps[3].rules.slice(0, 2), ['A-again', 'C-action-again:money']);
  const d = devPanel(P, luck, 'today').areas.find(a => a.title === money.title);
  assert.deepEqual(d.steps[3].rules.slice(0, 2).map(r => r.source), ['[앱의 해석·단순화]', '[연출용 문장]']);
  for (const f of ['today', 'month', 'year'].map(k => luck[k].fortune)) for (const a of f.areas) {
    assert.ok(a.steps[0].rules.includes('C-basis:' + a.key), 'basis sentence source');
    assert.ok(a.steps[1].rules.includes('C-lead'), 'lead sentence source');
    assert.ok(a.steps[3].rules.some(r => r.startsWith('C-action')), 'action sentence source');
  }
});

test('궁합 rules live in R.RULES with their source and quote the real points', () => {
  for (const id of ['A-compat-score', 'A-compat-seat', 'A-compat-supply']) assert.equal(R.RULES[id].source, 'app', id);
  assert.equal(R.RULES['C-compat'].source, 'copy');
  const seat = R.RULES['A-compat-seat'].says;
  for (const s of ['육합 +10, 반합 +3, 충 -7, 형 -4, 해 -3', '육합 +5, 반합 +2, 충 -4', '합 +12, 충 -6', '삼합 두 글자, 충, 형, 해']) assert.ok(seat.includes(s), s);
  assert.ok(R.RULES['A-compat-score'].says.includes(`${R.COMPAT_BASE}점`));
});
