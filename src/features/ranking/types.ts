/** Linha do leaderboard do grupo (conceitual). */
export interface LeaderboardEntry {
  userId: string;
  name: string;
  /** Foto de perfil (API: `image` / `avatarUrl`). Já normalizada para o app. */
  avatarUrl?: string | null;
  /** Pontuação total do usuário no grupo/competição. */
  points: number;
  /** Posição 1-based. */
  position: number;
  /** Quantidade de palpites enviados (opcional). */
  betsCount?: number;
  /** Acertos de placar exato (opcional, se API expuser). */
  exactHits?: number;
  /**
   * Variação de posição desde a última rodada (+ = subiu no ranking, posição numérica menor).
   * Só exibido quando o backend enviar `previousPosition`, `rankDelta` ou equivalente.
   */
  rankDelta?: number;
  /** `true` quando a linha corresponde ao usuário autenticado. */
  isMe?: boolean;
}

export interface Leaderboard {
  groupId: string;
  groupName?: string;
  competitionId?: string;
  competitionName?: string;
  entries: LeaderboardEntry[];
  /** ISO 8601 da última atualização do ranking no servidor. */
  updatedAt?: string;
}
