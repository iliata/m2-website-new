import { describe, expect, it } from "vitest";
import { inquiry, staff } from "../test-fixtures";
import { assignChange, invariantError, nextContactChange, noteError, statusChange } from "./rules";

const today = "2026-12-07";

describe("правилата за статусите (§6.1)", () => {
  it("„Чака обратна връзка“ изисква дата и създава задача", () => {
    const cur = inquiry({ status: "in_progress", assigneeId: "u-sales" });
    const missing = statusChange(cur, { to: "waiting" }, "u-sales", today);
    expect(missing).toEqual({ ok: false, errors: { nextContactOn: expect.any(String) } });

    const past = statusChange(cur, { to: "waiting", nextContactOn: "2026-12-01" }, "u-sales", today);
    expect(past.ok).toBe(false);

    const ok = statusChange(cur, { to: "waiting", nextContactOn: "2026-12-09" }, "u-sales", today);
    expect(ok.ok && ok.change.patch).toMatchObject({ status: "waiting", nextContactOn: "2026-12-09" });
    expect(ok.ok && ok.change.task).toEqual({ kind: "set", dueOn: "2026-12-09", assigneeId: "u-sales" });
  });

  it("„Приключено“ изисква резултат, а при „Друго“ и описание", () => {
    const cur = inquiry({ status: "in_progress", assigneeId: "u-sales" });
    expect(statusChange(cur, { to: "closed" }, "u-sales", today)).toEqual({ ok: false, errors: { result: expect.any(String) } });
    expect(statusChange(cur, { to: "closed", result: "other" }, "u-sales", today)).toEqual({ ok: false, errors: { resultNote: expect.any(String) } });
    const ok = statusChange(cur, { to: "closed", result: "visit" }, "u-sales", today);
    expect(ok.ok && ok.change.patch).toMatchObject({ status: "closed", result: { kind: "visit", note: null }, nextContactOn: null });
    expect(ok.ok && ok.change.task).toEqual({ kind: "close" });
  });

  it("„Отпаднало“ изисква причина", () => {
    const cur = inquiry({ status: "in_progress", assigneeId: "u-sales" });
    expect(statusChange(cur, { to: "dropped", reason: "   " }, "u-sales", today)).toEqual({ ok: false, errors: { reason: expect.any(String) } });
    const ok = statusChange(cur, { to: "dropped", reason: "Купи другаде" }, "u-sales", today);
    expect(ok.ok && ok.change.patch).toMatchObject({ status: "dropped", dropReason: "Купи другаде" });
  });

  it("отваряне отново: само към „В работа“, старият резултат остава в историята", () => {
    const cur = inquiry({ status: "closed", assigneeId: "u-sales", result: { kind: "sale", note: null } });
    expect(statusChange(cur, { to: "waiting", nextContactOn: "2026-12-09" }, "u-sales", today).ok).toBe(false);
    const ok = statusChange(cur, { to: "in_progress" }, "u-sales", today);
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.change.patch).toMatchObject({ status: "in_progress", result: null });
    expect(ok.change.events).toContainEqual({ kind: "reopened", from: "closed", to: "in_progress", detail: "sale" });
  });

  it("към „Ново“ не се връща; същият статус е грешка; непознат статус е грешка", () => {
    const cur = inquiry({ status: "in_progress", assigneeId: "u-sales" });
    expect(statusChange(cur, { to: "new" }, "u-sales", today).ok).toBe(false);
    expect(statusChange(cur, { to: "in_progress" }, "u-sales", today).ok).toBe(false);
    expect(statusChange(cur, { to: "deleted" }, "u-sales", today).ok).toBe(false);
  });

  it("без отговорник: който сменя статуса, го поема", () => {
    const ok = statusChange(inquiry(), { to: "in_progress" }, "u-owner", today);
    expect(ok.ok && ok.change.patch.assigneeId).toBe("u-owner");
    expect(ok.ok && ok.change.events[0]).toMatchObject({ kind: "claimed", to: "u-owner" });
  });

  it("дата за следващ контакт: не в миналото, не при приключено, не се маха при „Чака“", () => {
    expect(nextContactChange(inquiry({ status: "in_progress", assigneeId: "u-sales" }), "2026-12-01", "u-sales", today).ok).toBe(false);
    expect(nextContactChange(inquiry({ status: "closed", assigneeId: "u-sales", result: { kind: "sale", note: null } }), "2026-12-09", "u-sales", today).ok).toBe(false);
    expect(nextContactChange(inquiry({ status: "waiting", assigneeId: "u-sales", nextContactOn: "2026-12-09" }), null, "u-sales", today).ok).toBe(false);
    const ok = nextContactChange(inquiry({ status: "in_progress", assigneeId: "u-sales" }), "2026-12-10", "u-sales", today);
    expect(ok.ok && ok.change.task).toEqual({ kind: "set", dueOn: "2026-12-10", assigneeId: "u-sales" });
  });

  it("отговорник: само активен служител, който обработва запитвания", () => {
    const cur = inquiry({ status: "in_progress", assigneeId: "u-sales" });
    expect(assignChange(cur, staff.find((s) => s.id === "u-editor")!).ok).toBe(false);
    expect(assignChange(cur, staff.find((s) => s.id === "u-gone")!).ok).toBe(false);
    expect(assignChange(cur, null).ok).toBe(false);
    expect(assignChange(cur, staff.find((s) => s.id === "u-owner")!).ok).toBe(true);
  });

  it("бележка: не е празна и не е безкрайна", () => {
    expect(noteError("  ")).not.toBeNull();
    expect(noteError("x".repeat(2001))).not.toBeNull();
    expect(noteError("Обадих се")).toBeNull();
  });

  it("проверката преди запис хваща невалидно състояние", () => {
    expect(invariantError(inquiry({ status: "waiting", assigneeId: "u-sales" }))).toBe("waiting_without_date");
    expect(invariantError(inquiry({ status: "closed", assigneeId: "u-sales" }))).toBe("closed_without_result");
    expect(invariantError(inquiry({ status: "dropped", assigneeId: "u-sales" }))).toBe("dropped_without_reason");
    expect(invariantError(inquiry({ status: "in_progress" }))).toBe("active_without_assignee");
    expect(invariantError(inquiry())).toBeNull();
  });
});
