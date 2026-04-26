/**
 * Heurística para decidir se uma URL de escudo representa SVG.
 *
 * Reconhece:
 *  - URLs cujo pathname termina em `.svg` (com opcional query/fragment).
 *  - URLs de proxies (`/api/public/team-logo?src=...svg`) que encapsulam
 *    o asset SVG original dentro de `?src=`.
 *  - `data:image/svg+xml;...`.
 */
export function isSvgLogoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const value = url.trim();
  if (!value) return false;
  if (/^data:image\/svg\+xml/i.test(value)) return true;
  if (/\.svg(\?|#|$)/i.test(value)) return true;
  try {
    const parsed = new URL(value);
    const nestedSrc = parsed.searchParams.get('src');
    if (nestedSrc && /\.svg(\?|#|$)/i.test(nestedSrc)) return true;
  } catch {
    return false;
  }
  return false;
}
