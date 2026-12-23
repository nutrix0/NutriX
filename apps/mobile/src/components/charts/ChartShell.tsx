import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';

export interface LegendItem {
  label: string;
  color: string;
  shape?: 'line' | 'dot' | 'band' | 'dash' | 'square';
}

/** Swatch + label; labels use text colours, the swatch carries the identity. */
export function Legend({ items }: { items: LegendItem[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {items.map((it) => (
        <View key={it.label} style={styles.legendItem}>
          {it.shape === 'dot' ? (
            <View style={[styles.dot, { backgroundColor: it.color, borderColor: colors.surface }]} />
          ) : it.shape === 'band' ? (
            <View style={[styles.band, { backgroundColor: it.color }]} />
          ) : it.shape === 'square' ? (
            <View style={[styles.square, { backgroundColor: it.color }]} />
          ) : it.shape === 'dash' ? (
            <View style={styles.dashRow}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={[styles.dash, { backgroundColor: it.color }]} />
              ))}
            </View>
          ) : (
            <View style={[styles.line, { backgroundColor: it.color }]} />
          )}
          <Text variant="caption" color="textMuted">
            {it.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Rows for the table view (the accessible, colour-free reading of a chart). */
export function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="list" style={[styles.table, { borderColor: colors.border }]}>
      <View style={[styles.tr, { borderColor: colors.border }]}>
        {head.map((h, i) => (
          <Text key={h} variant="overline" color="textMuted" style={[styles.td, i ? styles.num : null]}>
            {h}
          </Text>
        ))}
      </View>
      {rows.map((r, ri) => (
        <View
          key={ri}
          accessible
          accessibilityLabel={r.map((c, i) => `${head[i]}: ${c}`).join(', ')}
          style={[styles.tr, { borderColor: colors.border }]}
        >
          {r.map((c, i) => (
            <Text key={i} variant="caption" style={[styles.td, i ? styles.num : null]}>
              {String(c)}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/**
 * Measures its width, turns touch/drag/hover into an x position (`onScrub`), and shows a one-line readout
 * above the plot plus a "Show as table" toggle. The plot itself is drawn by `children(width)`.
 */
export function ChartShell({
  height,
  summary,
  readout,
  onScrub,
  table,
  legend,
  children,
}: {
  height: number;
  /** Screen-reader description of the whole chart. */
  summary: string;
  readout: string | null;
  /** Pointer x inside the plot (null when it leaves) and the plot's width. */
  onScrub: (x: number | null, width: number) => void;
  table: { head: string[]; rows: (string | number)[][] };
  legend?: LegendItem[];
  children: (width: number) => ReactNode;
}) {
  const { t } = useTranslation('progress');
  const [width, setWidth] = useState(0);
  const [showTable, setShowTable] = useState(false);
  const x = (e: GestureResponderEvent) => e.nativeEvent.locationX;

  return (
    <View style={styles.wrap}>
      <Text variant="caption" color={readout ? 'text' : 'textMuted'} numberOfLines={2} style={styles.readout}>
        {readout ?? t('chart.hint')}
      </Text>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={summary}
        style={{ height }}
        onLayout={(e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width))}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => onScrub(x(e), width)}
        onResponderMove={(e) => onScrub(x(e), width)}
        onPointerMove={(e) => {
          if (e.nativeEvent.pointerType === 'mouse') onScrub(e.nativeEvent.offsetX, width);
        }}
        onPointerLeave={() => onScrub(null, width)}
      >
        {width > 0 ? children(width) : null}
      </View>
      {legend && legend.length > 1 ? <Legend items={legend} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showTable }}
        onPress={() => setShowTable((v) => !v)}
        hitSlop={8}
        style={styles.toggle}
      >
        <Text variant="caption" color="primary">
          {showTable ? t('chart.hideTable') : t('chart.showTable')}
        </Text>
      </Pressable>
      {showTable ? <DataTable head={table.head} rows={table.rows} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  readout: { minHeight: 18 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  line: { width: 16, height: 2, borderRadius: 1 },
  dashRow: { flexDirection: 'row', gap: 2 },
  dash: { width: 4, height: 1.5 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1 },
  band: { width: 16, height: 10, borderRadius: 2, opacity: 0.35 },
  square: { width: 10, height: 10, borderRadius: 2 },
  toggle: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  table: { borderTopWidth: StyleSheet.hairlineWidth },
  tr: { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, gap: 8 },
  td: { flex: 1 },
  num: { textAlign: 'right' },
});
