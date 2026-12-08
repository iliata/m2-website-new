import Link from "next/link";
import { RetryButton } from "@/components/admin/RetryButton";
import { ContentCard } from "@/components/admin/content/ContentCard";
import { adminText } from "@/content/admin";
import { catalogAdminText, problemLabel } from "@/content/admin-catalog";
import { PROBLEM_KINDS, listHref as catalogHref, problemCounts } from "@/lib/admin/catalog/rows";
import { loadCatalog } from "@/lib/admin/catalog/view";
import { isLateUnclaimed, showDay, sofiaDay } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { listHref } from "@/lib/admin/inquiries/params";
import { can } from "@/lib/admin/permissions";
import type { AdminStore } from "@/lib/admin/store/types";
import type { StaffUser } from "@/lib/admin/types";

const t = adminText.dashboard;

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

async function unclaimed(store: AdminStore, now: Date): Promise<Count> {
  return safe(async () => {
    const { rows, total } = await store.inquiries.list({ status: "new", assignee: "none", today: sofiaDay(now), now: now.toISOString(), limit: 1000 });
    const late = rows.filter((r) => isLateUnclaimed(r.createdAt, now.toISOString())).length;
    return { value: total, note: late ? t.lateCount(late) : total ? undefined : t.allCalm, alert: late > 0 };
  });
}

async function teamRows(store: AdminStore, staff: StaffUser[], today: string, now: Date) {
  return Promise.all(
    staff
      .filter((s) => s.active && can(s.role, "inquiries.work"))
      .map(async (s) => ({
        s,
        today: await safe(async () => ({ value: await store.tasks.count({ due: "today", assigneeId: s.id, today }) })),
        overdue: await safe(async () => ({ value: await store.tasks.count({ due: "overdue", assigneeId: s.id, today }) })),
        active: await safe(async () => ({ value: (await store.inquiries.list({ status: "active", assignee: s.id, today, now: now.toISOString(), limit: 1 })).total })),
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

  const mine = isOwner ? undefined : user.id;
  const [newCount, todayCount, overdueCount, mineActive] = await Promise.all([
    unclaimed(store, now),
    safe(async () => ({ value: await store.tasks.count({ due: "today", assigneeId: mine, today }) })),
    safe(async () => {
      const value = await store.tasks.count({ due: "overdue", assigneeId: mine, today });
      return { value, alert: value > 0 };
    }),
    isOwner ? Promise.resolve(null) : safe(async () => ({ value: (await store.inquiries.list({ status: "active", assignee: user.id, today, now: now.toISOString(), limit: 1 })).total })),
  ]);
  const team = isOwner ? await teamRows(store, await store.staff.list(), today, now) : [];
  const me = isOwner ? "" : "me";
  const cell = (c: Count, href: string) => (c.ok ? <Link href={href}>{c.value}</Link> : <span className="ad-alert-text">{t.failed}</span>);

  return (
    <>
      {header}
      <section aria-label="Броячи" className="ad-stats">
        <Counter id="c-new" label={t.unclaimed} count={newCount} href={listHref({ status: "new", assignee: "none" })} />
        <Counter id="c-today" label={isOwner ? t.today : t.todayMine} count={todayCount} href={listHref({ task: "today", assignee: me })} />
        <Counter id="c-overdue" label={isOwner ? t.overdue : t.overdueMine} count={overdueCount} href={listHref({ task: "overdue", assignee: me })} />
        {mineActive && <Counter id="c-mine" label={t.mineInProgress} count={mineActive} href={listHref({ assignee: "me" })} />}
      </section>

      {todayCount.ok && todayCount.value === 0 && !isOwner && <p className="ad-empty-line">{t.noTasksToday}</p>}

      {isOwner && (
        <section className="ad-card" aria-labelledby="team-title">
          <h2 id="team-title" className="ad-h2">{t.team}</h2>
          <table className="ad-table ad-table-compact">
            <thead>
              <tr>
                <th scope="col">{t.teamCols.person}</th>
                <th scope="col" className="ad-num">{t.teamCols.today}</th>
                <th scope="col" className="ad-num">{t.teamCols.overdue}</th>
                <th scope="col" className="ad-num">{t.teamCols.inProgress}</th>
              </tr>
            </thead>
            <tbody>
              {team.map((r) => (
                <tr key={r.s.id}>
                  <th scope="row">{r.s.name}</th>
                  <td className="ad-num">{cell(r.today, listHref({ task: "today", assignee: r.s.id }))}</td>
                  <td className="ad-num">{cell(r.overdue, listHref({ task: "overdue", assignee: r.s.id }))}</td>
                  <td className="ad-num">{cell(r.active, listHref({ assignee: r.s.id }))}</td>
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
