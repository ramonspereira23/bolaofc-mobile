/**
 * Tela obrigatória exibida quando o usuário ainda não tem CPF e/ou telefone.
 * Não há botão de voltar — o usuário só avança após preencher os dados.
 */
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';

import { useAuth } from '../../src/auth';
import { useToast } from '../../src/components/ui';
import { AppCard, AppText } from '../../src/components/ui';
import { Pressable } from '../../src/components/ui/RNPressable';
import { profileApi, useUpdateProfile } from '../../src/features/profile';
import { haptics } from '../../src/lib/haptics';
import {
  formatCpf,
  formatPhone,
  isValidCpf,
  isValidPhone,
  onlyDigits,
} from '../../src/lib/validation/cpf';
import { appDs, radius, spacing, typography } from '../../src/theme';

export default function CompleteProfileScreen() {
  const { user, updateUser, signOut } = useAuth();
  const updateProfile = useUpdateProfile();
  const toast = useToast();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = useCallback(async () => {
    setSigningOut(true);
    try { await signOut(); } catch {
      toast.error('Não foi possível sair. Tente novamente.');
      setSigningOut(false);
    }
  }, [signOut, toast]);

  const needsCpf   = !(user?.hasCpf ?? !!user?.cpf);
  const needsPhone = !user?.phone;

  const [cpf, setCpf]     = useState('');
  const [phone, setPhone] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ cpf?: string; phone?: string }>({});

  // ── Validação inline ────────────────────────────────────────────────────
  const cpfValid   = isValidCpf(cpf);
  const phoneValid = isValidPhone(phone);

  const disabled =
    updateProfile.loading ||
    (needsCpf   && !cpfValid) ||
    (needsPhone && !phoneValid);

  const onSave = useCallback(async () => {
    const errors: typeof fieldErrors = {};
    if (needsCpf   && !cpfValid)   errors.cpf   = 'CPF inválido.';
    if (needsPhone && !phoneValid) errors.phone = 'Telefone inválido.';
    if (Object.keys(errors).length) { setFieldErrors(errors); return; }

    haptics.tap();

    const result = await updateProfile.mutate({
      ...(needsCpf   ? { cpf:   onlyDigits(cpf)   } : {}),
      ...(needsPhone ? { phone: onlyDigits(phone) } : {}),
    });

    if (result) {
      haptics.success();
      // Persiste os dados novos na sessão
      await updateUser({
        phone: result.phone ?? onlyDigits(phone) ?? user?.phone ?? null,
        cpf:   result.cpf   ?? user?.cpf ?? null,
        hasCpf: true,
        cpfMasked: (result as Record<string, unknown>).cpfMasked as string ?? user?.cpfMasked ?? null,
        cpfEditable: false,
      });
      // Busca sessão atualizada e libera o app
      try { await profileApi.fetchMe(); } catch { /* ignora */ }
      router.replace('/(app)');
    }
  }, [needsCpf, needsPhone, cpf, phone, cpfValid, phoneValid, updateProfile, updateUser, user]);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Botão sair — canto superior direito */}
      <Pressable
        accessibilityRole="button"
        onPress={handleSignOut}
        disabled={signingOut}
        style={({ pressed }) => [styles.signOutBtn, pressed && { opacity: 0.6 }]}
      >
        {signingOut
          ? <ActivityIndicator size="small" color={appDs.textMuted} />
          : <>
              <Ionicons name="log-out-outline" size={18} color={appDs.textMuted} />
              <AppText variant="caption" color={appDs.textMuted}>Sair</AppText>
            </>
        }
      </Pressable>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerArea}>
          <View style={styles.iconCircle}>
            <Ionicons name="person-circle-outline" size={48} color={appDs.primary} />
          </View>
          <AppText variant="heading" color={appDs.text} style={styles.title}>
            Complete seu cadastro
          </AppText>
          <AppText variant="body" color={appDs.textSecondary} style={styles.subtitle}>
            Para continuar usando o Palpiteiros precisamos de mais alguns dados.
            Eles são necessários para recuperação de senha e segurança da sua conta.
          </AppText>
        </View>

        <AppCard>
          {/* Aviso de obrigatoriedade */}
          <View style={styles.warningBanner}>
            <Ionicons name="lock-closed" size={14} color="#92400e" />
            <AppText variant="caption" color="#92400e" style={styles.warningText}>
              Obrigatório para continuar usando o app.
            </AppText>
          </View>

          {/* E-mail (somente leitura, referência) */}
          <AppText variant="label" color={appDs.textMuted} style={styles.fieldLabel}>E-MAIL</AppText>
          <AppText variant="body" color={appDs.textSecondary} style={styles.readOnly}>
            {user?.email ?? '—'}
          </AppText>

          {/* CPF */}
          {needsCpf ? (
            <>
              <AppText variant="label" color={appDs.textMuted} style={styles.fieldLabel}>
                CPF *
              </AppText>
              <View style={[
                styles.inputWrapper,
                cpf ? (cpfValid ? styles.inputValid : styles.inputError) : null,
              ]}>
                <Ionicons name="card-outline" size={18} color={appDs.textMuted} style={styles.icon} />
                <TextInput
                  value={cpf}
                  onChangeText={(v) => { setCpf(formatCpf(v)); setFieldErrors((e) => ({ ...e, cpf: undefined })); }}
                  keyboardType="number-pad"
                  autoCorrect={false}
                  style={styles.input}
                  placeholder="000.000.000-00"
                  placeholderTextColor={appDs.textMuted}
                  maxLength={14}
                />
                {cpf ? (
                  <Ionicons
                    name={cpfValid ? 'checkmark-circle' : 'close-circle'}
                    size={20}
                    color={cpfValid ? '#16a34a' : '#dc2626'}
                  />
                ) : null}
              </View>
              {fieldErrors.cpf ? (
                <AppText variant="caption" color={appDs.danger} style={styles.errorText}>
                  {fieldErrors.cpf}
                </AppText>
              ) : null}
            </>
          ) : (
            <>
              <AppText variant="label" color={appDs.textMuted} style={styles.fieldLabel}>CPF</AppText>
              <AppText variant="body" color={appDs.textSecondary} style={styles.readOnly}>
                {user?.cpfMasked ?? '—'}
              </AppText>
            </>
          )}

          {/* Telefone */}
          {needsPhone ? (
            <>
              <AppText variant="label" color={appDs.textMuted} style={styles.fieldLabel}>
                TELEFONE *
              </AppText>
              <View style={[
                styles.inputWrapper,
                phone ? (phoneValid ? styles.inputValid : styles.inputError) : null,
              ]}>
                <Ionicons name="phone-portrait-outline" size={18} color={appDs.textMuted} style={styles.icon} />
                <TextInput
                  value={phone}
                  onChangeText={(v) => { setPhone(formatPhone(v)); setFieldErrors((e) => ({ ...e, phone: undefined })); }}
                  keyboardType="phone-pad"
                  autoCorrect={false}
                  style={styles.input}
                  placeholder="(11) 98765-4321"
                  placeholderTextColor={appDs.textMuted}
                  maxLength={15}
                />
                {phone ? (
                  <Ionicons
                    name={phoneValid ? 'checkmark-circle' : 'close-circle'}
                    size={20}
                    color={phoneValid ? '#16a34a' : '#dc2626'}
                  />
                ) : null}
              </View>
              {fieldErrors.phone ? (
                <AppText variant="caption" color={appDs.danger} style={styles.errorText}>
                  {fieldErrors.phone}
                </AppText>
              ) : null}
            </>
          ) : (
            <>
              <AppText variant="label" color={appDs.textMuted} style={styles.fieldLabel}>TELEFONE</AppText>
              <AppText variant="body" color={appDs.textSecondary} style={styles.readOnly}>
                {user?.phone ? `(${user.phone.slice(0, 2)}) *****-${user.phone.slice(-4)}` : '—'}
              </AppText>
            </>
          )}

          {/* Erro geral da API */}
          {updateProfile.error ? (
            <View style={styles.apiErrorRow}>
              <Ionicons name="alert-circle-outline" size={15} color={appDs.danger} />
              <AppText variant="caption" color={appDs.danger} style={styles.errorText}>
                {updateProfile.error}
              </AppText>
            </View>
          ) : null}

          {/* Botão salvar */}
          <Pressable
            accessibilityRole="button"
            disabled={disabled}
            onPress={onSave}
            style={({ pressed }) => [
              styles.primaryButton,
              disabled && styles.primaryButtonDisabled,
              pressed && !disabled && styles.primaryButtonPressed,
            ]}
          >
            {updateProfile.loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <AppText variant="bodyStrong" color="#fff">Salvar e continuar</AppText>
            )}
          </Pressable>

          <AppText variant="caption" color={appDs.textMuted} style={styles.hint}>
            Seus dados são protegidos e usados apenas para segurança da conta.
          </AppText>
        </AppCard>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: appDs.background },
  signOutBtn: {
    position: 'absolute',
    top: spacing.xxxl,
    right: spacing.lg,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
  headerArea: { alignItems: 'center', gap: spacing.md },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(22,163,74,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { textAlign: 'center' },
  subtitle: { textAlign: 'center', lineHeight: 22 },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: '#fef3c7',
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
  },
  warningText: { flex: 1, lineHeight: 18 },
  fieldLabel: { marginTop: spacing.sm, marginBottom: spacing.xs, letterSpacing: 0.6 },
  readOnly: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: appDs.surfaceElevated,
    borderRadius: radius.md,
    color: appDs.textSecondary,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: appDs.border,
    borderRadius: radius.lg,
    backgroundColor: appDs.surface,
    paddingHorizontal: spacing.md,
    minHeight: 52,
    gap: spacing.sm,
  },
  inputValid:  { borderColor: '#16a34a' },
  inputError:  { borderColor: '#dc2626' },
  icon: {},
  input: {
    flex: 1,
    fontSize: 15,
    color: appDs.text,
    paddingVertical: spacing.md,
    fontFamily: typography.body.fontFamily,
  },
  errorText:  { marginTop: spacing.xs },
  apiErrorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  primaryButton: {
    backgroundColor: appDs.primary,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    marginTop: spacing.md,
  },
  primaryButtonDisabled: { backgroundColor: appDs.primaryMuted ?? appDs.border },
  primaryButtonPressed:  { opacity: 0.85 },
  hint: { textAlign: 'center', lineHeight: 18, marginTop: spacing.xs },
});
