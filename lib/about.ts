import "server-only";
import { load } from "cheerio";
import { editorialHtml, pages } from "@/lib/retail-content";

/**
 * „За нас“ от data/pages.json, разделено за новата страница: увод (абзаците преди „Партньори“) и марките на групи.
 * Всяка марка в изходния текст е поредица абзаци, която завършва с абзац с връзки „Виж продуктите →“ и сайта.
 * Нищо не се добавя: имената, държавите и описанията са думите от стария сайт.
 */
export interface Brand { name: string; logo: string | null; meta: string | null; text: string; products: string | null; site: { href: string; label: string } | null }
export interface BrandGroup { title: string; note: string | null; brands: Brand[] }

export function aboutContent() {
  const page = pages.find((p) => p.slug === "za-nas");
  if (!page) return null;
  const $ = load(editorialHtml(page.content), {}, false);
  const nodes = $.root().children().toArray();

  const intro: string[] = [];
  const groups: BrandGroup[] = [];
  let group: BrandGroup | null = null;
  let pending: ReturnType<typeof $>[] = [];

  const flush = () => {
    if (!group || !pending.length) { pending = []; return; }
    const links = pending.at(-1)!;
    const body = pending.slice(0, -1);
    const img = body.find((p) => p.find("img").length)?.find("img");
    const plain = body.filter((p) => !p.find("img").length).map((p) => p.text().trim()).filter(Boolean);
    // Без лого: първият ред е името. Описанието е най-дългият ред, останалото е държава или вид.
    const name = img ? (img.attr("alt") ?? "").replace(/\s*лого$/i, "").trim() : plain.shift() ?? "";
    const text = plain.reduce((a, b) => (b.length > a.length ? b : a), "");
    const meta = plain.filter((t) => t !== text).join(" · ") || null;
    const anchors = links.find("a").toArray().map((a) => ({ href: $(a).attr("href") ?? "", label: $(a).text().trim() }));
    const products = anchors.find((a) => a.href.startsWith("/"))?.href ?? null;
    const outside = anchors.find((a) => /^https?:/.test(a.href));
    if (name) group.brands.push({ name, logo: img?.attr("src") ?? null, meta, text, products, site: outside ? { href: outside.href, label: outside.label.replace(/\s*↗$/, "") } : null });
    pending = [];
  };

  for (const node of nodes) {
    const el = $(node);
    const tag = node.type === "tag" ? node.name : "";
    if (tag === "h3" || tag === "h4") {
      flush();
      const title = el.text().trim();
      if (/^Партньори$/i.test(title)) { group = { title: "", note: null, brands: [] }; continue; }
      group = { title, note: null, brands: [] };
      groups.push(group);
      continue;
    }
    if (!group) { if (tag === "p") intro.push($.html(el)); continue; }
    if (tag !== "p") continue;
    if (!group.title) { group.note = el.text().trim(); continue; } // абзацът под „Партньори“
    pending.push(el);
    if (el.find("a").length && /Виж продуктите/.test(el.text())) flush();
  }
  flush();

  const note = $.root().find("h3").filter((_, h) => /^Партньори$/i.test($(h).text().trim())).next("p").text().trim() || null;
  return { title: page.title, intro: intro.join(""), partnersNote: note, groups: groups.filter((g) => g.brands.length) };
}
