import { Stack } from 'expo-router';
import { useNutritionSyncAgent } from '@/features/nutrition/sync';
import { useWorkoutSyncAgent } from '@/features/workouts/sync';
import { useTheme } from '@/theme/ThemeProvider';

/** Signed-in, onboarded area: tabs plus pushed detail screens (each sets its own title). */
export default function AppLayout() {
  const { colors } = useTheme();
  // Uploads offline workouts from anywhere in the signed-in app (start, foreground, every 60 s while pending).
  useWorkoutSyncAgent();
  // Same for food and water entries.
  useNutritionSyncAgent();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}
