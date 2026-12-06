import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../js/core.js';
import * as R from '../js/reading.js';

const birth = (date, time, fix) => R.birthOf({ date, time, fix });
const kst = (date, time) => new Date(date + 'T' + time + ':00+09:00');
const chart = (date, time, fix) => C.saju(birth(date, time, fix));
const mod = (n, d) => (n % d + d) % d;
const pillars = p => [p.year.i, p.month.i];

// Monthly boundary terms from KASI's public calendar data, KST.
const kasi = {
  2021: '051223 032359 051754 042235 051547 051952 070605 071554 071853 081039 071359 070657',
  2022: '051814 040551 052344 050420 052126 060126 071138 072129 080032 081622 071945 071246',
  2023: '060005 041143 060536 051013 060319 060718 071731 080323 080627 082216 080136 071833',
  2024: '060549 041727 051123 041602 050910 051310 062320 070909 071211 080400 070720 070017',
  2025: '051133 032310 051707 042149 051457 051857 070505 071452 071752 080941 071304 070605',
  2026: '051723 040502 052259 050340 052049 060048 071057 072043 072341 081529 071852 071153',
  2027: '052310 041046 060440 050917 060225 060626 071637 080227 080528 082117 080039 071738',
  2028: '060455 041631 051025 041503 050812 051216 062230 070821 071122 080309 070627 062325',
};
test('public solar terms, shared birth and current boundaries', () => {
  for (const [year, row] of Object.entries(kasi)) for (const [i, stamp] of row.split(' ').entries()) {
    const y = Number(year), m = i + 1, d = +stamp.slice(0, 2), h = +stamp.slice(2, 4), min = +stamp.slice(4);
    const published = C.jdOf(y, m, d, h, min), table = C.solarTerm(y, m);
    assert.equal(table, published, `${y}/${m} uses the KASI minute`);
    assert.equal(C.termJd(table, -1), table);
    assert.equal(C.termJd(table - 1 / 86400, 1), table);
    const date = `${y}-${C.pad(m)}-${C.pad(d)}`, time = `${C.pad(h)}:${C.pad(min)}`;
    for (const sign of [-1, 0]) { // 1 min before = previous term, the published minute itself = new term
      const k = mod(i - 1 + (sign < 0 ? -1 : 0), 12);
      const sy = m === 1 || (m === 2 && sign < 0) ? y - 1 : y;
      const stem = mod(mod(sy - 4, 10) % 5 * 2 + 2 + k, 10);
      const expected = [mod(sy - 4, 60), C.sexIndex(stem, (k + 2) % 12)];
      const t = new Date(+kst(date, time) + sign * 60000);
      assert.deepEqual(pillars(C.nowPillars(t)), expected, `${date} ${sign}`);
      assert.deepEqual(pillars(C.saju(C.koreanFields(t))), expected, `${date} birth ${sign}`);
    }
  }
});

test('published-minute boundary: examples, daewoon instant and the rounding rule outside KASI years', () => {
  const names = (d, t) => { const P = chart(d, t); return [C.pillarName(P.year), C.pillarName(P.month)]; };
  assert.deepEqual(names('2025-02-03', '23:09'), ['갑진', '정축']);
  assert.deepEqual(names('2025-02-03', '23:10'), ['을사', '무인']);
  assert.deepEqual(names('2026-06-06', '00:47'), ['병오', '계사']);
  assert.deepEqual(names('2026-06-06', '00:48'), ['병오', '갑오']);
  // daewoon counts from the same minute instant the pillars switch on
  const b = birth('2025-02-03', '23:10'), P = C.saju(b), d = C.daewoon(P, b, 'm');
  assert.equal(C.termJd(C.jdOf(2025, 2, 3, 23, 10), -1), C.solarTerm(2025, 2));
  assert.equal(d.forward, false);
  assert.ok(d.startAge < 0.001);
  // outside the KASI table every boundary still sits on a whole minute
  for (const y of [1900, 1990, 2020, 2029, 2100]) for (let m = 1; m <= 12; m++) {
    const minutes = (C.solarTerm(y, m) - C.jdn(y, 1, 1) + 0.5) * 1440;
    assert.ok(Math.abs(minutes - Math.round(minutes)) < 1e-4, `${y}/${m}`);
  }
  assert.deepEqual(C.KASI_TERM_YEARS, [2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028]);
});

test('birth clock correction leaves the term and daewoon instant intact', () => {
  for (const [date, time] of [['2024-02-04', '17:26'], ['2024-02-04', '17:45'], ['2025-02-03', '23:20'], ['1900-01-01', '00:10']]) {
    const plain = birth(date, time), fixed = birth(date, time, true);
    const P = C.saju(plain), Q = C.saju(fixed);
    assert.deepEqual(pillars(P), pillars(Q));
    assert.deepEqual(C.daewoon(P, plain, 'm'), C.daewoon(Q, fixed, 'm'));
  }
  const b = birth('2024-02-04', '17:26'), P = C.saju(b);
  assert.deepEqual([C.pillarName(P.year), C.pillarName(P.month)], ['계묘', '을축']);
  const d = C.daewoon(P, b, 'm');
  assert.equal(d.forward, false);
  assert.equal(C.pillarName(d.list[0].pillar), '갑자');
  assert.equal(C.daewoonAt(d, d.list.at(-1).endJd), -1);
  assert.equal(C.daewoonAt(d, d.list.at(-1).endJd - 1 / 86400), 8);
});

test('same now renders identical readings in three device time zones', () => {
  const original = process.env.TZ, offsets = [];
  const b = R.birthOf(R.SAMPLE.me), P = C.saju(b);
  const dates = ['2026-11-30T15:15:00Z', '2024-02-04T09:00:00Z'];
  let runs;
  try {
    runs = ['Asia/Seoul', 'UTC', 'America/Los_Angeles'].map(zone => {
      process.env.TZ = zone;
      offsets.push(new Date(dates[0]).getTimezoneOffset());
      return dates.map(t => {
        const now = new Date(t);
        return [C.ymd(now), C.nowPillars(now), R.readLuck(P, b, 'f', now)];
      });
    });
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
  assert.deepEqual(offsets, [-540, 0, 480]);
  const [result] = runs;
  for (const run of runs.slice(1)) assert.deepEqual(run, result);
  assert.equal(result[0][0], '2026-12-01');
  assert.equal(C.pillarName(result[0][1].day), '기유');
  assert.deepEqual(pillars(result[1][1]), [40, 2]);
});

test('timing includes civil midnight, final partial day, and actual solar year overlap', () => {
  assert.match(R.timesOf('today', C.pillar(0), 6, 2), /^오늘 0시.*24시 사이$/);
  const month = kst('2024-04-04', '10:00');
  assert.match(R.timesOf('month', C.nowPillars(month).month, 0, 2, { now: month }), /^4월 4일 16:0\d(?::\d\d)? 절기 전까지$/);
  const year = kst('2026-01-20', '12:00');
  assert.equal(R.timesOf('year', C.nowPillars(year).year, 0, 2, { now: year }), '2025년 2월, 3월, 12월 / 2026년 1월');
  const b = birth('2000-01-01', '12:00'), P = C.saju(b), dae = C.daewoon(P, b, 'm').list[0];
  const now = kst('2018-02-27', '04:05');
  assert.match(R.timesOf('dae', dae.pillar, P.day.stem, 0, { now, dae }), /2018년 세운 \(3월 \d+일 .* 전까지\)/);
});

test('full trines require three unique branches, paired score uses the peak', () => {
  const P = { year: C.pillar(8), month: C.pillar(0), day: C.pillar(4) };
  assert.deepEqual(C.branchLinks(4, 8), ['삼합 두 글자']);
  assert.deepEqual(C.branchLinks(0, 8), ['반합']);
  assert.deepEqual(C.natalLinks(P).filter(l => l.kind === '삼합'), [{ seats: ['년', '월', '일'], part: '지', kind: '삼합' }]);
  assert.ok(C.passingLinks({ ...P, month: C.pillar(3) }, C.pillar(0)).some(l => l.kind === '삼합' && l.seat === '일'));
  const A = chart('2019-10-10', '07:07'), B = chart('2023-07-25', '17:19');
  const match = R.compatScore(A, B);
  assert.equal(match.score, 61);
  assert.ok(match.dayLinks.includes('삼합 두 글자'));
  assert.ok(!match.parts.some(p => p.key.startsWith('day')));
  const A2 = chart('1920-01-07', '10:00'), B2 = chart('1942-12-02', '14:00');
  const capped = R.readCompat(A2, B2, 'A', 'B');
  const detail = capped.detail.at(-1);
  assert.equal(capped.score, 98);
  assert.ok(detail.includes('101점') && detail.includes('45~98점') && detail.includes('98점'));
});

test('health treats element and strength values as lifestyle prompts', () => {
  const b = birth('2000-01-01', '12:00'), P = C.saju(b);
  const forbidden = /몸에 잘 맞|열이 잘 올라|더부룩|눈이 쉽게 피로|회복이 더뎌|입맛이 살아|어깨가 뭉치|잠이 얕아|체력|혈액순환|신장이랑|소화만/;
  const me = R.readMe(P).cards.filter(c => ['yong', 'body'].includes(c.key));
  assert.doesNotMatch(JSON.stringify(me), forbidden);
  const L = R.readLuck(P, b, 'm', kst('2026-12-06', '10:00'));
  for (const p of [L.today, L.month, L.year, L.dae.now]) {
    const a = p.fortune.areas.find(a => a.key === 'health');
    assert.doesNotMatch(a.text, forbidden);
    assert.equal(a.text.match(/\*\*/g).length, 2);
    assert.equal(a.steps[0].rules.includes('A-element-count'), true);
  }
  assert.match(R.RULES['T-tengod'].says, /식신·상관/);
});

test('focus chips, mixed relations and upper periods expose the chosen rule', () => {
  const b = birth('1990-05-15', '08:30'), P = C.saju(b);
  const A = R.readLuck(P, b, 'm', kst('2026-12-06', '10:00'));
  const area = (period, key) => period.fortune.areas.find(a => a.key === key);
  const facts = (a, step) => Object.fromEntries(a.steps[step].facts.map(f => [f.k, f.v]));
  assert.equal(facts(area(A.month, 'love'), 1)['일지와 천간의 공통 십신 그룹'], '인성');
  assert.equal(facts(area(A.month, 'love'), 2)['맡은 십신'], '재성');
  assert.equal(facts(area(A.today, 'health'), 1)['원국 겉 오행'], '목 0개');
  assert.equal(facts(area(A.today, 'love'), 1)['강약'], '신강 56%');
  assert.ok(area(A.today, 'money').steps[1].rules.includes('C-meaning-again:money:4'));
  assert.equal(facts(area(A.today, 'money'), 1)['이번 대운'], '갑신 편재');
  const mixed = birth('1930-06-06', ''), L = R.readLuck(C.saju(mixed), mixed, 'f', kst('2024-11-23', '01:53'));
  const a = area(L.dae.now, 'money');
  assert.equal(facts(a, 1)['월지와 관계'], '육합 형');
  assert.equal(facts(a, 1)['세기에 반영'], '형 −1');
  assert.match(a.steps[1].text, /육합도 있지만.*형을 우선/);
  assert.equal(a.verdict.rule, 'C-caution:money');
  assert.equal(a.score.value, 2);
});

test('chosen traditional table and modulo formulas retain their edge cases', () => {
  assert.equal(C.saju({ y: 2025, m: 1, d: 20 }).month.stem, 3);
  assert.equal(C.pillarName(C.hourPillar(0, 10)), '갑술');
  assert.ok(C.shinsal(chart('1985-05-23', '04:47')).some(s => s.key === '괴강'));
  assert.deepEqual(C.HIDDEN[5], [4, 6, 2]);
  assert.equal(C.strength(chart('1983-06-16', '16:25')).yong, 1);
  assert.equal(C.strength(chart('1993-04-15', '12:17')).level, 1);
  assert.equal(C.strength(chart('1993-04-15', '')).level, 0);
  const unknown = birth('2024-02-04', '');
  assert.equal(C.saju(unknown).hour, null);
  assert.deepEqual(pillars(C.saju(unknown)), pillars(chart('2024-02-04', '12:00')));
  assert.ok(R.birthNotes(unknown).some(line => line.includes('정오') && line.includes('대운')));
});
