/**
 * Проверката на записите на съдържанието на сървъра. Формите пращат записа като JSON (скрито поле `doc`), но нищо
 * от браузъра не се приема наготово: всяко поле се чете, изрязва, ограничава по дължина и проверява тук. Грешките
 * са по пътя на полето („sections.2.title“), за да стоят до него.
 */
import { contentAdminText } from "@/content/admin-content";
import { isTime, minutes, sofiaIso } from "@/lib/content/hours";
import {
  FACT_IDS,
  FAQ_PAGES,
  type CompanyFact,
  type DateException,
  type FactsDoc,
  type FaqDoc,
  type HomeBlocks,
  type ImageRef,
  type LinkTarget,
  type Location,
  type PageDoc,
  type PageId,
  type PageSection,
  type Phone,
  type PostDoc,
  type RedirectDoc,
  type SeoDoc,
  type VisitDoc,
  type VisitNoteId,
  type Week,
} from "@/lib/content/types";
import type { ContentKind } from "./types";

const e = contentAdminText.errors;
export type Errors = Record<string, string>;
export interface Checked<T> {
  doc: T;
  errors: Errors;
}

/* ───────────────────────── Общи ───────────────────────── */

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const text = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : "");

class Reader {
  errors: Errors = {};
  /** обикновен текст: изрязан, без HTML, до `max` знака */
  str(v: unknown, field: string, max: number, required = false): string {
    const s = text(v).replace(/<[^>]*>/g, "");
    if (required && !s) this.errors[field] ??= e.required;
    if (s.length > max) this.errors[field] ??= e.tooLong(max);
    return s;
  }
  /** HTML от редактора: опасните части се махат, всичко друго остава байт по байт */
  html(v: unknown, field: string, max: number, required = false): string {
    const s = safeHtml(text(v));
    if (required && !s.replace(/<[^>]*>/g, "").trim()) this.errors[field] ??= e.required;
    if (s.length > max) this.errors[field] ??= e.tooLong(max);
    return s;
  }
  lines(v: unknown, field: string, maxLines: number, maxLen: number, required = true): string[] {
    const out = arr(v)
      .map((l) => text(l).replace(/<[^>]*>/g, ""))
      .filter(Boolean);
    if (required && !out.length) this.errors[field] ??= e.required;
    if (out.length > maxLines) this.errors[field] ??= e.tooManyLines(maxLines);
    if (out.some((l) => l.length > maxLen)) this.errors[field] ??= e.tooLong(maxLen);
    return out.slice(0, maxLines);
  }
  /** вътрешен адрес на сайта: „/uslugi“, „/blog/…“, „#…“ не; без външни адреси */
  href(v: unknown, field: string, required = true): string {
    const s = text(v);
    if (!s) {
      if (required) this.errors[field] ??= e.required;
      return "";
    }
    if (!isInternal(s)) this.errors[field] ??= e.internalOnly;
    return s;
  }
  link(v: unknown, field: string, required = true): LinkTarget | null {
    const o = obj(v);
    const label = this.str(o.label, `${field}.label`, 60, required);
    const href = this.href(o.href, `${field}.href`, required);
    if (!required && !label && !href) return null;
    if (!required && (!label || !href)) {
      if (!label) this.errors[`${field}.label`] ??= e.required;
      if (!href) this.errors[`${field}.href`] ??= e.required;
    }
    return { label, href };
  }
  image(v: unknown, field: string, required = true): ImageRef | null {
    const o = obj(v);
    const src = text(o.src);
    const alt = this.str(o.alt, `${field}.alt`, 200);
    if (!src) {
      if (required) this.errors[`${field}.src`] ??= e.required;
      return null;
    }
    if (!isImagePath(src)) this.errors[`${field}.src`] ??= e.imagePath;
    if (!alt) this.errors[`${field}.alt`] ??= e.altRequired;
    return { src, alt };
  }
  bool(v: unknown): boolean {
    return v === true || v === "true" || v === "on";
  }
}

/** адрес на страница от сайта (без външни адреси и без `//`) */
export const isInternal = (s: string) => /^\/(?!\/)[^\s<>"']*$/.test(s);
/** снимка от папката public на сайта или от снимките на стария сайт, които сайтът вече показва (next.config.ts) */
export const isImagePath = (s: string) => /^(?:\/(?!\/)|https:\/\/m2-bg\.com\/img\/)[\w\-./%]+\.(?:jpe?g|png|webp|avif)$/i.test(s);
export const isLocalImage = (s: string) => s.startsWith("/");
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Махат се скриптовете, вградените рамки и обектите, атрибутите `on…` и адресите `javascript:`. Ако няма такова,
 * текстът остава точно същият (внесените страници не се пренаписват).
 */
export function safeHtml(s: string): string {
  if (!/<\s*(script|style|iframe|object|embed|form)\b|\son\w+\s*=|javascript:/i.test(s)) return s;
  return s
    .replace(/<\s*(script|style|iframe|object|embed|form)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed|form)\b[^>]*>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

/* ───────────────────────── Началната страница ───────────────────────── */

function readHome(raw: unknown): Checked<HomeBlocks> {
  const r = new Reader();
  const o = obj(raw);
  const block = (id: string) => obj(o[id]);
  const head = (id: string, required = true) => ({
    label: r.str(block(id).label, `${id}.label`, 60),
    title: r.lines(block(id).title, `${id}.title`, 3, 60, required),
    text: r.str(block(id).text, `${id}.text`, 400),
  });
  const materials = { ...head("materials"), link: r.link(block("materials").link, "materials.link")! };
  const tryBlock = { ...head("try"), action: r.link(block("try").action, "try.action")! };
  const rooms = head("rooms");
  const offersHead = head("offers");
  const series = [...new Set(arr(block("offers").series).map(text).filter(Boolean))];
  if (series.length > 8) r.errors["offers.series"] = e.tooManySeries(8);
  if (series.some((s) => !SLUG.test(s))) r.errors["offers.series"] ??= e.seriesUnknown;
  const offers = { label: offersHead.label, title: offersHead.title, link: r.link(block("offers").link, "offers.link")!, series: series.slice(0, 8) };
  const optional = (id: "banner" | "story") => {
    const b = block(id);
    const h = head(id, false);
    const image = r.image(b.image, `${id}.image`, false);
    const action = r.link(b.action, `${id}.action`, false);
    const filled = h.title.length > 0 || !!h.text || !!image || !!action || !!h.label;
    // незадължителен блок: или празен (не се показва), или попълнен изцяло
    if (filled) {
      if (!h.title.length) r.errors[`${id}.title`] ??= e.blockIncomplete;
      if (!image) r.errors[`${id}.image.src`] ??= e.blockIncomplete;
      if (!action) r.errors[`${id}.action.href`] ??= e.blockIncomplete;
    }
    return { ...h, image, action };
  };
  const banner = optional("banner");
  const story = optional("story");
  const visitHead = head("visit");
  const visit = { ...visitHead, action: r.link(block("visit").action, "visit.action")!, image: r.image(block("visit").image, "visit.image") ?? { src: "", alt: "" } };
  const doc: HomeBlocks = { materials, try: tryBlock, rooms, offers, banner, story, visit };
  return { doc, errors: r.errors };
}

/* ───────────────────────── Страници ───────────────────────── */

const telHref = (display: string) => {
  const digits = display.replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : "";
};

function readPhones(r: Reader, v: unknown, field: string): Phone[] {
  return arr(v)
    .map((p, i) => {
      const o = obj(p);
      const display = r.str(o.display, `${field}.${i}.display`, 40);
      const person = r.str(o.person, `${field}.${i}.person`, 80) || null;
      if (display && !/^\+?[\d\s()-]{6,}$/.test(display)) r.errors[`${field}.${i}.display`] ??= e.phone;
      return { href: telHref(display), display, person };
    })
    .filter((p) => p.display);
}

function readEmails(r: Reader, v: unknown, field: string): string[] {
  const list = arr(v).map(text).filter(Boolean);
  list.forEach((m, i) => {
    if (!/^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i.test(m)) r.errors[`${field}.${i}`] ??= e.email;
  });
  return list.slice(0, 6);
}

const sectionId = (s: string, i: number) => (/^[a-z0-9-]{1,60}$/.test(s) ? s : `chast-${i + 1}`);

function readPage(raw: unknown, id: PageId): Checked<PageDoc> {
  const r = new Reader();
  const o = obj(raw);
  const legal = id === "obshti-uslovia" || id === "politika-za-poveritelnost";
  const contacts = id === "kontakti";
  const steps = id === "shourum";
  const ids = new Set<string>();
  const sections: PageSection[] = arr(o.sections).map((x, i) => {
    const s = obj(x);
    let sid = sectionId(text(s.id), i);
    while (ids.has(sid)) sid = `${sid}-${i + 1}`;
    ids.add(sid);
    const f = `sections.${i}`;
    const out: PageSection = {
      id: sid,
      title: r.str(s.title, `${f}.title`, 160, true),
      body: steps || contacts ? r.str(s.body, `${f}.body`, 600) : r.html(s.body, `${f}.body`, 40_000, !legal),
    };
    if (contacts) {
      out.group = r.str(s.group, `${f}.group`, 80);
      out.phones = readPhones(r, s.phones, `${f}.phones`);
      out.emails = readEmails(r, s.emails, `${f}.emails`);
    }
    if (steps) out.link = r.link(s.link, `${f}.link`, false);
    return out;
  });
  if (sections.length > 40) r.errors.sections = e.tooMany(40);
  const doc: PageDoc = {
    label: r.str(o.label, "label", 60),
    title: r.lines(o.title, "title", legal ? 2 : 4, 120),
    lead: r.str(o.lead, "lead", 500),
    intro: r.html(o.intro, "intro", 40_000),
    sections: sections.slice(0, 40),
  };
  if (legal && !doc.intro.trim() && !doc.sections.length) r.errors.intro = e.required;
  return { doc, errors: r.errors };
}

/* ───────────────────────── Въпроси ───────────────────────── */

function readFaq(raw: unknown): Checked<FaqDoc> {
  const r = new Reader();
  const ids = new Set<string>();
  const items = arr(obj(raw).items).map((x, i) => {
    const s = obj(x);
    const page = text(s.page) as PageId;
    if (!FAQ_PAGES.includes(page)) r.errors[`items.${i}.page`] = e.required;
    let id = /^[a-z0-9-]{1,60}$/.test(text(s.id)) ? text(s.id) : `${page || "vapros"}-${i + 1}`;
    while (ids.has(id)) id = `${id}-${i + 1}`;
    ids.add(id);
    return { id, page, q: r.str(s.q, `items.${i}.q`, 240, true), a: r.html(s.a, `items.${i}.a`, 4000, true) };
  });
  if (items.length > 120) r.errors.items = e.tooMany(120);
  return { doc: { items: items.slice(0, 120) }, errors: r.errors };
}

/* ───────────────────────── Блог ───────────────────────── */

function readPost(raw: unknown, id: string): Checked<PostDoc> {
  const r = new Reader();
  const o = obj(raw);
  const slug = text(o.slug).toLowerCase();
  if (!slug) r.errors.slug = e.required;
  else if (!SLUG.test(slug) || slug.length > 100) r.errors.slug = e.slug;
  const date = text(o.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) r.errors.date = e.date;
  const publishDate = text(o.publishDate);
  const publishTime = text(o.publishTime) || "08:00";
  let publishAt = text(o.publishAt);
  if (publishDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(publishDate) || Number.isNaN(Date.parse(publishDate))) r.errors.publishDate = e.date;
    else if (!isTime(publishTime)) r.errors.publishTime = e.time;
    else publishAt = sofiaIso(publishDate, publishTime);
  }
  if (!publishAt || Number.isNaN(Date.parse(publishAt))) {
    r.errors.publishDate ??= e.date;
    publishAt = new Date(0).toISOString();
  }
  const image = text(o.image) || null;
  if (image && !isImagePath(image)) r.errors.image = e.imagePath;
  const imageAlt = r.str(o.imageAlt, "imageAlt", 200);
  if (image && !imageAlt) r.errors.imageAlt = e.altRequired;
  const order = Number(o.order);
  const doc: PostDoc = {
    id,
    slug,
    title: r.str(o.title, "title", 160, true),
    excerpt: r.str(o.excerpt, "excerpt", 400),
    body: r.html(o.body, "body", 120_000, true),
    image,
    imageAlt,
    date,
    publishAt,
    seoTitle: r.str(o.seoTitle, "seoTitle", 90),
    seoDescription: r.str(o.seoDescription, "seoDescription", 300),
    order: Number.isFinite(order) ? Math.max(0, Math.round(order)) : 0,
    archived: r.bool(o.archived),
  };
  return { doc, errors: r.errors };
}

/* ───────────────────────── Обекти и работно време ───────────────────────── */

function readHours(r: Reader, v: unknown, field: string): { open: string; close: string } | null {
  const o = obj(v);
  if (!o.open && !o.close) return null;
  const open = text(o.open);
  const close = text(o.close);
  if (!isTime(open)) r.errors[`${field}.open`] = e.time;
  if (!isTime(close)) r.errors[`${field}.close`] = e.time;
  if (isTime(open) && isTime(close) && minutes(close) <= minutes(open)) r.errors[`${field}.close`] = e.closeAfterOpen;
  return { open, close };
}

function readLocation(raw: unknown, id: Location["id"]): Checked<Location> {
  const r = new Reader();
  const o = obj(raw);
  const week: Week = Array.from({ length: 7 }, (_, d) => readHours(r, arr(o.week)[d], `week.${d}`));
  const dates = new Set<string>();
  const exceptions: DateException[] = arr(o.exceptions).map((x, i) => {
    const s = obj(x);
    const f = `exceptions.${i}`;
    const date = text(s.date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) r.errors[`${f}.date`] = e.date;
    else if (dates.has(date)) r.errors[`${f}.date`] = e.dateTwice;
    dates.add(date);
    const closed = r.bool(s.closed);
    const hours = closed ? null : readHours(r, s, f);
    if (!closed && !hours) r.errors[`${f}.open`] = e.closedOrHours;
    return { date, closed, open: hours?.open ?? null, close: hours?.close ?? null, note: r.str(s.note, `${f}.note`, 120) };
  });
  exceptions.sort((a, b) => a.date.localeCompare(b.date));
  const mapUrl = text(o.mapUrl);
  if (mapUrl && !/^https:\/\/[^\s<>"']+$/.test(mapUrl)) r.errors.mapUrl = e.mapUrl;
  const doc: Location = {
    id,
    name: r.str(o.name, "name", 80, true),
    group: r.str(o.group, "group", 80),
    city: r.str(o.city, "city", 60),
    address: r.str(o.address, "address", 160),
    landmark: r.str(o.landmark, "landmark", 120),
    phones: readPhones(r, o.phones, "phones"),
    emails: readEmails(r, o.emails, "emails"),
    mapUrl,
    week,
    showClosedDays: r.bool(o.showClosedDays),
    exceptions: exceptions.slice(0, 120),
  };
  return { doc, errors: r.errors };
}

/* ───────────────────────── Как да ни намерите ───────────────────────── */

import { MAX_VISIT_PHOTOS } from "./limits";

function readVisit(raw: unknown): Checked<VisitDoc> {
  const r = new Reader();
  const o = obj(raw);
  const note = (id: VisitNoteId) => {
    const s = obj(o[id]);
    const value = r.str(s.text, `${id}.text`, 400);
    const confirmed = r.bool(s.confirmed);
    // потвърждава се само попълнено: празна бележка остава скрита
    if (confirmed && !value) r.errors[`${id}.text`] = e.confirmEmpty;
    return { text: value, confirmed: confirmed && !!value };
  };
  const given = arr(o.photos);
  if (given.length > MAX_VISIT_PHOTOS) r.errors.photos = e.tooMany(MAX_VISIT_PHOTOS);
  const photos = given.slice(0, MAX_VISIT_PHOTOS).flatMap((x, i) => {
    const img = r.image(x, `photos.${i}`, false);
    return img ? [img] : [];
  });
  const photosConfirmed = r.bool(o.photosConfirmed);
  if (photosConfirmed && !photos.length) r.errors.photosConfirmed = e.confirmEmpty;
  return { doc: { entrance: note("entrance"), parking: note("parking"), route: note("route"), photos, photosConfirmed: photosConfirmed && photos.length > 0 }, errors: r.errors };
}

/* ───────────────────────── Фирмени факти ───────────────────────── */

function readFacts(raw: unknown): Checked<FactsDoc> {
  const r = new Reader();
  const given = arr(obj(raw).items).map(obj);
  const items: CompanyFact[] = FACT_IDS.map((id) => {
    const s = given.find((g) => g.id === id) ?? {};
    const value = r.str(s.value, `${id}.value`, 24);
    const confirmed = r.bool(s.confirmed);
    // потвърждава се само попълнено число: празен факт остава скрит
    if (confirmed && !value) r.errors[`${id}.value`] = e.confirmEmpty;
    return { id, value, unit: r.str(s.unit, `${id}.unit`, 16), confirmed: confirmed && !!value };
  });
  return { doc: { items, notes: { delivery: r.str(obj(obj(raw).notes).delivery, "notes.delivery", 160) } }, errors: r.errors };
}

/* ───────────────────────── SEO и пренасочвания ───────────────────────── */

function readSeo(raw: unknown): Checked<SeoDoc> {
  const r = new Reader();
  const o = obj(raw);
  return { doc: { title: r.str(o.title, "title", 90), description: r.str(o.description, "description", 300) }, errors: r.errors };
}

function readRedirect(raw: unknown, from: string): Checked<RedirectDoc> {
  const r = new Reader();
  const o = obj(raw);
  const to = text(o.to) || null;
  if (to && !isInternal(to)) r.errors.to = e.internalOnly;
  if (to && to === from) r.errors.to = e.loopSelf;
  const decision = r.str(o.decision, "decision", 300);
  if (!to && !decision) r.errors.decision = e.decisionRequired;
  if (!isInternal(from)) r.errors.from = e.internalOnly;
  return { doc: { from, to, decision }, errors: r.errors };
}

/* ───────────────────────── Вход ───────────────────────── */

/** Проверява записа по вида и ключа. `json` е съдържанието на скритото поле `doc`. */
export function readDoc(kind: ContentKind, key: string, json: string): Checked<unknown> {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { doc: null, errors: { doc: e.broken } };
  }
  const rest = key.slice(key.indexOf(":") + 1);
  switch (kind) {
    case "home":
      return readHome(raw);
    case "page":
    case "legal":
      return readPage(raw, rest as PageId);
    case "faq":
      return readFaq(raw);
    case "post":
      return readPost(raw, rest);
    case "location":
      return readLocation(raw, rest as Location["id"]);
    case "visit":
      return readVisit(raw);
    case "facts":
      return readFacts(raw);
    case "seo":
      return readSeo(raw);
    case "redirect":
      return readRedirect(raw, rest);
  }
}
