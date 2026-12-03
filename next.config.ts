import type { NextConfig } from "next";

/**
 * Снимките на продуктите засега се зареждат от стария сайт (DECISIONS.md, решение 5).
 * 301 пренасочванията от стария сайт (data/redirects.json) се включват във Фаза 6.
 * Пускането ще е в Cloudflare (решение 3): тогава images получава Cloudflare loader.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Без значката на Next.js в ъгъла при разработка: закрива текст на скрийншотите.
  devIndicators: false,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "m2-bg.com", pathname: "/img/**" }],
  },
};

export default nextConfig;
