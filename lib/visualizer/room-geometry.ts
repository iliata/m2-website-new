/**
 * Геометрията на качената снимка без ръчно очертаване. Чисти функции (тестове: room-geometry.test.ts).
 *
 * Камерата се описва с три числа: фокусно разстояние (приема се като на основната камера на телефон),
 * наклон надолу (намира се от това как се събират отвесните ръбове в снимката) и височина над пода (приема се 1,4 м).
 * От тях следва връзката „пиксел → мм върху пода“, а от линиите, по които подът опира в стените, и самите стени.
 * Всичко е приблизително; посетителят може да поправи мащаба и посоката или да посочи четири ъгъла.
 */
import { homography, mul, type Mat3, type Pt } from "./homography";
import type { Corners } from "./studio-types";

export interface Camera {
  /** фокусно разстояние в px */
  f: number;
  cx: number;
  cy: number;
  /** наклон надолу, радиани */
  pitch: number;
  /** височина над пода, мм */
  heightMm: number;
}

/** Основната камера на телефон е около 26 мм (на 36 мм кадър) → f ≈ 0,72 от дългата страна */
export const FOCAL_RATIO = 0.72;
export const CAMERA_HEIGHT_MM = 1400;
export const DEFAULT_PITCH = 0.17;

export function makeCamera(width: number, height: number, pitch: number, heightMm = CAMERA_HEIGHT_MM): Camera {
  return { f: FOCAL_RATIO * Math.max(width, height), cx: width / 2, cy: height / 2, pitch, heightMm };
}

/** y на хоризонта в снимката */
export const horizonY = (c: Camera) => c.cy - c.f * Math.tan(c.pitch);

export function cameraFromHorizon(width: number, height: number, horizon: number, heightMm = CAMERA_HEIGHT_MM): Camera {
  const base = makeCamera(width, height, 0, heightMm);
  return { ...base, pitch: Math.atan((base.cy - horizon) / base.f) };
}

/** Пиксел → мм върху пода: X надясно, Z напред от точката под камерата */
export function floorPxToMm(c: Camera): Mat3 {
  const s = Math.sin(c.pitch), k = Math.cos(c.pitch), h = c.heightMm, f = c.f;
  return [h / f, 0, (-h * c.cx) / f, 0, (-h * s) / f, h * ((c.cy * s) / f + k), 0, k / f, (-c.cy * k) / f + s];
}

/** Точка в стаята (X надясно, Y нагоре от пода, Z напред; мм) → пиксел; null, ако е зад камерата */
export function project(c: Camera, X: number, Y: number, Z: number): Pt | null {
  const s = Math.sin(c.pitch), k = Math.cos(c.pitch);
  const y = Y - c.heightMm;
  const yc = y * k + Z * s;
  const zc = -y * s + Z * k;
  if (zc <= 1) return null;
  return [c.cx + (c.f * X) / zc, c.cy - (c.f * yc) / zc];
}

/** Завъртане на шарката върху равнината около точка (мм) */
export function rotatePlane(pxToMm: Mat3, degrees: number, around: Pt = [0, 0]): Mat3 {
  if (!degrees) return pxToMm;
  const a = (degrees * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a);
  const [ox, oy] = around;
  const R: Mat3 = [co, si, ox - co * ox - si * oy, -si, co, oy + si * ox - co * oy, 0, 0, 1];
  return mul(R, pxToMm);
}

/** Мащаб на шарката (над 1 = по-едра шарка) */
export function scalePlane(pxToMm: Mat3, scale: number): Mat3 {
  if (scale === 1) return pxToMm;
  return mul([1 / scale, 0, 0, 0, 1 / scale, 0, 0, 0, 1], pxToMm);
}

type Gray = Uint8Array | Uint8ClampedArray | Float32Array;

/**
 * Наклонът на камерата от отвесните ръбове. В снимка с наклон надолу отвесните линии се разтварят нагоре:
 * наклонът на ръба (dx/dy) се мени линейно с разстоянието от средата: m ≈ roll − (tan θ / f)·(x − cx).
 * Вход: сива снимка (0..255), смалена до ~400 px. Връща null, когато няма достатъчно отвесни ръбове.
 */
export function estimatePitch(gray: Gray, w: number, h: number): { pitch: number; roll: number; support: number } | null {
  const f = FOCAL_RATIO * Math.max(w, h), cx = w / 2, cy = h / 2;
  const xs: number[] = [], ms: number[] = [], ws: number[] = [], ys: number[] = [];
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      const gx = gray[i - w + 1] + 2 * gray[i + 1] + gray[i + w + 1] - gray[i - w - 1] - 2 * gray[i - 1] - gray[i + w - 1];
      const gy = gray[i + w - 1] + 2 * gray[i + w] + gray[i + w + 1] - gray[i - w - 1] - 2 * gray[i - w] - gray[i - w + 1];
      const mag = Math.hypot(gx, gy);
      if (mag < 90 || Math.abs(gy) > 0.36 * Math.abs(gx)) continue; // само силни, почти отвесни ръбове (до ~20°)
      xs.push(x - cx);
      ys.push(y - cy);
      ms.push(-gy / gx);
      ws.push(Math.min(mag, 400));
    }
  if (xs.length < 250) return null;
  let a = 0, b = 0, used = xs.length, meanY = 0;
  for (let round = 0; round < 6; round++) {
    let sw = 0, sx = 0, sm = 0, sxx = 0, sxm = 0, sy = 0;
    used = 0;
    const limit = round === 0 ? Infinity : round < 3 ? 0.1 : 0.05;
    for (let i = 0; i < xs.length; i++) {
      if (Math.abs(ms[i] - (a + b * xs[i])) > limit) continue;
      const wt = ws[i];
      sw += wt; sx += wt * xs[i]; sm += wt * ms[i]; sxx += wt * xs[i] * xs[i]; sxm += wt * xs[i] * ms[i]; sy += wt * ys[i];
      used++;
    }
    const det = sw * sxx - sx * sx;
    if (used < 200 || Math.abs(det) < 1e-9) return null;
    b = (sw * sxm - sx * sm) / det;
    a = (sm - b * sx) / sw;
    meanY = sy / sw;
  }
  // m = (x − cx) / (y − yv), yv = cy + f / tan θ  →  b = 1 / (ȳ − f / tan θ)
  const tan = Math.abs(b) > 1e-7 ? f / (meanY - 1 / b) : 0;
  const pitch = Math.atan(tan);
  if (!Number.isFinite(pitch) || Math.abs(pitch) > 0.7) return null;
  return { pitch, roll: Math.atan(a), support: used };
}

/**
 * Камерата за снимката: наклонът от отвесните ръбове, иначе разумно предположение; хоризонтът винаги е над пода.
 * gray е смалената сива снимка (w × h); width × height е истинският размер; floorTop — най-горният ред с под (px).
 */
export function estimateCamera(gray: Gray, w: number, h: number, width: number, height: number, floorTop?: number): Camera {
  const found = estimatePitch(gray, w, h);
  // малко отвесни ръбове или привидно крива снимка → преценката не е надеждна
  const trusted = found && found.support >= 600 && Math.abs(found.roll) < 0.05;
  let camera = makeCamera(width, height, trusted ? Math.max(-0.05, Math.min(0.6, found.pitch)) : DEFAULT_PITCH);
  if (floorTop !== undefined) {
    const limit = floorTop - 0.03 * height;
    if (horizonY(camera) > limit) camera = cameraFromHorizon(width, height, limit);
  }
  return camera;
}

export interface WallFace {
  /** пиксел → мм върху стената: x по дължината на стената, y нагоре от пода */
  pxToMm: Mat3;
  /** основата на стената върху пода (мм): точка и посока */
  origin: Pt;
  direction: Pt;
}

/** Права в снимката по основата на стена: y = a + b·x за x от x0 до x1 (вж. image-ops.ts, baseLines) */
export interface BaseLineLike { x0: number; x1: number; a: number; b: number }

/**
 * Стените от правите, по които подът опира в тях: двата края на всяка права се пренасят върху пода (мм)
 * и през тях минава основата на отвесна стена. null, когато правата е над хоризонта (не може да е на пода).
 */
export function facesFromLines(camera: Camera, lines: BaseLineLike[]): (WallFace | null)[] {
  const m = floorPxToMm(camera);
  const ground = (x: number, y: number): Pt | null => {
    const w = m[6] * x + m[7] * y + m[8];
    if (w <= 1e-9) return null;
    const p: Pt = [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w];
    return p[1] > 100 && p[1] < 40000 ? p : null;
  };
  return lines.map((line) => {
    const p = ground(line.x0, line.a + line.b * line.x0), q = ground(line.x1, line.a + line.b * line.x1);
    if (!p || !q) return null;
    const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz);
    if (len < 50) return null;
    const direction: Pt = [dx / len, dz / len];
    return { origin: p, direction, pxToMm: wallPxToMm(camera, p, direction) };
  });
}

/** Връзката „пиксел → мм върху отвесна стена“ с основа origin + s·direction */
export function wallPxToMm(camera: Camera, origin: Pt, direction: Pt): Mat3 {
  const src: Pt[] = [], dst: Pt[] = [];
  for (const s of [-6000, -3000, -1500, -600, 0, 600, 1500, 3000, 6000])
    for (const t of [0, 2600]) {
      const p = project(camera, origin[0] + s * direction[0], t, origin[1] + s * direction[1]);
      if (!p) continue;
      src.push([s, t]);
      dst.push(p);
    }
  if (src.length < 4) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  // първата и последната видима двойка (долу и горе): четири точки, които не са на една права
  const pick = [0, 1, src.length - 2, src.length - 1];
  try {
    return homography(pick.map((i) => dst[i]), pick.map((i) => src[i]));
  } catch {
    return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  }
}

/** Стена срещу камерата на дадено разстояние: когато линията между пода и стената не се вижда */
export function frontalWall(camera: Camera, distanceMm = 3500): WallFace {
  const origin: Pt = [0, distanceMm], direction: Pt = [1, 0];
  return { origin, direction, pxToMm: wallPxToMm(camera, origin, direction) };
}

/**
 * Коя стена е във всеки пиксел: стените се делят по отвесните ръбове между тях. В снимка с наклон отвесните линии
 * се събират в една точка под кадъра; ръбът минава през нея и през ъгъла в основата (corners, в px).
 * Връща номера на стената (0 = най-лявата) в размер w × h; камерата е за width × height.
 */
export function faceIndex(camera: Camera, corners: { x: number; y: number }[], w: number, h: number, width = w, height = h): Uint8Array {
  const out = new Uint8Array(w * h);
  if (!corners.length) return out;
  const tan = Math.tan(camera.pitch);
  const vy = Math.abs(tan) > 1e-4 ? camera.cy + camera.f / tan : Infinity;
  for (let y = 0; y < h; y++) {
    const py = ((y + 0.5) * height) / h;
    const edges = corners.map((c) => (Number.isFinite(vy) ? camera.cx + ((c.x - camera.cx) * (py - vy)) / (c.y - vy) : c.x));
    for (let x = 0; x < w; x++) {
      const px = ((x + 0.5) * width) / w;
      let index = 0;
      for (const edge of edges) if (px > edge) index++;
      out[y * w + x] = index;
    }
  }
  return out;
}

/** Четириъгълник около областта в маската (стойности 0..255): прави по четирите страни. За намерената врата. */
export function quadFromMask(mask: Uint8Array | Uint8ClampedArray, w: number, h: number): Corners | null {
  let minX = w, maxX = -1, minY = h, maxY = -1, area = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (mask[y * w + x] >= 128) {
        area++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
  if (area < w * h * 0.004 || maxX - minX < 4 || maxY - minY < 8) return null;
  const left: Pt[] = [], right: Pt[] = [], top: Pt[] = [], bottom: Pt[] = [];
  const y0 = minY + (maxY - minY) * 0.12, y1 = maxY - (maxY - minY) * 0.12;
  for (let y = Math.ceil(y0); y <= y1; y++) {
    let a = -1, b = -1;
    for (let x = minX; x <= maxX; x++) if (mask[y * w + x] >= 128) { if (a < 0) a = x; b = x; }
    if (a >= 0) { left.push([y, a]); right.push([y, b + 1]); }
  }
  const x0 = minX + (maxX - minX) * 0.15, x1 = maxX - (maxX - minX) * 0.15;
  for (let x = Math.ceil(x0); x <= x1; x++) {
    let a = -1, b = -1;
    for (let y = minY; y <= maxY; y++) if (mask[y * w + x] >= 128) { if (a < 0) a = y; b = y; }
    if (a >= 0) { top.push([x, a]); bottom.push([x, b + 1]); }
  }
  if (left.length < 3 || top.length < 2) return null;
  // страните: x = p + q·y; горе и долу: y = p + q·x
  const L = robustLine(left), R = robustLine(right), T = robustLine(top), B = robustLine(bottom);
  const cross = (v: [number, number], hz: [number, number]): Pt => {
    const y = (hz[0] + hz[1] * v[0]) / (1 - hz[1] * v[1]);
    return [v[0] + v[1] * y, y];
  };
  const quad: Corners = [cross(L, T), cross(R, T), cross(R, B), cross(L, B)];
  return quad.every(([x, y]) => Number.isFinite(x + y)) && validQuad(quad) ? quad : null;
}

/** y = p + q·x: наклонът е медианата на наклоните между далечни двойки точки (Тейл–Сен) */
function robustLine(pts: Pt[]): [number, number] {
  const slopes: number[] = [];
  const step = Math.max(1, Math.floor(pts.length / 40));
  const jump = Math.max(1, Math.floor(pts.length / 2));
  for (let i = 0; i + jump < pts.length; i += step) {
    const dx = pts[i + jump][0] - pts[i][0];
    if (Math.abs(dx) > 1e-6) slopes.push((pts[i + jump][1] - pts[i][1]) / dx);
  }
  const median = (a: number[]) => (a.length ? [...a].sort((p, q) => p - q)[a.length >> 1] : 0);
  const q = median(slopes);
  return [median(pts.map(([x, y]) => y - q * x)), q];
}

/** Четириъгълник → връзка „пиксел → 0..1 по ширина и височина“ (за врата и санитария) */
export function quadPxToUnit(quad: Corners): Mat3 {
  return homography(quad, [[0, 0], [1, 0], [1, 1], [0, 1]]);
}

/** Изпъкнал ли е четириъгълникът */
export function validQuad(points: Pt[]): points is Corners {
  if (points.length !== 4) return false;
  const cross = points.map(([x, y], i) => {
    const [a, b] = points[(i + 1) % 4];
    const [c, d] = points[(i + 2) % 4];
    return (a - x) * (d - b) - (b - y) * (c - a);
  });
  return cross.every((value) => value > 1e-9) || cross.every((value) => value < -1e-9);
}

/** Правоъгълник в мм, в реда на ъглите на Corners (горе вляво = далечният ляв ъгъл) */
export function rectMm(widthMm: number, heightMm: number): Corners {
  return [[0, heightMm], [widthMm, heightMm], [widthMm, 0], [0, 0]];
}

/** Ръчно посочени четири ъгъла + размер → „пиксел → мм“ */
export function quadPxToMm(quad: Corners, widthMm: number, heightMm: number): Mat3 {
  return homography(quad, rectMm(widthMm, heightMm));
}
