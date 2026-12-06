// npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.js';

test('sexagenary index pairs', () => {
  assert.equal(C.sexIndex(0, 0), 0);          // 갑자
  assert.equal(C.sexIndex(9, 11), 59);        // 계해
  assert.equal(C.pillarName(C.pillar(54)), '무오');
  assert.equal(C.ZODIAC.length, 12);
});

test('day pillar: 2000-01-01 is 무오일', () => {
  assert.equal(C.pillarName(C.saju({ y: 2000, m: 1, d: 1 }).day), '무오');
});

test('the year turns at 입춘 (2024-02-04 17:27 KST)', () => {
  assert.equal(C.pillarName(C.saju({ y: 2024, m: 2, d: 4, h: 16, min: 30 }).year), '계묘');
  assert.equal(C.pillarName(C.saju({ y: 2024, m: 2, d: 4, h: 18, min: 30 }).year), '갑진');
  assert.equal(C.pillarName(C.saju({ y: 2024, m: 1, d: 20 }).year), '계묘');
  assert.equal(C.pillarName(C.saju({ y: 2024, m: 12, d: 31 }).year), '갑진');
});

test('month pillars follow the solar terms', () => {
  assert.equal(C.pillarName(C.saju({ y: 2024, m: 2, d: 10 }).month), '병인'); // 갑년 인월 = 병인
  assert.equal(C.pillarName(C.saju({ y: 2024, m: 6, d: 1 }).month), '기사');
  assert.equal(C.pillarName(C.saju({ y: 2024, m: 3, d: 4 }).month), '병인');  // before 경칩 (3/5)
  assert.equal(C.pillarName(C.saju({ y: 2024, m: 3, d: 6 }).month), '정묘');
  assert.equal(C.pillarName(C.saju({ y: 2025, m: 1, d: 10 }).month), '정축'); // 갑진년 축월
});

test('hour pillar: 23:00 starts 자시, stem from the day', () => {
  const p = C.saju({ y: 2000, m: 1, d: 1, h: 0, min: 30 }); // 무 day, 자시 -> 임자
  assert.equal(C.pillarName(p.hour), '임자');
  assert.equal(C.pillarName(C.saju({ y: 2000, m: 1, d: 1, h: 12 }).hour), '무오');
  assert.equal(C.saju({ y: 2000, m: 1, d: 1 }).hour, null);
});

test('elements and relations', () => {
  const p = C.saju({ y: 2000, m: 1, d: 1, h: 12 });
  assert.equal(C.elementCount(p).reduce((a, b) => a + b), 8);
  assert.equal(C.elementCount(C.saju({ y: 2000, m: 1, d: 1 })).reduce((a, b) => a + b), 6);
  assert.equal(C.relation(0, 1), 0); // 갑-을: 같은 목
  assert.equal(C.relation(0, 2), 1); // 목 -> 화: 식상
  assert.equal(C.relation(0, 4), 2); // 목 -> 토: 재성
  assert.equal(C.relation(0, 6), 3); // 금 -> 목: 관성
  assert.equal(C.relation(0, 8), 4); // 수 -> 목: 인성
});

test('lunar calendar (KASI table): lunar -> solar', () => {
  assert.deepEqual(C.lunarToSolar(2024, 1, 1), { y: 2024, m: 2, d: 10 });          // 설날 2024
  assert.deepEqual(C.lunarToSolar(2023, 2, 10, true), { y: 2023, m: 3, d: 31 });   // 윤2월
  assert.deepEqual(C.lunarToSolar(1990, 5, 21), { y: 1990, m: 6, d: 13 });
  assert.equal(C.lunarToSolar(2024, 2, 1, true), null);                             // no 윤2월 in 2024
  assert.equal(C.leapMonthOf(2023), 2);
});

test('shiftMinutes crosses midnight', () => {
  assert.deepEqual(C.shiftMinutes({ y: 2024, m: 3, d: 1, h: 0, min: 10 }, -30), { y: 2024, m: 2, d: 29, h: 23, min: 40 });
});

// 1990-05-15 08:30: 경오년 신사월 경진일 경진시 (checked against a manseryeok library)
const B = { y: 1990, m: 5, d: 15, h: 8, min: 30 }, P = C.saju(B);
test('ten gods and life stages', () => {
  assert.equal(C.TEN_GODS[C.tenGod(P.day.stem, P.month.stem)], '겁재');
  assert.equal(C.TEN_GODS[C.tenGodB(P.day.stem, P.hour.branch)], '편인');
  assert.equal(C.STAGES[C.stage(P.day.stem, P.day.branch)], '양');
  assert.equal(C.TEN_GODS[C.tenGod(0, 9)], '정인');
  assert.equal(C.STAGES[C.stage(1, 3)], '건록');
});

test('links and stars', () => {
  assert.deepEqual(C.branchLinks(0, 1), ['육합']);
  assert.deepEqual(C.branchLinks(0, 6), ['충']);
  assert.deepEqual(C.branchLinks(0, 3), ['형']);
  assert.deepEqual(C.branchLinks(0, 7), ['해']);
  assert.deepEqual(C.stemLinks(0, 5), ['합']);
  assert.deepEqual(C.stemLinks(2, 6), []);
  assert.deepEqual(C.natalLinks(P), [{ a: '일', b: '시', part: '지', kind: '형' }]); // 진진 자형
  assert.deepEqual(C.shinsal(P).map(s => s.key), ['화개', '괴강']);
});

test('대운: direction, start and pillars', () => {
  const m = C.daewoon(P, B, 'm'), f = C.daewoon(P, B, 'f');
  assert.equal(m.forward, true);
  assert.deepEqual(m.list.slice(0, 4).map(x => C.pillarName(x.pillar)), ['임오', '계미', '갑신', '을유']);
  assert.ok(Math.abs(m.startAge - 7.3) < 0.1);
  assert.deepEqual(f.list.slice(0, 2).map(x => C.pillarName(x.pillar)), ['경진', '기묘']);
  assert.equal(C.daewoon(P, B, ''), null);
});

test('strength and the helpful element', () => {
  const s = C.strength(P);
  assert.equal(s.level, 2);
  assert.equal(C.ELEMENTS[s.yong], '수');
});

test('hours to the nearest 절기', () => {
  assert.ok(C.termGapHours({ y: 2024, m: 2, d: 4, h: 17, min: 0 }) < 1);   // 입춘 2024-02-04 17:27
  assert.ok(C.termGapHours({ y: 2024, m: 2, d: 4, h: 17, min: 0 }) > 0);
  assert.ok(C.termGapHours({ y: 2024, m: 6, d: 20, h: 12 }) > 300);       // between 망종 and 소서
});
