# Graph Report - m2-website-new  (2026-12-06)

## Corpus Check
- 377 files · ~3,723,402 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: (none) 3, .csv 2, .example 1)

## Summary
- 2332 nodes · 5302 edges · 168 communities (107 shown, 61 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 249 edges (avg confidence: 0.86)
- Token cost: 90,627 input · 0 output

## Graph Freshness
- Built from commit: `35015896`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)
- HouseBlock.tsx
- scrape.ts
- main
- package.json
- tones.ts
- next
- Ticket Blocking and Frontier
- compilerOptions
- ArrowIcon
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
- ortWasmThreaded
- Точка по точка
- CatalogSource
- characteristics
- ai-enrichment
- tone-from-photo
- docs-graph-report
- 01-full-scrape.md
- 02-types-source.md
- 07-visualizer-slots.md
- 08-review-list.md
- Чужди материали в сайта (модели и текстури)
- CategoryTree
- tarsene/page.tsx
- Фаза 3 — Намиране (спецификация)
- image-ops.ts
- InteriorPage
- decide-review.ts
- dependencies
- catalog/rooms.ts
- redirects.ts
- house.py
- tryable.ts
- 01-doors-grouping.md
- 02-catalog-query.md
- 03-description-photos.md
- 04-catalog-page.md
- 05-series-page.md
- 06-helper.md
- 07-seo-redirects.md
- 08-verify-report.md
- content/visualizer.ts
- HouseCanvas.tsx
- discovery.ts
- room-geometry.ts
- studio-scene.ts
- Finder.tsx
- Визуализаторът на стая
- screenshots.ts
- Отчет: прегледът на данните — решен без ръчен преглед
- studio.test.ts
- Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9)
- rooms2.py
- Фаза 4 — визуализатор (само подове)
- catalog/search.ts
- tarsene/page.tsx
- own-photo.ts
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
- catalog/visualizer.ts
- Front.tsx
- Отчет: Фаза 5 — 3D къщата и страниците на помещенията
- Снимка на друг цвят — вероятна грешка в данните на стария сайт
- ort.wasm.min.mjs
- textures.mjs
- ShowroomHome.tsx
- Дребно (козметично, препоръчително или за следваща фаза)
- slice-images.ts
- Reveal.tsx
- Снимки с надписи, лога, чертежи
- Comments
- ref_node_fs
- catalog/types.ts
- Фаза 5: 3D къщата и страниците на помещенията
- Важно (разваля удобството, данните или пречи на намирането)
- Фаза 2 — данните
- studio-own.ts
- Предаване — край на сесията, Фаза 0 (2026-12-03)
- ref_node_path
- pickSamples
- ref_node_fs
- Редизайн на М2 Флорингс
- 03-mostra-snimka-na-staya.md
- 04-proverka-na-istinski-ustroystva.md
- lib.py
- RoomStudio.tsx
- review.ts
- SeriesView.tsx
- studio-catalog.ts
- StudioRenderer
- Front
- pomeshtenia/page.tsx
- v
- check-room-studio.mjs
- helper.ts
- fetch-images.mjs
- rooms.py
- StudioStage
- audit-discovery.mjs
- loadSampleScene
- Примерните стаи, второ поколение (`public/visualizer/rooms2/`)
- a
- vizualizator/page.tsx
- Намиране на продукт в М2 Флорингс
- math
- wa
- seg-worker.mjs
- rooms2/fetch-assets.mjs
- VisualizerTeaser.tsx
- Brands.tsx
- Преглед на началната страница на М2 Флорингс
- exact-search.ts
- slugify
- Фаза 2 — предаване (2026-12-03)
- swap
- domhandler
- postcss@^8.5.34
- typescript@^7.0.2
- typescript-5@npm:typescript@^5.9.3

## God Nodes (most connected - your core abstractions)
1. `ortWasmThreaded()` - 84 edges
2. `next` - 64 edges
3. `Oa()` - 64 edges
4. `ArrowIcon()` - 54 edges
5. `Series` - 48 edges
6. `CategoryTree` - 42 edges
7. `SeriesView()` - 41 edges
8. `RoomStudio()` - 41 edges
9. `CatalogView()` - 34 edges
10. `Header()` - 32 edges

## Surprising Connections (you probably didn't know these)
- `Изпълнение на Фаза 3 — уточнения и отклонения (2026-12-03)` --references--> `assignHomeCategory()`  [INFERRED]
  DECISIONS.md → lib/catalog/group.ts
- `В2. Размерите на плочките в Баня излизат в милиметри вместо в сантиметри (10× грешка)` --references--> `formatFrom()`  [INFERRED]
  REVIEW-ANTIGRAVITY.md → lib/catalog/parse.ts
- `PRODUCT_LAYOUTS.md: layout per product type` --references--> `productLayout()`  [INFERRED]
  .scratch/polish/digest.md → lib/catalog/presentation.ts
- `Product page [V]` --references--> `productLayout()`  [INFERRED]
  .scratch/polish/digest.md → lib/catalog/presentation.ts
- `К1. Глобалното търсене в горната лента води към страница „404“` --references--> `CatalogSource`  [INFERRED]
  REVIEW-ANTIGRAVITY.md → lib/catalog/types.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Catalog sources implementing the CatalogSource contract** — integrations_catalogsource_contract, integrations_json_source, integrations_gensoft_source, integrations_composite_source, integrations_getcatalog_registry [EXTRACTED 1.00]
- **Visualizer product readiness pipeline** — integrations_product_visualizer_fields, integrations_isvisualizerready, integrations_onlyvisualizer_query, integrations_room_visualizer, integrations_demo_records [EXTRACTED 1.00]
- **Wayfinding ticket flow (map, blocking, frontier, claim/resolve)** — docs_agents_issue_tracker_map, docs_agents_issue_tracker_blocking, docs_agents_issue_tracker_frontier, docs_agents_issue_tracker_claim_resolve, docs_agents_issue_tracker_issue_file [EXTRACTED 1.00]

## Communities (168 total, 61 thin omitted)

### Community 0 - "M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)"
Cohesion: 0.07
Nodes (36): Action priority: showroom visit, phone, inquiry form (content/site.ts actions), Bulgarian UI, normal case, tabular digits, Not done now: admin panel, Gensoft integration, visualizer, AI agent, graphify knowledge graph usage rules, M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3), Section themes (data-theme dark/light/wine, data-section, SectionTheme component), Architecture Decision Records (docs/adr/), Domain Docs consumption guide (+28 more)

### Community 1 - "HouseBlock.tsx"
Cohesion: 0.12
Nodes (13): RoomsHouse(), Guard, HouseBlock(), HouseCanvas, Stage, HouseApi, roomsBlock, house3dText (+5 more)

### Community 2 - "scrape.ts"
Cohesion: 0.05
Nodes (37): Availability, Price, args, ATTR_KEYS, BLOCK_TAGS, CACHE_DIR, CachedResponse, categories (+29 more)

### Community 3 - "main"
Cohesion: 0.21
Nodes (7): main(), mapLink(), resolveOld(), pathVariants(), safeDecode(), scrapePage(), sentenceCase()

### Community 4 - "package.json"
Cohesion: 0.10
Nodes (28): devDependencies, cheerio@^1.2.0, eslint@^9.39.5, eslint-config-next@^16.5.0, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5, tsx@^4.23.15, @types/node@^26.6.11 (+20 more)

### Community 5 - "tones.ts"
Cohesion: 0.23
Nodes (12): RICH_SECTIONS, bandOf(), lin(), offWoodHue(), rgbToLab(), toneFromRgb(), cellRange(), DELAY_MS (+4 more)

### Community 6 - "next"
Cohesion: 0.11
Nodes (17): Props, Hero(), NewInShowroom(), ShowcaseItem, SectionHead(), ProTile(), SectionsGrid(), finderBlock (+9 more)

### Community 8 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 9 - "ArrowIcon"
Cohesion: 0.22
Nodes (13): HeroA(), ROW_CUTS, TAG_AT, HeroB(), HeroC(), ConceptCat, ConceptCopy, HeroText() (+5 more)

### Community 10 - "scripts"
Cohesion: 0.09
Nodes (22): scripts, ai, browsers, build, catalog, check:mobile-bar, check:reveal, dev (+14 more)

### Community 11 - "Фаза 0 — основа"
Cohesion: 0.33
Nodes (5): Готово, когато, Извън обхвата, Обхват, Фаза 0 — основа, Цел

### Community 12 - "fetchPage"
Cohesion: 0.29
Nodes (7): cacheFile(), fetchHtml(), fetchPage(), loadRobots(), robotsAllowed(), sleep(), warn()

### Community 13 - "inquiry.ts"
Cohesion: 0.06
Nodes (43): POST(), metadata, MyRoomPage(), InquiryPage(), metadata, InquiryForm(), MyRoomCount(), FormProduct (+35 more)

### Community 14 - "Решения"
Cohesion: 0.13
Nodes (14): 2026-12-03 — grill-me, Фаза 0 (общи решения), 2026-12-03 — grill-me, Фаза 2 (данните), 2026-12-03 — grill-me, Фаза 3 (намиране), 2026-12-03 — grill-me, Фаза 4 (визуализатор), 2026-12-03 — технически решения (Фаза 0, без въпрос към собственика), 2026-12-03 — Фаза 4: решения при изпълнението (без въпрос към собственика), 2026-12-04 — Поправки след независимия преглед (REVIEW-ANTIGRAVITY.md), 2026-12-05 — grill-me, Фаза 5 (3D къщата и страниците на помещенията) (+6 more)

### Community 16 - "Дизайн решения"
Cohesion: 0.25
Nodes (7): 2026-12-03 — Фаза 0: основа, 2026-12-03 — Фаза 1: дизайн система и начална страница, 2026-12-03 — Фаза 3: каталог, страница на серия, помощник, 2026-12-03 — Фаза 4: визуализатор (подове), „Моята стая“, запитвания, 2026-12-04 — Поправки след независимия преглед (REVIEW-ANTIGRAVITY.md), 2026-12-05 — Фаза 5: 3D къщата и страниците на помещенията, Дизайн решения

### Community 26 - "3D къщата (Фаза 5)"
Cohesion: 0.25
Nodes (7): 3D къщата (Фаза 5), Бюджет, Как се прави моделът, Какво следва, Накратко, Проверката на качеството (решение 5), Файловете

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
Cohesion: 0.07
Nodes (59): CatalogFilters(), applyRange(), change(), select(), Facet, FacetPicker(), looks, swatches (+51 more)

### Community 31 - "Данните"
Cohesion: 0.18
Nodes (11): AI обогатяване (Фаза 2) — в Claude Code, НЕ през API, Данните, Известни особености, Моделът „Серия → Варианти“ (`lib/catalog/types.ts`), Откъде идват, Правила за агента (входът: една серия = slug, name, material, known, description, variants), Решаване на прегледа без ръчен преглед (2026-12-04/05), Състояние към 2026-12-03 (Фаза 2, пълно изтегляне) (+3 more)

### Community 32 - "Предаване — Фаза 1 (дизайн система и начална страница)"
Cohesion: 0.33
Nodes (5): Връзки към още несъществуващи страници (идват по-късно), Какво има, Предаване — Фаза 1 (дизайн система и начална страница), Проверено, Следващо

### Community 33 - "pathOf"
Cohesion: 0.53
Nodes (6): collectTileImages(), crawlCategory(), addItems(), parseNav(), walk(), pathOf()

### Community 34 - "group.ts"
Cohesion: 0.06
Nodes (56): ACCESSORY, ACRONYMS, assignHomeCategory(), brandFromDescription(), brandKey(), buildSeries(), cheaper(), cleanCollection() (+48 more)

### Community 47 - "build-catalog.ts"
Cohesion: 0.06
Nodes (30): AiFact, applyEnrichment(), Key, merge(), SeriesFacts, SeriesFactsFile, TonesFile, CollectionHint (+22 more)

### Community 48 - "[staya]/page.tsx"
Cohesion: 0.08
Nodes (30): display, font, jost, manrope, metadata, RootLayout(), viewport, dynamicParams (+22 more)

### Community 49 - "ortWasmThreaded"
Cohesion: 0.07
Nodes (50): ortWasmThreaded(), ac(), $b(), bc(), cc(), db(), dc(), dd() (+42 more)

### Community 50 - "Точка по точка"
Cohesion: 0.08
Nodes (24): 10. В6 — текстът върху снимката на телефон, 11. В7 и Д4 — визуализаторът, 12. В8 — защита на запитванията, 13. Д2, Д1, Д3 — снимки, описания, варианти, 14. Правните адреси, 15. ESLint, 16. В9 — страницата за преглед на данните, 1. К3 — „намалено движение“ (+16 more)

### Community 60 - "Чужди материали в сайта (модели и текстури)"
Cohesion: 0.14
Nodes (13): Модели, Модели (мебели и растения), Направено от нас (без чужди права), Направено от нас (без чужди права), Примерните стаи на визуализатора, второ поколение (`public/visualizer/rooms2/`), Разпознаването на под и стени във визуализатора (`public/visualizer/seg/`), Свалени за проба, но неизползвани, Свалени за проба, но неизползвани в стаите (+5 more)

### Community 61 - "CategoryTree"
Cohesion: 0.12
Nodes (26): CategoryPage(), generateMetadata(), load(), Props, generateMetadata(), load(), one(), Props (+18 more)

### Community 62 - "tarsene/page.tsx"
Cohesion: 0.15
Nodes (20): metadata, ProductsPage(), Header(), base(), ChevronIcon(), CloseIcon(), HeartIcon(), MenuIcon() (+12 more)

### Community 63 - "Фаза 3 — Намиране (спецификация)"
Cohesion: 0.22
Nodes (8): SEO, Адреси, Задачи, Каталог (по `catalog.html`), Не е в тази фаза, Помощник `/pomoshtnik`, Серия (по `product.html`), Фаза 3 — Намиране (спецификация)

### Community 64 - "image-ops.ts"
Cohesion: 0.09
Nodes (40): baseLines(), blur3(), boxBlur(), fit(), floorWallBoundary(), grayscale(), guidedFilter(), LIGHT_ALBEDO (+32 more)

### Community 65 - "InteriorPage"
Cohesion: 0.06
Nodes (34): BlogPage(), metadata, ArticlePage(), generateMetadata(), getPost(), Props, metadata, Page() (+26 more)

### Community 66 - "decide-review.ts"
Cohesion: 0.11
Nodes (21): ReviewRow, ReviewSource, decideTone(), measuredTone(), nameTone(), offHue(), OTHER_COLOURS, ToneSource (+13 more)

### Community 67 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, next@^16.5.0, onnxruntime-web@^1.31.1, react@^19.3.1, react-dom@^19.3.1, @react-three/drei@^10.7.9, @react-three/fiber@^9.8.2, server-only@^0.0.1 (+5 more)

### Community 68 - "catalog/rooms.ts"
Cohesion: 0.16
Nodes (16): RoomGroupId, Draft, RoomGroup, roomGroupOf(), roomProducts(), rank(), INDOOR, LIVING (+8 more)

### Community 69 - "redirects.ts"
Cohesion: 0.18
Nodes (9): byVariantSlug, missing, productBySlug, redirects, ROOT, sectionHrefs, { series }, stats (+1 more)

### Community 70 - "house.py"
Cohesion: 0.18
Nodes (29): asset(), backdrop(), ball(), banya(), books(), box(), build(), cyl() (+21 more)

### Community 71 - "tryable.ts"
Cohesion: 0.08
Nodes (36): backdrop(), backgroundFlood(), push(), Box, components(), contentBox(), CutoutCheck, cutoutCheck() (+28 more)

### Community 81 - "HouseCanvas.tsx"
Cohesion: 0.12
Nodes (19): atlasCache, BOXES, Controls, HouseCanvas(), HouseCanvasProps, loadAtlas(), Scene(), View (+11 more)

### Community 82 - "discovery.ts"
Cohesion: 0.09
Nodes (49): DiscoveryPage(), featuredRooms, metadata, Props, ComparePage(), metadata, Props, CompareButton() (+41 more)

### Community 83 - "room-geometry.ts"
Cohesion: 0.12
Nodes (22): apply(), homography(), invert(), mul(), scale(), solve(), BaseLineLike, CAMERA_HEIGHT_MM (+14 more)

### Community 84 - "studio-scene.ts"
Cohesion: 0.11
Nodes (33): Props, Mat3, Pt, BaseLine, LightMap, RoomMasks, SavedQuad, Camera (+25 more)

### Community 85 - "Finder.tsx"
Cohesion: 0.23
Nodes (14): Finder(), Question(), finderDefaults, finderQuestions, NeedId, ToneId, RoomId, DiscoveryChoice (+6 more)

### Community 86 - "Визуализаторът на стая"
Cohesion: 0.17
Nodes (11): Визуализаторът на стая, Какво не е проверено и слабите места, Кои продукти се пробват (`npx tsx scripts/visualizer/tryable.ts`), Накратко, Подовете на дъски: от мостра към атлас (`npm run visualizer:floors`), Примерните стаи, Проверка, Резултатът и „Моята стая“ (+3 more)

### Community 87 - "screenshots.ts"
Cohesion: 0.16
Nodes (5): main(), main(), main(), [phase = "current", ...paths], viewports

### Community 88 - "Отчет: прегледът на данните — решен без ръчен преглед"
Cohesion: 0.14
Nodes (13): `/admin-pregled`, Втори път: 2 явни грешки от 50, под прага, Допълнение, 5 декември: снимката печели пред името, Как се връща назад, Колко са приети по всеки начин, Накратко, Отклонения от макета, Отчет: прегледът на данните — решен без ръчен преглед (+5 more)

### Community 89 - "studio.test.ts"
Cohesion: 0.10
Nodes (30): findMaterial(), place(), make(), RoomStudio(), applyCorners(), choose(), inquiry(), leave() (+22 more)

### Community 90 - "Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9)"
Cohesion: 0.33
Nodes (5): 1. Supabase, 2. Brevo (имейлите), 3. Записване на ключовете, Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9), При пускането на живо (Фаза 6 и след нея)

### Community 91 - "rooms2.py"
Cohesion: 0.14
Nodes (29): accent_mat(), bed(), book(), bulb(), cushion(), dining_table(), drape(), floor_lamp() (+21 more)

### Community 92 - "Фаза 4 — визуализатор (само подове)"
Cohesion: 0.40
Nodes (4): Извън обхвата, Как работи (накратко), Стъпки, Фаза 4 — визуализатор (само подове)

### Community 93 - "catalog/search.ts"
Cohesion: 0.19
Nodes (15): everydayTones, everydayWords(), forms(), groupBySection(), normalize(), SearchHit, searchSeries(), smallWords (+7 more)

### Community 94 - "tarsene/page.tsx"
Cohesion: 0.14
Nodes (18): generateMetadata(), one(), Params, Props, SearchPage(), card(), href(), columns (+10 more)

### Community 95 - "own-photo.ts"
Cohesion: 0.06
Nodes (37): autoFloorMask(), below(), close(), defaultPoints(), inside(), lightDivisor(), lightMap(), MASK_OFF (+29 more)

### Community 104 - "tones-ai.ts"
Cohesion: 0.19
Nodes (12): AiTone, BATCHES, [cmd, arg], earlierMeasure(), exportBatches(), merge(), OUT, readJson() (+4 more)

### Community 105 - "leadSentence"
Cohesion: 0.40
Nodes (8): ALLOWED, cleanDescription(), cleanTags(), explainClasses(), leadSentence(), SLIP, textOf(), Д1. Останали единични технически означения (жаргон) и телефон/линкове в описанията

### Community 106 - "catalog/visualizer.ts"
Cohesion: 0.19
Nodes (10): FLOORS, ROOM_NAMES, ROOT, VisualizerFloor, plankMaterial(), FloorPlanks, FloorPoint, SampleRoom (+2 more)

### Community 107 - "Front.tsx"
Cohesion: 0.09
Nodes (26): PartTag, FanStrip, Concept, departments, proofIcons, FrontHero(), HeroStep, Props (+18 more)

### Community 108 - "Отчет: Фаза 5 — 3D къщата и страниците на помещенията"
Cohesion: 0.18
Nodes (10): Как работи 3D къщата, Какво не е направено или е под въпрос, Кои продукти са за коя стая (записано в DECISIONS.md), Колко тежи моделът и колко бързо се зарежда, Накратко, Отклонения от макета, Отчет: Фаза 5 — 3D къщата и страниците на помещенията, Проверки (+2 more)

### Community 109 - "Снимка на друг цвят — вероятна грешка в данните на стария сайт"
Cohesion: 0.33
Nodes (5): Comments, Как е решено засега, Какво да се направи, Снимка на друг цвят — вероятна грешка в данните на стария сайт, Списък

### Community 110 - "ort.wasm.min.mjs"
Cohesion: 0.07
Nodes (9): data(), ensureValid(), fetchModelAndCopyToWasmMemory(), getData(), gpuBuffer(), loadModel(), mlTensor(), reshape() (+1 more)

### Community 111 - "textures.mjs"
Cohesion: 0.17
Nodes (4): H, sharp, derived, sharp

### Community 112 - "ShowroomHome.tsx"
Cohesion: 0.11
Nodes (24): OffersPage(), options, Props, metadata, Page(), metadata, Page(), Footer() (+16 more)

### Community 113 - "Дребно (козметично, препоръчително или за следваща фаза)"
Cohesion: 0.20
Nodes (9): 1. Присъда по фази, 2. Резултати от техническите проверки, 3. Забележки по тежест, Д2. Проверени снимки с вградени значки и надписи в Баня, Врати и Визуализатор, Д3. Малки несъответствия в продуктовата страница и вратите, Д4. Бутонът „Отмяна“ във визуализатора се активира веднага след „Готово“ на 4-те точки, Д5. Пояснение за неработещо „на живо“ бутон „Вижте във вашата стая“ в Hero и скрити лениви картинки, Дребно (козметично, препоръчително или за следваща фаза) (+1 more)

### Community 114 - "slice-images.ts"
Cohesion: 0.25
Nodes (7): findSwatch(), Job, jobs, main(), OUT, ROOT, SRC

### Community 115 - "Reveal.tsx"
Cohesion: 0.28
Nodes (8): reached(), Reveal(), show(), К1. Глобалното търсене в горната лента води към страница „404“, К2. При връщане към началната страница секциите остават напълно невидими (бял екран), К3. Синтактична грешка в CSS чупи правилото за „намалено движение“ (`prefers-reduced-motion`), К4. На мобилната версия липсва лепкавата долна лента „Обадете се“ / „Към шоурума“, Критично (чупи работата на сайта или нарушава задължително правило)

### Community 116 - "Снимки с надписи, лога, чертежи"
Cohesion: 0.40
Nodes (4): Comments, Какво да се направи, Снимки с надписи, лога, чертежи, Списък

### Community 118 - "ref_node_fs"
Cohesion: 0.40
Nodes (5): dl(), get(), [kind, ...ids], UA, USED

### Community 119 - "catalog/types.ts"
Cohesion: 0.07
Nodes (29): SectionId, s(), v(), DiscoveryPick, series(), variant(), CatalogFile, CatalogResult (+21 more)

### Community 120 - "Фаза 5: 3D къщата и страниците на помещенията"
Cohesion: 0.33
Nodes (5): Две части, Договорът, Край на фазата, Проверка на качеството (DECISIONS Фаза 5 №5), Фаза 5: 3D къщата и страниците на помещенията

### Community 121 - "Важно (разваля удобството, данните или пречи на намирането)"
Cohesion: 0.22
Nodes (9): В1. Банята (5 501 продукта) трудно се филтрира по вид и няма филтър по покритие, В2. Размерите на плочките в Баня излизат в милиметри вместо в сантиметри (10× грешка), В3. Бутонът „Към продуктите“ в къщата на началната страница води към „404“, В5. Началната страница все още показва „Демо“ продукти и „Демо“ визуализатор вместо реалните, В6. Слаб контраст на текста върху снимката за визуализатора в мобилния каталог, В7. Визуализатор (собствена снимка): липсва предупреждение при снимка без под и преосветляване при много тъмна снимка, В8. Формата за запитване няма защита от автоматизиран спам (rate limit / honeypot), В9. 682 реда за ръчен преглед на данните все още не са попълнени (+1 more)

### Community 122 - "Фаза 2 — данните"
Cohesion: 0.29
Nodes (6): Готово, когато, Извън обхвата, Обхват, Решения (DECISIONS.md, Фаза 2), Фаза 2 — данните, Цел

### Community 123 - "studio-own.ts"
Cohesion: 0.11
Nodes (29): download(), onStroke(), coverage(), RawSegmentation, packMasks(), unpackMasks(), canSegment(), modelSize() (+21 more)

### Community 124 - "Предаване — край на сесията, Фаза 0 (2026-12-03)"
Cohesion: 0.33
Nodes (5): Какво има, Капани, Предаване — край на сесията, Фаза 0 (2026-12-03), Следващо (Фаза 1, след одобрение), Състояние

### Community 125 - "ref_node_path"
Cohesion: 0.18
Nodes (6): sharp@^0.35.6, sharp, view(), VIEWS, info, [room, draft]

### Community 126 - "pickSamples"
Cohesion: 0.29
Nodes (7): diversify(), htmlToText(), catHref(), pickSamples(), sampleScore(), sectionOf(), sectionOfItem()

### Community 127 - "ref_node_fs"
Cohesion: 0.17
Nodes (7): playwright@^1.65.2, playwright, palettes, run(), groups, [phase, origin = "http://localhost:3000"], preferredProduct

### Community 128 - "Редизайн на М2 Флорингс"
Cohesion: 0.07
Nodes (23): Каталог на М2 Флорингс, Три варианта, Визуализатор, Връщане към предишната версия, Използвани скилове, Какво направих, Локален преглед и публикуване, Намиране и сравняване на продукти (+15 more)

### Community 131 - "lib.py"
Cohesion: 0.11
Nodes (15): chair(), box(), curtain(), grid_plane(), _link(), quad(), soft_box(), sphere() (+7 more)

### Community 132 - "RoomStudio.tsx"
Cohesion: 0.13
Nodes (21): Fix, Props, StudioRoomInfo, StageHandle, change(), deleteProject(), openProjects(), readProject() (+13 more)

### Community 133 - "review.ts"
Cohesion: 0.13
Nodes (23): characteristicNames, durabilityLabels, materialLabels, moistureLabels, plankKindLabels, roomLabels, toneLabels, yesNo (+15 more)

### Community 134 - "SeriesView.tsx"
Cohesion: 0.18
Nodes (15): checks(), factRows(), n(), formatOf(), similar(), doorPhotoPositions, doorPortrait(), presentationFacts() (+7 more)

### Community 135 - "studio-catalog.ts"
Cohesion: 0.18
Nodes (15): GET(), Как работи в сайта, money(), priceText(), floorsFile(), visualizerFloors(), houseFloors(), cm() (+7 more)

### Community 136 - "StudioRenderer"
Cohesion: 0.18
Nodes (9): compile(), isData(), StudioRenderer, make(), bind(), mat(), pick(), u() (+1 more)

### Community 137 - "Front"
Cohesion: 0.16
Nodes (12): metadata, Page(), metadata, Page(), metadata, Page(), HomePage(), metadata (+4 more)

### Community 138 - "pomeshtenia/page.tsx"
Cohesion: 0.19
Nodes (12): metadata, Props, RoomsPage(), roomGroups, RoomPage, roomPages, roomPageText, defaultRoom (+4 more)

### Community 139 - "v"
Cohesion: 0.16
Nodes (15): ab(), bb(), cb(), lb(), Nb(), pb(), qa(), qb() (+7 more)

### Community 140 - "check-room-studio.mjs"
Cohesion: 0.23
Nodes (14): args, dist(), EXPECT, failed, fallbackFlow(), LOUNGE, only, ownPhotoFlow() (+6 more)

### Community 141 - "helper.ts"
Cohesion: 0.26
Nodes (12): roomTypeReason(), Check, checksFor(), HelperItem, helperResults(), rank(), tier(), tier() (+4 more)

### Community 142 - "fetch-images.mjs"
Cohesion: 0.18
Nodes (11): byId, cats, file(), first, FIXTURE_CATEGORIES, have(), OTHER, rest (+3 more)

### Community 143 - "rooms.py"
Cohesion: 0.26
Nodes (5): box(), cyl(), furniture_hol(), furniture_kuhnya(), furniture_spalnya()

### Community 144 - "StudioStage"
Cohesion: 0.26
Nodes (8): StudioStage(), boxDown(), boxMove(), brushDown(), brushMove(), paint(), toScene(), toGLScene()

### Community 145 - "audit-discovery.mjs"
Cohesion: 0.20
Nodes (4): categories, products, { series }, vars

### Community 147 - "loadSampleScene"
Cohesion: 0.33
Nodes (9): center(), facing(), floorMatrix(), keepMask(), loadImage(), loadSampleScene(), optional(), set() (+1 more)

### Community 148 - "Примерните стаи, второ поколение (`public/visualizer/rooms2/`)"
Cohesion: 0.25
Nodes (7): `room.json`, Как се правят, Примерните стаи, второ поколение (`public/visualizer/rooms2/`), Проверка, Слоевете (една и съща камера за всички), Стаите, Цвят и сметката за светлината

### Community 149 - "a"
Cohesion: 0.25
Nodes (8): a(), Aa(), Ba(), hb(), Ia(), ob(), Xa(), ya()

### Community 150 - "vizualizator/page.tsx"
Cohesion: 0.43
Nodes (6): itemId(), metadata, one(), Props, StudioPage(), studioRooms()

### Community 151 - "Намиране на продукт в М2 Флорингс"
Cohesion: 0.29
Nodes (6): Измерване в Playwright, Как се получават предложенията, Какво казват данните, Критерии за приемане, Намиране на продукт в М2 Флорингс, Сравнение на решенията

### Community 152 - "math"
Cohesion: 0.29
Nodes (4): camera(), gate_camera(), join(), group()

### Community 153 - "wa"
Cohesion: 0.29
Nodes (7): J(), Ka(), kc(), La(), Na(), wa(), a()

### Community 154 - "seg-worker.mjs"
Cohesion: 0.33
Nodes (6): download(), FILES, GROUP_OF, load(), MEAN, STD

### Community 155 - "rooms2/fetch-assets.mjs"
Cohesion: 0.38
Nodes (6): dl(), get(), [kind, ...ids], sleep(), UA, USED

### Community 156 - "VisualizerTeaser.tsx"
Cohesion: 0.40
Nodes (5): Img, TeaserFloor, VisualizerTeaser(), UploadIcon(), visualizerBlock

### Community 158 - "Преглед на началната страница на М2 Флорингс"
Cohesion: 0.40
Nodes (4): Посока, Преглед на началната страница на М2 Флорингс, Преди преработката, След преработката

### Community 159 - "exact-search.ts"
Cohesion: 0.80
Nodes (4): clean(), compact(), exactProduct(), modelFromName()

### Community 161 - "Фаза 2 — предаване (2026-12-03)"
Cohesion: 0.50
Nodes (3): За Фаза 3 (бележки от агентите и проверката), Команди, Фаза 2 — предаване (2026-12-03)

## Knowledge Gaps
- **9 isolated node(s):** `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)`, `In-browser floor segmentation (ONNX Runtime, public/visualizer/models)`, `Demo records (data/products.demo.json, categories.demo.json, isDemo)` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 921 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **61 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `HouseBlock.tsx`, `RoomStudio.tsx`, `package.json`, `SeriesView.tsx`, `Front`, `pomeshtenia/page.tsx`, `ArrowIcon`, `inquiry.ts`, `vizualizator/page.tsx`, `VisualizerTeaser.tsx`, `query.ts`, `[staya]/page.tsx`, `CategoryTree`, `tarsene/page.tsx`, `InteriorPage`, `dependencies`, `discovery.ts`, `Finder.tsx`, `tarsene/page.tsx`, `Front.tsx`, `ShowroomHome.tsx`, `Reveal.tsx`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **Are the 24 inferred relationships involving `ortWasmThreaded()` (e.g. with `ab()` and `bb()`) actually correct?**
  _`ortWasmThreaded()` has 24 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `catalog/types.ts` to `slugify`, `group.ts`, `decide-review.ts`, `catalog/rooms.ts`, `review.ts`, `tones.ts`, `package.json`, `leadSentence`, `inquiry.ts`, `room-geometry.ts`, `Finder.tsx`, `ref_node_path`, `studio.test.ts`, `catalog/search.ts`, `own-photo.ts`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Are the 62 inferred relationships involving `Oa()` (e.g. with `a()` and `ab()`) actually correct?**
  _`Oa()` has 62 INFERRED edges - model-reasoned connections that need verification._
- **Should `HouseBlock.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11956521739130435 - nodes in this community are weakly interconnected._