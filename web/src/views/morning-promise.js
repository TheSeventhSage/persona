import { api } from '../api.js';
import { navigate, toast, getState } from '../main.js';

export default async function morningPromiseView(el) {
  const state = getState();
  if (!state?.user) { navigate('today'); return; }

  const { user, milestones = [], phase, today, window: win } = state;
  const isTest = phase?.type === 'test';
  const dayNum = isTest && phase?.start_date
    ? Math.floor((new Date(today) - new Date(phase.start_date)) / 86400000) + 1 : null;

  /* prediction state keyed by milestone id */
  const preds = {};
  milestones.forEach(m => { preds[m.id] = 'yes'; });

  function render() {
    el.innerHTML = `
      <div class="screen screen--bare" style="padding:var(--space-5) var(--space-5) calc(var(--space-10) + var(--safe-bottom));">
        <div style="padding:var(--space-4) 0 var(--space-5);">
          ${dayNum ? `<div style="font-size:var(--size-sm);font-weight:var(--weight-semibold);color:var(--accent);margin-bottom:var(--space-2);">Day ${dayNum} of 21</div>` : ''}
          <h1>Good morning, ${user.name.split(' ')[0]}.</h1>
          <p class="text-muted" style="font-size:var(--size-sm);margin-top:var(--space-2);line-height:1.5;">
            Say what you will really do today. Your word is the record.
          </p>
        </div>

        <div style="background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-card);overflow:hidden;margin-bottom:var(--space-5);">
          ${milestones.map((m, i) => _renderMilestoneRow(m, i, milestones.length, preds)).join('')}
        </div>

        ${win?.start ? `<p class="text-muted" style="font-size:var(--size-sm);margin-bottom:var(--space-6);">
          Check-in opens at ${_fmt12(win.start)} and closes at ${_fmt12(win.end)}.
        </p>` : ''}

        <div class="action-bar" style="position:static;padding:0;background:none;">
          <button class="btn btn--primary" id="promise-btn">Make my promise</button>
        </div>
      </div>
    `;

    /* attach promise-btn selector handlers */
    el.querySelectorAll('[data-promise-mid]').forEach(row => {
      const mid = parseInt(row.dataset.promiseMid);
      row.querySelectorAll('.promise-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          preds[mid] = btn.dataset.val;
          /* re-render just the button row */
          const target = el.querySelector(`[data-promise-mid="${mid}"] .promise-row`);
          if (target) target.outerHTML = _promiseRowHTML(mid, preds[mid]);
          _reattachRow(el, mid);
        });
      });
    });

    el.querySelector('#promise-btn').addEventListener('click', submit);
  }

  function _reattachRow(el, mid) {
    el.querySelectorAll(`[data-promise-mid="${mid}"] .promise-btn`).forEach(btn => {
      btn.addEventListener('click', () => {
        preds[mid] = btn.dataset.val;
        const target = el.querySelector(`[data-promise-mid="${mid}"] .promise-row`);
        if (target) target.outerHTML = _promiseRowHTML(mid, preds[mid]);
        _reattachRow(el, mid);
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
        prediction:   preds[m.id] || 'maybe',
        planned_time: null,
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

function _renderMilestoneRow(m, i, total, preds) {
  const letter = m.title.charAt(0).toUpperCase();
  const sub    = m.area.charAt(0).toUpperCase() + m.area.slice(1) +
    (m.type === 'time' ? ' · timed' : '') +
    (m.proof_type ? '' : '');
  const isLast = i === total - 1;
  return `
    <div data-promise-mid="${m.id}" style="padding:var(--space-4);${isLast ? '' : 'border-bottom:1px solid var(--line);'}">
      <div style="display:flex;align-items:center;gap:var(--space-3);margin-bottom:var(--space-3);">
        <div class="avatar-tile">${letter}</div>
        <div>
          <div style="font-weight:var(--weight-semibold);">${m.title}</div>
          <div style="font-size:var(--size-xs);color:var(--muted);">${sub}</div>
        </div>
      </div>
      ${_promiseRowHTML(m.id, preds[m.id])}
    </div>
  `;
}

function _promiseRowHTML(mid, active) {
  const opts = [['yes','Yes'],['maybe','Maybe'],['no','No']];
  return `<div class="promise-row" data-promise-mid="${mid}">
    ${opts.map(([v, l]) => `<button class="promise-btn${active === v ? ' active' : ''}" data-val="${v}">${l}</button>`).join('')}
  </div>`;
}

function _fmt12(t) {
  if (!t) return '';
  const [h, m] = t.split(':');
  const hour = parseInt(h);
  return (hour % 12 || 12) + ':' + m + ' ' + (hour < 12 ? 'AM' : 'PM');
}
