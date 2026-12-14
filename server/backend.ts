// Conexão com o backend real (srv-lutheria): configuração, URL de destino e cabeçalhos do proxy.
// Só funções puras; o roteamento fica em routes/backend.ts.
import type { IncomingHttpHeaders, OutgoingHttpHeaders } from 'http';

export interface BackendConfig {
  /** Base do proxy `/backend/*`. `null` = backend não configurado (só o mock). */
  backendUrl: URL | null;
  /** Base do actuator. No perfil prod do backend, a porta de gestão (8081) é separada da API. */
  managementUrl: URL;
}

export type BackendHealth = 'up' | 'down' | 'unconfigured';

const DEFAULT_MANAGEMENT_URL = 'http://localhost:8081';

// RFC 9110 §7.6.1: não atravessam um proxy.
const HOP_BY_HOP = [
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
];

function parseHttpUrl(name: string, value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    // Sem o valor na mensagem: a URL pode carregar credenciais.
    throw new Error(`${name} inválida: use uma URL http(s), ex.: http://localhost:8080`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`${name} inválida: use uma URL http(s), ex.: http://localhost:8080`);
  }
  url.pathname = url.pathname.replace(/\/+$/, '');
  url.search = '';
  url.hash = '';
  return url;
}

/** Lê `BACKEND_URL` e `BACKEND_MANAGEMENT_URL`; lança erro claro se forem inválidas. */
export function readBackendConfig(env: Record<string, string | undefined>): BackendConfig {
  const backend = env.BACKEND_URL?.trim();
  const management = env.BACKEND_MANAGEMENT_URL?.trim();
  return {
    backendUrl: backend ? parseHttpUrl('BACKEND_URL', backend) : null,
    managementUrl: parseHttpUrl('BACKEND_MANAGEMENT_URL', management || DEFAULT_MANAGEMENT_URL),
  };
}

/**
 * URL no backend para o caminho recebido (já sem o prefixo `/backend`).
 * Concatena em vez de resolver com `new URL(path, base)`, que trataria `//host` como outra origem.
 */
export function buildTargetUrl(base: URL, path: string): URL {
  const basePath = base.pathname.replace(/\/+$/, '');
  const relative = path.startsWith('/') ? path : `/${path}`;
  const target = new URL(`${base.origin}${basePath}${relative}`);
  if (target.origin !== base.origin) {
    throw new Error('Caminho fora do backend');
  }
  return target;
}

/** Remove os hop-by-hop, inclusive os que o próprio `Connection` lista. */
function withoutHopByHop(headers: IncomingHttpHeaders): OutgoingHttpHeaders {
  const listed = String(headers.connection ?? '')
    .split(',')
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
  const drop = new Set([...HOP_BY_HOP, ...listed]);
  const result: OutgoingHttpHeaders = {};
  for (const [name, value] of Object.entries(headers)) {
    if (value !== undefined && !drop.has(name.toLowerCase())) result[name] = value;
  }
  return result;
}

export interface ProxyRequestContext {
  target: URL;
  /** IP do cliente já resolvido pelo Express (respeita `trust proxy`). */
  clientIp: string;
  protocol: string;
}

/** Cabeçalhos de encaminhamento que só o proxy pode definir (o backend confia neles vindo de localhost). */
function isForwardingHeader(name: string): boolean {
  return name.startsWith('x-forwarded-') || name === 'forwarded' || name === 'x-real-ip';
}

/** Cabeçalhos repassados ao backend. Cookies são do front e não seguem. */
export function proxyRequestHeaders(headers: IncomingHttpHeaders, ctx: ProxyRequestContext): OutgoingHttpHeaders {
  const result = withoutHopByHop(headers);
  delete result.cookie;
  // Descarta os do navegador e define os próprios: senão seriam forjáveis (IP, porta, prefixo).
  for (const name of Object.keys(result)) {
    if (isForwardingHeader(name.toLowerCase())) delete result[name];
  }
  result['x-forwarded-for'] = ctx.clientIp;
  result['x-forwarded-proto'] = ctx.protocol;
  if (headers.host) result['x-forwarded-host'] = headers.host;
  result.host = ctx.target.host;
  return result;
}

/** Cabeçalhos da resposta do backend devolvidos ao navegador. */
export function proxyResponseHeaders(headers: IncomingHttpHeaders): OutgoingHttpHeaders {
  return withoutHopByHop(headers);
}

/** Caminho seguro para log: o token do portal do cliente é a credencial de acesso e vira `***`. */
export function pathForLog(pathname: string): string {
  return pathname.replace(/(\/portal\/orders\/)[^/]+/, '$1***');
}

/** Lê a resposta de `/actuator/health`: só 200 com `status: "UP"` conta como no ar. */
export function classifyHealth(status: number, body: unknown): 'up' | 'down' {
  const isUp =
    status === 200 &&
    body !== null &&
    typeof body === 'object' &&
    (body as { status?: unknown }).status === 'UP';
  return isUp ? 'up' : 'down';
}
