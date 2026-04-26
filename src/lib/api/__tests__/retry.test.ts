/**
 * Testes de retry/backoff do cliente HTTP.
 *
 * Estratégia:
 * - Mockar `global.fetch` para devolver sequências controladas (erros
 *   transitórios seguidos ou não de sucesso).
 * - Usar fake timers para "encurtar" os backoff sem atrasar a suite.
 * - Converter a rejeição em valor capturado (`.catch(e => e)`) para que o
 *   test runner nunca veja um "unhandled rejection" durante o flush.
 * - Validar que cada tentativa chama `fetch` exatamente uma vez e que o
 *   orquestrador respeita a política descrita em `client.ts`:
 *     * GET → retenta em network/timeout/502/503/504 (até 2 retries).
 *     * POST/PATCH/DELETE → NUNCA retenta por padrão (evita duplicar palpites).
 *     * `retry: false` é opt-out absoluto.
 *     * `retry: true` em POST só retenta se chamador escolheu explicitamente.
 */

import { ApiError, DEFAULT_RETRY_DELAYS_MS, apiClient, isApiError } from '../index';

type MockFetch = jest.Mock<Promise<Response>, Parameters<typeof fetch>>;

function jsonResponse(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function networkError(): Error {
  return new TypeError('Network request failed');
}

const DELAY_0 = DEFAULT_RETRY_DELAYS_MS[0] ?? 500;
const DELAY_1 = DEFAULT_RETRY_DELAYS_MS[1] ?? 1500;

/**
 * Avança os fake timers **e** drena microtasks entre cada tick. Essencial
 * porque o orquestrador faz várias cadeias de await (fetch → body → throw
 * → catch → sleep); sem isso, o backoff roda antes de a resposta chegar.
 */
async function flush(ms: number): Promise<void> {
  await jest.advanceTimersByTimeAsync(ms);
}

/**
 * Encapsula a promise em um wrapper que nunca rejeita: retorna
 * `{ ok: true, value }` em sucesso e `{ ok: false, error }` em falha.
 * Evita `UnhandledPromiseRejection` durante os awaits de fake timers.
 */
type Settled<T> = { ok: true; value: T } | { ok: false; error: unknown };
function settle<T>(promise: Promise<T>): Promise<Settled<T>> {
  return promise.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  );
}

function assertApiError(settled: Settled<unknown>): ApiError {
  if (settled.ok) {
    throw new Error('esperava rejeição, recebeu sucesso');
  }
  expect(isApiError(settled.error)).toBe(true);
  return settled.error as ApiError;
}

describe('apiClient — retry/backoff', () => {
  let originalFetch: typeof fetch;
  let mockFetch: MockFetch;

  beforeEach(() => {
    jest.useFakeTimers();
    originalFetch = global.fetch;
    mockFetch = jest.fn() as unknown as MockFetch;
    global.fetch = mockFetch as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.useRealTimers();
  });

  it('GET: retenta em 503 e retorna sucesso na segunda tentativa', async () => {
    mockFetch
      .mockResolvedValueOnce(jsonResponse(503, { error: 'indisponível' }))
      .mockResolvedValueOnce(jsonResponse(200, { ok: true }));

    const out = settle(apiClient.getJson<{ ok: boolean }>('/api/home'));
    await flush(DELAY_0);

    const res = await out;
    expect(res).toEqual({ ok: true, value: { ok: true } });
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('GET: retenta em erro de rede e sucesso na terceira tentativa', async () => {
    mockFetch
      .mockRejectedValueOnce(networkError())
      .mockRejectedValueOnce(networkError())
      .mockResolvedValueOnce(jsonResponse(200, { users: [1, 2, 3] }));

    const out = settle(apiClient.getJson<{ users: number[] }>('/api/ranking'));
    await flush(DELAY_0);
    await flush(DELAY_1);

    const res = await out;
    expect(res).toEqual({ ok: true, value: { users: [1, 2, 3] } });
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it('GET: após 2 retries sem sucesso, lança ApiError preservando causa (5xx)', async () => {
    mockFetch
      .mockResolvedValueOnce(jsonResponse(504, { error: 't1' }))
      .mockResolvedValueOnce(jsonResponse(504, { error: 't2' }))
      .mockResolvedValueOnce(jsonResponse(504, { error: 'final' }));

    const out = settle(apiClient.getJson('/api/bets'));
    await flush(DELAY_0);
    await flush(DELAY_1);

    const err = assertApiError(await out);
    expect(err.status).toBe(504);
    expect(err.kind).toBe('server');
    expect(err.method).toBe('GET');
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it('GET: NÃO retenta em 500 (não está na whitelist transitória)', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(500, { error: 'bug' }));

    const out = settle(apiClient.getJson('/api/groups'));
    await flush(0);

    const err = assertApiError(await out);
    expect(err.status).toBe(500);
    expect(err.kind).toBe('server');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('GET: NÃO retenta em 400 / 404 (erros de cliente)', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(404, { error: 'não encontrado' }));

    const out = settle(apiClient.getJson('/api/groups/xyz'));
    await flush(0);

    const err = assertApiError(await out);
    expect(err.status).toBe(404);
    expect(err.kind).toBe('not_found');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('GET: `retry: false` desabilita o retry (opt-out explícito)', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(503, { error: 'x' }));

    const out = settle(apiClient.getJson('/api/home', { retry: false }));
    await flush(0);

    const err = assertApiError(await out);
    expect(err.status).toBe(503);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('POST: não retenta por padrão, mesmo em 503', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(503, { error: 'x' }));

    const out = settle(apiClient.postJson('/api/groups', { body: { name: 'G' } }));
    await flush(0);

    const err = assertApiError(await out);
    expect(err.status).toBe(503);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('POST: não retenta por padrão em erro de rede', async () => {
    mockFetch.mockRejectedValueOnce(networkError());

    const out = settle(apiClient.postJson('/api/groups', { body: { name: 'G' } }));
    await flush(0);

    const err = assertApiError(await out);
    expect(err.kind).toBe('network');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('PATCH / DELETE: não retentam por padrão', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(503));
    const out1 = settle(apiClient.patchJson('/api/profile', { body: {} }));
    await flush(0);
    expect(assertApiError(await out1).status).toBe(503);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    mockFetch.mockResolvedValueOnce(jsonResponse(503));
    const out2 = settle(apiClient.deleteJson('/api/groups/1'));
    await flush(0);
    expect(assertApiError(await out2).status).toBe(503);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('POST: opt-in via `retry: true` retenta com defaults', async () => {
    mockFetch
      .mockResolvedValueOnce(jsonResponse(502))
      .mockResolvedValueOnce(jsonResponse(200, { ok: true }));

    const out = settle(
      apiClient.postJson<{ ok: boolean }>('/api/webhooks/replay', {
        body: { id: 1 },
        retry: true,
      }),
    );
    await flush(DELAY_0);

    expect(await out).toEqual({ ok: true, value: { ok: true } });
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('`retry: { attempts: 0 }` desliga o retry', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(503));
    const out = settle(apiClient.getJson('/api/home', { retry: { attempts: 0 } }));
    await flush(0);
    expect(assertApiError(await out).status).toBe(503);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('`retry: { attempts: 1, delaysMs: [100] }` respeita config custom', async () => {
    mockFetch
      .mockResolvedValueOnce(jsonResponse(503))
      .mockResolvedValueOnce(jsonResponse(200, { fresh: true }));

    const out = settle(
      apiClient.getJson<{ fresh: boolean }>('/api/ranking', {
        retry: { attempts: 1, delaysMs: [100] },
      }),
    );
    await flush(100);

    expect(await out).toEqual({ ok: true, value: { fresh: true } });
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('attempts > MAX_RETRY_ATTEMPTS é truncado para 2', async () => {
    mockFetch
      .mockResolvedValueOnce(jsonResponse(503))
      .mockResolvedValueOnce(jsonResponse(503))
      .mockResolvedValueOnce(jsonResponse(503))
      .mockResolvedValueOnce(jsonResponse(200, { ok: true }));

    const out = settle(apiClient.getJson('/api/home', { retry: { attempts: 999 } }));
    await flush(DELAY_0);
    await flush(DELAY_1);

    expect(assertApiError(await out).status).toBe(503);
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it('erro final continua sendo ApiError (contrato preservado)', async () => {
    mockFetch
      .mockResolvedValueOnce(jsonResponse(503))
      .mockResolvedValueOnce(jsonResponse(503))
      .mockResolvedValueOnce(jsonResponse(503));

    const out = settle(apiClient.getJson('/api/home'));
    await flush(DELAY_0);
    await flush(DELAY_1);

    const err = assertApiError(await out);
    expect(err.kind).toBe('server');
    expect(err.status).toBe(503);
    expect(err.method).toBe('GET');
  });
});
