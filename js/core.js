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
