import { seriesText } from "@/content/catalog";
import "server-only";
/**
 * Единственият вход към съдържанието за публичните страници: публикуваното от панела, а без него стойностите по
 * подразбиране (lib/content/defaults.ts). Страниците не четат файла и `content/*.ts` пряко за тези части.
 */
import { contentDocs, previewKeys } from "./published";
import { defaultFacts, defaultFaq, defaultHome, defaultLocation, defaultPage, defaultPosts } from "./defaults";
import { addDays, exceptionRow, longRows, sofiaMoment, upcomingExceptions, weekRows } from "./hours";
import { emptyVisit, normalizeVisit, visitShown, type ShownVisit } from "./visit";
import type { Place } from "@/lib/editorial-parts";
import { site } from "@/content/site";
import { factCaptions, hoursText } from "@/content/site-content";
import {
  keys,
  type CompanyFact,
  type FaqDoc,
  type FaqItem,
  type FactsDoc,
  type HomeBlocks,
  type Location,
  type LocationId,
  type PageDoc,
  type PageId,
  type PageSection,
  type PostDoc,
  type SeoDoc,
} from "./types";

const doc = async <T>(key: string, fallback: () => T): Promise<T> => {
  const docs = await contentDocs();
  return (docs[key] as T | undefined) ?? fallback();
};

/**
 * Блокът „rooms“ на началната вече е „По вид обект“ (DECISIONS.md № 54). Публикувано от панела преди смяната, което
 * още носи стария надпис „По помещение“, се заменя с новите стойности по подразбиране; всичко друго остава.
 */
const OLD_ROOMS_LABEL = "По помещение";
export const homeContent = async (): Promise<HomeBlocks> => {
  const home = await doc(keys.home, defaultHome);
  return home.rooms?.label === OLD_ROOMS_LABEL ? { ...home, rooms: defaultHome().rooms } : home;
};

/** Незадължителен блок (банер, „Вдъхновение“) се показва само попълнен: заглавие, снимка, текст на бутона и цел */
export function blockFilled(_id: "banner" | "story", b: HomeBlocks["banner"] | HomeBlocks["story"]): boolean {
  return b.title.some((l) => l.trim()) && !!b.image?.src && !!b.action?.href && !!b.action.label.trim();
}
export const pageContent = (id: PageId): Promise<PageDoc> => doc(keys.page(id), () => defaultPage(id));

export async function faqFor(page: PageId): Promise<FaqItem[]> {
  return (await doc<FaqDoc>(keys.faq, defaultFaq)).items.filter((f) => f.page === page);
}

export const location = (id: LocationId): Promise<Location> => doc(keys.location(id), () => defaultLocation(id));

/** „Как да ни намерите“ за обекта: само попълненото и потвърденото (lib/content/visit.ts) */
export async function visitInfo(id: LocationId = "showroom"): Promise<ShownVisit> {
  return visitShown(normalizeVisit(await doc<unknown>(keys.visit(id), emptyVisit)));
}

/**
 * Телефонът за бутона „Обадете се“: първият телефон на обекта от панела („Обекти и работно време“). Един източник
 * за шоурума, „Контакти“ и лентата долу на телефон; `content/site.ts` остава само като резерва, ако обектът няма телефон.
 */
export function mainPhone(loc: Pick<Location, "phones">): { href: string; display: string } {
  const first = loc.phones.find((p) => p.href.trim() && p.display.trim());
  return first ? { href: first.href, display: first.display } : { href: site.phone.href, display: site.phone.display };
}

/** Изключенията, които сайтът показва сега: от днес до две седмици напред */
export function shownExceptions(loc: Location, now: Date = new Date()) {
  return upcomingExceptions(loc.exceptions, sofiaMoment(now).date, 14);
}

/** Изключенията за браузъра (статусът „Отворено сега“): от вчера до два месеца напред; undefined, ако няма */
export function clientExceptions(loc: Location, now: Date = new Date()) {
  const today = sofiaMoment(now).date;
  const list = upcomingExceptions(loc.exceptions, addDays(today, -1), 62).map(({ date, closed, open, close }) => ({ date, closed, open, close }));
  return list.length ? list : undefined;
}

/** Обектът за показване: редовете на седмицата, изключенията за следващите две седмици и данните за браузъра */
export async function hoursView(id: LocationId = "showroom", now: Date = new Date()) {
  const loc = await location(id);
  return {
    loc,
    rows: weekRows(loc.week, hoursText.closedShort),
    extra: shownExceptions(loc, now).map((e) => exceptionRow(e, hoursText.closedShort)),
    client: clientExceptions(loc, now),
  };
}

/** Адресът на обекта в един ред, както беше в „Контакти“: „София, бул. … (срещу …)“ */
export function addressLine(loc: Pick<Location, "city" | "address" | "landmark">): string | null {
  const main = [loc.city.trim(), loc.address.trim()].filter(Boolean).join(", ");
  if (!main) return null;
  return loc.landmark.trim() ? `${main} (${loc.landmark.trim()})` : main;
}

/** Картите в „Контакти“: първо обектите (с адрес и работно време), после отделите от страницата */
export function contactPlacesFrom(locations: Location[], sections: PageSection[]): Place[] {
  return [
    ...locations
      .filter((l) => l.name.trim())
      .map((l) => ({ group: l.group, name: l.name, address: addressLine(l), phones: l.phones, emails: l.emails, hours: longRows(l.week, hoursText.closedLong, l.showClosedDays) })),
    ...sections
      .filter((s) => s.title.trim())
      .map((s) => ({ group: s.group ?? "", name: s.title, address: null, phones: s.phones ?? [], emails: s.emails ?? [], hours: [] })),
  ];
}

/** Фирмените факти, които се виждат: само попълнени и потвърдени */
export async function shownFacts(): Promise<{ id: string; label: string; value: string }[]> {
  const facts = await doc<FactsDoc>(keys.facts, defaultFacts);
  return facts.items.filter(factShown).map((f) => ({ id: f.id, label: [f.unit.trim(), factCaptions[f.id].caption].filter(Boolean).join(" "), value: f.value.trim() }));
}

/** Редът за срока на доставка до запитването на продукта (жалба T01): от панела, иначе честният текст по подразбиране */
export async function deliveryNote(): Promise<string> {
  const facts = await doc<FactsDoc>(keys.facts, defaultFacts);
  return facts.notes?.delivery?.trim() || seriesText.delivery;
}

export const factShown = (f: CompanyFact) => f.confirmed && f.value.trim().length > 0;

/* ───────────────────────── Блог ───────────────────────── */

/**
 * Всички публикувани статии (и насрочените), по дата: най-новите първи. Статиите от стария сайт са основата;
 * публикуваното от панела ги заменя по id или се добавя. Махнатите (`archived`) не се показват.
 */
export async function allPosts(): Promise<PostDoc[]> {
  const docs = await contentDocs();
  const byId = new Map(defaultPosts().map((p) => [p.id, p]));
  for (const [k, v] of Object.entries(docs)) if (k.startsWith("post:")) byId.set((v as PostDoc).id, v as PostDoc);
  return [...byId.values()].filter((p) => !p.archived).sort((a, b) => b.date.localeCompare(a.date) || a.order - b.order);
}

export const isLive = (p: Pick<PostDoc, "publishAt">, now: Date = new Date()) => Date.parse(p.publishAt) <= now.getTime();

/** Статиите, които посетителят вижда сега (без насрочените) */
export async function livePosts(now: Date = new Date()): Promise<PostDoc[]> {
  const previewed = new Set(previewKeys());
  return (await allPosts()).filter((p) => isLive(p, now) || previewed.has(keys.post(p.id)));
}

export async function postBySlug(slug: string, now: Date = new Date()): Promise<PostDoc | null> {
  return (await livePosts(now)).find((p) => p.slug === slug) ?? null;
}

/* ───────────────────────── SEO ───────────────────────── */

/** Заглавието и описанието от панела за адрес; празно поле = подразбиращото се */
export async function seoOverride(path: string): Promise<Partial<SeoDoc>> {
  const s = (await contentDocs())[keys.seo(path)] as SeoDoc | undefined;
  if (!s) return {};
  return { ...(s.title.trim() ? { title: s.title.trim() } : {}), ...(s.description.trim() ? { description: s.description.trim() } : {}) };
}
