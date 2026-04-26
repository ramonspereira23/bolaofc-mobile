/**
 * Banner dourado sugerindo upgrade PRO. Aparece quando o usuário ainda não
 * é PRO. Segue o spec Fase 03 (Home Premium) com borda/preenchimento suaves
 * e CTA `AppButton` variant `secondary`.
 */
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { AppButton, AppText } from '../../../components/ui';
import { t } from '../../../i18n/pt-BR';
import { appDs, radius, spacing } from '../../../theme';

export interface ProBannerProps {
  onPressUpgrade: () => void;
}

export function ProBanner({ onPressUpgrade }: ProBannerProps) {
  return (
    <View style={styles.wrapper} accessibilityRole="summary">
      <View style={styles.icon}>
        <Ionicons name="star" size={18} color={appDs.gold} />
      </View>
      <View style={styles.column}>
        <AppText variant="label" color={appDs.gold}>
          {t.home.premium.proBannerTitle}
        </AppText>
        <AppText variant="body" color={appDs.textSecondary} style={styles.description}>
          {t.home.premium.proBannerBody}
        </AppText>
        <AppButton
          variant="secondary"
          size="md"
          label={t.home.premium.proBannerCta}
          onPress={onPressUpgrade}
          icon="chevron-forward"
          iconPosition="right"
          style={styles.cta}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: appDs.goldSoft,
    borderWidth: 1,
    borderColor: appDs.gold,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(245, 158, 11, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  column: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  description: {
    fontSize: 12,
    lineHeight: 16,
  },
  cta: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
  },
});
