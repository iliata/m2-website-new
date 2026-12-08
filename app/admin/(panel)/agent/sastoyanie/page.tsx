import type { Metadata } from "next";
import { Denied } from "@/components/admin/Denied";
import { agentAdminText, agentHealthLabel, agentJobResultLabel } from "@/content/admin-agent";
import { showTime } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { getAgentStatusStore } from "@/lib/agent-status/runtime";
import { agentHealth, agentOfflineMinutes, agentStatusRetentionDays } from "@/lib/agent-status/store";
import type { AgentStatusSnapshot } from "@/lib/agent-status/types";

export const metadata: Metadata = { title: "Състояние на агента" };

const t = agentAdminText.status;
const HISTORY_ROWS = 20;

const spend = (s: AgentStatusSnapshot) => `${s.dailyModelSpend.amount.toLocaleString("bg-BG", { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ${s.dailyModelSpend.currency}`;
const failedOf = (s: AgentStatusSnapshot) => s.jobs.filter((j) => j.result === "failed").map((j) => j.name);

/** Каквото агентът „Сийка“ сам съобщава (M4, R4). Само за собственика. Сайтът не вика агента. */
export default async function AgentStatusPage() {
  const { denied } = await requirePage("agent.status", "agent.status");
  if (denied) return <Denied />;

  const store = getAgentStatusStore();
  const [latest, history] = store ? await Promise.all([store.latest(), store.history(HISTORY_ROWS)]) : [null, []];
  const limit = agentOfflineMinutes();
  const view = agentHealth(latest, new Date(), limit);

  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.title}</h1>
          <p className="ad-muted">{t.lead}</p>
        </div>
      </header>

      <section className="ad-card ad-agent-state" data-agent-health={view.health} aria-labelledby="ag-state">
        <h2 id="ag-state" className="ad-h2">
          <span className="ad-agent-dot" aria-hidden="true" />
          {agentHealthLabel[view.health]}
        </h2>
        {view.health === "never" && <p className="ad-muted">{t.never}</p>}
        {view.health === "offline" && (
          <p role="alert" className="ad-alert-text">
            {t.offline(view.minutesSince ?? 0, limit)} <span className="ad-muted ad-small">{t.offlineNote(limit)}</span>
          </p>
        )}
        {view.health === "unwell" && <p role="alert" className="ad-alert-text">{t.unwell}</p>}
        {view.failedJobs.length > 0 && (
          <p role="alert" className="ad-alert-text" data-failed-jobs>{t.failedJobs(view.failedJobs)}</p>
        )}
      </section>

      {latest && (
        <>
          <section className="ad-card" aria-labelledby="ag-latest">
            <h2 id="ag-latest" className="ad-h2">{t.latest}</h2>
            <dl className="ad-dl">
              <dt>{t.received}</dt>
              <dd>{showTime(latest.receivedAt)}</dd>
              <dt>{t.since}</dt>
              <dd data-since>{t.duration(view.minutesSince ?? 0)}</dd>
              <dt>{t.version}</dt>
              <dd className="ad-code">{latest.agentVersion}</dd>
              <dt>{t.alive}</dt>
              <dd className={latest.alive ? undefined : "ad-alert-text"}>{latest.alive ? t.yes : t.no}</dd>
              <dt>{t.backup}</dt>
              <dd>{latest.lastBackupAt ? showTime(latest.lastBackupAt) : <span className="ad-muted">{t.backupNone}</span>}</dd>
              <dt>{t.spend}</dt>
              <dd>{spend(latest)}</dd>
              <dt>{t.errors}</dt>
              <dd className={latest.errorsSinceLastSnapshot > 0 ? "ad-alert-text" : undefined}>{latest.errorsSinceLastSnapshot}</dd>
              {latest.errorCodes && latest.errorCodes.length > 0 && (
                <>
                  <dt>{t.errorCodes}</dt>
                  <dd className="ad-code">{latest.errorCodes.join(", ")}</dd>
                </>
              )}
            </dl>
          </section>

          <section className="ad-card" aria-labelledby="ag-jobs">
            <h2 id="ag-jobs" className="ad-h2">{t.jobs}</h2>
            {latest.jobs.length === 0 ? (
              <p className="ad-muted">{t.noJobs}</p>
            ) : (
              <table className="ad-table ad-list ad-table-compact">
                <thead>
                  <tr>
                    <th scope="col">{t.jobCols.name}</th>
                    <th scope="col">{t.jobCols.lastRun}</th>
                    <th scope="col">{t.jobCols.result}</th>
                    <th scope="col">{t.jobCols.code}</th>
                  </tr>
                </thead>
                <tbody>
                  {latest.jobs.map((job) => (
                    <tr key={job.name} data-late={job.result === "failed" || undefined} data-job-result={job.result}>
                      <th scope="row" data-label={t.jobCols.name} className="ad-code">{job.name}</th>
                      <td data-label={t.jobCols.lastRun}>{job.lastRunAt ? showTime(job.lastRunAt) : <span className="ad-muted">{t.neverRun}</span>}</td>
                      <td data-label={t.jobCols.result} className={job.result === "failed" ? "ad-alert-text" : undefined}>{agentJobResultLabel[job.result]}</td>
                      <td data-label={t.jobCols.code} className="ad-code">{job.errorCode ?? <span className="ad-muted">{t.noFailed}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="ad-card" aria-labelledby="ag-history">
            <h2 id="ag-history" className="ad-h2">{t.history}</h2>
            <p className="ad-muted ad-small">{t.historyNote(agentStatusRetentionDays)}</p>
            <table className="ad-table ad-list ad-table-compact">
              <thead>
                <tr>
                  <th scope="col">{t.historyCols.received}</th>
                  <th scope="col">{t.historyCols.alive}</th>
                  <th scope="col">{t.historyCols.errors}</th>
                  <th scope="col">{t.historyCols.spend}</th>
                  <th scope="col">{t.historyCols.failed}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((s, i) => {
                  const failed = failedOf(s);
                  const bad = !s.alive || failed.length > 0;
                  return (
                    <tr key={`${s.receivedAt}-${i}`} data-late={bad || undefined}>
                      <th scope="row" data-label={t.historyCols.received}>{showTime(s.receivedAt)}</th>
                      <td data-label={t.historyCols.alive} className={s.alive ? undefined : "ad-alert-text"}>{s.alive ? t.yes : t.no}</td>
                      <td data-label={t.historyCols.errors}>{s.errorsSinceLastSnapshot}</td>
                      <td data-label={t.historyCols.spend}>{spend(s)}</td>
                      <td data-label={t.historyCols.failed} className={failed.length ? "ad-alert-text ad-code" : undefined}>{failed.length ? failed.join(", ") : <span className="ad-muted">{t.noFailed}</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </>
      )}
    </>
  );
}
