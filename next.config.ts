import type { NextConfig } from 'next';
import type { RemotePattern } from 'next/dist/shared/lib/image-config';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const remotePatterns: RemotePattern[] =
  supabaseUrl
    ? [
        {
          protocol: 'https',
          hostname: new URL(supabaseUrl).hostname,
          pathname: '/storage/v1/object/public/**',
        },
      ]
    : [];

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  images: {
    remotePatterns,
  },
};

export default nextConfig;
