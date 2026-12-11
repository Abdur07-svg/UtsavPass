window.UtsavStore = (function () {
  const DEMO_STORAGE_KEY = 'utsavpass_demo_state_v4';
  const DEMO_OPTIN_KEY = 'utsavpass_explicit_demo_enabled';
  const THEME_KEY = 'utsavpass_theme';
  const SIDEBAR_KEY = 'utsavpass_sidebar_collapsed';

  let state = null;
  let activeOperatorToken = null;
  const listeners = new Set();

  function emptyState() {
    return {
      activeFestivalId: null,
      currentUser: null,
      festivals: [],
      competitions: [],
      categories: [],
      ageCategories: [],
      operators: [],
      participants: [],
      registrations: [],
      phases: [],
      heats: [],
      results: [],
      resultHistory: [],
      payments: [],
      notifications: [],
      activitySeries: []
    };
  }

  function getAppMode() {
    const cfg = window.UTSAVPASS_CONFIG || {};
    if (cfg.MODE === 'demo') return 'demo';
    try {
      const storage = typeof sessionStorage !== 'undefined' ? sessionStorage : null;
      if (cfg.ALLOW_EXPLICIT_DEMO_MODE && storage && storage.getItem(DEMO_OPTIN_KEY) === 'true') {
        return 'demo';
      }
    } catch (_) {}
    if (window.UtsavSupabase && window.UtsavSupabase.isConfigured()) {
      return 'supabase';
    }
    return 'unconfigured';
  }

  function enableExplicitDemoMode() {
    const cfg = window.UTSAVPASS_CONFIG || {};
    if (!cfg.ALLOW_EXPLICIT_DEMO_MODE && cfg.MODE !== 'demo') {
      return { ok: false, error: 'Demo mode is disabled in this production deployment.' };
    }
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(DEMO_OPTIN_KEY, 'true');
      }
    } catch (_) {}
    state = null;
    load();
    return { ok: true };
  }

  function disableExplicitDemoMode() {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(DEMO_OPTIN_KEY);
      }
    } catch (_) {}
    state = emptyState();
  }

  function isDemoMode() {
    return getAppMode() === 'demo';
  }

  function load() {
    if (!isDemoMode()) {
      if (!state) state = emptyState();
      return state;
    }
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.festivals) && parsed.festivals.length > 0) {
          state = parsed;
          return state;
        }
      }
    } catch (e) {
      console.warn('Could not parse demo state, resetting:', e);
    }
    state = window.UtsavMockData.createInitialState();
    save();
    return state;
  }

  function save() {
    if (isDemoMode() && state) {
      try {
        localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
      } catch (e) {
        console.warn('Failed to persist demo state:', e);
      }
    }
    listeners.forEach(fn => {
      try { fn(state); } catch (_) {}
    });
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function resetDemoData() {
    if (!isDemoMode()) {
      return { ok: false, error: 'Reset Demo Data is only available in Local Demo Mode.' };
    }
    state = window.UtsavMockData.createInitialState();
    save();
    return { ok: true, state };
  }

  function getState() {
    if (!state) {
      if (isDemoMode()) load();
      else state = emptyState();
    }
    return state;
  }

  function getTheme() {
    return 'light';
  }

  function setTheme() {
    const val = 'light';
    try { localStorage.setItem(THEME_KEY, val); } catch (_) {}
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-theme', val);
    }
    return val;
  }

  function toggleTheme() {
    return setTheme('light');
  }

  function isSidebarCollapsed() {
    try { return localStorage.getItem(SIDEBAR_KEY) === 'true'; } catch (_) { return false; }
  }

  function setSidebarCollapsed(flag) {
    try { localStorage.setItem(SIDEBAR_KEY, flag ? 'true' : 'false'); } catch (_) {}
  }

  function mapFestivalRow(row) {
    const s = row.settings || {};
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      shortName: s.short_name || row.description || row.name,
      year: row.year,
      referenceDate: row.reference_date,
      venue: row.venue || '',
      status: row.status,
      maxCompetitionsPerParticipant: Number(row.max_competitions_per_participant || 3),
      allowRegistration: typeof row.registration_open === 'boolean' ? row.registration_open : (s.allow_registration !== false),
      defaultHeatCapacity: Number(row.default_heat_capacity || s.default_heat_size || 8),
      advancementRule: row.advancement_rule || s.advancement_rule || 'top_3',
      upiId: row.upi_id ?? s.upi_id ?? '',
      upiPayeeName: row.upi_payee_name ?? s.upi_payee_name ?? '',
      donationUpiId: row.donation_upi_id ?? s.donation_upi_id ?? '',
      donationPayeeName: row.donation_payee_name ?? s.donation_payee_name ?? '',
      donationTitle: row.donation_title ?? s.donation_title ?? 'Festival Donation Fund',
      publicSlug: row.public_slug || '',
      publicTokenRevoked: false,
      lastLiveUpdate: row.updated_at || new Date().toISOString()
    };
  }

  async function initControllerSession() {
    if (isDemoMode()) {
      load();
      return { ok: true, mode: 'demo', user: state.currentUser, festivals: state.festivals };
    }
    if (getAppMode() === 'unconfigured') {
      return { ok: false, reason: 'unconfigured', error: 'Supabase configuration is missing.' };
    }

    const sb = window.UtsavSupabase;
    const sess = await sb.ensureSession('controller');
    if (!sess || !sess.user) {
      return { ok: false, reason: 'unauthenticated', error: 'Sign in required.' };
    }

    const memRes = await sb.select(
      'festival_members',
      `select=festival_id,role,is_active,festivals(*)&profile_id=eq.${encodeURIComponent(sess.user.id)}&is_active=eq.true`,
      { scope: 'controller' }
    );
    if (!memRes.ok) {
      return { ok: false, reason: 'error', error: memRes.error || 'Failed to verify festival permissions.' };
    }

    const memberships = Array.isArray(memRes.data) ? memRes.data : [];
    const controllerMemberships = memberships.filter(m => m.role === 'main_controller' && m.festivals);

    if (controllerMemberships.length === 0) {
      return {
        ok: false,
        reason: 'forbidden',
        error: 'Access Denied: Only active Main Controllers assigned in festival_members can open the Control Plane.'
      };
    }

    const profRes = await sb.select(
      'profiles',
      `select=id,email,full_name&id=eq.${encodeURIComponent(sess.user.id)}`,
      { scope: 'controller' }
    );
    const prof = (profRes.ok && profRes.data && profRes.data[0]) || {};
    const displayName = prof.full_name || sess.user.user_metadata?.full_name || sess.user.email || 'Main Controller';
    const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'MC';

    const fests = controllerMemberships.map(m => mapFestivalRow(m.festivals));
    const prevActive = state?.activeFestivalId;
    const nextFestId = fests.some(f => f.id === prevActive) ? prevActive : fests[0].id;

    state = {
      ...emptyState(),
      activeFestivalId: nextFestId,
      festivals: fests,
      currentUser: {
        id: sess.user.id,
        name: displayName,
        email: prof.email || sess.user.email || '',
        role: 'Main Controller',
        initials
      }
    };

    const loadRes = await loadFestivalDataFromSupabase(nextFestId);
    if (!loadRes.ok) {
      return { ok: false, reason: 'error', error: loadRes.error };
    }
    return { ok: true, mode: 'supabase', user: state.currentUser, festivals: state.festivals };
  }

  async function loadFestivalDataFromSupabase(festivalId) {
    const sb = window.UtsavSupabase;
    const fid = encodeURIComponent(festivalId);

    const [
      festRes,
      compRes,
      catRes,
      acRes,
      opRes,
      tokRes,
      pubTokRes,
      partRes,
      regRes,
      rcRes,
      phaseRes,
      heatRes,
      hpRes,
      resRes,
      rhRes,
      payRes
    ] = await Promise.all([
      sb.select('festivals', `select=*&id=eq.${fid}`),
      sb.select('competitions', `select=*&festival_id=eq.${fid}&order=display_order.asc,name.asc`),
      sb.select('categories', `select=*&festival_id=eq.${fid}&order=display_order.asc,min_age.asc`),
      sb.select('age_categories', `select=*&festival_id=eq.${fid}&is_active=eq.true&order=display_order.asc,min_age.asc`),
      sb.select('operators', `select=*&festival_id=eq.${fid}&order=created_at.desc`),
      sb.select('operator_tokens', `select=*&festival_id=eq.${fid}&order=created_at.desc`),
      sb.select('public_tokens', `select=*&festival_id=eq.${fid}&order=created_at.desc`),
      sb.select('participants', `select=*&festival_id=eq.${fid}&order=created_at.desc`),
      sb.select('registrations', `select=*&festival_id=eq.${fid}&order=created_at.desc`),
      sb.select('registration_competitions', `select=*&festival_id=eq.${fid}&order=created_at.desc`),
      sb.select('phases', `select=*&festival_id=eq.${fid}&order=phase_number.asc`),
      sb.select('heats', `select=*&festival_id=eq.${fid}&order=heat_number.asc`),
      sb.select('heat_participants', `select=*&festival_id=eq.${fid}&order=lane_number.asc`),
      sb.select('results', `select=*&festival_id=eq.${fid}&order=rank.asc.nullslast`),
      sb.select('result_history', `select=*&festival_id=eq.${fid}&order=created_at.desc`),
      sb.select('payments', `select=*&festival_id=eq.${fid}&order=created_at.desc`)
    ]);

    const firstErr = [festRes, compRes, catRes, acRes, opRes, tokRes, partRes, regRes, rcRes, payRes].find(r => !r.ok);
    if (firstErr) {
      return { ok: false, error: firstErr.error || 'Failed to load festival data from Supabase.' };
    }

    if (festRes.data && festRes.data[0]) {
      const mappedFest = mapFestivalRow(festRes.data[0]);
      const pubTok = (pubTokRes.data || [])[0];
      if (pubTok) {
        mappedFest.publicSlug = pubTok.token_slug || mappedFest.publicSlug;
        mappedFest.publicTokenRevoked = Boolean(pubTok.is_revoked);
      }
      const fIdx = state.festivals.findIndex(f => f.id === festivalId);
      if (fIdx >= 0) state.festivals[fIdx] = mappedFest;
      else state.festivals.push(mappedFest);
    }

    const rawCats = catRes.data || [];
    state.competitions = (compRes.data || []).map(c => {
      const linkedCats = rawCats.filter(ct => ct.competition_id === c.id && ct.is_active !== false);
      const derivedMin = linkedCats.length ? Math.min(...linkedCats.map(ct => Number(ct.min_age ?? 5))) : 5;
      const derivedMax = linkedCats.length ? Math.max(...linkedCats.map(ct => Number(ct.max_age ?? 60))) : 60;
      return {
        id: c.id,
        festivalId: c.festival_id,
        code: c.code,
        name: c.name,
        group: c.category_group || 'General',
        status: c.is_active ? 'active' : 'completed',
        isPaid: Boolean(c.is_paid),
        feeAmount: Number(c.fee_amount || 0),
        capacity: Number(c.max_participants || 50),
        minAge: c.min_age !== null && c.min_age !== undefined ? Number(c.min_age) : derivedMin,
        maxAge: c.max_age !== null && c.max_age !== undefined ? Number(c.max_age) : derivedMax,
        openDate: c.open_date || '',
        closeDate: c.close_date || '',
        genderRule: c.gender_rule || 'all',
        resultUnit: c.result_unit || 'time_seconds',
        rankingOrder: c.ranking_order || 'asc',
        isTeamEvent: Boolean(c.is_team_event),
        teamSizeMin: Math.max(2, Number(c.team_size_min || 2)),
        teamSizeMax: Math.max(2, Number(c.team_size_max || 11)),
        scheduleTime: c.schedule_time || '',
        venueSpot: c.venue_spot || ''
      };
    });

    state.categories = rawCats.map(cat => ({
      id: cat.id,
      festivalId: cat.festival_id,
      competitionId: cat.competition_id,
      code: cat.code,
      name: cat.name,
      minAge: Number(cat.min_age),
      maxAge: Number(cat.max_age),
      gender: cat.gender || 'all',
      capacity: Number(cat.max_capacity || 30)
    }));

    state.ageCategories = (acRes.data || []).map(ac => ({
      id: ac.id,
      festivalId: ac.festival_id,
      code: ac.code,
      label: ac.label,
      minAge: Number(ac.min_age),
      maxAge: Number(ac.max_age)
    }));

    const tokensByOp = new Map();
    (tokRes.data || []).forEach(t => {
      if (!tokensByOp.has(t.operator_id)) tokensByOp.set(t.operator_id, []);
      tokensByOp.get(t.operator_id).push(t);
    });

    state.operators = (opRes.data || []).map(op => {
      const toks = tokensByOp.get(op.id) || [];
      const activeTok = toks.find(t => !t.is_revoked && new Date(t.expires_at) > new Date());
      const latestTok = activeTok || toks[0] || null;
      let tokenStatus = 'revoked';
      if (activeTok) tokenStatus = 'active';
      else if (latestTok && !latestTok.is_revoked && new Date(latestTok.expires_at) <= new Date()) tokenStatus = 'expired';
      return {
        id: op.id,
        festivalId: op.festival_id,
        profileId: op.profile_id,
        name: op.display_name,
        deskCode: op.operator_code,
        phone: op.phone_number || '',
        tokenCode: latestTok ? `${latestTok.token_prefix}...` : 'NONE',
        tokenStatus,
        expiresAt: latestTok ? String(latestTok.expires_at).slice(0, 10) : '',
        lastActive: latestTok?.last_used_at ? window.UtsavHelpers.formatDateTime(latestTok.last_used_at) : 'Never'
      };
    });

    state.participants = (partRes.data || []).map(p => ({
      id: p.id,
      festivalId: p.festival_id,
      bibNumber: p.participant_id,
      name: p.name_en,
      ageCategoryId: p.age_category_id || '',
      ageCategory: p.age_category_label || (p.age ? `${p.age} yrs (Legacy)` : 'Configured Division'),
      age: p.age,
      dob: p.date_of_birth || null,
      gender: p.gender,
      phone: p.contact_phone || '',
      village: p.village_en || '',
      teamMembers: Array.isArray(p.team_members) ? p.team_members.map(m => String(m || '').trim()).filter(Boolean) : []
    }));

    const regsById = new Map((regRes.data || []).map(r => [r.id, r]));
    state.registrations = (rcRes.data || []).map(rc => {
      const hdr = regsById.get(rc.registration_id) || {};
      return {
        id: rc.id,
        registrationHeaderId: rc.registration_id,
        regNumber: hdr.receipt_number || rc.registration_id,
        festivalId: rc.festival_id,
        participantId: rc.participant_id,
        competitionId: rc.competition_id,
        categoryId: rc.category_id,
        selectedAgeCategoryId: rc.selected_age_category_id,
        operatorId: hdr.operator_id || null,
        registeredAt: rc.created_at,
        feeSnapshot: Number(rc.fee_amount || 0),
        paymentStatus: rc.payment_status
      };
    });

    state.phases = (phaseRes.data || []).map(ph => ({
      id: ph.id,
      festivalId: ph.festival_id,
      competitionId: ph.competition_id,
      categoryId: ph.category_id,
      phaseNumber: ph.phase_number,
      name: ph.name,
      status: ph.status,
      qualifiersCount: ph.qualifiers_rule_count || 3
    }));

    const lanesByHeat = new Map();
    (hpRes.data || []).forEach(hp => {
      if (!lanesByHeat.has(hp.heat_id)) lanesByHeat.set(hp.heat_id, []);
      lanesByHeat.get(hp.heat_id).push({
        lane: hp.lane_number,
        heatParticipantId: hp.id,
        registrationId: hp.registration_competition_id,
        participantId: hp.participant_id
      });
    });

    state.heats = (heatRes.data || []).map(h => ({
      id: h.id,
      festivalId: h.festival_id,
      competitionId: h.competition_id,
      categoryId: h.category_id,
      phaseId: h.phase_id,
      heatNumber: h.heat_number,
      name: h.name,
      status: h.status,
      capacity: 10,
      lanes: lanesByHeat.get(h.id) || []
    }));

    state.results = (resRes.data || []).map(r => ({
      id: r.id,
      festivalId: r.festival_id,
      competitionId: r.competition_id,
      categoryId: r.category_id,
      phaseId: r.phase_id,
      heatId: r.heat_id,
      participantId: r.participant_id,
      rawValue: r.raw_value || '',
      numericValue: r.numeric_value !== null ? Number(r.numeric_value) : null,
      tieBreakOrder: Number(r.tie_break_order || 0),
      status: r.status,
      rank: r.rank,
      isTied: Boolean(r.is_tied),
      prizePhotoUrl: r.prize_photo_url || '',
      workflowState: r.is_published ? 'published' : (r.is_finalized ? 'finalized' : 'draft'),
      updatedAt: r.updated_at
    }));

    state.resultHistory = (rhRes.data || []).map(rh => ({
      id: rh.id,
      festivalId: rh.festival_id,
      resultId: rh.result_id,
      participantName: rh.participant_id,
      competitionName: '',
      oldValue: rh.old_raw_value || '—',
      newValue: rh.new_raw_value || '—',
      oldRank: rh.old_rank,
      newRank: rh.new_rank,
      reason: rh.change_reason,
      actor: rh.changed_by || 'Controller',
      timestamp: rh.created_at
    }));

    state.payments = (payRes.data || []).map(p => {
      const hdr = regsById.get(p.registration_id) || {};
      return {
        id: p.id,
        festivalId: p.festival_id,
        registrationId: p.registration_competition_id,
        registrationHeaderId: p.registration_id,
        regNumber: hdr.receipt_number || p.registration_id,
        participantId: p.participant_id,
        competitionId: p.competition_id,
        amount: Number(p.amount || 0),
        method: p.payment_method,
        status: p.status,
        transactionRef: p.transaction_ref || '',
        payeeUpiId: p.payee_upi_id || '',
        collectedBy: p.collected_by_label || null,
        collectedAt: p.collected_at || null,
        refundedBy: p.refunded_by || null,
        refundedAt: p.refunded_at || null,
        createdAt: p.created_at,
        notes: p.notes || ''
      };
    });

    state.notifications = buildNotificationsFromState(festivalId);

    save();
    return { ok: true };
  }

  function buildNotificationsFromState(festivalId) {
    const festId = festivalId || activeFestId();
    let lastSeenTs = 0;
    try {
      lastSeenTs = Number(localStorage.getItem(`utsavpass_notif_seen_${festId}`) || 0);
    } catch (_) {}

    const regs = state.registrations.filter(r => r.festivalId === festId);
    const byReceipt = new Map();
    for (const r of regs) {
      const key = r.regNumber || r.registrationHeaderId || r.id;
      if (!byReceipt.has(key)) {
        byReceipt.set(key, {
          regNumber: r.regNumber,
          participantId: r.participantId,
          operatorId: r.operatorId,
          registeredAt: r.registeredAt,
          paymentStatus: r.paymentStatus,
          totalFee: 0,
          eventCount: 0
        });
      }
      const grp = byReceipt.get(key);
      grp.eventCount++;
      if (r.paymentStatus === 'paid') grp.totalFee += Number(r.feeSnapshot || 0);
      if (r.paymentStatus === 'paid' && grp.paymentStatus !== 'paid') grp.paymentStatus = 'paid';
      else if (r.paymentStatus === 'pending' && grp.paymentStatus === 'not_required') grp.paymentStatus = 'pending';
    }

    const sorted = [...byReceipt.values()].sort(
      (a, b) => (new Date(b.registeredAt).getTime() || 0) - (new Date(a.registeredAt).getTime() || 0)
    );

    return sorted.slice(0, 15).map(it => {
      const part = state.participants.find(p => p.id === it.participantId);
      const op = it.operatorId ? state.operators.find(o => o.id === it.operatorId) : null;
      const partName = part?.name || 'Participant';
      const actorLabel = op ? `${op.name} (${op.deskCode})` : 'Main Controller';
      const createdMs = new Date(it.registeredAt).getTime() || 0;
      const isUnread = lastSeenTs > 0 ? createdMs > lastSeenTs : true;
      return {
        id: `notif_${it.regNumber}`,
        regNumber: it.regNumber,
        title: it.totalFee > 0
          ? `Fee Collected (${window.UtsavHelpers.formatCurrency(it.totalFee)})`
          : (op ? `Operator Entry: ${partName}` : `New Registration: ${partName}`),
        desc: `${partName} · ${it.eventCount} event(s) via ${actorLabel} (${it.regNumber})`,
        time: window.UtsavHelpers.formatDateTime(it.registeredAt),
        unread: isUnread,
        target: it.paymentStatus === 'paid' || it.paymentStatus === 'pending' ? 'payments' : 'registrations',
        isOperatorEntry: Boolean(op)
      };
    });
  }

  async function syncNotificationsFromSupabase(festivalId = activeFestId()) {
    if (isDemoMode() || !festivalId) return { ok: true, newItems: [] };
    const sb = window.UtsavSupabase;
    const prevKnown = new Set(state.registrations.filter(r => r.festivalId === festivalId).map(r => r.regNumber));
    const res = await sb.select(
      'registrations',
      `select=receipt_number,operator_id&festival_id=eq.${encodeURIComponent(festivalId)}&order=created_at.desc&limit=15`,
      { scope: 'controller' }
    );
    if (!res.ok || !Array.isArray(res.data)) return { ok: false, newItems: [] };
    const hasNew = res.data.some(r => r.receipt_number && !prevKnown.has(r.receipt_number));
    if (!hasNew) return { ok: true, newItems: [] };
    const prevNotifIds = new Set((state.notifications || []).map(n => n.id));
    await loadFestivalDataFromSupabase(festivalId);
    const newItems = (state.notifications || []).filter(n => !prevNotifIds.has(n.id));
    return { ok: true, newItems };
  }

  async function validateOperatorToken(rawToken) {
    const cleanToken = String(rawToken || '').trim();
    if (!cleanToken) {
      return { ok: false, reason: 'missing_token', error: 'Access Denied: Operator desk token is required in the URL.' };
    }

    if (isDemoMode()) {
      load();
      const op = state.operators.find(o => o.tokenCode === cleanToken) || null;
      if (!op) {
        return { ok: false, reason: 'denied', error: 'Access Denied: Invalid operator desk token.' };
      }
      if (op.tokenStatus !== 'active') {
        return { ok: false, reason: 'denied', error: `Access Denied: Operator token is ${op.tokenStatus}.` };
      }
      if (op.expiresAt && new Date(op.expiresAt + 'T23:59:59') < new Date()) {
        return { ok: false, reason: 'denied', error: 'Access Denied: This operator desk token has expired.' };
      }
      const fest = state.festivals.find(f => f.id === op.festivalId);
      if (!fest) {
        return { ok: false, reason: 'denied', error: 'Access Denied: Assigned festival not found.' };
      }
      activeOperatorToken = cleanToken;
      state.activeFestivalId = fest.id;
      return {
        ok: true,
        session: {
          userId: 'demo_operator_' + op.id,
          festivalId: fest.id,
          operatorId: op.id,
          operatorCode: op.deskCode,
          operatorName: op.name,
          role: 'registration_operator',
          permissions: ['register_participant', 'collect_payment', 'view_own_desk_registrations']
        },
        festival: fest
      };
    }

    if (getAppMode() === 'unconfigured') {
      return { ok: false, reason: 'unconfigured', error: 'Supabase configuration is missing.' };
    }

    const sb = window.UtsavSupabase;
    const sess = await sb.ensureSession('operator');
    if (!sess || !sess.user) {
      return { ok: false, reason: 'unauthenticated', error: 'Operator authentication required.' };
    }

    const res = await sb.rpc('validate_operator_desk_session', { p_raw_token: cleanToken }, { scope: 'operator' });
    if (!res.ok) {
      return { ok: false, reason: 'denied', error: res.error || 'Access Denied: Token validation failed.' };
    }

    const payload = res.data || {};
    if (!payload.ok) {
      return { ok: false, reason: payload.code || 'denied', error: payload.error || 'Access Denied.' };
    }

    activeOperatorToken = cleanToken;
    state = {
      ...emptyState(),
      activeFestivalId: payload.festival.id,
      festivals: [payload.festival],
      competitions: payload.competitions || [],
      categories: payload.categories || [],
      ageCategories: payload.ageCategories || [],
      operators: [{
        id: payload.session.operatorId,
        festivalId: payload.festival.id,
        name: payload.session.operatorName,
        deskCode: payload.session.operatorCode,
        tokenStatus: 'active'
      }],
      currentUser: {
        id: payload.session.userId,
        name: payload.session.operatorName,
        role: payload.session.role
      }
    };

    return { ok: true, session: payload.session, festival: payload.festival };
  }

  async function loadOwnDeskStats(festivalId, operatorId) {
    if (!festivalId || !operatorId) {
      return { totalRegistrations: 0, totalCollected: 0, recent: [], quickLookup: [] };
    }

    if (isDemoMode()) {
      const s = getState();
      const myRegs = s.registrations.filter(r => r.festivalId === festivalId && r.operatorId === operatorId);
      const uniqueParts = new Set(myRegs.map(r => r.participantId));
      const myRegIds = new Set(myRegs.map(r => r.id));
      const totalCollected = s.payments
        .filter(p => p.festivalId === festivalId && myRegIds.has(p.registrationId) && p.status === 'paid')
        .reduce((acc, p) => acc + Number(p.amount || 0), 0);
      const quickLookup = [];
      const seenKeys = new Set();
      for (const r of myRegs) {
        const pt = s.participants.find(p => p.id === r.participantId);
        const dedupKey = `${(pt?.name || '').toLowerCase()}|${pt?.ageCategoryId || ''}|${pt?.gender || ''}`;
        if (seenKeys.has(dedupKey)) continue;
        seenKeys.add(dedupKey);
        const partRegs = myRegs.filter(x => x.participantId === r.participantId);
        quickLookup.push({
          regNumber: r.regNumber,
          participantName: pt?.name || 'Participant',
          bibNumber: pt?.bibNumber || '',
          ageCategoryId: pt?.ageCategoryId || '',
          gender: pt?.gender || 'male',
          phone: pt?.phone || '',
          village: pt?.village || '',
          competitionIds: [...new Set(partRegs.map(x => x.competitionId).filter(Boolean))],
          totalPaid: partRegs.filter(x => x.paymentStatus === 'paid').reduce((a, x) => a + Number(x.feeSnapshot || 0), 0),
          paymentStatus: r.paymentStatus,
          createdAt: r.createdAt
        });
        if (quickLookup.length >= 30) break;
      }
      return { totalRegistrations: uniqueParts.size, totalCollected, recent: quickLookup.slice(0, 5), quickLookup };
    }

    const sb = window.UtsavSupabase;
    const res = await sb.select(
      'registrations',
      `select=id,receipt_number,total_fee_expected,total_fee_paid,is_payment_complete,created_at,participants(name_en,participant_id,age_category_id,gender,contact_phone,village_en),registration_competitions(competition_id)&festival_id=eq.${encodeURIComponent(festivalId)}&operator_id=eq.${encodeURIComponent(operatorId)}&order=created_at.desc`,
      { scope: 'operator' }
    );
    if (!res.ok || !Array.isArray(res.data)) {
      return { totalRegistrations: 0, totalCollected: 0, recent: [], quickLookup: [] };
    }
    const rows = res.data;
    const totalCollected = rows.reduce((sum, r) => sum + Number(r.total_fee_paid || 0), 0);
    const quickLookup = [];
    const seenKeys = new Set();
    for (const r of rows) {
      const pName = r.participants?.name_en || 'Participant';
      const acId = r.participants?.age_category_id || '';
      const gen = r.participants?.gender || 'male';
      const dedupKey = `${pName.toLowerCase()}|${acId}|${gen}`;
      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);
      quickLookup.push({
        regNumber: r.receipt_number,
        participantName: pName,
        bibNumber: r.participants?.participant_id || '',
        ageCategoryId: acId,
        gender: gen,
        phone: r.participants?.contact_phone || '',
        village: r.participants?.village_en || '',
        competitionIds: (r.registration_competitions || []).map(rc => rc.competition_id).filter(Boolean),
        totalPaid: Number(r.total_fee_paid || 0),
        paymentStatus: Number(r.total_fee_expected || 0) === 0
          ? 'not_required'
          : (r.is_payment_complete ? 'paid' : 'pending'),
        createdAt: r.created_at
      });
      if (quickLookup.length >= 30) break;
    }
    return { totalRegistrations: rows.length, totalCollected, recent: quickLookup.slice(0, 5), quickLookup };
  }

  async function resolvePublicLivePortal(slug, secret = null) {
    const cleanSlug = String(slug || '').trim();
    if (!cleanSlug) {
      return { ok: false, reason: 'missing_slug', error: 'A valid festival live link (?festival=slug) is required.' };
    }

    if (isDemoMode()) {
      load();
      const fest = state.festivals.find(f => f.publicSlug === cleanSlug || f.code === cleanSlug);
      if (!fest) {
        return { ok: false, reason: 'denied', error: 'Invalid public live results link.' };
      }
      if (fest.publicTokenRevoked) {
        return { ok: false, reason: 'denied', error: 'This public live results link has been revoked.' };
      }
      if (fest.publicTokenExpiresAt && new Date(fest.publicTokenExpiresAt + 'T23:59:59') < new Date()) {
        return { ok: false, reason: 'denied', error: 'This public live results link has expired.' };
      }
      const comps = state.competitions.filter(c => c.festivalId === fest.id);
      const cats = state.categories.filter(ct => ct.festivalId === fest.id);
      const parts = state.participants.filter(p => p.festivalId === fest.id);
      const heats = state.heats.filter(h => h.festivalId === fest.id);
      const phases = state.phases.filter(ph => ph.festivalId === fest.id);
      const publishedRows = state.results
        .filter(r => r.festivalId === fest.id && r.workflowState === 'published')
        .map(r => {
          const p = parts.find(x => x.id === r.participantId);
          const c = comps.find(x => x.id === r.competitionId);
          const ct = cats.find(x => x.id === r.categoryId);
          const ph = phases.find(x => x.id === r.phaseId);
          const h = heats.find(x => x.id === r.heatId);
          return {
            result_id: r.id,
            competition_id: r.competitionId,
            competition_name: c?.name || '',
            category_id: r.categoryId,
            category_name: ct?.name || '',
            phase_name: ph?.name || '',
            heat_name: h?.name || '',
            bib_number: p?.bibNumber || '',
            participant_name: p?.name || '',
            team_members: Array.isArray(p?.teamMembers) ? p.teamMembers : [],
            is_team_event: Boolean(c?.isTeamEvent),
            raw_value: r.rawValue,
            rank: r.rank,
            status: r.status,
            is_tied: Boolean(r.isTied),
            prize_photo_url: (r.rank && r.rank >= 1 && r.rank <= 3) ? (r.prizePhotoUrl || '') : ''
          };
        });
      return {
        ok: true,
        festival: {
          id: fest.id,
          name: fest.name,
          venue: fest.venue,
          reference_date: fest.referenceDate,
          last_updated: fest.lastLiveUpdate,
          donation_upi_id: fest.donationUpiId || '',
          donation_payee_name: fest.donationPayeeName || '',
          donation_title: fest.donationTitle || 'Festival Donation Fund'
        },
        competitions: comps.map(c => {
          const compHeats = heats.filter(h => h.competitionId === c.id);
          const compPublished = publishedRows.filter(r => r.competition_id === c.id);
          const compPubHeats = new Set(
            state.results
              .filter(r => r.festivalId === fest.id && r.competitionId === c.id && r.workflowState === 'published')
              .map(r => r.heatId)
          );
          return {
            id: c.id,
            name: c.name,
            name_bn: c.nameBn || '',
            category_group: c.categoryGroup || 'Sports',
            gender_rule: c.genderRule || 'all',
            is_team_event: Boolean(c.isTeamEvent),
            team_size_min: Math.max(2, Number(c.teamSizeMin || 2)),
            team_size_max: Math.max(2, Number(c.teamSizeMax || 11)),
            schedule_time: c.scheduleTime || '',
            venue_spot: c.venueSpot || '',
            heats_count: compHeats.length,
            published_heats_count: compPubHeats.size,
            published_results_count: compPublished.length
          };
        }),
        categories: cats.map(ct => ({ id: ct.id, competition_id: ct.competitionId, name: ct.name, gender: ct.gender || 'all' })),
        results: publishedRows
      };
    }

    if (getAppMode() === 'unconfigured') {
      return { ok: false, reason: 'unconfigured', error: 'Supabase configuration is missing.' };
    }

    const res = await window.UtsavSupabase.rpc(
      'get_public_live_bundle',
      { p_token_slug: cleanSlug, p_token_secret: secret || null },
      { anonymous: true }
    );
    if (!res.ok) {
      return { ok: false, reason: 'denied', error: res.error || 'Invalid or revoked public live results link.' };
    }
    return { ok: true, ...res.data };
  }

  function getFestivals() {
    return getState().festivals;
  }

  function getActiveFestival() {
    const s = getState();
    return s.festivals.find(f => f.id === s.activeFestivalId) || s.festivals[0] || null;
  }

  async function setActiveFestival(festivalId) {
    const s = getState();
    if (!s.festivals.some(f => f.id === festivalId)) return { ok: false, error: 'Unauthorized festival.' };
    s.activeFestivalId = festivalId;
    if (!isDemoMode()) {
      const res = await loadFestivalDataFromSupabase(festivalId);
      if (!res.ok) return res;
    } else {
      save();
    }
    return { ok: true };
  }

  async function updateFestivalSettings(festivalId, patch) {
    const cleanUpi = String(patch.upiId || '').trim();
    const cleanPayee = String(patch.upiPayeeName || '').trim();
    const cleanDonationUpi = String(patch.donationUpiId ?? '').trim();
    const cleanDonationPayee = String(patch.donationPayeeName ?? '').trim();
    const cleanDonationTitle = String(patch.donationTitle ?? '').trim() || 'Festival Donation Fund';

    if (cleanUpi !== '') {
      const upiCheck = window.UtsavHelpers.validateUpiId(cleanUpi);
      if (!upiCheck.valid) return { ok: false, error: upiCheck.error };
      const payeeCheck = window.UtsavHelpers.validatePayeeName(cleanPayee);
      if (!payeeCheck.valid) return { ok: false, error: payeeCheck.error };
    }

    if (cleanDonationUpi !== '') {
      const dUpiCheck = window.UtsavHelpers.validateUpiId(cleanDonationUpi);
      if (!dUpiCheck.valid) return { ok: false, error: `Donation UPI: ${dUpiCheck.error}` };
      const dPayeeCheck = window.UtsavHelpers.validatePayeeName(cleanDonationPayee);
      if (!dPayeeCheck.valid) return { ok: false, error: `Donation Payee: ${dPayeeCheck.error}` };
    }

    if (!isDemoMode()) {
      const res = await window.UtsavSupabase.rpc('update_festival_payment_settings', {
        p_festival_id: festivalId,
        p_name: patch.name,
        p_short_name: patch.shortName,
        p_reference_date: patch.referenceDate,
        p_venue: patch.venue || '',
        p_upi_id: cleanUpi,
        p_upi_payee_name: cleanPayee,
        p_allow_registration: Boolean(patch.allowRegistration),
        p_max_competitions: Number(patch.maxCompetitionsPerParticipant || 3),
        p_default_heat_capacity: Number(patch.defaultHeatCapacity || 8),
        p_advancement_rule: patch.advancementRule || 'top_3'
      }, { scope: 'controller' });

      if (!res.ok || !res.data?.festival) {
        return { ok: false, error: res.error || 'Failed to save festival settings to Supabase.' };
      }

      let schemaWarning = '';
      if (Object.prototype.hasOwnProperty.call(patch, 'donationUpiId')) {
        const donRes = await window.UtsavSupabase.rpc('update_festival_donation_settings', {
          p_festival_id: festivalId,
          p_donation_upi_id: cleanDonationUpi,
          p_donation_payee_name: cleanDonationPayee,
          p_donation_title: cleanDonationTitle
        }, { scope: 'controller' });
        if (!donRes.ok) {
          if (/update_festival_donation_settings|donation_upi_id|schema cache/i.test(String(donRes.error || ''))) {
            schemaWarning = 'Run 031_prize_photos_and_donation_qr.sql in Supabase SQL Editor so Donation QR settings persist.';
          } else {
            return { ok: false, error: donRes.error || 'Failed to save Donation UPI settings.' };
          }
        }
      }

      const mapped = mapFestivalRow(res.data.festival);
      const s = getState();
      const idx = s.festivals.findIndex(f => f.id === festivalId);
      if (idx !== -1) s.festivals[idx] = { ...s.festivals[idx], ...mapped };
      await loadFestivalDataFromSupabase(festivalId);
      return { ok: true, festival: getActiveFestival(), schemaWarning };
    }

    const s = getState();
    const f = s.festivals.find(x => x.id === festivalId);
    if (!f) return { ok: false, error: 'Festival not found.' };
    const nextPatch = {
      ...patch,
      upiId: cleanUpi,
      upiPayeeName: cleanPayee
    };
    if (Object.prototype.hasOwnProperty.call(patch, 'donationUpiId')) {
      nextPatch.donationUpiId = cleanDonationUpi;
      nextPatch.donationPayeeName = cleanDonationPayee;
      nextPatch.donationTitle = cleanDonationTitle;
    }
    if (patch.name && String(patch.name).trim() !== f.name) {
      const baseSlug = String(patch.name)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 55) || `utsav-${String(f.id).replace(/[^a-z0-9]/gi, '').slice(0, 8)}`;
      const conflict = s.festivals.some(x => x.id !== f.id && x.publicSlug === baseSlug);
      nextPatch.publicSlug = conflict
        ? `${baseSlug}-${String(f.id).replace(/[^a-z0-9]/gi, '').slice(0, 6)}`
        : baseSlug;
    }
    Object.assign(f, nextPatch);
    save();
    return { ok: true, festival: f };
  }

  function activeFestId() {
    return getActiveFestival()?.id || '';
  }
  function getCompetitions(festId = activeFestId()) {
    return getState().competitions.filter(c => c.festivalId === festId);
  }
  function getCategories(festId = activeFestId()) {
    return getState().categories.filter(c => c.festivalId === festId);
  }
  function getParticipants(festId = activeFestId()) {
    return getState().participants.filter(p => p.festivalId === festId);
  }
  function getRegistrations(festId = activeFestId()) {
    return getState().registrations.filter(r => r.festivalId === festId);
  }
  function getOperators(festId = activeFestId()) {
    return getState().operators.filter(o => o.festivalId === festId);
  }
  function getPhases(festId = activeFestId()) {
    return getState().phases.filter(p => p.festivalId === festId);
  }
  function getHeats(festId = activeFestId()) {
    return getState().heats.filter(h => h.festivalId === festId);
  }
  function getResults(festId = activeFestId()) {
    return getState().results.filter(r => r.festivalId === festId);
  }
  function getResultHistory(festId = activeFestId()) {
    return getState().resultHistory.filter(h => h.festivalId === festId);
  }
  function getPayments(festId = activeFestId()) {
    return getState().payments.filter(p => p.festivalId === festId);
  }

  function getDefaultCompetitionDates() {
    const cfg = (typeof window !== 'undefined' && window.UTSAVPASS_CONFIG) || {};
    const openDate = /^\d{4}-\d{2}-\d{2}$/.test(String(cfg.DEFAULT_COMPETITION_OPEN_DATE || '').trim())
      ? String(cfg.DEFAULT_COMPETITION_OPEN_DATE).trim()
      : '2026-02-15';
    const closeDate = /^\d{4}-\d{2}-\d{2}$/.test(String(cfg.DEFAULT_COMPETITION_CLOSE_DATE || '').trim())
      ? String(cfg.DEFAULT_COMPETITION_CLOSE_DATE).trim()
      : '2026-03-15';
    return { openDate, closeDate };
  }

  function normalizeTeamMembers(rawInput) {
    const arr = Array.isArray(rawInput)
      ? rawInput
      : String(rawInput || '').split(/[\n,;]+/);
    return arr.map(s => String(s || '').trim()).filter(Boolean);
  }

  async function saveCompetition(payload) {
    const s = getState();
    const festId = payload.festivalId || activeFestId();
    const isPaid = Boolean(payload.isPaid);
    const feeAmount = isPaid ? Math.max(1, Number(payload.feeAmount || 0)) : 0;
    const isTeamEvent = Boolean(payload.isTeamEvent);
    const teamSizeMin = Math.max(2, Math.min(50, Math.floor(Number(payload.teamSizeMin || 2))));
    const teamSizeMax = Math.max(teamSizeMin, Math.min(50, Math.floor(Number(payload.teamSizeMax || 11))));
    const defDates = getDefaultCompetitionDates();
    const lockedOpenDate = defDates.openDate;
    const lockedCloseDate = defDates.closeDate;

    const existingCodes = new Set(
      getCompetitions(festId)
        .filter(c => !payload.id || c.id !== payload.id)
        .map(c => String(c.code || '').toUpperCase())
    );
    let finalCode = String(payload.code || '').trim().toUpperCase();
    if (!finalCode) {
      const slug = String(payload.name || '').trim().toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 12);
      let candidate = slug ? `COMP-${slug}` : `COMP-${String(existingCodes.size + 1).padStart(2, '0')}`;
      let suffix = 2;
      while (existingCodes.has(candidate)) {
        candidate = `${slug ? `COMP-${slug.slice(0, 9)}` : 'COMP'}-${String(suffix).padStart(2, '0')}`;
        suffix++;
      }
      finalCode = candidate;
    }

    const computedOrder = payload.rankingOrder || (payload.resultUnit === 'time_seconds' || payload.resultUnit === 'manual_rank' ? 'asc' : 'desc');

    if (!isDemoMode()) {
      const baseRow = {
        festival_id: festId,
        code: finalCode,
        name: payload.name,
        name_bn: payload.name,
        category_group: payload.group || 'General',
        gender_rule: payload.genderRule || 'all',
        result_unit: payload.resultUnit || 'time_seconds',
        ranking_order: computedOrder,
        is_paid: isPaid,
        fee_amount: feeAmount,
        max_participants: Number(payload.capacity || 50),
        schedule_time: payload.scheduleTime || '',
        venue_spot: payload.venueSpot || '',
        is_active: payload.status !== 'completed'
      };
      const dbRow = {
        ...baseRow,
        min_age: Number.isFinite(Number(payload.minAge)) ? Number(payload.minAge) : 5,
        max_age: Number.isFinite(Number(payload.maxAge)) ? Number(payload.maxAge) : 60,
        open_date: lockedOpenDate,
        close_date: lockedCloseDate,
        is_team_event: isTeamEvent,
        team_size_min: teamSizeMin,
        team_size_max: teamSizeMax
      };
      let fallbackUsed = false;
      let res = payload.id
        ? await window.UtsavSupabase.update('competitions', `id=eq.${encodeURIComponent(payload.id)}&festival_id=eq.${encodeURIComponent(festId)}`, dbRow)
        : await window.UtsavSupabase.insert('competitions', dbRow);
      if (!res.ok && /min_age|max_age|open_date|close_date|is_team_event|team_size|schema cache/i.test(String(res.error || ''))) {
        fallbackUsed = true;
        res = payload.id
          ? await window.UtsavSupabase.update('competitions', `id=eq.${encodeURIComponent(payload.id)}&festival_id=eq.${encodeURIComponent(festId)}`, baseRow)
          : await window.UtsavSupabase.insert('competitions', baseRow);
      }
      if (!res.ok) return { ok: false, error: res.error };
      await loadFestivalDataFromSupabase(festId);
      return {
        ok: true,
        competition: res.data?.[0],
        schemaWarning: fallbackUsed
          ? 'Run 028 & 032 SQL migrations in Supabase SQL Editor so Team Size, Age, and Open/Close dates persist.'
          : ''
      };
    }

    if (payload.id) {
      const idx = s.competitions.findIndex(c => c.id === payload.id);
      if (idx !== -1) {
        s.competitions[idx] = {
          ...s.competitions[idx],
          ...payload,
          rankingOrder: computedOrder,
          code: finalCode,
          isPaid,
          feeAmount,
          isTeamEvent,
          teamSizeMin,
          teamSizeMax,
          openDate: lockedOpenDate,
          closeDate: lockedCloseDate
        };
        save();
        return { ok: true, competition: s.competitions[idx] };
      }
    }
    const created = {
      id: window.UtsavHelpers.generateId('comp'),
      festivalId: festId,
      code: finalCode,
      name: payload.name,
      group: payload.group || 'Track & Field',
      status: payload.status || 'active',
      isPaid,
      feeAmount,
      isTeamEvent,
      teamSizeMin,
      teamSizeMax,
      capacity: Number(payload.capacity || 50),
      minAge: Number(payload.minAge || 5),
      maxAge: Number(payload.maxAge || 60),
      genderRule: payload.genderRule || 'all',
      resultUnit: payload.resultUnit || 'time_seconds',
      rankingOrder: computedOrder,
      openDate: lockedOpenDate,
      closeDate: lockedCloseDate,
      scheduleTime: payload.scheduleTime || '10:00 AM',
      venueSpot: payload.venueSpot || 'Main Ground',
      description: payload.description || ''
    };
    s.competitions.unshift(created);
    save();
    return { ok: true, competition: created };
  }

  async function deleteCompetition(compId) {
    const festId = activeFestId();
    if (!isDemoMode()) {
      const res = await window.UtsavSupabase.remove('competitions', `id=eq.${encodeURIComponent(compId)}&festival_id=eq.${encodeURIComponent(festId)}`);
      if (!res.ok) return { ok: false, error: res.error || 'Cannot delete competition (may have linked payments).' };
      await loadFestivalDataFromSupabase(festId);
      return { ok: true };
    }
    const s = getState();
    if (s.payments.some(p => p.competitionId === compId)) {
      return { ok: false, error: 'Cannot delete competition with existing payment transactions.' };
    }
    s.competitions = s.competitions.filter(c => c.id !== compId);
    s.categories = s.categories.filter(c => c.competitionId !== compId);
    s.registrations = s.registrations.filter(r => r.competitionId !== compId);
    save();
    return { ok: true };
  }

  async function saveCategory(payload) {
    const festId = payload.festivalId || activeFestId();
    if (!isDemoMode()) {
      const dbRow = {
        festival_id: festId,
        competition_id: payload.competitionId,
        code: payload.code || 'DIV-' + Date.now().toString(36).toUpperCase(),
        name: payload.name,
        name_bn: payload.name,
        min_age: Number(payload.minAge),
        max_age: Number(payload.maxAge),
        gender: payload.gender || 'all',
        max_capacity: Number(payload.capacity || 30)
      };
      const res = payload.id
        ? await window.UtsavSupabase.update('categories', `id=eq.${encodeURIComponent(payload.id)}&festival_id=eq.${encodeURIComponent(festId)}`, dbRow)
        : await window.UtsavSupabase.insert('categories', dbRow);
      if (!res.ok) return { ok: false, error: res.error };
      await loadFestivalDataFromSupabase(festId);
      return { ok: true, category: res.data?.[0] };
    }

    const s = getState();
    if (payload.id) {
      const idx = s.categories.findIndex(c => c.id === payload.id);
      if (idx !== -1) {
        s.categories[idx] = { ...s.categories[idx], ...payload };
        save();
        return { ok: true, category: s.categories[idx] };
      }
    }
    const created = {
      id: window.UtsavHelpers.generateId('cat'),
      festivalId: festId,
      competitionId: payload.competitionId,
      name: payload.name,
      minAge: Number(payload.minAge),
      maxAge: Number(payload.maxAge),
      gender: payload.gender || 'all',
      capacity: Number(payload.capacity || 30)
    };
    s.categories.push(created);
    save();
    return { ok: true, category: created };
  }

  async function deleteCategory(catId) {
    const festId = activeFestId();
    if (!isDemoMode()) {
      const res = await window.UtsavSupabase.remove('categories', `id=eq.${encodeURIComponent(catId)}&festival_id=eq.${encodeURIComponent(festId)}`);
      if (!res.ok) return { ok: false, error: res.error || 'Cannot delete category with active registrations.' };
      await loadFestivalDataFromSupabase(festId);
      return { ok: true };
    }
    const s = getState();
    if (s.registrations.some(r => r.categoryId === catId)) {
      return { ok: false, error: 'Cannot delete category with active registrations.' };
    }
    s.categories = s.categories.filter(c => c.id !== catId);
    save();
    return { ok: true };
  }

  function getAgeCategories(festId = activeFestId()) {
    const s = getState();
    if (Array.isArray(s.ageCategories) && s.ageCategories.some(ac => ac.festivalId === festId)) {
      return s.ageCategories
        .filter(ac => ac.festivalId === festId)
        .sort((a, b) => a.minAge - b.minAge || a.maxAge - b.maxAge);
    }

    const cats = getCategories(festId);
    const map = new Map();
    cats.forEach(c => {
      const key = `${c.minAge}-${c.maxAge}`;
      if (!map.has(key)) {
        let label = `${c.minAge}–${c.maxAge} Years`;
        if (c.minAge === 5 && c.maxAge <= 10) label = `Under 10 (${c.minAge}–${c.maxAge} yrs)`;
        else if (c.minAge >= 9 && c.maxAge === 12) label = `Under 12 (${c.minAge}–${c.maxAge} yrs)`;
        else if (c.maxAge === 14) label = `Under 14 (${c.minAge}–${c.maxAge} yrs)`;
        else if (c.maxAge === 16) label = `Under 16 (${c.minAge}–${c.maxAge} yrs)`;
        else if (c.maxAge === 18) label = `Under 18 (${c.minAge}–${c.maxAge} yrs)`;
        else if (c.maxAge >= 30) label = `Open Category (${c.minAge}–${c.maxAge} yrs)`;
        map.set(key, { id: key, festivalId: festId, label, minAge: c.minAge, maxAge: c.maxAge });
      }
    });

    const standards = [
      { id: '5-10', label: 'Under 10 (5–10 yrs)', minAge: 5, maxAge: 10 },
      { id: '9-12', label: 'Under 12 (9–12 yrs)', minAge: 9, maxAge: 12 },
      { id: '11-14', label: 'Under 14 (11–14 yrs)', minAge: 11, maxAge: 14 },
      { id: '13-16', label: 'Under 16 (13–16 yrs)', minAge: 13, maxAge: 16 },
      { id: '13-18', label: 'Under 18 (13–18 yrs)', minAge: 13, maxAge: 18 },
      { id: '14-60', label: 'Open Category (14–60 yrs)', minAge: 14, maxAge: 60 }
    ];
    standards.forEach(st => {
      const key = `${st.minAge}-${st.maxAge}`;
      if (!map.has(key)) map.set(key, { ...st, id: key, festivalId: festId });
    });

    return [...map.values()].sort((a, b) => a.minAge - b.minAge || a.maxAge - b.maxAge);
  }

  function resolveCompetitionCategoryMatch(competitionId, ageCategoryObj, gender, festId = activeFestId()) {
    const cats = getCategories(festId).filter(
      c => c.competitionId === competitionId && (c.gender === 'all' || c.gender === gender)
    );
    if (cats.length === 0) {
      return { eligible: false, ambiguous: false, category: null, reason: 'Gender or competition division unavailable.' };
    }

    if (typeof ageCategoryObj === 'number') {
      const ageMatches = cats.filter(c => ageCategoryObj >= c.minAge && ageCategoryObj <= c.maxAge);
      if (ageMatches.length === 1) return { eligible: true, ambiguous: false, category: ageMatches[0] };
      if (ageMatches.length > 1) {
        return { eligible: false, ambiguous: true, category: null, reason: 'Multiple overlapping divisions match this age.' };
      }
      return { eligible: false, ambiguous: false, category: null, reason: 'Age outside allowed range.' };
    }

    if (!ageCategoryObj || typeof ageCategoryObj !== 'object') {
      return { eligible: false, ambiguous: false, category: null, reason: 'Age Category selection required.' };
    }

    const exactMatches = cats.filter(
      c => c.minAge === ageCategoryObj.minAge && c.maxAge === ageCategoryObj.maxAge
    );
    if (exactMatches.length === 1) {
      return { eligible: true, ambiguous: false, category: exactMatches[0] };
    }
    if (exactMatches.length > 1) {
      return {
        eligible: false,
        ambiguous: true,
        category: null,
        reason: `Ambiguous division match: ${exactMatches.length} divisions match ${ageCategoryObj.label}.`
      };
    }

    const containedMatches = cats.filter(
      c => ageCategoryObj.minAge >= c.minAge && ageCategoryObj.maxAge <= c.maxAge
    );
    if (containedMatches.length === 1) {
      return { eligible: true, ambiguous: false, category: containedMatches[0] };
    }
    if (containedMatches.length > 1) {
      return {
        eligible: false,
        ambiguous: true,
        category: null,
        reason: `Ambiguous division match: multiple divisions overlap for ${ageCategoryObj.label}.`
      };
    }

    return {
      eligible: false,
      ambiguous: false,
      category: null,
      reason: `Not eligible: ${ageCategoryObj.label} does not fit competition age boundaries.`
    };
  }

  function matchCategoryForParticipant(competitionId, ageOrCategoryObj, gender, festId = activeFestId()) {
    return resolveCompetitionCategoryMatch(competitionId, ageOrCategoryObj, gender, festId).category;
  }

  function getParticipantFreeEventSummary({ festivalId, name, ageCategoryId, gender, phone = '', deskQuickLookup = [] }) {
    const festId = festivalId || activeFestId();
    const s = getState();
    const comps = getCompetitions(festId);
    const isFreeUnpaidComp = (compId) => {
      const c = comps.find(x => x.id === compId);
      return !c || !c.isPaid || Number(c.feeAmount || 0) <= 0;
    };
    const isFreeCountedSoloComp = (compId) => {
      const c = comps.find(x => x.id === compId);
      return (!c || !c.isTeamEvent) && isFreeUnpaidComp(compId);
    };
    const normName = String(name || '').trim().toLowerCase();
    const normPhone = String(phone || '').replace(/\D/g, '');
    const priorFreeCompIds = new Set();
    const priorFreeSoloCompIds = new Set();

    if (!normName || !ageCategoryId) {
      return { priorFreeCompIds, priorFreeCount: 0 };
    }

    const matchesIdentity = (pName, pAcId, pGender, pPhone) => {
      if (String(pName || '').trim().toLowerCase() !== normName) return false;
      if (pAcId && pAcId !== ageCategoryId) return false;
      if (pGender && pGender !== gender) return false;
      const otherPhone = String(pPhone || '').replace(/\D/g, '');
      if (normPhone && otherPhone && normPhone !== otherPhone) return false;
      return true;
    };

    const ageCats = getAgeCategories(festId);
    for (const pt of s.participants.filter(p => p.festivalId === festId)) {
      const ptAcId = pt.ageCategoryId || (ageCats.find(a => a.label === pt.ageCategory)?.id || '');
      if (!matchesIdentity(pt.name, ptAcId, pt.gender, pt.phone)) continue;
      for (const r of s.registrations.filter(x => x.festivalId === festId && x.participantId === pt.id)) {
        if (isFreeUnpaidComp(r.competitionId)) priorFreeCompIds.add(r.competitionId);
        if (isFreeCountedSoloComp(r.competitionId)) priorFreeSoloCompIds.add(r.competitionId);
      }
    }

    for (const q of (deskQuickLookup || [])) {
      if (!matchesIdentity(q.participantName, q.ageCategoryId, q.gender, q.phone)) continue;
      for (const cid of (q.competitionIds || [])) {
        if (isFreeUnpaidComp(cid)) priorFreeCompIds.add(cid);
        if (isFreeCountedSoloComp(cid)) priorFreeSoloCompIds.add(cid);
      }
    }

    return { priorFreeCompIds, priorFreeCount: priorFreeSoloCompIds.size };
  }

  function getAttemptMetaMap(festId = activeFestId()) {
    const s = getState();
    const parts = s.participants.filter(p => p.festivalId === festId);
    const regs = s.registrations.filter(r => r.festivalId === festId);
    const heats = s.heats.filter(h => h.festivalId === festId);
    const results = s.results.filter(res => res.festivalId === festId);
    const ageCats = getAgeCategories(festId);

    const partById = new Map();
    parts.forEach(p => partById.set(p.id, p));

    const heatCompById = new Map();
    heats.forEach(h => heatCompById.set(h.id, h.competitionId));

    const playedKeys = new Set();
    results.forEach(res => {
      const cId = res.competitionId || heatCompById.get(res.heatId);
      if (!cId || !res.participantId) return;
      const st = String(res.status || '').toLowerCase();
      const hasScore = res.numericValue !== null && res.numericValue !== undefined && !isNaN(Number(res.numericValue));
      if (hasScore || st === 'completed' || st === 'dnf' || st === 'dq' || st === 'dns') {
        playedKeys.add(`${res.participantId}|${cId}`);
      }
    });

    const groups = new Map();
    regs.forEach(r => {
      const pt = partById.get(r.participantId);
      if (!pt) return;
      const normName = String(pt.name || '').trim().toLowerCase();
      const acId = pt.ageCategoryId || (ageCats.find(a => a.label === pt.ageCategory)?.id || pt.ageCategory || '');
      const gender = String(pt.gender || '').trim().toLowerCase();
      const normPhone = String(pt.phone || '').replace(/\D/g, '');
      const gKey = `${normName}|${acId}|${gender}|${normPhone}|${r.competitionId}`;
      if (!groups.has(gKey)) groups.set(gKey, []);
      groups.get(gKey).push(r);
    });

    const byKey = new Map();
    const byRegId = new Map();

    groups.forEach(list => {
      list.sort((a, b) => {
        const ta = Date.parse(a.registeredAt || '') || 0;
        const tb = Date.parse(b.registeredAt || '') || 0;
        if (ta !== tb) return ta - tb;
        const ra = String(a.regNumber || '');
        const rb = String(b.regNumber || '');
        if (ra !== rb) return ra.localeCompare(rb);
        return String(a.id || '').localeCompare(String(b.id || ''));
      });
      const totalAttempts = list.length;
      let playedCount = 0;
      list.forEach(r => {
        if (playedKeys.has(`${r.participantId}|${r.competitionId}`)) playedCount++;
      });
      const remainingCount = Math.max(0, totalAttempts - playedCount);
      list.forEach((r, idx) => {
        const key = `${r.participantId}|${r.competitionId}`;
        const meta = {
          regId: r.id,
          participantId: r.participantId,
          competitionId: r.competitionId,
          attemptNumber: idx + 1,
          totalAttempts,
          playedCount,
          remainingCount,
          isPlayed: playedKeys.has(key)
        };
        byKey.set(key, meta);
        byRegId.set(r.id, meta);
      });
    });

    return {
      byKey,
      byRegId,
      get(participantId, competitionId) {
        return byKey.get(`${participantId}|${competitionId}`) || null;
      }
    };
  }

  async function createRegistrationBatch({
    festivalId,
    operatorId,
    rawOperatorToken = null,
    participantData,
    selectedCompetitionIds,
    paidQuantities = {},
    paymentMethod = 'cash',
    transactionRef = '',
    confirmPaymentReceived = true,
    overrideLimit = false,
    overrideReason = ''
  }) {
    const festId = festivalId || activeFestId();
    const s = getState();
    const fest = s.festivals.find(f => f.id === festId);
    if (!fest) return { ok: false, error: 'Festival not found.' };

    if (!participantData?.name || !participantData.name.trim()) {
      return { ok: false, error: 'Participant full name is required.' };
    }

    const phoneCheck = window.UtsavHelpers.validateOptionalPhone(participantData.phone);
    if (!phoneCheck.valid) {
      return { ok: false, error: phoneCheck.error };
    }

    const allAgeCats = getAgeCategories(fest.id);
    let ageCatObj = participantData.ageCategoryObj || null;
    if (!ageCatObj && participantData.ageCategoryId) {
      ageCatObj = allAgeCats.find(ac => ac.id === participantData.ageCategoryId) || null;
    }
    if (!ageCatObj) {
      return { ok: false, error: 'Age Category selection is required.' };
    }

    if (!selectedCompetitionIds || selectedCompetitionIds.length === 0) {
      return { ok: false, error: 'Select at least one competition.' };
    }

    const freeSummary = getParticipantFreeEventSummary({
      festivalId: fest.id,
      name: participantData.name,
      ageCategoryId: ageCatObj.id,
      gender: participantData.gender,
      phone: phoneCheck.normalized || ''
    });

    const cleanTeamMembers = normalizeTeamMembers(participantData.teamMembers);
    const matchedEntries = [];
    let selectedFreeSoloCount = 0;
    let hasTeamComp = false;
    let hasSoloComp = false;
    for (const compId of selectedCompetitionIds) {
      const comp = getCompetitions(fest.id).find(c => c.id === compId);
      if (!comp) return { ok: false, error: 'Selected competition not found.' };
      if (comp.isTeamEvent) {
        hasTeamComp = true;
        const minM = Math.max(2, Number(comp.teamSizeMin || 2));
        const maxM = Math.max(minM, Number(comp.teamSizeMax || 11));
        if (cleanTeamMembers.length < minM || cleanTeamMembers.length > maxM) {
          return {
            ok: false,
            error: `Team event "${comp.name}" requires ${minM} to ${maxM} member names (entered ${cleanTeamMembers.length}).`
          };
        }
      } else {
        hasSoloComp = true;
      }
      if (hasTeamComp && hasSoloComp) {
        return { ok: false, error: 'Team/Group events and Individual events must be registered separately.' };
      }
      const isPaidComp = Boolean(comp.isPaid) && Number(comp.feeAmount || 0) > 0;
      if (!isPaidComp) {
        if (!comp.isTeamEvent) selectedFreeSoloCount++;
        if (!overrideLimit && freeSummary.priorFreeCompIds.has(comp.id)) {
          return {
            ok: false,
            error: `Free event "${comp.name}" cannot be repeated. Only Paid events allow repeat entry.`
          };
        }
      }
      const match = resolveCompetitionCategoryMatch(compId, ageCatObj, participantData.gender, fest.id);
      if (!match.eligible || !match.category) {
        return {
          ok: false,
          error: match.ambiguous
            ? `${comp.name}: ${match.reason}`
            : `${comp.isTeamEvent ? 'Team' : 'Participant'} (${ageCatObj.label}, ${participantData.gender}) is not eligible for "${comp.name}".`
        };
      }
      matchedEntries.push({ comp, cat: match.category });
    }

    if (hasTeamComp && hasSoloComp) {
      return { ok: false, error: 'Team/Group events and Individual events must be registered separately.' };
    }

    if (!overrideLimit && (freeSummary.priorFreeCount + selectedFreeSoloCount) > fest.maxCompetitionsPerParticipant) {
      return {
        ok: false,
        error: `Free event limit reached: maximum ${fest.maxCompetitionsPerParticipant} Free solo competitions allowed (Paid & Team events are separate).`
      };
    }

    const qtyByCompId = {};
    let maxPaidQty = 1;
    matchedEntries.forEach(({ comp }) => {
      const isPaidComp = Boolean(comp.isPaid) && Number(comp.feeAmount || 0) > 0;
      const rawQ = Number((paidQuantities || {})[comp.id] || 1);
      const q = isPaidComp && Number.isFinite(rawQ) ? Math.min(20, Math.max(1, Math.floor(rawQ))) : 1;
      qtyByCompId[comp.id] = q;
      if (q > maxPaidQty) maxPaidQty = q;
    });

    const roundCompLists = [selectedCompetitionIds];
    for (let rIdx = 2; rIdx <= maxPaidQty; rIdx++) {
      const extraIds = matchedEntries
        .filter(({ comp }) => qtyByCompId[comp.id] >= rIdx)
        .map(({ comp }) => comp.id);
      if (extraIds.length > 0) roundCompLists.push(extraIds);
    }

    const totalFee = matchedEntries.reduce((acc, m) => acc + (Number(m.comp.feeAmount || 0) * qtyByCompId[m.comp.id]), 0);
    if (totalFee > 0 && confirmPaymentReceived && (paymentMethod === 'upi' || paymentMethod === 'upi_qr')) {
      const upiCheck = window.UtsavHelpers.buildUpiPaymentUri({
        upiId: fest.upiId,
        payeeName: fest.upiPayeeName,
        amount: totalFee,
        note: 'UtsavPass Fee'
      });
      if (!upiCheck.ok) {
        return { ok: false, error: `Cannot confirm UPI payment: ${upiCheck.error}` };
      }
    }

    if (!isDemoMode()) {
      const scope = rawOperatorToken || activeOperatorToken ? 'operator' : 'controller';
      const tokenToSend = rawOperatorToken || (scope === 'operator' ? activeOperatorToken : null);

      let primaryParticipant = null;
      const allRegs = [];
      const allBibNumbers = [];
      let combinedFee = 0;
      let lastPayStatus = 'not_required';
      let lastCollectedBy = null;
      let lastPayeeUpiId = '';

      for (let rIdx = 0; rIdx < roundCompLists.length; rIdx++) {
        const compIdsForRound = roundCompLists[rIdx];
        const rpcPayload = {
          p_festival_id: fest.id,
          p_raw_operator_token: tokenToSend,
          p_name: participantData.name.trim(),
          p_gender: participantData.gender,
          p_age_category_id: ageCatObj.id,
          p_competition_ids: compIdsForRound,
          p_phone: phoneCheck.normalized || null,
          p_village: (participantData.village || '').trim() || null,
          p_payment_method: paymentMethod || 'cash',
          p_transaction_ref: (transactionRef || '').trim() || null,
          p_confirm_payment_received: Boolean(confirmPaymentReceived),
          p_override_limit: rIdx === 0 ? Boolean(overrideLimit) : false,
          p_override_reason: rIdx === 0 ? (overrideReason || null) : null
        };
        if (hasTeamComp) rpcPayload.p_team_members = cleanTeamMembers;
        const rpcRes = await window.UtsavSupabase.rpc('create_registration_with_payment', rpcPayload, { scope });

        if (!rpcRes.ok || !rpcRes.data?.ok) {
          if (rIdx > 0 && scope === 'controller') await loadFestivalDataFromSupabase(fest.id);
          return {
            ok: false,
            error: rIdx > 0
              ? `Created ${allRegs.length} entries, stopped on repeat #${rIdx + 1}: ${rpcRes.error || 'Server error'}`
              : (rpcRes.error || 'Registration failed on Supabase server.')
          };
        }

        const d = rpcRes.data;
        if (!primaryParticipant) {
          primaryParticipant = {
            id: d.participant_id,
            bibNumber: d.bib_number,
            name: participantData.name.trim(),
            ageCategory: ageCatObj.label,
            gender: participantData.gender,
            phone: phoneCheck.normalized
          };
        }
        if (d.bib_number) allBibNumbers.push(d.bib_number);
        combinedFee += Number(d.total_fee || 0);
        lastPayStatus = d.payment_status || lastPayStatus;
        lastCollectedBy = d.collected_by || lastCollectedBy;
        lastPayeeUpiId = d.payee_upi_id || lastPayeeUpiId;

        (d.items || []).forEach(it => {
          allRegs.push({
            reg: {
              id: it.reg_competition_id,
              regNumber: d.receipt_number,
              feeSnapshot: Number(it.fee_amount || 0),
              paymentStatus: it.payment_status
            },
            comp: getCompetitions(fest.id).find(c => c.id === it.competition_id) || { id: it.competition_id, name: it.competition_name },
            cat: getCategories(fest.id).find(ct => ct.id === it.category_id) || { id: it.category_id, name: '' },
            bibNumber: d.bib_number
          });
        });
      }

      if (scope === 'controller') {
        await loadFestivalDataFromSupabase(fest.id);
      }

      return {
        ok: true,
        participant: primaryParticipant,
        extraBibNumbers: allBibNumbers.slice(1),
        registrations: allRegs,
        totalFee: combinedFee,
        attemptCount: allRegs.length,
        paymentStatus: lastPayStatus,
        collectedBy: lastCollectedBy,
        payeeUpiId: lastPayeeUpiId
      };
    }

    const op = operatorId ? s.operators.find(o => o.id === operatorId && o.festivalId === fest.id) : null;
    const collectorLabel = op ? `${op.name} (${op.deskCode})` : `${s.currentUser.name} (Controller)`;
    const nowIso = new Date().toISOString();
    let primaryParticipant = null;
    const allBibNumbers = [];
    const createdRegs = [];

    roundCompLists.forEach((compIdsForRound, rIdx) => {
      const nextBibNum = 1001 + s.participants.filter(p => p.festivalId === fest.id).length;
      const participant = {
        id: window.UtsavHelpers.generateId('part'),
        festivalId: fest.id,
        bibNumber: `${fest.code.slice(0, 2).toUpperCase()}-${hasTeamComp ? 'T' : ''}${nextBibNum}`,
        name: participantData.name.trim(),
        ageCategoryId: ageCatObj.id,
        ageCategory: ageCatObj.label,
        age: null,
        gender: participantData.gender,
        phone: phoneCheck.normalized,
        village: (participantData.village || '').trim(),
        teamMembers: hasTeamComp ? cleanTeamMembers : []
      };
      s.participants.unshift(participant);
      if (!primaryParticipant) primaryParticipant = participant;
      allBibNumbers.push(participant.bibNumber);

      const roundMatched = compIdsForRound
        .map(cid => matchedEntries.find(m => m.comp.id === cid))
        .filter(Boolean);

      roundMatched.forEach(({ comp, cat }) => {
        const baseCount = s.registrations.filter(r => r.festivalId === fest.id).length;
        const regNum = `REG-${fest.year}-${String(101 + baseCount).padStart(4, '0')}`;
        const payStatus = !comp.isPaid ? 'not_required' : (confirmPaymentReceived ? 'paid' : 'pending');
        const reg = {
          id: window.UtsavHelpers.generateId('reg'),
          regNumber: regNum,
          festivalId: fest.id,
          participantId: participant.id,
          competitionId: comp.id,
          categoryId: cat.id,
          selectedAgeCategoryId: ageCatObj.id,
          operatorId: op ? op.id : null,
          registeredAt: new Date(Date.now() + rIdx).toISOString(),
          feeSnapshot: comp.feeAmount,
          paymentStatus: payStatus
        };
        s.registrations.unshift(reg);
        createdRegs.push({ reg, comp, cat, bibNumber: participant.bibNumber });

        if (comp.isPaid) {
          const refFallback = payStatus === 'paid'
            ? `${paymentMethod.toUpperCase()}-${regNum.slice(-4)}`
            : `PEND-${regNum.slice(-4)}`;
          s.payments.unshift({
            id: window.UtsavHelpers.generateId('pay'),
            festivalId: fest.id,
            registrationId: reg.id,
            regNumber: reg.regNumber,
            participantId: participant.id,
            competitionId: comp.id,
            amount: comp.feeAmount,
            method: paymentMethod || 'cash',
            status: payStatus,
            transactionRef: transactionRef || refFallback,
            payeeUpiId: paymentMethod === 'upi' ? fest.upiId : '',
            collectedBy: payStatus === 'paid' ? collectorLabel : null,
            collectedAt: payStatus === 'paid' ? nowIso : null,
            createdAt: nowIso,
            notes: payStatus === 'paid'
              ? `Collected via ${paymentMethod.replace('_', ' ')} at registration.`
              : 'Fee not yet collected during registration.'
          });
        }
      });
    });

    s.notifications.unshift({
      id: window.UtsavHelpers.generateId('notif'),
      title: totalFee > 0 && confirmPaymentReceived
        ? `Payment Collected (${window.UtsavHelpers.formatCurrency(totalFee)})`
        : `New Registration: ${primaryParticipant.name}`,
      desc: `${createdRegs.length} entry(s) by ${collectorLabel} (${createdRegs[0].reg.regNumber}).`,
      time: 'Just now',
      unread: true,
      target: totalFee > 0 ? 'payments' : 'registrations'
    });

    save();
    return {
      ok: true,
      participant: primaryParticipant,
      extraBibNumbers: allBibNumbers.slice(1),
      registrations: createdRegs,
      totalFee,
      attemptCount: createdRegs.length,
      paymentStatus: totalFee === 0 ? 'not_required' : (confirmPaymentReceived ? 'paid' : 'pending'),
      collectedBy: totalFee > 0 && confirmPaymentReceived ? collectorLabel : null,
      payeeUpiId: totalFee > 0 && confirmPaymentReceived && paymentMethod === 'upi' ? fest.upiId : ''
    };
  }

  async function deleteParticipant(partId, { allowPaidCleanup = true, reason = 'Deleted by Main Controller' } = {}) {
    const festId = activeFestId();
    if (!isDemoMode()) {
      const rpcRes = await window.UtsavSupabase.rpc('delete_participant_as_controller', {
        p_festival_id: festId,
        p_participant_id: partId,
        p_allow_paid_cleanup: Boolean(allowPaidCleanup),
        p_reason: reason
      }, { scope: 'controller' });

      if (!rpcRes.ok || !rpcRes.data?.ok) {
        return { ok: false, error: rpcRes.error || 'Only Main Controller can delete participants.' };
      }
      await loadFestivalDataFromSupabase(festId);
      return { ok: true, ...rpcRes.data };
    }

    const s = getState();
    s.participants = s.participants.filter(p => !(p.id === partId && p.festivalId === festId));
    s.registrations = s.registrations.filter(r => !(r.participantId === partId && r.festivalId === festId));
    s.payments = s.payments.filter(pm => !(pm.participantId === partId && pm.festivalId === festId));
    s.results = s.results.filter(res => !(res.participantId === partId && res.festivalId === festId));
    s.heats.forEach(h => {
      if (h.festivalId === festId && Array.isArray(h.participantEntries)) {
        h.participantEntries = h.participantEntries.filter(e => e.participantId !== partId);
      }
    });
    save();
    return { ok: true, participant_id: partId };
  }

  async function saveOperator(payload) {
    const festId = payload.festivalId || activeFestId();
    if (!isDemoMode()) {
      const expIso = payload.expiresAt ? `${payload.expiresAt}T23:59:59Z` : null;
      const rpcRes = await window.UtsavSupabase.rpc('create_operator_with_token', {
        p_festival_id: festId,
        p_operator_email: payload.email,
        p_operator_code: payload.deskCode,
        p_display_name: payload.name,
        p_phone: payload.phone || null,
        p_expires_at: expIso
      }, { scope: 'controller' });

      if (!rpcRes.ok || !rpcRes.data?.ok) {
        return { ok: false, error: rpcRes.error || 'Failed to create operator & token.' };
      }
      await loadFestivalDataFromSupabase(festId);
      const op = getOperators(festId).find(o => o.id === rpcRes.data.operator_id);
      return { ok: true, operator: op, rawToken: rpcRes.data.raw_token };
    }

    const s = getState();
    const rawToken = window.UtsavHelpers.generateTokenCode('OP');
    const op = {
      id: window.UtsavHelpers.generateId('op'),
      festivalId: festId,
      name: payload.name,
      email: payload.email || '',
      deskCode: payload.deskCode || `DESK-${String(s.operators.length + 1).padStart(2, '0')}`,
      phone: payload.phone || '',
      tokenCode: rawToken,
      tokenStatus: 'active',
      expiresAt: payload.expiresAt || '2026-12-31',
      lastActive: 'Just created'
    };
    s.operators.unshift(op);
    save();
    return { ok: true, operator: op, rawToken };
  }

  async function revokeOperatorToken(opId) {
    const festId = activeFestId();
    if (!isDemoMode()) {
      const rpcRes = await window.UtsavSupabase.rpc('revoke_operator_token', {
        p_operator_id: opId,
        p_reason: 'Revoked by Main Controller'
      }, { scope: 'controller' });
      if (!rpcRes.ok) return { ok: false, error: rpcRes.error };
      await loadFestivalDataFromSupabase(festId);
      return { ok: true };
    }

    const s = getState();
    const op = s.operators.find(o => o.id === opId);
    if (!op) return { ok: false, error: 'Operator not found.' };
    op.tokenStatus = 'revoked';
    save();
    return { ok: true, operator: op };
  }

  async function regenerateOperatorToken(opId) {
    const festId = activeFestId();
    if (!isDemoMode()) {
      const rpcRes = await window.UtsavSupabase.rpc('rotate_operator_token', {
        p_operator_id: opId
      }, { scope: 'controller' });
      if (!rpcRes.ok || !rpcRes.data?.ok) return { ok: false, error: rpcRes.error || 'Token rotation failed.' };
      await loadFestivalDataFromSupabase(festId);
      const op = getOperators(festId).find(o => o.id === opId);
      return { ok: true, operator: op, rawToken: rpcRes.data.raw_token };
    }

    const s = getState();
    const op = s.operators.find(o => o.id === opId);
    if (!op) return { ok: false, error: 'Operator not found.' };
    const newTok = window.UtsavHelpers.generateTokenCode('OP');
    op.tokenCode = newTok;
    op.tokenStatus = 'active';
    op.lastActive = 'Token rotated just now';
    save();
    return { ok: true, operator: op, rawToken: newTok };
  }

  async function deleteOperator(opId, reason = 'Removed by Main Controller') {
    const festId = activeFestId();
    if (!isDemoMode()) {
      const rpcRes = await window.UtsavSupabase.rpc('delete_operator_as_controller', {
        p_festival_id: festId,
        p_operator_id: opId,
        p_reason: reason
      }, { scope: 'controller' });

      if (!rpcRes.ok || !rpcRes.data?.ok) {
        return { ok: false, error: rpcRes.error || 'Only Main Controller can delete operators.' };
      }
      await loadFestivalDataFromSupabase(festId);
      return { ok: true, ...rpcRes.data };
    }

    const s = getState();
    const op = s.operators.find(o => o.id === opId && o.festivalId === festId);
    if (!op) return { ok: false, error: 'Operator not found.' };
    s.registrations.forEach(r => {
      if (r.festivalId === festId && r.operatorId === opId) r.operatorId = null;
    });
    s.operators = s.operators.filter(o => !(o.id === opId && o.festivalId === festId));
    save();
    return { ok: true, operator_id: opId };
  }

  async function autoGenerateHeats({ festivalId, competitionId, categoryId, phaseName, capacity }) {
    const festId = festivalId || activeFestId();
    const s = getState();
    const cap = Math.max(2, Number(capacity || getActiveFestival()?.defaultHeatCapacity || 6));

    const regs = s.registrations.filter(
      r => r.festivalId === festId && r.competitionId === competitionId && r.categoryId === categoryId
    );
    if (regs.length === 0) {
      return { ok: false, error: 'No registered participants found for this competition and category.' };
    }

    if (!isDemoMode()) {
      const sb = window.UtsavSupabase;
      let phase = s.phases.find(p => p.festivalId === festId && p.competitionId === competitionId && p.categoryId === categoryId && p.phaseNumber === 1);
      if (!phase) {
        const phRes = await sb.insert('phases', {
          festival_id: festId,
          competition_id: competitionId,
          category_id: categoryId,
          phase_number: 1,
          name: phaseName || 'Phase 1 — Heats',
          name_bn: phaseName || 'Phase 1 — Heats',
          status: 'running',
          qualifiers_rule_count: 3,
          heat_capacity: cap
        });
        if (!phRes.ok || !phRes.data?.[0]) return { ok: false, error: phRes.error || 'Failed creating phase.' };
        phase = { id: phRes.data[0].id };
      } else {
        await sb.remove('heats', `phase_id=eq.${encodeURIComponent(phase.id)}&festival_id=eq.${encodeURIComponent(festId)}`);
      }

      const numHeats = Math.ceil(regs.length / cap);
      const createdHeats = [];
      for (let i = 0; i < numHeats; i++) {
        const hRes = await sb.insert('heats', {
          festival_id: festId,
          competition_id: competitionId,
          category_id: categoryId,
          phase_id: phase.id,
          heat_number: i + 1,
          name: numHeats === 1 ? 'Final Heat' : `Heat ${i + 1}`,
          name_bn: numHeats === 1 ? 'Final Heat' : `Heat ${i + 1}`,
          status: 'scheduled'
        });
        if (!hRes.ok || !hRes.data?.[0]) return { ok: false, error: hRes.error || 'Failed creating heat.' };
        createdHeats.push({ heatId: hRes.data[0].id, lanes: [] });
      }
      for (let idx = 0; idx < regs.length; idx++) {
        const reg = regs[idx];
        const target = createdHeats[idx % numHeats];
        const hpRes = await sb.insert('heat_participants', {
          festival_id: festId,
          competition_id: competitionId,
          category_id: categoryId,
          phase_id: phase.id,
          heat_id: target.heatId,
          participant_id: reg.participantId,
          registration_competition_id: reg.id,
          lane_number: target.lanes.length + 1
        });
        if (!hpRes.ok) return { ok: false, error: hpRes.error || 'Failed assigning lane.' };
        target.lanes.push(reg.participantId);
      }
      await loadFestivalDataFromSupabase(festId);
      return { ok: true, phase, heats: getHeats(festId).filter(h => h.phaseId === phase.id) };
    }

    let phase = s.phases.find(
      p => p.festivalId === festId && p.competitionId === competitionId && p.categoryId === categoryId && p.phaseNumber === 1
    );
    if (!phase) {
      phase = {
        id: window.UtsavHelpers.generateId('ph'),
        festivalId: festId,
        competitionId,
        categoryId,
        phaseNumber: 1,
        name: phaseName || 'Phase 1 — Heats',
        status: 'running',
        qualifiersCount: 3
      };
      s.phases.push(phase);
    }

    const oldHeatIds = s.heats.filter(h => h.phaseId === phase.id).map(h => h.id);
    s.heats = s.heats.filter(h => h.phaseId !== phase.id);
    s.results = s.results.filter(r => !oldHeatIds.includes(r.heatId));

    const numHeats = Math.ceil(regs.length / cap);
    const createdHeats = [];
    for (let i = 0; i < numHeats; i++) {
      createdHeats.push({
        id: window.UtsavHelpers.generateId('heat'),
        festivalId: festId,
        competitionId,
        categoryId,
        phaseId: phase.id,
        heatNumber: i + 1,
        name: numHeats === 1 ? 'Final Heat' : `Heat ${i + 1}`,
        status: 'scheduled',
        capacity: cap,
        lanes: []
      });
    }

    regs.forEach((reg, idx) => {
      const targetHeat = createdHeats[idx % numHeats];
      targetHeat.lanes.push({
        lane: targetHeat.lanes.length + 1,
        registrationId: reg.id,
        participantId: reg.participantId
      });
    });

    s.heats.push(...createdHeats);
    save();
    return { ok: true, phase, heats: createdHeats };
  }

  async function moveParticipantToHeat(participantId, fromHeatId, toHeatId) {
    const s = getState();
    if (fromHeatId === toHeatId) return { ok: false, error: 'Select a different destination heat.' };
    const source = s.heats.find(h => h.id === fromHeatId);
    const dest = s.heats.find(h => h.id === toHeatId);
    if (!source || !dest) return { ok: false, error: 'Heat not found.' };
    if (dest.lanes.length >= dest.capacity) {
      return { ok: false, error: `${dest.name} is already at full capacity (${dest.capacity}).` };
    }
    const laneIdx = source.lanes.findIndex(l => l.participantId === participantId);
    if (laneIdx === -1) return { ok: false, error: 'Participant not found in source heat.' };

    if (!isDemoMode()) {
      const entry = source.lanes[laneIdx];
      const updRes = await window.UtsavSupabase.update(
        'heat_participants',
        `id=eq.${encodeURIComponent(entry.heatParticipantId)}&festival_id=eq.${encodeURIComponent(source.festivalId)}`,
        { heat_id: toHeatId, lane_number: dest.lanes.length + 1 }
      );
      if (!updRes.ok) return { ok: false, error: updRes.error };
      await loadFestivalDataFromSupabase(source.festivalId);
      return { ok: true };
    }

    const [entry] = source.lanes.splice(laneIdx, 1);
    source.lanes.forEach((l, i) => { l.lane = i + 1; });
    dest.lanes.push({ ...entry, lane: dest.lanes.length + 1 });
    save();
    return { ok: true };
  }

  function recomputeHeatRanks(heatId) {
    const s = getState();
    const heat = s.heats.find(h => h.id === heatId);
    if (!heat) return;
    const comp = s.competitions.find(c => c.id === heat.competitionId);
    const order = comp ? comp.rankingOrder : 'asc';
    const isYesNo = Boolean(comp && comp.resultUnit === 'yes_no');

    const heatResults = s.results.filter(r => r.heatId === heatId);
    const valid = heatResults.filter(r => r.status === 'completed' && r.numericValue !== null && !isNaN(r.numericValue) && (!isYesNo || r.numericValue === 1));
    const invalid = heatResults.filter(r => r.status !== 'completed' || r.numericValue === null || isNaN(r.numericValue) || (isYesNo && r.numericValue !== 1));

    invalid.forEach(r => {
      r.rank = null;
      r.isTied = false;
    });

    const tbSortVal = (r) => (Number(r.tieBreakOrder || 0) > 0 ? Number(r.tieBreakOrder) : 999999);
    const tbSlot = (r) => (Number(r.tieBreakOrder || 0) > 0 ? Number(r.tieBreakOrder) : 0);

    valid.sort((a, b) => {
      const primary = order === 'asc' ? a.numericValue - b.numericValue : b.numericValue - a.numericValue;
      if (primary !== 0) return primary;
      return tbSortVal(a) - tbSortVal(b);
    });

    let currentRank = 1;
    for (let i = 0; i < valid.length; i++) {
      if (
        i > 0 &&
        valid[i].numericValue === valid[i - 1].numericValue &&
        tbSlot(valid[i]) === tbSlot(valid[i - 1])
      ) {
        valid[i].rank = valid[i - 1].rank;
        valid[i].isTied = true;
        valid[i - 1].isTied = true;
      } else {
        currentRank = i + 1;
        valid[i].rank = currentRank;
        valid[i].isTied = false;
      }
    }
  }

  async function resolveHeatTieBreak(heatId, orderedParticipantIds, notesList = []) {
    const s = getState();
    const heat = s.heats.find(h => h.id === heatId);
    if (!heat) return { ok: false, error: 'Heat not found.' };
    if (!Array.isArray(orderedParticipantIds) || orderedParticipantIds.length < 2) {
      return { ok: false, error: 'Select at least 2 tied participants.' };
    }

    if (!isDemoMode()) {
      const rpcRes = await window.UtsavSupabase.rpc('resolve_heat_tie_break', {
        p_festival_id: heat.festivalId,
        p_heat_id: heatId,
        p_ordered_participant_ids: orderedParticipantIds,
        p_notes: orderedParticipantIds.map((_, idx) => notesList[idx] || `Tie-break rank #${idx + 1}`)
      }, { scope: 'controller' });
      if (!rpcRes.ok) return { ok: false, error: rpcRes.error || 'Run migration 029 in Supabase SQL Editor first.' };
      await loadFestivalDataFromSupabase(heat.festivalId);
      return { ok: true };
    }

    orderedParticipantIds.forEach((pid, idx) => {
      const r = s.results.find(x => x.heatId === heatId && x.participantId === pid);
      if (r) {
        r.tieBreakOrder = idx + 1;
        r.updatedAt = new Date().toISOString();
      }
    });
    recomputeHeatRanks(heatId);
    save();
    return { ok: true };
  }

  function parseResultEntry(comp, rawValue) {
    const clean = String(rawValue || '').trim();
    if (comp && comp.resultUnit === 'yes_no') {
      const low = clean.toLowerCase();
      if (low === 'yes' || low === 'y' || low === '1' || low === 'true' || low === 'pass' || low === 'broken') {
        return { clean: 'Yes', val: 1 };
      }
      if (low === 'no' || low === 'n' || low === '0' || low === 'false' || low === 'fail' || low === 'missed') {
        return { clean: 'No', val: 0 };
      }
      return { clean: '', val: null };
    }
    const numMatch = clean.match(/^\s*(-?\d+(?:\.\d+)?)/);
    const val = clean !== '' && !isNaN(Number(clean))
      ? Number(clean)
      : (numMatch ? Number(numMatch[1]) : null);
    return { clean, val };
  }

  async function upsertHeatResult({ heatId, participantId, rawValue, status, notes }) {
    const s = getState();
    const heat = s.heats.find(h => h.id === heatId);
    if (!heat) return null;
    const comp = s.competitions.find(c => c.id === heat.competitionId);
    const laneObj = heat.lanes.find(l => l.participantId === participantId);
    const lane = laneObj ? laneObj.lane : 1;
    const { clean: cleanRaw, val: numVal } = parseResultEntry(comp, rawValue);
    const nowIso = new Date().toISOString();

    if (!isDemoMode()) {
      const sb = window.UtsavSupabase;
      const existing = s.results.find(r => r.heatId === heatId && r.participantId === participantId);
      let res;
      if (existing) {
        res = await sb.update('results', `id=eq.${encodeURIComponent(existing.id)}&festival_id=eq.${encodeURIComponent(heat.festivalId)}`, {
          raw_value: cleanRaw,
          numeric_value: numVal,
          status: status || 'completed',
          notes: notes || null
        });
      } else {
        res = await sb.insert('results', {
          festival_id: heat.festivalId,
          heat_participant_id: laneObj?.heatParticipantId,
          heat_id: heat.id,
          phase_id: heat.phaseId,
          category_id: heat.categoryId,
          competition_id: heat.competitionId,
          participant_id: participantId,
          raw_value: cleanRaw,
          numeric_value: numVal,
          status: status || 'completed',
          is_draft: true
        });
      }
      if (!res.ok) return { ok: false, error: res.error };
      await loadFestivalDataFromSupabase(heat.festivalId);
      const prevRanks = new Map(
        getState().results
          .filter(r => r.heatId === heatId)
          .map(r => [r.id, { rank: r.rank ?? null, isTied: Boolean(r.isTied) }])
      );
      recomputeHeatRanks(heatId);
      const changed = getState().results.filter(r => {
        if (r.heatId !== heatId) return false;
        const prev = prevRanks.get(r.id);
        return !prev || prev.rank !== (r.rank ?? null) || prev.isTied !== Boolean(r.isTied);
      });
      if (changed.length > 0) {
        await Promise.all(changed.map(r =>
          sb.update('results', `id=eq.${encodeURIComponent(r.id)}&festival_id=eq.${encodeURIComponent(heat.festivalId)}`, {
            rank: r.rank ?? null,
            is_tied: Boolean(r.isTied)
          })
        ));
      }
      return getState().results.find(r => r.heatId === heatId && r.participantId === participantId);
    }

    let res = s.results.find(r => r.heatId === heatId && r.participantId === participantId);
    if (res) {
      if (res.rawValue !== cleanRaw || res.status !== status) {
        const part = s.participants.find(p => p.id === participantId);
        const comp = s.competitions.find(c => c.id === heat.competitionId);
        s.resultHistory.unshift({
          id: window.UtsavHelpers.generateId('rh'),
          festivalId: heat.festivalId,
          resultId: res.id,
          participantName: part ? part.name : participantId,
          competitionName: comp ? comp.name : '',
          oldValue: res.rawValue || '—',
          newValue: cleanRaw || status.toUpperCase(),
          oldRank: res.rank,
          newRank: res.rank,
          reason: notes || 'Inline referee entry update',
          actor: s.currentUser?.name || 'Controller',
          timestamp: nowIso
        });
      }
      res.rawValue = cleanRaw;
      res.numericValue = numVal;
      res.tieBreakOrder = 0;
      res.status = status || 'completed';
      res.updatedAt = nowIso;
    } else {
      res = {
        id: window.UtsavHelpers.generateId('res'),
        festivalId: heat.festivalId,
        competitionId: heat.competitionId,
        categoryId: heat.categoryId,
        phaseId: heat.phaseId,
        heatId: heat.id,
        participantId,
        lane,
        rawValue: cleanRaw,
        numericValue: numVal,
        status: status || 'completed',
        rank: null,
        isTied: false,
        workflowState: 'draft',
        updatedAt: nowIso
      };
      s.results.push(res);
    }

    recomputeHeatRanks(heatId);
    save();
    return res;
  }

  async function upsertHeatResultsBatch(heatId, entries = []) {
    const s = getState();
    const heat = s.heats.find(h => h.id === heatId);
    if (!heat || !Array.isArray(entries) || entries.length === 0) return { ok: true, count: 0 };
    const comp = s.competitions.find(c => c.id === heat.competitionId);
    const nowIso = new Date().toISOString();

    const parseNum = (raw) => parseResultEntry(comp, raw);

    if (!isDemoMode()) {
      const sb = window.UtsavSupabase;
      const ops = entries.map(ent => {
        const laneObj = heat.lanes.find(l => l.participantId === ent.participantId);
        const { clean, val } = parseNum(ent.rawValue);
        const existing = s.results.find(r => r.heatId === heatId && r.participantId === ent.participantId);
        if (existing) {
          return sb.update('results', `id=eq.${encodeURIComponent(existing.id)}&festival_id=eq.${encodeURIComponent(heat.festivalId)}`, {
            raw_value: clean,
            numeric_value: val,
            status: ent.status || 'completed',
            notes: ent.notes || null
          });
        }
        return sb.insert('results', {
          festival_id: heat.festivalId,
          heat_participant_id: laneObj?.heatParticipantId,
          heat_id: heat.id,
          phase_id: heat.phaseId,
          category_id: heat.categoryId,
          competition_id: heat.competitionId,
          participant_id: ent.participantId,
          raw_value: clean,
          numeric_value: val,
          status: ent.status || 'completed',
          is_draft: true
        });
      });

      const resList = await Promise.all(ops);
      const firstErr = resList.find(r => !r.ok);
      if (firstErr) return { ok: false, error: firstErr.error };

      await loadFestivalDataFromSupabase(heat.festivalId);
      const prevRanks = new Map(
        getState().results
          .filter(r => r.heatId === heatId)
          .map(r => [r.id, { rank: r.rank ?? null, isTied: Boolean(r.isTied) }])
      );
      recomputeHeatRanks(heatId);
      const changed = getState().results.filter(r => {
        if (r.heatId !== heatId) return false;
        const prev = prevRanks.get(r.id);
        return !prev || prev.rank !== (r.rank ?? null) || prev.isTied !== Boolean(r.isTied);
      });
      if (changed.length > 0) {
        await Promise.all(changed.map(r =>
          sb.update('results', `id=eq.${encodeURIComponent(r.id)}&festival_id=eq.${encodeURIComponent(heat.festivalId)}`, {
            rank: r.rank ?? null,
            is_tied: Boolean(r.isTied)
          })
        ));
      }
      return { ok: true, count: entries.length };
    }

    for (const ent of entries) {
      const laneObj = heat.lanes.find(l => l.participantId === ent.participantId);
      const lane = laneObj ? laneObj.lane : 1;
      const { clean, val } = parseNum(ent.rawValue);
      const st = ent.status || 'completed';
      let res = s.results.find(r => r.heatId === heatId && r.participantId === ent.participantId);
      if (res) {
        if (res.rawValue !== clean || res.status !== st) {
          const part = s.participants.find(p => p.id === ent.participantId);
          const comp = s.competitions.find(c => c.id === heat.competitionId);
          s.resultHistory.unshift({
            id: window.UtsavHelpers.generateId('rh'),
            festivalId: heat.festivalId,
            resultId: res.id,
            participantName: part ? part.name : ent.participantId,
            competitionName: comp ? comp.name : '',
            oldValue: res.rawValue || '—',
            newValue: clean || st.toUpperCase(),
            oldRank: res.rank,
            newRank: res.rank,
            reason: ent.notes || 'Batch result entry update',
            actor: s.currentUser?.name || 'Controller',
            timestamp: nowIso
          });
        }
        res.rawValue = clean;
        res.numericValue = val;
        res.tieBreakOrder = 0;
        res.status = st;
        res.updatedAt = nowIso;
      } else {
        s.results.push({
          id: window.UtsavHelpers.generateId('res'),
          festivalId: heat.festivalId,
          competitionId: heat.competitionId,
          categoryId: heat.categoryId,
          phaseId: heat.phaseId,
          heatId: heat.id,
          participantId: ent.participantId,
          lane,
          rawValue: clean,
          numericValue: val,
          tieBreakOrder: 0,
          status: st,
          rank: null,
          isTied: false,
          workflowState: 'draft',
          updatedAt: nowIso
        });
      }
    }

    recomputeHeatRanks(heatId);
    save();
    return { ok: true, count: entries.length };
  }

  async function saveResultPrizePhoto(resultId, prizePhotoUrl = '') {
    const s = getState();
    const row = s.results.find(r => r.id === resultId);
    if (!row) return { ok: false, error: 'Result row not found.' };
    const cleanUrl = String(prizePhotoUrl || '').trim();
    if (cleanUrl && (!row.rank || row.rank < 1 || row.rank > 3)) {
      return { ok: false, error: 'Prize photos can only be added for Top 1, 2, or 3 winners.' };
    }
    if (cleanUrl && !(/^data:image\//i.test(cleanUrl) || /^https?:\/\//i.test(cleanUrl))) {
      return { ok: false, error: 'Invalid image format.' };
    }
    if (cleanUrl && cleanUrl.length > 600000) {
      return { ok: false, error: 'Image is too large even after compression. Choose a smaller photo.' };
    }

    if (!isDemoMode()) {
      const rpcRes = await window.UtsavSupabase.rpc('save_result_prize_photo', {
        p_festival_id: row.festivalId,
        p_result_id: resultId,
        p_prize_photo_url: cleanUrl || null
      }, { scope: 'controller' });
      if (!rpcRes.ok) {
        return { ok: false, error: rpcRes.error || 'Run migration 031 in Supabase SQL Editor first.' };
      }
      await loadFestivalDataFromSupabase(row.festivalId);
      return { ok: true };
    }

    const nowIso = new Date().toISOString();
    row.prizePhotoUrl = cleanUrl;
    row.updatedAt = nowIso;
    if (row.workflowState === 'published') {
      const fest = s.festivals.find(f => f.id === row.festivalId);
      if (fest) fest.lastLiveUpdate = nowIso;
    }
    save();
    return { ok: true, result: row };
  }

  async function transitionHeatResultsWorkflow(heatId, targetState) {
    const s = getState();
    const heat = s.heats.find(h => h.id === heatId);
    if (!heat) return { ok: false, error: 'Heat not found.' };
    const rows = s.results.filter(r => r.heatId === heatId);
    if (rows.length === 0) {
      return { ok: false, error: 'Enter results for this heat before finalizing or publishing.' };
    }

    if (!isDemoMode()) {
      const rpcRes = await window.UtsavSupabase.rpc('finalize_and_publish_results', {
        p_result_ids: rows.map(r => r.id),
        p_publish: targetState === 'published'
      }, { scope: 'controller' });
      if (!rpcRes.ok) return { ok: false, error: rpcRes.error };
      await loadFestivalDataFromSupabase(heat.festivalId);
      return { ok: true, count: rows.length };
    }

    const nowIso = new Date().toISOString();
    rows.forEach(r => {
      r.workflowState = targetState;
      r.updatedAt = nowIso;
    });
    if (targetState === 'finalized' || targetState === 'published') {
      heat.status = 'verified';
    }
    if (targetState === 'published') {
      const fest = s.festivals.find(f => f.id === heat.festivalId);
      if (fest) fest.lastLiveUpdate = nowIso;
    }
    save();
    return { ok: true, count: rows.length };
  }

  async function transitionPayment(paymentId, action, refInput, notes, methodInput) {
    const s = getState();
    const pay = s.payments.find(p => p.id === paymentId);
    if (!pay) return { ok: false, error: 'Payment not found.' };

    if (!isDemoMode()) {
      const sb = window.UtsavSupabase;
      let rpcRes;
      if (action === 'collect' || action === 'verify') {
        rpcRes = await sb.rpc('confirm_payment_collected', {
          p_payment_id: paymentId,
          p_payment_method: methodInput || pay.method || 'cash',
          p_transaction_ref: refInput || null,
          p_notes: notes || null,
          p_raw_operator_token: activeOperatorToken
        }, { scope: activeOperatorToken ? 'operator' : 'controller' });
      } else if (action === 'refund') {
        rpcRes = await sb.rpc('refund_payment_transaction', {
          p_payment_id: paymentId,
          p_reason: notes || 'Refund authorized by Main Controller',
          p_transaction_ref: refInput || null
        }, { scope: 'controller' });
      } else {
        return { ok: false, error: 'Invalid payment action.' };
      }

      if (!rpcRes.ok) return { ok: false, error: rpcRes.error || 'Payment update rejected by server.' };
      await loadFestivalDataFromSupabase(pay.festivalId);
      const updatedPay = getPayments(pay.festivalId).find(p => p.id === paymentId);
      return { ok: true, payment: updatedPay || rpcRes.data };
    }

    const nowIso = new Date().toISOString();
    if (action === 'collect' || action === 'verify') {
      if (pay.status !== 'pending') {
        return { ok: false, error: `Only pending payments can be marked Paid (current: ${pay.status}).` };
      }
      pay.status = 'paid';
      if (methodInput) pay.method = methodInput;
      pay.collectedBy = pay.collectedBy || `${s.currentUser?.name || 'Controller'} (Controller)`;
      pay.collectedAt = nowIso;
      if (refInput) pay.transactionRef = refInput;
      if (notes) pay.notes = notes;
    } else if (action === 'refund') {
      if (pay.status !== 'paid') {
        return { ok: false, error: 'Only Paid payments can be refunded.' };
      }
      pay.status = 'refunded';
      pay.refundedBy = s.currentUser?.name || 'Main Controller';
      pay.refundedAt = nowIso;
      if (notes) pay.notes = notes;
    } else {
      return { ok: false, error: 'Invalid payment action.' };
    }

    const reg = s.registrations.find(r => r.id === pay.registrationId);
    if (reg) reg.paymentStatus = pay.status;

    save();
    return { ok: true, payment: pay };
  }

  function markNotificationsRead() {
    const s = getState();
    const festId = activeFestId();
    try {
      if (festId) localStorage.setItem(`utsavpass_notif_seen_${festId}`, String(Date.now()));
    } catch (_) {}
    s.notifications.forEach(n => { n.unread = false; });
    save();
  }

  return {
    getAppMode,
    isDemoMode,
    enableExplicitDemoMode,
    disableExplicitDemoMode,
    initControllerSession,
    loadFestivalDataFromSupabase,
    syncNotificationsFromSupabase,
    buildNotificationsFromState,
    validateOperatorToken,
    loadOwnDeskStats,
    resolvePublicLivePortal,
    load,
    save,
    subscribe,
    resetDemoData,
    getState,
    getTheme,
    setTheme,
    toggleTheme,
    isSidebarCollapsed,
    setSidebarCollapsed,
    getFestivals,
    getActiveFestival,
    setActiveFestival,
    updateFestivalSettings,
    getCompetitions,
    getCategories,
    getParticipants,
    getRegistrations,
    getOperators,
    getPhases,
    getHeats,
    getResults,
    getResultHistory,
    getPayments,
    saveCompetition,
    deleteCompetition,
    saveCategory,
    deleteCategory,
    getAgeCategories,
    resolveCompetitionCategoryMatch,
    matchCategoryForParticipant,
    normalizeTeamMembers,
    getParticipantFreeEventSummary,
    getAttemptMetaMap,
    createRegistrationBatch,
    deleteParticipant,
    saveOperator,
    revokeOperatorToken,
    regenerateOperatorToken,
    deleteOperator,
    autoGenerateHeats,
    moveParticipantToHeat,
    upsertHeatResult,
    upsertHeatResultsBatch,
    resolveHeatTieBreak,
    saveResultPrizePhoto,
    transitionHeatResultsWorkflow,
    transitionPayment,
    markNotificationsRead
  };
})();
