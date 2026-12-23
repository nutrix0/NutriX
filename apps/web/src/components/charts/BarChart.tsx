import { columnPath, linear, niceTicks } from '@/lib/chart-scale';
import styles from './charts.module.css';

const PAD = { top: 12, right: 8, bottom: 26, left: 48 };

/** One column per day; an optional dashed target line. Days without data show a faint stub. */
export function BarChart({
  days,
  target,
  label,
  formatValue,
  formatDay,
  legend,
  width: W = 440,
  height: H = 200,
}: {
  days: { localDate: string; value: number | null }[];
  target?: number | null;
  label: string;
  formatValue: (v: number) => string;
  formatDay: (d: string) => string;
  legend?: { value: string; target?: string };
  width?: number;
  height?: number;
}) {
  if (days.length === 0) return null;
  const values = days.map((d) => d.value ?? 0);
  const ticks = niceTicks(0, Math.max(...values, target ?? 0, 1), 4);
  const y = linear([0, ticks[ticks.length - 1]!], [H - PAD.bottom, PAD.top]);
  const slot = (W - PAD.left - PAD.right) / days.length;
  const width = Math.max(2, Math.min(28, slot * 0.62));
  const every = days.length > 14 ? 7 : days.length > 7 ? 2 : 1;
  const base = H - PAD.bottom;
  return (
    <figure className={styles.figure}>
      <svg viewBox={`0 0 ${W} ${H}`} className={styles.svg} role="img" aria-label={label}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className={styles.grid} />
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" className={styles.axis}>
              {formatValue(t)}
            </text>
          </g>
        ))}
        {days.map((d, i) => {
          const cx = PAD.left + slot * i + slot / 2;
          const x = cx - width / 2;
          return (
            <g key={d.localDate}>
              {d.value ? (
                <path d={columnPath(x, width, y(d.value), base)} className={styles.s1} />
              ) : (
                <rect x={x} y={base - 3} width={width} height={3} rx={1.5} className={styles.muted} />
              )}
              {i % every === 0 ? (
                <text x={cx} y={H - 8} textAnchor="middle" className={styles.axis}>
                  {formatDay(d.localDate)}
                </text>
              ) : null}
            </g>
          );
        })}
        {target ? (
          <line x1={PAD.left} x2={W - PAD.right} y1={y(target)} y2={y(target)} className={styles.target} />
        ) : null}
      </svg>
      {legend ? (
        <ul className={styles.legend} aria-hidden="true">
          <li>
            <span className={styles.key} /> {legend.value}
          </li>
          {target && legend.target ? (
            <li>
              <span className={styles.keyTarget} /> {legend.target}
            </li>
          ) : null}
        </ul>
      ) : null}
    </figure>
  );
}
