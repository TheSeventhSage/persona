import { api, setToken } from '../api.js';
import { navigate, toast, setState } from '../main.js';
import { logoHTML } from '../components/logo.js';

export default function loginView(el) {
  el.innerHTML = `
    <div style="min-height:100dvh;display:flex;flex-direction:column;padding:var(--space-6) var(--space-5);">
      <button class="btn btn--icon" id="back" style="align-self:flex-start;margin-bottom:var(--space-6);">
        <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" fill="none" stroke-width="2">
          <path d="M19 12H5M12 5l-7 7 7 7" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>

      <div style="margin-bottom:var(--space-8);">
        ${logoHTML(48)}
        <h1 style="margin-top:var(--space-4);">Welcome back</h1>
        <p class="text-muted" style="margin-top:var(--space-2);font-size:var(--size-sm);">Log in to your record.</p>
      </div>

      <form id="login-form" style="flex:1;">
        <div class="field">
          <label class="field-label" for="email">Email</label>
          <input class="input" id="email" type="email" autocomplete="email" required placeholder="you@email.com" />
        </div>
        <div class="field">
          <label class="field-label" for="password">Password</label>
          <input class="input" id="password" type="password" autocomplete="current-password" required placeholder="Your password" />
        </div>
        <div id="login-err" class="field-error mb-4" style="display:none;"></div>
        <div class="action-bar" style="position:static;padding:0;background:none;margin-top:var(--space-6);">
          <button class="btn btn--primary" type="submit" id="login-btn">Log in</button>
        </div>
      </form>
    </div>
  `;

  el.querySelector('#back').addEventListener('click', () => navigate('welcome'));

  el.querySelector('#login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = el.querySelector('#login-btn');
    const err = el.querySelector('#login-err');
    err.style.display = 'none';
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner" style="width:18px;height:18px;border-width:2px;"></span>';
    try {
      const data = await api('login', {
        email: el.querySelector('#email').value.trim(),
        password: el.querySelector('#password').value,
      });
      setToken(data.token);
      setState({ user: data.user });
      const s = data.user.stage;
      if (s === 'pledge') navigate('pledge');
      else if (s === 'intake') navigate('intake');
      else navigate('today');
    } catch (ex) {
      err.textContent = ex.message;
      err.style.display = 'block';
      btn.disabled = false;
      btn.textContent = 'Log in';
    }
  });
}
