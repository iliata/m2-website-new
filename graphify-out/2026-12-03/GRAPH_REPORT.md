# Graph Report - m2-website-new  (2026-12-03)

## Corpus Check
- 47 files · ~62,226 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 3)

## Summary
- 290 nodes · 412 edges · 26 communities (14 shown, 12 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 8 edges (avg confidence: 0.82)
- Token cost: 90,627 input · 0 output

## Community Hubs (Navigation)
- M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)
- Domain Docs and ADRs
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

## God Nodes (most connected - your core abstractions)
1. `main()` - 28 edges
2. `compilerOptions` - 16 edges
3. `text()` - 14 edges
4. `scrapeItem()` - 12 edges
5. `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` - 12 edges
6. `scripts` - 11 edges
7. `pathOf()` - 9 edges
8. `fetchPage()` - 8 edges
9. `fetchHtml()` - 8 edges
10. `crawlCategory()` - 8 edges

## Surprising Connections (you probably didn't know these)
- `Rule: every design decision recorded in DESIGN.md` --semantically_similar_to--> `Architecture Decision Records (docs/adr/)`  [INFERRED] [semantically similar]
  CLAUDE.md → docs/agents/domain.md
- `main()` --calls--> `slugify()`  [EXTRACTED]
  scripts/scrape.ts → lib/slug.ts
- `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` --references--> `Domain Docs consumption guide`  [EXTRACTED]
  CLAUDE.md → docs/agents/domain.md
- `Rule: phased work with Playwright screenshots and approval gate` --conceptually_related_to--> `Claim / Resolve ticket lifecycle`  [INFERRED]
  CLAUDE.md → docs/agents/issue-tracker.md
- `Phase0Page()` --calls--> `Logo()`  [EXTRACTED]
  app/page.tsx → components/Logo.tsx

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Catalog sources implementing the CatalogSource contract** — integrations_catalogsource_contract, integrations_json_source, integrations_gensoft_source, integrations_composite_source, integrations_getcatalog_registry [EXTRACTED 1.00]
- **Visualizer product readiness pipeline** — integrations_product_visualizer_fields, integrations_isvisualizerready, integrations_onlyvisualizer_query, integrations_room_visualizer, integrations_demo_records [EXTRACTED 1.00]
- **Wayfinding ticket flow (map, blocking, frontier, claim/resolve)** — docs_agents_issue_tracker_map, docs_agents_issue_tracker_blocking, docs_agents_issue_tracker_frontier, docs_agents_issue_tracker_claim_resolve, docs_agents_issue_tracker_issue_file [EXTRACTED 1.00]

## Communities (26 total, 12 thin omitted)

### Community 0 - "M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)"
Cohesion: 0.08
Nodes (31): Action priority: showroom visit, phone, inquiry form (content/site.ts actions), Bulgarian UI, normal case, tabular digits, Not done now: admin panel, Gensoft integration, visualizer, AI agent, graphify knowledge graph usage rules, M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3), Section themes (data-theme dark/light/wine, data-section, SectionTheme component), Claim / Resolve ticket lifecycle, Feature spec (.scratch/<feature-slug>/spec.md) (+23 more)

### Community 1 - "Domain Docs and ADRs"
Cohesion: 0.38
Nodes (5): Architecture Decision Records (docs/adr/), Domain Docs consumption guide, /domain-modeling skill (lazy creation of glossary and ADRs), GLOSSARY.md, GLOSSARY-MAP.md (multi-context repos)

### Community 2 - "scrape.ts"
Cohesion: 0.05
Nodes (34): args, ATTR_KEYS, BLOCK_TAGS, CACHE_DIR, CachedResponse, categories, DATA_DIR, DROP_TAGS (+26 more)

### Community 3 - "main"
Cohesion: 0.10
Nodes (32): cleanHtml(), collectTileImages(), crawlCategory(), addItems(), diversify(), fetchHtml(), htmlToText(), main() (+24 more)

### Community 4 - "package.json"
Cohesion: 0.08
Nodes (36): dependencies, next@^16.5.0, react@^19.3.1, react-dom@^19.3.1, devDependencies, cheerio@^1.2.0, domhandler@^6.0.1, playwright@^1.65.2 (+28 more)

### Community 5 - "slice-images.ts"
Cohesion: 0.09
Nodes (13): slugify(), TRANSLIT, vitest@^5.1.2, vitest, [phase = "current", ...paths], viewports, findSwatch(), Job (+5 more)

### Community 6 - "page.tsx"
Cohesion: 0.13
Nodes (11): metadata, onest, Group(), Phase0Page(), Logo(), PlaceholderImage, placeholderImages, actions (+3 more)

### Community 8 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 9 - "sections.ts"
Cohesion: 0.25
Nodes (8): SectionConfig, SectionId, sections, Availability, Category, Price, Product, ParsedItem

### Community 10 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, browsers, build, dev, images, scrape, screenshots, start (+3 more)

### Community 11 - "Фаза 0 — основа"
Cohesion: 0.33
Nodes (5): Готово, когато, Извън обхвата, Обхват, Фаза 0 — основа, Цел

### Community 12 - "fetchPage"
Cohesion: 0.33
Nodes (5): cacheFile(), fetchPage(), loadRobots(), robotsAllowed(), sleep()

### Community 13 - "Данните"
Cohesion: 0.40
Nodes (4): Данните, Известни особености, Откъде идват, Състояние към 2026-12-03 (пренесено от D:\M2 без промяна)

### Community 14 - "Решения"
Cohesion: 0.50
Nodes (3): 2026-12-03 — grill-me, Фаза 0 (общи решения), 2026-12-03 — технически решения (Фаза 0, без въпрос към собственика), Решения

## Knowledge Gaps
- **9 isolated node(s):** `Demo records (data/products.demo.json, categories.demo.json, isDemo)`, `Feature spec (.scratch/<feature-slug>/spec.md)`, `.scrape-cache/ (product-index.json, resumable cache)`, `Slug transliteration (streamlined system, -<old id> on collisions)`, `Bulgarian UI, normal case, tabular digits` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 140 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `cheerio` connect `package.json` to `scrape.ts`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **What connects `Demo records (data/products.demo.json, categories.demo.json, isDemo)`, `Feature spec (.scratch/<feature-slug>/spec.md)`, `.scrape-cache/ (product-index.json, resumable cache)` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` be split into smaller, more focused modules?**
  _Cohesion score 0.07965860597439545 - nodes in this community are weakly interconnected._
- **Why does `domhandler` connect `package.json` to `scrape.ts`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Should `scrape.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05263157894736842 - nodes in this community are weakly interconnected._
- **Why does `next` connect `page.tsx` to `package.json`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `main` be split into smaller, more focused modules?**
  _Cohesion score 0.10384068278805121 - nodes in this community are weakly interconnected._