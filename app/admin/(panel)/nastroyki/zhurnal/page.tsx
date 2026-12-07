import type { Metadata } from "next";
import Link from "next/link";
import { Denied } from "@/components/admin/Denied";
import { adminText, resultLabel, roleLabel, statusLabel } from "@/content/admin";
import { isDay, showDay, showTime } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import type { AuditEntry, StaffUser } from "@/lib/admin/types";

export const metadata: Metadata = { title: "Журнал" };

const t = adminText.audit;
const LIMIT = 100;

const fieldLabel: Record<string, string> = {
  status: "Статус",
  assigneeId: "Отговорник",
  nextContactOn: "Следващ контакт",
  result: "Резултат",
  dropReason: "Причина",
  version: "Версия",
  dueOn: "Срок",
  doneAt: "Изпълнена",
  inquiryId: "Запитване",
  inquiry: "Запитване",
  chars: "Знаци",
  role: "Роля",
  inquiries: "Запитвания",
  staff: "Служители",
  rows: "Редове",
  filters: "Филтри",
};

function show(key: string, v: unknown, staff: StaffUser[]): string {
  if (v === null || v === undefined || v === "") return "—";
  if (key === "status" && typeof v === "string") return statusLabel[v as keyof typeof statusLabel] ?? v;
  if (key === "assigneeId" && typeof v === "string") return staff.find((s) => s.id === v)?.name ?? v;
  if ((key === "nextContactOn" || key === "dueOn") && typeof v === "string" && isDay(v)) return showDay(v);
  if (key === "doneAt" && typeof v === "string") return showTime(v);
  if (key === "role" && typeof v === "string") return roleLabel[v as keyof typeof roleLabel] ?? v;
  if (key === "result" && typeof v === "object") {
    const r = v as { kind: keyof typeof resultLabel; note: string | null };
    return `${resultLabel[r.kind] ?? r.kind}${r.note ? `: ${r.note}` : ""}`;
  }
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function Change({ a, staff }: { a: AuditEntry; staff: StaffUser[] }) {
  const keys = [...new Set([...Object.keys(a.before ?? {}), ...Object.keys(a.after ?? {})])];
  if (!keys.length) {
    if (a.meta && typeof a.meta === "object") {
      const m = a.meta as Record<string, unknown>;
      return <span className="ad-muted">{[m.where, m.role && roleLabel[m.role as keyof typeof roleLabel]].filter(Boolean).join(" · ")}</span>;
    }
    return <span className="ad-muted">—</span>;
  }
  return (
    <ul className="ad-diff">
      {keys.map((k) => {
        const before = a.before ? show(k, a.before[k], staff) : null;
        const after = a.after ? show(k, a.after[k], staff) : null;
        return (
          <li key={k}>
            <span className="ad-diff-key">{fieldLabel[k] ?? k}:</span>{" "}
            {before !== null && <span className="ad-diff-before">{before}</span>}
            {before !== null && after !== null && " → "}
            {after !== null && <span className="ad-diff-after">{after}</span>}
          </li>
        );
      })}
    </ul>
  );
}

type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function AuditPage({ searchParams }: { searchParams: Promise<Raw> }) {
  const { store, denied } = await requirePage("audit.read", "audit");
  if (denied) return <Denied />;
  const sp = await searchParams;
  const q = {
    actorId: one(sp.who) || undefined,
    entity: one(sp.entity) || undefined,
    from: isDay(one(sp.from)) ? one(sp.from) : undefined,
    to: isDay(one(sp.to)) ? one(sp.to) : undefined,
  };
  const [{ rows, total }, staff] = await Promise.all([store.audit.list({ ...q, limit: LIMIT }), store.staff.list()]);
  const who = (a: AuditEntry) => (a.actorKind === "staff" ? staff.find((s) => s.id === a.actorId)?.name ?? a.actorId : `${t.system} (${a.actorId ?? ""})`);
  const filtered = Object.values(q).some(Boolean);

  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.title}</h1>
          <p className="ad-muted">{t.lead}</p>
        </div>
      </header>
      <form method="get" className="ad-filters" aria-label="Филтри на журнала">
        <div className="ad-field">
          <label htmlFor="a-who" className="ad-label">{t.person}</label>
          <select id="a-who" name="who" defaultValue={q.actorId ?? ""} className="ad-select">
            <option value="">{t.anyone}</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="a-entity" className="ad-label">{t.entity}</label>
          <select id="a-entity" name="entity" defaultValue={q.entity ?? ""} className="ad-select">
            <option value="">{t.anyEntity}</option>
            {Object.entries(t.entities).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
            <option value="permission">Отказан достъп</option>
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="a-from" className="ad-label">{t.from}</label>
          <input id="a-from" type="date" name="from" defaultValue={q.from ?? ""} className="ad-input" />
        </div>
        <div className="ad-field">
          <label htmlFor="a-to" className="ad-label">{t.to}</label>
          <input id="a-to" type="date" name="to" defaultValue={q.to ?? ""} className="ad-input" />
        </div>
        <div className="ad-filter-actions">
          <button type="submit" className="ad-btn ad-btn-primary">{t.apply}</button>
          {filtered && <Link href="/admin/nastroyki/zhurnal" className="ad-link">{adminText.list.clear}</Link>}
        </div>
      </form>
      <p className="ad-count">{total > LIMIT ? `Последните ${LIMIT} от ${total}` : `${total} записа`}</p>
      {rows.length === 0 ? (
        <p className="ad-empty">{t.empty}</p>
      ) : (
        <table className="ad-table ad-audit">
          <thead>
            <tr>
              <th scope="col">{t.when}</th>
              <th scope="col">{t.who}</th>
              <th scope="col">{t.what}</th>
              <th scope="col">{t.record}</th>
              <th scope="col">{t.change}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id} data-deny={a.action === "deny" || undefined}>
                <td data-label={t.when}>
                  <time dateTime={a.at}>{showTime(a.at)}</time>
                </td>
                <td data-label={t.who}>{who(a)}</td>
                <td data-label={t.what}>
                  {t.actions[a.action] ?? a.action} · {t.entities[a.entity] ?? (a.entity === "permission" ? "право" : a.entity)}
                </td>
                <td data-label={t.record} className="ad-code">
                  {a.entity === "inquiry" && a.entityId ? <Link href={`/admin/zapitvania/${a.entityId}`} className="ad-link">{a.entityId}</Link> : a.entityId ?? "—"}
                </td>
                <td data-label={t.change}>
                  <Change a={a} staff={staff} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
