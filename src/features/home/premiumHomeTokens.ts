/**
 * Tokens visuais das telas premium (dark).
 * Derivados de `appDs` — manter consistência com o tema global.
 */
import { appDs } from '../../theme/appDesignSystem';

export const premiumHome = {
  bg: appDs.background,
  surface: appDs.surface,
  surface2: appDs.surfaceElevated,
  border: appDs.border,
  borderStrong: appDs.borderStrong,
  text: appDs.text,
  text2: appDs.textSecondary,
  text3: appDs.textMuted,
  primary: appDs.primary,
  primaryDim: appDs.primaryDim,
  primaryGlow: appDs.primaryGlow,
  primaryPressed: appDs.primaryPressed,
  primaryMuted: appDs.primaryMuted,
  textOnPrimary: appDs.textOnPrimary,
  gold: appDs.gold,
  goldSoft: appDs.goldSoft,
  purple: appDs.secondary,
  purpleSoft: appDs.secondarySoft,
  danger: appDs.danger,
  dangerBackground: appDs.dangerSoft,
  orange: appDs.orange,
  warningBackground: appDs.warningBackground,
  warningText: appDs.warningText,
} as const;
