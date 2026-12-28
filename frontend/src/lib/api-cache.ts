import { NextResponse } from 'next/server';

// Successful dashboard API responses are cached on Vercel's CDN, so however many browser tabs
// (or bots) poll a route, the function itself runs at most about once per `sMaxAge` seconds per URL.
// IESO data only changes every 5 minutes, so 2 minutes is still effectively live.
// No stale-while-revalidate: the first request after a quiet spell gets fresh data, not old data.
// Use only for success responses; errors should stay uncached.
export const cachedJson = (body: unknown, sMaxAge = 120) =>
  NextResponse.json(body, {
    headers: { 'Cache-Control': `public, s-maxage=${sMaxAge}` },
  });
