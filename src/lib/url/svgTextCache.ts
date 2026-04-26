/**
 * Cache em memória para conteúdo de SVGs baixados por URL.
 *
 * `SvgUri` do `react-native-svg` tem comportamento inconsistente no Android
 * (falhas silenciosas em redirects, cleartext, alguns SVGs do CDN API-Futebol).
 * Baixar o texto manualmente e renderizar via `SvgXml` é significativamente
 * mais estável e nos permite validar `content-type` + conteúdo antes de entregar
 * para o parser.
 *
 * Estratégia:
 *  - chave: URL já resolvida (após `resolvePublicAssetUrl`).
 *  - valor: `Promise<string>` (dedup natural de requisições simultâneas).
 *  - erros removem a entrada do cache para permitir retry em próximo mount.
 */

import { sanitizeSvgForRN } from './sanitizeSvgForRN';

const CONTENT_TYPE_SVG_RE = /svg|xml/i;
const SVG_TAG_RE = /<svg[\s\S]*?>/i;

const cache = new Map<string, Promise<string>>();

export async function fetchSvgText(
  url: string,
  init?: RequestInit,
): Promise<string> {
  const cached = cache.get(url);
  if (cached) return cached;

  const promise = (async () => {
    const response = await fetch(url, init);
    if (!response.ok) {
      throw new Error(`[svg-cache] HTTP ${response.status} for ${url}`);
    }
    const contentType = response.headers.get('content-type') ?? '';
    const body = await response.text();
    const looksLikeSvg = SVG_TAG_RE.test(body);
    if (!CONTENT_TYPE_SVG_RE.test(contentType) && !looksLikeSvg) {
      throw new Error(
        `[svg-cache] Unexpected content-type "${contentType}" for ${url}`,
      );
    }
    if (!looksLikeSvg) {
      throw new Error(`[svg-cache] Response does not contain <svg> tag (${url})`);
    }
    // Sanitiza uma única vez antes de cachear. Remove prolog/DOCTYPE/comments
    // e outras fontes conhecidas de crash no parser do react-native-svg.
    return sanitizeSvgForRN(body);
  })().catch((error) => {
    cache.delete(url);
    throw error;
  });

  cache.set(url, promise);
  return promise;
}

/** Apenas para testes: limpa o cache. */
export function __resetSvgCacheForTests(): void {
  cache.clear();
}
