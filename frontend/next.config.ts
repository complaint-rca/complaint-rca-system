import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    async redirects() {
        return [{ source: '/', destination: '/complaints', permanent: false }];
    },
    output: 'standalone',
    devIndicators: false,
    experimental: {
        agentFeedback: true,
    },
    cacheComponents: true,
    partialPrefetching: true,
    turbopack: {
        rules: {
            '*.css': {
                loaders: ['@tailwindcss/turbopack'],
                as: '*.css',
            },
        },
    },
};

export default nextConfig;
