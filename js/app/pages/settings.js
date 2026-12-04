window.UtsavPages = window.UtsavPages || {};

window.UtsavPages.settings = (function () {
  const { escapeHtml, validateUpiId, validatePayeeName, buildUpiPaymentUri } = window.UtsavHelpers;
  const { icon, confirmDialog, toast } = window.UtsavUI;

  function render(container) {
    const fest = window.UtsavStore.getActiveFestival();
    const user = window.UtsavStore.getState().currentUser || { name: 'Main Controller', email: '', role: 'Main Controller' };
    const theme = window.UtsavStore.getTheme();
    const isDemo = window.UtsavStore.isDemoMode();

    const upiPreview = fest.upiId
      ? buildUpiPaymentUri({ upiId: fest.upiId, payeeName: fest.upiPayeeName, amount: 50, note: `${fest.code} Verification Test` })
      : null;
    const donationPreview = fest.donationUpiId
      ? buildUpiPaymentUri({ upiId: fest.donationUpiId, payeeName: fest.donationPayeeName, allowOpenAmount: true, note: `${fest.shortName || fest.code} Donation` })
      : null;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Settings</h1>
          <p class="page-subtitle">Configure festival metadata, Committee UPI payment settings, competition limits, and appearance</p>
        </div>
        ${isDemo ? `
          <div class="page-actions">
            <button type="button" class="btn btn-danger-outline" id="btn-reset-demo-data">
              ${icon('rotate-ccw')} Reset Demo Data
            </button>
          </div>
        ` : ''}
      </div>

      <form id="settings-form" class="grid-2">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Festival & Committee UPI Settings</h3>
              <p class="card-subtitle">Saved UPI ID & Payee Display Name apply immediately across all registration QRs</p>
            </div>
          </div>
          <div class="card-body form-grid">
            <div class="form-group span-full">
              <label class="form-label">Festival Full Name <span class="req">*</span></label>
              <input type="text" name="name" id="settings-fest-name" class="form-control" required value="${escapeHtml(fest.name)}">
              <span class="form-hint" id="settings-live-slug-hint">Live URL slug: <code class="mono">?festival=${escapeHtml(fest.publicSlug || '')}</code> (auto-updates when Festival Full Name is renamed)</span>
            </div>
            <div class="form-group">
              <label class="form-label">Short Label <span class="req">*</span></label>
              <input type="text" name="shortName" class="form-control" required value="${escapeHtml(fest.shortName)}">
            </div>
            <div class="form-group">
              <label class="form-label">Reference Date</label>
              <input type="date" name="referenceDate" class="form-control" required value="${escapeHtml(fest.referenceDate)}">
            </div>
            <div class="form-group span-full">
              <label class="form-label">Venue</label>
              <input type="text" name="venue" class="form-control" value="${escapeHtml(fest.venue)}">
            </div>
            <div class="form-group">
              <label class="form-label">Committee UPI ID</label>
              <input type="text" name="upiId" id="settings-upi-id" class="form-control mono" placeholder="e.g. committee@okaxis" value="${escapeHtml(fest.upiId || '')}">
              <span class="form-hint">VPA format: handle@bank (leave blank only if UPI is not accepted).</span>
            </div>
            <div class="form-group">
              <label class="form-label">Payee Display Name</label>
              <input type="text" name="upiPayeeName" id="settings-upi-payee" class="form-control" placeholder="e.g. Basantotsav Sports Committee" value="${escapeHtml(fest.upiPayeeName || '')}">
              <span class="form-hint">Displayed in UPI payment apps & QR screens.</span>
            </div>

            <div class="form-group span-full">
              ${upiPreview && upiPreview.ok ? `
                <div style="display:flex; align-items:center; gap:12px; padding:10px 12px; border-radius:var(--radius-md); background:var(--bg-surface-subtle); border:1px solid var(--border-subtle);">
                  <div class="qr-frame" style="padding:6px;"><canvas id="settings-upi-qr-preview"></canvas></div>
                  <div style="font-size:0.8125rem;">
                    <div style="font-weight:600; color:var(--success-text);">Active UPI QR Ready</div>
                    <div>Payee: <strong>${escapeHtml(upiPreview.payeeName)}</strong></div>
                    <div class="mono" style="font-size:0.75rem; color:var(--text-secondary);">${escapeHtml(upiPreview.upiId)}</div>
                  </div>
                </div>
              ` : `
                <div style="padding:10px 12px; border-radius:var(--radius-md); background:var(--warning-subtle); color:var(--warning-text); border:1px solid var(--warning-border); font-size:0.8125rem;">
                  <strong>UPI Warning:</strong> ${fest.upiId ? escapeHtml(upiPreview?.error || 'Invalid UPI configuration') : 'No Committee UPI ID saved. Operators cannot accept UPI QR payments until UPI ID and Payee Display Name are configured.'}
                </div>
              `}
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Registration & Heat Rules</h3>
              <p class="card-subtitle">Operational thresholds enforced server-side for desk registration and heats</p>
            </div>
          </div>
          <div class="card-body form-grid">
            <div class="form-group span-full">
              <label class="switch">
                <input type="checkbox" name="allowRegistration" ${fest.allowRegistration ? 'checked' : ''}>
                <span class="switch-track"></span>
                <span>Allow New Registrations (Desk & Admin)</span>
              </label>
            </div>
            <div class="form-group">
              <label class="form-label">Max Competitions / Participant</label>
              <input type="number" name="maxCompetitionsPerParticipant" class="form-control" min="1" max="20" value="${fest.maxCompetitionsPerParticipant}">
            </div>
            <div class="form-group">
              <label class="form-label">Default Heat Capacity</label>
              <input type="number" name="defaultHeatCapacity" class="form-control" min="2" max="32" value="${fest.defaultHeatCapacity}">
            </div>
            <div class="form-group span-full">
              <label class="form-label">Advancement Rule</label>
              <select name="advancementRule" class="form-select">
                <option value="top_3" ${fest.advancementRule === 'top_3' ? 'selected' : ''}>Top 3 per Heat Advance (Default)</option>
                <option value="top_2" ${fest.advancementRule === 'top_2' ? 'selected' : ''}>Top 2 per Heat Advance</option>
                <option value="fastest_8" ${fest.advancementRule === 'fastest_8' ? 'selected' : ''}>Fastest 8 Overall</option>
              </select>
            </div>
          </div>
          <div class="card-footer">
            <span id="settings-save-status" style="font-size:0.75rem; color:var(--text-muted);">Saves directly to festival configuration.</span>
            <button type="submit" id="btn-save-settings" class="btn btn-primary">Save Settings</button>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Public Result Donation QR</h3>
              <p class="card-subtitle">Separate from Fee Collector UPI — displayed on Public Live Result View so supporters can donate any amount</p>
            </div>
          </div>
          <div class="card-body form-grid">
            <div class="form-group span-full">
              <label class="form-label">Donation Card Title</label>
              <input type="text" name="donationTitle" class="form-control" placeholder="e.g. Support Club & Prize Fund" value="${escapeHtml(fest.donationTitle || 'Festival Donation Fund')}">
            </div>
            <div class="form-group">
              <label class="form-label">Donation UPI ID (Separate Account)</label>
              <input type="text" name="donationUpiId" id="settings-donation-upi-id" class="form-control mono" placeholder="e.g. club.donation@okicici" value="${escapeHtml(fest.donationUpiId || '')}">
              <span class="form-hint">Must be separate if you want donations isolated from Entry Fee collections.</span>
            </div>
            <div class="form-group">
              <label class="form-label">Donation Payee Display Name</label>
              <input type="text" name="donationPayeeName" id="settings-donation-payee" class="form-control" placeholder="e.g. Basantotsav Welfare Fund" value="${escapeHtml(fest.donationPayeeName || '')}">
              <span class="form-hint">Shown above the Donation QR on Live Public Results.</span>
            </div>
            <div class="form-group span-full">
              ${donationPreview && donationPreview.ok ? `
                <div style="display:flex; align-items:center; gap:12px; padding:10px 12px; border-radius:var(--radius-md); background:var(--bg-surface-subtle); border:1px solid var(--border-subtle);">
                  <div class="qr-frame" style="padding:6px;"><canvas id="settings-donation-qr-preview"></canvas></div>
                  <div style="font-size:0.8125rem;">
                    <div style="font-weight:600; color:var(--success-text);">Public Donation QR Active (Open Amount)</div>
                    <div>Payee: <strong>${escapeHtml(donationPreview.payeeName)}</strong></div>
                    <div class="mono" style="font-size:0.75rem; color:var(--text-secondary);">${escapeHtml(donationPreview.upiId)}</div>
                  </div>
                </div>
              ` : `
                <div style="padding:10px 12px; border-radius:var(--radius-md); background:var(--bg-surface-subtle); border:1px dashed var(--border-subtle); font-size:0.8125rem; color:var(--text-secondary);">
                  ${fest.donationUpiId ? escapeHtml(donationPreview?.error || 'Invalid Donation UPI details') : 'Optional: Add a separate Donation UPI ID and Payee Name to show a voluntary donation QR on Public Live Results.'}
                </div>
              `}
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Controller Profile</h3>
          </div>
          <div class="card-body detail-list">
            <div class="detail-row"><span class="detail-key">Name</span><span class="detail-val">${escapeHtml(user.name)}</span></div>
            <div class="detail-row"><span class="detail-key">Email</span><span class="detail-val mono">${escapeHtml(user.email || '—')}</span></div>
            <div class="detail-row"><span class="detail-key">Festival Scope Role</span><span class="detail-val"><span class="badge badge-accent">${escapeHtml(user.role)}</span></span></div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Appearance & Interface</h3>
          </div>
          <div class="card-body" style="display:flex; flex-direction:column; gap:14px;">
            <div style="display:flex; align-items:center; justify-content:space-between;">
              <div>
                <div style="font-weight:500; font-size:0.875rem;">Color Theme</div>
                <div style="font-size:0.8125rem; color:var(--text-secondary);">Switch between crisp Light mode and Obsidian Dark mode</div>
              </div>
              <button type="button" class="btn btn-secondary" id="settings-theme-btn">
                ${icon(theme === 'dark' ? 'sun' : 'moon')} ${theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
              </button>
            </div>
          </div>
        </div>
      </form>
    `;

    if (upiPreview && upiPreview.ok) {
      const qrCan = container.querySelector('#settings-upi-qr-preview');
      if (qrCan) window.UtsavQR.renderToCanvas(qrCan, upiPreview.uri, { size: 88 });
    }

    if (donationPreview && donationPreview.ok) {
      const donCan = container.querySelector('#settings-donation-qr-preview');
      if (donCan) window.UtsavQR.renderToCanvas(donCan, donationPreview.uri, { size: 88 });
    }

    const nameInput = container.querySelector('#settings-fest-name');
    const slugHintEl = container.querySelector('#settings-live-slug-hint');
    if (nameInput && slugHintEl) {
      nameInput.addEventListener('input', () => {
        const typed = nameInput.value.trim();
        const previewSlug = typed === fest.name
          ? (fest.publicSlug || '')
          : (typed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 55) || fest.publicSlug || '');
        slugHintEl.innerHTML = `Live URL slug: <code class="mono">?festival=${escapeHtml(previewSlug)}</code> (auto-updates when Festival Full Name is saved)`;
      });
    }

    container.querySelector('#settings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const upiVal = String(fd.get('upiId') || '').trim();
      const payeeVal = String(fd.get('upiPayeeName') || '').trim();
      const donUpiVal = String(fd.get('donationUpiId') || '').trim();
      const donPayeeVal = String(fd.get('donationPayeeName') || '').trim();
      const donTitleVal = String(fd.get('donationTitle') || '').trim() || 'Festival Donation Fund';

      if (upiVal !== '') {
        const uChk = validateUpiId(upiVal);
        if (!uChk.valid) {
          toast('Invalid UPI ID', uChk.error, 'danger');
          return;
        }
        const pChk = validatePayeeName(payeeVal);
        if (!pChk.valid) {
          toast('Invalid Payee Name', pChk.error, 'danger');
          return;
        }
      }

      if (donUpiVal !== '') {
        const duChk = validateUpiId(donUpiVal);
        if (!duChk.valid) {
          toast('Invalid Donation UPI ID', duChk.error, 'danger');
          return;
        }
        const dpChk = validatePayeeName(donPayeeVal);
        if (!dpChk.valid) {
          toast('Invalid Donation Payee Name', dpChk.error, 'danger');
          return;
        }
      }

      const saveBtn = container.querySelector('#btn-save-settings');
      const statusEl = container.querySelector('#settings-save-status');
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';
      if (statusEl) statusEl.textContent = 'Saving settings to database...';

      const res = await window.UtsavStore.updateFestivalSettings(fest.id, {
        name: String(fd.get('name') || '').trim(),
        shortName: String(fd.get('shortName') || '').trim(),
        referenceDate: fd.get('referenceDate'),
        venue: String(fd.get('venue') || '').trim(),
        upiId: upiVal,
        upiPayeeName: payeeVal,
        donationUpiId: donUpiVal,
        donationPayeeName: donPayeeVal,
        donationTitle: donTitleVal,
        allowRegistration: fd.get('allowRegistration') === 'on',
        maxCompetitionsPerParticipant: Number(fd.get('maxCompetitionsPerParticipant')),
        defaultHeatCapacity: Number(fd.get('defaultHeatCapacity')),
        advancementRule: fd.get('advancementRule')
      });

      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Settings';

      if (!res || !res.ok) {
        if (statusEl) statusEl.textContent = res?.error || 'Failed to save settings.';
        toast('Save Failed', res?.error || 'Database rejected settings update.', 'danger');
        return;
      }

      if (res.schemaWarning) {
        toast('Donation SQL Migration Needed', res.schemaWarning, 'warning', 7000);
      } else {
        toast('Settings Saved', 'Festival settings, Fee UPI, and Donation QR details saved cleanly.', 'success');
      }
      window.UtsavMain.refreshShellHeader();
      render(container);
    });

    container.querySelector('#settings-theme-btn').addEventListener('click', () => {
      window.UtsavMain.handleThemeToggle();
      render(container);
    });

    container.querySelector('#btn-reset-demo-data')?.addEventListener('click', () => {
      confirmDialog({
        title: 'Reset Prototype Demo Data',
        message: 'Restore all demo festivals, registrations, heats, results, and payments back to the clean initial sample dataset?',
        confirmLabel: 'Reset Data',
        danger: true,
        onConfirm: () => {
          window.UtsavStore.resetDemoData();
          toast('Demo Data Restored', 'All sample records reset.', 'success');
          window.UtsavMain.refreshShellHeader();
          render(container);
        }
      });
    });
  }

  return { render };
})();
