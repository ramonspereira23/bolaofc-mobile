/**
 * Regras de pontuação de palpites (paridade com `palpiteiros/src/lib/scoring.ts`).
 *
 * - 4 pts: acertou resultado (W/D/L) **e** placar exato.
 * - 2 pts: acertou resultado **e** gols de **apenas um** dos times.
 * - 1 pt : acertou **apenas** o resultado (errou os dois placares).
 * - 0 pts: não acertou o resultado.
 *
 * Mantido idêntico ao backend para que `{total} pts` exibido no mobile
 * combine exatamente com o que o web calcula na `RoundPredictionsMatrix`.
 */

export type GuessPoints = 0 | 1 | 2 | 4;

export function isResultCorrect(
  guessHome: number,
  guessAway: number,
  realHome: number,
  realAway: number,
): boolean {
  return Math.sign(guessHome - guessAway) === Math.sign(realHome - realAway);
}

export function calculateGuessScore(
  guessHome: number,
  guessAway: number,
  realHome: number,
  realAway: number,
): GuessPoints {
  if (!isResultCorrect(guessHome, guessAway, realHome, realAway)) return 0;
  if (guessHome === realHome && guessAway === realAway) return 4;
  const homeMatches = guessHome === realHome;
  const awayMatches = guessAway === realAway;
  return homeMatches !== awayMatches ? 2 : 1;
}

/**
 * Retorna os pontos aplicáveis a uma célula da matriz — `null` quando
 * a partida ainda não tem resultado final ou quando o palpite está oculto
 * (mercado aberto, etc.). Útil para somar totais por participante.
 */
export function scoreForCell(
  guess: { homeScore: number | null; awayScore: number | null } | null | undefined,
  result: { homeScore: number; awayScore: number } | null | undefined,
): GuessPoints | null {
  if (!result) return null;
  if (!guess || guess.homeScore == null || guess.awayScore == null) return null;
  return calculateGuessScore(
    guess.homeScore,
    guess.awayScore,
    result.homeScore,
    result.awayScore,
  );
}
