import { info } from "@/content/needinfo";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { catalogText, seriesText } from "@/content/catalog";
import { servicesPage } from "@/content/pages";
import { offerLd } from "@/lib/seo";
import { cleanDescription } from "./description";
import { amountText, money, priceOrAsk, priceText, promoOf, promoPercent } from "./price";
import { cardPrice } from "./query";
import { offerPicks } from "./retail";
import type { Price, Series, Variant } from "./types";

const eur = (amount: number, unit?: string): Price => ({ amount, currency: "EUR", ...(unit ? { unit } : {}) });

describe("цената (етап О3, решения 50 и 51)", () => {
  it("е с ДДС и с мярката точно от данните", () => {
    expect(money(24.9)).toBe("24,90");
    expect(priceText(eur(24.9, "м²"))).toBe("24,90 €/м² с ДДС");
    expect(priceText(eur(229.2, "бр."))).toBe("229,20 €/бр. с ДДС");
    expect(priceText(eur(12, "л.м."))).toBe("12,00 €/л.м. с ДДС");
    expect(priceText(eur(80, "сет"))).toBe("80,00 €/сет с ДДС");
  });

  it("без мярка в данните показва само сумата, без да измисля мярка", () => {
    expect(priceText(eur(15))).toBe("15,00 € с ДДС");
    expect(amountText(eur(15))).toBe("15,00 €");
  });

  it("без цена: „Цена при запитване“", () => {
    expect(priceOrAsk(null)).toBe("Цена при запитване");
    expect(priceOrAsk(undefined)).toBe(catalogText.priceOnRequest);
  });

  it("мярката под голямата сума на продуктовата страница също казва ДДС", () => {
    expect(seriesText.perUnit("м²")).toBe("/м² с ДДС");
    expect(seriesText.perUnit()).toBe("с ДДС");
  });

  it("картата: „от …“ само при различни цени", () => {
    const series = (prices: number[]) => ({ priceFrom: eur(Math.min(...prices), "м²"), variants: prices.map((p) => ({ price: eur(p, "м²") })) }) as unknown as Series;
    expect(cardPrice(series([20, 25]))).toBe("от 20,00 €/м² с ДДС");
    expect(cardPrice(series([20, 20]))).toBe("20,00 €/м² с ДДС");
    expect(cardPrice({ priceFrom: null, variants: [] } as unknown as Series)).toBeNull();
  });
});

describe("промоцията: само когато данните имат и двете цени", () => {
  it("стара по-висока цена в същата мярка → промоция и процент от данните", () => {
    const v = { price: eur(80, "м²"), oldPrice: eur(100, "м²") };
    expect(promoOf(v)).toEqual({ price: v.price, old: v.oldPrice });
    expect(promoPercent(v)).toBe(20);
  });

  it("без стара цена, по-ниска стара цена или друга мярка → няма промоция", () => {
    expect(promoOf({ price: eur(80, "м²"), oldPrice: null })).toBeNull();
    expect(promoOf({ price: eur(80, "м²"), oldPrice: eur(80, "м²") })).toBeNull();
    expect(promoOf({ price: eur(80, "м²"), oldPrice: eur(70, "м²") })).toBeNull();
    expect(promoOf({ price: eur(80, "м²"), oldPrice: eur(100, "пакет") })).toBeNull();
    expect(promoOf({ price: null, oldPrice: eur(100, "м²") })).toBeNull();
    expect(promoPercent({ price: eur(80, "м²"), oldPrice: null })).toBeNull();
  });

  it("„Промоции“ показва само варианти с по-висока стара цена в данните", () => {
    const raw = JSON.parse(readFileSync(path.join(process.cwd(), "data/catalog.json"), "utf8"));
    const catalog: Series[] = Array.isArray(raw) ? raw : raw.series;
    const shown = catalog.flatMap((s) => offerPicks([s]));
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.filter(({ variant }) => !promoOf(variant))).toEqual([]);
  });
});

describe("наличност не се показва никога (решение 41)", () => {
  it("няма етикети „На склад“ и „По поръчка“ в текстовете на каталога", () => {
    expect(Object.keys(catalogText.tags)).toEqual(["promo"]);
    expect(JSON.stringify(catalogText)).not.toMatch(/на склад|по поръчка|наличност/i);
  });

  it("JSON-LD: Offer с ДДС, само в шоурума, без InStock и BackOrder", () => {
    const v = { price: eur(24.9, "м²") } as Variant;
    const offer = offerLd(v, "https://example.test/p")!;
    expect(offer.availability).toBe("https://schema.org/InStoreOnly");
    expect(offer.priceSpecification).toMatchObject({ valueAddedTaxIncluded: true, unitText: "м²" });
    expect(JSON.stringify(offer)).not.toMatch(/InStock|BackOrder|OutOfStock/);
    expect(offerLd({ price: null } as Variant, "https://example.test/p")).toBeUndefined();
  });

  it("изреченията за наличност изчезват от описанията; „по поръчка от фабриката“ остава", () => {
    expect(cleanDescription("<p>Здрав под. Цената и наличността зависят от декора – поискайте оферта.</p>")).toBe("<p>Здрав под.</p>");
    expect(cleanDescription("<p>Някои цветове се предлагат до изчерпване на наличностите на фабриката.</p><p>Друго.</p>")).toBe("<p>Друго.</p>");
    expect(cleanDescription("<p>Вратите се правят по поръчка в Италия.</p>")).toBe("<p>Вратите се правят по поръчка в Италия.</p>");
  });

  it("услугите: без частта за наличност, без суми, с означено място за липсващ текст", () => {
    expect(servicesPage.dropped).toContain("наличност");
    expect(servicesPage.missing.map((m) => m.title)).toContain("Качване до етажа");
    expect(info("uslugi.kachvane")).toMatch(/^\[TODO: /);
  });
});

describe("цена „от“ (врата от конфигуратора, решение № 125)", () => {
  const from: Price = { amount: 492.8, currency: "EUR", from: true };

  it("казва „от“ пред сумата и пази ДДС", () => {
    expect(amountText(from)).toBe("от 492,80 €");
    expect(priceText(from)).toBe("от 492,80 € с ДДС");
    expect(priceOrAsk(from)).toBe("от 492,80 € с ДДС");
  });

  it("не повтаря „от“ на картата, когато моделите са на различни цени", () => {
    const series = { priceFrom: from, variants: [{ price: from }, { price: { ...from, amount: 600 } }] } as unknown as Series;
    expect(cardPrice(series)).toBe("от 492,80 € с ДДС");
  });
});
