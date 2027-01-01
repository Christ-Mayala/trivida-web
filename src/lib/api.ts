'use client';

import { storage } from './storage';
import type { AppUser } from './types';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://dryapi.onrender.com/api/v1/trivida';

const APP_VERSION = '2.0.0';

export const TOKEN_KEYS = {
  ACCESS: 'access_token',
  REFRESH: 'refresh_token',
  USER: 'user',
};

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
}

export interface AuthPayload {
  token: string;
  remember: boolean;
  user: AppUser;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function parse<T>(response: Response): Promise<ApiEnvelope<T>> {
  let body: ApiEnvelope<T> | null = null;
  try {
    body = (await response.json()) as ApiEnvelope<T>;
  } catch {
    body = null;
  }
  if (!response.ok || !body?.success) {
    throw new ApiError(body?.message || `Erreur serveur (${response.status})`, response.status);
  }
  return body;
}

/** Requête publique (sans jeton). */
export async function publicRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  const body = await parse<T>(response);
  return body.data as T;
}

export async function sessionRequest<T>(action: string, fields: Record<string, unknown> = {}): Promise<T> {
  const token = storage.get(TOKEN_KEYS.ACCESS);
  const response = await fetch('/api/session', {
    method: 'POST', cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-Trivida-Session': '1',
      ...(token && ['sessions', 'revoke'].includes(action) ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify({ ...fields, action }),
  });
  return (await parse<T>(response)).data as T;
}

export function expiresSoon(token: string) {
  try {
    const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return claims.exp * 1000 <= Date.now() + 60000;
  } catch { return false; }
}

export function expireSession(token: string) {
  if (token !== storage.get(TOKEN_KEYS.ACCESS)) return;
  storage.remove(TOKEN_KEYS.REFRESH);
  storage.remove(TOKEN_KEYS.ACCESS);
  storage.set('expired', 'true');
  window.dispatchEvent(new Event('trivida-expired'));
}

let refreshPromise: Promise<boolean> | null = null;
export async function refreshAccessToken(expected = storage.get(TOKEN_KEYS.ACCESS)): Promise<boolean> {
  if (!expected) return false;
  if (refreshPromise) return refreshPromise;
  const renew = async () => {
    const current = storage.get(TOKEN_KEYS.ACCESS);
    if (current !== expected) return !!current;
    const legacy = storage.get(TOKEN_KEYS.REFRESH);
    try {
      const data = await sessionRequest<AuthPayload>(legacy ? 'migrate' : 'refresh', legacy ? { refreshToken: legacy } : {});
      if (!data.token || storage.get(TOKEN_KEYS.ACCESS) !== expected) return false;
      storage.remove(TOKEN_KEYS.REFRESH);
      storage.set(TOKEN_KEYS.ACCESS, data.token);
      return true;
    } catch (error) {
      // Une panne réseau, une limite de débit ou une indisponibilité ne ferment pas la session.
      if (error instanceof ApiError && error.status === 401) expireSession(expected);
      return false;
    }
  };
  refreshPromise = (async () => navigator.locks ? await navigator.locks.request('trivida-refresh', renew) : renew())();
  try { return await refreshPromise; } finally { refreshPromise = null; }
}

/** Requête authentifiée avec renouvellement automatique sur 401. */
export async function authenticatedFetch(
  path: string,
  options: RequestInit & { silent?: boolean } = {},
): Promise<Response> {
  const { silent: _silent, ...init } = options;
  const make = (token: string | null) =>
    fetch(path.startsWith('http') ? path : `${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(init.headers || {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

  const first = storage.get(TOKEN_KEYS.ACCESS);
  const owner = storage.get('session_id');
  const proactive = first && expiresSoon(first);
  if (proactive) await refreshAccessToken(first);
  const token = storage.get(TOKEN_KEYS.ACCESS);
  if (first && (!token || owner !== storage.get('session_id'))) throw new ApiError('Session modifiée', 401);
  let response = await make(token);
  if (token && response.status === 401 && !proactive && await refreshAccessToken(token)) {
    if (owner !== storage.get('session_id')) throw new ApiError('Session modifiée', 401);
    response = await make(storage.get(TOKEN_KEYS.ACCESS));
  }
  return response;
}

export async function authenticatedJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await authenticatedFetch(path, options);
  const body = await parse<T>(response);
  return body.data as T;
}

// Le contrôle des tentatives reste sur l’adresse du client, comme sur mobile.
// Seul le premier jeton transitoire passe en mémoire, puis il est immédiatement remplacé.
async function startSession(action: 'login' | 'register', input: Record<string, string>, remember = false) {
  const initial = await publicRequest<{ user: AppUser; refreshToken: string }>('/auth/' + action, {
    method: 'POST', body: JSON.stringify(input),
  });
  const data = await sessionRequest<AuthPayload>('migrate', { refreshToken: initial.refreshToken, remember });
  return { ...data, user: initial.user };
}

export const authApi = {
  login: (email: string, password: string, remember = false) =>
    startSession('login', { email, password }, remember),
  register: (name: string, email: string, password: string, telephone: string) =>
    startSession('register', { name, email, password, telephone }),
  profile: () => authenticatedJson<AppUser>('/auth/profile'),
  updateProfile: (payload: Partial<AppUser>) =>
    authenticatedJson<AppUser>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    authenticatedJson<unknown>('/auth/password', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  logout: async (all = false) => {
    try { await sessionRequest('revoke', { all }); }
    catch (error) {
      if (all) throw error;
      await sessionRequest('clear').catch(() => null);
    }
  },
  deleteAccount: () => authenticatedJson<unknown>('/auth/account', { method: 'DELETE' }),
  /** Route serveur Google (`GET /api/auth/google`), désactivée sur dryApi (voir rapport). */
  googleAuthUrl: (redirectUri: string) => {
    const root = API_BASE_URL.replace(/\/api\/v1\/trivida$/, '');
    return `${root}/api/auth/google?app=Trivida&redirect_uri=${encodeURIComponent(redirectUri)}`;
  },
  requestPasswordReset: (email: string) =>
    publicRequest<unknown>('/auth/password-reset/request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  verifyResetCode: (email: string, code: string) =>
    publicRequest<unknown>('/auth/password-reset/verify', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),
  resetPassword: (email: string, code: string, password: string) =>
    publicRequest<unknown>('/auth/password-reset/reset', {
      method: 'POST',
      body: JSON.stringify({ email, code, password }),
    }),
};

export interface WorkspaceMember {
  userId: string;
  role: 'owner' | 'admin' | 'member';
  status?: string;
  name?: string | null;
  email?: string | null;
  joinedAt?: string | null;
  invitedAt?: string | null;
}

export interface Workspace {
  id: string;
  name: string;
  ownerId?: string | null;
  ownerName?: string | null;
  ownerEmail?: string | null;
  role?: string;
  isOwner?: boolean;
  canManageMembers?: boolean;
  canChangeRoles?: boolean;
  canDelete?: boolean;
  collaborators?: number;
  seatLimit?: number;
  members?: WorkspaceMember[];
  pendingInvitations?: WorkspaceMember[];
}

export interface WorkspaceInvitation {
  workspaceId: string;
  workspaceName: string;
  role?: string;
}

/** Routes réelles : /workspace (voir dryApp/Trivida/features/workspace). */
export const workspaceApi = {
  me: async (): Promise<Workspace | null> => {
    const response = await authenticatedFetch('/workspace/me');
    const body = (await response.json().catch(() => null)) as ApiEnvelope<Workspace> | null;
    if (response.status === 404 || !body?.success) return null;
    return body.data || null;
  },
  invitations: async (): Promise<WorkspaceInvitation[]> => {
    const response = await authenticatedFetch('/workspace/invitations');
    const body = (await response.json().catch(() => null)) as ApiEnvelope<WorkspaceInvitation[]> | null;
    return response.ok && body?.success && Array.isArray(body.data) ? body.data : [];
  },
  create: (name: string) =>
    authenticatedJson<Workspace>('/workspace', { method: 'POST', body: JSON.stringify({ name }) }),
  invite: (workspaceId: string, email: string, role: string) =>
    authenticatedJson<Workspace>(`/workspace/${workspaceId}/members`, {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    }),
  acceptInvitation: (workspaceId: string) =>
    authenticatedJson<unknown>(`/workspace/${workspaceId}/invitations/accept`, { method: 'POST' }),
  declineInvitation: (workspaceId: string) =>
    authenticatedJson<unknown>(`/workspace/${workspaceId}/invitations/decline`, { method: 'POST' }),
  removeMember: (workspaceId: string, userId: string) =>
    authenticatedJson<unknown>(`/workspace/${workspaceId}/members/${userId}`, { method: 'DELETE' }),
  changeRole: (workspaceId: string, userId: string, role: string) =>
    authenticatedJson<unknown>(`/workspace/${workspaceId}/members/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  deleteWorkspace: (workspaceId: string) =>
    authenticatedJson<unknown>(`/workspace/${workspaceId}`, { method: 'DELETE' }),
};

export const syncApi = {
  push: (operations: unknown[],batchId?:string) =>
    authenticatedJson<{ results: unknown[]; errors: unknown[]; syncedCount: number; batchId?:string }>(batchId?'/sync/push-atomic':'/sync/push', {
      method: 'POST',
      body: JSON.stringify({ operations,batchId }),
    }),
  pull: (options: SyncPullOptions = {}) => {
    const params: string[] = [];
    if (options.cursor) params.push(`cursor=${encodeURIComponent(options.cursor)}`);
    else if (options.since) params.push(`since=${encodeURIComponent(String(options.since))}`);
    if (options.limit) params.push(`limit=${encodeURIComponent(String(options.limit))}`);
    return authenticatedJson<SyncPullResult>(params.length ? `/sync/pull?${params.join('&')}` : '/sync/pull');
  },
};

export interface SyncPullOptions {
  since?: number | null;
  cursor?: string | null;
  limit?: number;
}

export interface SyncPullChange {
  entity: string;
  operation: 'INSERT' | 'UPDATE' | 'DELETE';
  data: Record<string, unknown>;
  cursor?: number;
  timestamp?: string;
}

export interface SyncPullMeta {
  total?: number;
  entities?: Record<string, { total?: number; returned?: number; skipped?: string; hasMore?: boolean }>;
  hasMore?: boolean;
  nextCursor?: string | null;
  errors?: string[];
}

export interface SyncPullResult {
  changes: SyncPullChange[];
  meta?: SyncPullMeta;
}

const SENEPAY_BASE_URL = API_BASE_URL.replace(/\/api\/v1\/trivida$/, '/api/v1/senepay');

export interface CheckoutSession {
  sessionToken: string;
  checkoutUrl: string;
  status: string;
  expiresAt?: string;
}

export interface ActivateResult {
  activated: boolean;
  duplicate?: boolean;
  plan?: string;
  premiumUntil?: string;
  status?: string;
}

export const senepayApi = {
  createCheckoutSession: (payload: {
    amount: number;
    currency?: string;
    country?: string;
    description?: string;
    successUrl?: string;
    cancelUrl?: string;
    plan: 'premium' | 'business';
    billingMode: 'monthly' | 'annual';
  }) => authenticatedJson<CheckoutSession>(`${SENEPAY_BASE_URL}/checkout/session`, {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  activateCheckout: (sessionToken: string) =>
    authenticatedJson<ActivateResult>(`${SENEPAY_BASE_URL}/checkout/${encodeURIComponent(sessionToken)}/activate`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),
};
