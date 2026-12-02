/**
 * UtsavPass Reusable UI Component Library
 * Modals, Drawers, Toasts, Confirmations, Badges, Pagination, Empty States
 */
window.UtsavUI = (function () {
  const { escapeHtml } = window.UtsavHelpers;

  function icon(name, cls = '') {
    return `<svg class="${cls}" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
  }

  function toast(title, desc = '', type = 'info', duration = 3500) {
    let root = document.getElementById('toast-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'toast-root';
      document.body.appendChild(root);
    }

    const iconName = type === 'success' ? 'check-circle'
      : type === 'danger' ? 'alert-triangle'
      : type === 'warning' ? 'alert-circle'
      : 'info';

    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = `
      ${icon(iconName, 'toast-icon')}
      <div class="toast-content">
        <div class="toast-title">${escapeHtml(title)}</div>
        ${desc ? `<div class="toast-desc">${escapeHtml(desc)}</div>` : ''}
      </div>
      <button type="button" class="btn-icon btn-sm btn-ghost" aria-label="Dismiss">${icon('x')}</button>
    `;

    el.querySelector('button').addEventListener('click', () => el.remove());
    root.appendChild(el);

    setTimeout(() => {
      if (el.parentNode) {
        el.style.opacity = '0';
        el.style.transform = 'translateY(6px)';
        el.style.transition = 'all 180ms ease';
        setTimeout(() => el.remove(), 180);
      }
    }, duration);
  }

  function statusBadge(status) {
    const map = {
      active: ['badge-success', 'Active'],
      completed: ['badge-info', 'Completed'],
      upcoming: ['badge-neutral', 'Upcoming'],
      scheduled: ['badge-neutral', 'Scheduled'],
      in_progress: ['badge-warning', 'In Progress'],
      running: ['badge-warning', 'Running'],
      verified: ['badge-success', 'Verified'],
      paid: ['badge-success', 'Paid'],
      pending: ['badge-warning', 'Pending'],
      rejected: ['badge-danger', 'Rejected'],
      refunded: ['badge-neutral', 'Refunded'],
      not_required: ['badge-neutral', 'Not Required'],
      revoked: ['badge-danger', 'Revoked'],
      expired: ['badge-warning', 'Expired'],
      published: ['badge-success', 'Published'],
      finalized: ['badge-info', 'Finalized'],
      draft: ['badge-warning', 'Draft'],
      dns: ['badge-neutral', 'DNS'],
      dnf: ['badge-warning', 'DNF'],
      disqualified: ['badge-danger', 'DQ']
    };
    const [cls, label] = map[status] || ['badge-neutral', status || '—'];
    return `<span class="badge ${cls}"><span class="badge-dot"></span>${escapeHtml(label)}</span>`;
  }

  function openModal({ title, bodyHtml, footerHtml = '', size = '' }) {
    closeModal();
    const backdrop = document.createElement('div');
    backdrop.id = 'utsav-modal-backdrop';
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-panel ${size}" role="dialog" aria-modal="true">
        <div class="sheet-handle"></div>
        <div class="modal-header">
          <h3 class="modal-title">${escapeHtml(title)}</h3>
          <button type="button" class="btn-icon btn-sm btn-ghost" id="utsav-modal-close" aria-label="Close">
            ${icon('x')}
          </button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
      </div>
    `;
    document.body.appendChild(backdrop);

    requestAnimationFrame(() => backdrop.classList.add('open'));

    backdrop.querySelector('#utsav-modal-close').addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    return backdrop;
  }

  function closeModal() {
    const existing = document.getElementById('utsav-modal-backdrop');
    if (existing) existing.remove();
  }

  function confirmDialog({ title, message, confirmLabel = 'Confirm', danger = false, onConfirm }) {
    const modal = openModal({
      title,
      size: 'modal-sm',
      bodyHtml: `<p style="font-size:0.9rem; color:var(--text-secondary); line-height:1.55;">${escapeHtml(message)}</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="confirm-cancel-btn">Cancel</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="confirm-ok-btn">${escapeHtml(confirmLabel)}</button>
      `
    });
    modal.querySelector('#confirm-cancel-btn').addEventListener('click', closeModal);
    modal.querySelector('#confirm-ok-btn').addEventListener('click', () => {
      closeModal();
      if (typeof onConfirm === 'function') onConfirm();
    });
  }

  function openDrawer({ title, subtitle = '', bodyHtml, footerHtml = '' }) {
    closeDrawer();
    const backdrop = document.createElement('div');
    backdrop.id = 'utsav-drawer-backdrop';
    backdrop.className = 'drawer-backdrop';
    backdrop.innerHTML = `
      <div class="drawer-panel" role="dialog" aria-modal="true">
        <div class="sheet-handle"></div>
        <div class="modal-header">
          <div>
            <h3 class="modal-title">${escapeHtml(title)}</h3>
            ${subtitle ? `<div class="card-subtitle">${escapeHtml(subtitle)}</div>` : ''}
          </div>
          <button type="button" class="btn-icon btn-sm btn-ghost" id="utsav-drawer-close" aria-label="Close">
            ${icon('x')}
          </button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
      </div>
    `;
    document.body.appendChild(backdrop);

    requestAnimationFrame(() => backdrop.classList.add('open'));

    backdrop.querySelector('#utsav-drawer-close').addEventListener('click', closeDrawer);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeDrawer();
    });
    return backdrop;
  }

  function closeDrawer() {
    const existing = document.getElementById('utsav-drawer-backdrop');
    if (existing) existing.remove();
  }

  function emptyState({ iconName = 'inbox', title, desc, actionHtml = '' }) {
    return `
      <div class="empty-state">
        <div class="empty-state-icon">${icon(iconName)}</div>
        <div class="empty-state-title">${escapeHtml(title)}</div>
        <div class="empty-state-desc">${escapeHtml(desc)}</div>
        ${actionHtml ? `<div style="margin-top:8px;">${actionHtml}</div>` : ''}
      </div>
    `;
  }

  function paginationHtml({ total, page, pageSize }) {
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const end = Math.min(total, page * pageSize);

    let pages = '';
    for (let p = 1; p <= totalPages; p++) {
      if (totalPages <= 7 || p === 1 || p === totalPages || Math.abs(p - page) <= 1) {
        pages += `<button type="button" class="page-btn ${p === page ? 'active' : ''}" data-page="${p}">${p}</button>`;
      } else if (Math.abs(p - page) === 2) {
        pages += `<span style="padding:0 4px; color:var(--text-muted);">…</span>`;
      }
    }

    return `
      <div class="pagination">
        <span>Showing <strong class="tabular-nums">${start}–${end}</strong> of <strong class="tabular-nums">${total}</strong></span>
        <div class="pagination-controls">
          <button type="button" class="page-btn" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>Prev</button>
          ${pages}
          <button type="button" class="page-btn" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>Next</button>
        </div>
      </div>
    `;
  }

  return {
    icon,
    toast,
    statusBadge,
    openModal,
    closeModal,
    confirmDialog,
    openDrawer,
    closeDrawer,
    emptyState,
    paginationHtml
  };
})();
