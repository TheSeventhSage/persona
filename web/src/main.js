import './styles/tokens.css';
import './styles/base.css';
import { getToken, idb_get, apiGet, outbox_flush } from './api.js';

/* ── Install prompt ───────────────────────────────────────── */
let _deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  _deferredInstall = e;
});
window.addEventListener('appinstalled', () => { _deferredInstall = null; });
export function getInstallPrompt() { return _deferredInstall; }
export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;
}

/* ── Toast ────────────────────────────────────────────────── */
const _tc = document.createElement('div');
_tc.id = 'toast-container';
document.body.appendChild(_tc);

export function toast(msg, type = '', duration = 3200) {
  const el = document.createElement('div');
  el.className = 'toast' + (type ? ` toast--${type}` : '');
  el.textContent = msg;
  _tc.appendChild(el);
  setTimeout(() => el.remove(), duration);
}

/* ── App state ────────────────────────────────────────────── */
let _state = null;
let _route = null;
const _listeners = [];

export function getState() { return _state; }
export function setState(s) { _state = s; _listeners.forEach(fn => fn(s)); }
export function onState(fn) { _listeners.push(fn); }

/* ── Router ───────────────────────────────────────────────── */
const app = document.getElementById('app');

const ROUTES = {
  welcome: () => import('./views/welcome.js'),
  login: () => import('./views/login.js'),
  register: () => import('./views/register.js'),
  pledge: () => import('./views/pledge.js'),
  intake: () => import('./views/intake.js'),
  'morning-promise': () => import('./views/morning-promise.js'),
  today: () => import('./views/today.js'),
  path: () => import('./views/journey.js'),
  chat: () => import('./views/chat.js'),
  you: () => import('./views/you.js'),
  assessment: () => import('./views/assessment.js'),
  foundation: () => import('./views/foundation.js'),
  gate: () => import('./views/gate.js'),
  'role-models': () => import('./views/role-models.js'),
};

export async function navigate(route, params = {}) {
  _route = route;
  const loader = ROUTES[route] || ROUTES['today'];
  app.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
  try {
    const mod = await loader();
    app.innerHTML = '';
    if (mod.default) mod.default(app, params);
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="screen"><div class="empty"><p>Something went wrong.</p><button class="btn btn--secondary mt-4" onclick="location.reload()">Reload</button></div></div>`;
  }
}

export function currentRoute() { return _route; }

/* ── Boot ─────────────────────────────────────────────────── */
async function boot() {
  outbox_flush();

  const tok = getToken();
  if (!tok) {
    navigate('welcome');
    return;
  }

  // Draw cached state immediately
  const cached = await idb_get('state').catch(() => null);
  if (cached) { setState(cached); _routeByStage(cached); }

  try {
    const fresh = await apiGet('state');
    if (!fresh._cached) {
      setState(fresh);
      const curStage = cached?.user?.stage;
      const newStage = fresh.user?.stage;
      if (newStage !== curStage || !cached) _routeByStage(fresh);
    }
  } catch (e) {
    if (!cached) {
      if (e.status === 401) navigate('welcome');
      else toast('Could not connect. Using cached data.', 'warn');
    }
  }

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => { });
  }
}

function _routeByStage(state) {
  const stage = state?.user?.stage;
  if (!stage) { navigate('welcome'); return; }
  if (stage === 'pledge') { navigate('pledge'); return; }
  if (stage === 'intake') { navigate('intake'); return; }
  if (stage === 'assessment') { navigate('assessment'); return; }
  if (stage === 'foundation') { navigate('foundation'); return; }
  if (stage === 'gate') { navigate('gate'); return; }

  /* test / main — check for morning promise */
  if (stage === 'test' || stage === 'main') {
    const needsPromise = _shouldShowMorningPromise(state);
    navigate(needsPromise ? 'morning-promise' : 'today');
    return;
  }
  navigate('today');
}

function _shouldShowMorningPromise(state) {
  const { predictions = [], window: win, demo } = state;
  if (!predictions.length && (!win?.open || demo)) return true;
  return false;
}

window.addEventListener('popstate', () => boot());
boot();
