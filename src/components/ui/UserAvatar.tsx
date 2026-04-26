/**
 * Avatar circular: foto do usuário quando `imageUrl` resolve e carrega;
 * caso contrário iniciais (mesma heurística usada no ranking web/mobile).
 *
 * Usa `resolvePublicAssetUrl` + `apiImageSource` para paths relativos da API,
 * reescrita Android (`10.0.2.2`) e `Authorization` no mesmo origin que a API.
 *
 * **SVG:** presets do app (`/avatars/1.svg`, …) não funcionam com `<Image />`
 * no RN — baixamos o texto com `fetchSvgText` e renderizamos com `SvgXml`.
 */
import { Component, memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { AppText } from './AppText';
import { apiImageSource } from '../../lib/url/apiImageSource';
import { resolvePublicAssetUrl } from '../../lib/url/resolvePublicAssetUrl';
import { fetchSvgText } from '../../lib/url/svgTextCache';
import { appDs } from '../../theme';
import { fontFamilies } from '../../theme/typography';

export function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase() || '?';
}

export interface UserAvatarProps {
  name: string;
  imageUrl?: string | null;
  /** Diâmetro em px. Padrão: 40. */
  size?: number;
  /** Borda roxa (ex.: linha “você” no ranking). */
  highlight?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

function isSvgAssetUrl(url: string): boolean {
  return /\.svg(\?|#|$)/i.test(url);
}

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

function UserAvatarInner({
  name,
  imageUrl,
  size = 40,
  highlight,
  style,
  accessibilityLabel,
}: UserAvatarProps) {
  const initials = useMemo(() => getUserInitials(name || '?'), [name]);
  const resolved = useMemo(() => resolvePublicAssetUrl(imageUrl ?? undefined), [imageUrl]);
  const wantsSvg = Boolean(resolved && isSvgAssetUrl(resolved));

  const [rasterFailed, setRasterFailed] = useState(false);
  const [svgText, setSvgText] = useState<string | null>(null);
  const [svgFailed, setSvgFailed] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    setRasterFailed(false);
    setSvgFailed(false);
    setSvgText(null);
    if (!resolved || !wantsSvg) return;

    let cancelled = false;
    const src = apiImageSource(resolved);
    void fetchSvgText(src.uri, src.headers ? { headers: src.headers } : undefined)
      .then((text) => {
        if (cancelled || !mounted.current) return;
        setSvgText(text);
      })
      .catch(() => {
        if (cancelled || !mounted.current) return;
        setSvgFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [resolved, wantsSvg]);

  const rasterSource = useMemo(() => {
    if (!resolved || wantsSvg || rasterFailed) return null;
    return apiImageSource(resolved);
  }, [resolved, wantsSvg, rasterFailed]);

  const markRasterFailed = useCallback(() => {
    const schedule =
      typeof queueMicrotask === 'function' ? queueMicrotask : (cb: () => void) => setTimeout(cb, 0);
    schedule(() => {
      if (mounted.current) setRasterFailed(true);
    });
  }, []);

  const markSvgFailedSafe = useCallback(() => {
    const schedule =
      typeof queueMicrotask === 'function' ? queueMicrotask : (cb: () => void) => setTimeout(cb, 0);
    schedule(() => {
      if (mounted.current) setSvgFailed(true);
    });
  }, []);

  const showSvg = Boolean(wantsSvg && svgText && !svgFailed);
  const showRaster = Boolean(!wantsSvg && rasterSource && !rasterFailed);
  const showInitials = !showSvg && !showRaster;

  const label =
    accessibilityLabel ??
    (resolved && !showInitials ? `${name}, foto de perfil` : `${name}, avatar com iniciais`);

  const fontSize = Math.max(9, Math.round(size * 0.34));

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[
        styles.root,
        { width: size, height: size, borderRadius: size / 2 },
        highlight && styles.highlight,
        style,
      ]}
    >
      {showSvg ? (
        <SvgErrorBoundary onCatch={() => markSvgFailedSafe()}>
          <SvgXml
            xml={svgText!}
            width={size}
            height={size}
            onError={() => markSvgFailedSafe()}
          />
        </SvgErrorBoundary>
      ) : showRaster ? (
        <Image
          source={rasterSource!}
          style={[styles.image, { width: size, height: size, borderRadius: size / 2 }]}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
          onError={markRasterFailed}
        />
      ) : null}
      {showInitials ? (
        <AppText
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            fontFamily: fontFamilies.semiBold,
            fontSize,
            lineHeight: fontSize + 2,
            color: highlight ? appDs.secondary : appDs.text,
          }}
        >
          {initials}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: appDs.border,
    backgroundColor: appDs.surfaceElevated,
  },
  highlight: {
    borderColor: appDs.secondary,
    backgroundColor: 'rgba(168, 85, 247, 0.22)',
  },
  image: {
    backgroundColor: appDs.surfaceElevated,
  },
});

export const UserAvatar = memo(UserAvatarInner);
