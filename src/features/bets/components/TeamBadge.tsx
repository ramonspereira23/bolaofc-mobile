/**
 * Badge circular do escudo do time.
 *
 * Mantém a API pública histórica do `TeamBadge`, mas a implementação foi
 * centralizada em `components/ui/TeamLogo` para que tanto SVG quanto
 * imagens raster sejam tratadas de forma consistente em todo o app.
 */
import { TeamLogo } from '../../../components/ui/TeamLogo';

export interface TeamBadgeProps {
  name: string;
  shortName?: string;
  logoUrl?: string | null;
  /** Tamanho do círculo em pixels. Padrão: 28. */
  size?: number;
}

export function TeamBadge(props: TeamBadgeProps) {
  return <TeamLogo {...props} />;
}
