/**
 * Таблиците (CSV) на данните, които са на сайта сега: за попълване в Excel и качване обратно. Само за собственика:
 * таблицата „prices“ носи листовите цени. Свалянето се записва в журнала.
 */
import { requireApi } from "@/lib/admin/guard";
import { sheetNames, sheetsFromDataset, toCsv } from "@/lib/doors/import";
import { loadDoorDataset } from "@/lib/doors/source";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ctx = await requireApi("doors.manage", "/admin/katalog/vrati/tablitsa");
  if (ctx instanceof Response) return ctx;
  const name = new URL(request.url).searchParams.get("ime");
  const sheet = sheetNames.find((s) => s === name);
  if (!sheet) return new Response("Not Found", { status: 404 });
  const ds = await loadDoorDataset();
  await ctx.store.audit.record({ actorKind: "staff", actorId: ctx.user.id, action: "export", entity: "door_data", entityId: sheet, before: null, after: null, meta: { dataset: ds.id } });
  return new Response(`﻿${toCsv(sheet, sheetsFromDataset(ds)[sheet])}`, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${sheet}.csv"`, "cache-control": "no-store" },
  });
}
