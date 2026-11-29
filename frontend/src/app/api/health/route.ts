// Health check used by the weekly maintenance agent (and any uptime monitor).
// Reports data freshness per table, whether the Esri basemap tiles load,
// and the configured chat model. Returns 503 if any check fails.
import { NextResponse } from 'next/server';
import { query } from '@/lib/clickhouse';
import { CHAT_MODEL } from '@/lib/chat/model';
import { torontoLocalToDate, utcStampToDate } from '@/lib/time';

export const dynamic = 'force-dynamic';

// Max acceptable age (minutes) of the newest row in each table. IESO hourly reports lag by a few hours.
const FRESHNESS: Record<string, number> = {
  zonal_prices: 30,
  zonal_demand: 30,
  intertie_flow: 180,
  realtime_intertie_lmp: 180,
  generator_output: 300,
  fuel_mix: 60, // 5-minute total supply rows land here, so the newest row should be recent
};

// The producer stores intertie_flow in UTC; every other table uses naive Ontario local time.
const UTC_TABLES = new Set(['intertie_flow']);

// One tile over Ontario from the keyless Esri Dark Gray basemap used by the map.
const BASEMAP_TEST_TILE =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/6/23/17';

const checkTable = async (table: string, maxAgeMin: number) => {
  try {
    const rows = await query<{ latest: string }>(
      `SELECT toString(max(timestamp)) AS latest FROM ieso.${table}`,
    );
    const latest = rows[0]?.latest ?? '';
    const at = UTC_TABLES.has(table) ? utcStampToDate(latest) : torontoLocalToDate(latest);
    const ageMinutes = at ? Math.round((Date.now() - at.getTime()) / 60000) : null;
    const ok = ageMinutes !== null && ageMinutes <= maxAgeMin;
    return { table, ok, latest, ageMinutes, maxAgeMinutes: maxAgeMin };
  } catch (error) {
    return { table, ok: false, error: error instanceof Error ? error.message : 'query failed', maxAgeMinutes: maxAgeMin };
  }
};

const checkBasemap = async () => {
  try {
    const res = await fetch(BASEMAP_TEST_TILE, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    const type = res.headers.get('content-type') ?? '';
    return { ok: res.ok && type.startsWith('image/'), status: res.status, contentType: type };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'fetch failed' };
  }
};

export async function GET() {
  const [tables, basemap] = await Promise.all([
    Promise.all(Object.entries(FRESHNESS).map(([t, max]) => checkTable(t, max))),
    checkBasemap(),
  ]);
  const ok = tables.every((t) => t.ok) && basemap.ok;

  return NextResponse.json(
    {
      status: ok ? 'ok' : 'degraded',
      checkedAt: new Date().toISOString(),
      data: tables,
      basemap,
      chatModel: CHAT_MODEL,
    },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
