/**
 * Вратите и дръжките Barański в каталога идват от набора на конфигуратора (решение № 125), не от стария сайт:
 *   - една серия на колекция, всеки модел е вариант със собствен код на сайта (BAR-GRAND-A1);
 *   - една серия на модел дръжка, вариантите са цвят × начин на заключване;
 *   - касите и плъзгащите системи не са продукти в каталога: те са в конфигуратора.
 *
 * Сериите се записват без цени (scripts/door-catalog.ts → data/door-catalog.json). Цената „от“ се смята при
 * зареждане на каталога от набора, с който върви сборката (`applyDoorPrices`): крайните цени остават извън git,
 * а с демо набора продуктите са „Цена при запитване“.
 *
 * Чисти функции, без диск и без Next.
 */
import { doorCatalogText as text } from "@/content/door-catalog";
import type { Price, Series, Variant } from "@/lib/catalog/types";
import { normalizeDoorName } from "./catalog-match";
import { applies, availability, choose, initialState, optionsOf, setWall } from "./engine";
import { priceSummary } from "./pricing";
import type { DoorDataset, DoorOption, DoorSketch, ParamId } from "./types";

export const DOOR_VARIANT_PREFIX = "bar-";
export const HANDLE_VARIANT_PREFIX = "barh-";
const HANDLE_SEP = "--";
/** папката с чертежите (public/); файловете ги пише scripts/door-catalog.ts */
export const DOOR_DRAWING_DIR = "/img/door-drawings";

export const isGeneratedDoorVariant = (id: string) => id.startsWith(DOOR_VARIANT_PREFIX) || id.startsWith(HANDLE_VARIANT_PREFIX);
export const isGeneratedDoorSeries = (s: Pick<Series, "variants">) => s.variants.length > 0 && s.variants.every((v) => isGeneratedDoorVariant(v.id));
/** id на модела в набора за вариант на врата; null за всичко друго */
export const isGeneratedHandleVariant = (id: string) => id.startsWith(HANDLE_VARIANT_PREFIX);
export const doorModelOfVariant = (id: string): string | null => (id.startsWith(DOOR_VARIANT_PREFIX) && !id.startsWith(HANDLE_VARIANT_PREFIX) ? id.slice(DOOR_VARIANT_PREFIX.length) : null);
const handleOfVariant = (id: string): [model: string, colour: string, lock: string] | null => {
  if (!id.startsWith(HANDLE_VARIANT_PREFIX)) return null;
  const parts = id.slice(HANDLE_VARIANT_PREFIX.length).split(HANDLE_SEP);
  return parts.length === 3 ? (parts as [string, string, string]) : null;
};

const codePart = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/gi, "l").toUpperCase().replace(/[^A-Z0-9]+/g, "");
const slugPart = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/gi, "l").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const emptyVisualizer = { textureUrl: null, textureSizeMm: null, layingPattern: null, gloss: null, cutoutUrl: null };

/** Какво показва един продукт от набора: мястото му в дървото на стария сайт се намира при сглобяването на каталога */
export interface DoorCatalogEntry {
  series: Series;
  /** категорията от първо ниво (slug) и, за врата, името на подкатегорията на колекцията на стария сайт */
  place: { root: "interiorni-vrati" | "drazhki-za-interiorni-vrati"; child?: string[] };
}
export interface DoorCatalog {
  /** наборът, от който е генерирано */
  dataset: string;
  entries: DoorCatalogEntry[];
  /** чертежите: име на файла → SVG */
  drawings: Record<string, string>;
}

/** Опциите, които клиентът може да избере за този модел (без изключените от правилата) */
function offered(ds: DoorDataset, modelId: string, param: ParamId): DoorOption[] {
  const state = initialState(ds, { values: { model: modelId } });
  if (!applies(ds, state, param)) return [];
  return availability(ds, state, param).filter((o) => o.status !== "disabled" && !o.option.isNone).map((o) => o.option);
}

/** Чертежът на крилото в каса: собствен SVG, същата схема като в конфигуратора (components/doors/DoorDiagrams.tsx) */
export function doorDrawingSvg(sketch: DoorSketch | undefined, swatch: string | undefined): string {
  const leaf = swatch && /^#[0-9a-f]{6}$/i.test(swatch) ? swatch : "#e9e4dc";
  const groove = (inner: string) => `<g fill="none" stroke="#000" stroke-opacity=".26" stroke-width="1">${inner}</g>`;
  const panels = (sketch?.panels ?? []).map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`).join("");
  const lines = (sketch?.lines ?? []).map(([x1, y1, x2, y2]) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`).join("");
  const glass = (sketch?.glass ?? []).map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="#cfdfe3" stroke="#000" stroke-opacity=".2"/>`).join("");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" role="img">`,
    `<g transform="translate(80 29)">`,
    `<path d="M22 246V14h116v232h-8V22H30v224z" fill="${leaf}" stroke="#000" stroke-opacity=".3"/>`,
    `<g transform="translate(30 22)">`,
    `<rect width="100" height="220" rx="1.5" fill="${leaf}" stroke="#000" stroke-opacity=".34"/>`,
    panels || lines ? groove(panels + lines) : "",
    glass,
    `<g fill="#000" fill-opacity=".5"><rect x="85.4" y="105" width="5.2" height="14" rx="2.6"/><rect x="73" y="110.4" width="16.2" height="3.2" rx="1.6"/></g>`,
    `</g>`,
    `<line x1="6" y1="246.5" x2="154" y2="246.5" stroke="#000" stroke-opacity=".3"/>`,
    `</g></svg>`,
  ].join("");
}

const hashOf = (s: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
};

/** Всички серии от набора, без цени */
export function doorCatalogOf(ds: DoorDataset): DoorCatalog {
  const entries: DoorCatalogEntry[] = [];
  const drawings: Record<string, string> = {};
  const models = optionsOf(ds, "model");
  // една и съща колекция в двете линии (Glass): кодът носи и линията
  const labelCount = new Map<string, number>();
  for (const c of ds.collections) labelCount.set(codePart(c.label), (labelCount.get(codePart(c.label)) ?? 0) + 1);
  const usedCodes = new Set<string>();
  const unique = (code: string) => {
    let out = code;
    for (let n = 2; usedCodes.has(out); n++) out = `${code}-${n}`;
    usedCodes.add(out);
    return out;
  };

  for (const c of ds.collections) {
    const own = models.filter((m) => m.group === c.id);
    if (!own.length) continue;
    const line = c.line ?? "";
    const slug = c.catalogSeries ?? `vrata-${slugPart(c.label)}-baranski-${slugPart(line)}`;
    const union = (param: ParamId) => {
      const seen = new Map<string, string>();
      for (const m of own) for (const o of offered(ds, m.id, param)) seen.set(o.id, o.label);
      return [...seen.values()];
    };
    const short = (label: string) => (normalizeDoorName(label).startsWith(normalizeDoorName(c.label)) && label.length > c.label.length ? label.slice(c.label.length).trim() : label);
    const variants: Variant[] = own.map((m) => {
      const colour = offered(ds, m.id, "colour")[0];
      const svg = doorDrawingSvg(m.sketch, colour?.swatch);
      const file = `${hashOf(svg)}.svg`;
      drawings[file] = svg;
      const image = `${DOOR_DRAWING_DIR}/${file}`;
      const name = text.doorVariant(m.label);
      const lineCode = (labelCount.get(codePart(c.label)) ?? 0) > 1 ? `-${codePart(line).slice(0, 1)}` : "";
      return {
        id: `${DOOR_VARIANT_PREFIX}${m.id}`,
        slug: slugPart(short(m.label)) || slugPart(m.id),
        code: unique(`BAR-${codePart(c.label)}${lineCode}-${codePart(short(m.label)) || codePart(m.id)}`),
        name,
        colorName: short(m.label),
        format: {},
        formatLabel: null,
        images: [image],
        imageRoles: ["product"],
        imageAlts: { [image]: text.drawingAlt(name) },
        price: null,
        oldPrice: null,
        secondaryPrice: null,
        isPromo: false,
        availability: "unknown",
        visualizer: { ...emptyVisualizer },
        lead: text.modelLead(m.label, m.hint),
      } satisfies Variant;
    });
    const attributes: Record<string, string> = { [text.attribute.maker]: text.maker, [text.attribute.line]: line, [text.attribute.collection]: c.label, [text.attribute.models]: String(own.length) };
    for (const [param, label] of [["construction", text.attribute.construction], ["width", text.attribute.width], ["rebate", text.attribute.rebate], ["glass", text.attribute.glass]] as const) {
      const values = union(param);
      if (values.length) attributes[label] = values.join(", ");
    }
    entries.push({
      place: { root: "interiorni-vrati", child: [c.label, `${c.label} ${line}`] },
      series: {
        id: `series-${slug}`,
        slug,
        name: text.doorSeries(c.label),
        brand: text.brand(line),
        collection: c.label,
        sectionId: "doors",
        categoryId: "",
        productType: text.doorType,
        description: `<p>${text.doorDescription(line, c.label, own.map((m) => short(m.label)))}</p>`,
        characteristics: {},
        attributes,
        variants,
        priceFrom: null,
        groupingConfident: true,
        imageNote: text.drawingNote,
        variantLabel: text.variantLabel.model,
      },
    });
  }

  const locks = optionsOf(ds, "lockFunction");
  for (const h of optionsOf(ds, "handleModel")) {
    if (h.isNone) continue;
    const line = h.group ?? "";
    const base = initialState(ds, { values: { handleModel: h.id } });
    const colours = availability(ds, base, "handleColour").filter((o) => o.status !== "disabled").map((o) => o.option);
    const variants: Variant[] = [];
    for (const colour of colours) {
      const priced = locks.filter((lock) => handleRow(ds, h.id, colour.id, lock.id));
      for (const lock of priced.length ? priced : locks.slice(0, 1)) {
        const name = `${text.handleSeries(h.label)}, ${colour.label.toLowerCase()}, ${lock.label.toLowerCase()}`;
        variants.push({
          id: [`${HANDLE_VARIANT_PREFIX}${h.id}`, colour.id, lock.id].join(HANDLE_SEP),
          slug: `${slugPart(colour.id)}-${slugPart(lock.id)}`,
          code: unique(`BAR-H-${codePart(h.label)}-${codePart(colour.id)}-${codePart(lock.id)}`),
          name,
          colorName: `${colour.label}, ${lock.label.toLowerCase()}`,
          format: {},
          formatLabel: null,
          images: [],
          price: null,
          oldPrice: null,
          secondaryPrice: null,
          isPromo: false,
          availability: "unknown",
          visualizer: { ...emptyVisualizer },
        });
      }
    }
    if (!variants.length) continue;
    const slug = `drazhka-${slugPart(h.label)}-baranski-${slugPart(line)}`;
    entries.push({
      place: { root: "drazhki-za-interiorni-vrati" },
      series: {
        id: `series-${slug}`,
        slug,
        name: text.handleSeries(h.label),
        brand: text.brand(line),
        collection: h.label,
        sectionId: "doors",
        categoryId: "",
        productType: text.handleType,
        description: `<p>${text.handleDescription(line, h.label, colours.map((o) => o.label.toLowerCase()))}</p>`,
        characteristics: {},
        attributes: { [text.attribute.maker]: text.maker, [text.attribute.line]: line, [text.attribute.handleColours]: colours.map((o) => o.label).join(", ") },
        variants,
        priceFrom: null,
        groupingConfident: true,
        variantLabel: text.variantLabel.handle,
      },
    });
  }
  return { dataset: ds.id, entries, drawings };
}

/** Редът от листата за дръжка: условията му са само моделът, цветът и начинът на заключване */
function handleRow(ds: DoorDataset, model: string, colour: string, lock: string) {
  const values: Record<string, string> = { handleModel: model, handleColour: colour, lockFunction: lock };
  const rows = ds.prices.filter((r) => r.line === "handle" && r.kind === "base" && r.when.every((c) => c.param in values && c.in.includes(values[c.param])));
  return rows.reduce<(typeof rows)[number] | undefined>((top, row) => (!top || row.when.length > top.when.length ? row : top), undefined);
}

/** Стените, за които се търси най-евтината стандартна каса (мм) */
const WALLS = Array.from({ length: 30 }, (_, i) => 60 + i * 10);

/**
 * Цената „от“ на модел, в стотинки с ДДС: еднокрила отваряема врата, ширина 80 см, с фалц, стандартните опции от
 * набора, без дръжка, с най-евтината каса сред стандартните дебелини на стената. null → някой ред е без цена.
 */
export function doorFromCents(ds: DoorDataset, modelId: string): number | null {
  let state = initialState(ds, { values: { model: modelId } });
  if (state.values.model !== modelId) return null;
  for (const [param, value] of [["leafCount", "single"], ["construction", "swing"], ["width", "80"], ["rebate", "rebated"], ["lockFunction", "none"], ["handleModel", "none"]] as const) {
    if (!optionsOf(ds, param).some((o) => o.id === value)) continue;
    // изцяло стъклените врати нямат избор на фалц: единствената им възможност е основната
    const open = param === "rebate" ? availability(ds, state, param).filter((o) => o.status !== "disabled") : [];
    const pickId = open.length === 1 && open[0].option.id !== value ? open[0].option.id : value;
    const next = choose(ds, state, param, pickId);
    if (pickId !== value) {
      if (next.values[param] !== pickId) return null;
      state = next;
      continue;
    }
    // основната конфигурация не е възможна за този модел: няма честна цена „от“
    if (next.values[param] !== value) return null;
    state = next;
  }
  if (!state.values.colour) {
    const colour = availability(ds, state, "colour").find((o) => o.status !== "disabled");
    if (colour) state = choose(ds, state, "colour", colour.option.id);
  }
  let best: number | null = null;
  for (const mm of WALLS) {
    const summary = priceSummary(ds, setWall(ds, state, mm));
    if (summary.mode !== "priced" || summary.perDoorCents === null) continue;
    if (best === null || summary.perDoorCents < best) best = summary.perDoorCents;
  }
  return best;
}

const eur = (cents: number, from = false): Price => ({ amount: cents / 100, currency: "EUR", ...(from ? { from: true } : {}) });

/**
 * Слага цените от набора върху генерираните серии (на място върху копие): вратите получават цената „от“, дръжките
 * цената на реда си. Другите серии не се пипат. Без цени в набора всичко остава „Цена при запитване“.
 */
export function applyDoorPrices(series: Series[], ds: DoorDataset | null): Series[] {
  if (!ds || !ds.prices.length) return series;
  const known = new Set(optionsOf(ds, "model").map((m) => m.id));
  return series.map((s) => {
    if (!isGeneratedDoorSeries(s)) return s;
    const variants = s.variants.map((v) => {
      const model = doorModelOfVariant(v.id);
      const handle = handleOfVariant(v.id);
      let cents: number | null = null;
      if (model && known.has(model)) cents = doorFromCents(ds, model);
      else if (handle) {
        const row = handleRow(ds, ...handle);
        cents = row ? Math.round(Number((row.list * ds.pricing.coefficient * (1 + ds.pricing.vatRate) * 100).toFixed(4))) : null;
      }
      return cents === null ? v : { ...v, price: eur(cents, !!model) };
    });
    const prices = variants.flatMap((v) => (v.price ? [v.price.amount] : []));
    return { ...s, variants, priceFrom: prices.length ? eur(Math.round(Math.min(...prices) * 100), variants.some((v) => v.price?.from)) : null };
  });
}
