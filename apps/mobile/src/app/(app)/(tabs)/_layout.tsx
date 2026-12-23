import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View, type ColorValue } from 'react-native';
import { Text } from '@/components/ui/Text';
import { useHeaderOptions } from '@/theme/navigation';
import { useEffectiveTextScale } from '@/theme/fontScale';
import { useTheme } from '@/theme/ThemeProvider';

const TAB_LABEL_MAX = 1.35;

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
  const { colors, fontScale } = useTheme();
  const textScale = useEffectiveTextScale(fontScale);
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
          // Grows with the text size so labels never clip (WCAG 1.4.4).
          height: Math.round(56 + 15 * Math.min(textScale, TAB_LABEL_MAX)),
          paddingTop: 6,
          paddingBottom: 10,
        },
        // Five labels share the bar, so they grow with the text size up to TAB_LABEL_MAX (screen titles say the same).
        tabBarLabel: ({ color, children }) => (
          <Text
            variant="caption"
            maxFontSizeMultiplier={TAB_LABEL_MAX}
            numberOfLines={1}
            style={{ color: color as string, fontSize: hi ? 11 : 11.5, lineHeight: 15 }}
          >
            {children}
          </Text>
        ),
        headerStyle: header.headerStyle,
        headerTintColor: header.headerTintColor,
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerTitleStyle: { ...header.headerTitleStyle, fontSize: (hi ? 21 : 27) * fontScale },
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
