import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthApiError, authApi, isSessionRejected } from './authApi';

function stubFetchStatus(status: number): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ error: 'x' }), { status })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('isSessionRejected', () => {
  it('é verdadeiro só para 401 e 403', () => {
    expect(isSessionRejected(new AuthApiError('x', 401))).toBe(true);
    expect(isSessionRejected(new AuthApiError('x', 403))).toBe(true);
    expect(isSessionRejected(new AuthApiError('x', 500))).toBe(false);
    expect(isSessionRejected(new AuthApiError('x', 404))).toBe(false);
  });

  it('é falso para erro de rede e valores que não são AuthApiError', () => {
    expect(isSessionRejected(new TypeError('Failed to fetch'))).toBe(false);
    expect(isSessionRejected(new Error('x'))).toBe(false);
    expect(isSessionRejected(undefined)).toBe(false);
  });
});

describe('authApi.getMe', () => {
  it('lança AuthApiError com o status quando o servidor recusa o token', async () => {
    stubFetchStatus(401);
    const err = await authApi.getMe('t').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AuthApiError);
    expect(isSessionRejected(err)).toBe(true);
  });

  it('erro 5xx não conta como sessão recusada', async () => {
    stubFetchStatus(503);
    const err = await authApi.getMe('t').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AuthApiError);
    expect((err as AuthApiError).status).toBe(503);
    expect(isSessionRejected(err)).toBe(false);
  });

  it('falha de rede não conta como sessão recusada', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    const err = await authApi.getMe('t').catch((e: unknown) => e);
    expect(isSessionRejected(err)).toBe(false);
  });

  it('resposta HTML (proxy/erro do servidor) vira AuthApiError, não erro de parse', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>502</html>', { status: 502 })),
    );
    const err = await authApi.getMe('t').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AuthApiError);
    expect((err as AuthApiError).status).toBe(502);
  });

  it('devolve o usuário quando a sessão é válida', async () => {
    const user = { id: 'u1', name: 'A', email: 'a@b.c', maskedCpf: '', phone: '', role: 'luthier' };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ user }), { status: 200 })),
    );
    await expect(authApi.getMe('t')).resolves.toEqual(user);
  });
});

describe('authApi.login', () => {
  it('conta bloqueada: AuthApiError traz locked e remainingSeconds do servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: 'Bloqueada', locked: true, remainingSeconds: 840 }), {
            status: 429,
          }),
      ),
    );
    const err = await authApi.login('a@b.c', 'x', false).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AuthApiError);
    expect(err).toMatchObject({ status: 429, message: 'Bloqueada', locked: true, remainingSeconds: 840 });
  });

  it('erro sem corpo JSON usa a mensagem padrão', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })));
    const err = await authApi.login('a@b.c', 'x', false).catch((e: unknown) => e);
    expect(err).toMatchObject({ status: 500, message: 'Erro ao realizar login.', locked: false });
  });
});
