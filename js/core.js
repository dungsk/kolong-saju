// Pure logic of 코롱이 사주: the four pillars from a birth date and time, five elements, today's relation.
// Civil input uses fixed UTC+9. Optional longitude correction only shifts the day/hour clock.

export const STEMS = '갑을병정무기경신임계', STEMS_H = '甲乙丙丁戊己庚辛壬癸';
export const BRANCHES = '자축인묘진사오미신유술해', BRANCHES_H = '子丑寅卯辰巳午未申酉戌亥';
export const ELEMENTS = ['목', '화', '토', '금', '수'];
export const ZODIAC = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
const BRANCH_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
export const stemEl = s => s >> 1;           // 갑을 목, 병정 화, 무기 토, 경신 금, 임계 수
export const branchEl = b => BRANCH_EL[b];
export const pillar = i => ({ i, stem: i % 10, branch: i % 12 });
export const pillarName = p => STEMS[p.stem] + BRANCHES[p.branch];
export const pillarHanja = p => STEMS_H[p.stem] + BRANCHES_H[p.branch];
const mod = (a, n) => ((a % n) + n) % n;

/* ---------- calendar ---------- */
// Julian day number of a Gregorian date (noon)
export function jdn(y, m, d) {
  const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}
// apparent longitude of the sun in degrees (low-precision formula, about 0.01 deg = some 15 minutes)
export function sunLongitude(jd) {
  const T = (jd - 2451545) / 36525, r = Math.PI / 180;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * r;
  const C = (1.914602 - 0.004817 * T) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const om = (125.04 - 1934.136 * T) * r;
  return mod(L0 + C - 0.00569 - 0.00478 * Math.sin(om), 360);
}
// Korean local time -> Julian date (UT)
export const jdOf = (y, m, d, h = 12, min = 0) => jdn(y, m, d) - 0.5 + (h - 9 + min / 60) / 24;
const UNIX_JD = 2440587.5, DAY_MS = 86400000, KST_MS = 9 * 3600000;
export const jdNow = date => +date / DAY_MS + UNIX_JD;
export function koreanFields(date) {
  const d = new Date(+date + KST_MS);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), min: d.getUTCMinutes() };
}
export const koreanJdn = jd => Math.floor(jd + 0.875);
const birthJd = b => b.h == null ? jdOf(b.y, b.m, b.d) : jdOf(b.y, b.m, b.d, b.h, b.min ?? 0);
// KASI (한국천문연구원) published 절기 minutes, KST, 'DDHHMM' for months 1..12 (소한, 입춘 .. 대설).
// Source: astro.kasi.re.kr/kor/life/post/calendarData?year=YYYY, read 2026-12-06; the page serves 2021..2028 only.
const KASI_TERMS = {
  2021: '051223 032359 051754 042235 051547 051952 070605 071554 071853 081039 071359 070657',
  2022: '051814 040551 052344 050420 052126 060126 071138 072129 080032 081622 071945 071246',
  2023: '060005 041143 060536 051013 060319 060718 071731 080323 080627 082216 080136 071833',
  2024: '060549 041727 051123 041602 050910 051310 062320 070909 071211 080400 070720 070017',
  2025: '051133 032310 051707 042149 051457 051857 070505 071452 071752 080941 071304 070605',
  2026: '051723 040502 052259 050340 052049 060048 071057 072043 072341 081529 071852 071153',
  2027: '052310 041046 060440 050917 060225 060626 071637 080227 080528 082117 080039 071738',
  2028: '060455 041631 051025 041503 050812 051216 062230 070821 071122 080309 070627 062325',
};
export const KASI_TERM_YEARS = Object.keys(KASI_TERMS).map(Number);
// Boundary instant of the 절기 opening month m of year y, always on a whole KST minute: the published
// KASI minute when the table has the year, else the high-precision instant rounded to the nearest minute.
// An input at that minute or later is in the new term.
export function solarTerm(y, m) {
  const k = KASI_TERMS[y];
  if (k) { const s = k.slice((m - 1) * 7); return jdOf(y, m, +s.slice(0, 2), +s.slice(2, 4), +s.slice(4, 6)); }
  const row = TERM_ROWS[y - FIRST_TERM_YEAR];
  if (!row) throw new RangeError('Solar term year outside table');
  const start = (m - 1) * 5;
  return jdn(y, 1, 1) - 0.5 + Math.round(parseInt(row.slice(start, start + 5), 36) / 60) / 1440;
}
const TERM_EPS = 1e-8; // under 1 ms: absorbs float noise so "the same minute" counts as reached
function termMonth(jd) {
  const { y, m } = fromJdn(koreanJdn(jd));
  if (jd >= solarTerm(y, m) - TERM_EPS) return { y, m };
  return m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 };
}

/* ---------- calendar helpers ---------- */
// Gregorian date of a Julian day number
export function fromJdn(J) {
  const a = J + 32044, b = Math.floor((4 * a + 3) / 146097), c = a - Math.floor(146097 * b / 4);
  const d = Math.floor((4 * c + 3) / 1461), e = c - Math.floor(1461 * d / 4), m = Math.floor((5 * e + 2) / 153);
  return { y: 100 * b + d - 4800 + Math.floor(m / 10), m: m + 3 - 12 * Math.floor(m / 10), d: e - Math.floor((153 * m + 2) / 5) + 1 };
}
// move a local date-time by some minutes (used for the "서울 기준 -30분" correction; may change the day)
export function shiftMinutes(t, delta) {
  if (t.h == null) return t;
  let mins = t.h * 60 + (t.min || 0) + delta, J = jdn(t.y, t.m, t.d);
  J += Math.floor(mins / 1440); mins = mod(mins, 1440);
  return { ...fromJdn(J), h: Math.floor(mins / 60), min: mins % 60 };
}

/* ---------- Korean lunar calendar 1900..2049 ---------- */
// Generated from the KASI (한국천문연구원) table via the korean-lunar-calendar package (MIT).
// Per lunar year, 4 chars: leap month (hex, 0 = none) + month lengths as base36 bits (bit i set = month i has 30 days,
// months in order, the leap month right after its normal month). Lunar 1900-01-01 = solar 1900-01-31.
const LUNAR = '84ia01g202w554ei018r023f447q012i028p24lu01g265d10279021753ob023x012i229502ax75ea02oi02lh557101ue00j944a501ck02p525ua02vm62li010n021j53p2025601ck32w901ft74gj0237010r621n01v1029645ec02as0289258z0239746j010t023x548a02pe02p035s902mi8591023a011y6245025101ci42w502w502tm32hi023f747q012i028p54lu01g201et44ej021783or00j1012j629502p502oi45d102lha571021i00ja64a501ck02p555ua02vm02li321i021j83p2028q01ck52x501ft01ar446f010r021n247u00oa75ed02as0289558z0239010t321p023x94a2015e02p155sa02mi0239446l011y024524a201ci62w502w502tm52hi02hn012232510295b4lu01g2027964ej021700x75123012l029525ea02oi75r902lh0219543100ja014l';
const LUNAR_BASE = 2415051; // jdn(1900, 1, 31)
function lunarMonths(y) {
  const s = LUNAR.slice((y - 1900) * 4, (y - 1900) * 4 + 4), leap = parseInt(s[0], 16), bits = parseInt(s.slice(1), 36);
  const out = [];
  for (let i = 0, m = 1; i < (leap ? 13 : 12); i++) {
    const isLeap = !!leap && i === leap;
    out.push({ m: isLeap ? leap : m, leap: isLeap, len: (bits >> i) & 1 ? 30 : 29 });
    if (!isLeap) m++;
  }
  return out;
}
export const leapMonthOf = y => (y >= 1900 && y <= 2049 ? parseInt(LUNAR[(y - 1900) * 4], 16) : 0);
// lunar date -> solar {y, m, d}, or null if there is no such day
export function lunarToSolar(y, m, d, leap = false) {
  if (!(y >= 1900 && y <= 2049)) return null;
  let J = LUNAR_BASE;
  for (let yy = 1900; yy < y; yy++) for (const x of lunarMonths(yy)) J += x.len;
  for (const x of lunarMonths(y)) {
    if (x.m === m && x.leap === !!leap) return d >= 1 && d <= x.len ? fromJdn(J + d - 1) : null;
    J += x.len;
  }
  return null;
}

/* ---------- the four pillars ---------- */
// year starts at 입춘 (sun at 315 deg); months start every 30 deg from 입춘 (인월); the day changes at midnight
export function saju(birth) {
  const clock = birth.fix ? shiftMinutes(birth, -30) : birth;
  const { y, m, d, h = null, min = 0 } = clock;
  const p = periodPillars(birthJd(birth));
  const day = pillar(mod(jdn(y, m, d) + 49, 60));
  const hour = h == null ? null : hourPillar(day.stem, Math.floor((h * 60 + min + 60) / 120) % 12);
  return { ...p, day, hour };
}
function periodPillars(jd) {
  const { y, m } = termMonth(jd);
  const sy = m === 1 ? y - 1 : y;
  const year = pillar(mod(sy - 4, 60));
  const k = mod(m - 2, 12); // 0 = 인월
  const mStem = mod((year.stem % 5) * 2 + 2 + k, 10), mBranch = (2 + k) % 12;
  const month = { i: sexIndex(mStem, mBranch), stem: mStem, branch: mBranch };
  return { year, month, sajuYear: sy };
}
// index 0..59 of a stem/branch pair (they always share parity)
export const sexIndex = (s, b) => mod(6 * s - 5 * b, 60);

// how many of each element among the stems and branches (8 letters, or 6 without the hour)
export function elementCount(p) {
  const c = [0, 0, 0, 0, 0];
  for (const x of [p.year, p.month, p.day, p.hour]) if (x) { c[stemEl(x.stem)]++; c[branchEl(x.branch)]++; }
  return c;
}

/* ---------- relations to the day master (일간) ---------- */
// 0 비겁 (same), 1 식상 (I feed it), 2 재성 (I hold it), 3 관성 (it holds me), 4 인성 (it feeds me)
export function relation(dayStem, otherStem) {
  return mod(stemEl(otherStem) - stemEl(dayStem), 5);
}
export const RELATIONS = ['비겁', '식상', '재성', '관성', '인성'];
export const todayPillar = date => pillar(mod(koreanJdn(jdNow(date)) + 49, 60));
// a stable pick for the day, so the same day shows the same words
export const dayPick = (n, seed) => mod(Math.floor(seed * 9301 + 49297) % 233280, n);

/* ---------- 십신 (ten gods): what each letter is to the day master ---------- */
export const TEN_GODS = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
export const TEN_GODS_H = ['比肩', '劫財', '食神', '傷官', '偏財', '正財', '偏官', '正官', '偏印', '正印'];
// hidden stems (지장간) of each branch, the main one (본기) last
export const HIDDEN = [[8, 9], [9, 7, 5], [4, 2, 0], [0, 1], [1, 9, 4], [4, 6, 2], [2, 5, 3], [3, 1, 5], [4, 8, 6], [6, 7], [7, 3, 4], [4, 0, 8]];
export const mainStem = b => HIDDEN[b][HIDDEN[b].length - 1];
// 0..9 index into TEN_GODS; group = index >> 1 (비겁 식상 재성 관성 인성)
export const tenGod = (ds, s) => relation(ds, s) * 2 + (ds % 2 !== s % 2 ? 1 : 0);
export const tenGodB = (ds, b) => tenGod(ds, mainStem(b));
// the seven letters around the day master, with where they sit
export function letters(P) {
  const out = [], ds = P.day.stem;
  for (const [k, name] of [['year', '년'], ['month', '월'], ['day', '일'], ['hour', '시']]) {
    const x = P[k]; if (!x) continue;
    if (k !== 'day') out.push({ at: name + '간', god: tenGod(ds, x.stem), el: stemEl(x.stem) });
    out.push({ at: name + '지', god: tenGodB(ds, x.branch), el: branchEl(x.branch) });
  }
  return out;
}
// how many of each ten-god group (0..4), month branch counted twice (월령 is the strongest seat)
export function godGroups(P) {
  const g = [0, 0, 0, 0, 0];
  for (const l of letters(P)) g[l.god >> 1] += l.at === '월지' ? 2 : 1;
  return g;
}

/* ---------- 12운성 (twelve life stages of the day master on a branch) ---------- */
export const STAGES = ['장생', '목욕', '관대', '건록', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'];
const BIRTH = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3]; // 장생 branch of each stem; yang stems go forward, yin stems backward
export const stage = (s, b) => (s % 2 === 0 ? mod(b - BIRTH[s], 12) : mod(BIRTH[s] - b, 12));
export const STAGE_ENERGY = [4, 3, 4, 5, 5, 3, 2, 2, 2, 1, 2, 3];

/* ---------- 합 충 형 해 ---------- */
const PUNISH = [[2, 5], [5, 8], [2, 8], [1, 10], [10, 7], [1, 7], [0, 3]];
const SELF_PUNISH = [4, 6, 9, 11];
export const GROUP_EL = [4, 3, 1, 0]; // 삼합 group (branch % 4) -> element: 신자진 수, 사유축 금, 인오술 화, 해묘미 목
// Only pairs containing the middle branch (왕지) count as 반합.
const TRINE_PEAKS = [0, 9, 6, 3];
export function branchLinks(a, b) {
  const r = [];
  if (a !== b && mod(a + b, 12) === 1) r.push('육합');
  if (a !== b && a % 4 === b % 4) r.push([a, b].includes(TRINE_PEAKS[a % 4]) ? '반합' : '삼합 두 글자');
  if (mod(a - b, 12) === 6) r.push('충');
  if (a === b ? SELF_PUNISH.includes(a) : PUNISH.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) r.push('형');
  if (a !== b && mod(a + b, 12) === 7) r.push('해');
  return r;
}
export function stemLinks(a, b) {
  const lo = Math.min(a, b), hi = Math.max(a, b), r = [];
  if (hi - lo === 5) r.push('합');
  if (hi - lo === 6 && lo <= 3) r.push('충');
  return r;
}
const SEATS = [['year', '년'], ['month', '월'], ['day', '일'], ['hour', '시']];
function trineSeats(entries) {
  const groups = [];
  for (let group = 0; group < 4; group++) {
    const matches = entries.filter(([, branch]) => branch % 4 === group);
    if (new Set(matches.map(([, branch]) => branch)).size === 3) groups.push(matches.map(([seat]) => seat));
  }
  return groups;
}
const trinePair = kind => kind === '반합' || kind === '삼합 두 글자';
export function natalLinks(P) {
  const out = [], have = SEATS.filter(([k]) => P[k]);
  const groups = trineSeats(have.map(([key, seat]) => [seat, P[key].branch]));
  for (let i = 0; i < have.length; i++) for (let j = i + 1; j < have.length; j++) {
    const [ka, a] = have[i], [kb, b] = have[j];
    for (const kind of stemLinks(P[ka].stem, P[kb].stem)) out.push({ a, b, part: '간', kind });
    for (const kind of branchLinks(P[ka].branch, P[kb].branch)) {
      if (!trinePair(kind) || !groups.some(seats => seats.includes(a) && seats.includes(b))) out.push({ a, b, part: '지', kind });
    }
  }
  for (const seats of groups) out.push({ seats, part: '지', kind: '삼합' });
  return out;
}
// what a passing pillar (today, this month, this year, a 대운) does to the natal chart
export function passingLinks(P, X) {
  const out = [], entries = SEATS.filter(([key]) => P[key]).map(([key, seat]) => [seat, P[key].branch]);
  const full = entries.some(([, branch]) => branch === X.branch)
    ? null : trineSeats([...entries, ['운', X.branch]]).find(seats => seats.includes('운'));
  for (const [k, seat] of SEATS) if (P[k]) {
    for (const kind of branchLinks(X.branch, P[k].branch)) {
      if (!trinePair(kind) || !full?.includes(seat)) out.push({ seat, part: '지', kind });
    }
    if (full?.includes(seat)) {
      const peak = TRINE_PEAKS[X.branch % 4];
      const group = [-4, 0, 4].map(offset => BRANCHES[mod(peak + offset, 12)]).join('');
      out.push({ seat, seats: full, group, part: '지', kind: '삼합' });
    }
    for (const kind of stemLinks(X.stem, P[k].stem)) out.push({ seat, part: '간', kind });
  }
  return out;
}

/* ---------- 신살 (a few well-known stars) ---------- */
const DOHWA = [9, 6, 3, 0], YEOKMA = [2, 11, 8, 5], HWAGAE = [4, 1, 10, 7];
const GWIIN = [[1, 7], [0, 8], [11, 9], [11, 9], [1, 7], [0, 8], [1, 7], [2, 6], [5, 3], [5, 3]];
const MUNCHANG = [5, 6, 8, 9, 8, 9, 11, 0, 2, 3];
const YANGIN = { 0: 3, 2: 6, 4: 6, 6: 9, 8: 0 };
const GOEGANG = ['경진', '경술', '임진', '임술', '무술'];
export const SHINSAL = ['도화', '역마', '화개', '천을귀인', '문창귀인', '양인', '괴강'];
export function shinsal(P) {
  const seats = SEATS.filter(([k]) => P[k]), found = new Map();
  const mark = (key, seat) => { if (!found.has(key)) found.set(key, []); if (!found.get(key).includes(seat)) found.get(key).push(seat); };
  for (const base of ['year', 'day']) {
    const g = P[base].branch % 4;
    for (const [k, seat] of seats) {
      if (k === base) continue;
      const b = P[k].branch;
      if (b === DOHWA[g]) mark('도화', seat);
      if (b === YEOKMA[g]) mark('역마', seat);
      if (b === HWAGAE[g]) mark('화개', seat);
    }
  }
  const ds = P.day.stem;
  for (const [k, seat] of seats) {
    const b = P[k].branch;
    if (GWIIN[ds].includes(b)) mark('천을귀인', seat);
    if (MUNCHANG[ds] === b) mark('문창귀인', seat);
    if (YANGIN[ds] === b) mark('양인', seat);
  }
  if (GOEGANG.includes(STEMS[ds] + BRANCHES[P.day.branch])) mark('괴강', '일');
  return SHINSAL.filter(k => found.has(k)).map(k => ({ key: k, seats: found.get(k) }));
}

/* ---------- strength of the day master and the helpful element (simplified 용신) ---------- */
// ratio of support (same element + the one feeding it) over all seats; the month branch weighs 3
export function strength(P) {
  const de = stemEl(P.day.stem), items = []; let sup = 0, tot = 0;
  // items only records each seat as it is added (shown by the ?dev=1 panel); it does not change the sum
  const add = (at, e, w) => { tot += w; const r = mod(e - de, 5), help = r === 0 || r === 4; if (help) sup += w; items.push({ at, el: e, w, help }); };
  for (const [k, n] of [['year', '년'], ['month', '월'], ['hour', '시']]) if (P[k]) add(n + '간', stemEl(P[k].stem), 1);
  for (const [k, n] of [['year', '년'], ['day', '일'], ['hour', '시']]) if (P[k]) add(n + '지', branchEl(P[k].branch), 1);
  add('월지', branchEl(P.month.branch), 3);
  const ratio = sup / tot, level = ratio >= 0.55 ? 2 : ratio <= 0.4 ? 0 : 1;
  const c = elementCount(P), byRel = rels => rels.map(r => mod(de + r, 5)).reduce((best, e) => (c[e] < c[best] ? e : best));
  const yong = level === 2 ? byRel([1, 2, 3]) : level === 0 ? byRel([4, 0]) : [0, 1, 2, 3, 4].reduce((best, e) => (c[e] < c[best] ? e : best));
  return { ratio, level, yong, sup, tot, items };
}
export const STRENGTH = ['신약', '중화', '신강'];

/* ---------- 대운 (ten-year periods) ---------- */
const YEAR_DAYS = 365.2425;
export const DAE_DAYS = 10 * YEAR_DAYS;
// Julian date of the previous (dir -1) or next (dir 1) 절기 (sun at 15 + 30k degrees) from jd
export function termJd(jd, dir) {
  const { y, m } = termMonth(jd);
  return dir < 0 ? solarTerm(y, m) : m === 12 ? solarTerm(y + 1, 1) : solarTerm(y, m + 1);
}
// sex: 'm' | 'f'. Returns { forward, startAge (years, 만), list: [{age, startJd, pillar}] } or null without sex
export function daewoon(P, birth, sex) {
  if (sex !== 'm' && sex !== 'f') return null;
  const forward = (P.year.stem % 2 === 0) === (sex === 'm');
  const bj = birthJd(birth);
  const days = Math.abs(termJd(bj, forward ? 1 : -1) - bj);
  const start = bj + days * YEAR_DAYS / 3; // 3 days of the calendar = 1 year of life
  const list = [];
  for (let i = 1; i <= 9; i++) {
    const at = start + (i - 1) * DAE_DAYS;
    list.push({ age: (at - bj) / YEAR_DAYS, startJd: at, endJd: start + i * DAE_DAYS, pillar: pillar(mod(P.month.i + (forward ? i : -i), 60)) });
  }
  return { forward, startAge: (start - bj) / YEAR_DAYS, list };
}
// -1 before the first or after the ninth period.
export const daewoonAt = (D, jd) => D.list.findIndex(x => x.startJd <= jd && jd < x.endJd);

/* ---------- a passing pillar read against the chart ---------- */
// energy 1..5: the day master's life stage on that branch, +1 when it brings the helpful element, -1 when it clashes my day/month
export function passing(P, X, yong) {
  const ds = P.day.stem, links = passingLinks(P, X);
  const yongHit = (stemEl(X.stem) === yong ? 1 : 0) + (branchEl(X.branch) === yong ? 1 : 0);
  const clash = links.some(l => l.part === '지' && l.kind === '충' && (l.seat === '일' || l.seat === '월'));
  const energy = Math.max(1, Math.min(5, STAGE_ENERGY[stage(ds, X.branch)] + (yongHit ? 1 : 0) - (clash ? 1 : 0)));
  return { god: tenGod(ds, X.stem), godB: tenGodB(ds, X.branch), stage: stage(ds, X.branch), links, yongHit, clash, energy };
}
// hour pillar of a given day stem at branch b
export const hourPillar = (dayStem, b) => { const s = mod((dayStem % 5) * 2 + b, 10); return { i: sexIndex(s, b), stem: s, branch: b }; };
// the year and month pillars running now (solar-term based)
export function nowPillars(date) {
  return { ...periodPillars(jdNow(date)), day: todayPillar(date) };
}

/* ---------- dates ---------- */
export const pad = n => String(n).padStart(2, '0');
export const ymd = date => {
  const { y, m, d } = koreanFields(date);
  return `${y}-${pad(m)}-${pad(d)}`;
};
export const today = () => ymd(new Date());
/* ---------- sync: a collection is split into Drive files by fileOf(key, value) ---------- */
export function itemsOfFile(map, f, fileOf) { const o = {}; for (const k in map) if (fileOf(k, map[k]) === f) o[k] = map[k]; return o; }
// Last writer wins per item (a deletion is an item too: {deleted, updated}).
// Mutates map. changed: local data took something from remote. push: remote lacks something newer we have.
export function mergeFile(map, f, remote, fileOf) {
  let changed = false, push = false;
  for (const k in remote) {
    const r = remote[k], l = map[k];
    if (!r || typeof r.updated !== 'number') continue;
    if (!l || r.updated > l.updated) { map[k] = r; changed = true; }
    else if (l.updated > r.updated) push = true;
  }
  for (const k in map) if (fileOf(k, map[k]) === f && !(k in remote)) push = true;
  return { changed, push };
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// hours between a birth and the nearest 절기 (month boundary). Without a birth time, measured from noon.
export function termGapHours(b) {
  const jd = birthJd(b);
  return Math.min(jd - termJd(jd, -1), termJd(jd, 1) - jd) * 24;
}

// BEGIN GENERATED SOLAR TERMS (Astronomy Engine 2.1.19, MIT, Don Cross)
// UTC seconds after Jan 1, base 36, five digits per monthly solar term.
// Regenerate with _orca/saju-v2/verify/generate-terms.mjs.
const FIRST_TERM_YEAR = 1899;
const TERM_ROWS = [
  '08csm1qyz73a3r84u32b6f15980svt9n0nxb963dcurg0efgwpfz7pshi6bi',
  '08sux1reyb3ajok4uizj6fh3o818wy9ngt9b9mcocv7s8efxa9fzo2bhiml2',
  '099131rv2p3azud4uza26fxjx81pgg9nxcdba2spcvo4uegdm8g04gyhj33m',
  '09pma1sbno3bgby4vflp6gdo7825cn9od0wbaiczcw3plegtbgg0kdihjj86',
  '0a5wu1ss0d3bwmi4vvrn6gtqm82lfx9ot8ubayq9cwk6meh9tbg10tshjzm7',
  '0am951t8br3ccxm4wc2u6ha29831t39p9onbbf7rcx0nmehq7yg1h52hkfup',
  '097t61rty13ayns4uxw36fvv181ngr9nv5fba0jfcvlwmegbgjg02eqhj163',
  '09nuo1sa2e3bevt4ve846gcaj823xn9obl3bagxpcw2bhegrxqg0iythjhrn',
  '0a4es1sqhz3bv534vuba6gs9k82jvb9oriubawvzcwibkeh80qg0z4hhjxyq',
  '0aklg1t6mf3cb6e4waa16h87v82zw69p7ohbbd4rcwyjieho58g1f58hkdx7',
  '095vy1rrz03awmf4uvuc6ftwj81lo39nthyb9yxzcvka4eg9sdg00qehiziw',
  '09m7z1s8di3bd174vc5f6g9zy821hs9o92ybaef5cvzt1egpffg0ghdhjfcl',
  '0a2391so9e3bswt4vrzr6gpsu82hb99op04baui0cwg21eh5sgg0wu2hjvkt',
  '0ai501t45l3c8qs4w7vs6h5ts82xhf9p5a9bbatrcwwdnehm3rg1d51hkbuq',
  '093oz1rpnf3au784utbw6fr9h81iu89nqhab9vutcvhapeg70hfzy5dhix0o',
  '09jny1s5p13ba8u4v9c76g79h81yvz9o6ldbac0qcvxiiegnakg0einhjdhk',
  '0a06z1sm6p3bqky4vpfx6gn5382enk9omdubarwecwdhfeh3bog0ukmhjtk1',
  '0agag1t2bi3c6qb4w5k46h36g82umc9p2d0bb7y6cwtkjehjd8g1aihhk9ec',
  '091fv1rnk53as5p4ur7m6fp0g81gil9no7mb9tqhcvfbfeg53pfzw9bhiv5q',
  '09hvs1s40m3b8mh4v7n96g5bz81wme9o417ba9btcvuv1egkrfg0c3ehjb51',
  '09xxb1sk1e3bol34vnk56gl9482cml9ok69bapkrcwb65eh13ng0sfghjrf8',
  '0ae421t03z3c4kt4w3kn6h1ew82t0b9p0rgbb69dcwrskehhl5g18sthk7qw',
  '08zs61rlti3aqb84upam6fn3081eky9nm7cb9rktcvd0beg2ptfztwahisvu',
  '09fow1s1up3b6fr4v5g76g38581uqo9o2fqba7xncvtifegjbrg0aj8hj9h8',
  '09w6z1si8i3bmov4vlkg6gj8282aoc9oievbao15cw9rjegzpwg0qzihjpw4',
  '0aci61syfm3c2t04w1ne6gzap82qqh9oyh1bb44kcwpwbehfveg174vhk60a',
  '08xwn1rjt33ao7e4un526fkxi81chr9nk9jb9pvzcvbmreg1mofzszehirzc',
  '09en71s0k53b4v64v3m86g16181shk9o01dba5hscvr6yegha3g08t9hj80n',
  '09uun1sguf3bl414vjq66gh46828cq9ofysbalk5cw7d2egxhag0oz3hjo41',
  '0aaw21swv93c15w4vzui6gxbz82oo49owdlbb21qcwnuvehdwkg15arhk4d0',
  '08wgo1riid3amxa4ulpg6fj6u81add9nhslb9n6rcv8u7efyuefzq9phipe8',
  '09c8l1ryd73b2v84v1qa6fz9o81qhf9nxx0ba3aycvozpegf37g06lxhj5rr',
  '09sk31sejo3bivk4vhm16gf45826dy9odxlbajetcw54tegv8zg0msmhjlz6',
  '0a8r81sup33byy84vxmb6gv3o82mea9otzdbazhfcwl5cehb4lg12j6hk1mw',
  '08tr51rfrn3ak4k4uiwg6fghs817wq9nfljb9l5ycv6uvefwtgfzo6shina9',
  '09a3m1rw5r3b0j14uz876fwn681nu79nvcjba0tycvmk8egcn1g044fhj3a3',
  '09q3u1sc553bggw4vf3y6gcg7823l89ob51bagrmcw2nzegsv1g0kcrhjjee',
  '0a61j1srwk3bw5d4vuuh6gsdg82jqn9orgxbax7tcwj6leh9eog10wzhjzyo',
  '08rwy1rdqk3ahxz4ugm36fe3s815do9ncwtb9ieocv476efue6fzm02hil7y',
  '098051rtww3ay3u4uwop6fu2k81lb09nsw0b9ygvcvkcgegan2g02czhj1oh',
  '09oii1sady3beg54vcug6ga2x8219s9o8yebaeplcw0pwegr2cg0isdhji3v',
  '0a4yr1sqvt3buz64vtcu6gqih82hkw9op53bauu0cwgt2eh72sg0yophjxwp',
  '08q2y1rc3d3agd94uey56fc90813dm9nax1b9gkccv2joefsvmfzkjzhijtk',
  '096oe1rsov3awyr4uvj16fsr681jpz9nr1ub9wi1cvie9eg8srg00mzhj01y',
  '09mz91s8yr3bd5i4vbmk6g8sv81zre9o74fbacmicvyjdegox5g0gq0hjg30',
  '0a2xo1soua3bsz54vrhe6gotm82g1n9onnqbatb5cwf8feh5ing0x7dhjwid',
  '08opo1raol3aevt4uder6fap8811t99n994b9eowcv0flefqlnfzi8rhihkt',
  '094jc1rqmb3auwh4utfu6fqo081hpg9np5zb9upscvglqeg6w9fzyl9hixvy',
  '09kql1s6oh3batt4v99x6g6ha81xkj9o55rbaawrcvwzmegnemg0f4vhjedr',
  '0a14l1smya3br0l4vpfe6gmmq82dph9ol84baqvucwcwjeh3a1g0uz2hju6v',
  '08m8u1r82d3ac5l4uaml6f7x180z3e9n6onb9cczcuye7efou5fzgnfhifzy',
  '092t71romy3asmz4uqy46fo1i81f199nmi2b9s3ycve4geg4mnfzwkyhiw3o',
  '09j271s4ya3b8wk4v72g6g3zb81uu09o29nba7ylcvu2kegkl9g0ch8hjbwi',
  '09ysg1sko03bonu4vmwp6gjxr82axp9oiikbaoc0cwaj8eh12fg0swchjs8z',
  '08kfo1r6co3aagf4u8tf6f5vc80wqr9n42bb99krcuvkfefm1xfzdy5hideb',
  '090c41rmb93aqge4uou96flvx81cpr9njzub9pi3cvbj6eg243fzu4ihitn1',
  '09gjj1s2do3b6c24v4ku6g1md81sl39o02gba5rpcvrwzegij7g0ajwhja2t',
  '09wzi1sit33bmpw4vkws6ghx8828w59ogd2balzncw80degygpg0qbyhjps5',
  '08i1t1r3z73a80p4u6b46f3d580ud49n1w9b97lbcutnwefk5ffzc16hibhp',
  '08yg21rkea3aofv4umoi6fjmb81agl9nhvrb9nkqcv9q7eg0c4fzsbyhirut',
  '09etk1s0qs3b4qm4v2wz6fzs681qjk9nxwpba3mucvpvyeggkhg08jphj7yi',
  '09ur71sgiw3bkg54vio86gfp7826or9oe92bak3mcw6fmegx6gg0p7ahjoms',
  '08gr41r2hu3a6ef4u4mk6f1nb80skl9mzzbb95l3curp0efid2fzah4hia3e',
  '08x2i1rix23amt44ukx56fhsb818kr9nfxmb9lklcv7qgefygefzqmrhiqbe',
  '09dbt1rz563b2x14v0v86fxme81ofr9nvyjba1uacvo7legf0ig0766hj6t7',
  '09tt91sfo73bjim4vhih6ge8x824z89ocd8bai3gcw4c0egv0kg0n1lhjmkr',
  '08evk1r0sz3a4t24u2z86eztc80qjb9mxuwb93iucupr1efghwfz8m8hi87k',
  '08v6k1rh2m3al0w4uj5s6ffyy816mx9ndvjb9jhccv5pkefwjafzosqhioiy',
  '09bk91rxf83b19u4uzal6fw1881mop9ntx3b9ziecvlpiegcgvg04myhj49o',
  '09r7r1sd003bgt04veu46gbof822jj9oa1bbaftdcw232egstlg0kxbhjkib',
  '08csf1qymf3a2hu4u0ks6exev80o789mvksb917ocunc6efdzgfz62shi5pn',
  '08sqz1reo03aikt4ugme6fdcf813zf9nb9ib9gxwcv375eftz0fzm4jhilqe',
  '098nw1rufj3ay6r4uw446fst781jjp9nr0xb9wypcvjhxegah7g02pwhj2b0',
  '09p5b1sata3bei84vcfe6g95c81zw39o7b4bad3qcvzhiegqdpg0ilmhji7a',
  '08ael1qw3h39zta4txr96euhh80l7h9mslhb8yd9cukqqefboyfz41shi3tm',
  '08qtv1rckf3ag7m4udzw6fak08115m9n8hyb9eb2cv0reefrsyfzka3hik79',
  '097cq1rt6n3awty4uuin6fqwz81hdf9nomlb9ueqcvgvbeg7vig008phj014',
  '09n3f1s8xc3bcno4vagt6g6z881xj89o4w7baarucvxb2egocqg0gpihjgg4',
  '088t31qunx39yi54twgx6et3a80jlv9mqs2b8wepcuiqjef9pjfz24bhi1z0',
  '08p3j1rb093aeuu4uct56f9em80zv29n6xjb9ch6cuys9efpsefzi9ahii59',
  '0958h1rr0r3auoz4ushw6fp2m81fp09nn1hb9sufcvfboeg6eafzyv1hiyq0',
  '09lsa1s7jt3bb7k4v90l6g5m581wa19o3nhba9e1cvvp0egmjzg0euehjem7',
  '087141qsw439wo44tuk36er5x80hrt9mp3nb8uuvcuh7aef837fz0e0hi05x',
  '08n8w1r93p3acug4uanj6f75h80xo19n4yxb9aticuxcrefofffzgujhignr',
  '093pn1rpi63at6n4uqxo6fndo81duh9nl3tb9qxicvdhneg4lmfzwzqhiwor',
  '09jkh1s5773b8sk4v6ke6g34781tq59o14oba722cvtohegkuyg0dbvhjd2w',
  '085ax1qqwf39ug14ts6y6eoqv80fbz9mmn6b8sfccuewief610fyylchhyjm',
  '08ln91r7d73aawa4u8i26f4uy80v9y9n2h1b987vcuupzeflvufzehdhiegv',
  '091l61rna53aqpl4uo5h6fkcy81ard9ni4hb9o4ucvavzeg277fzutlhiurg',
  '09hug1s3k73b72l4v4m86g0vq81r939nyitba4egcvr08egi6vg0apwhjalu',
  '0830z1qotf39sgq4tq5k6emhp80csl9mjvzb8pm0cuc5lef3difyvzxhhvz5',
  '08j3p1r4va3a8fy4u61j6f2bc80slf9mzoqb95fpcus2hefjfffzc7ihicbl',
  '08zis1rla93aosu4umc26fikp818vk9ng06b9lq6cv89nefzi9fzs5whis62',
  '09fag1s10c3b4ip4v2356fyeh81otd9nw3aba1xwcvoimegfpng08avhj89k',
  '080qb1qmia39q3g4tnqf6ek3980aht9mhpnb8ni1cua0wef16lfytryhhtsk',
  '08h0e1r2vj3a6in4u4546f0ev80qp49mxszb93jvcuq4uefhdnfz9zyhi9y8',
  '08x121ripy3am754ujpb6ffxh816ab9ndleb9jlycv6glefxx6fzqnghiqld',
  '09dkr1rz5h3b2ka4v03l6fwfk81mvy9nu7xba05vcvmvfege7rg06wshj6vz',
  '07z9j1qkvv39ob54tltt6ei4h808ic9mfq6b8lk8cu87neezk6fysc7hhsge',
  '08fmn1r1as3a4n84u1yr6ey1780oab9mviob91h7cuob5efftufz8qphi8yv',
  '08w8m1rhzc3alco4uimu6felu814rc9nby1b9hw3cv4p0efw56fzoxfhip01',
  '09c5k1rxv63b1aq4uyoz6furb81kxe9ns38b9y1dcvkv5egcc3g054ghj56a',
  '07xmx1qjcw39muu4tkd16egj0806pl9mdr7b8jj5cu68weexpnfyqldhhqs0',
  '08e0h1qzs43a39t4u0qo6ewuy80mzn9mty4b8zlmcum89efdokfz6l9hi6se',
  '08tz91rfmc3aixf4ug816fc9f812gu9n9nlb9fklcv2dneftwufzmu2hin0q',
  '09a6x1rvtk3az4k4uwg66fsk281iuq9nq3xb9w0xcvipwega29g02tkhj2xo',
  '07vh91qh7y39knd4ti1a6ee4d804bf9mbfqb8h9hcu3y1eevb2fyo2shho73',
  '08bev1qx5e3a0jb4txtd6etqo80jt69mqxbb8wvxcujtcefbfwfz4e3hi4kg',
  '08rqt1rdek3agqd4ue006f9xx8100x9n75fb9d44cv017efrngfzkkfhikno',
  '097pb1rt8d3awhj4utrw6fpt681fza9nn4qb9t36cvfzveg7mmg00lrhj0s0',
  '07t7y1qerq39i014tf8u6eb96801f19m8j1b8eedcu18ieesv6fylxyhhmay',
  '089md1qvbf39yky4tvqq6erlm80hmm9monzb8uhtcuhb1ef8xafz1znhi2c7',
  '08pn41rbaz3aehw4ubjl6f7a180x909n4dxb9afxcuxh5efp7vfziamhiiky',
  '095tn1rrhd3auqy4urxf6fnsw81dup9nkz0b9qyicvdwceg5j8fzyirhiyrb',
  '07rc41qd2a39ggb4tdro6e9q67zzqz9m6pgb8chectzareeqxkfyjzjhhkar',
  '087kk1qt9539wj94ttpf6epj080fha9mmgvb8sc7cufagef73efz0bdhi0qu',
  '08o251r9pi3acwy4ua186f5ve80vwq9n30jb98ykcuvvfefnjtfzgmkhigxr',
  '0946d1rpsl3at024uq5b6fm1d81c4r9nj9ub9p8qcvc5aeg3rffzwr8hix0l',
  '07pld1qb9g39ej24tbp06e7jt7zxl79m4oib8amgctxk1eep8kfyiaxhhimp',
  '085xt1qrnz39uz34ts5a6enyc80dwo9mkxnb8quwcudtqef5ksfyyoghhyye',
  '08m4f1r7nn3aarv4u7sz6f3jk80thw9n0lzb96pncutvueflt1fzf0fhifav',
  '092ek1rnu23aqve4unwe6fjqc819ti9nh03b9n2pcva5weg20afzv7ahivk5',
  '07o3m1q9mh39cph4t9q56e5i77zvih9m2krb88hoctvgaeen99fygi6hhgzc',
  '084be1qpwb39swn4tppi6el6v80ayj9mhz0b8o0hcub65ef35yfywk2hhx4v',
  '08kjo1r66s3a98k4u61v6f1iw80r9x9myarb94e2curknefjiefzcryhid7c',
  '090i81rm4q3ap9h4um7r6fhsw817ki9nehjb9kfucv7jiefzg7fzsp8hit41',
  '07lqh1q7di39ak54t7ky6e37m7zsyh9lzs4b85lhctsmeeekkxfydz3hhejr',
  '081yf1qnn739qtw4tnun6ejhx8099n9mg3mb8lvlcu8tkef0pyfyu3lhhunz',
  '08i0w1r3lc3a6ls4u3gl6ez1380oub9mvtdb91s2cuouqefgs0fza4bhian4',
  '08xz91rjjv3aml14ujh66ff4h8152g9nc67b9i75cv58uefx21fzq9ghiqpi',
  '07jeg1q52x398954t5916e0wy7zqss9lxtbb83r3ctqr0eeik5fybrphhc7a',
  '07zj31ql5o39o8p4tl3h6egkg8069m9md89b8jb2cu6kieeynsfys2mhhskp',
  '08fus1r1dk3a4d94u1766ewqa80mj99mtlib8zrncun3meff7qfz8lohi912',
  '08w721rhlp3akiv4uhcz6fcyo812uc9n9wab9fywcv37kefvarfzoqbhip8z',
  '07hu71q3ae3966n4t2xh6dyei7zo5y9lv58b815vctodoeegixfya3vhhau1',
  '07yas1qjw639mtw4tjin6eevp804ji9mbhlb8hjacu4rseewwlfyqghhhr5j',
  '08ela1r05e3a30x4tzm86euve80kg79mrdrb8xircukweefd49fz6nxhi7aq',
  '08uog1rg8q3aj734ufwu6fba7810xn9n7v1b9dxbcv181eftdufzmw4hinic',
  '07g8o1q1vb394y14t1t76dxan7zmye9ltrub7zn4ctmrjeeev8fy8fbhh94k',
  '07wkg1qi5l39l3o4thse6ed3e802m89m9dzb8fbhcu2k2eeushfyoh8hhpa3',
  '08crm1qyc13a17r4txue6et6880ito9mprlb8vtzcuj3pefb8pfz4rohi5fb',
  '08stu1redw3ahbe4ue0u6f9fj80z5e9n646b9c4vcuzblefrd5fzksrhile7',
  '07e4m1pzqc392ps4szff6dur07zkbe9lr5tb7x55ctkd9eecicfy61xhh6qe',
  '07u6k1qft639it44tfj86eav9800fp9m7akb8dc9cu0nueesvyfymgqhhn3c',
  '08aeh1qvu739ynf4tv8z6eqjn80g5a9mn23b8t6hcugm4ef8y5fz2lahi383',
  '08qhc1rbtz3aekg4ub4y6f6gz80w5z9n35qb999ucuwn1efoxcfzil3hijay',
  '07c0f1pxgt3909k4swux6ds6o7zhuq9lot8b7uv2cti4ueead4fy41xhh4vg',
  '07sd41qdve39gla4tcyl6e7zb7zxdb9m476b8abuctxskeeq72fyjzshhkvb',
  '088ea1qtxu39wos4tt2c6eo2z80di09mkefb8qmxcue7gef6mvfz0cghi12o',
  '08oh31r9zi3actt4u9du6f4kl80u259n0wgb96zgcuuezefmsffzgi1hih8l',
  '079yy1pvh638ybk4suvq6dq127zfe79lm2ab7rzuctfcuee7sffy1o7hh2lt',
  '07q581qbp539eim4tb1g6e67h7zvnh9m2evb88f0ctvt1eeo8bfyi3mhhj0t',
  '086it1qrze39unw4tr1o6em5680bmm9mihqb8ol9cuc11ef4flfyy8hhhz3d',
  '08mki1r81q3aari4u76b6f2a980rsq9myq3b94uzcus9tefklwfzec2hif5q',
  '0780b1ptll38wgq4st0g6do757zdpe9lkl9b7qp8cte3lee6fnfy063hh0zo',
  '07oh91qa0b39crm4t95j6e44v7ztfm9m06fb86becttwneemh2fygdkhhh96',
  '084p41qq4m39ssk4tp4z6ek5j809ka9mgg0b8moycuadbef2znfyww2hhxpk',
  '08l251r6eg3a9194u5fp6f0ki80q3a9mx07b935tcuqohefj75fzd3rhie0c',
  '076sm1ps7038ust4sr2z6dm137zbby9li22b7o3uctbl6ee455fxy67hgz9m',
  '07mx61q8h039b4n4t7d06e27y7zrh79ly8ib84e1ctrzieekl1fyekrhhfld',
  '083641qonv39ra64tnhb6eias807j19mea7b8kgecu83hef0q6fyuoshhvmf',
  '08j4a1r4l53a79g4u3kh6eyh580npv9muf5b90hxcuo1fefgmbfzal1hibjp',
  '074ex1ppxq38sp34sp4q6dk6m7z9ik9lg7gb7m7cct9ncee26hfxw6ghgx7t',
  '07ksi1q69m398vn4t53n6dzy97zp5b9lvryb81sictpbpeehynfyc1thhd5h',
  '080r91qm7r39orp4tkx36efqo8050t9mbu8b8i15cu5ndeey94fys7vhht6e',
  '08gon1r24i3a4qq4u10g6evyu80lcr9ms8lb8yfuculzrefei6fz8e4hi9b4',
  '0725i1pnmm38q9u4smii6dhcc7z6ic9ld5yb7j9cct6unedzhcfxti6hguj1',
  '07i3i1q3l8396804t2fo6dx8w7zmfo9lt5lb7zd7ctn4reefxbfya10hhb0j',
  '07yfz1qjqs39m7f4tibv6ed5e802f29m98cb8fhqcu3afeew52fyqb4hhrc1',
  '08er51r0033a2e94tyh06et9u80iiz9mpb8b8viacuj74efbz4fz664hi7bj',
  '0708q1plmy38o414sk7d6df017z49b9lb1wb7h9bct4xvedxp4fxrwthgt58',
  '07guk1q2bk394rg4t0oe6dv757zk729lqu9b7x1octkuneedqrfy812hh9a2',
  '07wzm1qihn39kz84tgxb6ebfm800ep9m72ub8dcqcu184eeu4zfyocxhhph3',
  '08d201qyik3a13p4tx9w6es1j80h6f9mnv0b8u1ccuhrsefalcfz4snhi5xn',
  '06yvd1pkc538mwx4sj276ddrn7z2rf9l97jb7f5jct2rgedvl9fxpwshgr7k',
  '07exw1q0gc392zv4sz2k6dtqv7zit99lpejb7vhdctj6geec1hfy6cdhh7l9',
  '07v8m1qgn739j2u4tf336e9ru7zyy99m5pxb8bxjctzneeesg2fymn9hhnsv',
  '08beh1qwsw39z944tv9r6epxx80f2e9mlrzb8ryacufm7ef8btfz2gahi3kr',
  '06wjj1pi1638klf4sgph6dbfz7z0lv9l7cib7dl1ct1cmedu5kfxobphgpg0',
  '07d0v1pyf5390ut4swt26drcv7zgct9lmzxb7t8pcth58eea5lfy4hihh5nl',
  '07t681qefx39gqt4tclu6e74g7zw569m2v1b8972ctx62eeq8afykl9hhlqv',
  '0897o1quf039wos4tslp6en9d80cfv9mj96b8pl7cudhbef6gpfz0tyhi237',
  '06v0u1pgbg38ikq4seci6d8rp7yxoc9l484b7addcsy71edr7ifxlokhgn3s',
  '07aw61pwcb38yns4sudj6dons7zdgs9lk1fb7qbacteaxee7fsfy1xkhh3ab',
  '07qz51qcck39enh4taeq6e4rf7ztmj9m098b86kwctuldeenqafyi74hhjhu',
  '0874g1qsgx39ut14tqn86el2e809w99mgd1b8mhccuabtef3dmfyxuphhz7y',
  '06s9u1pdpi38g4m4sc1y6d6ku7yvim9l21hb785kcsvzledp22fxjl8hgl19',
  '078sr1pu7838whz4ss906dmlr7zbg19lhypb7o3xctbzgee53wfxzoyhh16d',
  '07oyl1qacs39cm24t8ax6e2ly7zrga9ly24b84bucts9aeelbnfyfs6hhh4x',
  '084uf1qq8y39slj4tofv6eixg807xs9menob8kzocu8x8ef1xgfywb6hhxm2',
  '06qnf1pc3938eh94saay6d4oa7yth09kzxvb7635cstznedn3afxhlehgizi',
  '076qa1ps6238uj74sqbj6dkn77z9f79lfxzb7m7nctaa6ee3jyfxy5ihgzif',
  '07n3l1q8bp39aig4t68w6e0nz7zpmf9lwbnb82plctqtbeek37fyepkhhg3j',
  '083ow1qovo39qzx4tmnu6eh1a805y19mcjhb8irscu6pneezv8fyuh0hhvyq',
  '06p2d1paf138cmd4s89m6d2kh7yrg29ky2wb74dqcsse9edllsfxg8whghs8',
  '075ls1pqzj38t5f4sonq6diqu7z7f39ldyzb7kboct8gkee1skfxwi1hgy1c',
  '07ltw1q774399dd4t4w66dyyg7znjv9lu0wb80d4ctoiseehumfyci0hhdxh',
  '081m41qmxq39p6a4tkvf6ef65803ym9mahyb8gslcu4vzeey6ofysuohhubt',
  '06ne01p8q538ay74s6lp6d0t87ypgh9kvs6b71tzcsprmedj25fxdudhgfhi',
  '073ck1poqm38qx64smgy6dgkp7z56k9lbkrb7hr0ct5rwedz3vfxtvwhgvha',
  '07j9e1q4js396n04t25m6dwc47zl4g9lrqxb7y4gctm8ceefimfya71hhbpg',
  '07zgj1qkrr39mwn4tigb6ecmb801c29m7tob8e1ocu213eev7pfyptdhhray',
  '08f3l1r0i93a2r24tyd96esjf80h8i9mnqub8u1kcui5uefbi2fz67jhi7pt',
  '08vg71rgqr3aiuu4uecr6f8fe80x1z9n3kbb99y1cuy7hefrq4fzml6hio5w',
  '09buy1rx1e3az0m4uuew6fog181d259njjqb9pwxcve5ueg7nng02i6hj42p',
  '09rri1scxl3bewu4vacj6g4hj81t9l9nzw7ba6bacvujrego0og0ivwhjkjt',
  '08dpn1qz043a10s4twdj6eqbh80eun9ml99b8ri1cufn3ef946fz42ahi5uu',
  '08tu21rf983ahc44ucnd6f6g980ute9n15fb97gwcuvqtefpbefzk9shilza',
  '099u11rv5o3ax7w4usm16fmkr81b4i9nhlyb9o1ncvcedeg5zmg00wuhj2k3',
  '09qcg1sbmw3bdq74v97c6g39081rso9ny4bba49wcvsdeegltig0gpthjif1',
  '08bmg1qwzn39z4t4tun26eopi80dae9mjo2b8pv4cudzief7hgfz2gkhi48d',
  '08s4h1rdfd3affe4uarp6f4pz80tac9mzrkb964bcuud0efnwzfziwwhikoy',
  '098ku1rtup3avsh4ur1o6fkx6819g19nfwyb9maicvaj9eg408fzyuuhj0hs',
  '09oaz1s9lc3bbma4v6zn6g0za81pmf9nw7jba2ohcvqzyegkifg0fcvhjgyx',
  '08a3l1qveb39xg04tsst6emon80b4k9mhhub8nt6cuc3fef5pffz0pbhi2fk',
  '08q9r1rbjl3adis4u8si6f2kw80qx09mx7vb93kjcurz4eflqafzgtwhiik8',
  '096ah1rrdr3at6u4uoe66fia0816u39ndd6b9jvecv8cueg254fzx9qhiz1p',
  '09mtc1s7x03b9p74v4uv6fyor81n6j9ntl5b9zvfcvo42eghqcg0ctrhjepj',
  '088071qtay39v7b4tqch6ek1y808eq9merob8l3ucu9faef342fyy9fhi06r',
  '08o6r1r9i23abd84u6f56f00580o999mum0b912scupksefjeffzelohigid',
  '094gt1rpra3arn24umqa6fgby814jj9nas5b9h4ccv5jhefzayfzuf8hiw89',
  '09k3m1s5dc3b7bs4v2kr6fwd981kqp9nr29b9xdscvlr7egfimg0aonhjcjz',
  '085sz1qr3239t0u4to8q6ehzk8069w9mch3b8inkcu6wqef0nhfyvx1hhxy1',
  '08lzy1r7c23a98d4u4ce6exz680m6y9msdub8ymecumxsefgomfzbw9hidua',
  '091su1rn1o3aovf4ujyr6fdoi8123y9n8kyb9f2ecv3j1efxa9fzsethiu96',
  '09i5q1s3f23b5b94v0hf6fu8i81imu9np0eb9vcacvjn3egda6g08chhja6d',
  '083g71qos539qr54tlyt6efoq803zo9maaxb8gobcu53leeyw7fyu2rhhvxm',
  '08jsq1r4z73a6rr4u1u26evhl80jth9mq8eb8wsdculfyeffg9fzasghicpq',
  '090jp1rlma3ana24ui8m6fbul8106m9n6kub9d1scv1lsefvj8fzqtphisql',
  '09gl01s1o73b3cb4uyay6frx981gar9nmrrb9tamcvhuregbseg074lhj956',
  '082gh1qnnt39pda4tk9g6edpr801vi9m866b8em6cu361eex59fyskshhupy',
  '08iu71r45s3a5x74u0rr6eu2u80i1c9mo5mb8ujlcuj5kefd70fz8lzhianl',
  '08yn21rjux3alli4ugif6f9ye80y379n4d8b9av6cuzk6eftnsfzp3chir3y',
  '09f1p1s08q3b20t4ux1t6fqm781esa9nky9b9r6scvfkzeg9hsg04wahj6zx',
  '080e01qloe39nhv4tiij6ec1l8005i9m69db8cgvcu0ukeeurlfyq7nhhsde',
  '08ggd1r1oy3a3do4ty8c6ernt80fti9mm3vb8sk2cuh5defb69fz6mvhi8rt',
  '08wtx1ri1v3ajpx4uejn6f7y380w3j9n2e3b98t3cuxbbefr76fzmhdhiogf',
  '09cff1rxnt3azf74uud26fnua81c0t9nicpb9ou5cvdeweg7cwg02o5hj4n5',
  '07xxj1qj5l39kwv4tfud6e99t7zxcf9m3jub89zoctymseespwfyo73hhqad',
  '08ea11qzgj3a14n4tvyh6epam80da59mjebb8psbcuegvef8n7fz46ohi69f',
  '08u5a1rf5s3ago44ubf56f4ta80szq9mzcxb95xqcuupxefoygfzkjvhimor',
  '09amf1rvnu3ax644urws6flam819g79nfr3b9m6rcvar9eg4teg00d6hj2lo',
  '07w2d1qhaw39ix54tdms6e6v97zutn9m0z2b87dwctw0qeeq57fylqdhhnzk',
  '08c4o1qxd339yxv4ttk66emop80ale9mgtcb8nf2cucbaef6nffz2brhi4k2',
  '08smg1rdsv3afdz4ua2q6f39s80r749mxcub93tjcusk7efmsbfzidkhikj3',
  '098j81rtp03avby4uq4y6fjgp817gk9ndm2b9k0xcv8peeg2x3fzykkhj0tj',
  '07u8f1qfew39h0e4tbqr6e5057zsy79lz1vb85fictu40eeodafyk4hhhmil',
  '08aq31qvyr39xj84ts5w6elaw809639mf8kb8llqcuaa4ef4icfz06qhi2h2',
  '08qkx1rbqt3ad9l4u7vy6f12h80p279mvceb91xecuqqkefkzxfzgmlhiiu3',
  '096w11rs253atnc4uodb6fhmr815mm9nbu7b9ib6cv6zqeg15efzwqkhiyyq',
  '07seu1qdns39fbg4ta266e39t7zr579lx74b83l8ctsbkeemlefyia6hhkjc',
  '088l21qtoq39v5p4tpq86eiub806qm9mcxmb8jj1cu8i0ef308fyyv0hi16n',
  '08p7a1ra7g3abkk4u6306ez7l80n5y9mtedb8zxocuor2efj3mfzev8hih6j',
  '0958v1rqb83arps4um8i6ffca813919n9fvb9fyccv4qjefz1pfzuthhix7h',
  '07qqa1qbww39dd14t7t56e0r27zohi9luk7b812pctpyleekeafyg9uhhir3',
  '087111qsar39tta4to9p6eh4y804qq9maoqb8h42cu5zkef0fzfywa8hhyn4',
  '08mr61r7w23a9cy4u3vj6ewva80klo9mqnrb8x65cum3gefglcfzcgmhieta',
  '092vx1rnzf3apgn4uk2h6fd7m811209n73db9dgkcv26mefwj6fzsdwhiuu8',
  '07ody1q9la39b3o4t5o76dyqv7zmip9lsh2b7yr9ctnfoeehrsfydmxhhg42',
  '084bt1qpgw39qu54tl7r6ee4t801wn9m822b8emocu3kneey2wfyu02hhwgh',
  '08kmo1r5qk3a73i4u1hu6eugg80iab9moi5b8v40cujzuefed1fza48hicfp',
  '090jk1rlo93an494uhlw6fam280yef9n4j0b9b3dcv005efuf2fzq7jhisjj',
  '07lza1q73l398io4t2yb6dvv47zjjt9lplsb7w6rctl97eefwvfybxnhheey',
  '082k51qnmu39oz24tjc26ec6z7zzua9m5utb8cdscu1f3eew3ofys5whhumy',
  '08ip61r3mo3a4th4tz3c6eryr80fpj9mlv2b8sidcuhldefcadfz8dxhiaxq',
  '08z391rk3b3alb64ufkz6f8gg80w7g9n2c1b98wlcuxv9efsfufzoi1hir56',
  '07kto1q61j397em4t1ol6duf47zhyr9lnwgb7ucrctjareedwafy9yqhhcl6',
  '080wo1qm3f39new4thlz6ea8c7zxp09m3obb8aazctzhkeeuavfyqhdhht3g',
  '08hby1r2fz3a3rg4ty266equ780ef39mkezb8qyocufzrefanbfz6pohi998',
  '08xgi1rikm3ajxt4uebr6f77g80uts9n0qsb9752cuw1befqmafzmozhipb2',
  '07ix61q42k395ed4szoi6dsfq7zfzg9llwgb7sc7cthbdeec0efy87ehhaxj',
  '07zal1qkh539ls64tg096e8pc7zw8a9m26lb88nrctxmbees8nfyobghhqwk',
  '08f4x1r07x3a1gz4tvow6eofh80c159mi3ib8opxcuds7ef8eyfz4fohi6xv',
  '08v441rg6x3ahhl4ubs26f4l480s869my9wb94urcutw8efoiufzkjzhin37',
  '07gn01q1rh3933n4sxeg6dq5s7zdp89ljmkb7q3xctf5kee9vxfy614hh8lr',
  '07wqy1qhpa39ite4tcwk6e5in7zt0q9lz1qb85qictv0oeepzefymbehhozo',
  '08d4r1qxzx39yzp4tt086elnb809959mfdpb8m3ecubalef64dfz2d4hi51r',
  '08ta31re9d3afbz4u9ct6f1xv80pgf9mvgsb922dcur6reflywfzi7khikyl',
  '07eng1pzri390wc4suu86dn7d7zagw9lgc6b7myectc86ee77ofy3mghh6h6',
  '07uwb1qg2c39h9g4tb9h6e3n57zquy9lwntb838jctshreenh1fyjukhhmlw',
  '08aw51qvxy39x3o4tr636ejop8070i9mcu4b8jdpcu8ljef3jwfyzxahi2ow',
  '08qz61rc0w3ad774u7bp6ezxx80ndi9mt7sb8znrcuoqnefjlvfzfzshiivc',
  '07cn01pxt938z1y4st6l6dlrn7z95y9lez6b7ld0ctad0ee56dfy1jphh4f8',
  '07sub1qdy539f1x4t9026e1fb7zorg9luolb81b3ctqjdeelhcfyhvlhhkpq',
  '0892t1qu5a39v8w4tp8b6ehqp8057c9mb8zb8hyrcu77def21ofyya5hi0zb',
  '08paa1rae73abls4u5pj6eya380lpq9mrngb8y8pcunf9efi9xfzej1hih83',
  '07au91pvws38x2e4sr2q6djht7z6r89lcl8b7j7act8jmee3nofy064hh30y',
  '07rc51qcc339ddz4t7c46dzro7zn349lsz6b7zmmctoz1eek2tfygl9hhjfh',
  '087o91qsjw39tgv4tnbq6efrc8035e9m93pb8frmcu52vef04hfywlrhhzh5',
  '08nsu1r8rk3a9q14u3k06evx880j9i9mp73b8vtucul3kefg42fzclrhifk6',
  '079di1puiv38vml4spia6dhst7z4zn9lasib7hcyct6m8ee1nhfxy5fhh12l',
  '07phe1qajj39bjq4t5bh6dxhq7zkkg9lqbyb7x04ctmgheehoffyea7hhh7g',
  '085jk1qqil39rhi4tlbb6edmr800vl9m6qhb8deacu2s3eexwofyufshhxbp',
  '08lnt1r6nt3a7ov4u1lm6etzt80h9r9mn2ab8tjvcuir2efds5fzabfhida2',
  '0771b1ps2o38t1t4smt86dezz7z2349l7svb7ec6ct3nfedytvfxvithgymd',
  '07n4z1q87q3996b4t2we6dv2q7zi7e9lo0kb7uo4ctk1keef6dfybr2hhepk',
  '0833w1qo4339p214tit16eb1d7zy8e9m430b8ar6cu04zeev8tfyrqwhhumk',
  '08izb1r4013a50b4tyts6er2y80e929mk22b8qopcug2jefb8mfz7tuhias7',
  '074iu1ppky38qmm4skhl6dcrl7yzws9l5nzb7c9act1n8edwvsfxtkihgwkk',
  '07kx41q5t8396ml4t09p6dses7zfil9llbab7s0ycthkteecyzfy9sehhcvl',
  '081911qm3k39mtt4tgea6e8jo7zvrr9m1pwb88i7cty0zeetbifyq1mhht4h',
  '08hky1r2kf3a3fb4tx276ep7080ccj9mi7jb8ow0cueaqef9iifz67ohi9bu',
  '08xvn1riz03ajvo4udft6f5ce80s6s9mxtqb94hkcuu1kefpgnfzmc0hipjj',
  '09e4i1rz8c3b0614uts06flqy818n49neapb9kzicval4eg60rg02uihj5y5',
  '09udu1sfd83bg9k4v9ya6g22v81p4d9nut8ba1eicvqvfegm7xg0j0chjm3s',
  '0aajn1svj23bwfj4vq4q6gi9v825bh9oazgbahhocw6ueeh24vg0yyvhk26l',
  '08w3d1rh6d3ai474ubt86f3y380r069mwplb939gcusm9efnvhfzkochinvb',
  '09cet1rxev3ay7e4urpn6fjop816oe9ncflb9j51cv8oceg414g00tphj3y8',
  '09sf31sddg3be5f4v7nt6fznt81mqb9nslvb9zf3cvp09egkc6g0h1chjk1x',
  '0a8gn1stfx3bubp4vnyz6gg268234i9o8xkbafnlcw56reh0j6g0xabhk0cd',
  '08u2z1rf0g3afso4u9an6f16i80nzv9mtldb909ncupxheflipfzijchils6',
  '09a8z1rv4c3avs94up6h6fh1q813y19n9nkb9gf5cv65feg1rzfzyt7hj21z',
];
// END GENERATED SOLAR TERMS

/* ---------- 사주 카드 (card.html, next.html): the same chart read as a character card ---------- */
// how often a chart like this comes up is counted, not guessed: js/odds.js holds every day and every hour of 1960-2012 (tools/odds.mjs)
export const ODDS_YEARS = [1960, 2012];
export const comboOf = P => elementCount(P).sort((a, b) => b - a).join('') + shinsal(P).length; // how lopsided the letters are and how many stars there are
export const TIERS = [['전설', 1], ['영웅', 7], ['희귀', 25], ['국민', 100]]; // up to this many in a hundred have a chart at least this rare
export function cardOf(P, odds) {
  const O = P.hour ? odds.full : odds.short, groups = godGroups(P), els = elementCount(P), S = strength(P);
  const below = (list, v) => list.slice(0, v).reduce((a, b) => a + b, 0), stats = groups.map((v, j) => { const l = O.groups[j], at = Math.min(v, l.length - 1); return Math.round((below(l, at) + l[at] / 2) / O.n * 98) + 1; });
  const same = O.combos[comboOf(P)] || 1, rarer = O.rarer.find(([c]) => c >= same)?.[1] ?? 100; // share of people whose combination is no more common than this one
  const share = groups.map((v, j) => below(O.groups[j].slice().reverse(), Math.max(1, O.groups[j].length - v)) / O.n * 100); // how many in a hundred have at least this much
  return { P, stem: P.day.stem, branch: P.day.branch, groups, els, stats, share, level: S.level, yong: S.yong, stars: shinsal(P).map(s => s.key), same: same / O.n * 1e3, rarer, tier: TIERS.findIndex(t => rarer <= t[1]),
    top: stats.indexOf(Math.max(...stats)), low: stats.indexOf(Math.min(...stats)), none: els.map((c, e) => (c ? -1 : e)).filter(e => e >= 0), much: els.findIndex(c => c >= 4) };
}
// the pillars as four numbers, for a link. A birthday is never written into it
export const packPillars = P => [P.year, P.month, P.day, P.hour].map(x => (x ? x.i : 'x')).join('.');
export function unpackPillars(s) {
  const v = String(s).split('.'); if (v.length !== 4 || !v.slice(0, 3).every(x => /^\d{1,2}$/.test(x) && +x < 60) || !(v[3] === 'x' || (/^\d{1,2}$/.test(v[3]) && +v[3] < 60))) return null;
  return { year: pillar(+v[0]), month: pillar(+v[1]), day: pillar(+v[2]), hour: v[3] === 'x' ? null : pillar(+v[3]) };
}
// five rounds, one for each stat. The one whose element holds the other's down gets ten more; equals go to the rarer card, then to the older pillar
export function fight(A, B) {
  const edge = mod(stemEl(B.stem) - stemEl(A.stem), 5) === 2 ? 1 : mod(stemEl(A.stem) - stemEl(B.stem), 5) === 2 ? -1 : 0, tie = B.rarer - A.rarer || A.P.day.i - B.P.day.i || 1;
  const rounds = A.stats.map((a, j) => { const d = a + (edge > 0 ? 10 : 0) - B.stats[j] - (edge < 0 ? 10 : 0); return { stat: j, a, b: B.stats[j], win: (d || tie) > 0 ? 'a' : 'b', close: Math.abs(d) < 12 }; }), wins = rounds.filter(r => r.win === 'a').length;
  return { edge, rounds, wins, win: wins >= 3 ? 'a' : 'b' };
}
// the year ahead, month by month (the pillar that runs on the 15th of each month)
export function yearAhead(P, y) {
  const yong = strength(P).yong, months = Array.from({ length: 12 }, (_, i) => { const X = periodPillars(jdOf(y, i + 1, 15)).month, p = passing(P, X, yong); return { m: i + 1, pillar: X, god: p.god, godB: p.godB, energy: p.energy, yongHit: p.yongHit, clash: p.links.some(l => l.part === '지' && l.kind === '충'), bond: p.links.some(l => ['합', '육합'].includes(l.kind)) }; });
  const score = x => x.energy * 2 + x.yongHit * 2 + (x.bond ? 1 : 0) - (x.clash ? 3 : 0), by = months.slice().sort((a, b) => score(b) - score(a) || a.m - b.m);
  for (const x of months) x.score = score(x);
  return { year: periodPillars(jdOf(y, 6, 15)).year, months, best: by[0].m, worst: by.at(-1).m };
}
// the ten years of a life when the luck is highest. null without sex
export function prime(P, birth, sex) {
  const D = daewoon(P, birth, sex); if (!D) return null; const yong = strength(P).yong;
  const list = D.list.slice(0, 8).map(x => { const p = passing(P, x.pillar, yong); return { age: Math.round(x.age), score: p.energy * 2 + p.yongHit * 2 - (p.clash ? 2 : 0) }; });
  return { list, best: list.reduce((a, b) => (b.score > a.score ? b : a)) };
}
// what the twelve texts are about: the half of the months with the better score is told as good news. A god already used
// in the same mood gives way to the branch god; when both are used, same = the month it repeats. genre 0..4 = the group seen most
export function yearStory(P, y) {
  const Y = yearAhead(P, y), order = Y.months.slice().sort((a, b) => b.score - a.score || a.m - b.m), good = new Set(order.slice(0, 6).map(x => x.m)), used = new Map(), sum = [0, 0, 0, 0, 0];
  for (const x of Y.months) { sum[x.god >> 1] += 2; sum[x.godB >> 1]++; }
  const months = Y.months.map(x => {
    const mood = good.has(x.m) ? 'good' : 'bad', free = [x.god, x.godB].find(g => !used.has(g + mood)), god = free ?? x.god, same = free === undefined ? used.get(god + mood) : 0;
    if (!same) used.set(god + mood, x.m); return { ...x, mood, about: god, same };
  });
  return { ...Y, months, best: order[0].m, worst: order.at(-1).m, genre: sum.indexOf(Math.max(...sum)) };
}

/* ---------- 밸런스 저울 ---------- */
// a pick is [axis 0..3, question, side 0|1]. Axis 3 is only for laughs. Three picks an axis, so there is never a tie
export const balanceType = picks => [0, 1, 2].reduce((t, a) => t * 2 + (picks.filter(p => p[0] === a && p[2] === 1).length >= 2 ? 1 : 0), 0);
export const packPicks = picks => picks.map(([a, q, s]) => `${a}${q.toString(36)}${s}`).join('');
export function unpackPicks(s, sizes) {
  const p = (String(s).match(/.{3}/g) || []).map(x => [Number(x[0]), parseInt(x[1], 36), Number(x[2])]);
  return String(s).length === 30 && p.every(([a, q, v]) => q < sizes[a] && (v === 0 || v === 1)) && [0, 1, 2].every(a => p.filter(x => x[0] === a).length === 3) && new Set(p.map(x => x[0] + '.' + x[1])).size === 10 ? p : null;
}

/* ---------- 사주 무인도 ---------- */
// stats: five powers a person. lib: which power each solo / duo event asks for. Two hearts each; a day asks about two in three of those left.
// days[d] = [{ i (event), stat, a, b?, good, left (hearts of the one hurt), out? }], rank = the last one first
export function island(stats, rnd, lib) {
  const hearts = stats.map(() => 2), gone = [], days = [], any = n => Math.floor(rnd() * n), used = { solo: new Set(), duo: new Set() };
  const draw = kind => { const all = lib[kind].map((_, i) => i); let free = all.filter(i => !used[kind].has(i)); if (!free.length) { used[kind].clear(); free = all; } const i = free[any(free.length)]; used[kind].add(i); return i; };
  const alive = () => hearts.map((h, i) => (h > 0 ? i : -1)).filter(i => i >= 0);
  while (alive().length > 1) {
    const day = [], line = alive(); for (let i = line.length - 1; i > 0; i--) { const j = any(i + 1); [line[i], line[j]] = [line[j], line[i]]; }
    for (const a of line.slice(0, Math.max(2, Math.ceil(line.length * 2 / 3)))) {
      const left = alive(); if (left.length < 2) break; if (hearts[a] < 1) continue; let hurt = -1, e;
      if (rnd() < .4 || left.length === 2) { const i = draw('duo'), stat = lib.duo[i], rest = left.filter(x => x !== a), b = rest[any(rest.length)], chance = Math.max(.12, Math.min(.88, .5 + (stats[a][stat] - stats[b][stat]) / 130)), win = rnd() < chance; e = { i, stat, a: win ? a : b, b: win ? b : a, good: true }; hurt = e.b; }
      else { const i = draw('solo'), stat = lib.solo[i], good = rnd() < .2 + stats[a][stat] / 160; e = { i, stat, a, good }; if (!good) hurt = a; }
      if (hurt >= 0) { e.left = --hearts[hurt]; if (!e.left) { e.out = hurt; gone.unshift(hurt); } } day.push(e);
    }
    days.push(day);
  }
  return { days, rank: [alive()[0], ...gone] };
}
