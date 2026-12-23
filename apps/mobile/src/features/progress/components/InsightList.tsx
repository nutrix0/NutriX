import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import type { Insight } from '../types';

const ICON = { positive: 'checkmark-circle', neutral: 'ellipse-outline', attention: 'alert-circle' } as const;

/** Server-written observations; tone is shown by icon and colour together, never colour alone. */
export function InsightList({ insights }: { insights: readonly Insight[] }) {
  const { colors } = useTheme();
  const tint = { positive: colors.primary, neutral: colors.textMuted, attention: colors.warning } as const;
  return (
    <View style={styles.list}>
      {insights.map((i) => (
        <View key={i.code} style={styles.row}>
          <Ionicons name={ICON[i.tone]} size={18} color={tint[i.tone]} style={styles.icon} />
          <Text style={styles.text}>{i.message}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  icon: { marginTop: 3 },
  text: { flex: 1 },
});
