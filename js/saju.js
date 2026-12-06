// The 사주 screen: up to 3 people, three tabs (운세 / 나는 어떤 사람 / 궁합). Readings come from reading.js; this file only draws.
// Birth data stays on this device (and in your own Drive after a login).
import { SP } from './config.js';
import { get, put, remove } from './store.js';
import * as C from './core.js';
import * as R from './reading.js';
import { ELEMENT_COLOR, DISCLAIMER, LOCKED, SAMPLE_NOTE } from './texts.js';
import { $, el, toast } from './ui.js';
import { reward } from './bones.js';
import { isDev, devPanel, devNatal, devCompat, stateRows } from './dev.js';
import { mountDevNotes } from './devnotes.js';

const KEYS = ['me', 'p2', 'p3'];
const CUR = 'kolong-saju-cur';
// editing: profile key being edited, or null. sample: showing the made-up example (nothing saved, no reward)
export const view = { editing: null, tab: 'luck', luck: 'today', partner: null, sample: false };
const prof = k => (view.sample ? R.SAMPLE[k] : get('profiles', k));
const curKey = () => { if (view.sample) return 'me'; const k = localStorage.getItem(CUR); return k && get('profiles', k) ? k : 'me'; };
const people = () => KEYS.filter(k => prof(k));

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
$('luckSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; view.luck = b.dataset.v; render(); });
$('sampleBtn').addEventListener('click', () => { view.sample = true; view.editing = null; render(); scrollTo(0, 0); });
$('sampleExit').addEventListener('click', () => { view.sample = false; view.editing = 'me'; render(); scrollTo(0, 0); });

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
const editNow = () => { if (view.sample) { view.sample = false; view.editing = 'me'; } else view.editing = curKey(); render(); };
// reading.js marks the key conclusion; it is drawn bold and underlined
const emText = parts => parts.map(x => (x.em ? el('strong', {}, el('u', {}, x.text)) : x.text));
// one period: a "한눈에" card (the chain from the period above + one row per area), then one card per area.
// Each area card shows its conclusion first; the reasoning (근거, 흐름, 예측, 할 일) folds out.
const areaId = (f, a) => `luck-${f.kind}-${a.key}`;
const glyph = a => vars(el('span', { className: 'glyph', 'aria-hidden': 'true' }, a.glyph), { '--a': a.color });
function drawFortune(f) {
  const rows = f.areas.map(a => vars(el('li', {}, el('a', { href: '#' + areaId(f, a) }, glyph(a), el('span', { className: 'name' }, a.title.split(' ')[0]), meter(a.score.value), el('small', {}, a.score.label))), { '--a': a.color }));
  const glance = el('article', { className: 'card glance' }, el('h3', {}, `${f.name} 한눈에`), el('p', {}, f.summary), el('ul', {}, ...rows));
  const signed = n => (n < 0 ? '- ' + -n : '+ ' + n);
  const cards = f.areas.map(a => vars(el('article', { className: 'card luck', id: areaId(f, a) },
    el('div', { className: 'luckhead' }, glyph(a), el('h3', {}, a.title), el('span', { className: 'lvl' }, meter(a.score.value), el('small', {}, a.score.label))),
    el('p', { className: 'verdict' }, ...emText(a.verdict.parts)),
    // the chain of reasoning, always visible as computed values: 1 근거 -> 2 작용 -> 3 예측 -> 4 할 일
    el('ol', { className: 'chain' }, ...a.steps.map((st, i) => el('li', { className: 'step-' + st.step },
      el('span', { className: 'num', 'aria-hidden': 'true' }, String(i + 1)), el('b', {}, st.label),
      el('span', { className: 'chips' }, ...st.facts.map(x => el('span', { className: 'chip-v' }, el('small', {}, x.k), ' ', x.v)))))),
    el('details', { className: 'unfold' }, el('summary', {}, '단계별 풀이 펼쳐 보기'),
      el('dl', { className: 'steps' }, ...a.steps.flatMap(st => [el('dt', { className: 'step-' + st.step }, st.label), el('dd', {}, st.text)])),
      el('p', { className: 'calc' }, '세기 계산: ' + a.score.terms.map((t, i) => `${t.k} ${i ? signed(t.delta) : t.delta}`).join(' ') + ` = ${a.score.raw}` + (a.score.raw !== a.score.value ? ` → ${a.score.value} (1~5로 맞춤)` : '')))), { '--a': a.color }));
  return [glance, ...cards];
}

/* ---------- ?dev=1: the values behind the reading on screen (created only then, so normal pages are untouched) ---------- */
// one panel at the bottom of the screen, its content follows the screen; the notes sit under it
const LUCK_NAME = { today: '오늘', month: '이번 달', year: '올해', dae: '10년 흐름' };
const devScreen = () => (view.editing ? '입력' : view.tab === 'luck' ? `운세 ${LUCK_NAME[view.luck]}` : view.tab === 'me' ? '나는 어떤 사람' : '궁합');
const devBox = isDev(location.search) ? el('details', { className: 'card devpanel', id: 'devPanel', open: true }) : null;
const devNotesHost = devBox ? el('div', { id: 'devNotes' }) : null;
if (devBox) $('sajuView').append(devBox, devNotesHost);
const devNotes = devBox ? mountDevNotes(devNotesHost, { app: '사주', screen: devScreen }) : null;
const devTable = (head, rows) => el('div', { className: 'devscroll' }, el('table', {},
  head ? el('thead', {}, el('tr', {}, ...head.map(h => el('th', {}, h)))) : null,
  el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map((v, i) => el(i || head ? 'td' : 'th', {}, v)))))));
const devRule = r => el('li', {}, el('code', {}, r.id), ` ${r.source} ${r.name}: ${r.says}`);
const devShow = (...kids) => { devBox.replaceChildren(el('summary', {}, `개발자 보기 (${devScreen()})`), ...kids); devNotes.refresh(); };
const devState = key => [el('h4', {}, '화면 상태'), devTable(null, stateRows({ 화면: devScreen(), '예시 보기': view.sample, '보는 사람 칸': key, '함께 볼 사람 수': people().length }))];
const devNatalRows = P => { const d = devNatal(P); return [el('h4', {}, '원국'), devTable(null, d.natal), el('h4', {}, '강약 계산 (돕는 기운이면 +)'), devTable(['자리', '오행', '점수'], d.strength)]; };
// the form is read as it is now (it redraws while typing, see below)
function drawDevForm(key) {
  devShow(el('h4', {}, '화면 상태'), devTable(null, stateRows({
    화면: '입력', '고치는 칸': key, '저장된 생일': !!get('profiles', key), 달력: form.cal === 'lunar' ? '음력' : '양력',
    '생년월일 칸': R.parseDate($('dateIn').value) ? '날짜로 읽힘' : '비었거나 다시 확인', '시각 칸': $('noTime').checked ? '모름' : R.parseTime($('timeIn').value) ? '시각으로 읽힘' : '비었거나 다시 확인',
    성별: { f: '여자', m: '남자' }[form.sex] || '안 적음', '30분 보정': $('fixIn').checked, '예시 보기 버튼': !$('sampleBtn').hidden })));
}
if (devBox) for (const t of ['input', 'change', 'click']) $('formCard').addEventListener(t, () => { if (view.editing) drawDevForm(view.editing); });
function drawDevMe(key, P, me) {
  devShow(...devState(key), ...devNatalRows(P), el('h4', {}, '카드'), devTable(null, me.cards.map(c => [c.key, `문장 ${c.lines.length}줄, 용어 ${c.detail.length}줄`])));
}
function drawDevMatch(key, A) {
  if (!view.partner || view.partner === key) return devShow(...devState(key), el('p', { className: 'muted' }, '같이 볼 사람이 없어서 궁합 값이 없어요.'));
  const d = devCompat(A, C.saju(R.birthOf(prof(view.partner))));
  devShow(...devState(key), el('h4', {}, `두 사람 (A 보는 사람 칸, B ${view.partner})`), devTable(null, d.rows),
    el('h4', {}, '점수 계산'), devTable(['항목', '값', '규칙'], [...d.terms, ['합계', d.total, 'A-compat-score'], ['표시 점수', d.score, 'A-compat-score']]),
    el('h4', {}, '적용 규칙'), el('ul', {}, ...d.rules.map(devRule)));
}
function drawDev(key, P, luck) {
  const d = devPanel(P, luck, view.luck);
  devShow(...devState(key), ...devNatalRows(P),
    el('h4', {}, '지금 흐르는 간지'), devTable(null, d.chain),
    el('h4', {}, `${d.kindName}과 원국`), d.period.length ? devTable(null, d.period) : el('p', { className: 'muted' }, '이 기간은 계산된 값이 없어요.'),
    ...d.areas.map(a => el('section', { className: 'devarea' }, el('h4', {}, a.title),
      el('p', {}, '판정 규칙'), el('ul', {}, devRule(a.verdict)),
      devTable(['항목', '값', '규칙'], [...a.terms, ['합계', a.total, 'A-score']]),
      ...a.steps.flatMap(s => [el('p', {}, s.label), el('ul', {}, ...s.rules.map(devRule))]))));
}

/* ---------- Korong beside the speech bubble ---------- */
const PERIOD_BUDDY = {
  month: ['main', '이번 달에 어떤 흐름이 찾아올까?', 'hop'],
  year: ['main-hearts', '올해의 흐름을 같이 살펴보자!', 'hop'],
  dae: ['curious', '10년마다 바뀌는 흐름을 같이 볼까?', 'nod'],
};

function drawBuddy(face, text, motion = 'nod') {
  const img = $('sajuBuddy'), say = $('sajuSay'), src = SP[face];
  if (img.getAttribute('src') === src && say.textContent === text && img.dataset.motion === motion) return;
  img.src = src;
  say.textContent = text;
  if (img.dataset.motion === motion) {
    delete img.dataset.motion;
    void img.offsetWidth;
  }
  img.dataset.motion = motion;
}

function drawLuckBuddy(t, who) {
  if (view.luck !== 'today') {
    drawBuddy(...PERIOD_BUDDY[view.luck]);
    return;
  }
  const face = t.sprite === 'surprised' ? 'surprised' : t.energy <= 2 ? 'tired'
    : t.energy === 5 ? 'main-hearts' : t.energy === 4 ? 'love' : t.sprite;
  const motion = ['surprised', 'main-hearts', 'love'].includes(face) ? 'hop' : 'nod';
  drawBuddy(face, `${who}오늘은 ${t.title}이야!`, motion);
}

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
function drawToday(t) {
  $('todayCard').replaceChildren(
    el('p', { className: 'kicker' }, `${t.date.m}월 ${t.date.d}일 ${C.pillarName(t.pillar)}일의 운세`),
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
function drawTodo(t) {
  $('todoCard').replaceChildren(el('h4', {}, '오늘 해 볼 일 하나'), el('p', {}, t.why), el('a', { className: 'btn small', href: t.href }, t.label));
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
  const nowLine = cur ? `지금은 ${cur.age}세에 들어선 ${C.pillarName(cur.pillar)} 대운, 한마디로 ${cur.theme}야.`
    : dae.ended ? '표에 나온 아홉 번째 대운까지 모두 지났어.' : `첫 대운은 만 ${Math.floor(dae.startAge)}세쯤 시작돼.`;
  $('daeCard').replaceChildren(el('h3', {}, '인생 기운 그래프'),
    el('ol', { className: 'life', 'aria-label': '10년마다의 기운' }, ...bars),
    el('p', { className: 'muted' }, nowLine + ' 막대가 높을수록 힘이 붙는 때야.'),
    details([`대운 ${dae.forward ? '순행' : '역행'}, 대운수 약 ${Math.round(dae.startAge)} (만 나이)`, ...dae.list.map(x => `${x.age}세 ${C.pillarName(x.pillar)} (${C.pillarHanja(x.pillar)}): ${x.theme}`)]));
}

/* ---------- 나는 어떤 사람 tab ---------- */
function drawChart(P, count, birthLine, notes) {
  const ch = R.chart(P), max = Math.max(...count, 1);
  const cols = ch.map(c => c.empty
    ? el('div', { className: 'pl empty' }, el('small', {}, c.label), el('em', {}, ''), el('b', { className: 'tile' }, '?'), el('b', { className: 'tile' }, '?'), el('em', {}, ''), el('span', {}, '모름'))
    : el('div', { className: 'pl' + (c.me ? ' me' : '') }, el('small', {}, c.label),
      el('em', {}, c.stemGod), tile(C.STEMS_H[c.stem], C.stemEl(c.stem)), tile(C.BRANCHES_H[c.branch], C.branchEl(c.branch)),
      el('em', {}, c.branchGod), el('span', {}, C.STEMS[c.stem] + C.BRANCHES[c.branch])));
  $('chartCard').replaceChildren(
    el('p', { className: 'kicker' }, birthLine),
    ...notes.map(t => el('p', { className: 'muted' }, t)),
    el('div', { className: 'pillars' }, ...cols),
    el('div', { className: 'els' }, ...C.ELEMENTS.map((e, i) => el('div', { className: 'el' },
      el('span', {}, e), el('i', {}, el('em', { style: { width: (count[i] / max * 100) + '%', background: ELEMENT_COLOR[i] } })), el('b', {}, String(count[i]))))),
    details(ch.filter(c => !c.empty).map(c => `${c.label}주 ${C.STEMS[c.stem]}${C.BRANCHES[c.branch]}: 12운성 ${c.stage}, 지장간 ${c.hidden}`)));
}

/* ---------- 궁합 tab ---------- */
const nameOf = k => prof(k).name || (k === 'me' ? '나' : '이 사람');
function drawMatch(key, P) {
  const others = people().filter(k => k !== key);
  if (!others.length) {
    if (view.tab === 'match') drawBuddy('curious', '누구랑 궁합을 볼까?');
    $('matchPick').replaceChildren();
    $('matchCard').replaceChildren(el('h3', {}, '누구랑 볼까?'),
      el('p', {}, '궁합을 보려면 한 사람이 더 있어야 해. 가족이나 친구, 연인의 생일을 넣어 줘.'),
      el('button', { type: 'button', className: 'btn small', onclick: () => { view.editing = KEYS.find(k => !get('profiles', k)); render(); } }, '+ 함께 볼 사람'));
    return;
  }
  if (!others.includes(view.partner)) view.partner = others[0];
  $('matchPick').replaceChildren(...others.map(k => el('button', { type: 'button', className: 'person', 'aria-pressed': String(k === view.partner),
    onclick: () => { view.partner = k; render(); } }, `${nameOf(key)} + ${nameOf(k)}`)));
  const B = C.saju(R.birthOf(prof(view.partner))), c = R.readCompat(P, B, nameOf(key), nameOf(view.partner));
  if (view.tab === 'match') {
    drawBuddy(c.score >= 80 ? 'main-hearts' : 'love', `${R.josa(nameOf(key), '과', '와')} ${nameOf(view.partner)}의 궁합을 봤어!`, 'hop');
  }
  $('matchCard').replaceChildren(
    el('p', { className: 'kicker' }, `${R.josa(nameOf(key), '과', '와')} ${nameOf(view.partner)}의 궁합`),
    el('div', { className: 'score' }, el('b', {}, String(c.score)), el('span', {}, '점')),
    el('h3', {}, c.title),
    el('p', { className: 'big' }, c.say),
    ...lines(c.lines),
    ...c.areas.map(a => el('section', { className: 'cpart' }, el('h4', {}, a.title), el('p', {}, ...emText(a.parts)))),
    el('div', { className: 'twin' },
      el('div', { className: 'good' }, el('h4', {}, '잘 맞는 점'), ...lines(c.good)),
      el('div', { className: 'care' }, el('h4', {}, '조심할 일'), ...lines(c.care))),
    el('p', { className: 'tryline' }, el('b', {}, '둘이 해 볼 것'), c.tip),
    details(c.detail));
}

/* ---------- render ---------- */
// the daily reward is paid only while the real profile's 운세 tab is actually on screen (not the example, not other tabs)
function payToday() {
  if (view.sample || view.editing || view.tab !== 'luck' || curKey() !== 'me' || !get('profiles', 'me') || document.visibilityState !== 'visible') return;
  if (reward('saju:' + C.today(), 10, '오늘의 운세')) toast('평원에 뼈다귀 10개를 보냈어요', 2);
}
document.addEventListener('visibilitychange', payToday);

export function render() {
  if (get('profiles', 'me')) view.sample = false;
  const editing = view.editing || (!get('profiles', 'me') && !view.sample ? 'me' : null);
  $('formCard').hidden = !editing; $('result').hidden = !!editing;
  if (editing) {
    view.editing = editing;
    const p = get('profiles', editing);
    fillForm(p);
    $('formTitle').textContent = editing === 'me' ? '내 생일' : p ? `${p.name || '이 사람'}의 생일` : '함께 볼 사람의 생일';
    $('cancelBtn').hidden = !get('profiles', 'me');
    $('delBtn').hidden = editing === 'me' || !p;
    $('sampleBtn').hidden = !(editing === 'me' && !p);
    drawBuddy('curious', editing === 'me' && !p ? '태어난 날을 알려 주면 운세랑 사주를 봐 줄게!' : '정확할수록 잘 봐 줄 수 있어!', '');
    if (devBox) drawDevForm(editing);
    return;
  }
  const key = curKey(), p = prof(key), b = R.birthOf(p);
  if (!b) { view.sample = false; view.editing = key; return render(); }
  const P = C.saju(b), who = p.name ? `${p.name}, ` : '';
  $('sampleBar').hidden = !view.sample; $('sampleNote').textContent = SAMPLE_NOTE;
  $('people').hidden = view.sample; $('editBtn').hidden = view.sample;
  if (!view.sample) drawPeople();
  pressSeg('tabs', view.tab);
  $('luckTab').hidden = view.tab !== 'luck'; $('meTab').hidden = view.tab !== 'me'; $('matchTab').hidden = view.tab !== 'match';
  drawMatch(key, P);

  const luck = R.readLuck(P, b, p.sex, new Date());
  pressSeg('luckSeg', view.luck);
  for (const k of ['today', 'month', 'year', 'dae']) $('luck-' + k).hidden = view.luck !== k;
  if (view.tab === 'luck') drawLuckBuddy(luck.today, who);
  drawToday(luck.today);
  drawTodo(luck.today.todo);
  $('todayAreas').replaceChildren(...drawFortune(luck.today.fortune));
  $('monthHead').replaceChildren(drawPeriod(luck.month));
  $('monthAreas').replaceChildren(...drawFortune(luck.month.fortune));
  $('yearHead').replaceChildren(drawPeriod(luck.year));
  $('yearAreas').replaceChildren(...drawFortune(luck.year.fortune));
  drawDae(luck.dae);
  $('daeHead').replaceChildren(...(luck.dae && luck.dae.now ? [drawPeriod(luck.dae.now), ...drawFortune(luck.dae.now.fortune)] : []));

  const me = R.readMe(P);
  if (view.tab === 'me') drawBuddy('front', `${who}사주에 어떤 모습이 담겼는지 같이 볼까?`);
  const birthLine = (p.cal === 'lunar' ? `음력 ${p.ldate.replace(/-/g, '. ')}.${p.leap ? ' 윤달' : ''} (양력 ${p.date.replace(/-/g, '. ')}.)` : `양력 ${p.date.replace(/-/g, '. ')}.`)
    + (p.time ? ` ${p.time}${p.fix ? ' (30분 보정)' : ''}` : ' 시각 모름') + `, ${C.ZODIAC[P.year.branch]}띠`;
  drawChart(P, me.count, birthLine, R.birthNotes(b));
  $('meCards').replaceChildren(...me.cards.map(c => el('article', { className: 'card trait' }, el('h3', {}, c.title), ...lines(c.lines), details(c.detail))));
  $('lockedList').replaceChildren(...LOCKED.map(t => el('li', {}, t)));
  $('disclaimer').textContent = DISCLAIMER;
  if (devBox) { if (view.tab === 'luck') drawDev(key, P, luck); else if (view.tab === 'me') drawDevMe(key, P, me); else drawDevMatch(key, P); }
  payToday();
}
export const chipText = () => {
  const p = get('profiles', curKey()), b = p && R.birthOf(p);
  if (!b) return '사주 입력 전';
  const P = C.saju(b); return `${C.STEMS[P.day.stem]}${C.ELEMENTS[C.stemEl(P.day.stem)]}, ${C.ZODIAC[P.year.branch]}띠`;
};
