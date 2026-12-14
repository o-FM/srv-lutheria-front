// Proxy `/backend/*` para o backend real e `GET /api/backend-health`.
// Montar ANTES do express.json: o corpo precisa chegar intacto (fotos passam de 10 kb).
import http from 'http';
import https from 'https';
import { pipeline } from 'stream';
import type { Express, Request, RequestHandler, Response } from 'express';
import {
  buildTargetUrl,
  classifyHealth,
  pathForLog,
  proxyRequestHeaders,
  proxyResponseHeaders,
  type BackendConfig,
  type BackendHealth,
} from '../backend';
import { asyncHandler } from '../http';

export interface BackendRouteOptions {
  config: BackendConfig;
  /** Tempo sem resposta do backend antes do 504. */
  proxyTimeoutMs?: number;
  /** Tempo máximo da consulta ao actuator. */
  healthTimeoutMs?: number;
}

const PROXY_TIMEOUT_MS = 10_000;
const HEALTH_TIMEOUT_MS = 3_000;

/** Erro no formato RFC 9457, o mesmo que o backend usa. */
function sendProblem(res: Response, status: number, title: string, detail: string): void {
  res
    .status(status)
    .set('Content-Type', 'application/problem+json')
    .end(JSON.stringify({ type: 'about:blank', title, status, detail }));
}

function createProxy(backendUrl: URL | null, timeoutMs: number): RequestHandler {
  return (req: Request, res: Response) => {
    if (!backendUrl) {
      sendProblem(res, 503, 'Backend não configurado', 'Defina BACKEND_URL para usar o backend real.');
      return;
    }

    let target: URL;
    try {
      target = buildTargetUrl(backendUrl, req.url);
    } catch {
      sendProblem(res, 400, 'Caminho inválido', 'O caminho pedido não pertence ao backend.');
      return;
    }

    const transport = target.protocol === 'https:' ? https : http;
    const upstream = transport.request(target, {
      method: req.method,
      headers: proxyRequestHeaders(req.headers, {
        target,
        clientIp: req.ip ?? req.socket.remoteAddress ?? '',
        protocol: req.protocol,
      }),
    });

    let timedOut = false;
    upstream.setTimeout(timeoutMs, () => {
      timedOut = true;
      upstream.destroy();
    });

    // Só método, caminho (token do portal mascarado) e causa: sem corpo, cabeçalhos nem a URL do backend.
    const logFailure = (cause: string): void => {
      console.warn(`[Luthieria OS] Proxy /backend falhou: ${req.method} ${pathForLog(target.pathname)} → ${cause}`);
    };

    upstream.on('response', (backendRes) => {
      res.writeHead(backendRes.statusCode ?? 502, proxyResponseHeaders(backendRes.headers));
      // pipeline (e não pipe): se o backend cair no meio do corpo, encerra a resposta ao navegador.
      pipeline(backendRes, res, (err) => {
        if (err) logFailure('resposta interrompida');
      });
    });

    upstream.on('error', (err: NodeJS.ErrnoException) => {
      // Cliente desistiu: nada a responder.
      if (res.destroyed) return;
      logFailure(timedOut ? 'timeout' : err.code ?? 'erro');
      if (res.headersSent) {
        res.destroy();
      } else if (timedOut) {
        sendProblem(res, 504, 'O backend não respondeu a tempo', 'Tente de novo em instantes.');
      } else {
        sendProblem(res, 502, 'Backend indisponível', 'Não foi possível conectar ao backend.');
      }
    });

    // Navegador abortou ou caiu antes do fim: cancela a requisição ao backend.
    res.on('close', () => {
      if (!res.writableFinished) upstream.destroy();
    });

    req.pipe(upstream);
  };
}

function createHealthHandler(config: BackendConfig, timeoutMs: number): RequestHandler {
  return asyncHandler(async (_req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store');
    let backend: BackendHealth = 'unconfigured';
    if (config.backendUrl) {
      try {
        const health = await fetch(buildTargetUrl(config.managementUrl, '/actuator/health'), {
          signal: AbortSignal.timeout(timeoutMs),
        });
        const body: unknown = await health.json().catch(() => null);
        backend = classifyHealth(health.status, body);
      } catch {
        backend = 'down';
      }
    }
    res.json({ backend });
  });
}

/** Monta o proxy e o health no app (antes do express.json e do SPA). */
export function mountBackendRoutes(app: Express, options: BackendRouteOptions): void {
  const { config } = options;
  app.use('/backend', createProxy(config.backendUrl, options.proxyTimeoutMs ?? PROXY_TIMEOUT_MS));
  app.get('/api/backend-health', createHealthHandler(config, options.healthTimeoutMs ?? HEALTH_TIMEOUT_MS));
}
