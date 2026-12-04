import { apiGet, api, uuid, outbox_add } from '../api.js';
import { navigate, toast, getState, setState } from '../main.js';
import { timerStart, timerStop, timerGet, timerOn, timerOff, formatTime } from '../timer.js';
import { renderTabBar, attachTabNav } from '../components/tabbar.js';

export default async function todayView(el) {
  let state = getState();
  if (!state?.user) {
    state = await apiGet('state').catch(() => null);
    if (!state) { navigate('welcome'); return; }
    setState(state);
  }

  const { user, today, window: win, milestones = [], entries = [], phase,
    predictions = [], pending_excuses = [], protocol, demo } = state;
  const isTest = phase?.type === 'test';
  const dayNum = isTest && phase?.start_date
    ? Math.floor((new Date(today) - new Date(phase.start_date)) / 86400000) + 1 : null;

  const todayEntries = {};
  entries.forEach(e => { if (e.day === today) todayEntries[e.item_key] = e; });

  const totalMs = milestones.length;
  const keptMs = milestones.filter(m => _done(todayEntries['m:' + m.id])).length;

  el.innerHTML = `
    <div class="screen">
      ${_header(user, dayNum, demo)}
      ${_archHero(keptMs, totalMs)}
      ${_windowPill(win)}
      ${pending_excuses.length ? _excuseBanner(pending_excuses[0]) : ''}
      <div style="font-size:var(--size-xs);font-weight:var(--weight-semibold);color:var(--muted);margin-bottom:var(--space-3);">Your word today</div>
      <div id="ms-list">${milestones.map(m => _msTile(m, todayEntries['m:' + m.id], win, predictions)).join('')}</div>
    </div>
    ${renderTabBar('today')}
    <div id="ci-backdrop" class="sheet-backdrop"></div>
    <div id="ci-sheet" class="sheet"><div class="sheet-handle"></div><div id="ci-inner"></div></div>
    <div id="ex-backdrop" class="sheet-backdrop"></div>
    <div id="ex-sheet" class="sheet"><div class="sheet-handle"></div><div id="ex-inner"></div></div>
  `;

  attachTabNav(el);

  const ciBackdrop = el.querySelector('#ci-backdrop');
  const ciSheet = el.querySelector('#ci-sheet');
  const ciInner = el.querySelector('#ci-inner');

  function openSheet(mid) {
    const m = milestones.find(x => x.id === mid);
    if (!m) return;
    if (!win.open) { toast('Check-in opens at ' + _fmt12(win.start) + '.', 'warn'); return; }
    ciInner.innerHTML = _checkinForm(m, todayEntries['m:' + mid], isTest, protocol, predictions);
    ciSheet.classList.add('open');
    ciBackdrop.classList.add('open');
    _bindSheet(ciInner, m, mid);
  }

  function closeSheet() {
    ciSheet.classList.remove('open');
    ciBackdrop.classList.remove('open');
  }

  ciBackdrop.addEventListener('click', closeSheet);
  _attachTiles(el, openSheet);

  if (pending_excuses.length) {
    el.querySelector('#excuse-banner-btn')?.addEventListener('click', () => _openExcuse(el, pending_excuses[0]));
  }

  function _bindSheet(inner, m, mid) {
    const display = inner.querySelector('#stepper-display');
    const hidden = inner.querySelector('#amount-input');
    const prog = inner.querySelector('#ci-prog');
    const chip = inner.querySelector('#level-chip');
    const stepVal = m.type === 'yesno' ? 1 : (m.target >= 60 ? 5 : 1);

    function updateStepper(v) {
      v = Math.max(0, v);
      display.textContent = _fmt(v);
      hidden.value = v;
      const pct = m.target > 0 ? Math.min(100, Math.round(v / m.target * 100)) : 0;
      if (prog) prog.style.width = pct + '%';
      if (chip) chip.textContent = _levelWord(v, m);
    }

    inner.querySelector('#decr')?.addEventListener('click', () => updateStepper(parseFloat(hidden.value || 0) - stepVal));
    inner.querySelector('#incr')?.addEventListener('click', () => updateStepper(parseFloat(hidden.value || 0) + stepVal));

    /* timer */
    const timerBtn = inner.querySelector('#timer-btn');
    const timerDisp = inner.querySelector('#timer-display');
    const manualBtn = inner.querySelector('#manual-toggle');
    const stepperEl = inner.querySelector('#stepper-wrap');
    if (timerBtn) {
      const onTick = snap => {
        if (snap?.milestoneId === mid) {
          timerDisp.textContent = formatTime(snap.activeSec);
          timerBtn.textContent = snap.pauseAt ? 'Resume' : 'Pause';
        }
      };
      timerOn(onTick);
      timerBtn.addEventListener('click', async () => {
        const cur = timerGet();
        if (cur?.milestoneId === mid) {
          const r = await timerStop(); timerOff(onTick);
          if (r) updateStepper(Math.round(r.activeSec / 60));
        } else { timerStart(mid); }
      });
      manualBtn?.addEventListener('click', () => {
        const show = stepperEl.style.display === 'none';
        stepperEl.style.display = show ? '' : 'none';
        manualBtn.textContent = show ? 'Enter minutes instead' : 'Use timer';
      });
    }

    /* submit */
    inner.querySelector('#ci-submit')?.addEventListener('click', async () => {
      const btn = inner.querySelector('#ci-submit');
      btn.disabled = true;
      const proof = {};
      inner.querySelectorAll('[data-proof-field]').forEach(i => { proof[i.dataset.proofField] = i.value.trim(); });
      const amount = parseFloat(hidden.value || '0') || 0;
      const isMin = !isTest && inner.querySelector('#use-min')?.checked;
      const clientId = uuid();
      try {
        const res = await api('checkin', {
          client_id: clientId, milestone_id: mid,
          amount: isMin ? m.min_target : amount, proof,
        });
        todayEntries['m:' + mid] = { level: res.level, score: res.score, proof_quality: res.proof_quality, trust: res.trust, item_key: 'm:' + mid };
        closeSheet();
        /* show server result in toast */
        toast(_levelMsg(res.level, res.proof_quality), res.level === 'missed' ? 'warn' : 'good');
        const tile = el.querySelector(`[data-ms-id="${mid}"]`);
        if (tile) {
          const tmp = document.createElement('div');
          tmp.innerHTML = _msTile(m, todayEntries['m:' + mid], win, predictions);
          tile.replaceWith(tmp.firstElementChild);
          _attachTiles(el, openSheet);
        }
      } catch (ex) {
        if (ex.message === 'offline') {
          outbox_add('checkin', { client_id: clientId, milestone_id: mid, amount, proof, offline: true, client_at: new Date().toISOString() });
          toast('Saved offline. Syncs when connected.', 'warn');
          closeSheet();
        } else {
          toast(ex.message, 'bad');
          btn.disabled = false;
        }
      }
    });

    inner.querySelector('#ci-cancel')?.addEventListener('click', closeSheet);
  }
}

function _attachTiles(el, openSheet) {
  el.querySelectorAll('[data-open-ci]').forEach(t => {
    t.addEventListener('click', () => openSheet(parseInt(t.dataset.openCi)));
  });
}

function _openExcuse(el, excuse) {
  const exB = el.querySelector('#ex-backdrop');
  const exS = el.querySelector('#ex-sheet');
  const exI = el.querySelector('#ex-inner');
  const triggers = [['late_night', 'Late nights'], ['social_event', 'Social event'], ['stress', 'Stress'],
  ['tiredness', 'Tiredness'], ['weekend', 'Weekend'], ['travel', 'Travel'], ['other', 'Other']];
  exI.innerHTML = `
    <h3 style="margin-bottom:var(--space-4);">What got in the way?</h3>
    <p style="font-size:var(--size-sm);color:var(--muted);margin-bottom:var(--space-5);">${excuse.milestone_title} · ${excuse.day}</p>
    <div style="display:flex;flex-wrap:wrap;gap:var(--space-2);margin-bottom:var(--space-5);" id="ex-chips">
      ${triggers.map(([k, l]) => `<button data-val="${k}" style="padding:var(--space-2) var(--space-4);min-height:44px;border-radius:var(--radius-pill);
        background:var(--input);border:1.5px solid var(--line);color:var(--muted);
        font-family:var(--font-ui);font-size:var(--size-sm);font-weight:var(--weight-semibold);cursor:pointer;">${l}</button>`).join('')}
    </div>
    <input type="hidden" id="ex-val" value="other" />
    <button class="btn btn--primary" id="ex-submit">Save</button>
  `;
  exS.classList.add('open'); exB.classList.add('open');
  exB.addEventListener('click', () => { exS.classList.remove('open'); exB.classList.remove('open'); });
  exI.querySelectorAll('#ex-chips button').forEach(btn => {
    btn.addEventListener('click', () => {
      exI.querySelectorAll('#ex-chips button').forEach(b => { b.style.background = 'var(--input)'; b.style.borderColor = 'var(--line)'; b.style.color = 'var(--muted)'; });
      btn.style.background = 'var(--tile)'; btn.style.borderColor = 'var(--accent)'; btn.style.color = '#fff';
      exI.querySelector('#ex-val').value = btn.dataset.val;
    });
  });
  exI.querySelector('#ex-submit').addEventListener('click', async () => {
    await api('excuse', { day: excuse.day, item_key: excuse.item_key, trigger_key: exI.querySelector('#ex-val').value }).catch(() => { });
    exS.classList.remove('open'); exB.classList.remove('open');
    toast('Logged.', 'good');
  });
}

/* ── Render helpers ─────────────────────────────────────── */
function _done(entry) { return entry?.level === 'done' || entry?.level === 'did_more'; }

function _header(user, dayNum, demo) {
  const initials = user.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  return `
    <div class="page-header" style="display:flex;justify-content:space-between;align-items:flex-start;">
      <div>
        ${dayNum ? `<div class="page-label">Day ${dayNum} of 21</div>` : ''}
        <h1>Today</h1>
        ${demo ? `<span style="font-size:var(--size-xs);color:var(--muted);font-weight:var(--weight-medium);">Demo</span>` : ''}
      </div>
      <div style="width:44px;height:44px;border-radius:50%;background:var(--soft);border:1px solid var(--line);
                  display:flex;align-items:center;justify-content:center;font-weight:var(--weight-bold);font-size:var(--size-sm);">
        ${initials}
      </div>
    </div>`;
}

function _archHero(kept, total) {
  /* arch shape filled from bottom proportional to kept/total */
  const pct = total > 0 ? kept / total : 0;
  const W = 120, H = 100, r = 50;
  /* clip-path fills from bottom */
  const fillH = Math.round(pct * H);
  return `
    <div style="display:flex;align-items:center;gap:var(--space-5);padding:var(--space-4) 0 var(--space-5);">
      <div style="position:relative;width:${W}px;height:${H}px;flex-shrink:0;">
        <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none">
          <!-- track arch -->
          <path d="M10 ${H} L10 ${r} A${r} ${r} 0 0 1 ${W - 10} ${r} L${W - 10} ${H}"
                fill="var(--surface)" stroke="var(--line)" stroke-width="1"/>
          <!-- fill arch clipped to progress -->
          <clipPath id="arch-clip-${kept}-${total}">
            <rect x="0" y="${H - fillH}" width="${W}" height="${fillH}"/>
          </clipPath>
          <path d="M10 ${H} L10 ${r} A${r} ${r} 0 0 1 ${W - 10} ${r} L${W - 10} ${H}"
                fill="var(--btn)" clip-path="url(#arch-clip-${kept}-${total})"/>
          <!-- dot -->
          <circle cx="${W / 2}" cy="${r}" r="6" fill="#fff"/>
        </svg>
      </div>
      <div>
        <div style="font-size:var(--size-sm);color:var(--muted);margin-bottom:var(--space-1);">Said beside did</div>
        <div style="display:flex;align-items:baseline;gap:4px;">
          <span style="font-size:var(--size-2xl);font-weight:var(--weight-bold);">${kept}</span>
          <span style="font-size:var(--size-lg);color:var(--muted);">/${total}</span>
        </div>
        <div style="font-size:var(--size-xs);color:var(--muted);margin-top:2px;">kept so far today</div>
      </div>
    </div>`;
}

function _windowPill(win) {
  if (win?.open) {
    const secs = win.closes_in || 0;
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const left = h > 0 ? `${h}h ${m}m left` : `${m}m left`;
    return `<div style="display:flex;align-items:center;gap:var(--space-2);padding:var(--space-3) var(--space-4);
              background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-pill);
              font-size:var(--size-sm);margin-bottom:var(--space-5);">
      <span style="width:8px;height:8px;border-radius:50%;background:var(--accent);"></span>
      Check-in open, ${left}
    </div>`;
  }
  const timeStr = win?.start ? `Check-in opens at ${_fmt12(win.start)}` : 'No check-in window set';
  return `<div style="display:flex;align-items:center;gap:var(--space-2);padding:var(--space-3) var(--space-4);
            background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-pill);
            font-size:var(--size-sm);color:var(--muted);margin-bottom:var(--space-5);">
    <span style="width:8px;height:8px;border-radius:50%;background:var(--muted);opacity:.35;"></span>
    ${timeStr}
  </div>`;
}

function _excuseBanner(excuse) {
  return `<div style="display:flex;align-items:center;justify-content:space-between;padding:var(--space-3) var(--space-4);
            background:rgba(245,158,11,.08);border:1px solid rgba(245,158,11,.2);border-radius:var(--radius-control);margin-bottom:var(--space-4);">
    <span style="font-size:var(--size-sm);color:var(--warn);">What stopped "${excuse.milestone_title}"?</span>
    <button style="background:none;border:none;color:var(--warn);font-family:var(--font-ui);font-size:var(--size-sm);
                   font-weight:var(--weight-semibold);cursor:pointer;min-height:44px;padding:0 var(--space-2);"
            id="excuse-banner-btn">Log it</button>
  </div>`;
}

function _msTile(m, entry, win, predictions) {
  const done = _done(entry);
  const letter = m.title.charAt(0).toUpperCase();
  const area = m.area.charAt(0).toUpperCase() + m.area.slice(1);
  const pred = predictions?.find(p => p.milestone_id === m.id);
  let sub = area;
  if (done && entry?.logged_at) {
    const t = new Date(entry.logged_at);
    sub += ' · Kept at ' + t.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' });
    if (entry.amount?.value) sub += ' · ' + _fmt(entry.amount.value) + ' ' + m.unit;
  } else if (pred?.planned_time) {
    sub += ' · best at ' + _fmt12(pred.planned_time);
  } else if (m.type === 'time') {
    sub += ' · Timed · ' + _fmt(m.target) + ' min';
  }
  const statusEl = done
    ? `<div class="status-circle done">✓</div>`
    : `<div class="status-circle"></div>`;
  return `
    <div class="ms-tile${done ? ' done' : ''}" data-ms-id="${m.id}" data-open-ci="${m.id}">
      <div class="avatar-tile">${letter}</div>
      <div style="flex:1;min-width:0;">
        <div style="font-weight:var(--weight-semibold);">${m.title}</div>
        <div style="font-size:var(--size-xs);color:var(--muted);margin-top:2px;">${sub}</div>
      </div>
      ${statusEl}
    </div>`;
}

function _checkinForm(m, existing, isTest, protocol, predictions) {
  const fields = Array.isArray(m.detail_fields) ? m.detail_fields : JSON.parse(m.detail_fields || '[]');
  const isTimer = m.type === 'time';
  const area = m.area.charAt(0).toUpperCase() + m.area.slice(1);
  const pred = predictions?.find(p => p.milestone_id === m.id);
  const predTxt = pred?.prediction ? 'you said ' + pred.prediction + ' this morning' : '';
  const curVal = existing?.amount?.value ?? 0;
  const pct = m.target > 0 ? Math.min(100, Math.round(curVal / m.target * 100)) : 0;
  const hasMin = !isTest && m.min_target;

  return `
    <div>
      <div style="display:flex;align-items:center;gap:var(--space-3);margin-bottom:var(--space-5);">
        <div class="avatar-tile">${m.title.charAt(0).toUpperCase()}</div>
        <div>
          <div style="font-weight:var(--weight-bold);font-size:var(--size-lg);">${m.title}</div>
          <div style="font-size:var(--size-xs);color:var(--muted);">${area}${predTxt ? ' · ' + predTxt : ''}</div>
        </div>
      </div>

      ${isTimer ? `
        <div style="text-align:center;margin-bottom:var(--space-5);">
          <div id="timer-display" style="font-size:var(--size-2xl);font-weight:var(--weight-bold);font-variant-numeric:tabular-nums;">0:00</div>
          <button id="timer-btn" style="margin-top:var(--space-3);min-height:48px;padding:0 var(--space-6);
            background:var(--btn);border:none;border-radius:var(--radius-pill);
            color:#fff;font-family:var(--font-ui);font-size:var(--size-base);font-weight:var(--weight-bold);cursor:pointer;">
            Start timer
          </button>
          <div style="margin-top:var(--space-3);">
            <button id="manual-toggle" style="background:none;border:none;color:var(--muted);font-family:var(--font-ui);
              font-size:var(--size-sm);cursor:pointer;min-height:44px;">Enter minutes instead</button>
          </div>
        </div>
        <div id="stepper-wrap" style="display:none;">
      ` : '<div id="stepper-wrap">'}
        <div class="stepper" style="margin-bottom:var(--space-2);">
          <button class="stepper-btn" id="decr">−</button>
          <div>
            <div class="stepper-val" id="stepper-display">${_fmt(curVal)}</div>
            <div class="stepper-unit">${m.type === 'yesno' ? '1 = done' : m.unit + ' of ' + _fmt(m.target)}</div>
          </div>
          <button class="stepper-btn" id="incr">+</button>
          <input type="hidden" id="amount-input" value="${curVal}" />
        </div>
      </div>

      <div style="margin-bottom:var(--space-4);">
        <div style="height:4px;background:var(--track);border-radius:2px;overflow:hidden;margin-bottom:var(--space-2);">
          <div id="ci-prog" style="height:100%;background:var(--progress);border-radius:2px;width:${pct}%;transition:width var(--transition-fast);"></div>
        </div>
        <div id="level-chip" style="text-align:center;font-size:var(--size-sm);font-weight:var(--weight-semibold);color:var(--accent);">${_levelWord(curVal, m)}</div>
      </div>

      ${fields.map(f => `
        <div style="margin-bottom:var(--space-4);">
          <div style="font-size:var(--size-sm);color:var(--muted);margin-bottom:var(--space-2);">${f.label}${f.required ? ' *' : ''}</div>
          <input class="input" data-proof-field="${f.key}" type="text" placeholder="${f.label}" />
        </div>
      `).join('')}

      ${hasMin ? `
        <div style="display:flex;align-items:center;justify-content:space-between;min-height:48px;margin-bottom:var(--space-4);">
          <span style="font-size:var(--size-sm);color:var(--muted);">Log minimum version (${_fmt(m.min_target)} ${m.min_unit})</span>
          <label class="toggle"><input type="checkbox" id="use-min"><span class="toggle-track"></span></label>
        </div>` : ''}

      <button class="btn btn--primary" id="ci-submit">Log it</button>
      <button style="background:none;border:none;color:var(--muted);font-family:var(--font-ui);font-size:var(--size-sm);
              cursor:pointer;width:100%;min-height:44px;margin-top:var(--space-2);" id="ci-cancel">Cancel</button>
    </div>`;
}

/* drop trailing zeros: 90.00 -> 90, 5.50 -> 5.5 */
export function _fmt(v) {
  const n = parseFloat(v);
  if (isNaN(n)) return String(v);
  return n % 1 === 0 ? String(Math.round(n)) : String(n);
}

function _levelWord(v, m) {
  if (!m.target || v === 0) return '';
  const r = v / m.target;
  if (r >= 1.25) return 'Did more';
  if (r >= 1.0) return 'Done';
  if (r > 0) return 'Partly';
  return '';
}

function _levelMsg(level, quality) {
  const base = { exceeded: 'Beyond target!', done: 'Done.', partly: 'Partial, logged.', missed: 'Logged as missed.' }[level] || 'Logged.';
  if (quality === 'flagged') return base + ' Proof needs more detail.';
  if (quality === 'self_reported') return base;
  return base;
}

function _fmt12(t) {
  if (!t) return '';
  const [h, m] = String(t).split(':');
  const hour = parseInt(h);
  return (hour % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (hour < 12 ? 'AM' : 'PM');
}

export { renderTabBar as _renderTabBar, attachTabNav as _attachTabNav };
