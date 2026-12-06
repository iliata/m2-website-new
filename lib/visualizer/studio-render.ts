import { homography, invert, type Pt } from "./homography";
import type { Corners, StudioMaterial } from "./studio-types";

export const MAX_STUDIO_SIDE = 1200;

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export async function decodeImage(source: string) {
  const image = new Image();
  image.src = source;
  await image.decode();
  if (!image.naturalWidth || !image.naturalHeight) throw new Error("Празно изображение");
  return image;
}

export function preparePhoto(image: HTMLImageElement) {
  const scale = Math.min(1, MAX_STUDIO_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = makeCanvas(Math.max(1, Math.round(image.naturalWidth * scale)), Math.max(1, Math.round(image.naturalHeight * scale)));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function validCorners(points: Pt[]): points is Corners {
  if (points.length !== 4) return false;
  const cross = points.map(([x, y], i) => {
    const [a, b] = points[(i + 1) % 4];
    const [c, d] = points[(i + 2) % 4];
    return (a - x) * (d - b) - (b - y) * (c - a);
  });
  return cross.every((value) => value > .001) || cross.every((value) => value < -.001);
}

const patterns = new Map<string, Promise<ImageData>>();

export function materialPixels(material: StudioMaterial): Promise<ImageData> {
  const existing = patterns.get(material.id + material.kind);
  if (existing) return existing;
  const pending = loadMaterial(material).catch((error: unknown) => {
    patterns.delete(material.id + material.kind);
    throw error;
  });
  if (patterns.size >= 16) {
    const oldest = patterns.keys().next().value;
    if (oldest) patterns.delete(oldest);
  }
  patterns.set(material.id + material.kind, pending);
  return pending;
}

async function loadMaterial(material: StudioMaterial) {
  const source = material.planks?.atlas
    ?? (material.image.startsWith("/") ? material.image : `/_next/image?url=${encodeURIComponent(material.image)}&w=640&q=75`);
  const image = await decodeImage(source);
  const canvas = makeCanvas(384, 384);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  if (material.planks?.pieces.length) {
    const { pieces } = material.planks;
    for (let row = 0; row < 8; row++) {
      const offset = (row * 53) % 192;
      for (let column = -1; column < 3; column++) {
        const piece = pieces[(row * 3 + column + 1) % pieces.length];
        if (!piece) continue;
        ctx.drawImage(image, piece.x, piece.y, piece.w, piece.h, column * 192 - offset, row * 48, 191, 47);
      }
    }
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = `rgb(${material.planks.meanRgb.join(",")})`;
    ctx.fillRect(0, 0, 384, 384);
  } else if (material.kind === "wall" || material.kind === "floor") {
    const side = Math.min(image.naturalWidth, image.naturalHeight) * .68;
    ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 384, 384);
  } else if (material.kind === "fixture") {
    const ratio = Math.min(384 / image.naturalWidth, 384 / image.naturalHeight);
    const width = image.naturalWidth * ratio;
    const height = image.naturalHeight * ratio;
    ctx.drawImage(image, (384 - width) / 2, (384 - height) / 2, width, height);
  } else {
    drawDoor(ctx, image);
  }
  const pixels = ctx.getImageData(0, 0, 384, 384);
  if (material.kind === "fixture") clearBackdrop(pixels);
  return pixels;
}

function drawDoor(ctx: CanvasRenderingContext2D, image: HTMLImageElement) {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const source = makeCanvas(width, height);
  const input = source.getContext("2d", { willReadFrequently: true })!;
  input.drawImage(image, 0, 0);
  const { data } = input.getImageData(0, 0, width, height);
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 170 || Math.min(data[i], data[i + 1], data[i + 2]) >= 231) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX > minX && maxY > minY) ctx.drawImage(image, minX, minY, maxX - minX + 1, maxY - minY + 1, 0, 0, 384, 384);
  else ctx.drawImage(image, 0, 0, 384, 384);
}

function clearBackdrop(pixels: ImageData) {
  const { data, width, height } = pixels;
  const queue = new Int32Array(width * height);
  const seen = new Uint8Array(queue.length);
  let length = 0;
  function add(pixel: number) {
    if (seen[pixel]) return;
    seen[pixel] = 1;
    const at = pixel * 4;
    if (data[at + 3] && Math.min(data[at], data[at + 1], data[at + 2]) < 246) return;
    data[at + 3] = 0;
    queue[length++] = pixel;
  }
  for (let x = 0; x < width; x++) {
    add(x);
    add(x + width * (height - 1));
  }
  for (let y = 0; y < height; y++) {
    add(y * width);
    add(y * width + width - 1);
  }
  for (let i = 0; i < length; i++) {
    const pixel = queue[i];
    const x = pixel % width;
    if (x > 0) add(pixel - 1);
    if (x < width - 1) add(pixel + 1);
    if (pixel >= width) add(pixel - width);
    if (pixel < width * (height - 1)) add(pixel + width);
  }
  if (length > width * height * .995) {
    for (let i = 3; i < data.length; i += 4) data[i] = 255;
  }
}

const rectangle: Corners = [[0, 0], [1, 0], [1, 1], [0, 1]];

export function compositeLayer(output: ImageData, photograph: ImageData, points: Corners, texture: ImageData, material: StudioMaterial, mask?: ImageData) {
  const { width, height, data } = output;
  const scaled = points.map(([x, y]) => [x * width, y * height] as Pt);
  const map = invert(homography(rectangle, scaled));
  const minX = Math.max(0, Math.floor(Math.min(...scaled.map(([x]) => x))));
  const maxX = Math.min(width - 1, Math.ceil(Math.max(...scaled.map(([x]) => x))));
  const minY = Math.max(0, Math.floor(Math.min(...scaled.map(([, y]) => y))));
  const maxY = Math.min(height - 1, Math.ceil(Math.max(...scaled.map(([, y]) => y))));
  const surface = material.kind === "floor" || material.kind === "wall";
  const repeat = surface && !material.planks ? 3 : 1;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const z = map[6] * x + map[7] * y + map[8];
      const u = (map[0] * x + map[1] * y + map[2]) / z;
      const v = (map[3] * x + map[4] * y + map[5]) / z;
      if (!(u >= 0 && u < 1 && v >= 0 && v < 1)) continue;
      const sx = Math.floor(((u * repeat) % 1) * texture.width);
      const sy = Math.floor(((v * repeat) % 1) * texture.height);
      const source = (sy * texture.width + sx) * 4;
      const target = (y * width + x) * 4;
      const alpha = texture.data[source + 3] / 255 * (mask ? mask.data[target] / 255 : 1);
      const luminance = (photograph.data[target] * .2126 + photograph.data[target + 1] * .7152 + photograph.data[target + 2] * .0722) / 255;
      const light = surface ? .7 + luminance * .52 : 1;
      for (let channel = 0; channel < 3; channel++) {
        data[target + channel] = Math.min(255, texture.data[source + channel] * light) * alpha + data[target + channel] * (1 - alpha);
      }
    }
  }
}
