import { apiGet } from '../api.js';
import { navigate, getState, setState } from '../main.js';
import { renderTabBar, attachTabNav } from '../components/tabbar.js';

export default async function progressView(el) {
  let state = getState();
  if (!state?.user) {
    state = await apiGet('state').catch(() => null);
    if (!state) { navigate('welcome'); return; }
    setState(state);
  }

  const { days = [], milestones = [], phase_stats, entries = [] } = state;
  const last21 = days.slice(-21);

  el.innerHTML = `
    <div class="screen">
      <div class="page-header">
        <h1 class="page-title">Progress</h1>
        <p class="page-sub">Your record, day by day.</p>
      </div>

      ${_renderConsistency(phase_stats)}
      ${_renderCalendar(last21)}
      ${_renderTrustBar(phase_stats)}
      ${_renderMilestoneBreakdown(milestones, phase_stats)}
    </div>
    ${renderTabBar('path')}
  `;

  attachTabNav(el);

  // Day detail on tap
  el.querySelectorAll('[data-day]').forEach(cell => {
    cell.addEventListener('click', () => {
      const day = cell.dataset.day;
      _openDayDetail(el, day, days, entries, milestones);
    });
  });
}

function _renderConsistency(stats) {
  if (!stats) return '';
  const avg = stats.days_closed > 0 ? (stats.score_avg * 100).toFixed(0) : '--';
  const cal = stats.calibration !== null && stats.calibration !== undefined
    ? (stats.calibration * 100).toFixed(0) + '%' : '--';

  return `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--space-3);margin-bottom:var(--space-5);">
      <div class="card--soft" style="padding:var(--space-4);border-radius:var(--radius-card);">
        <div style="font-size:var(--size-xl);font-weight:var(--weight-bold);color:var(--accent);">${avg}%</div>
        <div class="text-sm text-muted">Avg score</div>
      </div>
      <div class="card--soft" style="padding:var(--space-4);border-radius:var(--radius-card);">
        <div style="font-size:var(--size-xl);font-weight:var(--weight-bold);color:var(--ink);">${cal}</div>
        <div class="text-sm text-muted">Calibration</div>
      </div>
    </div>
  `;
}

function _renderCalendar(days) {
  if (!days.length) return '<p class="text-muted text-sm mb-6">No days logged yet.</p>';

  const cells = days.map(d => {
    const pct = Math.round((d.score || 0) * 100);
    const color = d.verdict === 'exceeded' ? 'var(--accent)'
      : d.verdict === 'complete' ? 'var(--good)'
        : d.verdict === 'partial' ? 'var(--warn)'
          : d.verdict === 'weak' ? 'var(--warn)'
            : 'var(--bad)';
    const dateLabel = new Date(d.day + 'T12:00:00').toLocaleDateString('en-NG', { month: 'short', day: 'numeric' });
    return `<div data-day="${d.day}" style="cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:3px;" title="${dateLabel}: ${pct}%">
      <div style="width:28px;height:28px;border-radius:6px;background:${color};opacity:${0.3 + pct / 143};"></div>
      <span style="font-size:9px;color:var(--muted);">${new Date(d.day + 'T12:00:00').getDate()}</span>
    </div>`;
  }).join('');

  return `
    <div style="margin-bottom:var(--space-5);">
      <h3 style="margin-bottom:var(--space-3);">Last 21 days</h3>
      <div style="display:flex;flex-wrap:wrap;gap:var(--space-2);">${cells}</div>
      <div style="display:flex;gap:var(--space-3);margin-top:var(--space-3);">
        ${[['Exceeded', 'var(--accent)'], ['Complete', 'var(--good)'], ['Partial', 'var(--warn)'], ['Missed', 'var(--bad)']].map(([l, c]) =>
    `<div style="display:flex;align-items:center;gap:4px;"><div style="width:10px;height:10px;border-radius:3px;background:${c};"></div><span style="font-size:var(--size-xs);color:var(--muted);">${l}</span></div>`
  ).join('')}
      </div>
    </div>
  `;
}

function _renderTrustBar(stats) {
  if (!stats?.trust_counts) return '';
  const t = stats.trust_counts;
  const total = (t.verified || 0) + (t.self_reported || 0) + (t.flagged || 0) || 1;
  const vp = ((t.verified || 0) / total * 100).toFixed(0);
  const sp = ((t.self_reported || 0) / total * 100).toFixed(0);
  const fp = ((t.flagged || 0) / total * 100).toFixed(0);

  return `
    <div style="margin-bottom:var(--space-5);">
      <h3 style="margin-bottom:var(--space-3);">Trust breakdown</h3>
      <div style="display:flex;border-radius:var(--radius-pill);overflow:hidden;height:12px;gap:1px;">
        ${vp > 0 ? `<div style="flex:${vp};background:var(--good);"></div>` : ''}
        ${sp > 0 ? `<div style="flex:${sp};background:var(--accent);"></div>` : ''}
        ${fp > 0 ? `<div style="flex:${fp};background:var(--bad);opacity:.6;"></div>` : ''}
      </div>
      <div style="display:flex;gap:var(--space-3);margin-top:var(--space-2);">
        <span style="font-size:var(--size-xs);color:var(--good);">Verified ${vp}%</span>
        <span style="font-size:var(--size-xs);color:var(--accent);">Self-reported ${sp}%</span>
        <span style="font-size:var(--size-xs);color:var(--muted);">Flagged ${fp}%</span>
      </div>
    </div>
  `;
}

function _renderMilestoneBreakdown(milestones, stats) {
  if (!milestones.length || !stats?.per_milestone) return '';
  const per = stats.per_milestone;
  const dc = stats.days_closed || 1;

  return `
    <div>
      <h3 style="margin-bottom:var(--space-3);">Per milestone</h3>
      ${milestones.map(m => {
    const mp = per[m.id];
    const avg = mp ? ((mp.score_sum / dc) * 100).toFixed(0) : '0';
    return `<div class="row">
          <div class="row-body"><div class="row-title">${m.title}</div></div>
          <div class="row-end" style="color:${parseInt(avg) >= 70 ? 'var(--good)' : parseInt(avg) >= 45 ? 'var(--warn)' : 'var(--bad)'};">${avg}%</div>
        </div>`;
  }).join('')}
    </div>
  `;
}

function _openDayDetail(el, day, days, entries, milestones) {
  const d = days.find(x => x.day === day);
  if (!d) return;
  const dayEntries = entries.filter(e => e.day === day);
  const dateLabel = new Date(day + 'T12:00:00').toLocaleDateString('en-NG', { weekday: 'long', month: 'long', day: 'numeric' });

  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  const sheet = document.createElement('div');
  sheet.className = 'sheet';

  sheet.innerHTML = `
    <div class="sheet-handle"></div>
    <h3 class="sheet-title">${dateLabel}</h3>
    <div style="display:flex;align-items:center;gap:var(--space-3);margin-bottom:var(--space-4);">
      <span class="verdict-${d.verdict}" style="font-size:var(--size-lg);font-weight:var(--weight-bold);">${(d.score * 100).toFixed(0)}%</span>
      <span class="badge badge--${d.verdict === 'exceeded' || d.verdict === 'complete' ? 'good' : d.verdict === 'missed' ? 'bad' : 'warn'}">${d.verdict}</span>
    </div>
    ${milestones.map(m => {
    const e = dayEntries.find(x => x.item_key === 'm:' + m.id);
    return `<div class="row">
        <div class="row-body">
          <div class="row-title">${m.title}</div>
          ${e ? `<div class="row-sub">${e.level} · ${(e.score * 100).toFixed(0)}% · ${e.trust?.replace('_', ' ') || ''}</div>` : '<div class="row-sub">Not logged</div>'}
        </div>
      </div>`;
  }).join('')}
  `;

  document.body.appendChild(backdrop);
  document.body.appendChild(sheet);
  requestAnimationFrame(() => { backdrop.classList.add('open'); sheet.classList.add('open'); });
  backdrop.addEventListener('click', () => { backdrop.remove(); sheet.remove(); });
}
