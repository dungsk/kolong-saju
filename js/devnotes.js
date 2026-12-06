// Developer notes, the screen part (same file in every Korong repo; imports only devnotes-core.js).
// Call mountDevNotes only when the page runs with ?dev=1: until then nothing here touches the page or localStorage.
//   const notes = mountDevNotes(hostElement, { app: '사주', screen: () => '운세 오늘' });
//   notes.refresh();   // after the app's screen changes
// The stylesheet css/devnotes.css is added next to this file's folder on first mount.
import * as N from './devnotes-core.js';

function h(tag, props, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k in n) n[k] = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids.filter(c => c != null && c !== false));
  return n;
}
const MSG = {
  off: '이 브라우저에서는 메모를 저장할 수 없어요. 내보내기로 챙겨 두세요.',
  full: '저장 공간이 꽉 차서 이 기기에 못 남겼어요. 내보내기로 챙겨 두세요.',
  broken: '저장된 메모를 읽지 못했어요. 원래 내용은 kolong-devnotes-broken에 따로 남겨 뒀어요.',
};

export function mountDevNotes(host, { app, screen }) {
  if (!document.getElementById('devnotesCss')) {
    document.head.append(h('link', { id: 'devnotesCss', rel: 'stylesheet', href: new URL('../css/devnotes.css', import.meta.url).href }));
  }
  let storage = null;
  try { storage = window.localStorage; } catch (e) { storage = null; }
  const loaded = N.load(storage);
  let notes = loaded.notes, msg = loaded.error ? MSG[loaded.error] : '';
  if (loaded.error === 'broken') { try { storage.setItem(N.KEY + '-broken', loaded.raw); } catch (e) { /* the message already says to export */ } }
  const ui = { all: false, editing: null, replying: null, draft: '' };
  const meta = () => ({ id: N.makeId(Date.now(), Math.random()), at: new Date().toISOString() });
  const at = () => new Date().toISOString();
  function commit(next, done = '') {
    notes = next;
    const r = N.save(storage, notes);
    msg = r.ok ? done : MSG[r.error];
    draw();
  }
  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const stamp = () => new Date().toISOString().slice(0, 10).replace(/-/g, '');

  function noteItem(n) {
    const editing = ui.editing === n.id;
    const status = h('select', { className: 'dn-status', 'aria-label': '상태', onchange: e => commit(N.setStatus(notes, n.id, e.target.value, at())) },
      ...Object.entries(N.STATUS).map(([k, label]) => h('option', { value: k, selected: k === n.status }, label)));
    const editBox = id => {
      const ta = h('textarea', { className: 'dn-input', rows: 3, value: (n.id === id ? n : n.replies.find(r => r.id === id)).text, 'aria-label': '고칠 내용' });
      return h('div', { className: 'dn-edit' }, ta,
        h('div', { className: 'dn-acts' }, h('button', { type: 'button', className: 'dn-btn main', onclick: () => { ui.editing = null; commit(N.editText(notes, id, ta.value, at())); } }, '저장'),
          h('button', { type: 'button', className: 'dn-btn', onclick: () => { ui.editing = null; draw(); } }, '취소')));
    };
    const replies = n.replies.map(r => h('li', { className: 'dn-reply' },
      ui.editing === r.id ? editBox(r.id) : h('p', { className: 'dn-text' }, r.text),
      h('div', { className: 'dn-meta' }, h('span', {}, N.showTime(r.created) + (r.updated !== r.created ? ' 고침' : '')),
        h('button', { type: 'button', className: 'dn-link', onclick: () => { ui.editing = r.id; draw(); } }, '수정'),
        h('button', { type: 'button', className: 'dn-link', onclick: () => commit(N.remove(notes, r.id, at())) }, '삭제'))));
    let replyForm = null;
    if (ui.replying === n.id) {
      const inp = h('textarea', { className: 'dn-input', rows: 2, placeholder: '답글', 'aria-label': '답글' });
      replyForm = h('div', { className: 'dn-edit' }, inp, h('div', { className: 'dn-acts' },
        h('button', { type: 'button', className: 'dn-btn main', onclick: () => { ui.replying = null; commit(N.addReply(notes, n.id, inp.value, meta())); } }, '달기'),
        h('button', { type: 'button', className: 'dn-btn', onclick: () => { ui.replying = null; draw(); } }, '취소')));
    }
    return h('li', { className: 'dn-note', 'data-status': n.status },
      h('div', { className: 'dn-meta' }, status, h('span', {}, (ui.all ? `${n.app} · ${n.screen} · ` : '') + N.showTime(n.created) + (n.updated !== n.created ? ' 고침' : ''))),
      editing ? editBox(n.id) : h('p', { className: 'dn-text' }, n.text),
      h('div', { className: 'dn-acts' },
        h('button', { type: 'button', className: 'dn-link', onclick: () => { ui.editing = n.id; draw(); } }, '수정'),
        h('button', { type: 'button', className: 'dn-link', onclick: () => { ui.replying = n.id; draw(); } }, '답글'),
        h('button', { type: 'button', className: 'dn-link', onclick: () => commit(N.remove(notes, n.id, at())) }, '삭제')),
      replies.length ? h('ul', { className: 'dn-replies' }, ...replies) : null, replyForm);
  }

  function draw() {
    const scr = screen(), list = N.visible(notes, { app, screen: scr, all: ui.all });
    const ta = h('textarea', { className: 'dn-input', rows: 2, value: ui.draft, placeholder: '이 화면을 보다 떠오른 생각', 'aria-label': '새 메모', oninput: e => { ui.draft = e.target.value; } });
    const file = h('input', { type: 'file', accept: '.json,application/json', className: 'dn-file', onchange: async e => {
      const f = e.target.files[0]; if (!f) return;
      const p = N.parseNotes(await f.text());
      if (!p.ok) { msg = '메모 형식이 아니라서 가져오지 않았어요. 있던 메모는 그대로예요.'; draw(); return; }
      commit(N.merge(notes, p.notes), `${p.notes.length}개를 합쳤어요.`);
    } });
    host.replaceChildren(h('section', { className: 'devnotes', 'aria-label': '개발자 메모' },
      h('div', { className: 'dn-head' }, h('h4', {}, ui.all ? '메모 전체' : `메모 · ${scr}`),
        h('label', { className: 'dn-all' }, h('input', { type: 'checkbox', checked: ui.all, onchange: e => { ui.all = e.target.checked; draw(); } }), ' 전체 보기')),
      h('p', { className: 'dn-msg', role: 'status' }, msg),
      h('div', { className: 'dn-new' }, ta, h('button', { type: 'button', className: 'dn-btn main', onclick: () => {
        const next = N.addNote(notes, { app, screen: scr, text: ui.draft }, meta());
        if (next !== notes) { ui.draft = ''; commit(next); }
      } }, '남기기')),
      list.length ? h('ul', { className: 'dn-list' }, ...list.map(noteItem)) : h('p', { className: 'dn-empty' }, '아직 메모가 없어요.'),
      h('div', { className: 'dn-io' },
        h('button', { type: 'button', className: 'dn-btn', onclick: () => download(`devnotes-${stamp()}.md`, N.toMarkdown(notes), 'text/markdown') }, 'Markdown 받기'),
        h('button', { type: 'button', className: 'dn-btn', onclick: () => download(`devnotes-${stamp()}.json`, N.toJSON(notes), 'application/json') }, 'JSON 받기'),
        h('button', { type: 'button', className: 'dn-btn', onclick: async () => {
          try { await navigator.clipboard.writeText(N.toMarkdown(notes)); msg = 'Markdown으로 복사했어요.'; } catch (e) { msg = '복사하지 못했어요. Markdown 받기를 써 주세요.'; }
          draw();
        } }, '복사'),
        h('label', { className: 'dn-btn' }, 'JSON 가져오기', file))));
  }
  draw();
  return { refresh: draw };
}
