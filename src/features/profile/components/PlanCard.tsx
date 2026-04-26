/**
 * Card dourado "Seja PRO" com CTA `Ver planos`.
 *
 * Só deve ser renderizado quando `user.plan !== 'pro'`.
 */
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { t } from '../../../i18n/pt-BR';
import { appDs, radius, spacing } from '../../../theme';

export interface PlanCardProps {
  onPressCta: () => void;
}

export function PlanCard({ onPressCta }: PlanCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.iconBubble}>
        <Ionicons name="star" size={20} color={appDs.gold} />
      </View>
      <View style={styles.textCol}>
        <AppText variant="heading" color={appDs.text}>
          {t.profile.premium.plan.seja}
        </AppText>
        <AppText variant="body" color={appDs.textSecondary} style={styles.body}>
          {t.profile.premium.plan.body}
        </AppText>
        <AppButton
          variant="secondary"
          size="md"
          label={t.profile.premium.plan.cta}
          onPress={onPressCta}
          icon="arrow-forward"
          iconPosition="right"
          style={styles.cta}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: appDs.goldSoft,
    borderWidth: 1,
    borderColor: appDs.gold,
    borderRadius: radius.lg,
  },
  iconBubble: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    borderWidth: 1,
    borderColor: appDs.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  body: {
    lineHeight: 20,
  },
  cta: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
  },
});
