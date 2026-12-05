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
