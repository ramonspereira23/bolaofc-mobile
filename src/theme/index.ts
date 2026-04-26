/**
 * Design tokens do Bolão FC.
 *
 * Estrutura:
 * - `palette.light` / `palette.dark`: cores por tema.
 * - `spacing`, `radius`, `typography`: constantes cross-tema.
 * - Exports `colors`, `theme` ficam apontando para o tema CLARO para manter
 *   compatibilidade com todas as telas existentes (zero breaking change).
 * - `useAppTheme()` + `useAppColors()` devolvem o tema ativo conforme o
 *   sistema (a Fase 1 comercial liga o modo escuro sem editar cada tela).
 */

import { useColorScheme } from 'react-native';

import { appDs } from './appDesignSystem';
import { fontFamilies, typography } from './typography';
import type { TypographyVariant } from './typography';

export { appDs };
export { typography, fontFamilies };
export type { TypographyVariant };

export type ThemeMode = 'light' | 'dark';

interface Palette {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  primary: string;
  primaryPressed: string;
  primaryMuted: string;
  accent: string;
  danger: string;
  dangerBackground: string;
  warningBackground: string;
  warningText: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textOnPrimary: string;
  tabBarActive: string;
  tabBarInactive: string;
}

export const palette: Record<ThemeMode, Palette> = {
  light: {
    background: '#ffffff',
    surface: '#ffffff',
    surfaceMuted: '#f4f4f5',
    border: '#e4e4e7',
    primary: '#16a34a',
    primaryPressed: '#15803d',
    primaryMuted: '#86efac',
    accent: '#facc15',
    danger: '#b91c1c',
    dangerBackground: '#fee2e2',
    warningBackground: '#fef3c7',
    warningText: '#92400e',
    textPrimary: '#18181b',
    textSecondary: '#52525b',
    textMuted: '#71717a',
    textOnPrimary: '#ffffff',
    tabBarActive: '#16a34a',
    tabBarInactive: '#71717a',
  },
  dark: {
    background: appDs.background,
    surface: appDs.surface,
    surfaceMuted: appDs.surfaceElevated,
    border: appDs.border,
    primary: appDs.primary,
    primaryPressed: appDs.primaryPressed,
    primaryMuted: appDs.primaryMuted,
    accent: appDs.gold,
    danger: appDs.danger,
    dangerBackground: appDs.dangerSoft,
    warningBackground: appDs.warningBackground,
    warningText: appDs.warningText,
    textPrimary: appDs.text,
    textSecondary: appDs.textSecondary,
    textMuted: appDs.textMuted,
    textOnPrimary: appDs.textOnPrimary,
    tabBarActive: appDs.primary,
    tabBarInactive: appDs.tabInactive,
  },
};

/**
 * Paleta do shell do app logado (tabs, stacks do app, telas auxiliares escuras).
 * Alinha fundo/superfícies ao design system único.
 */
export const appShellColors = palette.dark;

/** Tokens de cor "tema claro" — MANTIDO para compat com todas as telas. */
export const colors = palette.light;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  pill: 999,
} as const;

export const theme = { colors, spacing, radius, typography };
export type AppTheme = typeof theme;

/**
 * Retorna o modo ativo baseado no sistema. Em telas sensíveis a tema, prefira
 * este hook em vez de `colors` direto — ele re-renderiza quando o usuário
 * troca o modo no SO.
 */
export function useAppTheme(): ThemeMode {
  const scheme = useColorScheme();
  return scheme === 'dark' ? 'dark' : 'light';
}

/** Atalho pronto para uso: cores do tema ativo. */
export function useAppColors(): Palette {
  const mode = useAppTheme();
  return palette[mode];
}
