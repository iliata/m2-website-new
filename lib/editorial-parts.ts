import "server-only";
import { load } from "cheerio";
import { editorialHtml, pages } from "@/lib/retail-content";

/**
 * Текстовите страници от data/pages.json („Услуги“, „Работи с нас“, „Контакти“, общите условия), разделени на части
 * за новите страници. Нищо не се добавя: заглавията и текстовете са думите от стария сайт, само заглавията с ГЛАВНИ
 * букви стават с малки (правилото за главните букви в CLAUDE.md).
 */
export interface Part { id: string; title: string; html: string; level: number }
export interface Qa { q: string; a: string }
export interface Split { title: string; heading: string | null; intro: string; parts: Part[]; faq: Qa[] }

const FAQ = /често задавани въпроси/i;

/** „ОГЛЕД И ИЗМЕРВАНЕ“ → „Оглед и измерване“; римските номера и „3D“, „M2“ остават. */
export function humanCase(text: string) {
  const t = text.replace(/\s+/g, " ").trim();
  const letters = t.replace(/[^A-Za-zА-Яа-я]/g, "");
  if (!letters || letters.replace(/[^A-ZА-Я]/g, "").length / letters.length < 0.7) return t;
  const m = t.match(/^([IVXLC]+\.\s*)?(.*)$/)!;
  const rest = m[2].toLocaleLowerCase("bg");
  return (m[1] ?? "") + rest.charAt(0).toLocaleUpperCase("bg") + rest.slice(1)
    .replace(/\b3d\b/gi, "3D").replace(/\bm2\b/gi, "M2").replace(/cash & carry/i, "Cash & Carry").replace(/\.$/, "");
}

const slugify = (i: number) => `chast-${i + 1}`;

export function splitPage(slug: string): Split | null {
  const page = pages.find((p) => p.slug === slug);
  if (!page) return null;
  const $ = load(editorialHtml(page.content), {}, false);
  const nodes = $.root().children().toArray();

  let heading: string | null = null;
  const intro: string[] = [];
  const parts: Part[] = [];
  const faq: Qa[] = [];
  let part: Part | null = null;
  let inFaq = false;
  let qa: Qa | null = null;

  nodes.forEach((node, index) => {
    if (node.type !== "tag") return;
    const el = $(node);
    const tag = node.name;
    const text = el.text().replace(/\s+/g, " ").trim();
    const level = /^h([2-4])$/.exec(tag)?.[1];
    // Първото заглавие повтаря името на страницата: то е подзаглавие, не част.
    if (level && index === 0) { heading = humanCase(text); return; }
    if (level) {
      inFaq = FAQ.test(text);
      part = inFaq ? null : { id: slugify(parts.length), title: humanCase(text), html: "", level: Number(level) };
      if (part) parts.push(part);
      return;
    }
    if (inFaq) {
      if (tag === "h5") { qa = { q: text, a: "" }; faq.push(qa); return; }
      if (qa && !(tag === "p" && el.find("a").length && el.text().trim() === el.find("a").text().trim())) qa.a += $.html(el);
      return;
    }
    if (part) part.html += $.html(el);
    else intro.push($.html(el));
  });

  return { title: page.title, heading, intro: intro.join(""), parts, faq };
}

/** Частта като абзаци (HTML), точки от списъка (HTML) и връзките в нея. */
export function partText(html: string) {
  const $ = load(html, {}, false);
  const paragraphs = $("p").toArray().map((p) => $(p).html() ?? "").filter((p) => p.trim());
  const items = $("li").toArray().map((li) => ($(li).html() ?? "").trim().replace(/[;.]\s*$/, ""));
  const links = $("a").toArray().map((a) => ({ href: $(a).attr("href") ?? "", label: $(a).text().trim() }));
  return { paragraphs, items, links };
}

/** „Контакти“: обектите (шоурум, склад, отдели) с адрес, телефони, работно време и имейли. */
export interface Phone { href: string; display: string; person: string | null }
export interface Place { group: string; name: string; address: string | null; phones: Phone[]; hours: string[]; emails: string[] }

export function contactPlaces(): Place[] {
  const page = pages.find((p) => p.slug === "kontakti");
  if (!page) return [];
  const $ = load(editorialHtml(page.content), {}, false);
  const places: Place[] = [];
  let group = "";
  let place: Place | null = null;
  let field = "";
  for (const node of $.root().children().toArray()) {
    if (node.type !== "tag") continue;
    const el = $(node);
    const text = el.text().trim();
    if (node.name === "h2") { group = text; continue; }
    if (node.name === "h3") { place = { group, name: text, address: null, phones: [], hours: [], emails: [] }; places.push(place); continue; }
    if (node.name === "h4") { field = text.toLowerCase(); continue; }
    if (!place || node.name !== "p") continue;
    if (field.startsWith("адрес")) place.address = text.replace(/^гр\.\s*/, "");
    else if (field.startsWith("телефон")) {
      // „<a>+359 …</a> - арх. Петя Митрева<br>…“: всеки ред е телефон и, ако има, човек.
      const lines = (el.html() ?? "").split(/<br\s*\/?>/i);
      for (const line of lines) {
        const $l = load(line, {}, false);
        const a = $l("a").first();
        if (!a.length) continue;
        const person = $l.root().text().replace(a.text(), "").replace(/^\s*[-–]\s*/, "").trim();
        place.phones.push({ href: a.attr("href") ?? "", display: a.text().trim(), person: person || null });
      }
    } else if (field.startsWith("работно")) place.hours = (el.html() ?? "").split(/<br\s*\/?>/i).map((l) => load(l, {}, false).root().text().trim()).filter(Boolean);
    else if (field.startsWith("email")) place.emails = el.find("a").toArray().map((a) => $(a).text().trim());
  }
  return places;
}
