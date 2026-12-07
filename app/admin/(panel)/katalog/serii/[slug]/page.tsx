import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Denied } from "@/components/admin/Denied";
import { ActionForm, Err, Submit } from "@/components/admin/catalog/ActionForm";
import { DraftBar } from "@/components/admin/catalog/Widgets";
import { getSection } from "@/config/sections";
import { catalogAdminText, problemLabel, tabLabel } from "@/content/admin-catalog";
import { site } from "@/content/site";
import { saveSeriesTab } from "@/lib/admin/catalog/actions";
import { DURABILITIES, EDITOR_TABS, LIMITS, MOISTURES, ROOMS, TONES, diffFields, filterText, type EditorTab } from "@/lib/admin/catalog/fields";
import { isProblemKind, problemFix } from "@/lib/admin/catalog/rows";
import { loadCatalog, loadSeries } from "@/lib/admin/catalog/view";
import { showDay } from "@/lib/admin/dates";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { leadSentence } from "@/lib/catalog/description";
import { imageRole } from "@/lib/catalog/images";
import { productLayout } from "@/lib/catalog/presentation";
import { productTypeOf } from "@/lib/catalog/product-type";
import { money, priceText, variantName } from "@/lib/catalog/query";
import { seriesHref } from "@/lib/catalog/routes";
import { promoState, sofiaToday } from "@/lib/catalog/site-fields";

const t = catalogAdminText;
const ed = t.editor;
type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const found = await loadSeries((await params).slug);
  return { title: found?.series.name ?? "Серия" };
}

export default async function SeriesEditorPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Search> }) {
  const { slug } = await params;
  const query = await searchParams;
  const { user, store, denied } = await requirePage("catalog.read", `catalog.series ${slug}`);
  if (denied) return <Denied />;
  const found = await loadSeries(slug);
  if (!found) notFound();
  const { series, categories, tree } = found;
  const record = await store.catalog.recordFor(series.id, series.variants.map((v) => v.code));
  const published = record?.published ?? {};
  const working = record?.draft ?? published;
  const version = record?.version ?? 0;
  const canEdit = can(user.role, "catalog.edit");
  const tab: EditorTab = EDITOR_TABS.includes(one(query.razdel) as EditorTab) ? (one(query.razdel) as EditorTab) : "osnovno";
  const diff = record?.draft ? diffFields(published, record.draft, series, categories) : [];
  const layout = productLayout(series, tree);
  const sourceCategory = tree.get(series.categoryId);
  const autoType = productTypeOf(series);
  const autoLead = leadSentence(series.description);
  const today = sofiaToday();

  // „Поправи следващия“: следващата серия със същия пропуск, по реда на списъка в „Качество“
  const fixKind = one(query.popravka);
  let fix: { label: string; next: string | null; note?: string } | null = null;
  if (isProblemKind(fixKind)) {
    const list = (await loadCatalog(store)).rows.filter((r) => r.problems.includes(fixKind));
    const at = list.findIndex((r) => r.series.id === series.id);
    const next = list[at + 1] ?? (at === -1 ? list[0] : undefined);
    fix = {
      label: problemLabel[fixKind],
      next: next ? `/admin/katalog/serii/${next.series.slug}?razdel=${problemFix[fixKind].tab}&popravka=${fixKind}` : null,
      note: fixKind === "price" ? ed.fix.priceNote : fixKind === "image" ? ed.fix.imageNote : undefined,
    };
  }
  const focus = fix && isProblemKind(fixKind) ? problemFix[fixKind].field : "";
  const tabHref = (id: EditorTab) => `/admin/katalog/serii/${series.slug}?razdel=${id}${fix ? `&popravka=${fixKind}` : ""}`;

  const hiddenInputs = (
    <>
      <input type="hidden" name="seriya" value={series.slug} />
      <input type="hidden" name="versia" value={version} />
      <input type="hidden" name="razdel" value={tab} />
    </>
  );
  const save = canEdit ? (
    <div className="ad-form-buttons">
      <Submit>{ed.save}</Submit>
    </div>
  ) : (
    <p className="ad-muted">{t.readOnly}</p>
  );
  const variantLabel = (v: (typeof series.variants)[number]) => v.colorName ?? v.name;

  return (
    <article className="ad-series" aria-labelledby="series-title">
      <nav aria-label="Път" className="ad-crumbs">
        <Link href="/admin/katalog/serii" className="ad-link">← {ed.back}</Link>
      </nav>
      <header className="ad-head">
        <div>
          <h1 id="series-title" className="ad-title">{series.name}</h1>
          <p className="ad-meta">
            <span className="ad-chip">{getSection(series.sectionId).label}</span>
            <span className="ad-chip">{productTypeOf({ ...series, productType: published.productType ?? series.productType })}</span>
            {published.visible === false && <span className="ad-chip" data-state="hidden">{ed.hiddenBadge}</span>}
            {published.visible !== false && (
              <a href={seriesHref(series, tree)} target="_blank" rel="noopener" className="ad-link">{ed.onSite}</a>
            )}
          </p>
        </div>
      </header>

      {fix && (
        <p className="ad-fixbar" role="status">
          <strong>{ed.fix.doing(fix.label)}</strong>
          {fix.note && <span className="ad-muted"> {fix.note}</span>}{" "}
          {fix.next ? <Link href={fix.next} className="ad-link" data-fix-next>{ed.fix.next} →</Link> : <span className="ad-muted">{ed.fix.last}</span>}{" "}
          <Link href="/admin/katalog/kachestvo" className="ad-link">{ed.fix.backToQuality}</Link>
        </p>
      )}

      <DraftBar slug={series.slug} version={version} diff={diff} hasDraft={!!record?.draft} canEdit={canEdit} previewHref={`/admin/katalog/serii/${series.slug}/pregled`} />

      <nav aria-label={ed.tabs} className="ad-tabs">
        {EDITOR_TABS.map((id) => (
          <Link key={id} href={tabHref(id)} className="ad-tab" aria-current={id === tab ? "page" : undefined}>{tabLabel[id]}</Link>
        ))}
      </nav>

      {tab === "osnovno" && (
        <div className="ad-two">
          <section className="ad-card" aria-labelledby="h-source">
            <h2 id="h-source" className="ad-h2">{ed.fromSource}</h2>
            <dl className="ad-dl">
              <dt>{ed.name}</dt>
              <dd>{series.name}</dd>
              <dt>{ed.brand}</dt>
              <dd>{series.brand ?? <span className="ad-muted">{ed.none}</span>}</dd>
              <dt>{ed.collection}</dt>
              <dd>{series.collection ?? <span className="ad-muted">{ed.none}</span>}</dd>
              <dt>{ed.sourceCategory}</dt>
              <dd>{sourceCategory?.name ?? <span className="ad-muted">{ed.none}</span>}</dd>
              <dt>{ed.variantCount}</dt>
              <dd>{series.variants.length}</dd>
            </dl>
            <p className="ad-hint">{t.sourceNote}</p>
          </section>
          <section className="ad-card" aria-labelledby="h-site">
            <h2 id="h-site" className="ad-h2">{ed.forSite}</h2>
            <ActionForm action={saveSeriesTab}>
              {hiddenInputs}
              <fieldset className="ad-plain" disabled={!canEdit}>
                <div className="ad-field">
                  <label className="ad-radio">
                    <input type="checkbox" name="visible" value="1" defaultChecked={working.visible !== false} aria-describedby="f-visible-h" /> {ed.visible}
                  </label>
                  <p id="f-visible-h" className="ad-hint">{ed.visibleHint}</p>
                </div>
                <div className="ad-field">
                  <label htmlFor="f-productType" className="ad-label">{ed.productType}</label>
                  <input id="f-productType" name="productType" defaultValue={working.productType ?? ""} maxLength={LIMITS.productType} className="ad-input" aria-describedby="f-productType-h e-productType" autoFocus={focus === "productType"} />
                  <p id="f-productType-h" className="ad-hint">{ed.productTypeHint(autoType)}</p>
                  <Err name="productType" />
                </div>
                <div className="ad-field">
                  <label htmlFor="f-summary" className="ad-label">{ed.summary}</label>
                  <textarea id="f-summary" name="summary" rows={3} defaultValue={working.summary ?? ""} maxLength={LIMITS.summary} className="ad-input ad-textarea" aria-describedby="f-summary-h e-summary" autoFocus={focus === "summary"} />
                  <p id="f-summary-h" className="ad-hint">{ed.summaryHint} {autoLead ? ed.summaryAuto(autoLead) : ed.summaryNone}</p>
                  <Err name="summary" />
                </div>
                <div className="ad-field">
                  <label htmlFor="f-categoryId" className="ad-label">{ed.category}</label>
                  <select id="f-categoryId" name="categoryId" defaultValue={working.categoryId ?? ""} className="ad-select" aria-describedby="e-categoryId">
                    <option value="">{ed.categorySame}{sourceCategory ? ` (${sourceCategory.name})` : ""}</option>
                    {categories
                      .filter((c) => c.sectionId && c.id !== series.categoryId)
                      .map((c) => ({ id: c.id, label: `${getSection(c.sectionId!).label} › ${c.parentId && tree.get(c.parentId) ? `${tree.get(c.parentId)!.name} › ` : ""}${c.name}` }))
                      .sort((a, b) => a.label.localeCompare(b.label, "bg"))
                      .map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                  <Err name="categoryId" />
                </div>
              </fieldset>
              {save}
            </ActionForm>
          </section>
        </div>
      )}

      {tab === "varianti" && (
        <section className="ad-card" aria-labelledby="h-variants">
          <h2 id="h-variants" className="ad-h2">{tabLabel.varianti}</h2>
          <p className="ad-muted" id="prices">{ed.variants.lead} {t.sourceNote}</p>
          <VariantsTab />
        </section>
      )}

      {tab === "snimki" && <ImagesTab />}

      {tab === "filtri" && (
        <section className="ad-card" aria-labelledby="h-filters">
          <h2 id="h-filters" className="ad-h2">{tabLabel.filtri}</h2>
          <p className="ad-muted">{ed.filters.lead}</p>
          <ActionForm action={saveSeriesTab}>
            {hiddenInputs}
            {series.variants.map((v) => <input key={v.code} type="hidden" name="vcode" value={v.code} />)}
            <fieldset className="ad-plain" disabled={!canEdit}>
              <fieldset className="ad-field ad-fieldset">
                <legend className="ad-label">{ed.filters.rooms}</legend>
                <div className="ad-checks">
                  {ROOMS.map((r) => (
                    <label key={r} className="ad-radio">
                      <input type="checkbox" name="rooms" value={r} defaultChecked={working.filters?.rooms?.includes(r)} /> {t.room[r]}
                    </label>
                  ))}
                </div>
                <p className="ad-hint">{sourceFact("rooms")}</p>
              </fieldset>
              <div className="ad-filter-grid">
                <div className="ad-field">
                  <label htmlFor="f-durability" className="ad-label">{t.filterLabel.durability}</label>
                  <select id="f-durability" name="durability" defaultValue={working.filters?.durability ?? ""} className="ad-select" autoFocus={focus === "filters"}>
                    <option value="">{ed.filters.unset}</option>
                    {DURABILITIES.map((d) => <option key={d} value={d}>{t.durability[d]}</option>)}
                  </select>
                  <p className="ad-hint">{sourceFact("durability")}</p>
                </div>
                <div className="ad-field">
                  <label htmlFor="f-moisture" className="ad-label">{t.filterLabel.moisture}</label>
                  <select id="f-moisture" name="moisture" defaultValue={working.filters?.moisture ?? ""} className="ad-select">
                    <option value="">{ed.filters.unset}</option>
                    {MOISTURES.map((m) => <option key={m} value={m}>{t.moisture[m]}</option>)}
                  </select>
                  <p className="ad-hint">{sourceFact("moisture")}</p>
                </div>
                <div className="ad-field">
                  <label htmlFor="f-heating" className="ad-label">{t.filterLabel.underfloorHeating}</label>
                  <select id="f-heating" name="underfloorHeating" defaultValue={typeof working.filters?.underfloorHeating === "boolean" ? (working.filters.underfloorHeating ? "yes" : "no") : ""} className="ad-select">
                    <option value="">{ed.filters.unset}</option>
                    <option value="yes">{t.yes}</option>
                    <option value="no">{t.no}</option>
                  </select>
                  <p className="ad-hint">{sourceFact("underfloorHeating")}</p>
                </div>
              </div>
              <fieldset className="ad-field ad-fieldset">
                <legend className="ad-label">{ed.filters.tones}</legend>
                <div className="ad-tone-grid">
                  {series.variants.map((v) => (
                    <div key={v.code} className="ad-field">
                      <label htmlFor={`tone-${v.code}`} className="ad-small">{variantLabel(v)}</label>
                      <select id={`tone-${v.code}`} name={`tone.${v.code}`} defaultValue={working.variants?.[v.code]?.tone ?? ""} className="ad-select" aria-label={ed.filters.tone(variantLabel(v))}>
                        <option value="">{v.tone?.confident ? ed.filters.fromData(t.tone[v.tone.value]) : ed.filters.unset}</option>
                        {TONES.map((tone) => <option key={tone} value={tone}>{t.tone[tone]}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              </fieldset>
            </fieldset>
            {save}
          </ActionForm>
        </section>
      )}

      {tab === "seo" && <SeoTab />}
    </article>
  );

  function sourceFact(key: "rooms" | "durability" | "moisture" | "underfloorHeating") {
    const c = series.characteristics;
    const value =
      key === "rooms"
        ? c.rooms?.confident ? { rooms: c.rooms.value } : null
        : key === "durability"
          ? c.durability?.confident ? { durability: c.durability.value } : null
          : key === "moisture"
            ? c.moisture?.confident ? { moisture: c.moisture.value } : null
            : c.underfloorHeating?.confident ? { underfloorHeating: c.underfloorHeating.value } : null;
    return value ? ed.filters.fromData(filterText(key, value)) : ed.filters.noData;
  }

  async function VariantsTab() {
    const promos = (await store.catalog.promotions()).filter((p) => promoState(p, today) !== "finished");
    const hitCode = one(query.kod);
    const v = ed.variants;
    return (
      <ActionForm action={saveSeriesTab}>
        {hiddenInputs}
        <fieldset className="ad-plain" disabled={!canEdit}>
          <table className="ad-table ad-list ad-variants">
            <thead>
              <tr>
                <th scope="col">{v.cols.code}</th>
                <th scope="col">{v.cols.name}</th>
                <th scope="col">{v.cols.size}</th>
                <th scope="col">{v.cols.price}</th>
                <th scope="col">{v.cols.promo}</th>
                <th scope="col">{v.cols.hide}</th>
              </tr>
            </thead>
            <tbody>
              {series.variants.map((x) => {
                const promo = promos.find((p) => p.code === x.code);
                const unit = x.price?.unit ? `/${x.price.unit}` : "";
                return (
                  <tr key={x.code} data-hit={x.code === hitCode || undefined}>
                    <th scope="row" data-label={v.cols.code} className="ad-code">
                      <input type="hidden" name="vcode" value={x.code} />
                      {x.code}
                      {x.code === hitCode && <span className="ad-soon">{v.found}</span>}
                    </th>
                    <td data-label={v.cols.name}>{variantLabel(x)}</td>
                    <td data-label={v.cols.size}>{x.formatLabel ?? <span className="ad-muted">{ed.none}</span>}</td>
                    <td data-label={v.cols.price}>{x.price ? priceText(x.price) : <span className="ad-alert-text">{v.onRequest}</span>}</td>
                    <td data-label={v.cols.promo}>
                      {promo ? (
                        promoState(promo, today) === "active" ? v.promoActive(`${money(promo.price)} €${unit}`, showDay(promo.endsOn)) : v.promoUpcoming(`${money(promo.price)} €${unit}`, showDay(promo.startsOn))
                      ) : (
                        <span className="ad-muted">{v.promoNone}</span>
                      )}
                    </td>
                    <td data-label={v.cols.hide}>
                      <input type="checkbox" name={`hide.${x.code}`} value="1" defaultChecked={!!working.variants?.[x.code]?.hidden} aria-label={v.hide(variantLabel(x))} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Err name="variants" />
        </fieldset>
        <p className="ad-muted"><Link href="/admin/katalog/tseni" className="ad-link">{v.promoLink}</Link></p>
        {save}
      </ActionForm>
    );
  }

  function ImagesTab() {
    const im = ed.images;
    const wanted = one(query.variant);
    const chosen = series.variants.find((v) => v.code === wanted) ?? series.variants.find((v) => v.images.length) ?? series.variants[0];
    const fields = working.variants?.[chosen.code] ?? {};
    const primaryIndex = fields.primaryImage ? chosen.images.indexOf(fields.primaryImage) : -1;
    return (
      <section className="ad-card" aria-labelledby="h-images">
        <h2 id="h-images" className="ad-h2">{tabLabel.snimki}</h2>
        <p className="ad-muted" id="images">{im.lead} {t.sourceNote}</p>
        {series.variants.length > 1 && (
          <form method="get" className="ad-form-inline ad-variant-pick">
            <input type="hidden" name="razdel" value="snimki" />
            {fix && <input type="hidden" name="popravka" value={fixKind} />}
            <div className="ad-field">
              <label htmlFor="f-variant" className="ad-label">{im.variant}</label>
              <select id="f-variant" name="variant" defaultValue={chosen.code} className="ad-select">
                {series.variants.map((v) => <option key={v.code} value={v.code}>{variantLabel(v)} · {v.images.length}</option>)}
              </select>
            </div>
            <button type="submit" className="ad-btn ad-btn-quiet">{im.show}</button>
          </form>
        )}
        {chosen.images.length === 0 ? (
          <p className="ad-empty-line">{im.none}</p>
        ) : (
          <ActionForm action={saveSeriesTab}>
            {hiddenInputs}
            <input type="hidden" name="vcode" value={chosen.code} />
            <fieldset className="ad-plain" disabled={!canEdit}>
              <label className="ad-radio">
                <input type="radio" name={`primary.${chosen.code}`} value="" defaultChecked={primaryIndex < 0} /> {im.primaryAuto}
              </label>
              <ul className="ad-images">
                {chosen.images.map((src, i) => {
                  const auto = imageRole(chosen, i, layout);
                  return (
                    <li key={src} className="ad-image" data-primary={primaryIndex === i || undefined}>
                      <Image src={src} alt={im.photoAlt(i + 1, variantName(series, chosen))} width={220} height={220} sizes="220px" className="ad-image-photo" />
                      <div className="ad-image-fields">
                        <label className="ad-radio">
                          <input type="radio" name={`primary.${chosen.code}`} value={i} defaultChecked={primaryIndex === i} /> {im.primaryThis(i + 1)}
                        </label>
                        <div className="ad-field">
                          <label htmlFor={`role-${i}`} className="ad-label">{im.role}</label>
                          <select id={`role-${i}`} name={`role.${chosen.code}.${i}`} defaultValue={fields.imageRoles?.[src] ?? ""} className="ad-select" autoFocus={focus === "role" && i === 0}>
                            <option value="">{im.roleAuto(t.role[auto])}</option>
                            <option value="product">{t.role.product}</option>
                            <option value="scene">{t.role.scene}</option>
                          </select>
                        </div>
                        <div className="ad-field">
                          <label htmlFor={`alt-${i}`} className="ad-label">{im.alt}</label>
                          <input id={`alt-${i}`} name={`alt.${chosen.code}.${i}`} defaultValue={fields.imageAlts?.[src] ?? ""} maxLength={LIMITS.alt} className="ad-input" autoFocus={focus === "alt" && i === 0} aria-describedby={`e-alt.${chosen.code}.${i}`} />
                          <Err name={`alt.${chosen.code}.${i}`} />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="ad-hint">{im.altHint}</p>
            </fieldset>
            {save}
          </ActionForm>
        )}
      </section>
    );
  }

  function SeoTab() {
    const s = ed.seo;
    const first = series.variants[0];
    const root = tree.root(series.categoryId);
    const autoTitle = `${first ? variantName(series, first) : series.name} — ${root?.name ?? ""} | ${site.name}`;
    const autoDescription = working.summary ?? autoLead ?? `${series.name}: ${(root?.name ?? "").toLowerCase()} в шоурума на ${site.name} в София.`;
    return (
      <section className="ad-card" aria-labelledby="h-seo">
        <h2 id="h-seo" className="ad-h2">{tabLabel.seo}</h2>
        <p className="ad-muted">{s.lead}</p>
        <ActionForm action={saveSeriesTab}>
          {hiddenInputs}
          <fieldset className="ad-plain" disabled={!canEdit}>
            <div className="ad-field">
              <label htmlFor="f-seoTitle" className="ad-label">{s.title}</label>
              <input id="f-seoTitle" name="seoTitle" defaultValue={working.seoTitle ?? ""} maxLength={LIMITS.seoTitle} className="ad-input" aria-describedby="f-seoTitle-h e-seoTitle" />
              <p id="f-seoTitle-h" className="ad-hint">{s.autoTitle}: {autoTitle}</p>
              <Err name="seoTitle" />
            </div>
            <div className="ad-field">
              <label htmlFor="f-seoDescription" className="ad-label">{s.description}</label>
              <textarea id="f-seoDescription" name="seoDescription" rows={3} defaultValue={working.seoDescription ?? ""} maxLength={LIMITS.seoDescription} className="ad-input ad-textarea" aria-describedby="f-seoDescription-h e-seoDescription" />
              <p id="f-seoDescription-h" className="ad-hint">{s.autoDescription}: {autoDescription}</p>
              <Err name="seoDescription" />
            </div>
          </fieldset>
          {save}
        </ActionForm>
        <div className="ad-google" aria-label={s.previewTitle}>
          <p className="ad-small ad-muted">{s.previewTitle}</p>
          <p className="ad-google-title">{working.seoTitle ?? autoTitle}</p>
          <p className="ad-google-text">{working.seoDescription ?? autoDescription}</p>
        </div>
      </section>
    );
  }
}
