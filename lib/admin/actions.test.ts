/**
 * Сървърните действия и проверките на правата, през истинския разработчески вход и локалното хранилище
 * (бисквитките, кешът и пренасочванията на Next са подменени). Показва, че правилата и правата се пазят на сървъра,
 * не само във формата.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fixtureData, tempStoreFile } from "./test-fixtures";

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

const file = tempStoreFile();
process.env.ADMIN_LOCAL_STORE = file;

const { createLocalStore } = await import("./store/local");
const actions = await import("./actions");
const { checkStaff } = await import("./guard");
const { DEV_COOKIE } = await import("./auth/dev");
const { idle } = await import("./action-state");

const store = createLocalStore(file);
const as = (id: string | null) => (id ? jar.set(DEV_COOKIE, id) : jar.delete(DEV_COOKIE));
const form = (o: Record<string, string | number>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, String(v));
  return f;
};
const get = async (n: string) => (await store.inquiries.getByNumber(n))!;

beforeEach(async () => {
  await store.replace(fixtureData());
  jar.clear();
});

describe("проверките на правата на сървъра", () => {
  it("редакторът е отказан за запитванията, с запис в журнала", async () => {
    as("u-editor");
    const c = await checkStaff("inquiries.read", "test");
    expect(c).toMatchObject({ ok: false, reason: "forbidden" });
    const { rows } = await store.audit.list({ entity: "permission" });
    expect(rows[0]).toMatchObject({ action: "deny", actorId: "u-editor", entityId: "inquiries.read" });
  });

  it("редакторът не може да поеме или смени статус, дори с пряко извикване на действието", async () => {
    as("u-editor");
    const claim = await actions.claimInquiry(idle, form({ number: "Z-2026-000001" }));
    expect(claim).toMatchObject({ status: "error" });
    const status = await actions.changeStatus(idle, form({ number: "Z-2026-000002", version: 1, to: "dropped", reason: "x" }));
    expect(status).toMatchObject({ status: "error" });
    expect((await get("Z-2026-000001")).assigneeId).toBeNull();
    expect((await get("Z-2026-000002")).status).toBe("in_progress");
  });

  it("без вход: към входа; спрян служител губи достъп при следващата заявка", async () => {
    as(null);
    await expect(actions.claimInquiry(idle, form({ number: "Z-2026-000001" }))).rejects.toThrow("NEXT_REDIRECT /admin/vhod");
    as("u-gone");
    expect(await checkStaff("inquiries.read", "test")).toMatchObject({ ok: false, reason: "anonymous" });
  });

  it("продажбите и собственикът минават; продажбите нямат износ и журнал", async () => {
    as("u-sales");
    expect((await checkStaff("inquiries.work", "test")).ok).toBe(true);
    expect((await checkStaff("inquiries.export", "test")).ok).toBe(false);
    expect((await checkStaff("audit.read", "test")).ok).toBe(false);
    as("u-owner");
    expect((await checkStaff("inquiries.export", "test")).ok).toBe(true);
  });
});

describe("правилата за статусите се пазят от действията", () => {
  it("„Чака обратна връзка“ без дата, „Приключено“ без резултат, „Отпаднало“ без причина: отказ, нищо не се записва", async () => {
    as("u-sales");
    const n = "Z-2026-000002";
    expect(await actions.changeStatus(idle, form({ number: n, version: 1, to: "waiting" }))).toMatchObject({ status: "error", errors: { nextContactOn: expect.any(String) } });
    expect(await actions.changeStatus(idle, form({ number: n, version: 1, to: "closed" }))).toMatchObject({ status: "error", errors: { result: expect.any(String) } });
    expect(await actions.changeStatus(idle, form({ number: n, version: 1, to: "dropped" }))).toMatchObject({ status: "error", errors: { reason: expect.any(String) } });
    expect(await get(n)).toMatchObject({ status: "in_progress", version: 1 });
  });

  it("с нужните полета минава и записва задачата; повторно със старата версия дава конфликт с двете стойности", async () => {
    as("u-sales");
    const n = "Z-2026-000002";
    const day = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    expect(await actions.changeStatus(idle, form({ number: n, version: 1, to: "waiting", nextContactOn: day }))).toMatchObject({ status: "ok" });
    expect(await get(n)).toMatchObject({ status: "waiting", nextContactOn: day, version: 2 });
    as("u-owner");
    const late = await actions.changeStatus(idle, form({ number: n, version: 1, to: "dropped", reason: "x" }));
    expect(late.status).toBe("error");
    expect(late.conflict?.now).toContain("Чака обратна връзка");
    expect(late.conflict?.mine).toContain("Отпаднало");
  });

  it("отваряне отново пази историята", async () => {
    as("u-owner");
    const n = "Z-2026-000003";
    expect(await actions.changeStatus(idle, form({ number: n, version: 1, to: "in_progress" }))).toMatchObject({ status: "ok" });
    const events = await store.inquiries.events("inq-3");
    expect(events.at(-1)).toMatchObject({ kind: "reopened", from: "closed", detail: "sale" });
  });

  it("второто поемане казва кой е поел", async () => {
    as("u-sales");
    expect(await actions.claimInquiry(idle, form({ number: "Z-2026-000001" }))).toMatchObject({ status: "ok" });
    as("u-owner");
    expect(await actions.claimInquiry(idle, form({ number: "Z-2026-000001" }))).toMatchObject({ status: "error", message: "Вече е поето от Мария Пробна." });
  });
});

describe("затворено по подразбиране", () => {
  const env = process.env as Record<string, string | undefined>;
  const was = env.NODE_ENV;
  beforeAll(() => {
    env.NODE_ENV = "production";
  });
  afterAll(() => {
    env.NODE_ENV = was;
  });

  it("в продукционна версия без истински вход няма доставчик, няма хранилище, разработческият вход не тръгва", async () => {
    const { getAuthProvider, adminEnabled } = await import("./auth");
    const { createDevAuth, devAuthAllowed } = await import("./auth/dev");
    const { getStore } = await import("./store");
    expect(getAuthProvider()).toBeNull();
    expect(adminEnabled()).toBe(false);
    expect(devAuthAllowed()).toBe(false);
    expect(() => createDevAuth(store.staff)).toThrow();
    expect(() => getStore()).toThrow();
    as("u-owner");
    await expect(actions.claimInquiry(idle, form({ number: "Z-2026-000001" }))).rejects.toThrow("NEXT_NOT_FOUND");
    expect((await get("Z-2026-000001")).assigneeId).toBeNull();
  });
});
