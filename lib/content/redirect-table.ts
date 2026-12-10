/**
 * Таблицата на пренасочванията (301): старите адреси от m2-bg.com (`data/redirects.json`, само за четене) плюс
 * публикуваното от панела (`redirects-published.json`): нова цел, записано решение без цел, или ново пренасочване
 * при смяна на адреса на статия. Чисти функции: ползват ги proxy.ts, проверката на връзките и тестовете.
 */
import type { RedirectDoc } from "./types";

/** новите страници, към които старите адреси вече водят (останалите чакат своята фаза) */
export const READY = /^\/(?:$|\?|(?:podove|steni|vrati|banya|navan|za-profesionalisti|pomoshtnik|obekti|blog|za-nas|stranitsi|uslugi|kontakti|obshti-uslovia|politika-za-poveritelnost|kategorii)(?:[/?]|$))/;

export const PAGE = ":page(\\d+)";
const escapeRe = (x: string) => x.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");

/** специалният стар адрес на целия каталог */
const SPECIAL: Record<string, string> = { "/bg/4/produkti.htm": "/produkti" };

export interface RedirectTable {
  exact: Map<string, string>;
  patterns: { from: string; re: RegExp; to: string }[];
  /** записаните решения без цел (адресът остава 404 нарочно) */
  decided: Set<string>;
}

export interface BaseRedirect {
  from: string;
  to: string;
}

export function buildRedirectTable(base: readonly BaseRedirect[], overrides: readonly RedirectDoc[] = []): RedirectTable {
  const exact = new Map<string, string>();
  const pattern = new Map<string, string>();
  for (const r of base) {
    if (!READY.test(r.to)) continue;
    if (r.from.includes(PAGE)) pattern.set(r.from, r.to);
    else exact.set(r.from, r.to);
  }
  // специалният адрес надделява над стария списък, както досега
  for (const [from, to] of Object.entries(SPECIAL)) exact.set(from, to);
  const decided = new Set<string>();
  // публикуваното от панела надделява над стария списък
  for (const o of overrides) {
    const target = pattern.has(o.from) || o.from.includes(PAGE) ? pattern : exact;
    if (o.to) {
      target.set(o.from, o.to);
      decided.delete(o.from);
    } else {
      target.delete(o.from);
      decided.add(o.from);
    }
  }
  // без вериги: целта, която сама е пренасочена (статия с нов адрес), се заменя с крайната цел
  const final = (to: string) => {
    const seen = new Set<string>();
    let at = to;
    for (let i = 0; i < 5; i++) {
      const next = exact.get(at.split(/[?#]/)[0]);
      if (!next || seen.has(next) || next === at) break;
      seen.add(at);
      at = next;
    }
    return at;
  };
  for (const [from, to] of exact) exact.set(from, final(to));
  for (const [from, to] of pattern) pattern.set(from, final(to));
  const patterns = [...pattern].map(([from, to]) => ({ from, re: new RegExp(`^${from.split(PAGE).map(escapeRe).join("\\d+")}$`), to }));
  return { exact, patterns, decided };
}

/** Целта за адрес или null. Както преди: точният адрес, после разкодираният, после шаблоните със страница. */
export function resolveRedirect(table: RedirectTable, pathname: string): string | null {
  let to = table.exact.get(pathname);
  if (!to) {
    try {
      to = table.exact.get(decodeURI(pathname));
    } catch {}
  }
  if (to) return to;
  if (table.decided.has(pathname)) return null;
  return table.patterns.find((p) => p.re.test(pathname))?.to ?? null;
}
