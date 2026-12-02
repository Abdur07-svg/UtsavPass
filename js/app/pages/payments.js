/**
 * Screen I: Payment Management & Collection History
 * Operator-confirmed payments immediately appear as Paid without needing Controller approval.
 * Controller reviews collection totals by method and retains authorized Refund controls.
 */
window.UtsavPages = window.UtsavPages || {};

window.UtsavPages.payments = (function () {
  const { escapeHtml, formatCurrency, formatDateTime } = window.UtsavHelpers;
  const { icon, statusBadge, openModal, closeModal, openDrawer, confirmDialog, toast, emptyState } = window.UtsavUI;

  let filter = { search: '', status: 'all' };

  function formatMethod(method) {
    const map = { cash: 'Cash', upi: 'UPI', upi_qr: 'UPI', bank_transfer: 'Bank Transfer', other: 'Other' };
    return map[method] || method || '—';
  }

  function render(container) {
    const fest = window.UtsavStore.getActiveFestival();
    const payments = window.UtsavStore.getPayments(fest.id);
    const parts = window.UtsavStore.getParticipants(fest.id);
    const comps = window.UtsavStore.getCompetitions(fest.id);

    const paidRows = payments.filter(p => p.status === 'paid');
    const sumByMethod = (mList) => paidRows.filter(p => mList.includes(p.method)).reduce((s, p) => s + Number(p.amount), 0);

    const totalCollected = paidRows.reduce((s, p) => s + Number(p.amount), 0);
    const cashCollected = sumByMethod(['cash']);
    const upiCollected = sumByMethod(['upi', 'upi_qr']);
    const bankCollected = sumByMethod(['bank_transfer']);
    const otherCollected = sumByMethod(['other']);

    const pendingList = payments.filter(p => p.status === 'pending');
    const pendingSum = pendingList.reduce((s, p) => s + Number(p.amount), 0);

    const enriched = payments.map(p => {
      const part = parts.find(x => x.id === p.participantId);
      const comp = comps.find(x => x.id === p.competitionId);
      return {
        ...p,
        participantName: part ? part.name : 'Unknown',
        bibNumber: part ? part.bibNumber : '—',
        competitionName: comp ? comp.name : '—',
        displayTime: p.collectedAt || p.createdAt
      };
    });

    const filtered = enriched.filter(p => {
      if (filter.status !== 'all' && p.status !== filter.status) return false;
      if (filter.search) {
        const q = filter.search.toLowerCase();
        if (
          !p.participantName.toLowerCase().includes(q) &&
          !p.regNumber.toLowerCase().includes(q) &&
          !(p.collectedBy || '').toLowerCase().includes(q) &&
          !(p.transactionRef || '').toLowerCase().includes(q)
        ) return false;
      }
      return true;
    });

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Payments & Collection Ledger</h1>
          <p class="page-subtitle">Operator-confirmed fee collections (live automatically — no separate approval step needed)</p>
        </div>
      </div>

      <!-- 6 Collection Breakdown KPIs -->
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Total Collected</span><span class="kpi-icon emerald">${icon('check-circle')}</span></div>
          <div class="kpi-value">${formatCurrency(totalCollected)}</div>
          <div class="kpi-meta">${paidRows.length} Paid entries</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Cash Collected</span><span class="kpi-icon indigo">${icon('credit-card')}</span></div>
          <div class="kpi-value">${formatCurrency(cashCollected)}</div>
          <div class="kpi-meta">Desk cash</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">UPI Collected</span><span class="kpi-icon info">${icon('qr-code')}</span></div>
          <div class="kpi-value">${formatCurrency(upiCollected)}</div>
          <div class="kpi-meta">UPI payments</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Bank Transfer</span><span class="kpi-icon indigo">${icon('layers')}</span></div>
          <div class="kpi-value">${formatCurrency(bankCollected)}</div>
          <div class="kpi-meta">NEFT / IMPS</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Other Payments</span><span class="kpi-icon neutral">${icon('info')}</span></div>
          <div class="kpi-value">${formatCurrency(otherCollected)}</div>
          <div class="kpi-meta">Misc methods</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Total Pending</span><span class="kpi-icon amber">${icon('clock')}</span></div>
          <div class="kpi-value">${formatCurrency(pendingSum)}</div>
          <div class="kpi-meta">${pendingList.length} uncollected</div>
        </div>
      </div>

      <div class="card">
        <div class="toolbar" style="flex-direction:column; align-items:stretch; gap:10px;">
          <div class="input-icon-wrap">
            ${icon('search')}
            <input type="text" id="pay-search" class="form-control" placeholder="Search participant, Reg #, operator, or ref..." value="${escapeHtml(filter.search)}">
          </div>
          <div class="chips-scroller">
            ${[
              ['all', 'All'],
              ['paid', `Paid (${paidRows.length})`],
              ['pending', `Pending (${pendingList.length})`],
              ['refunded', 'Refunded']
            ].map(([val, lbl]) => `
              <button type="button" class="filter-chip ${filter.status === val ? 'active' : ''}" data-pay-filter="${val}">${lbl}</button>
            `).join('')}
          </div>
        </div>

        ${filtered.length === 0 ? emptyState({
          iconName: 'credit-card',
          title: 'No matching payment records',
          desc: 'Free competitions have status Not Required and do not create fee transactions.'
        }) : `
          <div class="table-wrap desktop-table-only">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Reg #</th>
                  <th>Participant</th>
                  <th>Competition</th>
                  <th>Amount</th>
                  <th>Method</th>
                  <th>Date & Time</th>
                  <th>Collected By</th>
                  <th>Status</th>
                  <th style="text-align:right;">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map(p => `
                  <tr>
                    <td class="mono" style="font-size:0.8125rem;">${escapeHtml(p.regNumber)}</td>
                    <td><div class="cell-primary">${escapeHtml(p.participantName)}</div><div class="cell-sub mono">${escapeHtml(p.bibNumber)}</div></td>
                    <td>${escapeHtml(p.competitionName)}</td>
                    <td class="tabular-nums" style="font-weight:600;">${formatCurrency(p.amount)}</td>
                    <td>
                      <div style="font-weight:500; font-size:0.8125rem;">${escapeHtml(formatMethod(p.method))}</div>
                      <div class="cell-sub mono">${escapeHtml(p.transactionRef || '—')}</div>
                    </td>
                    <td style="font-size:0.8125rem; color:var(--text-secondary);">${formatDateTime(p.displayTime)}</td>
                    <td style="font-size:0.8125rem;">${escapeHtml(p.collectedBy || 'Not collected yet')}</td>
                    <td>${statusBadge(p.status)}</td>
                    <td>
                      <div class="table-actions">
                        ${p.status === 'pending' ? `<button type="button" class="btn btn-sm btn-success" data-pay-collect="${p.id}">Record Paid</button>` : ''}
                        ${p.status === 'paid' ? `<button type="button" class="btn btn-sm btn-secondary" data-pay-refund="${p.id}">Refund</button>` : ''}
                        <button type="button" class="btn btn-sm btn-ghost" data-pay-detail="${p.id}">History</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <div class="mobile-cards-list">
            ${filtered.map(p => `
              <div class="mobile-item-card">
                <div class="mobile-item-top">
                  <div>
                    <div class="cell-primary">${escapeHtml(p.participantName)}</div>
                    <div class="cell-sub">${escapeHtml(p.competitionName)} · <span class="mono">${escapeHtml(p.regNumber)}</span></div>
                  </div>
                  <div style="text-align:right;">
                    <div style="font-weight:700; font-size:0.9375rem;" class="tabular-nums">${formatCurrency(p.amount)}</div>
                    ${statusBadge(p.status)}
                  </div>
                </div>
                <div class="cell-sub">Method: <strong>${escapeHtml(formatMethod(p.method))}</strong> · ${formatDateTime(p.displayTime)}</div>
                <div class="cell-sub">Collected by: ${escapeHtml(p.collectedBy || 'Pending collection')}</div>
                <div class="mobile-item-actions">
                  <div style="display:flex; gap:6px;">
                    ${p.status === 'pending' ? `<button type="button" class="btn btn-sm btn-success" data-pay-collect="${p.id}">Record Paid</button>` : ''}
                    ${p.status === 'paid' ? `<button type="button" class="btn btn-sm btn-secondary" data-pay-refund="${p.id}">Refund</button>` : ''}
                  </div>
                  <button type="button" class="btn btn-sm btn-ghost" data-pay-detail="${p.id}">History</button>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;

    container.querySelector('#pay-search').addEventListener('input', (e) => {
      filter.search = e.target.value;
      render(container);
      const inp = container.querySelector('#pay-search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    container.querySelectorAll('[data-pay-filter]').forEach(chip => {
      chip.addEventListener('click', () => { filter.status = chip.dataset.payFilter; render(container); });
    });

    container.querySelectorAll('[data-pay-collect]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pay = enriched.find(x => x.id === btn.dataset.payCollect);
        const modal = openModal({
          title: 'Record Fee Collection',
          size: 'modal-sm',
          bodyHtml: `
            <p style="font-size:0.875rem; color:var(--text-secondary); margin-bottom:12px;">Collect <strong>${formatCurrency(pay.amount)}</strong> from <strong>${escapeHtml(pay.participantName)}</strong>.</p>
            <div class="form-group" style="margin-bottom:10px;">
              <label class="form-label">Method</label>
              <select id="col-method" class="form-select">
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Reference (Optional)</label>
              <input type="text" id="col-ref" class="form-control mono" value="${escapeHtml(pay.transactionRef || '')}">
            </div>
          `,
          footerHtml: `
            <button type="button" class="btn btn-secondary" id="col-cancel">Cancel</button>
            <button type="button" class="btn btn-success" id="col-confirm">Confirm Paid</button>
          `
        });
        modal.querySelector('#col-cancel').addEventListener('click', closeModal);
        modal.querySelector('#col-confirm').addEventListener('click', async () => {
          const m = modal.querySelector('#col-method').value;
          const r = modal.querySelector('#col-ref').value.trim();
          const btnEl = modal.querySelector('#col-confirm');
          btnEl.disabled = true;
          btnEl.textContent = 'Saving...';
          const res = await window.UtsavStore.transitionPayment(pay.id, 'collect', r, `Collected via ${formatMethod(m)}.`, m);
          if (!res.ok) {
            btnEl.disabled = false;
            btnEl.textContent = 'Confirm Paid';
            toast('Error', res.error, 'danger');
            return;
          }
          closeModal();
          toast('Payment Recorded', `${pay.regNumber} is now Paid.`, 'success');
          render(container);
        });
      });
    });

    container.querySelectorAll('[data-pay-refund]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pay = enriched.find(x => x.id === btn.dataset.payRefund);
        confirmDialog({
          title: 'Authorize Refund',
          message: `Refund ${formatCurrency(pay.amount)} for ${pay.participantName} (${pay.regNumber})?`,
          confirmLabel: 'Confirm Refund',
          danger: true,
          onConfirm: async () => {
            const res = await window.UtsavStore.transitionPayment(pay.id, 'refund', null, 'Refund authorized by Main Controller.');
            if (!res.ok) {
              toast('Refund Error', res.error || 'Could not refund payment.', 'danger');
              return;
            }
            toast('Refund Recorded', `${pay.regNumber} marked Refunded.`, 'info');
            render(container);
          }
        });
      });
    });

    container.querySelectorAll('[data-pay-detail]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pay = enriched.find(x => x.id === btn.dataset.payDetail);
        openDrawer({
          title: `Collection Record · ${pay.regNumber}`,
          subtitle: `${pay.participantName} — ${pay.competitionName}`,
          bodyHtml: `
            <div class="detail-list">
              <div class="detail-row"><span class="detail-key">Status</span><span class="detail-val">${statusBadge(pay.status)}</span></div>
              <div class="detail-row"><span class="detail-key">Amount</span><span class="detail-val">${formatCurrency(pay.amount)}</span></div>
              <div class="detail-row"><span class="detail-key">Payment Method</span><span class="detail-val">${escapeHtml(formatMethod(pay.method))}</span></div>
              ${pay.payeeUpiId ? `<div class="detail-row"><span class="detail-key">Payee UPI ID</span><span class="detail-val mono">${escapeHtml(pay.payeeUpiId)}</span></div>` : ''}
              <div class="detail-row"><span class="detail-key">Transaction Ref</span><span class="detail-val mono">${escapeHtml(pay.transactionRef || '—')}</span></div>
              <div class="detail-row"><span class="detail-key">Collected By</span><span class="detail-val">${escapeHtml(pay.collectedBy || 'Not collected yet')}</span></div>
              <div class="detail-row"><span class="detail-key">Collection Timestamp</span><span class="detail-val">${pay.collectedAt ? formatDateTime(pay.collectedAt) : '—'}</span></div>
              ${pay.refundedBy ? `<div class="detail-row"><span class="detail-key">Refunded By</span><span class="detail-val">${escapeHtml(pay.refundedBy)} (${formatDateTime(pay.refundedAt)})</span></div>` : ''}
              <div class="detail-row"><span class="detail-key">Notes</span><span class="detail-val">${escapeHtml(pay.notes || '—')}</span></div>
            </div>
          `,
          footerHtml: `<button type="button" class="btn btn-secondary" style="width:100%;" onclick="window.UtsavUI.closeDrawer()">Close</button>`
        });
      });
    });
  }

  return { render };
})();
