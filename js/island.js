// 사주 무인도: up to six people and the meadow's friends on one island until one is left. The sums are island() in core.js.
import { $, el } from './ui.js';
import { saju, cardOf, island, packPillars, unpackPillars, stemEl, TIERS } from './core.js';
import { ODDS } from './odds.js';
import { TINT } from './card-art.js';
import * as T from './island-texts.js';
import { STAT } from './fun-texts.js';
import { CAST, pic } from '../../kolong/js/friends.js';
import { still, show as only, me, keepMe, birthForm, sender, burst, pageLink } from './play.js';

const show = id => only(id, ['start', 'live', 'end']), SEATS = 6, FONT = "'Pretendard Variable',Pretendard,sans-serif", INK = '#14294a', KORONG = new URL('../sprites/main.webp', import.meta.url).href;
const human = (n, P) => { const c = cardOf(P, ODDS); return { n, P, stats: c.stats, tier: c.tier, face: () => KORONG, tint: TINT[stemEl(c.stem)][0] }; };
const friend = id => { const c = CAST[id], [y, m, d, h] = c.born, k = cardOf(saju({ y, m, d, h, min: 0, sex: '' }), ODDS); return { n: c.name, id, stats: k.stats, tier: k.tier, face: mood => pic(id, mood), tint: c.tint }; };
const say = (text, A, B) => text.replace(/\{(\w)\}(가|를|는|랑)?/g, (_, k, j) => { const w = k === 'A' ? A : B, x = w.charCodeAt(w.length - 1) - 0xac00, has = x >= 0 && x < 11172 && x % 28 > 0; return w + (j ? (has ? { 가: '이', 를: '을', 는: '은', 랑: '이랑' }[j] : j) : ''); });
const fromLink = () => { try { if (!location.hash.startsWith('#i=')) return []; return decodeURIComponent(location.hash.slice(3)).split(',').slice(0, SEATS - 1).map(x => { const [n, s] = x.split('~'), P = unpackPillars(s); return P && human((n || '친구').slice(0, 8), P); }).filter(Boolean); } catch { return []; } };
let people = fromLink(), crew = [], S = null, run = 0, quick = false, hurry = null;

// ---- who gets on the boat
function boat() {
  $('boat').replaceChildren(...Array.from({ length: SEATS }, (_, i) => { const p = people[i], li = el('li', { className: p ? '' : 'free' }); if (p) { const img = el('img', { src: p.face(), alt: '' }); li.style.background = p.tint; li.append(img, el('b', {}, p.n), el('button', { type: 'button', ariaLabel: `${p.n} 내리기`, onclick: () => { people.splice(i, 1); boat(); } }, '×')); } else li.append(el('b', {}, '빈자리')); return li; }));
  const first = !people.some(p => p.mine), full = people.length >= SEATS; $('who').hidden = full; $('sail').hidden = $('invite').hidden = !people.length;
  if (!full) birthForm($('who'), { button: first ? '나 태우기' : '한 명 더 태우기', first: first ? me() : null, sex: false, name: first ? '나' : `친구${people.length}` }, p => { if (first) keepMe({ ...p, sex: me()?.sex || '' }); let n = p.n.replace(/[~,]/g, ''); while (people.some(x => x.n === n)) n += '2'; people.push({ ...human(n, saju(p)), mine: first }); boat(); $('sail').scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); });
}
const link = () => pageLink(people.length ? 'i=' + encodeURIComponent(people.map(p => `${p.n === '나' ? '친구' : p.n}~${packPillars(p.P)}`).join(',')) : '');
const start = () => { run++; show('start'); if (people.length) $('lead').textContent = `${people.map(p => p.n).join(', ')} 탔어요. 빈자리 남았어요.`; else $('lead').textContent = '여섯이 갔다가 하나만 남아요. 사주대로 싸워요.'; boat(); };

// ---- the days
const pace = ms => new Promise(ok => { const t = setTimeout(ok, still || quick ? 45 : ms); hurry = () => { clearTimeout(t); ok(); }; });
$('log').addEventListener('click', () => hurry?.()); $('fast').addEventListener('click', () => { quick = true; hurry?.(); });
const tile = i => $('crew').children[i], mood = (i, m) => { tile(i).querySelector('img').src = crew[i].face(m); };
function heart(i, n, out) { tile(i).querySelector('i').textContent = '♥'.repeat(n); tile(i).classList.toggle('out', out); tile(i).classList.remove('hurt'); void tile(i).offsetWidth; tile(i).classList.add('hurt'); }
const end = () => scrollTo({ top: document.documentElement.scrollHeight, behavior: still || quick ? 'auto' : 'smooth' });
async function sail() {
  const my = ++run; quick = false; const spare = Object.keys(CAST).filter(id => id !== 'korong' && !people.some(p => p.n === CAST[id].name)); for (let i = spare.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [spare[i], spare[j]] = [spare[j], spare[i]]; }
  crew = [...people, ...spare.slice(0, SEATS - people.length).map(friend)]; S = island(crew.map(p => p.stats), Math.random, { solo: T.SOLO.map(x => x[0]), duo: T.DUO.map(x => x[0]) }); try { count('island'); } catch { /* counter blocked */ }
  $('crew').replaceChildren(...crew.map(p => { const li = el('li', {}, el('img', { src: p.face('happy'), alt: '' }), el('b', {}, p.n), el('i', {}, '♥♥')); li.style.setProperty('--t', p.tint); return li; })); $('log').replaceChildren(); show('live');
  let gone = 0; const exits = T.EXIT.slice().sort(() => Math.random() - .5);
  for (let d = 0; d < S.days.length; d++) {
    if (my !== run) return; $('log').append(el('li', { className: 'day' }, T.DAY[d] || `${d + 1}일째, 아직도 안 끝났다`)); end(); await pace(700);
    for (const e of S.days[d]) {
      if (my !== run) return; const A = crew[e.a].n, B = e.b === undefined ? '' : crew[e.b].n, hurtOne = e.b === undefined ? (e.good ? -1 : e.a) : e.b, text = e.b === undefined ? T.SOLO[e.i][e.good ? 1 : 2] : T.DUO[e.i][1];
      mood(e.a, e.b !== undefined || e.good ? 'smug' : 'cry'); if (e.b !== undefined) mood(e.b, 'mad'); $('log').append(el('li', { className: hurtOne < 0 ? 'good' : e.b === undefined ? 'bad' : 'duo' }, el('p', {}, say(text, A, B)), el('small', {}, e.b === undefined ? `${STAT[e.stat]} ${crew[e.a].stats[e.stat]}` : `${STAT[e.stat]} ${crew[e.a].stats[e.stat]} 대 ${crew[e.b].stats[e.stat]}`)));
      if (hurtOne >= 0) { heart(hurtOne, e.left, false); navigator.vibrate?.(20); } end(); await pace(e.b === undefined ? 1150 : 1400);
      if (e.out !== undefined) { if (my !== run) return; const o = crew[e.out]; o.bye = exits[gone++ % exits.length]; mood(e.out, 'cry'); heart(e.out, 0, true); $('log').append(el('li', { className: 'bye' }, el('img', { src: o.face('cry'), alt: '' }), el('p', {}, say(o.bye, o.n)), el('b', {}, `${S.rank.indexOf(e.out) + 1}등`))); end(); navigator.vibrate?.([30, 40, 60]); await pace(1500); }
    }
  }
  if (my === run) finish();
}
function finish() {
  run++; show('end'); const w = crew[S.rank[0]], line = say(T.WIN[w.stats.indexOf(Math.max(...w.stats))], w.n); $('pic').ariaLabel = `${w.n} 생존. ${line}`; paint($('pic'));
  $('rank').replaceChildren(...S.rank.map((i, r) => { const p = crew[i], img = el('img', { src: p.face(r ? 'cry' : 'happy'), alt: '' }); img.style.background = p.tint; return el('li', {}, el('b', {}, `${r + 1}등`), img, el('div', {}, el('strong', {}, p.n), el('p', {}, r ? say(p.bye, p.n) : line))); }));
}
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function paint(c) {
  const order = S.rank.map(i => crew[i]), faces = await Promise.all(order.map((p, r) => load(p.face(r ? 'cry' : 'happy')))); await document.fonts?.load(`900 40px ${FONT}`, '무인도').catch(() => {}); c.width = 1080; c.height = 1350; const g = c.getContext('2d'); g.lineJoin = g.lineCap = 'round';
  const put = (s, x, y, size, color, max = 980, w = 900) => { g.font = `${w} ${size}px ${FONT}`; const m = g.measureText(s).width; if (m > max) g.font = `${w} ${size * max / m}px ${FONT}`; g.textAlign = 'center'; g.fillStyle = color; g.fillText(s, x, y); }, curve = (d, f, w = 8) => { const p = new Path2D(d); g.fillStyle = f; g.fill(p); g.lineWidth = w; g.strokeStyle = INK; if (w) g.stroke(p); };
  const sky = g.createLinearGradient(0, 0, 0, 800); sky.addColorStop(0, '#ffb45e'); sky.addColorStop(1, '#ffe9b8'); g.fillStyle = sky; g.fillRect(0, 0, 1080, 1350); g.fillStyle = '#fff4cf'; g.beginPath(); g.arc(800, 470, 130, 0, 7); g.fill(); curve('M-20 700 H1100 V1370 H-20 Z', '#38b6c8');
  curve('M60 830 C200 690 880 690 1020 830 C900 900 180 900 60 830 Z', '#ffe2a0'); curve('M232 760 C252 640 220 540 280 430 L312 440 C268 560 292 650 284 762 Z', '#b98353'); for (const d of ['M296 436 C200 360 110 390 80 470 C160 430 240 440 296 436 Z', 'M296 436 C230 310 130 290 70 330 C150 340 240 380 296 436 Z', 'M296 436 C330 310 430 290 490 330 C410 350 350 380 296 436 Z', 'M296 436 C390 380 470 420 490 500 C420 450 350 450 296 436 Z']) curve(d, '#4fa866');
  put('사주 무인도', 540, 100, 54, INK); put(`${order[0].n} 생존`, 540, 244, 138, INK); const im = faces[0], h = 480, w = h * im.width / im.height; g.drawImage(im, 590 - w / 2, 350, w, h);
  put(say(T.WIN[order[0].stats.indexOf(Math.max(...order[0].stats))], order[0].n), 540, 972, 46, '#fff'); order.slice(1).forEach((p, i, all) => { const x = 540 + (i - (all.length - 1) / 2) * 196, f = faces[i + 1], fh = 120, fw = fh * f.width / f.height; g.beginPath(); g.ellipse(x, 1118, 82, 82, 0, 0, 7); g.fillStyle = p.tint; g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.drawImage(f, x - fw / 2, 1058, fw, fh); put(`${i + 2}등 ${p.n}`, x, 1256, 36, '#fff', 180); }); return c;
}
sender($('send'), 'island.png', { text: () => `무인도에서 ${crew[S.rank[0]].n} 혼자 살아남음. 나도 태워 줬으니까 너도 타 봐`, link, paint: () => paint(el('canvas')) });
$('invite').addEventListener('click', async () => { const b = $('invite'), old = b.textContent, text = `무인도 갈 사람? ${people.map(p => p.n).join(', ')} 벌써 탔어\n${link()}`; try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); b.textContent = '링크를 복사했어요'; setTimeout(() => { b.textContent = old; }, 2000); } } catch { /* closed the sheet */ } });
for (const b of ['sail', 'retry']) $(b).addEventListener('click', sail); for (const b of ['quit', 'again']) $(b).addEventListener('click', start);
addEventListener('hashchange', () => { people = fromLink(); start(); }); start();
