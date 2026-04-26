import { formatCountdown } from '../formatCountdown';

describe('formatCountdown', () => {
  it('retorna "encerrado" para diff <= 0', () => {
    expect(formatCountdown(0)).toBe('encerrado');
    expect(formatCountdown(-1)).toBe('encerrado');
    expect(formatCountdown(-60_000)).toBe('encerrado');
  });

  it('retorna Nmin quando < 1h', () => {
    expect(formatCountdown(60_000)).toBe('1min');
    expect(formatCountdown(45 * 60_000)).toBe('45min');
    expect(formatCountdown(59 * 60_000)).toBe('59min');
  });

  it('retorna Nh Nmin quando < 1d', () => {
    expect(formatCountdown(60 * 60_000)).toBe('1h 0min');
    expect(formatCountdown((2 * 60 + 35) * 60_000)).toBe('2h 35min');
    expect(formatCountdown(23 * 60 * 60_000)).toBe('23h 0min');
  });

  it('retorna Nd Nh quando >= 1d', () => {
    expect(formatCountdown(24 * 60 * 60_000)).toBe('1d 0h');
    expect(formatCountdown(26 * 60 * 60_000)).toBe('1d 2h');
    expect(formatCountdown(72 * 60 * 60_000)).toBe('3d 0h');
  });

  it('protege contra NaN/Infinity', () => {
    expect(formatCountdown(Number.NaN)).toBe('encerrado');
    expect(formatCountdown(Number.POSITIVE_INFINITY)).toBe('encerrado');
  });
});
