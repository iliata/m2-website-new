/**
 * Работното време с управляем часовник: седмичният график, изключенията за дати (заменят графика за деня),
 * надписът „Отворено сега“ и смяната на часа (Europe/Sofia).
 */
import { describe, expect, it } from "vitest";
import { showroomPage } from "@/content/pages";
import { exceptionRow, hoursOn, longRows, openStatus, sofiaIso, sofiaLocal, sofiaMoment, upcomingExceptions, weekFromRows, weekRows } from "./hours";
import type { DateException, Week } from "./types";

const labels = showroomPage.status;
const week: Week = weekFromRows([
  { days: "Пн–Пт", time: "09:00–18:30" },
  { days: "Сб", time: "10:00–16:00" },
  { days: "Нд", time: "почивен ден" },
]);
const at = (iso: string) => sofiaMoment(new Date(iso));
const ex = (date: string, o: Partial<DateException> = {}): DateException => ({ date, closed: true, open: null, close: null, note: "", ...o });

describe("седмичен график", () => {
  it("редовете на сайта са същите като в content/site.ts", () => {
    expect(weekRows(week, "почивен ден")).toEqual([
      { days: "Пн–Пт", time: "09:00–18:30" },
      { days: "Сб", time: "10:00–16:00" },
      { days: "Нд", time: "почивен ден" },
    ]);
  });
  it("дългите редове за „Контакти“: почивните един по един или скрити", () => {
    expect(longRows(week, "Почивен ден", true)).toEqual(["Понеделник–Петък: 09:00–18:30", "Събота: 10:00–16:00", "Неделя: Почивен ден"]);
    expect(longRows(week, "Почивен ден", false)).toEqual(["Понеделник–Петък: 09:00–18:30", "Събота: 10:00–16:00"]);
  });
});

describe("изключение за дата заменя графика (часовник по софийско време)", () => {
  // 2026-12-24 е четвъртък: по график 09:00–18:30
  const thursdayNoon = at("2026-12-24T10:00:00Z"); // 12:00 в София
  it("без изключение: отворено по графика", () => {
    expect(hoursOn(week, [], "2026-12-24")).toEqual({ open: "09:00", close: "18:30" });
    const s = openStatus(week, [], thursdayNoon, labels)!;
    expect(s.open).toBe(true);
    expect(s.text).toContain("18:30");
    expect(s.exception).toBe(false);
  });
  it("затворено за деня: надписът казва затворено и кога отваря", () => {
    const list = [ex("2026-12-24")];
    expect(hoursOn(week, list, "2026-12-24")).toBeNull();
    const s = openStatus(week, list, thursdayNoon, labels)!;
    expect(s.open).toBe(false);
    expect(s.exception).toBe(true);
    // следващият ден (петък 25-и) е по график
    expect(s.text).toContain("09:00");
  });
  it("специални часове: 13:30 е отворено до 14:00, 15:00 е затворено", () => {
    const list = [ex("2026-12-24", { closed: false, open: "10:00", close: "14:00" })];
    const open = openStatus(week, list, at("2026-12-24T11:30:00Z"), labels)!; // 13:30 в София
    expect(open.open).toBe(true);
    expect(open.text).toContain("14:00");
    const later = openStatus(week, list, at("2026-12-24T13:00:00Z"), labels)!; // 15:00 в София
    expect(later.open).toBe(false);
    // по график в 15:00 щеше да е отворено
    expect(openStatus(week, [], at("2026-12-24T13:00:00Z"), labels)!.open).toBe(true);
  });
  it("празник утре: „отваря“ прескача деня", () => {
    // петък 2026-12-25 затворено; в четвъртък 20:00 следващото отваряне е в събота 10:00
    const s = openStatus(week, [ex("2026-12-25")], at("2026-12-24T18:00:00Z"), labels)!;
    expect(s.open).toBe(false);
    expect(s.text).toContain("10:00");
  });
  it("изключение в неделя отваря почивен ден", () => {
    const s = openStatus(week, [ex("2026-12-20", { closed: false, open: "10:00", close: "13:00" })], at("2026-12-20T09:00:00Z"), labels)!; // 11:00
    expect(s.open).toBe(true);
  });
  it("изключенията за показване: само предстоящите в периода, по дата", () => {
    const list = [ex("2027-01-01"), ex("2026-12-24"), ex("2026-11-01")];
    expect(upcomingExceptions(list, "2026-12-20", 14).map((e) => e.date)).toEqual(["2026-12-24", "2027-01-01"]);
    expect(exceptionRow(ex("2026-12-24"), "почивен ден")).toEqual({ days: "24 декември", time: "почивен ден" });
  });
});

describe("дата и час по софийско време", () => {
  it("зима (UTC+2) и лято (UTC+3), и обратно", () => {
    expect(sofiaIso("2026-12-24", "08:00")).toBe("2026-12-24T06:00:00.000Z");
    expect(sofiaIso("2026-07-01", "08:00")).toBe("2026-07-01T05:00:00.000Z");
    expect(sofiaLocal("2026-07-01T05:00:00.000Z")).toEqual({ date: "2026-07-01", time: "08:00" });
    // денят на смяната на часа (29 март 2026)
    expect(sofiaLocal(sofiaIso("2026-03-29", "10:00"))).toEqual({ date: "2026-03-29", time: "10:00" });
  });
  it("полунощ в София е предишният ден по UTC", () => {
    expect(sofiaMoment(new Date("2026-12-23T22:30:00Z"))).toMatchObject({ date: "2026-12-24", min: 30 });
  });
});
