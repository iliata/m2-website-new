/**
 * Продуктите и примерните стаи за визуализатора. Само за сървъра.
 * Кои продукти могат да се пробват решава автоматичната проверка (scripts/visualizer/tryable.ts →
 * data/visualizer/materials.json) и проверката за подовете на дъски (data/visualizer/floors.json).
 * Имената, цените и връзките идват от каталога (lib/catalog), не от тези файлове.
 */
import "server-only";
import { readFileSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { catalog } from "@/lib/catalog";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { visualizerFloors } from "@/lib/catalog/visualizer";
import { priceText, variantName } from "@/lib/catalog/query";
import type { Series, Variant } from "@/lib/catalog/types";
import { fixturePlace } from "./fixture-place";
import { floorLaying, plainText } from "./plank-layout";
import type { Materials, StudioMaterial, Surface } from "./studio-types";

interface Entry {
  type: "tile" | "panel" | "door" | "fixture";
  src: string;
  widthMm?: number;
  heightMm?: number;
  grout?: [number, number, number];
  floor?: boolean;
  sample?: number;
  ratio?: number;
  zone?: "basin" | "toilet";
  /** санитарията е снимана точно отпред (снимка от производителя) */
  front?: boolean;
  /** комплект шкаф с умивалник; снимката показва целия комплект */
  set?: boolean;
}

const ROOT = process.cwd();
const FILE = path.join(ROOT, "data/visualizer/materials.json");
/** Полето около изрязаните снимки (scripts/visualizer/tryable.ts, CUTOUT_PAD) */
const CUTOUT_PAD = 0.08;
let cache: { mtime: number; data: Record<string, Entry> } | null = null;

/** В разработка файлът се чете наново, щом се смени; в продукция — веднъж */
function entries(): Record<string, Entry> {
  let mtime = 0;
  if (!(process.env.NODE_ENV === "production" && cache)) {
    try {
      mtime = statSync(FILE).mtimeMs;
    } catch {
      mtime = 0;
    }
  } else mtime = cache.mtime;
  if (!cache || cache.mtime !== mtime) {
    let data: Record<string, Entry> = {};
    try {
      data = JSON.parse(readFileSync(FILE, "utf8"));
    } catch {
      data = {};
    }
    cache = { mtime, data };
  }
  return cache.data;
}

/** На коя повърхност може да се пробва вариантът (бутонът „Вижте в стая“); undefined = не може */
export function studioSurface(variant: Variant, _rootId: string, floorReady: boolean): Surface | undefined {
  if (variant.tryStopped) return undefined;
  if (floorReady) return "floor";
  const entry = entries()[variant.id];
  if (!entry) return undefined;
  if (entry.type === "door") return "door";
  if (entry.type === "fixture") return "fixture";
  return "wall";
}

const cm = (mm: number) => (mm / 10).toLocaleString("bg-BG", { maximumFractionDigits: 1 });

/** Всички продукти, които могат да се пробват, по повърхност (аргументът е останал от по-стария адрес и не се ползва) */
export async function studioMaterials(initialMaterial?: string): Promise<Materials> {
  void initialMaterial;
  const [all, cats, floorList] = await Promise.all([catalog.listSeries(), catalog.categories(), visualizerFloors()]);
  const tree = new CategoryTree(cats);
  const data = entries();
  const base = (series: Series, variant: Variant, image: string): StudioMaterial => ({
    id: variant.id,
    name: variantName(series, variant),
    image,
    href: seriesHref(series, tree, variant),
    code: variant.code,
    price: variant.price ? priceText(variant.price) : undefined,
    size: variant.formatLabel ?? undefined,
  });
  const out: Materials = { floor: [], wall: [], door: [], fixture: [] };
  for (const { series, variant, planks } of floorList) {
    const laying = floorLaying({
      format: variant.format, formatLabel: variant.formatLabel, name: variant.name,
      plankKind: variant.plankKind?.value ?? series.characteristics?.plankKind?.value,
      layingPattern: variant.visualizer?.layingPattern, gloss: variant.visualizer?.gloss,
      texts: [series.name, plainText(series.description), ...Object.entries(series.attributes ?? {}).map(([k, v]) => `${k}: ${v}`)],
      atlas: planks,
    });
    out.floor.push({ ...base(series, variant, variant.images[0]), planks, laying });
  }
  for (const series of all)
    for (const variant of series.variants) {
      const entry = data[variant.id];
      if (!entry || variant.tryStopped) continue;
      const material = base(series, variant, entry.src);
      if ((entry.type === "tile" || entry.type === "panel") && entry.widthMm && entry.heightMm) {
        material.size = `${cm(entry.widthMm)} × ${cm(entry.heightMm)} см`;
        material.tile = {
          src: entry.src, widthMm: entry.widthMm, heightMm: entry.heightMm, sample: entry.sample,
          grout: entry.grout ?? [150, 150, 150], groutMm: entry.type === "tile" ? 2.5 : 0.8,
        };
        out.wall.push(material);
        if (entry.floor) out.floor.push(material);
      } else if (entry.type === "door" && entry.ratio) {
        material.cutout = { src: entry.src, ratio: entry.ratio, pad: CUTOUT_PAD };
        out.door.push(material);
      } else if (entry.type === "fixture" && entry.ratio) {
        material.cutout = { src: entry.src, ratio: entry.ratio, zone: entry.zone, place: fixturePlace(series.categoryId, material.name, entry.ratio, entry.set), pad: CUTOUT_PAD, set: entry.set };
        out.fixture.push(material);
      }
    }
  return out;
}

/* ───────────────────────── примерните стаи ───────────────────────── */

export interface StudioRoom {
  id: string;
  label: string;
  /** папката с файловете, завършва с „/“ */
  base: string;
  version: 1 | 2;
  json: unknown;
  /** какво може да се пробва в стаята */
  surfaces: Surface[];
}

const ROOMS: [string, string][] = [["hol", "Хол"], ["spalnya", "Спалня"], ["kuhnya", "Кухня"], ["banya", "Баня"]];

/** Новите стаи (public/visualizer/rooms2, договорът е в docs/ROOMS2.md), а докато ги няма — старите (само под) */
export async function studioRooms(): Promise<StudioRoom[]> {
  const rooms: StudioRoom[] = [];
  for (const [id, label] of ROOMS) {
    for (const [dir, version] of [["rooms2", 2], ["rooms", 1]] as const) {
      try {
        const json = JSON.parse(await readFile(path.join(ROOT, "public/visualizer", dir, id, "room.json"), "utf8"));
        const surfaces: Surface[] = ["floor"];
        if (version === 2) {
          if (json.wall || json.wall2) surfaces.push("wall");
          if (json.door) surfaces.push("door");
          if (json.zones?.basin || json.zones?.toilet) surfaces.push("fixture");
        }
        rooms.push({ id, label, base: `/visualizer/${dir}/${id}/`, version, json, surfaces });
        break;
      } catch {
        // стаята още я няма в тази папка
      }
    }
  }
  return rooms;
}
