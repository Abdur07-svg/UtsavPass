/**
 * Screen F: Operator & Cryptographic QR Token Management
 * Links strictly carry ONLY ?token=<raw_token> (zero &op= parameter).
 * Raw secret tokens are never persisted in DB plaintext; rotating issues a fresh token and displays a one-time QR modal.
 */
window.UtsavPages = window.UtsavPages || {};

window.UtsavPages.operators = (function () {
  const { escapeHtml, formatDate, copyToClipboard } = window.UtsavHelpers;
  const { icon, statusBadge, openModal, closeModal, confirmDialog, toast } = window.UtsavUI;

  function buildOperatorUrl(rawToken) {
    const url = new URL('operator.html', window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('token', rawToken);
    return url.toString();
  }

  function showIssuedTokenModal(opName, deskCode, rawToken) {
    const deskUrl = buildOperatorUrl(rawToken);
    const modal = openModal({
      title: `Desk QR Issued: ${deskCode}`,
      size: 'modal-md',
      bodyHtml: `
        <div style="display:flex; flex-direction:column; gap:14px;">
          <div style="padding:10px 12px; border-radius:var(--radius-sm); background:var(--warning-subtle); color:var(--warning-text); border:1px solid var(--warning-border); font-size:0.8125rem;">
            <strong>Save or Share Now:</strong> For security, raw tokens are hashed with SHA-256 and never stored in plaintext. If lost later, click <em>Regenerate</em>.
          </div>
          <div class="qr-card" style="padding:14px;">
            <div class="qr-frame" style="padding:10px;"><canvas id="issued-op-qr-canvas"></canvas></div>
            <div class="qr-url-box" title="${escapeHtml(deskUrl)}">${escapeHtml(deskUrl)}</div>
          </div>
          <div style="display:flex; gap:8px; justify-content:center;">
            <button type="button" class="btn btn-secondary" id="issued-copy-url">${icon('copy')} Copy Desk Link</button>
            <button type="button" class="btn btn-primary" id="issued-dl-qr">${icon('download')} Download PNG QR</button>
          </div>
        </div>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" id="issued-done">Done</button>`
    });

    window.UtsavQR.renderToCanvas(modal.querySelector('#issued-op-qr-canvas'), deskUrl, { size: 168 });
    modal.querySelector('#issued-copy-url').addEventListener('click', () => {
      copyToClipboard(deskUrl).then(() => toast('Link Copied', `${opName}'s single-desk URL copied.`, 'success'));
    });
    modal.querySelector('#issued-dl-qr').addEventListener('click', () => {
      window.UtsavQR.downloadQrPng(deskUrl, `operator-qr-${deskCode.toLowerCase()}.png`, `${opName} (${deskCode})`);
      toast('QR Downloaded', `Saved PNG for ${opName}.`, 'success');
    });
    modal.querySelector('#issued-done').addEventListener('click', closeModal);
  }

  function render(container) {
    const fest = window.UtsavStore.getActiveFestival();
    const ops = window.UtsavStore.getOperators(fest.id);
    const regs = window.UtsavStore.getRegistrations(fest.id);
    const isDemo = window.UtsavStore.isDemoMode();

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Operators & Registration QR</h1>
          <p class="page-subtitle">Issue user-bound, hashed registration desk tokens for ${escapeHtml(fest.shortName)}</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-secondary" data-go-live-qr>
            ${icon('radio')} Go to Public Live QR
          </button>
          <button type="button" class="btn btn-primary" id="btn-add-operator">
            ${icon('plus')} Add Operator
          </button>
        </div>
      </div>

      <div class="card" style="margin-bottom:20px; border-left:3px solid var(--accent);">
        <div class="card-body" style="padding:14px 18px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px;">
          <div style="display:flex; align-items:center; gap:12px;">
            <span class="kpi-icon indigo">${icon('shield')}</span>
            <div>
              <div style="font-size:0.875rem; font-weight:600;">Strict Operator Isolation & Hashed Tokens</div>
              <div style="font-size:0.8125rem; color:var(--text-secondary);">Each QR link opens ONLY that operator's assigned desk (<code>operator.html?token=...</code>) after authenticating their Supabase account. Operators cannot switch desks, view another operator's records, or access the Controller panel.</div>
            </div>
          </div>
        </div>
      </div>

      <div class="grid-3">
        ${ops.map(op => {
          const regCount = regs.filter(r => r.operatorId === op.id).length;
          const canCopyDemo = isDemo && op.tokenStatus === 'active' && !String(op.tokenCode).endsWith('...');
          return `
            <div class="card" style="display:flex; flex-direction:column;">
              <div class="card-header">
                <div>
                  <div style="font-weight:600; font-size:0.9375rem;">${escapeHtml(op.name)}</div>
                  <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(op.deskCode)} · ${escapeHtml(fest.shortName)}</div>
                </div>
                ${statusBadge(op.tokenStatus)}
              </div>
              <div class="card-body" style="display:flex; flex-direction:column; gap:12px; flex:1;">
                <div style="display:flex; justify-content:space-between; font-size:0.8125rem;">
                  <span style="color:var(--text-secondary);">Registrations Logged</span>
                  <strong class="tabular-nums">${regCount}</strong>
                </div>
                <div style="display:flex; justify-content:space-between; font-size:0.8125rem;">
                  <span style="color:var(--text-secondary);">Token Prefix</span>
                  <span class="mono" style="font-weight:600;">${escapeHtml(op.tokenCode)}</span>
                </div>
                <div style="display:flex; justify-content:space-between; font-size:0.8125rem;">
                  <span style="color:var(--text-secondary);">Expires</span>
                  <span>${formatDate(op.expiresAt)}</span>
                </div>
                ${canCopyDemo ? `
                  <div class="qr-card" style="padding:12px;">
                    <div class="qr-frame" style="padding:8px;">
                      <canvas data-op-qr="${op.id}" data-qr-url="${escapeHtml(buildOperatorUrl(op.tokenCode))}"></canvas>
                    </div>
                  </div>
                ` : `
                  <div style="padding:12px; border-radius:var(--radius-sm); background:var(--bg-surface-subtle); font-size:0.75rem; color:var(--text-secondary);">
                    Token secret is SHA-256 hashed on server. Click <strong>Regenerate</strong> to issue a new QR link.
                  </div>
                `}
              </div>
              <div class="card-footer" style="flex-wrap:wrap; gap:6px;">
                ${canCopyDemo ? `
                  <button type="button" class="btn btn-sm btn-secondary" data-copy-op="${op.id}">${icon('copy')} Copy Link</button>
                  <button type="button" class="btn btn-sm btn-secondary" data-dl-op="${op.id}">${icon('download')} QR</button>
                ` : ''}
                <button type="button" class="btn btn-sm btn-secondary" data-regen-op="${op.id}">
                  ${icon('refresh')} Regenerate
                </button>
                ${op.tokenStatus === 'active'
                  ? `<button type="button" class="btn btn-sm btn-danger-outline" data-revoke-op="${op.id}">Revoke</button>`
                  : ''}
                <button type="button" class="btn btn-sm btn-danger-outline" data-del-op="${op.id}" title="Delete Operator">
                  ${icon('trash')} Delete
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    container.querySelectorAll('canvas[data-op-qr]').forEach(canvas => {
      window.UtsavQR.renderToCanvas(canvas, canvas.dataset.qrUrl, { size: 120 });
    });

    container.querySelector('[data-go-live-qr]').addEventListener('click', () => {
      window.UtsavMain.navigate('live-results');
    });

    container.querySelector('#btn-add-operator').addEventListener('click', () => openAddOperatorModal(() => render(container)));

    container.querySelectorAll('[data-copy-op]').forEach(btn => {
      btn.addEventListener('click', () => {
        const op = ops.find(x => x.id === btn.dataset.copyOp);
        copyToClipboard(buildOperatorUrl(op.tokenCode)).then(() => {
          toast('Registration Link Copied', `${op.name}'s operator desk link copied.`, 'success');
        });
      });
    });

    container.querySelectorAll('[data-dl-op]').forEach(btn => {
      btn.addEventListener('click', () => {
        const op = ops.find(x => x.id === btn.dataset.dlOp);
        window.UtsavQR.downloadQrPng(buildOperatorUrl(op.tokenCode), `operator-qr-${op.deskCode.toLowerCase()}.png`, `${op.name} (${op.deskCode})`);
        toast('QR Downloaded', `Saved PNG for ${op.name}.`, 'success');
      });
    });

    container.querySelectorAll('[data-regen-op]').forEach(btn => {
      btn.addEventListener('click', () => {
        const op = ops.find(x => x.id === btn.dataset.regenOp);
        confirmDialog({
          title: 'Regenerate Operator Token',
          message: `Generating a new cryptographic token for ${op.name} will IMMEDIATELY invalidate all previous QR links for this desk. Continue?`,
          confirmLabel: 'Regenerate Token',
          onConfirm: async () => {
            const res = await window.UtsavStore.regenerateOperatorToken(op.id);
            if (!res.ok) {
              toast('Rotation Failed', res.error || 'Could not regenerate token.', 'danger');
              return;
            }
            render(container);
            showIssuedTokenModal(op.name, op.deskCode, res.rawToken);
          }
        });
      });
    });

    container.querySelectorAll('[data-revoke-op]').forEach(btn => {
      btn.addEventListener('click', () => {
        const op = ops.find(x => x.id === btn.dataset.revokeOp);
        confirmDialog({
          title: 'Revoke Operator Token',
          message: `Revoking ${op.name}'s active token will immediately deny desk access.`,
          confirmLabel: 'Revoke Token',
          danger: true,
          onConfirm: async () => {
            const res = await window.UtsavStore.revokeOperatorToken(op.id);
            if (!res.ok) {
              toast('Revoke Failed', res.error || 'Could not revoke token.', 'danger');
              return;
            }
            toast('Token Revoked', `${op.name}'s QR link is now disabled.`, 'warning');
            render(container);
          }
        });
      });
    });

    container.querySelectorAll('[data-del-op]').forEach(btn => {
      btn.addEventListener('click', () => {
        const op = ops.find(x => x.id === btn.dataset.delOp);
        const regCount = regs.filter(r => r.operatorId === op.id).length;
        confirmDialog({
          title: 'Delete Operator',
          message: `Permanently delete ${op.name} (${op.deskCode})? All QR links for this desk will stop working immediately. ${regCount > 0 ? `${regCount} existing registration record(s) will remain safely preserved.` : ''}`.trim(),
          confirmLabel: 'Delete Operator',
          danger: true,
          onConfirm: async () => {
            const res = await window.UtsavStore.deleteOperator(op.id);
            if (!res.ok) {
              toast('Delete Failed', res.error || 'Could not delete operator.', 'danger');
              return;
            }
            toast('Operator Deleted', `${op.name} (${op.deskCode}) was removed.`, 'warning');
            render(container);
          }
        });
      });
    });
  }

  function openAddOperatorModal(onSaved) {
    const isDemo = window.UtsavStore.isDemoMode();
    const fest = window.UtsavStore.getActiveFestival();
    const existingCodes = new Set(
      (fest ? window.UtsavStore.getOperators(fest.id) : []).map(o => String(o.deskCode || '').toUpperCase())
    );
    let nextNum = existingCodes.size + 1;
    while (existingCodes.has(`DESK-${String(nextNum).padStart(2, '0')}`)) nextNum++;
    const suggestedCode = `DESK-${String(nextNum).padStart(2, '0')}`;

    const modal = openModal({
      title: 'Add Registration Operator',
      bodyHtml: `
        <form id="op-form" class="form-grid">
          <div class="form-group span-full">
            <label class="form-label">Operator Account Email ${isDemo ? '(Optional in Demo)' : '<span class="req">*</span>'}</label>
            <input type="email" name="email" class="form-control" ${isDemo ? '' : 'required'} placeholder="operator@festival.org">
            <span class="form-hint">Must match their authenticated Supabase user account to enforce identity binding.</span>
          </div>
          <div class="form-group span-full">
            <label class="form-label">Operator Full Name <span class="req">*</span></label>
            <input type="text" name="name" class="form-control" required placeholder="e.g. Debashis Banerjee">
          </div>
          <div class="form-group">
            <label class="form-label">Desk Code <span class="req">*</span></label>
            <input type="text" name="deskCode" class="form-control mono" required placeholder="${suggestedCode}">
          </div>
          <div class="form-group">
            <label class="form-label">Phone Number</label>
            <input type="tel" name="phone" class="form-control" placeholder="+91 98300 00000">
          </div>
          <div class="form-group span-full">
            <label class="form-label">Token Expiration Date</label>
            <input type="date" name="expiresAt" class="form-control" value="2026-04-30">
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="op-cancel">Cancel</button>
        <button type="submit" form="op-form" id="op-submit" class="btn btn-primary">Create Operator & Generate QR</button>
      `
    });
    modal.querySelector('#op-cancel').addEventListener('click', closeModal);
    modal.querySelector('#op-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const subBtn = modal.querySelector('#op-submit');
      subBtn.disabled = true;
      subBtn.textContent = 'Creating...';

      const res = await window.UtsavStore.saveOperator({
        email: String(fd.get('email') || '').trim(),
        name: String(fd.get('name') || '').trim(),
        deskCode: String(fd.get('deskCode') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        expiresAt: fd.get('expiresAt')
      });

      if (!res.ok) {
        subBtn.disabled = false;
        subBtn.textContent = 'Create Operator & Generate QR';
        const rawErr = String(res.error || 'Could not create operator.');
        const friendlyErr = rawErr.includes('uq_festival_operator_code')
          ? `Desk Code "${String(fd.get('deskCode') || '').trim().toUpperCase()}" already exists in this festival. Use a unique Desk Code (e.g. ${suggestedCode}), or Regenerate/Delete the existing card.`
          : rawErr;
        toast('Operator Error', friendlyErr, 'danger');
        return;
      }
      closeModal();
      if (onSaved) onSaved();
      showIssuedTokenModal(fd.get('name').trim(), fd.get('deskCode').trim(), res.rawToken);
    });
  }

  return { render };
})();
