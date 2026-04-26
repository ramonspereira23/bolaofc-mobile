/**
 * Tipos que espelham os endpoints do backend para o fluxo de palpites retroativos:
 *
 * - `GET /api/me/pending-retroactive`
 * - `GET /api/groups/:id/retroactive-guesses/pending`
 * - `POST /api/groups/:id/retroactive-guesses/respond`
 *
 * Não implementamos o fluxo de *admin propondo* no mobile (`/proposals`,
 * `/eligible-rounds`, `/eligible-matches`) porque é uma área de gestão do
 * grupo tipicamente usada na web; expomos apenas os readers para diagnóstico.
 */

export interface PendingRetroactiveSummary {
  totalPending: number;
  groups: {
    groupId: string;
    groupName: string;
    groupSlug: string;
    pendingCount: number;
    pendingRoundsCount: number;
    minRoundNumber: number;
  }[];
}

export interface PendingRetroactiveGuessItem {
  id: string;
  matchId: string;
  homeScore: number;
  awayScore: number;
  proposedAt: string | null;
  proposedBy: { name: string };
  match: {
    matchDate: string;
    matchTime: string | null;
    homeTeam: { name: string; shortName: string | null };
    awayTeam: { name: string; shortName: string | null };
    result: { homeScore: number; awayScore: number } | null;
  };
}

export interface PendingRetroactiveRound {
  roundId: string;
  roundNumber: number;
  roundName: string | null;
  guesses: PendingRetroactiveGuessItem[];
}

export interface PendingRetroactiveForGroup {
  pendingCount: number;
  rounds: PendingRetroactiveRound[];
}

export interface RespondRetroactiveInput {
  groupId: string;
  roundId: string;
  action: 'accept' | 'reject';
  reason?: string;
}

export interface RespondRetroactiveResult {
  success: boolean;
  message?: string;
  acceptedCount?: number;
  rejectedCount?: number;
}
