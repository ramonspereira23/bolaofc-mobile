/**
 * Design system único (dark) — fundo, surfaces, primária, secundária e PRO.
 * Fonte de verdade visual alinhada ao produto; `palette.dark` e `premiumHome`
 * derivam destes tokens.
 */
export const appDs = {
  background: '#0b0f14',
  surface: '#111827',
  surfaceElevated: '#1f2937',
  border: 'rgba(148, 163, 184, 0.18)',
  borderStrong: 'rgba(34, 197, 94, 0.45)',
  text: '#f8fafc',
  /** ~5.1:1 sobre `surface` (AA texto normal). */
  textSecondary: '#9fb3c8',
  textMuted: '#64748b',
  /** Tab bar / ícones inativos (spec). */
  tabInactive: '#6b7280',
  primary: '#22c55e',
  primaryPressed: '#16a34a',
  primaryMuted: '#166534',
  primaryDim: 'rgba(34, 197, 94, 0.14)',
  primaryGlow: 'rgba(34, 197, 94, 0.35)',
  /** Teal premium (spec protótipo). */
  teal: '#16C7B4',
  tealSoft: 'rgba(22, 199, 180, 0.14)',
  secondary: '#a855f7',
  secondarySoft: 'rgba(168, 85, 247, 0.18)',
  /** Destaque PRO (spec amber-500 + highlight amber-400). */
  gold: '#F59E0B',
  goldHighlight: '#FBBF24',
  goldSoft: 'rgba(245, 158, 11, 0.16)',
  danger: '#f87171',
  dangerSoft: 'rgba(248, 113, 113, 0.12)',
  orange: '#fb923c',
  warningBackground: 'rgba(245, 158, 11, 0.12)',
  warningText: '#fbbf24',
  textOnPrimary: '#052e13',
  /** Sombras padrão (spec Fase 01 premium). */
  shadows: {
    card: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.4,
      shadowRadius: 24,
      elevation: 6,
    },
    tabBar: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 0.35,
      shadowRadius: 16,
      elevation: 12,
    },
  },
} as const;
