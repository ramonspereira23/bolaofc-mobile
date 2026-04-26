import { apiClient, isApiError } from '../index';

type MockFetch = jest.Mock<Promise<Response>, Parameters<typeof fetch>>;

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('apiClient', () => {
  let originalFetch: typeof fetch;
  let mockFetch: MockFetch;

  beforeEach(() => {
    originalFetch = global.fetch;
    mockFetch = jest.fn() as unknown as MockFetch;
    global.fetch = mockFetch as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('getJson: retorna o payload JSON em 200', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(200, { ok: true, items: [1, 2] }));

    const data = await apiClient.getJson<{ ok: boolean; items: number[] }>('/api/test');

    expect(data).toEqual({ ok: true, items: [1, 2] });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [, init] = mockFetch.mock.calls[0]!;
    expect(init?.method).toBe('GET');
  });

  it('getJson: lança ApiError com kind="unauthorized" em 401', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(401, { error: 'token inválido' }));

    expect.assertions(4);
    try {
      await apiClient.getJson('/api/me');
    } catch (err) {
      expect(isApiError(err)).toBe(true);
      if (isApiError(err)) {
        expect(err.kind).toBe('unauthorized');
        expect(err.status).toBe(401);
        expect(err.body).toEqual({ error: 'token inválido' });
      }
    }
  });

  it('postJson: serializa body JSON e define Content-Type', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(200, { id: 1 }));

    await apiClient.postJson('/api/groups', { body: { name: 'Grupo X' } });

    const [, init] = mockFetch.mock.calls[0]!;
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe(JSON.stringify({ name: 'Grupo X' }));
    const headers = init?.headers as Record<string, string>;
    expect(headers['Content-Type']).toBe('application/json');
    expect(headers['Accept']).toBe('application/json');
  });
});
