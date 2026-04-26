import { calculateGuessScore, scoreForCell } from '..';

describe('calculateGuessScore', () => {
  it('returns 4 for exact score', () => {
    expect(calculateGuessScore(2, 1, 2, 1)).toBe(4);
    expect(calculateGuessScore(0, 0, 0, 0)).toBe(4);
  });

  it('returns 2 when result correct and exactly one side matches', () => {
    expect(calculateGuessScore(2, 1, 2, 0)).toBe(2);
    expect(calculateGuessScore(0, 2, 1, 2)).toBe(2);
  });

  it('returns 1 when result correct but neither side matches', () => {
    expect(calculateGuessScore(2, 1, 3, 0)).toBe(1);
    expect(calculateGuessScore(0, 0, 1, 1)).toBe(1);
  });

  it('returns 0 when result is wrong', () => {
    expect(calculateGuessScore(1, 1, 2, 1)).toBe(0);
    expect(calculateGuessScore(3, 0, 0, 1)).toBe(0);
  });
});

describe('scoreForCell', () => {
  it('returns null when there is no result yet', () => {
    expect(scoreForCell({ homeScore: 1, awayScore: 1 }, null)).toBeNull();
  });

  it('returns null when guess is missing or partial', () => {
    const result = { homeScore: 2, awayScore: 1 };
    expect(scoreForCell(null, result)).toBeNull();
    expect(scoreForCell(undefined, result)).toBeNull();
    expect(scoreForCell({ homeScore: null, awayScore: 1 }, result)).toBeNull();
    expect(scoreForCell({ homeScore: 2, awayScore: null }, result)).toBeNull();
  });

  it('delegates to calculateGuessScore otherwise', () => {
    expect(scoreForCell({ homeScore: 2, awayScore: 1 }, { homeScore: 2, awayScore: 1 })).toBe(4);
    expect(scoreForCell({ homeScore: 2, awayScore: 1 }, { homeScore: 0, awayScore: 3 })).toBe(0);
  });
});
