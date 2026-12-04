// Focus timer — pauses on visibilitychange, posts session on end.

import { api, uuid } from './api.js';

let _state = null; // { milestoneId, clientId, startedAt, activeSec, pausedSec, pauseAt, interval }

export function timerStart(milestoneId) {
  if (_state) timerStop();
  const clientId = uuid();
  _state = {
    milestoneId,
    clientId,
    startedAt: Date.now(),
    activeSec: 0,
    pausedSec: 0,
    pauseAt:   null,
    interval:  null,
  };
  api('focus-start', { client_id: clientId, milestone_id: milestoneId }).catch(e => {
    if (e?.message === 'offline' || _state?.clientId !== clientId) return;
    clearInterval(_state.interval);
    document.removeEventListener('visibilitychange', _onVisibility);
    _state = null;
    _listeners.forEach(h => h({ milestoneId, error: e.message }));
  });
  _state.interval = setInterval(_tick, 1000);
  document.addEventListener('visibilitychange', _onVisibility);
  _emit();
  return clientId;
}

export async function timerStop() {
  if (!_state) return null;
  clearInterval(_state.interval);
  document.removeEventListener('visibilitychange', _onVisibility);

  if (_state.pauseAt) {
    _state.pausedSec += Math.round((Date.now() - _state.pauseAt) / 1000);
    _state.pauseAt = null;
  }

  const { clientId, activeSec, pausedSec } = _state;
  const result = await api('focus-end', {
    client_id:      clientId,
    active_seconds: activeSec,
    paused_seconds: pausedSec,
  }).catch(() => null);

  const saved = { ..._state };
  _state = null;
  _emit();
  return saved;
}

export function timerGet() {
  return _state ? { ..._state, activeSec: _state.activeSec } : null;
}

export function timerOn(handler) {
  _listeners.push(handler);
}
export function timerOff(handler) {
  _listeners = _listeners.filter(h => h !== handler);
}

let _listeners = [];
function _emit() {
  const snap = _state ? { ..._state } : null;
  _listeners.forEach(h => h(snap));
}

function _tick() {
  if (!_state || _state.pauseAt) return;
  _state.activeSec++;
  _emit();
}

function _onVisibility() {
  if (!_state) return;
  if (document.hidden) {
    _state.pauseAt = Date.now();
  } else if (_state.pauseAt) {
    _state.pausedSec += Math.round((Date.now() - _state.pauseAt) / 1000);
    _state.pauseAt = null;
  }
  _emit();
}

export function formatTime(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
