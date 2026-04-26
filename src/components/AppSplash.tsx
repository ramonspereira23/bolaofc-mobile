/**
 * Splash animada de abertura do Bolão FC.
 *
 * Fluxo:
 * 1. Montagem → animações de entrada (logo spring-in, texto fade-in, anel pulsante).
 * 2. `ready=true` → aguarda tempo mínimo de exibição e depois faz fade-out.
 * 3. `onDone` → pai remove o componente e o app normal fica visível.
 *
 * Usa apenas Animated (RN core) + LinearGradient — sem Reanimated ou Lottie.
 */

import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { LinearGradient } from 'expo-linear-gradient';

const bundledBrandLogo = require('../../assets/icon.png');

/** Tempo mínimo (ms) que a splash fica visível mesmo se o app carregar rápido. */
const MIN_DISPLAY_MS = 2200;

interface AppSplashProps {
  /** Quando true, inicia a animação de saída. */
  ready: boolean;
  /** Chamado após o fade-out completar — pai deve remover o componente. */
  onDone: () => void;
}

export function AppSplash({ ready, onDone }: AppSplashProps) {
  const mountTime = useRef(Date.now());

  // ── Entry values ──────────────────────────────────────────────────────────
  const logoScale   = useRef(new Animated.Value(0.28)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const nameTransY  = useRef(new Animated.Value(14)).current;
  const nameOpacity = useRef(new Animated.Value(0)).current;
  const tagOpacity  = useRef(new Animated.Value(0)).current;

  // ── Pulse ring ────────────────────────────────────────────────────────────
  const ringScale   = useRef(new Animated.Value(1)).current;
  const ringOpacity = useRef(new Animated.Value(0.45)).current;

  // ── Exit ──────────────────────────────────────────────────────────────────
  const screenOpacity = useRef(new Animated.Value(1)).current;

  // Entry animations
  useEffect(() => {
    // Logo spring-in
    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        tension: 55,
        friction: 6,
        useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => {
      // Brand name slides up
      Animated.parallel([
        Animated.timing(nameTransY, {
          toValue: 0,
          duration: 340,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(nameOpacity, {
          toValue: 1,
          duration: 340,
          useNativeDriver: true,
        }),
      ]).start(() => {
        // Tagline
        Animated.timing(tagOpacity, {
          toValue: 1,
          duration: 280,
          useNativeDriver: true,
        }).start();
      });
    });

    // Pulsing ring (loops independently)
    const pulse = Animated.loop(
      Animated.parallel([
        Animated.timing(ringScale, {
          toValue: 1.65,
          duration: 1600,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(ringOpacity, {
          toValue: 0,
          duration: 1600,
          useNativeDriver: true,
        }),
      ]),
    );
    const pulseDelay = setTimeout(() => pulse.start(), 500);

    return () => {
      clearTimeout(pulseDelay);
      pulse.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Exit animation when app is ready
  useEffect(() => {
    if (!ready) return;

    const elapsed = Date.now() - mountTime.current;
    const delay = Math.max(0, MIN_DISPLAY_MS - elapsed);

    const timer = setTimeout(() => {
      Animated.timing(screenOpacity, {
        toValue: 0,
        duration: 480,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) onDone();
      });
    }, delay);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  return (
    <Animated.View style={[styles.root, { opacity: screenOpacity }]} pointerEvents="none">
      <LinearGradient
        colors={['#051a0a', '#0a2e18', '#0d3d1f', '#071510']}
        locations={[0, 0.35, 0.65, 1]}
        start={{ x: 0.25, y: 0 }}
        end={{ x: 0.75, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Decorative green blobs */}
      <View style={styles.blobTopRight} />
      <View style={styles.blobBottomLeft} />

      <View style={styles.center}>
        {/* Pulsing ring behind logo */}
        <Animated.View
          style={[
            styles.ring,
            {
              transform: [{ scale: ringScale }],
              opacity: ringOpacity,
            },
          ]}
        />

        {/* Logo */}
        <Animated.View
          style={{
            transform: [{ scale: logoScale }],
            opacity: logoOpacity,
          }}
        >
          <Image
            source={bundledBrandLogo}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="Bolão FC"
          />
        </Animated.View>

        {/* Brand name */}
        <Animated.Text
          style={[
            styles.brandName,
            {
              opacity: nameOpacity,
              transform: [{ translateY: nameTransY }],
            },
          ]}
        >
          Bolão FC
        </Animated.Text>

        {/* Tagline */}
        <Animated.Text style={[styles.tagline, { opacity: tagOpacity }]}>
          Palpites, grupos e ranking
        </Animated.Text>
      </View>

      {/* Bottom loading dots */}
      <Animated.View style={[styles.dots, { opacity: tagOpacity }]}>
        <LoadingDots />
      </Animated.View>
    </Animated.View>
  );
}

/** Três pontos que pulsam em sequência — indica carregamento de forma discreta. */
function LoadingDots() {
  const dot1 = useRef(new Animated.Value(0.35)).current;
  const dot2 = useRef(new Animated.Value(0.35)).current;
  const dot3 = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    // Animated.delay não suporta useNativeDriver — usamos setTimeout para o offset
    const makePulse = (val: Animated.Value) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, { toValue: 1, duration: 380, useNativeDriver: true }),
          Animated.timing(val, { toValue: 0.35, duration: 380, useNativeDriver: true }),
          // pausa: animação de 0 duração (valor já em 0.35) durante 760ms
          Animated.timing(val, { toValue: 0.35, duration: 760, useNativeDriver: true }),
        ]),
      );

    const t1 = setTimeout(() => makePulse(dot1).start(), 0);
    const t2 = setTimeout(() => makePulse(dot2).start(), 240);
    const t3 = setTimeout(() => makePulse(dot3).start(), 480);

    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={dotsStyles.row}>
      {[dot1, dot2, dot3].map((val, i) => (
        <Animated.View key={i} style={[dotsStyles.dot, { opacity: val }]} />
      ))}
    </View>
  );
}

const LOGO_SIZE = 108;
const RING_SIZE = LOGO_SIZE + 32;

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    elevation: 9999,
  },
  blobTopRight: {
    position: 'absolute',
    top: -80,
    right: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(22, 163, 74, 0.12)',
  },
  blobBottomLeft: {
    position: 'absolute',
    bottom: -60,
    left: -60,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(22, 163, 74, 0.08)',
  },
  center: {
    alignItems: 'center',
    gap: Platform.OS === 'ios' ? 10 : 8,
  },
  ring: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: 2,
    borderColor: 'rgba(74, 222, 128, 0.6)',
  },
  logo: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: 24,
    // Drop shadow (iOS)
    shadowColor: '#4ade80',
    shadowOpacity: 0.5,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 8 },
  },
  brandName: {
    marginTop: 16,
    fontSize: 30,
    fontWeight: '800',
    color: '#f0fdf4',
    letterSpacing: -0.5,
    textShadowColor: 'rgba(74, 222, 128, 0.4)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  tagline: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(240, 253, 244, 0.55)',
    letterSpacing: 0.4,
  },
  dots: {
    position: 'absolute',
    bottom: 60,
  },
});

const dotsStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4ade80',
  },
});
