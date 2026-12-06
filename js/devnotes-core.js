// Developer notes, the pure part (same file in every Korong repo). Notes are plain data; every change returns a new array.
// No DOM and no storage globals: js/devnotes.js passes a storage object ({getItem, setItem}) in.
// note: { id, app, screen, text, status, created, updated, replies: [{ id, text, created, updated }] }, times are ISO strings.
export const KEY = 'kolong-devnotes';
export const STATUS = { idea: '아이디어', doing: '진행', done: '완료' };
const FORMAT = 'kolong-devnotes', VERSION = 1;

export const makeId = (ms, rand) => ms.toString(36) + rand.toString(36).slice(2, 7);
const clean = t => String(t ?? '').replace(/\r\n?/g, '\n').trim();
// a note or reply with this id gets fn(item); its note's updated moves to `at`
function touch(notes, id, at, fn) {
  return notes.map(n => {
    if (n.id === id) return { ...fn(n), updated: at };
    if (!n.replies.some(r => r.id === id)) return n;
    return { ...n, updated: at, replies: n.replies.map(r => (r.id === id ? { ...fn(r), updated: at } : r)) };
  });
}

export function addNote(notes, { app, screen, text }, { id, at }) {
  const t = clean(text);
  return t ? [...notes, { id, app, screen, text: t, status: 'idea', created: at, updated: at, replies: [] }] : notes;
}
export const editText = (notes, id, text, at) => (clean(text) ? touch(notes, id, at, x => ({ ...x, text: clean(text) })) : notes);
export const setStatus = (notes, id, status, at) => (STATUS[status] ? touch(notes, id, at, x => ({ ...x, status })) : notes);
// replies are one level deep: a reply cannot be replied to
export function addReply(notes, noteId, text, { id, at }) {
  const t = clean(text);
  if (!t) return notes;
  return notes.map(n => (n.id === noteId ? { ...n, updated: at, replies: [...n.replies, { id, text: t, created: at, updated: at }] } : n));
}
// removes a note (with its replies) or a single reply
export const remove = (notes, id, at) => notes.filter(n => n.id !== id)
  .map(n => (n.replies.some(r => r.id === id) ? { ...n, updated: at, replies: n.replies.filter(r => r.id !== id) } : n));

// newest first; `all` shows every screen of every app
export const visible = (notes, { app, screen, all }) =>
  notes.filter(n => all || (n.app === app && n.screen === screen)).sort((a, b) => (a.created < b.created ? 1 : a.created > b.created ? -1 : 0));

/* ---------- export / import ---------- */
const two = n => String(n).padStart(2, '0');
// local time, minutes: 2026-12-06 10:05
export function showTime(iso) {
  const d = new Date(iso);
  return Number.isNaN(+d) ? String(iso) : `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
}
const when = x => `작성 ${showTime(x.created)}` + (x.updated !== x.created ? `, 수정 ${showTime(x.updated)}` : '');
const indent = (text, pad) => text.split('\n').map(l => pad + l).join('\n');
// grouped by app, then screen; each note: status, times, body, replies indented under it
export function toMarkdown(notes) {
  const out = ['# 개발자 메모'];
  const apps = [...new Set(notes.map(n => n.app))].sort();
  for (const app of apps) {
    out.push('', `## 앱: ${app}`);
    const mine = notes.filter(n => n.app === app), screens = [...new Set(mine.map(n => n.screen))].sort();
    for (const screen of screens) {
      out.push('', `### 화면: ${screen}`, '');
      for (const n of mine.filter(x => x.screen === screen).sort((a, b) => (a.created < b.created ? -1 : 1))) {
        out.push(`- [${STATUS[n.status]}] (${when(n)})`, indent(n.text, '  '));
        for (const r of n.replies) out.push(`  - 답글 (${when(r)})`, indent(r.text, '    '));
      }
    }
  }
  if (!apps.length) out.push('', '(메모 없음)');
  return out.join('\n') + '\n';
}
export const toJSON = notes => JSON.stringify({ format: FORMAT, version: VERSION, notes }, null, 2);

const str = v => typeof v === 'string';
const validItem = x => x && str(x.id) && x.id && str(x.text) && str(x.created) && str(x.updated);
export const validNote = n => validItem(n) && str(n.app) && str(n.screen) && !!STATUS[n.status] && Array.isArray(n.replies) && n.replies.every(validItem);
// {ok: true, notes} or {ok: false, error: 'json' | 'shape'}; accepts the exported object or a bare array
export function parseNotes(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return { ok: false, error: 'json' }; }
  const notes = Array.isArray(data) ? data : data && data.format === FORMAT ? data.notes : null;
  if (!Array.isArray(notes) || !notes.every(validNote)) return { ok: false, error: 'shape' };
  return { ok: true, notes: notes.map(n => ({ id: n.id, app: n.app, screen: n.screen, text: n.text, status: n.status, created: n.created, updated: n.updated,
    replies: n.replies.map(r => ({ id: r.id, text: r.text, created: r.created, updated: r.updated })) })) };
}
// same id: the copy changed last wins (ties keep the current one); new ids are added
export function merge(current, incoming) {
  const out = [...current];
  for (const n of incoming) {
    const i = out.findIndex(x => x.id === n.id);
    if (i < 0) out.push(n); else if (n.updated > out[i].updated) out[i] = n;
  }
  return out;
}

/* ---------- storage (passed in) ---------- */
// {notes, error}: error 'off' (storage unavailable) or 'broken' (stored text is not notes; raw is kept for a backup)
export function load(storage) {
  let raw;
  try { raw = storage ? storage.getItem(KEY) : undefined; } catch (e) { raw = undefined; }
  if (raw === undefined) return { notes: [], error: 'off' };
  if (raw === null) return { notes: [], error: null };
  const p = parseNotes(raw);
  return p.ok ? { notes: p.notes, error: null } : { notes: [], error: 'broken', raw };
}
// {ok} or {ok: false, error: 'full' | 'off'}
export function save(storage, notes) {
  try {
    if (!storage) return { ok: false, error: 'off' };
    storage.setItem(KEY, toJSON(notes));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e && (e.name === 'QuotaExceededError' || e.code === 22) ? 'full' : 'off' };
  }
}
