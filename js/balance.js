// 밸런스 저울: ten either-or questions on a scale Korong holds. A link carries my ten answers, and a friend guesses them.
import { $, el } from './ui.js';
import { balanceType, packPicks, unpackPicks } from './core.js';
import { ASK, KIND, MATE, FOE, HIT, MISS, KNOW } from './balance-texts.js';
import { drawScale } from './posters.js';
import { wait, show as only, keep, kept, sender, pageLink, subj } from './play.js';

const show = id => only(id, ['start', 'play', 'done']), SIZES = ASK.map(x => x.length), NAME = 'kolong-balance-name', API = 'https://abacus.jasoncameron.dev/';
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// three questions an axis in mixed order, the silly one last
const deal = () => [...shuffle([0, 1, 2].flatMap(a => shuffle([...ASK[a].keys()]).slice(0, 3).map(q => [a, q]))), [3, Math.floor(Math.random() * SIZES[3])]];
const fromLink = () => { try { if (!location.hash.startsWith('#g=')) return null; const [n, s] = decodeURIComponent(location.hash.slice(3)).split('~'), picks = unpackPicks(s, SIZES); return picks && { n: (n || '친구').slice(0, 8), picks }; } catch { return null; } };
let friend = fromLink(), name = '나', picks = [], right = 0, run = 0, busy = false, votes = null, mine = null;

function start() {
  run++; show('start'); const n = kept(NAME); $('name').value = typeof n === 'string' ? n : '';
  $('title').replaceChildren(...(friend ? [friend.n, el('br'), '맞히기'] : ['밸런스', el('br'), '저울'])); $('lead').textContent = friend ? subj('{W}가 둘 중에 뭘 골랐는지 맞혀 보세요. 열 문제예요.', { W: friend.n }) : '둘 중 하나만. 열 문제면 끝나요.'; $('go').textContent = friend ? '맞혀 보기' : '저울에 올리기';
}
$('who').addEventListener('submit', e => { e.preventDefault(); document.activeElement?.blur(); name = $('name').value.trim() || '나'; keep(NAME, name === '나' ? '' : name); play(); });
$('quit').addEventListener('click', start); $('again').addEventListener('click', () => { forget(); start(); }); $('mineToo').addEventListener('click', () => { forget(); play(); });
const forget = () => { friend = null; history.replaceState(null, '', location.pathname); };

// the real number of people who took each side, from the public site only. Null when nobody can be counted
const key = (a, q, s) => `kolong-arcade/bal-${a}${q.toString(36)}-${s}`;
const tally = async url => { try { const r = await fetch(API + url, { referrerPolicy: 'no-referrer', credentials: 'omit' }); return r.ok ? (await r.json()).value : r.status === 404 ? 0 : null; } catch { return null; } };
const open = () => { try { return counting(); } catch { return false; } };
const look = (a, q) => (open() ? Promise.all([0, 1].map(s => tally('get/' + key(a, q, s)))) : Promise.resolve(null));

function play() {
  run++; picks = []; right = 0; const cards = friend ? friend.picks.map(p => [p[0], p[1]]) : deal(); show('play'); $('dots').replaceChildren(...cards.map(() => el('li'))); try { count(friend ? 'balance-guess' : 'balance'); } catch { /* counter blocked */ } next(cards);
}
function next(cards) {
  const i = picks.length, [a, q] = cards[i]; busy = false; votes = friend ? null : look(a, q); $('scale').className = ''; $('say').textContent = ''; $('step').textContent = `${i + 1} / 10`; $('ask').textContent = friend ? `${friend.n}의 선택은?` : i === 9 ? '마지막. 이건 좀 미안해요' : '하나만 골라요';
  for (const s of [0, 1]) { const b = $('p' + s); b.className = 'pan'; b.firstChild.textContent = ASK[a][q][s]; b.onclick = () => pick(cards, s); }
}
async function pick(cards, s) {
  if (busy) return; busy = true; const my = run, i = picks.length, [a, q] = cards[i]; picks.push([a, q, s]); $('scale').className = 'd' + s; $('p' + s).classList.add('on'); navigator.vibrate?.(35);
  let hold = 700;
  if (friend) { const truth = friend.picks[i][2], ok = truth === s; if (ok) right++; $('dots').children[i].className = ok ? 'ok' : 'no'; $('say').textContent = (ok ? HIT : MISS)[Math.floor(Math.random() * 5)]; if (!ok) $('p' + truth).classList.add('truth'); hold = 1050; } else {
    $('dots').children[i].className = 'ok'; if (open()) tally('hit/' + key(a, q, s)); const v = await Promise.race([votes, wait(500)]); if (my !== run) return;
    if (v && v.every(x => x !== null) && v[0] + v[1] > 0) { v[s]++; const n = v[0] + v[1]; $('say').textContent = `${n}명 중 ${v[s]}명이 이쪽이에요${v[s] === 1 ? '. 혼자네요' : v[s] * 3 < n ? '. 흔치 않아요' : ''}`; hold = 1150; }
  }
  await wait(hold); if (my !== run) return; if (picks.length < 10) next(cards); else finish();
}

function finish() {
  run++; show('done'); const guess = !!friend, t = balanceType(guess ? friend.picks : picks), [kind, line, like, wrong] = KIND[t], who = guess ? friend.n : name; mine = { t, guess, who };
  for (const id of ['score', 'brag', 'mineToo']) $(id).hidden = !guess; $('send').hidden = guess; if (guess) { $('num').textContent = `${right}점`; $('know').textContent = `10점 만점에요. ${KNOW[right]}`; }
  $('pic').ariaLabel = `${who}의 저울은 ${kind}. ${line}`; paint($('pic')); const part = (h, s) => el('article', {}, el('h3', {}, h), el('p', {}, s));
  const list = el('ol', { className: 'picked' }, ...picks.map(([a, q, s], i) => { const real = guess ? friend.picks[i][2] : s; return el('li', { className: real === s ? '' : 'no' }, el('b', {}, ASK[a][q][real]), el('span', {}, guess && real !== s ? `내 답은 ${ASK[a][q][s]}` : `버린 것 ${ASK[a][q][1 - real]}`)); }));
  $('roast').replaceChildren(part('어떤 사람이냐면', like), part('단점이라면', wrong), part('잘 맞는 사람', MATE.replace('{who}', KIND[7 - t][0])), part('만나면 싸우는 사람', FOE.replace('{who}', KIND[t ^ 1][0])), el('h2', {}, guess ? `${who}의 진짜 답` : '내가 고른 열 개'), list);
}
const paint = c => drawScale(c, { name: KIND[mine.t][0], who: mine.who, line: KIND[mine.t][1], dare: mine.guess ? `${name}: 열 개 중 ${right}개 맞힘` : '내 답 열 개, 몇 개나 맞힐래?' });
sender($('send'), 'balance.png', { text: () => `나는 "${KIND[mine.t][0]}"래. 내가 뭘 골랐는지 열 개 맞혀 봐. 여섯 개도 못 맞히면 서운할 듯`, link: () => pageLink('g=' + encodeURIComponent(`${name === '나' ? '친구' : name}~${packPicks(picks)}`)), paint: () => paint(el('canvas')) });
sender($('brag'), 'balance.png', { text: () => `${friend.n} 맞히기 ${right}점. ${KNOW[right]}`, link: () => location.href, paint: () => paint(el('canvas')) });
addEventListener('hashchange', () => { friend = fromLink(); start(); });
start();
