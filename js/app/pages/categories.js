/**
 * Screen C: Category Management (Desktop Table + Mobile Compact Cards + Auto-Gen Preview)
 */
window.UtsavPages = window.UtsavPages || {};

window.UtsavPages.categories = (function () {
  const { escapeHtml } = window.UtsavHelpers;
  const { icon, openModal, closeModal, confirmDialog, toast, emptyState } = window.UtsavUI;

  let filterState = { competitionId: 'all', gender: 'all', search: '' };

  function render(container) {
    const fest = window.UtsavStore.getActiveFestival();
    const comps = window.UtsavStore.getCompetitions(fest.id);
    const allCats = window.UtsavStore.getCategories(fest.id);
    const regs = window.UtsavStore.getRegistrations(fest.id);

    const filtered = allCats.filter(cat => {
      if (filterState.competitionId !== 'all' && cat.competitionId !== filterState.competitionId) return false;
      if (filterState.gender !== 'all' && cat.gender !== filterState.gender) return false;
      if (filterState.search && !cat.name.toLowerCase().includes(filterState.search.toLowerCase())) return false;
      return true;
    });

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Categories</h1>
          <p class="page-subtitle">${filtered.length} age & gender divisions</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-secondary" id="btn-auto-cat-preview">${icon('sparkles')} Auto-Preview</button>
          <button type="button" class="btn btn-primary" id="btn-add-category">${icon('plus')} New</button>
        </div>
      </div>

      <div class="card">
        <div class="toolbar" style="flex-direction:column; align-items:stretch; gap:10px;">
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <div class="input-icon-wrap" style="flex:1 1 200px;">
              ${icon('search')}
              <input type="text" id="cat-search" class="form-control" placeholder="Search category..." value="${escapeHtml(filterState.search)}">
            </div>
            <select id="cat-filter-comp" class="form-select toolbar-select" style="flex:0 1 180px;">
              <option value="all">All Competitions</option>
              ${comps.map(c => `<option value="${c.id}" ${filterState.competitionId === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="chips-scroller">
            ${[['all', 'All Genders'], ['male', 'Male'], ['female', 'Female']].map(([val, lbl]) =>
              `<button type="button" class="filter-chip ${filterState.gender === val ? 'active' : ''}" data-cat-gender="${val}">${lbl}</button>`
            ).join('')}
          </div>
        </div>

        ${filtered.length === 0 ? emptyState({
          iconName: 'folder-tree',
          title: 'No categories found',
          desc: 'Create divisions manually or preview auto-generated brackets.'
        }) : `
          <!-- Desktop Table -->
          <div class="table-wrap desktop-table-only">
            <table class="data-table">
              <thead>
                <tr><th>Category</th><th>Competition</th><th>Age Range</th><th>Gender</th><th>Enrolled</th><th style="text-align:right;">Actions</th></tr>
              </thead>
              <tbody>
                ${filtered.map(cat => {
                  const comp = comps.find(c => c.id === cat.competitionId);
                  const count = regs.filter(r => r.categoryId === cat.id).length;
                  return `
                    <tr>
                      <td class="cell-primary">${escapeHtml(cat.name)}</td>
                      <td>${escapeHtml(comp ? comp.name : '—')}</td>
                      <td class="tabular-nums">${cat.minAge}–${cat.maxAge} yrs</td>
                      <td style="text-transform:capitalize;">${escapeHtml(cat.gender)}</td>
                      <td class="tabular-nums"><strong>${count}</strong> / ${cat.capacity}</td>
                      <td>
                        <div class="table-actions">
                          <button type="button" class="btn btn-icon btn-sm btn-ghost" data-edit-cat="${cat.id}">${icon('edit')}</button>
                          <button type="button" class="btn btn-icon btn-sm btn-ghost" data-del-cat="${cat.id}" style="color:var(--danger);">${icon('trash')}</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>

          <!-- Mobile Compact Cards -->
          <div class="mobile-cards-list">
            ${filtered.map(cat => {
              const comp = comps.find(c => c.id === cat.competitionId);
              const count = regs.filter(r => r.categoryId === cat.id).length;
              return `
                <div class="mobile-item-card">
                  <div class="mobile-item-top">
                    <div>
                      <div class="cell-primary">${escapeHtml(cat.name)}</div>
                      <div class="cell-sub">${escapeHtml(comp ? comp.name : '—')}</div>
                    </div>
                    <span class="badge badge-neutral tabular-nums">${count}/${cat.capacity}</span>
                  </div>
                  <div class="mobile-item-actions">
                    <span style="font-size:0.75rem; color:var(--text-secondary);">Age ${cat.minAge}–${cat.maxAge} · ${escapeHtml(cat.gender)}</span>
                    <div style="display:flex; gap:6px;">
                      <button type="button" class="btn btn-sm btn-secondary" data-edit-cat="${cat.id}">Edit</button>
                      <button type="button" class="btn btn-sm btn-danger-outline" data-del-cat="${cat.id}">${icon('trash')}</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;

    container.querySelector('#cat-search').addEventListener('input', (e) => {
      filterState.search = e.target.value;
      render(container);
      const inp = container.querySelector('#cat-search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    container.querySelector('#cat-filter-comp').addEventListener('change', (e) => { filterState.competitionId = e.target.value; render(container); });
    container.querySelectorAll('[data-cat-gender]').forEach(chip => {
      chip.addEventListener('click', () => { filterState.gender = chip.dataset.catGender; render(container); });
    });

    container.querySelector('#btn-add-category').addEventListener('click', () => openCategoryModal(null, comps, () => render(container)));
    container.querySelector('#btn-auto-cat-preview').addEventListener('click', () => openAutoGenerateModal(comps, () => render(container)));

    container.querySelectorAll('[data-edit-cat]').forEach(btn => btn.addEventListener('click', () => openCategoryModal(allCats.find(x => x.id === btn.dataset.editCat), comps, () => render(container))));
    container.querySelectorAll('[data-del-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        const cat = allCats.find(x => x.id === btn.dataset.delCat);
        confirmDialog({
          title: 'Delete Category',
          message: `Delete "${cat.name}"?`,
          confirmLabel: 'Delete',
          danger: true,
          onConfirm: async () => {
            const res = await window.UtsavStore.deleteCategory(cat.id);
            if (!res.ok) toast('Cannot Delete', res.error, 'danger');
            else { toast('Deleted', `${cat.name} removed.`, 'success'); render(container); }
          }
        });
      });
    });
  }

  function openCategoryModal(cat, comps, onSaved) {
    if (comps.length === 0) return;
    const isEdit = Boolean(cat);
    const modal = openModal({
      title: isEdit ? `Edit: ${cat.name}` : 'Create Category',
      bodyHtml: `
        <form id="cat-form" class="form-grid">
          <div class="form-group span-full">
            <label class="form-label">Competition</label>
            <select name="competitionId" class="form-select">${comps.map(c => `<option value="${c.id}" ${cat?.competitionId === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}</select>
          </div>
          <div class="form-group span-full">
            <label class="form-label">Name <span class="req">*</span></label>
            <input type="text" name="name" class="form-control" required value="${escapeHtml(cat?.name || '')}" placeholder="e.g. Boys 9–12 Years">
          </div>
          <div class="form-group"><label class="form-label">Min Age</label><input type="number" inputmode="numeric" name="minAge" class="form-control" value="${cat?.minAge ?? 9}"></div>
          <div class="form-group"><label class="form-label">Max Age</label><input type="number" inputmode="numeric" name="maxAge" class="form-control" value="${cat?.maxAge ?? 12}"></div>
          <div class="form-group"><label class="form-label">Gender</label><select name="gender" class="form-select"><option value="all" ${cat?.gender === 'all' ? 'selected' : ''}>All</option><option value="male" ${cat?.gender === 'male' ? 'selected' : ''}>Male</option><option value="female" ${cat?.gender === 'female' ? 'selected' : ''}>Female</option></select></div>
          <div class="form-group"><label class="form-label">Capacity</label><input type="number" inputmode="numeric" name="capacity" class="form-control" value="${cat?.capacity ?? 30}"></div>
        </form>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" id="cat-cancel">Cancel</button><button type="submit" form="cat-form" class="btn btn-primary">Save</button>`
    });
    modal.querySelector('#cat-cancel').addEventListener('click', closeModal);
    modal.querySelector('#cat-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await window.UtsavStore.saveCategory({
        id: cat?.id,
        competitionId: fd.get('competitionId'),
        name: fd.get('name').trim(),
        minAge: Number(fd.get('minAge')),
        maxAge: Number(fd.get('maxAge')),
        gender: fd.get('gender'),
        capacity: Number(fd.get('capacity'))
      });
      if (!res.ok) { toast('Error', res.error || 'Could not save category.', 'danger'); return; }
      closeModal();
      toast('Saved', `${fd.get('name')} updated.`, 'success');
      if (onSaved) onSaved();
    });
  }

  function openAutoGenerateModal(comps, onSaved) {
    if (comps.length === 0) return;
    const templates = {
      youth_split: [
        { name: 'Boys 6–9 Years', minAge: 6, maxAge: 9, gender: 'male', capacity: 24 },
        { name: 'Girls 6–9 Years', minAge: 6, maxAge: 9, gender: 'female', capacity: 24 },
        { name: 'Boys 10–13 Years', minAge: 10, maxAge: 13, gender: 'male', capacity: 24 },
        { name: 'Girls 10–13 Years', minAge: 10, maxAge: 13, gender: 'female', capacity: 24 }
      ],
      mixed_cultural: [
        { name: 'Sub-Junior (5–8 Years)', minAge: 5, maxAge: 8, gender: 'all', capacity: 25 },
        { name: 'Junior (9–12 Years)', minAge: 9, maxAge: 12, gender: 'all', capacity: 25 },
        { name: 'Senior (13–18 Years)', minAge: 13, maxAge: 18, gender: 'all', capacity: 25 }
      ]
    };
    const modal = openModal({
      title: 'Auto-Generate Divisions',
      bodyHtml: `
        <div class="form-grid" style="margin-bottom:14px;">
          <div class="form-group"><label class="form-label">Competition</label><select id="auto-cat-comp" class="form-select">${comps.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('')}</select></div>
          <div class="form-group"><label class="form-label">Preset</label><select id="auto-cat-preset" class="form-select"><option value="youth_split">Boys/Girls Youth Split</option><option value="mixed_cultural">Cultural Age Bands</option></select></div>
        </div>
        <div id="auto-cat-preview-list" style="display:flex; flex-direction:column; gap:6px;"></div>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" id="auto-cat-cancel">Cancel</button><button type="button" class="btn btn-primary" id="auto-cat-confirm">Generate</button>`
    });
    const previewBox = modal.querySelector('#auto-cat-preview-list');
    const presetSel = modal.querySelector('#auto-cat-preset');
    const draw = () => {
      previewBox.innerHTML = templates[presetSel.value].map(r => `
        <div style="padding:8px 12px; border:1px solid var(--border-subtle); border-radius:var(--radius-sm); background:var(--bg-surface-subtle); font-size:0.8125rem;">
          <strong>${escapeHtml(r.name)}</strong> · Age ${r.minAge}–${r.maxAge} · ${r.gender}
        </div>
      `).join('');
    };
    draw();
    presetSel.addEventListener('change', draw);
    modal.querySelector('#auto-cat-cancel').addEventListener('click', closeModal);
    modal.querySelector('#auto-cat-confirm').addEventListener('click', async () => {
      const compId = modal.querySelector('#auto-cat-comp').value;
      const rows = templates[presetSel.value];
      for (const r of rows) {
        const res = await window.UtsavStore.saveCategory({ ...r, competitionId: compId });
        if (!res.ok) { toast('Error', res.error || 'Failed creating category.', 'danger'); return; }
      }
      closeModal();
      toast('Generated', `Added ${rows.length} categories.`, 'success');
      if (onSaved) onSaved();
    });
  }

  return { render };
})();
