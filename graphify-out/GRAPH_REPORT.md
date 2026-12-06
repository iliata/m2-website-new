# Graph Report - m2-website-new  (2026-12-06)

## Corpus Check
- 372 files · ~3,777,735 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: (none) 3, .csv 2, .example 1)

## Summary
- 2488 nodes · 5825 edges · 166 communities (108 shown, 58 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 254 edges (avg confidence: 0.87)
- Token cost: 90,627 input · 0 output

## Graph Freshness
- Built from commit: `769e0c7d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)
- HouseBlock.tsx
- scrape.ts
- main
- package.json
- tones.ts
- home.ts
- Ticket Blocking and Frontier
- compilerOptions
- placement.ts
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
- parse.ts
- inquiry.ts
- ortWasmThreaded
- Точка по точка
- RoomStudio
- characteristics
- ai-enrichment
- tone-from-photo
- docs-graph-report
- 01-full-scrape.md
- 02-types-source.md
- 07-visualizer-slots.md
- 08-review-list.md
- fetch-maker-images.mjs
- CategoryTree
- ArrowIcon
- Фаза 3 — Намиране (спецификация)
- image-ops.ts
- PageBits.tsx
- decide-review.ts
- dependencies
- vitest
- Digest: Codex redesign as the base for polish (2026-12-06)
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
- projects.ts
- Finder.tsx
- Визуализаторът на стая
- icons.tsx
- Отчет: прегледът на данните — решен без ръчен преглед
- studio.test.ts
- Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9)
- rooms2.py
- Фаза 4 — визуализатор (само подове)
- catalog/search.ts
- build-catalog.ts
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
- editorial-parts.ts
- sravnenie/page.tsx
- Отчет: Фаза 5 — 3D къщата и страниците на помещенията
- Снимка на друг цвят — вероятна грешка в данните на стария сайт
- ort.wasm.min.mjs
- textures.mjs
- vitest
- Дребно (козметично, препоръчително или за следваща фаза)
- house/fetch-assets.mjs
- CatalogSource
- Снимки с надписи, лога, чертежи
- catalog/types.ts
- review-photo-captions.mjs
- Front.tsx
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
- tarsene/page.tsx
- proxy.ts
- SeriesView.tsx
- ai-batches.ts
- StudioRenderer
- Какво се промени и защо
- exact-search.ts
- v
- check-room-studio.mjs
- studio-catalog.ts
- fetch-images.mjs
- rooms.py
- shourum/page.tsx
- audit-discovery.mjs
- studio-scene.ts
- Примерните стаи, второ поколение (`public/visualizer/rooms2/`)
- a
- slugify
- Намиране на продукт в М2 Флорингс
- math
- wa
- seg-worker.mjs
- rooms2/fetch-assets.mjs
- visualizer/types.ts
- Comments
- Преглед на началната страница на М2 Флорингс
- next
- eslint
- postcss@^8.5.34
- swap
- typescript@^7.0.2
- vite@^8.4.1

## God Nodes (most connected - your core abstractions)
1. `ortWasmThreaded()` - 84 edges
2. `Oa()` - 64 edges
3. `ArrowIcon()` - 53 edges
4. `Header()` - 52 edges
5. `next` - 52 edges
6. `Series` - 49 edges
7. `Footer()` - 45 edges
8. `RoomStudio()` - 45 edges
9. `SeriesView()` - 42 edges
10. `CategoryTree` - 40 edges

## Surprising Connections (you probably didn't know these)
- `Изпълнение на Фаза 3 — уточнения и отклонения (2026-12-03)` --references--> `assignHomeCategory()`  [INFERRED]
  DECISIONS.md → lib/catalog/group.ts
- `Първият екран: втори опит (2026-12-06, след прегледа на собственика)` --references--> `shownCode()`  [INFERRED]
  DECISIONS.md → lib/catalog/presentation.ts
- `К1. Глобалното търсене в горната лента води към страница „404“` --references--> `CatalogSource`  [INFERRED]
  REVIEW-ANTIGRAVITY.md → lib/catalog/types.ts
- `Цел` --references--> `CatalogSource`  [INFERRED]
  .scratch/phase-2/spec.md → lib/catalog/types.ts
- `PRODUCT_LAYOUTS.md: layout per product type` --references--> `productLayout()`  [INFERRED]
  .scratch/polish/digest.md → lib/catalog/presentation.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Catalog sources implementing the CatalogSource contract** — integrations_catalogsource_contract, integrations_json_source, integrations_gensoft_source, integrations_composite_source, integrations_getcatalog_registry [EXTRACTED 1.00]
- **Visualizer product readiness pipeline** — integrations_product_visualizer_fields, integrations_isvisualizerready, integrations_onlyvisualizer_query, integrations_room_visualizer, integrations_demo_records [EXTRACTED 1.00]
- **Wayfinding ticket flow (map, blocking, frontier, claim/resolve)** — docs_agents_issue_tracker_map, docs_agents_issue_tracker_blocking, docs_agents_issue_tracker_frontier, docs_agents_issue_tracker_claim_resolve, docs_agents_issue_tracker_issue_file [EXTRACTED 1.00]

## Communities (166 total, 58 thin omitted)

### Community 0 - "M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)"
Cohesion: 0.07
Nodes (36): Action priority: showroom visit, phone, inquiry form (content/site.ts actions), Bulgarian UI, normal case, tabular digits, Not done now: admin panel, Gensoft integration, visualizer, AI agent, graphify knowledge graph usage rules, M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3), Section themes (data-theme dark/light/wine, data-section, SectionTheme component), Architecture Decision Records (docs/adr/), Domain Docs consumption guide (+28 more)

### Community 1 - "HouseBlock.tsx"
Cohesion: 0.13
Nodes (11): Guard, HouseBlock(), HouseCanvas, Stage, HouseApi, house3dText, FLOOR_CHANGE, LIGHT_SCENE_BELOW (+3 more)

### Community 2 - "scrape.ts"
Cohesion: 0.05
Nodes (36): Availability, args, ATTR_KEYS, BLOCK_TAGS, CACHE_DIR, CachedResponse, categories, DATA_DIR (+28 more)

### Community 3 - "main"
Cohesion: 0.19
Nodes (8): cleanHtml(), main(), mapLink(), resolveOld(), pathVariants(), safeDecode(), scrapePage(), sentenceCase()

### Community 4 - "package.json"
Cohesion: 0.10
Nodes (28): devDependencies, cheerio@^1.2.0, domhandler@^6.0.1, eslint-config-next@^16.5.0, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5, tsx@^4.23.15, @types/node@^26.6.11 (+20 more)

### Community 5 - "tones.ts"
Cohesion: 0.23
Nodes (12): RICH_SECTIONS, bandOf(), lin(), offWoodHue(), rgbToLab(), toneFromRgb(), cellRange(), DELAY_MS (+4 more)

### Community 6 - "home.ts"
Cohesion: 0.15
Nodes (11): brandsBlock, finderBlock, hero, newBlock, roomsBlock, sectionsBlock, showroomBlock, strengths (+3 more)

### Community 8 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 9 - "placement.ts"
Cohesion: 0.09
Nodes (43): placedOn(), takenBy(), fixturePlace(), widthFromName(), allowed(), at(), bestSpot(), box() (+35 more)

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
Cohesion: 0.11
Nodes (23): metadata, MyRoomPage(), InquiryForm(), MyRoomCount(), FormProduct, InquiryFields(), submit(), State (+15 more)

### Community 14 - "Решения"
Cohesion: 0.13
Nodes (14): 2026-12-03 — grill-me, Фаза 0 (общи решения), 2026-12-03 — grill-me, Фаза 2 (данните), 2026-12-03 — grill-me, Фаза 3 (намиране), 2026-12-03 — grill-me, Фаза 4 (визуализатор), 2026-12-03 — технически решения (Фаза 0, без въпрос към собственика), 2026-12-03 — Фаза 4: решения при изпълнението (без въпрос към собственика), 2026-12-04 — Поправки след независимия преглед (REVIEW-ANTIGRAVITY.md), 2026-12-05 — grill-me, Фаза 5 (3D къщата и страниците на помещенията) (+6 more)

### Community 16 - "Дизайн решения"
Cohesion: 0.22
Nodes (8): 2026-12-03 — Фаза 0: основа, 2026-12-03 — Фаза 1: дизайн система и начална страница, 2026-12-03 — Фаза 3: каталог, страница на серия, помощник, 2026-12-03 — Фаза 4: визуализатор (подове), „Моята стая“, запитвания, 2026-12-04 — Поправки след независимия преглед (REVIEW-ANTIGRAVITY.md), 2026-12-05 — Фаза 5: 3D къщата и страниците на помещенията, 2026-12-06 — Полиране: ветрилото на телефон, „Шоурум“, „За нас“, блог, Дизайн решения

### Community 26 - "3D къщата (Фаза 5)"
Cohesion: 0.25
Nodes (7): 3D къщата (Фаза 5), Бюджет, Как се прави моделът, Какво следва, Накратко, Проверката на качеството (решение 5), Файловете

### Community 27 - "text"
Cohesion: 0.29
Nodes (9): normKey(), parseAmount(), parseAvailability(), parseDate(), parsePrice(), readLdProduct(), scrapeBlog(), scrapeItem() (+1 more)

### Community 28 - "floors.ts"
Cohesion: 0.11
Nodes (30): at(), bestStrips(), detectPlanks(), endJoints(), findStrips(), Gray, layoutFrom(), median() (+22 more)

### Community 29 - "Фаза 1 — дизайн система и начална страница"
Cohesion: 0.29
Nodes (6): Готово, когато, Извън обхвата, Обхват, Правила за съдържанието, Фаза 1 — дизайн система и начална страница, Цел

### Community 30 - "query.ts"
Cohesion: 0.05
Nodes (67): CatalogFilters(), applyRange(), change(), select(), Facet, FacetPicker(), looks, swatches (+59 more)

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
Cohesion: 0.10
Nodes (32): ACCESSORY, ACRONYMS, brandFromDescription(), brandKey(), buildSeries(), cheaper(), cleanCollection(), collectionKey() (+24 more)

### Community 47 - "parse.ts"
Cohesion: 0.13
Nodes (25): BRAND_FIX, brandName(), CATEGORY_MATERIAL, colorNameFrom(), DURABILITY_ORDER, durabilityFrom(), formatFrom(), fromAc() (+17 more)

### Community 48 - "inquiry.ts"
Cohesion: 0.12
Nodes (19): POST(), BUCKET, env(), esc(), HONEYPOT, Inquiry, inquiryEmailHtml(), row() (+11 more)

### Community 49 - "ortWasmThreaded"
Cohesion: 0.07
Nodes (50): ortWasmThreaded(), ac(), $b(), bc(), cc(), db(), dc(), dd() (+42 more)

### Community 50 - "Точка по точка"
Cohesion: 0.08
Nodes (24): 10. В6 — текстът върху снимката на телефон, 11. В7 и Д4 — визуализаторът, 12. В8 — защита на запитванията, 13. Д2, Д1, Д3 — снимки, описания, варианти, 14. Правните адреси, 15. ESLint, 16. В9 — страницата за преглед на данните, 1. К3 — „намалено движение“ (+16 more)

### Community 51 - "RoomStudio"
Cohesion: 0.13
Nodes (19): findMaterial(), place(), make(), RoomStudio(), applyCorners(), boxDrag(), boxStep(), choose() (+11 more)

### Community 60 - "fetch-maker-images.mjs"
Cohesion: 0.06
Nodes (45): Roca: временно извън визуализатора (2026-12-06, кръг 4), Модели, Модели (мебели и растения), Направено от нас (без чужди права), Направено от нас (без чужди права), Примерните стаи на визуализатора, второ поколение (`public/visualizer/rooms2/`), Разпознаването на под и стени във визуализатора (`public/visualizer/seg/`), Санитария: снимки отпред от сайта на производителя (`public/visualizer/materials/fixture/`) (+37 more)

### Community 61 - "CategoryTree"
Cohesion: 0.14
Nodes (19): CategoryPage(), generateMetadata(), load(), Props, dynamicParams, generateMetadata(), Props, SectionPage() (+11 more)

### Community 62 - "ArrowIcon"
Cohesion: 0.16
Nodes (34): BlogPage(), date(), metadata, topic(), ArticlePage(), ContactsPage(), NotFound(), metadata (+26 more)

### Community 63 - "Фаза 3 — Намиране (спецификация)"
Cohesion: 0.22
Nodes (8): SEO, Адреси, Задачи, Каталог (по `catalog.html`), Не е в тази фаза, Помощник `/pomoshtnik`, Серия (по `product.html`), Фаза 3 — Намиране (спецификация)

### Community 64 - "image-ops.ts"
Cohesion: 0.07
Nodes (52): Своя снимка, apart(), baseLines(), blur3(), boxBlur(), fit(), floorWallBoundary(), grayscale() (+44 more)

### Community 65 - "PageBits.tsx"
Cohesion: 0.11
Nodes (23): metadata, metadata, icon(), AwayLink, MailIcon(), proofIcons, Day, DAY (+15 more)

### Community 66 - "decide-review.ts"
Cohesion: 0.07
Nodes (37): characteristicNames, answersCsv(), applyAnswers(), cell(), CharKey, HEAD, heatingLabels, label() (+29 more)

### Community 67 - "dependencies"
Cohesion: 0.17
Nodes (12): dependencies, next@^16.5.0, onnxruntime-web@^1.31.1, react@^19.3.1, react-dom@^19.3.1, @react-three/drei@^10.7.9, @react-three/fiber@^9.8.2, server-only@^0.0.1 (+4 more)

### Community 68 - "vitest"
Cohesion: 0.10
Nodes (30): durabilityLabels, moistureLabels, plankKindLabels, roomLabels, toneLabels, yesNo, RoomGroupId, roomTypeReason() (+22 more)

### Community 69 - "Digest: Codex redesign as the base for polish (2026-12-06)"
Cohesion: 0.10
Nodes (20): 1. Git, 2. What Codex built and why (doc by doc), 3. Current state: header, home, catalog, product page, 5. Test and quality commands, 6. The 10k-code-websites skill, 7. CLAUDE.md vs. Codex's design (the new design wins, so CLAUDE.md must change), 8. Open questions for the owner, CATALOG_PLAN.md (+12 more)

### Community 70 - "house.py"
Cohesion: 0.18
Nodes (29): asset(), backdrop(), ball(), banya(), books(), box(), build(), cyl() (+21 more)

### Community 71 - "tryable.ts"
Cohesion: 0.07
Nodes (41): backdrop(), backgroundFlood(), push(), Box, components(), contentBox(), CutoutCheck, cutoutCheck() (+33 more)

### Community 81 - "HouseCanvas.tsx"
Cohesion: 0.13
Nodes (18): atlasCache, BOXES, Controls, HouseCanvas(), loadAtlas(), Scene(), View, viewFor() (+10 more)

### Community 82 - "discovery.ts"
Cohesion: 0.09
Nodes (42): DiscoveryPage(), featuredRooms, metadata, Props, CompareButton(), choose(), CompareItem, CompareTray() (+34 more)

### Community 83 - "room-geometry.ts"
Cohesion: 0.08
Nodes (33): Props, StageHandle, apply(), homography(), invert(), mul(), Pt, scale() (+25 more)

### Community 84 - "projects.ts"
Cohesion: 0.17
Nodes (15): Spot, Taken, change(), deleteProject(), openProjects(), readProject(), SavedQuad, StudioProject (+7 more)

### Community 85 - "Finder.tsx"
Cohesion: 0.16
Nodes (17): HouseCanvasProps, finderDefaults, finderQuestions, NeedId, ToneId, defaultRoom, Room, RoomId (+9 more)

### Community 86 - "Визуализаторът на стая"
Cohesion: 0.18
Nodes (10): Визуализаторът на стая, Какво не е проверено и слабите места, Кои продукти се пробват (`npx tsx scripts/visualizer/tryable.ts`), Накратко, Подовете на дъски: от мостра към атлас (`npm run visualizer:floors`), Примерните стаи, Проверка, Резултатът и „Моята стая“ (+2 more)

### Community 87 - "icons.tsx"
Cohesion: 0.18
Nodes (16): departments, base(), ChevronIcon(), CloseIcon(), HeartIcon(), MenuIcon(), P, SearchIcon() (+8 more)

### Community 88 - "Отчет: прегледът на данните — решен без ръчен преглед"
Cohesion: 0.14
Nodes (13): `/admin-pregled`, Втори път: 2 явни грешки от 50, под прага, Допълнение, 5 декември: снимката печели пред името, Как се връща назад, Колко са приети по всеки начин, Накратко, Отклонения от макета, Отчет: прегледът на данните — решен без ръчен преглед (+5 more)

### Community 89 - "studio.test.ts"
Cohesion: 0.11
Nodes (36): Fix, Placed, Props, StudioRoomInfo, Mat3, quadPxToUnit(), rotatePlane(), StudioRoom (+28 more)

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
Cohesion: 0.20
Nodes (14): everydayTones, everydayWords(), forms(), normalize(), SearchHit, searchSeries(), smallWords, all (+6 more)

### Community 94 - "build-catalog.ts"
Cohesion: 0.09
Nodes (18): assignHomeCategory(), CollectionHint, answersFile, applied, bySection, categories, collectionHints, colorNames (+10 more)

### Community 95 - "own-photo.ts"
Cohesion: 0.13
Nodes (17): autoFloorMask(), below(), close(), defaultPoints(), inside(), lightDivisor(), lightMap(), MASK_OFF (+9 more)

### Community 104 - "tones-ai.ts"
Cohesion: 0.19
Nodes (12): AiTone, BATCHES, [cmd, arg], earlierMeasure(), exportBatches(), merge(), OUT, readJson() (+4 more)

### Community 105 - "leadSentence"
Cohesion: 0.44
Nodes (7): ALLOWED, cleanDescription(), cleanTags(), explainClasses(), leadSentence(), SLIP, textOf()

### Community 106 - "editorial-parts.ts"
Cohesion: 0.07
Nodes (29): date(), generateMetadata(), getPost(), Props, metadata, Page(), metadata, Page() (+21 more)

### Community 107 - "sravnenie/page.tsx"
Cohesion: 0.29
Nodes (7): ComparePage(), metadata, Props, InteriorPage(), compareEmpty, discoveryHref(), discoveryName()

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

### Community 112 - "vitest"
Cohesion: 0.21
Nodes (12): AiFact, applyEnrichment(), Key, merge(), SeriesFacts, series(), variant(), TonesFile (+4 more)

### Community 113 - "Дребно (козметично, препоръчително или за следваща фаза)"
Cohesion: 0.18
Nodes (11): 3. Забележки по тежест, Д1. Останали единични технически означения (жаргон) и телефон/линкове в описанията, Д2. Проверени снимки с вградени значки и надписи в Баня, Врати и Визуализатор, Д3. Малки несъответствия в продуктовата страница и вратите, Д4. Бутонът „Отмяна“ във визуализатора се активира веднага след „Готово“ на 4-те точки, Д5. Пояснение за неработещо „на живо“ бутон „Вижте във вашата стая“ в Hero и скрити лениви картинки, Дребно (козметично, препоръчително или за следваща фаза), К1. Глобалното търсене в горната лента води към страница „404“ (+3 more)

### Community 114 - "house/fetch-assets.mjs"
Cohesion: 0.40
Nodes (5): dl(), get(), [kind, ...ids], UA, USED

### Community 115 - "CatalogSource"
Cohesion: 0.22
Nodes (8): reached(), Reveal(), show(), 1. Присъда по фази, 2. Резултати от техническите проверки, 5. Готов списък със задачи за Claude Code (в ред за изпълнение), К2. При връщане към началната страница секциите остават напълно невидими (бял екран), Независим преглед на проекта М2 Флорингс (Фази 0–4)

### Community 116 - "Снимки с надписи, лога, чертежи"
Cohesion: 0.40
Nodes (4): Comments, Какво да се направи, Снимки с надписи, лога, чертежи, Списък

### Community 117 - "catalog/types.ts"
Cohesion: 0.07
Nodes (30): SectionConfig, SectionId, DiscoveryPick, HelperItem, CatalogFile, CatalogResult, clearanceIds, editorialPicks() (+22 more)

### Community 118 - "review-photo-captions.mjs"
Cohesion: 0.28
Nodes (8): found, require, ROOT, score(), { series }, sharp, urls, worker()

### Community 119 - "Front.tsx"
Cohesion: 0.11
Nodes (24): HomePage(), metadata, departments, Front(), proofIcons, spaced(), thousands(), Title() (+16 more)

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
Cohesion: 0.12
Nodes (26): onStroke(), RawSegmentation, packMasks(), unpackMasks(), canSegment(), modelSize(), SEG_BASE, SEG_BYTES (+18 more)

### Community 124 - "Предаване — край на сесията, Фаза 0 (2026-12-03)"
Cohesion: 0.20
Nodes (6): CatalogSource, Какво има, Капани, Предаване — край на сесията, Фаза 0 (2026-12-03), Следващо (Фаза 1, след одобрение), Състояние

### Community 125 - "ref_node_path"
Cohesion: 0.11
Nodes (13): sharp@^0.35.6, sharp, findSwatch(), Job, jobs, main(), OUT, ROOT (+5 more)

### Community 126 - "pickSamples"
Cohesion: 0.29
Nodes (7): diversify(), htmlToText(), catHref(), pickSamples(), sampleScore(), sectionOf(), sectionOfItem()

### Community 127 - "ref_node_fs"
Cohesion: 0.09
Nodes (12): playwright@^1.65.2, playwright, palettes, run(), main(), failures, widths, main() (+4 more)

### Community 128 - "Редизайн на М2 Флорингс"
Cohesion: 0.07
Nodes (23): Каталог на М2 Флорингс, Три варианта, Визуализатор, Връщане към предишната версия, Използвани скилове, Какво направих, Локален преглед и публикуване, Намиране и сравняване на продукти (+15 more)

### Community 131 - "lib.py"
Cohesion: 0.11
Nodes (15): chair(), box(), curtain(), grid_plane(), _link(), quad(), soft_box(), sphere() (+7 more)

### Community 132 - "tarsene/page.tsx"
Cohesion: 0.16
Nodes (15): metadata, Props, RoomsPage(), generateMetadata(), one(), Params, Props, SearchPage() (+7 more)

### Community 133 - "proxy.ts"
Cohesion: 0.29
Nodes (3): config, exact, patterns

### Community 134 - "SeriesView.tsx"
Cohesion: 0.07
Nodes (49): dynamicParams, generateMetadata(), Props, roomImage(), roomOf(), RoomPage(), VISUALIZER_ROOMS, card() (+41 more)

### Community 135 - "ai-batches.ts"
Cohesion: 0.25
Nodes (4): SeriesFactsFile, [cmd = "export", sizeArg], DIR, ROOT

### Community 136 - "StudioRenderer"
Cohesion: 0.11
Nodes (16): StudioStage(), boxDown(), boxMove(), brushDown(), brushMove(), paint(), toScene(), compile() (+8 more)

### Community 137 - "Какво се промени и защо"
Cohesion: 0.11
Nodes (17): Бележки от полирането (декември 2026), Ветрилото на телефон (трети кръг), Визуализатор, Горна лента и голямо меню (одобрени, не се пипат), Използвани skills, Какво се промени и защо, Каталози, Останалата начална страница (+9 more)

### Community 138 - "exact-search.ts"
Cohesion: 0.80
Nodes (4): clean(), compact(), exactProduct(), modelFromName()

### Community 139 - "v"
Cohesion: 0.16
Nodes (15): ab(), bb(), cb(), lb(), Nb(), pb(), qa(), qb() (+7 more)

### Community 140 - "check-room-studio.mjs"
Cohesion: 0.13
Nodes (25): anchor(), args, dist(), EXPECT, failed, fallbackFlow(), LAMP, LOUNGE (+17 more)

### Community 141 - "studio-catalog.ts"
Cohesion: 0.08
Nodes (35): GET(), OffersPage(), options, Props, generateMetadata(), load(), one(), Props (+27 more)

### Community 142 - "fetch-images.mjs"
Cohesion: 0.18
Nodes (11): byId, cats, file(), first, FIXTURE_CATEGORIES, have(), OTHER, rest (+3 more)

### Community 143 - "rooms.py"
Cohesion: 0.26
Nodes (5): box(), cyl(), furniture_hol(), furniture_kuhnya(), furniture_spalnya()

### Community 144 - "shourum/page.tsx"
Cohesion: 0.10
Nodes (21): display, font, metadata, RootLayout(), viewport, departments, metadata, ShowroomPage() (+13 more)

### Community 145 - "audit-discovery.mjs"
Cohesion: 0.20
Nodes (4): categories, products, { series }, vars

### Community 147 - "studio-scene.ts"
Cohesion: 0.10
Nodes (34): BaseLine, coverage(), LightMap, lightTint(), RoomMasks, PlaceScene, placeScene(), cameraFromHorizon() (+26 more)

### Community 148 - "Примерните стаи, второ поколение (`public/visualizer/rooms2/`)"
Cohesion: 0.25
Nodes (7): `room.json`, Как се правят, Примерните стаи, второ поколение (`public/visualizer/rooms2/`), Проверка, Слоевете (една и съща камера за всички), Стаите, Цвят и сметката за светлината

### Community 149 - "a"
Cohesion: 0.25
Nodes (8): a(), Aa(), Ba(), hb(), Ia(), ob(), Xa(), ya()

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

### Community 156 - "visualizer/types.ts"
Cohesion: 0.38
Nodes (5): HouseFloor, HouseRoomBox, FloorPlanks, FloorPoint, SampleRoom

### Community 157 - "Comments"
Cohesion: 0.40
Nodes (4): hintFitsName(), words(), Comments, series-grouping

### Community 158 - "Преглед на началната страница на М2 Флорингс"
Cohesion: 0.40
Nodes (4): Посока, Преглед на началната страница на М2 Флорингс, Преди преработката, След преработката

### Community 159 - "next"
Cohesion: 0.12
Nodes (12): itemId(), metadata, one(), Props, StudioPage(), Props, columns, SectionHead() (+4 more)

## Knowledge Gaps
- **9 isolated node(s):** `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)`, `In-browser floor segmentation (ONNX Runtime, public/visualizer/models)`, `Demo records (data/products.demo.json, categories.demo.json, isDemo)` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 978 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **58 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `HouseBlock.tsx`, `tarsene/page.tsx`, `package.json`, `SeriesView.tsx`, `proxy.ts`, `studio-catalog.ts`, `inquiry.ts`, `shourum/page.tsx`, `query.ts`, `CategoryTree`, `ArrowIcon`, `PageBits.tsx`, `dependencies`, `discovery.ts`, `icons.tsx`, `studio.test.ts`, `editorial-parts.ts`, `sravnenie/page.tsx`, `CatalogSource`, `Front.tsx`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Are the 24 inferred relationships involving `ortWasmThreaded()` (e.g. with `ab()` and `bb()`) actually correct?**
  _`ortWasmThreaded()` has 24 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `vitest` to `package.json`, `tones.ts`, `SeriesView.tsx`, `placement.ts`, `slugify`, `query.ts`, `group.ts`, `parse.ts`, `inquiry.ts`, `decide-review.ts`, `vitest`, `room-geometry.ts`, `Finder.tsx`, `studio.test.ts`, `catalog/search.ts`, `own-photo.ts`, `leadSentence`, `catalog/types.ts`, `ref_node_path`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Are the 62 inferred relationships involving `Oa()` (e.g. with `a()` and `ab()`) actually correct?**
  _`Oa()` has 62 INFERRED edges - model-reasoned connections that need verification._
- **Should `HouseBlock.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12857142857142856 - nodes in this community are weakly interconnected._