import { describe, expect, it } from "vitest";
import { mirrorCoverageCounts, missingByProduct, mirrorState, type MirrorManifest } from "./coverage";

const all = { w320: true, w640: true, w1200: true };
const manifest: MirrorManifest = {
  entries: {
    a: { status: "ok", uploaded: all },
    b: { status: "ok", uploaded: { w320: true } },
    c: { status: "not_found", httpStatus: 404 },
    d: { status: "invalid", error: "HTML вместо снимка" },
    e: { status: "failed", error: "HTTP 503" },
  },
};

describe("покритие на огледалото", () => {
  it("всеки адрес получава едно състояние", () => {
    expect(["a", "b", "c", "d", "e", "f"].map((u) => mirrorState(manifest.entries[u]))).toEqual([
      "mirrored", "downloaded", "not_found", "not_found", "failed", "not_attempted",
    ]);
  });

  it("брои различните адреси; без манифест всичко е неопитвано", () => {
    expect(mirrorCoverageCounts(["a", "a", "b", "c", "d", "e", "f"], manifest)).toEqual({
      total: 6, mirrored: 1, downloaded: 1, failed: 1, not_found: 2, not_attempted: 1,
    });
    expect(mirrorCoverageCounts(["a", "b"], null)).toMatchObject({ total: 2, not_attempted: 2, mirrored: 0 });
  });

  it("липсващите се групират по продукт, без повторения", () => {
    const rows = missingByProduct([
      { url: "c", key: "s1", label: "Серия Б", group: "floors" },
      { url: "d", key: "s1", label: "Серия Б", group: "floors" },
      { url: "c", key: "s1", label: "Серия Б", group: "floors" },
      { url: "a", key: "s2", label: "Серия А", group: "floors" },
      { url: "d", key: "p1", label: "Статия", group: "blog" },
    ], manifest);
    expect(rows).toEqual([
      { key: "p1", label: "Статия", href: undefined, group: "blog", urls: ["d"] },
      { key: "s1", label: "Серия Б", href: undefined, group: "floors", urls: ["c", "d"] },
    ]);
  });
});
