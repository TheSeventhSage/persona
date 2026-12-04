import { api, setToken } from '../api.js';
import { navigate, setState } from '../main.js';

export default function registerView(el) {
  el.innerHTML = `
    <div style="min-height:100dvh;display:flex;flex-direction:column;padding:var(--space-6) var(--space-5);">
      <button class="btn btn--icon" id="back" style="align-self:flex-start;margin-bottom:var(--space-6);">
        <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" fill="none" stroke-width="2">
          <path d="M19 12H5M12 5l-7 7 7 7" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>

      <div style="margin-bottom:var(--space-6);">
        <h1>Start honestly.</h1>
        <p class="text-muted" style="margin-top:var(--space-2);font-size:var(--size-sm);">
          21 days to find out where you really stand.
        </p>
      </div>

      <form id="reg-form" style="flex:1;">
        <div class="field">
          <label class="field-label" for="name">Your name</label>
          <input class="input" id="name" type="text" autocomplete="name" required placeholder="Firstname" />
        </div>
        <div class="field">
          <label class="field-label" for="email">Email</label>
          <input class="input" id="email" type="email" autocomplete="email" required placeholder="you@email.com" />
        </div>
        <div class="field">
          <label class="field-label" for="password">Password</label>
          <input class="input" id="password" type="password" autocomplete="new-password" required placeholder="At least 8 characters" minlength="8" />
        </div>
        <div id="reg-err" class="field-error mb-4" style="display:none;"></div>
        <div class="action-bar" style="position:static;padding:0;background:none;margin-top:var(--space-6);">
          <button class="btn btn--primary" type="submit" id="reg-btn">Create account</button>
          <p style="text-align:center;margin-top:var(--space-4);font-size:var(--size-sm);color:var(--muted);">
            Already started? <a href="#" id="go-login">Log in</a>
          </p>
        </div>
      </form>
    </div>
  `;

  el.querySelector('#back').addEventListener('click', () => navigate('welcome'));
  el.querySelector('#go-login').addEventListener('click', e => { e.preventDefault(); navigate('login'); });

  el.querySelector('#reg-form').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = el.querySelector('#reg-btn');
    const err = el.querySelector('#reg-err');
    err.style.display = 'none';
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner" style="width:18px;height:18px;border-width:2px;"></span>';
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const data = await api('register', {
        name: el.querySelector('#name').value.trim(),
        email: el.querySelector('#email').value.trim(),
        password: el.querySelector('#password').value,
        timezone: tz,
      });
      setToken(data.token);
      setState({ user: data.user });
      navigate('pledge');
    } catch (ex) {
      err.textContent = ex.message;
      err.style.display = 'block';
      btn.disabled = false;
      btn.textContent = 'Create account';
    }
  });
}
