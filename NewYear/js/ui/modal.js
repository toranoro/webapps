/* New Year Game Pack - Reusable Modal Component */
'use strict';

window.NYGP = window.NYGP || {};

NYGP.Modal = (function () {
  let rootEl = null;

  function ensureRoot() {
    if (rootEl) return rootEl;
    rootEl = document.createElement('div');
    rootEl.id = 'nygp-modal-backdrop';
    rootEl.className = 'modal-backdrop hidden';
    rootEl.setAttribute('role', 'dialog');
    rootEl.setAttribute('aria-modal', 'true');
    rootEl.innerHTML = `
      <div class="modal-dialog" role="document">
        <div class="modal-header">
          <h2 class="modal-title" id="nygp-modal-title"></h2>
          <button type="button" class="icon-btn modal-close-btn" id="nygp-modal-close" aria-label="閉じる">✕</button>
        </div>
        <div class="modal-body" id="nygp-modal-body" data-scroll-area="true"></div>
        <div class="modal-footer" id="nygp-modal-footer"></div>
      </div>
    `;
    document.body.appendChild(rootEl);

    rootEl.addEventListener('click', (e) => {
      if (e.target === rootEl) close();
    });
    rootEl.querySelector('#nygp-modal-close').addEventListener('click', () => {
      if (NYGP.Audio) NYGP.Audio.tap();
      close();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !rootEl.classList.contains('hidden')) {
        close();
      }
    });

    return rootEl;
  }

  function open(options) {
    const opts = options || {};
    const el = ensureRoot();
    el.querySelector('#nygp-modal-title').textContent = opts.title || '';

    const body = el.querySelector('#nygp-modal-body');
    body.innerHTML = '';
    if (typeof opts.content === 'string') {
      body.innerHTML = opts.content;
    } else if (opts.content instanceof HTMLElement) {
      body.appendChild(opts.content);
    }

    const footer = el.querySelector('#nygp-modal-footer');
    footer.innerHTML = '';
    const actions = Array.isArray(opts.actions) ? opts.actions : [];
    if (actions.length === 0) {
      footer.classList.add('hidden');
    } else {
      footer.classList.remove('hidden');
      actions.forEach((act) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `btn ${act.variant ? 'btn-' + act.variant : 'btn-secondary'}`;
        btn.textContent = act.label;
        btn.addEventListener('click', () => {
          if (NYGP.Audio) NYGP.Audio.tap();
          if (act.onClick) act.onClick();
          if (act.closeOnClick !== false) close();
        });
        footer.appendChild(btn);
      });
    }

    el.classList.remove('hidden');
    body.scrollTop = 0;
  }

  function close() {
    if (!rootEl) return;
    rootEl.classList.add('hidden');
  }

  function showToast(message, type) {
    const existing = document.querySelectorAll('.nygp-toast');
    existing.forEach((n) => n.remove());

    const toast = document.createElement('div');
    toast.className = `nygp-toast ${type ? 'toast-' + type : ''}`;
    toast.textContent = message;
    document.body.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add('visible');
    });

    setTimeout(() => {
      toast.classList.remove('visible');
      setTimeout(() => toast.remove(), 300);
    }, 2600);
  }

  return { open, close, showToast };
})();
