// Turns a saved profile into readings: which sentences from texts.js to show and why.
// Pure (no DOM, no storage): tests/reading.test.mjs runs every branch. saju.js only draws what this returns.
import * as C from './core.js';
import * as T from './texts.js';

const firstSentence = s => s.split(/(?<=[.!])\s/)[0];
const restSentences = s => s.split(/(?<=[.!])\s/).slice(1).join(' ');
// Korean particle that fits the last syllable: josa('봄', '이', '가') -> '봄이', josa('재주', '이랑', '랑') -> '재주랑'
export const josa = (w, withFinal, without) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c < 11172 && c % 28 ? withFinal : without); };

/* ---------- profile -> birth moment ---------- */
// profile: {name, cal:'solar'|'lunar', date:'YYYY-MM-DD' (solar), ldate:'YYYY-MM-DD', leap, time:'HH:MM'|'', sex:'m'|'f'|'', fix}
export function birthOf(p) {
  let ymd;
  if (p.cal === 'lunar') {
    const [y, m, d] = (p.ldate || '').split('-').map(Number);
    ymd = C.lunarToSolar(y, m, d, !!p.leap);
  } else {
    const [y, m, d] = (p.date || '').split('-').map(Number), back = y && m && d ? C.fromJdn(C.jdn(y, m, d)) : null;
    ymd = back && back.m === m && back.d === d ? back : null; // rejects 2월 30일 and the like
  }
  if (!ymd) return null;
  const [h, min] = p.time ? p.time.split(':').map(Number) : [null, 0];
  const b = { ...ymd, h, min };
  return p.fix ? C.shiftMinutes(b, -30) : b;
}
export const solarDateOf = b => `${b.y}-${C.pad(b.m)}-${C.pad(b.d)}`;

/* ---------- typed input -> stored form ---------- */
// "19900515", "1990.5.15", "1990-05-15", "1990 5 15" -> "1990-05-15" (null if it can't be a date)
export function parseDate(s) {
  const n = String(s).match(/\d+/g) || [];
  const [y, m, d] = n.length === 1 && n[0].length === 8 ? [n[0].slice(0, 4), n[0].slice(4, 6), n[0].slice(6)] : n.length === 3 ? n : [];
  if (!(+y >= 1900 && +y <= 2100 && +m >= 1 && +m <= 12 && +d >= 1 && +d <= 31) || String(y).length !== 4) return null;
  return `${+y}-${C.pad(+m)}-${C.pad(+d)}`;
}
// "0830", "830", "8:30", "8시 30분", "오후 3시", "15" -> "HH:MM" (null if it can't be a time)
export function parseTime(s) {
  const t = String(s), n = t.match(/\d+/g) || [];
  let h, min;
  if (n.length === 1 && n[0].length > 2) { if (n[0].length > 4) return null; h = +n[0].slice(0, -2); min = +n[0].slice(-2); }
  else if (n.length === 1) { h = +n[0]; min = 0; }
  else if (n.length === 2) { h = +n[0]; min = +n[1]; }
  else return null;
  if (/오후|pm/i.test(t) && h < 12) h += 12;
  if (/오전|am/i.test(t) && h === 12) h = 0;
  return h <= 23 && min <= 59 ? `${C.pad(h)}:${C.pad(min)}` : null;
}
export const showDate = ymd => ymd.replace(/-/g, '. ') + '.';

/* ---------- the chart ---------- */
export function chart(P) {
  const ds = P.day.stem;
  return [['hour', '시'], ['day', '일'], ['month', '월'], ['year', '년']].map(([k, label]) => {
    const x = P[k];
    if (!x) return { label, empty: true };
    return {
      label, stem: x.stem, branch: x.branch, me: k === 'day',
      stemGod: k === 'day' ? '나' : C.TEN_GODS[C.tenGod(ds, x.stem)],
      branchGod: C.TEN_GODS[C.tenGodB(ds, x.branch)],
      stage: C.STAGES[C.stage(ds, x.branch)],
      hidden: C.HIDDEN[x.branch].map(s => C.STEMS[s]).join(''),
    };
  });
}

/* ---------- 나는 어떤 사람 ---------- */
// cards: [{key, title, lines: [string], detail: [string]}]
export function readMe(P) {
  const ds = P.day.stem, dm = T.DAY_MASTER[ds], st = C.strength(P), groups = C.godGroups(P);
  const lets = C.letters(P), count = C.elementCount(P), links = C.natalLinks(P), stars = C.shinsal(P);
  const order = [0, 1, 2, 3, 4].sort((a, b) => groups[b] - groups[a] || a - b);
  const top = order[0], second = order[1];
  const monthGod = C.tenGodB(ds, P.month.branch), dayGod = C.tenGodB(ds, P.day.branch);
  const godCount = g => lets.filter(l => l.god === g).length;
  const groupCount = g => lets.filter(l => l.god >> 1 === g).length;
  const cards = [];

  cards.push({ key: 'core', title: `${dm.pic} 같은 나`,
    lines: [dm.say, `잘하는 건 ${josa(dm.good[0], '이랑', '랑')} ${dm.good[1]}.`, T.GROUP[top].strong, T.STRENGTH_TEXT[st.level], dm.care],
    detail: [`일간 ${C.STEMS[ds]}${C.ELEMENTS[C.stemEl(ds)]} (${C.STEMS_H[ds]})`, `${C.STRENGTH[st.level]} (도와주는 기운 ${Math.round(st.ratio * 100)}%)`,
      '십신 분포: ' + T.GROUP.map((g, i) => `${g.name} ${groups[i]}`).join(', ') + ' (월지는 두 배로 셈)'] });

  cards.push({ key: 'outer', title: '겉과 속',
    lines: [T.TEN_GOD[monthGod].outer, firstSentence(T.TEN_GOD[dayGod].inner)],
    detail: [`월지 ${C.TEN_GODS[monthGod]} (${T.TEN_GOD[monthGod].word})`, `일지 ${C.TEN_GODS[dayGod]} (${T.TEN_GOD[dayGod].word})`] });

  const workLines = [T.GROUP[top].work, `두 번째로 센 기운도 같이 쓰면 좋아. ${T.GROUP[second].work}`];
  if (groups[3] === 0) workLines.push(T.GROUP[3].none);
  if (groups[1] === 0) workLines.push(T.GROUP[1].none);
  cards.push({ key: 'work', title: '일과 적성', lines: workLines,
    detail: [`가장 큰 기운 ${T.GROUP[top].name} (${T.GROUP[top].plain}), 다음 ${T.GROUP[second].name}`] });

  const wealth = groupCount(2), moneyLines = [wealth === 0 ? T.MONEY.none : wealth === 1 ? T.MONEY.one : T.MONEY.many];
  if (godCount(5)) moneyLines.push(T.MONEY.jung);
  if (godCount(4)) moneyLines.push(T.MONEY.pyeon);
  if (wealth && groupCount(1)) moneyLines.push(T.MONEY.sik);
  if (groupCount(0) >= 3) moneyLines.push(T.MONEY.bi);
  cards.push({ key: 'money', title: '돈 쓰는 방식', lines: moneyLines,
    detail: [`재성 ${wealth}개 (정재 ${godCount(5)}, 편재 ${godCount(4)}), 식상 ${groupCount(1)}개, 비겁 ${groupCount(0)}개`] });

  const loveLines = [restSentences(T.TEN_GOD[dayGod].inner) || T.TEN_GOD[dayGod].inner];
  const dohwa = stars.find(s => s.key === '도화');
  if (dohwa) loveLines.push(T.SHINSAL_TEXT['도화'].say);
  const dayLinks = links.filter(l => l.a === '일' || l.b === '일');
  for (const kind of new Set(dayLinks.map(l => l.kind))) loveLines.push(T.LINK_LOVE[kind]);
  cards.push({ key: 'love', title: '사람 관계와 연애', lines: loveLines,
    detail: [`일지(배우자 자리) ${C.BRANCHES[P.day.branch]} ${C.TEN_GODS[dayGod]}`, ...dayLinks.map(l => `${l.a}${l.part}-${l.b}${l.part} ${l.kind}`)] });

  const y = T.YONG[st.yong];
  cards.push({ key: 'yong', title: `나한테 잘 맞는 건 ${C.ELEMENTS[st.yong]} 기운`,
    lines: [`색은 ${y.color}, 숫자는 ${y.number.replace(', ', '하고 ')}, 방향은 ${y.dir}. 계절로는 ${josa(y.season, '이', '가')} 편해.`, `${josa(y.food, '이', '가')} 몸에 잘 맞아.`, `${y.act} 같은 걸 해 봐.`, `${y.place}에 가면 기운이 나.`],
    detail: [`간단히 본 용신 ${C.ELEMENTS[st.yong]} (${C.STRENGTH[st.level]} 기준). 전문가마다 다르게 볼 수 있어요.`] });

  const bodyLines = [];
  count.forEach((n, i) => { if (n >= 3) bodyLines.push(T.BODY[i].many); else if (n === 0) bodyLines.push(T.BODY[i].none); });
  if (!bodyLines.length) {
    const low = count.indexOf(Math.min(...count));
    bodyLines.push('오행이 고르게 있어서 균형이 좋은 편이야.', `그래도 ${C.ELEMENTS[low]} 기운이 가장 적으니 ${T.BODY[low].part} 쪽을 가끔 챙겨 주면 좋아.`);
  }
  cards.push({ key: 'body', title: '몸 챙김', lines: bodyLines,
    detail: ['오행 개수: ' + C.ELEMENTS.map((e, i) => `${e} ${count[i]}`).join(', '), '재미로 보는 생활 팁이에요. 몸이 불편하면 병원에 가요.'] });

  const talentLines = [T.STAGE[C.stage(ds, P.day.branch)].me, ...stars.filter(s => s.key !== '도화').map(s => `${josa(T.SHINSAL_TEXT[s.key].plain, '이', '가')} 있어. ${T.SHINSAL_TEXT[s.key].say}`)];
  for (const kind of new Set(links.filter(l => !(l.a === '일' || l.b === '일')).map(l => l.kind))) talentLines.push(T.LINK_NATAL[kind]);
  cards.push({ key: 'talent', title: '숨은 재능', lines: talentLines,
    detail: [`일지 12운성 ${C.STAGES[C.stage(ds, P.day.branch)]} (${T.STAGE[C.stage(ds, P.day.branch)].word})`, ...stars.map(s => `${s.key}: ${s.seats.join(', ')}`)] });

  return { cards, strength: st, count };
}

/* ---------- 운세 ---------- */
const goodKinds = ['육합', '삼합', '합'], careKinds = ['충', '형', '해'];
function passLines(links, kinds) {
  const out = [], seen = new Set();
  for (const l of links) if (kinds.includes(l.kind) && !seen.has(l.kind + l.seat)) { seen.add(l.kind + l.seat); out.push(T.LINK_PASS[l.kind][l.seat]); }
  return out.slice(0, 2);
}

// one passing period (month / year / 대운) against the chart
export function readPeriod(P, X, yong, kind) {
  const info = C.passing(P, X, yong), g = T.TEN_GOD[info.god].period, gb = T.TEN_GOD[info.godB].period;
  const r = {
    kind, name: T.PERIOD_NAME[kind], pillar: X, energy: info.energy, energyText: T.ENERGY[info.energy],
    theme: g.theme, inner: info.godB !== info.god ? `속으로는 ${gb.theme.replace(/ 때$/, '')} 흐름도 같이 와.` : '',
    good: [g.good, ...passLines(info.links, goodKinds)], care: [g.care, ...passLines(info.links, careKinds)], try: g.try,
    detail: [`${C.pillarName(X)} (${C.pillarHanja(X)}): 천간 ${C.TEN_GODS[info.god]}, 지지 ${C.TEN_GODS[info.godB]}, 12운성 ${C.STAGES[info.stage]}`,
      ...info.links.map(l => `내 ${l.seat}${l.part}와 ${l.kind}`), info.yongHit ? `잘 맞는 기운(${C.ELEMENTS[yong]})이 들어와요` : ''].filter(Boolean),
  };
  if (info.yongHit) r.good.push('나한테 잘 맞는 기운이 들어와서 일이 한결 수월해.');
  if (kind === 'year') r.areas = [['일', g.work], ['돈', g.money], ['사람', gb.people], ['몸', gb.body]];
  return r;
}

export function readToday(P, yong, now) {
  const tp = C.todayPillar(now), info = C.passing(P, tp, yong), t = T.TEN_GOD[info.god];
  const seed = C.jdn(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const y = T.YONG[yong], nums = y.number.split(', ');
  return {
    pillar: tp, god: info.god, energy: info.energy, sprite: info.clash ? 'surprised' : T.TODAY_SPRITE[info.god],
    title: t.day, say: t.today[C.dayPick(t.today.length, seed + P.day.stem)],
    care: [t.todayCare, ...passLines(info.links, careKinds).slice(0, 1)], good: passLines(info.links, goodKinds).slice(0, 1).map(g => g + '.'), tip: t.todayTip,
    parts: [5, 7, 10].map((b, i) => { const h = C.hourPillar(tp.stem, b), g = C.tenGod(P.day.stem, h.stem); return { when: T.PART_OF_DAY[i], text: T.TEN_GOD[g].hour, god: C.TEN_GODS[g] }; }),
    lucky: { color: y.color, el: yong, number: nums[seed % nums.length], dir: y.dir },
    detail: [`오늘 ${C.pillarName(tp)}일 (${C.pillarHanja(tp)}): 천간 ${C.TEN_GODS[info.god]}, 지지 ${C.TEN_GODS[info.godB]}, 12운성 ${C.STAGES[info.stage]}`, ...info.links.map(l => `내 ${l.seat}${l.part}와 ${l.kind}`)],
  };
}

// everything for the 운세 tab. sex missing -> dae is null (the screen asks for it)
export function readLuck(P, birth, sex, now) {
  const yong = C.strength(P).yong, np = C.nowPillars(now), jd = C.jdNow(now);
  const D = C.daewoon(P, birth, sex);
  let dae = null;
  if (D) {
    const at = C.daewoonAt(D, jd);
    dae = {
      at, startAge: D.startAge, forward: D.forward,
      list: D.list.map(x => ({ age: Math.floor(x.age), pillar: x.pillar, energy: C.passing(P, x.pillar, yong).energy, theme: T.TEN_GOD[C.tenGod(P.day.stem, x.pillar.stem)].period.theme })),
      now: at >= 0 ? readPeriod(P, D.list[at].pillar, yong, 'dae') : null,
    };
  }
  return { today: readToday(P, yong, now), month: readPeriod(P, np.month, yong, 'month'), year: readPeriod(P, np.year, yong, 'year'), dae };
}

/* ---------- 궁합 (two charts side by side) ---------- */
// Score is for fun and never scary: 45..98. Each part adds or takes a few points and leaves a reason.
const COMPAT_POINTS = { stemHap: 12, stemChung: -6, dayHap: 10, daySam: 6, dayChung: -7, dayHyung: -4, dayHae: -3, zodiacHap: 5, zodiacSam: 4, zodiacChung: -4 };
const supply = (need, count) => (count[need] >= 2 ? 6 : count[need] === 1 ? 3 : 0);
export function compatScore(A, B) {
  const a = A.day, b = B.day, parts = [];
  const add = (key, why) => parts.push({ key, points: COMPAT_POINTS[key], why });
  const sl = C.stemLinks(a.stem, b.stem);
  if (sl.includes('합')) add('stemHap', '일간이 서로 합');
  if (sl.includes('충')) add('stemChung', '일간이 서로 충');
  const dl = C.branchLinks(a.branch, b.branch);
  if (dl.includes('육합')) add('dayHap', '일지 육합'); else if (dl.includes('삼합')) add('daySam', '일지 삼합');
  if (dl.includes('충')) add('dayChung', '일지 충');
  if (dl.includes('형')) add('dayHyung', '일지 형');
  if (dl.includes('해')) add('dayHae', '일지 해');
  const zl = C.branchLinks(A.year.branch, B.year.branch);
  if (zl.includes('육합')) add('zodiacHap', '띠 육합'); else if (zl.includes('삼합')) add('zodiacSam', '띠 삼합');
  if (zl.includes('충')) add('zodiacChung', '띠 충');
  const ya = C.strength(A).yong, yb = C.strength(B).yong;
  const ab = supply(ya, C.elementCount(B)), ba = supply(yb, C.elementCount(A));
  if (ab) parts.push({ key: 'supplyA', points: ab, why: `상대가 내게 필요한 ${C.ELEMENTS[ya]} 기운을 가짐` });
  if (ba) parts.push({ key: 'supplyB', points: ba, why: `내가 상대에게 필요한 ${C.ELEMENTS[yb]} 기운을 가짐` });
  const score = Math.max(45, Math.min(98, 62 + parts.reduce((s, p) => s + p.points, 0)));
  return { score, parts, godAB: C.tenGod(a.stem, b.stem), godBA: C.tenGod(b.stem, a.stem), dayLinks: dl, zodiacLinks: zl, stemLinks: sl, ya, yb, ab, ba };
}
// names: display names ('나', '지수' ...). Returns the card: title, lines, good, care, detail
export function readCompat(A, B, nameA, nameB) {
  const s = compatScore(A, B), band = T.COMPAT_BAND.find(x => s.score >= x.min);
  const good = [], care = [];
  if (s.stemLinks.includes('합')) good.push(T.COMPAT_LINK.stemHap);
  if (s.stemLinks.includes('충')) care.push(T.COMPAT_LINK.stemChung);
  for (const k of ['육합', '삼합']) if (s.dayLinks.includes(k)) { good.push(T.COMPAT_LINK[k === '육합' ? 'dayHap' : 'daySam']); break; }
  for (const k of ['충', '형', '해']) if (s.dayLinks.includes(k)) care.push(T.COMPAT_LINK['day' + k]);
  if (s.zodiacLinks.includes('육합') || s.zodiacLinks.includes('삼합')) good.push(T.COMPAT_LINK.zodiacGood);
  if (s.zodiacLinks.includes('충')) care.push(T.COMPAT_LINK.zodiacChung);
  const subj = n => (n === '나' ? '내가' : josa(n, '이', '가'));
  if (s.ab) good.push(`${subj(nameB)} ${nameA}한테 모자란 ${C.ELEMENTS[s.ya]} 기운을 채워 줘.`);
  if (s.ba) good.push(`${subj(nameA)} ${nameB}한테 모자란 ${C.ELEMENTS[s.yb]} 기운을 채워 줘.`);
  if (!good.length) good.push(T.COMPAT_LINK.plainGood);
  if (!care.length) care.push(T.COMPAT_LINK.plainCare);
  return {
    score: s.score, title: band.title, say: band.say,
    lines: [`${nameA}한테 ${josa(nameB, '은', '는')} ${T.COMPAT_GOD[s.godAB]}`, `${nameB}한테 ${josa(nameA, '은', '는')} ${T.COMPAT_GOD[s.godBA]}`],
    good, care, tip: T.COMPAT_TIP[s.godAB >> 1],
    detail: [`일간 ${C.STEMS[A.day.stem]} / ${C.STEMS[B.day.stem]}: 서로 ${C.TEN_GODS[s.godAB]}, ${C.TEN_GODS[s.godBA]}`,
      `일지 ${C.BRANCHES[A.day.branch]} / ${C.BRANCHES[B.day.branch]}${s.dayLinks.length ? ': ' + s.dayLinks.join(', ') : ''}`,
      `띠 ${C.ZODIAC[A.year.branch]} / ${C.ZODIAC[B.year.branch]}${s.zodiacLinks.length ? ': ' + s.zodiacLinks.join(', ') : ''}`,
      ...s.parts.map(p => `${p.why} (${p.points > 0 ? '+' : ''}${p.points})`), '기본 62점에서 더하고 빼요. 재미로 보는 점수예요.'],
  };
}
