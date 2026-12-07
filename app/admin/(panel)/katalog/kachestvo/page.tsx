import type { Metadata } from "next";
import Link from "next/link";
import { Denied } from "@/components/admin/Denied";
import { catalogAdminText, problemHelp, problemLabel } from "@/content/admin-catalog";
import { PROBLEM_KINDS, listHref, problemCounts, problemFix } from "@/lib/admin/catalog/rows";
import { loadCatalog } from "@/lib/admin/catalog/view";
import { requirePage } from "@/lib/admin/guard";

export const metadata: Metadata = { title: "Качество" };

const t = catalogAdminText.quality;

/** Сериите с пропуск. Числото и списъкът, който отваря, се смятат от едни и същи редове (lib/admin/catalog/rows.ts). */
export default async function QualityPage() {
  const { store, denied } = await requirePage("catalog.read", "catalog.quality");
  if (denied) return <Denied />;
  const { rows } = await loadCatalog(store);
  const counts = problemCounts(rows);
  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.title}</h1>
          <p className="ad-muted">{t.lead}</p>
        </div>
      </header>
      <ul className="ad-quality">
        {PROBLEM_KINDS.map((kind) => {
          const first = rows.find((r) => r.problems.includes(kind));
          return (
            <li key={kind} className="ad-card ad-quality-item" data-kind={kind}>
              <h2 className="ad-h2">{problemLabel[kind]}</h2>
              <p className="ad-muted">{problemHelp[kind]}</p>
              <p>
                <Link href={listHref({ problem: kind })} className="ad-quality-num" data-count={counts[kind]}>
                  {t.countSeries(counts[kind])}
                </Link>
              </p>
              {first ? (
                <div className="ad-form-buttons">
                  <Link href={`/admin/katalog/serii/${first.series.slug}?razdel=${problemFix[kind].tab}&popravka=${kind}`} className="ad-btn ad-btn-primary">{t.fixNext}</Link>
                  <Link href={listHref({ problem: kind })} className="ad-link">{t.open}</Link>
                </div>
              ) : (
                <p className="ad-empty-line">{t.clean}</p>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
