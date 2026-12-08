import "server-only";
/**
 * SEO по адрес (спецификацията §4, екран „SEO“): заглавие и описание за Google. Стойностите по подразбиране са в
 * content/seo.ts (страниците), в data/pages.json (общите условия и политиката) и в каталога (разделите и
 * категориите); панелът ги заменя по адрес, а празно поле в панела наследява подразбиращото се.
 */
import type { Metadata } from "next";
import { pageSeo, type PageSeoDefault } from "@/content/seo";
import { sectionLead } from "@/content/catalog";
import { site } from "@/content/site";
import { sections } from "@/config/sections";
import { leadSentence } from "@/lib/catalog/description";
import { CategoryTree, categoryHref } from "@/lib/catalog/routes";
import type { Category } from "@/lib/catalog/types";
import { pages } from "@/lib/retail-content";
import { seoOverride } from "./index";

export const LEGAL_SEO_PATHS = ["/obshti-uslovia", "/politika-za-poveritelnost"] as const;

function legalDefault(path: string): PageSeoDefault | null {
  const slug = path.slice(1);
  if (!(LEGAL_SEO_PATHS as readonly string[]).includes(path)) return null;
  const page = pages.find((p) => p.slug === slug);
  return { label: page?.title ?? "Документи", title: `${page?.title ?? "Документи"} | ${site.name}`, description: null };
}

export const pageSeoDefault = (path: string): PageSeoDefault | null => pageSeo[path] ?? legalDefault(path);

/** Metadata на страница: подразбиращото се, заменено с попълненото в панела */
export async function pageMetadata(path: string, extra: Metadata = {}): Promise<Metadata> {
  const d = pageSeoDefault(path);
  const o = await seoOverride(path);
  const title = o.title ?? d?.title;
  const description = o.description ?? d?.description ?? undefined;
  return { ...(title ? { title } : {}), ...(description ? { description } : {}), alternates: { canonical: path }, ...extra };
}

export interface SeoEntry {
  path: string;
  kind: "page" | "section" | "category";
  label: string;
  title: string;
  description: string;
}

/** Всички адреси със SEO в панела: страниците, разделите и категориите от първо ниво (сериите са в каталога) */
export function seoEntries(categories: Category[]): SeoEntry[] {
  const tree = new CategoryTree(categories);
  const out: SeoEntry[] = [];
  for (const path of [...Object.keys(pageSeo), ...LEGAL_SEO_PATHS]) {
    const d = pageSeoDefault(path)!;
    out.push({ path, kind: "page", label: d.label, title: d.title, description: d.description ?? "" });
  }
  for (const s of sections) {
    out.push({ path: s.href, kind: "section", label: s.label, title: `${s.label} — ${site.name}`, description: sectionLead[s.id] ?? "" });
    for (const root of tree.roots(s.id)) {
      out.push({
        path: categoryHref(root),
        kind: "category",
        label: `${s.label} › ${root.name}`,
        title: `${root.name} — ${s.label} | ${site.name}`,
        description: (root.description && leadSentence(root.description)) || sectionLead[s.id] || "",
      });
    }
  }
  return out;
}
