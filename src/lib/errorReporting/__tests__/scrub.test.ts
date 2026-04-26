import * as Sentry from '@sentry/react-native';

import { captureException, captureMessage, setErrorReportingUser } from '..';

describe('errorReporting', () => {
  beforeEach(() => {
    (Sentry.captureException as jest.Mock).mockClear();
    (Sentry.captureMessage as jest.Mock).mockClear();
    (Sentry.setUser as jest.Mock).mockClear();
  });

  it('never throws when backend is disabled (no DSN)', () => {
    expect(() => captureException(new Error('boom'), { foo: 1 })).not.toThrow();
    expect(() => captureMessage('oi', { bar: 2 })).not.toThrow();
    expect(() => setErrorReportingUser({ id: 'u1', email: 'u@ex.com' })).not.toThrow();
    expect(() => setErrorReportingUser(null)).not.toThrow();
  });

  it('masks token/password keys in the context even when backend is disabled', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      captureException(new Error('x'), {
        accessToken: 'abc',
        password: 'hunter2',
        refreshToken: 'xyz',
        safe: 'ok',
      });
      const call = spy.mock.calls.at(-1);
      expect(call).toBeDefined();
      const ctx = call?.[2] as Record<string, unknown>;
      expect(ctx.accessToken).toBe('[redacted]');
      expect(ctx.password).toBe('[redacted]');
      expect(ctx.refreshToken).toBe('[redacted]');
      expect(ctx.safe).toBe('ok');
    } finally {
      spy.mockRestore();
    }
  });
});
