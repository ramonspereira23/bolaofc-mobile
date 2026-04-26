import AsyncStorage from '@react-native-async-storage/async-storage';

const ACTIVE_GROUP_KEY = 'palpiteiros.groups.active';
const ACTIVE_GROUP_USER_KEY_PREFIX = 'palpiteiros.groups.active.user';

function getScopedKey(userId: string | null | undefined): string {
  if (!userId) return ACTIVE_GROUP_KEY;
  return `${ACTIVE_GROUP_USER_KEY_PREFIX}.${userId}`;
}

export async function readActiveGroupId(userId?: string | null): Promise<string | null> {
  try {
    const scoped = await AsyncStorage.getItem(getScopedKey(userId));
    if (scoped) return scoped;
    // fallback legado (pré escopo por usuário)
    return await AsyncStorage.getItem(ACTIVE_GROUP_KEY);
  } catch {
    return null;
  }
}

export async function writeActiveGroupId(id: string | null, userId?: string | null): Promise<void> {
  const scopedKey = getScopedKey(userId);
  if (id === null) {
    await AsyncStorage.removeItem(scopedKey);
    if (userId) await AsyncStorage.removeItem(ACTIVE_GROUP_KEY);
    return;
  }
  await AsyncStorage.setItem(scopedKey, id);
}
