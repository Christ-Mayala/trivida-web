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
  refreshToken: string;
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

/** Renouvelle le jeton d'accès avec le refresh token (mutex simple pour éviter les appels concurrents). */
let refreshPromise: Promise<boolean> | null = null;

export async function refreshAccessToken(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const refreshToken = storage.get(TOKEN_KEYS.REFRESH);
    if (!refreshToken) return false;
    try {
      const data = await publicRequest<{ token: string; refreshToken: string }>('/auth/refresh', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
      if (!data?.token) return false;
      storage.set(TOKEN_KEYS.ACCESS, data.token);
      if (data.refreshToken) storage.set(TOKEN_KEYS.REFRESH, data.refreshToken);
      return true;
    } catch {
      return false;
    }
  })();
  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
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

  let response = await make(storage.get(TOKEN_KEYS.ACCESS));
  if (response.status === 401) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      response = await make(storage.get(TOKEN_KEYS.ACCESS));
    }
  }
  return response;
}

export async function authenticatedJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await authenticatedFetch(path, options);
  const body = await parse<T>(response);
  return body.data as T;
}

export const authApi = {
  login: (email: string, password: string) =>
    publicRequest<AuthPayload>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (name: string, email: string, password: string, telephone: string) =>
    publicRequest<AuthPayload>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, telephone }),
    }),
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
  logout: () =>
    authenticatedFetch('/auth/logout', { method: 'POST' }).catch(() => null),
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
  push: (operations: unknown[]) =>
    authenticatedJson<{ results: unknown[]; errors: unknown[]; syncedCount: number }>('/sync/push', {
      method: 'POST',
      body: JSON.stringify({ operations }),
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
