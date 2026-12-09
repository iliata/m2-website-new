import { describe, expect, it } from "vitest";
import { normalizePhone } from "./phone";
import { isHoneypotFilled, limits, validateSubmission } from "./validate";

/** Измислени данни за тестовете: няма истински клиент */
const base = { source: "general", name: "Тест Тестов", phone: "0885 000 001", consent: true, page: "/zapitvane" };
const jpeg = (bytes: number[]) => `data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`;
const errors = (body: unknown) => {
  const r = validateSubmission(body);
  return r.ok ? {} : r.fields;
};

describe("„Проверете мостра преди посещение“ (sample_check)", () => {
  const today = new Date("2026-12-09T10:00:00Z");
  const sample = { ...base, source: "sample_check", products: [{ name: "Проба", code: "TEST-1" }] };
  it("приема продукт и ден за посещение от днес до година напред", () => {
    const r = validateSubmission({ ...sample, visitDate: "2026-12-09" }, today);
    expect(r.ok && r.value.source).toBe("sample_check");
    expect(r.ok && r.value.visitDate).toBe("2026-12-09");
    expect(validateSubmission({ ...sample, visitDate: "2027-12-09" }, today).ok).toBe(true);
  });
  it("денят е по желание", () => {
    const r = validateSubmission(sample, today);
    expect(r.ok && r.value.visitDate).toBeUndefined();
  });
  it("минал ден, ден след година, несъществуващ ден или друг формат: грешка по полето", () => {
    for (const v of ["2026-12-08", "2028-01-01", "2026-02-30", "09.12.2026", "2026-12-9", "2026-12-09T10:00"]) {
      const r = validateSubmission({ ...sample, visitDate: v }, today);
      expect(r.ok ? null : r.fields.visitDate, v).toBe("invalid");
    }
  });
  it("без продукт: грешка, нищо не се записва", () => {
    const r = validateSubmission({ ...sample, products: [] }, today);
    expect(r.ok ? null : r.fields.products).toBe("required");
  });
  it("денят се чете само за sample_check", () => {
    const r = validateSubmission({ ...base, visitDate: "2026-12-10" }, today);
    expect(r.ok && "visitDate" in r.value).toBe(false);
  });
  it("софийският ден: в 23:30 UTC на 9-ти в София вече е 10-ти", () => {
    const late = new Date("2026-12-09T23:30:00Z");
    expect(validateSubmission({ ...sample, visitDate: "2026-12-09" }, late).ok).toBe(false);
    expect(validateSubmission({ ...sample, visitDate: "2026-12-10" }, late).ok).toBe(true);
  });
});

describe("телефонът в един вид", () => {
  it.each([
    ["0885 28 10 01", "+359885281001"],
    ["0885-281-001", "+359885281001"],
    ["(02) 123 4567", "+35921234567"],
    ["359885281001", "+359885281001"],
    ["+359 885 281 001", "+359885281001"],
    ["+359 (0) 885 281 001", "+359885281001"],
    ["00359885281001", "+359885281001"],
  ])("български: %s → %s", (input, expected) => {
    expect(normalizePhone(input)).toEqual({ ok: true, phone: expected });
  });

  it.each([
    ["+44 20 7946 0958", "+442079460958"],
    ["+1 (212) 555-0100", "+12125550100"],
    ["0049 30 901820", "+4930901820"],
  ])("международен номер не се отказва и не се пипа: %s", (input, expected) => {
    expect(normalizePhone(input)).toEqual({ ok: true, phone: expected });
  });

  it("номер без код на държава, който не е български, остава с цифрите си", () => {
    expect(normalizePhone("885281001")).toEqual({ ok: true, phone: "885281001" });
  });

  it("празно е позволено (може да има само имейл); букви и твърде къс или дълъг номер се отказват", () => {
    expect(normalizePhone("  ")).toEqual({ ok: true, phone: "" });
    expect(normalizePhone("обадете се")).toEqual({ ok: false });
    expect(normalizePhone("12345")).toEqual({ ok: false });
    expect(normalizePhone("+1234567890123456")).toEqual({ ok: false });
  });
});

describe("проверка на запитването", () => {
  it("валидно запитване: полетата са подрязани, телефонът е нормализиран, имейлът е с малки букви", () => {
    const r = validateSubmission({ ...base, name: "  Тест Тестов ", email: " Test@Primer.TEST ", area: "24,5", message: " здравейте " });
    expect(r).toMatchObject({
      ok: true,
      value: { source: "general", name: "Тест Тестов", phone: "+359885000001", email: "test@primer.test", areaM2: 24.5, message: "здравейте", sourcePage: "/zapitvane", pro: false, idempotencyKey: null },
    });
  });

  it("нужен е телефон или имейл", () => {
    expect(errors({ ...base, phone: "" })).toEqual({ contact: "required" });
    expect(validateSubmission({ ...base, phone: "", email: "a@primer.test" }).ok).toBe(true);
  });

  it("без съгласие се отказва; само точно true е съгласие", () => {
    expect(errors({ ...base, consent: false })).toEqual({ consent: "required" });
    expect(errors({ ...base, consent: "on" })).toEqual({ consent: "required" });
    const { consent: _omit, ...without } = base;
    void _omit;
    expect(errors(without)).toEqual({ consent: "required" });
  });

  it("грешките идват по полета, всички наведнъж", () => {
    expect(errors({ ...base, phone: "abc", email: "не-е-имейл", area: "много", consent: false })).toEqual({
      phone: "invalid",
      email: "invalid",
      area: "invalid",
      consent: "required",
    });
  });

  it("дължините се пазят: по-дълго се отказва, не се реже тихо", () => {
    expect(errors({ ...base, name: "а".repeat(limits.name + 1) })).toEqual({ name: "tooLong" });
    expect(errors({ ...base, message: "а".repeat(limits.message + 1) })).toEqual({ message: "tooLong" });
    expect(errors({ ...base, email: `${"a".repeat(limits.email)}@primer.test` })).toEqual({ email: "tooLong" });
    expect(errors({ ...base, phone: "1".repeat(limits.phone + 1) })).toEqual({ phone: "tooLong" });
    expect(validateSubmission({ ...base, message: "а".repeat(limits.message) }).ok).toBe(true);
  });

  it("квадратурата: число с точка или запетая, по избор с „м²“; нула и текст се отказват", () => {
    const area = (v: string) => {
      const r = validateSubmission({ ...base, area: v });
      return r.ok ? r.value.areaM2 : "invalid";
    };
    expect(area("24")).toBe(24);
    expect(area("24.5")).toBe(24.5);
    expect(area("24,5 м²")).toBe(24.5);
    expect(area("30 кв.м")).toBe(30);
    expect(area("")).toBeUndefined();
    expect(area("0")).toBe("invalid");
    expect(area("около 20")).toBe("invalid");
  });

  it("източникът трябва да е един от входовете на сайта", () => {
    expect(errors({ ...base, source: "telegram" })).toEqual({ source: "invalid" });
    expect(errors({ ...base, source: undefined })).toEqual({ source: "invalid" });
    expect(errors(null)).toEqual({ source: "invalid" });
    expect(errors("текст")).toEqual({ source: "invalid" });
  });

  it("запитване от стая иска препратка към стаята; за другите входове блокът се пропуска", () => {
    expect(errors({ ...base, source: "visualizer_room" })).toEqual({ visualizer: "required" });
    expect(errors({ ...base, source: "visualizer_room", visualizer: { savedRoomId: "<script>" } })).toEqual({ visualizer: "invalid" });
    const room = validateSubmission({ ...base, source: "visualizer_room", visualizer: { savedRoomId: "mabc123def", roomId: "hol", roomLabel: "Хол" } });
    expect(room).toMatchObject({ ok: true, value: { visualizer: { savedRoomId: "mabc123def", roomId: "hol", roomLabel: "Хол" } } });
    const own = validateSubmission({ ...base, source: "visualizer_room", visualizer: { savedRoomId: "mabc123def", roomLabel: "Вашата снимка" } });
    expect(own).toMatchObject({ ok: true, value: { visualizer: { roomId: null } } });
    const general = validateSubmission({ ...base, visualizer: { savedRoomId: "mabc123def", roomLabel: "Хол" } });
    expect(general.ok && general.value.visualizer).toBeUndefined();
  });

  it("продуктите: чете само име, код, id на варианта и повърхност; цената и всичко друго се пропуска", () => {
    const r = validateSubmission({
      ...base,
      products: [
        { name: "Тестов под", code: "0012345", href: "/podove/x", price: "23,50 €", image: "/x.jpg", surface: "floor" },
        { name: "Запазен продукт", variantId: "item-1", surface: "таван" },
        { foo: 1 },
        "низ",
      ],
    });
    expect(r.ok && r.value.items).toEqual([
      { name: "Тестов под", code: "0012345", surface: "floor" },
      { name: "Запазен продукт", variantId: "item-1" },
    ]);
    expect(JSON.stringify(r)).not.toMatch(/price|23,50|href/);
  });

  it("кодът е текст: водещите нули се пазят", () => {
    const r = validateSubmission({ ...base, products: [{ name: "x", code: "000123" }] });
    expect(r.ok && r.value.items[0].code).toBe("000123");
  });

  it("картинките: трябва да са истински JPEG и не повече от позволените", () => {
    const ok = jpeg([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
    const r = validateSubmission({ ...base, pictures: [ok, ok] });
    expect(r.ok && r.value.picturesAttached).toBe(2);
    expect(errors({ ...base, pictures: [jpeg([0x89, 0x50, 0x4e, 0x47])] })).toEqual({ pictures: "invalid" });
    expect(errors({ ...base, pictures: Array(limits.pictures + 1).fill(ok) })).toEqual({ pictures: "tooBig" });
  });

  it("ключът срещу повторно изпращане: 16–80 знака от букви, цифри, тире и долна черта", () => {
    const key = "3f0c2a1e-7b1d-4c55-9f0a-1234567890ab";
    const r = validateSubmission({ ...base, idempotencyKey: key });
    expect(r.ok && r.value.idempotencyKey).toBe(key);
    expect(errors({ ...base, idempotencyKey: "кратък" })).toEqual({ idempotencyKey: "invalid" });
    expect(errors({ ...base, idempotencyKey: "a b c d e f g h i j k l" })).toEqual({ idempotencyKey: "invalid" });
  });

  it("адресът на страницата е само път в сайта", () => {
    const page = (v: string) => {
      const r = validateSubmission({ ...base, page: v });
      return r.ok ? r.value.sourcePage : null;
    };
    expect(page("/podove/laminat/x?v=1")).toBe("/podove/laminat/x?v=1");
    expect(page("https://evil.example/x")).toBe("");
    expect(page("//evil.example")).toBe("");
    expect(page("javascript:alert(1)")).toBe("");
  });

  it("скритото поле: попълнено → робот", () => {
    expect(isHoneypotFilled({ ...base, website: "http://spam.example" })).toBe(true);
    expect(isHoneypotFilled({ ...base, website: "  " })).toBe(false);
    expect(isHoneypotFilled(base)).toBe(false);
    expect(isHoneypotFilled(null)).toBe(false);
  });
});
