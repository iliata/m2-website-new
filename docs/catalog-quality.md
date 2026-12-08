# Catalog quality checks

Run `npm run catalog:quality` from the repository root. Add `-- --strict` to fail on warnings. The checker prints rule totals and writes `reports/catalog-quality/report.json` and `report.md`. Exit status is 0 for no errors, or 1 for errors, strict-mode warnings or a failed run. Information entries have their own `count` values and never affect the exit status.

| Rule | Severity | Meaning | How to resolve |
|---|---|---|---|
| CQ001 | error | Two article records share a product or variant code. | Reconcile the identities in the source. Keep leading zeros. |
| CQ002 | error | A slug repeats in its lookup namespace, or distinct entities claim the same canonical path. | Assign unique slugs or canonical paths and plan redirects for published URLs. |
| CQ003 | error | An article lacks its name or code, or a series or flat product lacks a category. | Supply the existing required field from the source or published category assignment. |
| CQ004 | error | A variant has no known product or series parent. | Attach the variant to the correct parent and include that parent in the validation snapshot. |
| CQ005 | error | A stored visualizer, finder or dollhouse reference cannot resolve. | Update or remove the reference when replacing a catalog entry. |
| CQ006 | error | A supplier, internal or cost-price field appears in public data, even with a null value. | Remove that property from the public projection. Keep confidential prices in the private source. |
| CQ007 | warning | An article has no usable main image, or its explicitly selected image is absent from the gallery. | Add a product image or select an existing one. |
| CQ008 | warning | A local image is missing or is not a regular file beneath `public/`. | Restore the file or correct the local image path. |
| CQ009 | info / warning | One count of variant image entries without authored alt. An explicitly empty value that overrides the product-detail main image's generated alt also gets an individual warning. Empty decorative thumbnails in labeled links are allowed. | Remove an empty override to restore generated alt, or provide a short description keyed by image URL. |
| CQ010 | warning | A series has no variants, or a category has no reachable articles in it or its descendants. | Check product assignments and retire obsolete categories as appropriate. |
| CQ011 | warning | The article's category chain cannot be reached in its section. | Repair the category, ancestor links, section assignment or category slug. |
| CQ012 | warning | An editable text field contains a likely placeholder such as `TODO` or `lorem ipsum`. | Inspect the marked field and replace draft text when applicable. |
| CQ013 | warning | An editable text field matches common broken-encoding patterns. | Re-import the original text as UTF-8 and check the rendered Cyrillic. |
| CQ014 | warning | Two articles share an explicit legacy elem ID. | Confirm which article owns the old ID and its redirect. |
| CQ015 | info | Aggregate counts for unknown public price, stock and, when modeled, lead time. | Leave unknown values unset until the source supplies them. A zero count with “No rows assessed” means the field is absent from the model. |
| CQ016 | info | Distinct remote image URLs were not checked. | Verify remote assets separately if needed. This checker runs offline. |
| CQ017 | info | Distinct remote image URLs by hostname, variants with a non-empty remote-only gallery, and variants with no usable local gallery image. | Use a verified local image where offline access matters. The no-local count also includes empty galleries and missing local files. |

## Reuse in admin and import

Call `checkCatalogQuality(snapshot)` with `categories()` and `listSeries()` from a `CatalogSource` or the proposed public Gensoft projection. The function is synchronous and has no filesystem or network access. The caller can supply `localImages` as a map from referenced image strings to existence results. Missing evidence is treated as unchecked. Use `catalogImagePaths(snapshot)` to enumerate paths. The CLI supplies the map from the local `public/` tree and does not follow image symlinks.

Supply explicit product references with their tool, origin, target kind and ID or code. The current CLI reads the prepared floor and studio indexes before the UI filters them, so stale entries remain visible. The dollhouse shares the floor index. The finder builds its recommendations from the catalog and shares those indexes for products that can be tried. The homepage room preview adds its curated references from `frontTry.floors`.

Variants nested under a series inherit the parent and category. Use `detachedVariants` with `parentId` to validate flat staging rows that have not yet been nested. Optional `products` support a flat public product projection. A flat product with the same ID as a nested variant represents the same article. Include the articles and categories that survive an incremental import when checking its proposed result.

The checker uses global series and category slug namespaces because the current source looks them up globally. Variant slugs are local to their parent, and variant URLs normally point canonically to their series. The CLI checks the public routes derived from the current model. An adapter may supply explicit `canonicalUrl` values for another public projection. Promotions and clearance are virtual categories populated by their own listing logic. The empty-category rule excludes them.

The existing admin's `image`, `alt` and `price` signals informed CQ007, CQ009 and CQ015. Missing prices and authored alt gaps with generated fallbacks stay informational. Product detail uses `imageAlts[url] ?? generatedAlt`, so a blank string still renders blank. CQ017 checks for local fallbacks in the variant's own gallery. If a caller omits local file evidence, a listed local path is counted as a fallback candidate. The planned Gensoft field `legacyItemId` comes from `ADMIN_PLAN.md` §4.1. CQ014 also recognizes explicit `elemId` and `elem_id` values. The current model has no lead time field. A future adapter can provide a `leadTimes` map when the source models it.

Run the check on the public projection before committing an import. CQ006 detects known private price field names, including keys nested in private pricing objects, and emits only field paths. An allowlist when building the public projection remains the boundary for new supplier fields. Keep reports local.

## What Gensoft must supply

Run `npm run catalog:quality` to generate `reports/catalog-quality/spec-coverage.md` and `spec-coverage.json`. Both reports list the inventory of existing raw and page-level attributes, populated category paths and fill rates for each field in each specification group. A field counts as filled only when the card can display its value for the selected variant. The ten largest gaps are ranked by number of affected variants.

The priorities are explicit bathroom dimensions and mounting, included parts and compatibility, tile finish and slip ratings, flooring wear layers separate from total thickness, and door dimensions, handing and included hardware. Some of these fields already exist in the scrape. For example, 151 raw rows have wear-layer data and 78 have a slip class. Those fields are absent from today’s product-page projection. Map them when the connector can supply them at the correct product or variant level. The [spec card documentation](spec-card.md) describes the mappings and treatment of unknown values.
