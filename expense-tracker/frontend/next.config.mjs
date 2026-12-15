// Proxies /api to the Go server. API_URL is read at build time.
const api = process.env.API_URL || "http://localhost:8080";
export default {
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
  },
};
