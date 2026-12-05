import { describe, expect, it } from "vitest";
import { roomFit, roomsByType, roomsOf, roomTier } from "./rooms";
import type { Characteristics, Material, Series } from "./types";

const fact = <T,>(value: T) => ({ value, source: "table" as const, confident: true });
const s = (sectionId: Series["sectionId"], material?: Material, more: Partial<Characteristics> = {}) => ({
  sectionId,
  characteristics: { ...(material ? { material: fact(material) } : {}), ...more } as Characteristics,
});

describe("roomsByType: подходящ вид за стаята", () => {
  it("ламинат, паркет, хибрид → хол, спалня, кабинет, коридор", () => {
    expect(roomsByType(s("floors", "laminate"), [])).toEqual(["hol", "spalnya", "kabinet", "koridor"]);
    expect(roomsByType(s("floors", "parquet"), [])).toContain("koridor");
  });

  it("винил и SPC → и кухня, и баня; търговският — кабинет", () => {
    expect(roomsByType(s("floors", "vinyl"), [])).toEqual(expect.arrayContaining(["kuhnya", "banya"]));
    expect(roomsByType(s("floors", "vinyl", { durability: fact("commercial") }), [])).toEqual(["kabinet"]);
  });

  it("мокет → спалня и кабинет; мокет на плочи и търговският — кабинет", () => {
    expect(roomsByType(s("floors", "carpet"), ["moket-na-rolka"])).toEqual(["spalnya", "kabinet"]);
    expect(roomsByType(s("floors", "carpet"), ["moket-na-plochi"])).toEqual(["kabinet"]);
  });

  it("PVC и линолеум за дома → кухня и коридор; търговските и спортните — нищо", () => {
    expect(roomsByType(s("floors", "linoleum"), [])).toEqual(["kuhnya", "koridor"]);
    expect(roomsByType(s("floors", "pvc", { durability: fact("commercial") }), [])).toEqual([]);
    expect(roomsByType(s("floors", "sport"), [])).toEqual([]);
  });

  it("навън → тераса; стенни панели → хол…; PVC облицовки → кухня и баня", () => {
    expect(roomsByType(s("outdoor", "decking"), [])).toEqual(["terasa"]);
    expect(roomsByType(s("walls", "wall-panel"), [])).toContain("hol");
    expect(roomsByType(s("walls", "wall-pvc"), [])).toEqual(["kuhnya", "banya"]);
  });

  it("врати: самите врати → всички стаи без терасата; каси и дръжки — нищо", () => {
    expect(roomsByType(s("doors"), ["fano", "interiorni-vrati"])).not.toContain("terasa");
    expect(roomsByType(s("doors"), ["fano", "interiorni-vrati"])).toContain("banya");
    expect(roomsByType(s("doors"), ["uno", "drazhki-za-interiorni-vrati"])).toEqual([]);
  });

  it("баня: плочки → баня и кухня; санитария → баня", () => {
    expect(roomsByType(s("bath"), ["plochki-granitogres-i-fayans"])).toEqual(["banya", "kuhnya"]);
    expect(roomsByType(s("bath"), ["smesiteli", "sanitaren-fayans"])).toEqual(["banya"]);
  });

  it("под без известен материал → не знаем", () => {
    expect(roomsByType(s("floors"), [])).toBeUndefined();
  });
});

describe("roomTier / roomFit: отбелязаните стаи с предимство", () => {
  const marked = { characteristics: { rooms: fact(["hol", "spalnya"]) } as unknown as Characteristics, roomsByType: ["hol", "kuhnya"] as Series["roomsByType"] };

  it("отбелязана → marked; само по вида → type; нищо → null", () => {
    expect(roomTier(marked, "hol")).toBe("marked");
    expect(roomTier(marked, "kuhnya")).toBe("type");
    expect(roomTier(marked, "terasa")).toBeNull();
  });

  it("филтърът: да / не / не знаем", () => {
    expect(roomFit(marked, "kuhnya")).toBe("yes");
    expect(roomFit(marked, "terasa")).toBe("no");
    expect(roomFit({ characteristics: {} as Characteristics }, "hol")).toBe("unknown");
  });

  it("всички стаи — отбелязаните първо, без повторение", () => {
    expect(roomsOf(marked)).toEqual(["hol", "spalnya", "kuhnya"]);
  });
});
