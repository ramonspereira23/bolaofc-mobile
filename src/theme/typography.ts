/**
 * Escala tipográfica única do app — baseada em Poppins.
 *
 * Uso: sempre consumir via `typography.<variant>` em vez de hard-coded
 * `fontFamily`. As famílias são carregadas em `app/_layout.tsx` através
 * de `useFonts(Poppins_*)` e ficam disponíveis globalmente pelo nome.
 *
 * Regra prática:
 * - `display` / `title` / `heading` → títulos e headings de tela
 * - `body` / `bodyStrong` → textos de parágrafo e rótulos fortes
 * - `caption` / `label` → metadados e eyebrows
 * - `mono` → contadores, códigos, métricas curtas
 */
import type { TextStyle } from 'react-native';

import { appDs } from './appDesignSystem';

export const fontFamilies = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semiBold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
} as const;

export type TypographyVariant =
  | 'display'
  | 'title'
  | 'heading'
  | 'body'
  | 'bodyStrong'
  | 'caption'
  | 'label'
  | 'mono';

export const typography: Record<TypographyVariant, TextStyle> = {
  display: {
    fontFamily: fontFamilies.bold,
    fontSize: 30,
    lineHeight: 36,
    color: appDs.text,
  },
  title: {
    fontFamily: fontFamilies.bold,
    fontSize: 22,
    lineHeight: 28,
    color: appDs.text,
  },
  heading: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 18,
    lineHeight: 24,
    color: appDs.text,
  },
  body: {
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    lineHeight: 20,
    color: appDs.text,
  },
  bodyStrong: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 14,
    lineHeight: 20,
    color: appDs.text,
  },
  caption: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 16,
    color: appDs.textSecondary,
  },
  label: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 11,
    lineHeight: 14,
    color: appDs.textMuted,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  mono: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    lineHeight: 16,
    color: appDs.textSecondary,
  },
};
