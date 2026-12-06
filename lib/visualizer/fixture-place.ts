/**
 * Как стои санитарията върху снимка на посетителя: на пода до стената или окачена на стената, и колко е голяма.
 * Решава се от вида на продукта (категорията) и от думи в името му („конзолна“, „стоящо“, „огледало“).
 * Ширината се взима от името, когато е написана там („80*46“, „60 см“, „ф 550“); иначе е обичайната за вида.
 * Това е само за подреждането във визуализатора: никъде не се показва като данни за продукта и посетителят може да
 * промени размера. Чисти функции (тестове: placement.test.ts).
 */
import type { FixturePlace } from "./studio-types";

/** Ширината от името, в мм, ако е в разумни граници за вида; иначе undefined */
export function widthFromName(name: string, min: number, max: number): number | undefined {
  const n = name.toLowerCase();
  const mm = (value: number) => (value >= 300 ? value : value * 10);
  const found =
    n.match(/(\d{2,4})(?:[.,]\d)?\s*[*x×/]\s*\d{2,4}/) ?? n.match(/ф\s*(\d{2,4})/) ?? n.match(/(\d{2,3})\s*(?:см|cm)(?![a-zа-я])/) ?? n.match(/(\d{3,4})\s*(?:мм|mm)(?![a-zа-я])/);
  if (!found) return undefined;
  const value = mm(Number(found[1]));
  return value >= min && value <= max ? value : undefined;
}

/** Комплект шкаф с умивалник: горният ръб на снимката (със смесителя) над пода, мм */
const SET_TOP_MM = 1000;
const BASIN = "cat-348", TOILET = "cat-347", BIDET = "cat-337", BATH = "cat-338", FURNITURE = "cat-342", URINAL = "cat-343";

/**
 * set: продуктът е комплект шкаф с умивалник (по името в данните) и снимката показва целия комплект. Горният ръб
 * на снимката е смесителят, затова е по-високо от ръба на умивалника (870 мм).
 */
export function fixturePlace(categoryId: string, name: string, ratio: number, set = false): FixturePlace {
  const n = name.toLowerCase();
  if (set) return { mount: "wall", widthMm: widthFromName(n, 300, 1600) ?? 600, topMm: SET_TOP_MM, outMm: 240 };
  if (categoryId === BASIN) {
    if (ratio < 0.8) return { mount: "floor", heightMm: 870, outMm: 230 };
    return { mount: "wall", widthMm: widthFromName(n, 350, 1400) ?? 600, topMm: 870, outMm: 230 };
  }
  if (categoryId === TOILET || categoryId === BIDET) {
    // с казанче или сниман високо: стои на пода и е висок
    if (ratio < 0.8) return { mount: "floor", heightMm: 800, outMm: 330 };
    const hung = /конзол|окачен|висящ/.test(n), standing = /стоящ|моноблок|казанче/.test(n);
    if (standing || (!hung && ratio < 1.05)) return { mount: "floor", heightMm: 420, outMm: 300 };
    return { mount: "wall", heightMm: 400, topMm: 430, outMm: 270 };
  }
  if (categoryId === BATH) {
    if (n.includes("корито")) return { mount: "floor", widthMm: widthFromName(n, 600, 1800) ?? 900, outMm: 400 };
    return { mount: "floor", widthMm: widthFromName(n, 900, 2100) ?? 1700, outMm: 380 };
  }
  if (categoryId === URINAL) {
    if (n.includes("параван")) return { mount: "wall", heightMm: 800, topMm: 1300, outMm: 200 };
    return { mount: "wall", heightMm: 620, topMm: 1150, outMm: 170 };
  }
  if (categoryId === FURNITURE) {
    if (n.includes("увеличително")) return { mount: "wall", widthMm: 380, topMm: 1550, outMm: 150 };
    if (n.includes("огледало")) {
      // средата на огледалото е на височината на очите
      const widthMm = widthFromName(n, 300, 1800) ?? 600;
      return { mount: "wall", widthMm, topMm: Math.min(2100, 1500 + widthMm / ratio / 2), outMm: 20 };
    }
    if (ratio < 0.45) return { mount: "wall", heightMm: 1500, topMm: 1800, outMm: 170 };
    return { mount: "wall", widthMm: widthFromName(n, 300, 1600) ?? 600, topMm: 870, outMm: 230 };
  }
  return { mount: "floor", heightMm: 850, outMm: 230 };
}
