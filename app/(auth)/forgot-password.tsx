import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';

import { Pressable } from '../../src/components/ui/RNPressable';
import { mobileAuthApi } from '../../src/auth/mobileAuthApi';
import { getApiErrorMessage, isApiError } from '../../src/lib/api';
import { t } from '../../src/i18n/pt-BR';
import { colors, radius, spacing, typography } from '../../src/theme';
import {
  formatCpf,
  formatPhone,
  isValidCpf,
  isValidPhone,
  onlyDigits,
} from '../../src/lib/validation/cpf';

/** Ícone de validação inline exibido à direita de cada campo. */
function FieldStatus({ value, valid }: { value: string; valid: boolean }) {
  if (!value) return null;
  return (
    <Ionicons
      name={valid ? 'checkmark-circle' : 'close-circle'}
      size={20}
      color={valid ? '#16a34a' : '#dc2626'}
      style={{ marginLeft: 6 }}
    />
  );
}

export default function ForgotPasswordScreen() {
  const [email, setEmail]               = useState('');
  const [cpf, setCpf]                   = useState('');
  const [phone, setPhone]               = useState('');
  const [newPassword, setNewPassword]   = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew]           = useState(false);
  const [showConfirm, setShowConfirm]   = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess]       = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string; cpf?: string; phone?: string;
    newPassword?: string; confirmPassword?: string;
  }>({});

  // ── Estado de validação inline ──────────────────────────────────────────
  const emailValid    = email.trim().includes('@') && email.trim().includes('.');
  const cpfValid      = isValidCpf(cpf);
  const phoneValid    = isValidPhone(phone);
  const passwordValid = newPassword.length >= 6;
  const confirmValid  = confirmPassword.length > 0 && confirmPassword === newPassword;

  const disabled =
    submitting ||
    !emailValid ||
    !cpfValid ||
    !phoneValid ||
    !passwordValid ||
    !confirmValid;

  const handleSubmit = async () => {
    // Validação local
    const fe: typeof fieldErrors = {};
    if (!emailValid) fe.email = 'Informe um e-mail válido.';
    if (!isValidCpf(cpf)) fe.cpf = t.auth.invalidCpf;
    if (!isValidPhone(phone)) fe.phone = t.auth.invalidPhone;
    if (newPassword.length < 6) fe.newPassword = t.auth.resetPasswordTooShort;
    if (newPassword !== confirmPassword) fe.confirmPassword = t.auth.resetPasswordMismatch;
    if (Object.keys(fe).length) { setFieldErrors(fe); return; }

    setError(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      await mobileAuthApi.forgotPassword({
        email: email.trim().toLowerCase(),
        cpf: onlyDigits(cpf),
        phone: onlyDigits(phone),
        newPassword,
        confirmPassword,
      });
      setSuccess(true);
    } catch (err: unknown) {
      const msg = isApiError(err) ? getApiErrorMessage(err) : (err instanceof Error ? err.message : String(err));
      const lower = msg.toLowerCase();
      if (isApiError(err) && err.status === 429 || lower.includes('rate') || lower.includes('muitas tentativas')) {
        setError(t.auth.forgotPasswordRateLimit);
      } else if (lower.includes('não coincidem') || lower.includes('coincidem')) {
        setFieldErrors((f) => ({ ...f, confirmPassword: t.auth.resetPasswordMismatch }));
      } else if (lower.includes('mínimo') || lower.includes('6 caracteres')) {
        setFieldErrors((f) => ({ ...f, newPassword: t.auth.resetPasswordTooShort }));
      } else if (lower.includes('cpf inválido')) {
        setFieldErrors((f) => ({ ...f, cpf: t.auth.invalidCpf }));
      } else if (lower.includes('telefone inválido')) {
        setFieldErrors((f) => ({ ...f, phone: t.auth.invalidPhone }));
      } else if (lower.includes('não confer') || lower.includes('dados não') || lower.includes('not found')) {
        setError('Dados não conferem com o cadastro. Verifique e tente novamente.');
      } else {
        setError(msg || 'Não foi possível redefinir a senha. Tente novamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // ── Tela de sucesso ─────────────────────────────────────────────────────
  if (success) {
    return (
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <LinearGradient
          colors={['#e8f5e9', '#f0fdf4', '#f4f4f5', '#e8f5e9']}
          locations={[0, 0.35, 0.65, 1]}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.successContainer}>
          <View style={styles.successIconCircle}>
            <Ionicons name="checkmark-circle" size={52} color={colors.primary} />
          </View>
          <Text style={styles.successTitle}>Senha redefinida!</Text>
          <Text style={styles.successSubtitle}>
            Sua senha foi atualizada com sucesso. Entre com sua nova senha.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/(auth)/login')}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.primaryButtonPressed]}
          >
            <View style={styles.primaryButtonInner}>
              <Text style={styles.primaryButtonText}>Ir para o login</Text>
              <Ionicons name="arrow-forward" size={18} color={colors.textOnPrimary} />
            </View>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // ── Formulário ──────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
    >
      <LinearGradient
        colors={['#e8f5e9', '#f0fdf4', '#f4f4f5', '#e8f5e9']}
        locations={[0, 0.35, 0.65, 1]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
          <Text style={styles.backText}>{t.auth.forgotPasswordBack}</Text>
        </Pressable>

        <View style={styles.card}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.iconCircle}>
              <Ionicons name="key-outline" size={28} color={colors.primary} />
            </View>
            <Text style={styles.title}>{t.auth.forgotPasswordTitle}</Text>
            <Text style={styles.subtitle}>
              Preencha os dados cadastrais e escolha uma nova senha.
            </Text>
          </View>

          {/* ── Seção: dados de verificação ── */}
          <Text style={styles.sectionLabel}>DADOS DA CONTA</Text>

          {/* E-mail */}
          <View style={[
            styles.inputWrapper,
            email && (emailValid ? styles.inputWrapperValid : styles.inputWrapperError),
          ]}>
            <Ionicons name="mail-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
            <TextInput
              value={email}
              onChangeText={(v) => { setEmail(v); setFieldErrors((f) => ({ ...f, email: undefined })); }}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              style={styles.input}
              placeholder="voce@exemplo.com"
              placeholderTextColor={colors.textMuted}
            />
            <FieldStatus value={email} valid={emailValid} />
          </View>
          {fieldErrors.email ? <Text style={styles.fieldError}>{fieldErrors.email}</Text> : null}

          {/* CPF */}
          <View style={[
            styles.inputWrapper,
            cpf && (cpfValid ? styles.inputWrapperValid : styles.inputWrapperError),
          ]}>
            <Ionicons name="card-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
            <TextInput
              value={cpf}
              onChangeText={(v) => { setCpf(formatCpf(v)); setFieldErrors((f) => ({ ...f, cpf: undefined })); }}
              keyboardType="number-pad"
              autoCorrect={false}
              style={styles.input}
              placeholder="000.000.000-00"
              placeholderTextColor={colors.textMuted}
              maxLength={14}
            />
            <FieldStatus value={cpf} valid={cpfValid} />
          </View>
          {fieldErrors.cpf ? <Text style={styles.fieldError}>{fieldErrors.cpf}</Text> : null}

          {/* Telefone */}
          <View style={[
            styles.inputWrapper,
            phone && (phoneValid ? styles.inputWrapperValid : styles.inputWrapperError),
          ]}>
            <Ionicons name="phone-portrait-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
            <TextInput
              value={phone}
              onChangeText={(v) => { setPhone(formatPhone(v)); setFieldErrors((f) => ({ ...f, phone: undefined })); }}
              keyboardType="phone-pad"
              autoCorrect={false}
              style={styles.input}
              placeholder="(11) 98765-4321"
              placeholderTextColor={colors.textMuted}
              maxLength={15}
            />
            <FieldStatus value={phone} valid={phoneValid} />
          </View>
          {fieldErrors.phone ? <Text style={styles.fieldError}>{fieldErrors.phone}</Text> : null}

          {/* ── Seção: nova senha ── */}
          <Text style={[styles.sectionLabel, { marginTop: spacing.sm }]}>NOVA SENHA</Text>

          {/* Nova senha */}
          <View style={[
            styles.inputWrapper,
            newPassword && (passwordValid ? styles.inputWrapperValid : styles.inputWrapperError),
          ]}>
            <Ionicons name="lock-closed-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
            <TextInput
              value={newPassword}
              onChangeText={(v) => { setNewPassword(v); setFieldErrors((f) => ({ ...f, newPassword: undefined })); }}
              secureTextEntry={!showNew}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
              placeholder="Mínimo 6 caracteres"
              placeholderTextColor={colors.textMuted}
            />
            <FieldStatus value={newPassword} valid={passwordValid} />
            <Pressable accessibilityRole="button" onPress={() => setShowNew((v) => !v)} style={styles.eyeButton}>
              <Ionicons name={showNew ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textMuted} />
            </Pressable>
          </View>
          {fieldErrors.newPassword ? <Text style={styles.fieldError}>{fieldErrors.newPassword}</Text> : null}

          {/* Confirmar senha */}
          <View style={[
            styles.inputWrapper,
            confirmPassword && (confirmValid ? styles.inputWrapperValid : styles.inputWrapperError),
          ]}>
            <Ionicons name="lock-closed-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
            <TextInput
              value={confirmPassword}
              onChangeText={(v) => { setConfirmPassword(v); setFieldErrors((f) => ({ ...f, confirmPassword: undefined })); }}
              secureTextEntry={!showConfirm}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
              placeholder="Repita a nova senha"
              placeholderTextColor={colors.textMuted}
            />
            <FieldStatus value={confirmPassword} valid={confirmValid} />
            <Pressable accessibilityRole="button" onPress={() => setShowConfirm((v) => !v)} style={styles.eyeButton}>
              <Ionicons name={showConfirm ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textMuted} />
            </Pressable>
          </View>
          {fieldErrors.confirmPassword ? <Text style={styles.fieldError}>{fieldErrors.confirmPassword}</Text> : null}

          {/* Erro geral */}
          {error ? (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle-outline" size={15} color={colors.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {/* Botão */}
          <Pressable
            accessibilityRole="button"
            onPress={handleSubmit}
            disabled={disabled}
            style={({ pressed }) => [
              styles.primaryButton,
              disabled && styles.primaryButtonDisabled,
              pressed && !disabled && styles.primaryButtonPressed,
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.textOnPrimary} />
            ) : (
              <View style={styles.primaryButtonInner}>
                <Text style={styles.primaryButtonText}>Redefinir senha</Text>
                <Ionicons name="arrow-forward" size={18} color={colors.textOnPrimary} />
              </View>
            )}
          </Pressable>

          <Text style={styles.hint}>
            Informe o e-mail, CPF e telefone cadastrados na sua conta.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#e8f5e9' },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xl,
    marginTop: spacing.xxxl,
    alignSelf: 'flex-start',
  },
  backText: { color: colors.primary, fontSize: 14, fontWeight: '600' },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(22, 163, 74, 0.10)',
    padding: spacing.xl,
    gap: spacing.sm,
    shadowColor: '#16a34a',
    shadowOpacity: 0.12,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  headerRow: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(22, 163, 74, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginTop: spacing.xs,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    minHeight: 52,
  },
  inputWrapperError: { borderColor: colors.danger },
  inputWrapperValid: { borderColor: '#16a34a' },
  inputIcon: { marginRight: spacing.sm },
  input: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
    paddingVertical: spacing.md,
  },
  eyeButton: { padding: spacing.xs },
  fieldError: { color: colors.danger, fontSize: 12, marginTop: -spacing.xs },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  errorText: { color: colors.danger, fontSize: 13, flex: 1 },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
    minHeight: 52,
  },
  primaryButtonPressed: { backgroundColor: colors.primaryPressed },
  primaryButtonDisabled: { backgroundColor: colors.primaryMuted },
  primaryButtonInner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  primaryButtonText: { color: colors.textOnPrimary, fontSize: 16, fontWeight: '700' },
  hint: { fontSize: 12, color: colors.textMuted, textAlign: 'center', lineHeight: 18 },
  // Sucesso
  successContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  successIconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(22, 163, 74, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  successSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
});
