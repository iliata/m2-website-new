import type { Metadata } from "next";
import { Denied } from "@/components/admin/Denied";
import { RunCheck } from "@/components/admin/content/RunCheck";
import { contentAdminText as t, problemLabel } from "@/content/admin-content";
import { showTime } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { sitemapEntries } from "@/lib/content/sitemap";

export const metadata: Metadata = { title: t.sitemap.title };

const s = t.sitemap;

function kindOf(path: string): keyof typeof s.kinds {
  if (path.startsWith("/blog/")) return "blog";
  if (path.startsWith("/pomeshtenia/")) return "rooms";
  const parts = path.split("/").filter(Boolean);
  if (parts.length === 3 && !["kategorii", "stranitsi", "vizualizator"].includes(parts[0])) return "series";
  if (/^\/(podove|steni|vrati|banya|navan|za-profesionalisti)(\/|$)/.test(path)) return "catalog";
  return "page";
}

/** Картата на сайта: колко адреса има, кога е последната успешна проверка и кои адреси имат проблем. */
export default async function SitemapPage() {
  const { store, denied } = await requirePage("redirects.read", "sitemap.view");
  if (denied) return <Denied />;
  const [entries, runs] = await Promise.all([sitemapEntries(), store.content.runs("sitemap", 10)]);
  const lastOk = runs.find((r) => r.ok);
  const last = runs[0];
  const counts = new Map<string, number>();
  for (const e of entries) counts.set(kindOf(e.path), (counts.get(kindOf(e.path)) ?? 0) + 1);
  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{s.title}</h1>
          <p className="ad-muted">{s.lead}</p>
        </div>
        <a href="/sitemap.xml" target="_blank" rel="noopener" className="ad-btn ad-btn-quiet">{s.open}</a>
      </header>
      <dl className="ad-stats">
        <div className="ad-stat"><dt className="ad-stat-label">{s.count}</dt><dd className="ad-stat-num" data-testid="sitemap-count">{entries.length}</dd></div>
        <div className="ad-stat"><dt className="ad-stat-label">{s.lastOk}</dt><dd className="ad-stat-note">{lastOk ? showTime(lastOk.at) : s.never}</dd></div>
        <div className="ad-stat"><dt className="ad-stat-label">{s.errors}</dt><dd className="ad-stat-num">{last ? last.problems.length : "—"}</dd></div>
      </dl>
      <section className="ad-card" aria-labelledby="sm-run">
        <h2 id="sm-run" className="ad-h2">{s.run}</h2>
        <RunCheck kind="sitemap" />
        {last && (
          <>
            <h3 className="ad-h3">{s.errorsTitle}</h3>
            {last.problems.length === 0 ? (
              <p className="ad-empty-line">{s.noErrors}</p>
            ) : (
              <ul className="ad-plain-list">
                {last.problems.slice(0, 200).map((p, i) => (
                  <li key={i}><span className="ad-chip" data-state={p.kind}>{problemLabel[p.kind]}</span> <span className="ad-code">{p.from}</span>{p.to ? ` → ${p.to}` : ""}{p.detail ? ` (${p.detail})` : ""}</li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
      <section className="ad-card" aria-labelledby="sm-kinds">
        <h2 id="sm-kinds" className="ad-h2">{s.groups}</h2>
        <dl className="ad-dl ad-dl-tight">
          {(Object.keys(s.kinds) as (keyof typeof s.kinds)[]).map((k) => (
            <div key={k}>
              <dt>{s.kinds[k]}</dt>
              <dd>{counts.get(k) ?? 0}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
