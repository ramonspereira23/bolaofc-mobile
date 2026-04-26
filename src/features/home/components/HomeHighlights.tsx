/**
 * HomeHighlights — bloco de destaques sociais da Home Premium.
 *
 * Consome `highlights` vindo de `/api/home/stats` e renderiza cards para:
 * - "Mito da rodada" (`highlights.mito`)
 * - "Bola murcha" (`highlights.zebra`)
 * - "Partida zebra" (`highlights.partidaMaisAcertada`)
 *
 * Regras:
 * - Só renderiza um card se o campo correspondente tiver dados válidos.
 * - Faz fallback seguro para campos nulos/inválidos (sem inventar dados).
 * - Quando não houver nenhum destaque, mostra um estado vazio elegante.
 *
 * O backend **hoje não entrega** "Melhor sequência" nem "Maior subida"; por
 * contrato esses cards ficam ocultos (não inventamos números) e passam a
 * aparecer automaticamente quando a API expuser esses campos.
 */
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { AppText } from '../../../components/ui';
import { fmt, t } from '../../../i18n/pt-BR';
import { formatPercentForDisplay } from '../../../lib/format/percentDisplay';
import { appDs, radius, spacing } from '../../../theme';
import type { HomeHighlights as HomeHighlightsPayload } from '../types';

export interface HomeHighlightsProps {
  highlights: HomeHighlightsPayload | null | undefined;
  /** Extra style no container externo (ex.: spacing no ScrollView). */
  style?: ViewStyle;
}

interface CardStyle {
  icon: keyof typeof import('@expo/vector-icons/build/Icons').Ionicons.glyphMap;
  tint: string;
  tintSoft: string;
}

const MITO_STYLE: CardStyle = {
  icon: 'star',
  tint: appDs.gold,
  tintSoft: appDs.goldSoft,
};

const ZEBRA_STYLE: CardStyle = {
  icon: 'sad-outline',
  tint: appDs.danger,
  tintSoft: appDs.dangerSoft,
};

const MATCH_STYLE: CardStyle = {
  icon: 'football-outline',
  tint: appDs.secondary,
  tintSoft: appDs.secondarySoft,
};

export function HomeHighlights({ highlights, style }: HomeHighlightsProps) {
  const mito = pickPlayer(highlights?.mito);
  const zebra = pickPlayer(highlights?.zebra);
  const match = pickMatch(highlights?.partidaMaisAcertada);

  const hasAny = Boolean(mito || zebra || match);

  if (!hasAny) {
    return (
      <View style={[styles.emptyWrap, style]} accessibilityRole="summary">
        <View style={styles.emptyIcon}>
          <Ionicons name="sparkles-outline" size={18} color={appDs.textMuted} />
        </View>
        <AppText variant="bodyStrong" style={styles.emptyTitle}>
          {t.home.premium.highlightsEmptyTitle}
        </AppText>
        <AppText variant="caption" color={appDs.textSecondary} style={styles.emptyBody}>
          {t.home.premium.highlightsEmptyBody}
        </AppText>
      </View>
    );
  }

  /**
   * Layout:
   * - Quando existem mito E zebra → dividem em duas colunas (cards "meia
   *   largura") para valorizar o contraste visual entre o top e o bottom
   *   da rodada.
   * - Se só um dos dois existe, ele ocupa largura total (fica mais legível).
   * - `partidaMaisAcertada` sempre aparece em linha cheia, pois seu texto
   *   costuma ser mais longo (nomes de times + % de acerto).
   */
  const sideBySide = Boolean(mito && zebra);

  return (
    <View style={[styles.wrapper, style]}>
      {mito || zebra ? (
        <View style={sideBySide ? styles.twoCol : styles.singleCol}>
          {mito ? (
            <HighlightCard
              style={sideBySide ? styles.flex1 : undefined}
              cardStyle={MITO_STYLE}
              eyebrow={t.home.premium.highlightsMitoEyebrow}
              title={mito.name}
              caption={formatPoints(mito.points)}
            />
          ) : null}
          {zebra ? (
            <HighlightCard
              style={sideBySide ? styles.flex1 : undefined}
              cardStyle={ZEBRA_STYLE}
              eyebrow={t.home.premium.highlightsZebraEyebrow}
              title={zebra.name}
              caption={formatPoints(zebra.points)}
            />
          ) : null}
        </View>
      ) : null}

      {match ? (
        <HighlightCard
          cardStyle={MATCH_STYLE}
          eyebrow={t.home.premium.highlightsMatchEyebrow}
          title={`${match.homeName} × ${match.awayName}`}
          caption={`${fmt(t.home.premium.highlightsMatchResult, { result: match.result })} · ${fmt(
            t.home.premium.highlightsMatchAccuracyTemplate,
            { pct: formatPercentForDisplay(match.pctAcerto) },
          )}`}
        />
      ) : null}
    </View>
  );
}

interface HighlightCardProps {
  eyebrow: string;
  title: string;
  caption: string;
  cardStyle: CardStyle;
  style?: ViewStyle;
}

function HighlightCard({ eyebrow, title, caption, cardStyle, style }: HighlightCardProps) {
  return (
    <View
      style={[styles.card, { borderColor: addAlpha(cardStyle.tint, 0.35) }, style]}
      accessibilityRole="summary"
    >
      <View style={styles.cardRow}>
        <View style={[styles.iconBubble, { backgroundColor: cardStyle.tintSoft }]}>
          <Ionicons name={cardStyle.icon} size={16} color={cardStyle.tint} />
        </View>
        <AppText variant="label" color={cardStyle.tint} numberOfLines={1} style={styles.eyebrow}>
          {eyebrow}
        </AppText>
      </View>
      <AppText
        variant="heading"
        color={appDs.text}
        numberOfLines={2}
        style={styles.title}
      >
        {title}
      </AppText>
      <AppText variant="caption" color={appDs.textSecondary} numberOfLines={2}>
        {caption}
      </AppText>
    </View>
  );
}

interface PlayerHighlight {
  name: string;
  points: number | null;
}

function pickPlayer(
  input: HomeHighlightsPayload['mito'] | HomeHighlightsPayload['zebra'] | null | undefined,
): PlayerHighlight | null {
  if (!input) return null;
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name) return null;
  const points = typeof input.points === 'number' && Number.isFinite(input.points)
    ? input.points
    : null;
  return { name, points };
}

interface MatchHighlight {
  homeName: string;
  awayName: string;
  result: string;
  pctAcerto: number;
}

function pickMatch(
  input: HomeHighlightsPayload['partidaMaisAcertada'] | null | undefined,
): MatchHighlight | null {
  if (!input) return null;
  const homeName = typeof input.homeName === 'string' ? input.homeName.trim() : '';
  const awayName = typeof input.awayName === 'string' ? input.awayName.trim() : '';
  const result = typeof input.result === 'string' ? input.result.trim() : '';
  const pctAcerto =
    typeof input.pctAcerto === 'number' && Number.isFinite(input.pctAcerto)
      ? input.pctAcerto
      : null;
  if (!homeName || !awayName || !result || pctAcerto === null) return null;
  return { homeName, awayName, result, pctAcerto };
}

function formatPoints(points: number | null): string {
  if (points === null) return t.home.premium.highlightsNoPoints;
  const template =
    Math.abs(points) === 1
      ? t.home.premium.highlightsPointsSingular
      : t.home.premium.highlightsPointsPlural;
  return fmt(template, { n: points });
}

/**
 * Aplica alpha a uma cor hex (`#RRGGBB`). Se a cor não for hex válido
 * (ex.: `rgba(...)`), devolve o valor original — não queremos quebrar
 * border por causa de um formato inesperado.
 */
function addAlpha(color: string, alpha: number): string {
  const match = /^#([0-9a-fA-F]{6})$/.exec(color);
  if (!match) return color;
  const r = parseInt(match[1].slice(0, 2), 16);
  const g = parseInt(match[1].slice(2, 4), 16);
  const b = parseInt(match[1].slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
  },
  singleCol: {
    gap: spacing.sm,
  },
  twoCol: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex1: { flex: 1, minWidth: 0 },
  card: {
    backgroundColor: appDs.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.xs,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  iconBubble: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    marginTop: spacing.xxs,
  },
  emptyWrap: {
    backgroundColor: appDs.surfaceElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: appDs.border,
    padding: spacing.lg,
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  emptyIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: appDs.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    color: appDs.text,
  },
  emptyBody: {
    lineHeight: 18,
  },
});
