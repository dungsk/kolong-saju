// The 사주 screen: enter a birthday once, then see today's Korong fortune and your four pillars.
// Birth data stays on this device (and in your own Drive after a login). Paid parts are shown locked only.
import { SP } from './config.js';
import { get, put } from './store.js';
import { saju, elementCount, relation, todayPillar, pillarName, pillarHanja, STEMS, STEMS_H, BRANCHES, BRANCHES_H, ELEMENTS, ZODIAC, stemEl, branchEl, RELATIONS, dayPick, jdn, today } from './core.js';
import { DAY_MASTER, ELEMENT_NOTE, ELEMENT_COLOR, ELEMENT_THING, TODAY, DISCLAIMER } from './texts.js';
import { $, el, toast } from './ui.js';
import { reward } from './bones.js';

export const view = { editing: false };
const me = () => get('profiles', 'me');

/* ---------- form ---------- */
function fillForm(p) {
  $('nameIn').value = p ? p.name || '' : '';
  $('dateIn').value = p ? p.date : '';
  $('timeIn').value = p && p.time ? p.time : '';
  $('noTime').checked = !!p && !p.time;
  $('timeIn').disabled = $('noTime').checked;
}
$('noTime').addEventListener('change', () => { $('timeIn').disabled = $('noTime').checked; if ($('noTime').checked) $('timeIn').value = ''; });
$('saveBtn').addEventListener('click', () => {
  const date = $('dateIn').value, time = $('noTime').checked ? '' : $('timeIn').value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < '1900-01-01' || date > today()) return toast('태어난 날을 넣어 주세요');
  if (!$('noTime').checked && !time) return toast('태어난 시각을 넣거나 ‘모름’을 눌러 주세요');
  put('profiles', 'me', { name: $('nameIn').value.trim().slice(0, 12), date, time });
  view.editing = false; render(); scrollTo(0, 0);
});
$('cancelBtn').addEventListener('click', () => { view.editing = false; render(); });
$('editBtn').addEventListener('click', () => { view.editing = true; render(); });

/* ---------- reading ---------- */
const pillarsOf = p => {
  const [y, m, d] = p.date.split('-').map(Number), [h, min] = p.time ? p.time.split(':').map(Number) : [null, 0];
  return saju({ y, m, d, h, min });
};
function cell(label, x) {
  if (!x) return el('div', { className: 'pl empty' }, el('small', {}, label), el('b', {}, '?'), el('span', {}, '모름'));
  const sc = ELEMENT_COLOR[stemEl(x.stem)], bc = ELEMENT_COLOR[branchEl(x.branch)];
  return el('div', { className: 'pl' }, el('small', {}, label),
    el('b', { style: { background: sc } }, STEMS_H[x.stem]), el('b', { style: { background: bc } }, BRANCHES_H[x.branch]),
    el('span', {}, STEMS[x.stem] + BRANCHES[x.branch]));
}

export function render() {
  const p = me(), editing = view.editing || !p;
  $('formCard').hidden = !editing; $('result').hidden = editing;
  $('cancelBtn').hidden = !p;
  if (editing) { fillForm(p); $('sajuBuddy').src = SP.curious; $('sajuSay').textContent = p ? '고칠 거 있어?' : '태어난 날을 알려 주면 오늘 운세를 봐 줄게!'; return; }

  const P = pillarsOf(p), ds = P.day.stem, now = new Date(), tp = todayPillar(now);
  const rel = relation(ds, tp.stem), T = TODAY[rel], seed = jdn(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const who = p.name ? `${p.name}, ` : '';
  // today
  $('sajuBuddy').src = SP[T.sp];
  $('sajuSay').textContent = `${who}${T.title}이야!`;
  $('todayTitle').textContent = `${now.getMonth() + 1}월 ${now.getDate()}일 · ${pillarName(tp)}일 (${pillarHanja(tp)})`;
  $('todayRel').textContent = `${T.title} · ${RELATIONS[rel]}`;
  $('todaySay').textContent = T.says[dayPick(T.says.length, seed + ds)];
  $('todayTip').textContent = T.tip;
  $('todayColor').textContent = ELEMENT_THING[stemEl(tp.stem)];
  $('todayColor').style.setProperty('--c', ELEMENT_COLOR[stemEl(tp.stem)]);
  if (reward('saju:' + today(), 10, '오늘의 운세')) toast('평원에 뼈다귀 10개를 보냈어요', 2);
  // pillars
  $('pillars').replaceChildren(cell('시', P.hour), cell('일', P.day), cell('월', P.month), cell('년', P.year));
  $('who').textContent = `${p.date.replace(/-/g, '. ')}.${p.time ? ' ' + p.time : ' (시각 모름)'} · ${ZODIAC[P.year.branch]}띠`;
  // elements
  const c = elementCount(P), max = Math.max(...c, 1);
  $('elements').replaceChildren(...ELEMENTS.map((e, i) => el('div', { className: 'el' },
    el('span', {}, e), el('i', {}, el('em', { style: { width: (c[i] / max * 100) + '%', background: ELEMENT_COLOR[i] } })), el('b', {}, String(c[i])))));
  const notes = [];
  c.forEach((n, i) => { if (n >= 3) notes.push(ELEMENT_NOTE.many[i]); else if (n === 0) notes.push(ELEMENT_NOTE.none[i]); });
  $('elementNotes').replaceChildren(...(notes.length ? notes : ['오행이 고르게 있어서 균형이 좋은 편이야!']).map(t => el('p', {}, t)));
  // day master
  const dm = DAY_MASTER[ds];
  $('dmTitle').textContent = `나는 ${STEMS[ds]}${ELEMENTS[stemEl(ds)]} · ${dm.pic}`;
  $('dmSay').textContent = dm.say;
  $('disclaimer').textContent = DISCLAIMER;
}
export const chipText = () => { const p = me(); if (!p) return '사주 입력 전'; const P = pillarsOf(p); return `${STEMS[P.day.stem]}${ELEMENTS[stemEl(P.day.stem)]} · ${ZODIAC[P.year.branch]}띠`; };
