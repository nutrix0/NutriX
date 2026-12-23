import styles from './app.module.css';

/** A labelled progress bar; the text carries the numbers, the bar is decoration. */
export function Meter({
  value,
  max,
  label,
  detail,
}: {
  value: number;
  max: number | null;
  label: string;
  detail?: string;
}) {
  const pct = max && max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div>
      <div className={styles.meterHead}>
        <span>{label}</span>
        {detail ? <span className="num muted">{detail}</span> : null}
      </div>
      <div className={styles.bar} aria-hidden="true">
        <div
          className={`${styles.barFill} ${max && value > max * 1.05 ? styles.over : ''}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
