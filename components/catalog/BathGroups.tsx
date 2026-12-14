import Link from "next/link";
import { bathGroupOf, bathGroupText, bathGroups } from "@/content/bath-groups";
import { categoryHref, subcategoryHref, type CategoryTree } from "@/lib/catalog/routes";
import type { Category } from "@/lib/catalog/types";

/**
 * Категориите на Баня по групи (решение № 128): само подредба, категориите са тези от каталога.
 * - на страницата на раздела и на „Санитарен фаянс“: карти по групи (на телефон групите се отварят една по една);
 * - на страница на категория от група: името на групата и съседните категории в един ред.
 * Категория без продукти или извън групите не се показва.
 */
function groupsOf(tree: CategoryTree, withProducts: Set<string>) {
  const bySlug = new Map<string, Category>();
  for (const root of tree.roots("bath")) {
    bySlug.set(root.slug, root);
    for (const child of tree.children(root.id)) bySlug.set(child.slug, child);
  }
  const href = (item: Category) => (item.parentId ? subcategoryHref(item, tree) : undefined) ?? categoryHref(item);
  return bathGroups.map((group) => ({
    ...group,
    items: group.categories.flatMap((slug) => {
      const item = bySlug.get(slug);
      return item && withProducts.has(item.slug) ? [{ slug, name: item.name, href: href(item) }] : [];
    }),
  })).filter((group) => group.items.length);
}

export function BathGroups({ tree, withProducts, current, parent }: {
  tree: CategoryTree;
  /** адресните имена на категориите, в които има продукти */
  withProducts: Set<string>;
  /** категорията на страницата (подкатегория или „Плочки“); без нея се показват всички групи */
  current?: Category;
  /** категорията над подкатегориите („Санитарен фаянс“), когато страницата е нейна или на нейна подкатегория */
  parent?: Category;
}) {
  const groups = groupsOf(tree, withProducts);
  const own = current && bathGroupOf(current.slug);
  const group = own && groups.find(({ id }) => id === own.id);

  if (group) {
    return (
      <nav className="bath-near" aria-label={bathGroupText.nav}>
        <p className="bath-near-title">{group.title}</p>
        <ul>
          {group.items.map((item) => (
            <li key={item.slug}><Link prefetch={false} href={item.href} aria-current={item.slug === current.slug ? "page" : undefined}>{item.name}</Link></li>
          ))}
        </ul>
        <Link prefetch={false} href="/banya#kategorii" className="bath-near-all">{bathGroupText.all}</Link>
      </nav>
    );
  }

  return (
    <nav id="kategorii" className="bath-groups" aria-label={bathGroupText.nav}>
      <h2 className="bath-groups-title">{bathGroupText.heading}</h2>
      <div className="bath-groups-grid">
        {groups.map((item) => (
          <section key={item.id} className="bath-group" aria-labelledby={`bath-${item.id}`}>
            <h3 id={`bath-${item.id}`}>{item.title}</h3>
            <p>{item.note}</p>
            <ul>{item.items.map((link) => <li key={link.slug}><Link prefetch={false} href={link.href}>{link.name}</Link></li>)}</ul>
          </section>
        ))}
      </div>
      {/* телефон: същите групи, отварят се една по една */}
      <div className="bath-groups-fold">
        {groups.map((item) => (
          <details key={item.id} name="bath-groups">
            <summary>{item.title}<span className="hx-plus" aria-hidden="true" /></summary>
            <ul>{item.items.map((link) => <li key={link.slug}><Link prefetch={false} href={link.href}>{link.name}</Link></li>)}</ul>
          </details>
        ))}
      </div>
      {parent && !current && <Link prefetch={false} href={categoryHref(parent)} className="bath-near-all">{bathGroupText.parent(parent.name)}</Link>}
    </nav>
  );
}
