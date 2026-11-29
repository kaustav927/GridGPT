// Slim one-row bar for regular people: what electricity costs right now, when it gets cheaper,
// and how clean the grid is. Plain words, no industry acronyms. Stays a single row on phones.
// Server part: renders the first paint with real values (crawlable), then HouseholdBarLive keeps
// the numbers current in the browser.
import { getFuelMix } from '@/lib/grid-data';
import { computeCarbon } from '@/lib/carbon';
import HouseholdBarLive, { type CleanPower } from './HouseholdBarLive';

export default async function HouseholdBar({ framed = false }: { framed?: boolean }) {
  const mix = await getFuelMix();
  const initialClean: CleanPower | null = mix
    ? { percent: computeCarbon(mix.fuels).cleanPercent, asOf: mix.asOf }
    : null;
  return <HouseholdBarLive initialNow={new Date().toISOString()} initialClean={initialClean} framed={framed} />;
}
