/**
 * „Провери връзките“: всеки стар адрес и целта му, после вътрешните връзки на публикуваните страници. Само по
 * таблицата на адресите на новия сайт (lib/content/routes.ts) и таблицата на пренасочванията: нито една заявка по
 * мрежата, никога към m2-bg.com или друг сайт. Чисти функции: подават им се таблиците, затова се тестват лесно.
 *
 * Видове проблеми: `missing` (целта я няма), `loop` (кръг), `chain` (целта пак пренасочва), `error` (грешка при
 * проверката), `home` (масово към началната без записано решение).
 */
import { PAGE, resolveRedirect, type BaseRedirect, type RedirectTable } from "@/lib/content/redirect-table";
import type { RouteAnswer } from "@/lib/content/routes";
import type { RedirectDoc } from "@/lib/content/types";
import type { LinkProblem } from "./types";

export interface LinkCheckInput {
  base: readonly BaseRedirect[];
  overrides: readonly RedirectDoc[];
  table: RedirectTable;
  resolve: (path: string) => RouteAnswer;
  /** само пътят (lib/content/routes.ts, pathOnly) */
  pathOf: (href: string) => string | null;
  /** записаните решения за старите адреси, които водят към началната (content/redirect-decisions.ts) */
  homeDecisions: Readonly<Record<string, string>>;
  /** вътрешните връзки на публикуваните страници: страница → адреси */
  pages: { path: string; links: string[] }[];
}

export interface LinkCheckResult {
  /** брой проверени стари адреси и връзки */
  count: number;
  problems: LinkProblem[];
}

/** пример за шаблон със страница: /bg/38/:page(\d+)/laminat.htm → /bg/38/2/laminat.htm */
export const sampleOf = (from: string) => from.split(PAGE).join("2");

/** Следва целта: страница (200), пренасочване на страницата (308) или пак стар адрес (верига, кръг) */
function follow(target: string, input: LinkCheckInput, start: string): { kind: LinkProblem["kind"] | null; detail: string } {
  const seen = new Set<string>([start]);
  let to = target;
  for (let hop = 0; hop < 10; hop++) {
    const path = input.pathOf(to);
    if (path === null) return { kind: "error", detail: to };
    if (seen.has(path)) return { kind: "loop", detail: [...seen, path].join(" → ") };
    const answer = input.resolve(path);
    if (answer.status === 200) return { kind: hop === 0 ? null : "chain", detail: hop === 0 ? "" : [...seen, path].join(" → ") };
    if (answer.status === 308) {
      seen.add(path);
      to = answer.to;
      continue;
    }
    const next = resolveRedirect(input.table, path);
    if (!next) return { kind: "missing", detail: path };
    seen.add(path);
    to = next;
  }
  return { kind: "loop", detail: [...seen].join(" → ") };
}

export function checkLinks(input: LinkCheckInput): LinkCheckResult {
  const problems: LinkProblem[] = [];
  const decided = new Map(input.overrides.map((o) => [o.from, o]));
  const sources = new Map<string, string | null>();
  for (const r of input.base) sources.set(r.from, r.to);
  for (const o of input.overrides) sources.set(o.from, o.to);
  let count = 0;

  for (const [from, rawTo] of sources) {
    count++;
    try {
      const probe = from.includes(PAGE) ? sampleOf(from) : from;
      const to = resolveRedirect(input.table, probe) ?? (decided.get(from)?.to === null ? null : rawTo);
      if (to === null) continue; // записано решение: адресът остава без нова страница
      const target = input.pathOf(to);
      if (target === "/" && !input.homeDecisions[from]) {
        problems.push({ kind: "home", from, to, where: "redirect", detail: "" });
        continue;
      }
      const res = follow(to, input, probe);
      if (res.kind) problems.push({ kind: res.kind, from, to, where: "redirect", detail: res.detail });
    } catch (err) {
      problems.push({ kind: "error", from, to: rawTo, where: "redirect", detail: err instanceof Error ? err.message : String(err) });
    }
  }

  for (const page of input.pages) {
    for (const href of new Set(page.links)) {
      const path = input.pathOf(href);
      if (path === null) continue; // външна връзка, телефон или имейл: не се проверява
      count++;
      try {
        const answer = input.resolve(path);
        if (answer.status === 200) continue;
        if (answer.status === 308) {
          problems.push({ kind: "chain", from: page.path, to: href, where: "page", detail: answer.to });
          continue;
        }
        const next = resolveRedirect(input.table, path);
        if (next) {
          const res = follow(next, input, path);
          problems.push({ kind: res.kind === "missing" || res.kind === "loop" ? res.kind : "chain", from: page.path, to: href, where: "page", detail: next });
        } else problems.push({ kind: "missing", from: page.path, to: href, where: "page", detail: "" });
      } catch (err) {
        problems.push({ kind: "error", from: page.path, to: href, where: "page", detail: err instanceof Error ? err.message : String(err) });
      }
    }
  }
  return { count, problems };
}

/** Адресите от `href="…"` в HTML (без `mailto:`, `tel:` и котви) */
export function linksIn(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/\bhref\s*=\s*("([^"]*)"|'([^']*)')/gi)) {
    const href = (m[2] ?? m[3] ?? "").trim().replace(/&amp;/g, "&");
    if (!href || href.startsWith("#") || /^(mailto|tel|javascript):/i.test(href)) continue;
    out.push(href);
  }
  return out;
}
