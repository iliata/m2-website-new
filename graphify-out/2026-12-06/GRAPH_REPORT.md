# Graph Report - m2-website-new  (2026-12-05)

## Corpus Check
- 277 files · ~3,610,500 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 3, .csv 2, .example 1)

## Summary
- 1472 nodes · 3289 edges · 131 communities (78 shown, 53 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 85 edges (avg confidence: 0.89)
- Token cost: 90,627 input · 0 output

## Graph Freshness
- Built from commit: `0e94078e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)
- HouseBlock.tsx
- scrape.ts
- main
- package.json
- tones.ts
- app/page.tsx
- Ticket Blocking and Frontier
- compilerOptions
- CatalogView.tsx
- scripts
- Фаза 0 — основа
- fetchPage
- lib/my-room.ts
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
- postcss.config.mjs
- 3D къщата (Фаза 5)
- text
- floors.ts
- Фаза 1 — дизайн система и начална страница
- query.ts
- Данните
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
- [staya]/page.tsx
- parse.ts
- Точка по точка
- Visualizer
- characteristics
- ai-enrichment
- tone-from-photo
- docs-graph-report
- 01-full-scrape.md
- 02-types-source.md
- 07-visualizer-slots.md
- 08-review-list.md
- Чужди материали в сайта (модели и текстури)
- [section]/page.tsx
- tarsene/page.tsx
- Фаза 3 — Намиране (спецификация)
- inquiry.ts
- proxy.ts
- SeriesView.tsx
- dependencies
- catalog/rooms.ts
- redirects.ts
- house.py
- catalog/types.ts
- 01-doors-grouping.md
- 02-catalog-query.md
- 03-description-photos.md
- 04-catalog-page.md
- 05-series-page.md
- 06-helper.md
- 07-seo-redirects.md
- 08-verify-report.md
- Visualizer.tsx
- HouseCanvas.tsx
- SeriesView
- vitest
- FloorRenderer
- Finder.tsx
- Визуализаторът (Фаза 4 — подове)
- screenshots.ts
- Отчет: прегледът на данните — решен без ръчен преглед
- CategoryTree
- Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9)
- seo.ts
- Фаза 4 — визуализатор (само подове)
- catalog/search.ts
- tarsene/page.tsx
- Visualizer.tsx
- 01-plank-extract.md
- 02-room-hol.md
- 03-renderer.md
- 04-examples.md
- 05-all-floors.md
- 06-page.md
- 07-my-room.md
- 08-more-rooms-report.md
- tones-ai.ts
- leadSentence
- vizualizator/page.tsx
- bath.ts
- Отчет: Фаза 5 — 3D къщата и страниците на помещенията
- Снимка на друг цвят — вероятна грешка в данните на стария сайт
- vitest
- textures.mjs
- ArrowIcon
- Дребно (козметично, препоръчително или за следваща фаза)
- slice-images.ts
- CatalogSource
- Снимки с надписи, лога, чертежи
- Comments
- ref_node_fs
- catalog/types.ts
- Фаза 5: 3D къщата и страниците на помещенията
- Важно (разваля удобството, данните или пречи на намирането)
- Фаза 2 — данните
- query.test.ts
- Предаване — край на сесията, Фаза 0 (2026-12-03)
- ref_node_path
- pickSamples
- ref_node_fs
- inquiry.test.ts
- 03-mostra-snimka-na-staya.md
- 04-proverka-na-istinski-ustroystva.md

## God Nodes (most connected - your core abstractions)
1. `Series` - 40 edges
2. `next` - 35 edges
3. `CategoryTree` - 32 edges
4. `SeriesView()` - 31 edges
5. `Visualizer()` - 31 edges
6. `Header()` - 31 edges
7. `main()` - 29 edges
8. `CatalogView()` - 29 edges
9. `buildSeries()` - 27 edges
10. `ArrowIcon()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `Изпълнение на Фаза 3 — уточнения и отклонения (2026-12-03)` --references--> `assignHomeCategory()`  [INFERRED]
  DECISIONS.md → lib/catalog/group.ts
- `Капани` --references--> `CatalogSource`  [INFERRED]
  .scratch/phase-0/handoff.md → lib/catalog/types.ts
- `Цел` --references--> `CatalogSource`  [INFERRED]
  .scratch/phase-2/spec.md → lib/catalog/types.ts
- `Подовете: от мостра към атлас (`npm run visualizer:floors`)` --references--> `FloorPlanks`  [INFERRED]
  docs/VISUALIZER.md → lib/visualizer/types.ts
- `К2. При връщане към началната страница секциите остават напълно невидими (бял екран)` --references--> `Reveal()`  [INFERRED]
  REVIEW-ANTIGRAVITY.md → components/Reveal.tsx

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Catalog sources implementing the CatalogSource contract** — integrations_catalogsource_contract, integrations_json_source, integrations_gensoft_source, integrations_composite_source, integrations_getcatalog_registry [EXTRACTED 1.00]
- **Visualizer product readiness pipeline** — integrations_product_visualizer_fields, integrations_isvisualizerready, integrations_onlyvisualizer_query, integrations_room_visualizer, integrations_demo_records [EXTRACTED 1.00]
- **Wayfinding ticket flow (map, blocking, frontier, claim/resolve)** — docs_agents_issue_tracker_map, docs_agents_issue_tracker_blocking, docs_agents_issue_tracker_frontier, docs_agents_issue_tracker_claim_resolve, docs_agents_issue_tracker_issue_file [EXTRACTED 1.00]

## Communities (131 total, 53 thin omitted)

### Community 0 - "M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)"
Cohesion: 0.07
Nodes (36): Action priority: showroom visit, phone, inquiry form (content/site.ts actions), Bulgarian UI, normal case, tabular digits, Not done now: admin panel, Gensoft integration, visualizer, AI agent, graphify knowledge graph usage rules, M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3), Section themes (data-theme dark/light/wine, data-section, SectionTheme component), Architecture Decision Records (docs/adr/), Domain Docs consumption guide (+28 more)

### Community 1 - "HouseBlock.tsx"
Cohesion: 0.12
Nodes (17): metadata, Props, RoomsPage(), Guard, HouseBlock(), HouseCanvas, Stage, house3dText (+9 more)

### Community 2 - "scrape.ts"
Cohesion: 0.05
Nodes (36): Availability, args, ATTR_KEYS, BLOCK_TAGS, CACHE_DIR, CachedResponse, categories, DATA_DIR (+28 more)

### Community 3 - "main"
Cohesion: 0.21
Nodes (7): main(), mapLink(), resolveOld(), pathVariants(), safeDecode(), scrapePage(), sentenceCase()

### Community 4 - "package.json"
Cohesion: 0.07
Nodes (38): devDependencies, cheerio@^1.2.0, domhandler@^6.0.1, eslint@^9.39.5, eslint-config-next@^16.5.0, postcss@^8.5.34, sharp@^0.35.6, tailwindcss@^4.3.5 (+30 more)

### Community 5 - "tones.ts"
Cohesion: 0.23
Nodes (12): RICH_SECTIONS, bandOf(), lin(), offWoodHue(), rgbToLab(), toneFromRgb(), cellRange(), DELAY_MS (+4 more)

### Community 6 - "app/page.tsx"
Cohesion: 0.13
Nodes (22): HomePage(), Brands(), NewInShowroom(), ShowcaseItem, RoomsHouse(), ShowroomBlock(), Strengths(), Img (+14 more)

### Community 8 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 9 - "CatalogView.tsx"
Cohesion: 0.14
Nodes (18): AutoSubmitSelect(), CatalogView(), facet(), HiddenQuery(), ROOM_ORDER, accessoryCategories, filtersBySection, finishLabels (+10 more)

### Community 10 - "scripts"
Cohesion: 0.09
Nodes (22): scripts, ai, browsers, build, catalog, check:mobile-bar, check:reveal, dev (+14 more)

### Community 11 - "Фаза 0 — основа"
Cohesion: 0.33
Nodes (5): Готово, когато, Извън обхвата, Обхват, Фаза 0 — основа, Цел

### Community 12 - "fetchPage"
Cohesion: 0.29
Nodes (7): cacheFile(), fetchHtml(), fetchPage(), loadRobots(), robotsAllowed(), sleep(), warn()

### Community 13 - "lib/my-room.ts"
Cohesion: 0.13
Nodes (19): InquiryForm(), MyRoomCount(), FormProduct, InquiryFields(), submit(), State, MyRoomView(), inquiryText (+11 more)

### Community 14 - "Решения"
Cohesion: 0.15
Nodes (12): 2026-12-03 — grill-me, Фаза 0 (общи решения), 2026-12-03 — grill-me, Фаза 2 (данните), 2026-12-03 — grill-me, Фаза 3 (намиране), 2026-12-03 — grill-me, Фаза 4 (визуализатор), 2026-12-03 — технически решения (Фаза 0, без въпрос към собственика), 2026-12-03 — Фаза 4: решения при изпълнението (без въпрос към собственика), 2026-12-04 — Поправки след независимия преглед (REVIEW-ANTIGRAVITY.md), 2026-12-05 — grill-me, Фаза 5 (3D къщата и страниците на помещенията) (+4 more)

### Community 16 - "Дизайн решения"
Cohesion: 0.25
Nodes (7): 2026-12-03 — Фаза 0: основа, 2026-12-03 — Фаза 1: дизайн система и начална страница, 2026-12-03 — Фаза 3: каталог, страница на серия, помощник, 2026-12-03 — Фаза 4: визуализатор (подове), „Моята стая“, запитвания, 2026-12-04 — Поправки след независимия преглед (REVIEW-ANTIGRAVITY.md), 2026-12-05 — Фаза 5: 3D къщата и страниците на помещенията, Дизайн решения

### Community 26 - "3D къщата (Фаза 5)"
Cohesion: 0.22
Nodes (8): 3D къщата (Фаза 5), Бюджет, Как работи в сайта, Как се прави моделът, Какво следва, Накратко, Проверката на качеството (решение 5), Файловете

### Community 27 - "text"
Cohesion: 0.25
Nodes (10): cleanHtml(), normKey(), parseAmount(), parseAvailability(), parseDate(), parsePrice(), readLdProduct(), scrapeBlog() (+2 more)

### Community 28 - "floors.ts"
Cohesion: 0.11
Nodes (30): at(), bestStrips(), detectPlanks(), endJoints(), findStrips(), Gray, layoutFrom(), median() (+22 more)

### Community 29 - "Фаза 1 — дизайн система и начална страница"
Cohesion: 0.29
Nodes (6): Готово, когато, Извън обхвата, Обхват, Правила за съдържанието, Фаза 1 — дизайн система и начална страница, Цел

### Community 30 - "query.ts"
Cohesion: 0.12
Nodes (24): tileShapeOf(), BezInfo, brandSlug(), CategoryOf, collectionSlug(), compare(), facetScope(), FlagId (+16 more)

### Community 31 - "Данните"
Cohesion: 0.13
Nodes (14): AI обогатяване (Фаза 2) — в Claude Code, НЕ през API, Данните, Известни особености, Моделът „Серия → Варианти“ (`lib/catalog/types.ts`), Откъде идват, Правила за агента (входът: една серия = slug, name, material, known, description, variants), Решаване на прегледа без ръчен преглед (2026-12-04/05), Състояние към 2026-12-03 (Фаза 2, пълно изтегляне) (+6 more)

### Community 32 - "Предаване — Фаза 1 (дизайн система и начална страница)"
Cohesion: 0.33
Nodes (5): Връзки към още несъществуващи страници (идват по-късно), Какво има, Предаване — Фаза 1 (дизайн система и начална страница), Проверено, Следващо

### Community 33 - "pathOf"
Cohesion: 0.53
Nodes (6): collectTileImages(), crawlCategory(), addItems(), parseNav(), walk(), pathOf()

### Community 34 - "group.ts"
Cohesion: 0.12
Nodes (26): ACCESSORY, ACRONYMS, brandFromDescription(), brandKey(), buildSeries(), cheaper(), cleanCollection(), DOOR_FINISH (+18 more)

### Community 47 - "build-catalog.ts"
Cohesion: 0.10
Nodes (17): CollectionHint, answersFile, applied, bySection, categories, collectionHints, colorNames, facts (+9 more)

### Community 48 - "[staya]/page.tsx"
Cohesion: 0.13
Nodes (19): dynamicParams, generateMetadata(), Props, roomImage(), roomOf(), RoomPage(), VISUALIZER_ROOMS, card() (+11 more)

### Community 49 - "parse.ts"
Cohesion: 0.13
Nodes (24): BRAND_FIX, brandName(), CATEGORY_MATERIAL, colorNameFrom(), DURABILITY_ORDER, durabilityFrom(), formatFrom(), fromAc() (+16 more)

### Community 50 - "Точка по точка"
Cohesion: 0.08
Nodes (24): 10. В6 — текстът върху снимката на телефон, 11. В7 и Д4 — визуализаторът, 12. В8 — защита на запитванията, 13. Д2, Д1, Д3 — снимки, описания, варианти, 14. Правните адреси, 15. ESLint, 16. В9 — страницата за преглед на данните, 1. К3 — „намалено движение“ (+16 more)

### Community 51 - "Visualizer"
Cohesion: 0.17
Nodes (19): load(), Visualizer(), doUndo(), download(), draw(), onBrushDown(), onBrushMove(), onBrushUp() (+11 more)

### Community 60 - "Чужди материали в сайта (модели и текстури)"
Cohesion: 0.33
Nodes (5): Модели (мебели и растения), Направено от нас (без чужди права), Свалени за проба, но неизползвани, Текстури, Чужди материали в сайта (модели и текстури)

### Community 61 - "[section]/page.tsx"
Cohesion: 0.22
Nodes (12): CategoryPage(), generateMetadata(), load(), Props, dynamicParams, generateMetadata(), Props, SectionPage() (+4 more)

### Community 62 - "tarsene/page.tsx"
Cohesion: 0.25
Nodes (18): Header(), MobileMenu(), SectionThumb(), Hero(), base(), ChevronIcon(), CloseIcon(), CubeIcon() (+10 more)

### Community 63 - "Фаза 3 — Намиране (спецификация)"
Cohesion: 0.22
Nodes (8): SEO, Адреси, Задачи, Каталог (по `catalog.html`), Не е в тази фаза, Помощник `/pomoshtnik`, Серия (по `product.html`), Фаза 3 — Намиране (спецификация)

### Community 64 - "inquiry.ts"
Cohesion: 0.16
Nodes (17): POST(), BUCKET, env(), esc(), HONEYPOT, Inquiry, inquiryEmailHtml(), row() (+9 more)

### Community 65 - "proxy.ts"
Cohesion: 0.29
Nodes (3): config, exact, patterns

### Community 66 - "SeriesView.tsx"
Cohesion: 0.06
Nodes (44): factRows(), n(), characteristicNames, durabilityLabels, materialLabels, moistureLabels, plankKindLabels, roomLabels (+36 more)

### Community 67 - "dependencies"
Cohesion: 0.18
Nodes (11): dependencies, next@^16.5.0, react@^19.3.1, react-dom@^19.3.1, @react-three/drei@^10.7.9, @react-three/fiber@^9.8.2, three@^0.187.0, react-dom (+3 more)

### Community 68 - "catalog/rooms.ts"
Cohesion: 0.15
Nodes (22): roomTypeReason(), Check, checksFor(), helperResults(), rank(), tier(), toneMatch(), RoomGroup (+14 more)

### Community 69 - "redirects.ts"
Cohesion: 0.18
Nodes (9): byVariantSlug, missing, productBySlug, redirects, ROOT, sectionHrefs, { series }, stats (+1 more)

### Community 70 - "house.py"
Cohesion: 0.11
Nodes (37): asset(), backdrop(), ball(), banya(), books(), box(), build(), camera() (+29 more)

### Community 71 - "catalog/types.ts"
Cohesion: 0.14
Nodes (13): AiFact, applyEnrichment(), Key, merge(), SeriesFacts, SeriesFactsFile, TonesFile, Durability (+5 more)

### Community 80 - "Visualizer.tsx"
Cohesion: 0.20
Nodes (12): FloorPicker(), VizFloor, canvasOf(), detect(), Own, relight(), Tool, visualizerText (+4 more)

### Community 81 - "HouseCanvas.tsx"
Cohesion: 0.10
Nodes (23): atlasCache, BOXES, Controls, HouseApi, HouseCanvas(), HouseCanvasProps, loadAtlas(), Scene() (+15 more)

### Community 82 - "SeriesView"
Cohesion: 0.23
Nodes (14): link(), generateMetadata(), load(), one(), Props, SeriesPage(), checks(), containImages() (+6 more)

### Community 83 - "vitest"
Cohesion: 0.44
Nodes (6): apply(), homography(), invert(), mul(), scale(), solve()

### Community 84 - "FloorRenderer"
Cohesion: 0.21
Nodes (7): Mat3, compile(), FloorRenderer, bind(), u(), Scene, texture()

### Community 85 - "Finder.tsx"
Cohesion: 0.19
Nodes (17): HelperPage(), metadata, Props, Finder(), Question(), finderDefaults, finderQuestions, NeedId (+9 more)

### Community 86 - "Визуализаторът (Фаза 4 — подове)"
Cohesion: 0.22
Nodes (8): Визуализаторът (Фаза 4 — подове), Накратко, Подовете: от мостра към атлас (`npm run visualizer:floors`), Проверка, Резултатът и „Моята стая“, Рисуването (`lib/visualizer/renderer.ts`), Следва, Стаите (`visualizer/blender/rooms.py`)

### Community 87 - "screenshots.ts"
Cohesion: 0.21
Nodes (7): playwright@^1.65.2, playwright, main(), main(), main(), [phase = "current", ...paths], viewports

### Community 88 - "Отчет: прегледът на данните — решен без ръчен преглед"
Cohesion: 0.14
Nodes (13): `/admin-pregled`, Втори път: 2 явни грешки от 50, под прага, Допълнение, 5 декември: снимката печели пред името, Как се връща назад, Колко са приети по всеки начин, Накратко, Отклонения от макета, Отчет: прегледът на данните — решен без ръчен преглед (+5 more)

### Community 89 - "CategoryTree"
Cohesion: 0.21
Nodes (11): sitemap(), href(), getSection(), SectionConfig, SectionId, sections, categoryChain(), categoryHref() (+3 more)

### Community 90 - "Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9)"
Cohesion: 0.33
Nodes (5): 1. Supabase, 2. Brevo (имейлите), 3. Записване на ключовете, Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9), При пускането на живо (Фаза 6 и след нея)

### Community 91 - "seo.ts"
Cohesion: 0.18
Nodes (13): metadata, onest, RootLayout(), viewport, MobileBar(), reached(), Reveal(), show() (+5 more)

### Community 92 - "Фаза 4 — визуализатор (само подове)"
Cohesion: 0.40
Nodes (4): Извън обхвата, Как работи (накратко), Стъпки, Фаза 4 — визуализатор (само подове)

### Community 93 - "catalog/search.ts"
Cohesion: 0.19
Nodes (14): hasPhoto(), isInStock(), recommendedRank(), rank(), forms(), normalize(), searchSeries(), all (+6 more)

### Community 94 - "tarsene/page.tsx"
Cohesion: 0.12
Nodes (23): metadata, MyRoomPage(), metadata, ProductsPage(), generateMetadata(), one(), Params, Props (+15 more)

### Community 95 - "Visualizer.tsx"
Cohesion: 0.13
Nodes (16): Своя снимка (`lib/visualizer/own-photo.ts`, `components/visualizer/Visualizer.tsx`), Pt, autoFloorMask(), below(), close(), inside(), lightDivisor(), lightMap() (+8 more)

### Community 104 - "tones-ai.ts"
Cohesion: 0.19
Nodes (12): AiTone, BATCHES, [cmd, arg], earlierMeasure(), exportBatches(), merge(), OUT, readJson() (+4 more)

### Community 105 - "leadSentence"
Cohesion: 0.40
Nodes (8): ALLOWED, cleanDescription(), cleanTags(), explainClasses(), leadSentence(), SLIP, textOf(), Д1. Останали единични технически означения (жаргон) и телефон/линкове в описанията

### Community 106 - "vizualizator/page.tsx"
Cohesion: 0.22
Nodes (12): metadata, one(), Props, VisualizerPage(), FLOORS, floorsFile(), isVisualizerReady(), ROOM_NAMES (+4 more)

### Community 107 - "bath.ts"
Cohesion: 0.21
Nodes (12): FINISH_IDS, FINISH_RULES, finishGroup(), FinishId, finishOf(), s(), v(), TILE_SHAPES (+4 more)

### Community 108 - "Отчет: Фаза 5 — 3D къщата и страниците на помещенията"
Cohesion: 0.18
Nodes (10): Как работи 3D къщата, Какво не е направено или е под въпрос, Кои продукти са за коя стая (записано в DECISIONS.md), Колко тежи моделът и колко бързо се зарежда, Накратко, Отклонения от макета, Отчет: Фаза 5 — 3D къщата и страниците на помещенията, Проверки (+2 more)

### Community 109 - "Снимка на друг цвят — вероятна грешка в данните на стария сайт"
Cohesion: 0.33
Nodes (5): Comments, Как е решено засега, Какво да се направи, Снимка на друг цвят — вероятна грешка в данните на стария сайт, Списък

### Community 110 - "vitest"
Cohesion: 0.18
Nodes (9): assignHomeCategory(), collectionKey(), confirmGrouping(), Draft, formatLabel(), d(), n(), Fact (+1 more)

### Community 111 - "textures.mjs"
Cohesion: 0.17
Nodes (4): H, sharp, derived, sharp

### Community 112 - "ArrowIcon"
Cohesion: 0.36
Nodes (6): SectionHead(), ProTile(), SectionsGrid(), ArrowIcon(), PlaceholderImage, placeholderImages

### Community 113 - "Дребно (козметично, препоръчително или за следваща фаза)"
Cohesion: 0.22
Nodes (8): 1. Присъда по фази, 2. Резултати от техническите проверки, 3. Забележки по тежест, Д2. Проверени снимки с вградени значки и надписи в Баня, Врати и Визуализатор, Д3. Малки несъответствия в продуктовата страница и вратите, Д5. Пояснение за неработещо „на живо“ бутон „Вижте във вашата стая“ в Hero и скрити лениви картинки, Дребно (козметично, препоръчително или за следваща фаза), Независим преглед на проекта М2 Флорингс (Фази 0–4)

### Community 114 - "slice-images.ts"
Cohesion: 0.25
Nodes (7): findSwatch(), Job, jobs, main(), OUT, ROOT, SRC

### Community 115 - "CatalogSource"
Cohesion: 0.20
Nodes (6): CatalogSource, К1. Глобалното търсене в горната лента води към страница „404“, К2. При връщане към началната страница секциите остават напълно невидими (бял екран), К3. Синтактична грешка в CSS чупи правилото за „намалено движение“ (`prefers-reduced-motion`), К4. На мобилната версия липсва лепкавата долна лента „Обадете се“ / „Към шоурума“, Критично (чупи работата на сайта или нарушава задължително правило)

### Community 116 - "Снимки с надписи, лога, чертежи"
Cohesion: 0.40
Nodes (4): Comments, Какво да се направи, Снимки с надписи, лога, чертежи, Списък

### Community 118 - "ref_node_fs"
Cohesion: 0.40
Nodes (5): dl(), get(), [kind, ...ids], UA, USED

### Community 119 - "catalog/types.ts"
Cohesion: 0.11
Nodes (20): series(), variant(), HelperItem, CatalogResult, s(), v(), SearchHit, isShownPromo() (+12 more)

### Community 120 - "Фаза 5: 3D къщата и страниците на помещенията"
Cohesion: 0.33
Nodes (5): Две части, Договорът, Край на фазата, Проверка на качеството (DECISIONS Фаза 5 №5), Фаза 5: 3D къщата и страниците на помещенията

### Community 121 - "Важно (разваля удобството, данните или пречи на намирането)"
Cohesion: 0.22
Nodes (9): В1. Банята (5 501 продукта) трудно се филтрира по вид и няма филтър по покритие, В2. Размерите на плочките в Баня излизат в милиметри вместо в сантиметри (10× грешка), В3. Бутонът „Към продуктите“ в къщата на началната страница води към „404“, В5. Началната страница все още показва „Демо“ продукти и „Демо“ визуализатор вместо реалните, В6. Слаб контраст на текста върху снимката за визуализатора в мобилния каталог, В7. Визуализатор (собствена снимка): липсва предупреждение при снимка без под и преосветляване при много тъмна снимка, В8. Формата за запитване няма защита от автоматизиран спам (rate limit / honeypot), В9. 682 реда за ръчен преглед на данните все още не са попълнени (+1 more)

### Community 122 - "Фаза 2 — данните"
Cohesion: 0.29
Nodes (6): Готово, когато, Извън обхвата, Обхват, Решения (DECISIONS.md, Фаза 2), Фаза 2 — данните, Цел

### Community 124 - "Предаване — край на сесията, Фаза 0 (2026-12-03)"
Cohesion: 0.33
Nodes (5): Какво има, Капани, Предаване — край на сесията, Фаза 0 (2026-12-03), Следващо (Фаза 1, след одобрение), Състояние

### Community 125 - "ref_node_path"
Cohesion: 0.22
Nodes (4): CatalogFile, SeriesFilter, server-only@^0.0.1, server-only

### Community 126 - "pickSamples"
Cohesion: 0.29
Nodes (7): diversify(), htmlToText(), catHref(), pickSamples(), sampleScore(), sectionOf(), sectionOfItem()

## Knowledge Gaps
- **9 isolated node(s):** `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)`, `In-browser floor segmentation (ONNX Runtime, public/visualizer/models)`, `Demo records (data/products.demo.json, categories.demo.json, isDemo)` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 615 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **53 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `tarsene/page.tsx` to `HouseBlock.tsx`, `SeriesView.tsx`, `dependencies`, `package.json`, `proxy.ts`, `app/page.tsx`, `CatalogView.tsx`, `vizualizator/page.tsx`, `lib/my-room.ts`, `[staya]/page.tsx`, `ArrowIcon`, `SeriesView`, `Visualizer.tsx`, `Finder.tsx`, `CategoryTree`, `seo.ts`, `[section]/page.tsx`, `tarsene/page.tsx`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **What connects `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `catalog/types.ts` to `inquiry.test.ts`, `SeriesView.tsx`, `catalog/rooms.ts`, `tones.ts`, `package.json`, `leadSentence`, `bath.ts`, `vitest`, `parse.ts`, `vitest`, `Finder.tsx`, `ref_node_path`, `query.test.ts`, `catalog/search.ts`, `query.ts`, `Visualizer.tsx`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Should `HouseBlock.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11904761904761904 - nodes in this community are weakly interconnected._
- **Why does `Series` connect `catalog/types.ts` to `SeriesView.tsx`, `group.ts`, `catalog/rooms.ts`, `redirects.ts`, `tones.ts`, `catalog/types.ts`, `CatalogView.tsx`, `vizualizator/page.tsx`, `bath.ts`, `seo.ts`, `[staya]/page.tsx`, `catalog/search.ts`, `query.ts`, `CategoryTree`, `query.test.ts`, `floors.ts`, `ref_node_path`, `tarsene/page.tsx`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Should `scrape.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05128205128205128 - nodes in this community are weakly interconnected._