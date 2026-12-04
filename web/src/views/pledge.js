import { api } from '../api.js';
import { navigate, toast } from '../main.js';
import { logoHTML } from '../components/logo.js';

export default function pledgeView(el) {
  el.innerHTML = `
    <div style="min-height:100dvh;display:flex;flex-direction:column;align-items:center;
                justify-content:center;padding:var(--space-8) var(--space-5);text-align:center;">
      <div style="margin-bottom:var(--space-6);">${logoHTML(60)}</div>

      <h1 style="margin-bottom:var(--space-4);">One rule.</h1>

      <p style="color:var(--muted);max-width:300px;line-height:1.65;margin-bottom:var(--space-8);font-size:var(--size-sm);">
        Log what you actually did, not what you wish you had done.
        The record is yours. It only helps if it is honest.
      </p>

      <div style="background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-card);
                  padding:var(--space-5);max-width:340px;width:100%;margin-bottom:var(--space-8);">
        <p style="font-size:var(--size-sm);line-height:1.7;color:var(--ink);">
          "I will log what I actually did. I will not skip logging to avoid a bad score. The record is mine."
        </p>
      </div>

      <div style="width:100%;max-width:360px;">
        <button class="btn btn--primary" id="pledge-btn">I accept the pledge</button>
        <button class="btn btn--ghost" id="logout-btn" style="margin-top:var(--space-3);">Not now</button>
      </div>
    </div>
  `;

  el.querySelector('#pledge-btn').addEventListener('click', async () => {
    const btn = el.querySelector('#pledge-btn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner" style="width:18px;height:18px;border-width:2px;"></span>';
    try {
      await api('pledge', {});
      navigate('intake');
    } catch (ex) {
      toast(ex.message, 'bad');
      btn.disabled = false;
      btn.textContent = 'I accept the pledge';
    }
  });

  el.querySelector('#logout-btn').addEventListener('click', () => {
    api('logout', {}).catch(() => { });
    import('../api.js').then(m => m.clearToken());
    navigate('welcome');
  });
}
