/**
 * UtsavPass Lightweight Supabase Client (Auth + PostgREST + RPC)
 * Uses ONLY the public/publishable anon key + user bearer JWT enforced by PostgreSQL RLS.
 * Zero service_role keys, zero localStorage role trust, and isolated session buckets per portal.
 */
window.UtsavSupabase = (function () {
  function getConfig() {
    return window.UTSAVPASS_CONFIG || { MODE: 'supabase', SUPABASE_URL: '', SUPABASE_ANON_KEY: '' };
  }

  function isConfigured() {
    const cfg = getConfig();
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) return false;
    try {
      const u = new URL(cfg.SUPABASE_URL);
      return u.protocol === 'https:' || u.hostname === 'localhost' || u.hostname === '127.0.0.1';
    } catch (_) {
      return false;
    }
  }

  function sessionStorageKey(scope = 'controller') {
    return `utsavpass_sb_session_${scope}`;
  }

  function getStoredSession(scope = 'controller') {
    try {
      const storage = typeof sessionStorage !== 'undefined' ? sessionStorage : localStorage;
      const raw = storage.getItem(sessionStorageKey(scope));
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function setStoredSession(session, scope = 'controller') {
    try {
      const storage = typeof sessionStorage !== 'undefined' ? sessionStorage : localStorage;
      if (!session) storage.removeItem(sessionStorageKey(scope));
      else storage.setItem(sessionStorageKey(scope), JSON.stringify(session));
    } catch (_) {}
  }

  function baseUrl() {
    return String(getConfig().SUPABASE_URL || '').replace(/\/+$/, '');
  }

  function anonKey() {
    return String(getConfig().SUPABASE_ANON_KEY || '').trim();
  }

  async function rawRequest(path, { method = 'GET', body = undefined, headers = {}, token = null } = {}) {
    if (!isConfigured()) {
      return { ok: false, status: 0, data: null, error: 'Supabase URL or publishable anon key is not configured.' };
    }
    const reqHeaders = {
      apikey: anonKey(),
      'Content-Type': 'application/json',
      ...headers
    };
    if (token) reqHeaders.Authorization = `Bearer ${token}`;

    try {
      const res = await fetch(`${baseUrl()}${path}`, {
        method,
        headers: reqHeaders,
        body: body !== undefined ? JSON.stringify(body) : undefined
      });
      const text = await res.text();
      let parsed = null;
      if (text) {
        try { parsed = JSON.parse(text); } catch (_) { parsed = { message: text }; }
      }
      if (!res.ok) {
        const msg = parsed?.error_description || parsed?.message || parsed?.hint || `HTTP ${res.status}`;
        return { ok: false, status: res.status, data: null, error: msg, details: parsed };
      }
      return { ok: true, status: res.status, data: parsed, error: null };
    } catch (err) {
      return { ok: false, status: 0, data: null, error: err?.message || 'Network request failed.' };
    }
  }

  async function signInWithPassword(email, password, scope = 'controller') {
    const res = await rawRequest('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: { email: String(email || '').trim(), password: String(password || '') }
    });
    if (!res.ok || !res.data?.access_token) {
      return { ok: false, error: res.error || 'Authentication failed.' };
    }
    const session = {
      access_token: res.data.access_token,
      refresh_token: res.data.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + Number(res.data.expires_in || 3600),
      user: res.data.user || null
    };
    setStoredSession(session, scope);
    return { ok: true, session, user: session.user };
  }

  async function refreshSession(scope = 'controller') {
    const curr = getStoredSession(scope);
    if (!curr || !curr.refresh_token) {
      setStoredSession(null, scope);
      return null;
    }
    const res = await rawRequest('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: { refresh_token: curr.refresh_token }
    });
    if (!res.ok || !res.data?.access_token) {
      setStoredSession(null, scope);
      return null;
    }
    const next = {
      access_token: res.data.access_token,
      refresh_token: res.data.refresh_token || curr.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + Number(res.data.expires_in || 3600),
      user: res.data.user || curr.user
    };
    setStoredSession(next, scope);
    return next;
  }

  async function ensureSession(scope = 'controller') {
    const curr = getStoredSession(scope);
    if (!curr || !curr.access_token) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (curr.expires_at && nowSec >= curr.expires_at - 60) {
      return await refreshSession(scope);
    }
    return curr;
  }

  async function signOut(scope = 'controller') {
    const curr = getStoredSession(scope);
    setStoredSession(null, scope);
    if (curr?.access_token && isConfigured()) {
      await rawRequest('/auth/v1/logout', { method: 'POST', token: curr.access_token });
    }
  }

  async function getToken(scope = 'controller', anonymous = false) {
    if (anonymous) return anonKey();
    const sess = await ensureSession(scope);
    return sess?.access_token || null;
  }

  async function rpc(fnName, params = {}, { scope = 'controller', anonymous = false } = {}) {
    const token = await getToken(scope, anonymous);
    if (!anonymous && !token) {
      return { ok: false, status: 401, data: null, error: 'Authentication required. Please sign in.' };
    }
    const res = await rawRequest(`/rest/v1/rpc/${encodeURIComponent(fnName)}`, {
      method: 'POST',
      body: params,
      token
    });
    if (res.status === 401 && !anonymous) {
      const refreshed = await refreshSession(scope);
      if (refreshed?.access_token) {
        return rawRequest(`/rest/v1/rpc/${encodeURIComponent(fnName)}`, {
          method: 'POST',
          body: params,
          token: refreshed.access_token
        });
      }
      setStoredSession(null, scope);
    }
    return res;
  }

  async function select(table, queryStr = 'select=*', { scope = 'controller' } = {}) {
    const token = await getToken(scope, false);
    if (!token) return { ok: false, status: 401, data: null, error: 'Authentication required.' };
    return rawRequest(`/rest/v1/${encodeURIComponent(table)}?${queryStr}`, {
      method: 'GET',
      token
    });
  }

  async function insert(table, payload, { scope = 'controller' } = {}) {
    const token = await getToken(scope, false);
    if (!token) return { ok: false, status: 401, data: null, error: 'Authentication required.' };
    return rawRequest(`/rest/v1/${encodeURIComponent(table)}`, {
      method: 'POST',
      body: payload,
      headers: { Prefer: 'return=representation' },
      token
    });
  }

  async function update(table, matchQuery, patch, { scope = 'controller' } = {}) {
    const token = await getToken(scope, false);
    if (!token) return { ok: false, status: 401, data: null, error: 'Authentication required.' };
    return rawRequest(`/rest/v1/${encodeURIComponent(table)}?${matchQuery}`, {
      method: 'PATCH',
      body: patch,
      headers: { Prefer: 'return=representation' },
      token
    });
  }

  async function remove(table, matchQuery, { scope = 'controller' } = {}) {
    const token = await getToken(scope, false);
    if (!token) return { ok: false, status: 401, data: null, error: 'Authentication required.' };
    return rawRequest(`/rest/v1/${encodeURIComponent(table)}?${matchQuery}`, {
      method: 'DELETE',
      headers: { Prefer: 'return=representation' },
      token
    });
  }

  return {
    getConfig,
    isConfigured,
    getStoredSession,
    ensureSession,
    signInWithPassword,
    refreshSession,
    signOut,
    rpc,
    select,
    insert,
    update,
    remove
  };
})();
