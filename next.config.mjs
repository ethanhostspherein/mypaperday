/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Hostinger's build servers block loopback TCP, so run PostCSS loaders in worker threads.
    turbopackPluginRuntimeStrategy: 'workerThreads',
  },
};

export default nextConfig;
