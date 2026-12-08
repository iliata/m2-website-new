/**
 * Ръчната смяна на статуса на запитване от сайта и показването на текста на клиента (M4). Сървърното действие се
 * вика през истинския разработчески вход и локалните хранилища (бисквитките, кешът и пренасочванията на Next са
 * подменени), за да се види, че правата и правилата се пазят на сървъра. Данните са измислени.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fixtureData, tempStoreFile } from "../test-fixtures";
import type { NewInquiry } from "@/lib/inquiries/store";

vi.mock("server-only", () => ({}));
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
}));

const adminFile = tempStoreFile();
const inquiryFile = path.join(mkdtempSync(path.join(tmpdir(), "m2-site-inq-")), "inquiries.json");
process.env.ADMIN_LOCAL_STORE = adminFile;
process.env.INQUIRY_LOCAL_STORE = inquiryFile;

const { createLocalStore } = await import("../store/local");
const { createLocalInquiryStore } = await import("@/lib/inquiries/local-store");
const { changeSiteInquiryStatus, claimSiteInquiry, changeSiteInquiryAssignee, addSiteInquiryNote } = await import("./actions");
const { siteIdle } = await import("./action-state");
const { changeSiteStatus, assignSiteInquiry, adminActor } = await import("./change");
const { DEV_COOKIE } = await import("../auth/dev");
const { toAgentInquiry } = await import("@/lib/inquiries/agent-view");
const { CustomerText } = await import("@/components/admin/CustomerText");
const { rm } = await import("node:fs/promises");

const admin = createLocalStore(adminFile);
const inquiries = createLocalInquiryStore(inquiryFile);
const ID = "00000000-0000-4000-8000-000000000001";
const as = (id: string | null) => (id ? jar.set(DEV_COOKIE, id) : jar.delete(DEV_COOKIE));
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const act = (o: Record<string, string>) => changeSiteInquiryStatus(siteIdle, form({ id: ID, offer: "", ...o }));
const get = async () => (await inquiries.getById(ID))!;
const audits = async () => (await admin.audit.list({ entity: "site_inquiry" })).rows;

const sample: NewInquiry = {
  id: ID,
  createdAt: "2026-12-08T09:00:00.000Z",
  updatedAt: "2026-12-08T09:00:00.000Z",
  source: "product",
  locale: "bg",
  sourcePage: "/podove/laminat/test",
  pro: false,
  customer: { name: "Тест Клиент", phone: "+359885000001", email: "klient@primer.test", preferredContact: "any" },
  consent: { given: true, policyVersion: "test", timestamp: "2026-12-08T09:00:00.000Z" },
  items: [{ productCode: "TEST-001", name: "Тестов продукт", verified: true }],
  message: "Здравейте",
  status: "new",
  statusHistory: [{ status: "new", at: "2026-12-08T09:00:00.000Z", actor: "site" }],
  agentRefs: {},
  idempotencyKey: "site-inq-test-0001",
};

beforeEach(async () => {
  await admin.replace(fixtureData());
  await rm(inquiryFile, { force: true });
  await inquiries.create(sample);
  jar.clear();
});

describe("ръчна смяна на статуса от панела", () => {
  it("продажбите сменят статуса: в историята е admin:<id>, а в журнала има запис", async () => {
    as("u-sales");
    const state = await act({ to: "seen" });
    expect(state.status).toBe("ok");
    const saved = await get();
    expect(saved.status).toBe("seen");
    expect(saved.statusHistory.map((h) => [h.status, h.actor])).toEqual([["new", "site"], ["seen", "admin:u-sales"]]);
    const log = await audits();
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ actorKind: "staff", actorId: "u-sales", action: "update", entity: "site_inquiry", entityId: ID, before: { status: "new" }, after: { status: "seen" } });
    // в журнала няма лични данни на клиента
    expect(JSON.stringify(log[0])).not.toMatch(/Клиент|885000001|primer\.test/);
  });

  it("важат правилата на агента: прескачане и връщане назад се отказват, без запис", async () => {
    as("u-owner");
    const skip = await act({ to: "claimed" });
    expect(skip.status).toBe("error");
    expect(skip.errors?.status).toContain("Ново");
    await act({ to: "seen" });
    const back = await act({ to: "new" });
    expect(back.status).toBe("error");
    expect((await get()).status).toBe("seen");
    expect(await audits()).toHaveLength(1);
  });

  it("целият път до продажба, с номер на оферта; крайният статус не се сменя", async () => {
    as("u-owner");
    for (const to of ["seen", "claimed"]) expect((await act({ to })).status).toBe("ok");
    expect((await act({ to: "offer_created", offer: "OF-2026/15" })).status).toBe("ok");
    expect((await act({ to: "converted" })).status).toBe("ok");
    const saved = await get();
    expect(saved.status).toBe("converted");
    expect(saved.agentRefs.bizzioOfferNumber).toBe("OF-2026/15");
    expect(saved.statusHistory.at(-1)).toMatchObject({ status: "converted", actor: "admin:u-owner" });
    expect((await act({ to: "closed" })).status).toBe("error");
    const log = await audits();
    expect(log).toHaveLength(4);
    expect(log.some((entry) => entry.after?.bizzioOfferNumber === "OF-2026/15")).toBe(true);
  });

  it("„приключено“ е позволено от всеки незавършен статус", async () => {
    as("u-sales");
    expect((await act({ to: "closed" })).status).toBe("ok");
    expect((await get()).status).toBe("closed");
  });

  it("номер на оферта: грешен вид или твърде рано се отказва до полето", async () => {
    as("u-sales");
    expect((await act({ to: "seen", offer: "OF-1" })).errors?.offer).toBeTruthy();
    await act({ to: "seen" });
    await act({ to: "claimed" });
    expect((await act({ to: "offer_created", offer: "<script>alert(1)</script>" })).errors?.offer).toBeTruthy();
    expect((await get()).status).toBe("claimed");
  });

  it("същият статус втори път: нищо не се пише", async () => {
    as("u-sales");
    await act({ to: "seen" });
    const again = await act({ to: "seen" });
    expect(again.status).toBe("ok");
    expect((await get()).statusHistory).toHaveLength(2);
    expect(await audits()).toHaveLength(1);
  });

  it("редакторът е отказан от сървъра, дори с пряко извикване; отказът е в журнала", async () => {
    as("u-editor");
    const state = await act({ to: "seen" });
    expect(state).toMatchObject({ status: "error", message: "Нямате право на това действие." });
    expect((await get()).status).toBe("new");
    expect(await audits()).toHaveLength(0);
    const denied = (await admin.audit.list({ entity: "permission" })).rows;
    expect(denied[0]).toMatchObject({ action: "deny", actorId: "u-editor", entityId: "inquiries.work" });
  });

  it("без вход действието не стига до хранилището", async () => {
    as(null);
    await expect(act({ to: "seen" })).rejects.toThrow("NEXT_REDIRECT /admin/vhod");
    expect((await get()).status).toBe("new");
  });

  it("грешен номер, непознат статус и липсващо запитване", async () => {
    as("u-owner");
    expect((await changeSiteInquiryStatus(siteIdle, form({ id: "../../etc", to: "seen", offer: "" }))).status).toBe("error");
    expect((await changeSiteInquiryStatus(siteIdle, form({ id: "00000000-0000-4000-8000-000000000404", to: "seen", offer: "" }))).status).toBe("error");
    expect((await act({ to: "deleted" })).errors?.status).toBeTruthy();
    expect((await get()).status).toBe("new");
  });

  it("агентът вижда промяната от панела при следващото теглене, с admin:<id> в историята", async () => {
    const owner = fixtureData().staff.find((s) => s.id === "u-owner")!;
    const before = (await inquiries.list()).cursor;
    const outcome = await changeSiteStatus({ user: owner, inquiries, audit: admin.audit }, { id: ID, to: "seen", offer: "" });
    expect(outcome.ok).toBe(true);
    const page = await inquiries.list({ cursor: before });
    expect(page.items).toHaveLength(1);
    expect(toAgentInquiry(page.items[0]).statusHistory.at(-1)).toMatchObject({ status: "seen", actor: adminActor(owner) });
  });

  it("действие за изтриване няма: модулът изнася само статуса, „Поеми“, отговорника и бележката", async () => {
    expect(Object.keys(await import("./actions")).sort()).toEqual(["addSiteInquiryNote", "changeSiteInquiryAssignee", "changeSiteInquiryStatus", "claimSiteInquiry"]);
  });
});

describe("вътрешни бележки", () => {
  const note = (text: string, id = ID) => addSiteInquiryNote(siteIdle, form({ id, text }));
  const TEXT = "Обадих се, не вдигна.\nДа се потърси пак утре на 0885 000 001.";

  it("продажбите добавят бележка: с автор и час, а статусът и версията за агента не се пипат", async () => {
    const before = await get();
    as("u-sales");
    expect(await note(`  ${TEXT}  `)).toMatchObject({ status: "ok", message: "Бележката е добавена" });
    as("u-owner");
    expect(await note("Втора бележка")).toMatchObject({ status: "ok" });
    const saved = await get();
    expect(saved.notes?.map((n) => [n.authorId, n.text])).toEqual([["u-sales", TEXT], ["u-owner", "Втора бележка"]]);
    expect(saved.notes?.every((n) => /^[0-9a-f-]{36}$/.test(n.id) && !Number.isNaN(Date.parse(n.at)))).toBe(true);
    expect([saved.status, saved.rev, saved.updatedAt, saved.number]).toEqual([before.status, before.rev, before.updatedAt, before.number]);
  });

  it("в журнала влиза кой и кога е добавил бележка, но не и текстът ѝ", async () => {
    as("u-sales");
    await note(TEXT);
    const saved = await get();
    const log = await audits();
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ actorKind: "staff", actorId: "u-sales", action: "update", entity: "site_inquiry", entityId: ID, before: { notes: 0 }, after: { notes: 1, noteId: saved.notes![0].id }, meta: { actor: "admin:u-sales", op: "note" } });
    expect(Date.parse(log[0].at)).not.toBeNaN();
    expect(JSON.stringify(log[0])).not.toMatch(/Обадих|не вдигна|885 000 001|Клиент|primer\.test/);
  });

  it("бележките не стигат до агента: нито в изгледа му, нито в тегленето", async () => {
    const cursor = (await inquiries.list()).cursor;
    as("u-sales");
    await note(TEXT);
    // агентът не тегли записа наново заради бележка
    expect((await inquiries.list({ cursor })).items).toHaveLength(0);
    const view = toAgentInquiry(await get());
    expect(Object.keys(view)).not.toContain("notes");
    expect(JSON.stringify(view)).not.toMatch(/notes|authorId|Обадих|не вдигна|u-sales/);
  });

  it("празна и твърде дълга бележка: грешка до полето, нищо не се пише", async () => {
    as("u-sales");
    expect(await note("   \n ")).toMatchObject({ status: "error", errors: { note: "Напишете бележката." } });
    expect(await note("а".repeat(2001))).toMatchObject({ status: "error", errors: { note: "Бележката е твърде дълга. Съкратете я до 2000 знака." } });
    expect(await note("а".repeat(2000))).toMatchObject({ status: "ok" });
    expect((await get()).notes).toHaveLength(1);
    expect(await note("x", "00000000-0000-4000-8000-000000000077")).toMatchObject({ status: "error", message: "Запитването го няма." });
  });

  it("роля без право не добавя бележка; отказът е в журнала", async () => {
    as("u-editor");
    expect(await note(TEXT)).toMatchObject({ status: "error", message: "Нямате право на това действие." });
    expect((await get()).notes ?? []).toHaveLength(0);
    const denied = (await admin.audit.list({})).rows.filter((r) => r.action === "deny");
    expect(denied[0]).toMatchObject({ action: "deny", actorId: "u-editor", entityId: "inquiries.work" });
  });
});

describe("отговорник: „Поеми“ и даване на друг", () => {
  const claim = () => claimSiteInquiry(siteIdle, form({ id: ID }));
  const give = (assigneeId: string) => changeSiteInquiryAssignee(siteIdle, form({ id: ID, assigneeId }));

  it("„Поеми“ записва отговорника, историята с admin:<id> и журнала; статусът и версията за агента не се пипат", async () => {
    const before = await get();
    as("u-sales");
    expect((await claim()).status).toBe("ok");
    const saved = await get();
    expect(saved.assigneeId).toBe("u-sales");
    expect(saved.assignmentHistory).toHaveLength(1);
    expect(saved.assignmentHistory![0]).toMatchObject({ assigneeId: "u-sales", actor: "admin:u-sales" });
    expect([saved.status, saved.rev, saved.updatedAt]).toEqual([before.status, before.rev, before.updatedAt]);
    const log = await audits();
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ actorKind: "staff", actorId: "u-sales", action: "update", entity: "site_inquiry", entityId: ID, before: { assigneeId: null }, after: { assigneeId: "u-sales" }, meta: { actor: "admin:u-sales", op: "claim" } });
    expect(JSON.stringify(log[0])).not.toMatch(/Клиент|885000001|primer\.test/);
  });

  it("второто „Поеми“ се отказва и казва кой е поел; нищо не се пише", async () => {
    as("u-sales");
    await claim();
    as("u-owner");
    expect(await claim()).toMatchObject({ status: "error", message: "Запитването вече е поето от Мария Пробна." });
    expect((await get()).assigneeId).toBe("u-sales");
    expect(await audits()).toHaveLength(1);
  });

  it("две едновременни „Поеми“: точно едното успява", async () => {
    const [owner, sales] = ["u-owner", "u-sales"].map((id) => fixtureData().staff.find((s) => s.id === id)!);
    const deps = (user: typeof owner) => ({ user, inquiries, audit: admin.audit, staff: admin.staff });
    const input = { id: ID, assigneeId: "", claim: true };
    const results = await Promise.all([assignSiteInquiry(deps(owner), input), assignSiteInquiry(deps(sales), input), assignSiteInquiry(deps(owner), input), assignSiteInquiry(deps(sales), input)]);
    const winner = (await get()).assigneeId;
    expect(["u-owner", "u-sales"]).toContain(winner);
    // победителят може да „поеме“ пак без промяна; другият винаги получава отказ
    expect(results.filter((r) => r.ok && r.changed)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toHaveLength(2);
    expect((await get()).assignmentHistory).toHaveLength(1);
    expect(await audits()).toHaveLength(1);
  });

  it("собственикът дава на друг служител и маха отговорника; всяка смяна е в историята и в журнала", async () => {
    as("u-owner");
    expect((await give("u-sales")).status).toBe("ok");
    expect((await get()).assigneeId).toBe("u-sales");
    expect((await give("")).status).toBe("ok");
    const saved = await get();
    expect(saved.assigneeId ?? null).toBeNull();
    expect(saved.assignmentHistory!.map((a) => [a.assigneeId, a.actor])).toEqual([["u-sales", "admin:u-owner"], [null, "admin:u-owner"]]);
    const log = await audits();
    expect(log).toHaveLength(2);
    expect(log.every((entry) => entry.meta?.op === "assign" && entry.actorId === "u-owner")).toBe(true);
  });

  it("същият отговорник втори път: нищо не се пише", async () => {
    as("u-owner");
    await give("u-sales");
    expect((await give("u-sales")).status).toBe("ok");
    expect((await get()).assignmentHistory).toHaveLength(1);
    expect(await audits()).toHaveLength(1);
  });

  it("отговорник може да е само активен служител, който работи по запитвания", async () => {
    as("u-owner");
    for (const bad of ["u-editor", "u-gone", "nobody"]) {
      expect((await give(bad)).errors?.assignee).toBeTruthy();
    }
    expect((await get()).assigneeId ?? null).toBeNull();
    expect(await audits()).toHaveLength(0);
  });

  it("редакторът е отказан от сървъра и за двете действия; без вход не се стига до хранилището", async () => {
    as("u-editor");
    expect(await claim()).toMatchObject({ status: "error", message: "Нямате право на това действие." });
    expect(await give("u-sales")).toMatchObject({ status: "error", message: "Нямате право на това действие." });
    as(null);
    await expect(claim()).rejects.toThrow("NEXT_REDIRECT /admin/vhod");
    expect((await get()).assigneeId ?? null).toBeNull();
    expect(await audits()).toHaveLength(0);
  });

  it("агентът не вижда отговорника и не получава запитването отново заради него", async () => {
    const cursor = (await inquiries.list()).cursor;
    as("u-sales");
    await claim();
    expect((await inquiries.list({ cursor })).items).toHaveLength(0);
    const view = JSON.stringify(toAgentInquiry(await get()));
    expect(view).not.toMatch(/assignee|assignment|u-sales/);
  });
});

describe("текстът на клиента се показва като обикновен текст", () => {
  const hostile = '<script>alert("x")</script><img src=x onerror=alert(1)> <a href="https://primer.test">връзка</a> https://primer.test & "кавички"\nвтори ред';

  it("HTML и скрипт излизат екранирани, без елементи и без връзки", () => {
    const html = renderToStaticMarkup(createElement(CustomerText, { text: hostile }));
    expect(html).not.toMatch(/<script|<img|<a[\s>]/i);
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).toContain("&lt;a href=&quot;https://primer.test&quot;&gt;");
    // точно един елемент: абзацът
    expect(html.match(/<[a-z]/gi)).toEqual(["<p"]);
    expect(html).toContain("data-customer-text");
  });
});
