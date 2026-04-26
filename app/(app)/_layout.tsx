import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TabBarIcon } from '../../src/components/ui';
import { appShellColors as C, fontFamilies } from '../../src/theme';

const tabBarShadow = Platform.select({
  ios: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
  },
  android: { elevation: 12 },
  default: {},
});

export default function AppTabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <>
      <StatusBar style="light" />
      <Tabs
        screenOptions={{
          headerStyle: {
            backgroundColor: C.background,
            borderBottomWidth: 1,
            borderBottomColor: 'rgba(255,255,255,0.04)',
          },
          headerTintColor: C.textPrimary,
          headerTitleStyle: {
            fontFamily: fontFamilies.semiBold,
            fontSize: 16,
            color: C.textPrimary,
          },
          headerShadowVisible: false,
          tabBarActiveTintColor: C.tabBarActive,
          tabBarInactiveTintColor: C.tabBarInactive,
          tabBarStyle: {
            backgroundColor: C.background,
            borderTopWidth: 0,
            elevation: 0,
            height: 64 + insets.bottom,
            paddingTop: 8,
            paddingBottom: insets.bottom,
            ...tabBarShadow,
          },
          tabBarLabelStyle: {
            fontFamily: fontFamilies.semiBold,
            fontSize: 10,
            marginTop: 2,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Início',
            headerShown: false,
            tabBarIcon: ({ color, focused }) => (
              <TabBarIcon name="home-outline" color={color} focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="groups"
          options={{
            title: 'Grupos',
            headerShown: false,
            tabBarIcon: ({ color, focused }) => (
              <TabBarIcon name="people-outline" color={color} focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="bets"
          options={{
            title: 'Palpites',
            headerShown: false,
            tabBarIcon: ({ color, focused }) => (
              <TabBarIcon name="football-outline" color={color} focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="ranking"
          options={{
            title: 'Ranking',
            headerShown: false,
            tabBarIcon: ({ color, focused }) => (
              <TabBarIcon name="trophy-outline" color={color} focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Perfil',
            headerShown: false,
            tabBarIcon: ({ color, focused }) => (
              <TabBarIcon name="person-outline" color={color} focused={focused} />
            ),
          }}
        />
        <Tabs.Screen name="retroactive" options={{ href: null, title: 'Retroativos' }} />
        <Tabs.Screen
          name="round"
          options={{ href: null, title: 'Rodada', headerShown: false }}
        />
        <Tabs.Screen
          name="complete-profile"
          options={{
            href: null,
            title: 'Completar cadastro',
            headerShown: false,
            tabBarStyle: { display: 'none' },
          }}
        />
      </Tabs>
    </>
  );
}
