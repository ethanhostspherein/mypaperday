/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Hostinger's build servers block loopback TCP, so run PostCSS loaders in worker threads.
    turbopackPluginRuntimeStrategy: 'workerThreads',
  },
  // the views were renamed; old links and installed shortcuts keep working
  async redirects() {
    return [
      { source: '/briefing', destination: '/today', permanent: true },
      { source: '/calendar', destination: '/month', permanent: true },
      { source: '/week', destination: '/diary', permanent: true },
      { source: '/pinboard', destination: '/desk', permanent: true },
    ];
  },
};

export default nextConfig;
