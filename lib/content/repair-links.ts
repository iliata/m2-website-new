/**
 * Поправка на връзките в текста на статия: за всяка `<a href>` решението идва отвън (остава, нов адрес или без
 * връзка). Чиста функция върху текста, без да пренарежда останалия HTML: сменя се само стойността на `href`, а при
 * махане на връзката текстът ѝ остава на мястото си. Ползва я `scripts/fix-blog-links.ts`.
 */
export type LinkDecision = { kind: "keep" } | { kind: "rewrite"; to: string } | { kind: "remove" };

export interface LinkChange {
  href: string;
  kind: "rewrite" | "remove";
  to?: string;
}

const ANCHOR = /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi;
const HREF = /(\bhref\s*=\s*)("([^"]*)"|'([^']*)')/i;

const decode = (x: string) => x.replace(/&amp;/g, "&");
const encode = (x: string) => x.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

export function repairLinks(html: string, decide: (href: string) => LinkDecision): { html: string; changes: LinkChange[] } {
  const changes: LinkChange[] = [];
  const out = html.replace(ANCHOR, (whole, attrs: string, inner: string) => {
    const m = HREF.exec(attrs);
    if (!m) return whole;
    const href = decode((m[3] ?? m[4] ?? "").trim());
    if (!href) return whole;
    const decision = decide(href);
    if (decision.kind === "keep") return whole;
    if (decision.kind === "remove") {
      changes.push({ href, kind: "remove" });
      return inner;
    }
    if (decision.to === href) return whole;
    changes.push({ href, kind: "rewrite", to: decision.to });
    return `<a${attrs.replace(HREF, (_h, lead: string) => `${lead}"${encode(decision.to)}"`)}>${inner}</a>`;
  });
  return { html: out, changes };
}
