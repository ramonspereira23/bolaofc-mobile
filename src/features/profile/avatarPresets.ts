export const AVATAR_PRESET_IDS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

export type AvatarPresetId = (typeof AVATAR_PRESET_IDS)[number];

export const AVATAR_PRESET_LABELS: Record<AvatarPresetId, string> = {
  '1': 'Camisa verde',
  '2': 'Camisa azul',
  '3': 'Camisa vermelha',
  '4': 'Goleiro ouro',
  '5': 'Camisa roxa',
  '6': 'Faixa laranja',
  '7': 'Boné ciano',
  '8': 'Camisa rosa',
};

export function presetPathForId(id: AvatarPresetId): string {
  return `/avatars/${id}.svg`;
}

export function detectAvatarPresetId(imageUrl?: string | null): AvatarPresetId | null {
  if (!imageUrl) return null;
  const match = imageUrl.match(/\/avatars\/([1-8])\.svg(?:[?#]|$)/i);
  if (!match) return null;
  return match[1] as AvatarPresetId;
}

