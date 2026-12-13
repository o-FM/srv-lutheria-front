import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { BACKEND, HOST, PORT, SWEEP_INTERVAL_MS, isProd } from './config';
import { securityHeaders } from './http';
import { authRouter } from './routes/auth';
import { mountBackendRoutes } from './routes/backend';
import { sweepSessions } from './sessions';
import { sweepAttempts } from './rateLimit';

// Varre sessões, tickets e contadores expirados (antes cresciam sem limite).
function sweepExpired(): void {
  const now = Date.now();
  sweepSessions(now);
  sweepAttempts(now);
}

/** Express com o mock de auth e o SPA (Vite em dev, dist/ em produção). */
export async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  // Atrás de proxy, defina TRUST_PROXY (ex.: "1") para req.ip usar o X-Forwarded-For.
  app.set('trust proxy', process.env.TRUST_PROXY ?? false);
  app.use(securityHeaders);
  // Antes do express.json: o proxy repassa o corpo intacto (e sem o limite de 10 kb).
  mountBackendRoutes(app, { config: BACKEND });
  app.use(express.json({ limit: '10kb' }));

  app.use('/api/auth', authRouter);

  // Qualquer outra rota de API: JSON 404 (não cai no index.html do SPA)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Rota não encontrada' });
  });

  // ---------------- VITE MIDDLEWARE SETUP ----------------
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve('dist/index.html'));
    });
  }

  // Error handler final: JSON genérico, sem stack trace para o cliente.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
        ? err.status
        : 500;
    if (status >= 500) console.error('[Luthieria OS] Erro interno:', err);
    if (res.headersSent) return;
    // 4xx do body-parser (JSON malformado, corpo grande demais) mantém o status.
    res.status(status).json({ error: status >= 500 ? 'Erro interno' : 'Requisição inválida' });
  });

  setInterval(sweepExpired, SWEEP_INTERVAL_MS).unref();

  app.listen(PORT, HOST, () => {
    console.log(`[Luthieria OS] Server running at http://${HOST}:${PORT}`);
    console.log(
      BACKEND.backendUrl
        ? `[Luthieria OS] Proxy /backend → ${BACKEND.backendUrl.origin}${BACKEND.backendUrl.pathname.replace(/\/$/, '')}`
        : '[Luthieria OS] Backend não configurado (mock)'
    );
  });
}
