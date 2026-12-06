// Turns a saved profile into readings: which sentences from texts.js to show and why.
// Pure (no DOM, no storage): tests/reading.test.mjs runs every branch. saju.js only draws what this returns.
import * as C from './core.js';
import * as T from './texts.js';

const firstSentence = s => s.split(/(?<=[.!])\s/)[0];
const restSentences = s => s.split(/(?<=[.!])\s/).slice(1).join(' ');
// Korean particle that fits the last syllable: josa('봄', '이', '가') -> '봄이', josa('재주', '이랑', '랑') -> '재주랑'
// the particle follows the last spoken syllable: closing brackets are skipped, digits read as 영 일 이 삼 ...
export const josa = (w, withFinal, without) => {
  const last = w.replace(/[\s)\]]+$/, '').slice(-1), c = last.charCodeAt(0) - 0xac00;
  const final = /\d/.test(last) ? '0136789'.includes(last) : c >= 0 && c < 11172 && c % 28 > 0;
  return w + (final ? withFinal : without);
};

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
  return { ...ymd, h, min, ...(p.fix ? { fix: true } : {}) };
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
  const dayLinks = links.filter(touchesDay);
  for (const kind of new Set(dayLinks.map(l => l.kind))) if (T.LINK_LOVE[kind]) loveLines.push(T.LINK_LOVE[kind]);
  cards.push({ key: 'love', title: '사람 관계와 연애', lines: loveLines,
    detail: [`일지(배우자 자리) ${C.BRANCHES[P.day.branch]} ${C.TEN_GODS[dayGod]}`, ...dayLinks.map(natalLinkLabel)] });

  const y = T.YONG[st.yong];
  cards.push({ key: 'yong', title: `나한테 잘 맞는 건 ${C.ELEMENTS[st.yong]} 기운`,
    lines: [`상징으로 보는 색은 ${y.color}, 숫자는 ${y.number.replace(', ', '하고 ')}, 방향은 ${y.dir}이야. 계절로는 ${y.season}을 떠올려 봐.`, `${y.act} 같은 걸 해 봐.`, `기분을 바꾸고 싶으면 ${y.place}에 들러 봐.`],
    detail: [`간단히 본 용신 ${C.ELEMENTS[st.yong]} (${C.STRENGTH[st.level]} 기준). 전문가마다 다르게 볼 수 있어요.`] });

  const bodyLines = [];
  count.forEach((n, i) => {
    if (n >= 3 || n === 0) bodyLines.push(`겉 글자에서 ${C.ELEMENTS[i]} 기운은 ${n}개야. ${T.BODY[i].tip}`);
  });
  if (!bodyLines.length) {
    const low = count.indexOf(Math.min(...count));
    bodyLines.push(`겉 글자에서 ${C.ELEMENTS[low]} 기운이 적은 쪽이야. ${T.BODY[low].tip}`);
  }
  cards.push({ key: 'body', title: '몸 챙김', lines: bodyLines,
    detail: ['오행 개수: ' + C.ELEMENTS.map((e, i) => `${e} ${count[i]}`).join(', '), '오행 상징에서 떠올린 생활 제안이에요.'] });

  const talentLines = [T.STAGE[C.stage(ds, P.day.branch)].me, ...stars.filter(s => s.key !== '도화').map(s => `${josa(T.SHINSAL_TEXT[s.key].plain, '이', '가')} 있어. ${T.SHINSAL_TEXT[s.key].say}`)];
  for (const kind of new Set(links.filter(l => !touchesDay(l)).map(l => l.kind))) if (T.LINK_NATAL[kind]) talentLines.push(T.LINK_NATAL[kind]);
  cards.push({ key: 'talent', title: '숨은 재능', lines: talentLines,
    detail: [`일지 12운성 ${C.STAGES[C.stage(ds, P.day.branch)]} (${T.STAGE[C.stage(ds, P.day.branch)].word})`, ...stars.map(s => `${s.key}: ${s.seats.join(', ')}`), ...links.filter(l => !touchesDay(l)).map(natalLinkLabel)] });

  return { cards, strength: st, count };
}

/* ---------- 운세 ---------- */
const touchesDay = l => l.seats ? l.seats.includes('일') : l.a === '일' || l.b === '일';
const natalLinkLabel = l => `${(l.seats || [l.a, l.b]).map(seat => seat + l.part).join('·')} ${l.kind}`;
const goodKinds = ['육합', '삼합', '반합', '합'], careKinds = ['충', '형', '해'];
const passingDetails = links => [...new Set(links.map(l => l.group
  ? `${l.group} 삼합 (${l.seats.map(s => s === '운' ? '기간 지지' : s + '지').join('·')})`
  : `내 ${l.seat}${l.part}와 ${l.kind}`))];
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
      ...passingDetails(info.links), info.yongHit ? `잘 맞는 기운(${C.ELEMENTS[yong]})이 들어와요` : ''].filter(Boolean),
  };
  if (info.yongHit) r.good.push('나한테 잘 맞는 기운이 들어와서 일이 한결 수월해.');
  return r;
}

export function readToday(P, yong, now) {
  const tp = C.todayPillar(now), info = C.passing(P, tp, yong), t = T.TEN_GOD[info.god];
  const seed = C.koreanJdn(C.jdNow(now));
  const y = T.YONG[yong], nums = y.number.split(', ');
  return {
    pillar: tp, date: C.koreanFields(now), god: info.god, energy: info.energy, sprite: info.clash ? 'surprised' : T.TODAY_SPRITE[info.god],
    title: t.day, say: t.today[C.dayPick(t.today.length, seed + P.day.stem)], todo: pickTodo(info.god, info.energy),
    care: [t.todayCare, ...passLines(info.links, careKinds).slice(0, 1)], good: passLines(info.links, goodKinds).slice(0, 1).map(g => g + '.'), tip: t.todayTip,
    parts: [5, 7, 10].map((b, i) => { const h = C.hourPillar(tp.stem, b), g = C.tenGod(P.day.stem, h.stem); return { when: T.PART_OF_DAY[i], text: T.TEN_GOD[g].hour, god: C.TEN_GODS[g] }; }),
    lucky: { color: y.color, el: yong, number: nums[seed % nums.length], dir: y.dir },
    detail: [`오늘 ${C.pillarName(tp)}일 (${C.pillarHanja(tp)}): 천간 ${C.TEN_GODS[info.god]}, 지지 ${C.TEN_GODS[info.godB]}, 12운성 ${C.STAGES[info.stage]}`, ...passingDetails(info.links)],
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
      at, ended: jd >= D.list.at(-1).endJd, startAge: D.startAge, forward: D.forward,
      list: D.list.map(x => ({ age: Math.floor(x.age), pillar: x.pillar, energy: C.passing(P, x.pillar, yong).energy, theme: T.TEN_GOD[C.tenGod(P.day.stem, x.pillar.stem)].period.theme })),
      now: at >= 0 ? readPeriod(P, D.list[at].pillar, yong, 'dae') : null,
    };
  }
  const today = readToday(P, yong, now), month = readPeriod(P, np.month, yong, 'month'), year = readPeriod(P, np.year, yong, 'year');
  // each period reads the one above it, so 올해 -> 이번 달 -> 오늘 tell one story
  const ctx = { now, sex, sajuYear: np.sajuYear, top: np.year, mid: np.month }, daeNow = dae && dae.at >= 0 ? D.list[dae.at] : null;
  const dU = daeNow && { kind: 'dae', X: daeNow.pillar }, yU = { kind: 'year', X: np.year }, mU = { kind: 'month', X: np.month };
  if (daeNow) dae.now.fortune = readFortune(P, daeNow.pillar, 'dae', { ...ctx, dae: daeNow });
  year.fortune = readFortune(P, np.year, 'year', { ...ctx, up: dU, above: [dU].filter(Boolean), dae: daeNow });
  month.fortune = readFortune(P, np.month, 'month', { ...ctx, up: yU, above: [yU, dU].filter(Boolean) });
  today.fortune = readFortune(P, today.pillar, 'today', { ...ctx, up: mU, above: [mU, yU, dU].filter(Boolean) });
  return { today, month, year, dae };
}

/* ---------- 운세: 기간(오늘 이번 달 올해 10년) x 운 (재물 연애 일 건강 사람 마음) ---------- */
// fill('{a:이/가} 왔어', {a: '봄'}) -> '봄이 왔어'. '나' + 이/가 -> '내가'. Unknown keys stay as {key} so tests catch them.
export function fill(s, v) {
  return s.replace(/\{(\w+)(?::([^/}]*)\/([^}]*))?\}/g, (m, k, a, b) => {
    if (v[k] == null) return m;
    const w = String(v[k]);
    if (a == null) return w;
    return w === '나' && b === '가' ? '내가' : josa(w, a, b);
  });
}
// '**굵게**' marks -> [{text, em}] pieces for the screen (em = bold + underline)
export const splitEm = s => s.split('**').map((text, i) => ({ text, em: i % 2 === 1 })).filter(p => p.text);

const level3 = n => (n === 0 ? 0 : n <= 2 ? 1 : 2);
const KIND_IDX = { today: 0, month: 1, year: 2, dae: 3 };
const grpOf = (ds, s) => C.tenGod(ds, s) >> 1;
// the natal facts every area reads from
function natalFacts(P) {
  const lets = C.letters(P), count = C.elementCount(P), st = C.strength(P);
  const none = count.indexOf(0), many = count.findIndex(n => n >= 3);
  const body = none >= 0 ? { el: none, kind: 'none' } : many >= 0 ? { el: many, kind: 'many' } : { el: count.indexOf(Math.min(...count)), kind: 'even' };
  const dayKinds = C.natalLinks(P).filter(l => l.part === '지' && touchesDay(l)).map(l => l.kind);
  return {
    ds: P.day.stem, dayGod: C.tenGodB(P.day.stem, P.day.branch), monthGod: C.tenGodB(P.day.stem, P.month.branch), st, body, lets, dayKinds, count,
    dayBranch: P.day.branch, monthBranch: P.month.branch, starSeats: Object.fromEntries(C.shinsal(P).map(s => [s.key, s.seats])), stars: C.shinsal(P).map(s => s.key), grp: g => lets.filter(l => l.god >> 1 === g).length, god: g => lets.filter(l => l.god === g).length,
  };
}
// the ten-god group each area hangs on (연애: 남자는 재성, 여자는 관성, 성별을 모르면 배우자 자리)
const keyGroup = (area, N, sex) => (area === 'love' ? (sex === 'm' ? 2 : sex === 'f' ? 3 : N.dayGod >> 1) : { money: 2, work: 3, health: 4, people: 0, mind: 1 }[area]);
function basisOf(area, N) {
  const B = T.LUCK_BASIS;
  if (area === 'money') return fill(B.money[level3(N.grp(2))], { me: C.STEMS[N.ds] + C.ELEMENTS[C.stemEl(N.ds)], nature: T.DAY_MASTER[N.ds].nature });
  if (area === 'love') return fill(B.love[N.dayGod >> 1], { god: C.TEN_GODS[N.dayGod] });
  if (area === 'work') return B.work[level3(N.grp(3))];
  if (area === 'health') return fill(B.health[N.body.kind], { el: C.ELEMENTS[N.body.el], tip: T.BODY[N.body.el].tip });
  if (area === 'people') return B.people[level3(N.grp(0))];
  return fill(B.mind[N.st.level], { yong: C.ELEMENTS[N.st.yong] });
}
// second basis sentence: every fact that is true of this chart, each with the computed value it stands on; each period shows a different one
const fact = (k, v) => ({ k, v: String(v) });
export function basisMore(area, N, sex) {
  const M = T.LUCK_BASIS_MORE[area], out = [], add = (t, k, v) => out.push({ t, f: fact(k, v) });
  const n = g => N.grp(g) + '개', seats = k => N.starSeats[k] && N.starSeats[k].join(' ') + '주', st = `${C.STRENGTH[N.st.level]} ${Math.round(N.st.ratio * 100)}%`;
  const lv = ['weak', 'mid', 'strong'][N.st.level], me = C.STEMS[N.ds] + C.ELEMENTS[C.stemEl(N.ds)];
  if (area === 'money') {
    if (N.god(5)) add(M.jung, '정재', N.god(5) + '개');
    if (N.god(4)) add(M.pyeon, '편재', N.god(4) + '개');
    if (N.grp(1) && N.grp(2)) add(M.sik, '식상', n(1));
    if (N.grp(0) >= 3) add(M.bi, '비겁', n(0));
    if (N.grp(2)) { const at = N.lets.find(l => l.god >> 1 === 2).at; add(M.seat[at[0]], '재성 자리', at); } else add(M.none, '재성', '0개');
  } else if (area === 'love') {
    const lg = keyGroup('love', N, sex), k = N.grp(lg), rel = N.dayKinds.join(' ');
    if (seats('도화')) add(M.dohwa, '도화', seats('도화'));
    if (N.dayKinds.some(x => careKinds.includes(x))) add(M.clash, '일지와 원국', rel);
    if (N.dayKinds.some(x => goodKinds.includes(x))) add(M.hap, '일지와 원국', rel);
    if (k === 0 || k >= 3) add(fill(k ? M.many : M.few, { name: T.GROUP[lg].name }), T.GROUP[lg].name, n(lg));
    add(fill(M.good, { good: T.DAY_MASTER[N.ds].good[1] }), '일간', me);
  } else if (area === 'work') {
    add(N.grp(4) ? M.in : M.noIn, '인성', n(4));
    if (N.grp(1) >= 3) add(M.sik, '식상', n(1));
    if (seats('문창귀인')) add(M.munchang, '문창귀인', seats('문창귀인'));
    if (seats('역마')) add(M.yeokma, '역마', seats('역마'));
    add(fill(M.outer, { god: C.TEN_GODS[N.monthGod], word: T.TEN_GOD[N.monthGod].word }), '월지', `${C.BRANCHES[N.monthBranch]} ${C.TEN_GODS[N.monthGod]}`);
  } else if (area === 'health') {
    add(M[lv], '강약', st);
    add(fill(M.tip, { yong: C.ELEMENTS[N.st.yong], act: T.YONG[N.st.yong].act.split(', ')[0] }), '간이 용신', C.ELEMENTS[N.st.yong]);
  } else if (area === 'people') {
    if (seats('천을귀인')) add(M.gwiin, '천을귀인', seats('천을귀인'));
    if (N.grp(3) >= 3) add(M.gwan, '관성', n(3));
    if (N.grp(1) >= 3) add(M.sik, '식상', n(1));
    add(M[lv], '강약', st);
  } else {
    if (!N.grp(4)) add(M.noIn, '인성', '0개');
    if (N.grp(4) >= 3) add(M.manyIn, '인성', n(4));
    if (N.grp(1) >= 3) add(M.sik, '식상', n(1));
    if (seats('화개')) add(M.hwagae, '화개', seats('화개'));
    const s = ['양인', '괴강'].find(k => seats(k));
    if (s) add(fill(M.star, { star: s }), s, seats(s));
    add(firstSentence(T.DAY_MASTER[N.ds].care), '일간', me);
  }
  return out;
}
// today and this year open with the plain basis; this month and the 대운 open with two other chart facts when there are two,
// so the same opening sentence is not read in all four periods. Returns the text and the facts behind it.
function basisPick(area, N, more, kind) {
  const k = KIND_IDX[kind], two = k % 2 && more.length >= 2, items = two ? [more[k % more.length], more[(k + 1) % more.length]] : [more[k % more.length]];
  return { text: [two ? '' : basisOf(area, N), ...items.map(x => x.t)].filter(Boolean).join(' '), facts: items.map(x => x.f) };
}
// a sentence when the incoming stem is the very thing this area hangs on in the chart
const FOCUS_GROUP = { money: 2, work: 3, people: 0 };
function focusOf(area, N, god, el) {
  const F = T.LUCK_FOCUS, fg = FOCUS_GROUP[area];
  if (fg != null) return god >> 1 === fg ? { text: fill(F.group[level3(N.grp(fg))], { name: T.GROUP[fg].name }), fact: fact('맞닿는 십신 그룹', T.GROUP[fg].name) } : null;
  if (area === 'love') return god >> 1 === N.dayGod >> 1 ? { text: F.love, fact: fact('일지와 천간의 공통 십신 그룹', T.GROUP[god >> 1].name) } : null;
  if (area === 'health') return el === N.body.el ? {
    text: fill(F.health[N.body.kind], { el: C.ELEMENTS[el] }),
    fact: fact('원국 겉 오행', `${C.ELEMENTS[el]} ${N.count[el]}개`),
  } : null;
  return el === N.st.yong ? { text: fill(F.mind, { yong: C.ELEMENTS[el] }), fact: fact('간이 용신과 천간의 공통 오행', C.ELEMENTS[el]) } : null;
}
// money and work read the month branch (일터), the rest the day branch (나와 가까운 사람)
const LINK_SEAT = { money: '월', work: '월' };
const strengthLabel = st => `${C.STRENGTH[st.level]} ${Math.round(st.ratio * 100)}%`;
// how a weak (신약) or strong (신강) chart takes the incoming group; nothing for a balanced one
function strengthOf(area, N, god) {
  if (N.st.level === 1) return '';
  const drain = [1, 2, 3].includes(god >> 1);
  return fill(T.LUCK_STRENGTH[area][N.st.level === 0 ? (drain ? 'heavy' : 'help') : drain ? 'fit' : 'over'], { st: strengthLabel(N.st), god: C.TEN_GODS[god] });
}
// how the period above (this month for today, this year for the month, the 대운 for the year) already treated this area
function upLine(area, i, N, god, up, period) {
  if (!up) return '';
  const ug = C.tenGod(N.ds, up.X.stem), a = T.LUCK_TONE[area][ug], b = T.LUCK_TONE[area][god];
  const kind = a && b ? (a > 0 ? 'g' : 'c') + (b > 0 ? 'g' : 'c') : null;
  if (!kind) return '';
  const list = T.LUCK_UP[kind], word = T.LUCK_AREAS.find(x => x.key === area).word;
  return fill(list[(i + up.X.i) % list.length], { up: T.LUCK_UP_NAME[up.kind], upGod: C.TEN_GODS[ug], now: period, area: word });
}

/* when: the hours (today), days (this month), months (this year) or years (this 대운) whose stem brings the area's own group */
const HOUR_PART = h => (h === 0 ? ['', '0시'] : h === 24 ? ['', '24시'] : h < 6 ? ['새벽', h + '시'] : h < 12 ? ['오전', h + '시'] : h === 12 ? ['낮', '12시'] : h < 18 ? ['오후', h - 12 + '시'] : h < 21 ? ['저녁', h - 12 + '시'] : ['밤', h - 12 + '시']);
function hourSpan(s, e) {
  const [p1, n1] = HOUR_PART(s), [p2, n2] = HOUR_PART(e);
  return `${[p1, n1].filter(Boolean).join(' ')}에서 ${(p1 === p2 ? [n2] : [p2, n2]).filter(Boolean).join(' ')} 사이`;
}
function clockAt(jd) {
  const localSeconds = Math.round((jd + 0.875 - C.koreanJdn(jd)) * 86400);
  return `${C.pad(Math.floor(localSeconds / 3600))}:${C.pad(Math.floor(localSeconds / 60) % 60)}${localSeconds % 60 ? ':' + C.pad(localSeconds % 60) : ''}`;
}
function dateAt(jd) {
  const { m, d } = C.fromJdn(C.koreanJdn(jd));
  return `${m}월 ${d}일 ${clockAt(jd)}`;
}
export function timesOf(kind, X, ds, g, ctx = {}) {
  const mod10 = n => ((n % 10) + 10) % 10;
  if (kind === 'today') {
    const runs = [];
    for (let start = 0; start < 24;) {
      const end = Math.min(24, start === 0 ? 1 : start + 2);
      const branch = Math.floor((start + 1) / 2) % 12;
      if (grpOf(ds, C.hourPillar(X.stem, branch).stem) === g) {
        if (runs.at(-1)?.[1] === start) runs.at(-1)[1] = end;
        else runs.push([start, end]);
      }
      start = end;
    }
    return runs.length ? '오늘 ' + runs.map(([s, e]) => hourSpan(s, e)).join(' 또는 ') : '';
  }
  if (kind === 'month') {
    if (!ctx.now) return '';
    const jd = C.jdNow(ctx.now), end = C.termJd(jd, 1), days = [];
    for (let J = C.koreanJdn(jd); J - 0.875 < end && days.length < 3; J++) {
      if (grpOf(ds, mod10(J + 49)) !== g) continue;
      const d = C.fromJdn(J);
      days.push({ ...d, cut: end < J + 0.125 });
    }
    return days.map((d, i) => `${i && d.m === days[i - 1].m ? '' : d.m + '월 '}${d.d}일${d.cut ? ' ' + clockAt(end) + ' 절기 전까지' : ''}`).join(', ');
  }
  if (kind === 'year') {
    const y = ctx.sajuYear ?? (ctx.now && C.nowPillars(ctx.now).sajuYear);
    const ms = [...Array(12).keys()].filter(k => grpOf(ds, mod10((X.stem % 5) * 2 + 2 + k)) === g);
    const months = ms.filter(k => k < 11).map(k => `${k + 2}월`);
    const jan = ms.includes(11) ? (y == null ? '내년 1월' : `${y + 1}년 1월`) : '';
    return [months.length ? (y == null ? '올해' : `${y}년`) + ' ' + months.join(', ') : '', jan].filter(Boolean).join(' / ');
  }
  if (!ctx.dae) return '';
  const { startJd, endJd = startJd + C.DAE_DAYS } = ctx.dae;
  const from = Math.max(startJd, ctx.now ? C.jdNow(ctx.now) : startJd);
  let y = C.fromJdn(C.koreanJdn(from)).y;
  if (from < C.solarTerm(y, 2)) y--;
  const ys = [];
  for (let start = C.solarTerm(y, 2); from < endJd && start < endJd; y++, start = C.solarTerm(y, 2)) {
    if (grpOf(ds, mod10(y - 4)) !== g) continue;
    const end = C.solarTerm(y + 1, 2), cutStart = start < startJd, cutEnd = endJd < end;
    ys.push(`${y}년${cutStart || cutEnd ? ' 세운 (' + [cutStart && dateAt(startJd) + '부터', cutEnd && dateAt(endJd) + ' 전까지'].filter(Boolean).join(' ') + ')' : ''}`);
  }
  return ys.join(', ');
}

// 궁합 points. Declared before RULES because the 궁합 rule texts quote these numbers.
export const COMPAT_BASE = 62, COMPAT_MIN = 45, COMPAT_MAX = 98;
const COMPAT_POINTS = { stemHap: 12, stemChung: -6, dayHap: 10, dayHalf: 3, dayChung: -7, dayHyung: -4, dayHae: -3, zodiacHap: 5, zodiacHalf: 2, zodiacChung: -4 };
const supply = (need, count) => (count[need] >= 2 ? 6 : count[need] === 1 ? 3 : 0);
const POINT_NAME = { stemHap: '합', stemChung: '충', dayHap: '육합', dayHalf: '반합', dayChung: '충', dayHyung: '형', dayHae: '해', zodiacHap: '육합', zodiacHalf: '반합', zodiacChung: '충' };
const pts = (...keys) => keys.map(k => `${POINT_NAME[k]} ${COMPAT_POINTS[k] > 0 ? '+' : ''}${COMPAT_POINTS[k]}`).join(', ');
// Every rule a reading can cite. source: tradition = 전통 명리 원리, app = 앱의 해석이나 단순화, copy = 연출용 문장.
// A step lists rule ids (an id may carry ':detail', e.g. 'C-predict:money:4'); tests check every id is here.
export const RULES = {
  'T-pillars': { name: '네 기둥(만세력)', source: 'tradition', says: '태어난 해 달 날 시를 간지로 바꾼다. 해는 입춘, 달은 절기에서 바뀐다.' },
  'T-tengod': { name: '십신', source: 'tradition', says: '오행 관계로 비겁·식상·재성·관성·인성을 정한다. 음양이 같을 때와 다를 때를 각각 비견·겁재, 식신·상관, 편·정(재성·관성·인성)으로 읽는다.' },
  'T-hidden-main': { name: '지장간의 본기', source: 'tradition', says: '본기는 지장간에서 해당 지지를 대표하는 기운이다.' },
  'T-elements': { name: '오행 배속', source: 'tradition', says: '천간과 지지마다 배속된 오행이 있다.' },
  'T-links': { name: '합 충 형 해', source: 'tradition', says: '지지끼리 육합, 삼합(세 지지), 충, 형, 해를 살핀다. 천간끼리는 합과 충을 살핀다.' },
  'T-fit': { name: '억부', source: 'tradition', says: '일간의 힘이 지나치면 덜어 내고 부족하면 돕는 관점이다.' },
  'A-main-only': { name: '지지 십신 표시', source: 'app', says: '지장간 가운데 본기 하나로 지지의 대표 십신을 표시한다.' },
  'A-element-count': { name: '겉 글자 오행 개수', source: 'app', says: '태어난 시각을 알면 여덟 글자, 모르면 여섯 글자의 겉 오행을 한 번씩 센다.' },
  'A-fit': { name: '간이 강약과 들어오는 기운', source: 'app', says: '신강·신약과 들어온 그룹을 네 가지로 조합해 장면을 고른다. 중화에는 덧붙이지 않는다.' },
  'A-trine': { name: '삼합과 반합 채택', source: 'app', says: '같은 삼합 무리의 세 지지가 있어야 삼합이다. 왕지가 있는 두 글자만 반합으로 적용하고 양끝 두 글자는 관계 목록에만 표시한다.' },
  'A-strength': { name: '신강 신약 판단', source: 'app', says: '일간을 돕는 글자(비겁 인성)의 비율. 월지는 3배로 센다. 0.55 이상 신강, 0.4 이하 신약, 그 사이 중화. 전문 감정보다 단순하다.' },
  'A-yong': { name: '잘 맞는 기운(간이 용신)', source: 'app', says: '신강은 식상·재성·관성, 신약은 인성·비겁, 중화는 목·화·토·금·수 순서로 후보를 놓는다. 겉 오행 개수가 가장 적은 후보를 고르고 동률이면 앞의 후보를 쓴다.' },
  'A-count-level': { name: '개수 단계', source: 'app', says: '원국의 십신 그룹 개수를 0개, 1~2개, 3개 이상으로 나눠 근거 문장을 고른다(월지 가중 없이 셈).' },
  'A-basis': { name: '운별로 보는 원국 사실', source: 'app', says: '재물은 재성, 연애는 일지(배우자 자리)와 연애성, 일은 관성과 인성, 몸은 오행 많고 적음, 사람은 비겁, 마음은 강약과 인성 식상을 본다.' },
  'A-key-group': { name: '운을 맡은 십신', source: 'app', says: '재물 재성, 연애 남자 재성 여자 관성(성별 모르면 일지 십신), 일 관성, 몸 인성, 사람 비겁, 마음 식상.' },
  'A-link-seat': { name: '합충을 보는 자리', source: 'app', says: '지나가는 지지가 재물과 일은 월지(사회 자리), 나머지 운은 일지(나와 가까운 자리)와 합충형해인지 본다.' },
  'A-tone': { name: '순함표', source: 'app', says: '운마다 십신 10개를 순함(+1) 보통(0) 빠듯(-1)으로 정한 표. 십신의 전통적 뜻을 바탕으로 앱이 정했다.' },
  'A-score': { name: '운의 세기', source: 'app', says: '기본 3에 순함표, 관계값, 용신값을 더한다. 관계값은 충·형·해가 있으면 −1, 그 외에 육합·삼합·반합이 있으면 +1이다. 천간 오행이 간이 용신이면 +1을 더하고 최종 값은 1~5로 제한한다.' },
  'A-focus': { name: '원국 글자와 같은 기운', source: 'app', says: '재물·일·대인은 담당 십신 그룹, 연애는 일지의 그룹을 기간 천간과 비교한다. 건강은 원국에서 고른 오행, 마음은 간이 용신 오행을 기간 천간과 비교한다.' },
  'A-up': { name: '위 기간과 잇기', source: 'app', says: '서로 다른 십신일 때 바로 위 기간과 현재의 순함표가 모두 0이 아니면 네 부호쌍에 따라 연결 문장을 고른다.' },
  'A-again': { name: '같은 십신 되풀이', source: 'app', says: '같은 십신을 가져온 가장 가까운 위 기간에 연결하고 작용과 할 일 문장을 따로 고른다.' },
  'A-timing': { name: '때 계산', source: 'app', says: '담당 십신 그룹이 천간으로 도는 때를 찾는다. 시는 한국 자정 안에서, 일은 월운 종료 절기 전에서, 달은 해당 세운의 양력 연도를 붙여, 해는 남은 대운과 세운이 겹치는 기간에서 고른다.' },
  'A-compat-score': { name: '궁합 점수', source: 'app', says: `기본 ${COMPAT_BASE}점에 관계 점수와 오행 보완 점수를 더하고 ${COMPAT_MIN}~${COMPAT_MAX}점으로 맞춘다. 항목별 점수 크기는 앱이 정했다.` },
  'A-compat-seat': { name: '궁합에서 보는 자리', source: 'app', says: `두 사람의 일간끼리, 일지끼리, 띠(년지)끼리 견준다. 관계 표시는 일간의 합·충과 지지 관계 전체(육합, 반합, 삼합 두 글자, 충, 형, 해)를 다 보여 준다. 점수는 일간(${pts('stemHap', 'stemChung')}), 일지(${pts('dayHap', 'dayHalf', 'dayChung', 'dayHyung', 'dayHae')}), 띠(${pts('zodiacHap', 'zodiacHalf', 'zodiacChung')})에만 준다. 육합이 있으면 반합은 더하지 않고, 삼합 양끝 두 글자와 띠의 형·해는 표시만 한다.` },
  'A-compat-supply': { name: '오행 보완', source: 'app', says: `상대 원국 겉 오행에 내 간이 용신 오행이 2개 이상이면 +${supply(0, [2])}, 1개면 +${supply(0, [1])}을 더한다. 양쪽 방향을 따로 센다.` },
  'C-meaning': { name: '작용 문장', source: 'copy', says: '십신 x 운마다 쓴 풀이 문장.' },
  'C-meaning-again': { name: '이어지는 작용 문장', source: 'copy', says: '위 기간에서 같은 십신이 이어질 때 쓰는 다른 말.' },
  'C-predict': { name: '예측 문장', source: 'copy', says: '십신과 운을 조합해 고른 장면이다. ** 안의 문장을 기본 결론으로 쓰고 조심할 결론이 선택되면 예시 장면으로만 읽는다.' },
  'C-action': { name: '할 일 문장', source: 'copy', says: '십신 x 운마다 쓴 행동 문장.' },
  'C-caution': { name: '살살 가는 결론', source: 'copy', says: '관계 감점이나 세기 2 이하일 때, 십신 예시와 별도로 그 기간의 행동안을 결론으로 골라 보여 준다.' },
  'C-basis': { name: '근거 문장', source: 'copy', says: '운마다 원국 사실(개수 단계, 일지 십신, 오행, 강약, 신살 등)에 붙여 쓴 첫 문장과 기간마다 돌려 고르는 둘째 문장(LUCK_BASIS, LUCK_BASIS_MORE).' },
  'C-lead': { name: '작용 도입문', source: 'copy', says: '일간과 기간 천간을 견준 십신을 알려 주는 공통 도입문(LUCK_LEAD). 여섯 틀을 운과 간지 번호로 돌려 쓴다.' },
  'C-again': { name: '이어짐 도입문', source: 'copy', says: '위 기간과 같은 십신이 이어질 때 작용 맨 앞에 붙는 문장(LUCK_AGAIN).' },
  'C-up': { name: '위 기간 연결 문장', source: 'copy', says: '위 기간과 이 기간의 순함 부호쌍마다 쓴 연결 문장(LUCK_UP).' },
  'C-add': { name: '작용 덧붙임 문장', source: 'copy', says: '합충(LUCK_LINK), 원국과 같은 기운(LUCK_FOCUS), 간이 강약(LUCK_STRENGTH) 가운데 하나를 골라 붙이는 문장.' },
  'C-when': { name: '때 문장', source: 'copy', says: '계산한 때를 맡은 십신 그룹과 함께 넣는 운별 문장(LUCK_WHEN). 때의 끝 글자에 맞춰 조사를 붙인다.' },
  'C-action-again': { name: '이어지는 할 일 문장', source: 'copy', says: '같은 십신이 위 기간에서 이어질 때 그 기간 이름을 넣어 쓰는 운별 할 일(LUCK_ACTION_AGAIN).' },
  'C-action-tone': { name: '세기별 덧붙임 할 일', source: 'copy', says: '세기 1~2(low)나 4~5(high)일 때 기간마다 번갈아 붙이는 한마디(LUCK_ACTION_TONE).' },
  'C-compat': { name: '궁합 문장', source: 'copy', says: '점수 구간별 제목, 십신 관계별 문장, 영역별 풀이 문장.' },
};
const PERIOD_FACT = { today: '오늘 일진', month: '이번 달 월운', year: '올해 세운', dae: '지금 대운' };
// computed values only: the core chips of the basis step, per area (the picked chart fact adds its own)
function basisFacts(area, N, sex) {
  const n = g => N.grp(g) + '개', st = `${C.STRENGTH[N.st.level]} ${Math.round(N.st.ratio * 100)}%`;
  if (area === 'money') return [fact('일간', C.STEMS[N.ds] + C.ELEMENTS[C.stemEl(N.ds)]), fact('재성', n(2))];
  if (area === 'love') { const lg = keyGroup('love', N, sex); return [fact('일지', `${C.BRANCHES[N.dayBranch]} ${C.TEN_GODS[N.dayGod]}`), fact(T.GROUP[lg].name, n(lg))]; }
  if (area === 'work') return [fact('관성', n(3))];
  if (area === 'health') return [fact('오행', C.ELEMENTS.map((e, i) => e + N.count[i]).join(' '))];
  if (area === 'people') return [fact('비겁', n(0))];
  return [fact('강약', st), fact('잘 맞는 기운', C.ELEMENTS[N.st.yong])];
}
const BASIS_RULES = { money: ['T-tengod', 'A-count-level'], love: ['T-tengod', 'T-hidden-main', 'A-main-only', 'A-key-group'], work: ['T-tengod', 'A-count-level'], health: ['T-elements', 'A-element-count', 'A-strength', 'A-yong'], people: ['T-tengod', 'A-count-level', 'A-strength'], mind: ['A-strength', 'A-yong', 'T-tengod'] };

// one period (kind: today | month | year | dae) read for every area.
// ctx: { now, sex, up: {kind, X} (the period above), above: every period above (nearest first), top: year pillar, mid: month pillar, dae: the running 대운 }
// When a period above already brought the same ten god, its meaning was read there: say it continues instead of repeating it.
// Each area: verdict (the one emphasized line), score (with the terms that make it), steps 근거 -> 작용 -> 예측 -> 할 일, each with computed facts and rule ids.
export function readFortune(P, X, kind, ctx = {}) {
  const N = natalFacts(P), K = T.LUCK_KIND[kind], god = C.tenGod(N.ds, X.stem), godB = C.tenGodB(N.ds, X.branch), el = C.stemEl(X.stem), links = C.passingLinks(P, X);
  const v = { ...K, label: C.pillarName(X) + K.mark, stemEl: C.STEMS[X.stem] + C.ELEMENTS[el], god: C.TEN_GODS[god], word: T.TEN_GOD[god].word, me: C.STEMS[N.ds] + C.ELEMENTS[C.stemEl(N.ds)] };
  const above = ctx.above ?? (ctx.up ? [ctx.up] : []);
  const rep = above.find(u => C.tenGod(N.ds, u.X.stem) === god);
  const areas = T.LUCK_AREAS.map(({ key, title, glyph, color, word }, i) => {
    const aw = rep && { above: T.LUCK_UP_NAME[rep.kind], now: K.period, god: v.god, area: word }, lead = fill(T.LUCK_LEAD[(i + X.i) % T.LUCK_LEAD.length], v);
    const seat = LINK_SEAT[key] || '일', yongHit = el === N.st.yong;
    const seatLinks = links.filter(l => l.seat === seat && l.part === '지');
    const here = seatLinks.map(l => l.kind), full = seatLinks.find(l => l.group);
    const clashes = here.filter(k => careKinds.includes(k)), joins = here.filter(k => goodKinds.includes(k));
    const lk = clashes.length ? 'clash' : joins.length ? 'join' : null;
    const chosen = clashes.length ? clashes : joins;
    const terms = [{ rule: 'A-score', k: '기본', delta: 3 }, { rule: 'A-tone', k: '순함표', delta: T.LUCK_TONE[key][god] }, { rule: 'A-link-seat', k: seat + '지 합충', delta: lk === 'join' ? 1 : lk === 'clash' ? -1 : 0 }, { rule: 'A-yong', k: '잘 맞는 기운', delta: yongHit ? 1 : 0 }];
    const raw = terms.reduce((s, t) => s + t.delta, 0);
    const value = Math.max(1, Math.min(5, raw));
    const bp = basisPick(key, N, basisMore(key, N, ctx.sex), kind);
    const link = lk ? fill(T.LUCK_LINK[key][lk], { seat: seat + '지' }) : '', focus = !link && focusOf(key, N, god, el), fit = !link && !focus && strengthOf(key, N, god);
    const kg = keyGroup(key, N, ctx.sex), pred = T.LUCK_PREDICT[key][god], times = timesOf(kind, X, N.ds, kg, ctx);
    const tone = value <= 2 ? 'low' : value >= 4 ? 'high' : null, up = !aw && upLine(key, i, N, god, ctx.up, K.period);
    const cautious = lk === 'clash' || tone === 'low';
    const upX = (aw ? rep : ctx.up) || null;
    const steps = [
      { step: 'basis', label: '근거', facts: [...basisFacts(key, N, ctx.sex), ...bp.facts].filter((f, j, all) => all.findIndex(x => x.k === f.k) === j), text: bp.text, rules: [...BASIS_RULES[key], 'A-basis', 'C-basis:' + key] },
      { step: 'effect', label: '작용',
        facts: [fact(PERIOD_FACT[kind], C.pillarName(X)), fact('천간 십신', v.god), fact('지지 십신', C.TEN_GODS[godB]),
          ...(here.length ? [fact(seat + '지와 관계', here.join(' '))] : []),
          ...(full ? [fact('삼합 구성', full.group + ' (' + full.seats.map(s => s === '운' ? '기간 지지' : s + '지').join('·') + ')')] : []),
          ...(lk ? [fact('세기에 반영', chosen.join('·') + (lk === 'clash' ? ' −1' : ' +1'))] : []),
          ...(focus ? [focus.fact] : []),
          ...(fit ? [fact('강약', strengthLabel(N.st))] : []),
          ...(upX ? [fact(T.LUCK_UP_NAME[upX.kind], `${C.pillarName(upX.X)} ${C.TEN_GODS[C.tenGod(N.ds, upX.X.stem)]}`)] : []),
          ...(yongHit ? [fact('잘 맞는 기운', C.ELEMENTS[el] + ' 들어옴')] : [])],
        text: [aw ? fill(T.LUCK_AGAIN[(i + X.i) % T.LUCK_AGAIN.length], aw) : up, lead, aw ? T.LUCK_MEANING_AGAIN[key][god] : T.LUCK_MEANING[key][god], link || focus?.text || fit,
          clashes.length && joins.length ? `${joins.join('·')}도 있지만 ${K.period} ${title} 세기에는 ${josa(clashes.join('·'), '을', '를')} 우선해서 1점을 뺐어.` : ''].filter(Boolean).join(' '),
        rules: ['T-pillars', 'T-tengod', 'T-hidden-main', 'A-main-only', 'C-lead', aw && 'A-again', aw && 'C-again', (aw ? 'C-meaning-again:' : 'C-meaning:') + key + ':' + god, up && 'A-up', up && 'C-up', here.length > 0 && 'T-links', here.some(k => ['삼합', '반합', '삼합 두 글자'].includes(k)) && 'A-trine', link && 'A-link-seat', focus && 'A-focus', fit && 'T-fit', fit && 'A-fit', fit && 'A-strength', (link || focus || fit) && 'C-add:' + key].filter(Boolean) },
      { step: 'predict', label: '예측', facts: [fact('맡은 십신', T.GROUP[kg].name), ...(times ? [fact('때', times)] : [])],
        text: [cautious && key !== 'health' ? `${K.when} ${v.god}의 ${word} 장면인 “${firstSentence(pred).replace(/\*\*/g, '').replace(/\.$/, '')}”를 참고해.` : K.when + ' ' + (aw ? firstSentence(pred) : pred).replace(/\*\*/g, ''), times && fill(T.LUCK_WHEN[key], { times, group: T.GROUP[kg].name })].filter(Boolean).join(' '),
        rules: ['C-predict:' + key + ':' + god, 'A-key-group', times && 'A-timing', times && 'C-when:' + key].filter(Boolean) },
      { step: 'todo', label: '할 일', facts: [fact('세기', `${value} ${T.LUCK_SCORE[value]}`)],
        text: [aw ? fill(T.LUCK_ACTION_AGAIN[key], aw) : T.LUCK_ACTION[key][god], tone && T.LUCK_ACTION_TONE[key][tone][KIND_IDX[kind] % 2]].filter(Boolean).join(' '),
        rules: [...(aw ? ['A-again', 'C-action-again:' + key] : ['C-action:' + key + ':' + god]), tone && 'A-score', tone && 'C-action-tone:' + key + ':' + tone].filter(Boolean) },
    ];
    const verdict = '**' + (cautious ? T.LUCK_CAUTION[key] : pred.split('**')[1]) + '**';
    return { key, title, glyph, color, score: { raw, value, label: T.LUCK_SCORE[value], terms }, verdict: { text: verdict, parts: splitEm(verdict), rule: cautious ? 'C-caution:' + key : 'C-predict:' + key + ':' + god },
      steps, text: [verdict + '.', ...steps.map(s => s.text)].join(' ') };
  });
  const S = T.LUCK_SUMMARY, g = x => C.TEN_GODS[C.tenGod(N.ds, x.stem)];
  const chain = kind === 'today' && ctx.top && ctx.mid ? fill(S.today, { yGod: g(ctx.top), mGod: g(ctx.mid), god: v.god })
    : kind === 'month' && ctx.top ? fill(S.month, { yGod: g(ctx.top), god: v.god })
    : kind === 'year' ? (ctx.dae ? fill(S.year, { dAge: Math.floor(ctx.dae.age), dGod: g(ctx.dae.pillar), god: v.god }) : fill(S.yearOnly, v))
    : kind === 'dae' && ctx.dae ? fill(S.dae, { dAge: Math.floor(ctx.dae.age), god: v.god }) : '';
  const sc = areas.map(a => a.score.value), hi = Math.max(...sc), lo = Math.min(...sc), word = s => T.LUCK_AREAS[sc.indexOf(s)].word;
  const summary = [chain, hi === lo ? fill(S.even, K) : fill(S.rank, { best: word(hi), worst: word(lo) })].filter(Boolean).join(' ');
  return { kind, name: K.tab, god, period: { pillar: C.pillarName(X), godStem: v.god, godBranch: C.TEN_GODS[godB], stage: C.STAGES[C.stage(N.ds, X.branch)] }, summary, areas };
}

/* ---------- 오늘 해 볼 일 하나 ---------- */
// rest on low-energy or heavy (편관) or resting (정인) days; write things down on talking (상관), tidying (정재), thinking (편인) days; else walk
export function pickTodo(god, energy) {
  const k = energy <= 2 || god === 6 || god === 9 ? 'rest' : [3, 5, 8].includes(god) ? 'tidy' : 'walk';
  return { kind: k, ...T.TODO[k] };
}

/* ---------- 태어난 때 안내 (시각 모름, 절기 경계) ---------- */
export function birthNotes(b) {
  const out = [];
  if (b.h == null) out.push(T.BIRTH_NOTE.noTime);
  if (C.termGapHours(b) < (b.h == null ? 24 : 3)) out.push(T.BIRTH_NOTE.nearTerm);
  return out;
}

/* ---------- 예시 보기: 가상의 두 사람 (저장하지 않는다) ---------- */
export const SAMPLE = {
  me: { name: '예시', cal: 'solar', date: '1993-04-17', time: '09:40', sex: 'f', fix: false },
  p2: { name: '예시 친구', cal: 'solar', date: '1991-10-03', time: '', sex: 'm', fix: false },
};

/* ---------- 궁합 (two charts side by side) ---------- */
// Score is for fun and never scary: 45..98. Each part adds or takes a few points and leaves a reason.
export function compatScore(A, B) {
  const a = A.day, b = B.day, parts = [];
  const add = (key, why) => parts.push({ key, points: COMPAT_POINTS[key], why });
  const sl = C.stemLinks(a.stem, b.stem);
  if (sl.includes('합')) add('stemHap', '일간이 서로 합');
  if (sl.includes('충')) add('stemChung', '일간이 서로 충');
  const dl = C.branchLinks(a.branch, b.branch);
  if (dl.includes('육합')) add('dayHap', '일지 육합'); else if (dl.includes('반합')) add('dayHalf', '일지 반합');
  if (dl.includes('충')) add('dayChung', '일지 충');
  if (dl.includes('형')) add('dayHyung', '일지 형');
  if (dl.includes('해')) add('dayHae', '일지 해');
  const zl = C.branchLinks(A.year.branch, B.year.branch);
  if (zl.includes('육합')) add('zodiacHap', '띠 육합'); else if (zl.includes('반합')) add('zodiacHalf', '띠 반합');
  if (zl.includes('충')) add('zodiacChung', '띠 충');
  const ya = C.strength(A).yong, yb = C.strength(B).yong;
  const ab = supply(ya, C.elementCount(B)), ba = supply(yb, C.elementCount(A));
  if (ab) parts.push({ key: 'supplyA', points: ab, why: `상대가 내게 필요한 ${C.ELEMENTS[ya]} 기운을 가짐` });
  if (ba) parts.push({ key: 'supplyB', points: ba, why: `내가 상대에게 필요한 ${C.ELEMENTS[yb]} 기운을 가짐` });
  const rawScore = COMPAT_BASE + parts.reduce((s, p) => s + p.points, 0);
  const score = Math.max(COMPAT_MIN, Math.min(COMPAT_MAX, rawScore));
  return { score, rawScore, parts, godAB: C.tenGod(a.stem, b.stem), godBA: C.tenGod(b.stem, a.stem), dayLinks: dl, zodiacLinks: zl, stemLinks: sl, ya, yb, ab, ba };
}
// names: display names ('나', '지수' ...). Returns the card: title, lines, good, care, detail
export function readCompat(A, B, nameA, nameB) {
  const s = compatScore(A, B), band = T.COMPAT_BAND.find(x => s.score >= x.min);
  const good = [], care = [];
  if (s.stemLinks.includes('합')) good.push(T.COMPAT_LINK.stemHap);
  if (s.stemLinks.includes('충')) care.push(T.COMPAT_LINK.stemChung);
  if (s.parts.some(p => p.key === 'dayHap')) good.push(T.COMPAT_LINK.dayHap);
  if (s.parts.some(p => p.key === 'dayHalf')) good.push(T.COMPAT_LINK.dayHalf);
  for (const k of ['충', '형', '해']) if (s.dayLinks.includes(k)) care.push(T.COMPAT_LINK['day' + k]);
  if (s.parts.some(p => p.key === 'zodiacHap' || p.key === 'zodiacHalf')) good.push(T.COMPAT_LINK.zodiacGood);
  if (s.zodiacLinks.includes('충')) care.push(T.COMPAT_LINK.zodiacChung);
  const subj = n => (n === '나' ? '내가' : josa(n, '이', '가'));
  if (s.ab) good.push(`${subj(nameB)} ${nameA}한테 모자란 ${C.ELEMENTS[s.ya]} 기운을 채워 줘.`);
  if (s.ba) good.push(`${subj(nameA)} ${nameB}한테 모자란 ${C.ELEMENTS[s.yb]} 기운을 채워 줘.`);
  if (!good.length) good.push(T.COMPAT_LINK.plainGood);
  if (!care.length) care.push(T.COMPAT_LINK.plainCare);
  return {
    score: s.score, title: band.title, say: band.say,
    lines: [`${nameA}한테 ${josa(nameB, '은', '는')} ${T.COMPAT_GOD[s.godAB]}`, `${nameB}한테 ${josa(nameA, '은', '는')} ${T.COMPAT_GOD[s.godBA]}`],
    good, care, tip: T.COMPAT_TIP[s.godAB >> 1], areas: compatAreas(A, B, nameA, nameB, s),
    detail: [`일간 ${C.STEMS[A.day.stem]} / ${C.STEMS[B.day.stem]}: 서로 ${C.TEN_GODS[s.godAB]}, ${C.TEN_GODS[s.godBA]}`,
      `일지 ${C.BRANCHES[A.day.branch]} / ${C.BRANCHES[B.day.branch]}${s.dayLinks.length ? ': ' + s.dayLinks.join(', ') : ''}`,
      `띠 ${C.ZODIAC[A.year.branch]} / ${C.ZODIAC[B.year.branch]}${s.zodiacLinks.length ? ': ' + s.zodiacLinks.join(', ') : ''}`,
      ...s.parts.map(p => `${p.why} (${p.points > 0 ? '+' : ''}${p.points})`),
      ...(s.dayLinks.includes('삼합 두 글자') || s.zodiacLinks.includes('삼합 두 글자') ? ['삼합 무리의 양끝 두 글자는 점수에 들어가지 않아요.'] : []),
      `기본 ${COMPAT_BASE}점에서 더하고 빼면 ${s.rawScore}점이에요. ${COMPAT_MIN}~${COMPAT_MAX}점 범위로 맞춘 결과는 ${s.score}점이에요.`],
  };
}

// 궁합 영역별 (성격 합, 대화, 갈등 지점, 함께하면 좋은 것): basis, what it does, what happens, what to do
function compatAreas(A, B, nameA, nameB, s) {
  const X = T.COMPAT_AREA, a = A.day.stem, b = B.day.stem;
  const sik = P => C.letters(P).filter(l => l.god >> 1 === 1).length, na = sik(A), nb = sik(B);
  const v = { A: nameA, B: nameB, sa: C.STEMS[a] + C.ELEMENTS[C.stemEl(a)], sb: C.STEMS[b] + C.ELEMENTS[C.stemEl(b)], picA: T.DAY_MASTER[a].pic, picB: T.DAY_MASTER[b].pic,
    na, nb, da: C.BRANCHES[A.day.branch], db: C.BRANCHES[B.day.branch], za: C.ZODIAC[A.year.branch], zb: C.ZODIAC[B.year.branch], ya: C.ELEMENTS[s.ya], yb: C.ELEMENTS[s.yb] };
  const rel = C.relation(a, b), talk = na >= 2 && nb >= 2 ? 'both' : na >= 2 ? 'a' : nb >= 2 ? 'b' : 'few';
  const clash = ['충', '형', '해'].find(k => s.dayLinks.includes(k)) || (s.stemLinks.includes('충') ? 'stem' : s.zodiacLinks.includes('충') ? 'zodiac' : 'none');
  const g = s.godAB >> 1;
  const rows = {
    nature: [X.nature.basis, X.nature.act[rel], s.stemLinks.includes('합') ? X.nature.hap : s.stemLinks.includes('충') ? X.nature.chung : '', X.nature.pred[rel], X.nature.todo[rel]],
    talk: [X.talk.basis, X.talk.act[talk], X.talk.pred[talk], X.talk.todo[talk]],
    clash: [X.clash.basis[clash], X.clash.act[clash], X.clash.pred[clash], X.clash.todo[clash]],
    together: [X.together.basis, X.together.act[g], X.together.pred[g], X.together.todo[g]],
  };
  return T.COMPAT_AREAS.map(({ key, title }) => {
    const text = fill(rows[key].filter(Boolean).join(' '), v);
    return { key, title, text, parts: splitEm(text) };
  });
}
