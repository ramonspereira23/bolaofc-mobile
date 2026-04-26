/**
 * Extrai a primeira URL de escudo/logo disponível no objeto do time vindo da API.
 * O web costuma expor um destes campos; nomes variam entre versões do backend.
 */

function looksLikeAssetPath(value: string): boolean {
  const v = value.trim();
  if (!v) return false;
  if (/^(https?:|data:|file:|\/\/)/i.test(v)) return true;
  if (v.startsWith('/') || v.startsWith('./') || v.startsWith('../')) return true;
  return /\.(png|jpe?g|webp|gif|svg|ico)(\?|#|$)/i.test(v);
}

function coerceLogoString(value: unknown): string | undefined {
  if (typeof value === 'string' && looksLikeAssetPath(value)) return value.trim();
  if (value && typeof value === 'object' && value !== null) {
    const o = value as Record<string, unknown>;
    if (typeof o.url === 'string' && o.url.trim()) return o.url.trim();
    if (typeof o.src === 'string' && o.src.trim()) return o.src.trim();
    if (typeof o.light === 'string' && o.light.trim()) return o.light.trim();
    if (typeof o.dark === 'string' && o.dark.trim()) return o.dark.trim();
    if (typeof o.small === 'string' && o.small.trim()) return o.small.trim();
    if (typeof o.medium === 'string' && o.medium.trim()) return o.medium.trim();
    if (typeof o.large === 'string' && o.large.trim()) return o.large.trim();
  }
  return undefined;
}

const TEAM_LOGO_KEYS = [
  'logoUrl',
  'logo',
  'image',
  'shield',
  'badge',
  'crest',
  'emblem',
  'icon',
  'thumb',
  'thumbnail',
  'photo',
  'imageUrl',
  'badgeUrl',
  'crestUrl',
  'emblemUrl',
  'shieldUrl',
  'photoUrl',
  'avatarUrl',
  'pictureUrl',
] as const;

const LOGO_LIKE_KEY = /(logo|image|img|shield|badge|crest|emblem|icon|thumb|photo)/i;

function deepSearchLogo(
  value: unknown,
  seen: Set<unknown>,
  depth: number,
): string | undefined {
  if (!value || depth <= 0) return undefined;
  const direct = coerceLogoString(value);
  if (direct) return direct;
  if (typeof value !== 'object' || seen.has(value)) return undefined;
  seen.add(value);
  const obj = value as Record<string, unknown>;

  // 1) Prioriza chaves "cara de logo".
  for (const [k, v] of Object.entries(obj)) {
    if (!LOGO_LIKE_KEY.test(k)) continue;
    const found = deepSearchLogo(v, seen, depth - 1);
    if (found) return found;
  }
  // 2) Fallback: varredura ampla de objetos/arrays.
  for (const v of Object.values(obj)) {
    const found = deepSearchLogo(v, seen, depth - 1);
    if (found) return found;
  }
  return undefined;
}

export function pickTeamLogoRaw(team: Record<string, unknown> | null | undefined): string | undefined {
  if (!team || typeof team !== 'object') return undefined;
  for (const key of TEAM_LOGO_KEYS) {
    const s = coerceLogoString(team[key]);
    if (s) return s;
  }
  // Alguns payloads encapsulam o logo dentro de objetos aninhados.
  const nestedCandidates = ['team', 'club', 'homeTeam', 'awayTeam', 'meta'] as const;
  for (const key of nestedCandidates) {
    const nested = team[key];
    if (!nested || typeof nested !== 'object') continue;
    const s = pickTeamLogoRaw(nested as Record<string, unknown>);
    if (s) return s;
  }
  return deepSearchLogo(team, new Set<unknown>(), 4);
}
