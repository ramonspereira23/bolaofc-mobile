/**
 * Fila leve para guardar um código de convite quando o deep link é aberto
 * sem sessão ativa. Depois do login/cadastro, o gate lê essa chave e redireciona
 * o usuário para a tela de preview do convite.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const PENDING_INVITE_KEY = 'bolaofc.invite.pending.v1';

export async function setPendingInviteCode(code: string | null): Promise<void> {
  try {
    if (!code) {
      await AsyncStorage.removeItem(PENDING_INVITE_KEY);
      return;
    }
    await AsyncStorage.setItem(PENDING_INVITE_KEY, code);
  } catch {
    /* noop */
  }
}

export async function readPendingInviteCode(): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_INVITE_KEY);
    return raw && raw.trim().length > 0 ? raw.trim() : null;
  } catch {
    return null;
  }
}

export async function clearPendingInviteCode(): Promise<void> {
  await setPendingInviteCode(null);
}
