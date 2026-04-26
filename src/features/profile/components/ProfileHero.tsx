/**
 * Hero compacto do perfil (Fase 07 premium).
 *
 * Renderiza avatar 56x56 (imagem ou iniciais), nome (typography.title),
 * e-mail (typography.caption) e chip `PRO` dourado à direita quando
 * `plan === 'pro'`. Fundo em `appDs.surface` com radius 12.
 */
import { StyleSheet, View } from 'react-native';

import { AppCard } from '../../../components/ui/AppCard';
import { AppText } from '../../../components/ui/AppText';
import { UserAvatar } from '../../../components/ui/UserAvatar';
import { appDs, radius, spacing } from '../../../theme';

export interface ProfileHeroProps {
  name: string;
  email: string;
  avatarUrl?: string | null;
  plan: 'free' | 'pro';
}

export function ProfileHero({ name, email, avatarUrl, plan }: ProfileHeroProps) {
  const isPro = plan === 'pro';

  return (
    <AppCard style={styles.card}>
      <View style={styles.row}>
        <View style={styles.avatarWrap}>
          <UserAvatar name={name || '?'} imageUrl={avatarUrl} size={AVATAR_SIZE} />
        </View>

        <View style={styles.textCol}>
          <AppText variant="title" numberOfLines={1} color={appDs.text} style={styles.name}>
            {name || '—'}
          </AppText>
          <AppText variant="caption" numberOfLines={1} color={appDs.textSecondary} selectable>
            {email || '—'}
          </AppText>
        </View>

        {isPro ? (
          <View style={styles.proChip} accessibilityLabel="Plano PRO">
            <AppText variant="label" color={appDs.gold} style={styles.proChipText}>
              PRO
            </AppText>
          </View>
        ) : null}
      </View>
    </AppCard>
  );
}

const AVATAR_SIZE = 56;

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatarWrap: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  name: {
    flexShrink: 1,
  },
  proChip: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    backgroundColor: appDs.goldSoft,
    borderWidth: 1,
    borderColor: appDs.gold,
  },
  proChipText: {
    letterSpacing: 1,
  },
});
