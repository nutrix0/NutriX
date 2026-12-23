import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { Text } from '@/components/ui/Text';
import { AXIS_TEXT_MAX, columnPath, linear, niceTicks } from './scale';
import { useTheme } from '@/theme/ThemeProvider';
import { ChartShell } from './ChartShell';

export interface BarDay {
  localDate: string;
  /** null = nothing logged that day (no bar, shown as "—" in the table). */
  value: number | null;
}

const HEIGHT = 150;
/** Room for axis labels, which grow with the text size up to AXIS_TEXT_MAX (the data table scales fully). */
const PAD = { left: 46, right: 10, top: 10, bottom: 26 };

/**
 * One column per day (blue), from a single zero baseline, with an optional dashed target line or a shaded target
 * range. Columns are at most 24 px wide with a 4 px rounded data end.
 */
export function DailyBarChart({
  days,
  target,
  range,
  format,
  formatTick,
  formatDate,
  labels,
}: {
  days: readonly BarDay[];
  target?: number | null;
  range?: { min: number; max: number } | null;
  format: (v: number) => string;
  /** Axis tick labels (plain numbers; the unit is in the chart title). Defaults to `format`. */
  formatTick?: (v: number) => string;
  formatDate: (date: string, short?: boolean) => string;
  labels: { value: string; date: string; target?: string; summary: string; none: string };
}) {
  const { chart, colors } = useTheme();
  const [active, setActive] = useState<number | null>(null);

  const ticks = useMemo(() => {
    const values = days.map((d) => d.value ?? 0);
    const top = Math.max(...values, target ?? 0, range?.max ?? 0, 1);
    return niceTicks(0, top, 3);
  }, [days, target, range]);

  const geometry = (width: number) => {
    const band = (width - PAD.left - PAD.right) / Math.max(1, days.length);
    const barW = Math.max(3, Math.min(24, band * 0.62));
    const y = linear([0, ticks[ticks.length - 1]!], [HEIGHT - PAD.bottom, PAD.top]);
    const cx = (i: number) => PAD.left + band * i + band / 2;
    return { band, barW, y, cx };
  };

  const selected = active !== null ? days[active] : undefined;
  const readout = selected
    ? `${formatDate(selected.localDate)} · ${selected.value === null ? labels.none : format(selected.value)}${
        target
          ? ` · ${labels.target ?? ''} ${format(target)}`
          : range
            ? ` · ${labels.target ?? ''} ${format(range.min)}–${format(range.max)}`
            : ''
      }`
    : null;
  const xLabelEvery = days.length > 10 ? Math.ceil(days.length / 5) : 1;

  return (
    <ChartShell
      height={HEIGHT}
      summary={labels.summary}
      readout={readout}
      onScrub={(px, w) => {
        if (px === null || !w) return setActive(null);
        const { band } = geometry(w);
        const i = Math.floor((px - PAD.left) / band);
        setActive(i >= 0 && i < days.length ? i : null);
      }}
      table={{
        head: [labels.date, labels.value],
        rows: days.map((d) => [formatDate(d.localDate), d.value === null ? '—' : format(d.value)]),
      }}
    >
      {(w) => {
        const { band, barW, y, cx } = geometry(w);
        const base = y(0);
        return (
          <View>
            <Svg width={w} height={HEIGHT}>
              {ticks.map((tk) => (
                <Line
                  key={tk}
                  x1={PAD.left}
                  x2={w - PAD.right}
                  y1={y(tk)}
                  y2={y(tk)}
                  stroke={chart.grid}
                  strokeWidth={1}
                />
              ))}
              {range ? (
                <Rect
                  x={PAD.left}
                  width={w - PAD.left - PAD.right}
                  y={y(range.max)}
                  height={Math.max(1, y(range.min) - y(range.max))}
                  fill={chart.reference}
                  fillOpacity={0.1}
                />
              ) : null}
              {active !== null ? (
                <Rect
                  x={PAD.left + band * active}
                  width={band}
                  y={PAD.top}
                  height={base - PAD.top}
                  fill={colors.surfaceAlt}
                />
              ) : null}
              {days.map((d, i) =>
                d.value ? (
                  <Path
                    key={d.localDate}
                    d={columnPath(cx(i) - barW / 2, barW, y(d.value), base)}
                    fill={chart.series1}
                  />
                ) : null,
              )}
              {target ? (
                <Line
                  x1={PAD.left}
                  x2={w - PAD.right}
                  y1={y(target)}
                  y2={y(target)}
                  stroke={chart.reference}
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                />
              ) : null}
            </Svg>
            {ticks.map((tk) => (
              <Text
                key={tk}
                variant="caption"
                maxFontSizeMultiplier={AXIS_TEXT_MAX}
                color="textMuted"
                style={[styles.yTick, { top: y(tk) - 9 }]}
              >
                {(formatTick ?? format)(tk)}
              </Text>
            ))}
            {target ? (
              <Text
                variant="caption"
                maxFontSizeMultiplier={AXIS_TEXT_MAX}
                color="textMuted"
                style={[styles.refLabel, { top: y(target) - 17, right: PAD.right }]}
              >
                {`${labels.target ?? ''} ${format(target)}`.trim()}
              </Text>
            ) : null}
            {days.map((d, i) =>
              i % xLabelEvery === 0 ? (
                <Text
                  key={d.localDate}
                  variant="caption"
                  maxFontSizeMultiplier={AXIS_TEXT_MAX}
                  color={i === active ? 'text' : 'textMuted'}
                  style={[styles.xTick, { left: cx(i) - 20 }]}
                >
                  {formatDate(d.localDate, true)}
                </Text>
              ) : null,
            )}
          </View>
        );
      }}
    </ChartShell>
  );
}

const styles = StyleSheet.create({
  yTick: { position: 'absolute', left: 0, width: PAD.left - 6, textAlign: 'right', fontSize: 11 },
  refLabel: { position: 'absolute', fontSize: 11 },
  xTick: { position: 'absolute', bottom: 0, width: 40, textAlign: 'center', fontSize: 11 },
});
