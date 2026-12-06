/**
 * Тестови „снимки на стая“ за scripts/check-room-studio.mjs. Източник: панорами от Poly Haven (CC0),
 * от които се изрязва обикновен кадър като от телефон. Нищо не влиза в проекта: всичко е в D:/dev-cache/viz-tests/.
 *
 *   node --use-system-ca scripts/visualizer/test-photos.mjs            готовите кадри (списъка VIEWS)
 *   node --use-system-ca scripts/visualizer/test-photos.mjs probe име  8 посоки от една панорама (за избор на кадър)
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const DIR = "D:/dev-cache/viz-tests";
mkdirSync(path.join(DIR, "pano"), { recursive: true });

/** име → [панорама, посока°, наклон надолу°, зрително поле°, ширина, височина] */
export const VIEWS = {
  lounge: ["lythwood_lounge", 45, 12, 70, 1600, 1200], // мокет, диван и кресло пред пода
  parquet: ["lythwood_lounge", 225, 14, 70, 1600, 1200], // паркет с килим и дивани
  empty: ["lebombo", 100, 12, 70, 1600, 1200], // празна стая със слънчево петно на пода
  door: ["lebombo", 0, 8, 70, 1600, 1200], // стая с врата
  kitchen: ["kiara_interior", 315, 14, 70, 1600, 1200], // плочки, врата, шкаф
  phone: ["lebombo", 315, 14, 62, 1200, 1600], // изправен кадър като от телефон
};

async function pano(name) {
  const file = path.join(DIR, "pano", `${name}.jpg`);
  if (!existsSync(file)) {
    const res = await fetch(`https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/${name}.jpg`, { headers: { "User-Agent": "viz-test-fetch" } });
    if (!res.ok) throw new Error(`${name}: ${res.status}`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  const { data, info } = await sharp(file).resize(4096, 2048).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

function view(p, yaw, pitch, fov, W, H) {
  const out = Buffer.alloc(W * H * 3);
  const f = W / 2 / Math.tan((fov * Math.PI) / 360);
  const cy = Math.cos((yaw * Math.PI) / 180), sy = Math.sin((yaw * Math.PI) / 180);
  const cp = Math.cos((pitch * Math.PI) / 180), sp = Math.sin((pitch * Math.PI) / 180);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // лъч в камерата: x надясно, y нагоре, z напред; после наклон надолу и завъртане
      const dx = x + 0.5 - W / 2, dy = H / 2 - (y + 0.5), dz = f;
      const y1 = dy * cp - dz * sp, z1 = dy * sp + dz * cp;
      const X = dx * cy + z1 * sy, Z = -dx * sy + z1 * cy;
      const lon = Math.atan2(X, Z), lat = Math.atan2(y1, Math.hypot(X, Z));
      const u = ((lon / (2 * Math.PI) + 0.5) % 1) * p.w, v = (0.5 - lat / Math.PI) * p.h;
      const x0 = Math.floor(u - 0.5), y0 = Math.max(0, Math.min(p.h - 2, Math.floor(v - 0.5)));
      const tx = u - 0.5 - x0, ty = Math.min(1, Math.max(0, v - 0.5 - y0));
      const at = (xx, yy) => ((yy * p.w + ((xx % p.w) + p.w) % p.w) * 3);
      const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
      const o = (y * W + x) * 3;
      for (let k = 0; k < 3; k++)
        out[o + k] = (p.data[a + k] * (1 - tx) + p.data[b + k] * tx) * (1 - ty) + (p.data[c + k] * (1 - tx) + p.data[d + k] * tx) * ty;
    }
  return sharp(out, { raw: { width: W, height: H, channels: 3 } });
}

if (process.argv[2] === "probe") {
  const name = process.argv[3];
  const p = await pano(name);
  const tiles = [];
  for (let i = 0; i < 8; i++) tiles.push({ input: await view(p, i * 45, 12, 70, 480, 360).jpeg({ quality: 70 }).toBuffer(), left: (i % 4) * 480, top: Math.floor(i / 4) * 360 });
  await sharp({ create: { width: 1920, height: 720, channels: 3, background: "#000" } }).composite(tiles).jpeg({ quality: 72 }).toFile(path.join(DIR, `probe-${name}.jpg`));
  console.log("probe", name);
} else {
  for (const [id, [name, yaw, pitch, fov, W, H]] of Object.entries(VIEWS)) {
    await view(await pano(name), yaw, pitch, fov, W, H).jpeg({ quality: 88 }).toFile(path.join(DIR, `${id}.jpg`));
    console.log(id);
  }
}
