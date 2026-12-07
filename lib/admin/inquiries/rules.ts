/**
 * Правилата за статусите (спецификацията §6.1). Чисти функции: проверяват входа и връщат готовата промяна за
 * хранилището или грешките до полетата. Викат се от сървърните действия; хранилището проверява отново
 * `invariantError` преди запис (в базата това са CHECK ограниченията).
 */
import { adminText } from "@/content/admin";
import { isDay } from "../dates";
import type { InquiryChange } from "../store/types";
import { activeStatuses, inquiryStatuses, resultKinds, type Inquiry, type InquiryStatus, type ResultKind, type StaffUser } from "../types";
import { can } from "../permissions";

const e = adminText.errors;

export type FieldErrors = Partial<Record<"status" | "nextContactOn" | "result" | "resultNote" | "reason" | "assignee" | "text", string>>;
export type RuleOutcome = { ok: true; change: InquiryChange } | { ok: false; errors: FieldErrors };

export interface StatusInput {
  to: string;
  nextContactOn?: string;
  result?: string;
  resultNote?: string;
  reason?: string;
}

const isActive = (s: InquiryStatus) => activeStatuses.includes(s);
const clean = (v: string | undefined, max: number) => (v ?? "").trim().slice(0, max);

/**
 * Смяна на статус.
 * - „Чака обратна връзка“ изисква дата (днес или по-късно) и създава задача;
 * - „Приключено“ изисква резултат (при „Друго“ и описание);
 * - „Отпаднало“ изисква причина;
 * - приключено или отпаднало се отваря само към „В работа“; историята остава;
 * - към „Ново“ не се връща;
 * - без отговорник: поема го този, който сменя статуса.
 */
export function statusChange(current: Inquiry, input: StatusInput, actorId: string, today: string): RuleOutcome {
  const to = input.to as InquiryStatus;
  if (!inquiryStatuses.includes(to)) return { ok: false, errors: { status: e.badStatus } };
  if (to === "new") return { ok: false, errors: { status: e.noNew } };
  if (to === current.status) return { ok: false, errors: { status: e.sameStatus } };

  const assigneeId = current.assigneeId ?? actorId;
  const assignEvents: InquiryChange["events"] = current.assigneeId ? [] : [{ kind: "claimed", from: null, to: actorId, detail: null }];

  // отваряне отново
  if (!isActive(current.status)) {
    if (to !== "in_progress") return { ok: false, errors: { status: e.reopenFirst } };
    const was = current.status === "closed" ? current.result?.kind ?? null : current.dropReason;
    return {
      ok: true,
      change: {
        patch: { status: "in_progress", result: null, dropReason: null, assigneeId },
        events: [...assignEvents, { kind: "reopened", from: current.status, to: "in_progress", detail: was }],
        task: null,
      },
    };
  }

  if (to === "waiting") {
    const day = clean(input.nextContactOn, 10);
    if (!day || !isDay(day)) return { ok: false, errors: { nextContactOn: e.dateRequired } };
    if (day < today) return { ok: false, errors: { nextContactOn: e.datePast } };
    return {
      ok: true,
      change: {
        patch: { status: "waiting", nextContactOn: day, assigneeId },
        events: [...assignEvents, { kind: "status", from: current.status, to, detail: day }],
        task: { kind: "set", dueOn: day, assigneeId },
      },
    };
  }

  if (to === "closed") {
    const kind = input.result as ResultKind;
    if (!resultKinds.includes(kind)) return { ok: false, errors: { result: e.resultRequired } };
    const note = clean(input.resultNote, 500);
    if (kind === "other" && !note) return { ok: false, errors: { resultNote: e.resultNoteRequired } };
    return {
      ok: true,
      change: {
        patch: { status: "closed", result: { kind, note: note || null }, nextContactOn: null, assigneeId },
        events: [...assignEvents, { kind: "status", from: current.status, to, detail: note ? `${kind}: ${note}` : kind }],
        task: { kind: "close" },
      },
    };
  }

  if (to === "dropped") {
    const reason = clean(input.reason, 500);
    if (!reason) return { ok: false, errors: { reason: e.reasonRequired } };
    return {
      ok: true,
      change: {
        patch: { status: "dropped", dropReason: reason, nextContactOn: null, assigneeId },
        events: [...assignEvents, { kind: "status", from: current.status, to, detail: reason }],
        task: { kind: "close" },
      },
    };
  }

  // „В работа“
  return {
    ok: true,
    change: {
      patch: { status: "in_progress", assigneeId },
      events: [...assignEvents, { kind: "status", from: current.status, to, detail: null }],
      task: null,
    },
  };
}

/** Дата за следващ контакт: създава или мести задачата. Празна дата я маха (без при „Чака обратна връзка“). */
export function nextContactChange(current: Inquiry, rawDay: string | null, actorId: string, today: string): RuleOutcome {
  if (!isActive(current.status)) return { ok: false, errors: { nextContactOn: e.closedNoDate } };
  const day = (rawDay ?? "").trim();
  if (!day) {
    if (current.status === "waiting") return { ok: false, errors: { nextContactOn: e.waitingNeedsDate } };
    return {
      ok: true,
      change: { patch: { nextContactOn: null }, events: [{ kind: "next_contact", from: current.nextContactOn, to: null, detail: null }], task: { kind: "close" } },
    };
  }
  if (!isDay(day)) return { ok: false, errors: { nextContactOn: e.dateRequired } };
  if (day < today) return { ok: false, errors: { nextContactOn: e.datePast } };
  const assigneeId = current.assigneeId ?? actorId;
  return {
    ok: true,
    change: {
      patch: { nextContactOn: day, assigneeId, ...(current.status === "new" ? { status: "in_progress" as const } : {}) },
      events: [
        ...(current.assigneeId ? [] : [{ kind: "claimed" as const, from: null, to: actorId, detail: null }]),
        { kind: "next_contact", from: current.nextContactOn, to: day, detail: null },
      ],
      task: { kind: "set", dueOn: day, assigneeId },
    },
  };
}

/** Смяна на отговорника: само към активен служител, който може да обработва запитвания */
export function assignChange(current: Inquiry, target: StaffUser | null): RuleOutcome {
  if (!target || !target.active || !can(target.role, "inquiries.work")) return { ok: false, errors: { assignee: e.badAssignee } };
  if (target.id === current.assigneeId) return { ok: false, errors: { assignee: e.sameAssignee } };
  return {
    ok: true,
    change: {
      patch: { assigneeId: target.id, ...(current.status === "new" ? { status: "in_progress" as const } : {}) },
      events: [{ kind: "assigned", from: current.assigneeId, to: target.id, detail: null }],
      // отворената задача минава към новия отговорник
      task: current.nextContactOn && isActive(current.status) ? { kind: "set", dueOn: current.nextContactOn, assigneeId: target.id } : null,
    },
  };
}

export function noteError(text: string): FieldErrors | null {
  const t = text.trim();
  if (!t) return { text: e.noteEmpty };
  if (t.length > 2000) return { text: e.noteLong };
  return null;
}

/**
 * Какво трябва винаги да е вярно за запис (CHECK в базата). Хранилището отказва запис, който го нарушава,
 * дори ако някое действие е пропуснало проверката.
 */
export function invariantError(i: Inquiry): string | null {
  if (i.status === "waiting" && !i.nextContactOn) return "waiting_without_date";
  if (i.status === "closed" && !i.result) return "closed_without_result";
  if (i.status === "closed" && i.result?.kind === "other" && !i.result.note) return "closed_other_without_note";
  if (i.status === "dropped" && !i.dropReason) return "dropped_without_reason";
  if (i.status !== "new" && i.status !== "dropped" && i.status !== "closed" && !i.assigneeId) return "active_without_assignee";
  if (i.status === "new" && i.assigneeId) return "new_with_assignee";
  return null;
}
