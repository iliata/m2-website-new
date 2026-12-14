import { info } from "@/content/needinfo";
import "server-only";
/**
 * Стойностите по подразбиране на съдържанието: точно това, което сайтът показваше преди панела. Идват от
 * `content/*.ts` и `data/pages.json`, `data/posts.json` (правило 10), разделени по същия начин както досега
 * (`lib/editorial-parts.ts`, `lib/about.ts`). Без публикувано от панела сайтът показва тези стойности, затова
 * изглежда точно както преди. Внасянето в панела (`scripts/admin-seed.ts`) записва същите стойности като
 * публикувани.
 */
import { frontFacts, frontMaterials, frontOffers, frontStory, frontTry, frontVisit } from "@/content/front";
import { segmentText } from "@/content/segments";
import { aboutPage, contactsPage, proPage, servicesPage, showroomPage } from "@/content/pages";
import { site } from "@/content/site";
import { factCaptions, hoursText } from "@/content/site-content";
import { aboutContent } from "@/lib/about";
import { contactPlaces, splitPage, type Place } from "@/lib/editorial-parts";
import { posts } from "@/lib/retail-content";
import { weekFromRows, LONG_DAYS } from "./hours";
import type {
  CompanyFact,
  FaqDoc,
  FactsDoc,
  HomeBlocks,
  Location,
  LocationId,
  PageDoc,
  PageId,
  PageSection,
  PostDoc,
  Week,
} from "./types";
import { FACT_IDS } from "./types";

const lines = (x: readonly string[]) => [...x];

export function defaultHome(): HomeBlocks {
  return {
    materials: { label: frontMaterials.label, title: lines(frontMaterials.title), text: frontMaterials.text, link: { ...frontMaterials.all } },
    try: { label: frontTry.label, title: lines(frontTry.title), text: frontTry.text, action: { ...frontTry.action } },
    // ключът остава „rooms“ заради записаното в панела; съдържанието е „По вид обект“ (DECISIONS.md № 54)
    rooms: { label: segmentText.home.label, title: lines(segmentText.home.title), text: segmentText.home.text },
    offers: { label: frontOffers.label, title: lines(frontOffers.title), link: { ...frontOffers.all }, series: [] },
    banner: { label: "", title: [], text: "", image: null, action: null },
    story: {
      label: frontStory.label,
      title: lines(frontStory.title),
      text: frontStory.text,
      image: { ...frontStory.image },
      action: { label: frontStory.action, href: `/blog/${frontStory.slug}` },
    },
    visit: {
      label: frontVisit.label,
      title: lines(frontVisit.title),
      text: frontVisit.text,
      action: { ...frontVisit.primary },
      image: { ...(frontVisit.media ?? frontVisit.fallback) },
    },
  };
}

const parts = (slug: string): PageSection[] => (splitPage(slug)?.parts ?? []).map((p) => ({ id: p.id, title: p.title, body: p.html }));

/** Услугите от стария сайт: без частта за наличност; липсващите услуги с означено място за текст (етап О3) */
function serviceParts(): PageSection[] {
  return adjustServices(parts("uslugi"));
}

/** И за текста, публикуван от панела (app/uslugi/page.tsx): без наличност, с липсващите услуги */
export function adjustServices<T extends { id: string; title: string }>(sections: T[], make: (id: string, title: string, html: string) => T = (id, title, html) => ({ id, title, body: html }) as unknown as T): T[] {
  const starts = (title: string, words: readonly string[]) => words.some((w) => title.toLowerCase().startsWith(w));
  const out = sections.filter((p) => !starts(p.title, servicesPage.dropped));
  for (const m of servicesPage.missing) {
    if (out.some((p) => p.title.toLowerCase().startsWith(m.title.toLowerCase()))) continue;
    const at = out.findIndex((p) => starts(p.title, [m.after]));
    out.splice(at < 0 ? out.length : at + 1, 0, make(m.id, m.title, `<p>${info(m.needinfo)}</p>`));
  }
  return out;
}

/** „Контакти“ от стария сайт: обектите (шоурум, склад, администрация) и отделите */
function places(): Place[] {
  return contactPlaces();
}

/** Първите три места в „Контакти“ са обектите; останалите са отделите */
const LOCATION_PLACES = 3;

export function defaultPage(id: PageId): PageDoc {
  const empty: PageDoc = { label: "", title: [], lead: "", intro: "", sections: [] };
  switch (id) {
    case "za-nas":
      return { ...empty, label: aboutPage.label, title: lines(aboutPage.title), intro: aboutContent()?.intro ?? "" };
    case "uslugi":
      return { ...empty, label: servicesPage.label, title: lines(servicesPage.title), intro: splitPage("uslugi")?.intro ?? "", sections: serviceParts() };
    case "raboti-s-nas":
      return { ...empty, label: proPage.label, title: lines(proPage.title), intro: splitPage("raboti-s-nas")?.intro ?? "", sections: parts("raboti-s-nas") };
    case "obshti-uslovia":
    case "politika-za-poveritelnost": {
      const page = splitPage(id);
      return { ...empty, title: page ? [page.heading ?? page.title] : [], intro: page?.intro ?? "", sections: parts(id) };
    }
    case "kontakti":
      return {
        ...empty,
        label: contactsPage.label,
        title: lines(contactsPage.title),
        lead: contactsPage.lead,
        sections: places()
          .slice(LOCATION_PLACES)
          .map((p, i) => ({ id: `otdel-${i + 1}`, title: p.name, body: "", group: p.group, phones: p.phones.map((x) => ({ ...x })), emails: [...p.emails] })),
      };
    case "shourum":
      return {
        ...empty,
        label: showroomPage.label,
        title: lines(showroomPage.title),
        lead: showroomPage.lead,
        sections: showroomPage.steps.items.map((s, i) => ({ id: `stapka-${i + 1}`, title: s.title, body: s.text, link: s.link ? { ...s.link } : null })),
      };
  }
}

export function defaultFaq(): FaqDoc {
  const items: FaqDoc["items"] = [];
  for (const page of ["uslugi", "raboti-s-nas"] as const) {
    (splitPage(page)?.faq ?? []).forEach((f, i) => items.push({ id: `${page}-${i + 1}`, page, q: f.q, a: f.a }));
  }
  return { items };
}

/** „Понеделник - Петък: 09:00 - 18:00“ → седмица */
function weekFromLong(rows: string[]): Week {
  const week: Week = Array(7).fill(null);
  for (const row of rows) {
    const m = /^(.+?):\s*(.+)$/.exec(row.replace(/\s*-\s*/g, "–"));
    if (!m) continue;
    const [a, b] = m[1].split("–").map((d) => (LONG_DAYS as readonly string[]).indexOf(d.trim()));
    const t = /^(\d{1,2}:\d{2})–(\d{1,2}:\d{2})$/.exec(m[2].trim());
    if (a < 0) continue;
    for (let d = a, guard = 0; guard < 7; d = (d + 1) % 7, guard++) {
      week[d] = t ? { open: t[1], close: t[2] } : null;
      if (d === (b === undefined || b < 0 ? a : b)) break;
    }
  }
  return week;
}

/** „София, бул. Симеоновско шосе 120 (срещу бензиностанция Петрол)“ → град, адрес, ориентир */
function splitAddress(text: string | null): { city: string; address: string; landmark: string } {
  if (!text) return { city: "", address: "", landmark: "" };
  const m = /^([^,]+),\s*(.+?)(?:\s*\(([^)]+)\))?$/.exec(text.trim());
  return m ? { city: m[1], address: m[2], landmark: m[3] ?? "" } : { city: "", address: text, landmark: "" };
}

export function defaultLocation(id: LocationId): Location {
  const all = places();
  const index = id === "showroom" ? 0 : id === "warehouse" ? 1 : 2;
  const p = all[index];
  const where = splitAddress(p?.address ?? null);
  const base: Location = {
    id,
    name: p?.name ?? "",
    group: p?.group ?? "",
    ...where,
    phones: (p?.phones ?? []).map((x) => ({ ...x })),
    emails: [...(p?.emails ?? [])],
    mapUrl: "",
    week: weekFromLong(p?.hours ?? []),
    showClosedDays: (p?.hours.length ?? 0) >= 3,
    exceptions: [],
  };
  if (id !== "showroom") return base;
  // шоурумът: адресът, картата, телефонът и часовете на сайта са в content/site.ts
  return {
    ...base,
    city: site.showroom.city,
    address: site.showroom.address,
    landmark: contactsPage.landmark,
    mapUrl: site.showroom.mapUrl,
    week: weekFromRows(site.showroom.hours),
  };
}

export function defaultFacts(): FactsDoc {
  return {
    items: FACT_IDS.map((id): CompanyFact => {
      const old = frontFacts.find((f) => f.label === `${factCaptions[id].unit} ${factCaptions[id].caption}`.trim() || f.label === factCaptions[id].caption);
      return { id, value: old?.value ?? "", unit: factCaptions[id].unit, confirmed: false };
    }),
    notes: { delivery: "" },
  };
}

/** 34-те статии от стария сайт, в реда им там (по дата, най-новите първи) */
export function defaultPosts(): PostDoc[] {
  return posts.map((p, i) => ({
    id: String(p.id),
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt ?? "",
    body: p.content,
    image: p.image ?? null,
    imageAlt: "",
    date: p.date ?? "",
    // внесените статии са публикувани от датата си (06:00 UTC = 08:00 в София)
    publishAt: `${p.date}T06:00:00.000Z`,
    seoTitle: "",
    seoDescription: "",
    order: i,
    archived: false,
  }));
}

export { hoursText };
