import { describe, expect, it } from "vitest";
import { cleanDescription, leadSentence } from "./description";

describe("cleanDescription (решение 9, Фаза 3)", () => {
  it("маха връзките към 3D планери на производителите", () => {
    const html =
      '<p>Фаянс за стени.</p><p><a href="https://www.roca.com/3d"><strong>Планирай банята си в 3D</strong>Професионален 3D планер</a></p><p><a href="https://x"><strong>Виж пода в твоята стая</strong>Качи снимка</a></p>';
    expect(cleanDescription(html)).toBe("<p>Фаянс за стени.</p>");
  });

  it("маха редовете с телефон, имейл и шоурума (те са в карето за шоурума)", () => {
    const html =
      "<p>Издръжлив под.</p><p>За цена, наличност и срок на доставка се обадете на 0885 28 10 01 или пишете на office@m2-bg.com.</p><p>Мостри има в шоурума ни в София.</p>";
    expect(cleanDescription(html)).toBe("<p>Издръжлив под.</p>");
  });

  it("маха снимките и празните връзки, а документите отварят в нов прозорец", () => {
    const html = '<p><img src="a.jpg" alt="">Текст</p><p><a>Data sheet</a></p><p><a href="https://m2carpets.com/a.pdf"><strong>Data sheet 4</strong></a></p>';
    expect(cleanDescription(html)).toBe(
      '<p>Текст</p><p><a href="https://m2carpets.com/a.pdf" target="_blank" rel="noopener noreferrer"><strong>Data sheet 4</strong></a></p>',
    );
  });

  it("пази само безопасните етикети и маха атрибутите им", () => {
    expect(cleanDescription('<h2 locale="bg">Предимства</h2><ul><li k="1">Меки връзки</li></ul><script>x</script>')).toBe(
      "<h3>Предимства</h3><ul><li>Меки връзки</li></ul>",
    );
  });
});

describe("leadSentence (под заглавието)", () => {
  it("без името с главни букви в началото", () => {
    expect(
      leadSentence(
        "<p><strong>BERRY ALLOC CADENZA 4V ALLEGRO 1613/62001918</strong> е ламиниран паркет на BerryAlloc от колекция Cadenza 4V. Дъските са с дебелина 8 mm.</p>",
      ),
    ).toBe("Ламиниран паркет на BerryAlloc от колекция Cadenza 4V.");
  });
  it("обикновено изречение остава; празно описание → null", () => {
    expect(leadSentence("<p>Подходящ за стени в бани и кухни. Още текст.</p>")).toBe("Подходящ за стени в бани и кухни.");
    expect(leadSentence("")).toBeNull();
  });
});

describe("преглед Д1", () => {
  it("маха връзките към файловете на стария сайт m2-bg.com (няма да ги има)", () => {
    const html =
      '<p>Под от дъб.</p><ul><li><a href="https://m2-bg.com/file/84/skema-palladio-s650-technical-sheet.pdf">Технически лист</a></li><li><a href="https://www.m2-bg.com/file/88/x.pdf"><strong>Каталог</strong></a></li></ul><p>Виж <a href="https://skema.eu/a.pdf">листа на производителя</a>.</p>';
    expect(cleanDescription(html)).toBe(
      '<p>Под от дъб.</p><p>Виж <a href="https://skema.eu/a.pdf" target="_blank" rel="noopener noreferrer">листа на производителя</a>.</p>',
    );
  });

  it("клас R10 / R12 под заглавието: първо на човешки език, класът в скоби", () => {
    expect(leadSentence("<p>Tarasafe Plus е противоплъзгаща PVC настилка с клас R10.</p>")).toBe(
      "Tarasafe Plus е противоплъзгаща PVC настилка със защита от хлъзгане за баня и кухня (клас R10).",
    );
    expect(leadSentence("<p>Tarasafe Super е настилка с клас R12 за кухни.</p>")).toBe(
      "Tarasafe Super е настилка с висока защита от хлъзгане (клас R12) за кухни.",
    );
    expect(leadSentence("<p>Topaz 70 е PVC настилка, противоплъзгане R10 и шумоизолация 13 dB.</p>")).toBe(
      "Topaz 70 е PVC настилка, защита от хлъзгане за баня и кухня (клас R10) и шумоизолация 13 dB.",
    );
  });

  it("името на модела не се пипа („Safetred Universal R11“, бутон Roca „AC2“ е модел, не клас)", () => {
    expect(leadSentence("<p>Safetred Universal R11 е PVC настилка.</p>")).toBe("Safetred Universal R11 е PVC настилка.");
    expect(leadSentence("<p>AC2 - Двоен бутон от колекция In-Wall.</p>")).toBe("AC2 - Двоен бутон от колекция In-Wall.");
  });
});
