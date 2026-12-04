import { api } from '../api.js';
import { navigate, toast, getState } from '../main.js';

export default async function morningPromiseView(el) {
  const state = getState();
  if (!state?.user) { navigate('today'); return; }

  const { user, milestones = [], phase, today, window: win } = state;
  const isTest = phase?.type === 'test';
  const dayNum = isTest && phase?.start_date
    ? Math.floor((new Date(today) - new Date(phase.start_date)) / 86400000) + 1 : null;

  const preds = {};
  /* planned times editable per session, seeded from milestone */
  const times = {};
  milestones.forEach(m => {
    preds[m.id] = 'yes';
    if (m.type === 'time' && m.planned_time) {
      /* strip seconds if present */
      times[m.id] = String(m.planned_time).slice(0, 5);
    }
  });

  function render() {
    el.innerHTML = `
      <div class="screen screen--bare" style="padding:var(--space-5) var(--space-5) calc(var(--space-10) + var(--safe-bottom));">
        <div style="padding:var(--space-4) 0 var(--space-5);">
          ${dayNum ? `<div style="font-size:var(--size-sm);font-weight:var(--weight-semibold);color:var(--accent);margin-bottom:var(--space-2);">Day ${dayNum} of 21</div>` : ''}
          <h1>Good morning, ${user.name.split(' ')[0]}.</h1>
          <p class="text-muted" style="font-size:var(--size-sm);margin-top:var(--space-2);line-height:1.5;">
            Promise only what you will really do today.
          </p>
        </div>

        <div style="background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-card);overflow:hidden;margin-bottom:var(--space-5);">
          ${milestones.map((m, i) => _milestoneRow(m, i, milestones.length, preds, times)).join('')}
        </div>

        ${win?.start ? `<p class="text-muted" style="font-size:var(--size-sm);margin-bottom:var(--space-6);">
          You log it tonight, ${_fmt12(win.start)} to ${_fmt12(win.end)}.
        </p>` : ''}

        <div class="action-bar" style="position:static;padding:0;background:none;">
          <button class="btn btn--primary" id="promise-btn">Make my promise</button>
        </div>
      </div>
    `;

    el.querySelectorAll('[data-promise-mid]').forEach(row => {
      const mid = parseInt(row.dataset.promiseMid);
      row.querySelectorAll('.promise-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          preds[mid] = btn.dataset.val;
          const target = el.querySelector(`[data-promise-mid="${mid}"] .promise-row`);
          if (target) target.outerHTML = _promiseRowHTML(mid, preds[mid]);
          _reattach(el, mid, preds, times);
        });
      });
      /* time input change for timed milestones */
      row.querySelector('.timed-input')?.addEventListener('change', e => {
        times[mid] = e.target.value;
      });
    });

    el.querySelector('#promise-btn').addEventListener('click', submit);
  }

  function _reattach(el, mid, preds, times) {
    el.querySelectorAll(`[data-promise-mid="${mid}"] .promise-btn`).forEach(btn => {
      btn.addEventListener('click', () => {
        preds[mid] = btn.dataset.val;
        const target = el.querySelector(`[data-promise-mid="${mid}"] .promise-row`);
        if (target) target.outerHTML = _promiseRowHTML(mid, preds[mid]);
        _reattach(el, mid, preds, times);
      });
    });
  }

  async function submit() {
    const btn = el.querySelector('#promise-btn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner" style="width:18px;height:18px;border-width:2px;"></span>';
    try {
      const predictions = milestones.map(m => ({
        milestone_id: m.id,
        prediction: preds[m.id] || 'maybe',
        /* always send planned_time for timed milestones */
        planned_time: m.type === 'time' ? (times[m.id] || null) : null,
      }));
      await api('intention', { predictions });
      navigate('today');
    } catch (ex) {
      toast(ex.message, 'bad');
      btn.disabled = false;
      btn.textContent = 'Make my promise';
    }
  }

  render();
}

function _milestoneRow(m, i, total, preds, times) {
  const letter = m.title.charAt(0).toUpperCase();
  const area = m.area.charAt(0).toUpperCase() + m.area.slice(1);
  const isTimed = m.type === 'time';
  const sub = area + (isTimed ? ' · timed' : '');
  const isLast = i === total - 1;
  const timeVal = times[m.id] || (m.planned_time ? String(m.planned_time).slice(0, 5) : '');
  return `
    <div data-promise-mid="${m.id}" style="padding:var(--space-4);${isLast ? '' : 'border-bottom:1px solid var(--line);'}">
      <div style="display:flex;align-items:center;gap:var(--space-3);margin-bottom:var(--space-3);">
        <div class="avatar-tile">${letter}</div>
        <div style="flex:1;">
          <div style="font-weight:var(--weight-semibold);">${m.title}</div>
          <div style="font-size:var(--size-xs);color:var(--muted);">${sub}</div>
        </div>
        ${isTimed ? `<input type="time" class="timed-input" value="${timeVal}"
          style="min-height:44px;padding:0 var(--space-3);background:var(--input);border:1px solid var(--line);
                 border-radius:var(--radius-control);color:var(--ink);font-family:var(--font-ui);font-size:var(--size-sm);" />` : ''}
      </div>
      ${_promiseRowHTML(m.id, preds[m.id])}
    </div>
  `;
}

function _promiseRowHTML(mid, active) {
  const opts = [['yes', 'Yes'], ['maybe', 'Maybe'], ['no', 'No']];
  return `<div class="promise-row" data-promise-mid="${mid}">
    ${opts.map(([v, l]) => `<button class="promise-btn${active === v ? ' active' : ''}" data-val="${v}">${l}</button>`).join('')}
  </div>`;
}

function _fmt12(t) {
  if (!t) return '';
  const [h, m] = String(t).split(':');
  const hour = parseInt(h);
  return (hour % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (hour < 12 ? 'AM' : 'PM');
}
