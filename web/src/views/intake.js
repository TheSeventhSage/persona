import { api } from '../api.js';
import { navigate, toast } from '../main.js';

const AREAS = [
  { key: 'mind', label: 'Mind' },
  { key: 'skill', label: 'Skill and Career' },
  { key: 'body', label: 'Body' },
  { key: 'discipline', label: 'Discipline' },
  { key: 'money', label: 'Money' },
  { key: 'character', label: 'Character and People' },
];

const MILESTONES = {
  mind: [
    { key: 'reading', label: 'Read every day', unit: 'pages', default: 20, type: 'quantity', proof: 'Pages read and one action point', min: 5 },
    { key: 'journaling', label: 'Write in my journal', unit: 'lines', default: 10, type: 'linecount', proof: 'Journal entry text', min: 3 },
  ],
  skill: [
    { key: 'deep_work', label: 'Deep work session', unit: 'minutes', default: 90, type: 'time', proof: 'Focus timer session', min: 30 },
    { key: 'coding', label: 'Code or build', unit: 'minutes', default: 60, type: 'time', proof: 'What you built', min: 20 },
  ],
  body: [
    { key: 'exercise', label: 'Exercise', unit: 'minutes', default: 30, type: 'time', proof: 'Activity and duration', min: 10 },
    { key: 'no_junk_food', label: 'No junk food', unit: 'day', default: 1, type: 'yesno', proof: 'What you ate instead', min: 1 },
  ],
  discipline: [
    { key: 'early_wake', label: 'Wake up on time', unit: 'day', default: 1, type: 'yesno', proof: 'Wake time', min: 1 },
    { key: 'no_social_media', label: 'No mindless social media', unit: 'minutes', default: 0, type: 'time', proof: 'What you did instead', min: 0 },
  ],
  money: [
    { key: 'budget_track', label: 'Track my spending', unit: 'day', default: 1, type: 'yesno', proof: 'Total spent today', min: 1 },
    { key: 'save', label: 'Set aside savings', unit: 'NGN', default: 500, type: 'quantity', proof: 'Amount and destination', min: 100 },
  ],
  character: [
    { key: 'kind_act', label: 'One act of kindness', unit: 'day', default: 1, type: 'yesno', proof: 'Who and what', min: 1 },
    { key: 'gratitude', label: 'Three things I am grateful for', unit: 'things', default: 3, type: 'quantity', proof: 'Three specific things', min: 1 },
  ],
};

const TRIGGERS = [
  { key: 'late_night', label: 'Late nights' }, { key: 'social_event', label: 'Social events' },
  { key: 'stress', label: 'High stress' }, { key: 'tiredness', label: 'Feeling tired' },
  { key: 'weekend', label: 'Weekends' }, { key: 'monday', label: 'Mondays' },
  { key: 'bad_news', label: 'Bad news' }, { key: 'travel', label: 'Travelling' },
];

export default function intakeView(el) {
  let step = 0;
  const data = {
    areas: [], claims: {}, triggers: [], if_then_plans: [], milestones: [],
    life_facts: { free_hours: 10, work_status: 'employed', dependants: 0, best_time: 'evening' },
    window_start: null, window_end: null,
    /* keyed by milestone title so custom milestones work */
    planned_times: {},
  };

  /* fixed base steps before timed screens are known */
  const BASE = [renderAreas, renderLifeFacts, renderTriggers, renderIfThen,
    renderMilestones, renderWindow];
  /* assume 3 timed screens */
  let TOTAL = BASE.length + 4;
  let STEPS = [...BASE, renderSummary];

  /* rebuild steps after milestones chosen; freeze TOTAL */
  function afterMilestones() {
    const timedMs = data.milestones.filter(m => m.type === 'time');
    STEPS = [...BASE, ...timedMs.map(m => c => renderTimedTime(c, m)), renderSummary];
    TOTAL = STEPS.length;
  }

  function render() {
    el.innerHTML = `
      <div class="screen screen--bare">
        <div style="display:flex;align-items:center;gap:var(--space-3);padding:var(--space-5) 0 var(--space-4);">
          <button class="btn btn--icon" id="back-btn" ${step === 0 ? 'disabled style="opacity:.3;"' : ''}>
            <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="2">
              <path d="M19 12H5M12 5l-7 7 7 7" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
          <div class="progress-bar" style="flex:1;margin:0;">
            <div class="progress-bar__fill" style="width:${((step + 1) / TOTAL * 100).toFixed(0)}%"></div>
          </div>
          <span style="font-size:var(--size-xs);color:var(--muted);min-width:36px;text-align:right;">${step + 1} of ${TOTAL}</span>
        </div>
        <div id="step-content" style="flex:1;display:flex;flex-direction:column;"></div>
      </div>
    `;
    el.querySelector('#back-btn').addEventListener('click', () => { if (step > 0) { step--; render(); } });
    STEPS[step](el.querySelector('#step-content'));
  }

  function next() { step++; if (step >= STEPS.length) submit(); else render(); }

  /* Step 1 */
  function renderAreas(c) {
    c.innerHTML = `
      <h1 style="margin-bottom:var(--space-3);">Which two areas will you grow first?</h1>
      <p class="text-muted" style="font-size:var(--size-sm);margin-bottom:var(--space-6);">
        Pick two. Everything else waits until these are steady.
      </p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--space-3);margin-bottom:var(--space-5);" id="area-grid"></div>
      <p id="area-count" style="font-size:var(--size-sm);color:var(--muted);margin-bottom:var(--space-5);">
        ${data.areas.length} of 2 chosen
      </p>
      <p id="area-err" class="field-error" style="display:none;">Choose exactly two areas.</p>
      <div class="action-bar" style="position:static;background:none;padding:0;">
        <button class="btn btn--primary" id="next-btn">Continue</button>
      </div>
    `;
    const grid = c.querySelector('#area-grid');
    AREAS.forEach(a => {
      const sel = data.areas.includes(a.key);
      const tile = document.createElement('button');
      tile.className = 'area-tile' + (sel ? ' selected' : '');
      tile.dataset.key = a.key;
      tile.innerHTML = `
        <div class="area-tile__check">${sel ? '✓' : ''}</div>
        <span style="font-weight:var(--weight-semibold);font-size:var(--size-base);color:var(--ink);margin-top:auto;text-align:left;">${a.label}</span>
      `;
      tile.addEventListener('click', () => {
        const k = tile.dataset.key;
        if (data.areas.includes(k)) data.areas = data.areas.filter(x => x !== k);
        else if (data.areas.length < 2) data.areas.push(k);
        render();
      });
      grid.appendChild(tile);
    });
    c.querySelector('#next-btn').addEventListener('click', () => {
      if (data.areas.length !== 2) { c.querySelector('#area-err').style.display = 'block'; return; }
      next();
    });
  }

  /* Step 2 */
  function renderLifeFacts(c) {
    c.innerHTML = `
      <h1 style="margin-bottom:var(--space-3);">Tell me about your week.</h1>
      <p class="text-muted" style="font-size:var(--size-sm);margin-bottom:var(--space-6);">
        I use this to suggest a realistic plan.
      </p>
      <div class="field">
        <label class="field-label">Free hours per week (not work, not sleep)</label>
        <input class="input" id="free-hours" type="number" min="1" max="80" value="${data.life_facts.free_hours}" />
      </div>
      <div class="field">
        <label class="field-label">Work status</label>
        <select class="input" id="work-status">
          <option value="employed"   ${data.life_facts.work_status === 'employed' ? 'selected' : ''}>Employed full-time</option>
          <option value="part_time"  ${data.life_facts.work_status === 'part_time' ? 'selected' : ''}>Part-time or flexible</option>
          <option value="student"    ${data.life_facts.work_status === 'student' ? 'selected' : ''}>Student</option>
          <option value="freelance"  ${data.life_facts.work_status === 'freelance' ? 'selected' : ''}>Freelance</option>
          <option value="unemployed" ${data.life_facts.work_status === 'unemployed' ? 'selected' : ''}>Not working</option>
        </select>
      </div>
      <div class="field">
        <label class="field-label">Dependants</label>
        <input class="input" id="dependants" type="number" min="0" max="20" value="${data.life_facts.dependants}" />
      </div>
      <div class="field">
        <label class="field-label">Best time of day</label>
        <select class="input" id="best-time">
          <option value="morning"   ${data.life_facts.best_time === 'morning' ? 'selected' : ''}>Morning</option>
          <option value="afternoon" ${data.life_facts.best_time === 'afternoon' ? 'selected' : ''}>Afternoon</option>
          <option value="evening"   ${data.life_facts.best_time === 'evening' ? 'selected' : ''}>Evening</option>
          <option value="night"     ${data.life_facts.best_time === 'night' ? 'selected' : ''}>Late night</option>
        </select>
      </div>
      <div class="action-bar" style="position:static;background:none;padding:0;">
        <button class="btn btn--primary" id="next-btn">Continue</button>
      </div>
    `;
    c.querySelector('#next-btn').addEventListener('click', () => {
      data.life_facts = {
        free_hours: parseInt(c.querySelector('#free-hours').value) || 10,
        work_status: c.querySelector('#work-status').value,
        dependants: parseInt(c.querySelector('#dependants').value) || 0,
        best_time: c.querySelector('#best-time').value,
      };
      next();
    });
  }

  /* Step 3 */
  function renderTriggers(c) {
    c.innerHTML = `
      <h1 style="margin-bottom:var(--space-3);">What breaks your routine?</h1>
      <p class="text-muted" style="font-size:var(--size-sm);margin-bottom:var(--space-6);">Select all that apply, or skip.</p>
      <div style="display:flex;flex-wrap:wrap;gap:var(--space-2);margin-bottom:var(--space-6);" id="trigger-chips"></div>
      <div class="action-bar" style="position:static;background:none;padding:0;">
        <button class="btn btn--primary" id="next-btn">Continue</button>
      </div>
    `;
    const chips = c.querySelector('#trigger-chips');
    TRIGGERS.forEach(t => {
      const chip = document.createElement('button');
      const sel = data.triggers.includes(t.key);
      chip.style.cssText = `
        padding:var(--space-2) var(--space-4);min-height:44px;border-radius:var(--radius-pill);
        background:${sel ? 'var(--tile)' : 'var(--input)'};
        border:1.5px solid ${sel ? 'var(--accent)' : 'var(--line)'};
        color:${sel ? '#fff' : 'var(--muted)'};
        font-family:var(--font-ui);font-size:var(--size-sm);font-weight:var(--weight-semibold);cursor:pointer;
        transition:all var(--transition-fast);
      `;
      chip.textContent = t.label;
      chip.addEventListener('click', () => {
        if (data.triggers.includes(t.key)) data.triggers = data.triggers.filter(x => x !== t.key);
        else data.triggers.push(t.key);
        chip.style.background = data.triggers.includes(t.key) ? 'var(--tile)' : 'var(--input)';
        chip.style.borderColor = data.triggers.includes(t.key) ? 'var(--accent)' : 'var(--line)';
        chip.style.color = data.triggers.includes(t.key) ? '#fff' : 'var(--muted)';
      });
      chips.appendChild(chip);
    });
    c.querySelector('#next-btn').addEventListener('click', next);
  }

  /* Step 4 */
  function renderIfThen(c) {
    const remaining = data.triggers.filter(t => !data.if_then_plans.find(p => p.trigger === t));
    if (!remaining.length) { next(); return; }
    const trigger = remaining[0];
    const tLabel = TRIGGERS.find(t => t.key === trigger)?.label || trigger;
    c.innerHTML = `
      <h1 style="margin-bottom:var(--space-3);">Plan for "${tLabel}"</h1>
      <p class="text-muted" style="font-size:var(--size-sm);margin-bottom:var(--space-6);">
        When this happens, what will you do to protect your habit?
      </p>
      <div class="field">
        <label class="field-label">When ${tLabel.toLowerCase()} happens, I will...</label>
        <textarea class="input" id="plan" placeholder="e.g. do just 10 minutes in the morning instead" rows="3"></textarea>
      </div>
      <div class="action-bar" style="position:static;background:none;padding:0;">
        <button class="btn btn--primary" id="next-btn">Continue</button>
        <button class="btn btn--ghost" id="skip-btn" style="margin-top:var(--space-2);">Skip this one</button>
      </div>
    `;
    const save = plan => {
      data.if_then_plans.push({ trigger, plan: plan || '' });
      renderIfThen(c);
    };
    c.querySelector('#next-btn').addEventListener('click', () => save(c.querySelector('#plan').value.trim()));
    c.querySelector('#skip-btn').addEventListener('click', () => save(''));
  }

  /* Step 5 */
  function renderMilestones(c) {
    const available = data.areas.flatMap(a => (MILESTONES[a] || []).map(m => ({ ...m, area: a })));
    c.innerHTML = `
      <h1 style="margin-bottom:var(--space-3);">Choose 2 or 3 daily milestones.</h1>
      <p class="text-muted" style="font-size:var(--size-sm);margin-bottom:var(--space-6);">
        At least one per area. These lock for 21 days.
      </p>
      <div id="ms-list" style="margin-bottom:var(--space-5);"></div>
      <p id="ms-err" class="field-error" style="display:none;"></p>
      <div class="action-bar" style="position:static;background:none;padding:0;">
        <button class="btn btn--primary" id="next-btn">Continue</button>
      </div>
    `;
    const list = c.querySelector('#ms-list');
    available.forEach(m => {
      const existing = data.milestones.find(x => x.catalog_key === m.key);
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:flex-start;gap:var(--space-3);padding:var(--space-3) 0;border-bottom:1px solid var(--line);';
      row.innerHTML = `
        <input type="checkbox" id="ms-${m.key}" style="margin-top:5px;width:20px;height:20px;accent-color:var(--accent);flex-shrink:0;cursor:pointer;" ${existing ? 'checked' : ''} />
        <label for="ms-${m.key}" style="flex:1;cursor:pointer;">
          <div style="font-weight:var(--weight-semibold);color:var(--ink);">${m.label}</div>
          <div style="font-size:var(--size-xs);color:var(--muted);margin-top:2px;">Proof: ${m.proof}</div>
          <div class="target-row" style="${existing ? '' : 'display:none;'}margin-top:var(--space-2);display:flex;align-items:center;gap:var(--space-2);">
            <input type="number" class="target-input" data-key="${m.key}"
              value="${existing?.target ?? m.default}"
              style="width:72px;padding:var(--space-1) var(--space-2);background:var(--input);border:1px solid var(--line);border-radius:var(--radius-control);color:var(--ink);font-family:var(--font-ui);font-size:var(--size-sm);" />
            <span style="font-size:var(--size-xs);color:var(--muted);">${m.unit}</span>
          </div>
        </label>
      `;
      const cb = row.querySelector('input[type=checkbox]');
      const targetRow = row.querySelector('.target-row');
      if (existing) targetRow.style.display = 'flex';
      cb.addEventListener('change', () => { targetRow.style.display = cb.checked ? 'flex' : 'none'; });
      list.appendChild(row);
    });
    c.querySelector('#next-btn').addEventListener('click', () => {
      const sel = [];
      available.forEach(m => {
        const cb = c.querySelector(`#ms-${m.key}`);
        if (cb?.checked) {
          const target = parseFloat(c.querySelector(`input.target-input[data-key="${m.key}"]`)?.value || m.default);
          sel.push({
            catalog_key: m.key, title: m.label, area: m.area, type: m.type,
            target, unit: m.unit, proof_type: m.proof, min_target: m.min, min_unit: m.unit
          });
        }
      });
      const err = c.querySelector('#ms-err');
      if (sel.length < 2 || sel.length > 3) { err.textContent = 'Choose 2 or 3 milestones.'; err.style.display = 'block'; return; }
      if (!data.areas.every(a => sel.some(s => s.area === a))) { err.textContent = 'At least one milestone per area.'; err.style.display = 'block'; return; }
      data.milestones = sel;
      /* freeze total and inject timed screens */
      afterMilestones();
      err.style.display = 'none';
      next();
    });
  }

  /* Step 6 (now before timed screens): window */
  function renderWindow(c) {
    const def = { morning: ['07:00', '10:00'], afternoon: ['15:00', '18:00'], evening: ['20:00', '23:00'], night: ['21:00', '00:00'] };
    const [ds, de] = def[data.life_facts.best_time] || ['20:00', '23:00'];
    c.innerHTML = `
      <h1 style="margin-bottom:var(--space-3);">Set your check-in window.</h1>
      <p class="text-muted" style="font-size:var(--size-sm);margin-bottom:var(--space-6);">
        A 3-hour block each day. Locks for the test.
      </p>
      <div class="field">
        <label class="field-label">Opens at</label>
        <input class="input" type="time" id="win-start" value="${data.window_start || ds}" />
      </div>
      <div class="field">
        <label class="field-label">Closes at</label>
        <input class="input" type="time" id="win-end" value="${data.window_end || de}" />
      </div>
      <p id="win-err" class="field-error" style="display:none;"></p>
      <div class="action-bar" style="position:static;background:none;padding:0;">
        <button class="btn btn--primary" id="next-btn">Set window</button>
      </div>
    `;
    c.querySelector('#next-btn').addEventListener('click', () => {
      const ws = c.querySelector('#win-start').value;
      const we = c.querySelector('#win-end').value; jj
      if (!ws || !we) { c.querySelector('#win-err').textContent = 'Set both times.'; c.querySelector('#win-err').style.display = 'block'; return; }
      data.window_start = ws; data.window_end = we;
      next();
    });
  }

  /* Step 6+n: one screen per timed milestone */
  function renderTimedTime(c, m) {
    /* use m.title and m.target (fields that exist on chosen milestones) */
    const defaults = { morning: '07:00', afternoon: '15:00', evening: '20:00', night: '21:00' };
    /* key by title so custom milestones work */
    const defTime = data.planned_times[m.title] || defaults[data.life_facts.best_time] || '20:00';
    c.innerHTML = `
      <h1 style="margin-bottom:var(--space-3);">When will you do<br>${m.title}?</h1>
      <p class="text-muted" style="font-size:var(--size-sm);margin-bottom:var(--space-6);">
        ${m.target} ${m.unit}. Pick a time that fits your day.
      </p>
      <div class="field">
        <label class="field-label">Start time</label>
        <input class="input" type="time" id="timed-time" value="${defTime}" />
      </div>
      <p id="timed-err" class="field-error" style="display:none;"></p>
      <div class="action-bar" style="position:static;background:none;padding:0;">
        <button class="btn btn--primary" id="next-btn">Continue</button>
      </div>
    `;
    c.querySelector('#next-btn').addEventListener('click', () => {
      const val = c.querySelector('#timed-time').value;
      const err = c.querySelector('#timed-err');
      if (!val) { err.textContent = 'Set a start time.'; err.style.display = 'block'; return; }
      /* window_end is now known (window step runs before timed screens) */
      const we = data.window_end;
      if (we) {
        const [sh, sm] = val.split(':').map(Number);
        const [wsh, wsm] = (data.window_start || '00:00').split(':').map(Number);
        const [eh, em] = we.split(':').map(Number);
        const startMin = sh * 60 + sm;
        let endMin = eh * 60 + em;
        const winStartMin = wsh * 60 + wsm;
        /* midnight wrap only when window itself crosses midnight */
        if (endMin < winStartMin) endMin += 1440;
        if (startMin + m.target > endMin) {
          err.textContent = `${m.title} finishes after your window closes. Choose an earlier time.`;
          err.style.display = 'block';
          return;
        }
      }
      /* key by title */
      data.planned_times[m.title] = val;
      err.style.display = 'none';
      next();
    });
  }

  /* Last step: summary */
  function renderSummary(c) {
    const aLabels = data.areas.map(a => AREAS.find(x => x.key === a)?.label).join(' + ');
    c.innerHTML = `
      <h1 style="margin-bottom:var(--space-3);">Ready.</h1>
      <p class="text-muted" style="font-size:var(--size-sm);margin-bottom:var(--space-6);">
        Your 21-day test starts now.
      </p>
      <div style="background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-card);padding:var(--space-5);margin-bottom:var(--space-5);">
        <div class="row"><div class="row-body"><div class="row-title">Areas</div><div class="row-sub">${aLabels}</div></div></div>
        <div class="row"><div class="row-body"><div class="row-title">Milestones</div><div class="row-sub">${data.milestones.map(m => {
      /* lookup by title */
      const pt = data.planned_times[m.title];
      return m.title + ', ' + m.target + ' ' + m.unit + (pt ? ' at ' + _fmt12(pt) : '');
    }).join(' / ')}</div></div></div>
        <div class="row" style="border:none;"><div class="row-body"><div class="row-title">Window</div><div class="row-sub">${data.window_start} to ${data.window_end}</div></div></div>
      </div>
      <p class="text-muted" style="font-size:var(--size-xs);line-height:1.6;margin-bottom:var(--space-6);">
        These settings lock for 21 days. No changes during the test.
      </p>
      <p id="sub-err" class="field-error" style="display:none;"></p>
      <div class="action-bar" style="position:static;background:none;padding:0;">
        <button class="btn btn--primary" id="submit-btn">Start the 21-day test</button>
      </div>
    `;
    c.querySelector('#submit-btn').addEventListener('click', submit);
  }

  async function submit() {
    const btn = el.querySelector('#submit-btn');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner" style="width:18px;height:18px;border-width:2px;"></span>'; }
    try {
      await api('intake', {
        areas: data.areas, claims: data.claims, triggers: data.triggers,
        if_then_plans: data.if_then_plans.filter(p => p.plan),
        /* carry planned_time keyed by title */
        milestones: data.milestones.map(m => ({
          ...m, planned_time: data.planned_times[m.title] || null,
        })),
        life_facts: data.life_facts,
        window_start: data.window_start,
        window_end: data.window_end,
      });
      navigate('today');
    } catch (ex) {
      toast(ex.message, 'bad');
      if (btn) { btn.disabled = false; btn.textContent = 'Start the 21-day test'; }
    }
  }

  render();
}

function _fmt12(t) {
  if (!t) return '';
  const [h, m] = String(t).split(':');
  const hour = parseInt(h);
  return (hour % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (hour < 12 ? 'AM' : 'PM');
}
