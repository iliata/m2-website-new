import "server-only";
import { load } from "cheerio";
import { isTag } from "domhandler";
import pages from "@/data/pages.json";
import posts from "@/data/posts.json";
import { baseRedirects } from "@/lib/content/redirects-base";
import { shardMode } from "@/lib/storage/data-files";

export const editorialPaths = [
  "/za-nas", "/uslugi", "/kontakti", "/obshti-uslovia", "/politika-za-poveritelnost",
  "/stranitsi/raboti-s-nas",
] as const;

export { pages, posts };

// Старите адреси в текстовете (връзки към m2-bg.com). Връзките в данните от стария сайт вече са оправени
// (scripts/fix-blog-links.ts), така че картата трябва само за публикуваното от панела. Списъкът се чете от диска при
// първото търсене; в Cloudflare Workers го няма на диска и там публикувано от панела няма.
let legacyMap: Map<string, string> | null = null;
const legacy = {
  get(pathname: string): string | undefined {
    if (shardMode()) return undefined;
    legacyMap ??= new Map(baseRedirects().map(({ from, to }) => [from, to]));
    return legacyMap.get(pathname);
  },
};
const forbidden = "script, style, form, iframe, object, embed, link, meta, svg, math, input, button, video, audio, source";
const allowed = new Set("a b blockquote br caption code dd div dl dt em figcaption figure h2 h3 h4 h5 h6 hr i img li ol p pre small span strong sub sup table tbody td th thead tr u ul".split(" "));

function cleanUrl(input: string, image = false): string | undefined {
  try {
    const url = new URL(input, "https://m2-bg.com");
    if (image && (url.origin !== "https://m2-bg.com" || !url.pathname.startsWith("/img/"))) return;
    if (!["https:", "http:", "tel:", "mailto:"].includes(url.protocol)) return;
    if (image) return url.href;
    if (input.startsWith("#")) return input;
    if (url.hostname === "m2-bg.com") {
      const replacement = legacy.get(url.pathname);
      return replacement ?? (url.pathname.startsWith("/bg/") ? url.href : url.pathname + url.search + url.hash);
    }
    return url.href;
  } catch {
    return;
  }
}

export function editorialHtml(content: string, excludeImage?: string): string {
  const $ = load(content, {}, false);
  $(forbidden).remove();
  $("*").each((_, node) => {
    if (!isTag(node)) return;
    const el = $(node);
    if (!allowed.has(node.name)) {
      el.replaceWith(el.contents());
      return;
    }
    for (const name of Object.keys(node.attribs)) {
      if (!["alt", "src", "href", "colspan", "rowspan"].includes(name)) el.removeAttr(name);
    }
    if (node.name === "a") {
      const href = cleanUrl(el.attr("href") ?? "");
      if (href && el.attr("href")) el.attr("href", href);
      else el.removeAttr("href");
    }
    if (node.name === "img") {
      const src = cleanUrl(el.attr("src") ?? "", true);
      if (!src || src === excludeImage) el.remove();
      else el.attr({ src, alt: el.attr("alt") ?? "", loading: "lazy", decoding: "async" });
    }
  });
  return $.html();
}
