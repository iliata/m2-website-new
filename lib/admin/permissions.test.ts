import { describe, expect, it } from "vitest";
import { can, navFor, permissionMatrix } from "./permissions";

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

  it("агентът: запитванията от сайта за собственика и продажбите, състоянието само за собственика (M4)", () => {
    expect(leaves("owner")).toEqual(expect.arrayContaining(["agent-zapitvania", "agent-sastoyanie"]));
    expect(leaves("sales")).toContain("agent-zapitvania");
    expect(leaves("sales")).not.toContain("agent-sastoyanie");
    expect(ids("editor")).not.toContain("agent");
    expect(can("sales", "inquiries.work")).toBe(true);
    expect(can("editor", "inquiries.work")).toBe(false);
    expect(can("owner", "agent.status")).toBe(true);
    expect(can("sales", "agent.status")).toBe(false);
    expect(can("editor", "agent.status")).toBe(false);
  });

  it("действията: цени само собственик и продажби, износ и журнал само собственик", () => {
    expect(can("editor", "inquiries.read")).toBe(false);
    expect(can("editor", "inquiries.prices")).toBe(false);
    expect(can("sales", "inquiries.prices")).toBe(true);
    expect(can("sales", "inquiries.export")).toBe(false);
    expect(can("sales", "audit.read")).toBe(false);
    expect(can("owner", "inquiries.export")).toBe(true);
    expect(can(null, "dashboard.view")).toBe(false);
    for (const roles of Object.values(permissionMatrix)) expect(roles).toContain("owner");
  });
});
