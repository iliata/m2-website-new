# Graph Report - m2-website-new  (2026-12-03)

## Corpus Check
- 153 files · ~3,475,065 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 3, .csv 1)

## Summary
- 621 nodes · 1109 edges · 57 communities (26 shown, 31 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 21 edges (avg confidence: 0.87)
- Token cost: 90,627 input · 0 output

## Graph Freshness
- Built from commit: `c7e6e310`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)
- review.ts
- scrape.ts
- main
- package.json
- tones-ai.ts
- page.tsx
- Ticket Blocking and Frontier
- compilerOptions
- types.ts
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
- enrich.ts
- ai-batches.ts
- characteristics
- ai-enrichment
- tone-from-photo
- docs-graph-report
- 01-full-scrape.md
- 02-types-source.md
- 07-visualizer-slots.md
- 08-review-list.md

## God Nodes (most connected - your core abstractions)
1. `main()` - 29 edges
2. `buildSeries()` - 20 edges
3. `compilerOptions` - 16 edges
4. `ArrowIcon()` - 15 edges
5. `scripts` - 15 edges
6. `next` - 15 edges
7. `text()` - 14 edges
8. `base()` - 13 edges
9. `scrapeItem()` - 12 edges
10. `Header()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `Моделът „Серия → Варианти“ (`lib/catalog/types.ts`)` --references--> `Fact`  [INFERRED]
  docs/DATA.md → lib/catalog/types.ts
- `Капани` --references--> `CatalogSource`  [INFERRED]
  .scratch/phase-0/handoff.md → lib/catalog/types.ts
- `Цел` --references--> `CatalogSource`  [INFERRED]
  .scratch/phase-2/spec.md → lib/catalog/types.ts
- `Comments` --references--> `hintFitsName()`  [INFERRED]
  .scratch/phase-2/issues/04-series-grouping.md → lib/catalog/group.ts
- `Състояние към 2026-12-03 (Фаза 2, пълно изтегляне)` --references--> `isPromo()`  [INFERRED]
  docs/DATA.md → scripts/scrape.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Catalog sources implementing the CatalogSource contract** — integrations_catalogsource_contract, integrations_json_source, integrations_gensoft_source, integrations_composite_source, integrations_getcatalog_registry [EXTRACTED 1.00]
- **Visualizer product readiness pipeline** — integrations_product_visualizer_fields, integrations_isvisualizerready, integrations_onlyvisualizer_query, integrations_room_visualizer, integrations_demo_records [EXTRACTED 1.00]
- **Wayfinding ticket flow (map, blocking, frontier, claim/resolve)** — docs_agents_issue_tracker_map, docs_agents_issue_tracker_blocking, docs_agents_issue_tracker_frontier, docs_agents_issue_tracker_claim_resolve, docs_agents_issue_tracker_issue_file [EXTRACTED 1.00]

## Communities (57 total, 31 thin omitted)

### Community 0 - "M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)"
Cohesion: 0.07
Nodes (36): Action priority: showroom visit, phone, inquiry form (content/site.ts actions), Bulgarian UI, normal case, tabular digits, Not done now: admin panel, Gensoft integration, visualizer, AI agent, graphify knowledge graph usage rules, M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3), Section themes (data-theme dark/light/wine, data-section, SectionTheme component), Architecture Decision Records (docs/adr/), Domain Docs consumption guide (+28 more)

### Community 1 - "review.ts"
Cohesion: 0.14
Nodes (19): characteristicNames, durabilityLabels, materialLabels, moistureLabels, plankKindLabels, roomLabels, toneLabels, yesNo (+11 more)

### Community 2 - "scrape.ts"
Cohesion: 0.05
Nodes (37): Availability, Price, args, ATTR_KEYS, BLOCK_TAGS, CACHE_DIR, CachedResponse, categories (+29 more)

### Community 3 - "main"
Cohesion: 0.15
Nodes (13): diversify(), htmlToText(), main(), catHref(), mapLink(), resolveOld(), pathVariants(), pickSamples() (+5 more)

### Community 4 - "package.json"
Cohesion: 0.07
Nodes (38): dependencies, next@^16.5.0, react@^19.3.1, react-dom@^19.3.1, server-only@^0.0.1, devDependencies, cheerio@^1.2.0, domhandler@^6.0.1 (+30 more)

### Community 5 - "tones-ai.ts"
Cohesion: 0.06
Nodes (33): RICH_SECTIONS, bandOf(), lin(), rgbToLab(), toneFromRgb(), Tone, [phase = "current", ...paths], viewports (+25 more)

### Community 6 - "page.tsx"
Cohesion: 0.07
Nodes (56): HomePage(), Footer(), FooterColumn(), Header(), MobileMenu(), SectionThumb(), Brands(), Hero() (+48 more)

### Community 8 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 9 - "types.ts"
Cohesion: 0.22
Nodes (12): SectionId, Draft, CatalogFile, jsonCatalog, Category, Fact, FactSource, Material (+4 more)

### Community 10 - "scripts"
Cohesion: 0.13
Nodes (15): scripts, ai, browsers, build, catalog, dev, images, scrape (+7 more)

### Community 11 - "Фаза 0 — основа"
Cohesion: 0.33
Nodes (5): Готово, когато, Извън обхвата, Обхват, Фаза 0 — основа, Цел

### Community 12 - "fetchPage"
Cohesion: 0.33
Nodes (5): cacheFile(), fetchPage(), loadRobots(), robotsAllowed(), sleep()

### Community 13 - "review.test.ts"
Cohesion: 0.22
Nodes (8): applyAnswers(), cell(), parseAnswersCsv(), parseLabel(), splitLine(), s(), v(), toCsv()

### Community 14 - "Решения"
Cohesion: 0.33
Nodes (5): 2026-12-03 — grill-me, Фаза 0 (общи решения), 2026-12-03 — grill-me, Фаза 2 (данните), 2026-12-03 — технически решения (Фаза 0, без въпрос към собственика), Изпълнение на Фаза 2 — уточнения и отклонения (2026-12-03), Решения

### Community 16 - "Дизайн решения"
Cohesion: 0.50
Nodes (3): 2026-12-03 — Фаза 0: основа, 2026-12-03 — Фаза 1: дизайн система и начална страница, Дизайн решения

### Community 26 - "Finder.tsx"
Cohesion: 0.23
Nodes (14): Finder(), Question(), finderDefaults, finderQuestions, NeedId, ToneId, defaultRoom, Room (+6 more)

### Community 27 - "text"
Cohesion: 0.21
Nodes (13): cleanHtml(), fetchHtml(), normKey(), parseAmount(), parseAvailability(), parseDate(), parsePrice(), readLdProduct() (+5 more)

### Community 28 - "layout.tsx"
Cohesion: 0.32
Nodes (5): metadata, onest, RootLayout(), viewport, Reveal()

### Community 29 - "Фаза 1 — дизайн система и начална страница"
Cohesion: 0.29
Nodes (6): Готово, когато, Извън обхвата, Обхват, Правила за съдържанието, Фаза 1 — дизайн система и начална страница, Цел

### Community 31 - "CatalogSource"
Cohesion: 0.07
Nodes (21): AI обогатяване (Фаза 2) — в Claude Code, НЕ през API, Данните, Известни особености, Моделът „Серия → Варианти“ (`lib/catalog/types.ts`), Откъде идват, Правила за агента (входът: една серия = slug, name, material, known, description, variants), Състояние към 2026-12-03 (Фаза 2, пълно изтегляне), Тон на цвета по снимката (Фаза 2, решение 4) (+13 more)

### Community 32 - "Предаване — Фаза 1 (дизайн система и начална страница)"
Cohesion: 0.33
Nodes (5): Връзки към още несъществуващи страници (идват по-късно), Какво има, Предаване — Фаза 1 (дизайн система и начална страница), Проверено, Следващо

### Community 33 - "pathOf"
Cohesion: 0.53
Nodes (6): collectTileImages(), crawlCategory(), addItems(), parseNav(), walk(), pathOf()

### Community 34 - "group.ts"
Cohesion: 0.07
Nodes (46): ACCESSORY, buildSeries(), cheaper(), cleanCollection(), collectionKey(), confirmGrouping(), emptySlots(), formatLabel() (+38 more)

### Community 47 - "build-catalog.ts"
Cohesion: 0.11
Nodes (16): CollectionHint, answersFile, applied, bySection, categories, collectionHints, colorNames, facts (+8 more)

### Community 49 - "enrich.ts"
Cohesion: 0.24
Nodes (9): AiFact, applyEnrichment(), Key, merge(), series(), variant(), TonesFile, Characteristics (+1 more)

### Community 50 - "ai-batches.ts"
Cohesion: 0.25
Nodes (4): SeriesFactsFile, [cmd = "export", sizeArg], DIR, ROOT

## Knowledge Gaps
- **9 isolated node(s):** `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)`, `In-browser floor segmentation (ONNX Runtime, public/visualizer/models)`, `Demo records (data/products.demo.json, categories.demo.json, isDemo)` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 272 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **31 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `page.tsx` to `Finder.tsx`, `layout.tsx`, `package.json`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **What connects `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Why does `CatalogSource` connect `CatalogSource` to `types.ts`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Should `review.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `group.ts` to `package.json`, `tones-ai.ts`, `review.test.ts`, `enrich.ts`, `Finder.tsx`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `scrape.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05121951219512195 - nodes in this community are weakly interconnected._