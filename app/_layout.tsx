import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  useFonts,
} from '@expo-google-fonts/poppins';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppSplash } from '../src/components/AppSplash';

import { AuthProvider, useAuth } from '../src/auth';
import { ToastProvider } from '../src/components/Toast';
import { ErrorBoundary, ScreenLoader } from '../src/components/ui';
import { clearPendingInviteCode, readPendingInviteCode } from '../src/features/groups';
import { useOnboardingGate } from '../src/features/onboarding';
import { track } from '../src/lib/analytics';
import {
  initErrorReporting,
  setErrorReportingUser,
  wrapRootComponent,
} from '../src/lib/errorReporting';
import { appShellColors } from '../src/theme';

initErrorReporting();

/**
 * Layout raiz do Expo Router. Envolvemos toda a árvore com providers globais
 * (safe-area + auth + toast) e um ErrorBoundary minimalista. `<AuthGate />`
 * decide qual grupo de rotas deve estar ativo (onboarding/auth/app) conforme
 * sessão e flags de primeira abertura, usando `<ScreenLoader />` para evitar
 * flash branco em transições.
 */
function RootLayoutComponent() {
  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });
  const [splashDone, setSplashDone] = useState(false);

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <AuthProvider>
          <ToastProvider>
            {fontsLoaded ? <AuthGate /> : <ScreenLoader />}
            <StatusBar style="light" />
          </ToastProvider>
        </AuthProvider>
      </ErrorBoundary>

      {/* Splash overlay — renderizado sobre tudo, removido após fade-out */}
      {!splashDone && (
        <AppSplash
          ready={fontsLoaded}
          onDone={() => setSplashDone(true)}
        />
      )}
    </SafeAreaProvider>
  );
}

export default wrapRootComponent(RootLayoutComponent);

function AuthGate() {
  const { loading: loadingAuth, user } = useAuth();
  const { loading: loadingOnboarding, done: onboardingDone } = useOnboardingGate();
  const segments = useSegments();
  const router = useRouter();
  const firstOpenLoggedRef = useRef(false);

  useEffect(() => {
    if (firstOpenLoggedRef.current) return;
    if (loadingAuth || loadingOnboarding) return;
    track('app_opened', { firstOpen: !onboardingDone });
    firstOpenLoggedRef.current = true;
  }, [loadingAuth, loadingOnboarding, onboardingDone]);

  useEffect(() => {
    if (!user) {
      setErrorReportingUser(null);
      return;
    }
    setErrorReportingUser({ id: user.id, email: user.email });
  }, [user]);

  useEffect(() => {
    if (loadingAuth || loadingOnboarding) return;

    const topSegment = segments[0] as string | undefined;
    const inAuthGroup = topSegment === '(auth)';
    const inAppGroup = topSegment === '(app)';
    const inInviteRoute = topSegment === 'invite';

    // Rotas de convite (deep link) são sempre permitidas — elas mesmas
    // redirecionam para login ou para o grupo conforme o estado.
    if (inInviteRoute) return;

    const secondSegment = (segments as unknown as string[])[1];

    // Sem usuário:
    if (!user) {
      if (!onboardingDone) {
        if (secondSegment !== 'onboarding') {
          router.replace('/(auth)/onboarding');
        }
        return;
      }
      if (!inAuthGroup) {
        router.replace('/(auth)/login');
      }
      return;
    }

    // Usuário logado — verificar se existe convite pendente (deep link aberto
    // antes do login). Se sim, redirecionar para a tela de convite ANTES de
    // mandar para o app.
    (async () => {
      const pending = await readPendingInviteCode();
      if (pending) {
        await clearPendingInviteCode();
        router.replace({ pathname: '/invite/[code]', params: { code: pending } });
        return;
      }

      // Perfil incompleto: força completar CPF e/ou telefone antes de usar o app.
      const profileComplete = (user.hasCpf ?? !!user.cpf) && !!user.phone;
      const inCompleteProfile = segments[1] === 'complete-profile';

      if (!profileComplete) {
        if (!inCompleteProfile) {
          router.replace('/(app)/complete-profile');
        }
        return;
      }

      // Perfil completo: redireciona para o app principal.
      if (inCompleteProfile) {
        router.replace('/(app)');
        return;
      }

      if (!inAppGroup) {
        router.replace('/(app)');
      }
    })();
  }, [loadingAuth, loadingOnboarding, onboardingDone, user, segments, router]);

  if (loadingAuth || loadingOnboarding) {
    return <ScreenLoader />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: appShellColors.background },
      }}
    >
      <Stack.Screen name="(auth)" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="(app)" options={{ animation: 'fade' }} />
      <Stack.Screen
        name="invite/[code]"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
    </Stack>
  );
}
