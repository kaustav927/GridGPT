'use client';
// The household bar, kept live in the browser:
// - Price and "gets cheaper at" come from the Ontario Energy Board's regulated time-of-use
//   rates and the clock. They are recomputed every minute here, so a cached page can never
//   show the wrong rate period.
// - Clean power comes from IESO generator output, which IESO publishes hourly (there is no
//   public 5-minute breakdown by fuel). Re-fetched every 5 minutes from /api/fuel-mix.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { TOU_PLAIN_LABEL, formatShortTime, ratesAreCurrent, tieredMonthlyCost, touStatus } from '@/lib/rpp';
import { computeCarbon } from '@/lib/carbon';
import { fmtHour } from '@/lib/format';
import { ageMinutes } from '@/lib/time';
import { whenVisible } from '@/lib/poll';
import LinkArrow from './LinkArrow';
import styles from './HouseholdBar.module.css';

export interface CleanPower {
  percent: number;
  /** Naive Ontario-local timestamp of the generator data, "YYYY-MM-DD HH:MM:SS" */
  asOf: string;
}

/** Generator output is hourly; anything older than this is shown as delayed. */
const CLEAN_DELAYED_AFTER_MIN = 180;

const Text = ({ long, short, className }: { long: string; short: string; className: string }) => (
  <span className={className}>
    <span className={styles.long}>{long}</span>
    <span className={styles.short}>{short}</span>
  </span>
);

const Cell = ({ href, title, children }: { href: string; title: string; children: React.ReactNode }) => (
  <Link href={href} className={styles.cell} title={title}>
    {children}
    <LinkArrow className={styles.arrow} />
  </Link>
);

const cents = (c: number) => `${c.toFixed(1)}¢/kWh`;
const RATES_HREF = '/ontario-electricity-price#household-rates';

export default function HouseholdBarLive({
  initialNow,
  initialClean,
  framed = false,
}: {
  initialNow: string;
  initialClean: CleanPower | null;
  framed?: boolean;
}) {
  const [now, setNow] = useState(() => new Date(initialNow));
  const [clean, setClean] = useState<CleanPower | null>(initialClean);

  // Re-evaluate the time-of-use period every minute.
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Refresh clean power from the (CDN-cached) fuel mix API.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch('/api/fuel-mix');
        if (!res.ok) return;
        const json: { data?: { fuel_type: string; output_mw: number }[]; data_timestamp?: string } = await res.json();
        if (!json.data?.length || !json.data_timestamp || cancelled) return;
        setClean({ percent: computeCarbon(json.data).cleanPercent, asOf: json.data_timestamp });
      } catch {
        // keep the last good value
      }
    };
    load();
    const timer = setInterval(whenVisible(load), 5 * 60000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  if (!ratesAreCurrent(now)) return null;
  const tou = touStatus(now);

  const cleanAge = clean ? ageMinutes(clean.asOf, now) : null;
  const cleanDelayed = cleanAge !== null && cleanAge > CLEAN_DELAYED_AFTER_MIN;
  const cleanHour = clean ? fmtHour(Number(clean.asOf.slice(11, 13))) : '';

  return (
    <nav
      className={framed ? `${styles.bar} ${styles.framed}` : styles.bar}
      aria-label="What Ontario homes pay for electricity right now"
      data-household-bar=""
    >
      <Cell href={RATES_HREF} title="Regulated time-of-use rate set by the Ontario Energy Board">
        <Text className={styles.label} long="Your price right now" short="Price now" />
        <span className={styles.value}>{cents(tou.price)}</span>
        <Text className={styles.sub} long={`${TOU_PLAIN_LABEL[tou.period]} · Ontario Energy Board rate`} short="OEB rate" />
      </Cell>

      <Cell href={RATES_HREF} title="When the regulated time-of-use rate next drops">
        {tou.nextCheaper ? (
          <>
            <Text className={styles.label} long="Gets cheaper at" short="Cheaper at" />
            <span className={`${styles.value} ${styles.green}`}>{formatShortTime(tou.nextCheaper.at, now)}</span>
            <span className={styles.sub}>{cents(tou.nextCheaper.price)}</span>
          </>
        ) : (
          <>
            <Text className={styles.label} long="Lowest rate until" short="Low until" />
            <span className={`${styles.value} ${styles.green}`}>
              {tou.nextChange ? formatShortTime(tou.nextChange.at, now) : '—'}
            </span>
            <span className={styles.sub}>{tou.nextChange ? `then ${cents(tou.nextChange.price)}` : 'lowest rate'}</span>
          </>
        )}
      </Cell>

      {clean ? (
        <Cell
          href="/ontario-electricity-generation-by-fuel"
          title="Share of Ontario's generation from nuclear, hydro, wind and solar, from IESO hourly generator output"
        >
          <Text className={styles.label} long="Clean power, latest hour" short="Clean power" />
          <span className={`${styles.value} ${cleanDelayed ? styles.delayed : styles.green}`}>
            {Math.round(clean.percent)}%
          </span>
          <Text
            className={styles.sub}
            long={`${cleanDelayed ? 'delayed · ' : ''}nuclear, hydro, wind & solar · ${cleanHour}`}
            short={cleanDelayed ? 'delayed' : cleanHour}
          />
        </Cell>
      ) : (
        <Cell href={RATES_HREF} title="Energy charge on the Ontario Energy Board tiered plan">
          <Text className={styles.label} long="Typical home, per month" short="Typical month" />
          <span className={styles.value}>${Math.round(tieredMonthlyCost(700))}</span>
          <Text className={styles.sub} long="700 kWh at OEB tiered rates" short="700 kWh" />
        </Cell>
      )}
    </nav>
  );
}
