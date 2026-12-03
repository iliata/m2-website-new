# Graph Report - m2-website-new  (2026-12-03)

## Corpus Check
- Corpus is ~2,865 words - fits in a single context window. You may not need a graph.

## Summary
- 47 nodes · 67 edges · 8 communities (7 shown, 1 thin omitted)
- Extraction: 88% EXTRACTED · 12% INFERRED · 0% AMBIGUOUS · INFERRED: 8 edges (avg confidence: 0.82)
- Token cost: 90,627 input · 0 output

## Community Hubs (Navigation)
- Catalog Source Layer
- Domain Docs and ADRs
- Issue Tracker Workflow
- Old-Site Migration and SEO
- Design System Rules
- Room Visualizer
- Sales Model and Future Integrations
- Ticket Blocking and Frontier

## God Nodes (most connected - your core abstractions)
1. `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` - 12 edges
2. `CatalogSource interface contract (lib/catalog/types.ts)` - 8 edges
3. `json-source (data/categories.json, data/products.json)` - 6 edges
4. `Product/Category model rules (price null, oldPrice, sectionId, slug, sourceUrl, attributes)` - 6 edges
5. `gensoft-source (createGensoftSource, future)` - 5 edges
6. `Old-site scraper scripts/scrape.ts (Phase 1)` - 5 edges
7. `Future integrations (Gensoft, admin panel, AI agent, inquiry backend lib/inquiry/)` - 4 edges
8. `Domain Docs consumption guide` - 4 edges
9. `Architecture Decision Records (docs/adr/)` - 4 edges
10. `Local Markdown issue tracker (.scratch/)` - 4 edges

## Surprising Connections (you probably didn't know these)
- `Rule: every design decision recorded in DESIGN.md` --semantically_similar_to--> `Architecture Decision Records (docs/adr/)`  [INFERRED] [semantically similar]
  CLAUDE.md → docs/agents/domain.md
- `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` --references--> `Domain Docs consumption guide`  [EXTRACTED]
  CLAUDE.md → docs/agents/domain.md
- `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` --references--> `Local Markdown issue tracker (.scratch/)`  [EXTRACTED]
  CLAUDE.md → docs/agents/issue-tracker.md
- `Rule: phased work with Playwright screenshots and approval gate` --conceptually_related_to--> `Claim / Resolve ticket lifecycle`  [INFERRED]
  CLAUDE.md → docs/agents/issue-tracker.md
- `Product/Category model rules (price null, oldPrice, sectionId, slug, sourceUrl, attributes)` --rationale_for--> `Rule: site does not sell online`  [INFERRED]
  INTEGRATIONS.md → CLAUDE.md

## Hyperedges (group relationships)
- **Catalog sources implementing the CatalogSource contract** — integrations_catalogsource_contract, integrations_json_source, integrations_gensoft_source, integrations_composite_source, integrations_getcatalog_registry [EXTRACTED 1.00]
- **Visualizer product readiness pipeline** — integrations_product_visualizer_fields, integrations_isvisualizerready, integrations_onlyvisualizer_query, integrations_room_visualizer, integrations_demo_records [EXTRACTED 1.00]
- **Wayfinding ticket flow (map, blocking, frontier, claim/resolve)** — docs_agents_issue_tracker_map, docs_agents_issue_tracker_blocking, docs_agents_issue_tracker_frontier, docs_agents_issue_tracker_claim_resolve, docs_agents_issue_tracker_issue_file [EXTRACTED 1.00]

## Communities (8 total, 1 thin omitted)

### Community 0 - "Catalog Source Layer"
Cohesion: 0.52
Nodes (6): CatalogSource interface contract (lib/catalog/types.ts), Composite source (createCompositeSource, merge by code), Demo records (data/products.demo.json, categories.demo.json, isDemo), gensoft-source (createGensoftSource, future), getCatalog() registry in lib/catalog/index.ts (selected by CATALOG_SOURCE), json-source (data/categories.json, data/products.json)

### Community 1 - "Domain Docs and ADRs"
Cohesion: 0.38
Nodes (5): Architecture Decision Records (docs/adr/), Domain Docs consumption guide, /domain-modeling skill (lazy creation of glossary and ADRs), GLOSSARY.md, GLOSSARY-MAP.md (multi-context repos)

### Community 2 - "Issue Tracker Workflow"
Cohesion: 0.33
Nodes (6): Claim / Resolve ticket lifecycle, Feature spec (.scratch/<feature-slug>/spec.md), Issue file (issues/<NN>-<slug>.md, Status line, Comments section), Local Markdown issue tracker (.scratch/), Wayfinding map (.scratch/<effort>/map.md, Decisions-so-far), Wayfinding operations (/wayfinder)

### Community 3 - "Old-Site Migration and SEO"
Cohesion: 0.33
Nodes (5): Product/Category model rules (price null, oldPrice, sectionId, slug, sourceUrl, attributes), 301 redirect schema (data/redirects.json -> next.config.ts redirects()), .scrape-cache/ (product-index.json, resumable cache), Old-site scraper scripts/scrape.ts (Phase 1), Slug transliteration (streamlined system, -<old id> on collisions)

### Community 4 - "Design System Rules"
Cohesion: 0.47
Nodes (4): Bulgarian UI, normal case, tabular digits, graphify knowledge graph usage rules, M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3), Section themes (data-theme dark/light/wine, data-section, SectionTheme component)

### Community 5 - "Room Visualizer"
Cohesion: 0.33
Nodes (6): In-browser floor segmentation (ONNX Runtime, public/visualizer/models), isVisualizerReady() (lib/catalog/visualizer.ts), ProductQuery.onlyVisualizer / visualizerSurface, Product.visualizer fields (texture, textureSizeMm, patterns, gloss, surfaceKinds), Room visualizer (/vizualizator, docs/VISUALIZER.md), Server-side floor segmentation (/api/visualizer/segment, Replicate grounded_sam)

### Community 6 - "Sales Model and Future Integrations"
Cohesion: 0.40
Nodes (4): Action priority: showroom visit, phone, inquiry form (content/site.ts actions), Not done now: admin panel, Gensoft integration, visualizer, AI agent, AI agent / chat (read-only via CatalogSource, directs to showroom/phone/inquiry), Future integrations (Gensoft, admin panel, AI agent, inquiry backend lib/inquiry/)

## Knowledge Gaps
- **9 isolated node(s):** `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Demo records (data/products.demo.json, categories.demo.json, isDemo)`, `In-browser floor segmentation (ONNX Runtime, public/visualizer/models)`, `.scrape-cache/ (product-index.json, resumable cache)` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 11 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` connect `Design System Rules` to `Catalog Source Layer`, `Domain Docs and ADRs`, `Issue Tracker Workflow`, `Sales Model and Future Integrations`?**
  _High betweenness centrality (0.556) - this node is a cross-community bridge._
- **What connects `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Demo records (data/products.demo.json, categories.demo.json, isDemo)` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Why does `Product/Category model rules (price null, oldPrice, sectionId, slug, sourceUrl, attributes)` connect `Old-Site Migration and SEO` to `Catalog Source Layer`, `Design System Rules`, `Room Visualizer`, `Sales Model and Future Integrations`?**
  _High betweenness centrality (0.233) - this node is a cross-community bridge._
- **Why does `CatalogSource interface contract (lib/catalog/types.ts)` connect `Catalog Source Layer` to `Old-Site Migration and SEO`, `Sales Model and Future Integrations`?**
  _High betweenness centrality (0.191) - this node is a cross-community bridge._