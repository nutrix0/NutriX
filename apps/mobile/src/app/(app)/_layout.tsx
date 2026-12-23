import { Stack } from 'expo-router';
import { useNutritionSyncAgent } from '@/features/nutrition/sync';
import { BadgeCelebration } from '@/features/progress/components/BadgeCelebration';
import { useProgressSyncAgent } from '@/features/progress/sync';
import { usePushTaps } from '@/features/progress/usePushTaps';
import { useWorkoutSyncAgent } from '@/features/workouts/sync';
import { useHeaderOptions } from '@/theme/navigation';

/** Signed-in, onboarded area: tabs plus pushed detail screens (each sets its own title). */
export default function AppLayout() {
  const header = useHeaderOptions();
  // Uploads offline workouts from anywhere in the signed-in app (start, foreground, every 60 s while pending).
  useWorkoutSyncAgent();
  // Same for food and water entries.
  useNutritionSyncAgent();
  // And weigh-ins, sleep and steps; badges earned by those uploads are celebrated once.
  useProgressSyncAgent();
  // Tapping a push notification opens its screen.
  usePushTaps();
  return (
    <>
      <Stack screenOptions={header}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
      <BadgeCelebration />
    </>
  );
}
