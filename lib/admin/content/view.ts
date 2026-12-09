import "server-only";
/**
 * Данните за екраните на „Съдържание и SEO“: записът (чернова → публикувано → стойностите по подразбиране), сигналите
 * за качество (архивирана избрана серия) и прегледите. Само четене; промените са в actions.ts.
 */
import { catalog } from "@/lib/catalog";
import { defaultFacts, defaultFaq, defaultHome, defaultLocation, defaultPage, defaultPosts } from "@/lib/content/defaults";
import { contentDocs } from "@/lib/content/published";
import { emptyVisit } from "@/lib/content/visit";
import { baseRedirects } from "@/lib/content/redirects-base";
import type { HomeBlocks, LocationId, PageId, PostDoc, RedirectDoc } from "@/lib/content/types";
import type { AdminStore } from "../store/types";
import { kindOfKey } from "./rights";
import type { ContentRecord } from "./types";

export { baseRedirects };

/** Стойността по подразбиране за ключ: това, което сайтът показва без публикувано от панела */
export function defaultFor(key: string): unknown {
  const kind = kindOfKey(key);
  const rest = key.slice(key.indexOf(":") + 1);
  switch (kind) {
    case "home":
      return defaultHome();
    case "page":
    case "legal":
      return defaultPage(rest as PageId);
    case "faq":
      return defaultFaq();
    case "post":
      return defaultPosts().find((p) => p.id === rest) ?? null;
    case "location":
      return defaultLocation(rest as LocationId);
    case "visit":
      return emptyVisit();
    case "facts":
      return defaultFacts();
    case "seo":
      return { title: "", description: "" };
    case "redirect": {
      const base = baseRedirects().find((r) => r.from === rest);
      return { from: rest, to: base?.to ?? null, decision: "" } satisfies RedirectDoc;
    }
    default:
      return null;
  }
}

export type DocState = "default" | "published" | "draft" | "proposal";

export interface Working<T> {
  record: ContentRecord | null;
  /** какво има в редактора: черновата, иначе публикуваното, иначе стойностите по подразбиране */
  doc: T;
  /** какво е на сайта сега */
  live: T;
  state: DocState;
  version: number;
}

export function stateOf(record: ContentRecord | null): DocState {
  if (!record) return "default";
  if (record.draft !== null) return record.published === null ? "proposal" : "draft";
  return record.published === null ? "default" : "published";
}

export async function working<T>(store: AdminStore, key: string): Promise<Working<T>> {
  const record = await store.content.get(key);
  const live = (record?.published ?? defaultFor(key)) as T;
  return { record, doc: (record?.draft ?? live) as T, live, state: stateOf(record), version: record?.version ?? 0 };
}

/** Всички статии за панела: внесените и новите, с черновата им, ако има */
export interface PostRow {
  id: string;
  /** на сайта (или внесената от стария сайт); null = новата статия още не е публикувана */
  live: PostDoc | null;
  doc: PostDoc;
  record: ContentRecord | null;
  state: DocState;
}

export async function postRows(store: AdminStore): Promise<PostRow[]> {
  const records = new Map((await store.content.records("post")).map((r) => [r.key.slice(5), r]));
  const rows = defaultPosts().map((p): PostRow => {
    const record = records.get(p.id) ?? null;
    records.delete(p.id);
    const live = (record?.published as PostDoc | null) ?? p;
    return { id: p.id, live, doc: (record?.draft as PostDoc | null) ?? live, record, state: stateOf(record) };
  });
  for (const [id, record] of records) {
    const live = record.published as PostDoc | null;
    rows.push({ id, live, doc: ((record.draft ?? live) as PostDoc), record, state: stateOf(record) });
  }
  return rows.sort((a, b) => b.doc.date.localeCompare(a.doc.date) || a.doc.order - b.doc.order);
}

/** Сигнал за качество: избрана серия в „Предложения“, която вече я няма на сайта (скрита или махната) */
export async function missingFeatured(store: AdminStore): Promise<string[]> {
  const home = ((await store.content.get("home"))?.published ?? (await contentDocs()).home ?? null) as HomeBlocks | null;
  const picked = home?.offers.series ?? [];
  if (!picked.length) return [];
  const visible = new Set((await catalog.listSeries()).map((s) => s.slug));
  return picked.filter((slug) => !visible.has(slug));
}
