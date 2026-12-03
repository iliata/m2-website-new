# Graph Report - m2-website-new  (2026-12-03)

## Corpus Check
- 188 files · ~3,487,185 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 3, .csv 1)

## Summary
- 826 nodes · 1751 edges · 80 communities (38 shown, 42 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 35 edges (avg confidence: 0.87)
- Token cost: 90,627 input · 0 output

## Graph Freshness
- Built from commit: `fd8ab8c5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)
- review.ts
- scrape.ts
- main
- devDependencies
- tones-ai.ts
- page.tsx
- Ticket Blocking and Frontier
- compilerOptions
- CatalogView
- scripts
- Фаза 0 — основа
- fetchPage
- review.test.ts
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
- Finder.tsx
- text
- layout.tsx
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
- routes.ts
- characteristics
- ai-enrichment
- tone-from-photo
- docs-graph-report
- 01-full-scrape.md
- 02-types-source.md
- 07-visualizer-slots.md
- 08-review-list.md
- CatalogView.tsx
- CategoryTree
- package.json
- Фаза 3 — Намиране (спецификация)
- Series
- proxy.ts
- leadSentence
- dependencies
- playwright
- cheerio
- @tailwindcss/postcss@^4.3.5
- typescript@^7.0.2
- 01-doors-grouping.md
- 02-catalog-query.md
- 03-description-photos.md
- 04-catalog-page.md
- 05-series-page.md
- 06-helper.md
- 07-seo-redirects.md
- 08-verify-report.md

## God Nodes (most connected - your core abstractions)
1. `main()` - 29 edges
2. `SeriesView()` - 28 edges
3. `next` - 25 edges
4. `CatalogView()` - 24 edges
5. `buildSeries()` - 24 edges
6. `Series` - 23 edges
7. `CategoryTree` - 21 edges
8. `Header()` - 20 edges
9. `ArrowIcon()` - 19 edges
10. `scripts` - 16 edges

## Surprising Connections (you probably didn't know these)
- `Изпълнение на Фаза 3 — уточнения и отклонения (2026-12-03)` --references--> `assignHomeCategory()`  [INFERRED]
  DECISIONS.md → lib/catalog/group.ts
- `Моделът „Серия → Варианти“ (`lib/catalog/types.ts`)` --references--> `Fact`  [INFERRED]
  docs/DATA.md → lib/catalog/types.ts
- `Капани` --references--> `CatalogSource`  [INFERRED]
  .scratch/phase-0/handoff.md → lib/catalog/types.ts
- `Цел` --references--> `CatalogSource`  [INFERRED]
  .scratch/phase-2/spec.md → lib/catalog/types.ts
- `Comments` --references--> `hintFitsName()`  [INFERRED]
  .scratch/phase-2/issues/04-series-grouping.md → lib/catalog/group.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Catalog sources implementing the CatalogSource contract** — integrations_catalogsource_contract, integrations_json_source, integrations_gensoft_source, integrations_composite_source, integrations_getcatalog_registry [EXTRACTED 1.00]
- **Visualizer product readiness pipeline** — integrations_product_visualizer_fields, integrations_isvisualizerready, integrations_onlyvisualizer_query, integrations_room_visualizer, integrations_demo_records [EXTRACTED 1.00]
- **Wayfinding ticket flow (map, blocking, frontier, claim/resolve)** — docs_agents_issue_tracker_map, docs_agents_issue_tracker_blocking, docs_agents_issue_tracker_frontier, docs_agents_issue_tracker_claim_resolve, docs_agents_issue_tracker_issue_file [EXTRACTED 1.00]

## Communities (80 total, 42 thin omitted)

### Community 0 - "M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)"
Cohesion: 0.07
Nodes (36): Action priority: showroom visit, phone, inquiry form (content/site.ts actions), Bulgarian UI, normal case, tabular digits, Not done now: admin panel, Gensoft integration, visualizer, AI agent, graphify knowledge graph usage rules, M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3), Section themes (data-theme dark/light/wine, data-section, SectionTheme component), Architecture Decision Records (docs/adr/), Domain Docs consumption guide (+28 more)

### Community 1 - "review.ts"
Cohesion: 0.17
Nodes (16): characteristicNames, durabilityLabels, materialLabels, moistureLabels, plankKindLabels, roomLabels, toneLabels, yesNo (+8 more)

### Community 2 - "scrape.ts"
Cohesion: 0.05
Nodes (37): Availability, Price, args, ATTR_KEYS, BLOCK_TAGS, CACHE_DIR, CachedResponse, categories (+29 more)

### Community 3 - "main"
Cohesion: 0.15
Nodes (13): diversify(), htmlToText(), main(), catHref(), mapLink(), resolveOld(), pathVariants(), pickSamples() (+5 more)

### Community 4 - "devDependencies"
Cohesion: 0.17
Nodes (12): devDependencies, domhandler@^6.0.1, postcss@^8.5.34, sharp@^0.35.6, tsx@^4.23.15, @types/react@^19.3.3, vitest@^5.1.2, domhandler (+4 more)

### Community 5 - "tones-ai.ts"
Cohesion: 0.06
Nodes (32): RICH_SECTIONS, bandOf(), lin(), rgbToLab(), toneFromRgb(), [phase = "current", ...paths], viewports, findSwatch() (+24 more)

### Community 6 - "page.tsx"
Cohesion: 0.07
Nodes (56): HomePage(), metadata, ProductsPage(), Footer(), FooterColumn(), Header(), MobileMenu(), SectionThumb() (+48 more)

### Community 8 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 9 - "CatalogView"
Cohesion: 0.14
Nodes (16): CategoryPage(), generateMetadata(), load(), Props, dynamicParams, generateMetadata(), Props, SectionPage() (+8 more)

### Community 10 - "scripts"
Cohesion: 0.12
Nodes (16): scripts, ai, browsers, build, catalog, dev, images, redirects (+8 more)

### Community 11 - "Фаза 0 — основа"
Cohesion: 0.33
Nodes (5): Готово, когато, Извън обхвата, Обхват, Фаза 0 — основа, Цел

### Community 12 - "fetchPage"
Cohesion: 0.33
Nodes (5): cacheFile(), fetchPage(), loadRobots(), robotsAllowed(), sleep()

### Community 13 - "review.test.ts"
Cohesion: 0.29
Nodes (6): applyAnswers(), parseAnswersCsv(), parseLabel(), splitLine(), s(), v()

### Community 14 - "Решения"
Cohesion: 0.25
Nodes (7): 2026-12-03 — grill-me, Фаза 0 (общи решения), 2026-12-03 — grill-me, Фаза 2 (данните), 2026-12-03 — grill-me, Фаза 3 (намиране), 2026-12-03 — технически решения (Фаза 0, без въпрос към собственика), Изпълнение на Фаза 2 — уточнения и отклонения (2026-12-03), Изпълнение на Фаза 3 — уточнения и отклонения (2026-12-03), Решения

### Community 16 - "Дизайн решения"
Cohesion: 0.40
Nodes (4): 2026-12-03 — Фаза 0: основа, 2026-12-03 — Фаза 1: дизайн система и начална страница, 2026-12-03 — Фаза 3: каталог, страница на серия, помощник, Дизайн решения

### Community 26 - "Finder.tsx"
Cohesion: 0.18
Nodes (18): Finder(), Question(), finderDefaults, finderQuestions, NeedId, ToneId, defaultRoom, Room (+10 more)

### Community 27 - "text"
Cohesion: 0.21
Nodes (13): cleanHtml(), fetchHtml(), normKey(), parseAmount(), parseAvailability(), parseDate(), parsePrice(), readLdProduct() (+5 more)

### Community 28 - "layout.tsx"
Cohesion: 0.27
Nodes (7): metadata, onest, RootLayout(), viewport, Reveal(), JsonLd(), localBusinessLd()

### Community 29 - "Фаза 1 — дизайн система и начална страница"
Cohesion: 0.29
Nodes (6): Готово, когато, Извън обхвата, Обхват, Правила за съдържанието, Фаза 1 — дизайн система и начална страница, Цел

### Community 30 - "query.ts"
Cohesion: 0.10
Nodes (27): checksFor(), helperResults(), rank(), brandSlug(), CatalogQuery, CategoryOf, collectionSlug(), compare() (+19 more)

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
Nodes (60): SectionId, ACCESSORY, ACRONYMS, assignHomeCategory(), buildSeries(), cheaper(), cleanCollection(), collectionKey() (+52 more)

### Community 47 - "build-catalog.ts"
Cohesion: 0.10
Nodes (18): TonesFile, CollectionHint, answersFile, applied, bySection, categories, collectionHints, colorNames (+10 more)

### Community 48 - "SeriesView.tsx"
Cohesion: 0.16
Nodes (22): InquiryForm(), SeriesCard(), seriesMeta(), tagOf(), checks(), containImages(), factRows(), n() (+14 more)

### Community 49 - "types.ts"
Cohesion: 0.20
Nodes (15): AiFact, applyEnrichment(), Key, merge(), SeriesFacts, series(), variant(), Characteristics (+7 more)

### Community 50 - "ai-batches.ts"
Cohesion: 0.25
Nodes (4): SeriesFactsFile, [cmd = "export", sizeArg], DIR, ROOT

### Community 51 - "routes.ts"
Cohesion: 0.15
Nodes (14): getSection(), SectionConfig, sections, categoryChain(), categoryHref(), byVariantSlug, missing, productBySlug (+6 more)

### Community 60 - "CatalogView.tsx"
Cohesion: 0.16
Nodes (15): metadata, Props, AutoSubmitSelect(), ROOM_ORDER, accessoryCategories, catalogText, filtersBySection, flagLabels (+7 more)

### Community 61 - "CategoryTree"
Cohesion: 0.30
Nodes (10): HelperPage(), generateMetadata(), load(), one(), Props, SeriesPage(), sitemap(), CategoryTree (+2 more)

### Community 62 - "package.json"
Cohesion: 0.18
Nodes (10): tailwindcss@^4.3.5, @types/node@^26.6.11, @types/react-dom@^19.3.0, name, private, type, version, tailwindcss (+2 more)

### Community 63 - "Фаза 3 — Намиране (спецификация)"
Cohesion: 0.22
Nodes (8): SEO, Адреси, Задачи, Каталог (по `catalog.html`), Не е в тази фаза, Помощник `/pomoshtnik`, Серия (по `product.html`), Фаза 3 — Намиране (спецификация)

### Community 64 - "Series"
Cohesion: 0.25
Nodes (4): HelperItem, CatalogFile, CatalogResult, Series

### Community 65 - "proxy.ts"
Cohesion: 0.29
Nodes (3): config, exact, patterns

### Community 66 - "leadSentence"
Cohesion: 0.62
Nodes (5): ALLOWED, cleanDescription(), cleanTags(), leadSentence(), textOf()

### Community 67 - "dependencies"
Cohesion: 0.29
Nodes (7): dependencies, next@^16.5.0, react@^19.3.1, react-dom@^19.3.1, server-only@^0.0.1, react-dom, server-only

### Community 68 - "playwright"
Cohesion: 0.67
Nodes (3): playwright@^1.65.2, playwright, main()

## Knowledge Gaps
- **9 isolated node(s):** `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)`, `In-browser floor segmentation (ONNX Runtime, public/visualizer/models)`, `Demo records (data/products.demo.json, categories.demo.json, isDemo)` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 347 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **42 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `page.tsx` to `proxy.ts`, `dependencies`, `CatalogView`, `CatalogView.tsx`, `SeriesView.tsx`, `routes.ts`, `Finder.tsx`, `layout.tsx`, `CategoryTree`, `package.json`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **What connects `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Why does `CatalogSource` connect `CatalogSource` to `CatalogView`, `types.ts`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Should `scrape.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05121951219512195 - nodes in this community are weakly interconnected._
- **Why does `main()` connect `main` to `pathOf`, `scrape.ts`, `group.ts`, `fetchPage`, `text`, `CatalogSource`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `tones-ai.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05920444033302498 - nodes in this community are weakly interconnected._