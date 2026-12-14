import { afterEach, describe, expect, it, vi } from 'vitest';
import { BackendApiError, backendRequest } from './backendApi';

function stubFetch(response: Response | (() => Promise<Response>)) {
  const fn = vi.fn(async () => (typeof response === 'function' ? response() : response));
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('backendRequest', () => {
  it('ST-00.01 AC-5a: chama /backend + caminho, com JSON no corpo', async () => {
    const fetchMock = stubFetch(new Response(JSON.stringify({ id: '1' }), { status: 201 }));

    await backendRequest('/customers', {
      method: 'POST',
      body: { name: 'Ana' },
      headers: { Authorization: 'Bearer t' },
    });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/backend/customers');
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ name: 'Ana' }));
    expect(init.headers).toMatchObject({
      'Content-Type': 'application/json',
      Authorization: 'Bearer t',
    });
  });

  it('ST-00.01 AC-5a: sem corpo não envia Content-Type e usa GET', async () => {
    const fetchMock = stubFetch(new Response('[]', { status: 200 }));
    await backendRequest('/products');
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
    expect(init.headers).not.toHaveProperty('Content-Type');
  });

  it('ST-00.01: rejeita caminho sem barra inicial', async () => {
    stubFetch(new Response('{}'));
    await expect(backendRequest('customers')).rejects.toThrow(/\//);
  });

  it('ST-00.01 AC-5b: devolve o JSON da resposta 2xx', async () => {
    stubFetch(new Response(JSON.stringify([{ id: 'p1' }]), { status: 200 }));
    await expect(backendRequest<{ id: string }[]>('/products')).resolves.toEqual([{ id: 'p1' }]);
  });

  it('ST-00.01 AC-5b: 204 e corpo vazio devolvem undefined', async () => {
    stubFetch(new Response(null, { status: 204 }));
    await expect(backendRequest('/customers/1', { method: 'DELETE' })).resolves.toBeUndefined();
    stubFetch(new Response('', { status: 200 }));
    await expect(backendRequest('/x')).resolves.toBeUndefined();
  });

  it('ST-00.01 AC-5c: resposta problem+json vira BackendApiError com os campos', async () => {
    stubFetch(
      new Response(
        JSON.stringify({
          type: 'https://luthieria/erros/cpf-duplicado',
          title: 'CPF já cadastrado',
          status: 409,
          detail: 'Já existe um cliente com este CPF.',
          instance: '/customers',
        }),
        { status: 409, headers: { 'Content-Type': 'application/problem+json' } }
      )
    );

    const err = await backendRequest('/customers').catch((e: unknown) => e);

    expect(err).toBeInstanceOf(BackendApiError);
    expect(err).toMatchObject({
      status: 409,
      title: 'CPF já cadastrado',
      detail: 'Já existe um cliente com este CPF.',
      type: 'https://luthieria/erros/cpf-duplicado',
      instance: '/customers',
      message: 'Já existe um cliente com este CPF.',
    });
  });

  it('ST-00.01 AC-5c: erro com corpo não-JSON usa o título padrão e o status real', async () => {
    stubFetch(new Response('<html>Bad Gateway</html>', { status: 502 }));
    const err = await backendRequest('/customers').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(BackendApiError);
    expect(err).toMatchObject({ status: 502, title: 'Erro no servidor', detail: undefined });
  });

  it('ST-00.01 AC-5d: falha de rede vira BackendApiError com status 0', async () => {
    stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    const err = await backendRequest('/customers').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(BackendApiError);
    expect(err).toMatchObject({ status: 0, message: 'Não foi possível falar com o servidor' });
  });

  it('ST-00.01: cancelamento pelo chamador não vira erro de rede', async () => {
    const controller = new AbortController();
    controller.abort();
    const abort = controller.signal.reason as DOMException;
    stubFetch(() => Promise.reject(abort));
    await expect(backendRequest('/customers', { signal: controller.signal })).rejects.toBe(abort);
  });

  it('ST-00.01 (revisão #4): abort com motivo próprio é relançado como está', async () => {
    const controller = new AbortController();
    controller.abort('usuário saiu da tela');
    stubFetch(() => Promise.reject(controller.signal.reason));
    await expect(backendRequest('/customers', { signal: controller.signal })).rejects.toBe('usuário saiu da tela');
  });

  it('ST-00.01 (revisão #4): AbortSignal.timeout do chamador não vira erro de rede', async () => {
    const signal = AbortSignal.abort(new DOMException('Tempo esgotado', 'TimeoutError'));
    stubFetch(() => Promise.reject(signal.reason));
    const err = await backendRequest('/customers', { signal }).catch((e: unknown) => e);
    expect(err).not.toBeInstanceOf(BackendApiError);
    expect(err).toMatchObject({ name: 'TimeoutError' });
  });

  it('ST-00.01: 2xx com corpo que não é JSON vira BackendApiError', async () => {
    stubFetch(new Response('ok', { status: 200 }));
    const err = await backendRequest('/customers').catch((e: unknown) => e);
    expect(err).toMatchObject({ status: 200, title: 'Resposta inválida do servidor' });
  });
});
