import assert from 'node:assert/strict';
import test from 'node:test';
import * as N from '../js/devnotes-core.js';

const T1 = '2026-12-06T01:00:00.000Z', T2 = '2026-12-06T02:00:00.000Z', T3 = '2026-12-06T03:00:00.000Z';
const memStore = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
const one = () => N.addNote([], { app: 'test', screen: 's1', text: '  memo a  ' }, { id: 'n1', at: T1 });

test('add, edit, status, remove', () => {
  let ns = one();
  assert.deepEqual(ns[0], { id: 'n1', app: 'test', screen: 's1', text: 'memo a', status: 'idea', created: T1, updated: T1, replies: [] });
  assert.equal(N.addNote(ns, { app: 'test', screen: 's1', text: '   ' }, { id: 'x', at: T2 }), ns, 'blank text adds nothing');
  ns = N.editText(ns, 'n1', 'memo b', T2);
  assert.equal(ns[0].text, 'memo b'); assert.equal(ns[0].updated, T2); assert.equal(ns[0].created, T1);
  assert.equal(N.editText(ns, 'n1', '', T3), ns, 'blank edit keeps the text');
  ns = N.setStatus(ns, 'n1', 'doing', T3);
  assert.equal(ns[0].status, 'doing');
  assert.equal(N.setStatus(ns, 'n1', 'nope', T3), ns);
  assert.deepEqual(N.remove(ns, 'n1', T3), []);
});

test('replies are one level and touch the parent note', () => {
  let ns = N.addReply(one(), 'n1', 'reply a', { id: 'r1', at: T2 });
  assert.equal(ns[0].replies.length, 1); assert.equal(ns[0].updated, T2);
  assert.equal(N.addReply(ns, 'r1', 'deep', { id: 'r2', at: T3 })[0].replies.length, 1, 'cannot reply to a reply');
  ns = N.editText(ns, 'r1', 'reply b', T3);
  assert.equal(ns[0].replies[0].text, 'reply b'); assert.equal(ns[0].replies[0].updated, T3); assert.equal(ns[0].updated, T3);
  ns = N.remove(ns, 'r1', T3);
  assert.equal(ns.length, 1); assert.equal(ns[0].replies.length, 0);
});

test('visible: this screen only, or every screen when all', () => {
  let ns = one();
  ns = N.addNote(ns, { app: 'test', screen: 's2', text: 'b' }, { id: 'n2', at: T2 });
  ns = N.addNote(ns, { app: 'other', screen: 's1', text: 'c' }, { id: 'n3', at: T3 });
  assert.deepEqual(N.visible(ns, { app: 'test', screen: 's1' }).map(n => n.id), ['n1']);
  assert.deepEqual(N.visible(ns, { app: 'test', screen: 's1', all: true }).map(n => n.id), ['n3', 'n2', 'n1']);
});

test('JSON round trip and Markdown carries app, screen, status, times, body, replies', () => {
  let ns = N.addReply(N.editText(one(), 'n1', 'line 1\nline 2', T2), 'n1', 'reply a', { id: 'r1', at: T3 });
  ns = N.setStatus(ns, 'n1', 'done', T3);
  const back = N.parseNotes(N.toJSON(ns));
  assert.deepEqual(back, { ok: true, notes: ns });
  assert.deepEqual(N.parseNotes(JSON.stringify(ns)), { ok: true, notes: ns }, 'a bare array is accepted');
  const md = N.toMarkdown(ns);
  assert.match(md, /^# /);
  assert.match(md, /\n## .*test\n/);
  assert.match(md, /\n### .*s1\n/);
  assert.ok(md.includes(`- [${N.STATUS.done}] (`));
  assert.ok(md.includes(N.showTime(T1)) && md.includes(N.showTime(T3)));
  assert.ok(md.includes('\n  line 1\n  line 2\n'), 'body indented under the note');
  assert.ok(md.includes('\n  - ') && md.includes('\n    reply a\n'), 'reply indented one more level');
  assert.ok(N.toMarkdown([]).includes('('));
});

test('broken or wrong-shaped JSON is refused', () => {
  assert.deepEqual(N.parseNotes('{oops'), { ok: false, error: 'json' });
  assert.deepEqual(N.parseNotes('{"format":"other","notes":[]}'), { ok: false, error: 'shape' });
  assert.deepEqual(N.parseNotes(JSON.stringify([{ id: 'n1', text: 'x' }])), { ok: false, error: 'shape' });
  const bad = { ...one()[0], status: 'later' };
  assert.equal(N.parseNotes(JSON.stringify([bad])).ok, false);
});

test('merge keeps the copy changed last, adds new ids', () => {
  const cur = N.editText(one(), 'n1', 'mine newer', T3);
  const inc = [{ ...one()[0], text: 'theirs older', updated: T2 }, { ...one()[0], id: 'n9', text: 'new' }];
  const m = N.merge(cur, inc);
  assert.deepEqual(m.map(n => [n.id, n.text]), [['n1', 'mine newer'], ['n9', 'new']]);
  assert.equal(N.merge(cur, [{ ...cur[0], text: 'theirs newer', updated: '2026-12-07T00:00:00.000Z' }])[0].text, 'theirs newer');
  assert.equal(N.merge(cur, [{ ...cur[0], text: 'same time' }])[0].text, 'mine newer', 'a tie keeps the current one');
});

test('storage: load, save, and failures become a message state, not a crash', () => {
  const s = memStore();
  assert.deepEqual(N.load(s), { notes: [], error: null });
  assert.deepEqual(N.save(s, one()), { ok: true });
  assert.deepEqual(N.load(s).notes, one());
  assert.deepEqual(N.load(null), { notes: [], error: 'off' });
  assert.deepEqual(N.load({ getItem() { throw new Error('denied'); } }), { notes: [], error: 'off' });
  s.setItem(N.KEY, '{broken');
  assert.deepEqual(N.load(s), { notes: [], error: 'broken', raw: '{broken' });
  const full = { setItem() { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } };
  assert.deepEqual(N.save(full, one()), { ok: false, error: 'full' });
  assert.deepEqual(N.save({ setItem() { throw new Error('denied'); } }, one()), { ok: false, error: 'off' });
  assert.deepEqual(N.save(null, one()), { ok: false, error: 'off' });
});
