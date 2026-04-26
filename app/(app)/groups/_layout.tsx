import { Stack } from 'expo-router';

import { appShellColors as C, fontFamilies } from '../../../src/theme';

export default function GroupsStackLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor: C.background,
        },
        headerTintColor: C.textPrimary,
        headerTitleStyle: {
          fontFamily: fontFamilies.semiBold,
          fontSize: 16,
          color: C.textPrimary,
        },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: C.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="[id]" options={{ title: 'Grupo' }} />
    </Stack>
  );
}
