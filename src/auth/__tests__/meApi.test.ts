/**
 * Teste da fonte única de verdade para `GET /api/me`.
 *
 * Garante que o helper compartilhado (`fetchAuthenticatedUser`) atinge o
 * endpoint correto via `apiClient` e devolve o payload tipado como
 * `AuthUser`. O teste também protege contra alterações acidentais no path,
 * método ou content-type esperados.
 */

import { fetchAuthenticatedUser } from '../meApi';

type MockFetch = jest.Mock<Promise<Response>, Parameters<typeof fetch>>;

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('fetchAuthenticatedUser', () => {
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

  it('faz GET /api/me e devolve o AuthUser do backend', async () => {
    const payload = {
      id: 'u1',
      email: 'user@example.com',
      name: 'Usuário',
      image: null,
    };
    mockFetch.mockResolvedValueOnce(jsonResponse(200, payload));

    const user = await fetchAuthenticatedUser();

    expect(user).toEqual(payload);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0]!;
    expect(String(url)).toMatch(/\/api\/me$/);
    expect(init?.method).toBe('GET');
    const headers = init?.headers as Record<string, string>;
    expect(headers['Accept']).toBe('application/json');
  });

  it('propaga ApiError em 401 sem mascarar o erro', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(401, { error: 'sem sessão' }));

    await expect(fetchAuthenticatedUser()).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
      kind: 'unauthorized',
    });
  });
});
