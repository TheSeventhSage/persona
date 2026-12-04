import { navigate } from '../main.js';

const TABS = [
  {
    key: 'today', label: 'Today',
    icon: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`
  },
  {
    key: 'path', label: 'Path',
    icon: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/></svg>`
  },
  {
    key: 'chat', label: 'Persona',
    /* filled logo — special class prevents the generic stroke rule */
    icon: `<svg class="icon-fill" viewBox="0 0 150 250" width="24" height="24"><path fill="currentColor" fill-rule="evenodd" d="M0 250V75A75 75 0 0 1 150 75V150A16 16 0 0 1 134 166H33V250ZM33 133V75A42 42 0 0 1 117 75V133ZM88.5 77A13.5 13.5 0 1 1 61.5 77A13.5 13.5 0 1 1 88.5 77Z"/></svg>`
  },
  {
    key: 'you', label: 'You',
    icon: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`
  },
];

export function renderTabBar(active) {
  const idx = TABS.findIndex(t => t.key === active);
  return `<nav class="tab-bar" role="navigation" aria-label="Main" data-active-idx="${idx}">
    ${TABS.map((t, i) => {
    const on = t.key === active;
    return `<button class="tab-item${on ? ' active' : ''}" data-nav="${t.key}" aria-label="${t.label}" data-idx="${i}">
        ${t.icon}
        <span class="tab-label">${t.label}</span>
      </button>`;
  }).join('')}
    <div class="tab-lozenge" data-idx="${idx}"></div>
  </nav>`;
}

export function attachTabNav(el) {
  el.querySelectorAll('[data-nav]').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.nav));
  });
  /* position lozenge after paint, and on resize */
  const reposition = () => _positionLozenge(el);
  requestAnimationFrame(reposition);
  window.addEventListener('resize', reposition, { passive: true });
}

function _positionLozenge(el) {
  const bar = el.querySelector('.tab-bar');
  if (!bar) return;
  const lozenge = bar.querySelector('.tab-lozenge');
  const active = bar.querySelector('.tab-item.active');
  if (!lozenge || !active) return;
  /* lozenge width = button width minus 6px; height = bar height minus 10px */
  const barH = bar.offsetHeight;
  const lW = active.offsetWidth - 6;
  const lH = Math.max(36, barH - 10);
  lozenge.style.width = lW + 'px';
  lozenge.style.height = lH + 'px';
  const barRect = bar.getBoundingClientRect();
  const btnRect = active.getBoundingClientRect();
  const x = btnRect.left - barRect.left + (btnRect.width - lW) / 2;
  lozenge.style.transform = `translate(${x}px, -50%)`;
}
