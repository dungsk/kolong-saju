// 내년의 나한테 문자가 왔다: the twelve months of 2027, told by text. The sums are yearStory() in core.js, the words in fun-texts.js.
import { $, el } from './ui.js';
import { saju, yearStory } from './core.js';
import { drawFilm } from './posters.js';
import * as T from './fun-texts.js';
import { still, show as only, me, keepMe, birthForm, sender, pageLink } from './play.js';

const YEAR = 2027, show = id => only(id, ['start', 'talk', 'film']), now = new Date();
let who = null, S = null, run = 0, hurry = null;
$('clock').textContent = `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;
// a wait that ends early when the chat is touched
const pace = ms => new Promise(ok => { const t = setTimeout(ok, still ? 30 : ms); hurry = () => { clearTimeout(t); ok(); }; });
$('talk').addEventListener('click', e => { if (!e.target.closest('button')) hurry?.(); });
const end = () => scrollTo({ top: document.documentElement.scrollHeight, behavior: still ? 'auto' : 'smooth' });
const put = (cls, ...kids) => { const li = el('li', { className: cls }, ...kids); $('chat').append(li); end(); return li; };
async function says(text, my, extra = '') {
  const dots = put('them typing', el('span', {}, el('i'), el('i'), el('i'))); dots.ariaHidden = 'true'; await pace(260 + text.length * 16); dots.remove(); if (my !== run) return;
  put('them ' + extra, el('span', {}, text)); await pace(420 + text.length * 24);
}
// pairs of [what I say, what comes back]
const ask = (pairs, my) => new Promise(ok => {
  $('reply').replaceChildren(...pairs.map(([mine, back]) => el('button', { type: 'button', textContent: mine, onclick: async () => { $('reply').replaceChildren(); put('me', el('span', {}, mine)); await pace(350); if (my === run) await says(back, my); ok(); } }))); end();
});
const battery = n => { $('batt').ariaLabel = `배터리 ${n}퍼센트`; $('batt').textContent = `${n}%`; $('batt').className = n < 6 ? 'low' : ''; };
async function talk() {
  const my = ++run, go = () => my === run; let bond = 0, clash = 0, chat = 0; show('talk'); $('chat').replaceChildren(); $('reply').replaceChildren(); battery(19); try { count('next'); } catch { /* counter blocked */ }
  for (const s of T.HELLO) { if (!go()) return; await says(s, my); } if (!go()) return; await ask(T.WHOAREYOU, my);
  for (const x of S.months) {
    if (!go()) return; battery(19 - Math.round(x.m * 1.4)); put('day' + (x.m === S.best ? ' best' : x.m === S.worst ? ' worst' : ''), el('span', {}, `${x.m}월`)); const fill = s => s.replace('{m}', x.m).replace('{k}', x.same);
    const lines = x.same ? [fill(T.SAME)] : T.FUTURE[x.about][x.mood].map(fill);
    if (x.m === S.best) lines.push(T.BEST); else if (x.m === S.worst) lines.push(T.WORST); else if (x.clash && clash < T.CLASH.length) lines.push(T.CLASH[clash++]); else if (x.bond && bond < T.BOND.length) lines.push(T.BOND[bond++]);
    for (const s of lines) { if (!go()) return; await says(s, my); }
    if (x.m % 3 === 2 && go()) { const i = (chat++ + who.d) % T.REPLY.length; await ask(T.REPLY[i].map((r, j) => [r, T.BACK[i][j]]), my); }
  }
  battery(1); for (const s of T.LAST) { if (!go()) return; await says(s, my, s === T.LAST.at(-1) ? 'cut' : ''); }
  if (!go()) return; put('day dead', el('span', {}, '상대방의 배터리가 없어요')); $('reply').replaceChildren(el('button', { type: 'button', textContent: '야!!! 로또!!!', onclick: film })); end();
}
async function film() {
  run++; const [, plot] = T.GENRE[S.genre], c = $('poster'); show('film'); await drawFilm(c, S, who.n);
  c.ariaLabel = `2027년 ${T.GENRE[S.genre][0]}, ${T.FILM[S.genre][0].replace('|', ' ')}. 주연 ${who.n}`; $('plot').textContent = `2027년은 ${plot}예요. ${S.best}월이 제일 좋고 ${S.worst}월은 숨 참고 지나가요.`;
}
birthForm($('who'), { button: '답장하기', first: me(), sex: false, name: '나' }, p => { who = { ...me(), ...p, sex: me()?.sex || '' }; keepMe(who); S = yearStory(saju(who), YEAR); talk(); });
$('quit').addEventListener('click', () => { run++; show('start'); }); $('again').addEventListener('click', () => show('start')); $('reread').addEventListener('click', talk);
sender($('send'), '2027.png', { text: () => `내 2027년은 ${T.GENRE[S.genre][0]}래. "${T.FILM[S.genre][0].replace('|', ' ')}" 너도 내년의 너한테 문자 받아 봐`, link: () => pageLink(''), paint: () => drawFilm(el('canvas'), S, who.n) });
