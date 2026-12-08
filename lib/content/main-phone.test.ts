import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { mainPhone } = await import("./index");
const { site } = await import("@/content/site");

describe("телефонът за „Обадете се“ идва от обекта в панела", () => {
  it("първият попълнен телефон на обекта", () => {
    const loc = { phones: [{ href: "tel:+359885000001", display: "+359 885 00 00 01", person: null }, { href: "tel:+359885000002", display: "+359 885 00 00 02", person: "Тест" }] };
    expect(mainPhone(loc)).toEqual({ href: "tel:+359885000001", display: "+359 885 00 00 01" });
  });

  it("празен ред се прескача", () => {
    const loc = { phones: [{ href: " ", display: "", person: null }, { href: "tel:+359885000002", display: "+359 885 00 00 02", person: null }] };
    expect(mainPhone(loc).href).toBe("tel:+359885000002");
  });

  it("обект без телефон: резервата от content/site.ts", () => {
    expect(mainPhone({ phones: [] })).toEqual({ href: site.phone.href, display: site.phone.display });
  });
});
