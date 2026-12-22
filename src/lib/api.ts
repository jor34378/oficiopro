import type { AuthUser, Budget, BudgetFormValues, CatalogItem, MaterialItem, PlanTier, Profile } from '../types/budget';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      payload?.error || 'Ocurrió un error al procesar la solicitud.',
      res.status,
      payload?.code
    );
  }
  return payload as T;
}

export interface AuthResponse {
  token?: string;
  user?: AuthUser;
  profile?: Profile;
  requires_email_confirmation?: boolean;
  message?: string;
}

export const api = {
  register(body: { email: string; password: string; full_name: string; trade_specialty?: string }) {
    return apiFetch<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  login(body: { email: string; password: string }) {
    return apiFetch<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  logout() {
    return apiFetch<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    });
  },
  me() {
    return apiFetch<{ user: AuthUser; profile: Profile }>('/api/me');
  },
  updateProfile(body: Partial<Profile>) {
    return apiFetch<{ profile: Profile }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },
  updateSubscription(body: { plan_tier: PlanTier }) {
    return apiFetch<{ profile: Profile }>('/api/subscription', {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },
  getBillingPlans() {
    return apiFetch<{
      plans: {
        pro: { amount_ars: number };
        business: { amount_ars: number };
      };
    }>('/api/billing/plans');
  },
  createBillingSubscription(body: {
    plan_tier: 'pro' | 'business';
    payer_email?: string;
  }) {
    return apiFetch<{
      checkout_url: string;
      preapproval_id: string;
      amount_ars: number;
    }>('/api/billing/create-subscription', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  verifyBillingSubscription(preapprovalId: string) {
    return apiFetch<{
      activated: boolean;
      status: string;
      plan_tier: PlanTier;
      profile: Profile;
    }>(`/api/billing/verify-subscription?preapproval_id=${encodeURIComponent(preapprovalId)}`);
  },
  listCatalog() {
    return apiFetch<{ items: CatalogItem[] }>('/api/catalog');
  },
  createCatalogItem(body: {
    title: string;
    description: string;
    unit: string;
    suggested_price: number;
    category: string;
  }) {
    return apiFetch<{ item: CatalogItem }>('/api/catalog', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  updateCatalogItem(
    id: string,
    body: {
      title: string;
      description: string;
      unit: string;
      suggested_price: number;
      category: string;
    }
  ) {
    return apiFetch<{ item: CatalogItem }>(`/api/catalog/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },
  deleteCatalogItem(id: string) {
    return apiFetch<{ ok: boolean }>(`/api/catalog/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  listBudgets() {
    return apiFetch<{ budgets: Budget[] }>('/api/budgets');
  },
  createBudget(body: BudgetFormValues) {
    return apiFetch<{ budget: Budget }>('/api/budgets', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  updateBudget(id: string, body: BudgetFormValues) {
    return apiFetch<{ budget: Budget }>(`/api/budgets/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  },
  quickPatchBudget(
    id: string,
    body: {
      status?: Budget['status'];
      anticipo_monto?: number;
      anticipo_cobrado?: boolean;
      materials?: MaterialItem[];
    }
  ) {
    return apiFetch<{ budget: Budget }>(`/api/budgets/${encodeURIComponent(id)}/quick`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },
  duplicateBudget(id: string) {
    return apiFetch<{ budget: Budget }>(`/api/budgets/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST',
    });
  },
  deleteBudget(id: string) {
    return apiFetch<{ ok: boolean }>(`/api/budgets/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
