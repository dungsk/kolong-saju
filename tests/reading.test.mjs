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
    for (const k of ['theme', 'good', 'care', 'try', 'work', 'money', 'people']) assert.ok(t.period[k], k);
    assert.ok(t.todayCare.includes('→') && t.period.care.includes('→'), 'care lines end in an action');
  }
  for (const k of C.SHINSAL) assert.ok(T.SHINSAL_TEXT[k], k);
  for (const k of ['합', '육합', '삼합', '충', '형', '해']) assert.ok(T.LINK_LOVE[k], k);
  for (const kind of ['충', '육합', '삼합', '합', '형', '해']) for (const seat of '년월일시') assert.ok(T.LINK_PASS[kind][seat], kind + seat);
});

test('profile -> birth: solar, lunar, leap, -30 minutes', () => {
  assert.deepEqual(R.birthOf({ date: '1990-05-15', time: '08:30' }), { y: 1990, m: 5, d: 15, h: 8, min: 30 });
  assert.deepEqual(R.birthOf({ cal: 'lunar', ldate: '2023-02-10', leap: true, time: '' }), { y: 2023, m: 3, d: 31, h: null, min: 0 });
  const fixed = R.birthOf({ date: '1990-05-15', time: '00:10', fix: true });
  assert.deepEqual(fixed, { y: 1990, m: 5, d: 15, h: 0, min: 10, fix: true });
  assert.deepEqual(C.saju(fixed).day, C.saju({ y: 1990, m: 5, d: 14, h: 23, min: 40 }).day);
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
    for (const k of ['today', 'month', 'year']) assert.equal(luck[k].fortune.areas.length, T.LUCK_AREAS.length);
    if (luck.dae && luck.dae.now) assert.equal(luck.dae.now.fortune.areas.length, T.LUCK_AREAS.length);
  }
});

test('particles follow the last syllable', () => {
  assert.equal(R.josa('봄', '이', '가'), '봄이');
  assert.equal(R.josa('환절기', '이', '가'), '환절기가');
  assert.equal(R.josa('재주', '이랑', '랑'), '재주랑');
});

test('AI-style marks are not in the texts (korean-humanizer rules)', () => {
  const all = JSON.stringify(T);
  for (const w of ['·', '—', '–', '선사', '자리매김', '다채로운', '진정한', '되어지', '결론적으로', '시사하는', '혁신적', '궁극적']) assert.ok(!all.includes(w), w);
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

/* ---------- 운세: 기간 x 운 ---------- */
const sentences = t => t.replace(/\*\*/g, '').split(/(?<=[.!?])\s+/).filter(Boolean);
const marks = t => (t.match(/\*\*/g) || []).length;
const KINDS = ['today', 'month', 'year', 'dae'];
// AI-style tells in the finished sentences (korean-humanizer): a comma right after a connective ending, stiff phrases
const AI_TELL = [/(?:이라|라|고|며|면서|지만|어서|아서), /, /결론적으로|시사하는|혁신적|궁극적|다채로운|진정한|되어지/];
const STEP_LABELS = ['근거', '작용', '예측', '할 일'];
const LINK_SEAT = { money: '월', work: '월' };
// k = { P, X } lets the check recompute what the chips claim straight from core.js
function checkReading(a, where, k) {
  const s = JSON.stringify(a);
  assert.ok(!s.includes('undefined') && !s.includes('NaN') && !/\{\w/.test(a.text), where + ': ' + a.text);
  assert.deepEqual(a.steps.map(x => x.label), STEP_LABELS, where);
  for (const x of a.steps) {
    assert.ok(sentences(x.text).length >= 1 && !x.text.includes('**'), where + ' ' + x.label + ': ' + x.text);
    assert.ok(x.facts.every(f => f.k && f.v && f.v.trim()), where + ' ' + x.label + ' facts');
    for (const id of x.rules) assert.ok(R.RULES[id.split(':')[0]], where + ' unknown rule ' + id);
  }
  assert.ok(a.steps[0].facts.length >= 1 && a.steps[1].facts.length >= 3, where + ' basis and effect show computed values');
  assert.ok(sentences(a.steps[0].text).length >= 2, where + ' basis has a chart fact: ' + a.steps[0].text);
  const n = sentences(a.text).length;
  assert.ok(n >= 7 && n <= 17, where + ' has ' + n + ' sentences: ' + a.text);
  assert.equal(marks(a.text), 2, where + ' needs exactly one ** pair (the verdict): ' + a.text);
  assert.ok(/^\*\*[^*]+\*\*$/.test(a.verdict.text) && a.verdict.parts.length === 1 && a.verdict.parts[0].em, where + ' verdict: ' + a.verdict.text);
  const sum = a.score.terms.reduce((x, t) => x + t.delta, 0);
  assert.equal(a.score.raw, sum, where + ' raw score = its terms');
  assert.equal(a.score.value, Math.max(1, Math.min(5, sum)), where + ' score = its terms');
  assert.ok(a.score.label, where);
  for (const re of AI_TELL) assert.ok(!re.test(a.text.replace(/\*\*/g, '')), where + ' AI tell ' + re + ': ' + a.text);
  if (!k) return;
  // the chips and the rule ids agree with a fresh calculation
  const ds = k.P.day.stem, god = C.tenGod(ds, k.X.stem), eff = Object.fromEntries(a.steps[1].facts.map(f => [f.k, f.v]));
  assert.equal(eff['천간 십신'], C.TEN_GODS[god], where);
  assert.equal(eff['지지 십신'], C.TEN_GODS[C.tenGodB(ds, k.X.branch)], where);
  assert.equal(a.steps[1].facts[0].v, C.pillarName(k.X), where);
  const cautious = a.score.terms[2].delta < 0 || a.score.value <= 2;
  assert.equal(a.verdict.rule, cautious ? 'C-caution:' + a.key : 'C-predict:' + a.key + ':' + god, where);
  assert.equal(a.verdict.text, '**' + (cautious ? T.LUCK_CAUTION[a.key] : T.LUCK_PREDICT[a.key][god].split('**')[1]) + '**', where);
  assert.equal(a.score.terms[1].delta, T.LUCK_TONE[a.key][god], where + ' tone term');
  assert.equal(a.score.terms[3].delta, C.stemEl(k.X.stem) === C.strength(k.P).yong ? 1 : 0, where + ' yong term');
  const seat = LINK_SEAT[a.key] || '일', kinds = C.passingLinks(k.P, k.X).filter(l => l.seat === seat && l.part === '지').map(l => l.kind);
  assert.equal(eff[seat + '지와 관계'], kinds.length ? kinds.join(' ') : undefined, where + ' link chip');
  if (kinds.some(x => x !== '삼합 두 글자')) {
    const lk = kinds.some(x => ['충', '형', '해'].includes(x)) ? 'clash' : 'join';
    assert.equal(a.score.terms[2].delta, lk === 'join' ? 1 : -1, where + ' link term');
    assert.ok(a.steps[1].text.includes(R.fill(T.LUCK_LINK[a.key][lk], { seat: seat + '지' })) && a.steps[1].rules.includes('T-links'), where + ' link sentence');
  } else assert.equal(a.score.terms[2].delta, 0, where);
  if (a.steps[1].rules.includes('A-fit')) {
    const st = C.strength(k.P);
    assert.equal(eff['강약'], `${C.STRENGTH[st.level]} ${Math.round(st.ratio * 100)}%`, where + ' strength chip');
  }
  const when = a.steps[2].facts.find(f => f.k === '때');
  assert.ok(!when || a.steps[2].text.includes(when.v), where + ' time chip is in the prediction');
}
// no sentence repeats inside one period, and the six basis texts of one period are not the same
function checkPeriod(f, where) {
  const all = f.areas.flatMap(a => sentences(a.text.replace(/^\*\*[^*]+\*\*\. /, '')));
  const seen = new Set();
  for (const x of all) { assert.ok(!seen.has(x), where + ' repeats: ' + x); seen.add(x); }
  assert.equal(new Set(f.areas.map(a => a.steps[0].text)).size, f.areas.length, where + ' basis texts repeat across areas');
  assert.ok(f.summary && sentences(f.summary).length >= 1, where + ' summary');
  if (f.kind !== 'today') for (const a of f.areas) {
    assert.doesNotMatch(a.steps[3].text, /오늘/, where + ' keeps longer advice in its period');
  }
}
const fakeDae = (P, X) => ({ pillar: X, age: 33.4, startJd: C.jdOf(2020, 3, 1) });
// a chart whose day stem is ds (any of the 10 days from 2000-01-07, a 갑자 day)
const chartOf = ds => C.saju({ y: 2000, m: 1, d: 7 + ds, h: 9 });
test('운세: every period (4) x area (6) is filled for all 10 day stems x 10 ten gods', () => {
  const now = new Date(2026, 11, 2, 10);
  for (let ds = 0; ds < 10; ds++) {
    const P = chartOf(ds);
    assert.equal(P.day.stem, ds);
    for (let god = 0; god < 10; god++) {
      const X = C.pillar([...Array(60).keys()].find(i => C.tenGod(ds, i % 10) === god));
      const up = C.pillar((X.i + 7) % 60);
      for (const kind of KINDS) for (const sex of ['m', 'f', '']) {
        const ctx = { now, sex, top: up, mid: X, up: kind === 'dae' ? null : { kind: kind === 'today' ? 'month' : kind === 'month' ? 'year' : 'dae', X: up }, dae: fakeDae(P, up) };
        const f = R.readFortune(P, X, kind, ctx), where = kind + ' ds' + ds + ' god' + god + ' sex' + sex;
        assert.equal(f.god, god);
        assert.equal(f.areas.length, 6);
        for (const a of f.areas) checkReading(a, where + ' ' + a.key, { P, X });
        checkPeriod(f, where);
      }
    }
  }
});
test('운세: random births through readLuck, all four periods, and how much repeats', () => {
  let rnd = 3; const r = n => { rnd = (rnd * 1103515245 + 12345) % 2147483648; return rnd % n; };
  const count = new Map(); let total = 0, worst = 0, timed = 0, linked = 0;
  for (let i = 0; i < 300; i++) {
    const b = { y: 1940 + r(80), m: 1 + r(12), d: 1 + r(28), h: r(3) ? r(24) : null, min: r(60) }, P = C.saju(b);
    const now = new Date(2025 + r(2), r(12), 1 + r(28), r(24)), L = R.readLuck(P, b, ['m', 'f'][r(2)], now);
    const periods = [L.today, L.month, L.year, L.dae && L.dae.now].filter(Boolean).map(x => x.fortune);
    assert.ok(periods.length >= 3);
    const mine = [];
    for (const f of periods) {
      checkPeriod(f, 'random ' + f.kind);
      for (const a of f.areas) {
        checkReading(a, 'random ' + f.kind + ' ' + a.key);
        if (a.steps[2].facts.some(x => x.k === '때')) timed++;
        // 근거 is fixed by the chart (and shown as chips), so the repeat cap counts 작용, 예측, 할 일
        mine.push(...a.steps.slice(1).flatMap(x => sentences(x.text)));
      }
    }
    for (const f of [L.today, L.month].map(x => x.fortune)) linked += f.areas.some(a => /이번 달|올해|대운/.test(a.steps[1].text)) ? 1 : 0;
    // one person reading all four periods: at most 1 작용/예측/할 일 sentence in 5 is one they already read in another period
    const dup = 1 - new Set(mine).size / mine.length;
    worst = Math.max(worst, dup);
    for (const x of mine) { count.set(x, (count.get(x) || 0) + 1); total++; }
  }
  assert.ok(worst <= 0.2, 'one chart repeats ' + Math.round(worst * 100) + '% of its sentences across periods');
  // across 300 different people, no single sentence makes up more than 2% of everything shown
  const top = Math.max(...count.values());
  assert.ok(top / total <= 0.02, 'one sentence is ' + (top / total * 100).toFixed(1) + '% of all output');
  assert.ok(timed / total > 0, 'predictions name a time');
  assert.ok(linked >= 500, 'today and this month refer to the period above: ' + linked);
});
test('운세: 시간 계산 (오늘 시각, 이번 달 날짜, 올해 달, 대운 해)', () => {
  // 갑 day master, 재성 group (2): 무 기 stems
  const today = R.timesOf('today', C.pillar(0), 0, 2);       // 갑 day: 무진시 기사시 -> 7..11
  assert.equal(today, '오늘 오전 7시에서 11시 사이');
  const year = R.timesOf('year', C.pillar(42), 0, 2);        // 병 year: 경인월 start, 무 기 = 술 해월
  assert.equal(year, '올해 10월, 11월');
  const dae = R.timesOf('dae', C.pillar(0), 0, 2, { dae: { startJd: C.jdOf(2026, 3, 1) } });
  assert.equal(dae, '2028년, 2029년');                        // 무신 기유년
  const month = R.timesOf('month', C.pillar(0), 0, 2, { now: new Date(2026, 11, 8, 10) });
  assert.ok(/^12월 \d+일/.test(month), month);
});
test('규칙표: 운을 나누는 표와 자리는 앱의 해석으로 표시한다', () => {
  for (const [id, r] of Object.entries(R.RULES)) assert.ok(['tradition', 'app', 'copy'].includes(r.source) && r.name && r.says, id);
  for (const id of ['A-tone', 'A-key-group', 'A-link-seat', 'A-score', 'A-strength', 'A-yong', 'A-timing']) assert.equal(R.RULES[id].source, 'app', id);
});
test('emphasis marks split into pieces', () => {
  assert.deepEqual(R.splitEm('가 **나** 다'), [{ text: '가 ', em: false }, { text: '나', em: true }, { text: ' 다', em: false }]);
  assert.equal(R.fill('{a:이/가} {b:을/를} {c}', { a: '봄', b: '나무', c: 3 }), '봄이 나무를 3');
  assert.equal(R.fill('{a:이/가}', { a: '나' }), '내가');
});
test('오늘 해 볼 일: always exactly one fixed link', () => {
  const hrefs = new Set();
  for (let god = 0; god < 10; god++) for (let e = 1; e <= 5; e++) {
    const t = R.pickTodo(god, e);
    assert.ok(['../kolong-meditation/', '../kolong-diary/', '../kolong-walk/'].includes(t.href), t.href);
    assert.ok(t.label && t.why);
    hrefs.add(t.href);
  }
  assert.equal(hrefs.size, 3);
  assert.equal(R.pickTodo(4, 1).kind, 'rest');
  assert.equal(R.pickTodo(5, 4).kind, 'tidy');
  assert.equal(R.pickTodo(4, 4).kind, 'walk');
});
test('궁합 영역별: every random pair fills all areas', () => {
  let rnd = 5; const r = n => { rnd = (rnd * 1103515245 + 12345) % 2147483648; return rnd % n; };
  const keys = new Set();
  for (let i = 0; i < 300; i++) {
    const A = C.saju({ y: 1950 + r(70), m: 1 + r(12), d: 1 + r(28), h: r(24) }), B = C.saju({ y: 1950 + r(70), m: 1 + r(12), d: 1 + r(28) });
    const c = R.readCompat(A, B, ['나', '지수', '민준'][r(3)], '예시 친구');
    assert.equal(c.areas.length, T.COMPAT_AREAS.length);
    assert.ok(c.areas.length >= 4);
    for (const a of c.areas) {
      keys.add(a.key);
      const s = JSON.stringify(a);
      assert.ok(!s.includes('undefined') && !s.includes('NaN') && !/\{\w/.test(a.text), a.text);
      assert.ok(sentences(a.text).length >= 4, a.text);
      assert.ok(marks(a.text) === 2, a.text);
      assert.ok(!a.text.includes('나가 '), a.text);
    }
  }
  assert.deepEqual([...keys], ['nature', 'talk', 'clash', 'together']);
});
test('예시 프로필은 올바른 생일이고, 태어난 때 안내가 붙는다', () => {
  for (const k in R.SAMPLE) assert.ok(R.birthOf(R.SAMPLE[k]), k);
  assert.deepEqual(R.birthNotes({ y: 1990, m: 5, d: 15, h: 8, min: 30 }), []);
  assert.deepEqual(R.birthNotes({ y: 1990, m: 5, d: 15, h: null, min: 0 }), [T.BIRTH_NOTE.noTime]);
  assert.deepEqual(R.birthNotes({ y: 2024, m: 2, d: 4, h: 17, min: 0 }), [T.BIRTH_NOTE.nearTerm]);
});

// Text quality: particles glued to computed values (times, stems, ten gods, %), frames that repeat across areas.
// Fix a hit by giving the template a {key:with/without} particle instead of a fixed one.
const PARTICLE_ERRORS = [
  /(\d[년월일]|사이|전까지|\))으?로 봐/,                       // '2027년로 봐', '전까지로 봐'
  /\d[년월일](가|는|를|와|야|라)[ .,]/,                         // 년/월/일 end in a final consonant
  /(사이|전까지)(이|은|을|과|이야|이라)[ .,]/,
  /[갑을병정무기경신임계][금목](가|는|를|와|라|야|고)[ .,]/,     // 경금가, 갑목는
  /[갑을병정무기경신임계][수화토](이|은|을|과|이라|이야|이고)[ .,]/,
  /(비견|식신|상관|편관|정관|편인|정인)(가|는|를|와|로|야|라|고)[ .,]/,
  /(겁재|편재|정재)(이|은|을|과|으로|이야|이라|이고)[ .,]/,
  /%(이라|이야|으로|을|과|은)[ .,]/,
  /[{}]|\s{2}|\s\.|\.\./,
];
test('text quality: particles after computed values, no fixed-particle time sentence', () => {
  let rnd = 5; const r = n => { rnd = (rnd * 1103515245 + 12345) % 2147483648; return rnd % n; };
  let checked = 0;
  for (let i = 0; i < 200; i++) {
    const b = { y: 1940 + r(80), m: 1 + r(12), d: 1 + r(28), h: r(3) ? r(24) : null, min: r(60) }, P = C.saju(b);
    const L = R.readLuck(P, b, ['m', 'f', ''][r(3)], new Date(2024 + r(3), r(12), 1 + r(28), r(24)));
    for (const f of [L.today, L.month, L.year, L.dae && L.dae.now].filter(Boolean).map(x => x.fortune)) for (const a of f.areas) {
      const s = a.text.replace(/\*\*/g, '');
      for (const re of PARTICLE_ERRORS) assert.doesNotMatch(s, re, `${f.kind} ${a.key}: ${s}`);
      checked++;
    }
  }
  assert.ok(checked > 3000, 'cards checked: ' + checked);
  // the six areas end their time sentence differently, and none of them glue a fixed particle to {times}
  const when = Object.values(T.LUCK_WHEN);
  assert.equal(new Set(when.map(s => s.slice(-3))).size, when.length, 'LUCK_WHEN endings repeat');
  for (const s of when) assert.doesNotMatch(s, /\{times\}[가-힣]/, 'use {times:A/B}: ' + s);
  assert.equal(new Set(T.LUCK_LEAD.map(s => s.slice(0, 9))).size, T.LUCK_LEAD.length, 'LUCK_LEAD openings repeat');
});
test('particles skip closing brackets and read digits', () => {
  assert.equal(R.josa('2018년 세운 (3월 8일 19:47 전까지)', '이', '가'), '2018년 세운 (3월 8일 19:47 전까지)가');
  assert.equal(R.josa('16:01', '이', '가'), '16:01이');
  assert.equal(R.josa('16:02', '이', '가'), '16:02가');
});
