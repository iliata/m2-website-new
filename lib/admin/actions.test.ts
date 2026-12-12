/**
 * Проверките на правата и входът, през истинския разработчески вход и локалното хранилище (бисквитките, кешът и
 * пренасочванията на Next са подменени). Действията за запитванията се проверяват в site-inquiries/site-inquiries.test.ts.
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

const store = createLocalStore(file);
const as = (id: string | null) => (id ? jar.set(DEV_COOKIE, id) : jar.delete(DEV_COOKIE));
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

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

  it("без вход и спрян служител нямат достъп", async () => {
    as(null);
    expect(await checkStaff("inquiries.read", "test")).toMatchObject({ ok: false, reason: "anonymous" });
    as("u-gone");
    expect(await checkStaff("inquiries.read", "test")).toMatchObject({ ok: false, reason: "anonymous" });
  });

  it("продажбите и собственикът работят по запитванията; продажбите нямат журнал и състояние на агента", async () => {
    as("u-sales");
    expect((await checkStaff("inquiries.work", "test")).ok).toBe(true);
    expect((await checkStaff("audit.read", "test")).ok).toBe(false);
    expect((await checkStaff("agent.status", "test")).ok).toBe(false);
    as("u-owner");
    expect((await checkStaff("inquiries.work", "test")).ok).toBe(true);
    expect((await checkStaff("audit.read", "test")).ok).toBe(true);
  });
});

describe("разработческият вход", () => {
  it("входът и изходът влизат в журнала", async () => {
    await expect(actions.signInAs(form({ userId: "u-sales" }))).rejects.toThrow("NEXT_REDIRECT /admin");
    expect(jar.get(DEV_COOKIE)).toBe("u-sales");
    await expect(actions.signOut()).rejects.toThrow("NEXT_REDIRECT /admin/vhod");
    const { rows } = await store.audit.list({ entity: "session" });
    expect(rows.map((r) => [r.action, r.actorId]).sort()).toEqual([["login", "u-sales"], ["logout", "u-sales"]]);
  });

  it("непознат или спрян служител не влиза", async () => {
    await expect(actions.signInAs(form({ userId: "u-gone" }))).rejects.toThrow("NEXT_REDIRECT /admin/vhod");
    await expect(actions.signInAs(form({ userId: "nobody" }))).rejects.toThrow("NEXT_REDIRECT /admin/vhod");
    expect((await store.audit.list({ entity: "session" })).rows).toHaveLength(0);
  });

  it("модулът изнася само входа и изхода", () => {
    expect(Object.keys(actions).sort()).toEqual(["signInAs", "signOut"]);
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
    await expect(actions.signInAs(form({ userId: "u-owner" }))).rejects.toThrow("NEXT_NOT_FOUND");
    as("u-owner");
    expect(await checkStaff("inquiries.read", "test")).toMatchObject({ ok: false, reason: "disabled" });
  });

  it("входът през Access се включва само изрично и само с D1; без хранилище панелът пак е затворен", async () => {
    const { accessSettings } = await import("./auth/access");
    const { getAuthProvider, adminEnabled } = await import("./auth");
    const full = { M2_ADMIN_AUTH: "access", M2_ACCESS_TEAM_DOMAIN: "m2-test", M2_ACCESS_AUD: "aud-x" };
    expect(accessSettings({})).toBeNull();
    expect(accessSettings({ ...full, M2_ADMIN_AUTH: "" })).toBeNull();
    expect(accessSettings({ ...full, M2_ACCESS_AUD: "" })).toBeNull();
    expect(accessSettings({ ...full, M2_ACCESS_TEAM_DOMAIN: "evil.example.com" })).toBeNull();
    // всичко е зададено, но няма връзка с D1 (тук няма Cloudflare)
    expect(accessSettings(full)).toBeNull();
    Object.assign(env, full);
    try {
      expect(getAuthProvider()).toBeNull();
      expect(adminEnabled()).toBe(false);
      // с D1: доставчикът е Access, но панелът остава затворен, докато няма хранилище (етап П2)
      const { createSqliteD1 } = await import("@/lib/storage/sqlite-d1");
      const ctx = Symbol.for("__cloudflare-context__");
      (globalThis as Record<symbol, unknown>)[ctx] = { env: { DB: createSqliteD1() } };
      try {
        expect(getAuthProvider()?.kind).toBe("access");
        expect(adminEnabled()).toBe(false);
        expect(await checkStaff("inquiries.read", "test")).toMatchObject({ ok: false, reason: "disabled" });
      } finally {
        delete (globalThis as Record<symbol, unknown>)[ctx];
      }
    } finally {
      for (const k of Object.keys(full)) delete env[k];
    }
  });
});
