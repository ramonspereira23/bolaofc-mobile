export interface CompetitionOption {
  id: string;
  /** Texto usado nos pickers (ex.: "Brasileirão 2026"). */
  label: string;
  name: string;
  season: number;
  isActive?: boolean;
}

export interface CompetitionMatchCountMap {
  /** Chave é o `competitionId`; valor é a quantidade de jogos no banco. */
  [competitionId: string]: number;
}
