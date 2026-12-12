/**
 * Security Portal API Client (TypeScript)
 * REST APIs: https://bpm-backend-80wo.onrender.com
 * Web APIs:  http://bpm.runasp.net
 *
 * Expo SDK 57 — env vars MUST use direct process.env.EXPO_PUBLIC_* member access.
 */

const REST_API_BASE = (process.env.EXPO_PUBLIC_REST_APIS ?? '').replace(/\/+$/, '');
const WEB_API_BASE  = (process.env.EXPO_PUBLIC_WEB_APIS  ?? '').replace(/\/+$/, '');

const TOKEN_KEY        = 'bee_security_access_token';
const REFRESH_KEY      = 'bee_security_refresh_token';
const USER_KEY         = 'bee_security_user';
const ROUTE_KEY        = 'bee_security_active_route';
const GUARD_SCREEN_KEY      = 'bee_security_guard_screen';
const GUARD_QUEUE_KEY       = 'bee_security_guard_queue';
const SUPERVISOR_PAGE_KEY   = 'bee_security_supervisor_page';

// ─── Storage helpers (AsyncStorage not available in web → localStorage) ──────
function storeGet(key: string): string {
  try { return localStorage.getItem(key) ?? ''; } catch { return ''; }
}
function storeSet(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* ignore */ }
}
function storeRemove(key: string) {
  try { localStorage.removeItem(key); } catch { /* ignore */ }
}

export function getAccessToken(): string { return storeGet(TOKEN_KEY); }
export function getRefreshToken(): string { return storeGet(REFRESH_KEY); }
export function setTokens(accessToken: string, refreshToken?: string) {
  storeSet(TOKEN_KEY, accessToken);
  if (refreshToken) storeSet(REFRESH_KEY, refreshToken);
}
export function clearSession() {
  storeRemove(TOKEN_KEY);
  storeRemove(REFRESH_KEY);
  storeRemove(USER_KEY);
  storeRemove(ROUTE_KEY);
  storeRemove(GUARD_SCREEN_KEY);
  storeRemove(GUARD_QUEUE_KEY);
  storeRemove(SUPERVISOR_PAGE_KEY);
}
export function getSavedRoute(): string { return storeGet(ROUTE_KEY); }
export function setSavedRoute(route: string) {
  if (route) storeSet(ROUTE_KEY, route);
  else storeRemove(ROUTE_KEY);
}
export function getGuardUiState(): { screen: string; queue: string } {
  return {
    screen: storeGet(GUARD_SCREEN_KEY),
    queue: storeGet(GUARD_QUEUE_KEY)
  };
}
export function setGuardUiState(screen?: string, queue?: string) {
  if (screen) storeSet(GUARD_SCREEN_KEY, screen);
  if (queue) storeSet(GUARD_QUEUE_KEY, queue);
}
export function getStoredUser(): Record<string, unknown> | null {
  try {
    const s = storeGet(USER_KEY);
    return s ? JSON.parse(s) : null;
  } catch { return null; }
}
export function setStoredUser(user: Record<string, unknown> | null) {
  if (user) storeSet(USER_KEY, JSON.stringify(user));
  else storeRemove(USER_KEY);
}

// ─── Generic helpers ─────────────────────────────────────────────────────────
let inFlightRefresh: Promise<string> | null = null;

async function attemptRefresh(): Promise<string> {
  if (inFlightRefresh) return inFlightRefresh;
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    clearSession();
    throw new Error('Session expired. Please sign in again.');
  }
  inFlightRefresh = (async () => {
    try {
      const res = await fetch(`${REST_API_BASE}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken })
      });
      const payload = await res.json().catch(() => ({})) as Record<string, unknown>;
      const data = (payload?.data ?? {}) as Record<string, unknown>;
      const newToken = (data.accessToken ?? data.token) as string | undefined;
      if (!res.ok || !newToken) throw new Error('Token refresh failed.');
      setTokens(newToken, data.refreshToken as string | undefined);
      return newToken;
    } catch (err) {
      clearSession();
      throw err;
    } finally {
      inFlightRefresh = null;
    }
  })();
  return inFlightRefresh;
}

async function restFetch(path: string, options: {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  auth?: boolean;
} = {}, _retried = false): Promise<Record<string, unknown>> {
  if (!REST_API_BASE) throw new Error('REST API base URL is not configured.');
  const { method = 'GET', body, headers = {}, auth = true } = options;

  const reqHeaders: Record<string, string> = { ...headers };
  let reqBody: string | FormData | undefined;
  if (body !== undefined && body !== null && !(body instanceof FormData)) {
    reqHeaders['Content-Type'] = 'application/json';
    reqBody = JSON.stringify(body);
  } else if (body instanceof FormData) {
    reqBody = body;
  }

  if (auth) {
    const token = getAccessToken();
    if (token) reqHeaders['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${REST_API_BASE}${path}`, {
    method,
    headers: reqHeaders,
    ...(reqBody !== undefined ? { body: reqBody } : {})
  });

  if (res.status === 401 && auth && !_retried) {
    await attemptRefresh();
    return restFetch(path, options, true);
  }

  const text = await res.text();
  let payload: Record<string, unknown> = {};
  try { payload = text ? JSON.parse(text) : {}; } catch { payload = { message: text }; }

  if (!res.ok || payload?.success === false) {
    const msg = (payload?.message as string) || `Request failed (${res.status})`;
    const err = new Error(msg);
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  return payload;
}

async function webFetch(path: string, options: {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  auth?: boolean;
} = {}): Promise<Record<string, unknown>> {
  if (!WEB_API_BASE) throw new Error('Web API base URL is not configured.');
  const { method = 'GET', body, headers = {}, auth = true } = options;

  const reqHeaders: Record<string, string> = { ...headers };
  if (auth) {
    const token = getAccessToken();
    if (token && !reqHeaders['Authorization']) reqHeaders['Authorization'] = `Bearer ${token}`;
  }
  let reqBody: string | FormData | undefined;
  if (body !== undefined && body !== null && !(body instanceof FormData)) {
    reqHeaders['Content-Type'] = 'application/json';
    reqBody = JSON.stringify(body);
  } else if (body instanceof FormData) {
    reqBody = body;
  }

  const res = await fetch(`${WEB_API_BASE}${path}`, {
    method,
    headers: reqHeaders,
    ...(reqBody !== undefined ? { body: reqBody } : {})
  });

  const text = await res.text();
  let payload: Record<string, unknown> = {};
  try { payload = text ? JSON.parse(text) : {}; } catch { payload = { message: text }; }

  if (!res.ok || payload?.success === false) {
    const msg = (payload?.message as string) || `Web API error (${res.status})`;
    const err = new Error(msg);
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  return payload;
}

// ─── API surface ─────────────────────────────────────────────────────────────
export const securityApi = {
  REST_API_BASE,
  WEB_API_BASE,
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearSession,
  getStoredUser,
  setStoredUser,
  getSavedRoute,
  setSavedRoute,
  getGuardUiState,
  setGuardUiState,

  // ── Auth (SQL Web API /api/Auth/*) ───────────────────────────────────────
  async login(email: string, password: string) {
    const payload = await webFetch('/api/Auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false
    });
    const data = (payload?.data ?? payload ?? {}) as Record<string, unknown>;
    const userObj = (data.user ?? {}) as Record<string, unknown>;
    const accessToken = (data.accessToken ?? data.token ?? userObj.token) as string | undefined;
    if (!accessToken) throw new Error('No access token returned from login.');
    setTokens(accessToken, data.refreshToken as string | undefined);
    if (data.user) setStoredUser(data.user as Record<string, unknown>);
    return data;
  },

  async otpLogin(phone: string, otp: string) {
    const payload = await webFetch('/api/Auth/otp-login', {
      method: 'POST',
      body: { phone, otp },
      auth: false
    });
    const data = (payload?.data ?? payload ?? {}) as Record<string, unknown>;
    const userObj = (data.user ?? {}) as Record<string, unknown>;
    const accessToken = (data.accessToken ?? data.token ?? userObj.token) as string | undefined;
    if (!accessToken) throw new Error('No access token returned from OTP login.');
    setTokens(accessToken, data.refreshToken as string | undefined);
    if (data.user) setStoredUser(data.user as Record<string, unknown>);
    return data;
  },

  async getMe() {
    const payload = await webFetch('/api/Auth/me');
    return payload?.data ?? payload;
  },

  async logout() {
    try {
      if (getAccessToken()) await restFetch('/api/v1/auth/logout', { method: 'POST', body: {} });
    } catch { /* ignore */ } finally {
      clearSession();
    }
  },

  // ── Gate Passes / Visitor Verification ───────────────────────────────────
  async getGatePasses(params: Record<string, string> = {}) {
    const q = new URLSearchParams(params).toString();
    const payload = await restFetch(`/api/v1/gate-passes${q ? `?${q}` : ''}`);
    const data = (payload?.data ?? payload ?? {}) as Record<string, unknown>;
    return Array.isArray(data) ? data : ((data.items ?? []) as unknown[]);
  },

  async verifyGatePass(passId: string) {
    const payload = await restFetch(`/api/v1/gate-passes/${encodeURIComponent(passId)}`);
    return payload?.data ?? payload;
  },

  async verifyPassWithCode(body: { token?: string; otp?: string; qrPayload?: string; gateId?: string; propertyId?: string }) {
    const payload = await restFetch('/api/v1/security/gate-passes/verify', {
      method: 'POST',
      body
    });
    return payload?.data ?? payload;
  },

  async createAccessRequest(body: {
    visitorName: string;
    phone?: string;
    vehicleNumber?: string;
    purpose?: string;
    category?: string;
    organization?: string;
    propertyId?: string;
    householdId?: string;
    apartmentName?: string;
    blockName?: string;
    floorName?: string;
    flatNumber: string;
    residentName?: string;
    residentPhone?: string;
    photoUrl?: string;
    gateId?: string;
  }) {
    const payload = await restFetch('/api/v1/security/access-requests', {
      method: 'POST',
      body
    });
    return payload?.data ?? payload;
  },

  async checkInVisitor(passId: string, body: Record<string, unknown> = {}) {
    const payload = await restFetch(`/api/v1/security/gate-passes/${encodeURIComponent(passId)}/check-in`, {
      method: 'POST', body
    });
    return payload?.data ?? payload;
  },

  async checkOutVisitor(passId: string, body: Record<string, unknown> = {}) {
    const payload = await restFetch(`/api/v1/security/gate-passes/${encodeURIComponent(passId)}/check-out`, {
      method: 'POST', body
    });
    return payload?.data ?? payload;
  },

  async ringResident(requestId: string) {
    const payload = await restFetch(`/api/v1/security/access-requests/${encodeURIComponent(requestId)}/ring`, {
      method: 'POST',
      body: {}
    });
    return payload?.data ?? payload;
  },

  async getAccessRequests(params: Record<string, string> = {}) {
    const q = new URLSearchParams(params).toString();
    const payload = await restFetch(`/api/v1/security/access-requests${q ? `?${q}` : ''}`);
    const data = (payload?.data ?? payload ?? {}) as Record<string, unknown>;
    return Array.isArray(data) ? data : ((data.items ?? []) as unknown[]);
  },

  async getAccessRequestById(id: string) {
    const payload = await restFetch(`/api/v1/security/access-requests/${encodeURIComponent(id)}`);
    return payload?.data ?? payload;
  },

  // ── Property Directory (web_apis) ────────────────────────────────────────
  async getProperties(params: Record<string, string> = {}) {
    const q = new URLSearchParams(params).toString();
    const payload = await webFetch(`/api/Property${q ? `?${q}` : ''}`);
    const data = (payload?.data ?? payload ?? {}) as Record<string, unknown>;
    return Array.isArray(data) ? data : ((data.items ?? []) as unknown[]);
  },

  async getPropertyById(id: string) {
    const payload = await webFetch(`/api/Property/${encodeURIComponent(id)}`);
    return payload?.data ?? payload;
  },

  async getSecurityDeployments(params: Record<string, string> = {}) {
    const q = new URLSearchParams(params).toString();
    const payload = await webFetch(`/api/Security/deployments${q ? `?${q}` : ''}`);
    const data = (payload?.data ?? payload ?? {}) as Record<string, unknown>;
    return Array.isArray(data) ? data : ((data.items ?? []) as unknown[]);
  },

  async getSecurityDeploymentById(id: string) {
    const payload = await webFetch(`/api/Security/deployments/${encodeURIComponent(id)}`);
    return payload?.data ?? payload;
  },

  async getResidents(propertyId?: string, flatId?: string) {
    const q = flatId ? `?flatId=${encodeURIComponent(flatId)}` : '';
    const path = propertyId
      ? `/api/Property/${encodeURIComponent(propertyId)}/residents${q}`
      : `/api/Property/residents${q}`;
    const payload = await webFetch(path);
    const data = payload?.data ?? payload ?? [];
    return Array.isArray(data) ? data : [];
  },

  async getFlatTenancies(propertyId?: string, flatId?: string, status?: string) {
    const params = new URLSearchParams();
    if (flatId) params.set('flatId', flatId);
    if (status) params.set('status', status);
    const q = params.toString() ? `?${params.toString()}` : '';
    const path = propertyId
      ? `/api/Property/${encodeURIComponent(propertyId)}/tenancies${q}`
      : `/api/Property/tenancies${q}`;
    const payload = await webFetch(path);
    const data = payload?.data ?? payload ?? [];
    return Array.isArray(data) ? data : [];
  },

  async getVehicles(propertyId?: string) {
    const path = propertyId
      ? `/api/Property/${encodeURIComponent(propertyId)}/vehicles`
      : '/api/Property/vehicles';
    const payload = await webFetch(path);
    const data = payload?.data ?? payload ?? [];
    return Array.isArray(data) ? data : [];
  }
};

export default securityApi;
