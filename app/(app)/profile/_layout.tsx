import { Stack } from 'expo-router';
import { View } from 'react-native';

import { ShellProfileAvatarTrailing } from '../../../src/components/AppShellHeader';
import { t } from '../../../src/i18n/pt-BR';
import { spacing } from '../../../src/theme';
import { appShellColors as C, fontFamilies } from '../../../src/theme';

export default function ProfileStackLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: C.background },
        headerTintColor: C.textPrimary,
        headerTitleStyle: {
          fontFamily: fontFamilies.semiBold,
          fontSize: 16,
          color: C.textPrimary,
        },
        headerShadowVisible: false,
        headerBackTitle: t.common.back,
        contentStyle: { backgroundColor: C.background },
        animation: 'slide_from_right',
        headerRight: () => (
          <View style={{ marginRight: spacing.sm }}>
            <ShellProfileAvatarTrailing avatarSize={34} />
          </View>
        ),
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="history" options={{ title: t.profile.premium.history.title }} />
      <Stack.Screen
        name="achievements"
        options={{ title: t.profile.premium.achievements.title }}
      />
      <Stack.Screen name="settings" options={{ title: t.profile.editProfileTitle }} />
      <Stack.Screen name="change-password" options={{ title: t.profile.premium.changePasswordTitle }} />
      <Stack.Screen name="plan" options={{ title: t.profile.premium.planRoute.title }} />
    </Stack>
  );
}
