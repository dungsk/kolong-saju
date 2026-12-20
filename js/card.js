// 사주 카드: rip the bag, turn the card, be roasted, fight a friend's card. The sums are in core.js, the words in fun-texts.js.
import { $, el } from './ui.js';
import { saju, cardOf, packPillars, unpackPillars, fight, prime, STEMS, BRANCHES, TIERS, stemEl } from './core.js';
import { readCompat } from './reading.js';
import { ODDS } from './odds.js';
import { drawCard, drawBack, nameOf, TINT, CW, CH } from './card-art.js';
import * as T from './fun-texts.js';
import { still, wait, show as only, keep, kept, me, keepMe, birthForm, sender, burst, pageLink, subj } from './play.js';

const show = id => only(id, ['start', 'open', 'mine', 'fight', 'album']), DECK = 'kolong-card-deck', cardFor = p => ({ ...cardOf(saju(p), ODDS), n: p.n, p }), tag = c => (c.n === '나' ? '' : c.n);
const follow = n => n.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
let mine = null, rival = null, run = 0, last = null;
const deck = () => { const d = kept(DECK); return Array.isArray(d) ? d.filter(x => Array.isArray(x) && Number.isInteger(x[0]) && x[0] >= 0 && x[0] < 60 && typeof x[1] === 'string') : []; };
const collect = c => { const d = deck(); if (!d.some(x => x[0] === c.P.day.i && x[1] === c.n)) { d.push([c.P.day.i, c.n]); keep(DECK, d.slice(-300)); } };
// #vs=name~pillars: a friend's card. No birthday in it
const fromLink = () => { try { if (!location.hash.startsWith('#vs=')) return null; const [n, s] = decodeURIComponent(location.hash.slice(4)).split('~'), P = unpackPillars(s); return P && { ...cardOf(P, ODDS), n: (n || '친구').slice(0, 8), p: null }; } catch { return null; } };
let dare = fromLink();

// ---- start
function start() {
  run++; show('start'); $('dare').hidden = !dare; if (dare) $('dare').textContent = subj('{W}가 카드를 들고 기다려요. 내 카드를 뽑으면 바로 붙어요!', { W: dare.n }); $('book').hidden = !deck().length;
  birthForm($('who'), { button: dare ? '카드 뽑고 붙기' : '카드 뽑기', first: me(), name: '나' }, p => { keepMe(p); mine = cardFor(p); collect(mine); bag(); });
}
for (const c of $('fan').children) drawBack(c);
for (const b of ['book', 'book2']) $(b).addEventListener('click', album);
$('again').addEventListener('click', start);

// ---- the bag and the turn
async function bag() { show('open'); try { count('card'); } catch { /* counter blocked */ } $('hint').textContent = '눌러서 뜯어요'; $('pack').className = ''; $('pack').hidden = false; $('flip').hidden = true; $('flip').className = ''; drawBack($('backside')); await drawCard($('front'), mine, tag(mine)); }
$('pack').addEventListener('click', async () => {
  if ($('pack').className) return; $('pack').className = 'torn'; navigator.vibrate?.(20); await wait(520);
  $('pack').hidden = true; $('flip').hidden = false; $('flip').focus({ preventScroll: true }); $('hint').textContent = mine.tier < 2 ? '뭔가 번쩍거리는데요?' : '뒤집어 보세요'; $('flip').classList.add(mine.tier < 2 ? 'hot' : 'cool');
});
$('flip').addEventListener('click', async () => {
  if ($('flip').classList.contains('over')) return; $('flip').classList.add('over'); await wait(420); const big = mine.tier < 2;
  navigator.vibrate?.([30, 40, 60]); $('hint').textContent = `${TIERS[mine.tier][0]} 카드!`; burst($('bits'), big ? ['#ffd76a', '#ff8fb4', '#8fe6b4', '#7cc2ff', '#fff'] : TINT[stemEl(mine.stem)], big ? 80 : 36);
  await wait(big ? 1900 : 1300); if (!$('open').hidden) report();
});

// ---- my card and the roast
const part = (h, ...p) => el('article', {}, el('h3', {}, h), ...p.map(x => (typeof x === 'string' ? el('p', {}, x) : x)));
const hill = life => el('ol', { className: 'hill', role: 'img', ariaLabel: life.list.map(x => `${x.age}살부터 ${x.score}점`).join(', ') }, ...life.list.map(x => { const i = el('i'); i.style.height = `${12 + Math.max(0, x.score) * 8}px`; return el('li', { className: x === life.best ? 'top' : '' }, i, el('span', {}, String(x.age))); }));
async function report() {
  const c = mine, e = stemEl(c.stem), name = T.WHO[c.stem]; run++; show('mine'); document.body.style.setProperty('--page', TINT[e][2]); document.body.style.setProperty('--deep', TINT[e][1]); $('stage').className = 't' + c.tier;
  $('card').ariaLabel = `${TIERS[c.tier][0]} 카드, ${nameOf(c)}. ${T.STAT.map((s, j) => `${s} ${c.stats[j]}`).join(', ')}`; drawCard($('card'), c, tag(c));
  $('rare').textContent = c.tier === 3 ? '국민 카드예요. 흔한 대신 어디 가도 말이 통해요.' : `${TIERS[c.tier][0]} 카드예요. 이만큼 드문 카드는 100장 중 ${c.rarer < 1 ? '1장도 안' : `${Math.round(c.rarer)}장밖에 안`} 나와요.`;
  const many = c.share[c.top], weak = c.none.length ? T.NONE[c.none[0]] : T.LOW[c.low], odd = c.much >= 0 ? ['과한 것', T.MUCH[c.much]] : c.none.length ? [`${T.STAT[c.low]} ${c.stats[c.low]}점`, T.LOW[c.low]] : null;
  const life = c.p && prime(c.P, c.p, c.p.sex), age = c.p && Math.floor((Date.now() - new Date(c.p.y, c.p.m - 1, c.p.d)) / 31556952e3);
  $('roast').replaceChildren(el('h2', {}, '카드 뒷면에 적힌 말'),
    part(`${STEMS[c.stem]}${BRANCHES[c.branch]}일에 태어난 ${name}`, T.BORN[c.stem]),
    part(`${T.STAT[c.top]} ${c.stats[c.top]}점`, T.TOP[c.top][c.level], `이만큼 센 사람은 100명 중 ${many < 1 ? '1명도 안 돼요' : `${Math.round(many)}명이에요`}.`),
    part('약점', weak), ...(odd ? [part(...odd)] : []),
    part('특기', el('ul', {}, ...(c.stars.length ? c.stars.map(s => T.STAR[s]) : [T.PLAIN]).map(([a, b]) => el('li', {}, el('b', {}, a + '. '), b)))),
    part('짝꿍과 천적', T.MATE.replace('{who}', T.WHO[(c.stem + 5) % 10]), T.FOE.replace('{who}', T.WHO[(c.stem + 6) % 10])),
    ...(life ? [part('내 전성기', hill(life), T.AGE_SAY(life.best.age, age))] : []));
  if (dare) { rival = dare; dare = null; history.replaceState(null, '', location.pathname); battle(); }
}
const dareLink = () => pageLink('vs=' + encodeURIComponent(`${tag(mine) || '친구'}~${packPillars(mine.P)}`));
sender($('send'), 'saju-card.png', { text: () => `내 사주 카드는 "${nameOf(mine)}", ${TIERS[mine.tier][0]} 등급이래. 네 카드 뽑으면 바로 붙을 수 있어`, link: dareLink, paint: () => drawCard(el('canvas'), mine, tag(mine)) });

// ---- the fight
for (const b of ['vsBtn', 'next']) $(b).addEventListener('click', () => { run++; show('fight'); $('ring').hidden = true; $('rival').hidden = false; birthForm($('rival'), { button: '붙기', sex: false, name: '친구' }, p => { rival = cardFor(p); battle(); }); });
$('leave').addEventListener('click', report);
async function battle() {
  const my = ++run, f = fight(mine, rival), A = mine.n, B = rival.n === A ? rival.n + ' 2' : rival.n; let a = 0, b = 0; collect(rival);
  show('fight'); $('rival').hidden = true; $('ring').hidden = false; $('end').hidden = true; $('rounds').replaceChildren(); $('duel').className = ''; const score = () => { $('scoreline').textContent = `${A} ${a} 대 ${b} ${B}`; }; score();
  await Promise.all([drawCard($('ca'), mine, A), drawCard($('cb'), rival, B)]); $('duel').className = 'in'; await wait(700);
  if (f.edge) { $('rounds').append(el('li', { className: 'edge' }, `${T.EDGE[stemEl((f.edge > 0 ? mine : rival).stem)]} ${f.edge > 0 ? A : B} 쪽이 유리해요. 매판 10점씩 얹어요.`)); await wait(900); }
  for (const r of f.rounds) {
    if (my !== run) return; const win = r.win === 'a'; win ? a++ : b++; $('duel').className = `in hit${win ? 'B' : 'A'}`; navigator.vibrate?.(25);
    const li = el('li', { className: win ? 'up' : 'down' }, el('b', {}, T.ROUND[r.stat][0]), el('span', { className: 'num' }, `${r.a} 대 ${r.b}`), el('p', {}, subj(T.ROUND[r.stat][r.close ? 1 : 2], { W: win ? A : B, L: win ? B : A })));
    $('rounds').append(li); score(); follow(li); await wait(380); if (my === run) $('duel').className = 'in'; await wait(850);
  }
  if (my !== run) return; const won = f.win === 'a', fit = readCompat(mine.P, rival.P, A, B); last = { a, b, A, B, fit }; $('duel').className = `in ${won ? 'loseB' : 'loseA'}`;
  $('endT').textContent = `${won ? A : B}의 ${T.VERDICT[Math.max(a, b)]}`; $('endS').textContent = won ? `${B}에게 이 화면을 보여 주세요. 두 번 보여 주세요.` : `${B}에게 밥을 사면서 비결을 물어보세요.`;
  $('fitN').textContent = `${fit.score}점`; $('fitS').textContent = `싸움 말고 궁합은요? ${fit.title}. ${T.FIT.find(x => fit.score >= x[0])[1]}`; $('end').hidden = false; follow($('end'));
}
sender($('sendFight'), 'saju-battle.png', { text: () => `사주 카드 배틀, ${last.A} ${last.a} 대 ${last.b} ${last.B}. 궁합은 ${last.fit.score}점이래`, link: dareLink, paint: async () => {
  const c = el('canvas'), g = c.getContext('2d'), say = (s, y, size, color) => { g.font = `900 ${size}px 'Pretendard Variable',Pretendard,sans-serif`; g.fillStyle = color; g.fillText(s, 540, y, 980); }, w = 480, h = w * CH / CW; c.width = c.height = 1080; g.fillStyle = '#c93a2b'; g.fillRect(0, 0, 1080, 1080); g.textAlign = 'center';
  const [a, b] = await Promise.all([drawCard(el('canvas'), mine, last.A), drawCard(el('canvas'), rival, last.B)]); g.drawImage(a, 40, 140, w, h); g.drawImage(b, 560, 140, w, h);
  say('사주 카드 배틀', 100, 64, '#fff'); say(`${last.a} 대 ${last.b}`, 945, 120, '#ffe27a'); say(`궁합은 ${last.fit.score}점, ${last.fit.title}`, 1025, 44, '#fff'); return c;
} });

// ---- the album: sixty places, one for each day pillar
let from = 'start';
function album() {
  from = $('mine').hidden ? 'start' : 'mine'; const have = new Map(); for (const [i, n] of deck()) have.set(i, [...(have.get(i) || []), n]);
  show('album'); $('albumT').textContent = `60장 중 ${have.size}장 모음`;
  $('slots').replaceChildren(...Array.from({ length: 60 }, (_, i) => { const s = i % 10, who = have.get(i), li = el('li', { className: who ? 'got' : '' }, el('b', {}, who ? STEMS[s] + BRANCHES[i % 12] : '?'), el('span', {}, who ? T.WHO[s] : `${i + 1}번`), el('small', {}, who ? who.join(', ') : '')); if (who) li.style.background = TINT[stemEl(s)][0]; return li; }));
}
$('shut').addEventListener('click', () => (from === 'mine' && mine ? report() : start()));
addEventListener('hashchange', () => { const d = fromLink(); if (d) { dare = d; start(); } });
start();
