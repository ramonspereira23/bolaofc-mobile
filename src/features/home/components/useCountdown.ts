/**
 * Hook de contagem regressiva "grande" para a Home (formato `1D 23H 45M`).
 *
 * Atualiza com intervalo adaptativo: mais frequente quando faltam menos de
 * 2h para o alvo (1s), senão a cada 30s — equilíbrio entre precisão e bateria.
 * Retorna `null` quando o alvo é inválido ou já expirou.
 */
import { useEffect, useState } from 'react';

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  /** Total em ms — útil para detectar `<= 0`. */
  diffMs: number;
}

const TWO_H_MS = 2 * 60 * 60 * 1000;
const LONG_TICK_MS = 30_000;
const SHORT_TICK_MS = 1000;

export function useCountdown(target: Date | string | null | undefined): CountdownParts | null {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!target) return;
    const targetMs = target instanceof Date ? target.getTime() : new Date(target).getTime();
    if (!Number.isFinite(targetMs)) return;

    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const clear = () => {
      if (timeoutId != null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    const tick = () => {
      setNow(Date.now());
      const diff = targetMs - Date.now();
      if (diff <= 0) return;
      const nextMs = diff < TWO_H_MS ? SHORT_TICK_MS : LONG_TICK_MS;
      clear();
      timeoutId = setTimeout(tick, nextMs);
    };

    tick();

    return () => {
      clear();
    };
  }, [target]);

  if (!target) return null;
  const targetMs = target instanceof Date ? target.getTime() : new Date(target).getTime();
  if (!Number.isFinite(targetMs)) return null;
  const diffMs = targetMs - now;
  if (diffMs <= 0) return { days: 0, hours: 0, minutes: 0, diffMs };

  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  return { days, hours, minutes, diffMs };
}

export function formatCountdownBig(parts: CountdownParts | null): string {
  if (!parts || parts.diffMs <= 0) return '—';
  const { days, hours, minutes } = parts;
  if (days > 0) return `${days}D ${pad(hours)}H ${pad(minutes)}M`;
  if (hours > 0) return `${hours}H ${pad(minutes)}M`;
  return `${minutes}M`;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}
