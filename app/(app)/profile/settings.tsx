/**
 * Tela de configurações do perfil.
 *
 * Modos:
 *  - view  → exibe perfil completo (avatar, nome, e-mail, CPF, telefone)
 *            Se algum campo estiver faltando → banner amarelo "Completar cadastro"
 *  - edit  → formulário com nome (obrigatório), CPF (obrigatório se não cadastrado,
 *            somente-leitura se já cadastrado), telefone (obrigatório)
 *
 * Trocar senha e Privacidade/Termos ficam sempre visíveis abaixo.
 */
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { useAuth } from '../../../src/auth';
import { Screen } from '../../../src/components/Screen';
import { AppCard, AppText, UserAvatar } from '../../../src/components/ui';
import { Pressable } from '../../../src/components/ui/RNPressable';
import {
  AVATAR_PRESET_IDS,
  AVATAR_PRESET_LABELS,
  detectAvatarPresetId,
  presetPathForId,
} from '../../../src/features/profile/avatarPresets';
import { profileApi, useUpdateProfile } from '../../../src/features/profile';
import { useToast } from '../../../src/components/ui';
import { t } from '../../../src/i18n/pt-BR';
import { haptics } from '../../../src/lib/haptics';
import {
  formatCpf,
  formatPhone,
  isValidCpf,
  isValidPhone,
  onlyDigits,
} from '../../../src/lib/validation/cpf';
import { appDs, radius, spacing, typography } from '../../../src/theme';

const HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };

// ─────────────────────────────────────────────────────────────────────────────
// Helpers de exibição
// ─────────────────────────────────────────────────────────────────────────────

/** Usa o cpfMasked do backend se disponível, senão mascara localmente. */
function displayCpf(user?: { cpfMasked?: string | null; hasCpf?: boolean; cpf?: string | null } | null): string {
  if (!user) return '—';
  if (user.cpfMasked) return user.cpfMasked;
  if (user.hasCpf) return '***.***.***.***';
  if (user.cpf) {
    const d = onlyDigits(user.cpf);
    return d.length >= 3 ? `${d.slice(0, 3)}.***.***-**` : formatCpf(d);
  }
  return '—';
}

/** Mascara o telefone: mostra DDD + últimos 4 dígitos. Ex: "(34) *****-6567" */
function displayPhone(raw?: string | null): string {
  if (!raw) return '—';
  const d = onlyDigits(raw);
  if (d.length < 6) return formatPhone(d);
  const ddd = d.slice(0, 2);
  const last4 = d.slice(-4);
  const midStars = '*'.repeat(d.length - 6);
  return `(${ddd}) ${midStars}*-${last4}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Componente principal
// ─────────────────────────────────────────────────────────────────────────────
export default function ProfileSettingsRoute() {
  const { user, updateUser } = useAuth();
  const toast = useToast();

  // ── Modo ────────────────────────────────────────────────────────────────
  const [editing, setEditing] = useState(false);

  // ── Campos do formulário de edição ──────────────────────────────────────
  const [name, setName] = useState(user?.name ?? '');
  const [cpf, setCpf] = useState(user?.cpf ? formatCpf(user.cpf) : '');
  const [phone, setPhone] = useState(user?.phone ? formatPhone(user.phone) : '');
  const [selectedAvatarPreset, setSelectedAvatarPreset] = useState<ReturnType<typeof detectAvatarPresetId>>(
    detectAvatarPresetId(user?.image),
  );
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; cpf?: string; phone?: string }>({});

  const updateProfile = useUpdateProfile();

  // Busca dados frescos do backend ao montar — atualiza hasCpf, cpfMasked, cpfEditable
  useEffect(() => {
    profileApi.fetchMe(user ?? undefined).then((fresh) => {
      const raw = fresh as Record<string, unknown>;
      void updateUser({
        name: fresh.name ?? user?.name,
        image: fresh.image ?? user?.image ?? null,
        hasCpf: (raw.hasCpf as boolean) ?? user?.hasCpf,
        cpfMasked: (raw.cpfMasked as string) ?? user?.cpfMasked ?? null,
        cpfEditable: (raw.cpfEditable as boolean) ?? user?.cpfEditable,
        phone: (raw.phone as string) ?? user?.phone ?? null,
      });
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincroniza campos quando user muda (ex: após salvar)
  useEffect(() => {
    if (!editing) {
      setName(user?.name ?? '');
      setCpf(user?.cpf ? formatCpf(user.cpf) : '');
      setPhone(user?.phone ? formatPhone(user.phone) : '');
      setSelectedAvatarPreset(detectAvatarPresetId(user?.image));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.name, user?.image, user?.cpf, user?.phone, editing]);

  // Perfil incompleto se CPF não estiver cadastrado
  const profileComplete = Boolean(user?.hasCpf ?? user?.cpf);

  // CPF bloqueado quando backend diz cpfEditable: false
  const cpfLocked = user?.cpfEditable === false && (user?.hasCpf ?? Boolean(user?.cpf));

  // ── Abrir edição ─────────────────────────────────────────────────────────
  const openEdit = useCallback(() => {
    setName(user?.name ?? '');
    setCpf(user?.cpf ? formatCpf(user.cpf) : '');
    setPhone(''); // Inicia vazio — se não alterar, mantém o número existente
    setSelectedAvatarPreset(detectAvatarPresetId(user?.image));
    setFieldErrors({});
    updateProfile.reset();
    haptics.tap();
    setEditing(true);
  }, [user, updateProfile]);

  const cancelEdit = useCallback(() => {
    haptics.tap();
    setEditing(false);
    setFieldErrors({});
    updateProfile.reset();
  }, [updateProfile]);

  // ── Salvar perfil ────────────────────────────────────────────────────────
  const onSaveProfile = useCallback(async () => {
    const errors: typeof fieldErrors = {};
    if (!name.trim()) errors.name = t.profile.fieldRequired;
    if (!cpfLocked) {
      if (!cpf.trim()) errors.cpf = t.profile.fieldRequired;
      else if (!isValidCpf(cpf)) errors.cpf = t.auth.invalidCpf;
    }
    if (phone.trim() && !isValidPhone(phone)) errors.phone = t.profile.invalidPhone;

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const newCpfDigits = cpfLocked ? undefined : onlyDigits(cpf) || undefined;
    const newPhoneDigits = onlyDigits(phone) || undefined;

    haptics.tap();
    const result = await updateProfile.mutate({
      name: name.trim(),
      avatarPreset: selectedAvatarPreset,
      ...(newPhoneDigits ? { phone: newPhoneDigits } : {}),
      ...(newCpfDigits ? { cpf: newCpfDigits } : {}),
    });

    if (result) {
      haptics.success();
      // O backend não devolve phone no PATCH, então usamos o que o usuário digitou
      await updateUser({
        name: result.name,
        image: result.image ?? null,
        phone: result.phone ?? newPhoneDigits ?? user?.phone ?? null,
        cpf: result.cpf ?? user?.cpf ?? null,
      });
      setEditing(false);
      toast.success('Perfil atualizado com sucesso!');
    } else if (updateProfile.error) {
      toast.error(updateProfile.error);
    }
  }, [name, cpf, phone, cpfLocked, selectedAvatarPreset, updateProfile, updateUser, user?.phone, user?.cpf, toast]);


  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <Screen background={appDs.background} noPadding>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >

        {/* ═══════════════════════════════════════════════════════════════
            CARD PERFIL — modo VISUALIZAÇÃO
        ═══════════════════════════════════════════════════════════════ */}
        {!editing ? (
          <AppCard>
            {/* Avatar + nome + e-mail (cabeçalho) */}
            <View style={styles.profileHeader}>
              <UserAvatar
                name={user?.name || 'Usuário'}
                imageUrl={selectedAvatarPreset ? presetPathForId(selectedAvatarPreset) : null}
                size={64}
              />
              <View style={styles.profileHeaderInfo}>
                <AppText variant="heading" color={appDs.text} numberOfLines={1}>
                  {user?.name ?? '—'}
                </AppText>
                <AppText variant="caption" color={appDs.textSecondary} numberOfLines={1}>
                  {user?.email ?? '—'}
                </AppText>
              </View>
            </View>

            {/* Banner de cadastro incompleto */}
            {!profileComplete ? (
              <View style={styles.incompleteBanner}>
                <Ionicons name="warning-outline" size={16} color="#92400e" />
                <AppText variant="caption" color="#92400e" style={styles.incompleteBannerText}>
                  {t.profile.incompleteProfileBanner}
                </AppText>
              </View>
            ) : null}

            <View style={styles.divider} />

            {/* Campos */}
            <FieldRow label="NOME" value={user?.name ?? '—'} />
            <FieldRow label="E-MAIL" value={user?.email ?? '—'} />
            <FieldRow
              label="CPF"
              value={displayCpf(user)}
              missing={!(user?.hasCpf ?? user?.cpf)}
            />
            <FieldRow
              label="TELEFONE"
              value={displayPhone(user?.phone)}
              missing={false}
            />

            <View style={styles.divider} />

            {/* Botão editar */}
            <Pressable
              accessibilityRole="button"
              onPress={openEdit}
              style={({ pressed }) => [styles.editButton, pressed && styles.pressedSoft]}
            >
              <Ionicons name="pencil-outline" size={17} color={appDs.textOnPrimary} />
              <AppText variant="bodyStrong" color={appDs.textOnPrimary}>
                {t.profile.editProfile}
              </AppText>
            </Pressable>
          </AppCard>
        ) : null}

        {/* ═══════════════════════════════════════════════════════════════
            CARD PERFIL — modo EDIÇÃO
        ═══════════════════════════════════════════════════════════════ */}
        {editing ? (
          <AppCard>
            {/* Avatar */}
            <AppText variant="label" color={appDs.textMuted} style={styles.fieldLabel}>
              {t.profile.avatarLabel}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.profile.avatarOpenPickerA11y}
              onPress={() => { haptics.tap(); setAvatarPickerOpen(true); }}
              style={({ pressed }) => [styles.avatarTapWrap, pressed && styles.pressedSoft]}
            >
              <UserAvatar
                name={name.trim() || user?.name || 'Usuário'}
                imageUrl={selectedAvatarPreset ? presetPathForId(selectedAvatarPreset) : null}
                size={72}
              />
              <View style={styles.avatarEditBadge}>
                <Ionicons name="pencil" size={14} color={appDs.textOnPrimary} />
              </View>
            </Pressable>
            <AppText variant="caption" color={appDs.textSecondary} style={styles.avatarTapHint}>
              {t.profile.avatarTapHint}
            </AppText>

            {/* Modal avatar */}
            <Modal
              visible={avatarPickerOpen}
              animationType="fade"
              transparent
              onRequestClose={() => setAvatarPickerOpen(false)}
            >
              <View style={styles.modalRoot}>
                <Pressable
                  style={styles.modalBackdrop}
                  accessibilityRole="button"
                  accessibilityLabel={t.common.close}
                  onPress={() => setAvatarPickerOpen(false)}
                />
                <View style={styles.modalSheet}>
                  <View style={styles.modalHeader}>
                    <AppText variant="heading" color={appDs.text}>{t.profile.avatarPickerTitle}</AppText>
                    <Pressable hitSlop={HIT_SLOP} accessibilityRole="button" accessibilityLabel={t.common.close}
                      onPress={() => { haptics.tap(); setAvatarPickerOpen(false); }}>
                      <Ionicons name="close" size={26} color={appDs.textSecondary} />
                    </Pressable>
                  </View>
                  <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.modalScroll}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: selectedAvatarPreset === null }}
                      onPress={() => { haptics.tap(); setSelectedAvatarPreset(null); setAvatarPickerOpen(false); }}
                      style={({ pressed }) => [styles.avatarNoneBtn, selectedAvatarPreset === null && styles.avatarNoneBtnSelected, pressed && styles.pressedSoft]}
                    >
                      <AppText variant="bodyStrong" color={selectedAvatarPreset === null ? appDs.primary : appDs.textSecondary}>
                        {t.profile.avatarNone}
                      </AppText>
                    </Pressable>
                    <View style={styles.avatarGrid}>
                      {AVATAR_PRESET_IDS.map((id) => {
                        const selected = selectedAvatarPreset === id;
                        return (
                          <Pressable key={id} accessibilityRole="button" accessibilityLabel={AVATAR_PRESET_LABELS[id]}
                            accessibilityState={{ selected }}
                            onPress={() => { haptics.tap(); setSelectedAvatarPreset(id); setAvatarPickerOpen(false); }}
                            style={({ pressed }) => [styles.avatarOption, selected && styles.avatarOptionSelected, pressed && styles.pressedSoft]}
                          >
                            <UserAvatar name={name.trim() || user?.name || 'Usuário'} imageUrl={presetPathForId(id)} size={52} />
                          </Pressable>
                        );
                      })}
                    </View>
                  </ScrollView>
                </View>
              </View>
            </Modal>

            <View style={styles.divider} />

            {/* Nome */}
            <AppText variant="label" color={appDs.textMuted} style={styles.fieldLabel}>NOME *</AppText>
            <TextInput
              accessibilityLabel={t.profile.nameLabel}
              value={name}
              onChangeText={(v) => { setName(v); setFieldErrors((e) => ({ ...e, name: undefined })); }}
              style={[styles.input, fieldErrors.name ? styles.inputError : null]}
              placeholderTextColor={appDs.textMuted}
              placeholder="Seu nome completo"
              autoCapitalize="words"
              autoCorrect={false}
            />
            {fieldErrors.name ? <AppText variant="caption" color={appDs.danger} style={styles.feedback}>{fieldErrors.name}</AppText> : null}

            {/* E-mail (somente leitura) */}
            <AppText variant="label" color={appDs.textMuted} style={styles.fieldLabel}>E-MAIL</AppText>
            <AppText variant="body" color={appDs.textSecondary} style={styles.readOnlyValue}>
              {user?.email ?? '—'}
            </AppText>

            {/* CPF */}
            <View style={styles.fieldLabelRow}>
              <AppText variant="label" color={appDs.textMuted}>{cpfLocked ? 'CPF' : 'CPF *'}</AppText>
              {cpfLocked ? (
                <View style={styles.lockBadge}>
                  <Ionicons name="lock-closed" size={11} color={appDs.textMuted} />
                  <AppText variant="caption" color={appDs.textMuted}> não editável</AppText>
                </View>
              ) : null}
            </View>
            {cpfLocked ? (
              <AppText variant="body" color={appDs.textSecondary} style={styles.readOnlyValue}>
                {displayCpf(user)}
              </AppText>
            ) : (
              <>
                <TextInput
                  accessibilityLabel={t.profile.cpfLabel}
                  value={cpf}
                  onChangeText={(v) => { setCpf(formatCpf(v)); setFieldErrors((e) => ({ ...e, cpf: undefined })); }}
                  keyboardType="number-pad"
                  style={[styles.input, fieldErrors.cpf ? styles.inputError : null]}
                  placeholderTextColor={appDs.textMuted}
                  placeholder={t.profile.cpfPlaceholder}
                  maxLength={14}
                  autoCorrect={false}
                />
                {fieldErrors.cpf ? <AppText variant="caption" color={appDs.danger} style={styles.feedback}>{fieldErrors.cpf}</AppText> : null}
              </>
            )}

            {/* Telefone */}
            <AppText variant="label" color={appDs.textMuted} style={styles.fieldLabel}>
              TELEFONE{user?.phone ? '' : ' *'}
            </AppText>
            <TextInput
              accessibilityLabel={t.profile.phoneLabel}
              value={phone}
              onChangeText={(v) => { setPhone(formatPhone(v)); setFieldErrors((e) => ({ ...e, phone: undefined })); }}
              keyboardType="phone-pad"
              style={[styles.input, fieldErrors.phone ? styles.inputError : null]}
              placeholderTextColor={appDs.textMuted}
              placeholder={user?.phone ? displayPhone(user.phone) : t.profile.phonePlaceholder}
              maxLength={15}
              autoCorrect={false}
            />
            {user?.phone && !phone ? (
              <AppText variant="caption" color={appDs.textMuted} style={styles.feedback}>
                Deixe em branco para manter o número atual.
              </AppText>
            ) : null}
            {fieldErrors.phone ? <AppText variant="caption" color={appDs.danger} style={styles.feedback}>{fieldErrors.phone}</AppText> : null}


            {/* Botões */}
            <Pressable
              accessibilityRole="button"
              disabled={updateProfile.loading}
              onPress={onSaveProfile}
              style={({ pressed }) => [styles.primaryButton, updateProfile.loading && styles.primaryButtonDisabled, pressed && !updateProfile.loading && styles.pressedSoft]}
            >
              {updateProfile.loading ? (
                <ActivityIndicator color={appDs.textOnPrimary} />
              ) : (
                <AppText variant="bodyStrong" color={appDs.textOnPrimary}>{t.profile.saveChanges}</AppText>
              )}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={cancelEdit}
              style={({ pressed }) => [styles.cancelButton, pressed && styles.pressedSoft]}
            >
              <AppText variant="bodyStrong" color={appDs.textSecondary}>{t.profile.cancelEdit}</AppText>
            </Pressable>
          </AppCard>
        ) : null}

      </ScrollView>
    </Screen>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-componente: linha de campo somente-leitura
// ─────────────────────────────────────────────────────────────────────────────
function FieldRow({ label, value, missing }: { label: string; value: string; missing?: boolean }) {
  return (
    <View style={fieldRowStyles.row}>
      <AppText variant="label" color={appDs.textMuted} style={fieldRowStyles.label}>{label}</AppText>
      <View style={fieldRowStyles.valueRow}>
        <AppText variant="body" color={missing ? appDs.textMuted : appDs.text} style={fieldRowStyles.value}>
          {value}
        </AppText>
        {missing ? (
          <View style={fieldRowStyles.missingBadge}>
            <AppText variant="caption" color="#92400e">pendente</AppText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const fieldRowStyles = StyleSheet.create({
  row: {
    paddingVertical: spacing.xs,
  },
  label: {
    marginBottom: 2,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  value: {
    flex: 1,
  },
  missingBadge: {
    backgroundColor: '#fef3c7',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
});

// ─────────────────────────────────────────────────────────────────────────────
// Estilos
// ─────────────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    gap: spacing.sm,
    paddingBottom: spacing.xxxl,
  },

  // ── Perfil view mode
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  profileHeaderInfo: {
    flex: 1,
    gap: 2,
  },
  incompleteBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    backgroundColor: '#fef3c7',
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.xs,
  },
  incompleteBannerText: {
    flex: 1,
    lineHeight: 18,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: appDs.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    marginTop: spacing.xs,
  },

  // ── Perfil edit mode
  fieldLabel: {
    marginTop: spacing.md,
  },
  avatarTapWrap: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    position: 'relative',
  },
  avatarEditBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: appDs.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: appDs.surface,
  },
  avatarTapHint: {
    marginTop: spacing.sm,
  },

  // ── Modal avatar
  modalRoot: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  modalSheet: {
    zIndex: 1,
    maxHeight: '82%',
    borderRadius: radius.xl,
    backgroundColor: appDs.surface,
    borderWidth: 1,
    borderColor: appDs.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    ...appDs.shadows.card,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  modalScroll: {
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  avatarGrid: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
    justifyContent: 'center',
  },
  avatarNoneBtn: {
    borderWidth: 1,
    borderColor: appDs.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: appDs.surfaceElevated,
  },
  avatarNoneBtnSelected: {
    borderColor: appDs.primary,
    backgroundColor: appDs.primaryDim,
  },
  avatarOption: {
    borderWidth: 2,
    borderColor: appDs.border,
    borderRadius: radius.pill,
    padding: 2,
  },
  avatarOptionSelected: {
    borderColor: appDs.primary,
  },

  // ── Inputs
  input: {
    ...typography.body,
    borderWidth: 1,
    borderColor: appDs.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    color: appDs.text,
    backgroundColor: appDs.surfaceElevated,
    marginTop: spacing.xxs,
  },
  inputError: {
    borderColor: appDs.danger,
  },
  readOnlyValue: {
    marginTop: spacing.xxs,
    paddingVertical: spacing.xs,
  },
  feedback: {
    marginTop: spacing.xs,
  },

  // ── Botões
  primaryButton: {
    marginTop: spacing.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderRadius: radius.md,
    backgroundColor: appDs.primary,
  },
  primaryButtonDisabled: {
    opacity: 0.45,
  },
  cancelButton: {
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: appDs.border,
  },

  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  lockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: appDs.surfaceElevated,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: appDs.border,
  },

  // ── Layout geral
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: appDs.border,
    marginVertical: spacing.md,
  },
  pressedSoft: {
    opacity: 0.88,
  },
});
