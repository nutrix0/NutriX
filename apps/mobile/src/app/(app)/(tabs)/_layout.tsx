import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View, type ColorValue } from 'react-native';
import { fontFamilyFor } from '@/theme/fonts';
import { useHeaderOptions } from '@/theme/navigation';
import { useTheme } from '@/theme/ThemeProvider';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Outline icon at rest, filled with a small brass mark when the tab is active. */
function tabIcon(base: string, mark: string) {
  return function TabIcon({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) {
    const name = (focused ? base : `${base}-outline`) as IconName;
    return (
      <View style={{ alignItems: 'center', gap: 3 }}>
        <Ionicons name={name} color={color as string} size={size - 1} />
        <View
          style={{
            width: 4,
            height: 4,
            borderRadius: 2,
            backgroundColor: focused ? mark : 'transparent',
          }}
        />
      </View>
    );
  };
}

export default function TabsLayout() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const header = useHeaderOptions();
  const hi = i18n.language === 'hi';
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 70,
          paddingTop: 6,
          paddingBottom: 10,
        },
        tabBarLabelStyle: { fontSize: hi ? 11 : 11.5, fontFamily: fontFamilyFor('label', hi ? 'devanagari' : 'latin') },
        headerStyle: header.headerStyle,
        headerTintColor: header.headerTintColor,
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerTitleStyle: { ...header.headerTitleStyle, fontSize: hi ? 21 : 27 },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: t('tabs.today'), headerShown: false, tabBarIcon: tabIcon('today', colors.accentStrong) }}
      />
      <Tabs.Screen
        name="workouts"
        options={{ title: t('tabs.workouts'), tabBarIcon: tabIcon('barbell', colors.accentStrong) }}
      />
      <Tabs.Screen
        name="diet"
        options={{ title: t('tabs.diet'), tabBarIcon: tabIcon('restaurant', colors.accentStrong) }}
      />
      <Tabs.Screen
        name="progress"
        options={{ title: t('tabs.progress'), tabBarIcon: tabIcon('trending-up', colors.accentStrong) }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: t('tabs.profile'), tabBarIcon: tabIcon('person-circle', colors.accentStrong) }}
      />
    </Tabs>
  );
}
