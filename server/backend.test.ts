import { describe, expect, it } from 'vitest';
import {
  buildTargetUrl,
  classifyHealth,
  pathForLog,
  proxyRequestHeaders,
  proxyResponseHeaders,
  readBackendConfig,
} from './backend';

describe('readBackendConfig', () => {
  it('ST-00.01: sem BACKEND_URL o proxy fica desligado e o actuator usa o padrão 8081', () => {
    const config = readBackendConfig({});
    expect(config.backendUrl).toBeNull();
    expect(config.managementUrl.href).toBe('http://localhost:8081/');
  });

  it('ST-00.01: BACKEND_URL vazia conta como não definida', () => {
    expect(readBackendConfig({ BACKEND_URL: '  ' }).backendUrl).toBeNull();
  });

  it('ST-00.01: normaliza a barra final de BACKEND_URL e BACKEND_MANAGEMENT_URL', () => {
    const config = readBackendConfig({
      BACKEND_URL: 'http://localhost:8080/',
      BACKEND_MANAGEMENT_URL: 'http://localhost:9000/gestao/',
    });
    expect(config.backendUrl?.href).toBe('http://localhost:8080/');
    expect(config.managementUrl.pathname).toBe('/gestao');
  });

  it.each(['localhost:8080', 'ftp://localhost', 'não é url'])(
    'ST-00.01: rejeita BACKEND_URL que não é http(s): %s',
    (value) => {
      expect(() => readBackendConfig({ BACKEND_URL: value })).toThrow(/BACKEND_URL/);
    }
  );

  it('ST-00.01: rejeita BACKEND_MANAGEMENT_URL inválida', () => {
    expect(() => readBackendConfig({ BACKEND_MANAGEMENT_URL: 'x' })).toThrow(/BACKEND_MANAGEMENT_URL/);
  });

  it('ST-00.01: a mensagem de erro não repete o valor (pode conter credenciais)', () => {
    expect(() => readBackendConfig({ BACKEND_URL: 'segredo123' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('segredo123') })
    );
  });
});

describe('buildTargetUrl', () => {
  const base = new URL('http://localhost:8080');

  it('ST-00.01 AC-1: monta a URL de destino sem o prefixo, com query', () => {
    expect(buildTargetUrl(base, '/customers?search=ana&page=2').href).toBe(
      'http://localhost:8080/customers?search=ana&page=2'
    );
  });

  it('ST-00.01: caminho vazio ou "/" vai para a raiz do backend', () => {
    expect(buildTargetUrl(base, '').href).toBe('http://localhost:8080/');
    expect(buildTargetUrl(base, '/').href).toBe('http://localhost:8080/');
  });

  it('ST-00.01: respeita o caminho base de BACKEND_URL', () => {
    const withPath = readBackendConfig({ BACKEND_URL: 'http://localhost:8080/api/' }).backendUrl!;
    expect(buildTargetUrl(withPath, '/customers').href).toBe('http://localhost:8080/api/customers');
  });

  it.each(['//evil.com/x', '/../../etc', '/%2e%2e/%2e%2e/x', '/\\evil.com', '/@evil.com'])(
    'ST-00.01: nunca muda host nem porta: %s',
    (path) => {
      const target = buildTargetUrl(base, path);
      expect(target.origin).toBe('http://localhost:8080');
    }
  );
});

describe('proxyRequestHeaders', () => {
  const target = new URL('http://localhost:8080/customers');

  it('ST-00.01 AC-1: filtra cabeçalhos hop-by-hop e cookie, mantém Authorization, adiciona X-Forwarded-*', () => {
    const headers = proxyRequestHeaders(
      {
        host: '127.0.0.1:3000',
        authorization: 'Bearer abc',
        'content-type': 'application/json',
        'content-length': '42',
        connection: 'keep-alive, x-custom-hop',
        'keep-alive': 'timeout=5',
        'x-custom-hop': '1',
        'proxy-authorization': 'Basic x',
        te: 'trailers',
        upgrade: 'websocket',
        cookie: 'sessao=front',
        'x-forwarded-for': '6.6.6.6',
      },
      { target, clientIp: '10.0.0.7', protocol: 'http' }
    );

    expect(headers).toMatchObject({
      host: 'localhost:8080',
      authorization: 'Bearer abc',
      'content-type': 'application/json',
      'content-length': '42',
      'x-forwarded-for': '10.0.0.7',
      'x-forwarded-proto': 'http',
      'x-forwarded-host': '127.0.0.1:3000',
    });
    for (const removed of ['connection', 'keep-alive', 'x-custom-hop', 'proxy-authorization', 'te', 'upgrade', 'cookie']) {
      expect(headers).not.toHaveProperty(removed);
    }
  });

  it('ST-00.01 (revisão #2): descarta cabeçalhos de encaminhamento vindos do navegador', () => {
    const headers = proxyRequestHeaders(
      {
        host: '127.0.0.1:3000',
        'x-forwarded-port': '443',
        'x-forwarded-prefix': '/admin',
        'x-forwarded-server': 'evil',
        forwarded: 'for=6.6.6.6;proto=https',
        'x-real-ip': '6.6.6.6',
      },
      { target, clientIp: '10.0.0.7', protocol: 'http' }
    );
    for (const removed of ['x-forwarded-port', 'x-forwarded-prefix', 'x-forwarded-server', 'forwarded', 'x-real-ip']) {
      expect(headers).not.toHaveProperty(removed);
    }
    expect(headers['x-forwarded-for']).toBe('10.0.0.7');
  });
});

describe('pathForLog', () => {
  it('ST-00.01 (revisão #3): mascara o token do portal do cliente', () => {
    expect(pathForLog('/portal/orders/FNDR-1042-LS')).toBe('/portal/orders/***');
    expect(pathForLog('/portal/orders/FNDR-1042-LS/quote/approve')).toBe('/portal/orders/***/quote/approve');
    expect(pathForLog('/api/portal/orders/abc')).toBe('/api/portal/orders/***');
  });

  it('ST-00.01 (revisão #3): mantém os demais caminhos', () => {
    expect(pathForLog('/customers/123/instruments')).toBe('/customers/123/instruments');
    expect(pathForLog('/portal/orders')).toBe('/portal/orders');
  });
});

describe('proxyResponseHeaders', () => {
  it('ST-00.01 AC-1: devolve os cabeçalhos do backend sem os hop-by-hop', () => {
    const headers = proxyResponseHeaders({
      'content-type': 'application/problem+json',
      'content-length': '10',
      connection: 'close',
      'transfer-encoding': 'chunked',
      location: '/customers/1',
    });
    expect(headers).toEqual({
      'content-type': 'application/problem+json',
      'content-length': '10',
      location: '/customers/1',
    });
  });
});

describe('classifyHealth', () => {
  it('ST-00.01 AC-4: 200 com status UP é "up"', () => {
    expect(classifyHealth(200, { status: 'UP' })).toBe('up');
  });

  it.each([
    [503, { status: 'DOWN' }],
    [200, { status: 'DOWN' }],
    [200, { status: 'OUT_OF_SERVICE' }],
    [200, null],
    [200, 'UP'],
    [404, { status: 'UP' }],
  ])('ST-00.01 AC-4: %s %j é "down"', (status, body) => {
    expect(classifyHealth(status, body)).toBe('down');
  });
});
