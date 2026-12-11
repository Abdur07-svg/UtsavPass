window.UtsavPublicLive = (function () {
  const { escapeHtml, formatDate, formatDateTime, buildUpiPaymentUri } = window.UtsavHelpers;
  const { icon, statusBadge, openModal, closeModal, toast, emptyState, paginationHtml } = window.UtsavUI;

  let bundle = null;
  let slug = '';
  let secret = '';
  let filter = { activeTab: 'results', competitionId: 'all', categoryId: 'all', search: '', schedule: 'all', page: 1, pageSize: 15 };
  let donationAmount = 0;

  function setTab(tab) {
    filter.activeTab = tab === 'schedule' ? 'schedule' : (tab === 'donate' ? 'donate' : 'results');
    render();
  }

  async function init() {
    window.UtsavStore.setTheme(window.UtsavStore.getTheme());

    const params = new URLSearchParams(window.location.search);
    slug = (params.get('festival') || params.get('slug') || params.get('token') || '').trim();
    secret = (params.get('secret') || '').trim();

    document.getElementById('live-refresh-btn')?.addEventListener('click', async () => {
      await loadAndRender();
      toast('Results Refreshed', 'Live standings updated.', 'success', 2000);
    });

    document.getElementById('live-header-donate-btn')?.addEventListener('click', () => {
      setTab('donate');
      window.scrollTo?.({ top: 0, behavior: 'smooth' });
    });

    await loadAndRender();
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
          !(r.bib_number || '').toLowerCase().includes(q) &&
          !(r.competition_name || '').toLowerCase().includes(q)
        ) return false;
      }
      return true;
    }).sort((a, b) => {
      if (filter.competitionId === 'all') {
        const ca = String(a.competition_name || '');
        const cb = String(b.competition_name || '');
        if (ca !== cb) return ca.localeCompare(cb);
      }
      const dA = String(a.category_name || '');
      const dB = String(b.category_name || '');
      if (dA !== dB) return dA.localeCompare(dB);
      return (a.rank || 999) - (b.rank || 999);
    });

    const totalResults = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalResults / filter.pageSize));
    if (filter.page > totalPages) filter.page = totalPages;
    if (filter.page < 1) filter.page = 1;
    const paged = filtered.slice((filter.page - 1) * filter.pageSize, filter.page * filter.pageSize);

    const activeCompObj = filter.competitionId !== 'all' ? comps.find(c => c.id === filter.competitionId) : null;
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
        label = 'Results Out';
        badgeClass = 'badge-success';
      } else if (compResCount > 0) {
        state = 'ongoing';
        label = 'Playing Now';
        badgeClass = 'badge-warning';
      } else if (heatsCount > 0) {
        state = 'ready';
        label = 'Ready Soon';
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

    const hasDonation = Boolean(donationBuild && donationBuild.ok);
    if (!hasDonation && filter.activeTab === 'donate') {
      filter.activeTab = 'results';
    }

    root.innerHTML = `
      <nav class="live-underline-tabs ${hasDonation ? 'has-3-tabs' : ''}" id="live-tabs-bar" aria-label="Public View Switcher">
        <button type="button" class="live-underline-tab ${filter.activeTab === 'results' ? 'active' : ''}" data-live-tab="results">
          ${icon('award')} <span>Results (${totalResults})</span>
        </button>
        <button type="button" class="live-underline-tab ${filter.activeTab === 'schedule' ? 'active' : ''}" data-live-tab="schedule">
          <span>Games (${remainingEvents} Left)</span>
        </button>
        ${hasDonation ? `
          <button type="button" class="live-underline-tab ${filter.activeTab === 'donate' ? 'active' : ''}" data-live-tab="donate">
            ${icon('heart')} <span>Donate</span>
          </button>
        ` : ''}
      </nav>

      ${filter.activeTab === 'donate' && hasDonation ? `
        <section class="live-donation-section" id="live-donation-card">
          <div class="live-donation-body">
            <div style="font-weight:700; font-size:1.0625rem; display:inline-flex; align-items:center; gap:6px; color:var(--accent-text);">
              ${icon('heart')} <span>${escapeHtml(fest.donation_title || 'Festival Donation Fund')}</span>
            </div>
            <p style="font-size:0.84rem; color:var(--text-secondary); margin:0; line-height:1.45; max-width:360px;">
              Scan QR or tap Donate to contribute any amount towards club &amp; prize fund.
            </p>
            <div class="live-donation-qr-wrap" id="live-donation-qr-box" title="Tap to enlarge Donation QR">
              <canvas id="live-donation-qr"></canvas>
            </div>
            <div class="live-donation-main">
              <div style="font-weight:600; font-size:0.9rem;">${escapeHtml(donationBuild.payeeName)}</div>
              <div style="font-size:0.78rem; color:var(--text-muted);" class="mono">${escapeHtml(donationBuild.upiId)}</div>
              <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:6px; margin-top:4px;">
                ${[0, 50, 100, 200, 500].map(amt => `
                  <button type="button" class="filter-chip ${donationAmount === amt ? 'active' : ''}" data-live-don-amt="${amt}">
                    ${amt === 0 ? 'Any Amount' : `₹${amt}`}
                  </button>
                `).join('')}
              </div>
              <div class="live-donation-actions">
                <a href="${escapeHtml(donationBuild.uri)}" class="btn btn-primary" style="border-radius:999px; padding:0 22px;">Donate via UPI${donationAmount > 0 ? ` (₹${donationAmount})` : ''}</a>
              </div>
            </div>
          </div>
        </section>
      ` : filter.activeTab === 'schedule' ? `
        <section id="live-schedule-card">
          <div style="padding:12px 16px; display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; border-bottom:1px solid var(--border-subtle);">
            <div>
              <div style="font-weight:700; font-size:0.9375rem;">Event Schedule & Remaining Games</div>
              <div style="font-size:0.75rem; color:var(--text-muted);">${remainingEvents} remaining · ${publishedEvents} finished</div>
            </div>
            <div class="chips-scroller">
              <button type="button" class="filter-chip ${filter.schedule === 'all' ? 'active' : ''}" data-live-sched-filter="all">All (${totalEvents})</button>
              <button type="button" class="filter-chip ${filter.schedule === 'remaining' ? 'active' : ''}" data-live-sched-filter="remaining">Remaining (${remainingEvents})</button>
              <button type="button" class="filter-chip ${filter.schedule === 'published' ? 'active' : ''}" data-live-sched-filter="published">Published (${publishedEvents})</button>
            </div>
          </div>

          ${visibleSchedule.length === 0 ? `
            <div style="text-align:center; padding:32px 16px; color:var(--text-secondary); font-size:0.875rem;">
              No games match this filter right now.
            </div>
          ` : `
            <div class="live-sched-list">
              ${visibleSchedule.map(ev => {
                const c = ev.comp;
                const gLabel = c.gender_rule === 'male' ? 'Boys / Men' : c.gender_rule === 'female' ? 'Girls / Women' : 'All Genders';
                const timeVenue = [c.schedule_time, c.venue_spot, gLabel].filter(Boolean).join(' · ');
                return `
                  <button type="button" class="live-sched-row" data-live-pick-comp="${c.id}">
                    <div style="min-width:0; flex:1;">
                      <div style="font-weight:600; font-size:0.9375rem; color:var(--text-primary);">
                        ${escapeHtml(c.name)}
                        ${c.is_team_event ? `<span class="badge badge-info" style="font-size:0.68rem; margin-left:4px;">Team</span>` : ''}
                        ${c.name_bn && c.name_bn !== c.name ? `<span style="font-size:0.78rem; font-weight:500; color:var(--text-secondary);"> · ${escapeHtml(c.name_bn)}</span>` : ''}
                      </div>
                      <div style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(timeVenue)}</div>
                    </div>
                    <div style="display:flex; flex-direction:column; align-items:flex-end; gap:4px; flex-shrink:0;">
                      <span class="badge ${ev.badgeClass}">${ev.label}</span>
                      <span style="font-size:0.72rem; font-weight:600; color:${ev.state === 'published' ? 'var(--accent-text)' : 'var(--text-muted)'};">
                        ${ev.compResCount > 0 ? 'See Winners →' : (ev.heatsCount > 0 ? `${ev.heatsCount} heat(s)` : 'Scheduled')}
                      </span>
                    </div>
                  </button>
                `;
              }).join('')}
            </div>
          `}
        </section>
      ` : `
        <div class="live-filter-strip">
          <div class="chips-scroller">
            <button type="button" class="filter-chip ${filter.competitionId === 'all' ? 'active' : ''}" data-live-comp-chip="all">All Games</button>
            ${eventStatuses.filter(ev => ev.compResCount > 0 || filter.competitionId === ev.comp.id).map(ev => `
              <button type="button" class="filter-chip ${filter.competitionId === ev.comp.id ? 'active' : ''}" data-live-comp-chip="${ev.comp.id}">
                ${escapeHtml(ev.comp.name)} (${ev.compResCount})
              </button>
            `).join('')}
          </div>

          ${compCats.length > 1 && filter.competitionId !== 'all' ? `
            <div class="chips-scroller">
              <button type="button" class="filter-chip ${filter.categoryId === 'all' ? 'active' : ''}" data-live-cat-chip="all">All Divisions</button>
              ${compCats.map(ct => `
                <button type="button" class="filter-chip ${filter.categoryId === ct.id ? 'active' : ''}" data-live-cat-chip="${ct.id}">
                  ${escapeHtml(ct.name)}
                </button>
              `).join('')}
            </div>
          ` : ''}

          <div class="input-icon-wrap live-search-pill">
            ${icon('search')}
            <input type="text" id="live-search" class="form-control" placeholder="Search player name or Bib..." value="${escapeHtml(filter.search)}">
          </div>
        </div>

        <section id="live-results-card">
          ${totalResults === 0 ? emptyState({
            iconName: 'award',
            title: 'No results published yet',
            desc: 'Check Games tab or refresh once results are published.'
          }) : `
            <div>
              ${(() => {
                let lastGroupKey = '';
                return paged.map(r => {
                  const groupKey = `${r.competition_id || ''}::${r.category_id || ''}`;
                  const showGroupHeader = groupKey !== lastGroupKey;
                  lastGroupKey = groupKey;
                  const rankClass = r.rank === 1 ? 'rank-1' : r.rank === 2 ? 'rank-2' : r.rank === 3 ? 'rank-3' : 'rank-other';
                  const hasPhoto = Boolean(r.rank && r.rank <= 3 && r.prize_photo_url);
                  const members = Array.isArray(r.team_members) ? r.team_members : [];
                  return `
                    ${showGroupHeader ? `
                      <div class="live-group-header">
                        <div class="live-group-title">
                          ${icon('award')}
                          <span>${escapeHtml(r.competition_name || 'Game')}</span>
                          ${r.is_team_event ? `<span class="badge badge-info" style="font-size:0.68rem;">Team</span>` : ''}
                          ${r.category_name ? `<span class="live-group-div">${escapeHtml(r.category_name)}</span>` : ''}
                        </div>
                        ${!activeCompObj ? `<button type="button" style="font-size:0.74rem; color:var(--accent-text); font-weight:700; flex-shrink:0;" data-live-comp-chip="${r.competition_id}">View All →</button>` : ''}
                      </div>
                    ` : ''}
                    <div class="live-leaderboard-row">
                      <div class="live-leaderboard-left">
                        ${r.rank ? `<span class="rank-medal ${rankClass}" style="min-width:34px; height:34px; font-size:0.82rem;">#${r.rank}${r.is_tied ? 'T' : ''}</span>` : statusBadge(r.status)}
                        <div style="min-width:0; flex:1;">
                          <div class="cell-primary" style="font-size:0.9375rem; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(r.participant_name || '—')}${members.length > 0 ? ` <span class="badge badge-info" style="font-size:0.65rem; padding:1px 6px; margin-left:4px;">Team · ${members.length}</span>` : ''}</div>
                          <div class="cell-sub" style="display:flex; align-items:center; flex-wrap:wrap; gap:4px; margin-top:2px;">
                            ${!activeCompObj ? `<span class="live-game-tag">${escapeHtml(r.competition_name || 'Game')}</span>` : ''}
                            <span>${r.category_name ? `${escapeHtml(r.category_name)} · ` : ''}<span class="mono">${escapeHtml(r.bib_number || '')}</span></span>
                          </div>
                          ${members.length > 0 ? `<div class="cell-sub" style="margin-top:2px; font-size:0.75rem; color:var(--text-secondary);">Members: ${escapeHtml(members.join(', '))}</div>` : ''}
                        </div>
                      </div>
                      <div class="live-leaderboard-right">
                        <span class="live-score-text">${escapeHtml(r.raw_value || (r.status || '').toUpperCase() || '—')}</span>
                        ${hasPhoto ? `
                          <button type="button" class="live-photo-thumb-btn" data-live-photo="${r.result_id}" title="Tap to view prize photo" aria-label="View Prize Photo">
                            <img src="${escapeHtml(r.prize_photo_url)}" alt="${escapeHtml(r.participant_name || 'Prize Photo')}">
                            <span class="live-photo-badge">${icon('image')} Photo</span>
                          </button>
                        ` : ''}
                      </div>
                    </div>
                  `;
                }).join('');
              })()}
            </div>

            ${totalResults > filter.pageSize ? paginationHtml({ total: totalResults, page: filter.page, pageSize: filter.pageSize }) : ''}
          `}
        </section>
      `}
    `;

    if (hasDonation && filter.activeTab === 'donate' && window.UtsavQR) {
      const donCan = root.querySelector('#live-donation-qr');
      if (donCan) window.UtsavQR.renderToCanvas(donCan, donationBuild.uri, { size: 196 });
    }

    root.querySelector('#live-donation-qr-box')?.addEventListener('click', openDonationModal);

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

    root.querySelectorAll('[data-live-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        setTab(btn.dataset.liveTab);
      });
    });

    root.querySelectorAll('[data-live-sched-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        filter.schedule = btn.dataset.liveSchedFilter;
        render();
      });
    });

    root.querySelectorAll('[data-live-pick-comp]').forEach(btn => {
      btn.addEventListener('click', () => {
        const picked = btn.dataset.livePickComp;
        filter.competitionId = picked;
        filter.categoryId = 'all';
        filter.page = 1;
        filter.activeTab = 'results';
        render();
        root.querySelector('#live-results-card')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      });
    });

    root.querySelectorAll('[data-live-comp-chip]').forEach(btn => {
      btn.addEventListener('click', () => {
        filter.competitionId = btn.dataset.liveCompChip;
        filter.categoryId = 'all';
        filter.page = 1;
        render();
      });
    });

    root.querySelectorAll('[data-live-cat-chip]').forEach(btn => {
      btn.addEventListener('click', () => {
        filter.categoryId = btn.dataset.liveCatChip;
        filter.page = 1;
        render();
      });
    });

    root.querySelector('#live-search')?.addEventListener('input', (e) => {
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

  return { init, setTab };
})();

document.addEventListener('DOMContentLoaded', () => {
  window.UtsavPublicLive.init();
});
