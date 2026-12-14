import { existsSync } from "node:fs";
import type { NextConfig } from "next";

/**
 * Данните на конфигуратора на врати в сборката (`@door-data`, lib/doors/source.ts). По подразбиране е демо наборът
 * от хранилището. С `M2_DOOR_DATA=public` сборката взима `.door-data/public.json`: наборът с КРАЙНИТЕ цени, който
 * `scripts/door-prices.ts` прави от ценовите отчети. Файлът е извън git; нетните цени никога не влизат в сборката.
 */
const DOOR_PUBLIC = "./.door-data/public.json";
const doorPublic = process.env.M2_DOOR_DATA === "public";
if (doorPublic && !existsSync(DOOR_PUBLIC)) throw new Error("M2_DOOR_DATA=public, но .door-data/public.json липсва (npx tsx scripts/door-prices.ts)");

/**
 * Снимките на продуктите засега се зареждат от стария сайт (DECISIONS.md, решение 5).
 * 301 пренасочванията от стария сайт са в proxy.ts (data/redirects.json, Фаза 3).
 * Пускането ще е в Cloudflare (решение 3): тогава images получава Cloudflare loader.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: { resolveAlias: { "@door-data": doorPublic ? DOOR_PUBLIC : "./data/door-configurator/demo.json" } },
  // Втора папка за продукционна версия до работещия `next dev` (проверки на скоростта): NEXT_DIST_DIR=.next-prod
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Само за измерване на скоростта, докато друга работа е по средата; истинският build винаги проверява типовете.
  typescript: { ignoreBuildErrors: process.env.NEXT_SKIP_TYPES === "1" },
  // Без значката на Next.js в ъгъла при разработка: закрива текст на скрийншотите.
  devIndicators: false,
  // Разработка от телефон в същата мрежа (npm run dev -- -H 0.0.0.0): без това Next.js спира скриптовете
  // към друг адрес и 3D къщата не тръгва. Важи само за `next dev`, не и за сайта на живо.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  // Подписаните адреси на агента (/api/agent/v1/*, proxy.ts) проверяват подписа върху адреса точно както е дошъл;
  // без това Next пренарежда заявката (query), преди proxy.ts да я види.
  skipProxyUrlNormalize: true,
  // Let product aliases with a final slash reach Proxy directly. Keep the 308 for other paths.
  skipTrailingSlashRedirect: true,
  async redirects() {
    return [{
      source: "/:path((?!(?:bg/item|p)(?:/|$))(?:[^/]+/)*[^/]+)/",
      destination: "/:path",
      permanent: true,
    }];
  },
  images: {
    // Пробният сайт в Cloudflare (npm run cf:build): браузърът тегли снимките направо от m2-bg.com, без преоразмеряване
    // през Worker-а. Така снимките не харчат заявки и процесорно време; платена услуга за снимки не се ползва.
    unoptimized: process.env.M2_IMAGES_UNOPTIMIZED === "1",
    formats: ["image/webp"],
    qualities: [60, 65, 75],
    remotePatterns: [{ protocol: "https", hostname: "m2-bg.com", pathname: "/img/**" }],
  },
};

export default nextConfig;
