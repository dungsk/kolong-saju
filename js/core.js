// Pure logic of 코롱이 사주: the four pillars from a birth date and time, five elements, today's relation.
// No DOM, no storage, no network: checked by tests/core.test.mjs. Times are Korean time (UTC+9), no longitude correction.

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
export function saju({ y, m, d, h = null, min = 0 }) {
  const lon = sunLongitude(jdOf(y, m, d, h == null ? 12 : h, min));
  const sy = m <= 2 && lon < 315 && lon > 200 ? y - 1 : y;
  const year = pillar(mod(sy - 4, 60));
  const k = Math.floor(mod(lon - 315, 360) / 30); // 0 = 인월
  const mStem = mod((year.stem % 5) * 2 + 2 + k, 10), mBranch = (2 + k) % 12;
  const month = { i: sexIndex(mStem, mBranch), stem: mStem, branch: mBranch };
  const day = pillar(mod(jdn(y, m, d) + 49, 60));
  let hour = null;
  if (h != null) {
    const b = Math.floor((h * 60 + min + 60) / 120) % 12, s = mod((day.stem % 5) * 2 + b, 10);
    hour = { i: sexIndex(s, b), stem: s, branch: b };
  }
  return { year, month, day, hour, sajuYear: sy };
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
export function todayPillar(date) { return pillar(mod(jdn(date.getFullYear(), date.getMonth() + 1, date.getDate()) + 49, 60)); }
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
// kinds between two branches: 육합, 삼합, 충, 형, 해
export function branchLinks(a, b) {
  const r = [];
  if (a !== b && mod(a + b, 12) === 1) r.push('육합');
  if (a !== b && a % 4 === b % 4) r.push('삼합');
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
// every relation among the natal pillars: [{seatA, seatB, part: '간'|'지', kind}]
export function natalLinks(P) {
  const out = [], have = SEATS.filter(([k]) => P[k]);
  for (let i = 0; i < have.length; i++) for (let j = i + 1; j < have.length; j++) {
    const [ka, a] = have[i], [kb, b] = have[j];
    for (const kind of stemLinks(P[ka].stem, P[kb].stem)) out.push({ a, b, part: '간', kind });
    for (const kind of branchLinks(P[ka].branch, P[kb].branch)) out.push({ a, b, part: '지', kind });
  }
  return out;
}
// what a passing pillar (today, this month, this year, a 대운) does to the natal chart
export function passingLinks(P, X) {
  const out = [];
  for (const [k, seat] of SEATS) if (P[k]) {
    for (const kind of branchLinks(X.branch, P[k].branch)) out.push({ seat, part: '지', kind });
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
  const de = stemEl(P.day.stem); let sup = 0, tot = 0;
  const add = (e, w) => { tot += w; const r = mod(e - de, 5); if (r === 0 || r === 4) sup += w; };
  for (const k of ['year', 'month', 'hour']) if (P[k]) add(stemEl(P[k].stem), 1);
  for (const k of ['year', 'day', 'hour']) if (P[k]) add(branchEl(P[k].branch), 1);
  add(branchEl(P.month.branch), 3);
  const ratio = sup / tot, level = ratio >= 0.55 ? 2 : ratio <= 0.4 ? 0 : 1;
  const c = elementCount(P), byRel = rels => rels.map(r => mod(de + r, 5)).reduce((best, e) => (c[e] < c[best] ? e : best));
  const yong = level === 2 ? byRel([1, 2, 3]) : level === 0 ? byRel([4, 0]) : [0, 1, 2, 3, 4].reduce((best, e) => (c[e] < c[best] ? e : best));
  return { ratio, level, yong };
}
export const STRENGTH = ['신약', '중화', '신강'];

/* ---------- 대운 (ten-year periods) ---------- */
const YEAR_DAYS = 365.2425;
// Julian date of the previous (dir -1) or next (dir 1) 절기 (sun at 15 + 30k degrees) from jd
export function termJd(jd, dir) {
  const lon = sunLongitude(jd), k = Math.floor(mod(lon - 15, 360) / 30);
  const target = mod(15 + 30 * (k + (dir > 0 ? 1 : 0)), 360);
  let t = jd + dir * mod(dir * (target - lon), 360) / 0.9856;
  for (let i = 0; i < 6; i++) t += (mod(target - sunLongitude(t) + 180, 360) - 180) / 0.9856;
  return t;
}
// sex: 'm' | 'f'. Returns { forward, startAge (years, 만), list: [{age, startJd, pillar}] } or null without sex
export function daewoon(P, birth, sex) {
  if (sex !== 'm' && sex !== 'f') return null;
  const forward = (P.year.stem % 2 === 0) === (sex === 'm');
  const bj = jdOf(birth.y, birth.m, birth.d, birth.h == null ? 12 : birth.h, birth.min || 0);
  const days = Math.abs(termJd(bj, forward ? 1 : -1) - bj);
  const start = bj + days * YEAR_DAYS / 3; // 3 days of the calendar = 1 year of life
  const list = [];
  for (let i = 1; i <= 9; i++) {
    const at = start + (i - 1) * 10 * YEAR_DAYS;
    list.push({ age: (at - bj) / YEAR_DAYS, startJd: at, pillar: pillar(mod(P.month.i + (forward ? i : -i), 60)) });
  }
  return { forward, startAge: (start - bj) / YEAR_DAYS, list };
}
// index of the 대운 running at Julian date jd (-1 = before the first one)
export const daewoonAt = (D, jd) => D.list.reduce((at, x, i) => (x.startJd <= jd ? i : at), -1);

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
  const p = saju({ y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate(), h: date.getHours(), min: date.getMinutes() });
  return { year: p.year, month: p.month, day: p.day };
}
export const jdNow = date => jdOf(date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes());

/* ---------- dates ---------- */
export const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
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
