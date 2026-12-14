import { describe, expect, it } from "vitest";
import categories from "@/data/categories.json";
import { bathGroups } from "./bath-groups";
import { menuPanels } from "./menu";

/** Категориите на Баня от стария сайт: двете основни и подкатегориите на „Санитарен фаянс“ */
const roots = categories.filter((c) => c.sectionId === "bath" && !c.parentId);
const parent = roots.find((root) => categories.some((c) => c.parentId === root.id))!;
const expected = [...roots.filter((root) => root.id !== parent.id), ...categories.filter((c) => c.parentId === parent.id)].map((c) => c.slug);

describe("групите на Баня (решение № 128)", () => {
  it("съдържат всяка категория от стария сайт точно по веднъж и нищо друго", () => {
    const grouped = bathGroups.flatMap((group) => group.categories);
    expect(new Set(grouped).size).toBe(grouped.length);
    expect([...grouped].sort()).toEqual([...expected].sort());
  });

  it("менюто показва същите категории, със старите им имена и адреси, по веднъж", () => {
    const links = menuPanels.bath.groups.flatMap((group) => group.links).filter((link) => link.href.startsWith("/banya/"));
    expect(new Set(links.map((link) => link.href)).size).toBe(links.length);
    for (const slug of expected) {
      const category = categories.find((c) => c.slug === slug && (c.parentId === parent.id || c.sectionId === "bath"))!;
      const link = links.find((item) => item.href.endsWith(`/${slug}`));
      expect(link?.label, slug).toBe(category.name);
    }
    // „Санитарен фаянс“ остава достъпен със собствената си страница
    expect(links.some((link) => link.href === `/banya/${parent.slug}`)).toBe(true);
  });

  it("заглавията на групите в менюто са тези от страницата", () => {
    const titles = menuPanels.bath.groups.map((group) => group.title);
    for (const group of bathGroups) expect(titles).toContain(group.title);
  });
});
