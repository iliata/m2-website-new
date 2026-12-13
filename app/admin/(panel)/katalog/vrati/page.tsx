import type { Metadata } from "next";
import { Denied } from "@/components/admin/Denied";
import { doorAdminLine, doorAdminText as t } from "@/content/admin-doors";
import { DOOR_CONFIGURATOR_PATH, doorParamLabel } from "@/content/door-configurator";
import { showDay } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { discardDoorDraft, publishDoorData, revertDoorData, uploadDoorData } from "@/lib/doors/admin-actions";
import { readDoorDraft, readLastDoorUpload, readPublishedDoorData } from "@/lib/doors/admin-store";
import { sheetNames } from "@/lib/doors/import";
import { datasetReport, type DatasetReport } from "@/lib/doors/report";
import { loadDoorDataset } from "@/lib/doors/source";
import { priceLineIds } from "@/lib/doors/types";

export const metadata: Metadata = { title: "Конфигуратор на врати" };
export const dynamic = "force-dynamic";

const r = t.report;

/** Какво има и какво липсва в един набор: по колекции и общо. Само бройки, без цени. */
function Report({ report, id }: { report: DatasetReport; id: string }) {
  return (
    <div data-door-report={id}>
      <table className="ad-table ad-list">
        <thead>
          <tr>
            <th scope="col">{r.collection}</th>
            <th scope="col">{r.models}</th>
            <th scope="col">{r.priced}</th>
            <th scope="col">{r.sketched}</th>
            <th scope="col">{r.linked}</th>
          </tr>
        </thead>
        <tbody>
          {report.collections.map((c) => (
            <tr key={c.id} data-door-collection-row={c.id}>
              <th scope="row">{c.label}</th>
              <td>{c.models}</td>
              <td>{c.priced}</td>
              <td>{c.sketched}</td>
              <td>{c.linked ? r.yes : r.no}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="ad-dl ad-dl-tight">
        <dt>{r.id}</dt>
        <dd>{report.id}</dd>
        <dt>{r.options}</dt>
        <dd>{report.options}</dd>
        <dt>{r.rules}</dt>
        <dd>{report.rules}</dd>
        <dt>{r.covered}</dt>
        <dd>{report.covered.length ? report.covered.map((p) => doorParamLabel[p]).join(", ") : r.none}</dd>
        <dt>{r.prices}</dt>
        <dd>{priceLineIds.map((line) => `${doorAdminLine[line]}: ${r.priceRow(report.prices[line].base, report.prices[line].surcharge)}`).join(" · ")}</dd>
        <dt>{r.unpriced}</dt>
        <dd>{report.unpriced.length ? report.unpriced.join(", ") : r.none}</dd>
      </dl>
    </div>
  );
}

export default async function DoorDataPage() {
  const { user, denied } = await requirePage("catalog.read", "catalog.doors");
  if (denied) return <Denied />;
  if (!can(user.role, "doors.manage")) return <p className="ad-empty-line">{t.readOnly}</p>;
  const [live, published, draft, last] = await Promise.all([loadDoorDataset(), readPublishedDoorData(), readDoorDraft(), readLastDoorUpload()]);

  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.title}</h1>
          <p className="ad-muted">{t.lead}</p>
        </div>
        <a href={DOOR_CONFIGURATOR_PATH} target="_blank" rel="noopener" className="ad-btn">
          {t.open}
        </a>
      </header>

      {last && (
        <section id="rezultat" className="ad-card" aria-live="polite" data-door-upload-result={last.ok ? "ok" : "failed"} data-door-upload-at={last.at}>
          <h2 className="ad-h2">{last.ok ? t.result.ok : t.result.failed}</h2>
          <p className="ad-muted">
            {showDay(last.at.slice(0, 10))} · {last.files.join(", ")}
          </p>
          {last.errors.length > 0 && (
            <>
              <h3 className="ad-h3">{t.result.errors}</h3>
              <ul className="ad-errors">
                {last.errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {draft && (
        <section className="ad-card" aria-labelledby="door-draft" data-door-draft>
          <h2 id="door-draft" className="ad-h2">{t.draft.title}</h2>
          <p className="ad-muted">{t.draft.lead}</p>
          <p className="ad-small">
            {t.draft.files}: {draft.meta.files.join(", ")} · {showDay(draft.meta.at.slice(0, 10))}
          </p>
          <Report report={datasetReport(draft.dataset)} id="draft" />
          <div className="ad-actions">
            <form action={publishDoorData}>
              <button type="submit" className="ad-btn ad-btn-primary" data-door-publish>
                {t.draft.publish}
              </button>
            </form>
            <form action={discardDoorDraft}>
              <button type="submit" className="ad-btn" data-door-discard>
                {t.draft.discard}
              </button>
            </form>
          </div>
        </section>
      )}

      <section className="ad-card" aria-labelledby="door-live" data-door-live={published ? "uploaded" : "built-in"}>
        <h2 id="door-live" className="ad-h2">{t.current.title}</h2>
        <p className="ad-muted">
          {published ? t.current.uploaded(showDay(published.meta.at.slice(0, 10))) : t.current.builtIn}
          {live.demo ? ` · ${t.current.demo}` : ""}
        </p>
        <Report report={datasetReport(live)} id="live" />
        {published && (
          <form action={revertDoorData} className="ad-actions">
            <button type="submit" className="ad-btn" data-door-revert>
              {t.current.revert}
            </button>
            <span className="ad-small">{t.current.revertNote}</span>
          </form>
        )}
      </section>

      <section className="ad-card" aria-labelledby="door-upload">
        <h2 id="door-upload" className="ad-h2">{t.upload.title}</h2>
        <p className="ad-muted">{t.upload.lead}</p>
        <form action={uploadDoorData} className="ad-form" data-door-upload>
          <label className="ad-field">
            <span>{t.upload.field}</span>
            <input type="file" name="files" accept=".json,.csv,application/json,text/csv" multiple required />
          </label>
          <p className="ad-small">{t.upload.limit}</p>
          <button type="submit" className="ad-btn ad-btn-primary">
            {t.upload.submit}
          </button>
        </form>
      </section>

      <section className="ad-card" aria-labelledby="door-tables">
        <h2 id="door-tables" className="ad-h2">{t.tables.title}</h2>
        <p className="ad-muted">{t.tables.lead}</p>
        <ul className="ad-actions" data-door-tables>
          {sheetNames.map((sheet) => (
            <li key={sheet}>
              <a className="ad-link" href={`/admin/katalog/vrati/tablitsa?ime=${sheet}`} download={`${sheet}.csv`}>
                {sheet}.csv
              </a>
            </li>
          ))}
        </ul>
        <p className="ad-small">{t.tables.note}</p>
      </section>
    </>
  );
}
