/**
 * Примерни данни за локалния режим на панела: `npm run admin:seed`.
 *
 * Всичко е измислено и личи: имената са примерни, телефоните са +359 000 000 …, имейлите са в домейна primer.test
 * (запазен, не съществува). Кодовете, имената, размерите и цените на продуктите са истински, от сегашния каталог
 * (през lib/catalog, правило 9). Снимките на стаите са примерните стаи от сайта (public/img/staya).
 * Няма данни на истински клиенти. Записва в `.admin-local/store.json` (или в ADMIN_LOCAL_STORE), който не е в git.
 */
import { sourceCatalog as catalog } from "../lib/catalog";
import { CategoryTree, seriesHref } from "../lib/catalog/routes";
import type { Series, Variant } from "../lib/catalog/types";
import { sofiaDay } from "../lib/admin/dates";
import { createLocalStore, emptyData, type LocalData } from "../lib/admin/store/local";
import type { AdminStore } from "../lib/admin/store/types";
import fs from "node:fs";
import type {
  Inquiry,
  InquiryEvent,
  InquiryItem,
  InquiryStatus,
  InquiryType,
  ResultKind,
  StaffUser,
} from "../lib/admin/types";
import type { Surface } from "../lib/visualizer/studio-types";
import { defaultFacts, defaultFaq, defaultHome, defaultLocation, defaultPage, defaultPosts } from "../lib/content/defaults";
import { LOCATION_IDS, PAGE_IDS, keys, type PageDoc } from "../lib/content/types";
import { kindOfKey } from "../lib/admin/content/rights";
import type { ExtraPublish } from "../lib/admin/content/types";

/* ── повторяемо „случайно“ ── */
let seed = 20261207;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pickOne = <T,>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];

export const seedStaff: StaffUser[] = [
  { id: "u-owner", name: "Елена Примерна", email: "sobstvenik@primer.test", role: "owner", active: true },
  { id: "u-sales", name: "Мария Пробна", email: "prodazhbi@primer.test", role: "sales", active: true },
  { id: "u-editor", name: "Петър Тестов", email: "redaktor@primer.test", role: "editor", active: true },
];

const clients = [
  "Иван Пробов", "Десислава Примерна", "Георги Тестов-Клиент", "Николина Измислена", "Стефан Образцов", "Ралица Демонова",
  "Борис Примеров", "Цветелина Пробна", "Калоян Тестови", "Веселина Измислена", "Огнян Образцов", "Мила Примерова",
  "Христо Демов", "Александра Пробна", "Тодор Тестов", "Яна Примерна", "Кирил Измислен", "Силвия Образцова",
];

const rooms = ["hol", "kuhnya", "banya", "koridor", "kabinet", "spalnya"].map((r) => `/img/staya/${r}-shiroka.webp`);

const messages = [
  "Здравейте, интересува ме цената за около 45 м² и дали може да се монтира върху подово отопление.",
  "Искам да видя мострата на живо. Кога е удобно да мина през шоурума?",
  "Може ли оферта с монтаж? Апартаментът е в София.",
  "Има ли наличност или е по поръчка? Колко време е доставката?",
  "Подреждам цялата баня и искам да говоря с консултант.",
  "",
];

type Plan = { type: InquiryType; status: InquiryStatus; hoursAgo: number; late?: boolean; due?: number; result?: ResultKind; reason?: string; reopened?: boolean; expired?: boolean; noPhoto?: boolean; assignee?: "u-owner" | "u-sales" };

// 36 запитвания: всички видове и статуси, включително червени, задачи за днес, просрочени и отворено отново
const plans: Plan[] = [
  // нови без отговорник (3 чакат повече от един работен ден)
  { type: "room", status: "new", hoursAgo: 2 },
  { type: "product", status: "new", hoursAgo: 5 },
  { type: "callback", status: "new", hoursAgo: 7 },
  { type: "contact", status: "new", hoursAgo: 20 },
  { type: "product", status: "new", hoursAgo: 26 },
  { type: "room", status: "new", hoursAgo: 80, late: true },
  { type: "callback", status: "new", hoursAgo: 100, late: true },
  { type: "product", status: "new", hoursAgo: 150, late: true },
  { type: "contact", status: "new", hoursAgo: 3 },
  // в работа
  { type: "room", status: "in_progress", hoursAgo: 30, assignee: "u-sales" },
  { type: "product", status: "in_progress", hoursAgo: 50, assignee: "u-sales", due: 2 },
  { type: "callback", status: "in_progress", hoursAgo: 28, assignee: "u-owner" },
  { type: "contact", status: "in_progress", hoursAgo: 70, assignee: "u-sales" },
  { type: "room", status: "in_progress", hoursAgo: 120, assignee: "u-owner", due: 0 },
  { type: "product", status: "in_progress", hoursAgo: 200, assignee: "u-sales", due: -1 },
  { type: "room", status: "in_progress", hoursAgo: 300, assignee: "u-sales", reopened: true },
  // чака обратна връзка (днес, просрочени, по-късно)
  { type: "room", status: "waiting", hoursAgo: 72, assignee: "u-sales", due: 0 },
  { type: "product", status: "waiting", hoursAgo: 96, assignee: "u-sales", due: 0 },
  { type: "callback", status: "waiting", hoursAgo: 140, assignee: "u-owner", due: -2 },
  { type: "room", status: "waiting", hoursAgo: 160, assignee: "u-sales", due: -1 },
  { type: "contact", status: "waiting", hoursAgo: 60, assignee: "u-sales", due: 3 },
  { type: "product", status: "waiting", hoursAgo: 90, assignee: "u-owner", due: 7 },
  { type: "room", status: "waiting", hoursAgo: 48, assignee: "u-owner", due: 1, noPhoto: true },
  // приключени
  { type: "room", status: "closed", hoursAgo: 400, assignee: "u-sales", result: "sale", expired: true },
  { type: "product", status: "closed", hoursAgo: 350, assignee: "u-sales", result: "visit" },
  { type: "callback", status: "closed", hoursAgo: 260, assignee: "u-owner", result: "other" },
  { type: "contact", status: "closed", hoursAgo: 500, assignee: "u-sales", result: "visit" },
  { type: "room", status: "closed", hoursAgo: 900, assignee: "u-owner", result: "sale" },
  { type: "product", status: "closed", hoursAgo: 1200, assignee: "u-sales", result: "sale" },
  // отпаднали
  { type: "product", status: "dropped", hoursAgo: 330, assignee: "u-sales", reason: "Купи от друг магазин." },
  { type: "callback", status: "dropped", hoursAgo: 220, assignee: "u-owner", reason: "Грешен номер, не отговаря." },
  { type: "contact", status: "dropped", hoursAgo: 600, assignee: "u-sales", reason: "Търсеше услуга, която не предлагаме." },
  { type: "room", status: "dropped", hoursAgo: 1500, assignee: "u-sales", reason: "Отложи ремонта за догодина." },
  // още нови и в работа за по-дълъг списък
  { type: "product", status: "in_progress", hoursAgo: 40, assignee: "u-owner", due: 4 },
  { type: "contact", status: "new", hoursAgo: 1 },
  { type: "room", status: "new", hoursAgo: 0.5 },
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
  const tree = new CategoryTree(await catalog.categories());
  // с цена, код и размер: така в стаята влизат подове, панели и врати, а не лайсни и аксесоари
  // с цена и код, без лайсни и аксесоари; подовете и стените и с размер
  const accessory = /лайсна|профил|перваз|подложка|праг|лепило/i;
  const withPrice = (ss: Series[], needSize: boolean) =>
    ss.flatMap((s) => s.variants.filter((v) => v.price && v.code && (!needSize || v.formatLabel) && !accessory.test(v.name)).map((v) => ({ s, v })));
  const pool: Record<Surface, { s: Series; v: Variant }[]> = {
    floor: withPrice(await catalog.listSeries({ sectionId: "floors" }), true),
    wall: withPrice(await catalog.listSeries({ sectionId: "walls" }), true),
    door: withPrice(await catalog.listSeries({ sectionId: "doors" }), false),
    fixture: withPrice(await catalog.listSeries({ sectionId: "bath" }), false),
  };
  for (const [k, v] of Object.entries(pool)) if (!v.length) throw new Error(`Няма продукти с цена за ${k}`);

  const data: LocalData = { ...emptyData(), staff: seedStaff };
  let n = 100;
  let c = 0;

  plans.forEach((p, idx) => {
    const id = `inq-${String(idx + 1).padStart(3, "0")}`;
    const created = new Date(now.getTime() - p.hoursAgo * 3_600_000);
    // „червените“ трябва да са поне три работни дни назад, независимо в кой ден се пуска скриптът
    if (p.late) created.setTime(now.getTime() - (p.hoursAgo + 24 * 4) * 3_600_000);
    const createdAt = created.toISOString();
    const name = clients[c++ % clients.length];
    const phoneTail = String(100 + idx).padStart(3, "0");
    const number = `Z-${createdAt.slice(0, 4)}-${String(++n).padStart(6, "0")}`;
    const surfaces: Surface[] = p.type === "room" ? (idx % 3 === 0 ? ["floor", "wall", "fixture"] : ["floor", "wall", "door"]) : [];
    const productSurface: Surface = pickOne(["floor", "floor", "wall", "door", "fixture"] as Surface[]);
    const chosen = p.type === "room" ? surfaces.map((sf) => ({ sf, ...pickOne(pool[sf]) })) : p.type === "product" || (p.type === "callback" && idx % 2 === 0) ? [{ sf: null, ...pickOne(pool[productSurface]) }] : [];

    const source =
      p.type === "room"
        ? { page: "/moyata-staya", label: "Моята стая" }
        : chosen[0]
          ? { page: seriesHref(chosen[0].s, tree, chosen[0].v), label: `Страница на продукта: ${chosen[0].s.name}` }
          : p.type === "contact" && idx % 2 === 0
            ? { page: "/za-profesionalisti", label: "За професионалисти" }
            : { page: "/kontakti", label: "Контакти" };

    const inq: Inquiry = {
      id,
      number,
      type: p.type,
      status: p.status,
      createdAt,
      updatedAt: createdAt,
      source,
      assigneeId: p.assignee ?? null,
      nextContactOn: p.due !== undefined && (p.status === "waiting" || p.status === "in_progress") ? addDays(today, p.due) : null,
      result: p.result ? { kind: p.result, note: p.result === "other" ? "Ще дойде с архитекта си, оферта не е нужна." : null } : null,
      dropReason: p.reason ?? null,
      roomImage: p.type === "room" && !p.expired && !p.noPhoto ? rooms[idx % rooms.length] : null,
      roomImageExpired: !!p.expired,
      contact: {
        name,
        phone: `+359 000 000 ${phoneTail}`,
        email: `klient${phoneTail}@primer.test`,
        message: p.type === "callback" ? "" : messages[idx % messages.length],
        preferredTime: p.type === "callback" ? pickOne(["10:00–12:00", "след 17:00", "в събота сутрин", "по всяко време"]) : null,
      },
      version: 1,
    };
    data.inquiries.push(inq);

    chosen.forEach((ch, j) => {
      const itemId = `${id}-i${j + 1}`;
      const item: InquiryItem = {
        id: itemId,
        inquiryId: id,
        surface: ch.sf,
        variantId: ch.v.id,
        code: ch.v.code,
        name: ch.v.name,
        size: ch.v.formatLabel,
        href: seriesHref(ch.s, tree, ch.v),
        // един продукт „вече го няма в каталога“, за да се види бележката
        archived: idx === 23 && j === 1,
      };
      data.items.push(item);
      const price = ch.v.price!;
      data.prices.push({ itemId, inquiryId: id, amount: price.amount, currency: price.currency, unit: price.unit ?? null, oldAmount: ch.v.oldPrice?.amount ?? null });
    });

    // история
    const ev = (kind: InquiryEvent["kind"], hoursAfter: number, actorId: string | null, from: string | null, to: string | null, detail: string | null = null) =>
      data.events.push({ id: `${id}-e${data.events.length}`, inquiryId: id, at: new Date(created.getTime() + hoursAfter * 3_600_000).toISOString(), actorId, kind, from, to, detail });
    ev("created", 0, null, null, "new");
    if (p.assignee) {
      const span = Math.max(0.2, p.hoursAgo * 0.1);
      ev("claimed", span, p.assignee, null, p.assignee);
      if (p.reopened) {
        ev("status", span * 2, p.assignee, "in_progress", "dropped", "Не вдига телефона.");
        ev("reopened", span * 4, p.assignee, "dropped", "in_progress", "Не вдига телефона.");
      }
      if (p.status === "waiting") ev("status", span * 3, p.assignee, "in_progress", "waiting", inq.nextContactOn);
      else if (p.status === "closed") ev("status", span * 5, p.assignee, "in_progress", "closed", inq.result!.note ? `${inq.result!.kind}: ${inq.result!.note}` : inq.result!.kind);
      else if (p.status === "dropped") ev("status", span * 5, p.assignee, "in_progress", "dropped", p.reason!);
      else if (inq.nextContactOn) ev("next_contact", span * 3, p.assignee, null, inq.nextContactOn);
      if (idx % 3 !== 1) {
        const at = new Date(created.getTime() + span * 2.5 * 3_600_000).toISOString();
        data.notes.push({ id: `${id}-n1`, inquiryId: id, at, authorId: p.assignee, text: pickOne(["Обадих се, ще мине в събота.", "Пратих каталога по имейл.", "Иска мостри на два цвята.", "Не вдига, ще опитам утре."]) });
        ev("note", span * 2.5, p.assignee, null, null);
      }
    }
    if (inq.nextContactOn && inq.assigneeId) {
      data.tasks.push({ id: `${id}-t1`, inquiryId: id, assigneeId: inq.assigneeId, dueOn: inq.nextContactOn, createdAt: new Date(created.getTime() + 3_600_000).toISOString(), doneAt: null });
    }
    inq.updatedAt = data.events.filter((e) => e.inquiryId === id).at(-1)!.at;
  });

  data.lastNumber = n;
  data.audit.push({ id: "seed", at: now.toISOString(), actorKind: "system", actorId: "admin-seed", action: "insert", entity: "seed", entityId: null, before: null, after: { inquiries: data.inquiries.length, staff: data.staff.length }, meta: { note: "примерни данни" } });

  const store = createLocalStore();
  await store.replace(data);
  const catalogLines = await seedCatalog(store, today);
  const contentLines = await seedContent(store);
  const by = (s: InquiryStatus) => data.inquiries.filter((i) => i.status === s).length;
  console.log(`Записани ${data.inquiries.length} примерни запитвания в ${store.file}`);
  console.log(`  ново ${by("new")}, в работа ${by("in_progress")}, чака ${by("waiting")}, приключено ${by("closed")}, отпаднало ${by("dropped")}`);
  for (const line of catalogLines) console.log(`  каталог: ${line}`);
  for (const line of contentLines) console.log(`  съдържание: ${line}`);
  console.log(`  служители: ${data.staff.map((s) => `${s.name} (${s.role})`).join(", ")}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
