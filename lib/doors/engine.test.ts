import { describe, expect, it } from "vitest";
import demoJson from "@/data/door-configurator/demo.json";
import { doorPriceText, doorUnconfirmed } from "@/content/door-configurator";
import { validateDataset } from "./dataset";
import { applies, availability, choose, conflicts, initialState, isComplete, missing, optionsOf, setQty, setWall, unconfirmed } from "./engine";
import { datasetFromSheets, fromCsv, sheetNames, sheetsFromDataset, toCsv, type Sheets } from "./import";
import { centsText, priceSummary, retailCents, withoutPrices } from "./pricing";
import { decodeState, encodeState } from "./share";
import { describe as describeDoor, priceCodes, shortName } from "./summary";
import type { DoorDataset, DoorState, ParamId } from "./types";

const checked = validateDataset(demoJson);
if (!checked.ok) throw new Error(checked.errors.join("\n"));
const ds = checked.dataset;

/** Избира поред; всяка стъпка трябва да се приеме */
function pick(state: DoorState, steps: [ParamId, string][], data: DoorDataset = ds): DoorState {
  return steps.reduce((s, [param, id]) => {
    const next = choose(data, s, param, id);
    expect(next, `${param}=${id} не се прие`).not.toBe(s);
    return next;
  }, state);
}

const basic: [ParamId, string][] = [
  ["model", "sofia-b1"],
  ["colour", "15"],
  ["width", "80"],
  ["side", "right"],
  ["rebate", "flush"],
  ["lockFunction", "cylinder"],
  ["handleModel", "scala"],
  ["handleColour", "nickel-brushed"],
];
const full = () => setWall(ds, pick(initialState(ds), basic), 130);
const status = (state: DoorState, param: ParamId, id: string) => availability(ds, state, param).find((o) => o.option.id === id);

describe("демо наборът", () => {
  it("минава проверката и е означен като демо", () => {
    expect(ds.demo).toBe(true);
    expect(ds.pricing.provisional).toBe(true);
  });

  it("няма кодове на производителя: в демо набора кодове не се измислят", () => {
    expect(JSON.stringify(ds)).not.toMatch(/"(code|mfrLabel)"/);
  });
});

describe("проверката на данните", () => {
  const broken = (change: (d: typeof demoJson) => void) => {
    const copy = JSON.parse(JSON.stringify(demoJson)) as typeof demoJson;
    change(copy);
    const r = validateDataset(copy);
    return r.ok ? [] : r.errors;
  };
  it("отказва непозната опция в правило, цена и условие", () => {
    expect(broken((d) => (d.rules[0].deny = ["niama"]))).not.toEqual([]);
    expect(broken((d) => (d.prices[0].when[0].in = ["niama"]))).not.toEqual([]);
    expect(broken((d) => (d.coverage[0].options = ["niama"]))).not.toEqual([]);
  });
  it("отказва правило без причина на човешки език", () => {
    expect(broken((d) => (d.rules[0].reason = " "))).toEqual([expect.stringContaining("причина")]);
  });
  it("отказва модел без колекция, отрицателна цена и чужда версия", () => {
    expect(broken((d) => (d.params.model[0].group = "x"))).not.toEqual([]);
    expect(broken((d) => (d.prices[0].list = -1))).not.toEqual([]);
    expect(broken((d) => (d.version = 2))).not.toEqual([]);
  });
  it("отказва посока извън „лява“ и „дясна“", () => {
    expect(broken((d) => d.params.side.push({ id: "middle", label: "Средна" }))).not.toEqual([]);
  });
});

describe("съвместимост", () => {
  it("в началото са попълнени само настройките по подразбиране, не основните избори", () => {
    const s = initialState(ds);
    expect(s.values.construction).toBe("swing");
    expect(s.values.model).toBeUndefined();
    expect(s.values.side).toBeUndefined();
    expect(missing(ds, s)).toEqual(["model", "colour", "width", "side", "rebate", "lockFunction", "handleModel"]);
  });

  it("фалцът води пантите и бравата: без фалц → скрити панти и магнитна брава", () => {
    const s = full();
    expect(s.values.hinges).toBe("hidden3d");
    expect(s.values.lock).toBe("mag-cyl-black");
    const rebated = choose(ds, s, "rebate", "rebated");
    expect(rebated.values.hinges).toBe("std3");
    expect(rebated.values.lock).toBe("std-cyl-black");
  });

  it("невъзможната опция е изключена с причина и не може да се избере", () => {
    const s = full();
    const visible = status(s, "hinges", "std3")!;
    expect(visible.status).toBe("disabled");
    expect(visible.reason).toBe("Вратата без фалц е със скрити панти");
    expect(choose(ds, s, "hinges", "std3")).toBe(s);
    expect(status(s, "lock", "mag-key-black")!.reason).toBe("Тази брава е за друг начин на заключване");
  });

  it("изборът на клиента не се сменя мълчаливо: остава и се показва като противоречие", () => {
    // клиентът сам избира брава в четкан хром (има я само стандартна), после сменя на „без фалц“
    const rebated = choose(ds, full(), "rebate", "rebated");
    const chrome = choose(ds, rebated, "lock", "std-cyl-chrome");
    const flush = choose(ds, chrome, "rebate", "flush");
    expect(flush.values.lock).toBe("std-cyl-chrome");
    expect(conflicts(ds, flush)).toEqual([{ param: "lock", optionId: "std-cyl-chrome", label: "Стандартна, със секретен патрон, четкан хром", reason: "При врата без фалц бравата е магнитна" }]);
    expect(isComplete(ds, flush)).toBe(false);
    // клиентът го решава сам
    expect(conflicts(ds, choose(ds, flush, "lock", "mag-cyl-black"))).toEqual([]);
  });

  it("един въпрос „как да се заключва“ дава брава и розетка", () => {
    const s = choose(ds, full(), "lockFunction", "key");
    expect(s.values.lock).toBe("mag-key-black");
    expect(describeDoor(ds, s).find((l) => l.key === "handleModel")!.value).toBe("Scala, Четкан никел мат, розетка за ключ");
  });

  it("без правила от производителя опцията се предлага с бележка, не се крие и не се отгатва", () => {
    const s = full();
    expect(status(s, "colour", "16")!.status).toBe("unconfirmed");
    expect(status(s, "colour", "15")!.status).toBe("ok");
    const wc = choose(ds, s, "lockFunction", "wc");
    expect(wc.values.lock).toBeUndefined();
    expect(unconfirmed(ds, wc)).toEqual(expect.arrayContaining(["lockFunction", "lock"]));
    expect(describeDoor(ds, wc).find((l) => l.key === "lock")!.value).toBe(doorUnconfirmed);
  });

  it("стъклото важи само за остъклен модел, инкрустациите само за Trend", () => {
    expect(applies(ds, full(), "glass")).toBe(true);
    const smooth = pick(initialState(ds), [["model", "sofia-a0"]]);
    expect(applies(ds, smooth, "glass")).toBe(false);
    expect(applies(ds, smooth, "application")).toBe(false);
    expect(applies(ds, pick(initialState(ds), [["model", "trend-a3"]]), "application")).toBe(true);
  });

  it("двукрилата врата иска второ крило от същата колекция и го смята на отделен ред", () => {
    expect(applies(ds, full(), "passiveModel")).toBe(false);
    const d = choose(ds, full(), "leafCount", "double");
    expect(missing(ds, d)).toEqual(["passiveModel", "passiveWidth"]);
    // данните не дават отделен списък: второто крило избира от моделите и ширините на първото
    expect(optionsOf(ds, "passiveModel")).toBe(optionsOf(ds, "model"));
    expect(status(d, "passiveModel", "trend-a1")).toMatchObject({ status: "disabled", reason: "Двете крила са от една колекция" });
    const done = choose(ds, choose(ds, d, "passiveModel", "sofia-a0"), "passiveWidth", "60");
    expect(isComplete(ds, done)).toBe(true);
    const lines = describeDoor(ds, done);
    expect(lines.find((l) => l.key === "passiveModel")?.value).toBe("Sofia A.0");
    expect(lines.find((l) => l.key === "passiveWidth")?.value).toBe("60 см");
    const sum = priceSummary(ds, done);
    if (sum.mode !== "priced") throw new Error("очаквани са цени");
    const passive = sum.lines.find((l) => l.id === "passive");
    expect(passive).toMatchObject({ label: "Второ крило Sofia A.0", cents: retailCents(190, ds.pricing) });
    expect(sum.totalCents).toBe(sum.lines.reduce((a, l) => a + (l.cents ?? 0), 0));
    // второ крило без ред в листата: няма обща сума
    const noRow = priceSummary(ds, choose(ds, done, "passiveModel", "sofia-b2"));
    expect(noRow.mode === "priced" && noRow.totalCents).toBe(null);
    // връзката пази второто крило
    expect(decodeState(ds, encodeState(done)).state.values).toMatchObject({ leafCount: "double", passiveModel: "sofia-a0", passiveWidth: "60" });
  });

  it("касетата следва броя на крилата", () => {
    const one = choose(ds, full(), "construction", "slide-cassette");
    expect(status(one, "slidingSystem", "cassette-double")).toMatchObject({ status: "disabled", reason: "Двойната касета е за двукрила врата" });
    expect(one.values.slidingSystem).toBe("cassette-single");
    const two = choose(ds, choose(ds, full(), "leafCount", "double"), "construction", "slide-cassette");
    expect(two.values.slidingSystem).toBe("cassette-double");
  });

  it("плъзгащата врата сменя касата с плъзгаща система и няма фалц", () => {
    const s = choose(ds, full(), "construction", "slide-wall");
    expect(applies(ds, s, "rebate")).toBe(false);
    expect(applies(ds, s, "frameType")).toBe(false);
    expect(applies(ds, s, "slidingSystem")).toBe(true);
    expect(status(s, "slidingSystem", "cassette-single")!.reason).toBe("Касетата е за плъзгане в стената");
    expect(missing(ds, s)).toEqual(["slidingSystem"]);
    expect(describeDoor(ds, choose(ds, s, "slidingSystem", "wall-classic")).map((l) => l.key)).not.toContain("wall");
  });

  it("стената: измерена в обхвата → каса с обхват; извън него или неизмерена → уточнява се", () => {
    const wall = (s: DoorState) => describeDoor(ds, s).find((l) => l.key === "wall")!;
    expect(wall(full())).toEqual({ key: "wall", label: "Стена", value: "130 мм, каса с обхват 120–140 мм" });
    expect(wall(setWall(ds, full(), 200))).toEqual({ key: "wall", label: "Стена", value: "200 мм", note: doorUnconfirmed });
    expect(wall(setWall(ds, full(), null)).value).toBe("не е измерена");
    expect(unconfirmed(ds, setWall(ds, full(), null))).toContain("wallRange");
  });
});

describe("цената", () => {
  it("ДДС и закръглянето са на едно място: листова × коефициент × ДДС, до стотинка", () => {
    expect(retailCents(382.22, { coefficient: 1, vatRate: 0.2 })).toBe(45866);
    expect(retailCents(100, { coefficient: 1.3, vatRate: 0.2 })).toBe(15600);
    expect(retailCents(0.125, { coefficient: 1, vatRate: 0 })).toBe(13);
    expect(centsText(45866)).toBe("458,66");
  });

  it("когато всичко има цена, сборът е точно сборът на редовете", () => {
    const p = priceSummary(ds, full());
    if (p.mode !== "priced") throw new Error("очаква се цена");
    expect(p.hasUnknown).toBe(false);
    expect(p.lines.map((l) => [l.label, l.cents])).toEqual([
      ["Крило Sofia B.1", 40560],
      ["Изпълнение: Без фалц", 6240],
      ["Каса: Регулируема", 23400],
      ["Изпълнение: Без фалц", 4680],
      ["Дръжка Scala", 4680],
      ["Заключване: Със секретен патрон", 624],
    ]);
    expect(p.perDoorCents).toBe(p.lines.reduce((sum, l) => sum + l.cents!, 0));
    expect(p.totalCents).toBe(p.perDoorCents);
    expect(p.provisional).toBe(true);
  });

  it("броят умножава сбора за една врата", () => {
    const p = priceSummary(ds, setQty(full(), 3));
    if (p.mode !== "priced") throw new Error("очаква се цена");
    expect(p.totalCents).toBe(p.perDoorCents! * 3);
  });

  it("един ред без цена → редът е „при запитване“ и обща сума няма", () => {
    // цвят 16 няма ред в листата
    const p = priceSummary(ds, choose(ds, full(), "colour", "16"));
    if (p.mode !== "priced") throw new Error("очаква се цена");
    expect(p.lines.find((l) => l.id === "leaf:colour:16")).toMatchObject({ label: "Цвят: 16 кашмир", cents: null });
    expect(p.lines.find((l) => l.id === "leaf")!.cents).toBe(40560);
    expect(p.hasUnknown).toBe(true);
    expect(p.perDoorCents).toBeNull();
    expect(p.totalCents).toBeNull();
  });

  it("компонент без основна цена е целият „при запитване“ (колекция без листа, фиксирана каса)", () => {
    const vertical = priceSummary(ds, choose(ds, full(), "model", "vertical-a0"));
    if (vertical.mode !== "priced") throw new Error("очаква се цена");
    expect(vertical.lines.filter((l) => l.line === "leaf")).toEqual([{ id: "leaf", line: "leaf", label: "Крило Vertical A.0", cents: null, surcharge: false }]);
    expect(vertical.totalCents).toBeNull();
    const fixed = priceSummary(ds, choose(ds, full(), "frameType", "fixed"));
    if (fixed.mode !== "priced") throw new Error("очаква се цена");
    expect(fixed.lines.find((l) => l.id === "frame")!.cents).toBeNull();
  });

  it("неизмерена стена: касата няма пълна цена, затова няма и сбор", () => {
    const p = priceSummary(ds, setWall(ds, full(), null));
    if (p.mode !== "priced") throw new Error("очаква се цена");
    expect(p.lines.find((l) => l.id === "frame:wallRange")).toMatchObject({ label: "Обхват на касата", cents: null });
    expect(p.totalCents).toBeNull();
  });

  it("„ще избера дръжка по-късно“ не носи ред; без избрана дръжка сборът е на избраното", () => {
    const p = priceSummary(ds, choose(ds, full(), "handleModel", "later"));
    if (p.mode !== "priced") throw new Error("очаква се цена");
    expect(p.lines.some((l) => l.line === "handle")).toBe(false);
    expect(p.totalCents).toBe(40560 + 6240 + 23400 + 4680);
  });

  it("изключени цени: нито един ред и никаква сума; листата не стига до браузъра", () => {
    expect(priceSummary(ds, full(), false)).toEqual({ mode: "hidden" });
    expect(withoutPrices(ds).prices).toEqual([]);
    expect(priceSummary(withoutPrices(ds), full(), true)).toEqual({ mode: "hidden" });
  });

  it("кодовете на производителя идват само от данните", () => {
    expect(priceCodes(ds, full())).toEqual([]);
    const coded: DoorDataset = { ...ds, prices: ds.prices.map((r) => (r.line === "leaf" && r.kind === "base" && r.when[0].in[0] === "sofia-b1" ? { ...r, code: "TEST-LEAF-1" } : r)) };
    expect(priceCodes(coded, full())).toEqual([{ label: "Крило Sofia B.1", code: "TEST-LEAF-1" }]);
  });

  it("текстовете за цената са точно поисканите", () => {
    expect(doorPriceText.provisional).toBe("ориентировъчна цена, предстои потвърждение");
    expect(doorPriceText.ask).toBe("цена при запитване");
    expect(doorPriceText.askTotal).toBe("Крайна цена при запитване");
  });
});

describe("връзката за споделяне", () => {
  it("възстановява същата конфигурация, със стената, броя и това кое е избрал клиентът", () => {
    const s = setQty(choose(ds, choose(ds, full(), "extras", "seal"), "glass", "graphite"), 2);
    const text = encodeState(s);
    expect(text).not.toMatch(/[А-я ]/);
    const back = decodeState(ds, text);
    expect(back.dropped).toEqual([]);
    expect(back.state.values).toEqual(s.values);
    expect(back.state.extras).toEqual(["seal"]);
    expect(back.state.wallMm).toBe(130);
    expect(back.state.qty).toBe(2);
    expect([...back.state.touched].sort()).toEqual([...s.touched].sort());
    expect(describeDoor(ds, back.state)).toEqual(describeDoor(ds, s));
    expect(priceSummary(ds, back.state)).toEqual(priceSummary(ds, s));
  });

  it("настройките по подразбиране пак следват другите избори след отваряне на връзката", () => {
    const back = decodeState(ds, encodeState(full())).state;
    expect(choose(ds, back, "rebate", "rebated").values.hinges).toBe("std3");
  });

  it("непозната опция се пропуска и се казва; чужд текст не чупи нищо", () => {
    const back = decodeState(ds, "m=sofia-b1&c=99&w=80&x=seal.niama&t=9999&q=-4");
    expect(back.dropped).toEqual(["c", "x"]);
    expect(back.state.values.model).toBe("sofia-b1");
    expect(back.state.wallMm).toBeNull();
    expect(back.state.qty).toBe(1);
    expect(decodeState(ds, "<script>").state.values.model).toBeUndefined();
    expect(decodeState(ds, 42).state.qty).toBe(1);
  });

  it("опция, която съществува, но вече е несъвместима, остава като противоречие", () => {
    const back = decodeState(ds, "m=sofia-b1&c=15&w=80&s=right&r=flush&l=cylinder&hn=std3&hm=later");
    expect(back.state.values.hinges).toBe("std3");
    expect(conflicts(ds, back.state).map((c) => c.param)).toEqual(["hinges"]);
  });
});

describe("описанието", () => {
  it("е четимо на български и без време за производство", () => {
    const lines = describeDoor(ds, full());
    expect(lines.map((l) => `${l.label}: ${l.value}`)).toEqual([
      "Колекция: Barański Optimo Sofia",
      "Модел: Sofia B.1",
      "Крила: Еднокрила",
      "Отваряне: Отваряема, на панти",
      "Цвят: 15 светлосиво",
      "Ширина на крилото: 80 см",
      "Височина: Стандартна",
      "Посока: дясна: пантите са отдясно, гледано от страната, към която вратата се отваря",
      "Изпълнение: Без фалц",
      "Каса: Регулируема",
      "Стена: 130 мм, каса с обхват 120–140 мм",
      "Цвят на касата: Като крилото",
      "Первази: Стандартни, 80 мм",
      "Заключване: Със секретен патрон",
      "Брава: Магнитна, със секретен патрон, черна",
      "Дръжка: Scala, Четкан никел мат, розетка за патрон",
      "Стъкло: Безцветно",
      "Панти: Скрити панти с регулиране в три посоки",
      "Кант: В цвета на крилото",
      "Брой: 1 врата",
    ]);
    expect(JSON.stringify(lines)).not.toMatch(/седмиц|срок|производство|наличност/i);
    expect(shortName(ds, full())).toBe("Sofia B.1, 15 светлосиво, 80 см");
  });
});

describe("внасянето от таблица", () => {
  it("таблица → данни → таблица не губи нищо, включително през CSV", () => {
    const sheets = sheetsFromDataset(ds);
    const viaCsv = Object.fromEntries(sheetNames.map((name) => [name, fromCsv(toCsv(name, sheets[name]))])) as Sheets;
    const back = validateDataset(datasetFromSheets(viaCsv));
    if (!back.ok) throw new Error(back.errors.join("\n"));
    const { $comment: _c, ...original } = demoJson as Record<string, unknown>;
    void _c;
    expect(back.dataset).toEqual(original);
  });

  it("грешка в таблицата се хваща от проверката, не стига до клиента", () => {
    const sheets = sheetsFromDataset(ds);
    sheets.prices[0] = { ...sheets.prices[0], list: "двеста" };
    expect(validateDataset(datasetFromSheets(sheets)).ok).toBe(false);
  });
});

describe("данни от ценовите отчети (решения № 112–116)", () => {
  /** демо наборът с две редици обхвати на касата за една и съща стена и цвят само за една колекция */
  const twoFrames = (): DoorDataset => {
    const raw = structuredClone(demoJson) as unknown as DoorDataset;
    raw.params.wallRange = [
      { id: "a-120", label: "120–140 мм", range: { min: 120, max: 140 } },
      { id: "b-120", label: "120–160 мм", range: { min: 120, max: 160 } },
    ];
    raw.rules = [
      ...raw.rules,
      { id: "t-range-a", when: [{ param: "collection", in: ["sofia"] }], param: "wallRange", allow: ["a-120"], reason: "Обхватът е за друга каса" },
      { id: "t-range-b", when: [{ param: "collection", in: ["trend", "vertical"] }], param: "wallRange", allow: ["b-120"], reason: "Обхватът е за друга каса" },
      { id: "t-colour", when: [{ param: "collection", in: ["trend"] }], param: "colour", deny: ["15"], reason: "Този цвят не се предлага за колекцията" },
    ];
    raw.prices = raw.prices.map((p) => ({ ...p, when: p.when.map((c) => (c.param === "wallRange" ? { ...c, in: ["a-120"] } : c)) }));
    const result = validateDataset(raw);
    if (!result.ok) throw new Error(result.errors.join("\n"));
    return result.dataset;
  };

  it("обхватът на касата се избира според правилата за колекцията, не по реда в списъка", () => {
    const data = twoFrames();
    const sofia = setWall(data, pick(initialState(data), basic, data), 130);
    expect(describeDoor(data, sofia).find((l) => l.key === "wall")?.value).toContain("120–140");
    const trend = setWall(data, pick(initialState(data), [["model", "trend-a1"], ["width", "80"], ["side", "right"], ["rebate", "flush"]], data), 130);
    expect(describeDoor(data, trend).find((l) => l.key === "wall")?.value).toContain("120–160");
    // обхват извън правилата → няма потвърден обхват, касата остава „уточнява се при запитване“
    expect(unconfirmed(data, setWall(data, sofia, 150))).toContain("wallRange");
  });

  it("опция, която колекцията няма, е означена отделно от изключените заради друг избор", () => {
    const data = twoFrames();
    const trend = pick(initialState(data), [["model", "trend-a1"]], data);
    const off = availability(data, trend, "colour").find((o) => o.option.id === "15");
    expect(off).toMatchObject({ status: "disabled", fixed: true });
    const lock = availability(ds, full(), "lock").find((o) => o.status === "disabled");
    expect(lock?.fixed).toBeUndefined();
  });

  it("доплащането може да е отстъпка; основната цена не може да е под нулата", () => {
    const raw = structuredClone(demoJson) as unknown as DoorDataset;
    const extra = raw.prices.find((p) => p.kind === "surcharge")!;
    extra.list = -10;
    expect(validateDataset(raw).ok).toBe(true);
    raw.prices.find((p) => p.kind === "base")!.list = -1;
    expect(validateDataset(raw).ok).toBe(false);
  });

  it("крайна цена: коефициент 1 и ДДС 0 показват листата каквато е, без надписа за ориентировъчна цена", () => {
    const raw = structuredClone(demoJson) as unknown as DoorDataset;
    raw.pricing = { ...raw.pricing, coefficient: 1, vatRate: 0, provisional: false };
    const result = validateDataset(raw);
    if (!result.ok) throw new Error(result.errors.join("\n"));
    const state = setWall(result.dataset, pick(initialState(result.dataset), basic, result.dataset), 130);
    const summary = priceSummary(result.dataset, state, true);
    if (summary.mode !== "priced") throw new Error("няма цени");
    expect(summary.provisional).toBe(false);
    const leaf = result.dataset.prices.find((p) => p.line === "leaf" && p.kind === "base" && p.when.some((c) => c.in.includes("sofia-b1")))!;
    expect(summary.lines.find((l) => l.id === "leaf")?.cents).toBe(Math.round(leaf.list * 100));
    // формулата: нето × надценка × (1 + ДДС), закръглена до стотинка
    expect(retailCents(900 / 2.25, { coefficient: 1.5, vatRate: 0.2 })).toBe(72000);
  });
});

describe("дръжката и цветът ѝ (грешка от 14.12: карта с цена, сбор без цена)", () => {
  const data = ds;
  const base = () => {
    let state = initialState(data, { values: { model: data.params.model[0].id } });
    for (const [param, value] of [["width", "80"], ["rebate", "rebated"], ["lockFunction", "key"]] as const) state = choose(data, state, param, value);
    const colour = availability(data, state, "colour").find((o) => o.status !== "disabled");
    if (colour) state = choose(data, state, "colour", colour.option.id);
    return setWall(data, state, 100);
  };
  /** цената на картата: същото пресмятане като в стъпка „Дръжка“ */
  const card = (state: DoorState, handle: string) => {
    const summary = priceSummary(data, choose(data, state, "handleModel", handle));
    if (summary.mode !== "priced") return undefined;
    const lines = summary.lines.filter((line) => line.line === "handle");
    return lines.length && lines.every((line) => line.cents !== null) ? lines.reduce((sum, line) => sum + line.cents!, 0) : undefined;
  };
  const handles = (state: DoorState) => availability(data, state, "handleModel").filter((o) => o.status !== "disabled" && !o.option.isNone).map((o) => o.option.id);

  it("избраната дръжка получава цвят от своите, а смяната ѝ пази цвета, ако новата го има", () => {
    const state = base();
    for (const handle of handles(state)) {
      const next = choose(data, state, "handleModel", handle);
      expect(next.values.handleColour, handle).toBeTruthy();
      expect(availability(data, next, "handleColour").find((o) => o.option.id === next.values.handleColour)?.status, handle).not.toBe("disabled");
    }
  });

  it("за всяка карта с цена сборът остава с цена и редът на дръжката е цената от картата", () => {
    for (const fn of ["none", "key", "cylinder", "wc"]) {
      const state = choose(data, base(), "lockFunction", fn);
      const before = priceSummary(data, state);
      // врата, която и без дръжка е „при запитване“, не е за тази проверка
      if (before.mode !== "priced" || before.perDoorCents === null) continue;
      let cards = 0;
      for (const handle of handles(state)) {
        const cents = card(state, handle);
        if (cents === undefined) continue;
        cards++;
        const summary = priceSummary(data, choose(data, state, "handleModel", handle));
        if (summary.mode !== "priced") throw new Error("цените са скрити");
        expect(summary.perDoorCents, `${fn} ${handle}`).not.toBeNull();
        expect(summary.perDoorCents! - before.perDoorCents, `${fn} ${handle}`).toBe(cents);
      }
      expect(cards, fn).toBeGreaterThan(0);
    }
  });

  it("цвят, избран от клиента, не се сменя, докато дръжката е същата", () => {
    const state = base();
    const handle = handles(state).find((id) => availability(data, choose(data, state, "handleModel", id), "handleColour").filter((o) => o.status !== "disabled").length > 1);
    if (!handle) return;
    const withHandle = choose(data, state, "handleModel", handle);
    const other = availability(data, withHandle, "handleColour").filter((o) => o.status !== "disabled").at(-1)!.option.id;
    const picked = choose(data, withHandle, "handleColour", other);
    expect(choose(data, picked, "lockFunction", "wc").values.handleColour).toBe(other);
    expect(choose(data, picked, "handleModel", handle).values.handleColour).toBe(other);
  });
});
