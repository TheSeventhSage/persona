import { apiGet } from '../api.js';
import { navigate, getState, setState } from '../main.js';
import { renderTabBar, attachTabNav } from '../components/tabbar.js';

export default async function journeyView(el) {
  let state = getState();
  if (!state?.user) {
    state = await apiGet('state').catch(() => null);
    if (!state) { navigate('welcome'); return; }
    setState(state);
  }

  const { role_model, phase, phase_stats } = state;

  if (!role_model) {
    el.innerHTML = `<div class="screen"><div style="padding:var(--space-12) 0;text-align:center;">
      <p class="text-muted">Choose a role model first.</p>
      <button class="btn btn--primary" id="gate-btn" style="max-width:280px;margin:var(--space-6) auto 0;">Go to gate</button>
    </div></div>${renderTabBar('path')}`;
    attachTabNav(el);
    el.querySelector('#gate-btn').addEventListener('click', () => navigate('gate'));
    return;
  }

  const stages = role_model.stages || [];
  const curStage = phase?.stage_index ?? 0;
  const daysKept = _daysKeptThisWeek(state);
  const weekTotal = 7;
  const qrtPct = phase_stats?.score_avg ? Math.round(phase_stats.score_avg * 100) : 0;

  el.innerHTML = `
    <div class="screen">
      <div class="page-header">
        <div class="page-label">${role_model.name} · Stage ${curStage + 1} of ${stages.length}</div>
        <h1 style="font-size:var(--size-xl);">Phase ${(curStage + 1)}: ${stages[curStage]?.name || ''}</h1>
      </div>

      <!-- Stage list card -->
      <div class="card" style="padding:var(--space-5);margin-bottom:var(--space-4);">
        ${stages.map((s, i) => _stageRow(s, i, curStage, i === stages.length - 1)).join('')}
      </div>

      <!-- Week + quarter stat cards -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--space-3);margin-bottom:var(--space-4);">
        <div class="card" style="padding:var(--space-4);">
          <div style="font-size:var(--size-sm);color:var(--muted);margin-bottom:var(--space-1);">This week</div>
          <div style="font-size:var(--size-2xl);font-weight:var(--weight-bold);">${daysKept} <span style="font-size:var(--size-xl);color:var(--muted);">of ${weekTotal}</span></div>
          <div style="font-size:var(--size-xs);color:var(--muted);">days kept</div>
        </div>
        <div class="card" style="padding:var(--space-4);">
          <div style="font-size:var(--size-sm);color:var(--muted);margin-bottom:var(--space-1);">This quarter</div>
          <div style="font-size:var(--size-2xl);font-weight:var(--weight-bold);">${qrtPct}%</div>
          <div style="font-size:var(--size-xs);color:var(--muted);">of your promises kept</div>
        </div>
      </div>

      <!-- Milestone project if available -->
      ${_milestoneProjectCard(phase, phase_stats)}
    </div>
    ${renderTabBar('path')}
  `;

  attachTabNav(el);
}

function _stageRow(s, i, curStage, isLast) {
  const done = i < curStage;
  const current = i === curStage;
  const dotColor = done ? 'var(--good)' : current ? 'var(--accent)' : 'transparent';
  const dotBorder = done || current ? 'none' : '2px solid var(--track)';
  const lineColor = done ? 'var(--good)' : 'var(--track)';

  return `<div style="display:flex;gap:var(--space-4);${isLast ? '' : 'margin-bottom:var(--space-4);'}">
    <div style="display:flex;flex-direction:column;align-items:center;width:20px;flex-shrink:0;">
      <div style="width:20px;height:20px;border-radius:50%;background:${dotColor};border:${dotBorder};flex-shrink:0;"></div>
      ${!isLast ? `<div style="flex:1;width:2px;background:${lineColor};min-height:20px;margin-top:4px;"></div>` : ''}
    </div>
    <div style="flex:1;padding-bottom:${isLast ? '0' : 'var(--space-1)'};">
      <div style="font-weight:var(--weight-semibold);color:${current ? 'var(--ink)' : done ? 'var(--muted)' : 'var(--muted)'};">${s.name}</div>
      <div style="font-size:var(--size-xs);color:${current ? 'var(--accent)' : 'var(--muted)'};">
        ${done ? 'Kept' : current ? 'You are here' : 'Ahead'}
      </div>
    </div>
  </div>`;
}

function _milestoneProjectCard(phase, stats) {
  if (!phase?.goal) return '';
  /* use days_closed/length ratio, not score_avg which duplicates "This quarter" */
  const length = phase.length_days;
  const closed = stats?.days_closed ?? 0;
  const hasProgress = length && closed > 0;
  const pct = hasProgress ? Math.min(100, Math.round((closed / length) * 100)) : null;
  return `<div class="card" style="padding:var(--space-4);">
    <div style="display:flex;justify-content:space-between;margin-bottom:var(--space-2);">
      <span style="font-size:var(--size-sm);font-weight:var(--weight-semibold);">Milestone project</span>
      ${pct !== null ? `<span style="font-size:var(--size-sm);color:var(--accent);">${pct}%</span>` : ''}
    </div>
    <p style="font-size:var(--size-sm);color:var(--muted);margin-bottom:var(--space-3);">${phase.goal}</p>
    ${pct !== null ? `<div style="height:4px;background:var(--track);border-radius:2px;overflow:hidden;">
      <div style="height:100%;background:var(--progress);border-radius:2px;width:${pct}%;"></div>
    </div>` : ''}
  </div>`;
}

function _daysKeptThisWeek(state) {
  const days = state.days || [];
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  weekStart.setHours(0, 0, 0, 0);
  return days.filter(d => {
    const dt = new Date(d.day + 'T12:00:00');
    return dt >= weekStart && dt <= now && (d.verdict === 'complete' || d.verdict === 'exceeded' || d.verdict === 'partial');
  }).length;
}

function _monthNum(phase) {
  if (!phase?.start_date) return 1;
  return Math.max(1, Math.round((new Date() - new Date(phase.start_date + 'T12:00:00')) / (30.5 * 86400000)));
}

function _totalMonths(stages) {
  return stages.reduce((s, st) => s + st.years_max * 12, 0);
}
