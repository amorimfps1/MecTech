import type {
  BuscaGlobalResponse,
  DashboardData,
  EstoqueResponse,
  FinanceiroResponse,
  ModuloCadastro,
  OrdemDetalhe,
  OrdemResumo,
  User,
} from '../types';

export class ApiError extends Error {
  status: number;
  errors: Record<string, string[]>;

  constructor(message: string, status: number, errors: Record<string, string[]> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

function getCookie(name: string): string {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop()?.split(';').shift() || '';
  return '';
}

async function ensureCsrf(): Promise<string> {
  let token = getCookie('csrftoken');
  if (!token) {
    await fetch('/api/auth/csrf/', { credentials: 'include' });
    token = getCookie('csrftoken');
  }
  return token;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = await ensureCsrf();
    if (csrf) {
      headers['X-CSRFToken'] = csrf;
    }
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail =
      typeof data.detail === 'string' && data.detail
        ? data.detail
        : `Erro na requisição (${response.status}).`;
    throw new ApiError(detail, response.status, data.errors || {});
  }

  return data as T;
}

function toQuery(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== false) {
      search.set(k, String(v));
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  auth: {
    me: () => request<User>('/api/auth/me/'),
    login: (username: string, password: string) =>
      request<User>('/api/auth/login/', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      }),
    logout: () => request<{ ok: boolean }>('/api/auth/logout/', { method: 'POST' }),
  },
  buscaGlobal: (q: string) => request<BuscaGlobalResponse>(`/api/busca/${toQuery({ q })}`),
  dashboard: () => request<DashboardData>('/api/dashboard/'),
  ordens: {
    list: (params: Record<string, string | number | boolean | undefined> = {}) =>
      request<{
        results: OrdemResumo[];
        pagination: { page: number; num_pages: number; total: number };
        statuses: { value: string; label: string }[];
      }>(`/api/ordens/${toQuery(params)}`),
    create: (payload: Record<string, unknown>) =>
      request<OrdemDetalhe>('/api/ordens/', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    get: (id: number) => request<OrdemDetalhe>(`/api/ordens/${id}/`),
    action: (id: number, acao: string, payload: Record<string, unknown> = {}) =>
      request<OrdemDetalhe>(`/api/ordens/${id}/acoes/${acao}/`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },
  estoque: {
    list: (params: Record<string, string | number | boolean | undefined> = {}) =>
      request<EstoqueResponse>(`/api/estoque/${toQuery(params)}`),
    movimentar: (payload: Record<string, unknown>) =>
      request<{ id: number; peca_id: number; saldo_apos: number }>(
        '/api/estoque/movimentar/',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      ),
  },
  financeiro: (params: { inicio?: string; fim?: string } = {}) =>
    request<FinanceiroResponse>(`/api/financeiro/${toQuery(params)}`),
  cadastros: {
    list: <T = Record<string, unknown>>(
      modulo: ModuloCadastro,
      params: Record<string, string | number | boolean | undefined> = {}
    ) =>
      request<{
        titulo: string;
        modulo: ModuloCadastro;
        results: T[];
        pode_editar: boolean;
        pagination?: { page: number; num_pages: number; total: number };
      }>(`/api/cadastros/${modulo}/${toQuery(params)}`),
    get: <T = Record<string, unknown>>(modulo: ModuloCadastro, id: number) =>
      request<T>(`/api/cadastros/${modulo}/${id}/`),
    create: <T = Record<string, unknown>>(modulo: ModuloCadastro, payload: Record<string, unknown>) =>
      request<T>(`/api/cadastros/${modulo}/`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: <T = Record<string, unknown>>(
      modulo: ModuloCadastro,
      id: number,
      payload: Record<string, unknown>
    ) =>
      request<T>(`/api/cadastros/${modulo}/${id}/`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
  },
};
