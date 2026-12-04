import { apiGet } from '../api.js';
import { navigate, getState, setState } from '../main.js';
import { renderTabBar, attachTabNav } from '../components/tabbar.js';

export default async function foundationView(el) {
  let state = getState();
  if (!state?.user) {
    state = await apiGet('state').catch(() => null);
    if (!state) { navigate('welcome'); return; }
    setState(state);
  }

  const { user, phase, phase_stats, days = [] } = state;
  const profile = phase?.profile || user.stage;
  const daysSince = phase?.start_date
    ? Math.floor((new Date() - new Date(phase.start_date + 'T12:00:00')) / 86400000) + 1 : 1;

  const profileInfo = {
    unstable: {
      title: 'Your 14-day foundation',
      desc: 'Keep every promise, every day. You move on after two clean days in a row and steady weeks.',
      length: 14,
    },
    struggling: {
      title: 'Build from one habit',
      desc: 'Start with one habit. Add the next after 7 days in a row. You move on at 80% kept over 14 days.',
      length: 21,
    },
  };
  const info = profileInfo[profile] || profileInfo['unstable'];
  const pct = Math.min(100, Math.round((daysSince / info.length) * 100));

  el.innerHTML = `
    <div class="screen screen--bare" style="padding:var(--space-5);">
      <div style="margin-bottom:var(--space-6);">
        <div class="text-muted text-sm mb-2">Foundation, Day ${daysSince}</div>
        <h1>${info.title}</h1>
      </div>

      <div style="margin-bottom:var(--space-5);">
        <div style="display:flex;justify-content:space-between;margin-bottom:var(--space-2);">
          <span class="text-sm text-muted">Progress</span>
          <span class="text-sm fw-semibold">${daysSince} / ${info.length} days</span>
        </div>
        <div class="progress-bar" style="margin:0;height:8px;">
          <div class="progress-bar__fill" style="width:${pct}%;"></div>
        </div>
      </div>

      <div style="background:var(--soft);border-radius:var(--radius-card);padding:var(--space-4);margin-bottom:var(--space-5);">
        <p style="font-size:var(--size-sm);color:var(--muted);line-height:1.6;">${info.desc}</p>
      </div>

      ${_renderFoundationStats(phase_stats, days, phase)}

      <button class="btn btn--primary" id="go-today">Go to today</button>
    </div>
  `;

  el.querySelector('#go-today').addEventListener('click', () => navigate('today'));
}

function _renderFoundationStats(stats, allDays, phase) {
  const days = phase?.start_date ? allDays.filter(d => d.day >= phase.start_date) : allDays;
  if (!stats || !days.length) {
    return `<p style="color:var(--muted);line-height:1.5;margin-bottom:var(--space-6);">Your first day closes tonight. Your progress shows here after that.</p>`;
  }
  const avg = (stats.score_avg * 100).toFixed(0);
  const last7 = days.slice(-7);
  const missRow = _consecutiveMisses(days);

  return `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--space-3);margin-bottom:var(--space-5);">
      <div class="card--soft" style="padding:var(--space-4);border-radius:var(--radius-card);">
        <div style="font-size:var(--size-xl);font-weight:var(--weight-bold);color:var(--accent);">${avg}%</div>
        <div class="text-sm text-muted">Kept on average</div>
      </div>
      <div class="card--soft" style="padding:var(--space-4);border-radius:var(--radius-card);">
        <div style="font-size:var(--size-xl);font-weight:var(--weight-bold);color:${missRow > 1 ? 'var(--bad)' : 'var(--good)'};">${missRow}</div>
        <div class="text-sm text-muted">Misses in a row</div>
      </div>
    </div>
      <div style="font-size:var(--size-xs);color:var(--muted);font-weight:var(--weight-semibold);margin-bottom:var(--space-2);">Recent days</div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:var(--space-2);">
        ${last7.map(d => {
    const dateShort = new Date(d.day + 'T12:00:00').toLocaleDateString('en-NG', { month: 'short', day: 'numeric' });
    const bg = d.verdict === 'missed' ? 'var(--bad)' : (d.verdict === 'exceeded' || d.verdict === 'complete') ? 'var(--good)' : 'var(--warn)';
    return `<div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
            <div style="width:28px;height:28px;border-radius:6px;background:${bg};opacity:.75;"
                 aria-label="${dateShort}: ${d.verdict}"></div>
            <span style="font-size:9px;color:var(--muted);">${new Date(d.day + 'T12:00:00').getDate()}</span>
          </div>`;
  }).join('')}
      </div>
      <div style="display:flex;gap:var(--space-3);margin-bottom:var(--space-5);">
        ${[['Complete', 'var(--good)'], ['Partial', 'var(--warn)'], ['Missed', 'var(--bad)']].map(([l, c]) =>
    `<div style="display:flex;align-items:center;gap:4px;">
            <div style="width:9px;height:9px;border-radius:3px;background:${c};opacity:.75;"></div>
            <span style="font-size:var(--size-xs);color:var(--muted);">${l}</span>
          </div>`).join('')}
      </div>
  `;
}

function _consecutiveMisses(days) {
  let n = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].verdict === 'missed') n++; else break;
  }
  return n;
}
