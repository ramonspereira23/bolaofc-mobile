import { notifyUnauthorized, onUnauthorized } from '../unauthorized';

describe('onUnauthorized / notifyUnauthorized', () => {
  const cleanups: (() => void)[] = [];

  afterEach(() => {
    while (cleanups.length > 0) {
      const off = cleanups.pop();
      off?.();
    }
  });

  function register(handler: () => void) {
    cleanups.push(onUnauthorized(handler));
  }

  it('chama handlers registrados', () => {
    const handler = jest.fn();
    register(handler);
    notifyUnauthorized();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('permite desinscrição', () => {
    const a = jest.fn();
    const offA = onUnauthorized(a);
    notifyUnauthorized();
    expect(a).toHaveBeenCalledTimes(1);
    offA();
    notifyUnauthorized();
    expect(a).toHaveBeenCalledTimes(1);
  });

  it('não reentra quando um handler dispara outro notify (previne loop)', () => {
    const outer = jest.fn(() => {
      notifyUnauthorized();
    });
    register(outer);
    notifyUnauthorized();
    expect(outer).toHaveBeenCalledTimes(1);
  });

  it('handler que lança não derruba os demais', () => {
    const good = jest.fn();
    const bad = jest.fn(() => {
      throw new Error('boom');
    });
    register(bad);
    register(good);
    expect(() => notifyUnauthorized()).not.toThrow();
    expect(good).toHaveBeenCalledTimes(1);
  });
});
