window.UtsavPages = window.UtsavPages || {};

window.UtsavPages.competitions = (function () {
  const { escapeHtml, formatCurrency, formatDate } = window.UtsavHelpers;
  const { icon, statusBadge, openModal, closeModal, openDrawer, confirmDialog, toast, emptyState } = window.UtsavUI;

  let filterState = { search: '', status: 'all', feeType: 'all', group: 'all' };

  function render(container) {
    const fest = window.UtsavStore.getActiveFestival();
    const allComps = window.UtsavStore.getCompetitions(fest.id);
    const regs = window.UtsavStore.getRegistrations(fest.id);
    const cats = window.UtsavStore.getCategories(fest.id);

    const filtered = allComps.filter(c => {
      if (filterState.search) {
        const q = filterState.search.toLowerCase();
        if (!c.name.toLowerCase().includes(q) && !c.code.toLowerCase().includes(q)) return false;
      }
      if (filterState.status !== 'all' && c.status !== filterState.status) return false;
      if (filterState.feeType === 'free' && c.isPaid) return false;
      if (filterState.feeType === 'paid' && !c.isPaid) return false;
      return true;
    });

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Competitions</h1>
          <p class="page-subtitle">${filtered.length} events · ${escapeHtml(fest.shortName)}</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" id="btn-create-comp">${icon('plus')} Create Event</button>
        </div>
      </div>

      <div class="card">
        <div class="toolbar" style="flex-direction:column; align-items:stretch; gap:10px;">
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <div class="input-icon-wrap" style="flex:1 1 200px;">
              ${icon('search')}
              <input type="text" id="comp-search" class="form-control" placeholder="Search competition or code..." value="${escapeHtml(filterState.search)}">
            </div>
            <select id="comp-filter-fee" class="form-select toolbar-select" style="flex:0 1 140px;">
              <option value="all" ${filterState.feeType === 'all' ? 'selected' : ''}>All Fees</option>
              <option value="free" ${filterState.feeType === 'free' ? 'selected' : ''}>Free (₹0)</option>
              <option value="paid" ${filterState.feeType === 'paid' ? 'selected' : ''}>Paid</option>
            </select>
          </div>
          <div class="chips-scroller">
            ${[['all', 'All'], ['active', 'Active'], ['upcoming', 'Upcoming'], ['completed', 'Completed']].map(([val, lbl]) =>
              `<button type="button" class="filter-chip ${filterState.status === val ? 'active' : ''}" data-comp-status="${val}">${lbl}</button>`
            ).join('')}
          </div>
        </div>

        ${filtered.length === 0 ? emptyState({
          iconName: 'trophy',
          title: 'No competitions match filters',
          desc: 'Adjust filters or create a new competition.',
          actionHtml: `<button type="button" class="btn btn-primary btn-sm" id="btn-empty-create-comp">${icon('plus')} Add Competition</button>`
        }) : `
          <div class="table-wrap desktop-table-only">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Competition</th>
                  <th>Eligibility</th>
                  <th>Fee</th>
                  <th>Capacity</th>
                  <th>Reg Window</th>
                  <th>Status</th>
                  <th style="text-align:right;">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map(c => {
                  const enrolled = regs.filter(r => r.competitionId === c.id).length;
                  const catCount = cats.filter(ct => ct.competitionId === c.id).length;
                  const minAgeVal = c.minAge ?? 5;
                  const maxAgeVal = c.maxAge ?? 60;
                  const hasWindow = Boolean(c.openDate || c.closeDate);
                  return `
                    <tr>
                      <td><div class="cell-primary">${escapeHtml(c.name)}${c.isTeamEvent ? ` <span class="badge badge-info" style="margin-left:4px;">Team (${c.teamSizeMin || 2}–${c.teamSizeMax || 11})</span>` : ''}</div><div class="cell-sub">${escapeHtml(c.code)} · ${catCount} categories</div></td>
                      <td><div class="cell-primary">Age ${minAgeVal}–${maxAgeVal}</div><div class="cell-sub" style="text-transform:capitalize;">${escapeHtml(c.genderRule)}</div></td>
                      <td class="tabular-nums">${c.isPaid ? `<span class="badge badge-accent">${formatCurrency(c.feeAmount)}</span>` : `<span class="badge badge-neutral">Free ₹0</span>`}</td>
                      <td class="tabular-nums">${enrolled} / ${c.capacity}</td>
                      <td>${hasWindow
                        ? `<div style="font-size:0.8125rem;">${c.openDate ? formatDate(c.openDate) : 'Open'}</div><div class="cell-sub">${c.closeDate ? `to ${formatDate(c.closeDate)}` : 'Ongoing'}</div>`
                        : `<div style="font-size:0.8125rem;">Open</div><div class="cell-sub">No fixed end</div>`}</td>
                      <td>${statusBadge(c.status)}</td>
                      <td>
                        <div class="table-actions">
                          <button type="button" class="btn btn-icon btn-sm btn-ghost" data-view-comp="${c.id}">${icon('eye')}</button>
                          <button type="button" class="btn btn-icon btn-sm btn-ghost" data-edit-comp="${c.id}">${icon('edit')}</button>
                          <button type="button" class="btn btn-icon btn-sm btn-ghost" data-del-comp="${c.id}" style="color:var(--danger);">${icon('trash')}</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>

          <div class="mobile-cards-list">
            ${filtered.map(c => {
              const enrolled = regs.filter(r => r.competitionId === c.id).length;
              const minAgeVal = c.minAge ?? 5;
              const maxAgeVal = c.maxAge ?? 60;
              return `
                <div class="mobile-item-card">
                  <div class="mobile-item-top">
                    <div>
                      <div class="cell-primary">${escapeHtml(c.name)}${c.isTeamEvent ? ` <span class="badge badge-info" style="margin-left:4px;">Team</span>` : ''}</div>
                      <div class="cell-sub">${escapeHtml(c.code)} · Age ${minAgeVal}–${maxAgeVal} · ${escapeHtml(c.genderRule)}</div>
                    </div>
                    ${statusBadge(c.status)}
                  </div>
                  <div class="mobile-item-actions">
                    <div style="display:flex; gap:8px; align-items:center;">
                      ${c.isPaid ? `<span class="badge badge-accent">${formatCurrency(c.feeAmount)}</span>` : `<span class="badge badge-neutral">Free ₹0</span>`}
                      <span style="font-size:0.75rem; color:var(--text-muted);" class="tabular-nums">${enrolled}/${c.capacity}</span>
                    </div>
                    <div style="display:flex; gap:4px;">
                      <button type="button" class="btn btn-sm btn-secondary" data-view-comp="${c.id}">View</button>
                      <button type="button" class="btn btn-sm btn-secondary" data-edit-comp="${c.id}">Edit</button>
                      <button type="button" class="btn btn-sm btn-danger-outline" data-del-comp="${c.id}">${icon('trash')}</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;

    const openNew = () => openCompFormModal(null, () => render(container));
    container.querySelector('#btn-create-comp').addEventListener('click', openNew);
    container.querySelector('#btn-empty-create-comp')?.addEventListener('click', openNew);

    container.querySelector('#comp-search').addEventListener('input', (e) => {
      filterState.search = e.target.value;
      render(container);
      const inp = container.querySelector('#comp-search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    container.querySelector('#comp-filter-fee').addEventListener('change', (e) => { filterState.feeType = e.target.value; render(container); });
    container.querySelectorAll('[data-comp-status]').forEach(chip => {
      chip.addEventListener('click', () => { filterState.status = chip.dataset.compStatus; render(container); });
    });

    container.querySelectorAll('[data-view-comp]').forEach(btn => btn.addEventListener('click', () => openCompDetailDrawer(btn.dataset.viewComp, () => render(container))));
    container.querySelectorAll('[data-edit-comp]').forEach(btn => btn.addEventListener('click', () => openCompFormModal(allComps.find(x => x.id === btn.dataset.editComp), () => render(container))));
    container.querySelectorAll('[data-del-comp]').forEach(btn => {
      btn.addEventListener('click', () => {
        const comp = allComps.find(x => x.id === btn.dataset.delComp);
        confirmDialog({
          title: 'Delete Competition',
          message: `Delete "${comp.name}"?`,
          confirmLabel: 'Delete',
          danger: true,
          onConfirm: async () => {
            const res = await window.UtsavStore.deleteCompetition(comp.id);
            if (!res.ok) toast('Cannot Delete', res.error, 'danger');
            else { toast('Deleted', `${comp.name} removed.`, 'success'); render(container); }
          }
        });
      });
    });
  }

  function openCompDetailDrawer(compId, onEditRefresh) {
    const fest = window.UtsavStore.getActiveFestival();
    const comp = window.UtsavStore.getCompetitions(fest.id).find(c => c.id === compId);
    if (!comp) return;
    const cats = window.UtsavStore.getCategories(fest.id).filter(ct => ct.competitionId === comp.id);
    const regs = window.UtsavStore.getRegistrations(fest.id).filter(r => r.competitionId === comp.id);

    openDrawer({
      title: comp.name,
      subtitle: `${comp.code} · ${comp.group}`,
      bodyHtml: `
        <div class="detail-list" style="margin-bottom:18px;">
          <div class="detail-row"><span class="detail-key">Status</span><span class="detail-val">${statusBadge(comp.status)}</span></div>
          <div class="detail-row"><span class="detail-key">Fee</span><span class="detail-val">${comp.isPaid ? formatCurrency(comp.feeAmount) : 'Free (₹0)'}</span></div>
          <div class="detail-row"><span class="detail-key">Enrolled / Cap</span><span class="detail-val">${regs.length} / ${comp.capacity}</span></div>
          <div class="detail-row"><span class="detail-key">Age / Gender</span><span class="detail-val">${comp.minAge ?? 5}–${comp.maxAge ?? 60} yrs · ${escapeHtml(comp.genderRule)}</span></div>
          <div class="detail-row"><span class="detail-key">Reg Window</span><span class="detail-val">${comp.openDate || comp.closeDate ? `${comp.openDate ? formatDate(comp.openDate) : 'Open'} – ${comp.closeDate ? formatDate(comp.closeDate) : 'Ongoing'}` : 'Open'}</span></div>
          <div class="detail-row"><span class="detail-key">Result Unit</span><span class="detail-val">${escapeHtml(comp.resultUnit)}</span></div>
          <div class="detail-row"><span class="detail-key">Schedule & Venue</span><span class="detail-val">${escapeHtml(comp.scheduleTime)} · ${escapeHtml(comp.venueSpot)}</span></div>
        </div>
        <h4 style="font-size:0.875rem; font-weight:600; margin-bottom:8px;">Categories (${cats.length})</h4>
        <div style="display:flex; flex-direction:column; gap:8px;">
          ${cats.map(ct => `
            <div style="padding:10px 12px; border:1px solid var(--border-subtle); border-radius:var(--radius-md); display:flex; justify-content:space-between; align-items:center;">
              <div><div style="font-weight:500; font-size:0.875rem;">${escapeHtml(ct.name)}</div><div class="cell-sub">Age ${ct.minAge}–${ct.maxAge} · ${ct.gender}</div></div>
              <span class="badge badge-neutral">${regs.filter(r => r.categoryId === ct.id).length}/${ct.capacity}</span>
            </div>
          `).join('')}
        </div>
      `,
      footerHtml: `<button type="button" class="btn btn-primary" style="width:100%;" id="drawer-edit-comp">Edit Competition</button>`
    });
    document.getElementById('drawer-edit-comp').addEventListener('click', () => {
      window.UtsavUI.closeDrawer();
      openCompFormModal(comp, onEditRefresh);
    });
  }

  function suggestCompetitionCode(name, existingComps = []) {
    const used = new Set(existingComps.map(c => String(c.code || '').toUpperCase()));
    const clean = String(name || '').trim().toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 12);
    let candidate = clean ? `COMP-${clean}` : `COMP-${String(used.size + 1).padStart(2, '0')}`;
    let n = 2;
    while (used.has(candidate)) {
      candidate = `${clean ? `COMP-${clean.slice(0, 9)}` : 'COMP'}-${String(n).padStart(2, '0')}`;
      n++;
    }
    return candidate;
  }

  function openCompFormModal(comp, onSaved) {
    const isEdit = Boolean(comp);
    const fest = window.UtsavStore.getActiveFestival();
    const existingComps = fest ? window.UtsavStore.getCompetitions(fest.id) : [];
    const initialAutoCode = isEdit ? (comp.code || '') : suggestCompetitionCode('', existingComps);
    const cfg = window.UTSAVPASS_CONFIG || {};
    const defOpenDate = cfg.DEFAULT_COMPETITION_OPEN_DATE || '2026-02-15';
    const defCloseDate = cfg.DEFAULT_COMPETITION_CLOSE_DATE || '2026-03-15';

    const modal = openModal({
      title: isEdit ? `Edit: ${comp.name}` : 'Create Competition',
      size: 'modal-lg',
      bodyHtml: `
        <form id="comp-form" class="form-grid">
          <div class="form-group">
            <label class="form-label">Name <span class="req">*</span></label>
            <input type="text" name="name" id="comp-name" class="form-control" required value="${escapeHtml(comp?.name || '')}" placeholder="e.g. 400 Meter Relay">
          </div>
          <div class="form-group">
            <label class="form-label">Code <span style="font-weight:400; color:var(--text-muted);">(Auto)</span></label>
            <input type="text" name="code" id="comp-code" class="form-control mono" value="${escapeHtml(initialAutoCode)}" placeholder="Auto-generated">
          </div>
          <div class="form-group">
            <label class="form-label">Fee Type</label>
            <select name="isPaid" id="comp-is-paid" class="form-select">
              <option value="false" ${!comp?.isPaid ? 'selected' : ''}>Free (₹0)</option>
              <option value="true" ${comp?.isPaid ? 'selected' : ''}>Paid Event</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Fee Amount (₹)</label>
            <input type="number" inputmode="numeric" name="feeAmount" id="comp-fee-amount" class="form-control" min="0" value="${comp?.isPaid ? comp.feeAmount : 0}" ${!comp?.isPaid ? 'disabled' : ''}>
          </div>
          <div class="form-group">
            <label class="form-label">Min Age</label>
            <input type="number" inputmode="numeric" name="minAge" class="form-control" min="1" max="100" value="${comp?.minAge ?? 8}">
          </div>
          <div class="form-group">
            <label class="form-label">Max Age</label>
            <input type="number" inputmode="numeric" name="maxAge" class="form-control" min="1" max="100" value="${comp?.maxAge ?? 45}">
          </div>
          <div class="form-group">
            <label class="form-label">Gender Rule</label>
            <select name="genderRule" class="form-select">
              <option value="all" ${comp?.genderRule === 'all' ? 'selected' : ''}>All Genders</option>
              <option value="male" ${comp?.genderRule === 'male' ? 'selected' : ''}>Male Only</option>
              <option value="female" ${comp?.genderRule === 'female' ? 'selected' : ''}>Female Only</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Capacity</label>
            <input type="number" inputmode="numeric" name="capacity" class="form-control" min="2" value="${comp?.capacity ?? 50}">
          </div>
          <div class="form-group">
            <label class="form-label">Result Type</label>
            <select name="resultUnit" class="form-select">
              <option value="time_seconds" ${comp?.resultUnit === 'time_seconds' ? 'selected' : ''}>Time (Seconds)</option>
              <option value="distance_meters" ${comp?.resultUnit === 'distance_meters' ? 'selected' : ''}>Distance (Meters)</option>
              <option value="points_marks" ${comp?.resultUnit === 'points_marks' ? 'selected' : ''}>Points / Marks</option>
              <option value="count" ${comp?.resultUnit === 'count' ? 'selected' : ''}>Count (Highest Wins)</option>
              <option value="yes_no" ${comp?.resultUnit === 'yes_no' ? 'selected' : ''}>Yes / No (Pass / Fail)</option>
              <option value="manual_rank" ${comp?.resultUnit === 'manual_rank' ? 'selected' : ''}>Manual Rank</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Event Format</label>
            <select name="isTeamEvent" id="comp-is-team" class="form-select">
              <option value="false" ${!comp?.isTeamEvent ? 'selected' : ''}>Individual (Solo)</option>
              <option value="true" ${comp?.isTeamEvent ? 'selected' : ''}>Team / Group</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Team Size (Min – Max)</label>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
              <input type="number" inputmode="numeric" name="teamSizeMin" id="comp-team-min" class="form-control" min="2" max="50" value="${comp?.teamSizeMin ?? 2}" ${!comp?.isTeamEvent ? 'disabled' : ''} placeholder="Min">
              <input type="number" inputmode="numeric" name="teamSizeMax" id="comp-team-max" class="form-control" min="2" max="50" value="${comp?.teamSizeMax ?? 11}" ${!comp?.isTeamEvent ? 'disabled' : ''} placeholder="Max">
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Status</label>
            <select name="status" class="form-select">
              ${['active', 'upcoming', 'completed'].map(st => `<option value="${st}" ${comp?.status === st ? 'selected' : ''}>${st.charAt(0).toUpperCase() + st.slice(1)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group span-full">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; padding:10px 12px; border-radius:var(--radius-sm); background:var(--bg-surface-subtle); border:1px solid var(--border-subtle); font-size:0.8125rem;">
              <span style="color:var(--text-secondary);">Reg Window (Code Default)</span>
              <strong class="mono">${formatDate(defOpenDate)} – ${formatDate(defCloseDate)}</strong>
            </div>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="comp-cancel">Cancel</button>
        <button type="submit" form="comp-form" class="btn btn-primary">${isEdit ? 'Save' : 'Create'}</button>
      `
    });
    const nameInp = modal.querySelector('#comp-name');
    const codeInp = modal.querySelector('#comp-code');
    let codeManuallyEdited = isEdit;
    if (!isEdit && nameInp && codeInp) {
      codeInp.addEventListener('input', () => {
        codeManuallyEdited = codeInp.value.trim() !== '';
      });
      nameInp.addEventListener('input', () => {
        if (!codeManuallyEdited) {
          codeInp.value = suggestCompetitionCode(nameInp.value, existingComps);
        }
      });
    }

    const isPaidSel = modal.querySelector('#comp-is-paid');
    const feeInp = modal.querySelector('#comp-fee-amount');
    isPaidSel.addEventListener('change', () => {
      const paid = isPaidSel.value === 'true';
      feeInp.disabled = !paid;
      if (!paid) feeInp.value = 0; else if (Number(feeInp.value) <= 0) feeInp.value = 50;
    });
    const isTeamSel = modal.querySelector('#comp-is-team');
    const teamMinInp = modal.querySelector('#comp-team-min');
    const teamMaxInp = modal.querySelector('#comp-team-max');
    isTeamSel?.addEventListener('change', () => {
      const isTeam = isTeamSel.value === 'true';
      teamMinInp.disabled = !isTeam;
      teamMaxInp.disabled = !isTeam;
      if (isTeam && Number(teamMinInp.value) < 2) teamMinInp.value = 2;
      if (isTeam && Number(teamMaxInp.value) < Number(teamMinInp.value)) teamMaxInp.value = Math.max(4, Number(teamMinInp.value));
    });
    modal.querySelector('#comp-cancel').addEventListener('click', closeModal);
    modal.querySelector('#comp-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const isPaid = fd.get('isPaid') === 'true';
      const feeAmount = Number(fd.get('feeAmount') || 0);
      if (isPaid && feeAmount <= 0) { toast('Validation Error', 'Paid competitions need fee > 0.', 'danger'); return; }
      const isTeamEvent = fd.get('isTeamEvent') === 'true';
      const teamSizeMin = Math.max(2, Number(fd.get('teamSizeMin') || 2));
      const teamSizeMax = Math.max(teamSizeMin, Number(fd.get('teamSizeMax') || 11));
      const res = await window.UtsavStore.saveCompetition({
        id: comp?.id,
        name: fd.get('name').trim(),
        code: fd.get('code').trim(),
        isPaid,
        feeAmount,
        isTeamEvent,
        teamSizeMin,
        teamSizeMax,
        minAge: Number(fd.get('minAge')),
        maxAge: Number(fd.get('maxAge')),
        genderRule: fd.get('genderRule'),
        capacity: Number(fd.get('capacity')),
        resultUnit: fd.get('resultUnit'),
        status: fd.get('status')
      });
      if (!res.ok) { toast('Error', res.error || 'Could not save competition.', 'danger'); return; }
      closeModal();
      if (res.schemaWarning) toast('Dates/Age Not Saved Yet', res.schemaWarning, 'warning', 7000);
      else toast('Saved', `${fd.get('name')} updated.`, 'success');
      if (onSaved) onSaved();
    });
  }

  return { render };
})();
