// Developer view (?dev=1): lays out values core.js and reading.js already computed, so a reading can be checked by hand.
// Pure (no DOM, no storage). Nothing here decides a reading; it only picks values and formats them. saju.js draws the result.
import * as C from './core.js';
import * as R from './reading.js';

// only "dev=1" turns it on; dev=0, dev=true, a bare dev and DEV=1 stay off
export const isDev = search => new URLSearchParams(search || '').get('dev') === '1';

export const SOURCE_LABEL = { tradition: '전통 명리 원리', app: '앱의 해석·단순화', copy: '연출용 문장' };
// rule ids may carry ':detail' (e.g. 'C-predict:money:4'); the part before the first ':' is the key
export function ruleInfo(id) {
  const key = id.split(':')[0], r = R.RULES[key];
  return { id, source: r ? `[${SOURCE_LABEL[r.source]}]` : '[규칙 표에 없음]', name: r ? r.name : '', says: r ? r.says : '' };
}

const PERIOD = { today: '일진', month: '월운', year: '세운', dae: '대운' };
const SEATS = [['hour', '시'], ['day', '일'], ['month', '월'], ['year', '년']];
const linkLabel = l => (l.group ? `${l.group} 삼합 (${l.seats.map(s => (s === '운' ? '기간 지지' : s + '지')).join('·')})` : `${l.seat}${l.part} ${l.kind}`);
const signed = n => (n < 0 ? String(n) : '+' + n);
const list = xs => (xs.length ? xs.join(', ') : '없음');

// {label: value} -> rows; empty values read '없음', booleans '예' / '아니오'
export const stateRows = o => Object.entries(o).map(([k, v]) => [k, v === true ? '예' : v === false ? '아니오' : v == null || v === '' ? '없음' : String(v)]);

// the chart itself: pillars, day master, element count, simplified strength with its seats, helpful element
export function devNatal(P) {
  const st = C.strength(P), count = C.elementCount(P), ds = P.day.stem;
  return {
    natal: [
      ['네 기둥 (시 일 월 년)', SEATS.map(([k, n]) => `${n} ${P[k] ? C.pillarName(P[k]) : '모름'}`).join(', ')],
      ['일간', `${C.STEMS[ds]} (${C.ELEMENTS[C.stemEl(ds)]})`],
      ['오행 개수', C.ELEMENTS.map((e, i) => `${e} ${count[i]}`).join(', ')],
      ['간이 강약', `${st.sup} / ${st.tot} = ${Math.round(st.ratio * 100)}% → ${C.STRENGTH[st.level]}`],
      ['간이 용신', C.ELEMENTS[st.yong]],
    ],
    strength: st.items.map(x => [x.at + (x.w > 1 ? ` ×${x.w}` : ''), C.ELEMENTS[x.el], x.help ? `+${x.w}` : '0']),
  };
}

// P: C.saju(birth), luck: R.readLuck(...), kind: the period tab on screen.
// Returns rows of [label, value] and per-area blocks; every value is a non-empty string.
export function devPanel(P, luck, kind) {
  const daeNow = luck.dae && luck.dae.now;
  const X = { today: luck.today.pillar, month: luck.month.pillar, year: luck.year.pillar, dae: daeNow ? daeNow.pillar : null };
  const F = { today: luck.today.fortune, month: luck.month.fortune, year: luck.year.fortune, dae: daeNow ? daeNow.fortune : null };
  const chain = Object.keys(PERIOD).map(k => [PERIOD[k], X[k] ? C.pillarName(X[k]) : '없음']);
  const f = F[kind], x = X[kind];
  const period = x && f ? [
    ['간지', `${C.pillarName(x)} (${C.pillarHanja(x)})`],
    ['천간 십신', f.period.godStem],
    ['지지 십신', f.period.godBranch],
    ['12운성', f.period.stage],
    ['원국과 관계', list([...new Set(C.passingLinks(P, x).map(linkLabel))])],
  ] : [];
  const areas = f ? f.areas.map(a => ({
    title: a.title,
    verdict: ruleInfo(a.verdict.rule),
    terms: a.score.terms.map((t, i) => [t.k, i ? signed(t.delta) : String(t.delta), t.rule]),
    total: `${a.score.raw}${a.score.raw !== a.score.value ? ` → ${a.score.value} (1~5로 맞춤)` : ''} ${a.score.label}`,
    steps: a.steps.map(s => ({ label: s.label, rules: s.rules.map(ruleInfo) })),
  })) : [];
  return { kindName: PERIOD[kind], ...devNatal(P), chain, period, areas };
}

// 궁합 of A (the person being viewed) and B (the partner): only R.compatScore values. No names.
const PART_RULES = { stemHap: 'T-links', stemChung: 'T-links', dayHap: 'T-links', dayChung: 'T-links', dayHyung: 'T-links', dayHae: 'T-links', zodiacHap: 'T-links', zodiacChung: 'T-links',
  dayHalf: 'A-trine', zodiacHalf: 'A-trine', supplyA: 'A-yong', supplyB: 'A-yong' };
export function devCompat(A, B) {
  const s = R.compatScore(A, B), ca = C.elementCount(A), cb = C.elementCount(B);
  const pair = (fa, fb) => `${fa(A)} / ${fb(B)}`;
  const rows = [
    ['일간 (A / B)', pair(P => C.STEMS[P.day.stem], P => C.STEMS[P.day.stem])],
    ['일간끼리', list(s.stemLinks)],
    ['서로 십신 (A→B / B→A)', `${C.TEN_GODS[s.godAB]} / ${C.TEN_GODS[s.godBA]}`],
    ['일지 (A / B)', pair(P => C.BRANCHES[P.day.branch], P => C.BRANCHES[P.day.branch])],
    ['일지끼리', list(s.dayLinks) + (s.dayLinks.includes('삼합 두 글자') ? ' (양끝 두 글자는 점수 없음)' : '')],
    ['띠 (A / B)', pair(P => C.ZODIAC[P.year.branch], P => C.ZODIAC[P.year.branch])],
    ['띠끼리', list(s.zodiacLinks) + (s.zodiacLinks.includes('삼합 두 글자') ? ' (양끝 두 글자는 점수 없음)' : '')],
    ['간이 용신 (A / B)', `${C.ELEMENTS[s.ya]} / ${C.ELEMENTS[s.yb]}`],
    ['오행 보완 B→A', `B의 ${C.ELEMENTS[s.ya]} ${cb[s.ya]}개 → ${signed(s.ab)}`],
    ['오행 보완 A→B', `A의 ${C.ELEMENTS[s.yb]} ${ca[s.yb]}개 → ${signed(s.ba)}`],
  ];
  const terms = [['기본', String(R.COMPAT_BASE), 'A-compat-score'],
    ...s.parts.map(p => [p.why, signed(p.points), `${PART_RULES[p.key]}, ${p.key.startsWith('supply') ? 'A-compat-supply' : 'A-compat-seat'}`])];
  const total = `${s.rawScore}${s.rawScore !== s.score ? ` → ${s.score} (${R.COMPAT_MIN}~${R.COMPAT_MAX}로 맞춤)` : ''}`;
  const ids = ['T-tengod', 'T-links', ...s.parts.map(p => PART_RULES[p.key]), 'A-compat-seat', 'A-compat-score', ...(s.ab || s.ba ? ['A-strength', 'A-yong', 'A-compat-supply'] : []), 'C-compat'];
  return { rows, terms, total, score: String(s.score), rules: [...new Set(ids)].map(ruleInfo) };
}
