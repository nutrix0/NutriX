import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { AXIS_TEXT_MAX, weekColumns } from './scale';

export interface HeatDay {
  localDate: string;
  level: number;
}

/**
 * Calendar heatmap: one row per week (Monday first), one blue step per activity level (0–3). Each cell is a
 * button announcing its day and what happened; the selected day is described above the grid.
 */
export function ActivityHeatmap<T extends HeatDay>({
  days,
  weekdays,
  describe,
  labels,
}: {
  days: readonly T[];
  /** Seven short weekday names, Monday first. */
  weekdays: string[];
  describe: (day: T) => string;
  labels: { less: string; more: string; hint: string };
}) {
  const { chart, colors, radius } = useTheme();
  const [active, setActive] = useState<string | null>(null);
  const rows = weekColumns(days);
  const selected = days.find((d) => d.localDate === active);

  return (
    <View style={styles.wrap}>
      <Text variant="caption" color={selected ? 'text' : 'textMuted'} style={styles.readout}>
        {selected ? describe(selected) : labels.hint}
      </Text>
      <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {weekdays.map((w, i) => (
          <Text key={i} variant="caption" maxFontSizeMultiplier={AXIS_TEXT_MAX} color="textMuted" style={styles.head}>
            {w}
          </Text>
        ))}
      </View>
      {rows.map((row, ri) => (
        <View key={ri} style={styles.row}>
          {row.map((d, ci) =>
            d ? (
              <Pressable
                key={d.localDate}
                accessibilityRole="button"
                accessibilityLabel={describe(d)}
                accessibilityState={{ selected: d.localDate === active }}
                onPress={() => setActive(d.localDate === active ? null : d.localDate)}
                style={[
                  styles.cell,
                  {
                    borderRadius: radius.sm,
                    backgroundColor: chart.heat[Math.max(0, Math.min(3, d.level))],
                    borderColor: d.localDate === active ? colors.text : 'transparent',
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={AXIS_TEXT_MAX}
                  variant="caption"
                  style={[styles.day, { color: chart.heatInk[Math.max(0, Math.min(3, d.level))] }]}
                >
                  {Number(d.localDate.slice(8))}
                </Text>
              </Pressable>
            ) : (
              <View
                key={`e${ci}`}
                style={[styles.cell, styles.empty, { borderRadius: radius.sm, borderColor: colors.border }]}
              />
            ),
          )}
        </View>
      ))}
      <View style={styles.scale} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text variant="caption" color="textMuted">
          {labels.less}
        </Text>
        {chart.heat.map((c) => (
          <View key={c} style={[styles.swatch, { backgroundColor: c, borderRadius: 3 }]} />
        ))}
        <Text variant="caption" color="textMuted">
          {labels.more}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  readout: { minHeight: 18, marginBottom: 2 },
  row: { flexDirection: 'row', gap: 4 },
  head: { flex: 1, textAlign: 'center', fontSize: 11 },
  cell: { flex: 1, aspectRatio: 1, maxHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  empty: { borderWidth: 1, borderStyle: 'dashed' },
  day: { fontSize: 11 },
  scale: { flexDirection: 'row', alignItems: 'center', gap: 4, justifyContent: 'flex-end', marginTop: 4 },
  swatch: { width: 12, height: 12 },
});
