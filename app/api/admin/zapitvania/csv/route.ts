/**
 * Износ на запитванията по текущите филтри (само собственикът, §7). Записва се в журнала: кой, кога, с какви
 * филтри и колко реда (без личните данни). Защитен срещу формули в таблицата (lib/admin/inquiries/csv.ts).
 */
import { adminText, statusLabel, typeLabel } from "@/content/admin";
import { showDay, sofiaDay } from "@/lib/admin/dates";
import { requireApi } from "@/lib/admin/guard";
import { toCsv } from "@/lib/admin/inquiries/csv";
import { readParams, toQuery, type RawParams } from "@/lib/admin/inquiries/params";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ctx = await requireApi("inquiries.export", "inquiries.export");
  if (ctx instanceof Response) return ctx;
  const { user, store } = ctx;

  const raw: RawParams = Object.fromEntries(new URL(request.url).searchParams);
  const p = readParams(raw);
  const now = new Date();
  const { rows } = await store.inquiries.list({ ...toQuery(p, user.id, now), offset: 0, limit: 10_000 });
  const staff = await store.staff.list();
  const name = (id: string | null) => (id ? staff.find((s) => s.id === id)?.name ?? id : "");

  const lines: unknown[][] = [adminText.csv.headers];
  for (const r of rows) {
    const items = await store.inquiries.items(r.id);
    lines.push([
      r.number,
      new Date(r.createdAt).toLocaleString("bg-BG", { timeZone: "Europe/Sofia" }),
      typeLabel[r.type],
      statusLabel[r.status],
      name(r.assigneeId),
      r.nextContactOn ? showDay(r.nextContactOn) : "",
      r.contact.name,
      r.contact.phone,
      r.contact.email,
      r.source.label,
      items.map((i) => `${i.code} ${i.name}`).join(" | "),
    ]);
  }

  await store.audit.record({
    actorKind: "staff",
    actorId: user.id,
    action: "export",
    entity: "inquiry",
    entityId: null,
    before: null,
    after: { rows: rows.length, filters: { status: p.status, assignee: p.assignee || null, type: p.type || null, period: p.period, task: p.task || null, search: p.q ? "да" : null } },
    meta: null,
  });

  return new Response(toCsv(lines), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="zapitvania-${sofiaDay(now)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
