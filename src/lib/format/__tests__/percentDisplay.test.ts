import { formatPercentForDisplay, percentPointsForDisplay } from '../percentDisplay';

describe('percentDisplay', () => {
  it('trata fração 0–1', () => {
    expect(percentPointsForDisplay(0)).toBe(0);
    expect(percentPointsForDisplay(0.58)).toBe(58);
    expect(percentPointsForDisplay(1)).toBe(100);
  });

  it('trata percentual 0–100+', () => {
    expect(percentPointsForDisplay(60)).toBe(60);
    expect(percentPointsForDisplay(100)).toBe(100);
  });

  it('formata null/NaN como traço', () => {
    expect(formatPercentForDisplay(null)).toBe('—');
    expect(formatPercentForDisplay(undefined)).toBe('—');
    expect(formatPercentForDisplay(Number.NaN)).toBe('—');
  });
});
