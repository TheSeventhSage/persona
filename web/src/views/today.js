import { apiGet, api, uuid, outbox_add } from '../api.js';
import { navigate, toast, getState, setState, infoSheet } from '../main.js';
import { timerStart, timerStop, timerGet, timerOn, timerOff, formatTime } from '../timer.js';
import { renderTabBar, attachTabNav } from '../components/tabbar.js';

export default async function todayView(el) {
  let state = getState();
  if (!state?.user) {
    state = await apiGet('state').catch(() => null);
    if (!state) { navigate('welcome'); return; }
    setState(state);
  }

  const { user, today, window: win = {}, milestones = [], entries = [], phase,
    predictions = [], pending_excuses = [], protocol, demo } = state;
  const isTest = phase?.type === 'test';
  const dayNum = isTest && phase?.start_date
    ? Math.floor((new Date(today) - new Date(phase.start_date)) / 86400000) + 1 : null;

  const todayEntries = {};
  entries.forEach(e => { if (e.day === today) todayEntries[e.item_key] = e; });

  const totalMs = milestones.length;
  const keptMs = milestones.filter(m => _done(todayEntries['m:' + m.id])).length;
  const next = _nextAction(state, todayEntries);

  el.innerHTML = `
    <div class="screen" style="${next ? 'padding-bottom:calc(68px + 24px + 72px + var(--safe-bottom));' : ''}">
      ${_header(user, dayNum, demo)}
      ${_archHero(keptMs, totalMs, win)}
      <div style="font-size:var(--size-sm);font-weight:var(--weight-semibold);color:var(--muted);margin:var(--space-2) 0 var(--space-3);">Today's promises</div>
      <div id="ms-list">${milestones.map(m => _msTile(m, todayEntries['m:' + m.id], win, predictions)).join('')}</div>
      ${pending_excuses.length ? _excuseRow(pending_excuses[0]) : ''}
    </div>
    ${next ? `<div style="position:fixed;left:50%;transform:translateX(-50%);bottom:calc(12px + 68px + 12px + var(--safe-bottom));
              width:calc(100% - 32px);max-width:380px;z-index:99;">
      <button class="btn btn--primary" id="next-btn" style="overflow:hidden;text-overflow:ellipsis;">${next.label}</button>
    </div>` : ''}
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
  let tickHandler = null;

  el.querySelector('#howto-btn')?.addEventListener('click', () => _howTo(win));
  if (isTest && !localStorage.getItem('persona_seen_howto')) {
    localStorage.setItem('persona_seen_howto', '1');
    _howTo(win);
  }

  function openSheet(mid) {
    const m = milestones.find(x => x.id === mid);
    if (!m) return;
    const running = timerGet()?.milestoneId === mid;
    if (m.type === 'time' && !running) {
      const pt = _plannedTime(m, predictions);
      const slot = _slotState(pt, win);
      if (slot === 'early') {
        toast(`Opens at ${_fmt12(_minToTime(_timeToMin(pt) - 15))}, 15 min before your slot.`, 'warn');
        return;
      }
      if (slot === 'over') { toast('Closed for today. Back tomorrow.', 'warn'); return; }
    } else if (m.type !== 'time' && !win.open) {
      toast(_windowOver(win) ? 'Closed for today. Back tomorrow.' : 'Logging opens at ' + _fmt12(win.start) + '.', 'warn');
      return;
    }
    const focusMins = _focusMinsForMilestone(state, mid);
    const existing = { ...todayEntries['m:' + mid] };
    if (focusMins !== null && !existing.amount?.value) existing._focusMins = focusMins;
    ciInner.innerHTML = _checkinForm(m, existing, isTest, predictions, win);
    ciSheet.classList.add('open');
    ciBackdrop.classList.add('open');
    _bindSheet(ciInner, m, mid);
  }

  function closeSheet() {
    ciSheet.classList.remove('open');
    ciBackdrop.classList.remove('open');
    if (tickHandler) { timerOff(tickHandler); tickHandler = null; }
  }

  ciBackdrop.addEventListener('click', closeSheet);
  _attachTiles(el, openSheet);
  el.querySelector('#next-btn')?.addEventListener('click', () => openSheet(next.mid));

  if (pending_excuses.length) {
    el.querySelector('#excuse-banner-btn')?.addEventListener('click', () => _openExcuse(el, pending_excuses[0], () => {
      setState({ ...getState(), pending_excuses: pending_excuses.slice(1) });
      todayView(el);
    }));
  }

  function _bindSheet(inner, m, mid) {
    const display = inner.querySelector('#stepper-display');
    const hidden = inner.querySelector('#amount-input');
    const prog = inner.querySelector('#ci-prog');
    const chip = inner.querySelector('#level-chip');
    const didIt = inner.querySelector('#did-it');
    const fields = _fields(m);
    const stepVal = m.type === 'yesno' ? 1 : (m.target >= 60 ? 5 : 1);

    function updateStepper(v) {
      v = Math.max(0, v);
      hidden.value = v;
      if (display) display.textContent = _fmt(v);
      if (didIt) didIt.checked = v >= 1;
      const pct = m.target > 0 ? Math.min(100, Math.round(v / m.target * 100)) : 0;
      if (prog) prog.style.width = pct + '%';
      if (chip) chip.textContent = _levelWord(v, m);
    }

    inner.querySelector('#decr')?.addEventListener('click', () => updateStepper(parseFloat(hidden.value || 0) - stepVal));
    inner.querySelector('#incr')?.addEventListener('click', () => updateStepper(parseFloat(hidden.value || 0) + stepVal));
    didIt?.addEventListener('change', () => updateStepper(didIt.checked ? 1 : 0));

    function readProof() {
      const proof = {};
      inner.querySelectorAll('[data-proof-field]').forEach(i => { proof[i.dataset.proofField] = i.value.trim(); });
      return proof;
    }
    inner.querySelectorAll('[data-proof-field]').forEach(i => i.addEventListener('input', () => {
      const v = _derivedAmount(m, fields, readProof());
      if (v !== null) updateStepper(v);
    }));

    const timerBtn = inner.querySelector('#timer-btn');
    const timerDisp = inner.querySelector('#timer-display');
    const manualBtn = inner.querySelector('#manual-toggle');
    const stepperEl = inner.querySelector('#stepper-wrap');
    if (timerBtn) {
      tickHandler = snap => {
        if (snap?.milestoneId !== mid) return;
        if (snap.error) {
          toast(snap.error, 'warn');
          timerBtn.textContent = 'Start timer';
          timerDisp.textContent = '0:00';
          return;
        }
        timerDisp.textContent = formatTime(snap.activeSec);
        timerBtn.textContent = 'Stop and save';
      };
      timerOn(tickHandler);
      timerBtn.addEventListener('click', async () => {
        if (timerGet()?.milestoneId === mid) {
          const r = await timerStop();
          if (r) {
            const mins = Math.round(r.activeSec / 60) + (parseFloat(hidden.value || 0) || 0);
            updateStepper(mins);
            timerDisp.textContent = _fmt(mins) + ' min';
            timerBtn.textContent = 'Start another session';
            toast('Session saved.', 'good');
          }
        } else {
          timerStart(mid);
          timerBtn.textContent = 'Stop and save';
        }
      });
      manualBtn?.addEventListener('click', () => {
        const show = stepperEl.style.display === 'none';
        stepperEl.style.display = show ? '' : 'none';
        manualBtn.textContent = show ? 'Use timer' : 'Enter minutes instead';
      });
    }

    inner.querySelector('#ci-submit')?.addEventListener('click', async () => {
      const btn = inner.querySelector('#ci-submit');
      const proof = readProof();
      const isMin = !isTest && inner.querySelector('#use-min')?.checked;
      const amount = isMin ? parseFloat(m.min_target) : (parseFloat(hidden.value || '0') || 0);
      const gap = amount > 0 ? fields.find(f => f.required && !proof[f.key]) : null;
      if (gap) { toast(`Add "${gap.label}" first.`, 'warn'); return; }
      btn.disabled = true;
      const clientId = uuid();
      try {
        const res = await api('checkin', { client_id: clientId, milestone_id: mid, amount, proof });
        closeSheet();
        await _refresh(mid, res, amount);
        const s = getState();
        const allKept = s.milestones.length > 0 && s.milestones.every(x =>
          _done(s.entries.find(e => e.day === s.today && e.item_key === 'm:' + x.id)));
        toast(allKept ? 'All kept today. Well done!' : _levelMsg(res.level, res.proof_quality),
          res.level === 'missed' ? 'warn' : 'good');
        todayView(el);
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

  async function _refresh(mid, res, amount) {
    const fresh = await apiGet('state').catch(() => null);
    if (fresh && !fresh._cached) { setState(fresh); return; }
    const key = 'm:' + mid;
    const kept = entries.filter(e => !(e.day === today && e.item_key === key));
    kept.push({ day: today, item_key: key, level: res.level, score: res.score,
      amount: { value: amount }, logged_at: new Date().toISOString() });
    setState({ ...state, entries: kept });
  }
}

function _attachTiles(el, openSheet) {
  el.querySelectorAll('[data-open-ci]').forEach(t => {
    t.addEventListener('click', () => openSheet(parseInt(t.dataset.openCi)));
  });
}

function _howTo(win) {
  const when = win?.start ? ` between ${_fmt12(win.start)} and ${_fmt12(win.end)}` : '';
  infoSheet(`
    <h2 style="margin-bottom:var(--space-5);">How your day works</h2>
    <ol style="padding-left:var(--space-5);display:flex;flex-direction:column;gap:var(--space-4);line-height:1.5;">
      <li><b>Morning.</b> Promise what you will really do today.</li>
      <li><b>Day.</b> Do it. Timed tasks run on the in-app timer at the time you picked.</li>
      <li><b>Evening.</b> Log each one${when}. Anything not logged counts as missed.</li>
    </ol>`);
}

function _openExcuse(el, excuse, onSaved) {
  const exB = el.querySelector('#ex-backdrop');
  const exS = el.querySelector('#ex-sheet');
  const exI = el.querySelector('#ex-inner');
  const triggers = [['late_night', 'Late night'], ['social_event', 'Social event'], ['stress', 'Stress'],
  ['tiredness', 'Tiredness'], ['weekend', 'Weekend'], ['travel', 'Travel'], ['other', 'Something else']];
  exI.innerHTML = `
    <h3 style="margin-bottom:var(--space-2);">What got in the way?</h3>
    <p style="font-size:var(--size-sm);color:var(--muted);margin-bottom:var(--space-5);">${excuse.milestone_title}, ${_dayName(excuse.day)}. Your mentor uses this to plan around it.</p>
    <div style="display:flex;flex-wrap:wrap;gap:var(--space-2);margin-bottom:var(--space-5);" id="ex-chips">
      ${triggers.map(([k, l]) => `<button data-val="${k}" style="padding:var(--space-2) var(--space-4);min-height:44px;border-radius:var(--radius-pill);
        background:var(--input);border:1.5px solid var(--line);color:var(--muted);
        font-family:var(--font-ui);font-size:var(--size-sm);font-weight:var(--weight-semibold);cursor:pointer;">${l}</button>`).join('')}
    </div>
    <input type="hidden" id="ex-val" value="" />
    <button class="btn btn--primary" id="ex-submit" disabled>Save</button>
  `;
  const close = () => { exS.classList.remove('open'); exB.classList.remove('open'); };
  exS.classList.add('open'); exB.classList.add('open');
  exB.onclick = close;
  exI.querySelectorAll('#ex-chips button').forEach(btn => {
    btn.addEventListener('click', () => {
      exI.querySelectorAll('#ex-chips button').forEach(b => { b.style.background = 'var(--input)'; b.style.borderColor = 'var(--line)'; b.style.color = 'var(--muted)'; });
      btn.style.background = 'var(--tile)'; btn.style.borderColor = 'var(--accent)'; btn.style.color = '#fff';
      exI.querySelector('#ex-val').value = btn.dataset.val;
      exI.querySelector('#ex-submit').disabled = false;
    });
  });
  exI.querySelector('#ex-submit').addEventListener('click', async () => {
    await api('excuse', { day: excuse.day, item_key: excuse.item_key, trigger_key: exI.querySelector('#ex-val').value }).catch(() => { });
    close();
    toast('Thanks. Noted.', 'good');
    onSaved();
  });
}

function _done(entry) { return entry?.level === 'done' || entry?.level === 'did_more'; }

function _header(user, dayNum, demo) {
  const initials = user.name.split(/\s+/).map(w => (w.match(/\p{L}/u) || [''])[0]).join('').toUpperCase().slice(0, 2);
  return `
    <div class="page-header" style="display:flex;justify-content:space-between;align-items:flex-start;">
      <div>
        ${dayNum ? `<div class="page-label">Day ${dayNum} of 21${demo ? ' · Demo' : ''}</div>` : (demo ? `<div class="page-label">Demo</div>` : '')}
        <h1>Today</h1>
        <button id="howto-btn" style="background:none;border:none;padding:0;min-height:44px;color:var(--accent);
          font-family:var(--font-ui);font-size:var(--size-sm);font-weight:var(--weight-semibold);cursor:pointer;">How your day works</button>
      </div>
      <div style="width:44px;height:44px;border-radius:50%;background:var(--soft);border:1px solid var(--line);
                  display:flex;align-items:center;justify-content:center;font-weight:var(--weight-bold);font-size:var(--size-sm);">
        ${initials}
      </div>
    </div>`;
}

function _archHero(kept, total, win) {
  const pct = total > 0 ? kept / total : 0;
  const allKept = total > 0 && kept === total;
  const W = 120, H = 100, r = 50, pad = 10;
  const archD = `M${pad} ${H} L${pad} ${r} A${r} ${r} 0 0 1 ${W - pad} ${r} L${W - pad} ${H}`;
  const fillH = Math.round(pct * H);
  return `
    <div class="card" style="padding:var(--space-4);margin-bottom:var(--space-5);display:flex;align-items:center;gap:var(--space-5);">
      <div style="position:relative;width:${W}px;height:${H}px;flex-shrink:0;">
        <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none">
          <defs>
            <clipPath id="arch-shape-${kept}-${total}"><path d="${archD}"/></clipPath>
          </defs>
          <path d="${archD}" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"
                clip-path="url(#arch-shape-${kept}-${total})"/>
          <rect x="0" y="${H - fillH}" width="${W}" height="${H}" fill="${allKept ? 'var(--good)' : 'var(--btn)'}"
                clip-path="url(#arch-shape-${kept}-${total})"/>
          <path d="${archD}" fill="none" stroke="var(--progress)" stroke-width="2"/>
          <circle cx="${W / 2}" cy="${r}" r="6" fill="#fff"/>
        </svg>
      </div>
      <div>
        <div style="font-size:var(--size-sm);color:var(--muted);margin-bottom:var(--space-1);">${allKept ? 'All kept today' : 'Kept today'}</div>
        <div style="display:flex;align-items:baseline;gap:4px;">
          <span style="font-size:var(--size-2xl);font-weight:var(--weight-bold);">${kept}</span>
          <span style="font-size:var(--size-lg);color:var(--muted);">/${total}</span>
        </div>
        <div style="font-size:var(--size-sm);color:var(--muted);margin-top:2px;">${allKept ? 'Well done.' : _windowLine(win)}</div>
      </div>
    </div>`;
}

function _windowLine(win) {
  if (win?.open) return 'Log by ' + _fmt12(win.end);
  if (_windowOver(win)) return 'Logging closed for today';
  return win?.start ? 'Logging opens ' + _fmt12(win.start) : '';
}

function _excuseRow(ex) {
  return `<button id="excuse-banner-btn" style="display:flex;width:100%;align-items:center;justify-content:space-between;gap:var(--space-3);
            margin-top:var(--space-2);min-height:56px;padding:var(--space-3) var(--space-4);background:none;
            border:1px solid rgba(245,158,11,.3);border-radius:var(--radius-control);color:var(--ink);
            font-family:var(--font-ui);font-size:var(--size-sm);text-align:left;cursor:pointer;">
    <span>Missed ${_dayName(ex.day)}: ${ex.milestone_title}</span>
    <span style="color:var(--warn);font-weight:var(--weight-semibold);white-space:nowrap;">Say why</span>
  </button>`;
}

function _msTile(m, entry, win, predictions) {
  const done = _done(entry);
  const sub = _tileSub(m, entry, win, _plannedTime(m, predictions));
  return `
    <div class="ms-tile${done ? ' done' : ''}" data-ms-id="${m.id}" data-open-ci="${m.id}">
      <div class="avatar-tile">${m.title.charAt(0).toUpperCase()}</div>
      <div style="flex:1;min-width:0;">
        <div style="font-weight:var(--weight-semibold);">${m.title}</div>
        <div style="font-size:var(--size-sm);color:var(--muted);margin-top:2px;">${sub}</div>
      </div>
      <div class="status-circle${done ? ' done' : ''}">${done ? '✓' : ''}</div>
    </div>`;
}

function _tileSub(m, entry, win, pt) {
  const amt = entry?.amount?.value;
  if (_done(entry)) {
    const raw = String(entry.logged_at || '');
    const t = new Date(/[zZ]$|[+-]\d\d:?\d\d$/.test(raw) ? raw : raw.replace(' ', 'T') + 'Z');
    let s = isNaN(t) ? 'Kept' : 'Kept at ' + _fmt12(t.getHours() + ':' + t.getMinutes());
    if (amt && m.type !== 'yesno') s += ' · ' + _fmt(amt) + ' ' + m.unit;
    return s;
  }
  if (entry?.level) {
    const word = entry.level === 'partly' ? 'Partly done' : 'Missed';
    return word + (amt && m.type !== 'yesno' ? ` · ${_fmt(amt)} of ${_fmt(m.target)} ${m.unit}` : '');
  }
  if (m.type === 'time') {
    const slot = _slotState(pt, win);
    if (slot === 'over') return 'Closed for today';
    const goal = m.target > 0 ? _fmt(m.target) + ' min' : 'Timed';
    return slot === 'early' ? `${goal} · starts ${_fmt12(pt)}` : `${goal} · ready now`;
  }
  const goal = m.type === 'yesno' ? '' : `${_fmt(m.target)} ${m.unit} · `;
  if (win?.open) return goal + 'log by ' + _fmt12(win.end);
  if (_windowOver(win)) return goal + 'closed for today';
  return goal + 'log from ' + _fmt12(win?.start);
}

function _nextAction(state, todayEntries) {
  const { milestones = [], window: win = {}, predictions = [] } = state;
  const run = timerGet();
  const running = run && milestones.find(x => x.id === run.milestoneId);
  if (running) return { mid: running.id, label: 'Timer running · ' + running.title };
  for (const m of milestones) {
    if (_done(todayEntries['m:' + m.id])) continue;
    if (m.type === 'time') {
      if (_slotState(_plannedTime(m, predictions), win) !== 'ready') continue;
      const logged = _focusMinsForMilestone(state, m.id) !== null && win.open;
      return { mid: m.id, label: (logged ? 'Log ' : 'Start ') + m.title };
    }
    if (win.open) return { mid: m.id, label: 'Log ' + m.title };
  }
  return null;
}

function _fields(m) {
  return Array.isArray(m.detail_fields) ? m.detail_fields : JSON.parse(m.detail_fields || '[]');
}

function _fieldsHtml(fields) {
  const numeric = ['page_from', 'page_to', 'amount'];
  return fields.map(f => `
    <div style="margin-bottom:var(--space-4);">
      <div style="font-size:var(--size-sm);color:var(--muted);margin-bottom:var(--space-2);">${f.label}${f.required ? '' : ' (optional)'}</div>
      ${f.key === 'entry'
        ? `<textarea class="input" data-proof-field="${f.key}" rows="6" style="resize:vertical;line-height:1.5;padding-top:var(--space-3);"></textarea>`
        : `<input class="input" data-proof-field="${f.key}" type="text"${numeric.includes(f.key) ? ' inputmode="decimal"' : ''} />`}
    </div>`).join('');
}

function _checkinForm(m, existing, isTest, predictions, win) {
  const fields = _fields(m);
  const isTimer = m.type === 'time';
  const isYesNo = m.type === 'yesno';
  const area = m.area.charAt(0).toUpperCase() + m.area.slice(1);
  const pred = predictions?.find(p => p.milestone_id === m.id);
  const predTxt = pred?.prediction ? 'you said ' + pred.prediction + ' this morning' : '';
  const pt = _plannedTime(m, predictions);
  const run = timerGet();
  const running = run?.milestoneId === m.id;
  const focusPre = existing?._focusMins ?? null;
  const curVal = focusPre !== null ? focusPre : (existing?.amount?.value ?? 0);
  const pct = m.target > 0 ? Math.min(100, Math.round(curVal / m.target * 100)) : 0;
  const hasMin = !isTest && m.min_target;
  const timerTxt = running ? formatTime(run.activeSec) : (focusPre ? _fmt(focusPre) + ' min' : '0:00');
  const timerLbl = running ? 'Stop and save' : (focusPre ? 'Start another session' : 'Start timer');

  const amountHtml = isYesNo ? `
      <div class="toggle-row" style="margin-bottom:var(--space-4);">
        <span>I did it today</span>
        <label class="toggle"><input type="checkbox" id="did-it"${curVal >= 1 ? ' checked' : ''}><span class="toggle-track"></span></label>
        <input type="hidden" id="amount-input" value="${curVal}" />
      </div>` : `
      <div id="stepper-wrap"${isTimer ? ' style="display:none;"' : ''}>
        <div class="stepper" style="margin-bottom:var(--space-2);">
          <button class="stepper-btn" id="decr">−</button>
          <div>
            <div class="stepper-val" id="stepper-display">${_fmt(curVal)}</div>
            <div class="stepper-unit">${m.unit} of ${_fmt(m.target)}</div>
          </div>
          <button class="stepper-btn" id="incr">+</button>
          <input type="hidden" id="amount-input" value="${curVal}" />
        </div>
      </div>
      <div style="margin-bottom:var(--space-5);">
        <div style="height:4px;background:var(--track);border-radius:2px;overflow:hidden;margin-bottom:var(--space-2);">
          <div id="ci-prog" style="height:100%;background:var(--progress);border-radius:2px;width:${pct}%;transition:width var(--transition-fast);"></div>
        </div>
        <div id="level-chip" style="text-align:center;min-height:20px;font-size:var(--size-sm);font-weight:var(--weight-semibold);color:var(--accent);">${_levelWord(curVal, m)}</div>
      </div>`;

  return `
    <div>
      <div style="display:flex;align-items:center;gap:var(--space-3);margin-bottom:var(--space-5);">
        <div class="avatar-tile">${m.title.charAt(0).toUpperCase()}</div>
        <div>
          <div style="font-weight:var(--weight-bold);font-size:var(--size-lg);">${m.title}</div>
          <div style="font-size:var(--size-sm);color:var(--muted);">${area}${predTxt ? ' · ' + predTxt : ''}</div>
        </div>
      </div>

      ${isTimer ? `
        <div style="text-align:center;margin-bottom:var(--space-5);">
          <div id="timer-display" style="font-size:var(--size-2xl);font-weight:var(--weight-bold);font-variant-numeric:tabular-nums;">${timerTxt}</div>
          <div style="font-size:var(--size-sm);color:var(--muted);margin-top:2px;">
            of ${_fmt(m.target)} min${pt ? ' · your slot ' + _fmt12(pt) : ''}
          </div>
          <button id="timer-btn" style="margin-top:var(--space-3);min-height:48px;padding:0 var(--space-6);
            background:var(--btn);border:none;border-radius:var(--radius-pill);
            color:#fff;font-family:var(--font-ui);font-size:var(--size-base);font-weight:var(--weight-bold);cursor:pointer;">
            ${timerLbl}
          </button>
          <div style="margin-top:var(--space-2);">
            <button id="manual-toggle" style="background:none;border:none;color:var(--muted);font-family:var(--font-ui);
              font-size:var(--size-sm);cursor:pointer;min-height:44px;">Enter minutes instead</button>
          </div>
        </div>
        ${amountHtml}
        ${_fieldsHtml(fields)}
      ` : `
        ${_fieldsHtml(fields)}
        ${amountHtml}
      `}

      ${hasMin ? `
        <div class="toggle-row" style="margin-bottom:var(--space-4);">
          <span style="font-size:var(--size-sm);color:var(--muted);">I did the short version (${_fmt(m.min_target)} ${m.min_unit})</span>
          <label class="toggle"><input type="checkbox" id="use-min"><span class="toggle-track"></span></label>
        </div>` : ''}

      ${win?.open ? `<button class="btn btn--primary" id="ci-submit">Log it</button>`
        : `<p style="font-size:var(--size-sm);color:var(--muted);text-align:center;min-height:44px;">Your timer sessions are saved. Log them from ${_fmt12(win?.start)}.</p>`}
      <button style="background:none;border:none;color:var(--muted);font-family:var(--font-ui);font-size:var(--size-sm);
              cursor:pointer;width:100%;min-height:44px;margin-top:var(--space-2);" id="ci-cancel">Close</button>
    </div>`;
}

function _derivedAmount(m, fields, p) {
  const k = m.catalog_key;
  if (k === 'reading') {
    const a = parseFloat(p.page_from), b = parseFloat(p.page_to);
    return b > a ? b - a : null;
  }
  if (k === 'journaling') {
    const n = (p.entry || '').split('\n').filter(l => l.trim()).length;
    return n || null;
  }
  if (k === 'save') {
    const v = parseFloat(String(p.amount || '').replace(/[^\d.]/g, ''));
    return v > 0 ? v : null;
  }
  if (k === 'gratitude') {
    const n = ['one', 'two', 'three'].filter(x => (p[x] || '').trim()).length;
    return n || null;
  }
  if (m.type === 'yesno') {
    const req = fields.filter(f => f.required);
    return req.length && req.every(f => p[f.key]) ? 1 : null;
  }
  return null;
}

export function _fmt(v) {
  const n = parseFloat(v);
  if (isNaN(n)) return String(v);
  return n % 1 === 0 ? String(Math.round(n)) : String(n);
}

function _levelWord(v, m) {
  if (!m.target || v === 0) return '';
  const r = v / m.target;
  if (r >= 1.25) return 'More than planned';
  if (r >= 1.0) return 'Done';
  if (r > 0) return 'Partly done';
  return '';
}

function _levelMsg(level, quality) {
  const base = { did_more: 'More than you promised!', done: 'Kept.', partly: 'Logged as partly done.', missed: 'Logged as missed.' }[level] || 'Logged.';
  if (quality === 'vague') return base + ' Add more detail next time.';
  if (quality === 'contradicted') return base + " It doesn't match an earlier log.";
  return base;
}

function _dayName(day) {
  const d = new Date(day + 'T12:00:00');
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'yesterday';
  return 'on ' + d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

function _fmt12(t) {
  if (!t) return '';
  const [h, m] = String(t).split(':');
  const hour = parseInt(h);
  return (hour % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (hour < 12 ? 'AM' : 'PM');
}

function _timeToMin(t) {
  if (!t) return null;
  const parts = String(t).split(':').map(Number);
  return parts[0] * 60 + (parts[1] || 0);
}

function _minToTime(min) {
  const v = Math.max(0, min);
  return Math.floor(v / 60) + ':' + (v % 60);
}

function _nowMin() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

function _plannedTime(m, predictions) {
  const pred = predictions?.find(p => p.milestone_id === m.id);
  return pred?.planned_time || m.planned_time || null;
}

function _slotState(pt, win) {
  if (_windowOver(win)) return 'over';
  const p = _timeToMin(pt);
  return p !== null && _nowMin() < p - 15 ? 'early' : 'ready';
}

function _focusMinsForMilestone(state, mid) {
  const secs = (state.focus_today || {})[mid];
  return secs > 0 ? Math.round(secs / 60) : null;
}

function _windowOver(win) {
  if (!win?.end || win.open) return false;
  const now = _nowMin(), s = _timeToMin(win.start), e = _timeToMin(win.end);
  return e >= s && now > e;
}

export { renderTabBar as _renderTabBar, attachTabNav as _attachTabNav };
