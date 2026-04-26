/**
 * Paywall stub (Fase 07) — lista de features PRO + CTA "Ativar PRO (em breve)".
 *
 * Não faz chamadas à API; tocar em "Ativar" apenas mostra um toast-like via
 * alerta simples (placeholder). Quando a ativação real entrar, este botão
 * dispara o fluxo de compra in-app.
 */
import { Ionicons } from '@expo/vector-icons';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { Screen } from '../../../src/components/Screen';
import { AppButton, AppCard, AppText } from '../../../src/components/ui';
import { t } from '../../../src/i18n/pt-BR';
import { haptics } from '../../../src/lib/haptics';
import { appDs, radius, spacing } from '../../../src/theme';

const FEATURES = [
  { key: 'f1', label: t.profile.premium.plan.feature1 },
  { key: 'f2', label: t.profile.premium.plan.feature2 },
  { key: 'f3', label: t.profile.premium.plan.feature3 },
  { key: 'f4', label: t.profile.premium.plan.feature4 },
];

export default function ProfilePlanRoute() {
  return (
    <Screen background={appDs.background} noPadding>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.iconBubble}>
            <Ionicons name="star" size={28} color={appDs.gold} />
          </View>
          <AppText variant="display" color={appDs.text} style={styles.title}>
            {t.profile.premium.plan.seja}
          </AppText>
          <AppText variant="body" color={appDs.textSecondary} style={styles.subtitle}>
            {t.profile.premium.plan.body}
          </AppText>
        </View>

        <AppCard style={styles.featuresCard}>
          <AppText variant="label" color={appDs.textMuted} style={styles.featuresTitle}>
            {t.profile.premium.plan.featuresTitle}
          </AppText>
          {FEATURES.map((feature, idx) => (
            <View key={feature.key} style={styles.featureRow}>
              <View style={styles.featureIcon}>
                <Ionicons name="checkmark" size={16} color={appDs.primary} />
              </View>
              <AppText variant="body" color={appDs.text} style={styles.featureText}>
                {feature.label}
              </AppText>
              {idx < FEATURES.length - 1 ? null : null}
            </View>
          ))}
        </AppCard>

        <AppButton
          variant="primary"
          size="lg"
          fullWidth
          label={t.profile.premium.plan.activateCta}
          icon="lock-closed-outline"
          onPress={() => {
            haptics.warning();
            Alert.alert(
              t.profile.premium.plan.seja,
              t.profile.premium.plan.activateSoon,
              [{ text: t.common.close, style: 'cancel' }],
            );
          }}
          style={styles.cta}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    gap: spacing.lg,
  },
  hero: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  iconBubble: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: appDs.goldSoft,
    borderWidth: 1,
    borderColor: appDs.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: spacing.md,
  },
  featuresCard: {
    gap: spacing.md,
  },
  featuresTitle: {
    letterSpacing: 1,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  featureIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: appDs.primaryDim,
    borderWidth: 1,
    borderColor: appDs.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  featureText: {
    flex: 1,
    minWidth: 0,
    lineHeight: 22,
  },
  cta: {
    marginTop: spacing.sm,
    borderRadius: radius.lg,
  },
});
