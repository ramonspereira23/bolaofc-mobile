/**
 * Monta `source` do `<Image />` com suporte a Bearer quando a imagem está no
 * mesmo origin da API (comum em rotas protegidas ou storage por trás do app).
 */
import { getAccessTokenSync } from '../../auth/secureTokenStorage';
import { env } from '../env';
import { resolvePublicAssetUrl } from './resolvePublicAssetUrl';

export function apiImageSource(uri: string): { uri: string; headers?: Record<string, string> } {
  const resolvedUri = resolvePublicAssetUrl(uri) ?? uri;
  const headers = authHeadersIfSameOrigin(resolvedUri);
  return headers ? { uri: resolvedUri, headers } : { uri: resolvedUri };
}

function authHeadersIfSameOrigin(uri: string): Record<string, string> | undefined {
  const base = env.apiBase?.trim();
  if (!base || !uri) return undefined;
  // Rota pública de escudo: não precisa token e precisa funcionar com SvgUri.
  if (isPublicTeamLogoRoute(uri)) return undefined;
  const token = getAccessTokenSync();
  if (!token) return undefined;
  try {
    const imageUrl = new URL(uri);
    const baseUrl = new URL(base);
    if (imageUrl.origin === baseUrl.origin) {
      return { Authorization: `Bearer ${token}` };
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function isPublicTeamLogoRoute(uri: string): boolean {
  try {
    const parsed = new URL(uri);
    return parsed.pathname === '/api/public/team-logo';
  } catch {
    return false;
  }
}
