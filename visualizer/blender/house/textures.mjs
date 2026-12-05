// Производни текстури за къщата (Фаза 5): подовете по подразбиране (от CC0 текстури на Poly Haven, с променена
// яркост и наситеност) и наши собствени рисунки (плочки, картини). Изход: D:/dev-cache/house/gen/*.jpg
//   node visualizer/blender/house/textures.mjs
import { createRequire } from "node:module";
import fs from "node:fs";
const sharp = createRequire(import.meta.url)("sharp");
const SRC = "D:/dev-cache/house/assets/polyhaven/textures";
const OUT = "D:/dev-cache/house/gen";
fs.mkdirSync(OUT, { recursive: true });
const tex = (id) => `${SRC}/${id}/${id}_diff_1k.jpg`;

const derived = [
  ["floor_hol", "laminate_floor_02", { brightness: 1.2, saturation: 1.15 }, 1.0],
  ["floor_spalnya", "laminate_floor_02", { brightness: 1.42, saturation: 0.4 }, 1.0],
  ["floor_kuhnya", "laminate_floor_02", { brightness: 1.3, saturation: 0.7 }, 1.0],
  ["floor_kabinet", "laminate_floor_03", { brightness: 1.22, saturation: 0.95 }, 1.0],
  ["floor_koridor", "wood_floor", { brightness: 0.82, saturation: 1.1, hue: -8 }, 1.0],
  ["floor_terasa", "wood_floor_deck", { brightness: 0.95, saturation: 0.85 }, 1.0],
  ["wood_light", "oak_veneer_01", { brightness: 1.12, saturation: 0.8 }, 1.0],
];
for (const [name, id, mod] of derived) await sharp(tex(id)).modulate(mod).resize(1024, 1024).jpeg({ quality: 88 }).toFile(`${OUT}/${name}.jpg`);

// плочки: n × n в картинката, с лека разлика между плочките
function tiles(n, base, grout, vary, seed) {
  const S = 1024, c = S / n, g = 5;
  let r = seed;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  let rects = "";
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.round((rnd() - 0.5) * vary);
      const col = base.map((v) => Math.max(0, Math.min(255, v + d)));
      rects += `<rect x="${x * c + g / 2}" y="${y * c + g / 2}" width="${c - g}" height="${c - g}" rx="3" fill="rgb(${col.join(",")})"/>`;
    }
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="${S}" height="${S}" fill="rgb(${grout.join(",")})"/>${rects}</svg>`);
}
await sharp(tiles(4, [244, 243, 240], [214, 212, 208], 5, 7)).jpeg({ quality: 90 }).toFile(`${OUT}/tiles_white.jpg`);
await sharp(tiles(8, [146, 166, 140], [206, 214, 200], 16, 11)).jpeg({ quality: 90 }).toFile(`${OUT}/tiles_green.jpg`);

// картини за стените: наши абстрактни форми, без надписи
const art = (bg, shapes) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="640"><rect width="512" height="640" fill="${bg}"/>${shapes}</svg>`);
await sharp(art("#efe6da", `<circle cx="200" cy="250" r="130" fill="#8a2433"/><rect x="250" y="300" width="190" height="240" fill="#c9a27a"/><path d="M40 560 Q256 420 472 560" stroke="#2f3b33" stroke-width="14" fill="none"/>`)).jpeg({ quality: 88 }).toFile(`${OUT}/art_1.jpg`);
await sharp(art("#e9e3da", `<rect x="70" y="80" width="170" height="480" fill="#31405a"/><circle cx="350" cy="220" r="90" fill="#d8a45e"/><rect x="280" y="380" width="170" height="180" fill="#a9b8a2"/>`)).jpeg({ quality: 88 }).toFile(`${OUT}/art_2.jpg`);
console.log("gen →", OUT, fs.readdirSync(OUT).join(" "));
