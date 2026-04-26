import { pickNextMatch } from '../selectMatch';
import type { Match } from '../types';

function match(partial: Partial<Match> & { id: string; kickoffAt: string }): Match {
  return {
    id: partial.id,
    round: partial.round ?? 1,
    kickoffAt: partial.kickoffAt,
    home: partial.home ?? { id: 'h', name: 'Home' },
    away: partial.away ?? { id: 'a', name: 'Away' },
    finalScore: partial.finalScore ?? null,
    market: partial.market ?? { isOpen: true, closesAt: partial.kickoffAt },
  };
}

describe('pickNextMatch', () => {
  const NOW = new Date('2026-04-22T12:00:00Z').getTime();

  it('retorna null quando não há partidas', () => {
    expect(pickNextMatch([], NOW)).toBeNull();
  });

  it('escolhe partida futura com mercado aberto mais próxima', () => {
    const farOpen = match({
      id: 'far',
      kickoffAt: '2026-04-23T20:00:00Z',
      market: { isOpen: true, closesAt: '2026-04-23T20:00:00Z' },
    });
    const nearOpen = match({
      id: 'near',
      kickoffAt: '2026-04-22T16:00:00Z',
      market: { isOpen: true, closesAt: '2026-04-22T16:00:00Z' },
    });
    const pastClosed = match({
      id: 'past',
      kickoffAt: '2026-04-22T08:00:00Z',
      market: { isOpen: false, closesAt: '2026-04-22T08:00:00Z' },
    });
    expect(pickNextMatch([farOpen, nearOpen, pastClosed], NOW)?.id).toBe('near');
  });

  it('ignora partidas fechadas no passado ao haver futuras abertas', () => {
    const closedPast = match({
      id: 'closed',
      kickoffAt: '2026-04-22T08:00:00Z',
      market: { isOpen: false, closesAt: '2026-04-22T08:00:00Z' },
    });
    const future = match({
      id: 'future',
      kickoffAt: '2026-04-22T18:00:00Z',
      market: { isOpen: true, closesAt: '2026-04-22T18:00:00Z' },
    });
    expect(pickNextMatch([closedPast, future], NOW)?.id).toBe('future');
  });

  it('caí na partida mais próxima do agora quando nenhuma está aberta/futura', () => {
    const earlyClosed = match({
      id: 'early',
      kickoffAt: '2026-04-21T10:00:00Z',
      market: { isOpen: false, closesAt: '2026-04-21T10:00:00Z' },
    });
    const lateClosed = match({
      id: 'late',
      kickoffAt: '2026-04-22T08:00:00Z',
      market: { isOpen: false, closesAt: '2026-04-22T08:00:00Z' },
    });
    expect(pickNextMatch([earlyClosed, lateClosed], NOW)?.id).toBe('early');
  });
});
