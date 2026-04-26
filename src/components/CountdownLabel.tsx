import { useEffect, useState } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';

import { formatCountdown } from '../lib/datetime/formatCountdown';

/**
 * Exibe uma contagem regressiva textual (ex.: "2h 35min") atualizando a cada
 * minuto. Se o alvo já passou, mostra "encerrado".
 */
export function CountdownLabel({
  targetIso,
  style,
  prefix,
}: {
  targetIso: string | null | undefined;
  style?: StyleProp<TextStyle>;
  prefix?: string;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!targetIso) return;
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, [targetIso]);

  if (!targetIso) return null;
  const target = new Date(targetIso).getTime();
  const diff = target - now;
  const label = formatCountdown(diff);
  return (
    <Text style={style}>
      {prefix ? `${prefix} ` : ''}
      {label}
    </Text>
  );
}
