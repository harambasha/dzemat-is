import type { NextConfig } from 'next';
export default {
  poweredByHeader: false,
  serverExternalPackages: ['jspdf'],
  outputFileTracingIncludes: { '/api/**': ['./assets/*.ttf'] },
  experimental: { serverActions: { bodySizeLimit: '3mb' } },
  async headers() {
    return [{ source: '/:p*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'same-origin' }, { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000' }, { key: 'Permissions-Policy', value: 'geolocation=(), microphone=()' },
    ] }];
  },
} satisfies NextConfig;
