/**
 * Contratos expostos por `GET /api/home/stats` do backend `palpiteiros`.
 *
 * O backend retorna objetos potencialmente nulos (ex.: quando não há
 * competição configurada). Modelamos aqui com opcionais explícitos para que a
 * tela de Home possa decidir entre "carregar", "mostrar KPI" ou "estado
 * vazio" sem tentar acessar caminhos indefinidos.
 */

export interface HomeMatchTeam {
  name: string;
  shortName: string;
  logoUrl: string | null;
}

export interface HomeTopMatch {
  id: string;
  homeTeam: HomeMatchTeam;
  awayTeam: HomeMatchTeam;
  /** ISO 8601 do `matchDate`. */
  matchDate: string;
  matchTime: string | null;
  guess: { homeScore: number; awayScore: number } | null;
}

export interface HomeCurrentRound {
  round: number;
  /** ISO do prazo para palpitar; pode ser `null` quando não houver agenda. */
  deadline: string | null;
  serverNow: string;
  marketIsOpen: boolean;
  topMatches: HomeTopMatch[];
}

export interface HomeKpis {
  position: number;
  totalPoints: number;
  avgPerRound: number;
  /** `UP` | `DOWN` | `SAME` | `NEW`. */
  variation: 'UP' | 'DOWN' | 'SAME' | 'NEW' | string;
  variationDelta: number;
  /** Fração (0–1) ou percentual (0–100), conforme resposta do backend. */
  aproveitamento: number;
  correctCount: number;
  totalPlayed: number;
}

export interface HomeHighlights {
  mito: { name: string; image: string | null; points: number } | null;
  zebra: { name: string; image: string | null; points: number } | null;
  partidaMaisAcertada:
    | { homeName: string; awayName: string; result: string; pctAcerto: number }
    | null;
}

export interface HomeStats {
  kpis: HomeKpis | null;
  currentRound: HomeCurrentRound | null;
  totalRounds?: number;
  highlights: HomeHighlights | null;
}
