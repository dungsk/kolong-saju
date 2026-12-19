// The frame around a one-screen Korong app: header chip, status line, login gate, settings, lifecycle, boot.
// Shared by the small apps (same file in each repo). The diary has more screens and keeps its own app.js.
import { CLIENT_ID, SP } from './config.js';
import { ST, kv, loadStore, persistNow, storeKey, onChange, adoptLocal } from './store.js';
import { sync, sync$, onSync, hasToken, loadGsi, signIn, signOut } from './drive.js';
import { pad } from './core.js';
import { $, el, toast, nav } from './ui.js';

// app.render(): redraw the screen; app.chip(): text of the header chip;
// app.migrate(): optional, runs once before loading; app.onHide(): optional, page is going away
export async function startShell(app) {
  const renderChip = () => { $('streak').textContent = app.chip(); $('loginChip').hidden = !!ST.acct; };
  function renderStatus() {
    const say = (text, label, fn) => $('status').replaceChildren(el('span', {}, text),
      label ? el('button', { type: 'button', className: 'btn small plain', id: 'statusBtn', onclick: fn }, label) : null);
    const pending = ST.dirty.size > 0;
    if (!ST.acct) return say('이 기기에만 저장돼요', '구글로 로그인', openLogin);
    if (!navigator.onLine) return say(pending ? '오프라인이라 기기에만 저장해 뒀어요' : '오프라인');
    if (sync$.busy) return say('드라이브에 올리는 중…');
    if (!hasToken()) return say(pending ? '기기에 저장됨 · 아무 데나 누르면 다시 연결돼요' : '드라이브 연결 끊김', '다시 연결', () => sync(true));
    if (sync$.err) return say('드라이브에 못 올렸어요', '다시 시도', () => sync(true));
    if (pending) return say('기기에 저장됨 · 곧 드라이브에 올라가요');
    if (sync$.last) { const d = new Date(sync$.last); return say(`드라이브에 저장됨 · ${pad(d.getHours())}:${pad(d.getMinutes())}`); }
    say('');
  }
  const renderAll = () => { app.render(); renderChip(); renderStatus(); };
  onChange(() => { renderStatus(); renderChip(); });
  onSync(what => { if (what === 'remote') { app.render(); renderChip(); } renderStatus(); });

  /* login gate */
  const INAPP = /KAKAOTALK|Instagram|FBAN|FBAV|Line\/|NAVER|DaumApps|everytimeApp|; wv\)/i.test(navigator.userAgent);
  const showGate = () => { $('gate').hidden = false; $('inapp').hidden = !INAPP; $('gateErr').hidden = true; };
  function openLogin() { $('settings').hidden = true; showGate(); $('loginBtn').focus(); }
  nav.openLogin = openLogin;
  const gateError = msg => { $('gateErr').textContent = msg; $('gateErr').hidden = false; };
  $('loginBtn').addEventListener('click', async () => {
    $('gateErr').hidden = true;
    try {
      ST.acct = await signIn();
      await kv.set('acct', ST.acct);
      await loadStore();
      if (await adoptLocal()) toast('이 기기에 써 둔 기록도 드라이브로 옮겼어요', 3.5);
      await persistNow();
      $('gate').hidden = true;
      renderAll(); sync(false);
    } catch (e) {
      ST.acct = null;
      gateError('로그인을 마치지 못했어요. 팝업이 막혔다면 허용하고 다시 눌러 주세요.');
    }
  });
  $('loginChip').addEventListener('click', openLogin);
  $('skipLogin').addEventListener('click', async () => { await kv.set('skipGate', true); $('gate').hidden = true; renderStatus(); });

  /* settings */
  function renderSettings() {
    $('logoutConfirm').hidden = true;
    const btn = (label, fn, cls = 'plain') => el('button', { type: 'button', className: 'btn small ' + cls, onclick: fn }, label);
    if (!ST.acct) {
      $('acctLine').textContent = '로그인하지 않아서 기록이 이 기기에만 저장돼요. 구글로 로그인하면 내 드라이브에 저장되고, 폰과 PC에서 같이 볼 수 있어요.';
      return $('acctActs').replaceChildren(btn('구글로 로그인', openLogin, 'go'));
    }
    $('acctLine').textContent = `${ST.acct.name} (${ST.acct.email})로 쓰는 중`;
    $('acctActs').replaceChildren(
      btn(hasToken() ? '지금 동기화' : '드라이브 다시 연결', () => sync(true)),
      btn('로그아웃', () => {
        $('logoutMsg').textContent = ST.dirty.size
          ? '아직 드라이브에 안 올라간 기록이 있어요. 로그아웃하면 이 기기의 사본이 지워져서 그 기록은 사라져요. 그래도 할까요?'
          : '이 기기에 있는 사본을 지우고 로그아웃할게요. 드라이브의 기록은 그대로 남아요.';
        $('logoutConfirm').hidden = false;
      }, 'danger'));
  }
  $('logoutYes').addEventListener('click', async () => {
    signOut();
    await kv.del(storeKey()); await kv.del('acct');
    ST.acct = null; await loadStore();
    $('settings').hidden = true; renderAll(); showGate();
  });
  $('logoutNo').addEventListener('click', () => { $('logoutConfirm').hidden = true; });
  $('menuBtn').addEventListener('click', () => { renderSettings(); $('settings').hidden = false; $('closeSettings').focus(); });
  $('closeSettings').addEventListener('click', () => { $('settings').hidden = true; });
  $('settings').addEventListener('click', e => { if (e.target.id === 'settings') $('settings').hidden = true; });
  addEventListener('keydown', e => { if (e.key === 'Escape') $('settings').hidden = true; });

  /* lifecycle */
  const hide = () => { if (app.onHide) app.onHide(); persistNow(); };
  addEventListener('online', () => { renderStatus(); sync(false); });
  addEventListener('offline', renderStatus);
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) return hide();
    await persistNow(); // takes in what another tab wrote meanwhile
    renderAll(); sync(false); // reopened on a later day: "today" moves on
  });
  addEventListener('pagehide', hide);
  setInterval(() => { if (!document.hidden) sync(false); }, 3 * 60 * 1000);

  /* boot */
  $('hdrImg').src = SP.front; $('gateImg').src = SP.main;
  if (app.migrate) await app.migrate();
  if (CLIENT_ID) { ST.acct = (await kv.get('acct')) || null; loadGsi().catch(() => {}); }
  await loadStore();
  renderAll();
  if (CLIENT_ID && !ST.acct && !(await kv.get('skipGate'))) showGate();
  else if (ST.acct) sync(false);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
  return { renderAll };
}
