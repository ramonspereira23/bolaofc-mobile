import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { Screen } from '../../src/components/Screen';
import { Pressable } from '../../src/components/ui/RNPressable';
import { useOnboardingGate } from '../../src/features/onboarding';
import { t } from '../../src/i18n/pt-BR';
import { track } from '../../src/lib/analytics';
import { haptics } from '../../src/lib/haptics';
import { colors, radius, spacing, typography } from '../../src/theme';

interface Slide {
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  title: string;
  description: string;
}

const SLIDES: Slide[] = [
  {
    icon: 'trophy',
    accent: '#16a34a',
    title: 'Bem-vindo ao Bolão FC',
    description:
      'O bolão profissional dos amigos. Crie grupos, palpite nos jogos e dispute o topo do ranking.',
  },
  {
    icon: 'people',
    accent: '#0ea5e9',
    title: 'Crie grupos ou entre num existente',
    description:
      'Chame a galera com um código de convite. O grupo é seu: regras, membros e vibe.',
  },
  {
    icon: 'football',
    accent: '#f59e0b',
    title: 'Palpite e suba de nível',
    description:
      'Cravou placar? Ganhou pontos extras. Acompanhe a rodada, veja destaques e histórico.',
  },
  {
    icon: 'notifications',
    accent: '#dc2626',
    title: 'Nunca perca uma rodada',
    description:
      'Ative notificações para saber quando o mercado abre, quando alguém te ultrapassa e mais.',
  },
];

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function OnboardingRoute() {
  const router = useRouter();
  const { complete } = useOnboardingGate();
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList<Slide>>(null);

  const isLast = index === SLIDES.length - 1;

  const goTo = useCallback((target: number) => {
    listRef.current?.scrollToOffset({ offset: target * SCREEN_WIDTH, animated: true });
    setIndex(target);
  }, []);

  const onMomentumEnd = useCallback((ev: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(ev.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setIndex(next);
  }, []);

  const onSkip = useCallback(async () => {
    track('onboarding_skipped', { atSlide: index });
    haptics.tap();
    await complete();
    router.replace('/(auth)/login');
  }, [complete, index, router]);

  const onPrimary = useCallback(async () => {
    if (!isLast) {
      track('onboarding_started');
      haptics.tap();
      goTo(index + 1);
      return;
    }
    track('onboarding_completed');
    haptics.success();
    await complete();
    router.replace('/(auth)/login');
  }, [complete, goTo, index, isLast, router]);

  const renderItem = useCallback(({ item }: { item: Slide }) => {
    return (
      <View style={styles.slide}>
        <View style={[styles.iconWrap, { backgroundColor: `${item.accent}1a`, borderColor: `${item.accent}33` }]}>
          <Ionicons name={item.icon} size={48} color={item.accent} />
        </View>
        <Text style={styles.slideTitle}>{item.title}</Text>
        <Text style={styles.slideDescription}>{item.description}</Text>
      </View>
    );
  }, []);

  const keyExtractor = useCallback((item: Slide) => item.title, []);

  const getItemLayout = useCallback(
    (_data: ArrayLike<Slide> | null | undefined, i: number) => ({
      length: SCREEN_WIDTH,
      offset: SCREEN_WIDTH * i,
      index: i,
    }),
    [],
  );

  const dots = useMemo(
    () =>
      SLIDES.map((_, i) => (
        <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
      )),
    [index],
  );

  return (
    <Screen background={colors.background} noPadding>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.brandBadge}>
            <Text style={styles.brandInitials}>BF</Text>
          </View>
          <Text style={styles.brandText}>Bolão FC</Text>
        </View>
        <Pressable
          onPress={onSkip}
          hitSlop={16}
          accessibilityRole="button"
          accessibilityLabel={t.onboarding.skipA11y}
          style={({ pressed }) => [pressed && { opacity: 0.75 }]}
        >
          <Text style={styles.skip}>Pular</Text>
        </Pressable>
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        onMomentumScrollEnd={onMomentumEnd}
        getItemLayout={getItemLayout}
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={3}
        removeClippedSubviews={Platform.OS === 'android'}
        style={styles.list}
      />

      <View style={styles.footer}>
        <View style={styles.dotsRow}>{dots}</View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isLast ? t.onboarding.primaryStartA11y : t.onboarding.primaryNextA11y}
          onPress={onPrimary}
          style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.92 }]}
        >
          <Text style={styles.primaryText}>{isLast ? 'Começar' : 'Próximo'}</Text>
          <Ionicons
            name={isLast ? 'checkmark' : 'arrow-forward'}
            size={18}
            color={colors.textOnPrimary}
          />
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandBadge: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandInitials: {
    color: colors.textOnPrimary,
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 0.5,
  },
  brandText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: 0.3,
  },
  skip: {
    ...typography.body,
    color: colors.textSecondary,
    fontWeight: '700',
  },
  list: {
    flexGrow: 0,
  },
  slide: {
    width: SCREEN_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  iconWrap: {
    width: 112,
    height: 112,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  slideTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  slideDescription: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 360,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
  },
  dotActive: {
    width: 20,
    backgroundColor: colors.primary,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
  },
  primaryText: {
    color: colors.textOnPrimary,
    fontWeight: '800',
    fontSize: 15,
    letterSpacing: 0.3,
  },
});
