import { describe, expect, it } from "vitest";
import { can, nav, navFor, permissionMatrix } from "./permissions";

const ids = (role: Parameters<typeof navFor>[0]) => navFor(role).map((s) => s.id);
const leaves = (role: Parameters<typeof navFor>[0]) => navFor(role).flatMap((s) => (s.children ?? []).map((c) => c.id));

describe("правата (§7)", () => {
  it("собственикът вижда всички раздели", () => {
    expect(ids("owner")).toEqual(["nachalo", "zapitvania", "agent", "katalog", "vizualizator", "sadarzhanie", "seo", "nastroyki"]);
    expect(leaves("owner")).toContain("zhurnal");
  });

  it("продажбите виждат таблото и запитванията, без SEO и настройки", () => {
    expect(ids("sales")).toContain("nachalo");
    expect(ids("sales")).toContain("zapitvania");
    expect(ids("sales")).not.toContain("seo");
    expect(ids("sales")).not.toContain("nastroyki");
  });

  it("редакторът не вижда запитванията и журнала", () => {
    expect(ids("editor")).not.toContain("zapitvania");
    expect(leaves("editor")).not.toContain("zhurnal");
    expect(leaves("editor")).toContain("firma");
  });

  it("запитванията са един раздел, към списъка от формите на сайта; състоянието на агента е само за собственика (M4)", () => {
    expect(nav.find((s) => s.id === "zapitvania")?.href).toBe("/admin/agent/zapitvania");
    expect(nav.flatMap((s) => [s, ...(s.children ?? [])]).filter((x) => x.label.includes("Запитвания"))).toHaveLength(1);
    expect(leaves("owner")).toContain("agent-sastoyanie");
    expect(leaves("owner")).not.toContain("agent-zapitvania");
    expect(ids("sales")).not.toContain("agent");
    expect(ids("editor")).not.toContain("agent");
    expect(can("sales", "inquiries.work")).toBe(true);
    expect(can("editor", "inquiries.work")).toBe(false);
    expect(can("owner", "agent.status")).toBe(true);
    expect(can("sales", "agent.status")).toBe(false);
    expect(can("editor", "agent.status")).toBe(false);
  });

  it("действията: журналът е само за собственика; права за цени и износ на запитвания вече няма", () => {
    expect(can("editor", "inquiries.read")).toBe(false);
    expect(can("sales", "audit.read")).toBe(false);
    expect(can("owner", "audit.read")).toBe(true);
    expect(Object.keys(permissionMatrix).filter((k) => k.startsWith("inquiries."))).toEqual(["inquiries.read", "inquiries.work"]);
    expect(can(null, "dashboard.view")).toBe(false);
    for (const roles of Object.values(permissionMatrix)) expect(roles).toContain("owner");
  });
});
