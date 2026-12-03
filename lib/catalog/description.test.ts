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
