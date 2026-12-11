window.UtsavPages = window.UtsavPages || {};

window.UtsavPages.participants = (function () {
  const { escapeHtml, sortItems } = window.UtsavHelpers;
  const { icon, statusBadge, openDrawer, closeDrawer, confirmDialog, toast, emptyState, paginationHtml } = window.UtsavUI;

  let state = { search: '', gender: 'all', ageGroup: 'all', page: 1, pageSize: 8 };

  function render(container) {
    const fest = window.UtsavStore.getActiveFestival();
    const allParts = window.UtsavStore.getParticipants(fest.id);
    const regs = window.UtsavStore.getRegistrations(fest.id);
    const comps = window.UtsavStore.getCompetitions(fest.id);
    const attemptMeta = window.UtsavStore.getAttemptMetaMap(fest.id);

    let filtered = allParts.filter(p => {
      if (state.search) {
        const q = state.search.toLowerCase();
        if (!p.name.toLowerCase().includes(q) && !p.bibNumber.toLowerCase().includes(q) && !(p.phone || '').toLowerCase().includes(q)) return false;
      }
      if (state.gender !== 'all' && p.gender !== state.gender) return false;
      if (state.ageGroup === 'under_12' && p.age > 12) return false;
      if (state.ageGroup === '13_18' && (p.age < 13 || p.age > 18)) return false;
      if (state.ageGroup === 'adult' && p.age < 19) return false;
      return true;
    });

    filtered = sortItems(filtered, 'bibNumber', 'asc');
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    const paged = filtered.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Participants</h1>
          <p class="page-subtitle">${total} registered athletes · ${escapeHtml(fest.shortName)}</p>
        </div>
      </div>

      <div class="card">
        <div class="toolbar" style="flex-direction:column; align-items:stretch; gap:10px;">
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <div class="input-icon-wrap" style="flex:1 1 200px;">
              ${icon('search')}
              <input type="text" id="part-search" class="form-control" placeholder="Search name, Bib #, or mobile..." value="${escapeHtml(state.search)}">
            </div>
            <select id="part-filter-age" class="form-select toolbar-select" style="flex:0 1 150px;">
              <option value="all">All Age Groups</option>
              <option value="under_12" ${state.ageGroup === 'under_12' ? 'selected' : ''}>Under 12</option>
              <option value="13_18" ${state.ageGroup === '13_18' ? 'selected' : ''}>13–18 yrs</option>
              <option value="adult" ${state.ageGroup === 'adult' ? 'selected' : ''}>Open / Adults</option>
            </select>
          </div>
          <div class="chips-scroller">
            ${[['all', 'All'], ['male', 'Male'], ['female', 'Female']].map(([val, lbl]) =>
              `<button type="button" class="filter-chip ${state.gender === val ? 'active' : ''}" data-part-gender="${val}">${lbl}</button>`
            ).join('')}
          </div>
        </div>

        ${paged.length === 0 ? emptyState({
          iconName: 'users',
          title: 'No participants found',
          desc: 'Adjust search or gender/age filters.'
        }) : `
          <div class="table-wrap desktop-table-only">
            <table class="data-table">
              <thead>
                <tr><th>Bib #</th><th>Participant</th><th>Age Category</th><th>Gender</th><th>Mobile (Optional)</th><th>Events</th><th style="text-align:right;">Actions</th></tr>
              </thead>
              <tbody>
                ${paged.map(p => {
                  const pRegs = regs.filter(r => r.participantId === p.id);
                  const regBadgesHtml = pRegs.map(r => {
                    const compObj = comps.find(c => c.id === r.competitionId);
                    if (!compObj) return '';
                    const meta = attemptMeta.byRegId.get(r.id);
                    const multiTxt = meta && meta.totalAttempts > 1
                      ? ` · #${meta.attemptNumber}/${meta.totalAttempts} (${meta.playedCount} played, ${meta.remainingCount} left)`
                      : '';
                    const cls = meta && meta.totalAttempts > 1 ? 'badge-accent' : 'badge-neutral';
                    return `<span class="badge ${cls}">${escapeHtml(compObj.name)}${escapeHtml(multiTxt)}</span>`;
                  }).filter(Boolean).join('');
                  const membersList = Array.isArray(p.teamMembers) ? p.teamMembers : [];
                  return `
                    <tr>
                      <td class="mono" style="font-weight:600; font-size:0.8125rem;">${escapeHtml(p.bibNumber)}</td>
                      <td>
                        <div class="cell-primary">${escapeHtml(p.name)}${membersList.length > 0 ? ` <span class="badge badge-info" style="margin-left:4px;">Team · ${membersList.length}</span>` : ''}</div>
                        <div class="cell-sub">${escapeHtml(membersList.length > 0 ? membersList.join(', ') : (p.village || 'Local'))}</div>
                      </td>
                      <td><div class="cell-primary">${escapeHtml(p.ageCategory || `${p.age} yrs`)}</div></td>
                      <td style="text-transform:capitalize;">${escapeHtml(p.gender)}</td>
                      <td class="mono" style="font-size:0.8125rem;">${escapeHtml(p.phone || 'Not provided')}</td>
                      <td><div style="display:flex; flex-wrap:wrap; gap:4px;">${regBadgesHtml}</div></td>
                      <td style="text-align:right;">
                        <div class="table-actions">
                          <button type="button" class="btn btn-sm btn-secondary" data-view-part="${p.id}">Details</button>
                          <button type="button" class="btn btn-icon btn-sm btn-ghost" title="Delete participant" data-del-part="${p.id}" style="color:var(--danger);">${icon('trash')}</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>

          <div class="mobile-cards-list">
            ${paged.map(p => {
              const pRegs = regs.filter(r => r.participantId === p.id);
              const repeatMeta = pRegs.map(r => attemptMeta.byRegId.get(r.id)).find(m => m && m.totalAttempts > 1);
              const membersList = Array.isArray(p.teamMembers) ? p.teamMembers : [];
              return `
                <div class="mobile-item-card">
                  <div class="mobile-item-top">
                    <div>
                      <div class="cell-primary">${escapeHtml(p.name)}${membersList.length > 0 ? ` <span class="badge badge-info" style="margin-left:4px;">Team · ${membersList.length}</span>` : ''}</div>
                      <div class="cell-sub mono">${escapeHtml(p.bibNumber)} · ${escapeHtml(p.ageCategory || `${p.age} yrs`)} · ${escapeHtml(p.gender)}${repeatMeta ? ` · ${repeatMeta.playedCount}/${repeatMeta.totalAttempts} played (${repeatMeta.remainingCount} left)` : ''}</div>
                      ${membersList.length > 0 ? `<div class="cell-sub">${escapeHtml(membersList.join(', '))}</div>` : ''}
                    </div>
                    <span class="badge badge-accent">${pRegs.length} events</span>
                  </div>
                  <div class="mobile-item-actions">
                    <span class="mono" style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(p.phone || 'No mobile')}</span>
                    <div style="display:flex; gap:6px;">
                      <button type="button" class="btn btn-sm btn-secondary" data-view-part="${p.id}">Profile</button>
                      <button type="button" class="btn btn-sm btn-danger-outline" data-del-part="${p.id}">${icon('trash')}</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          ${paginationHtml({ total, page: state.page, pageSize: state.pageSize })}
        `}
      </div>
    `;

    container.querySelector('#part-search').addEventListener('input', (e) => {
      state.search = e.target.value;
      state.page = 1;
      render(container);
      const inp = container.querySelector('#part-search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    container.querySelector('#part-filter-age').addEventListener('change', (e) => { state.ageGroup = e.target.value; state.page = 1; render(container); });
    container.querySelectorAll('[data-part-gender]').forEach(chip => {
      chip.addEventListener('click', () => { state.gender = chip.dataset.partGender; state.page = 1; render(container); });
    });
    container.querySelectorAll('.page-btn[data-page]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = Number(btn.dataset.page);
        if (p >= 1 && p <= totalPages) { state.page = p; render(container); }
      });
    });
    container.querySelectorAll('[data-view-part]').forEach(btn => btn.addEventListener('click', () => openParticipantDrawer(btn.dataset.viewPart, container)));
    container.querySelectorAll('[data-del-part]').forEach(btn => btn.addEventListener('click', () => confirmDeleteParticipant(btn.dataset.delPart, container)));
  }

  function confirmDeleteParticipant(partId, container) {
    const fest = window.UtsavStore.getActiveFestival();
    const part = window.UtsavStore.getParticipants(fest.id).find(p => p.id === partId);
    if (!part) return;
    const pRegs = window.UtsavStore.getRegistrations(fest.id).filter(r => r.participantId === part.id);
    const hasPaid = pRegs.some(r => r.paymentStatus === 'paid');

    confirmDialog({
      title: 'Delete Participant',
      confirmLabel: 'Delete Permanently',
      danger: true,
      message: hasPaid
        ? `Delete "${part.name}" (${part.bibNumber})? Warning: this player has PAID payment record(s). Deleting permanently removes all linked registrations, payments, heat lanes, and results.`
        : `Delete "${part.name}" (${part.bibNumber}) and all ${pRegs.length} linked event registration(s)?`,
      onConfirm: async () => {
        const res = await window.UtsavStore.deleteParticipant(part.id, { allowPaidCleanup: true });
        if (!res.ok) {
          toast('Delete Failed', res.error || 'Could not delete participant.', 'danger');
          return;
        }
        closeDrawer();
        toast('Participant Deleted', `${part.name} (${part.bibNumber}) removed cleanly.`, 'warning');
        render(container);
      }
    });
  }

  function openParticipantDrawer(partId, container) {
    const fest = window.UtsavStore.getActiveFestival();
    const part = window.UtsavStore.getParticipants(fest.id).find(p => p.id === partId);
    if (!part) return;
    const pRegs = window.UtsavStore.getRegistrations(fest.id).filter(r => r.participantId === part.id);
    const comps = window.UtsavStore.getCompetitions(fest.id);
    const cats = window.UtsavStore.getCategories(fest.id);
    const attemptMeta = window.UtsavStore.getAttemptMetaMap(fest.id);

    const drawer = openDrawer({
      title: part.name,
      subtitle: `Bib ${part.bibNumber} · ${fest.shortName}`,
      bodyHtml: `
        <div class="detail-list" style="margin-bottom:18px;">
          <div class="detail-row"><span class="detail-key">Age Category</span><span class="detail-val">${escapeHtml(part.ageCategory || `${part.age} yrs`)}</span></div>
          <div class="detail-row"><span class="detail-key">Gender</span><span class="detail-val" style="text-transform:capitalize;">${escapeHtml(part.gender)}</span></div>
          <div class="detail-row"><span class="detail-key">Mobile Number</span><span class="detail-val mono">${escapeHtml(part.phone || 'Not provided')}</span></div>
          <div class="detail-row"><span class="detail-key">Locality</span><span class="detail-val">${escapeHtml(part.village || '—')}</span></div>
          ${Array.isArray(part.teamMembers) && part.teamMembers.length > 0 ? `<div class="detail-row"><span class="detail-key">Team Members (${part.teamMembers.length})</span><span class="detail-val">${escapeHtml(part.teamMembers.join(', '))}</span></div>` : ''}
        </div>
        <h4 style="font-size:0.875rem; font-weight:600; margin-bottom:8px;">Enrolled Competitions (${pRegs.length})</h4>
        <div style="display:flex; flex-direction:column; gap:8px;">
          ${pRegs.map(r => {
            const c = comps.find(x => x.id === r.competitionId);
            const ct = cats.find(x => x.id === r.categoryId);
            const meta = attemptMeta.byRegId.get(r.id);
            const attemptTxt = meta && meta.totalAttempts > 1
              ? ` · Attempt #${meta.attemptNumber}/${meta.totalAttempts} (${meta.playedCount} played, ${meta.remainingCount} left)`
              : '';
            return `
              <div style="padding:10px 12px; border:1px solid var(--border-subtle); border-radius:var(--radius-md); display:flex; justify-content:space-between; align-items:center;">
                <div><div style="font-weight:600; font-size:0.875rem;">${escapeHtml(c?.name || '—')}</div><div class="cell-sub">${escapeHtml(r.regNumber)} · ${escapeHtml(ct?.name || '')}${escapeHtml(attemptTxt)}</div></div>
                ${statusBadge(r.paymentStatus)}
              </div>
            `;
          }).join('')}
        </div>
      `,
      footerHtml: `
        <div style="display:flex; gap:8px; width:100%;">
          <button type="button" id="drawer-del-part" class="btn btn-danger-outline" style="flex:1;">${icon('trash')} Delete Player</button>
          <button type="button" class="btn btn-secondary" style="flex:1;" onclick="window.UtsavUI.closeDrawer()">Close</button>
        </div>
      `
    });
    drawer?.querySelector('#drawer-del-part')?.addEventListener('click', () => confirmDeleteParticipant(part.id, container));
  }

  return { render };
})();
