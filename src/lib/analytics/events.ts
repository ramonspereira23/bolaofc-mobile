/**
 * Catálogo centralizado de eventos analíticos do Bolão FC.
 *
 * Centralizar aqui garante consistência: um só nome por evento, um só shape
 * de props. Qualquer nova feature que quiser logar telemetria importa o tipo
 * daqui e ganha auto-complete + type-check.
 *
 * Convenção de nomes: `resource_action` em snake_case (padrão
 * PostHog/Amplitude).
 */

export interface AnalyticsEventMap {
  // Onboarding / Auth
  app_opened: { firstOpen: boolean };
  onboarding_started: undefined;
  onboarding_completed: undefined;
  onboarding_skipped: { atSlide: number };
  signup_attempted: { method: 'email' };
  signup_succeeded: { userId: string };
  signup_failed: { reason: string };
  login_attempted: { method: 'email' };
  login_succeeded: { userId: string };
  login_failed: { reason: string };
  logout: undefined;

  // Groups
  group_create_viewed: undefined;
  group_created: { groupId: string };
  group_join_viewed: undefined;
  group_joined: { groupId: string; via: 'code' | 'search' | 'deeplink' };
  group_left: { groupId: string };
  group_switched: { groupId: string };
  invite_previewed: { code: string; valid: boolean };
  invite_deeplink_opened: { code: string; userAuthenticated: boolean };

  // Bets
  bet_saved: { groupId: string; round: number; matchCount: number };
  bet_edit_started: { groupId: string; round: number };
  round_viewed: { groupId: string; round: number };
  retroactive_viewed: { groupId?: string };
  retroactive_accepted: { groupId: string };
  retroactive_rejected: { groupId: string };

  // Ranking
  ranking_viewed: { groupId: string; scope?: 'general' | 'round' };

  // Paywall / Billing (Fase 4 — stub hoje)
  paywall_viewed: { context: 'create_group' | 'advanced_stats' | 'ads_remove' | 'retroactive' };
  paywall_converted: { plan: 'pro' | 'premium'; context: string };
  paywall_dismissed: { context: string };

  // Notificações / push
  push_prompt_shown: { context: 'post_first_bet' | 'settings' | 'boot' };
  push_opt_in: { granted: boolean };
  push_opened: { category?: string; deeplink?: string };

  // Qualidade
  app_error: { where: string; message: string };
}

export type AnalyticsEventName = keyof AnalyticsEventMap;
