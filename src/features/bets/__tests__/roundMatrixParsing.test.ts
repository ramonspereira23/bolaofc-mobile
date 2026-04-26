import { __betsMatrixTestUtils } from '../betsApi';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('round matrix parsing', () => {
  it('hydrates from top-level array using participantId + matchId', () => {
    const matches = __betsMatrixTestUtils.normalizeMatrixMatches([
      {
        id: 'm1',
        homeTeam: { id: 'h1', name: 'Home 1' },
        awayTeam: { id: 'a1', name: 'Away 1' },
      },
    ]);

    __betsMatrixTestUtils.hydrateGuessesFromTopLevel(
      {
        guesses: [{ participantId: 'u1', matchId: 'm1', homeScore: 2, awayScore: 1 }],
      },
      matches,
    );

    expect(matches[0]?.guessesByParticipantId?.u1?.homeScore).toBe(2);
    expect(matches[0]?.guessesByParticipantId?.u1?.awayScore).toBe(1);
  });

  it('hydrates from participant buckets without matchId by index fallback', () => {
    const matches = __betsMatrixTestUtils.normalizeMatrixMatches([
      {
        id: 'm1',
        homeTeam: { id: 'h1', name: 'Home 1' },
        awayTeam: { id: 'a1', name: 'Away 1' },
      },
      {
        id: 'm2',
        homeTeam: { id: 'h2', name: 'Home 2' },
        awayTeam: { id: 'a2', name: 'Away 2' },
      },
    ]);

    __betsMatrixTestUtils.hydrateGuessesFromTopLevel(
      {
        participants: [
          {
            id: 'u2',
            guesses: [{ home: 1, away: 0 }, { home: 0, away: 0 }],
          },
        ],
      },
      matches,
    );

    expect(matches[0]?.guessesByParticipantId?.u2?.homeScore).toBe(1);
    expect(matches[0]?.guessesByParticipantId?.u2?.awayScore).toBe(0);
    expect(matches[1]?.guessesByParticipantId?.u2?.homeScore).toBe(0);
    expect(matches[1]?.guessesByParticipantId?.u2?.awayScore).toBe(0);
  });

  it('normalizes alternate score field names', () => {
    const cell = __betsMatrixTestUtils.normalizeCell({
      goalsHome: 3,
      goalsAway: 2,
      submitted: true,
    });

    expect(cell.homeScore).toBe(3);
    expect(cell.awayScore).toBe(2);
    expect(cell.hasGuess).toBe(true);
  });
});
