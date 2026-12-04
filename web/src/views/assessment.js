import { api, apiGet } from '../api.js';
import { navigate, toast, getState, setState } from '../main.js';
import { _fmt } from './today.js';

/* catalog labels for trigger keys */
const TRIGGER_LABELS = {
  late_night: 'Late nights', social_event: 'Social events', stress: 'High stress',
  tiredness: 'Feeling tired', weekend: 'Weekends', monday: 'Mondays',
  bad_news: 'Bad news', travel: 'Travelling', illness: 'Feeling unwell',
  boredom: 'Boredom', hunger: 'Hunger', screen: 'Too much screen', visitors: 'Visitors',
};
function _triggerLabel(k) { return TRIGGER_LABELS[k] || k.replace(/_/g, ' '); }

export default async function assessmentView(el) {
  let state = getState();
  if (!state?.user) {
    state = await apiGet('state').catch(() => null);
    if (!state) { navigate('welcome'); return; }
    setState(state);
  }

  const { assessment } = state;
  if (!assessment) {
    el.innerHTML = `<div class="screen"><div class="empty"><p>Assessment not ready yet.</p></div></div>`;
    return;
  }
  const r = assessment.report;
  const profile = assessment.profile;

  el.innerHTML = `
    <div class="screen screen--bare" style="padding:var(--space-5) var(--space-5) calc(var(--space-10) + var(--safe-bottom));">
      <div style="padding:var(--space-5) 0 var(--space-4);">
        <div class="page-label">Day 22 · your assessment</div>
        <h1>Here is what your record shows.</h1>
      </div>

      ${_triCard(r)}
      ${_profileCard(profile, r)}
      ${_badDayCard(r)}

      <div style="margin-top:auto;padding-top:var(--space-6);">
        <p style="font-size:var(--size-sm);color:var(--muted);margin-bottom:var(--space-5);">
          ${_nextStepText(profile)}
        </p>
        <button class="btn btn--primary" id="accept-btn">${_ctaLabel(profile)}</button>
      </div>
    </div>
  `;

  el.querySelector('#accept-btn').addEventListener('click', async () => {
    const btn = el.querySelector('#accept-btn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner" style="width:18px;height:18px;border-width:2px;"></span>';
    const minVersions = {};
    (r.bad_analysis?.proposed_protocol || []).forEach(p => { minVersions[p.milestone_id] = p.min_target; });
    try {
      await api('protocol-accept', { min_versions: minVersions, trigger_change: null });
      await api('assessment-accept', {});
      const fresh = await apiGet('state');
      setState(fresh);
      const stage = fresh.user.stage;
      if (stage === 'gate') navigate('gate');
      else if (stage === 'foundation') navigate('foundation');
      else navigate('today');
    } catch (ex) {
      toast(ex.message, 'bad');
      btn.disabled = false;
      btn.textContent = _ctaLabel(profile);
    }
  });
}

function _triCard(r) {
  /* use server predictions_yes / predictions_yes_kept, hide if zero */
  const said = r.predictions_yes;
  const did = r.predictions_yes_kept;
  const hasPred = said > 0;
  const kept = r.calibration !== null ? Math.round((r.calibration || 0) * 100) : Math.round((r.consistency || 0) * 100);

  return `
    <div class="card" style="padding:var(--space-5);display:grid;grid-template-columns:${hasPred ? '1fr 1fr 1fr' : '1fr'};text-align:center;margin-bottom:var(--space-4);">
      ${hasPred ? `
        <div>
          <div style="font-size:var(--size-2xl);font-weight:var(--weight-bold);">${said}</div>
          <div style="font-size:var(--size-xs);color:var(--muted);">said</div>
        </div>
        <div>
          <div style="font-size:var(--size-2xl);font-weight:var(--weight-bold);">${did}</div>
          <div style="font-size:var(--size-xs);color:var(--muted);">did</div>
        </div>
      ` : ''}
      <div>
        <div style="font-size:var(--size-2xl);font-weight:var(--weight-bold);color:var(--accent);">${kept}%</div>
        <div style="font-size:var(--size-xs);color:var(--muted);">kept</div>
      </div>
    </div>`;
}

function _profileCard(profile, r) {
  const info = {
    consistently_growing: { label: 'Consistently Growing', desc: 'Strong all three weeks. The habit held.' },
    unstable: { label: 'Unstable', desc: 'Strong weeks, then crashes. Your misses cluster after ' + _triggerLabel(r.top_excuse || 'your top trigger') + '.' },
    struggling: { label: 'Struggling', desc: 'Consistency stayed low. Build from one habit at a time.' },
  }[profile] || { label: profile, desc: '' };
  return `
    <div class="card" style="padding:var(--space-5);margin-bottom:var(--space-4);">
      <div style="font-size:var(--size-xs);color:var(--muted);font-weight:var(--weight-semibold);margin-bottom:var(--space-2);">Growth profile</div>
      <div style="font-size:var(--size-xl);font-weight:var(--weight-bold);margin-bottom:var(--space-2);">${info.label}</div>
      <p style="font-size:var(--size-sm);color:var(--muted);line-height:1.5;">${info.desc}</p>
    </div>`;
}

function _badDayCard(r) {
  const ba = r.bad_analysis;
  if (!ba?.count) return '';
  const excuseKeys = r.top_excuse ? [r.top_excuse] : (ba.pattern || []);
  const protocol = (ba.proposed_protocol || []).map(p => _fmt(p.min_target) + ' ' + p.min_unit).join(' and ');
  return `
    <div class="card" style="padding:var(--space-5);">
      <div style="font-size:var(--size-xs);color:var(--muted);font-weight:var(--weight-semibold);margin-bottom:var(--space-4);">Your bad days</div>
      ${excuseKeys.map((k, i) => {
    const cost = i === 0 ? ba.count : Math.max(1, Math.round(ba.count / 2));
    const pct = i === 0 ? 70 : 35;
    return `<div style="margin-bottom:var(--space-4);">
          <div style="display:flex;justify-content:space-between;margin-bottom:var(--space-2);">
            <span style="font-size:var(--size-base);font-weight:var(--weight-semibold);">${_triggerLabel(k)}</span>
            <span style="font-size:var(--size-sm);color:var(--muted);">cost ${cost} promise${cost !== 1 ? 's' : ''}</span>
          </div>
          <div style="height:4px;background:var(--track);border-radius:2px;overflow:hidden;">
            <div style="height:100%;width:${pct}%;background:var(--progress);border-radius:2px;"></div>
          </div>
        </div>`;
  }).join('')}
      ${protocol ? `<p style="font-size:var(--size-sm);color:var(--muted);">On a bad day, do the short version: ${protocol}.</p>` : ''}
    </div>`;
}

function _nextStepText(profile) {
  if (profile === 'consistently_growing') return 'The gate is open. Choose who you are walking toward.';
  if (profile === 'unstable') return 'Next: a 14-day foundation to stop the crashes.';
  return 'Next: a 21-day foundation, one habit at a time.';
}

function _ctaLabel(profile) {
  if (profile === 'consistently_growing') return 'Open the gate';
  return 'Start my foundation';
}
