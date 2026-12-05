# Graph Report - m2-website-new  (2026-12-05)

## Corpus Check
- 250 files · ~3,564,475 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .csv 2, .example 1)

## Summary
- 1267 nodes · 2723 edges · 118 communities (68 shown, 50 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 72 edges (avg confidence: 0.89)
- Token cost: 90,627 input · 0 output

## Graph Freshness
- Built from commit: `9e90bac4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)
- helper.ts
- scrape.ts
- main
- package.json
- tones.ts
- app/page.tsx
- Ticket Blocking and Frontier
- compilerOptions
- tarsene/page.tsx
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
- next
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
- SeriesView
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
- CatalogView.tsx
- own-photo.ts
- Header.tsx
- Фаза 3 — Намиране (спецификация)
- characteristics.ts
- proxy.ts
- decide-review.ts
- dependencies
- inquiry.ts
- CategoryTree
- rooms.py
- review.ts
- 01-doors-grouping.md
- 02-catalog-query.md
- 03-description-photos.md
- 04-catalog-page.md
- 05-series-page.md
- 06-helper.md
- 07-seo-redirects.md
- 08-verify-report.md
- Visualizer.tsx
- CatalogView
- vizualizator/page.tsx
- vitest
- FloorRenderer
- Series
- Визуализаторът (Фаза 4 — подове)
- screenshots.ts
- Отчет: прегледът на данните — решен без ръчен преглед
- catalog/types.ts
- Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9)
- RoomsHouse.tsx
- Фаза 4 — визуализатор (само подове)
- catalog/search.ts
- query.test.ts
- layout.tsx
- 01-plank-extract.md
- 02-room-hol.md
- 03-renderer.md
- 04-examples.md
- 05-all-floors.md
- 06-page.md
- 07-my-room.md
- 08-more-rooms-report.md
- bath.ts
- Дребно (козметично, препоръчително или за следваща фаза)
- Variant
- Фаза 2 — данните
- Важно (разваля удобството, данните или пречи на намирането)
- Снимка на друг цвят — вероятна грешка в данните на стария сайт
- Предаване — край на сесията, Фаза 0 (2026-12-03)
- eslint.config.mjs
- CatalogSource
- Критично (чупи работата на сайта или нарушава задължително правило)
- seo.ts
- Фаза 2 — предаване (2026-12-03)
- Снимки с надписи, лога, чертежи
- Comments

## God Nodes (most connected - your core abstractions)
1. `Series` - 35 edges
2. `next` - 33 edges
3. `SeriesView()` - 31 edges
4. `Visualizer()` - 31 edges
5. `main()` - 29 edges
6. `CatalogView()` - 28 edges
7. `CategoryTree` - 27 edges
8. `buildSeries()` - 27 edges
9. `Header()` - 27 edges
10. `ArrowIcon()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `Изпълнение на Фаза 3 — уточнения и отклонения (2026-12-03)` --references--> `assignHomeCategory()`  [INFERRED]
  DECISIONS.md → lib/catalog/group.ts
- `К1. Глобалното търсене в горната лента води към страница „404“` --references--> `CatalogSource`  [INFERRED]
  REVIEW-ANTIGRAVITY.md → lib/catalog/types.ts
- `Капани` --references--> `CatalogSource`  [INFERRED]
  .scratch/phase-0/handoff.md → lib/catalog/types.ts
- `Цел` --references--> `CatalogSource`  [INFERRED]
  .scratch/phase-2/spec.md → lib/catalog/types.ts
- `В2. Размерите на плочките в Баня излизат в милиметри вместо в сантиметри (10× грешка)` --references--> `formatFrom()`  [INFERRED]
  REVIEW-ANTIGRAVITY.md → lib/catalog/parse.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Catalog sources implementing the CatalogSource contract** — integrations_catalogsource_contract, integrations_json_source, integrations_gensoft_source, integrations_composite_source, integrations_getcatalog_registry [EXTRACTED 1.00]
- **Visualizer product readiness pipeline** — integrations_product_visualizer_fields, integrations_isvisualizerready, integrations_onlyvisualizer_query, integrations_room_visualizer, integrations_demo_records [EXTRACTED 1.00]
- **Wayfinding ticket flow (map, blocking, frontier, claim/resolve)** — docs_agents_issue_tracker_map, docs_agents_issue_tracker_blocking, docs_agents_issue_tracker_frontier, docs_agents_issue_tracker_claim_resolve, docs_agents_issue_tracker_issue_file [EXTRACTED 1.00]

## Communities (118 total, 50 thin omitted)

### Community 0 - "M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)"
Cohesion: 0.07
Nodes (36): Action priority: showroom visit, phone, inquiry form (content/site.ts actions), Bulgarian UI, normal case, tabular digits, Not done now: admin panel, Gensoft integration, visualizer, AI agent, graphify knowledge graph usage rules, M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3), Section themes (data-theme dark/light/wine, data-section, SectionTheme component), Architecture Decision Records (docs/adr/), Domain Docs consumption guide (+28 more)

### Community 1 - "helper.ts"
Cohesion: 0.25
Nodes (14): Finder(), Question(), finderDefaults, finderQuestions, NeedId, ToneId, Room, RoomId (+6 more)

### Community 2 - "scrape.ts"
Cohesion: 0.05
Nodes (37): Availability, Price, args, ATTR_KEYS, BLOCK_TAGS, CACHE_DIR, CachedResponse, categories (+29 more)

### Community 3 - "main"
Cohesion: 0.15
Nodes (13): diversify(), htmlToText(), main(), catHref(), mapLink(), resolveOld(), pathVariants(), pickSamples() (+5 more)

### Community 4 - "package.json"
Cohesion: 0.08
Nodes (34): devDependencies, cheerio@^1.2.0, domhandler@^6.0.1, eslint-config-next@^16.5.0, postcss@^8.5.34, sharp@^0.35.6, tailwindcss@^4.3.5, @tailwindcss/postcss@^4.3.5 (+26 more)

### Community 5 - "tones.ts"
Cohesion: 0.23
Nodes (12): RICH_SECTIONS, bandOf(), lin(), offWoodHue(), rgbToLab(), toneFromRgb(), cellRange(), DELAY_MS (+4 more)

### Community 6 - "app/page.tsx"
Cohesion: 0.17
Nodes (17): HomePage(), link(), Brands(), ShowroomBlock(), Strengths(), Img, TeaserFloor, VisualizerTeaser() (+9 more)

### Community 8 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 9 - "tarsene/page.tsx"
Cohesion: 0.12
Nodes (20): metadata, Props, generateMetadata(), one(), Params, Props, SearchPage(), card() (+12 more)

### Community 10 - "scripts"
Cohesion: 0.09
Nodes (22): scripts, ai, browsers, build, catalog, check:mobile-bar, check:reveal, dev (+14 more)

### Community 11 - "Фаза 0 — основа"
Cohesion: 0.33
Nodes (5): Готово, когато, Извън обхвата, Обхват, Фаза 0 — основа, Цел

### Community 12 - "fetchPage"
Cohesion: 0.33
Nodes (5): cacheFile(), fetchPage(), loadRobots(), robotsAllowed(), sleep()

### Community 13 - "inquiry.ts"
Cohesion: 0.12
Nodes (21): metadata, MyRoomPage(), InquiryForm(), MyRoomCount(), FormProduct, InquiryFields(), submit(), State (+13 more)

### Community 14 - "Решения"
Cohesion: 0.18
Nodes (10): 2026-12-03 — grill-me, Фаза 0 (общи решения), 2026-12-03 — grill-me, Фаза 2 (данните), 2026-12-03 — grill-me, Фаза 3 (намиране), 2026-12-03 — grill-me, Фаза 4 (визуализатор), 2026-12-03 — технически решения (Фаза 0, без въпрос към собственика), 2026-12-03 — Фаза 4: решения при изпълнението (без въпрос към собственика), 2026-12-04 — Поправки след независимия преглед (REVIEW-ANTIGRAVITY.md), Изпълнение на Фаза 2 — уточнения и отклонения (2026-12-03) (+2 more)

### Community 16 - "Дизайн решения"
Cohesion: 0.29
Nodes (6): 2026-12-03 — Фаза 0: основа, 2026-12-03 — Фаза 1: дизайн система и начална страница, 2026-12-03 — Фаза 3: каталог, страница на серия, помощник, 2026-12-03 — Фаза 4: визуализатор (подове), „Моята стая“, запитвания, 2026-12-04 — Поправки след независимия преглед (REVIEW-ANTIGRAVITY.md), Дизайн решения

### Community 26 - "next"
Cohesion: 0.23
Nodes (10): metadata, ProductsPage(), NewInShowroom(), ShowcaseItem, SectionHead(), ProTile(), SectionsGrid(), sectionsBlock (+2 more)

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
Cohesion: 0.11
Nodes (25): tileShapeOf(), checksFor(), helperResults(), rank(), BezInfo, CategoryOf, compare(), FLAG_IDS (+17 more)

### Community 31 - "Данните"
Cohesion: 0.20
Nodes (10): AI обогатяване (Фаза 2) — в Claude Code, НЕ през API, Данните, Известни особености, Моделът „Серия → Варианти“ (`lib/catalog/types.ts`), Откъде идват, Правила за агента (входът: една серия = slug, name, material, known, description, variants), Решаване на прегледа без ръчен преглед (2026-12-04/05), Състояние към 2026-12-03 (Фаза 2, пълно изтегляне) (+2 more)

### Community 32 - "Предаване — Фаза 1 (дизайн система и начална страница)"
Cohesion: 0.33
Nodes (5): Връзки към още несъществуващи страници (идват по-късно), Какво има, Предаване — Фаза 1 (дизайн система и начална страница), Проверено, Следващо

### Community 33 - "pathOf"
Cohesion: 0.53
Nodes (6): collectTileImages(), crawlCategory(), addItems(), parseNav(), walk(), pathOf()

### Community 34 - "group.ts"
Cohesion: 0.10
Nodes (34): ACCESSORY, ACRONYMS, brandFromDescription(), brandKey(), buildSeries(), cheaper(), cleanCollection(), collectionKey() (+26 more)

### Community 47 - "build-catalog.ts"
Cohesion: 0.09
Nodes (18): assignHomeCategory(), CollectionHint, answersFile, applied, bySection, categories, collectionHints, colorNames (+10 more)

### Community 48 - "SeriesView"
Cohesion: 0.24
Nodes (10): SeriesCard(), seriesMeta(), tagOf(), checks(), containImages(), SeriesView(), HeartButton(), cardPrice() (+2 more)

### Community 49 - "parse.ts"
Cohesion: 0.14
Nodes (20): BRAND_FIX, CATEGORY_MATERIAL, colorNameFrom(), DURABILITY_ORDER, durabilityFrom(), formatFrom(), fromAc(), fromEnClass() (+12 more)

### Community 50 - "Точка по точка"
Cohesion: 0.08
Nodes (24): 10. В6 — текстът върху снимката на телефон, 11. В7 и Д4 — визуализаторът, 12. В8 — защита на запитванията, 13. Д2, Д1, Д3 — снимки, описания, варианти, 14. Правните адреси, 15. ESLint, 16. В9 — страницата за преглед на данните, 1. К3 — „намалено движение“ (+16 more)

### Community 51 - "Visualizer"
Cohesion: 0.15
Nodes (23): canvasOf(), detect(), load(), relight(), Visualizer(), doUndo(), download(), draw() (+15 more)

### Community 60 - "CatalogView.tsx"
Cohesion: 0.16
Nodes (16): AutoSubmitSelect(), ROOM_ORDER, JsonLd(), accessoryCategories, filtersBySection, finishLabels, flagLabels, helperText (+8 more)

### Community 61 - "own-photo.ts"
Cohesion: 0.14
Nodes (14): Pt, autoFloorMask(), below(), close(), inside(), lightMap(), MASK_OFF, MASK_ON (+6 more)

### Community 62 - "Header.tsx"
Cohesion: 0.25
Nodes (19): HelperPage(), Header(), MobileMenu(), SectionThumb(), Hero(), ArrowIcon(), base(), ChevronIcon() (+11 more)

### Community 63 - "Фаза 3 — Намиране (спецификация)"
Cohesion: 0.22
Nodes (8): SEO, Адреси, Задачи, Каталог (по `catalog.html`), Не е в тази фаза, Помощник `/pomoshtnik`, Серия (по `product.html`), Фаза 3 — Намиране (спецификация)

### Community 64 - "characteristics.ts"
Cohesion: 0.27
Nodes (10): factRows(), n(), durabilityLabels, materialLabels, moistureLabels, plankKindLabels, roomLabels, toneLabels (+2 more)

### Community 65 - "proxy.ts"
Cohesion: 0.29
Nodes (3): config, exact, patterns

### Community 66 - "decide-review.ts"
Cohesion: 0.12
Nodes (19): decideTone(), measuredTone(), nameTone(), offHue(), OTHER_COLOURS, ToneSource, trustworthy(), WORDS (+11 more)

### Community 67 - "dependencies"
Cohesion: 0.29
Nodes (7): dependencies, next@^16.5.0, react@^19.3.1, react-dom@^19.3.1, server-only@^0.0.1, react-dom, server-only

### Community 68 - "inquiry.ts"
Cohesion: 0.06
Nodes (38): POST(), BUCKET, env(), esc(), HONEYPOT, Inquiry, inquiryEmailHtml(), row() (+30 more)

### Community 69 - "CategoryTree"
Cohesion: 0.08
Nodes (44): CategoryPage(), generateMetadata(), load(), Props, generateMetadata(), load(), one(), Props (+36 more)

### Community 70 - "rooms.py"
Cohesion: 0.20
Nodes (5): box(), cyl(), furniture_hol(), furniture_kuhnya(), furniture_spalnya()

### Community 71 - "review.ts"
Cohesion: 0.16
Nodes (18): characteristicNames, answersCsv(), applyAnswers(), cell(), CharKey, HEAD, heatingLabels, label() (+10 more)

### Community 80 - "Visualizer.tsx"
Cohesion: 0.27
Nodes (7): FloorPicker(), VizFloor, Own, Tool, visualizerText, FloorPoint, SampleRoom

### Community 81 - "CatalogView"
Cohesion: 0.16
Nodes (11): CatalogView(), facet(), HiddenQuery(), brandSlug(), collectionSlug(), facetScope(), hardMatch(), norm() (+3 more)

### Community 82 - "vizualizator/page.tsx"
Cohesion: 0.23
Nodes (12): metadata, one(), Props, VisualizerPage(), toneOf(), FLOORS, floorsFile(), isVisualizerReady() (+4 more)

### Community 83 - "vitest"
Cohesion: 0.44
Nodes (6): apply(), homography(), invert(), mul(), scale(), solve()

### Community 84 - "FloorRenderer"
Cohesion: 0.18
Nodes (10): Подовете: от мостра към атлас (`npm run visualizer:floors`), VisualizerFloor, Mat3, compile(), FloorRenderer, bind(), u(), Scene (+2 more)

### Community 85 - "Series"
Cohesion: 0.12
Nodes (9): SeriesFactsFile, HelperItem, CatalogFile, CatalogResult, Series, vitest, [cmd = "export", sizeArg], DIR (+1 more)

### Community 86 - "Визуализаторът (Фаза 4 — подове)"
Cohesion: 0.20
Nodes (9): Визуализаторът (Фаза 4 — подове), Накратко, Проверка, Резултатът и „Моята стая“, Рисуването (`lib/visualizer/renderer.ts`), Своя снимка (`lib/visualizer/own-photo.ts`, `components/visualizer/Visualizer.tsx`), Следва, Стаите (`visualizer/blender/rooms.py`) (+1 more)

### Community 87 - "screenshots.ts"
Cohesion: 0.19
Nodes (7): playwright@^1.65.2, playwright, main(), main(), main(), [phase = "current", ...paths], viewports

### Community 88 - "Отчет: прегледът на данните — решен без ръчен преглед"
Cohesion: 0.14
Nodes (13): `/admin-pregled`, Втори път: 2 явни грешки от 50, под прага, Допълнение, 5 декември: снимката печели пред името, Как се връща назад, Колко са приети по всеки начин, Накратко, Отклонения от макета, Отчет: прегледът на данните — решен без ръчен преглед (+5 more)

### Community 89 - "catalog/types.ts"
Cohesion: 0.12
Nodes (22): SectionId, AiFact, applyEnrichment(), Key, merge(), SeriesFacts, series(), variant() (+14 more)

### Community 90 - "Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9)"
Cohesion: 0.33
Nodes (5): 1. Supabase, 2. Brevo (имейлите), 3. Записване на ключовете, Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9), При пускането на живо (Фаза 6 и след нея)

### Community 91 - "RoomsHouse.tsx"
Cohesion: 0.27
Nodes (7): RoomsHouse(), CheckIcon(), roomsBlock, PlaceholderImage, placeholderImages, defaultRoom, roomProductsHref()

### Community 92 - "Фаза 4 — визуализатор (само подове)"
Cohesion: 0.40
Nodes (4): Извън обхвата, Как работи (накратко), Стъпки, Фаза 4 — визуализатор (само подове)

### Community 93 - "catalog/search.ts"
Cohesion: 0.23
Nodes (12): forms(), groupBySection(), normalize(), SearchHit, searchSeries(), all, categoryNames(), ids() (+4 more)

### Community 94 - "query.test.ts"
Cohesion: 0.40
Nodes (3): queryHref(), s(), v()

### Community 95 - "layout.tsx"
Cohesion: 0.16
Nodes (15): metadata, onest, RootLayout(), viewport, MobileBar(), NO_BAR, reached(), Reveal() (+7 more)

### Community 104 - "bath.ts"
Cohesion: 0.36
Nodes (7): FINISH_IDS, FINISH_RULES, finishGroup(), finishOf(), s(), v(), TILE_SHAPES

### Community 105 - "Дребно (козметично, препоръчително или за следваща фаза)"
Cohesion: 0.22
Nodes (8): 1. Присъда по фази, 2. Резултати от техническите проверки, 3. Забележки по тежест, Д2. Проверени снимки с вградени значки и надписи в Баня, Врати и Визуализатор, Д3. Малки несъответствия в продуктовата страница и вратите, Д5. Пояснение за неработещо „на живо“ бутон „Вижте във вашата стая“ в Hero и скрити лениви картинки, Дребно (козметично, препоръчително или за следваща фаза), Независим преглед на проекта М2 Флорингс (Фази 0–4)

### Community 106 - "Variant"
Cohesion: 0.36
Nodes (6): isShownPromo(), Pick, promoPicks(), promo(), v(), Variant

### Community 107 - "Фаза 2 — данните"
Cohesion: 0.29
Nodes (6): Готово, когато, Извън обхвата, Обхват, Решения (DECISIONS.md, Фаза 2), Фаза 2 — данните, Цел

### Community 108 - "Важно (разваля удобството, данните или пречи на намирането)"
Cohesion: 0.22
Nodes (9): В1. Банята (5 501 продукта) трудно се филтрира по вид и няма филтър по покритие, В2. Размерите на плочките в Баня излизат в милиметри вместо в сантиметри (10× грешка), В3. Бутонът „Към продуктите“ в къщата на началната страница води към „404“, В5. Началната страница все още показва „Демо“ продукти и „Демо“ визуализатор вместо реалните, В6. Слаб контраст на текста върху снимката за визуализатора в мобилния каталог, В7. Визуализатор (собствена снимка): липсва предупреждение при снимка без под и преосветляване при много тъмна снимка, В8. Формата за запитване няма защита от автоматизиран спам (rate limit / honeypot), В9. 682 реда за ръчен преглед на данните все още не са попълнени (+1 more)

### Community 109 - "Снимка на друг цвят — вероятна грешка в данните на стария сайт"
Cohesion: 0.33
Nodes (5): Comments, Как е решено засега, Какво да се направи, Снимка на друг цвят — вероятна грешка в данните на стария сайт, Списък

### Community 110 - "Предаване — край на сесията, Фаза 0 (2026-12-03)"
Cohesion: 0.33
Nodes (5): Какво има, Капани, Предаване — край на сесията, Фаза 0 (2026-12-03), Следващо (Фаза 1, след одобрение), Състояние

### Community 113 - "Критично (чупи работата на сайта или нарушава задължително правило)"
Cohesion: 0.40
Nodes (5): К1. Глобалното търсене в горната лента води към страница „404“, К2. При връщане към началната страница секциите остават напълно невидими (бял екран), К3. Синтактична грешка в CSS чупи правилото за „намалено движение“ (`prefers-reduced-motion`), К4. На мобилната версия липсва лепкавата долна лента „Обадете се“ / „Към шоурума“, Критично (чупи работата на сайта или нарушава задължително правило)

### Community 114 - "seo.ts"
Cohesion: 0.50
Nodes (4): breadcrumbLd(), DAYS, offerLd(), productLd()

### Community 115 - "Фаза 2 — предаване (2026-12-03)"
Cohesion: 0.40
Nodes (4): За Фаза 3 (бележки от агентите и проверката), Какво има, Команди, Фаза 2 — предаване (2026-12-03)

### Community 116 - "Снимки с надписи, лога, чертежи"
Cohesion: 0.40
Nodes (4): Comments, Какво да се направи, Снимки с надписи, лога, чертежи, Списък

## Knowledge Gaps
- **9 isolated node(s):** `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)`, `In-browser floor segmentation (ONNX Runtime, public/visualizer/models)`, `Demo records (data/products.demo.json, categories.demo.json, isDemo)` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 539 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **50 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `characteristics.ts`, `helper.ts`, `proxy.ts`, `dependencies`, `package.json`, `CategoryTree`, `app/page.tsx`, `tarsene/page.tsx`, `inquiry.ts`, `SeriesView`, `Visualizer.tsx`, `vizualizator/page.tsx`, `RoomsHouse.tsx`, `CatalogView.tsx`, `Header.tsx`, `layout.tsx`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **What connects `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Why does `Series` connect `Series` to `characteristics.ts`, `group.ts`, `CategoryTree`, `tones.ts`, `review.ts`, `bath.ts`, `tarsene/page.tsx`, `Variant`, `floors.ts`, `SeriesView`, `vizualizator/page.tsx`, `seo.ts`, `FloorRenderer`, `query.test.ts`, `catalog/types.ts`, `CatalogView.tsx`, `catalog/search.ts`, `query.ts`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `scrape.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05121951219512195 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `Series` to `helper.ts`, `group.ts`, `decide-review.ts`, `inquiry.ts`, `CategoryTree`, `tones.ts`, `review.ts`, `bath.ts`, `package.json`, `Variant`, `CatalogView`, `vitest`, `own-photo.ts`, `catalog/types.ts`, `catalog/search.ts`, `query.test.ts`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08067226890756303 - nodes in this community are weakly interconnected._