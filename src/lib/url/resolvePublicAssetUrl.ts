import { Platform } from 'react-native';

import { env } from '../env';

/**
 * Normaliza URLs públicas vindas da API para uso no React Native.
 *
 * - Mantém URLs absolutas (`http://`, `https://`, `data:`).
 * - Converte paths relativos (`/uploads/x.png`) para absoluto usando `apiBase`.
 * - No Android dev, reescreve `localhost` / `127.0.0.1` para `10.0.2.2` (o
 *   loopback do emulador aponta para o próprio dispositivo, não para a máquina
 *   host; `10.0.2.2` é o alias documentado do host).
 *
 * ## Idempotência
 *
 * A função é chamada em mais de um ponto da pipeline (normalização de
 * respostas em `*Api`, dentro de `TeamLogo` e em `apiImageSource`). Por isso
 * **tem de ser idempotente**: chamar duas vezes no mesmo valor deve devolver
 * exatamente o mesmo resultado.
 *
 * Historicamente usávamos `encodeURI(url)` para escapar espaços/caracteres
 * não-ASCII, mas `encodeURI` **re-encoda** `%` já existentes
 * (`encodeURI('%3A')` → `'%253A'`). Isso corrompe URLs de proxy do tipo
 * `/api/public/team-logo?src=https%3A%2F%2F...` a cada chamada. Usamos
 * `new URL(x).toString()` para canonicalização: preserva `%3A`, escapa
 * espaços, e o resultado é estável sob chamadas repetidas.
 */
export function resolvePublicAssetUrl(input: string | null | undefined): string | null {
  if (!input) return null;
  const value = input.trim();
  if (!value) return null;

  if (/^data:/i.test(value)) return value;

  let candidate: string;
  if (value.startsWith('//')) {
    candidate = `https:${value}`;
  } else if (/^https?:/i.test(value)) {
    candidate = rewriteLoopbackForAndroid(value);
  } else {
    const base = env.apiBase?.trim();
    if (!base) return null;
    const normalizedBase = base.replace(/\/+$/, '');
    const normalizedPath = value.startsWith('/') ? value : `/${value}`;
    candidate = `${normalizedBase}${normalizedPath}`;
  }

  try {
    // `new URL(...).toString()` é idempotente: preserva `%XX` válidos e
    // canonicaliza o resto. Crucial para a rota proxy `/api/public/team-logo`
    // cujo `?src=` vem pré-encodado pelo backend.
    const parsed = new URL(candidate);
    fixDoubleEncodedSrcParam(parsed);
    return parsed.toString();
  } catch {
    return candidate;
  }
}

/**
 * Corrige o caso em que o backend emite `?src=https%25...` (URL da CDN
 * codificada **duas vezes**). O servidor decodifica apenas uma vez antes de
 * validar o hostname, então a URL fica inválida e a rota devolve 400.
 *
 * Detectamos pelo prefixo `https%25` / `http%25` no valor bruto do query e
 * aplicamos um `decodeURIComponent` adicional. Idempotente: URLs
 * single-encoded passam intactas.
 */
function fixDoubleEncodedSrcParam(url: URL): void {
  const rawQuery = url.search;
  if (!rawQuery) return;
  const match = rawQuery.match(/([?&]src=)([^&#]+)/);
  if (!match) return;
  const rawSrc = match[2];
  if (!/^https?%25/i.test(rawSrc)) return;
  try {
    const decodedOnce = decodeURIComponent(rawSrc);
    // Substituímos na query bruta; `URLSearchParams.set` re-encodaria `%3A`
    // de volta para `%253A`, anulando a correção.
    url.search = rawQuery.replace(match[0], `${match[1]}${decodedOnce}`);
  } catch {
    // deixa como está; o fetch falhará com 400 e seremos resilientes
  }
}

function rewriteLoopbackForAndroid(urlString: string): string {
  if (Platform.OS !== 'android' || !env.isDev) return urlString;
  try {
    const target = new URL(urlString);
    if (target.hostname !== 'localhost' && target.hostname !== '127.0.0.1') {
      return urlString;
    }
    const base = env.apiBase?.trim();
    if (!base) return urlString;
    const baseUrl = new URL(base);
    target.protocol = baseUrl.protocol;
    target.hostname = baseUrl.hostname;
    target.port = baseUrl.port;
    return target.toString();
  } catch {
    return urlString;
  }
}
