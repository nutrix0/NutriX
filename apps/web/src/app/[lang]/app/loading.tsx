import styles from '@/components/app/app.module.css';

/** Shown while a dashboard page loads its data. */
export default function Loading() {
  return (
    <div className={styles.loading} role="status" aria-live="polite">
      <span className="visually-hidden">Loading… / लोड हो रहा है…</span>
      <div className={styles.skeletonTitle} />
      <div className={styles.grid}>
        <div className={`${styles.skeleton} ${styles.span8}`} />
        <div className={`${styles.skeleton} ${styles.span4}`} />
        <div className={`${styles.skeleton} ${styles.span6}`} />
        <div className={`${styles.skeleton} ${styles.span6}`} />
      </div>
    </div>
  );
}
