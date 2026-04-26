import AsyncStorage from '@react-native-async-storage/async-storage';

const ONBOARDING_DONE_KEY = 'bolaofc.onboarding.done.v1';

export async function readOnboardingDone(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(ONBOARDING_DONE_KEY);
    return raw === '1';
  } catch {
    return false;
  }
}

export async function markOnboardingDone(): Promise<void> {
  try {
    await AsyncStorage.setItem(ONBOARDING_DONE_KEY, '1');
  } catch {
    // ignore: se não persistir, o pior cenário é usuário ver onboarding
    // de novo. Não é motivo para crashar.
  }
}

export async function resetOnboarding(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ONBOARDING_DONE_KEY);
  } catch {
    /* noop */
  }
}
