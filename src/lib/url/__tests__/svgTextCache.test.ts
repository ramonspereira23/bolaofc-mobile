import { __resetSvgCacheForTests, fetchSvgText } from '../svgTextCache';

const SVG_SAMPLE =
  '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';
// `fetchSvgText` sanitiza (remove prolog XML, DOCTYPE, comentários etc.)
// antes de cachear — o valor retornado NÃO é idêntico ao body cru.
const SANITIZED_SAMPLE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';

function createFetchMock(impl: () => Promise<Response>): jest.Mock {
  return jest.fn(impl);
}

function makeResponse(init: {
  status: number;
  body: string;
  contentType?: string;
}): Response {
  const headers = new Headers();
  if (init.contentType) headers.set('content-type', init.contentType);
  return new Response(init.body, { status: init.status, headers });
}

describe('fetchSvgText', () => {
  const originalFetch = global.fetch;
  beforeEach(() => {
    __resetSvgCacheForTests();
  });
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('returns svg text on 200 with valid content-type', async () => {
    global.fetch = createFetchMock(async () =>
      makeResponse({ status: 200, body: SVG_SAMPLE, contentType: 'image/svg+xml' }),
    );
    const text = await fetchSvgText('https://example.test/a.svg');
    expect(text).toBe(SANITIZED_SAMPLE);
  });

  it('accepts svg body even if content-type is generic xml', async () => {
    global.fetch = createFetchMock(async () =>
      makeResponse({ status: 200, body: SVG_SAMPLE, contentType: 'application/xml' }),
    );
    const text = await fetchSvgText('https://example.test/b.svg');
    expect(text).toBe(SANITIZED_SAMPLE);
  });

  it('throws on non-200', async () => {
    global.fetch = createFetchMock(async () =>
      makeResponse({ status: 404, body: '', contentType: 'text/html' }),
    );
    await expect(fetchSvgText('https://example.test/missing.svg')).rejects.toThrow(
      /HTTP 404/,
    );
  });

  it('throws when body is not svg', async () => {
    global.fetch = createFetchMock(async () =>
      makeResponse({ status: 200, body: '<html></html>', contentType: 'text/html' }),
    );
    await expect(fetchSvgText('https://example.test/wrong.svg')).rejects.toThrow();
  });

  it('deduplicates concurrent fetches', async () => {
    const fetchMock = createFetchMock(async () =>
      makeResponse({ status: 200, body: SVG_SAMPLE, contentType: 'image/svg+xml' }),
    );
    global.fetch = fetchMock;
    const [a, b] = await Promise.all([
      fetchSvgText('https://example.test/dedup.svg'),
      fetchSvgText('https://example.test/dedup.svg'),
    ]);
    expect(a).toBe(SANITIZED_SAMPLE);
    expect(b).toBe(SANITIZED_SAMPLE);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('invalidates cache after failure', async () => {
    let call = 0;
    global.fetch = createFetchMock(async () => {
      call += 1;
      if (call === 1) {
        return makeResponse({ status: 500, body: '', contentType: 'text/html' });
      }
      return makeResponse({
        status: 200,
        body: SVG_SAMPLE,
        contentType: 'image/svg+xml',
      });
    });
    await expect(fetchSvgText('https://example.test/retry.svg')).rejects.toThrow();
    const text = await fetchSvgText('https://example.test/retry.svg');
    expect(text).toBe(SANITIZED_SAMPLE);
  });
});
