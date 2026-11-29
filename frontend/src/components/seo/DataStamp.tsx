// "As of <time>" line for the guide pages. Green dot while the data is fresh; a yellow dot and
// "delayed" when the newest IESO data is older than expected, so the page never claims to be live
// when it isn't.
import { fmtLocalStamp } from '@/lib/format';
import { ageMinutes } from '@/lib/time';
import styles from './seo.module.css';

export default function DataStamp({
  stamp,
  maxAgeMinutes,
  note,
  prefix = 'As of',
}: {
  /** Naive Ontario-local timestamp */
  stamp: string;
  /** Older than this counts as delayed */
  maxAgeMinutes: number;
  /** Shown after the time while fresh, e.g. "updates every 5 minutes" */
  note: string;
  prefix?: string;
}) {
  const age = ageMinutes(stamp);
  const delayed = age !== null && age > maxAgeMinutes;
  return (
    <div className={styles.asOf}>
      <span className={delayed ? `${styles.liveDot} ${styles.delayedDot}` : styles.liveDot} />
      {prefix} {fmtLocalStamp(stamp)} · {delayed ? 'delayed: IESO data is arriving late' : note}
    </div>
  );
}
