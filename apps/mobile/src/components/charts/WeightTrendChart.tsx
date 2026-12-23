import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { Text } from '@/components/ui/Text';
import { AXIS_TEXT_MAX, bandPath, dayIndex, linear, linePath, nearestIndex, niceTicks } from './scale';
import { useTheme } from '@/theme/ThemeProvider';
import { ChartShell } from './ChartShell';

export interface WeightChartPoint {
  localDate: string;
  weightKg: number;
  emaKg: number;
  bandLowKg: number | null;
  bandHighKg: number | null;
}

const HEIGHT = 190;
/** Room for axis labels, which grow with the text size up to AXIS_TEXT_MAX (the data table scales fully). */
const PAD = { left: 46, right: 10, top: 8, bottom: 26 };

/**
 * Weigh-ins (orange dots) with the smoothed trend (blue line) and its uncertainty band (blue wash). One y-axis (kg),
 * days along x from `from` to `to`.
 */
export function WeightTrendChart({
  points,
  from,
  to,
  labels,
  formatKg,
  formatDate,
}: {
  points: readonly WeightChartPoint[];
  from: string;
  to: string;
  labels: {
    weighIn: string;
    trend: string;
    band: string;
    date: string;
    summary: string;
    readout: (p: WeightChartPoint) => string;
  };
  formatKg: (kg: number) => string;
  formatDate: (date: string) => string;
}) {
  const { chart, colors } = useTheme();
  const [active, setActive] = useState<number | null>(null);
  const span = Math.max(1, dayIndex(from, to));

  const ticks = useMemo(() => {
    const values = points.flatMap((p) => [p.weightKg, p.emaKg, p.bandLowKg ?? p.emaKg, p.bandHighKg ?? p.emaKg]);
    return niceTicks(Math.min(...values), Math.max(...values), 4, 0.3);
  }, [points]);

  const geometry = (width: number) => {
    const x = linear([0, span], [PAD.left, width - PAD.right]);
    const y = linear([ticks[0]!, ticks[ticks.length - 1]!], [HEIGHT - PAD.bottom, PAD.top]);
    const xs = points.map((p) => x(dayIndex(from, p.localDate)));
    return { x, y, xs };
  };

  const selected = active !== null ? points[active] : undefined;

  return (
    <ChartShell
      height={HEIGHT}
      summary={labels.summary}
      readout={selected ? labels.readout(selected) : null}
      onScrub={(px, w) => setActive(px === null || !w ? null : nearestIndex(geometry(w).xs, px))}
      legend={[
        { label: labels.trend, color: chart.series1, shape: 'line' },
        { label: labels.band, color: chart.series1, shape: 'band' },
        { label: labels.weighIn, color: chart.series2, shape: 'dot' },
      ]}
      table={{
        head: [labels.date, labels.weighIn, labels.trend],
        rows: [...points].reverse().map((p) => [formatDate(p.localDate), formatKg(p.weightKg), formatKg(p.emaKg)]),
      }}
    >
      {(w) => {
        const { x, y, xs } = geometry(w);
        const band = points
          .filter((p) => p.bandLowKg !== null && p.bandHighKg !== null)
          .map((p) => ({ x: x(dayIndex(from, p.localDate)), low: y(p.bandLowKg!), high: y(p.bandHighKg!) }));
        const trend = linePath(points.map((p, i) => ({ x: xs[i]!, y: y(p.emaKg) })));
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
              {band ? <Path d={bandPath(band)} fill={chart.series1} fillOpacity={0.12} /> : null}
              <Path
                d={trend}
                stroke={chart.series1}
                strokeWidth={2}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {selected && active !== null ? (
                <Line
                  x1={xs[active]}
                  x2={xs[active]}
                  y1={PAD.top}
                  y2={HEIGHT - PAD.bottom}
                  stroke={chart.reference}
                  strokeWidth={1}
                />
              ) : null}
              {points.map((p, i) => (
                <Circle
                  key={p.localDate}
                  cx={xs[i]}
                  cy={y(p.weightKg)}
                  r={i === active ? 6 : 4}
                  fill={chart.series2}
                  stroke={colors.surface}
                  strokeWidth={2}
                />
              ))}
            </Svg>
            {ticks.map((tk) => (
              <Text
                key={tk}
                variant="caption"
                maxFontSizeMultiplier={AXIS_TEXT_MAX}
                color="textMuted"
                style={[styles.yTick, { top: y(tk) - 9 }]}
                accessibilityElementsHidden
              >
                {formatKg(tk)}
              </Text>
            ))}
            <Text
              variant="caption"
              maxFontSizeMultiplier={AXIS_TEXT_MAX}
              color="textMuted"
              style={[styles.xTick, { left: PAD.left }]}
            >
              {formatDate(from)}
            </Text>
            <Text
              variant="caption"
              maxFontSizeMultiplier={AXIS_TEXT_MAX}
              color="textMuted"
              style={[styles.xTick, { right: PAD.right }]}
            >
              {formatDate(to)}
            </Text>
          </View>
        );
      }}
    </ChartShell>
  );
}

const styles = StyleSheet.create({
  yTick: { position: 'absolute', left: 0, width: PAD.left - 6, textAlign: 'right', fontSize: 11 },
  xTick: { position: 'absolute', bottom: 0, fontSize: 11 },
});
