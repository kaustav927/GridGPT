// Timestamp helpers for ClickHouse data.
// Most IESO tables store naive Ontario local time ("2026-11-25 14:05:00").
// Exception: ieso.intertie_flow is stored in UTC by the producer (parsers/intertie_flow.py).

const STAMP_RE = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/;

const parts = (stamp: string) => {
  const m = stamp.match(STAMP_RE);
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m;
  return Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s ?? 0));
};

/** Naive Ontario-local stamp → real instant (handles EST/EDT). */
export const torontoLocalToDate = (stamp: string): Date | null => {
  const asUtc = parts(stamp);
  if (asUtc === null) return null;
  const offsetLabel = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', timeZoneName: 'shortOffset' })
    .formatToParts(new Date(asUtc))
    .find((p) => p.type === 'timeZoneName')?.value; // e.g. "GMT-5"
  const offsetHours = Number(offsetLabel?.replace('GMT', '') || 0);
  return new Date(asUtc - offsetHours * 3600000);
};

/** Naive UTC stamp → real instant. */
export const utcStampToDate = (stamp: string): Date | null => {
  const asUtc = parts(stamp);
  return asUtc === null ? null : new Date(asUtc);
};

/** Minutes between a naive Ontario-local stamp and now (null if unparseable). */
export const ageMinutes = (stamp: string, now: Date = new Date()): number | null => {
  const at = torontoLocalToDate(stamp);
  return at ? Math.round((now.getTime() - at.getTime()) / 60000) : null;
};

/** Naive UTC stamp → naive Ontario-local stamp ("YYYY-MM-DD HH:MM:SS"), for display helpers. */
export const utcStampToTorontoStamp = (stamp: string): string => {
  const at = utcStampToDate(stamp);
  if (!at) return stamp;
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).formatToParts(at).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
};
