// Shared by the pages made for fun (card, next, balance): a birthday form, sending a picture, one screen at a time.
import { $, el, copyText } from './ui.js';
import { parseDate, parseTime } from './reading.js';

export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = ms => new Promise(ok => setTimeout(ok, still ? Math.min(ms, 60) : ms));
export const show = (id, all) => { for (const s of all) $(s).hidden = s !== id; $(id).focus({ preventScroll: true }); scrollTo(0, 0); };
export const keep = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window */ } };
export const kept = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
export const subj = (s, v) => s.replace(/\{(\w)\}(가|를)?/g, (_, k, j) => { const w = v[k], last = w.charCodeAt(w.length - 1) - 0xac00, has = last >= 0 && last < 11172 && last % 28; return w + (j === '가' ? (has ? '이' : '가') : j === '를' ? (has ? '을' : '를') : ''); });
const ME = 'kolong-fun-me';
const isPerson = p => p && typeof p.n === 'string' && [p.y, p.m, p.d].every(Number.isInteger) && p.y >= 1900 && p.y <= 2100 && p.m >= 1 && p.m <= 12 && p.d >= 1 && p.d <= 31 && (p.h === null || Number.isInteger(p.h)) && ['m', 'f', ''].includes(p.sex);
export const me = () => { const p = kept(ME); return isPerson(p) ? p : null; };
export const keepMe = p => keep(ME, p);
// a form that only asks for what is needed. done({n, y, m, d, h, min, sex}); h is null when the hour is not known
export function birthForm(form, { button, first, sex = true, name = '이름' }, done) {
  const id = form.id, p2 = v => String(v).padStart(2, '0'), input = (i, len, hint, v, num) => el('input', { id: id + i, inputMode: num ? 'numeric' : 'text', maxLength: len, placeholder: hint, autocomplete: 'off', value: v || '' });
  const n = input('N', 8, name, first?.n), d = input('D', 10, '19951229', first && `${first.y}${p2(first.m)}${p2(first.d)}`, true), t = input('T', 5, '몰라도 돼요', first && first.h !== null ? p2(first.h) + p2(first.min) : '', true), err = el('p', { className: 'err' }); err.setAttribute('role', 'alert');
  let who = first?.sex || ''; const KEYS = ['f', 'm', ''], picks = sex ? ['여자', '남자', '비밀'].map((s, i) => el('button', { type: 'button', textContent: s, onclick: () => { who = KEYS[i]; mark(); } })) : [], mark = () => picks.forEach((b, i) => b.setAttribute('aria-pressed', String(KEYS[i] === who))); mark();
  const row = (s, x) => el('label', {}, el('span', {}, s), x);
  form.replaceChildren(row('이름', n), row('양력 생일', d), row('태어난 시각', t), ...(sex ? [el('div', { className: 'pick' }, ...picks)] : []), err, el('button', { className: 'big', textContent: button }));
  form.onsubmit = e => {
    e.preventDefault(); const day = parseDate(d.value), time = t.value.trim() ? parseTime(t.value) : null, bad = (s, x) => { err.textContent = s; x.focus(); };
    if (!day) return bad('생일을 여덟 자리로 넣어 주세요. 예: 19951229', d); if (t.value.trim() && !time) return bad('시각은 네 자리로 넣어 주세요. 예: 0830', t);
    const [y, m, dd] = day.split('-').map(Number); if (y < 1900 || new Date(y, m - 1, dd) > new Date()) return bad('1900년부터 오늘까지만 볼 수 있어요', d); err.textContent = '';
    const [h, min] = time ? time.split(':').map(Number) : [null, 0]; document.activeElement?.blur(); done({ n: n.value.trim() || name, y, m, d: dd, h, min, sex: who });
  };
}
// the picture and a line of text with a link; just the text where pictures cannot be sent
export function sender(button, file, { text, link, paint }) {
  const label = button.textContent, note = s => { button.textContent = s; setTimeout(() => { button.textContent = label; }, 2000); };
  button.addEventListener('click', async () => {
    const url = link(), say = text();
    try {
      const c = await paint(), blob = await new Promise(ok => c.toBlob(ok, 'image/png')), pic = new File([blob], file, { type: 'image/png' });
      if (navigator.share) { const d = { text: `${say}\n${url}` }; if (navigator.canShare?.({ files: [pic] })) d.files = [pic]; await navigator.share(d); return; }
      note(await copyText(`${say}\n${url}`) ? '글과 링크를 복사했어요' : '화면을 캡처해서 보내 주세요');
    } catch (e) { if (e.name !== 'AbortError') note('화면을 캡처해서 보내 주세요'); }
  });
}
// paper bits flying out from the middle
export function burst(box, colors, n = 40) {
  if (still) return;
  for (let i = 0; i < n; i++) { const b = el('i'), a = Math.random() * 6.28, r = 120 + Math.random() * 260; b.style.background = colors[i % colors.length]; for (const [k, v] of [['--x', `${Math.cos(a) * r}px`], ['--y', `${Math.sin(a) * r - 80}px`], ['--r', `${Math.random() * 900 - 450}deg`]]) b.style.setProperty(k, v); box.append(b); setTimeout(() => b.remove(), 1500); }
}
export const pageLink = hash => location.origin + location.pathname + (hash ? '#' + hash : '');
