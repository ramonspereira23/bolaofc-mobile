/**
 * Formata a diferença de tempo em milissegundos como "encerrado",
 * "Nmin", "Nh Nmin" ou "Nd Nh" (dependendo da granularidade).
 */
export function formatCountdown(diffMs: number): string {
  if (!Number.isFinite(diffMs)) return 'encerrado';
  if (diffMs <= 0) return 'encerrado';

  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}min`;
  return `${minutes}min`;
}
