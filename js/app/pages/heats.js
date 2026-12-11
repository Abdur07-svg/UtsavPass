window.UtsavPages = window.UtsavPages || {};

window.UtsavPages.heats = (function () {
  const { escapeHtml } = window.UtsavHelpers;
  const { icon, statusBadge, openModal, closeModal, toast, emptyState } = window.UtsavUI;

  let sel = { competitionId: null, categoryId: null, phaseId: null, activeHeatId: null };

  function render(container) {
    const fest = window.UtsavStore.getActiveFestival();
    const comps = window.UtsavStore.getCompetitions(fest.id);
    const allCats = window.UtsavStore.getCategories(fest.id);
    const allPhases = window.UtsavStore.getPhases(fest.id);
    const allHeats = window.UtsavStore.getHeats(fest.id);
    const parts = window.UtsavStore.getParticipants(fest.id);
    const regs = window.UtsavStore.getRegistrations(fest.id);
    const results = window.UtsavStore.getResults(fest.id);
    const attemptMeta = window.UtsavStore.getAttemptMetaMap(fest.id);

    if (!sel.competitionId || !comps.some(c => c.id === sel.competitionId)) {
      sel.competitionId = comps[0]?.id || null;
    }
    const compCats = allCats.filter(ct => ct.competitionId === sel.competitionId);
    if (!sel.categoryId || !compCats.some(ct => ct.id === sel.categoryId)) {
      sel.categoryId = compCats[0]?.id || null;
    }
    const catPhases = allPhases.filter(ph => ph.competitionId === sel.competitionId && ph.categoryId === sel.categoryId);
    if (!sel.phaseId || !catPhases.some(ph => ph.id === sel.phaseId)) {
      sel.phaseId = catPhases[0]?.id || null;
    }

    const activePhase = catPhases.find(p => p.id === sel.phaseId);
    const phaseHeats = allHeats.filter(h => h.phaseId === sel.phaseId);
    if (!sel.activeHeatId || !phaseHeats.some(h => h.id === sel.activeHeatId)) {
      sel.activeHeatId = phaseHeats[0]?.id || null;
    }
    const mobileActiveHeat = phaseHeats.find(h => h.id === sel.activeHeatId);

    const enrolledRegs = regs.filter(r => r.competitionId === sel.competitionId && r.categoryId === sel.categoryId);
    const qualifiersLimit = activePhase ? activePhase.qualifiersCount : 3;

    const qualifyingEntries = [];
    phaseHeats.forEach(h => {
      results
        .filter(r => r.heatId === h.id && r.rank !== null && r.rank <= qualifiersLimit)
        .sort((a, b) => a.rank - b.rank)
        .forEach(r => {
          const p = parts.find(x => x.id === r.participantId);
          if (p) qualifyingEntries.push({ heatName: h.name, participant: p, rank: r.rank });
        });
    });

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Heats & Phases</h1>
          <p class="page-subtitle">Rule: Top ${qualifiersLimit} advance · ${enrolledRegs.length} enrolled</p>
        </div>
        <div class="page-actions">
          <input type="number" id="heat-cap-input" class="form-control" title="Heat Capacity" style="width:74px; height:36px;" min="2" max="500" value="${fest.defaultHeatCapacity || 6}">
          <button type="button" class="btn btn-secondary" id="btn-single-group-heat" title="Put all enrolled players into 1 unified Final Heat" ${!sel.categoryId || enrolledRegs.length === 0 ? 'disabled' : ''}>
            All in 1 Group (${enrolledRegs.length})
          </button>
          <button type="button" class="btn btn-primary" id="btn-auto-gen-heats" ${!sel.categoryId ? 'disabled' : ''}>
            ${icon('sparkles')} Auto-Generate
          </button>
        </div>
      </div>

      <div class="card" style="margin-bottom:14px;">
        <div class="card-body" style="padding:12px 14px;">
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Competition</label>
              <select id="heat-sel-comp" class="form-select">
                ${comps.map(c => `<option value="${c.id}" ${sel.competitionId === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Category</label>
              <select id="heat-sel-cat" class="form-select">
                ${compCats.length ? compCats.map(ct => `<option value="${ct.id}" ${sel.categoryId === ct.id ? 'selected' : ''}>${escapeHtml(ct.name)}</option>`).join('') : '<option value="">None</option>'}
              </select>
            </div>
          </div>
        </div>
      </div>

      ${catPhases.length ? `
        <div class="tabs-bar">
          ${catPhases.map(ph => `
            <button type="button" class="tab-btn ${sel.phaseId === ph.id ? 'active' : ''}" data-heat-phase-tab="${ph.id}">${escapeHtml(ph.name)}</button>
          `).join('')}
        </div>
      ` : ''}

      ${qualifyingEntries.length ? `
        <div class="card" style="margin-bottom:14px; border-left:3px solid var(--success);">
          <div class="card-body" style="padding:10px 14px;">
            <div style="font-size:0.8125rem; font-weight:600; margin-bottom:6px;">Advancing Qualifiers (Top ${qualifiersLimit})</div>
            <div class="chips-scroller">
              ${qualifyingEntries.map(q => `<span class="badge badge-success">#${q.rank} ${escapeHtml(q.participant.name)}</span>`).join('')}
            </div>
          </div>
        </div>
      ` : ''}

      ${phaseHeats.length === 0 ? `
        <div class="card">
          ${emptyState({
            iconName: 'layers',
            title: 'No heats generated yet',
            desc: enrolledRegs.length > 0
              ? `${enrolledRegs.length} enrolled athletes ready to be balanced into heats.`
              : 'No registered participants in this category yet.',
            actionHtml: enrolledRegs.length > 0 ? `<button type="button" class="btn btn-primary btn-sm" id="btn-empty-gen-heats">${icon('sparkles')} Generate Heats</button>` : ''
          })}
        </div>
      ` : `
        <div class="heats-grid desktop-only-block" style="display:grid;">
          ${phaseHeats.map(h => renderHeatCard(h, parts, results, qualifiersLimit, phaseHeats.length > 1, attemptMeta)).join('')}
        </div>

        <div class="mobile-only-block">
          <div class="chips-scroller" style="margin-bottom:12px;">
            ${phaseHeats.map(h => `
              <button type="button" class="filter-chip ${sel.activeHeatId === h.id ? 'active' : ''}" data-mob-heat-chip="${h.id}">
                ${escapeHtml(h.name)} (${h.lanes.length}/${h.capacity})
              </button>
            `).join('')}
          </div>
          ${mobileActiveHeat ? renderHeatCard(mobileActiveHeat, parts, results, qualifiersLimit, phaseHeats.length > 1, attemptMeta) : ''}
        </div>
      `}
    `;

    container.querySelector('#heat-sel-comp').addEventListener('change', (e) => { sel.competitionId = e.target.value; sel.categoryId = null; sel.phaseId = null; sel.activeHeatId = null; render(container); });
    container.querySelector('#heat-sel-cat').addEventListener('change', (e) => { sel.categoryId = e.target.value; sel.phaseId = null; sel.activeHeatId = null; render(container); });
    container.querySelectorAll('[data-heat-phase-tab]').forEach(tab => {
      tab.addEventListener('click', () => { sel.phaseId = tab.dataset.heatPhaseTab; sel.activeHeatId = null; render(container); });
    });
    container.querySelectorAll('[data-mob-heat-chip]').forEach(chip => {
      chip.addEventListener('click', () => { sel.activeHeatId = chip.dataset.mobHeatChip; render(container); });
    });

    const doGenerate = async (explicitCap = null) => {
      const cap = explicitCap !== null
        ? Math.max(2, Number(explicitCap))
        : Math.max(2, Number(container.querySelector('#heat-cap-input').value || 6));
      const res = await window.UtsavStore.autoGenerateHeats({
        festivalId: fest.id,
        competitionId: sel.competitionId,
        categoryId: sel.categoryId,
        capacity: cap
      });
      if (!res.ok) { toast('Generation Failed', res.error, 'danger'); return; }
      sel.phaseId = res.phase.id;
      sel.activeHeatId = res.heats[0]?.id || null;
      toast('Heats Generated', res.heats.length === 1 ? `All ${enrolledRegs.length} player(s) placed in 1 unified Final Heat.` : `Created ${res.heats.length} balanced heat(s).`, 'success');
      render(container);
    };

    container.querySelector('#btn-single-group-heat')?.addEventListener('click', () => doGenerate(Math.max(2, enrolledRegs.length)));
    container.querySelector('#btn-auto-gen-heats').addEventListener('click', () => doGenerate(null));
    container.querySelector('#btn-empty-gen-heats')?.addEventListener('click', () => doGenerate(null));

    container.querySelectorAll('[data-move-part]').forEach(btn => {
      btn.addEventListener('click', () => {
        const partId = btn.dataset.movePart;
        const fromHeatId = btn.dataset.fromHeat;
        const p = parts.find(x => x.id === partId);
        const destOptions = phaseHeats.filter(h => h.id !== fromHeatId);

        const modal = openModal({
          title: `Move Athlete: ${p?.name || ''}`,
          size: 'modal-sm',
          bodyHtml: `
            <div class="form-group">
              <label class="form-label">Destination Heat</label>
              <select id="move-dest-heat" class="form-select">
                ${destOptions.map(h => `<option value="${h.id}">${escapeHtml(h.name)} (${h.lanes.length}/${h.capacity} lanes)</option>`).join('')}
              </select>
            </div>
          `,
          footerHtml: `
            <button type="button" class="btn btn-secondary" id="move-cancel">Cancel</button>
            <button type="button" class="btn btn-primary" id="move-confirm">Transfer Lane</button>
          `
        });
        modal.querySelector('#move-cancel').addEventListener('click', closeModal);
        modal.querySelector('#move-confirm').addEventListener('click', async () => {
          const toHeatId = modal.querySelector('#move-dest-heat').value;
          const res = await window.UtsavStore.moveParticipantToHeat(partId, fromHeatId, toHeatId);
          closeModal();
          if (!res.ok) toast('Move Rejected', res.error, 'danger');
          else { toast('Transferred', 'Lane assignments updated.', 'success'); render(container); }
        });
      });
    });
  }

  function renderHeatCard(h, parts, results, qualifiersLimit, canMove, attemptMeta = null) {
    return `
      <div class="heat-card">
        <div class="heat-card-header">
          <div>
            <div style="font-weight:600; font-size:0.9375rem;">${escapeHtml(h.name)}</div>
            <div style="font-size:0.75rem; color:var(--text-muted);">${h.lanes.length} / ${h.capacity} Lanes</div>
          </div>
          ${statusBadge(h.status)}
        </div>
        <div class="heat-card-body">
          ${h.lanes.length === 0 ? `<div style="padding:20px; text-align:center; color:var(--text-muted); font-size:0.8125rem;">Empty heat</div>` : h.lanes.map(l => {
            const p = parts.find(x => x.id === l.participantId);
            const r = results.find(res => res.heatId === h.id && res.participantId === l.participantId);
            const isQual = r && r.rank !== null && r.rank <= qualifiersLimit;
            const meta = attemptMeta ? attemptMeta.get(l.participantId, h.competitionId) : null;
            return `
              <div class="heat-lane-row ${isQual ? 'qualified' : ''}">
                <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                  <span class="lane-pill">${l.lane}</span>
                  <div style="min-width:0;">
                    <div style="font-weight:500; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(p ? p.name : 'Unknown')}${p?.teamMembers?.length ? ` <span class="badge badge-info" style="font-size:0.65rem; padding:1px 6px;">Team · ${p.teamMembers.length}</span>` : ''}</div>
                    <div style="font-size:0.75rem; color:var(--text-muted);" class="mono">${escapeHtml(p ? p.bibNumber : '')}${r && r.rank ? ` · Rank #${r.rank}` : ''}${meta && meta.totalAttempts > 1 ? ` · Attempt #${meta.attemptNumber}/${meta.totalAttempts}` : ''}</div>
                    ${p?.teamMembers?.length ? `<div style="font-size:0.72rem; color:var(--text-secondary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(p.teamMembers.join(', '))}</div>` : ''}
                  </div>
                </div>
                <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                  ${meta && meta.totalAttempts > 1 ? `<span class="badge ${meta.remainingCount === 0 ? 'badge-success' : 'badge-accent'}" style="font-size:0.7rem;">${meta.playedCount}/${meta.totalAttempts} · ${meta.remainingCount} left</span>` : ''}
                  ${isQual ? `<span class="badge badge-success">Q</span>` : ''}
                  ${canMove ? `<button type="button" class="btn btn-sm btn-secondary" data-move-part="${l.participantId}" data-from-heat="${h.id}">Move</button>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  return { render };
})();
