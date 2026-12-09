const { PHASE_DEVELOPMENT_SERVER } = require('next/constants');

/** @type {import('next').NextConfig} */
const config = {
  poweredByHeader: false,
  async headers() {
    return [{source:'/fotos/inicio/:file',headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}]}];
  },
  reactStrictMode: true,
  outputFileTracingRoot: __dirname,
  outputFileTracingIncludes: { '/campus/guia/laminas/*': ['./server/guide-plates/*.webp'] },
  experimental: { cpus: 2 }
};

module.exports = phase => {
  const localSlot = process.env.TQ_LOCAL_BUILD_SLOT;
  if (process.env.TQ_LOCAL_PRODUCTION === '1' && /^\d{1,5}-[0-9a-f]{12}$/.test(localSlot || '')) {
    return { ...config, distDir: '.next-dev/release-' + localSlot };
  }
  const demoPort = process.env.TQ_DEMO_DEV_PORT;
  if (phase === PHASE_DEVELOPMENT_SERVER && /^\d{1,5}$/.test(demoPort || '')) {
    return { ...config, distDir: '.next-dev/demo-' + demoPort };
  }
  return config;
};
