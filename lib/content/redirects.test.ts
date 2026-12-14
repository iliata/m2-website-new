/**
 * Пренасочванията и проверката на връзките: таблицата дава същото като старото proxy.ts за всичките 8096 адреса,
 * публикуваното от панела надделява, веригите се изправят, а проверката различава липсваща цел, кръг, верига,
 * грешка и масово към началната. Без мрежа: само таблици.
 */
import { describe, expect, it } from "vitest";
import redirects from "@/data/redirects.json";
import { homeRedirectDecisions } from "@/content/redirect-decisions";
import { checkLinks, linksIn, sampleOf } from "@/lib/admin/content/links";
import { PAGE, READY, buildRedirectTable, resolveRedirect, type BaseRedirect } from "./redirect-table";
import type { RouteAnswer } from "./routes";

const base = redirects as BaseRedirect[];

/** старата логика на proxy.ts (преди панела), за сравнение */
const exact = new Map<string, string>();
const patterns: { re: RegExp; to: string }[] = [];
const esc = (x: string) => x.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");
for (const r of base) {
  if (!READY.test(r.to)) continue;
  if (r.from.includes(PAGE)) patterns.push({ re: new RegExp(`^${r.from.split(PAGE).map(esc).join("\\d+")}$`), to: r.to });
  else exact.set(r.from, r.to);
}
function oldProxy(pathname: string): string | null {
  if (pathname === "/bg/4/produkti.htm") return "/produkti";
  let to = exact.get(pathname);
  if (!to) {
    try {
      to = exact.get(decodeURI(pathname));
    } catch {}
  }
  to ??= patterns.find((p) => p.re.test(pathname))?.to;
  return to ?? null;
}

describe("таблицата на пренасочванията", () => {
  const table = buildRedirectTable(base);
  it("без публикувано от панела: същото като старото proxy.ts за всеки стар адрес", () => {
    let checked = 0;
    for (const r of base) {
      const probe = r.from.includes(PAGE) ? sampleOf(r.from) : r.from;
      expect(resolveRedirect(table, probe), probe).toBe(oldProxy(probe));
      checked++;
    }
    // 8 096 от стария сайт + 8 за махнатите страници „По помещение“ (DECISIONS.md № 54) + 12 за четирите празни
    // категории от менюто на стария сайт (масивен паркет, Elsa, Grafi, Wood — решение № 88) + 59 за новите продукти
    // от стария сайт (№ 143) + 1 за адреса на архивирания продукт на новия сайт (№ 142)
    expect(checked).toBe(8176);
    // целите са същите, затова и пренасочването на изправената верига няма какво да смени
  }, 30_000);
  it("старите адреси без съвпадение остават 404", () => {
    expect(resolveRedirect(table, "/bg/nyama-takav-adres.htm")).toBeNull();
    expect(resolveRedirect(table, "/bg/4/produkti.htm")).toBe("/produkti");
  });
  it("публикуваното надделява: нова цел и решение без цел", () => {
    const from = base.find((r) => !r.from.includes(PAGE))!.from;
    const t2 = buildRedirectTable(base, [{ from, to: "/uslugi", decision: "" }]);
    expect(resolveRedirect(t2, from)).toBe("/uslugi");
    const t3 = buildRedirectTable(base, [{ from, to: null, decision: "Нарочно без нова страница" }]);
    expect(resolveRedirect(t3, from)).toBeNull();
  });
  it("смяна на адреса на статия: старият адрес на m2-bg.com води направо към новия (без верига)", () => {
    const old = base.find((r) => r.to.startsWith("/blog/"))!;
    const t4 = buildRedirectTable(base, [{ from: old.to, to: "/blog/nov-adres", decision: "" }]);
    expect(resolveRedirect(t4, old.to)).toBe("/blog/nov-adres");
    expect(resolveRedirect(t4, old.from)).toBe("/blog/nov-adres");
  });
});

describe("„Провери връзките“", () => {
  const pages = new Set(["/", "/uslugi", "/blog", "/blog/a", "/podove/laminat"]);
  const resolve = (p: string): RouteAnswer => (pages.has(p) ? { status: 200 } : p === "/podove/drug/seriya" ? { status: 308, to: "/podove/laminat" } : { status: 404 });
  const pathOf = (h: string) => (h.startsWith("/") ? h.split(/[?#]/)[0] : null);
  const run = (b: BaseRedirect[], overrides: { from: string; to: string | null; decision: string }[] = [], links: { path: string; links: string[] }[] = []) => {
    const table = buildRedirectTable(b, overrides);
    return checkLinks({ base: b, overrides, table, resolve, pathOf, homeDecisions: homeRedirectDecisions, pages: links });
  };
  it("всичко наред: без проблеми", () => {
    const r = run([{ from: "/bg/1/a.htm", to: "/uslugi" }, { from: "/bg", to: "/" }]);
    expect(r.problems).toEqual([]);
    expect(r.count).toBe(2);
  });
  it("липсваща цел", () => {
    expect(run([{ from: "/bg/1/a.htm", to: "/nyama" }]).problems.map((p) => p.kind)).toEqual(["missing"]);
  });
  it("верига: целта сама пренасочва (308 на серия в друга категория)", () => {
    expect(run([{ from: "/bg/1/a.htm", to: "/podove/drug/seriya" }]).problems.map((p) => p.kind)).toEqual(["chain"]);
  });
  it("кръг: два адреса един към друг", () => {
    const r = run([], [
      { from: "/blog/x", to: "/blog/y", decision: "" },
      { from: "/blog/y", to: "/blog/x", decision: "" },
    ]);
    expect(r.problems.map((p) => p.kind)).toContain("loop");
  });
  it("масово към началната без решение; записаното решение не е проблем", () => {
    const r = run([{ from: "/bg/77/staro.htm", to: "/" }, { from: "/bg/index.htm", to: "/" }]);
    expect(r.problems.map((p) => [p.kind, p.from])).toEqual([["home", "/bg/77/staro.htm"]]);
  });
  it("решение без цел не е проблем", () => {
    expect(run([{ from: "/bg/1/a.htm", to: "/nyama" }], [{ from: "/bg/1/a.htm", to: null, decision: "Нарочно" }]).problems).toEqual([]);
  });
  it("грешка при проверката", () => {
    const r = checkLinks({ base: [{ from: "/bg/1/a.htm", to: "/uslugi" }], overrides: [], table: buildRedirectTable([{ from: "/bg/1/a.htm", to: "/uslugi" }]), resolve: () => { throw new Error("счупено"); }, pathOf, homeDecisions: {}, pages: [] });
    expect(r.problems.map((p) => p.kind)).toEqual(["error"]);
  });
  it("вътрешните връзки на страниците: липсваща, през пренасочване, външните не се проверяват", () => {
    const r = run([{ from: "/bg/1/a.htm", to: "/uslugi" }], [], [{ path: "/za-nas", links: ["/uslugi", "/nyama", "/bg/1/a.htm", "https://example.com/x", "mailto:a@b.bg"] }]);
    const page = r.problems.filter((p) => p.where === "page");
    expect(page.map((p) => [p.kind, p.to])).toEqual([
      ["missing", "/nyama"],
      ["chain", "/bg/1/a.htm"],
    ]);
  });
  it("връзките от HTML: без котви, телефони и имейли", () => {
    expect(linksIn(`<a href="/uslugi">a</a> <a href='#x'>b</a> <a href="tel:+359">c</a> <a href="/blog/a?x=1&amp;y=2">d</a>`)).toEqual(["/uslugi", "/blog/a?x=1&y=2"]);
  });
});
