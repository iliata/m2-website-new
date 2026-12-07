import { describe, expect, it } from "vitest";
import { statusChange } from "../inquiries/rules";
import { fixtureData, tempStoreFile } from "../test-fixtures";
import { createLocalStore } from "./local";

async function fresh() {
  const store = createLocalStore(tempStoreFile());
  await store.replace(fixtureData());
  return store;
}

const sales = { kind: "staff" as const, id: "u-sales" };
const owner = { kind: "staff" as const, id: "u-owner" };

describe("локалното хранилище", () => {
  it("две едновременни „Поеми“: точно едното успява, другото вижда кой го е взел", async () => {
    const store = await fresh();
    const [a, b] = await Promise.all([store.inquiries.claim("inq-1", sales), store.inquiries.claim("inq-1", owner)]);
    const ok = [a, b].filter((r) => r.ok);
    const taken = [a, b].filter((r) => !r.ok);
    expect(ok).toHaveLength(1);
    expect(taken).toHaveLength(1);
    const winner = ok[0].ok ? ok[0].inquiry.assigneeId : null;
    expect(taken[0]).toMatchObject({ ok: false, reason: "taken", takenBy: winner });
    const saved = await store.inquiries.getByNumber("Z-2026-000001");
    expect(saved).toMatchObject({ status: "in_progress", assigneeId: winner, version: 2 });
    const claims = (await store.inquiries.events("inq-1")).filter((e) => e.kind === "claimed");
    expect(claims).toHaveLength(1);
  });

  it("много паралелни поемания през два отделни екземпляра на хранилището (като два процеса)", async () => {
    const file = tempStoreFile();
    const a = createLocalStore(file);
    const b = createLocalStore(file);
    await a.replace(fixtureData());
    const results = await Promise.all(Array.from({ length: 8 }, (_, i) => (i % 2 ? a : b).inquiries.claim("inq-1", i % 2 ? sales : owner)));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it("смяна при остаряла версия: отказ с текущото състояние, нищо не се записва", async () => {
    const store = await fresh();
    const cur = (await store.inquiries.getByNumber("Z-2026-000002"))!;
    const out = statusChange(cur, { to: "dropped", reason: "Тест" }, "u-sales", "2026-12-07");
    if (!out.ok) throw new Error("правилото трябваше да мине");
    const first = await store.inquiries.apply(cur.id, cur.version, out.change, sales);
    expect(first.ok).toBe(true);
    const second = await store.inquiries.apply(cur.id, cur.version, out.change, owner);
    expect(second).toMatchObject({ ok: false, reason: "conflict", current: { status: "dropped", version: cur.version + 1 } });
  });

  it("хранилището отказва невалиден запис дори без проверката на правилата", async () => {
    const store = await fresh();
    await expect(
      store.inquiries.apply("inq-2", 1, { patch: { status: "closed" }, events: [], task: null }, sales),
    ).rejects.toThrow(/closed_without_result/);
    expect((await store.inquiries.getByNumber("Z-2026-000002"))!.status).toBe("in_progress");
  });

  it("всяка промяна влиза в журнала с „преди“ и „след“", async () => {
    const store = await fresh();
    await store.inquiries.claim("inq-1", sales);
    const cur = (await store.inquiries.getByNumber("Z-2026-000001"))!;
    const out = statusChange(cur, { to: "waiting", nextContactOn: "2026-12-10" }, "u-sales", "2026-12-07");
    if (!out.ok) throw new Error("правилото трябваше да мине");
    await store.inquiries.apply(cur.id, cur.version, out.change, sales);
    await store.inquiries.addNote(cur.id, "Обадих се", sales);

    const { rows } = await store.audit.list({});
    const claim = rows.find((r) => r.meta?.op === "claim")!;
    expect(claim).toMatchObject({ actorId: "u-sales", action: "update", entity: "inquiry", before: { status: "new", assigneeId: null }, after: { status: "in_progress", assigneeId: "u-sales" } });
    const status = rows.find((r) => r.entity === "inquiry" && r.after?.status === "waiting")!;
    expect(status.before).toMatchObject({ status: "in_progress", nextContactOn: null });
    expect(status.after).toMatchObject({ status: "waiting", nextContactOn: "2026-12-10" });
    expect(rows.find((r) => r.entity === "inquiry_task")).toMatchObject({ action: "insert", before: null, after: { dueOn: "2026-12-10", assigneeId: "u-sales" } });
    const note = rows.find((r) => r.entity === "inquiry_note")!;
    expect(note).toMatchObject({ action: "insert", before: null, after: { inquiry: "Z-2026-000001", chars: 9 } });
    // текстът на бележката не е в журнала (лични данни, §10)
    expect(JSON.stringify(note)).not.toContain("Обадих се");
  });

  it("задачите за днес и просрочените", async () => {
    const store = await fresh();
    await store.inquiries.claim("inq-1", sales);
    const cur = (await store.inquiries.getByNumber("Z-2026-000001"))!;
    const out = statusChange(cur, { to: "waiting", nextContactOn: "2026-12-07" }, "u-sales", "2026-12-07");
    if (!out.ok) throw new Error("правилото трябваше да мине");
    await store.inquiries.apply(cur.id, cur.version, out.change, sales);
    expect(await store.tasks.count({ due: "today", today: "2026-12-07" })).toBe(1);
    expect(await store.tasks.count({ due: "overdue", today: "2026-12-08" })).toBe(1);
    expect(await store.tasks.count({ due: "today", today: "2026-12-07", assigneeId: "u-owner" })).toBe(0);
  });
});
