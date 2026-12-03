const { PHASE_DEVELOPMENT_SERVER } = require('next/constants');

/** @type {import('next').NextConfig} */
const config = {
  poweredByHeader: false,
  reactStrictMode: true,
  outputFileTracingRoot: __dirname,
  outputFileTracingIncludes: { '/campus/guia/laminas/*': ['./server/guide-plates/*.webp'] },
  experimental: { cpus: 2 }
};

module.exports = phase => {
  const demoPort = process.env.TQ_DEMO_DEV_PORT;
  if (phase === PHASE_DEVELOPMENT_SERVER && /^\d{1,5}$/.test(demoPort || '')) {
    return { ...config, distDir: '.next-dev/demo-' + demoPort };
  }
  return config;
};
