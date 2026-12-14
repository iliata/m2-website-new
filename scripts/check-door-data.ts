/**
 * Предпазител преди сборка с истински цени на вратите: npx tsx scripts/check-door-data.ts [--allow-missing]
 *
 * Проверява набора с крайните цени (`.door-data/public.json`, извън git) и каталога, генериран от него:
 *  1. наборът съществува, валиден е, не е демо и е с крайни цени (без надценка и ДДС за прилагане, без кодове);
 *  2. каталогът (`data/door-catalog.json`) е генериран от същия набор, иначе страниците остават без цена;
 *  3. най-много 10% от моделите са без цена „от“ (сборът на основния вариант през ядрото);
 *  4. за всяка дръжка с цена на картата изборът ѝ оставя сбор с цена и редът ѝ е цената от картата.
 * При проблем излиза с код 1 и сборката спира (`scripts/cf-build.mjs`). Нетни цени не се печатат: наборът няма такива.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { doorFromCents } from "@/lib/doors/catalog-products";
import { validateDataset } from "@/lib/doors/dataset";
import { availability, choose, initialState, setWall } from "@/lib/doors/engine";
import { priceSummary } from "@/lib/doors/pricing";
import type { DoorDataset, DoorState } from "@/lib/doors/types";

const ROOT = process.cwd();
const FILE = path.join(ROOT, ".door-data/public.json");
const MAX_UNPRICED = 0.1;
const fail = (message: string): never => {
  console.error(`\n✗ ВРАТИ: ${message}\n`);
  process.exit(1);
};
const eur = (cents: number | null) => (cents === null ? "при запитване" : `${(cents / 100).toFixed(2).replace(".", ",")} €`);

if (!existsSync(FILE)) {
  if (process.argv.includes("--allow-missing")) {
    console.warn("\n⚠ ВРАТИ: .door-data/public.json липсва. Сборката ще е с ДЕМО набора и без цени на вратите.\n");
    process.exit(0);
  }
  fail(".door-data/public.json липсва. Пуснете `npx tsx scripts/door-prices.ts --markup <коефициент>` или подайте --allow-missing за сборка с демо набора.");
}
const raw = readFileSync(FILE, "utf8");
const checked = validateDataset(JSON.parse(raw));
if (!checked.ok) fail(`наборът е невалиден: ${checked.errors.slice(0, 3).join("; ")}`);
const ds: DoorDataset = checked.ok ? checked.dataset : fail("невалиден набор");
if (ds.demo) fail("наборът е демо.");
if (ds.pricing.coefficient !== 1 || ds.pricing.vatRate !== 0) fail("наборът не е с крайни цени: надценката или ДДС още не са приложени.");
if (/"mfrLabel"|"codes"/.test(raw)) fail("в набора има кодове или имена на производителя.");
if (!ds.prices.length) fail("в набора няма нито един ценови ред.");

const catalog = JSON.parse(readFileSync(path.join(ROOT, "data/door-catalog.json"), "utf8")) as { dataset: string };
if (catalog.dataset !== ds.id) fail(`каталогът е генериран от набор „${catalog.dataset}“, а наборът е „${ds.id}“. Пуснете scripts/door-catalog.ts, npm run catalog и npm run redirects.`);

/* ── 3. цената „от“ по колекции ── */
const rows = ds.collections.map((collection) => {
  const models = ds.params.model.filter((model) => model.group === collection.id);
  const priced = models.filter((model) => doorFromCents(ds, model.id) !== null);
  return { name: `${collection.line ?? ""} ${collection.label}`.trim(), models: models.length, priced: priced.length, without: models.filter((m) => !priced.includes(m)).map((m) => m.label) };
});
const total = rows.reduce((n, r) => n + r.models, 0);
const priced = rows.reduce((n, r) => n + r.priced, 0);
console.log("Колекция | модели | с цена „от“ | без цена");
for (const r of rows) console.log(`${r.name} | ${r.models} | ${r.priced} | ${r.without.join(", ") || "—"}`);
console.log(`Общо: ${total} модела, с цена ${priced}, без цена ${total - priced} (${(((total - priced) / total) * 100).toFixed(1)}%)`);
if ((total - priced) / total > MAX_UNPRICED) fail(`${total - priced} от ${total} модела са без цена: над ${MAX_UNPRICED * 100}%.`);

/* ── примерни модели ── */
for (const id of ["sofia-a0", "premium-grand-a1", "premium-lupo-a1", "premium-glass-01", "trend-a1"]) {
  const model = ds.params.model.find((m) => m.id === id);
  if (model) console.log(`  ${model.label} (${id}): от ${eur(doorFromCents(ds, id))} с ДДС`);
}

/* ── 4. дръжките: картата и редът ── */
function baseState(model: string, fn: string): DoorState | null {
  let state = initialState(ds, { values: { model } });
  for (const [param, value] of [["leafCount", "single"], ["construction", "swing"], ["width", "80"], ["rebate", "rebated"], ["lockFunction", fn]] as const) {
    const open = availability(ds, state, param).filter((o) => o.status !== "disabled");
    const pick = open.find((o) => o.option.id === value) ?? (param === "rebate" && open.length === 1 ? open[0] : undefined);
    if (!pick) return null;
    state = choose(ds, state, param, pick.option.id);
  }
  if (!state.values.colour) {
    const colour = availability(ds, state, "colour").find((o) => o.status !== "disabled");
    if (colour) state = choose(ds, state, "colour", colour.option.id);
  }
  for (const mm of [100, 80, 120, 90, 150]) {
    const next = setWall(ds, state, mm);
    const summary = priceSummary(ds, next);
    if (summary.mode === "priced" && summary.perDoorCents !== null) return next;
  }
  return null;
}
let cards = 0;
let cardsPriced = 0;
let linesPriced = 0;
const broken: string[] = [];
for (const collection of ds.collections) {
  const model = ds.params.model.find((m) => m.group === collection.id && doorFromCents(ds, m.id) !== null);
  if (!model) continue;
  for (const fn of ds.params.lockFunction.map((o) => o.id)) {
    const state = baseState(model.id, fn);
    if (!state) continue;
    const before = priceSummary(ds, state);
    if (before.mode !== "priced" || before.perDoorCents === null) continue;
    for (const handle of availability(ds, state, "handleModel")) {
      if (handle.status === "disabled" || handle.option.isNone) continue;
      cards++;
      const summary = priceSummary(ds, choose(ds, state, "handleModel", handle.option.id));
      if (summary.mode !== "priced") continue;
      const own = summary.lines.filter((line) => line.line === "handle");
      const card = own.length && own.every((line) => line.cents !== null) ? own.reduce((sum, line) => sum + line.cents!, 0) : null;
      if (card === null) continue;
      cardsPriced++;
      if (summary.perDoorCents !== null && summary.perDoorCents - before.perDoorCents === card) linesPriced++;
      else broken.push(`${model.id} ${fn} ${handle.option.id}: карта ${eur(card)}, сбор ${eur(summary.perDoorCents)}`);
    }
  }
}
console.log(`Дръжки: ${cards} карти (колекция × заключване × дръжка), с цена ${cardsPriced}, със същата цена в сбора ${linesPriced}, разминавания ${broken.length}`);
if (broken.length) fail(`картата на дръжката и сборът се разминават:\n  ${broken.slice(0, 10).join("\n  ")}`);
if (!cardsPriced) fail("нито една дръжка няма цена.");
console.log("✓ Наборът на вратите е готов за сборка.");
