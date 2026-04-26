import { Stack } from 'expo-router';

import { appShellColors } from '../../src/theme';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: appShellColors.background },
        animation: 'slide_from_right',
      }}
    />
  );
}
