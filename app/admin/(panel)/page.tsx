import Link from "next/link";
import { RetryButton } from "@/components/admin/RetryButton";
import { ContentCard } from "@/components/admin/content/ContentCard";
import { adminText } from "@/content/admin";
import { agentAdminText } from "@/content/admin-agent";
import { catalogAdminText, problemLabel } from "@/content/admin-catalog";
import { PROBLEM_KINDS, listHref as catalogHref, problemCounts } from "@/lib/admin/catalog/rows";
import { loadCatalog } from "@/lib/admin/catalog/view";
import { showDay, sofiaDay } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { siteListHref } from "@/lib/admin/site-inquiries/params";
import type { AdminStore } from "@/lib/admin/store/types";
import type { StaffUser } from "@/lib/admin/types";
import { overdueNewHours, type AdminInquiryQuery } from "@/lib/inquiries/admin-list";
import { inquiryStoreOrNull } from "@/lib/inquiries/agent-runtime";
import type { InquiryStore } from "@/lib/inquiries/store";

const t = adminText.dashboard;
const i = agentAdminText.dashboard;

type Count = { ok: true; value: number; note?: string; alert?: boolean } | { ok: false };

/** Брояч, който не се зареди, показва грешка, не нула (спецификацията §4) */
async function safe(fn: () => Promise<Omit<Extract<Count, { ok: true }>, "ok">>): Promise<Count> {
  try {
    return { ok: true, ...(await fn()) };
  } catch {
    return { ok: false };
  }
}

function Counter({ label, count, href, id }: { label: string; count: Count; href: string; id: string }) {
  if (!count.ok)
    return (
      <div className="ad-stat ad-stat-failed" role="group" aria-labelledby={id}>
        <p id={id} className="ad-stat-label">{label}</p>
        <p className="ad-stat-fail">{t.failed}</p>
        <RetryButton label={t.retry} />
      </div>
    );
  return (
    <Link href={href} className="ad-stat" data-alert={count.alert || undefined}>
      <span className="ad-stat-label">{label}</span>
      <span className="ad-stat-num">{count.value}</span>
      {count.note && <span className={count.alert ? "ad-stat-note ad-alert-text" : "ad-stat-note"}>{count.note}</span>}
    </Link>
  );
}

function Later({ title, text }: { title: string; text: string }) {
  return (
    <div className="ad-later">
      <p className="ad-later-title">
        {title} <span className="ad-soon">{t.later}</span>
      </p>
      <p className="ad-muted">{text}</p>
    </div>
  );
}

/** Броячите за качество: същите редове и същото смятане като на екрана „Качество“ и в списъка, който отварят */
async function Quality({ store }: { store: AdminStore }) {
  const q = catalogAdminText.dashboard;
  let counts: ReturnType<typeof problemCounts> | null = null;
  let drafts = 0;
  try {
    const { rows } = await loadCatalog(store);
    counts = problemCounts(rows);
    drafts = rows.filter((r) => r.hasDraft).length;
  } catch {
    counts = null;
  }
  return (
    <section className="ad-card" aria-labelledby="quality-title" data-quality>
      <h2 id="quality-title" className="ad-h2">
        <Link href="/admin/katalog/kachestvo">{q.quality}</Link>
      </h2>
      {counts ? (
        <>
          <p className="ad-muted">{q.qualityLead}</p>
          <ul className="ad-quality-row">
            {PROBLEM_KINDS.map((k) => (
              <li key={k}>
                <Link href={catalogHref({ problem: k })} className="ad-stat" data-kind={k} data-count={counts[k]}>
                  <span className="ad-stat-label">{problemLabel[k]}</span>
                  <span className="ad-stat-num">{counts[k]}</span>
                </Link>
              </li>
            ))}
            <li>
              <Link href={catalogHref({ chernova: true })} className="ad-stat" data-kind="drafts" data-count={drafts}>
                <span className="ad-stat-label">{q.drafts}</span>
                <span className="ad-stat-num">{drafts}</span>
              </Link>
            </li>
          </ul>
        </>
      ) : (
        <>
          <p className="ad-stat-fail">{t.failed}</p>
          <RetryButton label={t.retry} />
        </>
      )}
    </section>
  );
}

/** Броячите на запитванията четат истинските запитвания от формите на сайта (lib/inquiries), не примерни данни */
function inquiries(): InquiryStore {
  const store = inquiryStoreOrNull();
  if (!store) throw new Error("няма хранилище за запитвания");
  return store;
}
const total = async (q: AdminInquiryQuery) => (await inquiries().adminList({ ...q, limit: 1 })).total;

async function teamRows(staff: StaffUser[], overdue: NonNullable<AdminInquiryQuery["overdue"]>) {
  return Promise.all(
    staff
      .filter((s) => s.active && can(s.role, "inquiries.work"))
      .map(async (s) => ({
        s,
        active: await safe(async () => ({ value: await total({ status: "active", assignee: s.id }) })),
        overdue: await safe(async () => ({ value: await total({ assignee: s.id, overdue }) })),
      })),
  );
}

export default async function Dashboard() {
  const { user, store } = await requirePage("dashboard.view", "dashboard");
  const now = new Date();
  const today = sofiaDay(now);
  const works = can(user.role, "inquiries.work");
  const isOwner = user.role === "owner";

  const header = (
    <header className="ad-head">
      <div>
        <h1 className="ad-title">{t.title}</h1>
        <p className="ad-muted">{showDay(today)}</p>
      </div>
    </header>
  );

  if (!works) {
    return (
      <>
        {header}
        <p className="ad-lead">{t.editorLead}</p>
        <Quality store={store} />
        <ContentCard store={store} user={user} />
      </>
    );
  }

  const hours = overdueNewHours();
  const overdue = { now: now.toISOString(), hours };
  const [newCount, overdueCount, mineActive] = await Promise.all([
    safe(async () => {
      const value = await total({ status: "new", assignee: "none" });
      return { value, note: value ? undefined : i.allCalm };
    }),
    // напомнянето: запитванията, които още са „Ново“ след срока за първа реакция
    safe(async () => {
      const value = await total({ overdue });
      return { value, note: value ? i.overdueNote(hours) : i.noneOverdue, alert: value > 0 };
    }),
    isOwner ? Promise.resolve(null) : safe(async () => ({ value: await total({ status: "active", assignee: user.id }) })),
  ]);
  const team = isOwner ? await teamRows(await store.staff.list(), overdue) : [];
  const cell = (c: Count, href: string) => (c.ok ? <Link href={href}>{c.value}</Link> : <span className="ad-alert-text">{t.failed}</span>);

  return (
    <>
      {header}
      <section aria-label={i.countersLabel} className="ad-stats" data-inquiry-counters>
        <Counter id="c-new" label={i.unclaimed} count={newCount} href={siteListHref({ status: "new", assignee: "none" })} />
        <Counter id="c-overdue" label={i.overdue} count={overdueCount} href={siteListHref({ overdue: true })} />
        {mineActive && <Counter id="c-mine" label={i.mine} count={mineActive} href={siteListHref({ status: "active", assignee: "me" })} />}
      </section>

      {isOwner && (
        <section className="ad-card" aria-labelledby="team-title" data-team>
          <h2 id="team-title" className="ad-h2">{i.team}</h2>
          <table className="ad-table ad-table-compact">
            <thead>
              <tr>
                <th scope="col">{i.teamCols.person}</th>
                <th scope="col" className="ad-num">{i.teamCols.active}</th>
                <th scope="col" className="ad-num">{i.teamCols.overdue}</th>
              </tr>
            </thead>
            <tbody>
              {team.map((r) => (
                <tr key={r.s.id} data-staff={r.s.id}>
                  <th scope="row">{r.s.name}</th>
                  <td className="ad-num">{cell(r.active, siteListHref({ status: "active", assignee: r.s.id }))}</td>
                  <td className="ad-num">{cell(r.overdue, siteListHref({ assignee: r.s.id, overdue: true }))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {isOwner && <Quality store={store} />}
      {isOwner && <ContentCard store={store} user={user} />}
      {isOwner && (
        <div className="ad-later-grid">
          <Later title={t.proposals} text={t.proposalsText} />
        </div>
      )}
    </>
  );
}
