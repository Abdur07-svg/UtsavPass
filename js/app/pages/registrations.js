window.UtsavPages = window.UtsavPages || {};

window.UtsavPages.registrations = (function () {
  const { escapeHtml, formatCurrency, formatDateTime, exportToCsv, sortItems, validateOptionalPhone, buildUpiPaymentUri } = window.UtsavHelpers;
  const { icon, statusBadge, openModal, closeModal, openDrawer, toast, emptyState, paginationHtml } = window.UtsavUI;

  let state = {
    search: '',
    competitionId: 'all',
    paymentStatus: 'all',
    operatorId: 'all',
    sortKey: 'registeredAt',
    sortDir: 'desc',
    page: 1,
    pageSize: 8
  };

  function render(container) {
    const fest = window.UtsavStore.getActiveFestival();
    const comps = window.UtsavStore.getCompetitions(fest.id);
    const cats = window.UtsavStore.getCategories(fest.id);
    const parts = window.UtsavStore.getParticipants(fest.id);
    const ops = window.UtsavStore.getOperators(fest.id);
    const allRegs = window.UtsavStore.getRegistrations(fest.id);

    const enriched = allRegs.map(r => {
      const part = parts.find(p => p.id === r.participantId);
      const comp = comps.find(c => c.id === r.competitionId);
      const cat = cats.find(ct => ct.id === r.categoryId);
      const op = ops.find(o => o.id === r.operatorId);
      return {
        ...r,
        participantName: part ? part.name : 'Unknown',
        teamMembers: Array.isArray(part?.teamMembers) ? part.teamMembers : [],
        bibNumber: part ? part.bibNumber : '—',
        competitionName: comp ? comp.name : '—',
        categoryName: cat ? cat.name : '—',
        operatorName: op ? op.name : 'Controller Direct'
      };
    });

    let filtered = enriched.filter(r => {
      if (state.search) {
        const q = state.search.toLowerCase();
        if (
          !r.regNumber.toLowerCase().includes(q) &&
          !r.participantName.toLowerCase().includes(q) &&
          !r.bibNumber.toLowerCase().includes(q)
        ) return false;
      }
      if (state.competitionId !== 'all' && r.competitionId !== state.competitionId) return false;
      if (state.paymentStatus !== 'all' && r.paymentStatus !== state.paymentStatus) return false;
      if (state.operatorId !== 'all' && r.operatorId !== state.operatorId) return false;
      return true;
    });

    filtered = sortItems(filtered, state.sortKey, state.sortDir);

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    const paged = filtered.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);
    const sortArrow = (k) => state.sortKey === k ? (state.sortDir === 'asc' ? ' ↑' : ' ↓') : '';

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Registrations</h1>
          <p class="page-subtitle">${total} entries · ${escapeHtml(fest.shortName)}</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-secondary" id="btn-export-regs-csv">
            ${icon('download')} <span class="desktop-only-block">Export</span> CSV
          </button>
          <button type="button" class="btn btn-primary" id="btn-new-registration">
            ${icon('plus')} New Registration
          </button>
        </div>
      </div>

      <div class="card">
        <div class="toolbar" style="flex-direction:column; align-items:stretch; gap:10px;">
          <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
            <div class="input-icon-wrap" style="flex:1 1 220px;">
              ${icon('search')}
              <input type="text" id="reg-search" class="form-control" placeholder="Search Reg #, Bib, or Participant..." value="${escapeHtml(state.search)}">
            </div>
            <select id="reg-filter-comp" class="form-select toolbar-select" style="flex:0 1 180px;">
              <option value="all">All Competitions</option>
              ${comps.map(c => `<option value="${c.id}" ${state.competitionId === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
            </select>
            <select id="reg-filter-op" class="form-select toolbar-select desktop-only-block" style="flex:0 1 170px;">
              <option value="all">All Operators</option>
              ${ops.map(o => `<option value="${o.id}" ${state.operatorId === o.id ? 'selected' : ''}>${escapeHtml(o.name)}</option>`).join('')}
            </select>
          </div>
          <div class="chips-scroller">
            ${[
              ['all', 'All'],
              ['paid', 'Paid'],
              ['pending', 'Pending'],
              ['not_required', 'Not Required'],
              ['refunded', 'Refunded']
            ].map(([val, lbl]) => `
              <button type="button" class="filter-chip ${state.paymentStatus === val ? 'active' : ''}" data-pay-chip="${val}">${lbl}</button>
            `).join('')}
          </div>
        </div>

        ${paged.length === 0 ? emptyState({
          iconName: 'clipboard-list',
          title: 'No registrations found',
          desc: 'Adjust search or status chips, or create a new participant registration.'
        }) : `
          <div class="table-wrap desktop-table-only">
            <table class="data-table">
              <thead>
                <tr>
                  <th class="sortable" data-sort="regNumber">Reg #${sortArrow('regNumber')}</th>
                  <th class="sortable" data-sort="participantName">Participant${sortArrow('participantName')}</th>
                  <th class="sortable" data-sort="competitionName">Competition${sortArrow('competitionName')}</th>
                  <th>Category</th>
                  <th>Operator</th>
                  <th class="sortable" data-sort="registeredAt">Date${sortArrow('registeredAt')}</th>
                  <th>Payment</th>
                  <th style="text-align:right;">Details</th>
                </tr>
              </thead>
              <tbody>
                ${paged.map(r => `
                  <tr>
                    <td class="mono" style="font-size:0.8125rem; font-weight:500;">${escapeHtml(r.regNumber)}</td>
                    <td>
                      <div class="cell-primary">${escapeHtml(r.participantName)}${r.teamMembers.length > 0 ? ` <span class="badge badge-info" style="font-size:0.68rem; margin-left:4px;">Team · ${r.teamMembers.length}</span>` : ''}</div>
                      <div class="cell-sub mono">${escapeHtml(r.bibNumber)}${r.teamMembers.length > 0 ? ` · ${escapeHtml(r.teamMembers.slice(0, 3).join(', '))}${r.teamMembers.length > 3 ? '…' : ''}` : ''}</div>
                    </td>
                    <td>
                      <div class="cell-primary">${escapeHtml(r.competitionName)}</div>
                      <div class="cell-sub">${r.feeSnapshot > 0 ? formatCurrency(r.feeSnapshot) : 'Not Required'}</div>
                    </td>
                    <td>${escapeHtml(r.categoryName)}</td>
                    <td style="font-size:0.8125rem; color:var(--text-secondary);">${escapeHtml(r.operatorName)}</td>
                    <td style="font-size:0.8125rem; color:var(--text-secondary);">${formatDateTime(r.registeredAt)}</td>
                    <td>${statusBadge(r.paymentStatus)}</td>
                    <td style="text-align:right;">
                      <button type="button" class="btn btn-sm btn-secondary" data-reg-detail="${r.id}">View</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <div class="mobile-cards-list">
            ${paged.map(r => `
              <div class="mobile-item-card">
                <div class="mobile-item-top">
                  <div style="min-width:0;">
                    <div class="cell-primary">${escapeHtml(r.participantName)}${r.teamMembers.length > 0 ? ` <span class="badge badge-info" style="font-size:0.68rem; margin-left:4px;">Team · ${r.teamMembers.length}</span>` : ''}</div>
                    <div class="cell-sub mono">${escapeHtml(r.regNumber)} · ${escapeHtml(r.bibNumber)}</div>
                  </div>
                  ${statusBadge(r.paymentStatus)}
                </div>
                <div class="mobile-item-meta">
                  <span><strong>${escapeHtml(r.competitionName)}</strong></span>
                  <span>· ${escapeHtml(r.categoryName)}</span>
                </div>
                <div class="mobile-item-actions">
                  <span style="font-size:0.75rem; color:var(--text-muted);">${r.feeSnapshot > 0 ? formatCurrency(r.feeSnapshot) : 'Free'}</span>
                  <button type="button" class="btn btn-sm btn-secondary" data-reg-detail="${r.id}">Details</button>
                </div>
              </div>
            `).join('')}
          </div>

          ${paginationHtml({ total, page: state.page, pageSize: state.pageSize })}
        `}
      </div>
    `;

    container.querySelector('#reg-search').addEventListener('input', (e) => {
      state.search = e.target.value;
      state.page = 1;
      render(container);
      const inp = container.querySelector('#reg-search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    container.querySelector('#reg-filter-comp').addEventListener('change', (e) => { state.competitionId = e.target.value; state.page = 1; render(container); });
    container.querySelector('#reg-filter-op')?.addEventListener('change', (e) => { state.operatorId = e.target.value; state.page = 1; render(container); });
    container.querySelectorAll('[data-pay-chip]').forEach(chip => {
      chip.addEventListener('click', () => { state.paymentStatus = chip.dataset.payChip; state.page = 1; render(container); });
    });

    container.querySelectorAll('th.sortable').forEach(th => {
      th.addEventListener('click', () => {
        const key = th.dataset.sort;
        if (state.sortKey === key) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        else { state.sortKey = key; state.sortDir = 'asc'; }
        render(container);
      });
    });

    container.querySelectorAll('.page-btn[data-page]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = Number(btn.dataset.page);
        if (p >= 1 && p <= totalPages) { state.page = p; render(container); }
      });
    });

    container.querySelectorAll('[data-reg-detail]').forEach(btn => {
      btn.addEventListener('click', () => openRegistrationDrawer(btn.dataset.regDetail));
    });

    container.querySelector('#btn-export-regs-csv').addEventListener('click', () => {
      const headers = ['Reg Number', 'Bib', 'Participant', 'Age Category', 'Competition', 'Division', 'Fee (INR)', 'Payment Status', 'Operator', 'Registered At'];
      const rows = filtered.map(r => {
        const pt = parts.find(p => p.id === r.participantId);
        return [r.regNumber, r.bibNumber, r.participantName, pt?.ageCategory || '', r.competitionName, r.categoryName, r.feeSnapshot, r.paymentStatus, r.operatorName, formatDateTime(r.registeredAt)];
      });
      exportToCsv(`utsavpass-registrations-${fest.code}.csv`, headers, rows);
      toast('CSV Exported', `Downloaded ${rows.length} registration records.`, 'success');
    });

    container.querySelector('#btn-new-registration').addEventListener('click', () => openWizardModal(() => render(container)));
  }

  function openRegistrationDrawer(regId) {
    const fest = window.UtsavStore.getActiveFestival();
    const reg = window.UtsavStore.getRegistrations(fest.id).find(r => r.id === regId);
    if (!reg) return;
    const part = window.UtsavStore.getParticipants(fest.id).find(p => p.id === reg.participantId);
    const comp = window.UtsavStore.getCompetitions(fest.id).find(c => c.id === reg.competitionId);
    const cat = window.UtsavStore.getCategories(fest.id).find(ct => ct.id === reg.categoryId);
    const op = window.UtsavStore.getOperators(fest.id).find(o => o.id === reg.operatorId);
    const pay = window.UtsavStore.getPayments(fest.id).find(p => p.registrationId === reg.id);

    openDrawer({
      title: reg.regNumber,
      subtitle: `${comp ? comp.name : ''} · ${cat ? cat.name : ''}`,
      bodyHtml: `
        <div class="detail-list">
          <div class="detail-row"><span class="detail-key">${part?.teamMembers?.length ? 'Team / Group' : 'Participant'}</span><span class="detail-val">${escapeHtml(part?.name || '—')} (${escapeHtml(part?.bibNumber || '')})</span></div>
          ${part?.teamMembers?.length ? `<div class="detail-row"><span class="detail-key">Team Members (${part.teamMembers.length})</span><span class="detail-val">${escapeHtml(part.teamMembers.join(', '))}</span></div>` : ''}
          <div class="detail-row"><span class="detail-key">Age Category / Gender</span><span class="detail-val">${escapeHtml(part?.ageCategory || `${part?.age} yrs`)} · ${escapeHtml(part?.gender || '')}</span></div>
          <div class="detail-row"><span class="detail-key">Mobile Number</span><span class="detail-val mono">${escapeHtml(part?.phone || 'Not provided')}</span></div>
          <div class="detail-row"><span class="detail-key">Competition</span><span class="detail-val">${escapeHtml(comp?.name || '—')}</span></div>
          <div class="detail-row"><span class="detail-key">Division</span><span class="detail-val">${escapeHtml(cat?.name || '—')}</span></div>
          <div class="detail-row"><span class="detail-key">Fee</span><span class="detail-val">${reg.feeSnapshot > 0 ? formatCurrency(reg.feeSnapshot) : 'Not Required (₹0)'}</span></div>
          <div class="detail-row"><span class="detail-key">Payment Status</span><span class="detail-val">${statusBadge(reg.paymentStatus)}</span></div>
          ${pay ? `<div class="detail-row"><span class="detail-key">Payment Method</span><span class="detail-val" style="text-transform:uppercase;">${escapeHtml((pay.method || '').replace('_', ' '))}</span></div>` : ''}
          ${pay && pay.payeeUpiId ? `<div class="detail-row"><span class="detail-key">Payee UPI ID</span><span class="detail-val mono">${escapeHtml(pay.payeeUpiId)}</span></div>` : ''}
          ${pay && pay.collectedBy ? `<div class="detail-row"><span class="detail-key">Collected By</span><span class="detail-val">${escapeHtml(pay.collectedBy)}</span></div>` : ''}
          ${pay ? `<div class="detail-row"><span class="detail-key">Transaction Ref</span><span class="detail-val mono">${escapeHtml(pay.transactionRef || '—')}</span></div>` : ''}
          <div class="detail-row"><span class="detail-key">Registered By</span><span class="detail-val">${escapeHtml(op ? `${op.name} (${op.deskCode})` : 'Controller Direct')}</span></div>
          <div class="detail-row"><span class="detail-key">Timestamp</span><span class="detail-val">${formatDateTime(reg.registeredAt)}</span></div>
        </div>
      `,
      footerHtml: `
        <div style="display:flex; gap:8px; width:100%;">
          <button type="button" class="btn btn-secondary" style="flex:1;" onclick="window.UtsavUI.closeDrawer()">Close</button>
          <button type="button" class="btn btn-primary" id="drawer-repeat-reg" style="flex:1;">Repeat Player</button>
        </div>
      `
    });
    document.getElementById('drawer-repeat-reg')?.addEventListener('click', () => {
      window.UtsavUI.closeDrawer();
      openWizardModal(null, {
        name: part?.name || '',
        phone: part?.phone || '',
        ageCategoryId: part?.ageCategoryId || '',
        gender: part?.gender === 'female' ? 'female' : 'male',
        village: part?.village || '',
        competitionIds: reg.competitionId ? [reg.competitionId] : []
      });
    });
  }

  function openWizardModal(onDone, initialPrefill = null) {
    const fest = window.UtsavStore.getActiveFestival();
    const comps = window.UtsavStore.getCompetitions(fest.id).filter(c => c.status !== 'completed');
    const ops = window.UtsavStore.getOperators(fest.id).filter(o => o.tokenStatus === 'active');
    const ageCategories = window.UtsavStore.getAgeCategories(fest.id);
    const allParts = window.UtsavStore.getParticipants(fest.id);
    const allRegs = window.UtsavStore.getRegistrations(fest.id);

    const returningPlayers = [];
    const seenRetKeys = new Set();
    for (const pt of allParts) {
      const resolvedAcId = pt.ageCategoryId || (ageCategories.find(a => a.label === pt.ageCategory)?.id || '');
      const key = `${(pt.name || '').toLowerCase()}|${resolvedAcId}|${pt.gender || ''}`;
      if (!pt.name || seenRetKeys.has(key)) continue;
      seenRetKeys.add(key);
      const ptCompIds = [...new Set(allRegs.filter(r => r.participantId === pt.id).map(r => r.competitionId).filter(Boolean))];
      returningPlayers.push({
        name: pt.name,
        bibNumber: pt.bibNumber || '',
        phone: pt.phone || '',
        ageCategoryId: resolvedAcId,
        gender: pt.gender === 'female' ? 'female' : 'male',
        village: pt.village || '',
        competitionIds: ptCompIds
      });
      if (returningPlayers.length >= 30) break;
    }

    let step = initialPrefill && initialPrefill.ageCategoryId ? 2 : 1;
    let compQuery = '';
    let ageCatQuery = '';
    let quickSearch = '';
    let ageDropdownOpen = false;
    const draft = {
      entryMode: initialPrefill?.teamMembers?.length ? 'team' : 'solo',
      teamMembersText: Array.isArray(initialPrefill?.teamMembers) ? initialPrefill.teamMembers.join(', ') : '',
      name: initialPrefill?.name || '',
      phone: initialPrefill?.phone || '',
      ageCategoryId: initialPrefill?.ageCategoryId || '',
      gender: initialPrefill?.gender === 'female' ? 'female' : 'male',
      village: initialPrefill?.village || '',
      operatorId: '',
      selectedIds: new Set(
        (initialPrefill?.competitionIds || []).filter(cid => {
          const c = comps.find(x => x.id === cid);
          return c && c.isPaid && Number(c.feeAmount || 0) > 0;
        })
      ),
      paidQuantities: {},
      overrideLimit: false,
      paymentMethod: 'cash',
      transactionRef: '',
      receipt: null
    };

    const modal = openModal({
      title: 'New Participant Registration',
      size: 'modal-lg',
      bodyHtml: `<div id="reg-wiz-body"></div>`,
      footerHtml: `<div id="reg-wiz-footer" style="width:100%; display:flex; justify-content:space-between; gap:10px;"></div>`
    });

    const bodyEl = modal.querySelector('#reg-wiz-body');
    const footerEl = modal.querySelector('#reg-wiz-footer');

    const renderStep = () => {
      const selectedAgeCat = ageCategories.find(ac => ac.id === draft.ageCategoryId) || null;
      const stepsMeta = ['1. Participant', '2. Competitions', '3. Review & Pay', '4. Complete'];

      const stepperHtml = `
        <div class="wizard-stepper">
          ${stepsMeta.map((lbl, idx) => {
            const num = idx + 1;
            const cls = num < step ? 'done' : num === step ? 'active' : '';
            return `<div class="wizard-step ${cls}"><div class="wizard-step-bar"></div><div class="wizard-step-label">${lbl}</div></div>`;
          }).join('')}
        </div>
      `;

      if (step === 1) {
        const filteredAgeCats = ageCategories.filter(ac => !ageCatQuery || ac.label.toLowerCase().includes(ageCatQuery.toLowerCase()));
        const matchingQuick = returningPlayers
          .map((it, idx) => ({ it, idx }))
          .filter(({ it }) => {
            if (!quickSearch.trim()) return true;
            const q = quickSearch.trim().toLowerCase();
            return (it.name || '').toLowerCase().includes(q) || (it.bibNumber || '').toLowerCase().includes(q);
          })
          .slice(0, 6);

        bodyEl.innerHTML = stepperHtml + `
          ${returningPlayers.length > 0 ? `
            <div style="margin-bottom:14px; padding:10px 12px; border-radius:var(--radius-md); background:var(--bg-surface-subtle); border:1px solid var(--border-subtle); display:flex; flex-direction:column; gap:8px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                <span style="font-size:0.8125rem; font-weight:600;">Returning Player? 1-Tap Repeat</span>
                <span style="font-size:0.75rem; color:var(--text-muted);">Click a player to skip typing</span>
              </div>
              <input type="text" id="wiz-quick-search" class="form-control" style="height:34px; font-size:0.8125rem;" placeholder="Quick search player by name or Bib #..." value="${escapeHtml(quickSearch)}">
              ${matchingQuick.length ? `
                <div class="chips-scroller">
                  ${matchingQuick.map(({ it, idx }) => {
                    const acLbl = ageCategories.find(a => a.id === it.ageCategoryId)?.label || '';
                    return `<button type="button" class="filter-chip" data-wiz-quick-idx="${idx}">${escapeHtml(it.name)}${acLbl ? ` · ${escapeHtml(acLbl)}` : ''}</button>`;
                  }).join('')}
                </div>
              ` : `<div style="font-size:0.75rem; color:var(--text-muted);">No returning player matches "${escapeHtml(quickSearch)}".</div>`}
            </div>
          ` : ''}
          <div class="form-grid">
            <div class="form-group span-full">
              <label class="form-label">Entry Type <span class="req">*</span></label>
              <div class="segmented-control">
                <button type="button" class="seg-btn ${draft.entryMode !== 'team' ? 'active' : ''}" data-wiz-entry-mode="solo">Individual Player</button>
                <button type="button" class="seg-btn ${draft.entryMode === 'team' ? 'active' : ''}" data-wiz-entry-mode="team">Team / Group</button>
              </div>
            </div>
            <div class="form-group span-full">
              <label class="form-label">${draft.entryMode === 'team' ? 'Team / Group Name' : 'Participant Full Name'} <span class="req">*</span></label>
              <input type="text" id="wiz-name" class="form-control" value="${escapeHtml(draft.name)}" placeholder="${draft.entryMode === 'team' ? 'e.g. Red Tigers Club / Team A' : 'e.g. Anirban Chakraborty'}" required>
            </div>
            ${draft.entryMode === 'team' ? (() => {
              const parsedMembers = window.UtsavStore.normalizeTeamMembers(draft.teamMembersText);
              return `
                <div class="form-group span-full">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <label class="form-label" style="margin:0;">Team Member Names <span class="req">*</span></label>
                    <span class="badge ${parsedMembers.length >= 2 ? 'badge-success' : 'badge-neutral'}" id="wiz-member-count">${parsedMembers.length} member${parsedMembers.length === 1 ? '' : 's'}</span>
                  </div>
                  <textarea id="wiz-team-members" class="form-control" rows="3" style="height:auto; min-height:76px; padding-top:8px;" placeholder="Write member names separated by comma or new line (e.g. Rahul Das, Suman Roy, Bikram Sen, Arjun Pal)">${escapeHtml(draft.teamMembersText)}</textarea>
                  <span class="form-hint">Team events stay outside the 3-event individual Free limit.</span>
                </div>
              `;
            })() : ''}
            <div class="form-group">
              <label class="form-label">Age Category <span class="req">*</span></label>
              <div class="searchable-select ${ageDropdownOpen ? 'open' : ''}" id="wiz-age-dropdown">
                <button type="button" class="searchable-select-trigger" id="wiz-age-trigger">
                  <span>${selectedAgeCat ? escapeHtml(selectedAgeCat.label) : 'Select Age Category...'}</span>
                  <span style="color:var(--text-muted); font-size:0.75rem;">▼</span>
                </button>
                <div class="searchable-select-menu">
                  <input type="text" id="wiz-age-search" class="form-control" style="height:36px;" placeholder="Search age group (e.g. Under 12)..." value="${escapeHtml(ageCatQuery)}">
                  <div class="searchable-select-options">
                    ${filteredAgeCats.length ? filteredAgeCats.map(ac => `
                      <button type="button" class="searchable-option ${draft.ageCategoryId === ac.id ? 'selected' : ''}" data-age-opt="${ac.id}">
                        <span>${escapeHtml(ac.label)}</span>
                      </button>
                    `).join('') : `<div style="padding:10px; font-size:0.8125rem; color:var(--text-muted);">No matching age category</div>`}
                  </div>
                </div>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Gender <span class="req">*</span></label>
              <div class="segmented-control">
                <button type="button" class="seg-btn ${draft.gender === 'male' ? 'active' : ''}" data-wiz-gender="male">Male</button>
                <button type="button" class="seg-btn ${draft.gender === 'female' ? 'active' : ''}" data-wiz-gender="female">Female</button>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Mobile Number (Optional)</label>
              <input type="tel" inputmode="tel" id="wiz-phone" class="form-control" value="${escapeHtml(draft.phone)}" placeholder="Optional 10-digit mobile">
              <span class="form-hint">Leave blank if participant does not have a mobile number.</span>
            </div>
            <div class="form-group">
              <label class="form-label">Village / Locality (Optional)</label>
              <input type="text" id="wiz-village" class="form-control" value="${escapeHtml(draft.village)}" placeholder="e.g. Sonarpur">
            </div>
          </div>
        `;
        footerEl.innerHTML = `
          <button type="button" class="btn btn-secondary" id="wiz-cancel">Cancel</button>
          <button type="button" class="btn btn-primary" id="wiz-next-1" style="flex:1; max-width:220px;">Continue to Events →</button>
        `;

        const sync1 = () => {
          draft.name = bodyEl.querySelector('#wiz-name').value;
          draft.phone = bodyEl.querySelector('#wiz-phone').value;
          draft.village = bodyEl.querySelector('#wiz-village').value;
          const tmEl = bodyEl.querySelector('#wiz-team-members');
          if (tmEl) draft.teamMembersText = tmEl.value;
        };

        bodyEl.querySelectorAll('[data-wiz-entry-mode]').forEach(btn => {
          btn.addEventListener('click', () => {
            sync1();
            draft.entryMode = btn.dataset.wizEntryMode === 'team' ? 'team' : 'solo';
            draft.selectedIds.clear();
            draft.paidQuantities = {};
            renderStep();
          });
        });

        bodyEl.querySelector('#wiz-team-members')?.addEventListener('input', (e) => {
          draft.teamMembersText = e.target.value;
          const countEl = bodyEl.querySelector('#wiz-member-count');
          if (countEl) {
            const cnt = window.UtsavStore.normalizeTeamMembers(draft.teamMembersText).length;
            countEl.textContent = `${cnt} member${cnt === 1 ? '' : 's'}`;
            countEl.className = `badge ${cnt >= 2 ? 'badge-success' : 'badge-neutral'}`;
          }
        });

        bodyEl.querySelector('#wiz-quick-search')?.addEventListener('input', (e) => {
          sync1();
          quickSearch = e.target.value;
          renderStep();
          const qInp = bodyEl.querySelector('#wiz-quick-search');
          if (qInp) { qInp.focus(); qInp.setSelectionRange(qInp.value.length, qInp.value.length); }
        });

        bodyEl.querySelectorAll('[data-wiz-quick-idx]').forEach(btn => {
          btn.addEventListener('click', () => {
            const entry = returningPlayers[Number(btn.dataset.wizQuickIdx)];
            if (!entry) return;
            draft.name = entry.name;
            draft.phone = entry.phone;
            draft.ageCategoryId = entry.ageCategoryId;
            draft.gender = entry.gender;
            draft.village = entry.village;
            draft.selectedIds = new Set(
              (entry.competitionIds || []).filter(cid => {
                const c = comps.find(x => x.id === cid);
                return c && c.isPaid && Number(c.feeAmount || 0) > 0;
              })
            );
            draft.paidQuantities = {};
            draft.transactionRef = '';
            draft.receipt = null;
            step = draft.ageCategoryId ? 2 : 1;
            renderStep();
            toast('Player Loaded', `${draft.name} loaded (Paid events repeat; max ${fest.maxCompetitionsPerParticipant} Free events).`, 'success');
          });
        });

        bodyEl.querySelector('#wiz-age-trigger').addEventListener('click', (e) => {
          e.stopPropagation();
          sync1();
          ageDropdownOpen = !ageDropdownOpen;
          renderStep();
          if (ageDropdownOpen) bodyEl.querySelector('#wiz-age-search')?.focus();
        });

        bodyEl.querySelector('#wiz-age-search').addEventListener('click', (e) => e.stopPropagation());
        bodyEl.querySelector('#wiz-age-search').addEventListener('input', (e) => {
          sync1();
          ageCatQuery = e.target.value;
          ageDropdownOpen = true;
          renderStep();
          const sInp = bodyEl.querySelector('#wiz-age-search');
          if (sInp) { sInp.focus(); sInp.setSelectionRange(sInp.value.length, sInp.value.length); }
        });

        bodyEl.querySelectorAll('[data-age-opt]').forEach(opt => {
          opt.addEventListener('click', () => {
            sync1();
            draft.ageCategoryId = opt.dataset.ageOpt;
            ageDropdownOpen = false;
            ageCatQuery = '';
            renderStep();
          });
        });

        bodyEl.querySelectorAll('[data-wiz-gender]').forEach(b => {
          b.addEventListener('click', () => {
            sync1();
            draft.gender = b.dataset.wizGender;
            renderStep();
          });
        });

        footerEl.querySelector('#wiz-cancel').addEventListener('click', closeModal);
        footerEl.querySelector('#wiz-next-1').addEventListener('click', () => {
          sync1();
          if (!draft.name.trim()) { toast('Name Required', draft.entryMode === 'team' ? 'Enter Team / Group name.' : 'Enter participant full name.', 'warning'); return; }
          if (draft.entryMode === 'team' && window.UtsavStore.normalizeTeamMembers(draft.teamMembersText).length < 2) {
            toast('Team Members Required', 'Enter at least 2 member names separated by comma or new line.', 'warning');
            return;
          }
          if (!draft.ageCategoryId) { toast('Age Category Required', 'Select an age category.', 'warning'); return; }
          const phoneChk = validateOptionalPhone(draft.phone);
          if (!phoneChk.valid) { toast('Invalid Mobile Number', phoneChk.error, 'warning'); return; }
          step = 2;
          renderStep();
        });
      } else if (step === 2) {
        const isTeamMode = draft.entryMode === 'team';
        const teamMembersArr = isTeamMode ? window.UtsavStore.normalizeTeamMembers(draft.teamMembersText) : [];
        const matchingComps = comps.filter(c => !compQuery || c.name.toLowerCase().includes(compQuery.toLowerCase()));
        const freeSummary = window.UtsavStore.getParticipantFreeEventSummary({
          festivalId: fest.id,
          name: draft.name,
          ageCategoryId: draft.ageCategoryId,
          gender: draft.gender,
          phone: draft.phone
        });
        const isCompPaid = (c) => Boolean(c && c.isPaid && Number(c.feeAmount || 0) > 0);
        if (!draft.overrideLimit) {
          for (const cid of [...draft.selectedIds]) {
            const c = comps.find(x => x.id === cid);
            if (c && !isCompPaid(c) && freeSummary.priorFreeCompIds.has(c.id)) {
              draft.selectedIds.delete(cid);
              delete draft.paidQuantities[cid];
            }
          }
        }
        const getPaidQty = (cid) => {
          const raw = Number(draft.paidQuantities[cid] || 1);
          return Number.isFinite(raw) ? Math.min(20, Math.max(1, Math.floor(raw))) : 1;
        };
        const selectedFreeCount = [...draft.selectedIds].filter(cid => {
          const c = comps.find(x => x.id === cid);
          return c && !c.isTeamEvent && !isCompPaid(c);
        }).length;
        const selectedPaidIds = [...draft.selectedIds].filter(cid => isCompPaid(comps.find(x => x.id === cid)));
        const selectedPaidEntries = selectedPaidIds.reduce((sum, cid) => sum + getPaidQty(cid), 0);
        const totalSelectedEntries = [...draft.selectedIds].reduce((sum, cid) => sum + getPaidQty(cid), 0);
        const totalFreeUsed = freeSummary.priorFreeCount + selectedFreeCount;

        bodyEl.innerHTML = stepperHtml + `
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; margin-bottom:10px;">
            <div class="input-icon-wrap" style="flex:1 1 180px;">
              ${icon('search')}
              <input type="text" id="wiz-comp-search" class="form-control" placeholder="Search competitions..." value="${escapeHtml(compQuery)}">
            </div>
            <span class="badge badge-accent">${isTeamMode ? `Team (${teamMembersArr.length} members) · Exempt from Free-3 cap` : `Free ${totalFreeUsed}/${fest.maxCompetitionsPerParticipant} · Paid ${selectedPaidEntries > selectedPaidIds.length ? `${selectedPaidIds.length} (${selectedPaidEntries} entries)` : selectedPaidIds.length}`}</span>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; gap:8px; flex-wrap:wrap;">
            <span style="font-size:0.75rem; color:var(--text-secondary);"><strong>${escapeHtml(selectedAgeCat?.label || '')}</strong> · ${draft.gender} · ${isTeamMode ? 'Showing Team / Group events' : `Max ${fest.maxCompetitionsPerParticipant} Free solo events (Team & Paid separate)`}</span>
            ${!isTeamMode ? `
              <label class="switch" style="font-size:0.75rem;">
                <input type="checkbox" id="wiz-override" ${draft.overrideLimit ? 'checked' : ''}>
                <span class="switch-track"></span>
                <span>Override Limit</span>
              </label>
            ` : ''}
          </div>
          <div class="comp-select-grid" style="max-height:40vh; overflow-y:auto; padding:2px;">
            ${matchingComps.map(c => {
              const match = window.UtsavStore.resolveCompetitionCategoryMatch(c.id, selectedAgeCat, draft.gender, fest.id);
              const paid = isCompPaid(c);
              const formatMismatch = isTeamMode ? !c.isTeamEvent : Boolean(c.isTeamEvent);
              const teamMin = Math.max(2, Number(c.teamSizeMin || 2));
              const teamMax = Math.max(teamMin, Number(c.teamSizeMax || 11));
              const sizeBad = isTeamMode && c.isTeamEvent && (teamMembersArr.length < teamMin || teamMembersArr.length > teamMax);
              const alreadyFreeTaken = !draft.overrideLimit && !paid && freeSummary.priorFreeCompIds.has(c.id);
              const eligible = match.eligible && !alreadyFreeTaken && !formatMismatch && !sizeBad;
              const selected = draft.selectedIds.has(c.id);
              if (!eligible && selected) {
                draft.selectedIds.delete(c.id);
                delete draft.paidQuantities[c.id];
              }
              const qty = paid && selected ? getPaidQty(c.id) : 1;
              return `
                <div class="comp-option-card ${selected ? 'selected' : ''} ${!eligible ? 'disabled' : ''}" data-wiz-comp="${c.id}" data-eligible="${eligible}" data-comp-paid="${paid}" data-comp-team="${Boolean(c.isTeamEvent)}">
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                    <strong style="font-size:0.875rem;">${escapeHtml(c.name)}</strong>
                    <div style="display:flex; gap:4px; align-items:center;">
                      ${c.isTeamEvent ? `<span class="badge badge-info">Team ${teamMin}–${teamMax}</span>` : ''}
                      <span class="badge ${paid ? 'badge-accent' : 'badge-neutral'}">${paid ? formatCurrency(c.feeAmount) : 'Free'}</span>
                    </div>
                  </div>
                  <div style="font-size:0.75rem; color:${eligible ? 'var(--success-text)' : 'var(--danger)'};">
                    ${formatMismatch
                      ? (c.isTeamEvent ? 'Team/Group event — switch to Team / Group in Step 1' : 'Individual event — switch to Individual Player in Step 1')
                      : sizeBad
                        ? `Needs ${teamMin}–${teamMax} members (entered ${teamMembersArr.length})`
                        : alreadyFreeTaken
                          ? 'Already registered (only Paid events repeat)'
                          : (match.eligible ? `Division: ${escapeHtml(match.category.name)}${paid ? ' · Repeatable' : ''}${c.isTeamEvent ? ' · No Free-3 cap' : ''}` : escapeHtml(match.reason || 'Ineligible for selected age/gender'))}
                  </div>
                  ${selected && paid ? `
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:8px; padding-top:8px; border-top:1px dashed var(--border-subtle);" data-wiz-qty-wrap>
                      <span style="font-size:0.75rem; color:var(--text-secondary);">Repeat Qty</span>
                      <div style="display:inline-flex; align-items:center; gap:6px;">
                        <button type="button" class="btn btn-sm btn-secondary" style="padding:2px 8px; min-width:26px;" data-wiz-qty-dec="${c.id}" ${qty <= 1 ? 'disabled' : ''}>-</button>
                        <span class="mono" style="font-weight:700; min-width:20px; text-align:center;">${qty}</span>
                        <button type="button" class="btn btn-sm btn-secondary" style="padding:2px 8px; min-width:26px;" data-wiz-qty-inc="${c.id}" ${qty >= 20 ? 'disabled' : ''}>+</button>
                      </div>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
        `;
        footerEl.innerHTML = `
          <button type="button" class="btn btn-secondary" id="wiz-back-2">← Back</button>
          <button type="button" class="btn btn-primary" id="wiz-next-2" style="flex:1; max-width:220px;">Review (${totalSelectedEntries}) →</button>
        `;

        bodyEl.querySelector('#wiz-comp-search').addEventListener('input', (e) => {
          compQuery = e.target.value;
          renderStep();
          const inp = bodyEl.querySelector('#wiz-comp-search');
          if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
        });
        bodyEl.querySelector('#wiz-override')?.addEventListener('change', (e) => { draft.overrideLimit = e.target.checked; renderStep(); });
        bodyEl.querySelectorAll('[data-wiz-qty-dec]').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const cid = btn.dataset.wizQtyDec;
            draft.paidQuantities[cid] = Math.max(1, getPaidQty(cid) - 1);
            renderStep();
          });
        });
        bodyEl.querySelectorAll('[data-wiz-qty-inc]').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const cid = btn.dataset.wizQtyInc;
            draft.paidQuantities[cid] = Math.min(20, getPaidQty(cid) + 1);
            renderStep();
          });
        });
        bodyEl.querySelectorAll('[data-wiz-comp]').forEach(card => {
          card.addEventListener('click', (e) => {
            if (e.target.closest('[data-wiz-qty-wrap]')) return;
            if (card.dataset.eligible !== 'true') return;
            const cid = card.dataset.wizComp;
            const isPaid = card.dataset.compPaid === 'true';
            if (draft.selectedIds.has(cid)) {
              draft.selectedIds.delete(cid);
              delete draft.paidQuantities[cid];
            } else {
              const curSelectedFree = [...draft.selectedIds].filter(id => {
                const c = comps.find(x => x.id === id);
                return c && !c.isTeamEvent && !isCompPaid(c);
              }).length;
              const isTeamEv = card.dataset.compTeam === 'true';
              if (!draft.overrideLimit && !isPaid && !isTeamEv && (freeSummary.priorFreeCount + curSelectedFree) >= fest.maxCompetitionsPerParticipant) {
                toast('Free Limit Reached', `Max ${fest.maxCompetitionsPerParticipant} Free solo competitions without override. Paid & Team events are separate!`, 'warning');
                return;
              }
              draft.selectedIds.add(cid);
              if (isPaid) draft.paidQuantities[cid] = draft.paidQuantities[cid] || 1;
            }
            renderStep();
          });
        });

        footerEl.querySelector('#wiz-back-2').addEventListener('click', () => { step = 1; renderStep(); });
        footerEl.querySelector('#wiz-next-2').addEventListener('click', () => {
          if (draft.selectedIds.size === 0) {
            toast('Select Competition', 'Choose at least one eligible competition.', 'warning');
            return;
          }
          step = 3;
          renderStep();
        });
      } else if (step === 3) {
        const chosen = [...draft.selectedIds].map(id => {
          const c = comps.find(x => x.id === id);
          const ct = window.UtsavStore.matchCategoryForParticipant(id, selectedAgeCat, draft.gender, fest.id);
          const paid = Boolean(c && c.isPaid && Number(c.feeAmount || 0) > 0);
          const rawQty = Number(draft.paidQuantities[id] || 1);
          const qty = paid && Number.isFinite(rawQty) ? Math.min(20, Math.max(1, Math.floor(rawQty))) : 1;
          return { c, ct, qty, lineTotal: Number(c?.feeAmount || 0) * qty };
        }).filter(x => x.c);
        const totalFee = chosen.reduce((s, x) => s + x.lineTotal, 0);
        const upiBuild = totalFee > 0 && draft.paymentMethod === 'upi'
          ? buildUpiPaymentUri({
              upiId: fest.upiId,
              payeeName: fest.upiPayeeName,
              amount: totalFee,
              note: `${fest.code || 'UTSAV'} ${draft.name.trim()}`
            })
          : null;
        const upiBlocked = totalFee > 0 && draft.paymentMethod === 'upi' && (!upiBuild || !upiBuild.ok);

        bodyEl.innerHTML = stepperHtml + `
          <div class="detail-list" style="background:var(--bg-surface-subtle); padding:12px 14px; border-radius:var(--radius-md); border:1px solid var(--border-subtle); margin-bottom:14px;">
            <div class="detail-row"><span class="detail-key">${draft.entryMode === 'team' ? 'Team / Group' : 'Participant'}</span><span class="detail-val">${escapeHtml(draft.name)}</span></div>
            ${draft.entryMode === 'team' ? `<div class="detail-row"><span class="detail-key">Members (${window.UtsavStore.normalizeTeamMembers(draft.teamMembersText).length})</span><span class="detail-val">${escapeHtml(window.UtsavStore.normalizeTeamMembers(draft.teamMembersText).join(', '))}</span></div>` : ''}
            <div class="detail-row"><span class="detail-key">Age Category / Gender</span><span class="detail-val">${escapeHtml(selectedAgeCat?.label || '')} · ${draft.gender}</span></div>
            <div class="detail-row"><span class="detail-key">Mobile Number</span><span class="detail-val mono">${escapeHtml(draft.phone || 'Not provided')}</span></div>
            <div class="detail-row"><span class="detail-key">Total Payable</span><span class="detail-val" style="font-size:1.05rem;">${totalFee > 0 ? formatCurrency(totalFee) : 'Not Required (Free)'}</span></div>
          </div>

          <div style="display:flex; flex-direction:column; gap:6px; margin-bottom:14px;">
            ${chosen.map(({ c, ct, qty, lineTotal }) => `
              <div style="padding:8px 12px; border:1px solid var(--border-subtle); border-radius:var(--radius-sm); display:flex; justify-content:space-between; align-items:center; font-size:0.8125rem;">
                <div><strong>${escapeHtml(c.name)}</strong> <span style="color:var(--text-muted);">(${escapeHtml(ct?.name || '')})</span>${qty > 1 ? ` <span class="badge badge-accent" style="margin-left:4px;">×${qty} entries</span>` : ''}</div>
                <span class="badge ${c.isPaid ? 'badge-accent' : 'badge-neutral'}">${c.isPaid ? (qty > 1 ? `${formatCurrency(lineTotal)} (${qty}×${formatCurrency(c.feeAmount)})` : formatCurrency(c.feeAmount)) : 'Not Required'}</span>
              </div>
            `).join('')}
          </div>

          <div class="form-group" style="margin-bottom:12px;">
            <label class="form-label">Collected / Registered By</label>
            <select id="wiz-op-sel" class="form-select">
              <option value="">Controller Direct Entry</option>
              ${ops.map(o => `<option value="${o.id}" ${draft.operatorId === o.id ? 'selected' : ''}>${escapeHtml(o.name)} (${escapeHtml(o.deskCode)})</option>`).join('')}
            </select>
          </div>

          ${totalFee > 0 ? `
            <div style="padding:12px; border:1px solid var(--border-subtle); background:var(--bg-surface-subtle); border-radius:var(--radius-md); display:flex; flex-direction:column; gap:10px;">
              <label class="form-label">Select Payment Method (${formatCurrency(totalFee)})</label>
              <div class="pay-method-grid">
                ${[
                  ['cash', 'Cash'],
                  ['upi', 'UPI'],
                  ['bank_transfer', 'Bank Transfer'],
                  ['other', 'Other']
                ].map(([mVal, mLbl]) => `
                  <button type="button" class="pay-method-card ${draft.paymentMethod === mVal ? 'active' : ''}" data-wiz-pay-method="${mVal}">${mLbl}</button>
                `).join('')}
              </div>
              ${draft.paymentMethod === 'upi' ? (upiBuild && upiBuild.ok ? `
                <div style="display:flex; align-items:center; gap:12px; padding:8px; background:var(--bg-surface); border-radius:var(--radius-sm); border:1px solid var(--border-subtle);">
                  <div class="qr-frame" style="padding:6px;"><canvas id="wiz-upi-qr"></canvas></div>
                  <div style="font-size:0.8125rem;">
                    <div style="font-weight:600;">${escapeHtml(upiBuild.payeeName)} · ${formatCurrency(totalFee)}</div>
                    <div class="mono" style="color:var(--text-secondary); font-size:0.75rem;">${escapeHtml(upiBuild.upiId)}</div>
                  </div>
                </div>
              ` : `
                <div style="padding:10px; border-radius:var(--radius-sm); background:var(--warning-subtle); color:var(--warning-text); border:1px solid var(--warning-border); font-size:0.8125rem;">
                  <strong>UPI Not Configured:</strong> Set Committee UPI ID & Payee Display Name in Festival Settings before accepting UPI payments.
                </div>
              `) : ''}
              <div class="form-group">
                <label class="form-label">Receipt / Transaction Ref (Optional)</label>
                <input type="text" id="wiz-pay-ref" class="form-control mono" value="${escapeHtml(draft.transactionRef)}" placeholder="e.g. UTR or cash receipt #">
              </div>
            </div>
          ` : ''}
        `;

        if (upiBuild && upiBuild.ok) {
          const qrCan = bodyEl.querySelector('#wiz-upi-qr');
          window.UtsavQR.renderToCanvas(qrCan, upiBuild.uri, { size: 96 });
        }

        if (totalFee > 0) {
          footerEl.innerHTML = `
            <button type="button" class="btn btn-secondary" id="wiz-back-3">← Back</button>
            <div style="display:flex; gap:8px; flex:1; justify-content:flex-end;">
              <button type="button" class="btn btn-secondary" id="wiz-submit-pending">Save Pending</button>
              <button type="button" class="btn btn-success" id="wiz-submit-paid" ${upiBlocked ? 'disabled' : ''}>${icon('check-circle')} Confirm Payment Received</button>
            </div>
          `;
        } else {
          footerEl.innerHTML = `
            <button type="button" class="btn btn-secondary" id="wiz-back-3">← Back</button>
            <button type="button" class="btn btn-primary" id="wiz-submit-free" style="flex:1; max-width:240px;">Complete Registration</button>
          `;
        }

        bodyEl.querySelectorAll('[data-wiz-pay-method]').forEach(btn => {
          btn.addEventListener('click', () => {
            const opSel = bodyEl.querySelector('#wiz-op-sel');
            if (opSel) draft.operatorId = opSel.value;
            const pr = bodyEl.querySelector('#wiz-pay-ref');
            if (pr) draft.transactionRef = pr.value;
            draft.paymentMethod = btn.dataset.wizPayMethod;
            renderStep();
          });
        });

        footerEl.querySelector('#wiz-back-3').addEventListener('click', () => { step = 2; renderStep(); });

        const submitWizard = async (confirmPaid) => {
          const opSel = bodyEl.querySelector('#wiz-op-sel');
          if (opSel) draft.operatorId = opSel.value;
          const pr = bodyEl.querySelector('#wiz-pay-ref');
          if (pr) draft.transactionRef = pr.value.trim();

          const activeBtns = footerEl.querySelectorAll('button');
          activeBtns.forEach(b => { b.disabled = true; });

          const res = await window.UtsavStore.createRegistrationBatch({
            festivalId: fest.id,
            operatorId: draft.operatorId || null,
            participantData: {
              name: draft.name,
              phone: draft.phone,
              ageCategoryObj: selectedAgeCat,
              gender: draft.gender,
              village: draft.village,
              teamMembers: draft.entryMode === 'team' ? window.UtsavStore.normalizeTeamMembers(draft.teamMembersText) : []
            },
            selectedCompetitionIds: [...draft.selectedIds],
            paidQuantities: { ...draft.paidQuantities },
            paymentMethod: draft.paymentMethod,
            transactionRef: draft.transactionRef,
            confirmPaymentReceived: confirmPaid,
            overrideLimit: draft.overrideLimit
          });

          if (!res.ok) {
            activeBtns.forEach(b => { b.disabled = false; });
            toast('Registration Error', res.error, 'danger');
            return;
          }
          draft.receipt = res;
          step = 4;
          renderStep();
          toast(
            confirmPaid && res.totalFee > 0 ? 'Payment Confirmed & Saved' : 'Registration Complete',
            res.totalFee > 0 && confirmPaid ? `${formatCurrency(res.totalFee)} marked Paid immediately.` : `${res.participant.name} enrolled!`,
            'success'
          );
          if (onDone) onDone();
        };

        footerEl.querySelector('#wiz-submit-paid')?.addEventListener('click', () => submitWizard(true));
        footerEl.querySelector('#wiz-submit-pending')?.addEventListener('click', () => submitWizard(false));
        footerEl.querySelector('#wiz-submit-free')?.addEventListener('click', () => submitWizard(false));
      } else if (step === 4) {
        const r = draft.receipt;
        const allBibs = [r.participant.bibNumber, ...(r.extraBibNumbers || [])].filter(Boolean);
        bodyEl.innerHTML = stepperHtml + `
          <div style="text-align:center; padding:12px 0 18px;">
            <div class="empty-state-icon" style="margin:0 auto 10px; background:var(--success-subtle); color:var(--success);">${icon('check-circle')}</div>
            <h3 style="font-size:1.125rem; font-weight:600;">Registration Complete</h3>
            <p style="font-size:0.875rem; color:var(--text-secondary);">Reg #: <strong class="mono">${escapeHtml(r.registrations[0].reg.regNumber)}</strong> · Bib${allBibs.length > 1 ? 's' : ''}: <strong class="mono">${escapeHtml(allBibs.join(', '))}</strong></p>
          </div>
          <div class="detail-list" style="background:var(--bg-surface-subtle); padding:12px 14px; border-radius:var(--radius-md);">
            <div class="detail-row"><span class="detail-key">${r.participant.teamMembers?.length ? 'Team / Group' : 'Participant'}</span><span class="detail-val">${escapeHtml(r.participant.name)}</span></div>
            ${r.participant.teamMembers?.length ? `<div class="detail-row"><span class="detail-key">Members (${r.participant.teamMembers.length})</span><span class="detail-val">${escapeHtml(r.participant.teamMembers.join(', '))}</span></div>` : ''}
            <div class="detail-row"><span class="detail-key">Age Category</span><span class="detail-val">${escapeHtml(r.participant.ageCategory)}</span></div>
            <div class="detail-row"><span class="detail-key">Entries Created</span><span class="detail-val">${r.registrations.length}</span></div>
            <div class="detail-row"><span class="detail-key">Payment Status</span><span class="detail-val">${statusBadge(r.paymentStatus)}</span></div>
            ${r.collectedBy ? `<div class="detail-row"><span class="detail-key">Collected By</span><span class="detail-val">${escapeHtml(r.collectedBy)}</span></div>` : ''}
            ${r.payeeUpiId ? `<div class="detail-row"><span class="detail-key">Payee UPI ID</span><span class="detail-val mono">${escapeHtml(r.payeeUpiId)}</span></div>` : ''}
          </div>
        `;
        footerEl.innerHTML = `
          <button type="button" class="btn btn-secondary" id="wiz-close">Done</button>
          <div style="display:flex; gap:8px; flex:1; justify-content:flex-end; flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary" id="wiz-repeat-same">Repeat Same Player</button>
            <button type="button" class="btn btn-primary" id="wiz-another">${icon('plus')} New Player</button>
          </div>
        `;
        footerEl.querySelector('#wiz-close').addEventListener('click', closeModal);
        footerEl.querySelector('#wiz-repeat-same').addEventListener('click', () => {
          const paidIds = [...draft.selectedIds].filter(cid => {
            const c = comps.find(x => x.id === cid);
            return c && c.isPaid && Number(c.feeAmount || 0) > 0;
          });
          draft.transactionRef = '';
          draft.receipt = null;
          draft.paidQuantities = {};
          if (paidIds.length > 0) {
            draft.selectedIds = new Set(paidIds);
            paidIds.forEach(cid => { draft.paidQuantities[cid] = 1; });
            step = 3;
            renderStep();
            toast('Repeat Paid Event', `${draft.name} loaded with Paid event — confirm or click Back to change.`, 'success');
          } else {
            draft.selectedIds.clear();
            step = 2;
            renderStep();
            toast('Select Next Event', `Free events cannot repeat — pick a Paid event or another unused Free event.`, 'warning');
          }
        });
        footerEl.querySelector('#wiz-another').addEventListener('click', () => {
          draft.name = ''; draft.phone = ''; draft.ageCategoryId = ''; draft.village = '';
          draft.teamMembersText = '';
          draft.selectedIds.clear(); draft.paidQuantities = {}; draft.transactionRef = ''; draft.receipt = null;
          quickSearch = '';
          step = 1;
          renderStep();
        });
      }
    };

    renderStep();
  }

  return { render };
})();
