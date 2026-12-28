// Server-rendered pages are kept on Vercel's CDN for 5 minutes, as often as IESO data changes, so
// crawlers and repeat visits don't each run a function (the Hobby plan has 4 CPU hours a month).
// There is no stale-while-revalidate on purpose: an expired page is rebuilt before it is shown, so
// nobody sees numbers left over from the last visitor.
const CACHED_PAGES = [
  '/',
  '/electricity-price/:zone',
  '/ontario-electricity-price',
  '/ontario-electricity-demand',
  '/ontario-electricity-exports',
  '/ontario-electricity-generation-by-fuel',
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return CACHED_PAGES.map((source) => ({
      source,
      headers: [{ key: 'Vercel-CDN-Cache-Control', value: 'max-age=300' }],
    }));
  },
  webpack: (config) => {
    // Handle GeoJSON files as JSON
    config.module.rules.push({
      test: /\.geojson$/,
      type: 'json',
    });
    return config;
  },
};

export default nextConfig;
