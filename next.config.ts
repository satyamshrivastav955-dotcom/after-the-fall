import type { NextConfig } from 'next';

// Static export: cacheComponents / partialPrefetching are not supported with `output: 'export'`
// (node_modules/next/dist/docs/app/guides/static-exports.md), so they stay off.
const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
};

export default nextConfig;
