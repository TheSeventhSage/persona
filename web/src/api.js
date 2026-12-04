// API client: fetch wrapper, ETag, outbox, IndexedDB cache.

const BASE = '/api/index.php';
let _etag = null;
let _token = null;

// ── Token ─────────────────────────────────────────────────────
export function setToken(t) {
  _token = t;
  if (t) localStorage.setItem('persona_token', t);
  else   localStorage.removeItem('persona_token');
}
export function getToken() {
  if (!_token) _token = localStorage.getItem('persona_token');
  return _token;
}
export function clearToken() { setToken(null); _etag = null; }

// ── Core fetch ────────────────────────────────────────────────
export async function api(route, body = null, method = null) {
  const tok = getToken();
  const isGet = !body && !method;
  const m = method || (body ? 'POST' : 'GET');

  const headers = { 'Content-Type': 'application/json' };
  if (tok) headers['X-Auth-Token'] = tok;

  // ETag for state
  if (route === 'state' && _etag && isGet) {
    headers['If-None-Match'] = _etag;
  }

  const opts = { method: m, headers };
  if (body) opts.body = JSON.stringify(body);

  let res;
  try {
    res = await fetch(`${BASE}?r=${route}`, opts);
  } catch {
    throw new Error('offline');
  }

  if (res.status === 304) {
    return { _cached: true };
  }

  const etag = res.headers.get('ETag');
  if (etag && route === 'state') _etag = etag;

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw Object.assign(new Error(data.error || 'Something went wrong.'), { status: res.status, data });
  }

  // Cache state in IndexedDB
  if (route === 'state' && data.user) {
    idb_set('state', data).catch(() => {});
  }

  return data;
}

export async function apiGet(route, params = {}) {
  const qs = new URLSearchParams(params).toString();
  const url = `${BASE}?r=${route}${qs ? '&' + qs : ''}`;
  const tok = getToken();
  const headers = { 'Content-Type': 'application/json' };
  if (tok) headers['X-Auth-Token'] = tok;
  if (route === 'state' && _etag) headers['If-None-Match'] = _etag;

  let res;
  try { res = await fetch(url, { headers }); }
  catch { throw new Error('offline'); }

  if (res.status === 304) return { _cached: true };
  const etag = res.headers.get('ETag');
  if (etag && route === 'state') _etag = etag;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong.'), { status: res.status });
  if (route === 'state' && data.user) idb_set('state', data).catch(() => {});
  return data;
}

// ── Outbox ────────────────────────────────────────────────────
const _outbox = [];
let _flushing = false;

export function outbox_add(route, body) {
  _outbox.push({ route, body, id: body.client_id });
  idb_set('outbox', [..._outbox]).catch(() => {});
}

export async function outbox_flush() {
  if (_flushing || !navigator.onLine) return;
  const saved = await idb_get('outbox').catch(() => []) || [];
  _outbox.push(...saved.filter(s => !_outbox.find(o => o.id === s.id)));
  if (!_outbox.length) return;
  _flushing = true;
  const pending = [..._outbox];
  for (const item of pending) {
    try {
      await api(item.route, item.body);
      const idx = _outbox.findIndex(o => o.id === item.id);
      if (idx !== -1) _outbox.splice(idx, 1);
    } catch (e) {
      if (e.message === 'offline') break;
    }
  }
  idb_set('outbox', [..._outbox]).catch(() => {});
  _flushing = false;
}

window.addEventListener('online', () => outbox_flush());

// ── IndexedDB ─────────────────────────────────────────────────
let _db = null;
function open_idb() {
  if (_db) return Promise.resolve(_db);
  return new Promise((res, rej) => {
    const req = indexedDB.open('persona', 1);
    req.onupgradeneeded = e => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    };
    req.onsuccess = e => { _db = e.target.result; res(_db); };
    req.onerror   = e => rej(e.target.error);
  });
}

export async function idb_set(key, val) {
  const db = await open_idb();
  return new Promise((res, rej) => {
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put(val, key);
    tx.oncomplete = res;
    tx.onerror = e => rej(e.target.error);
  });
}

export async function idb_get(key) {
  const db = await open_idb();
  return new Promise((res, rej) => {
    const tx = db.transaction('kv', 'readonly');
    const req = tx.objectStore('kv').get(key);
    req.onsuccess = e => res(e.target.result);
    req.onerror   = e => rej(e.target.error);
  });
}

export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}
