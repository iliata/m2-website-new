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
const { changeSiteInquiryStatus } = await import("./actions");
const { siteIdle } = await import("./action-state");
const { changeSiteStatus, adminActor } = await import("./change");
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

  it("действие за изтриване няма: модулът изнася само смяната на статуса", async () => {
    expect(Object.keys(await import("./actions"))).toEqual(["changeSiteInquiryStatus"]);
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
