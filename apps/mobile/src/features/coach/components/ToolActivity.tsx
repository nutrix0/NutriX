import { ActivityIndicator, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

const KNOWN = new Set([
  'get_today',
  'get_targets',
  'get_workout_plan',
  'get_meal_plan_day',
  'search_foods',
  'search_exercises',
  'get_progress',
  'propose_plan_change',
]);

/** "Checking your plan…" while the coach reads your data, "Thinking…" otherwise. */
export function ToolActivity({ tool }: { tool: string | null }) {
  const { t } = useTranslation('coach');
  const { colors } = useTheme();
  const label = tool ? t(`chat.tool.${KNOWN.has(tool) ? tool : 'default'}`) : t('chat.thinking');
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' }}
    >
      <ActivityIndicator color={colors.primary} size="small" />
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
    </View>
  );
}
