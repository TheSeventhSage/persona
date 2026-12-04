/* Single dark theme — tokens.css handles everything. */
export function applyTheme() {
  document.documentElement.setAttribute('data-theme', 'premium');
  document.documentElement.setAttribute('data-mode', 'dark');
}
export function getTheme() { return 'premium'; }
export function getMode() { return 'dark'; }
export function saveTheme() { }
export function getEffectiveMode() { return 'dark'; }
