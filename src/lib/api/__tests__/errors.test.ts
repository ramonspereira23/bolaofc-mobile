import { ApiError, getApiErrorMessage, isApiError, kindFromStatus } from '../errors';

describe('ApiError', () => {
  it('preserva kind/status/body na instância', () => {
    const err = new ApiError({
      kind: 'client',
      status: 400,
      message: 'falha',
      body: { error: 'nome já existe' },
    });
    expect(err).toBeInstanceOf(Error);
    expect(isApiError(err)).toBe(true);
    expect(err.kind).toBe('client');
    expect(err.status).toBe(400);
    expect(err.body).toEqual({ error: 'nome já existe' });
  });

  it('isApiError distingue ApiError de Error comum', () => {
    expect(isApiError(new Error('plain'))).toBe(false);
    expect(isApiError({ kind: 'network' })).toBe(false);
    expect(isApiError(null)).toBe(false);
  });
});

describe('kindFromStatus', () => {
  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [400, 'client'],
    [409, 'client'],
    [500, 'server'],
    [503, 'server'],
    [0, 'unknown'],
    [301, 'unknown'],
  ])('%d → %s', (status, expected) => {
    expect(kindFromStatus(status)).toBe(expected);
  });
});

describe('getApiErrorMessage', () => {
  it('usa body.error string quando presente', () => {
    const err = new ApiError({
      kind: 'client',
      status: 400,
      message: 'fallback',
      body: { error: 'Nome é obrigatório' },
    });
    expect(getApiErrorMessage(err)).toBe('Nome é obrigatório');
  });

  it('usa body.error.message quando body.error é objeto', () => {
    const err = new ApiError({
      kind: 'client',
      status: 409,
      message: 'fallback',
      body: { error: { code: 'conflict', message: 'E-mail já em uso' } },
    });
    expect(getApiErrorMessage(err)).toBe('E-mail já em uso');
  });

  it('usa body.message quando error ausente', () => {
    const err = new ApiError({
      kind: 'client',
      status: 400,
      message: 'fallback',
      body: { message: 'Falhou' },
    });
    expect(getApiErrorMessage(err)).toBe('Falhou');
  });

  it('faz fallback para mensagem por kind quando body é string vazia/ null', () => {
    const network = new ApiError({
      kind: 'network',
      status: 0,
      message: 'x',
      body: null,
    });
    expect(getApiErrorMessage(network)).toMatch(/conexão/i);

    const timeout = new ApiError({ kind: 'timeout', status: 0, message: 'x' });
    expect(getApiErrorMessage(timeout)).toMatch(/servidor demorou/i);

    const unauthorized = new ApiError({ kind: 'unauthorized', status: 401, message: 'x' });
    expect(getApiErrorMessage(unauthorized)).toMatch(/sessão expirou/i);

    const server = new ApiError({ kind: 'server', status: 500, message: 'x' });
    expect(getApiErrorMessage(server)).toMatch(/instabilidade/i);
  });

  it('unknown cai para error.message quando existe, senão genérico', () => {
    const withMsg = new ApiError({ kind: 'unknown', status: 0, message: 'custom' });
    expect(getApiErrorMessage(withMsg)).toBe('custom');
    const withoutMsg = new ApiError({ kind: 'unknown', status: 0, message: '' });
    expect(getApiErrorMessage(withoutMsg)).toMatch(/erro inesperado/i);
  });
});
