import { describe, expect, it } from "vitest";
import { decideTone, measuredTone, nameTone, offHue, trustworthy } from "./tone-decide";

describe("nameTone: цветът, изрично казан в името", () => {
  it("думи на различни езици", () => {
    expect(nameTone("Allegro Dark Brown")).toBe("dark");
    expect(nameTone("Bianco Carrara")).toBe("white");
    expect(nameTone("Oak Natural")).toBe("natural");
    expect(nameTone("Rovere Grigio")).toBe("grey");
    expect(nameTone("Дъб Тъмен")).toBe("dark");
    expect(nameTone("Light Oak")).toBe("light");
    expect(nameTone("Salsa Oak Nature")).toBe("natural");
    expect(nameTone("Black Pearl")).toBe("dark");
  });

  it("само цели думи: Ash не е сив, Whitewashed не е „бял“, Darkwood не е „тъмен“", () => {
    expect(nameTone("Ash Sorrento")).toBeNull();
    expect(nameTone("Whitewashed Oak")).toBeNull();
    expect(nameTone("Darkwood")).toBeNull();
  });

  it("два различни тона в името (Light Grey) → не е изрично", () => {
    expect(nameTone("Light Grey")).toBeNull();
    expect(nameTone("White Grey Stone")).toBeNull();
  });

  it("„Natural“ до друг цвят (Natural Cream, Natural Beige) не е тон — цветът е другият", () => {
    expect(nameTone("Geometric Natural Cream · 5")).toBeNull();
    expect(nameTone("Natural Beige")).toBeNull();
    expect(nameTone("Oak Natural Brushed")).toBe("natural");
  });

  it("един тон, повторен (Grey · grigio) → този тон", () => {
    expect(nameTone("Grey Rovere Grigio")).toBe("grey");
  });

  it("без цвят в името", () => {
    expect(nameTone("Oak Garda")).toBeNull();
    expect(nameTone("")).toBeNull();
  });
});

describe("measuredTone", () => {
  it("от бележката „измерено: …“", () => {
    expect(measuredTone("AI по снимката: светъл дъб (измерено: natural — L 63.4 · C 26.3)")).toBe("natural");
    expect(measuredTone("без измерване")).toBeNull();
  });
});

describe("decideTone: снимката печели, името — само при неясна снимка", () => {
  it("AI и измерването са съгласни (ясна снимка) → авто, с или без име", () => {
    expect(decideTone({ ai: "dark", measured: "dark", name: "dark" })).toEqual({ tone: "dark", source: "auto" });
    expect(decideTone({ ai: "grey", measured: "grey", name: null })).toEqual({ tone: "grey", source: "auto" });
  });

  it("ясната снимка печели пред името („Oak White“, който изглежда естествен)", () => {
    expect(decideTone({ ai: "light", measured: "light", name: "white" })).toEqual({ tone: "light", source: "auto" });
    expect(decideTone({ ai: "white", measured: "light", name: "white", photo: "natural" })).toEqual({ tone: "natural", source: "photo" });
  });

  it("снимката е погледната и е неясна → името, ако изрично казва цвета", () => {
    expect(decideTone({ ai: "light", measured: "grey", name: "dark", photo: null })).toEqual({ tone: "dark", source: "name" });
    expect(decideTone({ ai: "light", measured: "grey", name: null, photo: null })).toEqual({ tone: null, source: "photo" });
  });

  it("разминаване и снимката още не е погледната → трябва поглед", () => {
    expect(decideTone({ ai: "light", measured: "grey", name: "white" })).toEqual({ tone: null, source: "photo" });
    expect(decideTone({ ai: "light", measured: "grey", name: null })).toEqual({ tone: null, source: "photo" });
  });
});

describe("trustworthy: кога съгласието на AI и измерването стига (затегнато след самопроверката)", () => {
  const note = (ai: string, m: string) => `AI по снимката: ${ai} (измерено: ${m})`;

  it("близък план, AI без колебание → да", () => {
    expect(trustworthy(note("сив дъб", "grey — L 55 · C 6 · разсейване 20 · квадрати 4"), "grey")).toBe(true);
  });

  it("снимка на стая (голямо разсейване или квадрати ≥ 10) → не", () => {
    expect(trustworthy(note("сив мокет", "grey — L 59.7 · C 7.3 · разсейване 54"), "grey")).toBe(false);
    expect(trustworthy(note("сив под", "grey — L 52 · C 8 · разсейване 30 · квадрати 26"), "grey")).toBe(false);
  });

  it("AI назовава цвят извън тоновете (зелен, син, розов, червен…) → не", () => {
    expect(trustworthy(note("синьо-сив мокет", "grey — L 60 · C 5 · разсейване 20 · квадрати 4"), "grey")).toBe(false);
    expect(trustworthy(note("бежово-розов мокет", "light — L 65 · C 12 · разсейване 20 · квадрати 4"), "light")).toBe(false);
    expect(trustworthy(note("наситен червено-кафяв тик", "dark — L 42 · C 41 · разсейване 19"), "dark")).toBe(false);
  });

  it("AI се колебае (между, смесена сцена, зона) → не", () => {
    expect(trustworthy(note("между среден и тъмен", "dark — L 40 · C 20 · разсейване 19 · квадрати 3"), "dark")).toBe(false);
    expect(trustworthy(note("сив със зелена зона", "grey — L 50 · C 6 · разсейване 20 · квадрати 3"), "grey")).toBe(false);
  });

  it("„светъл“, но AI казва мед / златист → не (между светъл и естествен)", () => {
    expect(trustworthy(note("светъл мед", "light — L 66.5 · C 28.8 · разсейване 14 · квадрати 5"), "light")).toBe(false);
    expect(trustworthy(note("светъл бежов дъб", "light — L 63.8 · C 18.2 · разсейване 10 · квадрати 2"), "light")).toBe(true);
  });

  it("decideTone: без доверие съгласието отива към снимката", () => {
    expect(decideTone({ ai: "grey", measured: "grey", name: null, trusted: false })).toEqual({ tone: null, source: "photo" });
  });
});

describe("offHue: името не печели, когато AI вижда цвят извън тоновете", () => {
  it("зелен мокет „Ex Nature“ → не „естествен“, а към снимката", () => {
    const note = "AI по снимката: зелен мокет (измерено: dark — L 38 · C 20)";
    expect(offHue(note)).toBe(true);
    expect(decideTone({ ai: "dark", measured: "dark", name: "natural", offHue: offHue(note), photo: null })).toEqual({ tone: null, source: "photo" });
  });

  it("изрично назован цвят печели и при нюанс („Smokey Grey“, сиво-син панел)", () => {
    const note = "AI по снимката: тъмна сиво-синя (измерено: grey — L 45)";
    expect(decideTone({ ai: "dark", measured: "grey", name: "grey", offHue: offHue(note), photo: null })).toEqual({ tone: "grey", source: "name" });
  });

  it("обикновен дъб → името печели", () => {
    expect(offHue("AI по снимката: светъл дъб (измерено: light — L 70)")).toBe(false);
  });
});
