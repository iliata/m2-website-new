/**
 * Примерни данни за локалния режим на панела: `npm run admin:seed`.
 *
 * Запитвания тук няма: те идват само от формите на сайта (lib/inquiries) и скриптът не ги пипа.
 *
 * Всичко е измислено и личи: имената са примерни, телефоните са +359 000 000 …, имейлите са в домейна primer.test
 * (запазен, не съществува). Кодовете, имената, размерите и цените на продуктите са истински, от сегашния каталог
 * (през lib/catalog, правило 9).
 * Няма данни на истински клиенти. Записва в `.admin-local/store.json` (или в ADMIN_LOCAL_STORE), който не е в git.
 */
import { sourceCatalog as catalog } from "../lib/catalog";
import type { Series } from "../lib/catalog/types";
import { sofiaDay } from "../lib/admin/dates";
import { createLocalStore, emptyData, type LocalData } from "../lib/admin/store/local";
import type { AdminStore } from "../lib/admin/store/types";
import fs from "node:fs";
import type { StaffUser } from "../lib/admin/types";
import { defaultFacts, defaultFaq, defaultHome, defaultLocation, defaultPage, defaultPosts } from "../lib/content/defaults";
import { LOCATION_IDS, PAGE_IDS, keys, type PageDoc } from "../lib/content/types";
import { kindOfKey } from "../lib/admin/content/rights";
import type { ExtraPublish } from "../lib/admin/content/types";

export const seedStaff: StaffUser[] = [
  { id: "u-owner", name: "Елена Примерна", email: "sobstvenik@primer.test", role: "owner", active: true },
  { id: "u-sales", name: "Мария Пробна", email: "prodazhbi@primer.test", role: "sales", active: true },
  { id: "u-editor", name: "Петър Тестов", email: "redaktor@primer.test", role: "editor", active: true },
];

function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Примерни данни за каталога: два публикувани записа, една чернова, една скрита серия, три промоции (активна,
 * предстояща, приключила), едно спряно пробване и ограничението на Roca. Текстовете са означени като демо;
 * кодовете, имената и цените са от каталога. Минава през същите методи като панела, затова се записва и одитът.
 */
export async function seedCatalog(store: AdminStore, today: string) {
  const owner = { kind: "staff" as const, id: "u-owner" };
  const editor = { kind: "staff" as const, id: "u-editor" };
  const floors = await catalog.listSeries({ sectionId: "floors" });
  const priced = floors.filter((s) => s.variants.some((v) => v.price && v.images.length >= 2));
  const [a, b, c] = priced;
  const codes = (s: Series) => s.variants.map((v) => v.code);
  const out: string[] = [];
  if (a) {
    const v = a.variants.find((x) => x.price && x.images.length >= 2)!;
    await store.catalog.saveDraft(a.id, codes(a), 0, { summary: "Демо текст от панела: кратко описание на серията с човешки думи.", variants: { [v.code]: { primaryImage: v.images[1] } } }, editor);
    await store.catalog.publish(a.id, codes(a), 1, editor);
    out.push(`публикувано описание и главна снимка: ${a.name}`);
  }
  if (b) {
    await store.catalog.saveDraft(b.id, codes(b), 0, { productType: "Демо етикет", seoTitle: "Демо заглавие за търсачките" }, editor);
    out.push(`чернова: ${b.name}`);
  }
  const bath = await catalog.listSeries({ sectionId: "bath" });
  const hidden = bath.at(-1);
  if (hidden) {
    await store.catalog.saveDraft(hidden.id, codes(hidden), 0, { visible: false }, owner);
    await store.catalog.publish(hidden.id, codes(hidden), 1, owner);
    out.push(`скрита серия: ${hidden.name}`);
  }
  const promoOf = (s: Series | undefined, from: number, to: number) => {
    const v = s?.variants.find((x) => x.price && !x.isPromo);
    if (!v?.price) return null;
    return { code: v.code, price: Math.round(v.price.amount * 90) / 100, startsOn: addDays(today, from), endsOn: addDays(today, to), variantName: v.name, baseAmount: v.price.amount, currency: v.price.currency, unit: v.price.unit ?? null };
  };
  for (const p of [promoOf(a, -2, 5), promoOf(b, 3, 12), promoOf(c, -20, -6)]) if (p) await store.catalog.addPromotion(p, owner);
  out.push("промоции: активна, предстояща и приключила (10% под базовата цена, демо)");

  const tryable = Object.keys(JSON.parse(fs.readFileSync("data/visualizer/floors.json", "utf8")) as Record<string, unknown>);
  const stopId = tryable.at(-1);
  const stopped = stopId ? floors.flatMap((s) => s.variants).find((v) => v.id === stopId) : undefined;
  if (stopped) {
    await store.catalog.stopTry(stopped.code, "Демо: снимката е с надпис", editor);
    out.push(`спряно пробване: ${stopped.name}`);
  }
  await store.catalog.restrictBrand("Roca", "Чакаме снимките от собственика (DECISIONS.md)", owner);
  out.push("ограничена марка за пробване: Roca");
  return out;
}

/**
 * Съдържанието: внася всичко, което сайтът показва сега (началната страница, страниците, въпросите, 34-те статии,
 * обектите с работното време, фирмените факти празни и непотвърдени), като публикувано от панела. Сайтът остава
 * същият (проверено със scripts/snapshot-public.mjs). Отгоре: една чернова на „Услуги“ и едно предложение за
 * пренасочване от редактора, означени като демо; черновите не се виждат на сайта.
 */
export async function seedContent(store: AdminStore) {
  const system = { kind: "system" as const, id: "admin-seed" };
  const editor = { kind: "staff" as const, id: "u-editor" };
  const docs: [string, unknown][] = [
    [keys.home, defaultHome()],
    ...PAGE_IDS.map((id): [string, unknown] => [keys.page(id), defaultPage(id)]),
    [keys.faq, defaultFaq()],
    ...defaultPosts().map((p): [string, unknown] => [keys.post(p.id), p]),
    ...LOCATION_IDS.map((id): [string, unknown] => [keys.location(id), defaultLocation(id)]),
    [keys.facts, defaultFacts()],
  ];
  const items: ExtraPublish[] = docs.map(([key, doc]) => ({ key, kind: kindOfKey(key)!, doc }));
  const added = await store.content.importPublished(items, system);
  const uslugi = defaultPage("uslugi") as PageDoc;
  await store.content.saveDraft(keys.page("uslugi"), "page", 1, { ...uslugi, lead: "Демо чернова от панела: не се вижда на сайта." }, editor);
  await store.content.saveDraft(keys.redirect("/bg/demo-star-adres.htm"), "redirect", 0, { from: "/bg/demo-star-adres.htm", to: "/uslugi", decision: "Демо предложение от редактора." }, editor);
  return [`внесени ${added} записа (статии: ${defaultPosts().length})`, "чернова: Услуги (демо)", "предложение за пренасочване (демо)"];
}

async function main() {
  const now = new Date();
  const today = sofiaDay(now);
  const data: LocalData = { ...emptyData(), staff: seedStaff };
  data.audit.push({ id: "seed", at: now.toISOString(), actorKind: "system", actorId: "admin-seed", action: "insert", entity: "seed", entityId: null, before: null, after: { staff: data.staff.length }, meta: null });

  const store = createLocalStore();
  await store.replace(data);
  const catalogLines = await seedCatalog(store, today);
  const contentLines = await seedContent(store);
  console.log(`Записани примерни данни в ${store.file}`);
  for (const line of catalogLines) console.log(`  каталог: ${line}`);
  for (const line of contentLines) console.log(`  съдържание: ${line}`);
  console.log(`  служители: ${data.staff.map((s) => `${s.name} (${s.role})`).join(", ")}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
