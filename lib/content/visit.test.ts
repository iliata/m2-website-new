import { describe, expect, it } from "vitest";
import { emptyVisit, normalizeVisit, visitHasContent, visitShown } from "./visit";

describe("„Как да ни намерите“: скрито, докато не е попълнено и потвърдено", () => {
  it("празният запис не показва нищо и блокът е скрит", () => {
    const v = visitShown(emptyVisit());
    expect(v).toEqual({ notes: [], photos: [] });
    expect(visitHasContent(v)).toBe(false);
  });

  it("попълнено, но непотвърдено: скрито", () => {
    const doc = { ...emptyVisit(), parking: { text: "Безплатен паркинг пред входа", confirmed: false } };
    expect(visitHasContent(visitShown(doc))).toBe(false);
  });

  it("потвърдено, но празно (само интервали): скрито", () => {
    const doc = { ...emptyVisit(), entrance: { text: "   ", confirmed: true } };
    expect(visitShown(doc).notes).toEqual([]);
  });

  it("попълнено и потвърдено: видимо, изрязано, в реда вход → паркиране → път", () => {
    const doc = { ...emptyVisit(), route: { text: " Автобус № 0 до спирка „Проба“ ", confirmed: true }, entrance: { text: "Входът е отпред", confirmed: true } };
    const v = visitShown(doc);
    expect(v.notes).toEqual([
      { id: "entrance", text: "Входът е отпред" },
      { id: "route", text: "Автобус № 0 до спирка „Проба“" },
    ]);
    expect(visitHasContent(v)).toBe(true);
  });

  it("снимките излизат само с потвърждение и само с адрес и описание", () => {
    const photos = [{ src: "/img/proba.webp", alt: "Проба" }, { src: "/img/bez-opisanie.webp", alt: " " }, { src: "", alt: "Без адрес" }];
    expect(visitShown({ ...emptyVisit(), photos, photosConfirmed: false }).photos).toEqual([]);
    expect(visitShown({ ...emptyVisit(), photos, photosConfirmed: true }).photos).toEqual([{ src: "/img/proba.webp", alt: "Проба" }]);
  });

  it("стар или повреден запис става празен и скрит, без грешка", () => {
    for (const raw of [null, undefined, "x", 42, [], { entrance: "текст", photos: [{ src: 1 }], photosConfirmed: "true" }]) {
      expect(visitHasContent(visitShown(normalizeVisit(raw)))).toBe(false);
    }
  });
});

describe("„Проверете мостра“: текстът след изпращане", () => {
  it("казва, че ще проверим и потвърдим, и никога, че мострата е изложена", async () => {
    const { inquiryText } = await import("@/content/my-room");
    const all = [inquiryText.sample.sent.title, inquiryText.sample.sent.text, inquiryText.sample.lead].join(" ");
    expect(inquiryText.sample.sent.text).toContain("ще Ви потвърдим");
    expect(all).not.toMatch(/изложена е|е в шоурума|има я/i);
  });
});
