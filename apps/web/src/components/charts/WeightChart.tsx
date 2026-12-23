import { bandPath, dayIndex, linePath, linear, niceTicks } from '@/lib/chart-scale';
import styles from './charts.module.css';

export interface WeightPoint {
  localDate: string;
  weightKg: number;
  emaKg: number | null;
  bandLowKg: number | null;
  bandHighKg: number | null;
}

const W = 560;
const H = 240;
const PAD = { top: 12, right: 12, bottom: 28, left: 44 };

/** Weigh-ins as dots, the smoothed trend as a line with its uncertainty band. */
export function WeightChart({
  points,
  label,
  formatKg,
  formatDate,
  legend,
}: {
  points: WeightPoint[];
  label: string;
  formatKg: (v: number) => string;
  formatDate: (d: string) => string;
  legend: { weighIns: string; trend: string };
}) {
  if (points.length === 0) return null;
  const first = points[0]!.localDate;
  const last = points[points.length - 1]!.localDate;
  const span = Math.max(1, dayIndex(first, last));
  const values = points.flatMap((p) => [p.weightKg, p.bandLowKg ?? p.weightKg, p.bandHighKg ?? p.weightKg]);
  const ticks = niceTicks(Math.min(...values), Math.max(...values), 4, 0.3);
  const x = linear([0, span], [PAD.left, W - PAD.right]);
  const y = linear([ticks[0]!, ticks[ticks.length - 1]!], [H - PAD.bottom, PAD.top]);
  const at = (d: string) => x(dayIndex(first, d));
  const withEma = points.filter((p) => p.emaKg !== null);
  const band = bandPath(
    withEma
      .filter((p) => p.bandLowKg !== null && p.bandHighKg !== null)
      .map((p) => ({ x: at(p.localDate), low: y(p.bandLowKg!), high: y(p.bandHighKg!) })),
  );
  const line = linePath(withEma.map((p) => ({ x: at(p.localDate), y: y(p.emaKg!) })));
  const xLabels = span > 1 ? [first, points[Math.floor(points.length / 2)]!.localDate, last] : [first];
  return (
    <figure className={styles.figure}>
      <svg viewBox={`0 0 ${W} ${H}`} className={styles.svg} role="img" aria-label={label}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className={styles.grid} />
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" className={styles.axis}>
              {formatKg(t)}
            </text>
          </g>
        ))}
        {band ? <path d={band} className={styles.s1Band} /> : null}
        {line ? <path d={line} className={styles.s1Line} /> : null}
        {points.map((p) => (
          <circle key={p.localDate} cx={at(p.localDate)} cy={y(p.weightKg)} r={3.5} className={styles.dot} />
        ))}
        {[...new Set(xLabels)].map((d, i, all) => (
          <text
            key={d}
            x={at(d)}
            y={H - 8}
            textAnchor={all.length === 1 ? 'start' : i === 0 ? 'start' : i === all.length - 1 ? 'end' : 'middle'}
            className={styles.axis}
          >
            {formatDate(d)}
          </text>
        ))}
      </svg>
      <ul className={styles.legend} aria-hidden="true">
        <li>
          <span className={styles.keyDot} /> {legend.weighIns}
        </li>
        <li>
          <span className={styles.key} /> {legend.trend}
        </li>
      </ul>
    </figure>
  );
}
