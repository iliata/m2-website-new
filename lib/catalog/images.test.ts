import { describe, expect, it } from "vitest";
import { classifyImage, imageFeatures, type ImageRole } from "./image-role";
import { cardImages, hoverImage, imageRole, leadVariant, orderedImages } from "./images";

const pictures = (roles: (ImageRole | undefined)[]) => ({
  images: roles.map((_, index) => `/img/${index}.webp`),
  imageRoles: roles.some((role) => role) ? roles.map((role) => role ?? "unknown") : undefined,
});

/** Малка RGB снимка от функция (x, y) → [r, g, b] */
function paint(size: number, pixel: (x: number, y: number) => [number, number, number]) {
  const data = new Uint8Array(size * size * 3);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) data.set(pixel(x, y), (y * size + x) * 3);
  return imageFeatures(data, size, size);
}

describe("cardImages: коя снимка води", () => {
  it("снимката на продукта води, сцената е втора, дори да е първа в данните", () => {
    expect(cardImages(pictures(["scene", "product", "scene"]))).toEqual({
      primary: "/img/1.webp", lead: "product", secondary: "/img/0.webp", secondaryRole: "scene",
    });
  });

  it("само сцени: води първата и картата знае, че не е снимка на продукта", () => {
    const card = cardImages(pictures(["scene", "scene"]));
    expect(card.primary).toBe("/img/0.webp");
    expect(card.lead).toBe("scene");
    expect(card.secondary).toBe("/img/1.webp");
  });

  it("без роли (нов източник без полето): редът от данните, водещата е неясна", () => {
    expect(cardImages(pictures([undefined, undefined]))).toMatchObject({ primary: "/img/0.webp", lead: "unknown", secondary: "/img/1.webp" });
  });

  it("една снимка: няма втора", () => {
    expect(cardImages(pictures(["product"]))).toEqual({ primary: "/img/0.webp", lead: "product", secondary: undefined, secondaryRole: undefined });
  });

  it("без снимки", () => {
    expect(cardImages({ images: [] })).toEqual({ lead: "none" });
  });

  it("ролите са по-къси от снимките: липсващите са неясни, нищо не се чупи", () => {
    const card = cardImages({ images: ["/a.webp", "/b.webp", "/c.webp"], imageRoles: ["scene"] });
    expect(card).toMatchObject({ primary: "/a.webp", lead: "scene", secondary: "/b.webp", secondaryRole: "unknown" });
  });

  it("изглед „Фотографии“: сцената води, мострата е втора", () => {
    expect(cardImages(pictures(["product", "scene"]), undefined, "scene")).toMatchObject({ primary: "/img/1.webp", lead: "scene", secondary: "/img/0.webp" });
    expect(cardImages(pictures(["product", "unknown"]), undefined, "scene")).toMatchObject({ primary: "/img/1.webp", secondary: "/img/0.webp" });
    expect(cardImages(pictures(["product"]), undefined, "scene")).toMatchObject({ primary: "/img/0.webp", lead: "product" });
  });

  it("санитария и детайли без измерена роля: първата снимка се приема за продуктова; при настилки не", () => {
    expect(imageRole(pictures([undefined]), 0, "gallery")).toBe("product");
    expect(imageRole(pictures([undefined]), 0, "details")).toBe("product");
    expect(imageRole(pictures([undefined, undefined]), 1, "gallery")).toBe("unknown");
    expect(imageRole(pictures([undefined]), 0, "boards")).toBe("unknown");
    expect(imageRole(pictures(["scene"]), 0, "gallery")).toBe("scene");
  });
});

describe("orderedImages и leadVariant", () => {
  it("продуктовата страница: продуктът, сцената, после останалите по реда от данните", () => {
    expect(orderedImages(pictures(["scene", "unknown", "product"])).map((picture) => picture.src)).toEqual(["/img/2.webp", "/img/0.webp", "/img/1.webp"]);
    expect(orderedImages({ images: [] })).toEqual([]);
  });

  it("картата на серията взема варианта със снимка на продукта", () => {
    const scene = pictures(["scene"]);
    const sample = { images: ["/sample.webp"], imageRoles: ["product" as const] };
    expect(leadVariant([{ images: [] }, scene, sample])).toBe(sample);
    expect(leadVariant([{ images: [] }, scene])).toBe(scene);
    expect(leadVariant([])).toBeUndefined();
  });

  it("втората снимка е адрес за CSS фон (тегли се едва при посочване)", () => {
    expect(hoverImage("https://m2-bg.com/img/a b.webp")).toBe(`url("/_next/image?url=https%3A%2F%2Fm2-bg.com%2Fimg%2Fa%20b.webp&w=828&q=60")`);
    expect(hoverImage(undefined)).toBeUndefined();
  });
});

describe("classifyImage: продукт или сцена по пикселите", () => {
  it("изделие на бял фон → продукт", () => {
    const features = paint(64, (x, y) => (x > 20 && x < 44 && y > 12 && y < 52 ? [120, 80, 50] : [255, 255, 255]));
    expect(features.borderPlain).toBeGreaterThan(0.95);
    expect(classifyImage(features)).toBe("product");
  });

  it("равна текстура (мостра на дъска) → продукт", () => {
    const features = paint(64, (x, y) => {
      const grain = ((x * 7 + y * 3) % 5) * 4;
      return [150 + grain, 110 + grain, 80 + grain];
    });
    expect(classifyImage(features)).toBe("product");
  });

  it("сцена: небе горе, тъмен под долу, пъстри предмети → сцена", () => {
    const features = paint(64, (x, y) => (y < 24 ? [90 + (x % 9) * 12, 150, 230] : (x + y) % 11 < 5 ? [40, 90, 30] : [150, 110 + (x % 7) * 10, 70]));
    expect(classifyImage(features)).toBe("scene");
  });

  it("между двете → не знаем", () => {
    expect(classifyImage({ borderPlain: 0.7, plainAll: 0.6, borderLight: 90, blockRange: 50, blockColor: 90, detail: 6, borderDetail: 6, topBottom: 10 })).toBe("unknown");
  });
});
