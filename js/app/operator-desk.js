window.UtsavOperatorDesk = (function () {
  const { escapeHtml, formatCurrency, validateOptionalPhone, buildUpiPaymentUri } = window.UtsavHelpers;
  const { icon, statusBadge, toast } = window.UtsavUI;

  let activeSession = null;
  let activeFest = null;
  let deskStats = { totalRegistrations: 0, totalCollected: 0, recent: [], quickLookup: [] };
  let showRecentList = false;
  let quickSearch = '';
  let rawToken = '';
  let step = 1;
  let compSearch = '';
  let ageCatQuery = '';
  let ageDropdownOpen = false;
  let submitting = false;

  const draft = {
    entryMode: 'solo',
    teamMembersText: '',
    name: '',
    phone: '',
    ageCategoryId: '',
    gender: 'male',
    village: '',
    selectedIds: new Set(),
    paidQuantities: {},
    paymentMethod: 'cash',
    transactionRef: '',
    receipt: null
  };

  async function init() {
    window.UtsavStore.setTheme(window.UtsavStore.getTheme());

    const params = new URLSearchParams(window.location.search);

    rawToken = (params.get('token') || '').trim();

    document.getElementById('desk-signout-btn')?.addEventListener('click', async () => {
      await window.UtsavSupabase.signOut('operator');
      activeSession = null;
      activeFest = null;
      await validateAndRender();
    });

    await validateAndRender();
  }

  async function validateAndRender() {
    const root = document.getElementById('desk-main');
    const stickyBar = document.getElementById('desk-sticky-bar');
    const festBadge = document.getElementById('desk-fest-name');
    const opBadge = document.getElementById('desk-op-badge');
    const signOutBtn = document.getElementById('desk-signout-btn');

    if (stickyBar) stickyBar.style.display = 'none';

    if (!rawToken) {
      activeSession = null;
      activeFest = null;
      if (festBadge) festBadge.textContent = 'Access Locked';
      if (opBadge) { opBadge.textContent = 'Token Required'; opBadge.className = 'badge badge-danger'; }
      if (signOutBtn) signOutBtn.style.display = 'none';
      renderAccessDenied(root, 'Desk Token Required', 'Open this registration desk using the official QR link provided by your Main Controller.');
      return;
    }

    root.innerHTML = `<div class="card" style="margin-top:20px;"><div class="card-body" style="text-align:center; padding:28px;">Validating desk authorization...</div></div>`;

    const res = await window.UtsavStore.validateOperatorToken(rawToken);
    if (!res.ok) {
      activeSession = null;
      activeFest = null;
      if (res.reason === 'unconfigured') {
        renderUnconfigured(root, res.error);
        return;
      }
      if (res.reason === 'unauthenticated') {
        if (festBadge) festBadge.textContent = 'Operator Sign-In Required';
        if (opBadge) { opBadge.textContent = 'Sign In'; opBadge.className = 'badge badge-warning'; }
        if (signOutBtn) signOutBtn.style.display = 'none';
        renderOperatorLogin(root, res.error);
        return;
      }

      if (festBadge) festBadge.textContent = 'Access Denied';
      if (opBadge) { opBadge.textContent = 'Denied'; opBadge.className = 'badge badge-danger'; }
      const hasSbSess = Boolean(window.UtsavSupabase.getStoredSession('operator'));
      if (signOutBtn) signOutBtn.style.display = (!window.UtsavStore.isDemoMode() && hasSbSess) ? 'inline-flex' : 'none';

      renderAccessDenied(root, 'Access Denied', res.error || 'This desk token is invalid, revoked, expired, or not assigned to your account.');
      return;
    }

    activeSession = res.session;
    activeFest = res.festival;
    deskStats = await window.UtsavStore.loadOwnDeskStats(activeFest.id, activeSession.operatorId);

    if (festBadge) festBadge.textContent = activeFest.shortName || activeFest.name;
    if (opBadge) {
      opBadge.textContent = `${activeSession.operatorCode} · ${activeSession.operatorName}`;
      opBadge.className = 'badge badge-accent';
    }
    if (signOutBtn) signOutBtn.style.display = window.UtsavStore.isDemoMode() ? 'none' : 'inline-flex';

    render();
  }

  function renderAccessDenied(root, title, message) {
    root.innerHTML = `
      <div class="card" style="margin-top:20px; border-top:4px solid var(--danger);">
        <div class="card-body" style="text-align:center; padding:32px 20px;">
          <div class="empty-state-icon" style="margin:0 auto 12px; background:var(--danger-subtle); color:var(--danger);">${icon('alert-triangle')}</div>
          <h2 style="font-size:1.125rem; font-weight:700; margin-bottom:6px;">${escapeHtml(title)}</h2>
          <p style="font-size:0.875rem; color:var(--text-secondary); max-width:440px; margin:0 auto;">${escapeHtml(message)}</p>
        </div>
      </div>
    `;
  }

  function renderUnconfigured(root, errText) {
    const allowDemo = Boolean(window.UTSAVPASS_CONFIG?.ALLOW_EXPLICIT_DEMO_MODE);
    root.innerHTML = `
      <div class="card" style="margin-top:20px;">
        <div class="card-body" style="padding:24px;">
          <h2 style="font-size:1.125rem; font-weight:700; margin-bottom:8px;">Backend Configuration Required</h2>
          <p style="font-size:0.875rem; color:var(--text-secondary); margin-bottom:14px;">${escapeHtml(errText)}</p>
          ${allowDemo ? `<button type="button" id="desk-optin-demo" class="btn btn-secondary">Open Isolated Local Demo</button>` : ''}
        </div>
      </div>
    `;
    root.querySelector('#desk-optin-demo')?.addEventListener('click', () => {
      window.UtsavStore.enableExplicitDemoMode();
      validateAndRender();
    });
  }

  function renderOperatorLogin(root, msg) {
    root.innerHTML = `
      <div class="card" style="margin-top:20px; max-width:420px; margin-left:auto; margin-right:auto;">
        <div class="card-header">
          <div>
            <h2 class="card-title">Operator Authentication</h2>
            <p class="card-subtitle">${escapeHtml(msg || 'Sign in with your assigned Operator account')}</p>
          </div>
        </div>
        <form id="desk-login-form" class="card-body" style="display:flex; flex-direction:column; gap:12px;">
          <div id="desk-login-err" style="display:none; padding:10px; border-radius:var(--radius-sm); background:var(--danger-subtle); color:var(--danger); font-size:0.8125rem;"></div>
          <div class="form-group">
            <label class="form-label">Operator Email</label>
            <input type="email" id="desk-login-email" class="form-control" required autocomplete="email" placeholder="operator@festival.org">
          </div>
          <div class="form-group">
            <label class="form-label">Password</label>
            <input type="password" id="desk-login-pass" class="form-control" required autocomplete="current-password">
          </div>
          <button type="submit" id="desk-login-btn" class="btn btn-primary btn-lg" style="width:100%;">Verify & Open Assigned Desk</button>
        </form>
      </div>
    `;

    root.querySelector('#desk-login-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = root.querySelector('#desk-login-email').value;
      const password = root.querySelector('#desk-login-pass').value;
      const btn = root.querySelector('#desk-login-btn');
      const errBox = root.querySelector('#desk-login-err');

      btn.disabled = true;
      btn.textContent = 'Signing in...';
      errBox.style.display = 'none';

      const res = await window.UtsavSupabase.signInWithPassword(email, password, 'operator');
      if (!res.ok) {
        btn.disabled = false;
        btn.textContent = 'Verify & Open Assigned Desk';
        errBox.textContent = res.error || 'Authentication failed.';
        errBox.style.display = 'block';
        return;
      }
      await validateAndRender();
    });
  }

  function render() {
    if (!activeSession || !activeFest) return;
    const fest = window.UtsavStore.getActiveFestival() || activeFest;
    const root = document.getElementById('desk-main');
    const stickyBar = document.getElementById('desk-sticky-bar');

    if (!fest.allowRegistration) {
      if (stickyBar) stickyBar.style.display = 'none';
      root.innerHTML = `
        <div class="card" style="margin-top:20px;">
          <div class="card-body" style="text-align:center; padding:32px 20px;">
            <div class="empty-state-icon" style="margin:0 auto 12px;">${icon('clock')}</div>
            <h2 style="font-size:1.125rem; font-weight:600;">Registrations Closed</h2>
            <p style="font-size:0.875rem; color:var(--text-secondary);">Registrations are currently paused for ${escapeHtml(fest.name)}.</p>
          </div>
        </div>
      `;
      return;
    }

    if (stickyBar) stickyBar.style.display = 'block';
    renderWizard(root, stickyBar, fest);
  }

  function renderWizard(root, stickyBar, fest) {
    const comps = window.UtsavStore.getCompetitions(fest.id).filter(c => c.status !== 'completed');
    const ageCategories = window.UtsavStore.getAgeCategories(fest.id);
    const selectedAgeCat = ageCategories.find(ac => ac.id === draft.ageCategoryId) || null;
    const stepsMeta = ['1. Participant', '2. Competition', '3. Review & Pay', '4. Complete'];

    const demoWarn = window.UtsavStore.isDemoMode()
      ? `<div style="margin-bottom:10px; padding:8px 12px; border-radius:var(--radius-sm); background:var(--warning-subtle); color:var(--warning-text); font-size:0.75rem;"><strong>LOCAL DEMO DESK:</strong> Offline preview data only.</div>`
      : '';

    const headerStrip = demoWarn + `
      <div style="margin-bottom:12px; padding:10px 12px; border-radius:var(--radius-md); background:var(--bg-surface-subtle); border:1px solid var(--border-subtle); display:flex; flex-direction:column; gap:8px;">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <div style="font-size:0.8125rem;">
            <span style="color:var(--text-muted);">Assigned Desk:</span>
            <strong>${escapeHtml(activeSession.operatorName)} (${escapeHtml(activeSession.operatorCode)})</strong>
          </div>
          <span class="badge badge-success"><span class="badge-dot"></span>Locked Session</span>
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; padding-top:8px; border-top:1px solid var(--border-subtle);">
          <div style="display:flex; align-items:center; gap:14px; font-size:0.8125rem;">
            <span><span style="color:var(--text-muted);">My Registrations:</span> <strong id="desk-own-reg-count" class="tabular-nums">${deskStats.totalRegistrations}</strong></span>
            <span><span style="color:var(--text-muted);">Collected:</span> <strong class="tabular-nums">${formatCurrency(deskStats.totalCollected)}</strong></span>
          </div>
          ${deskStats.recent.length > 0 ? `<button type="button" id="desk-toggle-recent" class="btn btn-sm btn-secondary" style="min-height:28px; padding:2px 10px; font-size:0.75rem;">${showRecentList ? 'Hide Recent' : 'Recent (' + deskStats.recent.length + ')'}</button>` : ''}
        </div>
        ${showRecentList && deskStats.recent.length > 0 ? `
          <div style="display:flex; flex-direction:column; gap:6px; padding-top:6px;">
            ${deskStats.recent.map((it, idx) => `
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:0.75rem; padding:6px 8px; border-radius:var(--radius-sm); background:var(--bg-surface); border:1px solid var(--border-subtle);">
                <div style="min-width:0; flex:1;">
                  <strong>${escapeHtml(it.participantName)}</strong>
                  <span class="mono" style="color:var(--text-muted);"> · ${escapeHtml(it.bibNumber || it.regNumber)}</span>
                </div>
                <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                  ${statusBadge(it.paymentStatus)}
                  <button type="button" class="btn btn-sm btn-secondary" data-desk-reenter="${idx}" style="min-height:24px; padding:2px 8px; font-size:0.7rem;">Repeat</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
      <div class="wizard-stepper">
        ${stepsMeta.map((lbl, idx) => {
          const n = idx + 1;
          const cls = n < step ? 'done' : n === step ? 'active' : '';
          return `<div class="wizard-step ${cls}"><div class="wizard-step-bar"></div><div class="wizard-step-label">${lbl}</div></div>`;
        }).join('')}
      </div>
    `;

    const applyReturningEntry = (entry, nextStep = 2) => {
      if (!entry) return;
      draft.entryMode = Array.isArray(entry.teamMembers) && entry.teamMembers.length > 0 ? 'team' : 'solo';
      draft.teamMembersText = Array.isArray(entry.teamMembers) ? entry.teamMembers.join(', ') : '';
      draft.name = entry.participantName || '';
      draft.phone = entry.phone || '';
      draft.ageCategoryId = entry.ageCategoryId || '';
      draft.gender = entry.gender === 'female' ? 'female' : 'male';
      draft.village = entry.village || '';
      draft.selectedIds = new Set(
        (entry.competitionIds || []).filter(cid => {
          const c = comps.find(x => x.id === cid);
          return c && c.isPaid && Number(c.feeAmount || 0) > 0;
        })
      );
      draft.paidQuantities = {};
      draft.transactionRef = '';
      draft.receipt = null;
      showRecentList = false;
      step = draft.ageCategoryId ? nextStep : 1;
      render();
      toast('Player Loaded', `${draft.name} ready (Paid events can repeat; max ${fest.maxCompetitionsPerParticipant} Free events).`, 'success');
    };

    if (step === 1) {
      const filteredAgeCats = ageCategories.filter(ac => !ageCatQuery || ac.label.toLowerCase().includes(ageCatQuery.toLowerCase()));
      const quickPool = deskStats.quickLookup || deskStats.recent || [];
      const matchingQuick = quickPool
        .map((it, idx) => ({ it, idx }))
        .filter(({ it }) => {
          if (!quickSearch.trim()) return true;
          const q = quickSearch.trim().toLowerCase();
          return (it.participantName || '').toLowerCase().includes(q) || (it.bibNumber || '').toLowerCase().includes(q);
        })
        .slice(0, 6);

      root.innerHTML = headerStrip + `
        ${quickPool.length > 0 ? `
          <div class="card" style="margin-bottom:12px;">
            <div class="card-body" style="padding:12px 14px; display:flex; flex-direction:column; gap:8px;">
              <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                <span style="font-size:0.8125rem; font-weight:600;">Returning Player? 1-Tap Repeat</span>
                <span style="font-size:0.75rem; color:var(--text-muted);">Skip typing for repeat entries</span>
              </div>
              <input type="text" id="desk-quick-search" class="form-control" style="height:36px; font-size:0.8125rem;" placeholder="Quick search previous player by name or Bib #..." value="${escapeHtml(quickSearch)}">
              ${matchingQuick.length ? `
                <div class="chips-scroller">
                  ${matchingQuick.map(({ it, idx }) => {
                    const acLbl = ageCategories.find(a => a.id === it.ageCategoryId)?.label || '';
                    return `<button type="button" class="filter-chip" data-desk-quick-idx="${idx}">${escapeHtml(it.participantName)}${acLbl ? ` · ${escapeHtml(acLbl)}` : ''}</button>`;
                  }).join('')}
                </div>
              ` : `<div style="font-size:0.75rem; color:var(--text-muted);">No earlier player on this desk matches "${escapeHtml(quickSearch)}".</div>`}
            </div>
          </div>
        ` : ''}
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Step 1: Participant Information</h2>
              <p class="card-subtitle">Select Age Category & Gender for automatic competition matching</p>
            </div>
          </div>
          <div class="card-body form-grid">
            <div class="form-group span-full">
              <label class="form-label">Entry Type <span class="req">*</span></label>
              <div class="segmented-control">
                <button type="button" class="seg-btn ${draft.entryMode !== 'team' ? 'active' : ''}" data-desk-entry-mode="solo">Individual Player</button>
                <button type="button" class="seg-btn ${draft.entryMode === 'team' ? 'active' : ''}" data-desk-entry-mode="team">Team / Group</button>
              </div>
            </div>
            <div class="form-group span-full">
              <label class="form-label">${draft.entryMode === 'team' ? 'Team / Group Name' : 'Participant Full Name'} <span class="req">*</span></label>
              <input type="text" id="desk-name" class="form-control" value="${escapeHtml(draft.name)}" placeholder="${draft.entryMode === 'team' ? 'e.g. Red Tigers Club' : 'e.g. Tanmay Biswas'}" autocomplete="name">
            </div>
            ${draft.entryMode === 'team' ? (() => {
              const parsedMembers = window.UtsavStore.normalizeTeamMembers(draft.teamMembersText);
              return `
                <div class="form-group span-full">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <label class="form-label" style="margin:0;">Team Member Names <span class="req">*</span></label>
                    <span class="badge ${parsedMembers.length >= 2 ? 'badge-success' : 'badge-neutral'}" id="desk-member-count">${parsedMembers.length} member${parsedMembers.length === 1 ? '' : 's'}</span>
                  </div>
                  <textarea id="desk-team-members" class="form-control" rows="3" style="height:auto; min-height:78px; padding-top:8px;" placeholder="Enter member names separated by comma or new line (e.g. Rahul Das, Suman Roy, Bikram Sen)">${escapeHtml(draft.teamMembersText)}</textarea>
                  <span class="form-hint">Group events stay separate from the 3-event individual Free limit.</span>
                </div>
              `;
            })() : ''}
            <div class="form-group">
              <label class="form-label">Age Category <span class="req">*</span></label>
              <div class="searchable-select ${ageDropdownOpen ? 'open' : ''}" id="desk-age-dropdown">
                <button type="button" class="searchable-select-trigger" id="desk-age-trigger">
                  <span>${selectedAgeCat ? escapeHtml(selectedAgeCat.label) : 'Select Age Category...'}</span>
                  <span style="color:var(--text-muted); font-size:0.75rem;">▼</span>
                </button>
                <div class="searchable-select-menu">
                  <input type="text" id="desk-age-search" class="form-control" style="height:36px;" placeholder="Search age category..." value="${escapeHtml(ageCatQuery)}">
                  <div class="searchable-select-options">
                    ${filteredAgeCats.length ? filteredAgeCats.map(ac => `
                      <button type="button" class="searchable-option ${draft.ageCategoryId === ac.id ? 'selected' : ''}" data-desk-age-opt="${ac.id}">
                        <span>${escapeHtml(ac.label)}</span>
                      </button>
                    `).join('') : `<div style="padding:10px; font-size:0.8125rem; color:var(--text-muted);">No matching category</div>`}
                  </div>
                </div>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Gender <span class="req">*</span></label>
              <div class="segmented-control">
                <button type="button" class="seg-btn ${draft.gender === 'male' ? 'active' : ''}" data-desk-gender="male">Male</button>
                <button type="button" class="seg-btn ${draft.gender === 'female' ? 'active' : ''}" data-desk-gender="female">Female</button>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Mobile Number (Optional)</label>
              <input type="tel" inputmode="tel" id="desk-phone" class="form-control" value="${escapeHtml(draft.phone)}" placeholder="Optional 10-digit number">
              <span class="form-hint">Optional — leave blank if unavailable.</span>
            </div>
            <div class="form-group">
              <label class="form-label">Village / Locality (Optional)</label>
              <input type="text" id="desk-village" class="form-control" value="${escapeHtml(draft.village)}" placeholder="Optional locality">
            </div>
          </div>
        </div>
      `;

      stickyBar.innerHTML = `
        <div class="desk-sticky-bar-inner">
          <span style="font-size:0.8125rem; color:var(--text-secondary);">Step 1 of 4</span>
          <button type="button" class="btn btn-primary btn-lg" id="desk-step1-next" style="min-width:190px;">Continue to Events →</button>
        </div>
      `;

      const sync1 = () => {
        draft.name = root.querySelector('#desk-name').value;
        draft.phone = root.querySelector('#desk-phone').value;
        draft.village = root.querySelector('#desk-village').value;
        const tmEl = root.querySelector('#desk-team-members');
        if (tmEl) draft.teamMembersText = tmEl.value;
      };

      root.querySelectorAll('[data-desk-entry-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          sync1();
          draft.entryMode = btn.dataset.deskEntryMode === 'team' ? 'team' : 'solo';
          draft.selectedIds.clear();
          draft.paidQuantities = {};
          render();
        });
      });

      root.querySelector('#desk-team-members')?.addEventListener('input', (e) => {
        draft.teamMembersText = e.target.value;
        const countEl = root.querySelector('#desk-member-count');
        if (countEl) {
          const cnt = window.UtsavStore.normalizeTeamMembers(draft.teamMembersText).length;
          countEl.textContent = `${cnt} member${cnt === 1 ? '' : 's'}`;
          countEl.className = `badge ${cnt >= 2 ? 'badge-success' : 'badge-neutral'}`;
        }
      });

      root.querySelector('#desk-quick-search')?.addEventListener('input', (e) => {
        sync1();
        quickSearch = e.target.value;
        render();
        const qInp = root.querySelector('#desk-quick-search');
        if (qInp) { qInp.focus(); qInp.setSelectionRange(qInp.value.length, qInp.value.length); }
      });

      root.querySelectorAll('[data-desk-quick-idx]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.deskQuickIdx);
          const pool = deskStats.quickLookup || deskStats.recent || [];
          applyReturningEntry(pool[idx], 2);
        });
      });

      root.querySelector('#desk-age-trigger').addEventListener('click', (e) => {
        e.stopPropagation();
        sync1();
        ageDropdownOpen = !ageDropdownOpen;
        render();
        if (ageDropdownOpen) root.querySelector('#desk-age-search')?.focus();
      });

      root.querySelector('#desk-age-search').addEventListener('click', (e) => e.stopPropagation());
      root.querySelector('#desk-age-search').addEventListener('input', (e) => {
        sync1();
        ageCatQuery = e.target.value;
        ageDropdownOpen = true;
        render();
        const sInp = root.querySelector('#desk-age-search');
        if (sInp) { sInp.focus(); sInp.setSelectionRange(sInp.value.length, sInp.value.length); }
      });

      root.querySelectorAll('[data-desk-age-opt]').forEach(opt => {
        opt.addEventListener('click', () => {
          sync1();
          draft.ageCategoryId = opt.dataset.deskAgeOpt;
          ageDropdownOpen = false;
          ageCatQuery = '';
          render();
        });
      });

      root.querySelectorAll('[data-desk-gender]').forEach(b => {
        b.addEventListener('click', () => { sync1(); draft.gender = b.dataset.deskGender; render(); });
      });

      stickyBar.querySelector('#desk-step1-next').addEventListener('click', () => {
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
        render();
      });
    } else if (step === 2) {
      const isTeamMode = draft.entryMode === 'team';
      const teamMembersArr = isTeamMode ? window.UtsavStore.normalizeTeamMembers(draft.teamMembersText) : [];
      const filteredComps = comps.filter(c => !compSearch || c.name.toLowerCase().includes(compSearch.toLowerCase()));
      const freeSummary = window.UtsavStore.getParticipantFreeEventSummary({
        festivalId: fest.id,
        name: draft.name,
        ageCategoryId: draft.ageCategoryId,
        gender: draft.gender,
        phone: draft.phone,
        deskQuickLookup: deskStats.quickLookup || []
      });
      const isCompPaid = (c) => Boolean(c && c.isPaid && Number(c.feeAmount || 0) > 0);
      for (const cid of [...draft.selectedIds]) {
        const c = comps.find(x => x.id === cid);
        if (c && !isCompPaid(c) && freeSummary.priorFreeCompIds.has(c.id)) {
          draft.selectedIds.delete(cid);
          delete draft.paidQuantities[cid];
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

      root.innerHTML = headerStrip + `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Step 2: Select Competitions</h2>
              <p class="card-subtitle">${escapeHtml(draft.name)} · ${escapeHtml(selectedAgeCat?.label || '')} · ${draft.gender}</p>
            </div>
            <span class="badge badge-accent">${isTeamMode ? `Team (${teamMembersArr.length} members) · Outside Free-3 cap` : `Free ${totalFreeUsed}/${fest.maxCompetitionsPerParticipant} · Paid ${selectedPaidEntries > selectedPaidIds.length ? `${selectedPaidIds.length} (${selectedPaidEntries} entries)` : selectedPaidIds.length}`}</span>
          </div>
          <div class="card-body">
            <div style="font-size:0.75rem; color:var(--text-secondary); margin-bottom:10px;">
              ${isTeamMode
                ? 'Group / Team competitions stay separate from the Free-3 solo limit.'
                : `Max <strong>${fest.maxCompetitionsPerParticipant} Free</strong> solo event(s) (Team & Paid events stay separate).`}
            </div>
            <div class="input-icon-wrap" style="margin-bottom:12px;">
              ${icon('search')}
              <input type="text" id="desk-comp-search" class="form-control" placeholder="Search competitions..." value="${escapeHtml(compSearch)}">
            </div>
            <div class="comp-select-grid">
              ${filteredComps.map(c => {
                const match = window.UtsavStore.resolveCompetitionCategoryMatch(c.id, selectedAgeCat, draft.gender, fest.id);
                const paid = isCompPaid(c);
                const formatMismatch = isTeamMode ? !c.isTeamEvent : Boolean(c.isTeamEvent);
                const teamMin = Math.max(2, Number(c.teamSizeMin || 2));
                const teamMax = Math.max(teamMin, Number(c.teamSizeMax || 11));
                const sizeBad = isTeamMode && c.isTeamEvent && (teamMembersArr.length < teamMin || teamMembersArr.length > teamMax);
                const alreadyFreeTaken = !paid && freeSummary.priorFreeCompIds.has(c.id);
                const eligible = match.eligible && !alreadyFreeTaken && !formatMismatch && !sizeBad;
                const selected = draft.selectedIds.has(c.id);
                if (!eligible && selected) {
                  draft.selectedIds.delete(c.id);
                  delete draft.paidQuantities[c.id];
                }
                const qty = paid && selected ? getPaidQty(c.id) : 1;
                return `
                  <div class="comp-option-card ${selected ? 'selected' : ''} ${!eligible ? 'disabled' : ''}" data-desk-comp="${c.id}" data-eligible="${eligible}" data-comp-paid="${paid}" data-comp-team="${Boolean(c.isTeamEvent)}">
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
                            : (match.eligible ? `Category: ${escapeHtml(match.category.name)}${paid ? ' · Repeatable' : ''}${c.isTeamEvent ? ' · No Free-3 cap' : ''}` : escapeHtml(match.reason || 'Not eligible for selected age/gender'))}
                    </div>
                    ${selected && paid ? `
                      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:8px; padding-top:8px; border-top:1px dashed var(--border-subtle);" data-desk-qty-wrap>
                        <span style="font-size:0.75rem; color:var(--text-secondary);">Repeat Qty</span>
                        <div style="display:inline-flex; align-items:center; gap:6px;">
                          <button type="button" class="btn btn-sm btn-secondary" style="padding:2px 8px; min-width:28px;" data-desk-qty-dec="${c.id}" ${qty <= 1 ? 'disabled' : ''}>-</button>
                          <span class="mono" style="font-weight:700; min-width:22px; text-align:center;">${qty}</span>
                          <button type="button" class="btn btn-sm btn-secondary" style="padding:2px 8px; min-width:28px;" data-desk-qty-inc="${c.id}" ${qty >= 20 ? 'disabled' : ''}>+</button>
                        </div>
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      `;

      stickyBar.innerHTML = `
        <div class="desk-sticky-bar-inner">
          <button type="button" class="btn btn-secondary btn-lg" id="desk-back-2">← Back</button>
          <button type="button" class="btn btn-primary btn-lg" id="desk-next-2" style="flex:1; max-width:240px;">Review (${totalSelectedEntries}) →</button>
        </div>
      `;

      root.querySelector('#desk-comp-search').addEventListener('input', (e) => {
        compSearch = e.target.value;
        render();
        const inp = root.querySelector('#desk-comp-search');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      });

      root.querySelectorAll('[data-desk-qty-dec]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const cid = btn.dataset.deskQtyDec;
          draft.paidQuantities[cid] = Math.max(1, getPaidQty(cid) - 1);
          render();
        });
      });

      root.querySelectorAll('[data-desk-qty-inc]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const cid = btn.dataset.deskQtyInc;
          draft.paidQuantities[cid] = Math.min(20, getPaidQty(cid) + 1);
          render();
        });
      });

      root.querySelectorAll('[data-desk-comp]').forEach(card => {
        card.addEventListener('click', (e) => {
          if (e.target.closest('[data-desk-qty-wrap]')) return;
          if (card.dataset.eligible !== 'true') return;
          const cid = card.dataset.deskComp;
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
            if (!isPaid && !isTeamEv && (freeSummary.priorFreeCount + curSelectedFree) >= fest.maxCompetitionsPerParticipant) {
              toast('Free Limit Reached', `Maximum ${fest.maxCompetitionsPerParticipant} Free solo competitions allowed. Paid & Team events stay separate!`, 'warning');
              return;
            }
            draft.selectedIds.add(cid);
            if (isPaid) draft.paidQuantities[cid] = draft.paidQuantities[cid] || 1;
          }
          render();
        });
      });

      stickyBar.querySelector('#desk-back-2').addEventListener('click', () => { step = 1; render(); });
      stickyBar.querySelector('#desk-next-2').addEventListener('click', () => {
        if (draft.selectedIds.size === 0) {
          toast('Select Competition', 'Select at least 1 competition to continue.', 'warning');
          return;
        }
        step = 3;
        render();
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

      root.innerHTML = headerStrip + `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Step 3: Review & Payment</h2>
              <p class="card-subtitle">Confirm details & collect fee if applicable</p>
            </div>
            <strong style="font-size:1.125rem;" class="tabular-nums">${totalFee > 0 ? formatCurrency(totalFee) : 'Not Required'}</strong>
          </div>
          <div class="card-body" style="display:flex; flex-direction:column; gap:14px;">
            <div class="detail-list" style="background:var(--bg-surface-subtle); padding:12px 14px; border-radius:var(--radius-md); border:1px solid var(--border-subtle);">
              <div class="detail-row"><span class="detail-key">${draft.entryMode === 'team' ? 'Team / Group' : 'Participant'}</span><span class="detail-val">${escapeHtml(draft.name)}</span></div>
              ${draft.entryMode === 'team' ? `<div class="detail-row"><span class="detail-key">Members (${window.UtsavStore.normalizeTeamMembers(draft.teamMembersText).length})</span><span class="detail-val">${escapeHtml(window.UtsavStore.normalizeTeamMembers(draft.teamMembersText).join(', '))}</span></div>` : ''}
              <div class="detail-row"><span class="detail-key">Age Category / Gender</span><span class="detail-val">${escapeHtml(selectedAgeCat?.label || '')} · ${draft.gender}</span></div>
              <div class="detail-row"><span class="detail-key">Mobile Number</span><span class="detail-val mono">${escapeHtml(draft.phone || 'Not provided')}</span></div>
            </div>

            <div style="display:flex; flex-direction:column; gap:8px;">
              ${chosen.map(({ c, ct, qty, lineTotal }) => `
                <div style="padding:10px 12px; border:1px solid var(--border-subtle); border-radius:var(--radius-md); display:flex; justify-content:space-between; align-items:center;">
                  <div>
                    <div style="font-weight:600; font-size:0.875rem;">${escapeHtml(c.name)}${qty > 1 ? ` <span class="badge badge-accent" style="margin-left:4px;">×${qty}</span>` : ''}</div>
                    <div style="font-size:0.75rem; color:var(--text-muted);">Category: ${escapeHtml(ct?.name || '')}${qty > 1 ? ` · ${qty} × ${formatCurrency(c.feeAmount)}` : ''}</div>
                  </div>
                  <span class="badge ${c.isPaid ? 'badge-accent' : 'badge-neutral'}">${c.isPaid ? formatCurrency(lineTotal) : 'Not Required'}</span>
                </div>
              `).join('')}
            </div>

            ${totalFee > 0 ? `
              <div style="padding:14px; border:1px solid var(--border-subtle); background:var(--bg-surface-subtle); border-radius:var(--radius-md); display:flex; flex-direction:column; gap:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span style="font-weight:600; font-size:0.875rem;">Fee Collection Method</span>
                  <strong style="font-size:1rem; color:var(--accent-text);">${formatCurrency(totalFee)}</strong>
                </div>
                <div class="pay-method-grid">
                  ${[
                    ['cash', 'Cash'],
                    ['upi', 'UPI'],
                    ['bank_transfer', 'Bank Transfer'],
                    ['other', 'Other']
                  ].map(([mVal, mLbl]) => `
                    <button type="button" class="pay-method-card ${draft.paymentMethod === mVal ? 'active' : ''}" data-desk-pay-method="${mVal}">${mLbl}</button>
                  `).join('')}
                </div>
                ${draft.paymentMethod === 'upi' ? (upiBuild && upiBuild.ok ? `
                  <div style="display:flex; align-items:center; gap:12px; padding:10px; background:var(--bg-surface); border-radius:var(--radius-sm); border:1px solid var(--border-subtle); flex-wrap:wrap;">
                    <div class="qr-frame" style="padding:6px;"><canvas id="desk-upi-qr"></canvas></div>
                    <div style="font-size:0.8125rem; flex:1; min-width:170px;">
                      <div style="font-weight:600;">${escapeHtml(upiBuild.payeeName)}</div>
                      <div class="mono" style="color:var(--text-secondary); font-size:0.75rem;">${escapeHtml(upiBuild.upiId)}</div>
                      <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">Amount: <strong>${formatCurrency(totalFee)}</strong></div>
                      <a href="${escapeHtml(upiBuild.uri)}" class="btn btn-sm btn-secondary" style="margin-top:8px;">Open UPI App</a>
                    </div>
                  </div>
                ` : `
                  <div style="padding:12px; border-radius:var(--radius-sm); background:var(--warning-subtle); color:var(--warning-text); border:1px solid var(--warning-border); font-size:0.8125rem;">
                    <strong>UPI Payment Unavailable:</strong> Committee UPI ID / Payee Display Name is not configured by the Main Controller. Please collect via Cash, Bank Transfer, or ask the Main Controller to update Settings.
                  </div>
                `) : ''}
                <div class="form-group">
                  <label class="form-label">Transaction / Slip Ref (Optional)</label>
                  <input type="text" id="desk-pay-ref" class="form-control mono" value="${escapeHtml(draft.transactionRef)}" placeholder="Optional UTR, cheque, or cash slip #">
                </div>
                <p style="font-size:0.75rem; color:var(--text-secondary);">
                  Confirming receipt marks payment as <strong>Paid</strong> immediately in the Main Controller dashboard (no approval step).
                </p>
              </div>
            ` : `
              <div style="padding:10px 14px; border-radius:var(--radius-md); background:var(--success-subtle); color:var(--success-text); font-size:0.8125rem;">
                Free competition(s) selected — payment status will be set to <strong>Not Required</strong>.
              </div>
            `}
          </div>
        </div>
      `;

      if (upiBuild && upiBuild.ok) {
        window.UtsavQR.renderToCanvas(root.querySelector('#desk-upi-qr'), upiBuild.uri, { size: 104 });
      }

      if (totalFee > 0) {
        const upiBlocked = draft.paymentMethod === 'upi' && (!upiBuild || !upiBuild.ok);
        stickyBar.innerHTML = `
          <div class="desk-sticky-bar-inner" style="flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary" id="desk-back-3" ${submitting ? 'disabled' : ''}>← Back</button>
            <div style="display:flex; gap:8px; flex:1; justify-content:flex-end;">
              <button type="button" class="btn btn-secondary" id="desk-save-pending" ${submitting ? 'disabled' : ''}>Pending</button>
              <button type="button" class="btn btn-success btn-lg" id="desk-confirm-paid" style="flex:1; max-width:260px;" ${submitting || upiBlocked ? 'disabled' : ''}>${icon('check-circle')} ${submitting ? 'Saving...' : 'Confirm Payment Received'}</button>
            </div>
          </div>
        `;
      } else {
        stickyBar.innerHTML = `
          <div class="desk-sticky-bar-inner">
            <button type="button" class="btn btn-secondary btn-lg" id="desk-back-3" ${submitting ? 'disabled' : ''}>← Back</button>
            <button type="button" class="btn btn-primary btn-lg" id="desk-submit-free" style="flex:1; max-width:250px;" ${submitting ? 'disabled' : ''}>${icon('check-circle')} ${submitting ? 'Submitting...' : 'Submit Registration'}</button>
          </div>
        `;
      }

      root.querySelectorAll('[data-desk-pay-method]').forEach(btn => {
        btn.addEventListener('click', () => {
          const pr = root.querySelector('#desk-pay-ref');
          if (pr) draft.transactionRef = pr.value;
          draft.paymentMethod = btn.dataset.deskPayMethod;
          render();
        });
      });

      stickyBar.querySelector('#desk-back-3')?.addEventListener('click', () => { step = 2; render(); });

      const completeDeskRegistration = async (confirmPaid) => {
        if (submitting) return;
        const pr = root.querySelector('#desk-pay-ref');
        if (pr) draft.transactionRef = pr.value.trim();

        submitting = true;
        render();

        const res = await window.UtsavStore.createRegistrationBatch({
          festivalId: fest.id,
          operatorId: activeSession.operatorId,
          rawOperatorToken: rawToken,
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
          confirmPaymentReceived: confirmPaid
        });

        submitting = false;
        if (!res.ok) {
          render();
          toast('Registration Error', res.error, 'danger');
          return;
        }
        draft.receipt = res;
        deskStats = await window.UtsavStore.loadOwnDeskStats(fest.id, activeSession.operatorId);
        step = 4;
        render();
        toast(
          res.totalFee > 0 && confirmPaid ? 'Payment Received & Confirmed' : 'Registration Saved',
          res.totalFee > 0 && confirmPaid ? `${formatCurrency(res.totalFee)} recorded as Paid.` : `${res.participant.name} enrolled.`,
          'success'
        );
      };

      stickyBar.querySelector('#desk-confirm-paid')?.addEventListener('click', () => completeDeskRegistration(true));
      stickyBar.querySelector('#desk-save-pending')?.addEventListener('click', () => completeDeskRegistration(false));
      stickyBar.querySelector('#desk-submit-free')?.addEventListener('click', () => completeDeskRegistration(false));
    } else if (step === 4) {
      const { participant, extraBibNumbers = [], registrations, paymentStatus, collectedBy, payeeUpiId } = draft.receipt;
      const allBibs = [participant.bibNumber, ...extraBibNumbers].filter(Boolean);
      root.innerHTML = headerStrip + `
        <div class="card">
          <div class="card-body" style="padding:24px 20px;">
            <div style="text-align:center; margin-bottom:20px;">
              <div class="empty-state-icon" style="margin:0 auto 10px; background:var(--success-subtle); color:var(--success);">${icon('check-circle')}</div>
              <h2 style="font-size:1.25rem; font-weight:600;">Registration Complete</h2>
              <p style="font-size:0.875rem; color:var(--text-secondary);">Reg #: <strong class="mono">${escapeHtml(registrations[0].reg.regNumber)}</strong> · Bib${allBibs.length > 1 ? 's' : ''}: <strong class="mono">${escapeHtml(allBibs.join(', '))}</strong></p>
            </div>
            <div class="detail-list" style="background:var(--bg-surface-subtle); padding:14px; border-radius:var(--radius-md); margin-bottom:16px;">
              <div class="detail-row"><span class="detail-key">${participant.teamMembers?.length ? 'Team / Group' : 'Participant'}</span><span class="detail-val">${escapeHtml(participant.name)}</span></div>
              ${participant.teamMembers?.length ? `<div class="detail-row"><span class="detail-key">Members (${participant.teamMembers.length})</span><span class="detail-val">${escapeHtml(participant.teamMembers.join(', '))}</span></div>` : ''}
              <div class="detail-row"><span class="detail-key">Age Category / Gender</span><span class="detail-val">${escapeHtml(participant.ageCategory)} · ${participant.gender}</span></div>
              <div class="detail-row"><span class="detail-key">Total Entries</span><span class="detail-val">${registrations.length}</span></div>
              <div class="detail-row"><span class="detail-key">Payment Status</span><span class="detail-val">${statusBadge(paymentStatus)}</span></div>
              ${collectedBy ? `<div class="detail-row"><span class="detail-key">Collected By</span><span class="detail-val">${escapeHtml(collectedBy)}</span></div>` : ''}
              ${payeeUpiId ? `<div class="detail-row"><span class="detail-key">Payee UPI ID</span><span class="detail-val mono">${escapeHtml(payeeUpiId)}</span></div>` : ''}
            </div>
            <div style="display:flex; flex-direction:column; gap:8px;">
              ${registrations.map(({ reg, comp, cat, bibNumber }) => `
                <div style="padding:10px 12px; border:1px solid var(--border-subtle); border-radius:var(--radius-md); display:flex; justify-content:space-between; align-items:center;">
                  <div>
                    <div style="font-weight:600; font-size:0.875rem;">${escapeHtml(comp.name)}${bibNumber && allBibs.length > 1 ? ` <span class="mono" style="font-size:0.75rem; color:var(--text-secondary);">(${escapeHtml(bibNumber)})</span>` : ''}</div>
                    <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(reg.regNumber)}${cat?.name ? ` · ${escapeHtml(cat.name)}` : ''}</div>
                  </div>
                  ${statusBadge(reg.paymentStatus)}
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;

      stickyBar.innerHTML = `
        <div class="desk-sticky-bar-inner" style="flex-wrap:wrap; gap:8px;">
          <button type="button" class="btn btn-secondary" id="desk-print-btn">${icon('printer')} Print</button>
          <button type="button" class="btn btn-secondary" id="desk-repeat-same" style="flex:1;">Repeat Same Player</button>
          <button type="button" class="btn btn-primary" id="desk-add-another" style="flex:1;">${icon('plus')} New Player</button>
        </div>
      `;

      stickyBar.querySelector('#desk-print-btn').addEventListener('click', () => window.print());
      stickyBar.querySelector('#desk-repeat-same').addEventListener('click', () => {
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
          render();
          toast('Repeat Paid Event', `${draft.name} loaded with Paid event — confirm or tap Back to change.`, 'success');
        } else {
          draft.selectedIds.clear();
          step = 2;
          render();
          toast('Select Next Event', `Free events cannot repeat — pick a Paid event or another unused Free event.`, 'warning');
        }
      });
      stickyBar.querySelector('#desk-add-another').addEventListener('click', () => {
        draft.name = ''; draft.phone = ''; draft.ageCategoryId = ''; draft.village = '';
        draft.teamMembersText = '';
        draft.selectedIds.clear(); draft.paidQuantities = {}; draft.transactionRef = ''; draft.receipt = null;
        quickSearch = '';
        step = 1;
        render();
      });
    }

    root.querySelectorAll('[data-desk-reenter]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.deskReenter);
        applyReturningEntry((deskStats.recent || [])[idx], 2);
      });
    });

    const toggleRecentBtn = root.querySelector('#desk-toggle-recent');
    if (toggleRecentBtn) {
      toggleRecentBtn.addEventListener('click', () => {
        const dn = root.querySelector('#desk-name');
        const dp = root.querySelector('#desk-phone');
        const dv = root.querySelector('#desk-village');
        if (dn) draft.name = dn.value;
        if (dp) draft.phone = dp.value;
        if (dv) draft.village = dv.value;
        const pr = root.querySelector('#desk-pay-ref');
        if (pr) draft.transactionRef = pr.value;
        showRecentList = !showRecentList;
        render();
      });
    }
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => {
  window.UtsavOperatorDesk.init();
});
