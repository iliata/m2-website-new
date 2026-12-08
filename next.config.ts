import type { NextConfig } from "next";

/**
 * Снимките на продуктите засега се зареждат от стария сайт (DECISIONS.md, решение 5).
 * 301 пренасочванията от стария сайт са в proxy.ts (data/redirects.json, Фаза 3).
 * Пускането ще е в Cloudflare (решение 3): тогава images получава Cloudflare loader.
 */
const nextConfig: NextConfig = {
  // The signed agent index needs the request query before Next re-encodes it.
  skipProxyUrlNormalize: true,
  reactStrictMode: true,
  // Втора папка за продукционна версия до работещия `next dev` (проверки на скоростта): NEXT_DIST_DIR=.next-prod
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Само за измерване на скоростта, докато друга работа е по средата; истинският build винаги проверява типовете.
  typescript: { ignoreBuildErrors: process.env.NEXT_SKIP_TYPES === "1" },
  // Без значката на Next.js в ъгъла при разработка: закрива текст на скрийншотите.
  devIndicators: false,
  // Разработка от телефон в същата мрежа (npm run dev -- -H 0.0.0.0): без това Next.js спира скриптовете
  // към друг адрес и 3D къщата не тръгва. Важи само за `next dev`, не и за сайта на живо.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  images: {
    formats: ["image/webp"],
    qualities: [60, 65, 75],
    remotePatterns: [{ protocol: "https", hostname: "m2-bg.com", pathname: "/img/**" }],
  },
};

export default nextConfig;
