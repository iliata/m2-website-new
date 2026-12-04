# Graph Report - m2-website-new  (2026-12-03)

## Corpus Check
- 229 files · ~3,529,300 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 3, .example 1, .csv 1)

## Summary
- 1058 nodes · 2261 edges · 104 communities (51 shown, 53 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 41 edges (avg confidence: 0.87)
- Token cost: 90,627 input · 0 output

## Graph Freshness
- Built from commit: `daff92ce`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)
- review.ts
- scrape.ts
- main
- devDependencies
- tones.ts
- page.tsx
- Ticket Blocking and Frontier
- compilerOptions
- routes.ts
- scripts
- Фаза 0 — основа
- fetchPage
- inquiry.ts
- Решения
- AGENTS.md
- Дизайн решения
- 01-grill-me-decisions.md
- 02-claude-md-rules.md
- 03-nextjs-project.md
- 04-port-data-and-scraper.md
- 05-slice-images.md
- 06-m2-brand-skill.md
- 07-screenshots-report.md
- README.md
- pomoshtnik/page.tsx
- text
- floors.ts
- Фаза 1 — дизайн система и начална страница
- query.ts
- CatalogSource
- Предаване — Фаза 1 (дизайн система и начална страница)
- pathOf
- group.ts
- 01-tokens.md
- 02-header-menu.md
- 03-hero-strengths.md
- 04-sections-grid.md
- 05-finder.md
- 06-rooms-house.md
- 07-visualizer-teaser.md
- 08-new-in-showroom.md
- 09-showroom-brands-footer.md
- 10-mobile.md
- 11-scroll-reveal.md
- 12-audit-screenshots.md
- build-catalog.ts
- SeriesView.tsx
- types.ts
- ai-batches.ts
- Visualizer
- characteristics
- ai-enrichment
- tone-from-photo
- docs-graph-report
- 01-full-scrape.md
- 02-types-source.md
- 07-visualizer-slots.md
- 08-review-list.md
- CatalogView.tsx
- own-photo.ts
- package.json
- Фаза 3 — Намиране (спецификация)
- helper.ts
- proxy.ts
- [series]/page.tsx
- dependencies
- playwright
- [section]/page.tsx
- rooms.py
- typescript@^7.0.2
- 01-doors-grouping.md
- 02-catalog-query.md
- 03-description-photos.md
- 04-catalog-page.md
- 05-series-page.md
- 06-helper.md
- 07-seo-redirects.md
- 08-verify-report.md
- Visualizer.tsx
- tones-ai.ts
- catalog/visualizer.ts
- vitest
- FloorRenderer
- redirects.ts
- Визуализаторът (Фаза 4 — подове)
- ref_node_path
- slice-images.ts
- Series
- Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9)
- helper.test.ts
- Фаза 4 — визуализатор (само подове)
- ref_node_fs
- tailwindcss@^4.3.5
- @types/react-dom@^19.3.0
- 01-plank-extract.md
- 02-room-hol.md
- 03-renderer.md
- 04-examples.md
- 05-all-floors.md
- 06-page.md
- 07-my-room.md
- 08-more-rooms-report.md

## God Nodes (most connected - your core abstractions)
1. `SeriesView()` - 30 edges
2. `next` - 30 edges
3. `Visualizer()` - 29 edges
4. `main()` - 29 edges
5. `Series` - 26 edges
6. `Header()` - 25 edges
7. `CatalogView()` - 24 edges
8. `buildSeries()` - 24 edges
9. `CategoryTree` - 23 edges
10. `ArrowIcon()` - 21 edges

## Surprising Connections (you probably didn't know these)
- `Изпълнение на Фаза 3 — уточнения и отклонения (2026-12-03)` --references--> `assignHomeCategory()`  [INFERRED]
  DECISIONS.md → lib/catalog/group.ts
- `Подовете: от мостра към атлас (`npm run visualizer:floors`)` --references--> `FloorPlanks`  [INFERRED]
  docs/VISUALIZER.md → lib/visualizer/types.ts
- `Моделът „Серия → Варианти“ (`lib/catalog/types.ts`)` --references--> `Fact`  [INFERRED]
  docs/DATA.md → lib/catalog/types.ts
- `Капани` --references--> `CatalogSource`  [INFERRED]
  .scratch/phase-0/handoff.md → lib/catalog/types.ts
- `Цел` --references--> `CatalogSource`  [INFERRED]
  .scratch/phase-2/spec.md → lib/catalog/types.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Catalog sources implementing the CatalogSource contract** — integrations_catalogsource_contract, integrations_json_source, integrations_gensoft_source, integrations_composite_source, integrations_getcatalog_registry [EXTRACTED 1.00]
- **Visualizer product readiness pipeline** — integrations_product_visualizer_fields, integrations_isvisualizerready, integrations_onlyvisualizer_query, integrations_room_visualizer, integrations_demo_records [EXTRACTED 1.00]
- **Wayfinding ticket flow (map, blocking, frontier, claim/resolve)** — docs_agents_issue_tracker_map, docs_agents_issue_tracker_blocking, docs_agents_issue_tracker_frontier, docs_agents_issue_tracker_claim_resolve, docs_agents_issue_tracker_issue_file [EXTRACTED 1.00]

## Communities (104 total, 53 thin omitted)

### Community 0 - "M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)"
Cohesion: 0.07
Nodes (36): Action priority: showroom visit, phone, inquiry form (content/site.ts actions), Bulgarian UI, normal case, tabular digits, Not done now: admin panel, Gensoft integration, visualizer, AI agent, graphify knowledge graph usage rules, M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3), Section themes (data-theme dark/light/wine, data-section, SectionTheme component), Architecture Decision Records (docs/adr/), Domain Docs consumption guide (+28 more)

### Community 1 - "review.ts"
Cohesion: 0.18
Nodes (14): applyAnswers(), cell(), CharKey, HEAD, heatingLabels, label(), parseAnswersCsv(), parseLabel() (+6 more)

### Community 2 - "scrape.ts"
Cohesion: 0.05
Nodes (37): Availability, Price, args, ATTR_KEYS, BLOCK_TAGS, CACHE_DIR, CachedResponse, categories (+29 more)

### Community 3 - "main"
Cohesion: 0.15
Nodes (13): diversify(), htmlToText(), main(), catHref(), mapLink(), resolveOld(), pathVariants(), pickSamples() (+5 more)

### Community 4 - "devDependencies"
Cohesion: 0.17
Nodes (12): devDependencies, domhandler@^6.0.1, postcss@^8.5.34, tsx@^4.23.15, @types/node@^26.6.11, @types/react@^19.3.3, vitest@^5.1.2, domhandler (+4 more)

### Community 5 - "tones.ts"
Cohesion: 0.24
Nodes (11): RICH_SECTIONS, bandOf(), lin(), rgbToLab(), toneFromRgb(), cellRange(), DELAY_MS, main() (+3 more)

### Community 6 - "page.tsx"
Cohesion: 0.05
Nodes (78): metadata, onest, RootLayout(), viewport, HomePage(), metadata, ProductsPage(), FooterColumn() (+70 more)

### Community 8 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 9 - "routes.ts"
Cohesion: 0.29
Nodes (9): sitemap(), getSection(), SectionConfig, SectionId, sections, categoryHref(), CategoryTree, seriesHref() (+1 more)

### Community 10 - "scripts"
Cohesion: 0.11
Nodes (18): scripts, ai, browsers, build, catalog, dev, images, inquiries:setup (+10 more)

### Community 11 - "Фаза 0 — основа"
Cohesion: 0.33
Nodes (5): Готово, когато, Извън обхвата, Обхват, Фаза 0 — основа, Цел

### Community 12 - "fetchPage"
Cohesion: 0.33
Nodes (5): cacheFile(), fetchPage(), loadRobots(), robotsAllowed(), sleep()

### Community 13 - "inquiry.ts"
Cohesion: 0.08
Nodes (34): POST(), metadata, MyRoomPage(), InquiryForm(), MyRoomCount(), FormProduct, InquiryFields(), submit() (+26 more)

### Community 14 - "Решения"
Cohesion: 0.20
Nodes (9): 2026-12-03 — grill-me, Фаза 0 (общи решения), 2026-12-03 — grill-me, Фаза 2 (данните), 2026-12-03 — grill-me, Фаза 3 (намиране), 2026-12-03 — grill-me, Фаза 4 (визуализатор), 2026-12-03 — технически решения (Фаза 0, без въпрос към собственика), 2026-12-03 — Фаза 4: решения при изпълнението (без въпрос към собственика), Изпълнение на Фаза 2 — уточнения и отклонения (2026-12-03), Изпълнение на Фаза 3 — уточнения и отклонения (2026-12-03) (+1 more)

### Community 16 - "Дизайн решения"
Cohesion: 0.33
Nodes (5): 2026-12-03 — Фаза 0: основа, 2026-12-03 — Фаза 1: дизайн система и начална страница, 2026-12-03 — Фаза 3: каталог, страница на серия, помощник, 2026-12-03 — Фаза 4: визуализатор (подове), „Моята стая“, запитвания, Дизайн решения

### Community 26 - "pomoshtnik/page.tsx"
Cohesion: 0.17
Nodes (10): HelperPage(), metadata, Props, helperText, cardVariant(), PAGE_SIZE, queryHref(), s() (+2 more)

### Community 27 - "text"
Cohesion: 0.21
Nodes (13): cleanHtml(), fetchHtml(), normKey(), parseAmount(), parseAvailability(), parseDate(), parsePrice(), readLdProduct() (+5 more)

### Community 28 - "floors.ts"
Cohesion: 0.11
Nodes (30): at(), bestStrips(), detectPlanks(), endJoints(), findStrips(), Gray, layoutFrom(), median() (+22 more)

### Community 29 - "Фаза 1 — дизайн система и начална страница"
Cohesion: 0.29
Nodes (6): Готово, когато, Извън обхвата, Обхват, Правила за съдържанието, Фаза 1 — дизайн система и начална страница, Цел

### Community 30 - "query.ts"
Cohesion: 0.13
Nodes (21): brandSlug(), CategoryOf, compare(), FLAG_IDS, FlagId, flagMatch(), hardMatch(), hasPhoto() (+13 more)

### Community 31 - "CatalogSource"
Cohesion: 0.06
Nodes (25): AI обогатяване (Фаза 2) — в Claude Code, НЕ през API, Данните, Известни особености, Моделът „Серия → Варианти“ (`lib/catalog/types.ts`), Откъде идват, Правила за агента (входът: една серия = slug, name, material, known, description, variants), Състояние към 2026-12-03 (Фаза 2, пълно изтегляне), Тон на цвета по снимката (Фаза 2, решение 4) (+17 more)

### Community 32 - "Предаване — Фаза 1 (дизайн система и начална страница)"
Cohesion: 0.33
Nodes (5): Връзки към още несъществуващи страници (идват по-късно), Какво има, Предаване — Фаза 1 (дизайн система и начална страница), Проверено, Следващо

### Community 33 - "pathOf"
Cohesion: 0.53
Nodes (6): collectTileImages(), crawlCategory(), addItems(), parseNav(), walk(), pathOf()

### Community 34 - "group.ts"
Cohesion: 0.06
Nodes (58): ACCESSORY, ACRONYMS, assignHomeCategory(), buildSeries(), cheaper(), cleanCollection(), collectionKey(), confirmGrouping() (+50 more)

### Community 47 - "build-catalog.ts"
Cohesion: 0.10
Nodes (17): CollectionHint, answersFile, applied, bySection, categories, collectionHints, colorNames, facts (+9 more)

### Community 48 - "SeriesView.tsx"
Cohesion: 0.17
Nodes (21): VisualizerPage(), SeriesCard(), seriesMeta(), tagOf(), checks(), containImages(), factRows(), n() (+13 more)

### Community 49 - "types.ts"
Cohesion: 0.17
Nodes (17): AiFact, applyEnrichment(), Key, merge(), SeriesFacts, series(), variant(), TonesFile (+9 more)

### Community 50 - "ai-batches.ts"
Cohesion: 0.25
Nodes (4): SeriesFactsFile, [cmd = "export", sizeArg], DIR, ROOT

### Community 51 - "Visualizer"
Cohesion: 0.15
Nodes (21): canvasOf(), detect(), load(), relight(), Visualizer(), doUndo(), download(), onBrushDown() (+13 more)

### Community 60 - "CatalogView.tsx"
Cohesion: 0.20
Nodes (13): AutoSubmitSelect(), CatalogView(), facet(), HiddenQuery(), ROOM_ORDER, accessoryCategories, catalogText, filtersBySection (+5 more)

### Community 61 - "own-photo.ts"
Cohesion: 0.16
Nodes (12): Pt, autoFloorMask(), below(), close(), inside(), lightMap(), MASK_OFF, MASK_ON (+4 more)

### Community 62 - "package.json"
Cohesion: 0.18
Nodes (10): cheerio@^1.2.0, sharp@^0.35.6, @tailwindcss/postcss@^4.3.5, name, private, type, version, cheerio (+2 more)

### Community 63 - "Фаза 3 — Намиране (спецификация)"
Cohesion: 0.22
Nodes (8): SEO, Адреси, Задачи, Каталог (по `catalog.html`), Не е в тази фаза, Помощник `/pomoshtnik`, Серия (по `product.html`), Фаза 3 — Намиране (спецификация)

### Community 64 - "helper.ts"
Cohesion: 0.17
Nodes (14): characteristicNames, durabilityLabels, materialLabels, moistureLabels, plankKindLabels, roomLabels, toneLabels, yesNo (+6 more)

### Community 65 - "proxy.ts"
Cohesion: 0.29
Nodes (3): config, exact, patterns

### Community 66 - "[series]/page.tsx"
Cohesion: 0.30
Nodes (11): generateMetadata(), load(), one(), Props, SeriesPage(), ALLOWED, cleanDescription(), cleanTags() (+3 more)

### Community 67 - "dependencies"
Cohesion: 0.29
Nodes (7): dependencies, next@^16.5.0, react@^19.3.1, react-dom@^19.3.1, server-only@^0.0.1, react-dom, server-only

### Community 68 - "playwright"
Cohesion: 0.67
Nodes (3): playwright@^1.65.2, playwright, main()

### Community 69 - "[section]/page.tsx"
Cohesion: 0.24
Nodes (11): CategoryPage(), generateMetadata(), load(), Props, dynamicParams, generateMetadata(), Props, SectionPage() (+3 more)

### Community 70 - "rooms.py"
Cohesion: 0.20
Nodes (5): box(), cyl(), furniture_hol(), furniture_kuhnya(), furniture_spalnya()

### Community 80 - "Visualizer.tsx"
Cohesion: 0.29
Nodes (8): metadata, one(), Props, FloorPicker(), VizFloor, Own, Tool, visualizerText

### Community 81 - "tones-ai.ts"
Cohesion: 0.19
Nodes (12): AiTone, BATCHES, [cmd, arg], earlierMeasure(), exportBatches(), merge(), OUT, readJson() (+4 more)

### Community 82 - "catalog/visualizer.ts"
Cohesion: 0.21
Nodes (10): Variant, FLOORS, floorsFile(), ROOM_NAMES, ROOT, sampleRooms(), VisualizerFloor, visualizerFloors() (+2 more)

### Community 83 - "vitest"
Cohesion: 0.33
Nodes (7): apply(), homography(), invert(), mul(), scale(), solve(), vitest

### Community 84 - "FloorRenderer"
Cohesion: 0.27
Nodes (6): Mat3, compile(), FloorRenderer, Scene, texture(), FloorPlanks

### Community 85 - "redirects.ts"
Cohesion: 0.18
Nodes (9): byVariantSlug, missing, productBySlug, redirects, ROOT, sectionHrefs, { series }, stats (+1 more)

### Community 86 - "Визуализаторът (Фаза 4 — подове)"
Cohesion: 0.20
Nodes (9): Визуализаторът (Фаза 4 — подове), Накратко, Подовете: от мостра към атлас (`npm run visualizer:floors`), Проверка, Резултатът и „Моята стая“, Рисуването (`lib/visualizer/renderer.ts`), Своя снимка (`lib/visualizer/own-photo.ts`, `components/visualizer/Visualizer.tsx`), Следва (+1 more)

### Community 88 - "slice-images.ts"
Cohesion: 0.25
Nodes (7): findSwatch(), Job, jobs, main(), OUT, ROOT, SRC

### Community 89 - "Series"
Cohesion: 0.29
Nodes (5): HelperItem, CatalogFile, CatalogResult, Series, SeriesFilter

### Community 90 - "Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9)"
Cohesion: 0.33
Nodes (5): 1. Supabase, 2. Brevo (имейлите), 3. Записване на ключовете, Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9), При пускането на живо (Фаза 6 и след нея)

### Community 92 - "Фаза 4 — визуализатор (само подове)"
Cohesion: 0.40
Nodes (4): Извън обхвата, Как работи (накратко), Стъпки, Фаза 4 — визуализатор (само подове)

## Knowledge Gaps
- **9 isolated node(s):** `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)`, `In-browser floor segmentation (ONNX Runtime, public/visualizer/models)`, `Demo records (data/products.demo.json, categories.demo.json, isDemo)` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 440 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **53 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `page.tsx` to `proxy.ts`, `[series]/page.tsx`, `dependencies`, `[section]/page.tsx`, `routes.ts`, `inquiry.ts`, `Visualizer.tsx`, `SeriesView.tsx`, `pomoshtnik/page.tsx`, `CatalogView.tsx`, `package.json`?**
  _High betweenness centrality (0.084) - this node is a cross-community bridge._
- **What connects `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Why does `scripts` connect `scripts` to `package.json`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._
- **Should `scrape.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05121951219512195 - nodes in this community are weakly interconnected._
- **Why does `Series` connect `Series` to `helper.ts`, `review.ts`, `group.ts`, `tones.ts`, `page.tsx`, `routes.ts`, `floors.ts`, `SeriesView.tsx`, `types.ts`, `catalog/visualizer.ts`, `ai-batches.ts`, `redirects.ts`, `pomoshtnik/page.tsx`, `helper.test.ts`, `CatalogView.tsx`, `query.ts`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Should `page.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.050353925353925355 - nodes in this community are weakly interconnected._