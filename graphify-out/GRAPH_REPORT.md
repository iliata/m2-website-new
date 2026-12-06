# Graph Report - m2-website-new  (2026-12-06)

## Corpus Check
- 379 files · ~3,797,914 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: (none) 3, .csv 2, .example 1)

## Summary
- 2531 nodes · 5942 edges · 171 communities (117 shown, 54 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 262 edges (avg confidence: 0.87)
- Token cost: 90,627 input · 0 output

## Graph Freshness
- Built from commit: `30d4f8ed`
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
- SeriesView.tsx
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
- image-ops.ts
- ortWasmThreaded
- Точка по точка
- MyRoomView.tsx
- characteristics
- ai-enrichment
- tone-from-photo
- docs-graph-report
- 01-full-scrape.md
- 02-types-source.md
- 07-visualizer-slots.md
- 08-review-list.md
- fetch-maker-images.mjs
- [series]/page.tsx
- Header
- Фаза 3 — Намиране (спецификация)
- room-geometry.ts
- editorial-parts.ts
- decide-review.ts
- dependencies
- catalog/search.ts
- SectionStage.tsx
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
- pomoshtnik/page.tsx
- studio-types.ts
- catalog.ts
- Finder.tsx
- Визуализаторът на стая
- Header.tsx
- Отчет: прегледът на данните — решен без ръчен преглед
- RoomStudio.tsx
- Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9)
- rooms2.py
- Фаза 4 — визуализатор (само подове)
- InquiryFields.tsx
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
- CategoryTree
- Дребно (козметично, препоръчително или за следваща фаза)
- catalog/discovery.ts
- Отчет: Фаза 5 — 3D къщата и страниците на помещенията
- Снимка на друг цвят — вероятна грешка в данните на стария сайт
- ort.wasm.min.mjs
- textures.mjs
- PageBits.tsx
- Reveal.tsx
- RoomStudio
- Важно (разваля удобството, данните или пречи на намирането)
- Снимки с надписи, лога, чертежи
- catalog/types.ts
- retail-content.ts
- Front.tsx
- Фаза 5: 3D къщата и страниците на помещенията
- slice-images.ts
- review-photo-captions.mjs
- studio-own.ts
- Фаза 2 — данните
- ref_node_path
- pickSamples
- ref_node_fs
- Редизайн на М2 Флорингс
- 03-mostra-snimka-na-staya.md
- 04-proverka-na-istinski-ustroystva.md
- lib.py
- CatalogSource
- proxy.ts
- [staya]/page.tsx
- Предаване — край на сесията, Фаза 0 (2026-12-03)
- StudioRenderer
- Какво се промени и защо
- pathOf
- v
- check-room-studio.mjs
- shourum/page.tsx
- fetch-images.mjs
- rooms.py
- tarsene/page.tsx
- audit-discovery.mjs
- Фаза 2 — предаване (2026-12-03)
- Примерните стаи, второ поколение (`public/visualizer/rooms2/`)
- a
- next
- Намиране на продукт в М2 Флорингс
- math
- wa
- seg-worker.mjs
- rooms2/fetch-assets.mjs
- pomeshtenia/page.tsx
- Comments
- Преглед на началната страница на М2 Флорингс
- projects.ts
- inquiry.test.ts
- planks.ts
- swap
- Variant
- CompareControls.tsx
- layout.tsx
- ai-batches.ts
- vitest
- house/fetch-assets.mjs
- exact-search.ts

## God Nodes (most connected - your core abstractions)
1. `ortWasmThreaded()` - 84 edges
2. `Oa()` - 64 edges
3. `Header()` - 54 edges
4. `ArrowIcon()` - 53 edges
5. `next` - 53 edges
6. `Series` - 50 edges
7. `Footer()` - 47 edges
8. `RoomStudio()` - 45 edges
9. `SeriesView()` - 42 edges
10. `CategoryTree` - 41 edges

## Surprising Connections (you probably didn't know these)
- `Пети кръг: снимките на плочките и душ частите` --references--> `isShowerPart()`  [INFERRED]
  CLAUDE_POLISH_NOTES.md → lib/catalog/bath.ts
- `Изпълнение на Фаза 3 — уточнения и отклонения (2026-12-03)` --references--> `assignHomeCategory()`  [INFERRED]
  DECISIONS.md → lib/catalog/group.ts
- `К1. Глобалното търсене в горната лента води към страница „404“` --references--> `CatalogSource`  [INFERRED]
  REVIEW-ANTIGRAVITY.md → lib/catalog/types.ts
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

## Communities (171 total, 54 thin omitted)

### Community 0 - "M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)"
Cohesion: 0.07
Nodes (36): Action priority: showroom visit, phone, inquiry form (content/site.ts actions), Bulgarian UI, normal case, tabular digits, Not done now: admin panel, Gensoft integration, visualizer, AI agent, graphify knowledge graph usage rules, M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3), Section themes (data-theme dark/light/wine, data-section, SectionTheme component), Architecture Decision Records (docs/adr/), Domain Docs consumption guide (+28 more)

### Community 1 - "HouseBlock.tsx"
Cohesion: 0.13
Nodes (11): Guard, HouseBlock(), HouseCanvas, Stage, HouseApi, house3dText, FLOOR_CHANGE, LIGHT_SCENE_BELOW (+3 more)

### Community 2 - "scrape.ts"
Cohesion: 0.05
Nodes (37): Availability, Price, args, ATTR_KEYS, BLOCK_TAGS, CACHE_DIR, CachedResponse, categories (+29 more)

### Community 3 - "main"
Cohesion: 0.21
Nodes (7): main(), mapLink(), resolveOld(), pathVariants(), safeDecode(), scrapePage(), sentenceCase()

### Community 4 - "package.json"
Cohesion: 0.09
Nodes (32): devDependencies, eslint@^9.39.5, eslint-config-next@^16.5.0, postcss@^8.5.34, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5, tsx@^4.23.15, @types/node@^26.6.11 (+24 more)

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
Cohesion: 0.08
Nodes (48): place(), boxStep(), choose(), placedOn(), takenBy(), Своя снимка, fixturePlace(), widthFromName() (+40 more)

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
Cohesion: 0.15
Nodes (16): POST(), BUCKET, env(), esc(), HONEYPOT, Inquiry, inquiryEmailHtml(), row() (+8 more)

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
Cohesion: 0.25
Nodes (10): cleanHtml(), normKey(), parseAmount(), parseAvailability(), parseDate(), parsePrice(), readLdProduct(), scrapeBlog() (+2 more)

### Community 28 - "floors.ts"
Cohesion: 0.15
Nodes (16): Gray, pieces(), build(), DATA, deltaE(), lab(), lin(), main() (+8 more)

### Community 29 - "Фаза 1 — дизайн система и начална страница"
Cohesion: 0.29
Nodes (6): Готово, когато, Извън обхвата, Обхват, Правила за съдържанието, Фаза 1 — дизайн система и начална страница, Цел

### Community 30 - "query.ts"
Cohesion: 0.07
Nodes (50): appearance(), FINISH_IDS, FINISH_RULES, finishGroup(), finishOf(), isShowerPart(), SHOWERS_CATEGORY, s() (+42 more)

### Community 31 - "Данните"
Cohesion: 0.20
Nodes (10): AI обогатяване (Фаза 2) — в Claude Code, НЕ през API, Данните, Известни особености, Моделът „Серия → Варианти“ (`lib/catalog/types.ts`), Откъде идват, Правила за агента (входът: една серия = slug, name, material, known, description, variants), Решаване на прегледа без ръчен преглед (2026-12-04/05), Състояние към 2026-12-03 (Фаза 2, пълно изтегляне) (+2 more)

### Community 32 - "Предаване — Фаза 1 (дизайн система и начална страница)"
Cohesion: 0.33
Nodes (5): Връзки към още несъществуващи страници (идват по-късно), Какво има, Предаване — Фаза 1 (дизайн система и начална страница), Проверено, Следващо

### Community 33 - "SeriesView.tsx"
Cohesion: 0.11
Nodes (31): sitemap(), CatalogView(), checks(), factRows(), n(), SeriesView(), formatOf(), similar() (+23 more)

### Community 34 - "group.ts"
Cohesion: 0.11
Nodes (31): SectionId, ACCESSORY, ACRONYMS, brandFromDescription(), brandKey(), buildSeries(), cheaper(), cleanCollection() (+23 more)

### Community 47 - "parse.ts"
Cohesion: 0.13
Nodes (25): BRAND_FIX, brandName(), CATEGORY_MATERIAL, colorNameFrom(), DURABILITY_ORDER, durabilityFrom(), formatFrom(), fromAc() (+17 more)

### Community 48 - "image-ops.ts"
Cohesion: 0.07
Nodes (44): Пети кръг: разделите със свой характер, помощникът, сравнението и визуализаторът, apart(), BaseLine, blur3(), boxBlur(), convexHull(), guidedFilter(), LampArea (+36 more)

### Community 49 - "ortWasmThreaded"
Cohesion: 0.07
Nodes (50): ortWasmThreaded(), ac(), $b(), bc(), cc(), db(), dc(), dd() (+42 more)

### Community 50 - "Точка по точка"
Cohesion: 0.08
Nodes (24): 10. В6 — текстът върху снимката на телефон, 11. В7 и Д4 — визуализаторът, 12. В8 — защита на запитванията, 13. Д2, Д1, Д3 — снимки, описания, варианти, 14. Правните адреси, 15. ESLint, 16. В9 — страницата за преглед на данните, 1. К3 — „намалено движение“ (+16 more)

### Community 51 - "MyRoomView.tsx"
Cohesion: 0.18
Nodes (14): MyRoomCount(), MyRoomView(), myRoomText, myRoomSteps, cache, EMPTY, MAX_PICTURES, MyRoom (+6 more)

### Community 60 - "fetch-maker-images.mjs"
Cohesion: 0.06
Nodes (46): Roca: временно извън визуализатора (2026-12-06, кръг 4), Другите марки: същият преглед на ъгъла (2026-12-06, кръг 5), Модели, Модели (мебели и растения), Направено от нас (без чужди права), Направено от нас (без чужди права), Примерните стаи на визуализатора, второ поколение (`public/visualizer/rooms2/`), Разпознаването на под и стени във визуализатора (`public/visualizer/seg/`) (+38 more)

### Community 61 - "[series]/page.tsx"
Cohesion: 0.14
Nodes (20): generateMetadata(), load(), one(), Props, SeriesPage(), ALLOWED, cleanDescription(), cleanTags() (+12 more)

### Community 62 - "Header"
Cohesion: 0.14
Nodes (35): BlogPage(), date(), metadata, topic(), ArticlePage(), date(), generateMetadata(), getPost() (+27 more)

### Community 63 - "Фаза 3 — Намиране (спецификация)"
Cohesion: 0.22
Nodes (8): SEO, Адреси, Задачи, Каталог (по `catalog.html`), Не е в тази фаза, Помощник `/pomoshtnik`, Серия (по `product.html`), Фаза 3 — Намиране (спецификация)

### Community 64 - "room-geometry.ts"
Cohesion: 0.09
Nodes (46): baseLines(), coverage(), fit(), floorWallBoundary(), grayscale(), maskTop(), straighten(), wallColumns() (+38 more)

### Community 65 - "editorial-parts.ts"
Cohesion: 0.14
Nodes (18): metadata, Page(), metadata, Page(), docMetadata(), DocPage(), docs, docPage (+10 more)

### Community 66 - "decide-review.ts"
Cohesion: 0.07
Nodes (37): characteristicNames, answersCsv(), applyAnswers(), cell(), CharKey, HEAD, heatingLabels, label() (+29 more)

### Community 67 - "dependencies"
Cohesion: 0.22
Nodes (9): dependencies, next@^16.5.0, react@^19.3.1, react-dom@^19.3.1, @react-three/drei@^10.7.9, @react-three/fiber@^9.8.2, react-dom, @react-three/drei (+1 more)

### Community 68 - "catalog/search.ts"
Cohesion: 0.18
Nodes (15): roomThe, everydayTones, everydayWords(), forms(), normalize(), SearchHit, searchSeries(), smallWords (+7 more)

### Community 69 - "SectionStage.tsx"
Cohesion: 0.17
Nodes (14): COLS(), COUNT, Kind, KIND, ROOTS, SectionStage(), spaced(), spread() (+6 more)

### Community 70 - "house.py"
Cohesion: 0.18
Nodes (29): asset(), backdrop(), ball(), banya(), books(), box(), build(), cyl() (+21 more)

### Community 71 - "tryable.ts"
Cohesion: 0.07
Nodes (41): backdrop(), backgroundFlood(), push(), Box, components(), contentBox(), CutoutCheck, cutoutCheck() (+33 more)

### Community 81 - "HouseCanvas.tsx"
Cohesion: 0.10
Nodes (24): atlasCache, BOXES, Controls, HouseCanvas(), HouseCanvasProps, loadAtlas(), Scene(), View (+16 more)

### Community 82 - "pomoshtnik/page.tsx"
Cohesion: 0.08
Nodes (47): GET(), css(), DiscoveryPage(), featuredRooms, metadata, no(), Props, ComparePage() (+39 more)

### Community 83 - "studio-types.ts"
Cohesion: 0.09
Nodes (33): Props, StageHandle, apply(), homography(), invert(), Mat3, mul(), Pt (+25 more)

### Community 84 - "catalog.ts"
Cohesion: 0.10
Nodes (27): CatalogFilters(), applyRange(), change(), select(), Facet, FacetPicker(), looks, swatches (+19 more)

### Community 85 - "Finder.tsx"
Cohesion: 0.23
Nodes (12): finderDefaults, finderQuestions, NeedId, ToneId, RoomId, DiscoveryChoice, HelperAnswers, FinderAnswers (+4 more)

### Community 86 - "Визуализаторът на стая"
Cohesion: 0.18
Nodes (10): Визуализаторът на стая, Какво не е проверено и слабите места, Кои продукти се пробват (`npx tsx scripts/visualizer/tryable.ts`), Накратко, Подовете на дъски: от мостра към атлас (`npm run visualizer:floors`), Примерните стаи, Проверка, Резултатът и „Моята стая“ (+2 more)

### Community 87 - "Header.tsx"
Cohesion: 0.22
Nodes (13): base(), ChevronIcon(), CloseIcon(), HeartIcon(), MenuIcon(), P, SearchIcon(), UploadIcon() (+5 more)

### Community 88 - "Отчет: прегледът на данните — решен без ръчен преглед"
Cohesion: 0.14
Nodes (13): `/admin-pregled`, Втори път: 2 явни грешки от 50, под прага, Допълнение, 5 декември: снимката печели пред името, Как се връща назад, Колко са приети по всеки начин, Накратко, Отклонения от макета, Отчет: прегледът на данните — решен без ръчен преглед (+5 more)

### Community 89 - "RoomStudio.tsx"
Cohesion: 0.10
Nodes (36): Fix, Placed, Props, StudioRoomInfo, quadPxToUnit(), rotatePlane(), applyMaterial(), buildItems() (+28 more)

### Community 90 - "Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9)"
Cohesion: 0.33
Nodes (5): 1. Supabase, 2. Brevo (имейлите), 3. Записване на ключовете, Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9), При пускането на живо (Фаза 6 и след нея)

### Community 91 - "rooms2.py"
Cohesion: 0.14
Nodes (29): accent_mat(), bed(), book(), bulb(), cushion(), dining_table(), drape(), floor_lamp() (+21 more)

### Community 92 - "Фаза 4 — визуализатор (само подове)"
Cohesion: 0.40
Nodes (4): Извън обхвата, Как работи (накратко), Стъпки, Фаза 4 — визуализатор (само подове)

### Community 93 - "InquiryFields.tsx"
Cohesion: 0.27
Nodes (8): InquiryForm(), FormProduct, InquiryFields(), submit(), State, inquiryText, MAX_INQUIRY_PICTURES, shownCode()

### Community 94 - "build-catalog.ts"
Cohesion: 0.09
Nodes (19): TonesFile, assignHomeCategory(), CollectionHint, answersFile, applied, bySection, categories, collectionHints (+11 more)

### Community 95 - "own-photo.ts"
Cohesion: 0.06
Nodes (37): autoFloorMask(), below(), close(), defaultPoints(), inside(), lightDivisor(), lightMap(), MASK_OFF (+29 more)

### Community 104 - "tones-ai.ts"
Cohesion: 0.19
Nodes (12): AiTone, BATCHES, [cmd, arg], earlierMeasure(), exportBatches(), merge(), OUT, readJson() (+4 more)

### Community 105 - "CategoryTree"
Cohesion: 0.09
Nodes (28): CategoryPage(), generateMetadata(), load(), Props, dynamicParams, generateMetadata(), Props, SectionPage() (+20 more)

### Community 106 - "Дребно (козметично, препоръчително или за следваща фаза)"
Cohesion: 0.33
Nodes (6): 3. Забележки по тежест, Д2. Проверени снимки с вградени значки и надписи в Баня, Врати и Визуализатор, Д3. Малки несъответствия в продуктовата страница и вратите, Д4. Бутонът „Отмяна“ във визуализатора се активира веднага след „Готово“ на 4-те точки, Д5. Пояснение за неработещо „на живо“ бутон „Вижте във вашата стая“ в Hero и скрити лениви картинки, Дребно (козметично, препоръчително или за следваща фаза)

### Community 107 - "catalog/discovery.ts"
Cohesion: 0.13
Nodes (20): bathKinds, comparisonDetails(), discoveryLimit, discoveryMaterial(), discoverySize(), displayFamily(), floorAccessories, floorNames (+12 more)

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

### Community 112 - "PageBits.tsx"
Cohesion: 0.15
Nodes (16): departments, metadata, spaced(), AwayLink, MailIcon(), proofIcons, sections, aboutPage (+8 more)

### Community 113 - "Reveal.tsx"
Cohesion: 0.28
Nodes (8): reached(), Reveal(), show(), К1. Глобалното търсене в горната лента води към страница „404“, К2. При връщане към началната страница секциите остават напълно невидими (бял екран), К3. Синтактична грешка в CSS чупи правилото за „намалено движение“ (`prefers-reduced-motion`), К4. На мобилната версия липсва лепкавата долна лента „Обадете се“ / „Към шоурума“, Критично (чупи работата на сайта или нарушава задължително правило)

### Community 114 - "RoomStudio"
Cohesion: 0.13
Nodes (14): findMaterial(), make(), RoomStudio(), applyCorners(), boxDrag(), download(), inquiry(), leave() (+6 more)

### Community 115 - "Важно (разваля удобството, данните или пречи на намирането)"
Cohesion: 0.22
Nodes (9): В1. Банята (5 501 продукта) трудно се филтрира по вид и няма филтър по покритие, В2. Размерите на плочките в Баня излизат в милиметри вместо в сантиметри (10× грешка), В3. Бутонът „Към продуктите“ в къщата на началната страница води към „404“, В5. Началната страница все още показва „Демо“ продукти и „Демо“ визуализатор вместо реалните, В6. Слаб контраст на текста върху снимката за визуализатора в мобилния каталог, В7. Визуализатор (собствена снимка): липсва предупреждение при снимка без под и преосветляване при много тъмна снимка, В8. Формата за запитване няма защита от автоматизиран спам (rate limit / honeypot), В9. 682 реда за ръчен преглед на данните все още не са попълнени (+1 more)

### Community 116 - "Снимки с надписи, лога, чертежи"
Cohesion: 0.40
Nodes (4): Comments, Какво да се направи, Снимки с надписи, лога, чертежи, Списък

### Community 117 - "catalog/types.ts"
Cohesion: 0.07
Nodes (41): durabilityLabels, materialLabels, moistureLabels, plankKindLabels, roomLabels, toneLabels, yesNo, RoomGroupId (+33 more)

### Community 118 - "retail-content.ts"
Cohesion: 0.13
Nodes (12): Brand, BrandGroup, allowed, cleanUrl(), editorialPaths, legacy, server-only@^0.0.1, cheerio@^1.2.0 (+4 more)

### Community 119 - "Front.tsx"
Cohesion: 0.10
Nodes (25): HomePage(), metadata, departments, Front(), proofIcons, spaced(), thousands(), Title() (+17 more)

### Community 120 - "Фаза 5: 3D къщата и страниците на помещенията"
Cohesion: 0.33
Nodes (5): Две части, Договорът, Край на фазата, Проверка на качеството (DECISIONS Фаза 5 №5), Фаза 5: 3D къщата и страниците на помещенията

### Community 121 - "slice-images.ts"
Cohesion: 0.25
Nodes (7): findSwatch(), Job, jobs, main(), OUT, ROOT, SRC

### Community 122 - "review-photo-captions.mjs"
Cohesion: 0.28
Nodes (8): found, require, ROOT, score(), { series }, sharp, urls, worker()

### Community 123 - "studio-own.ts"
Cohesion: 0.12
Nodes (26): onStroke(), RawSegmentation, packMasks(), unpackMasks(), canSegment(), modelSize(), SEG_BASE, SEG_BYTES (+18 more)

### Community 124 - "Фаза 2 — данните"
Cohesion: 0.29
Nodes (6): Готово, когато, Извън обхвата, Обхват, Решения (DECISIONS.md, Фаза 2), Фаза 2 — данните, Цел

### Community 125 - "ref_node_path"
Cohesion: 0.12
Nodes (11): sharp@^0.35.6, sharp, { crops }, force, require, ROOT, sharp, view() (+3 more)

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

### Community 132 - "CatalogSource"
Cohesion: 0.20
Nodes (6): CatalogSource, 1. Присъда по фази, 2. Резултати от техническите проверки, 4. Какво е направено добре (да не се разваля при поправките), 5. Готов списък със задачи за Claude Code (в ред за изпълнение), Независим преглед на проекта М2 Флорингс (Фази 0–4)

### Community 133 - "proxy.ts"
Cohesion: 0.29
Nodes (3): config, exact, patterns

### Community 134 - "[staya]/page.tsx"
Cohesion: 0.14
Nodes (16): dynamicParams, generateMetadata(), Props, roomImage(), roomOf(), RoomPage(), VISUALIZER_ROOMS, card() (+8 more)

### Community 135 - "Предаване — край на сесията, Фаза 0 (2026-12-03)"
Cohesion: 0.33
Nodes (5): Какво има, Капани, Предаване — край на сесията, Фаза 0 (2026-12-03), Следващо (Фаза 1, след одобрение), Състояние

### Community 136 - "StudioRenderer"
Cohesion: 0.11
Nodes (17): StudioStage(), boxDown(), boxMove(), brushDown(), brushMove(), paint(), toScene(), compile() (+9 more)

### Community 137 - "Какво се промени и защо"
Cohesion: 0.11
Nodes (18): Бележки от полирането (декември 2026), Ветрилото на телефон (трети кръг), Визуализатор, Горна лента и голямо меню (одобрени, не се пипат), Използвани skills, Какво се промени и защо, Каталози, Останалата начална страница (+10 more)

### Community 138 - "pathOf"
Cohesion: 0.53
Nodes (6): collectTileImages(), crawlCategory(), addItems(), parseNav(), walk(), pathOf()

### Community 139 - "v"
Cohesion: 0.16
Nodes (15): ab(), bb(), cb(), lb(), Nb(), pb(), qa(), qb() (+7 more)

### Community 140 - "check-room-studio.mjs"
Cohesion: 0.12
Nodes (26): anchor(), args, dist(), EXPECT, failed, fallbackFlow(), LAMP, LOUNGE (+18 more)

### Community 141 - "shourum/page.tsx"
Cohesion: 0.10
Nodes (29): ContactsPage(), metadata, metadata, MyRoomPage(), departments, metadata, spaced(), metadata (+21 more)

### Community 142 - "fetch-images.mjs"
Cohesion: 0.18
Nodes (11): byId, cats, file(), first, FIXTURE_CATEGORIES, have(), OTHER, rest (+3 more)

### Community 143 - "rooms.py"
Cohesion: 0.26
Nodes (5): box(), cyl(), furniture_hol(), furniture_kuhnya(), furniture_spalnya()

### Community 144 - "tarsene/page.tsx"
Cohesion: 0.15
Nodes (14): generateMetadata(), one(), Params, Props, SearchPage(), footerColumns, legalLinks, mainNav (+6 more)

### Community 145 - "audit-discovery.mjs"
Cohesion: 0.20
Nodes (4): categories, products, { series }, vars

### Community 147 - "Фаза 2 — предаване (2026-12-03)"
Cohesion: 0.40
Nodes (4): За Фаза 3 (бележки от агентите и проверката), Какво има, Команди, Фаза 2 — предаване (2026-12-03)

### Community 148 - "Примерните стаи, второ поколение (`public/visualizer/rooms2/`)"
Cohesion: 0.25
Nodes (7): `room.json`, Как се правят, Примерните стаи, второ поколение (`public/visualizer/rooms2/`), Проверка, Слоевете (една и съща камера за всички), Стаите, Цвят и сметката за светлината

### Community 149 - "a"
Cohesion: 0.25
Nodes (8): a(), Aa(), Ba(), hb(), Ia(), ob(), Xa(), ya()

### Community 150 - "next"
Cohesion: 0.12
Nodes (11): OffersPage(), options, Props, Props, columns, Logo(), InteriorPage(), ProductEdit() (+3 more)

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

### Community 156 - "pomeshtenia/page.tsx"
Cohesion: 0.19
Nodes (12): metadata, Props, RoomsPage(), JsonLd(), roomGroups, RoomPage, roomPages, roomPageText (+4 more)

### Community 157 - "Comments"
Cohesion: 0.40
Nodes (4): hintFitsName(), words(), Comments, series-grouping

### Community 158 - "Преглед на началната страница на М2 Флорингс"
Cohesion: 0.40
Nodes (4): Посока, Преглед на началната страница на М2 Флорингс, Преди преработката, След преработката

### Community 159 - "projects.ts"
Cohesion: 0.17
Nodes (15): Spot, Taken, change(), deleteProject(), openProjects(), readProject(), SavedQuad, StudioProject (+7 more)

### Community 161 - "planks.ts"
Cohesion: 0.26
Nodes (14): at(), bestStrips(), detectPlanks(), endJoints(), findStrips(), layoutFrom(), median(), peaks() (+6 more)

### Community 164 - "Variant"
Cohesion: 0.21
Nodes (9): DiscoveryPick, clearanceIds, editorialPicks(), isShownPromo(), Pick, promoPicks(), promo(), v() (+1 more)

### Community 165 - "CompareControls.tsx"
Cohesion: 0.38
Nodes (10): CompareButton(), choose(), CompareItem, CompareTray(), empty, RemoveCompareItem(), save(), snapshot() (+2 more)

### Community 166 - "layout.tsx"
Cohesion: 0.22
Nodes (6): display, font, metadata, RootLayout(), viewport, localBusinessLd()

### Community 167 - "ai-batches.ts"
Cohesion: 0.25
Nodes (4): SeriesFactsFile, [cmd = "export", sizeArg], DIR, ROOT

### Community 168 - "vitest"
Cohesion: 0.40
Nodes (4): brandSlug(), slugify(), TRANSLIT, vitest

### Community 169 - "house/fetch-assets.mjs"
Cohesion: 0.40
Nodes (5): dl(), get(), [kind, ...ids], UA, USED

### Community 170 - "exact-search.ts"
Cohesion: 0.80
Nodes (4): clean(), compact(), exactProduct(), modelFromName()

## Knowledge Gaps
- **9 isolated node(s):** `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)`, `In-browser floor segmentation (ONNX Runtime, public/visualizer/models)`, `Demo records (data/products.demo.json, categories.demo.json, isDemo)` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 994 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **54 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `HouseBlock.tsx`, `package.json`, `proxy.ts`, `[staya]/page.tsx`, `shourum/page.tsx`, `tarsene/page.tsx`, `pomeshtenia/page.tsx`, `SeriesView.tsx`, `CompareControls.tsx`, `layout.tsx`, `MyRoomView.tsx`, `[series]/page.tsx`, `Header`, `editorial-parts.ts`, `dependencies`, `SectionStage.tsx`, `pomoshtnik/page.tsx`, `catalog.ts`, `Header.tsx`, `RoomStudio.tsx`, `CategoryTree`, `PageBits.tsx`, `Reveal.tsx`, `Front.tsx`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **Are the 24 inferred relationships involving `ortWasmThreaded()` (e.g. with `ab()` and `bb()`) actually correct?**
  _`ortWasmThreaded()` has 24 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Header.tsx` to `HouseBlock.tsx`, `dependencies`, `package.json`, `CompareControls.tsx`, `shourum/page.tsx`, `HouseCanvas.tsx`, `pomoshtnik/page.tsx`, `Reveal.tsx`, `catalog.ts`, `studio-types.ts`, `next`, `Front.tsx`, `MyRoomView.tsx`, `RoomStudio.tsx`, `InquiryFields.tsx`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Are the 62 inferred relationships involving `Oa()` (e.g. with `a()` and `ab()`) actually correct?**
  _`Oa()` has 62 INFERRED edges - model-reasoned connections that need verification._
- **Should `HouseBlock.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12857142857142856 - nodes in this community are weakly interconnected._