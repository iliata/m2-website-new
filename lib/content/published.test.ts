/**
 * Краткият кеш на публикуваното в продукционна версия (2 s) и нулирането му при „Публикувай“: без нулирането
 * страница, построена веднага след публикуване, може да вземе старите данни.
 */
import { mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { createContentReader } = await import("./published");

const file = path.join(mkdtempSync(path.join(tmpdir(), "m2-published-")), "content.json");
let tick = 1_800_000_000;
const publish = (title: string) => {
  writeFileSync(file, JSON.stringify({ docs: { home: { title } } }), "utf8");
  // времето на файла се мести напред изрично, за да не зависи тестът от точността на диска
  tick += 10;
  utimesSync(file, tick, tick);
};
const titleOf = async (read: () => Promise<{ docs: Record<string, unknown> }>) => ((await read()).docs.home as { title: string }).title;

afterEach(() => vi.unstubAllEnvs());

describe("четене на публикуваното", () => {
  it("в продукционна версия второто четене до 2 s идва от кеша; след нулиране се чете новото", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const read = createContentReader(() => file);
    publish("първо");
    expect(await titleOf(read)).toBe("първо");
    publish("второ");
    expect(await titleOf(read)).toBe("първо");
    read.reset();
    expect(await titleOf(read)).toBe("второ");
  });

  it("при разработка файлът се гледа всеки път", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const read = createContentReader(() => file);
    publish("трето");
    expect(await titleOf(read)).toBe("трето");
    publish("четвърто");
    expect(await titleOf(read)).toBe("четвърто");
  });

  it("нулиране преди първото четене не пречи", async () => {
    const read = createContentReader(() => file);
    read.reset();
    publish("пето");
    expect(await titleOf(read)).toBe("пето");
  });
});
