import { api, apiGet } from '../api.js';
import { navigate, toast, getState, setState } from '../main.js';
import { renderTabBar, attachTabNav } from '../components/tabbar.js';
import { logoHTML } from '../components/logo.js';

export default async function chatView(el) {
  let state = getState();
  if (!state?.user) {
    state = await apiGet('state').catch(() => null);
    if (!state) { navigate('welcome'); return; }
    setState(state);
  }

  if (state.user.stage === 'pledge' || state.user.stage === 'intake') {
    el.innerHTML = `<div class="screen"><div class="empty"><p>Chat starts after the test begins.</p></div></div>${renderTabBar('chat')}`;
    attachTabNav(el);
    return;
  }

  let messages = [];
  try { const h = await apiGet('agent-history', { limit: 40 }); messages = h.messages || []; } catch { }
  const proposals = (state.proposals || []).filter(p => p.status === 'open');

  el.innerHTML = `
    <div style="display:flex;flex-direction:column;min-height:100dvh;width:100%;max-width:540px;margin:0 auto;padding:0 var(--space-5);">
      <div style="padding:var(--space-5) 0 var(--space-4);display:flex;align-items:center;gap:var(--space-3);">
        <div style="width:48px;height:48px;border-radius:50%;background:var(--surface);border:1px solid var(--line);
                    display:flex;align-items:center;justify-content:center;flex-shrink:0;">
          ${logoHTML(28)}
        </div>
        <div>
          <div style="font-weight:var(--weight-bold);">Persona</div>
          <div style="font-size:var(--size-xs);color:var(--muted);">Your coach, guide and mentor</div>
        </div>
      </div>

      ${proposals.length ? `<div style="margin-bottom:var(--space-4);">${proposals.map(_proposalCard).join('')}</div>` : ''}

      <div id="messages" style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:var(--space-4);
                                 padding-bottom:calc(var(--tab-height) + 80px + var(--safe-bottom));">
        ${messages.length
      ? messages.map(_bubble).join('')
      : `<div style="flex:1;display:flex;align-items:center;justify-content:center;padding:var(--space-12) 0;">
               <p class="text-muted">Start the conversation. I know your record.</p>
             </div>`}
      </div>
    </div>

    <!-- Input bar -->
    <div style="position:fixed;bottom:calc(var(--tab-height) + var(--space-3) + var(--safe-bottom));
                left:50%;transform:translateX(-50%);width:100%;max-width:540px;padding:0 var(--space-5);">
      <div id="offline-banner" style="display:none;padding:var(--space-2) var(--space-3);
            background:rgba(245,158,11,.08);border:1px solid rgba(245,158,11,.2);border-radius:var(--radius-control);
            font-size:var(--size-xs);color:var(--warn);margin-bottom:var(--space-2);">
        Chat needs a connection. Draft saved.
      </div>
      <div id="limit-msg" class="text-xs text-muted" style="display:none;margin-bottom:var(--space-2);"></div>
      <div style="display:flex;gap:var(--space-2);align-items:flex-end;">
        <textarea id="msg-input" class="input" rows="1" placeholder="Tell Persona anything"
          style="flex:1;min-height:52px;max-height:120px;resize:none;overflow:hidden;border-radius:var(--radius-pill);padding:var(--space-3) var(--space-5);"></textarea>
        <button id="send-btn" style="width:48px;height:48px;border-radius:50%;background:var(--btn);border:none;
                color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;
                transition:opacity var(--transition-fast);">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5">
            <line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>
          </svg>
        </button>
      </div>
    </div>

    ${renderTabBar('chat')}
  `;

  attachTabNav(el);

  const msgList = el.querySelector('#messages');
  const input = el.querySelector('#msg-input');
  const sendBtn = el.querySelector('#send-btn');
  const limitMsg = el.querySelector('#limit-msg');
  const offline = el.querySelector('#offline-banner');

  msgList.scrollTop = msgList.scrollHeight;

  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(120, input.scrollHeight) + 'px';
  });

  const draft = localStorage.getItem('persona_chat_draft') || '';
  input.value = draft;
  input.addEventListener('input', () => localStorage.setItem('persona_chat_draft', input.value));
  sendBtn.addEventListener('click', send);
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });

  async function send() {
    const text = input.value.trim();
    if (!text) return;
    if (!navigator.onLine) { offline.style.display = 'block'; return; }
    sendBtn.disabled = true; input.disabled = true;
    _appendBubble(msgList, { role: 'user', body: text });
    const thinkEl = document.createElement('div');
    thinkEl.style.opacity = '.4';
    thinkEl.innerHTML = _bubble({ role: 'agent', body: '…', created_at: new Date().toISOString() });
    msgList.appendChild(thinkEl);
    input.value = ''; localStorage.removeItem('persona_chat_draft'); input.style.height = 'auto';
    msgList.scrollTop = msgList.scrollHeight;
    try {
      const res = await api('agent-send', { message: text });
      thinkEl.remove();
      _appendBubble(msgList, { role: 'agent', body: res.message });
      msgList.scrollTop = msgList.scrollHeight;
      if (res.turns_left !== undefined && res.turns_left <= 3) {
        limitMsg.textContent = `${res.turns_left} message${res.turns_left !== 1 ? 's' : ''} left today.`;
        limitMsg.style.display = 'block';
      }
      if (res.proposal_id) {
        const fresh = await apiGet('state').catch(() => null);
        if (fresh) setState(fresh);
        const prop = fresh?.proposals?.find(p => p.id === res.proposal_id);
        if (prop) {
          const propEl = document.createElement('div');
          propEl.innerHTML = _proposalCard(prop);
          msgList.appendChild(propEl.firstElementChild);
          msgList.scrollTop = msgList.scrollHeight;
          _bindProposal(propEl, prop.id);
        }
      }
    } catch (ex) {
      thinkEl.remove();
      _appendBubble(msgList, { role: 'agent', body: ex.message || "Couldn't answer just now. Try again." });
    }
    sendBtn.disabled = false; input.disabled = false; input.focus();
  }

  /* existing proposal buttons */
  el.querySelectorAll('[data-proposal-id]').forEach(btn => {
    btn.addEventListener('click', () => _decide(btn.dataset.proposalId, btn.dataset.decision, btn.closest('[data-card]')));
  });
}

function _appendBubble(list, msg) {
  const d = document.createElement('div');
  d.innerHTML = _bubble(msg);
  list.appendChild(d.firstElementChild);
}

function _bubble(msg) {
  const isAgent = msg.role === 'agent';
  const time = new Date(msg.created_at || Date.now()).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' });
  return `<div style="display:flex;flex-direction:column;align-items:${isAgent ? 'flex-start' : 'flex-end'};gap:3px;">
    <div style="max-width:82%;padding:var(--space-3) var(--space-4);
                background:${isAgent ? 'var(--surface)' : 'var(--btn)'};
                border:1px solid ${isAgent ? 'var(--line)' : 'transparent'};
                color:${isAgent ? 'var(--ink)' : '#fff'};
                border-radius:${isAgent ? '6px 18px 18px 18px' : '18px 6px 18px 18px'};
                font-size:var(--size-base);line-height:1.5;
                word-break:break-word;overflow-wrap:anywhere;">${_esc(msg.body)}</div>
    <span style="font-size:var(--size-xs);color:var(--muted);">${time}</span>
  </div>`;
}

function _proposalCard(p) {
  const kinds = { minimum_version: 'Use minimum version', target_change: 'Adjust target', new_stream: 'New stream', rejuvenation: '7-day recovery program' };
  return `<div data-card style="background:var(--surface);border:1px solid var(--accent);border-radius:var(--radius-card);padding:var(--space-4);margin-bottom:var(--space-3);">
    <div style="font-size:var(--size-xs);color:var(--accent);font-weight:var(--weight-semibold);margin-bottom:var(--space-1);">
      ${kinds[p.kind] || p.kind}
    </div>
    ${p.reason ? `<p style="font-size:var(--size-sm);color:var(--muted);margin-bottom:var(--space-3);">${_esc(p.reason)}</p>` : ''}
    <div style="display:flex;gap:var(--space-2);overflow:hidden;">
      <button class="btn btn--primary" style="flex:1;min-width:0;min-height:44px;" data-proposal-id="${p.id}" data-decision="accepted">Thanks, keep it</button>
      <button class="btn btn--secondary" style="flex:1;min-width:0;min-height:44px;" data-proposal-id="${p.id}" data-decision="declined">Not tomorrow</button>
    </div>
  </div>`;
}

function _bindProposal(el, id) {
  el.querySelectorAll('[data-proposal-id]').forEach(btn => {
    btn.addEventListener('click', () => _decide(id, btn.dataset.decision, btn.closest('[data-card]')));
  });
}

async function _decide(id, decision, card) {
  try {
    await api('proposal-decide', { proposal_id: parseInt(id), decision });
    if (decision === 'accepted') {
      card?.querySelector('[data-decision="accepted"]')?.replaceWith(Object.assign(document.createElement('p'), { textContent: 'Added to your plan', style: 'color:var(--good);font-size:var(--size-sm);font-weight:var(--weight-semibold);' }));
    }
    toast(decision === 'accepted' ? 'Added to your plan.' : 'Noted.', decision === 'accepted' ? 'good' : '');
  } catch (ex) { toast(ex.message, 'bad'); }
}

function _esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
