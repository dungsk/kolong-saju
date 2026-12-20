// The pictures people send from next.html and balance.html. Korong is drawn from the original file, the props around it here.
import { korong, kit } from './card-art.js';
import { GENRE, FILM } from './fun-texts.js';

const FONT = "'Pretendard Variable',Pretendard,sans-serif", INK = '#14294a';
const heart = (k, x, y, s, c) => k.curve(`M${x} ${y + 26 * s} C${x - 60 * s} ${y - 14 * s} ${x - 26 * s} ${y - 50 * s} ${x} ${y - 18 * s} C${x + 26 * s} ${y - 50 * s} ${x + 60 * s} ${y - 14 * s} ${x} ${y + 26 * s} Z`, c, 5);
const leg = (k, g, x, y, r) => { g.save(); g.translate(x, y); g.rotate(r); k.shape([[-7, 30], [7, 30], [7, 86], [-7, 86]], '#fff8e6', 5); k.blob(-8, 92, 11, 9, '#fff8e6', 5); k.blob(9, 92, 11, 9, '#fff8e6', 5); k.curve('M0 40 C-46 36 -50 -44 0 -56 C50 -44 46 36 0 40 Z', '#d9822b', 5); g.restore(); };
const note = (k, g, x, y, r) => { g.save(); g.translate(x, y); g.rotate(r); k.shape([[-44, -24], [44, -24], [44, 24], [-44, 24]], '#9fe0a8', 5); k.blob(0, 0, 13, 13, '#e8ffe6', 4); g.restore(); };
// [behind, in front], one pair for a genre. Korong fills x 205..515, y 226..576
const PROP = [
  [k => { for (const [x, y, s] of [[110, 260, 1.3], [615, 220, 1.6], [80, 450, .9], [640, 430, 1.1], [190, 170, .8], [530, 130, .7]]) heart(k, x, y, s, '#fff'); }, k => { k.curve('M322 566 C300 520 420 520 398 566 Z', '#fff', 5); for (const [x, y] of [[330, 520], [360, 504], [390, 520], [345, 534], [376, 534]]) k.blob(x, y, 17, 17, '#e2513c', 4); }],
  [(k, g) => { for (const [x, y, r] of [[105, 260, -.4], [620, 240, .5], [80, 470, .2], [640, 460, -.3]]) leg(k, g, x, y, r); }, (k, g) => leg(k, g, 392, 462, .9)],
  [(k, g) => { for (const [x, y, r] of [[100, 230, .4], [620, 200, -.5], [70, 400, -.2], [650, 380, .3], [130, 540, .6], [590, 550, -.6]]) note(k, g, x, y, r); }, (k, g) => { g.beginPath(); g.ellipse(378, 356, 132, 40, -.06, 0, 7); g.moveTo(369, 363); g.ellipse(345, 363, 24, 26, 0, 0, 7); g.moveTo(434, 351); g.ellipse(410, 351, 24, 26, 0, 0, 7); g.fillStyle = '#2b3350'; g.fill('evenodd'); }],
  [(k, g) => { for (const s of [-1, 1]) { g.globalAlpha = .28; k.shape([[360 + s * 330, 40], [360 - s * 60, 590], [360 + s * 250, 590]], '#fff6c8', 0); g.globalAlpha = 1; } }, k => { k.shape([[348, 474], [388, 474], [380, 496], [396, 552], [368, 574], [342, 552], [356, 496]], '#c93a2b', 5); for (const [x, y] of [[520, 300], [540, 350]]) k.curve(`M${x} ${y} C${x - 14} ${y + 22} ${x - 11} ${y + 36} ${x} ${y + 36} C${x + 11} ${y + 36} ${x + 14} ${y + 22} ${x} ${y} Z`, '#8cc3f5', 4); }],
  [k => { for (const [y, w, c] of [[560, 270, '#e2513c'], [520, 235, '#4c8fe0'], [480, 255, '#f2cf74']]) k.shape([[360 - w, y], [360 + w, y], [360 + w, y + 38], [360 - w, y + 38]], c); }, (k, g) => { k.curve('M228 322 C260 282 470 270 508 300 L510 334 C470 306 262 318 226 356 Z', '#fff', 5); k.shape([[506, 304], [560, 280], [548, 312], [566, 340], [508, 330]], '#fff', 5); g.fillStyle = '#c93a2b'; g.font = `900 32px ${FONT}`; g.textAlign = 'center'; g.save(); g.translate(368, 318); g.rotate(-.04); g.fillText('이번엔 진짜', 0, 6); g.restore(); }],
];
async function open(canvas, w, h) {
  const [dog] = await Promise.all([korong(), document.fonts?.load(`900 40px ${FONT}`, '내년').catch(() => {})]); canvas.width = w; canvas.height = h; const g = canvas.getContext('2d'); g.lineJoin = g.lineCap = 'round';
  const text = (s, x, y, size, color, max = w - 80, at = 'center', weight = 900) => { g.font = `${weight} ${size}px ${FONT}`; const m = g.measureText(s).width; if (m > max) g.font = `${weight} ${size * max / m}px ${FONT}`; g.textAlign = at; g.fillStyle = color; g.fillText(s, x, y); };
  return { g, k: kit(g), dog, text, stand: () => { const t = 350, d = t * dog.width / dog.height; g.drawImage(dog, 360 - d / 2, 226, d, t); } };
}
export async function drawFilm(canvas, S, name) {
  const { g, k, text, stand } = await open(canvas, 1080, 1440), [title, top, low, ink, bar] = FILM[S.genre], [genre] = GENRE[S.genre], sky = g.createLinearGradient(0, 0, 0, 1440); sky.addColorStop(0, top); sky.addColorStop(1, low); g.fillStyle = sky; g.fillRect(0, 0, 1080, 1440);
  text(`2027년 1월 1일 대개봉, ${genre}`, 540, 78, 38, ink, 1000, 'center', 800); title.split('|').forEach((s, i) => text(s, 540, 250 + i * 156, 168, ink, 980));
  g.save(); g.translate(540 - 360 * 1.42, 170); g.scale(1.42, 1.42); PROP[S.genre][0](k, g); stand(); PROP[S.genre][1](k, g); g.restore();
  g.fillStyle = '#0b1226d0'; g.fillRect(0, 1030, 1080, 410); const hi = Math.max(...S.months.map(x => x.score)), lo = Math.min(...S.months.map(x => x.score));
  S.months.forEach((x, i) => { const h = 26 + 120 * (x.score - lo) / (hi - lo || 1), X = 60 + i * 81, on = x.m === S.best; g.fillStyle = on ? bar : x.m === S.worst ? '#ffffff30' : '#ffffff80'; g.beginPath(); g.roundRect(X, 1218 - h, 66, h, [10, 10, 0, 0]); g.fill(); text(`${x.m}월`, X + 33, 1256, 28, on ? bar : '#fff', 80, 'center', 700); });
  text(`최고의 장면 ${S.best}월, 숨 참는 장면 ${S.worst}월`, 540, 1324, 46, '#fff'); text(`주연 ${name}, 감독 사주팔자, 제작 코롱이`, 540, 1390, 32, '#ffffffc4', 1000, 'center', 600); return canvas;
}
// the result of the scale: what I am, and a dare to guess my ten answers
export async function drawScale(canvas, { name, who, line, dare }) {
  const { g, k, text, stand } = await open(canvas, 1080, 1350); g.fillStyle = '#ffd54a'; g.fillRect(0, 0, 1080, 1350); g.fillStyle = '#ffe69a'; g.fillRect(0, 960, 1080, 390);
  text(`${who}의 저울은`, 540, 120, 54, INK); text(name, 540, 236, 112, INK, 1000);
  g.save(); g.translate(540 - 360 * 1.3, 190); g.scale(1.3, 1.3); g.save(); g.translate(360, 232); g.rotate(.1); k.shape([[-330, -9], [330, -9], [330, 9], [-330, 9]], '#c08a4a'); g.restore();
  for (const [x, y, c] of [[40, 200, '#7cc2ff'], [680, 264, '#ff8a73']]) { k.shape([[x, y], [x - 66, y + 150]], null, 4, false); k.shape([[x, y], [x + 66, y + 150]], null, 4, false); k.curve(`M${x - 80} ${y + 150} L${x + 80} ${y + 150} C${x + 70} ${y + 210} ${x - 70} ${y + 210} ${x - 80} ${y + 150} Z`, c); }
  stand(); g.restore(); text(line, 540, 1070, 50, INK); text(dare, 540, 1210, 62, '#c93a2b'); text('코롱이 밸런스 저울', 540, 1292, 34, INK, 900, 'center', 700); return canvas;
}
