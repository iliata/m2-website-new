// Проверката на качеството (DECISIONS Фаза 5 №5): нашият рендер до одобрената снимка.
//   node visualizer/blender/house/compare.mjs  →  D:/dev-cache/house/compare.png (горе одобрената, долу нашата)
import { createRequire } from "node:module";
const sharp = createRequire(import.meta.url)("sharp");
const W = 1400, H = Math.round((W * 1240) / 2000);
const a = await sharp("_start/images/dollhouse.jpg").resize(W, H).toBuffer();
const b = await sharp("D:/dev-cache/house/gate.png").resize(W, H).toBuffer();
await sharp({ create: { width: W, height: H * 2 + 8, channels: 3, background: "#222222" } })
  .composite([{ input: a, left: 0, top: 0 }, { input: b, left: 0, top: H + 8 }])
  .png()
  .toFile("D:/dev-cache/house/compare.png");
console.log("D:/dev-cache/house/compare.png");
