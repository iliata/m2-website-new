import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { HONEYPOT, isBot, parseInquiry } = await import("./inquiry");

const jpeg = (bytes: number[]) => `data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`;
const base = { name: "Иван", phone: "0888 123 456" };

describe("запитване: защита (преглед В8)", () => {
  it("скритото поле: попълнено → робот", () => {
    expect(isBot({ ...base, [HONEYPOT]: "http://spam.example" })).toBe(true);
    expect(isBot({ ...base, [HONEYPOT]: "" })).toBe(false);
    expect(isBot(base)).toBe(false);
    expect(isBot(null)).toBe(false);
  });

  it("картинката трябва наистина да е JPEG (FF D8 FF), не само да го пише", () => {
    expect(parseInquiry({ ...base, pictures: [jpeg([0xff, 0xd8, 0xff, 0xe0, 0, 0x10])] }).ok).toBe(true);
    const png = parseInquiry({ ...base, pictures: [jpeg([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])] });
    expect(png).toEqual({ ok: false, error: "bad" });
    expect(parseInquiry({ ...base, pictures: ["data:image/jpeg;base64,"] })).toEqual({ ok: false, error: "bad" });
  });
});
