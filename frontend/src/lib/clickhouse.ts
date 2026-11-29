const CLICKHOUSE_URL = process.env.CLICKHOUSE_URL || 'http://localhost:8123';
const CLICKHOUSE_USER = process.env.CLICKHOUSE_USER || 'default';
const CLICKHOUSE_PASSWORD = process.env.CLICKHOUSE_PASSWORD || '';
const CLICKHOUSE_DATABASE = process.env.CLICKHOUSE_DATABASE || 'ieso';

export interface QueryOptions {
  /**
   * Next.js data-cache lifetime in seconds. Default 0 = always query ClickHouse.
   * Next's data cache is stale-while-revalidate: after a quiet period the first caller gets the
   * old copy, which on a low-traffic site can be days old. Load is limited by the CDN cache on
   * the API routes instead (see lib/api-cache.ts).
   */
  revalidate?: number;
}

export async function query<T>(sql: string, opts: QueryOptions = {}): Promise<T[]> {
  const url = new URL(CLICKHOUSE_URL);
  url.searchParams.set('default_format', 'JSON');
  url.searchParams.set('database', CLICKHOUSE_DATABASE);

  const response = await fetch(url.toString(), {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${Buffer.from(`${CLICKHOUSE_USER}:${CLICKHOUSE_PASSWORD}`).toString('base64')}`,
      'Content-Type': 'text/plain',
    },
    body: sql,
    ...(opts.revalidate ? { next: { revalidate: opts.revalidate } } : { cache: 'no-store' as const }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`ClickHouse error: ${error}`);
  }

  const json = await response.json();
  return json.data as T[];
}

export async function execute(sql: string): Promise<void> {
  const url = new URL(CLICKHOUSE_URL);
  url.searchParams.set('database', CLICKHOUSE_DATABASE);

  const response = await fetch(url.toString(), {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${Buffer.from(`${CLICKHOUSE_USER}:${CLICKHOUSE_PASSWORD}`).toString('base64')}`,
      'Content-Type': 'text/plain',
    },
    body: sql,
    cache: 'no-store',
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`ClickHouse error: ${error}`);
  }
}
