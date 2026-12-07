/**
 * Роля на снимката: „продукт“ (мостра, текстура, изделие на чист фон) или „сцена“ (продуктът в стая, двор, баня).
 *
 * Източникът на данни може да я подаде направо (Variant.imageRoles, по реда на Variant.images) — така ще бъде с
 * Gensoft. За сегашните снимки от стария сайт я смятаме при сглобяването на каталога (scripts/image-roles.ts)
 * с правилото тук: чисти функции върху пикселите на малко копие, без четене на файлове.
 */
export type ImageRole = "product" | "scene" | "unknown";
export const IMAGE_ROLES: ImageRole[] = ["product", "scene", "unknown"];

export interface ImageFeatures {
  /** Дял от пикселите в рамката (външните 6 %), които са с цвета на фона (медианата на рамката) */
  borderPlain: number;
  /** Дял от цялата снимка с цвета на фона */
  plainAll: number;
  /** Яркост на фона 0–255 */
  borderLight: number;
  /** Разлика между най-светлото и най-тъмното от 16-те полета (4 × 4), по яркост */
  blockRange: number;
  /** Най-голямата разлика в цвета между две от 16-те полета */
  blockColor: number;
  /** Средна разлика между съседни пиксели (финият рисунък) */
  detail: number;
  /** Средна разлика между съседни пиксели само в рамката: гладък студиен фон → близо до 0 */
  borderDetail: number;
  /** Разлика в яркостта между горната и долната третина (небе/стена горе, под долу) */
  topBottom: number;
}

const lum = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[sorted.length >> 1] : 0;
};

/** Пикселите са RGB (3 байта на пиксел), ред по ред. */
export function imageFeatures(data: ArrayLike<number>, width: number, height: number): ImageFeatures {
  const band = Math.max(1, Math.round(Math.min(width, height) * 0.06));
  const at = (x: number, y: number) => (y * width + x) * 3;
  const ring: number[] = [];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (x < band || y < band || x >= width - band || y >= height - band) ring.push(at(x, y));
  const bg = [0, 1, 2].map((c) => median(ring.map((i) => data[i + c])));
  const near = (i: number) => Math.max(Math.abs(data[i] - bg[0]), Math.abs(data[i + 1] - bg[1]), Math.abs(data[i + 2] - bg[2])) <= 16;
  const borderPlain = ring.filter(near).length / Math.max(1, ring.length);

  let plain = 0, detail = 0, pairs = 0, edge = 0, edgePairs = 0;
  const inRing = (x: number, y: number) => x < band || y < band || x >= width - band || y >= height - band;
  const blocks = Array.from({ length: 16 }, () => [0, 0, 0, 0]);
  const thirds = [[0, 0], [0, 0], [0, 0]];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = at(x, y);
      if (near(i)) plain++;
      const l = lum(data[i], data[i + 1], data[i + 2]);
      const block = blocks[Math.min(3, Math.floor((y * 4) / height)) * 4 + Math.min(3, Math.floor((x * 4) / width))];
      block[0] += data[i]; block[1] += data[i + 1]; block[2] += data[i + 2]; block[3]++;
      const third = thirds[Math.min(2, Math.floor((y * 3) / height))];
      third[0] += l; third[1]++;
      for (const [nx, ny] of [[x + 1, y], [x, y + 1]]) {
        if (nx >= width || ny >= height) continue;
        const j = at(nx, ny);
        const step = Math.abs(l - lum(data[j], data[j + 1], data[j + 2]));
        detail += step; pairs++;
        if (inRing(x, y) && inRing(nx, ny)) { edge += step; edgePairs++; }
      }
    }
  const means = blocks.filter((b) => b[3]).map((b) => [b[0] / b[3], b[1] / b[3], b[2] / b[3]]);
  const lights = means.map(([r, g, b]) => lum(r, g, b));
  let blockColor = 0;
  for (const a of means) for (const b of means) blockColor = Math.max(blockColor, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
  const third = (n: number) => (thirds[n][1] ? thirds[n][0] / thirds[n][1] : 0);
  return {
    borderPlain,
    plainAll: plain / Math.max(1, width * height),
    borderLight: lum(bg[0], bg[1], bg[2]),
    blockRange: lights.length ? Math.max(...lights) - Math.min(...lights) : 0,
    blockColor,
    detail: pairs ? detail / pairs : 0,
    borderDetail: edgePairs ? edge / edgePairs : 0,
    topBottom: Math.abs(third(0) - third(2)),
  };
}

/**
 * Правилото (прагове от ръчно прегледана извадка, виж DECISIONS.md):
 *  - чист фон по цялата рамка, гладък светъл студиен фон или равна текстура без едри петна → „продукт“;
 *  - пъстра рамка и едри светли и тъмни полета → „сцена“;
 *  - между двете → „не знаем“ (картата не твърди нищо и показва вида на продукта върху снимката).
 */
export function classifyImage(f: ImageFeatures): ImageRole {
  const plainBackground = f.borderPlain >= 0.8;
  const studio = f.borderDetail <= 1 && f.borderLight >= 160;
  const flatTexture = f.blockRange <= 24 && f.blockColor <= 45;
  if (plainBackground || studio || flatTexture) return "product";
  if (f.borderPlain < 0.6 && f.blockRange >= 40) return "scene";
  return "unknown";
}
