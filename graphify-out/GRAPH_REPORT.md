# Graph Report - m2-website-new  (2026-12-03)

## Corpus Check
- 85 files · ~70,209 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 3)

## Summary
- 418 nodes · 717 edges · 47 communities (23 shown, 24 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.83)
- Token cost: 90,627 input · 0 output

## Graph Freshness
- Built from commit: `ccb2dfb6`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)
- Header.tsx
- scrape.ts
- main
- package.json
- slice-images.ts
- page.tsx
- Ticket Blocking and Frontier
- compilerOptions
- sections.ts
- scripts
- Фаза 0 — основа
- fetchPage
- Данните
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
- pickSamples
- Предаване — край на сесията, Фаза 0 (2026-12-03)
- Предаване — Фаза 1 (дизайн система и начална страница)
- pathOf
- slug.ts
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

## God Nodes (most connected - your core abstractions)
1. `main()` - 28 edges
2. `compilerOptions` - 16 edges
3. `ArrowIcon()` - 15 edges
4. `next` - 15 edges
5. `text()` - 14 edges
6. `base()` - 13 edges
7. `Header()` - 12 edges
8. `scrapeItem()` - 12 edges
9. `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` - 12 edges
10. `HomePage()` - 11 edges

## Surprising Connections (you probably didn't know these)
- `Rule: every design decision recorded in DESIGN.md` --semantically_similar_to--> `Architecture Decision Records (docs/adr/)`  [INFERRED] [semantically similar]
  CLAUDE.md → docs/agents/domain.md
- `main()` --indirect_call--> `base()`  [INFERRED]
  scripts/screenshots.ts → components/icons.tsx
- `HomePage()` --calls--> `Footer()`  [EXTRACTED]
  app/page.tsx → components/Footer.tsx
- `HomePage()` --calls--> `Finder()`  [EXTRACTED]
  app/page.tsx → components/home/Finder.tsx
- `main()` --calls--> `slugify()`  [EXTRACTED]
  scripts/scrape.ts → lib/slug.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Catalog sources implementing the CatalogSource contract** — integrations_catalogsource_contract, integrations_json_source, integrations_gensoft_source, integrations_composite_source, integrations_getcatalog_registry [EXTRACTED 1.00]
- **Visualizer product readiness pipeline** — integrations_product_visualizer_fields, integrations_isvisualizerready, integrations_onlyvisualizer_query, integrations_room_visualizer, integrations_demo_records [EXTRACTED 1.00]
- **Wayfinding ticket flow (map, blocking, frontier, claim/resolve)** — docs_agents_issue_tracker_map, docs_agents_issue_tracker_blocking, docs_agents_issue_tracker_frontier, docs_agents_issue_tracker_claim_resolve, docs_agents_issue_tracker_issue_file [EXTRACTED 1.00]

## Communities (47 total, 24 thin omitted)

### Community 0 - "M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)"
Cohesion: 0.07
Nodes (36): Action priority: showroom visit, phone, inquiry form (content/site.ts actions), Bulgarian UI, normal case, tabular digits, Not done now: admin panel, Gensoft integration, visualizer, AI agent, graphify knowledge graph usage rules, M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3), Section themes (data-theme dark/light/wine, data-section, SectionTheme component), Architecture Decision Records (docs/adr/), Domain Docs consumption guide (+28 more)

### Community 1 - "Header.tsx"
Cohesion: 0.15
Nodes (27): Footer(), FooterColumn(), Header(), MobileMenu(), SectionThumb(), base(), CheckIcon(), ChevronIcon() (+19 more)

### Community 2 - "scrape.ts"
Cohesion: 0.05
Nodes (34): args, ATTR_KEYS, BLOCK_TAGS, CACHE_DIR, CachedResponse, categories, DATA_DIR, DROP_TAGS (+26 more)

### Community 3 - "main"
Cohesion: 0.19
Nodes (8): cleanHtml(), main(), mapLink(), resolveOld(), pathVariants(), safeDecode(), scrapePage(), sentenceCase()

### Community 4 - "package.json"
Cohesion: 0.07
Nodes (37): dependencies, next@^16.5.0, react@^19.3.1, react-dom@^19.3.1, devDependencies, cheerio@^1.2.0, domhandler@^6.0.1, playwright@^1.65.2 (+29 more)

### Community 5 - "slice-images.ts"
Cohesion: 0.12
Nodes (9): [phase = "current", ...paths], viewports, findSwatch(), Job, jobs, main(), OUT, ROOT (+1 more)

### Community 6 - "page.tsx"
Cohesion: 0.11
Nodes (27): HomePage(), Brands(), Hero(), NewInShowroom(), RoomsHouse(), SectionHead(), ProTile(), SectionsGrid() (+19 more)

### Community 8 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 9 - "sections.ts"
Cohesion: 0.29
Nodes (7): SectionConfig, SectionId, Availability, Category, Price, Product, ParsedItem

### Community 10 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, browsers, build, dev, images, scrape, screenshots, start (+3 more)

### Community 11 - "Фаза 0 — основа"
Cohesion: 0.33
Nodes (5): Готово, когато, Извън обхвата, Обхват, Фаза 0 — основа, Цел

### Community 12 - "fetchPage"
Cohesion: 0.29
Nodes (7): cacheFile(), fetchHtml(), fetchPage(), loadRobots(), robotsAllowed(), sleep(), warn()

### Community 13 - "Данните"
Cohesion: 0.40
Nodes (4): Данните, Известни особености, Откъде идват, Състояние към 2026-12-03 (пренесено от D:\M2 без промяна)

### Community 14 - "Решения"
Cohesion: 0.50
Nodes (3): 2026-12-03 — grill-me, Фаза 0 (общи решения), 2026-12-03 — технически решения (Фаза 0, без въпрос към собственика), Решения

### Community 16 - "Дизайн решения"
Cohesion: 0.50
Nodes (3): 2026-12-03 — Фаза 0: основа, 2026-12-03 — Фаза 1: дизайн система и начална страница, Дизайн решения

### Community 26 - "Finder.tsx"
Cohesion: 0.21
Nodes (15): Finder(), Question(), finderDefaults, finderQuestions, NeedId, ToneId, roomsBlock, defaultRoom (+7 more)

### Community 27 - "text"
Cohesion: 0.29
Nodes (9): normKey(), parseAmount(), parseAvailability(), parseDate(), parsePrice(), readLdProduct(), scrapeBlog(), scrapeItem() (+1 more)

### Community 28 - "layout.tsx"
Cohesion: 0.32
Nodes (5): metadata, onest, RootLayout(), viewport, Reveal()

### Community 29 - "Фаза 1 — дизайн система и начална страница"
Cohesion: 0.29
Nodes (6): Готово, когато, Извън обхвата, Обхват, Правила за съдържанието, Фаза 1 — дизайн система и начална страница, Цел

### Community 30 - "pickSamples"
Cohesion: 0.29
Nodes (7): diversify(), htmlToText(), catHref(), pickSamples(), sampleScore(), sectionOf(), sectionOfItem()

### Community 31 - "Предаване — край на сесията, Фаза 0 (2026-12-03)"
Cohesion: 0.33
Nodes (5): Какво има, Капани, Предаване — край на сесията, Фаза 0 (2026-12-03), Следващо (Фаза 1, след одобрение), Състояние

### Community 32 - "Предаване — Фаза 1 (дизайн система и начална страница)"
Cohesion: 0.33
Nodes (5): Връзки към още несъществуващи страници (идват по-късно), Какво има, Предаване — Фаза 1 (дизайн система и начална страница), Проверено, Следващо

### Community 33 - "pathOf"
Cohesion: 0.53
Nodes (6): collectTileImages(), crawlCategory(), addItems(), parseNav(), walk(), pathOf()

## Knowledge Gaps
- **9 isolated node(s):** `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)`, `In-browser floor segmentation (ONNX Runtime, public/visualizer/models)`, `Demo records (data/products.demo.json, categories.demo.json, isDemo)` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 183 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **24 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `page.tsx` to `Header.tsx`, `Finder.tsx`, `layout.tsx`, `package.json`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **What connects `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Why does `sections` connect `Header.tsx` to `sections.ts`, `scrape.ts`, `page.tsx`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `scrape.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05263157894736842 - nodes in this community are weakly interconnected._
- **Why does `scripts` connect `scripts` to `package.json`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07254623044096728 - nodes in this community are weakly interconnected._