import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { info, missing, needinfo, needinfoLabel, type NeedinfoKey } from "./needinfo";

describe("липсващите данни (docs/NEEDINFO.md)", () => {
  const doc = readFileSync("docs/NEEDINFO.md", "utf8");
  const keys = Object.keys(needinfo) as NeedinfoKey[];

  it("всеки ключ има описание в кода и ред в документа", () => {
    for (const key of keys) {
      expect(needinfoLabel[key], key).toBeTruthy();
      expect(doc, key).toContain(`\`${key}\``);
    }
  });

  it("непопълнената стойност се показва само като маркер, никога като истински текст", () => {
    for (const key of keys.filter(missing)) expect(info(key)).toBe(`[TODO: ${needinfoLabel[key]}]`);
    for (const key of keys.filter((one) => !missing(one))) expect(info(key)).not.toContain("[TODO");
  });
});
