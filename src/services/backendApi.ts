/**
 * Cliente HTTP do backend real (srv-lutheria), via proxy `/backend` do servidor do front.
 * Erros do backend seguem a RFC 9457 (application/problem+json).
 */

const BASE_PATH = '/backend';
const DEFAULT_TITLE = 'Erro no servidor';
const NETWORK_ERROR = 'Não foi possível falar com o servidor';

/** Erro de uma chamada ao backend. `status` 0 = sem resposta (rede ou servidor fora). */
export class BackendApiError extends Error {
  readonly status: number;
  readonly title: string;
  readonly detail?: string;
  readonly type?: string;
  readonly instance?: string;

  constructor(status: number, problem: { title: string; detail?: string; type?: string; instance?: string }) {
    super(problem.detail ?? problem.title);
    this.name = 'BackendApiError';
    this.status = status;
    this.title = problem.title;
    this.detail = problem.detail;
    this.type = problem.type;
    this.instance = problem.instance;
  }
}

export interface BackendRequestOptions {
  method?: string;
  /** Serializado como JSON. */
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

/** Lê o corpo como JSON sem quebrar: vazio vira `undefined`, inválido lança. */
function parseJson(text: string): unknown {
  return text ? JSON.parse(text) : undefined;
}

function toProblemError(status: number, text: string): BackendApiError {
  let body: unknown;
  try {
    body = parseJson(text);
  } catch {
    body = undefined;
  }
  const problem = body !== null && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  return new BackendApiError(status, {
    title: optionalString(problem.title) ?? DEFAULT_TITLE,
    detail: optionalString(problem.detail),
    type: optionalString(problem.type),
    instance: optionalString(problem.instance),
  });
}

/** Chama o backend em `/backend${path}`; devolve o JSON (ou `undefined` sem corpo) ou lança `BackendApiError`. */
export async function backendRequest<T>(path: string, options: BackendRequestOptions = {}): Promise<T> {
  if (!path.startsWith('/')) {
    throw new Error(`O caminho do backend deve começar com "/": ${path}`);
  }

  const hasBody = options.body !== undefined;
  let res: Response;
  try {
    res = await fetch(`${BASE_PATH}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json, application/problem+json',
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
      body: hasBody ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (err) {
    // Cancelamento (abort com qualquer motivo, timeout do chamador) é decisão do chamador, não falha de rede.
    if (options.signal?.aborted) throw err;
    throw new BackendApiError(0, { title: NETWORK_ERROR });
  }

  const text = await res.text();
  if (!res.ok) throw toProblemError(res.status, text);

  try {
    return parseJson(text) as T;
  } catch {
    throw new BackendApiError(res.status, { title: 'Resposta inválida do servidor' });
  }
}
