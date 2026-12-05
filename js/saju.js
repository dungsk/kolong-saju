// The 사주 screen: up to 3 people, three tabs (운세 / 나는 어떤 사람 / 궁합). Readings come from reading.js; this file only draws.
// Birth data stays on this device (and in your own Drive after a login).
import { SP } from './config.js';
import { get, put, remove } from './store.js';
import * as C from './core.js';
import * as R from './reading.js';
import { ELEMENT_COLOR, DISCLAIMER, LOCKED } from './texts.js';
import { $, el, toast } from './ui.js';
import { reward } from './bones.js';

const KEYS = ['me', 'p2', 'p3'];
const CUR = 'kolong-saju-cur';
export const view = { editing: null, tab: 'luck', partner: null }; // editing: profile key being edited, or null
const curKey = () => { const k = localStorage.getItem(CUR); return k && get('profiles', k) ? k : 'me'; };
const people = () => KEYS.filter(k => get('profiles', k));

/* ---------- form ---------- */
const form = { cal: 'solar', sex: '' };
function pressSeg(id, value) { for (const b of $(id).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === value)); }
function setCal(v) { form.cal = v; pressSeg('calSeg', v); $('leapBox').hidden = v !== 'lunar'; dateHint(); }
function setSex(v) { form.sex = v; pressSeg('sexSeg', v); }
$('calSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setCal(b.dataset.v); });
$('sexSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setSex(b.dataset.v); });
// typed fields: digits only, and a hint line that says how the date was read
const digits = e => { e.target.value = e.target.value.replace(/\D/g, ''); };
function dateHint() {
  const raw = $('dateIn').value, ymd = R.parseDate(raw);
  let t = '';
  if (raw.length === 8 && !ymd) t = '날짜를 다시 확인해 주세요';
  else if (ymd && form.cal === 'lunar') {
    const [y, m, d] = ymd.split('-').map(Number), s = C.lunarToSolar(y, m, d, $('leapIn').checked);
    t = s ? `음력 ${R.showDate(ymd)}${$('leapIn').checked ? ' 윤달' : ''} = 양력 ${R.showDate(R.solarDateOf(s))}` : '그런 음력 날짜가 없어요';
  } else if (ymd) t = `양력 ${R.showDate(ymd)}`;
  $('dateHint').textContent = t;
}
$('dateIn').addEventListener('input', e => { digits(e); dateHint(); });
$('timeIn').addEventListener('input', digits);
$('leapIn').addEventListener('change', dateHint);
$('noTime').addEventListener('change', () => { $('timeIn').disabled = $('noTime').checked; if ($('noTime').checked) $('timeIn').value = ''; });

function fillForm(p) {
  $('nameIn').value = p ? p.name || '' : '';
  setCal(p && p.cal === 'lunar' ? 'lunar' : 'solar');
  setSex(p ? p.sex || '' : '');
  $('dateIn').value = p ? (p.cal === 'lunar' ? p.ldate : p.date).replace(/-/g, '') : '';
  $('leapIn').checked = !!(p && p.leap);
  $('timeIn').value = p && p.time ? p.time.replace(':', '') : '';
  $('noTime').checked = !!p && !p.time; $('timeIn').disabled = $('noTime').checked;
  $('fixIn').checked = !!(p && p.fix);
  dateHint();
}
function readForm() {
  const ymd = R.parseDate($('dateIn').value);
  const p = { name: $('nameIn').value.trim().slice(0, 12), cal: form.cal, sex: form.sex, time: $('noTime').checked ? '' : R.parseTime($('timeIn').value) || '', fix: $('fixIn').checked };
  if (form.cal === 'lunar') { p.ldate = ymd || ''; p.leap = $('leapIn').checked; } else p.date = ymd || '';
  return p;
}
$('saveBtn').addEventListener('click', () => {
  const p = readForm();
  if (!R.parseDate($('dateIn').value)) return toast('생년월일 8자리를 넣어 주세요. 예: 19951229');
  if (!$('noTime').checked && !p.time) return toast('시각 4자리를 넣거나 시각 모름을 눌러 주세요. 예: 0830');
  const b = R.birthOf(p);
  if (!b) return toast(p.cal !== 'lunar' ? '태어난 날을 넣어 주세요' : p.leap ? '그해에는 그 윤달이 없어요. 윤달 체크를 확인해 주세요' : '음력 날짜를 다시 확인해 주세요 (1900~2049년)');
  if (R.solarDateOf(b) < '1900-01-01' || R.solarDateOf(b) > C.today()) return toast('1900년부터 오늘까지의 날짜만 볼 수 있어요');
  if (p.cal === 'lunar') p.date = R.solarDateOf(b);
  put('profiles', view.editing, p);
  localStorage.setItem(CUR, view.editing);
  view.editing = null; render(); scrollTo(0, 0);
});
$('cancelBtn').addEventListener('click', () => { view.editing = null; render(); });
$('delBtn').addEventListener('click', () => {
  const k = view.editing; if (!k || k === 'me') return;
  remove('profiles', k); localStorage.setItem(CUR, 'me'); view.editing = null; render(); toast('지웠어요');
});
$('editBtn').addEventListener('click', () => { view.editing = curKey(); render(); });
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; view.tab = b.dataset.v; render(); scrollTo(0, 0); });

/* ---------- small drawing helpers ---------- */
const lines = arr => arr.filter(Boolean).map(t => el('p', {}, t));
function details(items) {
  if (!items.length) return null;
  return el('details', { className: 'more' }, el('summary', {}, '자세히 (용어)'), el('ul', {}, ...items.map(t => el('li', {}, t))));
}
const meter = n => el('span', { className: 'meter', role: 'img', 'aria-label': `기운 5칸 중 ${n}칸` }, ...[1, 2, 3, 4, 5].map(i => el('i', { className: i <= n ? 'on' : '' })));
// CSS custom properties need setProperty (assigning them on node.style is silently ignored)
const vars = (node, o) => { for (const k in o) node.style.setProperty(k, o[k]); return node; };
const tile = (ch, e) => vars(el('b', { className: 'tile' }, ch), { '--c': ELEMENT_COLOR[e] });
const editNow = () => { view.editing = curKey(); render(); };

/* ---------- people bar ---------- */
function drawPeople() {
  const cur = curKey();
  const chips = people().map(k => el('button', { type: 'button', className: 'person', 'aria-pressed': String(k === cur),
    onclick: () => { localStorage.setItem(CUR, k); render(); } }, get('profiles', k).name || (k === 'me' ? '나' : '이름 없음')));
  const free = KEYS.find(k => !get('profiles', k));
  if (free) chips.push(el('button', { type: 'button', className: 'person add', onclick: () => { view.editing = free; render(); } }, '+ 함께 볼 사람'));
  $('people').replaceChildren(...chips);
}

/* ---------- 운세 tab ---------- */
function drawToday(t, who) {
  const now = new Date();
  $('sajuBuddy').src = SP[t.sprite];
  $('sajuSay').textContent = `${who}오늘은 ${t.title}이야!`;
  $('todayCard').replaceChildren(
    el('p', { className: 'kicker' }, `${now.getMonth() + 1}월 ${now.getDate()}일 ${C.pillarName(t.pillar)}일의 운세`),
    el('h3', {}, t.title, meter(t.energy)),
    el('p', { className: 'big' }, t.say),
    ...t.good.map(g => el('p', { className: 'signal' }, g)),
    el('div', { className: 'parts' }, ...t.parts.map(p => el('div', {}, el('span', {}, p.when), el('b', {}, p.text)))),
    el('div', { className: 'twin' },
      el('div', { className: 'care' }, el('h4', {}, '조심할 일'), ...lines(t.care)),
      el('div', { className: 'good' }, el('h4', {}, '해 볼 것'), ...lines([t.tip]))),
    el('p', { className: 'lucky' }, el('i', { style: { background: ELEMENT_COLOR[t.lucky.el] } }),
      `오늘 행운의 색은 ${t.lucky.color}, 숫자는 ${t.lucky.number}, 방향은 ${t.lucky.dir}`),
    details(t.detail));
}
function drawPeriod(r) {
  const card = el('article', { className: 'card period' },
    el('p', { className: 'kicker' }, `${r.name} ${C.pillarName(r.pillar)}`),
    el('h3', {}, r.theme, meter(r.energy)),
    el('p', { className: 'muted' }, [r.energyText + '.', r.inner].filter(Boolean).join(' ')),
    el('div', { className: 'twin' },
      el('div', { className: 'good' }, el('h4', {}, '좋은 흐름'), ...lines(r.good)),
      el('div', { className: 'care' }, el('h4', {}, '조심할 일'), ...lines(r.care))),
    el('p', { className: 'tryline' }, el('b', {}, '해 볼 것'), r.try));
  if (r.areas) card.append(el('dl', { className: 'areas' }, ...r.areas.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])));
  const d = details(r.detail); if (d) card.append(d);
  return card;
}
// the life graph: one bar per 10 years, height = energy, color = the element of that period's stem
function drawDae(dae) {
  if (!dae) {
    $('daeCard').replaceChildren(el('h3', {}, '인생 기운 그래프'),
      el('p', { className: 'muted' }, '성별을 넣으면 10년마다 바뀌는 큰 흐름(대운)을 그려 줄게. 대운은 성별에 따라 도는 방향이 달라.'),
      el('button', { type: 'button', className: 'btn small plain', onclick: editNow }, '성별 넣기'));
    return;
  }
  const bars = dae.list.map((x, i) => vars(el('li', { className: i === dae.at ? 'now' : '' },
    el('span', { className: 'bar' }), el('b', {}, C.pillarName(x.pillar)), el('small', {}, `${x.age}세`)), { '--h': x.energy, '--c': ELEMENT_COLOR[C.stemEl(x.pillar.stem)] }));
  const cur = dae.list[dae.at];
  const nowLine = cur ? `지금은 ${cur.age}세에 들어선 ${C.pillarName(cur.pillar)} 대운, 한마디로 ${cur.theme}야.` : `첫 대운은 만 ${Math.floor(dae.startAge)}세쯤 시작돼.`;
  $('daeCard').replaceChildren(el('h3', {}, '인생 기운 그래프'),
    el('ol', { className: 'life', 'aria-label': '10년마다의 기운' }, ...bars),
    el('p', { className: 'muted' }, nowLine + ' 막대가 높을수록 힘이 붙는 때야.'),
    details([`대운 ${dae.forward ? '순행' : '역행'}, 대운수 약 ${Math.round(dae.startAge)} (만 나이)`, ...dae.list.map(x => `${x.age}세 ${C.pillarName(x.pillar)} (${C.pillarHanja(x.pillar)}): ${x.theme}`)]));
}

/* ---------- 나는 어떤 사람 tab ---------- */
function drawChart(P, count, birthLine) {
  const ch = R.chart(P), max = Math.max(...count, 1);
  const cols = ch.map(c => c.empty
    ? el('div', { className: 'pl empty' }, el('small', {}, c.label), el('em', {}, ''), el('b', { className: 'tile' }, '?'), el('b', { className: 'tile' }, '?'), el('em', {}, ''), el('span', {}, '모름'))
    : el('div', { className: 'pl' + (c.me ? ' me' : '') }, el('small', {}, c.label),
      el('em', {}, c.stemGod), tile(C.STEMS_H[c.stem], C.stemEl(c.stem)), tile(C.BRANCHES_H[c.branch], C.branchEl(c.branch)),
      el('em', {}, c.branchGod), el('span', {}, C.STEMS[c.stem] + C.BRANCHES[c.branch])));
  $('chartCard').replaceChildren(
    el('p', { className: 'kicker' }, birthLine),
    el('div', { className: 'pillars' }, ...cols),
    el('div', { className: 'els' }, ...C.ELEMENTS.map((e, i) => el('div', { className: 'el' },
      el('span', {}, e), el('i', {}, el('em', { style: { width: (count[i] / max * 100) + '%', background: ELEMENT_COLOR[i] } })), el('b', {}, String(count[i]))))),
    details(ch.filter(c => !c.empty).map(c => `${c.label}주 ${C.STEMS[c.stem]}${C.BRANCHES[c.branch]}: 12운성 ${c.stage}, 지장간 ${c.hidden}`)));
}

/* ---------- 궁합 tab ---------- */
const nameOf = k => get('profiles', k).name || (k === 'me' ? '나' : '이 사람');
function drawMatch(key, P) {
  const others = people().filter(k => k !== key);
  if (!others.length) {
    $('matchPick').replaceChildren();
    $('matchCard').replaceChildren(el('h3', {}, '누구랑 볼까?'),
      el('p', {}, '궁합을 보려면 한 사람이 더 있어야 해. 가족이나 친구, 연인의 생일을 넣어 줘.'),
      el('button', { type: 'button', className: 'btn small', onclick: () => { view.editing = KEYS.find(k => !get('profiles', k)); render(); } }, '+ 함께 볼 사람'));
    return;
  }
  if (!others.includes(view.partner)) view.partner = others[0];
  $('matchPick').replaceChildren(...others.map(k => el('button', { type: 'button', className: 'person', 'aria-pressed': String(k === view.partner),
    onclick: () => { view.partner = k; render(); } }, `${nameOf(key)} + ${nameOf(k)}`)));
  const B = C.saju(R.birthOf(get('profiles', view.partner))), c = R.readCompat(P, B, nameOf(key), nameOf(view.partner));
  $('matchCard').replaceChildren(
    el('p', { className: 'kicker' }, `${R.josa(nameOf(key), '과', '와')} ${nameOf(view.partner)}의 궁합`),
    el('div', { className: 'score' }, el('b', {}, String(c.score)), el('span', {}, '점')),
    el('h3', {}, c.title),
    el('p', { className: 'big' }, c.say),
    ...lines(c.lines),
    el('div', { className: 'twin' },
      el('div', { className: 'good' }, el('h4', {}, '잘 맞는 점'), ...lines(c.good)),
      el('div', { className: 'care' }, el('h4', {}, '조심할 일'), ...lines(c.care))),
    el('p', { className: 'tryline' }, el('b', {}, '둘이 해 볼 것'), c.tip),
    details(c.detail));
}

/* ---------- render ---------- */
export function render() {
  const editing = view.editing || (!get('profiles', 'me') ? 'me' : null);
  $('formCard').hidden = !editing; $('result').hidden = !!editing;
  if (editing) {
    view.editing = editing;
    const p = get('profiles', editing);
    fillForm(p);
    $('formTitle').textContent = editing === 'me' ? '내 생일' : p ? `${p.name || '이 사람'}의 생일` : '함께 볼 사람의 생일';
    $('cancelBtn').hidden = !get('profiles', 'me');
    $('delBtn').hidden = editing === 'me' || !p;
    $('sajuBuddy').src = SP.curious;
    $('sajuSay').textContent = editing === 'me' && !p ? '태어난 날을 알려 주면 운세랑 사주를 봐 줄게!' : '정확할수록 잘 봐 줄 수 있어!';
    return;
  }
  const key = curKey(), p = get('profiles', key), b = R.birthOf(p);
  if (!b) { view.editing = key; return render(); }
  const P = C.saju(b), who = p.name ? `${p.name}, ` : '';
  drawPeople();
  pressSeg('tabs', view.tab);
  $('luckTab').hidden = view.tab !== 'luck'; $('meTab').hidden = view.tab !== 'me'; $('matchTab').hidden = view.tab !== 'match';
  drawMatch(key, P);

  const luck = R.readLuck(P, b, p.sex, new Date());
  drawToday(luck.today, who);
  drawDae(luck.dae);
  $('periods').replaceChildren(...[luck.month, luck.year, luck.dae && luck.dae.now].filter(Boolean).map(drawPeriod));
  if (key === 'me' && reward('saju:' + C.today(), 10, '오늘의 운세')) toast('평원에 뼈다귀 10개를 보냈어요', 2);

  const me = R.readMe(P);
  const birthLine = (p.cal === 'lunar' ? `음력 ${p.ldate.replace(/-/g, '. ')}.${p.leap ? ' 윤달' : ''} (양력 ${p.date.replace(/-/g, '. ')}.)` : `양력 ${p.date.replace(/-/g, '. ')}.`)
    + (p.time ? ` ${p.time}${p.fix ? ' (30분 보정)' : ''}` : ' 시각 모름') + `, ${C.ZODIAC[P.year.branch]}띠`;
  drawChart(P, me.count, birthLine);
  $('meCards').replaceChildren(...me.cards.map(c => el('article', { className: 'card trait' }, el('h3', {}, c.title), ...lines(c.lines), details(c.detail))));
  $('lockedList').replaceChildren(...LOCKED.map(t => el('li', {}, t)));
  $('disclaimer').textContent = DISCLAIMER;
}
export const chipText = () => {
  const p = get('profiles', curKey()), b = p && R.birthOf(p);
  if (!b) return '사주 입력 전';
  const P = C.saju(b); return `${C.STEMS[P.day.stem]}${C.ELEMENTS[C.stemEl(P.day.stem)]}, ${C.ZODIAC[P.year.branch]}띠`;
};
