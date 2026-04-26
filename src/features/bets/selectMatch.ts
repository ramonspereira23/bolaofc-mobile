import type { Match } from './types';

/**
 * Seleciona a "próxima partida" a partir de uma lista: preferimos partidas
 * com mercado aberto e, dentro delas, a que tem `kickoffAt` mais próximo.
 * Se ninguém tem mercado aberto mas há partidas futuras (pelo horário), caímos
 * na mais próxima do agora.
 */
export function pickNextMatch(matches: Match[], now: number = Date.now()): Match | null {
  const withKickoff = matches.filter((m) => Boolean(m.kickoffAt));
  if (withKickoff.length === 0) return null;

  const openFuture = withKickoff.filter(
    (m) => m.market.isOpen || new Date(m.kickoffAt).getTime() > now,
  );

  const pool = openFuture.length > 0 ? openFuture : withKickoff;
  const sorted = [...pool].sort(
    (a, b) => new Date(a.kickoffAt).getTime() - new Date(b.kickoffAt).getTime(),
  );
  return sorted[0] ?? null;
}
