import { api, apiGet, clearToken } from '../api.js';
import { navigate, toast, getState, setState, getInstallPrompt, isStandalone } from '../main.js';
import { renderTabBar, attachTabNav } from '../components/tabbar.js';

export default async function youView(el) {
  let state = getState();
  if (!state?.user) {
    state = await apiGet('state').catch(() => null);
    if (!state) { navigate('welcome'); return; }
    setState(state);
  }
  const { user } = state;
  const initial = user.name.charAt(0).toUpperCase();

  /* install row visibility */
  const deferredPrompt = getInstallPrompt();
  const isiOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  const showInstall = !isStandalone() && (deferredPrompt || isiOS);

  el.innerHTML = `
    <div class="screen">
      <div class="page-header">
        <div style="width:56px;height:56px;border-radius:50%;background:var(--tile);
                    display:flex;align-items:center;justify-content:center;
                    font-size:var(--size-xl);font-weight:var(--weight-bold);color:#fff;
                    margin-bottom:var(--space-3);">${initial}</div>
        <h1 style="font-size:var(--size-xl);">${user.name}</h1>
        <p class="page-sub">${user.email}</p>
      </div>

      <div style="margin-bottom:var(--space-6);">
        ${state.push_available ? `<div class="toggle-row">
          <label class="toggle-label">Push reminders</label>
          <label class="toggle">
            <input type="checkbox" id="push-toggle" ${state.push_enabled ? 'checked' : ''} />
            <span class="toggle-track"></span>
          </label>
        </div>` : ''}

        ${showInstall ? `
          <div style="height:1px;background:var(--line);margin:var(--space-2) 0;"></div>
          <div class="toggle-row" style="cursor:pointer;" id="install-row">
            <span class="toggle-label">Install app</span>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="var(--muted)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
          </div>
        ` : ''}
      </div>

      <div style="height:1px;background:var(--line);margin:var(--space-2) 0 var(--space-4);"></div>

      <button id="logout-btn" style="background:none;border:none;color:var(--bad);font-family:var(--font-ui);
              font-size:var(--size-base);font-weight:var(--weight-semibold);cursor:pointer;
              width:100%;min-height:48px;text-align:left;">
        Log out
      </button>
    </div>
    ${renderTabBar('you')}

    <!-- iOS install sheet -->
    <div id="ios-backdrop" class="sheet-backdrop"></div>
    <div id="ios-sheet" class="sheet">
      <div class="sheet-handle"></div>
      <h3 style="margin-bottom:var(--space-4);">Add to Home Screen</h3>
      <p style="font-size:var(--size-base);color:var(--muted);line-height:1.6;">
        Tap <strong style="color:var(--ink);">Share</strong> at the bottom of Safari, then tap
        <strong style="color:var(--ink);">Add to Home Screen</strong>.
      </p>
    </div>
  `;

  attachTabNav(el);

  el.querySelector('#push-toggle')?.addEventListener('change', async e => {
    if (e.target.checked) await _enablePush();
    else await _disablePush();
  });

  /* install */
  el.querySelector('#install-row')?.addEventListener('click', async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      toast(outcome === 'accepted' ? 'Installing PERSONA.' : 'Install cancelled.', outcome === 'accepted' ? 'good' : '');
    } else if (isiOS) {
      /* show iOS sheet */
      el.querySelector('#ios-sheet').classList.add('open');
      el.querySelector('#ios-backdrop').classList.add('open');
    }
  });
  el.querySelector('#ios-backdrop')?.addEventListener('click', () => {
    el.querySelector('#ios-sheet').classList.remove('open');
    el.querySelector('#ios-backdrop').classList.remove('open');
  });

  el.querySelector('#logout-btn').addEventListener('click', async () => {
    try { await api('logout', {}); } catch { }
    clearToken();
    navigate('welcome');
  });
}

async function _enablePush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) { toast('Push not supported.', 'warn'); return; }
  try {
    const reg = await navigator.serviceWorker.ready;
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Permission denied.', 'warn'); return; }
    const { publicKey } = await import('../api.js').then(m => m.apiGet('vapid-public-key'));
    if (!publicKey) { toast('Push not configured.', 'warn'); return; }
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: _b64(publicKey) });
    const json = sub.toJSON();
    await import('../api.js').then(m => m.api('push-subscribe', { endpoint: json.endpoint, keys: json.keys }));
    toast('Reminders on.', 'good');
  } catch (e) { toast('Push error: ' + e.message, 'bad'); }
}

async function _disablePush() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await import('../api.js').then(m => m.api('push-unsubscribe', { endpoint: sub.endpoint }));
      await sub.unsubscribe();
    }
    toast('Reminders off.', '');
  } catch { }
}

function _b64(s) {
  const p = '='.repeat((4 - s.length % 4) % 4);
  const b = (s + p).replace(/-/g, '+').replace(/_/g, '/');
  const r = window.atob(b);
  const o = new Uint8Array(r.length);
  for (let i = 0; i < r.length; i++) o[i] = r.charCodeAt(i);
  return o;
}
