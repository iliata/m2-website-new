import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const BASE = "https://pub-test.r2.dev";
const ORIGINAL = "https://m2-bg.com/img/20250824-def2ee6594f6f5cbfac0e82fc-or.webp";
const OTHER = "https://m2-bg.com/img/20250824-0000000000000000000000000-or.webp";
const NAME = "20250824-def2ee6594f6f5cbfac0e82fc-or.webp";

function mapFile(images: Record<string, string>, base = BASE) {
  const dir = mkdtempSync(path.join(tmpdir(), "m2-mirror-"));
  const file = path.join(dir, "map.json");
  writeFileSync(file, JSON.stringify({ base, images }));
  return file;
}

async function fresh(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined) vi.stubEnv(k, "");
    else vi.stubEnv(k, v);
  }
  return {
    mirror: await import("./mirror"),
    resolve: await import("./resolve"),
    loader: (await import("./loader")).default,
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("огледалото на снимките", () => {
  it("без адреса на огледалото всичко е както преди", async () => {
    const { resolve, loader, mirror } = await fresh({ NEXT_PUBLIC_M2_IMAGE_BASE: undefined, M2_IMAGE_MIRROR_MAP: mapFile({ [ORIGINAL]: NAME }) });
    expect(mirror.mirrorOn()).toBe(false);
    expect(resolve.resolveImage(ORIGINAL)).toBe(ORIGINAL);
    expect(loader({ src: ORIGINAL, width: 640 })).toBe(ORIGINAL);
    const variant = { images: [ORIGINAL] };
    expect(resolve.resolveVariantImages(variant)).toBe(variant);
  });

  it("без справочника адресите остават оригиналите", async () => {
    const { resolve } = await fresh({ NEXT_PUBLIC_M2_IMAGE_BASE: BASE, M2_IMAGE_MIRROR_MAP: path.join(tmpdir(), "no-such-map.json") });
    expect(resolve.resolveImage(ORIGINAL)).toBe(ORIGINAL);
  });

  it("справочник за друг адрес се пренебрегва", async () => {
    const { resolve } = await fresh({ NEXT_PUBLIC_M2_IMAGE_BASE: BASE, M2_IMAGE_MIRROR_MAP: mapFile({ [ORIGINAL]: NAME }, "https://pub-other.r2.dev") });
    expect(resolve.resolveImage(ORIGINAL)).toBe(ORIGINAL);
  });

  it("огледаната снимка → R2, неогледаната → оригиналът", async () => {
    const { resolve } = await fresh({ NEXT_PUBLIC_M2_IMAGE_BASE: BASE, M2_IMAGE_MIRROR_MAP: mapFile({ [ORIGINAL]: NAME }) });
    expect(resolve.resolveImage(ORIGINAL)).toBe(`${BASE}/m/${NAME}/w1200.webp`);
    expect(resolve.resolveImage(OTHER)).toBe(OTHER);
    expect(resolve.resolveImage("/img/local.webp")).toBe("/img/local.webp");
    expect(resolve.mirrorCoverage([ORIGINAL, OTHER])).toEqual({ mirrored: 1, total: 2, enabled: true });
  });

  it("вариантът: снимките, главната снимка и alt текстовете минават заедно", async () => {
    const { resolve } = await fresh({ NEXT_PUBLIC_M2_IMAGE_BASE: BASE, M2_IMAGE_MIRROR_MAP: mapFile({ [ORIGINAL]: NAME }) });
    const out = resolve.resolveVariantImages({ images: [ORIGINAL, OTHER], primaryImage: ORIGINAL, imageAlts: { [ORIGINAL]: "дъб" } });
    const mirrored = `${BASE}/m/${NAME}/w1200.webp`;
    expect(out.images).toEqual([mirrored, OTHER]);
    expect(out.primaryImage).toBe(mirrored);
    expect(out.imageAlts).toEqual({ [mirrored]: "дъб" });
  });

  it("loader-ът избира най-малкия размер, който покрива ширината, без увеличаване", async () => {
    const { loader, mirror } = await fresh({ NEXT_PUBLIC_M2_IMAGE_BASE: BASE });
    const src = `${BASE}/m/${NAME}/w1200.webp`;
    expect(loader({ src, width: 96 })).toBe(`${BASE}/m/${NAME}/w320.webp`);
    expect(loader({ src, width: 320 })).toBe(`${BASE}/m/${NAME}/w320.webp`);
    expect(loader({ src, width: 384 })).toBe(`${BASE}/m/${NAME}/w640.webp`);
    expect(loader({ src, width: 828 })).toBe(`${BASE}/m/${NAME}/w1200.webp`);
    expect(loader({ src, width: 3840 })).toBe(`${BASE}/m/${NAME}/w1200.webp`);
    expect(loader({ src: ORIGINAL, width: 640 })).toBe(ORIGINAL);
    expect(loader({ src: "/img/hero.webp", width: 640 })).toBe("/img/hero.webp");
    expect(mirror.originalOf(src)).toBe(ORIGINAL);
    expect(mirror.sameImage(src, ORIGINAL)).toBe(true);
    expect(mirror.sameImage(src, OTHER)).toBe(false);
  });
});
