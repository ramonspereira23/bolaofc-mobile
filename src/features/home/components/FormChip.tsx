/**
 * Chip de FORMA — mostra variação da posição no ranking.
 *
 * - `rankDelta > 0` → subindo (success, ícone `trending-up`).
 * - `rankDelta < 0` → caindo (danger, ícone `trending-down`).
 * - `rankDelta === 0` → estável (secondary, ícone `remove`).
 */
import { AppChip, type AppChipTone } from '../../../components/ui';
import { fmt, t } from '../../../i18n/pt-BR';

export interface FormChipProps {
  rankDelta: number;
}

export function FormChip({ rankDelta }: FormChipProps) {
  const { tone, icon, label } = resolve(rankDelta);
  return (
    <AppChip tone={tone} icon={icon}>
      {label}
    </AppChip>
  );
}

function resolve(rankDelta: number): {
  tone: AppChipTone;
  icon: 'trending-up' | 'trending-down' | 'remove';
  label: string;
} {
  if (rankDelta > 0) {
    return {
      tone: 'success',
      icon: 'trending-up',
      label: fmt(t.home.premium.formUp, { delta: rankDelta }),
    };
  }
  if (rankDelta < 0) {
    return {
      tone: 'danger',
      icon: 'trending-down',
      label: fmt(t.home.premium.formDown, { delta: rankDelta }),
    };
  }
  return {
    tone: 'secondary',
    icon: 'remove',
    label: t.home.premium.formFlat,
  };
}
