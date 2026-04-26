/**
 * Shapes de rodada/partida/palpite. Mapeados contra o que tipicamente sai de
 * `GET /api/meus-palpites` no backend `palpiteiros`. Ajuste aqui quando o
 * contrato real for confirmado (ver `docs/ENDPOINTS-BACKEND.md`).
 */

export interface Team {
  id: string;
  name: string;
  shortName?: string;
  /** URL pública do logo (PNG/SVG). Pode ser `undefined`. */
  logoUrl?: string | null;
}

export interface Match {
  id: string;
  round: number;
  /** Data de início da partida em ISO 8601. */
  kickoffAt: string;
  home: Team;
  away: Team;
  /** Placar final quando disponível (após encerramento). */
  finalScore?: { home: number; away: number } | null;
  /** Estado do mercado para palpite. */
  market: {
    isOpen: boolean;
    /** Instante em que o mercado fecha (ISO 8601). */
    closesAt?: string | null;
  };
}

export interface Bet {
  matchId: string;
  homeScore: number | null;
  awayScore: number | null;
  /** Data ISO da última atualização do palpite. */
  updatedAt?: string;
}

export interface Round {
  /** Número da rodada (ex.: 1, 2, 3…). */
  number: number;
  /** Nome amigável (ex.: "Rodada 7"). */
  label: string;
  competitionId?: string;
  competitionName?: string;
  matches: Match[];
  /** Palpites já enviados do usuário nesta rodada. */
  bets: Bet[];
}

export interface SaveGuessesInput {
  groupId: string;
  roundNumber: number;
  guesses: { matchId: string; homeScore: number; awayScore: number }[];
}

export interface RoundMatrixParticipant {
  id: string;
  name: string;
  avatarUrl?: string | null;
  isMe?: boolean;
}

export interface RoundMatrixGuessCell {
  homeScore: number | null;
  awayScore: number | null;
  hasGuess?: boolean;
  locked?: boolean;
}

export interface RoundMatrixMatch {
  id: string;
  kickoffAt: string;
  home: Team;
  away: Team;
  marketOpen?: boolean;
  /**
   * Placar final quando a partida já terminou (API envia `result`). Usado pelo
   * mobile para calcular os pontos de cada palpite na matriz da rodada.
   */
  result?: { homeScore: number; awayScore: number } | null;
  guessesByParticipantId: Record<string, RoundMatrixGuessCell>;
}

export interface RoundMatrix {
  round: number;
  groupName?: string;
  competitionName?: string;
  othersGuessesConcealed?: boolean;
  participants: RoundMatrixParticipant[];
  matches: RoundMatrixMatch[];
}
