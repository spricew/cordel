import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {
    // Un adjunto de 5 MB viaja en base64 dentro del body del Server
    // Action (~6.7 MB); el límite por defecto es 1 MB.
    serverActions: {
      bodySizeLimit: '8mb',
    },
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      {
        source: '/invitations/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Cache-Control', value: 'no-store, private' },
        ],
      },
    ];
  },
};

export default nextConfig;
