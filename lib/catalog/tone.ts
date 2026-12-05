/**
 * Тон на цвета по снимката на дъската (решение 4, Фаза 2). Първата снимка на стария сайт е близък план
 * на дъската, затова средният цвят от средата ѝ казва тона. Измерването е точно и безплатно;
 * гранични случаи (confident: false) ги гледа Claude Code (AI) или собственикът.
 */
import type { Tone } from "./types";

const lin = (c: number) => {
  const x = c / 255;
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
};

/** sRGB (0–255) → CIE Lab (D65) */
export function rgbToLab(r: number, g: number, b: number): { L: number; a: number; b: number } {
  const R = lin(r);
  const G = lin(g);
  const B = lin(b);
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const Y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return { L: 116 * f(Y) - 16, a: 500 * (f(X) - f(Y)), b: 200 * (f(Y) - f(Z)) };
}

/**
 * Светлина L (0–100) и наситеност C → тон. Граници: тъмен L < 42; бял L ≥ 84 и C < 16; сив C < 10;
 * светъл L ≥ 66 или (L ≥ 60 и C < 20) — бледите дъбове на снимките са L 61–68 и C 16–21,
 * а медените и златистите (естествен) са с C ≥ 26 (проверено на образци от каталога).
 */
function bandOf(L: number, C: number): Tone {
  if (L < 42) return "dark";
  if (L >= 84 && C < 16) return "white";
  if (C < 10) return "grey";
  if (L >= 66 || (L >= 60 && C < 20)) return "light";
  return "natural";
}

/**
 * Оттенък извън дървото: петте тона описват дърво, камък и бежово-сиво (оттенък 40–100°, оранжево до жълто).
 * Наситено червено, зелено или синьо (спортни настилки, мокети) не е нито „естествен“, нито „тъмен“ →
 * несигурно, не се показва във филтъра (проверка на филтрите 2026-12-05: червен PVC беше „тъмен“, зелен — „естествен“).
 */
export function offWoodHue(a: number, b: number): boolean {
  const C = Math.hypot(a, b);
  const h = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  return C >= 12 && (h < 40 || h > 100);
}

export function toneFromRgb(r: number, g: number, b: number): { tone: Tone; confident: boolean; L: number; C: number; offHue: boolean } {
  const lab = rgbToLab(r, g, b);
  const C = Math.hypot(lab.a, lab.b);
  const tone = bandOf(lab.L, C);
  const offHue = offWoodHue(lab.a, lab.b);
  // сигурно, ако и малко по-светло/тъмно/наситено пак дава същия тон
  const confident = [
    [4, 0],
    [-4, 0],
    [0, 3],
    [0, -3],
  ].every(([dL, dC]) => bandOf(lab.L + dL, Math.max(0, C + dC)) === tone) && !offHue;
  return { tone, confident, offHue, L: Math.round(lab.L * 10) / 10, C: Math.round(C * 10) / 10 };
}
