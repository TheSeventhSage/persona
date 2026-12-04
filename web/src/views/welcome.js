import { navigate } from '../main.js';
import { logoHTML } from '../components/logo.js';

export default function welcomeView(el) {
  el.innerHTML = `
    <div style="
      position:relative; min-height:100dvh;
      display:flex; flex-direction:column;
      align-items:center; justify-content:center;
      padding:var(--space-8) var(--space-5) calc(var(--space-8) + var(--safe-bottom));
      text-align:center;
    ">
      <div style="margin-bottom:var(--space-6);">
        ${logoHTML(80)}
      </div>

      <h1 style="letter-spacing:.18em;font-size:var(--size-xl);margin-bottom:var(--space-5);">PERSONA</h1>

      <p style="color:var(--muted);font-size:var(--size-sm);line-height:1.6;max-width:280px;margin-bottom:var(--space-10);">
        The Journey To Your Inner Greatness Is Practically Personal.
      </p>

      <p style="color:var(--muted);font-size:var(--size-sm);margin-bottom:var(--space-5);">
        21 days to see who you really are.
      </p>

      <div style="width:100%;max-width:360px;">
        <button class="btn btn--primary" id="begin-btn">Begin honestly</button>
        <button class="btn btn--ghost" id="login-btn" style="margin-top:var(--space-4);">
          I already have an account
        </button>
      </div>
    </div>
  `;

  el.querySelector('#begin-btn').addEventListener('click', () => navigate('register'));
  el.querySelector('#login-btn').addEventListener('click', () => navigate('login'));
}
