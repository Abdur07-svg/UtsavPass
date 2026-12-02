/**
 * Screen A: Controller Dashboard Overview
 * Desktop: 6 KPIs + Charts + Recent Regs + Payment Summary + Schedule
 * Mobile (<=767px): Compact Header + 2x2 Essential KPIs + 2x2 Quick Actions + Tabbed Operational Feed
 */
window.UtsavPages = window.UtsavPages || {};

window.UtsavPages.dashboard = (function () {
  const { escapeHtml, formatCurrency, formatDate } = window.UtsavHelpers;
  const { icon, statusBadge } = window.UtsavUI;

  let mobileTab = 'recent';

  function render(container) {
    const fest = window.UtsavStore.getActiveFestival();
    const comps = window.UtsavStore.getCompetitions(fest.id);
    const cats = window.UtsavStore.getCategories(fest.id);
    const parts = window.UtsavStore.getParticipants(fest.id);
    const regs = window.UtsavStore.getRegistrations(fest.id);
    const heats = window.UtsavStore.getHeats(fest.id);
    const results = window.UtsavStore.getResults(fest.id);
    const payments = window.UtsavStore.getPayments(fest.id);
    const state = window.UtsavStore.getState();

    const activeCompsCount = comps.filter(c => c.status === 'active').length;
    const paidPayments = payments.filter(p => p.status === 'paid');
    const pendingPayments = payments.filter(p => p.status === 'pending');
    const pendingPayAmt = pendingPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
    const paidAmt = paidPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
    const cashAmt = paidPayments.filter(p => p.method === 'cash').reduce((s, p) => s + Number(p.amount || 0), 0);
    const upiAmt = paidPayments.filter(p => p.method === 'upi' || p.method === 'upi_qr').reduce((s, p) => s + Number(p.amount || 0), 0);
    const bankAmt = paidPayments.filter(p => p.method === 'bank_transfer').reduce((s, p) => s + Number(p.amount || 0), 0);
    const otherAmt = paidPayments.filter(p => p.method === 'other').reduce((s, p) => s + Number(p.amount || 0), 0);
    const completedHeatsCount = heats.filter(h => h.status === 'verified' || h.status === 'completed').length;
    const publishedResultsCount = results.filter(r => r.workflowState === 'published').length;

    const participationStats = comps.map(c => ({
      name: c.name,
      count: regs.filter(r => r.competitionId === c.id).length,
      capacity: c.capacity
    })).sort((a, b) => b.count - a.count);

    const recentRegs = [...regs]
      .sort((a, b) => new Date(b.registeredAt) - new Date(a.registeredAt))
      .slice(0, 6);

    const upcomingEvents = comps.filter(c => c.status === 'active' || c.status === 'upcoming').slice(0, 4);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">${escapeHtml(fest.shortName)}</h1>
          <p class="page-subtitle">${escapeHtml(fest.venue)} · Ref: ${formatDate(fest.referenceDate)}</p>
        </div>
        <div class="page-actions desktop-only-block">
          <a href="operator.html" target="_blank" class="btn btn-secondary">${icon('external-link')} Operator Desk</a>
          <a href="live.html?festival=${encodeURIComponent(fest.publicSlug)}" target="_blank" class="btn btn-secondary">${icon('radio')} Live Portal</a>
          <button type="button" class="btn btn-primary" data-navigate="registrations">${icon('plus')} New Registration</button>
        </div>
      </div>

      <!-- Desktop 6-KPI Grid -->
      <div class="kpi-grid desktop-only-block" style="display:grid;">
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Total Participants</span><span class="kpi-icon indigo">${icon('users')}</span></div>
          <div class="kpi-value">${parts.length}</div>
          <div class="kpi-meta">${parts.filter(p => p.gender === 'male').length}M · ${parts.filter(p => p.gender === 'female').length}F</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Total Registrations</span><span class="kpi-icon info">${icon('clipboard-list')}</span></div>
          <div class="kpi-value">${regs.length}</div>
          <div class="kpi-meta">${cats.length} categories</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Active Events</span><span class="kpi-icon emerald">${icon('trophy')}</span></div>
          <div class="kpi-value">${activeCompsCount}</div>
          <div class="kpi-meta">${comps.length} total</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Pending Payments</span><span class="kpi-icon amber">${icon('credit-card')}</span></div>
          <div class="kpi-value">${pendingPayments.length}</div>
          <div class="kpi-meta">${formatCurrency(pendingPayAmt)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Completed Heats</span><span class="kpi-icon indigo">${icon('layers')}</span></div>
          <div class="kpi-value">${completedHeatsCount}</div>
          <div class="kpi-meta">of ${heats.length} heats</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Published Results</span><span class="kpi-icon emerald">${icon('award')}</span></div>
          <div class="kpi-value">${publishedResultsCount}</div>
          <div class="kpi-meta">${results.filter(r => r.workflowState === 'draft').length} draft</div>
        </div>
      </div>

      <!-- Mobile 2x2 Essential KPI Grid -->
      <div class="mobile-only-block">
        <div class="kpi-grid" style="margin-bottom:14px;">
          <div class="kpi-card">
            <div class="kpi-top"><span class="kpi-label">Registrations</span><span class="kpi-icon info">${icon('clipboard-list')}</span></div>
            <div class="kpi-value">${regs.length}</div>
            <div class="kpi-meta">${parts.length} athletes</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-top"><span class="kpi-label">Active Events</span><span class="kpi-icon emerald">${icon('trophy')}</span></div>
            <div class="kpi-value">${activeCompsCount}</div>
            <div class="kpi-meta">${completedHeatsCount} heats done</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-top"><span class="kpi-label">Pending Pay</span><span class="kpi-icon amber">${icon('credit-card')}</span></div>
            <div class="kpi-value">${pendingPayments.length}</div>
            <div class="kpi-meta">${formatCurrency(pendingPayAmt)}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-top"><span class="kpi-label">Live Results</span><span class="kpi-icon indigo">${icon('award')}</span></div>
            <div class="kpi-value">${publishedResultsCount}</div>
            <div class="kpi-meta">${results.filter(r => r.workflowState === 'draft').length} draft</div>
          </div>
        </div>
      </div>

      <!-- Quick Actions -->
      <div class="quick-actions-grid">
        <button type="button" class="quick-action-card" data-navigate="registrations">
          <span class="quick-action-icon">${icon('user-plus')}</span>
          <div>
            <div class="quick-action-title">Registrations</div>
            <div class="quick-action-desc">Enroll or export CSV</div>
          </div>
        </button>
        <button type="button" class="quick-action-card" data-navigate="results">
          <span class="quick-action-icon">${icon('award')}</span>
          <div>
            <div class="quick-action-title">Enter Results</div>
            <div class="quick-action-desc">Rank & publish live</div>
          </div>
        </button>
        <button type="button" class="quick-action-card" data-navigate="heats">
          <span class="quick-action-icon">${icon('layers')}</span>
          <div>
            <div class="quick-action-title">Heats</div>
            <div class="quick-action-desc">Balance phase lanes</div>
          </div>
        </button>
        <button type="button" class="quick-action-card" data-navigate="payments">
          <span class="quick-action-icon">${icon('credit-card')}</span>
          <div>
            <div class="quick-action-title">Payments</div>
            <div class="quick-action-desc">${pendingPayments.length} pending</div>
          </div>
        </button>
      </div>

      <!-- Desktop Full Charts + Bottom Grid -->
      <div class="desktop-only-block">
        <div class="grid-dashboard-main">
          <div class="card">
            <div class="card-header">
              <div><h3 class="card-title">Registration Activity</h3><p class="card-subtitle">Daily entries across festival window</p></div>
              <span class="badge badge-accent">${escapeHtml(fest.code)}</span>
            </div>
            <div class="card-body"><div id="dash-activity-chart" class="chart-container"></div></div>
          </div>
          <div class="card">
            <div class="card-header">
              <div><h3 class="card-title">Competition Participation</h3><p class="card-subtitle">Enrolled entries vs capacity</p></div>
              <button type="button" class="btn btn-sm btn-ghost" data-navigate="competitions">View all</button>
            </div>
            <div class="card-body"><div id="dash-participation-chart"></div></div>
          </div>
        </div>

        <div class="grid-dashboard-main" style="margin-bottom:0;">
          <div class="card">
            <div class="card-header">
              <div><h3 class="card-title">Recent Registrations</h3><p class="card-subtitle">Latest participant enrollments</p></div>
              <button type="button" class="btn btn-sm btn-secondary" data-navigate="registrations">Directory</button>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Reg #</th><th>Participant</th><th>Competition</th><th>Payment</th></tr></thead>
                <tbody>
                  ${recentRegs.map(r => {
                    const p = parts.find(x => x.id === r.participantId);
                    const c = comps.find(x => x.id === r.competitionId);
                    const cat = cats.find(x => x.id === r.categoryId);
                    return `
                      <tr>
                        <td class="mono" style="font-size:0.8125rem;">${escapeHtml(r.regNumber)}</td>
                        <td><div class="cell-primary">${escapeHtml(p?.name || '—')}</div><div class="cell-sub">${escapeHtml(cat?.name || '')}</div></td>
                        <td>${escapeHtml(c?.name || '—')}</td>
                        <td>${statusBadge(r.paymentStatus)}</td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:var(--space-5);">
            <div class="card">
              <div class="card-header"><h3 class="card-title">Payment Overview</h3><button type="button" class="btn btn-sm btn-ghost" data-navigate="payments">Ledger</button></div>
              <div class="card-body detail-list">
                <div class="detail-row"><span class="detail-key">Total Collected (${paidPayments.length} Paid)</span><span class="detail-val" style="color:var(--success);">${formatCurrency(paidAmt)}</span></div>
                <div class="detail-row"><span class="detail-key">Cash / UPI</span><span class="detail-val">${formatCurrency(cashAmt)} / ${formatCurrency(upiAmt)}</span></div>
                <div class="detail-row"><span class="detail-key">Bank Transfer / Other</span><span class="detail-val">${formatCurrency(bankAmt)} / ${formatCurrency(otherAmt)}</span></div>
                <div class="detail-row"><span class="detail-key">Pending Collection (${pendingPayments.length})</span><span class="detail-val" style="color:var(--warning);">${formatCurrency(pendingPayAmt)}</span></div>
              </div>
            </div>
            <div class="card">
              <div class="card-header"><h3 class="card-title">Upcoming Schedule</h3></div>
              <div class="card-body timeline-list">
                ${upcomingEvents.map(ev => `
                  <div class="timeline-item">
                    <span class="timeline-time">${escapeHtml(ev.scheduleTime || 'TBA')}</span>
                    <div style="min-width:0; flex:1;">
                      <div style="font-size:0.875rem; font-weight:600;">${escapeHtml(ev.name)}</div>
                      <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(ev.venueSpot || fest.venue)}</div>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Mobile Tabbed Operational Feed (Low Scroll) -->
      <div class="mobile-only-block">
        <div class="tabs-bar">
          <button type="button" class="tab-btn ${mobileTab === 'recent' ? 'active' : ''}" data-mob-dash-tab="recent">Recent Regs</button>
          <button type="button" class="tab-btn ${mobileTab === 'schedule' ? 'active' : ''}" data-mob-dash-tab="schedule">Upcoming</button>
          <button type="button" class="tab-btn ${mobileTab === 'charts' ? 'active' : ''}" data-mob-dash-tab="charts">Activity Charts</button>
        </div>

        ${mobileTab === 'recent' ? `
          <div class="card">
            ${recentRegs.map(r => {
              const p = parts.find(x => x.id === r.participantId);
              const c = comps.find(x => x.id === r.competitionId);
              return `
                <div class="mobile-item-card">
                  <div class="mobile-item-top">
                    <div>
                      <div class="cell-primary">${escapeHtml(p?.name || '—')}</div>
                      <div class="cell-sub mono">${escapeHtml(r.regNumber)} · ${escapeHtml(c?.name || '')}</div>
                    </div>
                    ${statusBadge(r.paymentStatus)}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : mobileTab === 'schedule' ? `
          <div class="card">
            <div class="card-body timeline-list">
              ${upcomingEvents.map(ev => `
                <div class="timeline-item">
                  <span class="timeline-time">${escapeHtml(ev.scheduleTime || 'TBA')}</span>
                  <div>
                    <div style="font-size:0.875rem; font-weight:600;">${escapeHtml(ev.name)}</div>
                    <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(ev.venueSpot || fest.venue)}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : `
          <div class="card" style="margin-bottom:14px;">
            <div class="card-header"><h3 class="card-title">Registration Activity</h3></div>
            <div class="card-body"><div id="mob-activity-chart" class="chart-container"></div></div>
          </div>
          <div class="card">
            <div class="card-header"><h3 class="card-title">Participation</h3></div>
            <div class="card-body"><div id="mob-participation-chart"></div></div>
          </div>
        `}
      </div>
    `;

    const series = (state.activitySeries && state.activitySeries[fest.id]) || [];
    window.UtsavCharts.renderActivityBarChart(document.getElementById('dash-activity-chart'), series);
    window.UtsavCharts.renderParticipationBars(document.getElementById('dash-participation-chart'), participationStats);
    if (mobileTab === 'charts') {
      window.UtsavCharts.renderActivityBarChart(document.getElementById('mob-activity-chart'), series);
      window.UtsavCharts.renderParticipationBars(document.getElementById('mob-participation-chart'), participationStats);
    }

    container.querySelectorAll('[data-navigate]').forEach(el => {
      el.addEventListener('click', () => window.UtsavMain.navigate(el.dataset.navigate));
    });
    container.querySelectorAll('[data-mob-dash-tab]').forEach(btn => {
      btn.addEventListener('click', () => { mobileTab = btn.dataset.mobDashTab; render(container); });
    });
  }

  return { render };
})();
