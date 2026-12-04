window.UtsavPublicLive = (function () {
  const { escapeHtml, formatDate, formatDateTime, buildUpiPaymentUri } = window.UtsavHelpers;
  const { icon, statusBadge, openModal, closeModal, toast, emptyState, paginationHtml } = window.UtsavUI;

  let bundle = null;
  let slug = '';
  let secret = '';
  let filter = { competitionId: 'all', categoryId: 'all', search: '', schedule: 'all', scheduleOpen: true, page: 1, pageSize: 15 };
  let donationAmount = 0;

  async function init() {
    window.UtsavStore.setTheme(window.UtsavStore.getTheme());

    const params = new URLSearchParams(window.location.search);
    slug = (params.get('festival') || params.get('slug') || params.get('token') || '').trim();
    secret = (params.get('secret') || '').trim();

    document.getElementById('live-theme-btn')?.addEventListener('click', () => {
      window.UtsavStore.toggleTheme();
      updateThemeIcon();
    });

    document.getElementById('live-refresh-btn')?.addEventListener('click', async () => {
      await loadAndRender();
      toast('Results Refreshed', 'Live standings updated.', 'success', 2000);
    });

    document.getElementById('live-header-donate-btn')?.addEventListener('click', () => {
      openDonationModal();
    });

    updateThemeIcon();
    await loadAndRender();
  }

  function updateThemeIcon() {
    const btn = document.getElementById('live-theme-btn');
    if (!btn) return;
    btn.innerHTML = icon(window.UtsavStore.getTheme() === 'dark' ? 'sun' : 'moon');
  }

  async function loadAndRender() {
    const root = document.getElementById('live-main');
    const titleEl = document.getElementById('live-fest-title');
    const metaEl = document.getElementById('live-fest-meta');
    const updatedEl = document.getElementById('live-last-updated');

    if (!slug) {
      bundle = null;
      if (titleEl) titleEl.textContent = 'UtsavPass Live Results';
      if (metaEl) metaEl.textContent = 'Public festival link required';
      if (updatedEl) updatedEl.textContent = '';
      renderErrorState(root, 'Festival Live Link Required', 'Scan the official Public Live Results QR or open live.html?festival=<public_slug>.');
      return;
    }

    const res = await window.UtsavStore.resolvePublicLivePortal(slug, secret || null);
    if (!res.ok) {
      bundle = null;
      if (titleEl) titleEl.textContent = 'Live Results Unavailable';
      if (metaEl) metaEl.textContent = 'Invalid or revoked public token';
      if (updatedEl) updatedEl.textContent = '';
      renderErrorState(root, 'Live Results Unavailable', res.error || 'This public live results link is invalid, expired, or has been revoked.', res.reason === 'unconfigured');
      return;
    }

    bundle = res;
    render();
  }

  function renderErrorState(root, title, message, showDemoBtn = false) {
    const allowDemo = showDemoBtn && Boolean(window.UTSAVPASS_CONFIG?.ALLOW_EXPLICIT_DEMO_MODE);
    root.innerHTML = `
      <div class="card">
        <div class="card-body" style="text-align:center; padding:36px 20px;">
          <div class="empty-state-icon" style="margin:0 auto 12px;">${icon('info')}</div>
          <h2 style="font-size:1.125rem; font-weight:700; margin-bottom:6px;">${escapeHtml(title)}</h2>
          <p style="font-size:0.875rem; color:var(--text-secondary); max-width:440px; margin:0 auto;">${escapeHtml(message)}</p>
          ${allowDemo ? `<button type="button" id="live-optin-demo" class="btn btn-secondary" style="margin-top:16px;">Open Isolated Local Demo</button>` : ''}
        </div>
      </div>
    `;
    root.querySelector('#live-optin-demo')?.addEventListener('click', () => {
      window.UtsavStore.enableExplicitDemoMode();
      loadAndRender();
    });
  }

  function getDonationBuild() {
    if (!bundle || !bundle.festival) return null;
    const fest = bundle.festival;
    if (!fest.donation_upi_id || !fest.donation_payee_name) return null;
    return buildUpiPaymentUri({
      upiId: fest.donation_upi_id,
      payeeName: fest.donation_payee_name,
      amount: donationAmount > 0 ? donationAmount : 0,
      allowOpenAmount: true,
      note: `${fest.name || 'UtsavPass'} Donation`
    });
  }

  function openDonationModal() {
    const fest = bundle?.festival;
    const don = getDonationBuild();
    if (!fest || !don || !don.ok) return;
    openModal({
      title: fest.donation_title || 'Festival Donation Fund',
      size: 'modal-sm',
      bodyHtml: `
        <div style="text-align:center; display:flex; flex-direction:column; align-items:center; gap:12px;">
          <div class="qr-frame" style="padding:12px; background:#fff;">
            <canvas id="live-donation-modal-qr"></canvas>
          </div>
          <div>
            <div style="font-weight:600; font-size:0.9375rem;">${escapeHtml(don.payeeName)}</div>
            <div class="mono" style="font-size:0.8125rem; color:var(--text-secondary);">${escapeHtml(don.upiId)}</div>
          </div>
          <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:6px;">
            ${[0, 50, 100, 200, 500].map(amt => `
              <button type="button" class="filter-chip ${donationAmount === amt ? 'active' : ''}" data-live-modal-don-amt="${amt}">
                ${amt === 0 ? 'Any Amount' : `₹${amt}`}
              </button>
            `).join('')}
          </div>
          <a href="${escapeHtml(don.uri)}" class="btn btn-primary" style="width:100%; justify-content:center;">Open UPI App${donationAmount > 0 ? ` (₹${donationAmount})` : ''}</a>
          <p style="font-size:0.75rem; color:var(--text-muted); margin:0;">Scan with GPay, PhonePe, Paytm, or any UPI app and pay whatever amount you wish.</p>
        </div>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" id="live-don-close">Close</button>`
    });
    if (window.UtsavQR) {
      const mCan = document.getElementById('live-donation-modal-qr');
      if (mCan) window.UtsavQR.renderToCanvas(mCan, don.uri, { size: 200 });
    }
    document.getElementById('live-don-close')?.addEventListener('click', closeModal);
    document.querySelectorAll('[data-live-modal-don-amt]').forEach(btn => {
      btn.addEventListener('click', () => {
        donationAmount = Number(btn.dataset.liveModalDonAmt || 0);
        render();
        openDonationModal();
      });
    });
  }

  function render() {
    if (!bundle || !bundle.festival) return;
    const root = document.getElementById('live-main');
    const fest = bundle.festival;
    const comps = bundle.competitions || [];
    const allCats = bundle.categories || [];
    const published = bundle.results || [];

    document.getElementById('live-fest-title').textContent = fest.name;
    document.getElementById('live-fest-meta').textContent = `${fest.venue || 'Festival Venue'} · ${formatDate(fest.reference_date)}`;
    document.getElementById('live-last-updated').textContent = `Updated: ${formatDateTime(fest.last_updated)}`;

    const compCats = filter.competitionId === 'all'
      ? allCats
      : allCats.filter(ct => ct.competition_id === filter.competitionId);

    if (filter.categoryId !== 'all' && !compCats.some(ct => ct.id === filter.categoryId)) {
      filter.categoryId = 'all';
    }

    const filtered = published.filter(r => {
      if (filter.competitionId !== 'all' && r.competition_id !== filter.competitionId) return false;
      if (filter.categoryId !== 'all' && r.category_id !== filter.categoryId) return false;
      if (filter.search) {
        const q = filter.search.toLowerCase();
        if (
          !(r.participant_name || '').toLowerCase().includes(q) &&
          !(r.bib_number || '').toLowerCase().includes(q)
        ) return false;
      }
      return true;
    }).sort((a, b) => (a.rank || 999) - (b.rank || 999));

    const totalResults = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalResults / filter.pageSize));
    if (filter.page > totalPages) filter.page = totalPages;
    if (filter.page < 1) filter.page = 1;
    const paged = filtered.slice((filter.page - 1) * filter.pageSize, filter.page * filter.pageSize);

    const winners = filtered.filter(r => r.rank && r.rank <= 3).slice(0, 3);
    const donationBuild = getDonationBuild();
    const hdrDonBtn = document.getElementById('live-header-donate-btn');
    if (hdrDonBtn) {
      hdrDonBtn.style.display = donationBuild && donationBuild.ok ? 'inline-flex' : 'none';
    }

    const eventStatuses = comps.map(c => {
      const compResCount = Math.max(
        Number(c.published_results_count || 0),
        published.filter(r => r.competition_id === c.id).length
      );
      const heatsCount = Number(c.heats_count || 0);
      const pubHeats = Number(c.published_heats_count || 0);
      const catsForComp = allCats.filter(ct => ct.competition_id === c.id);

      let state = 'upcoming';
      let label = 'Upcoming';
      let badgeClass = 'badge-neutral';
      if (compResCount > 0 && (heatsCount === 0 || pubHeats >= heatsCount)) {
        state = 'published';
        label = 'Results Published';
        badgeClass = 'badge-success';
      } else if (compResCount > 0) {
        state = 'ongoing';
        label = 'In Progress';
        badgeClass = 'badge-warning';
      } else if (heatsCount > 0) {
        state = 'ready';
        label = 'Heats Ready';
        badgeClass = 'badge-accent';
      }

      return {
        comp: c,
        catsForComp,
        compResCount,
        heatsCount,
        pubHeats,
        state,
        label,
        badgeClass,
        isRemaining: state !== 'published'
      };
    });

    const totalEvents = eventStatuses.length;
    const publishedEvents = eventStatuses.filter(e => e.state === 'published').length;
    const remainingEvents = eventStatuses.filter(e => e.isRemaining).length;
    const visibleSchedule = eventStatuses.filter(e => {
      if (filter.schedule === 'remaining') return e.isRemaining;
      if (filter.schedule === 'published') return e.state === 'published';
      return true;
    });

    root.innerHTML = `
      ${donationBuild && donationBuild.ok ? `
        <div class="card" id="live-donation-card" style="margin-bottom:14px; border-left:3px solid var(--accent);">
          <div class="live-donation-body">
            <div class="qr-frame live-donation-qr-wrap" id="live-donation-qr-box" title="Tap to enlarge Donation QR">
              <canvas id="live-donation-qr"></canvas>
            </div>
            <div class="live-donation-main">
              <div style="display:flex; align-items:center; justify-content:center; gap:8px; flex-wrap:wrap;">
                <div style="font-weight:700; font-size:1rem; display:inline-flex; align-items:center; gap:6px;">${icon('heart')} <span>${escapeHtml(fest.donation_title || 'Festival Donation Fund')}</span></div>
                <span class="badge badge-accent">${donationAmount > 0 ? `₹${donationAmount}` : 'Any Amount'}</span>
              </div>
              <p style="font-size:0.8125rem; color:var(--text-secondary); margin:0; line-height:1.45;">
                Your small contribution helps support athletes &amp; festival prizes — scan this QR or tap below to donate any amount.
              </p>
              <div style="font-size:0.75rem; color:var(--text-muted); word-break:break-word;">
                <strong>${escapeHtml(donationBuild.payeeName)}</strong> · <span class="mono">${escapeHtml(donationBuild.upiId)}</span>
              </div>
              <div class="live-donation-pills">
                ${[0, 50, 100, 200, 500].map(amt => `
                  <button type="button" class="filter-chip ${donationAmount === amt ? 'active' : ''}" style="padding:2px 10px; font-size:0.75rem;" data-live-don-amt="${amt}">
                    ${amt === 0 ? 'Any Amount' : `₹${amt}`}
                  </button>
                `).join('')}
              </div>
              <div class="live-donation-actions">
                <a href="${escapeHtml(donationBuild.uri)}" class="btn btn-primary btn-sm">Open UPI App${donationAmount > 0 ? ` (₹${donationAmount})` : ''}</a>
                <button type="button" class="btn btn-secondary btn-sm" id="live-don-zoom-btn">Full Screen QR</button>
              </div>
            </div>
          </div>
        </div>
      ` : ''}

      <div class="card" id="live-schedule-card" style="margin-bottom:16px;">
        <div class="card-header" style="flex-wrap:wrap; gap:10px;">
          <div style="flex:1; min-width:190px;">
            <h3 class="card-title">Event Schedule & Remaining Games</h3>
            <p class="card-subtitle">${publishedEvents} published · ${remainingEvents} remaining / upcoming (${totalEvents} total)</p>
          </div>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <div class="chips-scroller">
              <button type="button" class="filter-chip ${filter.schedule === 'all' ? 'active' : ''}" data-live-sched-filter="all">All (${totalEvents})</button>
              <button type="button" class="filter-chip ${filter.schedule === 'remaining' ? 'active' : ''}" data-live-sched-filter="remaining">Remaining (${remainingEvents})</button>
              <button type="button" class="filter-chip ${filter.schedule === 'published' ? 'active' : ''}" data-live-sched-filter="published">Published (${publishedEvents})</button>
            </div>
            <button type="button" class="btn btn-sm btn-secondary" id="live-sched-toggle">${filter.scheduleOpen ? 'Hide' : 'Show'}</button>
          </div>
        </div>
        ${filter.scheduleOpen ? `
          <div class="card-body">
            ${visibleSchedule.length === 0 ? `
              <div style="text-align:center; padding:16px; color:var(--text-secondary); font-size:0.875rem;">
                No competitions match this schedule filter.
              </div>
            ` : `
              <div class="live-schedule-grid">
                ${visibleSchedule.map(ev => {
                  const c = ev.comp;
                  const gLabel = c.gender_rule === 'male' ? 'Boys / Men' : c.gender_rule === 'female' ? 'Girls / Women' : 'All Genders';
                  const divNames = ev.catsForComp.map(ct => ct.name).slice(0, 2).join(', ') + (ev.catsForComp.length > 2 ? ` +${ev.catsForComp.length - 2}` : '');
                  const timeVenue = [c.schedule_time, c.venue_spot, gLabel].filter(Boolean).join(' · ');
                  const isSelected = filter.competitionId === c.id;
                  return `
                    <button type="button" class="live-sched-item" data-live-pick-comp="${c.id}" style="border:1px solid ${isSelected ? 'var(--accent)' : 'var(--border-subtle)'}; background:${isSelected ? 'var(--accent-subtle, var(--bg-surface-subtle))' : 'var(--bg-surface-subtle)'};">
                      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; width:100%;">
                        <div style="font-weight:600; font-size:0.875rem; color:var(--text-primary); min-width:0;">
                          ${escapeHtml(c.name)}
                          ${c.name_bn && c.name_bn !== c.name ? `<div style="font-size:0.75rem; font-weight:500; color:var(--text-secondary);">${escapeHtml(c.name_bn)}</div>` : ''}
                        </div>
                        <span class="badge ${ev.badgeClass}" style="flex-shrink:0;">${ev.label}</span>
                      </div>
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; width:100%; font-size:0.75rem;">
                        <span style="color:var(--text-secondary);">${escapeHtml(timeVenue)}</span>
                        <span style="font-weight:600; color:${ev.state === 'published' ? 'var(--success-text, var(--success))' : 'var(--text-muted)'};">
                          ${ev.compResCount > 0 ? `${ev.compResCount} published` : (ev.heatsCount > 0 ? `${ev.heatsCount} heat(s) ready` : 'Yet to start')}
                        </span>
                      </div>
                      ${divNames ? `<div style="font-size:0.72rem; color:var(--text-muted);">${escapeHtml(divNames)}${isSelected ? ' · Filtering results' : ''}</div>` : ''}
                    </button>
                  `;
                }).join('')}
              </div>
            `}
          </div>
        ` : ''}
      </div>

      <div class="card" style="margin-bottom:16px;">
        <div class="card-body" style="padding:12px 14px;">
          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">Competition</label>
              <select id="live-sel-comp" class="form-select">
                <option value="all">All Competitions (${comps.length})</option>
                ${eventStatuses.map(ev => `<option value="${ev.comp.id}" ${filter.competitionId === ev.comp.id ? 'selected' : ''}>${escapeHtml(ev.comp.name)} (${ev.label})</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Category</label>
              <select id="live-sel-cat" class="form-select">
                <option value="all">All Categories</option>
                ${compCats.map(ct => `<option value="${ct.id}" ${filter.categoryId === ct.id ? 'selected' : ''}>${escapeHtml(ct.name)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Search Athlete / Bib #</label>
              <div class="input-icon-wrap">
                ${icon('search')}
                <input type="text" id="live-search" class="form-control" placeholder="Search name or Bib..." value="${escapeHtml(filter.search)}">
              </div>
            </div>
          </div>
        </div>
      </div>

      ${winners.length ? `
        <div class="podium-grid">
          ${winners.map(w => {
            const tier = w.rank === 1 ? 'gold' : w.rank === 2 ? 'silver' : 'bronze';
            const rankClass = w.rank === 1 ? 'rank-1' : w.rank === 2 ? 'rank-2' : 'rank-3';
            return `
              <div class="podium-card ${tier}">
                <span class="rank-medal ${rankClass}" style="width:36px; height:36px; font-size:0.9375rem;">#${w.rank}</span>
                <div style="min-width:0; flex:1;">
                  <div style="font-weight:600; font-size:0.9375rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(w.participant_name || '—')}</div>
                  <div style="font-size:0.75rem; color:var(--text-secondary);">${escapeHtml(w.competition_name || '')} · ${escapeHtml(w.category_name || '')}</div>
                  <div style="margin-top:4px; display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                    <span class="mono" style="font-size:0.8125rem; font-weight:600;">${escapeHtml(w.raw_value || 'Ranked')}</span>
                    <span class="mono" style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(w.bib_number || '')}</span>
                    ${w.prize_photo_url ? `<button type="button" class="btn btn-sm btn-secondary" data-live-photo="${w.result_id}" style="padding:2px 8px; min-height:24px; font-size:0.72rem;" title="View Prize Photo" aria-label="View Prize Photo">${icon('image')} Photo</button>` : ''}
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}

      <div class="card" id="live-results-card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Published Official Standings</h3>
            <p class="card-subtitle">Verified live outcomes (${filter.pageSize} per page)</p>
          </div>
          <span class="badge badge-success"><span class="badge-dot"></span>${totalResults} Published</span>
        </div>

        ${totalResults === 0 ? emptyState({
          iconName: 'award',
          title: 'No published results match',
          desc: 'Results appear here once controllers finalize and publish each heat.'
        }) : `
          <div class="table-wrap desktop-table-only">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Bib #</th>
                  <th>Participant</th>
                  <th>Competition</th>
                  <th>Category</th>
                  <th>Phase / Heat</th>
                  <th>Result</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${paged.map(r => {
                  const rankClass = r.rank === 1 ? 'rank-1' : r.rank === 2 ? 'rank-2' : r.rank === 3 ? 'rank-3' : 'rank-other';
                  return `
                    <tr>
                      <td>
                        ${r.rank ? `
                          <div style="display:flex; align-items:center; gap:6px;">
                            <span class="rank-medal ${rankClass}">#${r.rank}</span>
                            ${r.is_tied ? `<span class="badge badge-warning">Tie</span>` : ''}
                            ${r.rank <= 3 && r.prize_photo_url ? `<button type="button" class="btn btn-sm btn-secondary" data-live-photo="${r.result_id}" style="padding:2px 7px; min-height:24px;" title="View Prize Photo" aria-label="View Prize Photo">${icon('image')}</button>` : ''}
                          </div>
                        ` : '—'}
                      </td>
                      <td class="mono" style="font-size:0.8125rem;">${escapeHtml(r.bib_number || '—')}</td>
                      <td class="cell-primary">${escapeHtml(r.participant_name || '—')}</td>
                      <td>${escapeHtml(r.competition_name || '—')}</td>
                      <td>${escapeHtml(r.category_name || '—')}</td>
                      <td style="font-size:0.8125rem; color:var(--text-secondary);">${escapeHtml(r.phase_name || '')} · ${escapeHtml(r.heat_name || '')}</td>
                      <td class="mono" style="font-weight:600;">${escapeHtml(r.raw_value || '—')}</td>
                      <td>${statusBadge(r.status === 'completed' ? 'published' : r.status)}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>

          <div class="mobile-cards-list">
            ${paged.map(r => {
              const rankClass = r.rank === 1 ? 'rank-1' : r.rank === 2 ? 'rank-2' : r.rank === 3 ? 'rank-3' : 'rank-other';
              return `
                <div class="mobile-item-card">
                  <div class="mobile-item-top">
                    <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                      ${r.rank ? `<span class="rank-medal ${rankClass}">#${r.rank}${r.is_tied ? 'T' : ''}</span>` : statusBadge(r.status)}
                      <div style="min-width:0;">
                        <div class="cell-primary">${escapeHtml(r.participant_name || '—')}</div>
                        <div class="cell-sub mono">${escapeHtml(r.bib_number || '')} · ${escapeHtml(r.competition_name || '')}</div>
                      </div>
                    </div>
                    <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                      ${r.rank && r.rank <= 3 && r.prize_photo_url ? `<button type="button" class="btn btn-sm btn-secondary" data-live-photo="${r.result_id}" style="padding:2px 7px; min-height:24px;" title="View Prize Photo" aria-label="View Prize Photo">${icon('image')}</button>` : ''}
                      <strong class="mono" style="font-size:1rem;">${escapeHtml(r.raw_value || (r.status || '').toUpperCase())}</strong>
                    </div>
                  </div>
                  <div class="cell-sub">${escapeHtml(r.category_name || '')} · ${escapeHtml(r.heat_name || '')}</div>
                </div>
              `;
            }).join('')}
          </div>

          ${totalResults > filter.pageSize ? paginationHtml({ total: totalResults, page: filter.page, pageSize: filter.pageSize }) : ''}
        `}
      </div>
    `;

    if (donationBuild && donationBuild.ok && window.UtsavQR) {
      const donCan = root.querySelector('#live-donation-qr');
      if (donCan) window.UtsavQR.renderToCanvas(donCan, donationBuild.uri, { size: 164 });
    }

    root.querySelector('#live-donation-qr-box')?.addEventListener('click', openDonationModal);
    root.querySelector('#live-don-zoom-btn')?.addEventListener('click', openDonationModal);

    root.querySelectorAll('[data-live-photo]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rid = btn.dataset.livePhoto;
        const row = published.find(x => x.result_id === rid);
        if (!row || !row.prize_photo_url) return;
        openModal({
          title: `#${row.rank} Winner — ${row.participant_name || ''}`,
          bodyHtml: `
            <div style="text-align:center;">
              <img src="${escapeHtml(row.prize_photo_url)}" alt="${escapeHtml(row.participant_name || 'Winner')}" style="max-width:100%; max-height:65vh; border-radius:var(--radius-md); object-fit:contain;">
              <div style="margin-top:12px; font-weight:600;">${escapeHtml(row.competition_name || '')} · ${escapeHtml(row.category_name || '')}</div>
              <div class="mono" style="font-size:0.8125rem; color:var(--text-secondary); margin-top:4px;">Rank #${row.rank} · ${escapeHtml(row.raw_value || '')} · ${escapeHtml(row.bib_number || '')}</div>
            </div>
          `,
          footerHtml: `<button type="button" class="btn btn-secondary" id="live-photo-close">Close</button>`
        });
        document.getElementById('live-photo-close')?.addEventListener('click', closeModal);
      });
    });

    root.querySelectorAll('[data-live-don-amt]').forEach(btn => {
      btn.addEventListener('click', () => {
        donationAmount = Number(btn.dataset.liveDonAmt || 0);
        render();
      });
    });

    root.querySelector('#live-sched-toggle')?.addEventListener('click', () => {
      filter.scheduleOpen = !filter.scheduleOpen;
      render();
    });

    root.querySelectorAll('[data-live-sched-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        filter.schedule = btn.dataset.liveSchedFilter;
        filter.scheduleOpen = true;
        render();
      });
    });

    root.querySelectorAll('[data-live-pick-comp]').forEach(btn => {
      btn.addEventListener('click', () => {
        const picked = btn.dataset.livePickComp;
        filter.competitionId = filter.competitionId === picked ? 'all' : picked;
        filter.categoryId = 'all';
        filter.page = 1;
        render();
        root.querySelector('#live-results-card')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      });
    });

    root.querySelector('#live-sel-comp').addEventListener('change', (e) => { filter.competitionId = e.target.value; filter.categoryId = 'all'; filter.page = 1; render(); });
    root.querySelector('#live-sel-cat').addEventListener('change', (e) => { filter.categoryId = e.target.value; filter.page = 1; render(); });
    root.querySelector('#live-search').addEventListener('input', (e) => {
      filter.search = e.target.value;
      filter.page = 1;
      render();
      const inp = root.querySelector('#live-search');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });

    root.querySelectorAll('.page-btn[data-page]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = Number(btn.dataset.page);
        if (p >= 1 && p <= totalPages) {
          filter.page = p;
          render();
          root.querySelector('#live-results-card')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
        }
      });
    });
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => {
  window.UtsavPublicLive.init();
});
