window.UtsavPages = window.UtsavPages || {};

window.UtsavPages.results = (function () {
  const { escapeHtml, formatDateTime } = window.UtsavHelpers;
  const { icon, statusBadge, openModal, closeModal, confirmDialog, toast, emptyState } = window.UtsavUI;

  let sel = {
    competitionId: null,
    categoryId: null,
    phaseId: null,
    heatId: null,
    activeTab: 'entry',
    mobileFocusMode: false,
    sortByRank: false,
    searchQuery: '',
    focusIdx: 0,
    unsavedBuffer: {}
  };

  function render(container) {
    const fest = window.UtsavStore.getActiveFestival();
    const comps = window.UtsavStore.getCompetitions(fest.id);
    const allCats = window.UtsavStore.getCategories(fest.id);
    const allPhases = window.UtsavStore.getPhases(fest.id);
    const allHeats = window.UtsavStore.getHeats(fest.id);
    const parts = window.UtsavStore.getParticipants(fest.id);
    const allResults = window.UtsavStore.getResults(fest.id);
    const history = window.UtsavStore.getResultHistory(fest.id);
    const attemptMeta = window.UtsavStore.getAttemptMetaMap(fest.id);

    if (!sel.competitionId || !comps.some(c => c.id === sel.competitionId)) {
      sel.competitionId = comps[0]?.id || null;
    }
    const comp = comps.find(c => c.id === sel.competitionId);
    const compCats = allCats.filter(ct => ct.competitionId === sel.competitionId);
    if (!sel.categoryId || !compCats.some(ct => ct.id === sel.categoryId)) {
      sel.categoryId = compCats[0]?.id || null;
    }
    const catPhases = allPhases.filter(ph => ph.competitionId === sel.competitionId && ph.categoryId === sel.categoryId);
    if (!sel.phaseId || !catPhases.some(ph => ph.id === sel.phaseId)) {
      sel.phaseId = catPhases[0]?.id || null;
    }
    const phaseHeats = allHeats.filter(h => h.phaseId === sel.phaseId);
    if (!sel.heatId || !phaseHeats.some(h => h.id === sel.heatId)) {
      sel.heatId = phaseHeats[0]?.id || null;
    }

    const activeHeat = phaseHeats.find(h => h.id === sel.heatId);
    const heatResults = activeHeat ? allResults.filter(r => r.heatId === activeHeat.id) : [];

    let heatWorkflow = 'draft';
    if (heatResults.length > 0) {
      if (heatResults.every(r => r.workflowState === 'published')) heatWorkflow = 'published';
      else if (heatResults.every(r => r.workflowState === 'finalized' || r.workflowState === 'published')) heatWorkflow = 'finalized';
    }

    const unitLabel = comp?.resultUnit === 'time_seconds' ? 'Sec (s)'
      : comp?.resultUnit === 'distance_meters' ? 'Meters (m)'
      : comp?.resultUnit === 'points_marks' ? 'Points'
      : comp?.resultUnit === 'count' ? 'Count'
      : comp?.resultUnit === 'yes_no' ? 'Yes / No'
      : 'Rank';
    const isYesNo = comp?.resultUnit === 'yes_no';

    const unsavedCount = activeHeat
      ? activeHeat.lanes.filter(l => Boolean(sel.unsavedBuffer[`${activeHeat.id}_${l.participantId}`])).length
      : 0;

    const topThree = activeHeat
      ? heatResults
          .filter(r => r.rank && r.rank <= 3)
          .sort((a, b) => (a.rank || 999) - (b.rank || 999) || (a.tieBreakOrder || 0) - (b.tieBreakOrder || 0))
      : [];

    const orderedLanes = activeHeat
      ? (sel.sortByRank
          ? activeHeat.lanes.slice().sort((a, b) => {
              const ra = heatResults.find(x => x.participantId === a.participantId)?.rank ?? 99999;
              const rb = heatResults.find(x => x.participantId === b.participantId)?.rank ?? 99999;
              return ra - rb || a.lane - b.lane;
            })
          : activeHeat.lanes)
      : [];

    const filteredLanes = sel.searchQuery.trim()
      ? orderedLanes.filter(l => {
          const p = parts.find(x => x.id === l.participantId);
          const q = sel.searchQuery.trim().toLowerCase();
          return (p?.name || '').toLowerCase().includes(q) || (p?.bibNumber || '').toLowerCase().includes(q);
        })
      : orderedLanes;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Results Entry</h1>
          <p class="page-subtitle">${escapeHtml(comp?.name || '')} · ${unitLabel}</p>
        </div>
        <div class="page-actions desktop-only-block">
          ${activeHeat && heatResults.length > 0 ? `
            <button type="button" class="btn btn-secondary" id="btn-finalize-preview">
              ${icon('check-circle')} ${heatWorkflow === 'draft' ? 'Finalize Preview' : 'Finalized'}
            </button>
            <button type="button" class="btn btn-primary" id="btn-publish-results">
              ${icon('radio')} ${heatWorkflow === 'published' ? 'Re-Publish Live' : 'Publish Live'}
            </button>
          ` : ''}
        </div>
      </div>

      <div class="tabs-bar">
        <button type="button" class="tab-btn ${sel.activeTab === 'entry' ? 'active' : ''}" data-res-tab="entry">Result Entry</button>
        <button type="button" class="tab-btn ${sel.activeTab === 'history' ? 'active' : ''}" data-res-tab="history">Audit History (${history.length})</button>
      </div>

      ${sel.activeTab === 'history' ? renderHistoryTab(history) : `
        <div class="card" style="margin-bottom:14px;">
          <div class="card-body" style="padding:12px 14px; display:flex; flex-direction:column; gap:10px;">
            <div class="form-grid-3">
              <div class="form-group">
                <label class="form-label">Competition</label>
                <select id="res-sel-comp" class="form-select">
                  ${comps.map(c => `<option value="${c.id}" ${sel.competitionId === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Category</label>
                <select id="res-sel-cat" class="form-select">
                  ${compCats.length ? compCats.map(ct => `<option value="${ct.id}" ${sel.categoryId === ct.id ? 'selected' : ''}>${escapeHtml(ct.name)}</option>`).join('') : '<option value="">None</option>'}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Phase</label>
                <select id="res-sel-phase" class="form-select">
                  ${catPhases.length ? catPhases.map(ph => `<option value="${ph.id}" ${sel.phaseId === ph.id ? 'selected' : ''}>${escapeHtml(ph.name)}</option>`).join('') : '<option value="">None</option>'}
                </select>
              </div>
            </div>
            ${phaseHeats.length ? `
              <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                <div class="chips-scroller" style="flex:1;">
                  ${phaseHeats.map(h => `
                    <button type="button" class="filter-chip ${sel.heatId === h.id ? 'active' : ''}" data-res-heat-chip="${h.id}">
                      ${escapeHtml(h.name)} (${h.lanes.length})
                    </button>
                  `).join('')}
                </div>
                ${statusBadge(heatWorkflow)}
              </div>
            ` : ''}
          </div>
        </div>

        ${!activeHeat ? `
          <div class="card">
            ${emptyState({
              iconName: 'award',
              title: 'No heat available',
              desc: 'Generate heats under Heats & Phases first to enter participant results.',
              actionHtml: `<button type="button" class="btn btn-primary btn-sm" id="btn-go-heats">Go to Heats</button>`
            })}
          </div>
        ` : `
          ${topThree.length ? `
            <div class="card" id="res-top-leaders" style="margin-bottom:14px; border-left:3px solid var(--accent);">
              <div class="card-header" style="padding:10px 16px;">
                <div>
                  <h3 class="card-title">Top 3 Standings</h3>
                  <p class="card-subtitle">Current #1, #2, #3 leaders in ${escapeHtml(activeHeat.name)}</p>
                </div>
                <span class="badge badge-success">${topThree.length} Ranked in Top 3</span>
              </div>
              <div class="card-body" style="padding:12px 16px;">
                <div class="podium-grid" style="margin-bottom:0;">
                  ${topThree.map(r => {
                    const p = parts.find(x => x.id === r.participantId);
                    const tier = r.rank === 1 ? 'gold' : r.rank === 2 ? 'silver' : 'bronze';
                    const rkCls = r.rank === 1 ? 'rank-1' : r.rank === 2 ? 'rank-2' : 'rank-3';
                    return `
                      <div class="podium-card ${tier}">
                        <span class="rank-medal ${rkCls}" style="width:34px; height:34px; font-size:0.9rem;">#${r.rank}</span>
                        <div style="min-width:0; flex:1;">
                          <div style="font-weight:600; font-size:0.875rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(p?.name || '—')}</div>
                          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-top:2px;">
                            <span class="mono" style="font-size:0.75rem; color:var(--text-secondary);">${escapeHtml(p?.bibNumber || '')} · <strong>${escapeHtml(r.rawValue || '—')}</strong></span>
                            ${r.isTied ? `<span class="badge badge-warning">Tie</span><button type="button" class="btn btn-sm btn-secondary" data-break-tie-rank="${r.rank}" style="padding:1px 7px; min-height:22px; font-size:0.7rem;">Break Tie</button>` : ''}
                            <button type="button" class="btn btn-sm ${r.prizePhotoUrl ? 'btn-success' : 'btn-secondary'}" data-prize-photo-btn="${r.id}" style="padding:1px 7px; min-height:22px; font-size:0.7rem;" title="Upload or capture prize photo">
                              ${icon(r.prizePhotoUrl ? 'image' : 'camera')} ${r.prizePhotoUrl ? 'Photo ✓' : 'Photo'}
                            </button>
                          </div>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>
          ` : ''}

          <div class="card has-sticky-action-bar">
            <div class="card-header" style="padding:12px 16px; flex-wrap:wrap; gap:10px;">
              <div>
                <h3 class="card-title">${escapeHtml(activeHeat.name)} · ${filteredLanes.length}${filteredLanes.length !== activeHeat.lanes.length ? `/${activeHeat.lanes.length}` : ''} Athletes</h3>
                <p class="card-subtitle">Measuring ${unitLabel} (${isYesNo ? 'Yes Wins' : (comp?.rankingOrder === 'asc' ? 'Lowest Wins' : 'Highest Wins')}) · ${isYesNo ? 'Tap Yes / No then Save All' : 'Press Enter for next row'}</p>
              </div>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <div class="input-icon-wrap" style="min-width:190px;">
                  ${icon('search')}
                  <input type="text" id="res-search" class="form-control" style="height:32px; font-size:0.8125rem;" placeholder="Filter player or Bib #..." value="${escapeHtml(sel.searchQuery)}">
                </div>
                <button type="button" class="btn btn-sm ${sel.sortByRank ? 'btn-primary' : 'btn-secondary'}" id="btn-toggle-sort">
                  ${sel.sortByRank ? 'Sorted: Top Ranks' : 'Sort: Top Ranks'}
                </button>
                <button type="button" class="btn btn-sm btn-primary desktop-only-block" id="btn-save-all-top">
                  Save All (${unsavedCount})
                </button>
                <div class="mobile-only-block">
                  <button type="button" class="btn btn-sm ${sel.mobileFocusMode ? 'btn-primary' : 'btn-secondary'}" id="btn-toggle-focus">
                    ${sel.mobileFocusMode ? 'List View' : '1-by-1 Focus'}
                  </button>
                </div>
              </div>
            </div>

            <div class="table-wrap desktop-table-only">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Lane</th>
                    <th>Bib #</th>
                    <th>Participant</th>
                    <th>Result (${unitLabel})</th>
                    <th>Status</th>
                    <th>Rank</th>
                    <th style="text-align:right;">Save</th>
                  </tr>
                </thead>
                <tbody>
                  ${filteredLanes.map(l => {
                    const p = parts.find(x => x.id === l.participantId);
                    const r = heatResults.find(res => res.participantId === l.participantId);
                    const buf = sel.unsavedBuffer[`${activeHeat.id}_${l.participantId}`];
                    const curVal = buf ? buf.rawValue : (r?.rawValue || '');
                    const st = buf ? buf.status : (r?.status || 'completed');
                    const rankClass = r?.rank === 1 ? 'rank-1' : r?.rank === 2 ? 'rank-2' : r?.rank === 3 ? 'rank-3' : 'rank-other';
                    const meta = attemptMeta.get(l.participantId, sel.competitionId);
                    return `
                      <tr>
                        <td class="tabular-nums">Lane ${l.lane}</td>
                        <td class="mono" style="font-size:0.8125rem;">${escapeHtml(p?.bibNumber || '—')}</td>
                        <td>
                          <div class="cell-primary">${escapeHtml(p?.name || '—')}${p?.teamMembers?.length ? ` <span class="badge badge-info" style="font-size:0.68rem; margin-left:4px;">Team · ${p.teamMembers.length}</span>` : ''}</div>
                          <div class="cell-sub">${p?.ageCategory ? escapeHtml(p.ageCategory) : `${p?.age || ''} yrs`} · ${escapeHtml(p?.gender || '')}</div>
                          ${p?.teamMembers?.length ? `<div class="cell-sub" style="max-width:260px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(p.teamMembers.join(', '))}</div>` : ''}
                          ${meta && meta.totalAttempts > 1 ? `<div style="margin-top:3px;"><span class="badge ${meta.remainingCount === 0 ? 'badge-success' : 'badge-accent'}" style="font-size:0.7rem;">Attempt #${meta.attemptNumber}/${meta.totalAttempts} · ${meta.playedCount} played · ${meta.remainingCount} left</span></div>` : ''}
                        </td>
                        <td>
                          ${isYesNo ? `
                            <div style="display:inline-flex; gap:6px;">
                              <input type="hidden" data-desk-val="${l.participantId}" value="${escapeHtml(curVal)}">
                              <button type="button" class="btn btn-sm ${String(curVal || '').toLowerCase() === 'yes' ? 'btn-success' : 'btn-secondary'}" data-yn-pick="${l.participantId}" data-yn-val="Yes" ${st !== 'completed' ? 'disabled' : ''}>Yes</button>
                              <button type="button" class="btn btn-sm ${String(curVal || '').toLowerCase() === 'no' ? 'btn-danger-outline' : 'btn-secondary'}" data-yn-pick="${l.participantId}" data-yn-val="No" ${st !== 'completed' ? 'disabled' : ''}>No</button>
                            </div>
                          ` : `
                            <input type="text" inputmode="${comp?.resultUnit === 'count' ? 'numeric' : 'decimal'}" class="result-input" data-desk-val="${l.participantId}" value="${escapeHtml(curVal)}" placeholder="${comp?.resultUnit === 'count' ? '0' : '0.00'}" ${st !== 'completed' ? 'disabled' : ''}>
                          `}
                        </td>
                        <td>
                          <select class="form-select" style="height:34px; width:136px; font-size:0.8125rem;" data-desk-status="${l.participantId}">
                            <option value="completed" ${st === 'completed' ? 'selected' : ''}>Completed</option>
                            <option value="dns" ${st === 'dns' ? 'selected' : ''}>DNS</option>
                            <option value="dnf" ${st === 'dnf' ? 'selected' : ''}>DNF</option>
                            <option value="disqualified" ${st === 'disqualified' ? 'selected' : ''}>Disqualified</option>
                          </select>
                        </td>
                        <td>
                          ${r?.rank ? `
                            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                              <span class="rank-medal ${rankClass}">#${r.rank}</span>
                              ${r.isTied ? `<span class="badge badge-warning">Tie</span><button type="button" class="btn btn-sm btn-secondary" data-break-tie-rank="${r.rank}" style="padding:2px 8px; min-height:24px; font-size:0.72rem;">Break Tie</button>` : (r.tieBreakOrder > 0 ? `<button type="button" class="btn btn-sm btn-secondary" data-edit-tb-val="${escapeHtml(String(r.numericValue ?? r.rawValue))}" style="padding:2px 8px; min-height:24px; font-size:0.72rem;">Edit TB</button>` : '')}
                              ${r.rank >= 1 && r.rank <= 3 ? `<button type="button" class="btn btn-sm ${r.prizePhotoUrl ? 'btn-success' : 'btn-secondary'}" data-prize-photo-btn="${r.id}" style="padding:2px 8px; min-height:24px; font-size:0.72rem;" title="Prize ceremony photo (Top 3 only)">${icon(r.prizePhotoUrl ? 'image' : 'camera')} ${r.prizePhotoUrl ? 'Photo ✓' : 'Photo'}</button>` : ''}
                            </div>
                          ` : st !== 'completed' ? statusBadge(st) : (isYesNo && String(r?.rawValue || '').toLowerCase() === 'no' ? '<span class="badge badge-danger">No</span>' : '<span style="color:var(--text-muted);">—</span>')}
                        </td>
                        <td style="text-align:right;">
                          <button type="button" class="btn btn-sm ${buf ? 'btn-primary' : 'btn-secondary'}" data-save-row="${l.participantId}">${buf ? 'Save *' : 'Update'}</button>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>

            <div class="mobile-only-block" id="mobile-result-area">
              ${sel.mobileFocusMode ? renderMobileFocusEditor(activeHeat, parts, heatResults, unitLabel, attemptMeta, isYesNo) : renderMobileResultList(activeHeat, parts, heatResults, filteredLanes, attemptMeta, isYesNo)}
            </div>

            <div class="card-footer desktop-only-block">
              <span style="font-size:0.8125rem; color:var(--text-secondary);">Auto-ranking with standard tie handling (1, 1, 3, 4).</span>
              <button type="button" class="btn btn-sm btn-primary" id="btn-save-all-rows">Save Draft (${unsavedCount} unsaved)</button>
            </div>
          </div>

          <div class="mobile-sticky-bar">
            <button type="button" class="btn btn-secondary" id="mob-save-draft" style="flex:1;">
              Save Draft ${unsavedCount > 0 ? `(${unsavedCount})` : ''}
            </button>
            <button type="button" class="btn btn-primary" id="mob-publish-btn" style="flex:1;">
              ${heatWorkflow === 'draft' ? 'Finalize / Publish' : heatWorkflow === 'finalized' ? 'Publish Live' : 'Re-Publish Live'}
            </button>
          </div>
        `}
      `}
    `;

    bindEvents(container, activeHeat, heatResults, parts, comp, heatWorkflow);
  }

  function renderMobileResultList(heat, parts, heatResults, lanesOverride = null, attemptMeta = null, isYesNo = false) {
    const listLanes = lanesOverride || heat.lanes;
    return listLanes.map(l => {
      const p = parts.find(x => x.id === l.participantId);
      const r = heatResults.find(res => res.participantId === l.participantId);
      const buf = sel.unsavedBuffer[`${heat.id}_${l.participantId}`];
      const curVal = buf ? buf.rawValue : (r?.rawValue || '');
      const st = buf ? buf.status : (r?.status || 'completed');
      const isUnsaved = Boolean(buf);
      const rankClass = r?.rank === 1 ? 'rank-1' : r?.rank === 2 ? 'rank-2' : r?.rank === 3 ? 'rank-3' : 'rank-other';
      const meta = attemptMeta ? attemptMeta.get(l.participantId, heat.competitionId) : null;

      return `
        <div class="mobile-result-card">
          <div class="mobile-result-top">
            <div style="display:flex; align-items:center; gap:8px; min-width:0;">
              <span class="lane-pill">${l.lane}</span>
              <div style="min-width:0;">
                <div class="cell-primary" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(p?.name || '—')}${p?.teamMembers?.length ? ` <span class="badge badge-info" style="font-size:0.65rem; padding:1px 6px;">Team · ${p.teamMembers.length}</span>` : ''}</div>
                <div class="cell-sub mono">${escapeHtml(p?.bibNumber || '')} · <span class="save-dot ${isUnsaved ? 'unsaved' : ''}">${isUnsaved ? 'Unsaved' : 'Saved'}</span></div>
                ${p?.teamMembers?.length ? `<div class="cell-sub" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(p.teamMembers.join(', '))}</div>` : ''}
                ${meta && meta.totalAttempts > 1 ? `<div style="margin-top:3px;"><span class="badge ${meta.remainingCount === 0 ? 'badge-success' : 'badge-accent'}" style="font-size:0.68rem;">Attempt #${meta.attemptNumber}/${meta.totalAttempts} · ${meta.playedCount} played · ${meta.remainingCount} left</span></div>` : ''}
              </div>
            </div>
            ${r?.rank ? `
              <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                <span class="rank-medal ${rankClass}">#${r.rank}${r.isTied ? 'T' : ''}</span>
                ${r.isTied ? `<button type="button" class="btn btn-sm btn-secondary" data-break-tie-rank="${r.rank}" style="padding:2px 8px; min-height:24px; font-size:0.72rem;">Break Tie</button>` : (r.tieBreakOrder > 0 ? `<button type="button" class="btn btn-sm btn-secondary" data-edit-tb-val="${escapeHtml(String(r.numericValue ?? r.rawValue))}" style="padding:2px 8px; min-height:24px; font-size:0.72rem;">Edit TB</button>` : '')}
                ${r.rank >= 1 && r.rank <= 3 ? `<button type="button" class="btn btn-sm ${r.prizePhotoUrl ? 'btn-success' : 'btn-secondary'}" data-prize-photo-btn="${r.id}" style="padding:2px 8px; min-height:24px; font-size:0.72rem;">${icon(r.prizePhotoUrl ? 'image' : 'camera')}</button>` : ''}
              </div>
            ` : st !== 'completed' ? statusBadge(st) : (isYesNo && String(r?.rawValue || '').toLowerCase() === 'no' ? '<span class="badge badge-danger">No</span>' : '')}
          </div>
          <div class="mobile-result-controls">
            ${isYesNo ? `
              <div style="display:inline-flex; gap:6px;">
                <input type="hidden" data-mob-val="${l.participantId}" value="${escapeHtml(curVal)}">
                <button type="button" class="btn btn-sm ${String(curVal || '').toLowerCase() === 'yes' ? 'btn-success' : 'btn-secondary'}" style="flex:1; height:44px;" data-yn-pick="${l.participantId}" data-yn-val="Yes" ${st !== 'completed' ? 'disabled' : ''}>Yes</button>
                <button type="button" class="btn btn-sm ${String(curVal || '').toLowerCase() === 'no' ? 'btn-danger-outline' : 'btn-secondary'}" style="flex:1; height:44px;" data-yn-pick="${l.participantId}" data-yn-val="No" ${st !== 'completed' ? 'disabled' : ''}>No</button>
              </div>
            ` : `
              <input type="text" inputmode="decimal" class="result-input" data-mob-val="${l.participantId}" value="${escapeHtml(curVal)}" placeholder="Enter score / time" ${st !== 'completed' ? 'disabled' : ''}>
            `}
            <select class="form-select" data-mob-status="${l.participantId}" style="height:44px;">
              <option value="completed" ${st === 'completed' ? 'selected' : ''}>Completed</option>
              <option value="dns" ${st === 'dns' ? 'selected' : ''}>DNS</option>
              <option value="dnf" ${st === 'dnf' ? 'selected' : ''}>DNF</option>
              <option value="disqualified" ${st === 'disqualified' ? 'selected' : ''}>DQ</option>
            </select>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderMobileFocusEditor(heat, parts, heatResults, unitLabel, attemptMeta = null, isYesNo = false) {
    if (heat.lanes.length === 0) return '';
    if (sel.focusIdx >= heat.lanes.length) sel.focusIdx = 0;
    const l = heat.lanes[sel.focusIdx];
    const p = parts.find(x => x.id === l.participantId);
    const r = heatResults.find(res => res.participantId === l.participantId);
    const buf = sel.unsavedBuffer[`${heat.id}_${l.participantId}`];
    const curVal = buf ? buf.rawValue : (r?.rawValue || '');
    const st = buf ? buf.status : (r?.status || 'completed');
    const meta = attemptMeta ? attemptMeta.get(l.participantId, heat.competitionId) : null;

    return `
      <div style="padding:16px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <span class="badge badge-neutral">Athlete ${sel.focusIdx + 1} of ${heat.lanes.length}</span>
          <span class="save-dot ${buf ? 'unsaved' : ''}">${buf ? 'Unsaved change' : 'Saved'}</span>
        </div>
        <div style="padding:14px; border-radius:var(--radius-md); background:var(--bg-surface-subtle); border:1px solid var(--border-subtle); margin-bottom:14px;">
          <div style="font-size:1.05rem; font-weight:600;">${escapeHtml(p?.name || '—')}</div>
          <div style="font-size:0.8125rem; color:var(--text-secondary);">Lane ${l.lane} · <span class="mono">${escapeHtml(p?.bibNumber || '')}</span> · ${r?.rank ? `Current Rank #${r.rank}` : 'Unranked'}</div>
          ${meta && meta.totalAttempts > 1 ? `<div style="margin-top:6px;"><span class="badge ${meta.remainingCount === 0 ? 'badge-success' : 'badge-accent'}">Attempt #${meta.attemptNumber}/${meta.totalAttempts} · ${meta.playedCount} played · ${meta.remainingCount} left</span></div>` : ''}
        </div>
        <div class="form-grid" style="margin-bottom:14px;">
          <div class="form-group">
            <label class="form-label">Result (${unitLabel})</label>
            ${isYesNo ? `
              <div style="display:flex; gap:8px;">
                <input type="hidden" data-mob-val="${l.participantId}" value="${escapeHtml(curVal)}">
                <button type="button" class="btn ${String(curVal || '').toLowerCase() === 'yes' ? 'btn-success' : 'btn-secondary'}" style="flex:1;" data-yn-pick="${l.participantId}" data-yn-val="Yes" ${st !== 'completed' ? 'disabled' : ''}>Yes</button>
                <button type="button" class="btn ${String(curVal || '').toLowerCase() === 'no' ? 'btn-danger-outline' : 'btn-secondary'}" style="flex:1;" data-yn-pick="${l.participantId}" data-yn-val="No" ${st !== 'completed' ? 'disabled' : ''}>No</button>
              </div>
            ` : `
              <input type="text" inputmode="decimal" class="result-input" data-mob-val="${l.participantId}" value="${escapeHtml(curVal)}" placeholder="0.00" ${st !== 'completed' ? 'disabled' : ''}>
            `}
          </div>
          <div class="form-group">
            <label class="form-label">Status</label>
            <select class="form-select" data-mob-status="${l.participantId}">
              <option value="completed" ${st === 'completed' ? 'selected' : ''}>Completed</option>
              <option value="dns" ${st === 'dns' ? 'selected' : ''}>DNS (Did Not Start)</option>
              <option value="dnf" ${st === 'dnf' ? 'selected' : ''}>DNF (Did Not Finish)</option>
              <option value="disqualified" ${st === 'disqualified' ? 'selected' : ''}>Disqualified</option>
            </select>
          </div>
        </div>
        <div style="display:flex; gap:8px;">
          <button type="button" class="btn btn-secondary" id="focus-prev" style="flex:1;" ${sel.focusIdx === 0 ? 'disabled' : ''}>← Prev</button>
          <button type="button" class="btn btn-primary" id="focus-next" style="flex:1;">${sel.focusIdx < heat.lanes.length - 1 ? 'Save & Next →' : 'Save Current'}</button>
        </div>
      </div>
    `;
  }

  function bindEvents(container, activeHeat, heatResults, parts, comp, heatWorkflow) {
    container.querySelectorAll('[data-res-tab]').forEach(btn => {
      btn.addEventListener('click', () => { sel.activeTab = btn.dataset.resTab; render(container); });
    });
    if (sel.activeTab === 'history') return;

    container.querySelector('#res-sel-comp')?.addEventListener('change', (e) => { sel.competitionId = e.target.value; sel.categoryId = null; sel.phaseId = null; sel.heatId = null; render(container); });
    container.querySelector('#res-sel-cat')?.addEventListener('change', (e) => { sel.categoryId = e.target.value; sel.phaseId = null; sel.heatId = null; render(container); });
    container.querySelector('#res-sel-phase')?.addEventListener('change', (e) => { sel.phaseId = e.target.value; sel.heatId = null; render(container); });
    container.querySelectorAll('[data-res-heat-chip]').forEach(chip => {
      chip.addEventListener('click', () => { sel.heatId = chip.dataset.resHeatChip; sel.focusIdx = 0; render(container); });
    });

    container.querySelector('#btn-go-heats')?.addEventListener('click', () => window.UtsavMain.navigate('heats'));
    if (!activeHeat) return;

    container.querySelector('#btn-toggle-focus')?.addEventListener('click', () => {
      sel.mobileFocusMode = !sel.mobileFocusMode;
      render(container);
    });

    container.querySelector('#res-search')?.addEventListener('input', (e) => {
      sel.searchQuery = e.target.value;
      render(container);
      const inp = container.querySelector('#res-search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });

    container.querySelector('#btn-toggle-sort')?.addEventListener('click', () => {
      sel.sortByRank = !sel.sortByRank;
      render(container);
    });

    const updateUnsavedLabels = () => {
      const n = activeHeat.lanes.filter(l => Boolean(sel.unsavedBuffer[`${activeHeat.id}_${l.participantId}`])).length;
      const topBtn = container.querySelector('#btn-save-all-top');
      const botBtn = container.querySelector('#btn-save-all-rows');
      const mobBtn = container.querySelector('#mob-save-draft');
      if (topBtn) topBtn.textContent = `Save All (${n})`;
      if (botBtn) botBtn.textContent = `Save Draft (${n} unsaved)`;
      if (mobBtn) mobBtn.textContent = n > 0 ? `Save Draft (${n})` : 'Save Draft';
    };

    const bufferChange = (pid, rawValue, status) => {
      sel.unsavedBuffer[`${activeHeat.id}_${pid}`] = { rawValue, status };
      updateUnsavedLabels();
    };

    const deskInputs = [...container.querySelectorAll('[data-desk-val]')];
    deskInputs.forEach((inp, idx) => {
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const next = deskInputs[idx + 1];
          if (next && !next.disabled) { next.focus(); next.select?.(); }
        }
      });
    });

    container.querySelectorAll('[data-desk-val], [data-mob-val]').forEach(inp => {
      inp.addEventListener('input', () => {
        const pid = inp.dataset.deskVal || inp.dataset.mobVal;
        const stEl = container.querySelector(`[data-desk-status="${pid}"]`) || container.querySelector(`[data-mob-status="${pid}"]`);
        bufferChange(pid, inp.value, stEl ? stEl.value : 'completed');
      });
    });

    container.querySelectorAll('[data-yn-pick]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.ynPick;
        const val = btn.dataset.ynVal;
        const stEl = container.querySelector(`[data-desk-status="${pid}"]`) || container.querySelector(`[data-mob-status="${pid}"]`);
        bufferChange(pid, val, stEl ? stEl.value : 'completed');
        render(container);
      });
    });

    container.querySelectorAll('[data-desk-status], [data-mob-status]').forEach(select => {
      select.addEventListener('change', () => {
        const pid = select.dataset.deskStatus || select.dataset.mobStatus;
        const valEl = container.querySelector(`[data-desk-val="${pid}"]`) || container.querySelector(`[data-mob-val="${pid}"]`);
        if (valEl) valEl.disabled = select.value !== 'completed';
        bufferChange(pid, select.value === 'completed' && valEl ? valEl.value : '', select.value);
        render(container);
      });
    });

    const saveAllBuffered = async () => {
      const entries = [];
      for (const l of activeHeat.lanes) {
        const key = `${activeHeat.id}_${l.participantId}`;
        const buf = sel.unsavedBuffer[key];
        const valEl = container.querySelector(`[data-desk-val="${l.participantId}"]`) || container.querySelector(`[data-mob-val="${l.participantId}"]`);
        const stEl = container.querySelector(`[data-desk-status="${l.participantId}"]`) || container.querySelector(`[data-mob-status="${l.participantId}"]`);
        if (buf) {
          const st = buf.status || 'completed';
          const rv = buf.rawValue ?? '';
          if (rv !== '' || st !== 'completed') {
            entries.push({ participantId: l.participantId, rawValue: st === 'completed' ? rv : '', status: st });
          }
          delete sel.unsavedBuffer[key];
        } else if (valEl) {
          const st = stEl?.value || 'completed';
          const rv = valEl.value || '';
          const prev = heatResults.find(x => x.participantId === l.participantId);
          const changed = (!prev && (rv !== '' || st !== 'completed')) || (prev && (prev.rawValue !== rv || prev.status !== st));
          if (changed && (rv !== '' || st !== 'completed')) {
            entries.push({ participantId: l.participantId, rawValue: st === 'completed' ? rv : '', status: st });
          }
        }
      }
      if (entries.length > 0) {
        const batchRes = await window.UtsavStore.upsertHeatResultsBatch(activeHeat.id, entries);
        if (batchRes && batchRes.ok === false) {
          toast('Save Error', batchRes.error || 'Could not save batch.', 'danger');
        }
      }
      return entries.length;
    };

    container.querySelectorAll('[data-save-row]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const pid = btn.dataset.saveRow;
        const buf = sel.unsavedBuffer[`${activeHeat.id}_${pid}`];
        const valEl = container.querySelector(`[data-desk-val="${pid}"]`);
        const stEl = container.querySelector(`[data-desk-status="${pid}"]`);
        const curStatus = stEl ? stEl.value : (buf ? buf.status : 'completed');
        const curRaw = buf ? buf.rawValue : (valEl ? valEl.value : '');
        const res = await window.UtsavStore.upsertHeatResult({
          heatId: activeHeat.id,
          participantId: pid,
          rawValue: curStatus === 'completed' ? curRaw : '',
          status: curStatus
        });
        if (res && res.ok === false) { toast('Error', res.error, 'danger'); return; }
        delete sel.unsavedBuffer[`${activeHeat.id}_${pid}`];
        toast('Result Saved', 'Rank & ties updated.', 'success');
        render(container);
      });
    });

    const handleSaveDraft = async () => {
      const savedCnt = await saveAllBuffered();
      toast('All Results Saved', savedCnt > 0 ? `Saved ${savedCnt} entries and updated rankings.` : 'All entered results ranked.', 'success');
      render(container);
    };

    container.querySelector('#btn-save-all-top')?.addEventListener('click', handleSaveDraft);
    container.querySelector('#btn-save-all-rows')?.addEventListener('click', handleSaveDraft);
    container.querySelector('#mob-save-draft')?.addEventListener('click', handleSaveDraft);

    container.querySelector('#focus-prev')?.addEventListener('click', () => {
      if (sel.focusIdx > 0) { sel.focusIdx--; render(container); }
    });
    container.querySelector('#focus-next')?.addEventListener('click', async () => {
      await saveAllBuffered();
      if (sel.focusIdx < activeHeat.lanes.length - 1) sel.focusIdx++;
      else toast('Heat Saved', 'All entered values saved.', 'success');
      render(container);
    });

    const openFinalizeOrPublishModal = async () => {
      await saveAllBuffered();
      const latestRes = window.UtsavStore.getResults(comp.festivalId).filter(r => r.heatId === activeHeat.id).sort((a, b) => (a.rank || 999) - (b.rank || 999));
      const modal = openModal({
        title: `Finalize & Publish — ${activeHeat.name}`,
        bodyHtml: `
          <p style="font-size:0.875rem; color:var(--text-secondary); margin-bottom:12px;">Review standings before finalizing or broadcasting live:</p>
          <div class="detail-list">
            ${latestRes.length ? latestRes.map(r => {
              const p = parts.find(x => x.id === r.participantId);
              return `
                <div class="detail-row">
                  <span class="detail-key">${r.rank ? `#${r.rank}${r.isTied ? ' (Tie)' : ''}` : r.status.toUpperCase()} · ${escapeHtml(p?.name || '')}</span>
                  <span class="detail-val mono">${escapeHtml(r.rawValue || '—')}</span>
                </div>
              `;
            }).join('') : '<div style="font-size:0.875rem; color:var(--text-muted);">No results saved yet.</div>'}
          </div>
        `,
        footerHtml: `
          <button type="button" class="btn btn-secondary" id="fp-finalize">Finalize Only</button>
          <button type="button" class="btn btn-primary" id="fp-publish">${icon('radio')} Publish Live</button>
        `
      });
      modal.querySelector('#fp-finalize').addEventListener('click', async () => {
        const res = await window.UtsavStore.transitionHeatResultsWorkflow(activeHeat.id, 'finalized');
        closeModal();
        if (!res.ok) toast('Error', res.error, 'danger');
        else { toast('Results Finalized', `${res.count} results finalized.`, 'success'); render(container); }
      });
      modal.querySelector('#fp-publish').addEventListener('click', async () => {
        const res = await window.UtsavStore.transitionHeatResultsWorkflow(activeHeat.id, 'published');
        closeModal();
        if (!res.ok) toast('Error', res.error, 'danger');
        else { toast('Published Live', 'Public Live Portal updated.', 'success'); render(container); }
      });
    };

    const openTieBreakModal = (tiedRows, baseRank) => {
      if (!tiedRows || tiedRows.length < 2) return;
      let tbRound = 2;
      let ordered = tiedRows
        .slice()
        .sort((a, b) => (a.rank || 999) - (b.rank || 999))
        .map(r => {
          const p = parts.find(x => x.id === r.participantId);
          return {
            participantId: r.participantId,
            name: p?.name || 'Participant',
            bib: p?.bibNumber || '',
            origVal: r.rawValue || '—',
            tbScore: '',
            prevLog: []
          };
        });

      const modal = openModal({
        title: `Break Tie for Rank #${baseRank}`,
        size: 'modal-md',
        bodyHtml: `<div id="tie-break-body"></div>`,
        footerHtml: `
          <button type="button" class="btn btn-secondary" id="tb-next-round">+ Round 3</button>
          <div style="display:flex; gap:8px; margin-left:auto;">
            <button type="button" class="btn btn-secondary" id="tb-cancel">Cancel</button>
            <button type="button" class="btn btn-primary" id="tb-apply">Apply Tie-Breaker</button>
          </div>
        `
      });
      const tbBody = modal.querySelector('#tie-break-body');
      const nextRoundBtn = modal.querySelector('#tb-next-round');

      const drawTb = () => {
        const scoreOrder = comp?.rankingOrder || 'desc';
        const enteredNums = ordered.map(x => (x.tbScore !== '' && !isNaN(Number(x.tbScore)) ? Number(x.tbScore) : null));
        const allEntered = enteredNums.every(v => v !== null);
        const stillTied = allEntered && new Set(enteredNums).size < enteredNums.length;

        if (nextRoundBtn) nextRoundBtn.textContent = `+ Round ${tbRound + 1} (If Still Tied)`;

        tbBody.innerHTML = `
          <p style="font-size:0.8125rem; color:var(--text-secondary); margin-bottom:10px;">
            <strong>Round ${tbRound} Tie-Breaker</strong> (same heat, no new Phase). Enter scores or use <strong>↑</strong> to set #${baseRank}–#${baseRank + ordered.length - 1}:
          </p>
          ${stillTied ? `
            <div style="margin-bottom:10px; padding:8px 12px; border-radius:var(--radius-sm); background:var(--warning-subtle); color:var(--warning-text); border:1px solid var(--warning-border); font-size:0.8125rem;">
              Round ${tbRound} scores are still tied! Click <strong>+ Round ${tbRound + 1}</strong> to play another round before applying.
            </div>
          ` : ''}
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${ordered.map((row, idx) => `
              <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:10px 12px; border:1px solid var(--border-subtle); border-radius:var(--radius-md); background:var(--bg-surface-subtle); flex-wrap:wrap;">
                <div style="display:flex; align-items:center; gap:10px; min-width:150px; flex:1;">
                  <span class="rank-medal ${baseRank + idx === 1 ? 'rank-1' : baseRank + idx === 2 ? 'rank-2' : baseRank + idx === 3 ? 'rank-3' : 'rank-other'}">#${baseRank + idx}</span>
                  <div>
                    <div style="font-weight:600; font-size:0.875rem;">${escapeHtml(row.name)}</div>
                    <div class="cell-sub mono">${escapeHtml(row.bib)} · R1: ${escapeHtml(row.origVal)}${row.prevLog.length ? ` · ${escapeHtml(row.prevLog.join(' · '))}` : ''}</div>
                  </div>
                </div>
                <div style="display:flex; align-items:center; gap:6px;">
                  <input type="number" step="any" class="form-control" data-tb-score="${idx}" value="${escapeHtml(row.tbScore)}" placeholder="R${tbRound} Score" style="width:104px; height:34px; font-size:0.8125rem;">
                  <button type="button" class="btn btn-sm btn-secondary" data-tb-up="${idx}" ${idx === 0 ? 'disabled' : ''} title="Move Up">↑</button>
                </div>
              </div>
            `).join('')}
          </div>
          <p style="font-size:0.75rem; color:var(--text-muted); margin-top:10px;">
            Other players below rank #${baseRank} (e.g. #${baseRank + ordered.length}) keep their exact positions automatically.
          </p>
        `;

        tbBody.querySelectorAll('[data-tb-score]').forEach(inp => {
          inp.addEventListener('input', () => {
            const i = Number(inp.dataset.tbScore);
            ordered[i].tbScore = inp.value;
            const nums = ordered.map(x => (x.tbScore !== '' && !isNaN(Number(x.tbScore)) ? Number(x.tbScore) : null));
            if (nums.every(v => v !== null)) {
              if (new Set(nums).size === ordered.length) {
                ordered.sort((a, b) => scoreOrder === 'asc'
                  ? Number(a.tbScore) - Number(b.tbScore)
                  : Number(b.tbScore) - Number(a.tbScore)
                );
              }
              drawTb();
              const focused = tbBody.querySelector(`[data-tb-score="${i}"]`);
              if (focused && new Set(nums).size !== ordered.length) focused.focus();
            }
          });
        });

        tbBody.querySelectorAll('[data-tb-up]').forEach(upBtn => {
          upBtn.addEventListener('click', () => {
            const i = Number(upBtn.dataset.tbUp);
            if (i <= 0) return;
            const tmp = ordered[i - 1];
            ordered[i - 1] = ordered[i];
            ordered[i] = tmp;
            drawTb();
          });
        });
      };

      nextRoundBtn?.addEventListener('click', () => {
        ordered.forEach(x => {
          if (x.tbScore !== '') x.prevLog.push(`R${tbRound}:${x.tbScore}`);
          x.tbScore = '';
        });
        tbRound++;
        drawTb();
      });

      drawTb();
      modal.querySelector('#tb-cancel').addEventListener('click', closeModal);
      modal.querySelector('#tb-apply').addEventListener('click', async () => {
        const notesList = ordered.map((x, idx) => {
          const hist = [...x.prevLog, ...(x.tbScore !== '' ? [`R${tbRound}:${x.tbScore}`] : [])].join(', ');
          return hist ? `Tie-breaker #${baseRank + idx} (${hist})` : `Tie-breaker position #${baseRank + idx}`;
        });
        const res = await window.UtsavStore.resolveHeatTieBreak(
          activeHeat.id,
          ordered.map(x => x.participantId),
          notesList
        );
        closeModal();
        if (!res.ok) toast('Tie-Break Error', res.error, 'danger');
        else {
          toast('Tie Resolved', `Updated ranks #${baseRank}–#${baseRank + ordered.length - 1} cleanly.`, 'success');
          render(container);
        }
      });
    };

    container.querySelectorAll('[data-break-tie-rank]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tiedRank = Number(btn.dataset.breakTieRank);
        const tiedRows = window.UtsavStore.getResults(comp.festivalId)
          .filter(r => r.heatId === activeHeat.id && r.rank === tiedRank && r.isTied);
        openTieBreakModal(tiedRows, tiedRank);
      });
    });

    container.querySelectorAll('[data-edit-tb-val]').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetVal = btn.dataset.editTbVal;
        const groupRows = window.UtsavStore.getResults(comp.festivalId)
          .filter(r => r.heatId === activeHeat.id && r.status === 'completed' && String(r.numericValue ?? r.rawValue) === targetVal);
        const baseRank = Math.min(...groupRows.map(r => r.rank || 999));
        openTieBreakModal(groupRows, baseRank);
      });
    });

    const compressImageFile = (file) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read selected file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file.'));
        img.onload = () => {
          const maxDim = 720;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.max(1, Math.round(w * ratio));
            h = Math.max(1, Math.round(h * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.78));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

    const openPrizePhotoModal = (resultRow) => {
      if (!resultRow || !resultRow.rank || resultRow.rank < 1 || resultRow.rank > 3) {
        toast('Top 3 Only', 'Prize photos can only be attached to Top 1, 2, or 3 winners.', 'warning');
        return;
      }
      const winner = parts.find(x => x.id === resultRow.participantId);
      let pendingUrl = resultRow.prizePhotoUrl || '';

      const modal = openModal({
        title: `Prize Photo — #${resultRow.rank} ${winner?.name || ''}`,
        bodyHtml: `
          <p style="font-size:0.8125rem; color:var(--text-secondary); margin-bottom:12px;">
            Upload or snap a camera photo for <strong>#${resultRow.rank}</strong> (${escapeHtml(comp?.name || '')}). Click <strong>Publish Live</strong> afterwards so spectators see the image icon.
          </p>
          <input type="file" id="prize-cam-input" accept="image/*" capture="environment" style="display:none;">
          <input type="file" id="prize-gal-input" accept="image/*" style="display:none;">
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
            <button type="button" class="btn btn-primary" id="btn-prize-cam" style="flex:1;">${icon('camera')} Take Camera Photo</button>
            <button type="button" class="btn btn-secondary" id="btn-prize-gal" style="flex:1;">${icon('image')} Upload Image</button>
          </div>
          <div id="prize-photo-preview-box" style="border:1px dashed var(--border-subtle); border-radius:var(--radius-md); padding:12px; text-align:center; background:var(--bg-surface-subtle);">
            ${pendingUrl ? `<img src="${escapeHtml(pendingUrl)}" alt="Prize photo preview" style="max-width:100%; max-height:280px; border-radius:var(--radius-sm); object-fit:contain;">` : `<span style="font-size:0.8125rem; color:var(--text-muted);">No prize photo selected yet.</span>`}
          </div>
        `,
        footerHtml: `
          <div style="display:flex; gap:8px; width:100%; justify-content:space-between; flex-wrap:wrap;">
            ${pendingUrl ? `<button type="button" class="btn btn-danger-outline" id="btn-prize-remove">Remove Photo</button>` : '<span></span>'}
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn btn-secondary" id="btn-prize-cancel">Cancel</button>
              <button type="button" class="btn btn-primary" id="btn-prize-save">Save Photo</button>
            </div>
          </div>
        `
      });

      const handlePick = async (file) => {
        if (!file) return;
        try {
          pendingUrl = await compressImageFile(file);
          const box = modal.querySelector('#prize-photo-preview-box');
          if (box) {
            box.innerHTML = `<img src="${escapeHtml(pendingUrl)}" alt="Prize photo preview" style="max-width:100%; max-height:280px; border-radius:var(--radius-sm); object-fit:contain;">`;
          }
        } catch (err) {
          toast('Image Error', err.message || 'Could not process image.', 'danger');
        }
      };

      const camInp = modal.querySelector('#prize-cam-input');
      const galInp = modal.querySelector('#prize-gal-input');
      modal.querySelector('#btn-prize-cam').addEventListener('click', () => camInp.click());
      modal.querySelector('#btn-prize-gal').addEventListener('click', () => galInp.click());
      camInp.addEventListener('change', (e) => handlePick(e.target.files?.[0]));
      galInp.addEventListener('change', (e) => handlePick(e.target.files?.[0]));
      modal.querySelector('#btn-prize-cancel').addEventListener('click', closeModal);
      modal.querySelector('#btn-prize-remove')?.addEventListener('click', async () => {
        const res = await window.UtsavStore.saveResultPrizePhoto(resultRow.id, '');
        closeModal();
        if (!res.ok) toast('Error', res.error, 'danger');
        else { toast('Photo Removed', 'Prize photo removed.', 'success'); render(container); }
      });
      modal.querySelector('#btn-prize-save').addEventListener('click', async () => {
        if (!pendingUrl) {
          toast('Select Image', 'Take a camera photo or upload an image first.', 'warning');
          return;
        }
        const saveBtn = modal.querySelector('#btn-prize-save');
        saveBtn.disabled = true;
        const res = await window.UtsavStore.saveResultPrizePhoto(resultRow.id, pendingUrl);
        closeModal();
        if (!res.ok) toast('Error', res.error, 'danger');
        else {
          toast('Prize Photo Saved', 'Click Re-Publish / Publish Live to update the public view.', 'success');
          render(container);
        }
      });
    };

    container.querySelectorAll('[data-prize-photo-btn]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.prizePhotoBtn;
        const rRow = window.UtsavStore.getResults(comp.festivalId).find(x => x.id === rid);
        if (rRow) openPrizePhotoModal(rRow);
      });
    });

    container.querySelector('#btn-finalize-preview')?.addEventListener('click', openFinalizeOrPublishModal);
    container.querySelector('#mob-publish-btn')?.addEventListener('click', openFinalizeOrPublishModal);

    container.querySelector('#btn-publish-results')?.addEventListener('click', () => {
      confirmDialog({
        title: 'Publish Results Live',
        message: `Publish ${comp?.name} (${activeHeat.name}) to spectators on the Public Live Portal?`,
        confirmLabel: 'Publish Live',
        onConfirm: async () => {
          const res = await window.UtsavStore.transitionHeatResultsWorkflow(activeHeat.id, 'published');
          if (!res.ok) toast('Error', res.error, 'danger');
          else { toast('Published Live', 'Public Live Portal updated.', 'success'); render(container); }
        }
      });
    });
  }

  function renderHistoryTab(history) {
    if (history.length === 0) {
      return `<div class="card">${emptyState({ iconName: 'clock', title: 'No result corrections logged', desc: 'Edits to entered results are automatically archived here.' })}</div>`;
    }
    return `
      <div class="card">
        <div class="card-header"><h3 class="card-title">Result Audit History</h3></div>
        <div class="table-wrap desktop-table-only">
          <table class="data-table">
            <thead><tr><th>Time</th><th>Participant</th><th>Competition</th><th>Change</th><th>Reason</th><th>Actor</th></tr></thead>
            <tbody>
              ${history.map(h => `
                <tr>
                  <td style="font-size:0.8125rem; color:var(--text-secondary);">${formatDateTime(h.timestamp)}</td>
                  <td class="cell-primary">${escapeHtml(h.participantName)}</td>
                  <td>${escapeHtml(h.competitionName)}</td>
                  <td class="mono"><span style="color:var(--text-muted); text-decoration:line-through;">${escapeHtml(h.oldValue)}</span> → <strong>${escapeHtml(h.newValue)}</strong></td>
                  <td style="font-size:0.8125rem;">${escapeHtml(h.reason)}</td>
                  <td style="font-size:0.8125rem;">${escapeHtml(h.actor)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="mobile-cards-list">
          ${history.map(h => `
            <div class="mobile-item-card">
              <div class="mobile-item-top">
                <strong style="font-size:0.875rem;">${escapeHtml(h.participantName)}</strong>
                <span class="mono" style="font-size:0.8125rem;">${escapeHtml(h.oldValue)} → <strong>${escapeHtml(h.newValue)}</strong></span>
              </div>
              <div class="cell-sub">${escapeHtml(h.competitionName)} · ${escapeHtml(h.reason)}</div>
              <div class="cell-sub">${escapeHtml(h.actor)} · ${formatDateTime(h.timestamp)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  return { render };
})();
