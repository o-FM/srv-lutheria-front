/**
 * Auth API Client communicating with Express backend endpoints
 */

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  maskedCpf: string;
  phone: string;
  role: 'luthier' | 'atendente' | 'cliente';
  isAdmin?: boolean;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
  expiresAt: number;
}

export interface ReauthResponse {
  success: boolean;
  ticket: string;
  targetUser: AuthUser;
  expiresInSeconds: number;
}

export interface AuditLogItem {
  id: string;
  timestamp: string;
  action: string;
  userId?: string;
  userRole?: string;
  maskedIdentifier: string;
  result: 'SUCCESS' | 'FAILED' | 'BLOCKED';
  ip: string;
  details?: string;
}

/** Erro HTTP da API de auth; `status` distingue sessão rejeitada de falha de rede/servidor. */
export class AuthApiError extends Error {
  readonly status: number;
  /** Conta bloqueada por excesso de tentativas (login e reauth). */
  readonly locked: boolean;
  /** Segundos até o desbloqueio, quando o servidor informa. */
  readonly remainingSeconds?: number;

  constructor(
    message: string,
    status: number,
    details: { locked?: boolean; remainingSeconds?: number } = {}
  ) {
    super(message);
    this.name = 'AuthApiError';
    this.status = status;
    this.locked = details.locked === true;
    this.remainingSeconds = details.remainingSeconds;
  }
}

/** Só 401/403 significam que o servidor recusou a sessão. Rede fora ou 5xx não. */
export function isSessionRejected(err: unknown): boolean {
  return err instanceof AuthApiError && (err.status === 401 || err.status === 403);
}

/** Corpo de erro do mock (`{ error }`); qualquer campo pode faltar. */
interface ErrorBody {
  error?: unknown;
  locked?: unknown;
  remainingSeconds?: unknown;
}

/** Lê o JSON sem quebrar: resposta vazia ou HTML (proxy, 502) vira `{}`. */
async function readBody(res: Response): Promise<Record<string, unknown>> {
  try {
    const data: unknown = await res.json();
    return data !== null && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Monta o `AuthApiError` de uma resposta não-ok, com a mensagem do servidor quando houver. */
function toApiError(res: Response, body: ErrorBody, fallback: string): AuthApiError {
  const message = typeof body.error === 'string' && body.error ? body.error : fallback;
  return new AuthApiError(message, res.status, {
    locked: body.locked === true,
    remainingSeconds: typeof body.remainingSeconds === 'number' ? body.remainingSeconds : undefined,
  });
}

/** Devolve o corpo de uma resposta ok ou lança `AuthApiError` com a mensagem do servidor. */
async function parseOrThrow<T>(res: Response, fallback: string): Promise<T> {
  const body = await readBody(res);
  if (!res.ok) throw toApiError(res, body, fallback);
  return body as T;
}

export const authApi = {
  async login(identifier: string, password: string, rememberMe: boolean): Promise<LoginResponse> {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password, rememberMe }),
    });

    return parseOrThrow<LoginResponse>(res, 'Erro ao realizar login.');
  },

  async reauthenticate(
    token: string,
    identifier: string,
    password: string,
    actionType: string,
    targetRole?: string
  ): Promise<ReauthResponse> {
    const res = await fetch('/api/auth/reauthenticate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ identifier, password, actionType, targetRole }),
    });

    return parseOrThrow<ReauthResponse>(res, 'Erro ao confirmar credenciais.');
  },

  async switchProfile(token: string, ticket: string): Promise<LoginResponse> {
    const res = await fetch('/api/auth/switch-profile', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ ticket }),
    });

    return parseOrThrow<LoginResponse>(res, 'Erro ao trocar de perfil no servidor.');
  },

  async updateSensitiveData(
    token: string,
    ticket: string,
    updates: { email?: string; phone?: string; newPassword?: string }
  ): Promise<{ success: boolean; user: AuthUser }> {
    const res = await fetch('/api/auth/sensitive-update', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ ticket, ...updates }),
    });

    return parseOrThrow<{ success: boolean; user: AuthUser }>(res, 'Erro ao atualizar dados sensíveis.');
  },

  async getMe(token: string): Promise<AuthUser> {
    const res = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new AuthApiError('Sessão expirada ou inválida.', res.status);
    }
    const data = await parseOrThrow<{ user: AuthUser }>(res, 'Sessão expirada ou inválida.');
    return data.user;
  },

  async logout(token: string): Promise<void> {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // offline logout fallback
    }
  },

  async forgotPassword(identifier: string): Promise<{ message: string }> {
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier }),
    });
    return parseOrThrow<{ message: string }>(res, 'Erro ao solicitar recuperação.');
  },

  async getAuditLogs(token: string): Promise<AuditLogItem[]> {
    const res = await fetch('/api/auth/audit-logs', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await parseOrThrow<{ logs?: AuditLogItem[] }>(res, 'Não autorizado.');
    return data.logs ?? [];
  },
};

