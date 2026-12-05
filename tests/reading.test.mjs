// npm test: every reading branch produces real sentences (no undefined, no empty cards)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.js';
import * as R from '../js/reading.js';
import * as T from '../js/texts.js';

test('texts are complete', () => {
  assert.equal(T.DAY_MASTER.length, 10);
  assert.equal(T.TEN_GOD.length, 10);
  assert.equal(T.STAGE.length, 12);
  assert.equal(T.TODAY_SPRITE.length, 10);
  for (const t of T.TEN_GOD) {
    for (const k of ['word', 'day', 'outer', 'inner', 'todayCare', 'todayTip', 'hour']) assert.ok(t[k], k);
    assert.ok(t.today.length >= 4);
    for (const k of ['theme', 'good', 'care', 'try', 'work', 'money', 'people', 'body']) assert.ok(t.period[k], k);
    assert.ok(t.todayCare.includes('→') && t.period.care.includes('→'), 'care lines end in an action');
  }
  for (const k of C.SHINSAL) assert.ok(T.SHINSAL_TEXT[k], k);
  for (const k of ['합', '육합', '삼합', '충', '형', '해']) assert.ok(T.LINK_LOVE[k], k);
  for (const kind of ['충', '육합', '삼합', '합', '형', '해']) for (const seat of '년월일시') assert.ok(T.LINK_PASS[kind][seat], kind + seat);
});

test('profile -> birth: solar, lunar, leap, -30 minutes', () => {
  assert.deepEqual(R.birthOf({ date: '1990-05-15', time: '08:30' }), { y: 1990, m: 5, d: 15, h: 8, min: 30 });
  assert.deepEqual(R.birthOf({ cal: 'lunar', ldate: '2023-02-10', leap: true, time: '' }), { y: 2023, m: 3, d: 31, h: null, min: 0 });
  assert.deepEqual(R.birthOf({ date: '1990-05-15', time: '00:10', fix: true }), { y: 1990, m: 5, d: 14, h: 23, min: 40 });
  assert.equal(R.birthOf({ cal: 'lunar', ldate: '2024-02-01', leap: true }), null);
});

const flat = o => JSON.stringify(o);
test('every reading is filled for many births', () => {
  let rnd = 7; const r = n => { rnd = (rnd * 1103515245 + 12345) % 2147483648; return rnd % n; };
  const now = new Date(2026, 11, 5, 10, 0);
  for (let i = 0; i < 400; i++) {
    const b = { y: 1940 + r(80), m: 1 + r(12), d: 1 + r(28), h: r(3) ? r(24) : null, min: r(60) };
    const P = C.saju(b), me = R.readMe(P), luck = R.readLuck(P, b, ['m', 'f', ''][r(3)], now);
    const s = flat(me) + flat(luck) + flat(R.chart(P));
    assert.ok(!s.includes('undefined') && !s.includes('NaN'), s.slice(0, 200));
    assert.equal(me.cards.length, 8);
    for (const c of me.cards) assert.ok(c.lines.length && c.lines.every(l => typeof l === 'string' && l.length > 3), c.key);
    assert.ok(luck.today.say && luck.today.parts.length === 3);
    for (const p of [luck.month, luck.year]) assert.ok(p.energy >= 1 && p.energy <= 5 && p.good.length && p.care.length);
    assert.equal(luck.year.areas.length, 4);
  }
});

test('particles follow the last syllable', () => {
  assert.equal(R.josa('봄', '이', '가'), '봄이');
  assert.equal(R.josa('환절기', '이', '가'), '환절기가');
  assert.equal(R.josa('재주', '이랑', '랑'), '재주랑');
});

test('AI-style marks are not in the texts (korean-humanizer rules)', () => {
  const all = JSON.stringify(T);
  for (const w of ['·', '—', '–', '선사', '자리매김', '다채로운', '진정한', '되어지']) assert.ok(!all.includes(w), w);
});

test('words that scare are not used', () => {
  const all = JSON.stringify(T);
  for (const w of ['죽', '사망', '이혼', '파산', '사고가 난', '수술', '불행', '망한']) assert.ok(!all.includes(w), w);
});

test('typed dates and times', () => {
  for (const s of ['19900515', '1990.5.15', '1990-05-15', '1990 5 15', '1990년 5월 15일']) assert.equal(R.parseDate(s), '1990-05-15', s);
  for (const s of ['1990515', '90.5.15', '1990.13.01', '', 'abc']) assert.equal(R.parseDate(s), null, s);
  const T2 = { '0830': '08:30', '830': '08:30', '8:30': '08:30', '8시 30분': '08:30', '오후 3시': '15:00', '15': '15:00', '23:59': '23:59', '오전 12시 10분': '00:10' };
  for (const [s, v] of Object.entries(T2)) assert.equal(R.parseTime(s), v, s);
  for (const s of ['2460', '25:00', '12345', '']) assert.equal(R.parseTime(s), null, s);
  assert.equal(R.birthOf({ date: '2023-02-30', time: '' }), null); // no such solar day
});

test('궁합: score range, reasons, and every pair gets filled text', () => {
  let rnd = 11; const r = n => { rnd = (rnd * 1103515245 + 12345) % 2147483648; return rnd % n; };
  const seen = new Set();
  for (let i = 0; i < 300; i++) {
    const A = C.saju({ y: 1950 + r(70), m: 1 + r(12), d: 1 + r(28), h: r(24) }), B = C.saju({ y: 1950 + r(70), m: 1 + r(12), d: 1 + r(28) });
    const c = R.readCompat(A, B, '나', '지수');
    assert.ok(c.score >= 45 && c.score <= 98);
    seen.add(c.title);
    const s = JSON.stringify(c);
    assert.ok(!s.includes('undefined') && !s.includes('NaN'), s.slice(0, 200));
    assert.ok(c.good.length && c.care.length && c.tip && c.lines.length === 2);
    assert.ok(c.care.every(x => x.includes('→')), 'care lines end in an action');
    assert.ok(!s.includes('나가 '), 'says 내가, not 나가');
  }
  assert.ok(seen.size >= 3, 'scores spread over the bands: ' + [...seen]);
  // 2000-01-07 is a 갑자 day, 2000-01-02 a 기미 day: 갑 and 기 combine (합), and 자-미 is 해
  const hap = R.compatScore(C.saju({ y: 2000, m: 1, d: 7 }), C.saju({ y: 2000, m: 1, d: 2 }));
  assert.ok(hap.parts.some(p => p.key === 'stemHap'));
  assert.ok(hap.parts.some(p => p.key === 'dayHae'));
});
