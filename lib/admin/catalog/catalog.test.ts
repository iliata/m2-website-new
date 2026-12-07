/**
 * Раздел „Каталог“ на панела: чии са полетата, правата на сървъра, чернова и публикуване, промоциите по дати,
 * редакцията на едро, качеството и оцеляването на данните при ново зареждане на каталога. Действията минават през
 * истинския разработчески вход, локалното хранилище (във временна папка) и истинския каталог (само за четене).
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fixtureData, tempStoreFile } from "../test-fixtures";

vi.mock("server-only", () => ({}));
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
}));

const file = tempStoreFile();
process.env.ADMIN_LOCAL_STORE = file;

const { createLocalStore, publishedFileFor } = await import("../store/local");
const actions = await import("./actions");
const { DEV_COOKIE } = await import("../auth/dev");
const { idleCatalog } = await import("./action-state");
const { sourceCatalog } = await import("@/lib/catalog");
const { createSiteSource } = await import("@/lib/catalog/site-source");
const { applySiteData, emptySiteData, promoState } = await import("@/lib/catalog/site-fields");
const { cardImages, leadVariant } = await import("@/lib/catalog/images");
const { checkPromotion } = await import("./promo-rules");
const { SOURCE_OWNED, sanitizeFields, sourceOwnedKeys } = await import("./fields");
const { PROBLEM_KINDS, bulkPatch, bulkPlan, filterRows, problemCounts, readListParams } = await import("./rows");
const { loadCatalog } = await import("./view");
const { can } = await import("../permissions");
import type { Series, Variant } from "@/lib/catalog/types";

const store = createLocalStore(file);
const snapshot = publishedFileFor(file);
/** публичният източник с управляем часовник: чете същия публикуван образ, който пише хранилището */
let clock = new Date("2026-12-07T10:00:00Z");
const site = createSiteSource(sourceCatalog, () => snapshot, () => clock);

const as = (id: string | null) => (id ? jar.set(DEV_COOKIE, id) : jar.delete(DEV_COOKIE));
const form = (o: Record<string, string | number | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) for (const x of Array.isArray(v) ? v : [v]) f.append(k, String(x));
  return f;
};
const sha = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex");
const owner = { kind: "staff" as const, id: "u-owner" };
/** половината от базовата цена, с две цифри след запетаята */
const half = () => (Math.round(variant.price!.amount * 50) / 100).toFixed(2);

let all: Series[];
/** серия с под, цена и поне две снимки на един вариант */
let floor: Series;
let variant: Variant;
let catalogHash: string;

beforeAll(async () => {
  all = await sourceCatalog.listSeries();
  floor = all.find((s) => s.sectionId === "floors" && s.variants.some((v) => v.price && !v.isPromo && v.images.length >= 2))!;
  variant = floor.variants.find((v) => v.price && !v.isPromo && v.images.length >= 2)!;
  catalogHash = sha("data/catalog.json");
});

beforeEach(async () => {
  await store.replace(fixtureData());
  jar.clear();
  clock = new Date("2026-12-07T10:00:00Z");
});

const record = () => store.catalog.recordFor(floor.id, floor.variants.map((v) => v.code));
const version = async () => (await record())?.version ?? 0;
const saveBasics = async (over: Record<string, string> = {}) =>
  actions.saveSeriesTab(idleCatalog, form({ seriya: floor.slug, versia: await version(), razdel: "osnovno", visible: "1", productType: "Тестов етикет", summary: "Тестово описание.", categoryId: "", ...over }));
const publish = async () => actions.publishSeries(idleCatalog, form({ seriya: floor.slug, versia: await version() }));

describe("чии са полетата", () => {
  it("списъкът с полета от източника покрива код, име, размер, цена, единица и снимки", () => {
    for (const k of ["code", "name", "price", "unit", "images", "formatLabel", "slug", "id"]) expect(SOURCE_OWNED).toContain(k);
    expect(sourceOwnedKeys(["summary", "price", "variants.x.code", "role.123.0"])).toEqual(["price", "variants.x.code"]);
  });

  it("почистването пуска само полетата на сайта", () => {
    const { fields } = sanitizeFields({ summary: "Описание", name: "Друго име", price: 1, variants: { [variant.code]: { tone: "dark", price: { amount: 1 }, code: "x" }, "няма-такъв": { tone: "dark" } } }, floor, []);
    expect(fields).toEqual({ summary: "Описание", variants: { [variant.code]: { tone: "dark" } } });
  });

  it("формата на редактора с поле от източника е отказана и остава в журнала", async () => {
    as("u-editor");
    const res = await saveBasics({ price: "1", name: "Ново име" });
    expect(res.status).toBe("error");
    expect(await record()).toBeNull();
    const { rows } = await store.audit.list({ entity: "source_field" });
    expect(rows[0]).toMatchObject({ action: "deny", actorId: "u-editor" });
  });

  it("пряка заявка за публикуване с цена и редакция на едро по поле от източника също са отказани", async () => {
    as("u-owner");
    await saveBasics();
    const res = await actions.publishSeries(idleCatalog, form({ seriya: floor.slug, versia: await version(), price: "1" }));
    expect(res.status).toBe("error");
    expect((await record())?.draft).not.toBeNull();
    for (const pole of ["price", "name", "code", "images"]) {
      const bulk = await actions.bulkApply(idleCatalog, form({ obhvat: "picked", red: floor.id, pole, stoynost: "1" }));
      expect(bulk.status).toBe("error");
    }
    expect(bulkPatch("price", ["1"], [])).toHaveProperty("error");
    expect((await store.catalog.published()).series).toEqual({});
  });

  it("нищо от горното и никое записване не пипа файла на каталога", async () => {
    as("u-owner");
    await saveBasics();
    await publish();
    await store.catalog.addPromotion({ code: variant.code, price: 1, startsOn: "2026-12-01", endsOn: "2026-12-31", variantName: variant.name, baseAmount: variant.price!.amount, currency: "EUR", unit: null }, owner);
    expect(sha("data/catalog.json")).toBe(catalogHash);
    const source = (await sourceCatalog.getSeries(floor.slug))!;
    expect(source.variants.find((v) => v.code === variant.code)!.price).toEqual(variant.price);
  });
});

describe("чернова и публикуване", () => {
  it("черновата не стига до сайта; публикуваното стига до картата и страницата", async () => {
    as("u-editor");
    expect((await saveBasics()).status).toBe("ok");
    const second = variant.images[1];
    const images = await actions.saveSeriesTab(idleCatalog, form({ seriya: floor.slug, versia: await version(), razdel: "snimki", vcode: variant.code, [`primary.${variant.code}`]: 1 }));
    expect(images.status).toBe("ok");
    expect((await store.catalog.published()).series).toEqual({});
    expect((await site.getSeries(floor.slug))!.productType).toBe(floor.productType);

    expect((await publish()).status).toBe("ok");
    const shown = (await site.getSeries(floor.slug))!;
    expect(shown.productType).toBe("Тестов етикет");
    expect(shown.variants.every((v) => v.lead === "Тестово описание.")).toBe(true);
    const lead = leadVariant(shown.variants)!;
    expect(lead.code).toBe(variant.code);
    expect(cardImages(lead).primary).toBe(second);
    // полетата от източника са същите
    expect(shown.name).toBe(floor.name);
    expect(shown.variants.map((v) => [v.code, v.price?.amount])).toEqual(floor.variants.map((v) => [v.code, v.price?.amount]));
  });

  it("скритата серия изчезва от сайта след публикуване и се връща", async () => {
    as("u-editor");
    await saveBasics({ visible: "" });
    expect(await site.getSeries(floor.slug)).not.toBeNull();
    await publish();
    expect(await site.getSeries(floor.slug)).toBeNull();
    expect((await site.listSeries({ sectionId: "floors" })).some((s) => s.id === floor.id)).toBe(false);
    await saveBasics();
    await publish();
    expect(await site.getSeries(floor.slug)).not.toBeNull();
  });

  it("стара версия не презаписва чужда промяна", async () => {
    as("u-editor");
    await saveBasics();
    const stale = await actions.saveSeriesTab(idleCatalog, form({ seriya: floor.slug, versia: 0, razdel: "seo", seoTitle: "Друго", seoDescription: "" }));
    expect(stale.conflict).toBeTruthy();
  });

  it("всяка промяна е в журнала с преди и след", async () => {
    as("u-editor");
    await saveBasics();
    await publish();
    const { rows } = await store.audit.list({ entity: "series_site" });
    const published = rows.find((r) => r.meta && (r.meta as { op?: string }).op === "publish") ?? rows[0];
    expect(published.actorId).toBe("u-editor");
    expect(JSON.stringify(published.after)).toContain("Тестов етикет");
    expect(rows.length).toBeGreaterThanOrEqual(2);
  });
});

describe("ново зареждане на каталога", () => {
  it("повторното зареждане не трие нищо; записът се намира по код и при ново id на серията", async () => {
    as("u-editor");
    await saveBasics();
    await publish();
    const data = await store.catalog.published();
    const today = "2026-12-07";
    // същият каталог, зареден наново
    const again = applySiteData(await sourceCatalog.listSeries(), [], data, today).find((s) => s.id === floor.id)!;
    expect(again.productType).toBe("Тестов етикет");
    // синхронът е прегрупирал серията: ново id и адрес, същите кодове
    const regrouped = { ...floor, id: "series-new-id", slug: "nov-adres" };
    const moved = applySiteData([regrouped], [], data, today)[0];
    expect(moved.productType).toBe("Тестов етикет");
    expect(await store.catalog.recordFor("series-new-id", [variant.code])).not.toBeNull();
    // без нито един познат код записът не се лепи за чужда серия
    const other = { ...floor, id: "x", variants: floor.variants.map((v) => ({ ...v, code: `друг-${v.code}` })) };
    expect(applySiteData([other], [], data, today)[0].productType).toBe(floor.productType);
  });
});

describe("промоции", () => {
  const promo = (startsOn: string, endsOn: string, price = Math.round(variant.price!.amount * 80) / 100) => ({ code: variant.code, price, startsOn, endsOn, variantName: variant.name, baseAmount: variant.price!.amount, currency: "EUR", unit: variant.price!.unit ?? null });
  const shownPrice = async () => (await site.getSeries(floor.slug))!.variants.find((v) => v.code === variant.code)!;

  it("цената се сменя в първия ден и се връща след последния (по софийско време)", async () => {
    await store.catalog.addPromotion(promo("2026-12-10", "2026-12-12"), owner);
    const base = variant.price!.amount;
    const at = async (iso: string) => {
      clock = new Date(iso);
      return shownPrice();
    };
    // 9 декември 23:59 в София = 21:59 UTC
    expect((await at("2026-12-09T21:59:00Z")).price!.amount).toBe(base);
    // 10 декември 00:00 в София
    const on = await at("2026-12-09T22:00:00Z");
    expect(on.price!.amount).toBe(promo("", "").price);
    expect(on.oldPrice!.amount).toBe(base);
    expect(on.isPromo).toBe(true);
    // последният ден важи до края му: 12 декември 23:59 в София
    expect((await at("2026-12-12T21:59:00Z")).isPromo).toBe(true);
    // 13 декември 00:00 в София
    const off = await at("2026-12-12T22:00:00Z");
    expect(off.price!.amount).toBe(base);
    expect(off.oldPrice ?? null).toEqual(variant.oldPrice ?? null);
    expect(off.isPromo).toBeFalsy();
  });

  it("състоянието следва датите; спряната приключва веднага", async () => {
    expect(promoState({ startsOn: "2026-12-10", endsOn: "2026-12-12" }, "2026-12-09")).toBe("upcoming");
    expect(promoState({ startsOn: "2026-12-10", endsOn: "2026-12-12" }, "2026-12-12")).toBe("active");
    expect(promoState({ startsOn: "2026-12-10", endsOn: "2026-12-12" }, "2026-12-13")).toBe("finished");
    const res = await store.catalog.addPromotion(promo("2026-12-01", "2026-12-31"), owner);
    expect((await shownPrice()).isPromo).toBe(true);
    if (res.ok) await store.catalog.stopPromotion(res.promotion.id, owner);
    expect((await shownPrice()).isPromo).toBeFalsy();
  });

  it("проверките: цена под базовата, край след начало, без застъпване, точен код", async () => {
    const today = "2026-12-07";
    const base = variant.price!.amount;
    const check = (o: Partial<{ code: string; price: string; startsOn: string; endsOn: string }>, existing: Parameters<typeof checkPromotion>[2] = []) =>
      checkPromotion({ code: variant.code, price: half(), startsOn: "2026-12-10", endsOn: "2026-12-12", ...o }, all, existing, today);
    expect(check({}).ok).toBe(true);
    expect(check({ price: String(base) })).toMatchObject({ ok: false, errors: { price: expect.any(String) } });
    expect(check({ price: "0" })).toMatchObject({ ok: false });
    expect(check({ endsOn: "2026-12-09" })).toMatchObject({ ok: false, errors: { endsOn: expect.any(String) } });
    expect(check({ startsOn: "2026-11-01", endsOn: "2026-11-30" })).toMatchObject({ ok: false });
    expect(check({ code: `0${variant.code}` })).toMatchObject({ ok: false, errors: { code: expect.any(String) } });
    expect(check({ startsOn: "2026-12-12", endsOn: "2026-12-20" }, [{ id: "p", code: variant.code, price: 1, startsOn: "2026-12-10", endsOn: "2026-12-12" }])).toMatchObject({ ok: false, errors: { startsOn: expect.any(String) } });
    expect(check({ startsOn: "2026-12-13", endsOn: "2026-12-20" }, [{ id: "p", code: variant.code, price: 1, startsOn: "2026-12-10", endsOn: "2026-12-12" }]).ok).toBe(true);
    // хранилището отказва застъпване и при пряко записване
    await store.catalog.addPromotion(promo("2026-12-10", "2026-12-12"), owner);
    expect(await store.catalog.addPromotion(promo("2026-12-11", "2026-12-15"), owner)).toMatchObject({ ok: false, reason: "overlap" });
  });

  it("цените в старите запитвания не се променят от промоция", async () => {
    const before = JSON.stringify((await store.inquiries.getByNumber("Z-2026-000001")) ?? null);
    const items = JSON.stringify(JSON.parse(readFileSync(file, "utf8")).itemPrices ?? []);
    await store.catalog.addPromotion(promo("2026-12-01", "2026-12-31"), owner);
    expect(JSON.stringify((await store.inquiries.getByNumber("Z-2026-000001")) ?? null)).toBe(before);
    expect(JSON.stringify(JSON.parse(readFileSync(file, "utf8")).itemPrices ?? [])).toBe(items);
  });
});

describe("правата на сървъра (§7)", () => {
  const promoForm = () => form({ kod: variant.code, promo: half(), ot: "2026-12-10", do: "2026-12-12", potvardi: "1" });

  it("редакторът не може да създаде или спре промоция дори с пряка заявка", async () => {
    as("u-editor");
    const res = await actions.createPromotion(idleCatalog, promoForm());
    expect(res.status).toBe("error");
    expect(await store.catalog.promotions()).toEqual([]);
    const { rows } = await store.audit.list({ entity: "permission" });
    expect(rows[0]).toMatchObject({ action: "deny", actorId: "u-editor", entityId: "promotions.manage" });

    as("u-owner");
    clock = new Date("2026-12-07T10:00:00Z");
    const made = await actions.createPromotion(idleCatalog, form({ kod: variant.code, promo: half(), ot: "2099-01-10", do: "2099-01-12", potvardi: "1" }));
    expect(made.status).toBe("ok");
    const [p] = await store.catalog.promotions();
    as("u-editor");
    expect((await actions.stopPromotion(idleCatalog, form({ promotsia: p.id }))).status).toBe("error");
    expect((await store.catalog.promotions())[0].stoppedAt ?? null).toBeNull();
  });

  it("собственикът първо вижда преглед, после потвърждава", async () => {
    as("u-owner");
    const f = form({ kod: variant.code, promo: half(), ot: "2099-01-10", do: "2099-01-12" });
    expect((await actions.createPromotion(idleCatalog, f)).status).toBe("preview");
    expect(await store.catalog.promotions()).toEqual([]);
  });

  it("продажбите само четат: без чернови, публикуване, редакция на едро и спиране на пробване", async () => {
    as("u-sales");
    expect((await saveBasics()).status).toBe("error");
    expect((await publish()).status).toBe("error");
    expect((await actions.bulkApply(idleCatalog, form({ obhvat: "picked", red: floor.id, pole: "visible", stoynost: "hide" }))).status).toBe("error");
    expect((await actions.stopTrying(idleCatalog, form({ kod: variant.code }))).status).toBe("error");
    expect((await actions.createPromotion(idleCatalog, promoForm())).status).toBe("error");
    expect(await record()).toBeNull();
    expect(can("sales", "catalog.read")).toBe(true);
  });

  it("ограничение на марка слага и маха само собственикът; то надделява над отделния вариант", async () => {
    const roca = all.find((s) => s.brand === "Roca")!;
    as("u-editor");
    expect((await actions.restrictBrand(idleCatalog, form({ marka: "Roca", prichina: "тест" }))).status).toBe("error");
    as("u-owner");
    expect((await actions.restrictBrand(idleCatalog, form({ marka: "Roca", prichina: "тест" }))).status).toBe("ok");
    const shown = (await site.getSeries(roca.slug))!;
    expect(shown.variants.every((v) => v.tryStopped)).toBe(true);
    as("u-editor");
    // редакторът може да спира и връща отделен вариант, но не и да махне ограничението на марката
    expect((await actions.resumeTrying(idleCatalog, form({ kod: roca.variants[0].code }))).status).toBe("ok");
    expect((await actions.liftBrand(idleCatalog, form({ marka: "Roca" }))).status).toBe("error");
    expect((await site.getSeries(roca.slug))!.variants.every((v) => v.tryStopped)).toBe(true);
    as("u-owner");
    expect((await actions.liftBrand(idleCatalog, form({ marka: "Roca" }))).status).toBe("ok");
    expect((await site.getSeries(roca.slug))!.variants.some((v) => v.tryStopped)).toBe(false);
  });

  it("„Спри пробването“ действа веднага", async () => {
    as("u-editor");
    expect((await actions.stopTrying(idleCatalog, form({ kod: variant.code, prichina: "надпис на снимката" }))).status).toBe("ok");
    expect((await site.getVariant(variant.id))!.variant.tryStopped).toBe(true);
    expect((await actions.resumeTrying(idleCatalog, form({ kod: variant.code }))).status).toBe("ok");
    expect((await site.getVariant(variant.id))!.variant.tryStopped).toBeFalsy();
  });
});

describe("редакция на едро", () => {
  it("прегледът брои само сериите с истинска промяна и показва преди и след", async () => {
    const view = await loadCatalog(store);
    const rows = view.rows.filter((r) => r.series.sectionId === "floors").slice(0, 5);
    const made = bulkPatch("productType", ["Нов етикет"], view.categories);
    if ("error" in made) throw new Error(made.error);
    const plan = bulkPlan(rows, made.patch, view.categories);
    expect(plan.changes).toHaveLength(5);
    expect(plan.diffs[0].diff[0]).toMatchObject({ after: "Нов етикет" });
    const show = bulkPatch("visible", ["show"], view.categories);
    if ("error" in show) throw new Error(show.error);
    expect(bulkPlan(rows, show.patch, view.categories)).toMatchObject({ changes: [], unchanged: 5 });
  });

  it("избраните серии се сменят и публикуват; останалите не", async () => {
    as("u-editor");
    const picked = all.filter((s) => s.sectionId === "floors").slice(0, 3);
    await expect(actions.bulkApply(idleCatalog, form({ obhvat: "picked", red: picked.map((s) => s.id), pole: "visible", stoynost: "hide" }))).rejects.toThrow(/gotovo=3/);
    const visible = await site.listSeries({ sectionId: "floors" });
    for (const s of picked) expect(visible.some((x) => x.id === s.id)).toBe(false);
    expect(visible.length).toBe(all.filter((s) => s.sectionId === "floors").length - 3);
    const { rows } = await store.audit.list({ entity: "series_site" });
    expect(rows.filter((r) => r.actorId === "u-editor").length).toBeGreaterThanOrEqual(3);
  });

  it("„всички от филтъра“ важи точно за филтрираните; запазва другите полета и черновата", async () => {
    as("u-editor");
    await saveBasics();
    await publish();
    await saveBasics({ summary: "Чернова на описанието." });
    const view = await loadCatalog(store);
    const expected = filterRows(view.rows, readListParams({ q: variant.code }));
    expect(expected.map((r) => r.series.id)).toEqual([floor.id]);
    await expect(actions.bulkApply(idleCatalog, form({ q: variant.code, obhvat: "all", pole: "moisture", stoynost: "bathroom" }))).rejects.toThrow(/gotovo=1/);
    const rec = (await record())!;
    expect(rec.published).toMatchObject({ productType: "Тестов етикет", summary: "Тестово описание.", filters: { moisture: "bathroom" } });
    expect(rec.draft).toMatchObject({ summary: "Чернова на описанието.", filters: { moisture: "bathroom" } });
    expect(Object.keys((await store.catalog.published()).series)).toHaveLength(1);
  });
});

describe("качество на данните", () => {
  it("числото за всеки пропуск е равно на дължината на списъка, който отваря", async () => {
    const { rows } = await loadCatalog(store);
    const counts = problemCounts(rows);
    for (const kind of PROBLEM_KINDS) expect(filterRows(rows, readListParams({ problem: kind }))).toHaveLength(counts[kind]);
    expect(counts.price).toBeGreaterThan(0);
  });

  it("попълненото описание маха серията от списъка без описание", async () => {
    const before = await loadCatalog(store);
    const missing = before.rows.find((r) => r.problems.includes("summary"));
    if (!missing) return;
    await store.catalog.saveDraft(missing.series.id, missing.series.variants.map((v) => v.code), 0, { summary: "Описание." }, owner);
    await store.catalog.publish(missing.series.id, missing.series.variants.map((v) => v.code), 1, owner);
    const after = await loadCatalog(store);
    expect(problemCounts(after.rows).summary).toBe(problemCounts(before.rows).summary - 1);
  });

  it("търсенето по код е точно и пази водещите нули", async () => {
    const { rows } = await loadCatalog(store);
    expect(filterRows(rows, readListParams({ q: variant.code })).map((r) => r.series.id)).toEqual([floor.id]);
    expect(filterRows(rows, readListParams({ q: `0${variant.code}` }))).toHaveLength(0);
    const zero = { ...floor, id: "z", variants: [{ ...variant, code: "00123" }] };
    expect(emptySiteData().series).toEqual({});
    const { buildRow } = await import("./rows");
    const zrows = [buildRow(zero, null, [], () => [])];
    expect(filterRows(zrows, readListParams({ q: "00123" }))).toHaveLength(1);
    expect(filterRows(zrows, readListParams({ q: "123" }))).toHaveLength(0);
  });
});
