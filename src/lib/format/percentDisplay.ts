/** Limite superior inclusivo para tratar valor como fração (0–1), com folga a float. */
const FRACTION_UPPER = 1.000001;

/**
 * Converte `aproveitamento` (ou similar) para pontos percentuais inteiros na UI.
 *
 * O backend pode enviar **fração** (0–1, ex.: `0.58` → 58%) ou **percentual**
 * (0–100, ex.: `60` → 60%). Valores acima de 1 (fora da faixa de fração) usam-se
 * diretamente como percentual.
 */
export function percentPointsForDisplay(value: number): number {
  if (value >= 0 && value <= FRACTION_UPPER) {
    return Math.round(value * 100);
  }
  return Math.round(value);
}

export function formatPercentForDisplay(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return `${percentPointsForDisplay(value)}%`;
}
