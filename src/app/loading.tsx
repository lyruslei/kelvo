import styles from "./loading.module.css";

export default function Loading() {
  return (
    <div className={styles.shell} role="status" aria-label="Loading">
      <div className={styles.splash} data-splash />
      <div className={styles.title} />
      <div className={styles.card} />
      <div className={styles.row}><div className={styles.tile} /><div className={styles.tile} /></div>
      <div className={styles.card} />
    </div>
  );
}
