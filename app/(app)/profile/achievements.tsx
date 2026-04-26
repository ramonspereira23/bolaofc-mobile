import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { Screen } from '../../../src/components/Screen';
import { AppCard, AppText } from '../../../src/components/ui';
import { t } from '../../../src/i18n/pt-BR';
import { appDs, spacing } from '../../../src/theme';

export default function ProfileAchievementsRoute() {
  return (
    <Screen background={appDs.background}>
      <View style={styles.wrap}>
        <AppCard style={styles.card}>
          <View style={styles.iconBubble}>
            <Ionicons name="trophy-outline" size={28} color={appDs.gold} />
          </View>
          <AppText variant="heading" color={appDs.text} style={styles.title}>
            {t.profile.premium.achievements.soonTitle}
          </AppText>
          <AppText variant="body" color={appDs.textSecondary} style={styles.body}>
            {t.profile.premium.achievements.soonBody}
          </AppText>
        </AppCard>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    justifyContent: 'center',
  },
  card: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
  iconBubble: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: appDs.goldSoft,
    borderWidth: 1,
    borderColor: appDs.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  title: {
    textAlign: 'center',
  },
  body: {
    textAlign: 'center',
    lineHeight: 22,
  },
});
