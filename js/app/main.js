/**
 * UtsavPass Main Controller Shell Orchestrator
 * Enforces server-verified Main Controller authentication and festival_members.role authorization
 * BEFORE rendering any controller shell, sidebar, or dashboard data.
 */
window.UtsavMain = (function () {
  const { escapeHtml } = window.UtsavHelpers;
  const { icon, toast, openDrawer, closeDrawer } = window.UtsavUI;

  const ROUTES = {
    dashboard: { title: 'Dashboard', group: 'Overview' },
    competitions: { title: 'Competitions', group: 'Event Setup' },
    categories: { title: 'Categories', group: 'Event Setup' },
    registrations: { title: 'Registrations', group: 'Registration' },
    participants: { title: 'Participants', group: 'Registration' },
    operators: { title: 'Operators & QR', group: 'Registration' },
    heats: { title: 'Heats & Phases', group: 'Live Operations' },
    results: { title: 'Results', group: 'Live Operations' },
    payments: { title: 'Payments', group: 'Live Operations' },
    'live-results': { title: 'Live Results', group: 'Live Operations' },
    settings: { title: 'Settings', group: 'System' }
  };

  const PRIMARY_BOTTOM_ROUTES = ['dashboard', 'registrations', 'heats', 'results'];
  const MORE_MENU_ITEMS = [
    { route: 'competitions', label: 'Competitions', iconName: 'trophy' },
    { route: 'categories', label: 'Categories', iconName: 'folder-tree' },
    { route: 'participants', label: 'Participants', iconName: 'users' },
    { route: 'operators', label: 'Operators & QR', iconName: 'qr-code' },
    { route: 'payments', label: 'Payments', iconName: 'credit-card' },
    { route: 'live-results', label: 'Live Results', iconName: 'radio' },
    { route: 'settings', label: 'Settings', iconName: 'settings' }
  ];

  let currentRoute = 'dashboard';
  let shellEventsBound = false;
  let controllerAuthorized = false;
  let notifPollTimer = null;

  function stopNotifPolling() {
    if (notifPollTimer) {
      clearInterval(notifPollTimer);
      notifPollTimer = null;
    }
  }

  function startNotifPolling() {
    stopNotifPolling();
    if (window.UtsavStore.isDemoMode() || typeof window === 'undefined' || typeof document === 'undefined') return;
    notifPollTimer = setInterval(async () => {
      if (!controllerAuthorized || document.visibilityState === 'hidden') return;
      const syncRes = await window.UtsavStore.syncNotificationsFromSupabase();
      if (!syncRes || !syncRes.ok || !syncRes.newItems || syncRes.newItems.length === 0) return;
      refreshShellHeader();
      const first = syncRes.newItems[0];
      toast(
        syncRes.newItems.length > 1 ? `${syncRes.newItems.length} New Registrations` : first.title,
        first.desc,
        'info',
        5000
      );
      const modalOpen = Boolean(document.querySelector('.modal-backdrop.open') || document.querySelector('.drawer.open'));
      if (!modalOpen && ['dashboard', 'registrations', 'participants', 'payments'].includes(currentRoute)) {
        const pageContent = document.getElementById('page-content');
        if (pageContent && window.UtsavPages[currentRoute]) {
          window.UtsavPages[currentRoute].render(pageContent);
        }
      }
    }, 15000);
  }

  async function init() {
    window.UtsavStore.setTheme(window.UtsavStore.getTheme());

    const authGate = document.getElementById('auth-gate');
    const shell = document.getElementById('app-shell');

    // Never reveal controller UI before verifying role/session
    if (shell) shell.style.display = 'none';
    if (authGate) {
      authGate.style.display = 'flex';
      authGate.innerHTML = `<div class="card" style="max-width:420px; width:100%;"><div class="card-body" style="text-align:center; padding:32px;"><div style="font-weight:600;">Verifying Controller Session...</div></div></div>`;
    }

    const res = await window.UtsavStore.initControllerSession();
    if (!res.ok) {
      controllerAuthorized = false;
      renderAuthGate(res);
      return;
    }

    controllerAuthorized = true;
    if (authGate) {
      authGate.style.display = 'none';
      authGate.innerHTML = '';
    }
    if (shell) {
      shell.style.display = '';
      if (window.UtsavStore.isSidebarCollapsed()) {
        shell.classList.add('sidebar-collapsed');
      }
    }

    renderDemoBannerIfNeeded();
    refreshShellHeader();
    if (!shellEventsBound) {
      bindShellEvents();
      shellEventsBound = true;
    }

    const hash = window.location.hash.replace('#', '').trim();
    navigate(ROUTES[hash] ? hash : 'dashboard', false);
    startNotifPolling();
  }

  function renderDemoBannerIfNeeded() {
    const existing = document.getElementById('utsav-demo-mode-banner');
    if (existing) existing.remove();
    if (!window.UtsavStore.isDemoMode()) return;

    const mainWrapper = document.querySelector('.main-wrapper');
    if (!mainWrapper) return;
    const banner = document.createElement('div');
    banner.id = 'utsav-demo-mode-banner';
    banner.style.cssText = 'background:var(--warning-subtle); color:var(--warning-text); border-bottom:1px solid var(--warning-border); padding:8px 16px; font-size:0.8125rem; display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;';
    banner.innerHTML = `
      <span><strong>LOCAL DEMO MODE:</strong> Offline sample data active. Not connected to Supabase Production Auth/RLS.</span>
      <button type="button" id="btn-exit-demo-mode" class="btn btn-sm btn-secondary">Exit Demo Mode</button>
    `;
    mainWrapper.insertBefore(banner, mainWrapper.firstChild);
    banner.querySelector('#btn-exit-demo-mode')?.addEventListener('click', () => {
      window.UtsavStore.disableExplicitDemoMode();
      init();
    });
  }

  function renderAuthGate(res) {
    const authGate = document.getElementById('auth-gate');
    const shell = document.getElementById('app-shell');
    const pageContent = document.getElementById('page-content');
    if (shell) shell.style.display = 'none';
    if (pageContent) pageContent.innerHTML = '';
    if (!authGate) return;

    authGate.style.display = 'flex';
    const allowDemo = Boolean(window.UTSAVPASS_CONFIG?.ALLOW_EXPLICIT_DEMO_MODE);

    if (res.reason === 'unconfigured') {
      authGate.innerHTML = `
        <div class="card" style="max-width:480px; width:100%;">
          <div class="card-header">
            <div style="display:flex; align-items:center; gap:10px;">
              <img src="assets/icons/logo.svg" alt="UtsavPass" width="32" height="32" style="border-radius:8px;">
              <div>
                <h1 class="card-title">Supabase Configuration Required</h1>
                <p class="card-subtitle">Production Control Plane</p>
              </div>
            </div>
          </div>
          <div class="card-body" style="display:flex; flex-direction:column; gap:12px;">
            <p style="font-size:0.875rem; color:var(--text-secondary);">
              Set <code>SUPABASE_URL</code> and your publishable <code>SUPABASE_ANON_KEY</code> in <code>js/app/config.js</code> before authenticating festival controllers.
            </p>
            <div style="padding:10px 12px; background:var(--bg-surface-subtle); border:1px solid var(--border-subtle); border-radius:var(--radius-sm); font-size:0.8125rem;">
              Production mode never falls back silently to local demo data.
            </div>
            ${allowDemo ? `
              <button type="button" id="btn-launch-explicit-demo" class="btn btn-secondary" style="width:100%;">
                ${icon('sparkles')} Open Isolated Local Demo (Sample Data)
              </button>
            ` : ''}
          </div>
        </div>
      `;
      authGate.querySelector('#btn-launch-explicit-demo')?.addEventListener('click', () => {
        window.UtsavStore.enableExplicitDemoMode();
        init();
      });
      return;
    }

    if (res.reason === 'forbidden') {
      authGate.innerHTML = `
        <div class="card" style="max-width:460px; width:100%; border-top:4px solid var(--danger);">
          <div class="card-body" style="text-align:center; padding:32px 24px;">
            <div class="empty-state-icon" style="margin:0 auto 14px; background:var(--danger-subtle); color:var(--danger);">${icon('shield')}</div>
            <h1 style="font-size:1.25rem; font-weight:700; margin-bottom:8px;">Access Denied</h1>
            <p style="font-size:0.875rem; color:var(--text-secondary); margin-bottom:18px;">
              ${escapeHtml(res.error || 'Only active Main Controllers can access the Festival Control Plane. Registration Operators must open their assigned QR token link.')}
            </p>
            <button type="button" id="btn-gate-signout" class="btn btn-danger-outline" style="width:100%;">Sign Out</button>
          </div>
        </div>
      `;
      authGate.querySelector('#btn-gate-signout')?.addEventListener('click', async () => {
        await window.UtsavSupabase.signOut('controller');
        init();
      });
      return;
    }

    // Default: unauthenticated login form
    authGate.innerHTML = `
      <div class="card" style="max-width:420px; width:100%;">
        <div class="card-header">
          <div style="display:flex; align-items:center; gap:10px;">
            <img src="assets/icons/logo.svg" alt="UtsavPass" width="32" height="32" style="border-radius:8px;">
            <div>
              <h1 class="card-title">Main Controller Sign In</h1>
              <p class="card-subtitle">Authorized festival controllers only</p>
            </div>
          </div>
        </div>
        <form id="controller-login-form" class="card-body" style="display:flex; flex-direction:column; gap:14px;">
          ${res.reason === 'error' ? `<div style="padding:10px 12px; border-radius:var(--radius-sm); background:var(--danger-subtle); color:var(--danger); font-size:0.8125rem;">${escapeHtml(res.error)}</div>` : ''}
          <div id="controller-login-err" style="display:none; padding:10px 12px; border-radius:var(--radius-sm); background:var(--danger-subtle); color:var(--danger); font-size:0.8125rem;"></div>
          <div class="form-group">
            <label class="form-label">Controller Email</label>
            <input type="email" id="login-email" class="form-control" required autocomplete="email" placeholder="controller@festival.org">
          </div>
          <div class="form-group">
            <label class="form-label">Password</label>
            <input type="password" id="login-password" class="form-control" required autocomplete="current-password" placeholder="••••••••">
          </div>
          <button type="submit" id="login-submit-btn" class="btn btn-primary btn-lg" style="width:100%;">Sign In to Control Plane</button>
          ${allowDemo ? `
            <button type="button" id="btn-launch-explicit-demo" class="btn btn-secondary" style="width:100%;">
              Open Isolated Local Demo (Sample Data)
            </button>
          ` : ''}
        </form>
      </div>
    `;

    authGate.querySelector('#controller-login-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = authGate.querySelector('#login-email').value;
      const password = authGate.querySelector('#login-password').value;
      const btn = authGate.querySelector('#login-submit-btn');
      const errBox = authGate.querySelector('#controller-login-err');

      btn.disabled = true;
      btn.textContent = 'Signing in...';
      errBox.style.display = 'none';

      const loginRes = await window.UtsavSupabase.signInWithPassword(email, password, 'controller');
      if (!loginRes.ok) {
        btn.disabled = false;
        btn.textContent = 'Sign In to Control Plane';
        errBox.textContent = loginRes.error || 'Invalid credentials.';
        errBox.style.display = 'block';
        return;
      }
      await init();
    });

    authGate.querySelector('#btn-launch-explicit-demo')?.addEventListener('click', () => {
      window.UtsavStore.enableExplicitDemoMode();
      init();
    });
  }

  function refreshShellHeader() {
    if (!controllerAuthorized) return;
    const fest = window.UtsavStore.getActiveFestival();
    if (!fest) return;
    const festivals = window.UtsavStore.getFestivals();
    const state = window.UtsavStore.getState();

    const festOptions = festivals.map(f =>
      `<option value="${f.id}" ${f.id === fest.id ? 'selected' : ''}>${escapeHtml(f.shortName || f.name)}</option>`
    ).join('');

    const festSel = document.getElementById('sidebar-festival-selector');
    const mobileFestSel = document.getElementById('mobile-festival-selector');
    if (festSel) festSel.innerHTML = festOptions;
    if (mobileFestSel) mobileFestSel.innerHTML = festOptions;

    const regsCount = window.UtsavStore.getRegistrations(fest.id).length;
    const pendingPay = window.UtsavStore.getPayments(fest.id).filter(p => p.status === 'pending').length;
    const badgeRegs = document.getElementById('nav-badge-registrations');
    const badgePay = document.getElementById('nav-badge-payments');
    if (badgeRegs) badgeRegs.textContent = regsCount;
    if (badgePay) {
      badgePay.textContent = pendingPay;
      badgePay.style.display = pendingPay > 0 ? 'inline-block' : 'none';
    }

    const unread = (state.notifications || []).filter(n => n.unread).length;
    const notifDot = document.getElementById('topbar-notif-dot');
    if (notifDot) notifDot.style.display = unread > 0 ? 'block' : 'none';
    renderNotificationsMenu();

    const themeBtn = document.getElementById('topbar-theme-btn');
    if (themeBtn) {
      const isDark = window.UtsavStore.getTheme() === 'dark';
      themeBtn.innerHTML = icon(isDark ? 'sun' : 'moon');
      themeBtn.title = isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme';
    }

    const user = state.currentUser || { initials: 'MC', name: 'Main Controller', role: 'Main Controller' };
    const profAvatar = document.getElementById('topbar-profile-avatar');
    const profName = document.getElementById('topbar-profile-name');
    const profFull = document.getElementById('profile-menu-fullname');
    const profRole = document.getElementById('profile-menu-role');
    if (profAvatar) profAvatar.textContent = user.initials || 'MC';
    if (profName) profName.textContent = user.name || 'Main Controller';
    if (profFull) profFull.textContent = user.name || 'Main Controller';
    if (profRole) profRole.textContent = `${user.role || 'Main Controller'} · ${fest.shortName}`;
  }

  function renderNotificationsMenu() {
    const listEl = document.getElementById('notif-dropdown-list');
    if (!listEl) return;
    const notifs = window.UtsavStore.getState().notifications || [];
    listEl.innerHTML = notifs.length ? notifs.slice(0, 8).map(n => `
      <button type="button" class="dropdown-item" data-notif-target="${n.target}" style="flex-direction:column; align-items:flex-start; gap:2px; padding:10px;">
        <div style="display:flex; align-items:center; justify-content:space-between; width:100%;">
          <span style="font-weight:600; font-size:0.8125rem;">${escapeHtml(n.title)}</span>
          ${n.unread ? '<span style="width:6px; height:6px; border-radius:50%; background:var(--accent);"></span>' : ''}
        </div>
        <span style="font-size:0.75rem; color:var(--text-secondary); white-space:normal;">${escapeHtml(n.desc)}</span>
        <span style="font-size:0.6875rem; color:var(--text-muted);">${escapeHtml(n.time)}</span>
      </button>
    `).join('') : '<div style="padding:16px; text-align:center; font-size:0.8125rem; color:var(--text-muted);">No notifications</div>';

    listEl.querySelectorAll('[data-notif-target]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.getElementById('notif-dropdown')?.classList.remove('open');
        navigate(btn.dataset.notifTarget);
      });
    });
  }

  function navigate(route, updateHash = true) {
    if (!controllerAuthorized) return;
    if (!ROUTES[route]) route = 'dashboard';
    currentRoute = route;
    if (updateHash && typeof window !== 'undefined' && window.location) {
      window.location.hash = route;
    }

    document.querySelectorAll('.nav-link[data-route]').forEach(el => {
      el.classList.toggle('active', el.dataset.route === route);
    });

    const isMoreRoute = !PRIMARY_BOTTOM_ROUTES.includes(route);
    document.querySelectorAll('.bottom-nav-btn[data-route]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.route === route);
    });
    const moreBtn = document.getElementById('bottom-nav-more');
    if (moreBtn) moreBtn.classList.toggle('active', isMoreRoute);

    const meta = ROUTES[route];
    const bcGroup = document.getElementById('breadcrumb-group');
    const bcCurr = document.getElementById('breadcrumb-current');
    if (bcGroup) bcGroup.textContent = meta.group;
    if (bcCurr) bcCurr.textContent = meta.title;

    const container = document.getElementById('page-content');
    const pageMod = window.UtsavPages && window.UtsavPages[route];
    if (pageMod && typeof pageMod.render === 'function') {
      pageMod.render(container);
    } else if (container) {
      container.innerHTML = `<div class="card"><div class="card-body">Page "${escapeHtml(route)}" not found.</div></div>`;
    }

    refreshShellHeader();
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }

  function openMoreSheet() {
    if (!controllerAuthorized) return;
    const fest = window.UtsavStore.getActiveFestival();
    const pendingPay = window.UtsavStore.getPayments(fest.id).filter(p => p.status === 'pending').length;

    const drawer = openDrawer({
      title: 'More Sections',
      subtitle: `${fest.shortName} · Management & Tools`,
      bodyHtml: `
        <div class="more-menu-grid" style="margin-bottom:18px;">
          ${MORE_MENU_ITEMS.map(item => `
            <button type="button" class="more-menu-tile ${currentRoute === item.route ? 'active' : ''}" data-more-route="${item.route}">
              ${icon(item.iconName)}
              <span style="flex:1;">${escapeHtml(item.label)}</span>
              ${item.route === 'payments' && pendingPay > 0 ? `<span class="badge badge-warning">${pendingPay}</span>` : ''}
            </button>
          `).join('')}
        </div>
        <div style="border-top:1px solid var(--border-subtle); padding-top:14px;">
          <div style="font-size:0.75rem; font-weight:600; text-transform:uppercase; color:var(--text-muted); margin-bottom:10px;">Public Live Portal</div>
          <a href="live.html?festival=${encodeURIComponent(fest.publicSlug || '')}" target="_blank" class="btn btn-secondary" style="width:100%;">${icon('radio')} Open Public Live Results</a>
        </div>
      `
    });

    drawer.querySelectorAll('[data-more-route]').forEach(btn => {
      btn.addEventListener('click', () => {
        closeDrawer();
        navigate(btn.dataset.moreRoute);
      });
    });
  }

  function handleThemeToggle() {
    const next = window.UtsavStore.toggleTheme();
    refreshShellHeader();
    toast('Theme Updated', `Switched to ${next === 'dark' ? 'Dark' : 'Light'} mode.`, 'info', 2000);
  }

  function bindShellEvents() {
    const shell = document.getElementById('app-shell');

    document.querySelectorAll('.nav-link[data-route]').forEach(btn => {
      btn.addEventListener('click', () => navigate(btn.dataset.route));
    });

    document.querySelectorAll('.bottom-nav-btn[data-route]').forEach(btn => {
      btn.addEventListener('click', () => navigate(btn.dataset.route));
    });
    document.getElementById('bottom-nav-more')?.addEventListener('click', openMoreSheet);

    const onFestChange = async (e) => {
      const res = await window.UtsavStore.setActiveFestival(e.target.value);
      if (!res.ok) {
        toast('Festival Error', res.error || 'Could not switch festival.', 'danger');
        return;
      }
      const fest = window.UtsavStore.getActiveFestival();
      toast('Festival Switched', `Now viewing ${fest.shortName}.`, 'info');
      navigate(currentRoute, false);
    };
    document.getElementById('sidebar-festival-selector')?.addEventListener('change', onFestChange);
    document.getElementById('mobile-festival-selector')?.addEventListener('change', onFestChange);

    document.getElementById('sidebar-collapse-btn')?.addEventListener('click', () => {
      shell.classList.add('sidebar-collapsed');
      window.UtsavStore.setSidebarCollapsed(true);
    });
    document.getElementById('desktop-expand-btn')?.addEventListener('click', () => {
      shell.classList.remove('sidebar-collapsed');
      window.UtsavStore.setSidebarCollapsed(false);
    });

    document.getElementById('topbar-theme-btn')?.addEventListener('click', handleThemeToggle);

    const notifDd = document.getElementById('notif-dropdown');
    const profileDd = document.getElementById('profile-dropdown');

    document.getElementById('topbar-notif-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      profileDd?.classList.remove('open');
      notifDd?.classList.toggle('open');
    });

    document.getElementById('mark-all-read-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      window.UtsavStore.markNotificationsRead();
      refreshShellHeader();
    });

    document.getElementById('topbar-profile-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      notifDd?.classList.remove('open');
      profileDd?.classList.toggle('open');
    });

    document.getElementById('profile-go-settings')?.addEventListener('click', () => {
      profileDd?.classList.remove('open');
      navigate('settings');
    });

    document.getElementById('profile-sign-out')?.addEventListener('click', async () => {
      profileDd?.classList.remove('open');
      stopNotifPolling();
      if (window.UtsavStore.isDemoMode()) {
        window.UtsavStore.disableExplicitDemoMode();
      } else {
        await window.UtsavSupabase.signOut('controller');
      }
      controllerAuthorized = false;
      await init();
    });

    document.addEventListener('click', () => {
      notifDd?.classList.remove('open');
      profileDd?.classList.remove('open');
      document.getElementById('global-search-popover')?.classList.remove('open');
    });

    const searchInput = document.getElementById('global-search-input');
    const searchPop = document.getElementById('global-search-popover');
    if (searchInput && searchPop) {
      document.addEventListener('keydown', (e) => {
        if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
          e.preventDefault();
          searchInput.focus();
        }
      });

      searchInput.addEventListener('click', (e) => e.stopPropagation());
      searchInput.addEventListener('input', () => {
        if (!controllerAuthorized) return;
        const q = searchInput.value.trim().toLowerCase();
        if (!q) { searchPop.classList.remove('open'); return; }
        const fest = window.UtsavStore.getActiveFestival();
        const comps = window.UtsavStore.getCompetitions(fest.id).filter(c => c.name.toLowerCase().includes(q)).slice(0, 3);
        const parts = window.UtsavStore.getParticipants(fest.id).filter(p => p.name.toLowerCase().includes(q) || p.bibNumber.toLowerCase().includes(q)).slice(0, 4);
        const regs = window.UtsavStore.getRegistrations(fest.id).filter(r => r.regNumber.toLowerCase().includes(q)).slice(0, 3);

        let html = '';
        if (comps.length) {
          html += `<div class="nav-section-label" style="padding:6px 10px 2px;">Competitions</div>` +
            comps.map(c => `<button type="button" class="dropdown-item" data-search-route="competitions">${icon('trophy')} <span>${escapeHtml(c.name)}</span></button>`).join('');
        }
        if (parts.length) {
          html += `<div class="nav-section-label" style="padding:6px 10px 2px;">Participants</div>` +
            parts.map(p => `<button type="button" class="dropdown-item" data-search-route="participants">${icon('users')} <span>${escapeHtml(p.name)} <small class="mono" style="color:var(--text-muted);">(${escapeHtml(p.bibNumber)})</small></span></button>`).join('');
        }
        if (regs.length) {
          html += `<div class="nav-section-label" style="padding:6px 10px 2px;">Registrations</div>` +
            regs.map(r => `<button type="button" class="dropdown-item" data-search-route="registrations">${icon('clipboard-list')} <span class="mono">${escapeHtml(r.regNumber)}</span></button>`).join('');
        }

        if (!html) {
          html = `<div style="padding:14px; text-align:center; font-size:0.8125rem; color:var(--text-muted);">No matching records for "${escapeHtml(q)}"</div>`;
        }
        searchPop.innerHTML = html;
        searchPop.classList.add('open');

        searchPop.querySelectorAll('[data-search-route]').forEach(btn => {
          btn.addEventListener('click', () => {
            searchPop.classList.remove('open');
            searchInput.value = '';
            navigate(btn.dataset.searchRoute);
          });
        });
      });
    }

    window.addEventListener('hashchange', () => {
      if (!controllerAuthorized) return;
      const h = window.location.hash.replace('#', '').trim();
      if (ROUTES[h] && h !== currentRoute) navigate(h, false);
    });
  }

  return {
    init,
    navigate,
    refreshShellHeader,
    handleThemeToggle
  };
})();

document.addEventListener('DOMContentLoaded', () => {
  window.UtsavMain.init();
});
