/** @type {import('next').NextConfig} */
const backend = process.env.BACKEND_URL?.replace(/\/$/, "");

const nextConfig = {
  output: "standalone", // small Docker image, runs behind nginx
  poweredByHeader: false,
  experimental: {
    // RAG answers can take a while (embedding + LLM call); the default proxy timeout is 30s.
    proxyTimeout: 300_000,
  },
  // Local dev: /api/* -> FastAPI backend (e.g. http://127.0.0.1:8000/*).
  // In production nginx handles /api/ before requests reach Next.js, so BACKEND_URL is left unset there.
  async rewrites() {
    return backend ? [{ source: "/api/:path*", destination: `${backend}/:path*` }] : [];
  },
};
export default nextConfig;
