/**
 * Филтрите и подредбата на списъка със запитвания (спецификацията §4). Чисти функции за локалното хранилище;
 * в базата същото е една SQL заявка със същия ред на подредба.
 */
import type { InquiryQuery, InquiryRow } from "../store/types";
import { activeStatuses, type Inquiry, type InquiryTask } from "../types";

const DAY = 86_400_000;

/** цифрите от телефона, за да се намира и с интервали, и с +359 */
const digits = (s: string) => s.replace(/\D/g, "");

export function matchesSearch(i: Inquiry, raw: string): boolean {
  const q = raw.trim().toLowerCase();
  if (!q) return true;
  if (i.number.toLowerCase().includes(q)) return true;
  if (i.contact.name.toLowerCase().includes(q)) return true;
  if (i.contact.email.toLowerCase().includes(q)) return true;
  const d = digits(q);
  // поне 3 цифри, за да не съвпадне всичко; „000123“ намира и номера на запитването
  if (d.length >= 3 && (digits(i.contact.phone).includes(d) || digits(i.number).endsWith(d))) return true;
  return false;
}

export function filterInquiries(all: Inquiry[], tasks: InquiryTask[], q: InquiryQuery): InquiryRow[] {
  const openTask = new Map<string, string>();
  for (const t of tasks) if (!t.doneAt) openTask.set(t.inquiryId, t.dueOn);

  const since = q.period && q.period !== "all" ? Date.parse(q.now) - Number(q.period) * DAY : null;
  const rows: InquiryRow[] = [];
  for (const i of all) {
    const status = q.status ?? "active";
    if (status === "active" ? !activeStatuses.includes(i.status) : status !== "all" && i.status !== status) continue;
    if (q.assignee === "none" ? i.assigneeId !== null : q.assignee && i.assigneeId !== q.assignee) continue;
    if (q.type && i.type !== q.type) continue;
    if (since !== null && Date.parse(i.createdAt) < since) continue;
    if (q.search && !matchesSearch(i, q.search)) continue;
    const due = openTask.get(i.id) ?? null;
    if (q.task === "today" && due !== q.today) continue;
    if (q.task === "overdue" && !(due && due < q.today)) continue;
    rows.push({ ...i, openTaskOn: due });
  }
  return rows.sort(compareRows);
}

/**
 * Подредба: първо непоетите, най-старите първи; после поетите по следващия контакт (най-ранният първи, без дата
 * накрая); при равенство по-новите първи.
 */
export function compareRows(a: InquiryRow, b: InquiryRow): number {
  const ua = a.assigneeId === null && a.status === "new";
  const ub = b.assigneeId === null && b.status === "new";
  if (ua !== ub) return ua ? -1 : 1;
  if (ua && ub) return a.createdAt.localeCompare(b.createdAt);
  const na = a.nextContactOn ?? "9999";
  const nb = b.nextContactOn ?? "9999";
  if (na !== nb) return na.localeCompare(nb);
  return b.createdAt.localeCompare(a.createdAt);
}
