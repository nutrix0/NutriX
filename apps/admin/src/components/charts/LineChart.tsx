import { linePath, linear, niceScale } from '@/lib/chart';
import { date } from '@/lib/format';

export interface Series {
  label: string;
  values: (number | null)[];
}

/**
 * A small line chart (one or two series, blue solid / orange dashed: the validated colour-blind-safe
 * pair) with gaps for days without data, and the same numbers as a table for screen readers.
 */
export function LineChart({
  title,
  days,
  series,
  format,
  height = 180,
  minStep = 0,
}: {
  title: string;
  days: string[];
  series: Series[];
  format: (v: number) => string;
  height?: number;
  /** Smallest meaningful tick (1 for counts, 100 paise for rupees), so axes never show 0.5 people. */
  minStep?: number;
}) {
  const width = 640;
  const pad = { l: 56, r: 12, t: 10, b: 24 };
  const all = series.flatMap((s) => s.values).filter((v): v is number => v !== null);
  const hasData = all.length > 0;
  const scale = niceScale(Math.min(0, ...all), Math.max(minStep || 1, ...all), 4);
  const { lo, hi } = scale;
  const ticks = minStep
    ? scale.ticks.filter((t) => Math.abs(t / minStep - Math.round(t / minStep)) < 1e-9)
    : scale.ticks;
  const x = linear(0, Math.max(1, days.length - 1), pad.l, width - pad.r);
  const y = linear(lo, hi, height - pad.b, pad.t);
  const labelEvery = Math.max(1, Math.ceil(days.length / 6));
  const summary = series
    .map((s) => {
      const vals = s.values.filter((v): v is number => v !== null);
      const last = vals.at(-1);
      return `${s.label}: latest ${last === undefined ? 'no data' : format(last)}`;
    })
    .join('; ');

  return (
    <figure className="chart" style={{ margin: 0 }}>
      <figcaption className="sr-only">
        {title}. {summary}.
      </figcaption>
      {hasData ? (
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title}. ${summary}.`}>
          <g className="grid">
            {ticks.map((t) => (
              <line key={t} x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} />
            ))}
          </g>
          <g className="axis">
            {ticks.map((t) => (
              <text key={t} x={pad.l - 8} y={y(t) + 4} textAnchor="end">
                {format(t)}
              </text>
            ))}
            {days.map((d, i) =>
              i % labelEvery === 0 || i === days.length - 1 ? (
                <text key={d} x={x(i)} y={height - 6} textAnchor="middle">
                  {d.slice(8, 10)}/{d.slice(5, 7)}
                </text>
              ) : null,
            )}
          </g>
          {series.map((s, si) => (
            <path
              key={s.label}
              className={si === 0 ? 's1' : 's2'}
              d={linePath(s.values.map((v, i) => (v === null ? null : { x: x(i), y: y(v) })))}
            />
          ))}
          {series.map((s, si) =>
            s.values.map((v, i) =>
              v === null || days.length > 45 ? null : (
                <circle
                  key={`${s.label}-${i}`}
                  cx={x(i)}
                  cy={y(v)}
                  r={2.5}
                  fill={si === 0 ? 'var(--series1)' : 'var(--series2)'}
                >
                  <title>{`${date(days[i])}: ${s.label} ${format(v)}`}</title>
                </circle>
              ),
            ),
          )}
        </svg>
      ) : (
        <p className="empty">No data for this range yet.</p>
      )}
      {series.length > 1 || hasData ? (
        <div className="legend" aria-hidden="true">
          {series.map((s, si) => (
            <span key={s.label}>
              <span className={`swatch ${si === 1 ? 's2' : ''}`} />
              {s.label}
            </span>
          ))}
        </div>
      ) : null}
      {hasData ? (
        <details className="table-alt">
          <summary>Show as table</summary>
          <div className="table-wrap" style={{ maxHeight: 260, marginTop: 6 }}>
            <table className="data">
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  {series.map((s) => (
                    <th key={s.label} scope="col" className="num">
                      {s.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {days.map((d, i) => (
                  <tr key={d}>
                    <th
                      scope="row"
                      style={{
                        position: 'static',
                        textTransform: 'none',
                        letterSpacing: 0,
                        fontSize: 13,
                        background: 'none',
                        fontWeight: 500,
                        color: 'var(--text)',
                      }}
                    >
                      {date(d)}
                    </th>
                    {series.map((s) => (
                      <td key={s.label} className="num">
                        {s.values[i] === null || s.values[i] === undefined ? '—' : format(s.values[i] as number)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </figure>
  );
}
