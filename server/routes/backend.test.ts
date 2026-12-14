import express from 'express';
import http, { type IncomingMessage, type Server, type ServerResponse } from 'http';
import type { AddressInfo } from 'net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readBackendConfig } from '../backend';
import { mountBackendRoutes, type BackendRouteOptions } from './backend';

// Backend falso em 127.0.0.1:0: nada de rede externa.
type Handler = (req: IncomingMessage, res: ServerResponse, body: Buffer) => void;

function listen(server: Server): Promise<string> {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      resolve(`http://127.0.0.1:${port}`);
    });
  });
}

function close(server: Server): Promise<void> {
  server.closeAllConnections();
  return new Promise((resolve) => server.close(() => resolve()));
}

/** Uma porta que estava livre e foi fechada: conexão recusada. */
async function refusedUrl(): Promise<string> {
  const server = http.createServer();
  const url = await listen(server);
  await close(server);
  return url;
}

async function fakeBackend(handler: Handler): Promise<{ url: string; server: Server }> {
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => handler(req, res, Buffer.concat(chunks)));
  });
  return { url: await listen(server), server };
}

/** App do front com a mesma ordem do server/index.ts: rotas do backend antes do express.json. */
async function frontApp(options: BackendRouteOptions): Promise<{ url: string; server: Server }> {
  const app = express();
  mountBackendRoutes(app, options);
  app.use(express.json({ limit: '10kb' }));
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Rota não encontrada' });
  });
  app.use((_req, res) => {
    res.type('html').send('<!doctype html><title>SPA</title>');
  });
  const server = http.createServer(app);
  return { url: await listen(server), server };
}

const servers: Server[] = [];
async function start(options: BackendRouteOptions): Promise<string> {
  const front = await frontApp(options);
  servers.push(front.server);
  return front.url;
}

let backend: { url: string; server: Server };

beforeAll(async () => {
  backend = await fakeBackend((req, res, body) => {
    if (req.url?.startsWith('/slow')) return; // nunca responde
    if (req.url === '/actuator/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status: 'UP' }));
      return;
    }
    if (req.url === '/down/actuator/health') {
      res.writeHead(503, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status: 'DOWN' }));
      return;
    }
    if (req.url === '/problem') {
      res.writeHead(409, { 'content-type': 'application/problem+json' });
      res.end(JSON.stringify({ title: 'Conflito', status: 409 }));
      return;
    }
    res.writeHead(201, { 'content-type': 'application/json', 'x-backend': 'sim' });
    res.end(
      JSON.stringify({
        method: req.method,
        url: req.url,
        authorization: req.headers.authorization ?? null,
        cookie: req.headers.cookie ?? null,
        forwardedFor: req.headers['x-forwarded-for'] ?? null,
        bodyLength: body.length,
      })
    );
  });
  servers.push(backend.server);
});

afterAll(async () => {
  await Promise.all(servers.map(close));
});

describe('proxy /backend', () => {
  it('ST-00.01 AC-1: repassa método, corpo > 10 kb, Authorization e devolve status/corpo do backend', async () => {
    const front = await start({ config: readBackendConfig({ BACKEND_URL: backend.url }) });
    const body = JSON.stringify({ foto: 'x'.repeat(50_000) });

    const res = await fetch(`${front}/backend/customers/1/instruments?ativo=true`, {
      method: 'POST',
      headers: { authorization: 'Bearer abc', 'content-type': 'application/json', cookie: 'sessao=front' },
      body,
    });

    expect(res.status).toBe(201);
    expect(res.headers.get('x-backend')).toBe('sim');
    expect(await res.json()).toEqual({
      method: 'POST',
      url: '/customers/1/instruments?ativo=true',
      authorization: 'Bearer abc',
      cookie: null,
      forwardedFor: expect.any(String),
      bodyLength: Buffer.byteLength(body),
    });
  });

  it('ST-00.01 AC-1: repassa a resposta de erro do backend sem alterar', async () => {
    const front = await start({ config: readBackendConfig({ BACKEND_URL: backend.url }) });
    const res = await fetch(`${front}/backend/problem`);
    expect(res.status).toBe(409);
    expect(res.headers.get('content-type')).toBe('application/problem+json');
    expect(await res.json()).toEqual({ title: 'Conflito', status: 409 });
  });

  it('ST-00.01: /backend sem barra vai para a raiz do backend', async () => {
    const front = await start({ config: readBackendConfig({ BACKEND_URL: backend.url }) });
    const res = await fetch(`${front}/backend`);
    expect(await res.json()).toMatchObject({ url: '/' });
  });

  it('ST-00.01 AC-2: sem BACKEND_URL responde 503 problem+json (não cai no SPA)', async () => {
    const front = await start({ config: readBackendConfig({}) });
    const res = await fetch(`${front}/backend/customers`);
    expect(res.status).toBe(503);
    expect(res.headers.get('content-type')).toContain('application/problem+json');
    expect(await res.json()).toMatchObject({ status: 503, title: 'Backend não configurado' });
  });

  it('ST-00.01 AC-3: backend recusando conexão → 502 sem URL interna', async () => {
    const down = await refusedUrl();
    const front = await start({ config: readBackendConfig({ BACKEND_URL: down }) });
    const res = await fetch(`${front}/backend/customers`);
    const text = await res.text();
    expect(res.status).toBe(502);
    expect(res.headers.get('content-type')).toContain('application/problem+json');
    expect(JSON.parse(text)).toMatchObject({ status: 502, title: 'Backend indisponível' });
    expect(text).not.toContain(new URL(down).port);
  });

  it('ST-00.01 AC-3: backend sem resposta além do timeout → 504', async () => {
    const front = await start({
      config: readBackendConfig({ BACKEND_URL: backend.url }),
      proxyTimeoutMs: 100,
    });
    const res = await fetch(`${front}/backend/slow`);
    expect(res.status).toBe(504);
    expect(await res.json()).toMatchObject({ status: 504, title: 'O backend não respondeu a tempo' });
  });

  it('ST-00.01 AC-3 (revisão #1): backend caindo no meio do corpo encerra a resposta ao navegador', async () => {
    const dying = await fakeBackend((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json', 'content-length': '1000' });
      res.write('{"parcial":');
      setTimeout(() => res.socket?.destroy(), 20);
    });
    servers.push(dying.server);
    const front = await start({ config: readBackendConfig({ BACKEND_URL: dying.url }) });

    const outcome = await Promise.race([
      fetch(`${front}/backend/x`).then(
        (res) => res.text().then(() => 'completa', () => 'encerrada'),
        () => 'encerrada'
      ),
      new Promise((resolve) => setTimeout(() => resolve('pendurada'), 2000)),
    ]);

    expect(outcome).toBe('encerrada');
  });

  it('ST-00.01 (revisão #5): cliente cancelando cancela a requisição ao backend', async () => {
    let backendSawClose!: () => void;
    const closed = new Promise<void>((resolve) => {
      backendSawClose = resolve;
    });
    const hanging = await fakeBackend((_req, res) => {
      res.on('close', () => backendSawClose());
    });
    servers.push(hanging.server);
    const front = await start({ config: readBackendConfig({ BACKEND_URL: hanging.url }) });

    const controller = new AbortController();
    const request = fetch(`${front}/backend/x`, { signal: controller.signal }).catch(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 100));
    controller.abort();
    await request;

    await expect(
      Promise.race([closed.then(() => 'cancelada'), new Promise((r) => setTimeout(() => r('pendurada'), 2000))])
    ).resolves.toBe('cancelada');
  });
});

describe('GET /api/backend-health', () => {
  it('ST-00.01 AC-4: backend no ar → up', async () => {
    const front = await start({
      config: readBackendConfig({ BACKEND_URL: backend.url, BACKEND_MANAGEMENT_URL: backend.url }),
    });
    const res = await fetch(`${front}/api/backend-health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ backend: 'up' });
  });

  it('ST-00.01 AC-4: actuator respondendo DOWN → down', async () => {
    const front = await start({
      config: readBackendConfig({ BACKEND_URL: backend.url, BACKEND_MANAGEMENT_URL: `${backend.url}/down` }),
    });
    expect(await (await fetch(`${front}/api/backend-health`)).json()).toEqual({ backend: 'down' });
  });

  it('ST-00.01 AC-4: actuator fora do ar → down', async () => {
    const front = await start({
      config: readBackendConfig({ BACKEND_URL: backend.url, BACKEND_MANAGEMENT_URL: await refusedUrl() }),
    });
    expect(await (await fetch(`${front}/api/backend-health`)).json()).toEqual({ backend: 'down' });
  });

  it('ST-00.01 AC-4: actuator sem resposta além do timeout → down', async () => {
    const front = await start({
      config: readBackendConfig({ BACKEND_URL: backend.url, BACKEND_MANAGEMENT_URL: `${backend.url}/slow` }),
      healthTimeoutMs: 100,
    });
    expect(await (await fetch(`${front}/api/backend-health`)).json()).toEqual({ backend: 'down' });
  });

  it('ST-00.01 AC-4: sem BACKEND_URL → unconfigured', async () => {
    const front = await start({ config: readBackendConfig({}) });
    expect(await (await fetch(`${front}/api/backend-health`)).json()).toEqual({ backend: 'unconfigured' });
  });
});
