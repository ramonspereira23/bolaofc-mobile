/**
 * Componente único e robusto para renderizar escudos de times.
 *
 * Estratégia (em ordem):
 *  1) Se `logoUrl` é SVG (por extensão, proxy `?src=...svg`, ou data URI):
 *     - baixa o texto via `fetchSvgText` (honrando o mesmo transporte que o
 *       resto do app, incluindo cleartext no Android dev).
 *     - renderiza com `SvgXml` (mais estável que `SvgUri`) **dentro de um
 *       `SvgErrorBoundary`** — alguns SVGs do CDN API-Futebol disparam
 *       `TypeError: Cannot read property 'push' of null` dentro do parser do
 *       `react-native-svg`, o que é um erro lançado durante o render e
 *       **não** passa pelo `onError`. Sem o boundary, o app inteiro caía.
 *  2) Se não é SVG (PNG/WebP/JPEG): renderiza `<Image />`.
 *  3) Em qualquer falha (fetch SVG, parser quebrou, imagem quebrada):
 *     mostra um "placeholder" circular com as 3 primeiras letras do time.
 *
 * Este componente substitui o render direto de `<Image />` / `<SvgUri />`
 * para qualquer escudo de time do app e centraliza o tratamento de erro.
 */

import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { AppText } from './AppText';
import { apiImageSource } from '../../lib/url/apiImageSource';
import { resolvePublicAssetUrl } from '../../lib/url/resolvePublicAssetUrl';
import { fetchSvgText } from '../../lib/url/svgTextCache';
import { isSvgLogoUrl } from '../../lib/url/teamLogoKind';
import { appDs } from '../../theme';
import { fontFamilies } from '../../theme/typography';

export interface TeamLogoProps {
  name: string;
  shortName?: string;
  logoUrl?: string | null;
  /** Diâmetro externo do círculo (px). Padrão: 28. */
  size?: number;
  /** Opcional: oculta o placeholder quando `true` (mantém layout vazio). */
  hideFallback?: boolean;
}

type RenderStage = 'idle' | 'svg-loading' | 'svg-ready' | 'raster' | 'failed';

const LOG_PREFIX = '[team-logo]';

export function TeamLogo({
  name,
  shortName,
  logoUrl,
  size = 28,
  hideFallback = false,
}: TeamLogoProps) {
  const initials = (shortName ?? name).slice(0, 3).toUpperCase();
  const imageSize = Math.round(size * 0.72);
  const fontSize = Math.max(9, Math.round(size * 0.36));

  const resolvedUrl = useMemo(() => {
    if (!logoUrl) return null;
    return resolvePublicAssetUrl(logoUrl);
  }, [logoUrl]);

  const imageSource = useMemo(() => {
    if (!resolvedUrl) return null;
    return apiImageSource(resolvedUrl);
  }, [resolvedUrl]);

  const wantsSvg = useMemo(() => isSvgLogoUrl(resolvedUrl ?? undefined), [resolvedUrl]);

  const [stage, setStage] = useState<RenderStage>('idle');
  const [svgText, setSvgText] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    setSvgText(null);
    setStage(resolvedUrl ? (wantsSvg ? 'svg-loading' : 'raster') : 'idle');
  }, [resolvedUrl, wantsSvg]);

  useEffect(() => {
    if (stage !== 'svg-loading' || !imageSource) return;
    let cancelled = false;
    (async () => {
      try {
        const text = await fetchSvgText(imageSource.uri, {
          headers: imageSource.headers,
        });
        if (cancelled || !mounted.current) return;
        setSvgText(text);
        setStage('svg-ready');
      } catch (error) {
        if (cancelled || !mounted.current) return;
        if (__DEV__) {
          console.warn(`${LOG_PREFIX} svg fetch failed`, {
            name,
            logoUrl,
            resolvedUrl,
            uri: imageSource.uri,
            error: String(error),
          });
        }
        // Fallback para tentar como raster caso o servidor entregue PNG/WebP.
        setStage('raster');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [imageSource, logoUrl, name, resolvedUrl, stage]);

  /**
   * Adia `setStage('failed')` para depois do render atual. Necessário porque
   * `<Image onError>` pode disparar de forma síncrona durante um commit e o
   * React 18 avisa: "Cannot update a component while rendering a different
   * component". O boundary do SVG usa o mesmo utilitário.
   */
  const markFailedSafe = useCallback(() => {
    const schedule =
      typeof queueMicrotask === 'function' ? queueMicrotask : (cb: () => void) => setTimeout(cb, 0);
    schedule(() => {
      if (mounted.current) setStage('failed');
    });
  }, []);

  const showPlaceholder = !imageSource || stage === 'idle' || stage === 'failed';

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
    >
      {stage === 'svg-ready' && svgText ? (
        <SvgErrorBoundary
          onCatch={(error) => {
            if (__DEV__) {
              console.warn(`${LOG_PREFIX} SvgXml boundary caught`, {
                name,
                logoUrl,
                resolvedUrl,
                error: String(error?.message ?? error),
              });
            }
            markFailedSafe();
          }}
        >
          <SvgXml
            xml={svgText}
            width={imageSize}
            height={imageSize}
            // `SvgXml` envolve o `parse(xml)` num `try/catch` interno e, na
            // falha, chama `onError` — cujo default é `console.error`. É por
            // isso que o LogBox dev imprimia `ERROR [TypeError: Cannot read
            // property 'push' of null]` mesmo com o app funcionando. Passamos
            // um handler próprio: apenas `warn` em dev + cai pro placeholder.
            onError={(error) => {
              if (__DEV__) {
                console.warn(`${LOG_PREFIX} SvgXml parse error`, {
                  name,
                  logoUrl,
                  resolvedUrl,
                  error: String(error?.message ?? error),
                });
              }
              markFailedSafe();
            }}
          />
        </SvgErrorBoundary>
      ) : stage === 'raster' && imageSource ? (
        <Image
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          source={imageSource}
          style={{ width: imageSize, height: imageSize }}
          resizeMode="contain"
          onError={(event) => {
            if (__DEV__) {
              console.warn(`${LOG_PREFIX} Image error`, {
                name,
                logoUrl,
                resolvedUrl,
                uri: imageSource.uri,
                error: event?.nativeEvent?.error ?? 'unknown',
              });
            }
            markFailedSafe();
          }}
        />
      ) : showPlaceholder && !hideFallback ? (
        <AppText
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={{
            fontFamily: fontFamilies.bold,
            fontSize,
            lineHeight: fontSize + 2,
            color: appDs.textSecondary,
          }}
        >
          {initials}
        </AppText>
      ) : null}
    </View>
  );
}

/**
 * Boundary específico para o `SvgXml`.
 *
 * O parser do `react-native-svg` pode lançar erros síncronos durante o render
 * em SVGs com estruturas que ele não reconhece (visto em produção com escudos
 * do CDN API-Futebol, com a mensagem `Cannot read property 'push' of null`).
 * Erros lançados durante o render do filho **não** passam por `onError`; só
 * um ErrorBoundary consegue capturá-los.
 */
interface SvgBoundaryProps {
  onCatch: (error: Error) => void;
  children: ReactNode;
}

interface SvgBoundaryState {
  hasError: boolean;
}

class SvgErrorBoundary extends Component<SvgBoundaryProps, SvgBoundaryState> {
  override state: SvgBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SvgBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error): void {
    this.props.onCatch(error);
  }

  override render(): ReactNode {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  /**
   * Fundo claro: escudos oficiais são desenhados para fundos claros, e muitos
   * (Botafogo, Remo, Cruzeiro, Corinthians) usam apenas preto/cinza escuro.
   * Sobre a `surface` escura do app, eles sumiam.
   */
  badge: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: appDs.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
