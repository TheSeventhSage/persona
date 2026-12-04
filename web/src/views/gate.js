import { api, apiGet } from '../api.js';
import { navigate, toast, getState, setState } from '../main.js';
import { logoHTML } from '../components/logo.js';

export default async function gateView(el) {
  let state = getState();
  if (!state?.user) {
    state = await apiGet('state').catch(() => null);
    if (!state) { navigate('welcome'); return; }
    setState(state);
  }

  /* Load role models + price when one is selected */
  let models = [], selected = null, priceData = null;
  try { models = await apiGet('role-models'); } catch { }

  function render(view) {
    el.innerHTML = '';
    if (view === 'pick') _renderPick();
    if (view === 'detail') _renderDetail();
    if (view === 'commit') _renderCommit();
  }

  function _renderPick() {
    el.innerHTML = `
      <div class="screen screen--bare" style="padding:var(--space-5);">
        <div style="padding:var(--space-4) 0 var(--space-5);">
          <div class="page-label">The gate · you earned this</div>
          <h1>Who are you walking toward?</h1>
        </div>
        <div id="model-list"></div>
      </div>`;

    const list = el.querySelector('#model-list');
    models.forEach(m => {
      const letter = m.name.replace('The ', '').charAt(0);
      const card = document.createElement('div');
      card.className = 'card';
      card.style.cssText = 'padding:var(--space-5);margin-bottom:var(--space-3);cursor:pointer;transition:border-color var(--transition-fast);';
      card.innerHTML = `
        <div style="display:flex;align-items:flex-start;gap:var(--space-3);margin-bottom:var(--space-3);">
          <div class="avatar-tile">${letter}</div>
          <div>
            <div style="font-weight:var(--weight-bold);">${m.name}</div>
            <div style="font-size:var(--size-xs);color:var(--muted);">From ${m.stages[0]?.name.toLowerCase()} to ${m.stages[m.stages.length - 1]?.name.toLowerCase()} · ${m.stages.length} stages</div>
          </div>
        </div>
        <p style="font-size:var(--size-sm);color:var(--muted);line-height:1.5;">${m.summary}</p>
      `;
      card.addEventListener('click', async () => {
        selected = m;
        try { priceData = await apiGet('price', { role_model: m.key }); } catch { }
        render('detail');
      });
      list.appendChild(card);
    });
  }

  function _renderDetail() {
    if (!selected || !priceData) { render('pick'); return; }
    const s0 = priceData.stages?.[0];
    const freeH = priceData.free_hours || 0;
    const dailyMins = s0 ? Math.round(s0.hours_gap > 0 ? (s0.hours_gap + freeH) / 7 * 60 : freeH / 7 * 60) : 60;
    const yearHrs = s0 ? Math.round(priceData.free_hours * 52) : 250;
    const timeMin = s0 ? s0.years_min.toFixed(1) : '1';
    const timeMax = s0 ? s0.years_max.toFixed(1) : '2';
    const letter = selected.name.replace('The ', '').charAt(0);

    el.innerHTML = `
      <div class="screen screen--bare" style="padding:var(--space-5) var(--space-5) calc(var(--space-10) + var(--safe-bottom));">
        <button class="btn btn--icon" id="back" style="margin-bottom:var(--space-5);">
          <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="2">
            <path d="M19 12H5M12 5l-7 7 7 7" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <div class="page-label" style="margin-bottom:var(--space-4);">The gate · you earned this</div>
        <h1 style="margin-bottom:var(--space-5);">Who are you walking toward?</h1>

        <!-- Role model card -->
        <div class="card" style="padding:var(--space-5);margin-bottom:var(--space-4);">
          <div style="display:flex;align-items:flex-start;gap:var(--space-3);margin-bottom:var(--space-3);">
            <div class="avatar-tile">${letter}</div>
            <div>
              <div style="font-weight:var(--weight-bold);">${selected.name}</div>
              <div style="font-size:var(--size-xs);color:var(--muted);">From ${selected.stages[0]?.name.toLowerCase()} to ${selected.stages[selected.stages.length - 1]?.name.toLowerCase()} · ${selected.stages.length} stages</div>
            </div>
          </div>
          <p style="font-size:var(--size-sm);color:var(--muted);">${selected.summary}</p>
        </div>

        <!-- Honest price card -->
        <div class="card" style="padding:var(--space-5);margin-bottom:var(--space-5);">
          <div style="font-size:var(--size-xs);color:var(--muted);font-weight:var(--weight-semibold);margin-bottom:var(--space-4);">The honest price for you</div>
          <div class="row" style="border-color:var(--line);padding:var(--space-3) 0;">
            <div class="row-body"><div class="row-title">Daily</div></div>
            <div style="font-weight:var(--weight-bold);">${dailyMins} min, ${Math.round(freeH / 7)} days a week</div>
          </div>
          <div class="row" style="border-color:var(--line);padding:var(--space-3) 0;">
            <div class="row-body"><div class="row-title">This year</div></div>
            <div style="font-weight:var(--weight-bold);">About ${yearHrs} hours</div>
          </div>
          <div class="row" style="border:none;padding:var(--space-3) 0;">
            <div class="row-body"><div class="row-title">Timeline</div></div>
            <div style="font-weight:var(--weight-bold);">${Math.round(parseFloat(timeMin) * 12)} to ${Math.round(parseFloat(timeMax) * 12)} months</div>
          </div>
          <p style="font-size:var(--size-xs);color:var(--muted);margin-top:var(--space-3);line-height:1.5;">
            Estimates are ranges, never promises. Adjusted for your free hours and your record.
          </p>
        </div>

        <div style="position:sticky;bottom:var(--space-5);">
          <button class="btn btn--primary" id="commit-btn">I commit to this path</button>
          <button class="btn btn--ghost" id="change-btn" style="margin-top:var(--space-3);">See other paths</button>
        </div>
      </div>`;

    el.querySelector('#back').addEventListener('click', () => render('pick'));
    el.querySelector('#change-btn').addEventListener('click', () => render('pick'));
    el.querySelector('#commit-btn').addEventListener('click', () => render('commit'));
  }

  function _renderCommit() {
    el.innerHTML = `
      <div class="screen screen--bare" style="padding:var(--space-5);">
        <div style="margin-bottom:var(--space-6);">
          <h1 style="margin-bottom:var(--space-3);">One last check.</h1>
          <p class="text-muted" style="font-size:var(--size-sm);">You have seen the price. Ready to commit?</p>
        </div>
        <div class="card" style="padding:var(--space-4);margin-bottom:var(--space-6);">
          <div style="font-weight:var(--weight-bold);">${selected.name}</div>
          <p style="font-size:var(--size-sm);color:var(--muted);margin-top:var(--space-1);">${selected.summary}</p>
        </div>
        <p id="err" class="field-error" style="display:none;margin-bottom:var(--space-4);"></p>
        <button class="btn btn--primary" id="do-commit">I commit to this path</button>
        <button class="btn btn--ghost" id="cancel" style="margin-top:var(--space-3);">Go back</button>
      </div>`;

    el.querySelector('#cancel').addEventListener('click', () => render('detail'));
    el.querySelector('#do-commit').addEventListener('click', async () => {
      const btn = el.querySelector('#do-commit');
      const err = el.querySelector('#err');
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner" style="width:18px;height:18px;border-width:2px;"></span>';
      try {
        await api('commit', { role_model_key: selected.key });
        const fresh = await apiGet('state');
        setState(fresh);
        navigate('today');
      } catch (ex) {
        err.textContent = ex.message; err.style.display = 'block';
        btn.disabled = false; btn.textContent = 'I commit to this path';
      }
    });
  }

  render('pick');
}
