# Product specification card

`lib/catalog/spec-card.ts` defines the headings, key and secondary field order, Bulgarian labels, display formats, source mappings and short explanations. `specGroupOf()` selects a group by catalog category. Since the bathroom restructuring (DECISIONS.md № 64) the bathroom categories are top-level roots; `rootGroups` and `bathSubgroups` map them, and the wall accessories and outdoor cladding categories (№ 68, № 70) map to trim and panels. `specRows()` is the shared adapter for the server-rendered product card and the coverage report.

| Group | Key fields |
| --- | --- |
| LVT / SPC | Size, total thickness, wear layer, finish, underfloor heating |
| Laminate | Size, total thickness, finish, durability, underfloor heating |
| Parquet and hybrid parquet | Size, total thickness, top wood layer, finish, underfloor heating |
| PVC and linoleum | Size, total thickness, wear layer, finish, installation |
| Carpet | Size, total thickness, pile height, durability |
| Sports flooring | Size, total thickness, intended sports, installation |
| Decking | Size, thickness, material, installation |
| Artificial grass | Size, pile height, installation |
| Wall panels and coverings | Size, thickness, material, installation |
| Tiles | Size, thickness, finish, slip resistance |
| Interior doors | Leaf height and width, wall opening, frame type, handing, included hardware |
| Door frames | Frame type, wall thickness, opening, included parts |
| Door handles | Dimensions, compatible lock or leaf, included parts |
| Bathroom fixtures and furniture | Dimensions, mounting, included parts |
| Taps and showers | Dimensions, mounting, included parts |
| Bathroom parts and accessories | Dimensions, mounting, compatible items, included parts |
| Skirting and trim | Size, thickness, material, installation |
| Underlay | Thickness, compatible floors, underfloor heating |
| Installation tools and accessories | Intended use, dimensions, included parts |

Currently the catalog has no populated entrance-door category. A generic schema covers new categories until they have an explicit mapping. Door and frame pages show an inline illustrated guide with equivalent text. Door hardware keeps its own specification fields.

## Fields and unknown values

1. Define a field with a stable key, Bulgarian label, format and source. Put it in the group's `key` or `secondary` list.
2. Read a variant-specific value first when its meaning can vary across the series. Only use a series-wide fallback when it describes the field directly. Add a plain-language explanation for a technical term.
3. Return `undefined` for blank, ambiguous, unconfirmed or absent data. The card displays “Уточнява се при запитване”. Preserve confirmed negative values such as “Не” for underfloor heating.
4. Update the schema tests and run `npm run catalog:quality`. Confirm that the same rule drives the card and the coverage count.

The card uses only the series, selected variant and category tree already passed to the product view. It adds no client code, fetching or catalog-load path. The section keeps the approved product typography, spacing and colors. Secondary rows and terminology use native `details` / `summary` disclosures.

## Map manufacturer data at the schema boundary

Gensoft is not used (DECISIONS.md № 40): products come from the admin panel or a manufacturer file. Keep the field keys stable. Normalize incoming dimensions to the existing structured format or add a typed, variant-level field before wiring the reader. Keep total board thickness separate from its wear layer or upper wood layer. Keep door leaf, frame and wall opening measurements separate, and record the manufacturer's handing convention. Keep bathroom width, depth and height labeled and confirm what comes in the box. Supply finish, mounting, compatibility and included hardware as explicit confirmed values.

Today the tile reader trusts structured millimetres and the old tile table’s documented centimetre convention for `Размер на плочите`. Bathroom dimensions must have an explicit unit. Names supply finish only when a single explicit finish descriptor is present. Source inventory covers raw attributes as well as facts passed to the page. See [catalog quality](catalog-quality.md) for the coverage outputs.

## What the card shows (DECISIONS.md № 136)

The card first lists the key fields that have a value, then the secondary fields that have a value. Every field without data is collapsed behind "Още характеристики", with their count. If none of the key fields is known, the key fields are still shown, so the customer sees what to ask about. `components/catalog/ProductSpecCard.tsx` does the split; `tests/e2e-smoke/cx.spec.mjs` checks that a laminate page shows no "уточнява се" row outside the collapsed part.
