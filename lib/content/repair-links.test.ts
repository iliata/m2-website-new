import { describe, expect, it } from "vitest";
import { repairLinks, type LinkDecision } from "./repair-links";

const decide = (map: Record<string, LinkDecision>) => (href: string) => map[href] ?? { kind: "keep" as const };

describe("поправка на връзките в статия", () => {
  it("сменя само адреса; останалите атрибути и текстът остават", () => {
    const html = '<p>Вижте <a class="x" href="/produkti/star" title="т">паркета <b>Дъб</b></a>.</p>';
    const res = repairLinks(html, decide({ "/produkti/star": { kind: "rewrite", to: "/podove/parket/nov?tsvyat=a&b=1" } }));
    expect(res.html).toBe('<p>Вижте <a class="x" href="/podove/parket/nov?tsvyat=a&amp;b=1" title="т">паркета <b>Дъб</b></a>.</p>');
    expect(res.changes).toEqual([{ href: "/produkti/star", kind: "rewrite", to: "/podove/parket/nov?tsvyat=a&b=1" }]);
  });

  it("без съответствие: връзката се маха, текстът остава", () => {
    const html = "<p>Модел <a href='/produkti/nyama'><strong>Трева</strong> 600</a> е в шоурума.</p>";
    const res = repairLinks(html, decide({ "/produkti/nyama": { kind: "remove" } }));
    expect(res.html).toBe("<p>Модел <strong>Трева</strong> 600 е в шоурума.</p>");
    expect(res.changes).toEqual([{ href: "/produkti/nyama", kind: "remove" }]);
  });

  it("не пипа външни връзки, телефони, котви и връзки без адрес", () => {
    const html = '<a href="https://primer.test">а</a><a href="tel:+359885000001">б</a><a name="k">в</a><a href="/blog">г</a>';
    const res = repairLinks(html, () => ({ kind: "keep" }));
    expect(res.html).toBe(html);
    expect(res.changes).toEqual([]);
  });

  it("няколко връзки в един текст се решават поотделно", () => {
    const html = '<a href="/a">1</a> <a href="/b">2</a> <a href="/a">3</a>';
    const res = repairLinks(html, decide({ "/a": { kind: "remove" }, "/b": { kind: "rewrite", to: "/c" } }));
    expect(res.html).toBe('1 <a href="/c">2</a> 3');
    expect(res.changes).toHaveLength(3);
  });

  it("същата цел не се брои за промяна", () => {
    const res = repairLinks('<a href="/a">1</a>', () => ({ kind: "rewrite", to: "/a" }));
    expect(res.changes).toEqual([]);
  });
});
