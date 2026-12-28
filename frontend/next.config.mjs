/** @type {import('next').NextConfig} */
const apiOrigin = (() => {
  try {
    return process.env.NEXT_PUBLIC_API_URL ? new URL(process.env.NEXT_PUBLIC_API_URL).origin : "";
  } catch {
    return "";
  }
})();

const cspHeader = `
  default-src 'self';
  script-src 'self' 'unsafe-inline' ${process.env.NODE_ENV === "development" ? "'unsafe-eval'" : ""} https://open.spotify.com https://www.youtube.com;
  style-src 'self' 'unsafe-inline';
  img-src 'self' blob: data: https://i.scdn.co https://*.spotifycdn.com https://mosaic.scdn.co https://i.ytimg.com https://img.youtube.com;
  font-src 'self' data:;
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none';
  frame-src 'self' https://open.spotify.com https://www.youtube-nocookie.com https://www.youtube.com;
  media-src 'self' blob: http://localhost:5000 https://mustape-backend.onrender.com ${apiOrigin};
  connect-src 'self' http://localhost:5000 https://mustape-backend.onrender.com ${apiOrigin};
`
  .replace(/\s{2,}/g, " ")
  .trim();

const commonHeaders = [
  { key: "Content-Security-Policy", value: cspHeader },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" }
];

const privateRouteHeaders = [
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Cache-Control", value: "no-store" }
];

const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: commonHeaders
      },
      {
        source: "/tape/:path*",
        headers: privateRouteHeaders
      },
      {
        source: "/manage",
        headers: privateRouteHeaders
      },
      {
        source: "/manage/:path*",
        headers: privateRouteHeaders
      }
    ];
  }
};

export default nextConfig;
