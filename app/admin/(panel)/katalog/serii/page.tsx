import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Denied } from "@/components/admin/Denied";
import { BulkBar } from "@/components/admin/catalog/Widgets";
import { sections } from "@/config/sections";
import { catalogAdminText, problemLabel } from "@/content/admin-catalog";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { ANY_PROBLEM, PAGE_SIZE, PROBLEM_KINDS, filterRows, hasListFilters, listHref, readListParams, type RawParams } from "@/lib/admin/catalog/rows";
import { loadCatalog } from "@/lib/admin/catalog/view";
import { cardImages, leadVariant } from "@/lib/catalog/images";
import { productTypeOf } from "@/lib/catalog/product-type";
import { cardPrice } from "@/lib/catalog/query";

export const metadata: Metadata = { title: "Серии и варианти" };

const t = catalogAdminText.list;

export default async function SeriesListPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const { user, store, denied } = await requirePage("catalog.read", "catalog.list");
  if (denied) return <Denied />;
  const raw = await searchParams;
  const p = readListParams(raw);
  const view = await loadCatalog(store);
  const found = filterRows(view.rows, p);
  const total = found.length;
  const page = Math.min(p.page, Math.max(1, Math.ceil(total / PAGE_SIZE)));
  const rows = found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const from = total ? (page - 1) * PAGE_SIZE + 1 : 0;
  const to = from + rows.length - 1;
  const canEdit = can(user.role, "catalog.edit");
  const filtered = hasListFilters(p);
  const done = typeof raw.gotovo === "string" ? Number.parseInt(raw.gotovo, 10) : null;

  // категориите за филтъра: от първо ниво и подкатегориите им, само с продукти; при избран раздел само неговите
  const used = new Set(view.rows.flatMap((r) => r.categoryIds));
  const sectionLabel = (id: string | null) => sections.find((s) => s.id === id)?.label ?? "";
  const categoryOptions = view.categories
    .filter((c) => used.has(c.id) && (!p.razdel || c.sectionId === p.razdel))
    .map((c) => {
      const parent = c.parentId ? view.tree.get(c.parentId) : undefined;
      return { value: c.id, label: `${sectionLabel(c.sectionId)} › ${parent ? `${parent.name} › ` : ""}${c.name}` };
    })
    .sort((a, b) => a.label.localeCompare(b.label, "bg"));

  return (
    <>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.title}</h1>
          <p className="ad-muted">{t.lead}</p>
        </div>
      </header>

      {done !== null && !Number.isNaN(done) && (
        <p role="status" className="ad-saved ad-banner">{done > 0 ? t.done(done) : t.doneNone}</p>
      )}

      <form className="ad-filters ad-filters-catalog" method="get" role="search" aria-label="Филтри на каталога">
        <div className="ad-field ad-field-search">
          <label htmlFor="f-q" className="ad-label">{t.search}</label>
          <input id="f-q" name="q" type="search" defaultValue={p.q} placeholder={t.searchPlaceholder} className="ad-input" autoComplete="off" aria-describedby="f-q-h" />
          <p id="f-q-h" className="ad-hint">{t.searchHint}</p>
        </div>
        <div className="ad-field">
          <label htmlFor="f-razdel" className="ad-label">{t.section}</label>
          <select id="f-razdel" name="razdel" defaultValue={p.razdel} className="ad-select">
            <option value="">{t.sectionAll}</option>
            {sections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="f-kategoria" className="ad-label">{t.category}</label>
          <select id="f-kategoria" name="kategoria" defaultValue={p.kategoria} className="ad-select">
            <option value="">{t.categoryAll}</option>
            {categoryOptions.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="f-marka" className="ad-label">{t.brand}</label>
          <select id="f-marka" name="marka" defaultValue={p.marka} className="ad-select">
            <option value="">{t.brandAll}</option>
            <option value="-">{t.brandNone}</option>
            {view.brands.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="f-vidimost" className="ad-label">{t.visibility}</label>
          <select id="f-vidimost" name="vidimost" defaultValue={p.vidimost} className="ad-select">
            <option value="">{t.visibilityAll}</option>
            <option value="da">{t.visible}</option>
            <option value="ne">{t.hidden}</option>
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="f-problem" className="ad-label">{t.problem}</label>
          <select id="f-problem" name="problem" defaultValue={p.problem} className="ad-select" aria-describedby="f-problem-h">
            <option value="">{t.problemAll}</option>
            <option value="any">{t.problemAny}</option>
            {PROBLEM_KINDS.map((k) => <option key={k} value={k}>{problemLabel[k]}</option>)}
          </select>
          <p id="f-problem-h" className="ad-hint">{t.problemAnyHint}</p>
        </div>
        <label className="ad-radio ad-filter-check">
          <input type="checkbox" name="chernova" value="1" defaultChecked={p.chernova} /> {t.onlyDrafts}
        </label>
        <div className="ad-filter-actions">
          <button type="submit" className="ad-btn ad-btn-primary">{t.apply}</button>
          {filtered && <Link href="/admin/katalog/serii" className="ad-link">{t.clear}</Link>}
        </div>
      </form>

      <p className="ad-count" aria-live="polite">{t.count(from, to, total)}</p>

      {rows.length === 0 ? (
        <div className="ad-empty">
          <p>{filtered ? t.emptyFilter : t.emptyNone}</p>
          {filtered && <Link href="/admin/katalog/serii" className="ad-btn ad-btn-quiet">{t.clear}</Link>}
        </div>
      ) : (
        <form method="get" action="/admin/katalog/serii/naedro" className="ad-bulk-form">
          {/* филтрите на списъка пътуват с формата, за да важи „всички от филтъра“ за същите серии */}
          {Object.entries({ q: p.q, razdel: p.razdel, kategoria: p.kategoria, marka: p.marka, vidimost: p.vidimost, problem: p.problem, chernova: p.chernova ? "1" : "" })
            .filter(([, v]) => v)
            .map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <table className="ad-table ad-list ad-catalog-list">
            <thead>
              <tr>
                {canEdit && <th scope="col"><span className="sr-only">{t.cols.pick}</span></th>}
                <th scope="col"><span className="sr-only">{t.cols.photo}</span></th>
                <th scope="col">{t.cols.name}</th>
                <th scope="col">{t.cols.type}</th>
                <th scope="col">{t.cols.brand}</th>
                <th scope="col" className="ad-num">{t.cols.variants}</th>
                <th scope="col">{t.cols.price}</th>
                <th scope="col">{t.cols.visibility}</th>
                <th scope="col">{t.cols.gaps}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const lead = leadVariant(r.effective.variants);
                const image = lead ? cardImages(lead).primary : undefined;
                const href = `/admin/katalog/serii/${r.series.slug}`;
                const price = cardPrice(r.series);
                const gaps = r.problems.filter((k) => ANY_PROBLEM.includes(k));
                return (
                  <tr key={r.series.id} data-hidden={!r.visible || undefined}>
                    {canEdit && (
                      <td className="ad-pick" data-label={t.cols.pick}>
                        <input type="checkbox" name="red" value={r.series.id} aria-label={t.pickRow(r.series.name)} />
                      </td>
                    )}
                    <td className="ad-thumb-cell">
                      {image ? <Image src={image} alt="" width={56} height={56} sizes="56px" className="ad-thumb" /> : <span className="ad-thumb ad-thumb-none">{t.noPhoto}</span>}
                    </td>
                    <th scope="row" data-label={t.cols.name}>
                      <Link href={href} className="ad-row-link">{r.series.name}</Link>
                      {r.codeHit && (
                        <span className="ad-code-hit">
                          {t.codeHit(r.codeHit.code, r.codeHit.colorName ?? r.codeHit.name)}{" "}
                          <Link href={`${href}?razdel=varianti&kod=${encodeURIComponent(r.codeHit.code)}`} className="ad-link">{t.openVariant}</Link>
                        </span>
                      )}
                      {r.hasDraft && <span className="ad-soon">{t.draft}</span>}
                    </th>
                    <td data-label={t.cols.type}>{productTypeOf(r.effective)}</td>
                    <td data-label={t.cols.brand}>{r.series.brand ?? <span className="ad-muted">{t.noGaps}</span>}</td>
                    <td data-label={t.cols.variants} className="ad-num">{r.series.variants.length}</td>
                    <td data-label={t.cols.price}>{price ?? <span className="ad-muted">{t.priceOnRequest}</span>}</td>
                    <td data-label={t.cols.visibility}>
                      <span className="ad-chip" data-state={r.visible ? "shown" : "hidden"}>{r.visible ? t.shown : t.hiddenBadge}</span>
                    </td>
                    <td data-label={t.cols.gaps}>
                      {gaps.length ? (
                        <ul className="ad-gaps">{gaps.map((k) => <li key={k}>{problemLabel[k]}</li>)}</ul>
                      ) : (
                        <span className="ad-muted">{t.noGaps}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <BulkBar total={total} canEdit={canEdit} categories={categoryOptions} />
        </form>
      )}

      {total > PAGE_SIZE && (
        <nav className="ad-pager" aria-label={t.pages}>
          {page > 1 && <Link href={listHref({ ...p, page: page - 1 })} className="ad-btn ad-btn-quiet">{t.prev}</Link>}
          {to < total && <Link href={listHref({ ...p, page: page + 1 })} className="ad-btn ad-btn-quiet">{t.next}</Link>}
        </nav>
      )}
    </>
  );
}
