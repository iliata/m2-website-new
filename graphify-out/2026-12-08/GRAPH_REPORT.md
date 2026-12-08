# Graph Report - m2-website-new  (2026-12-08)

## Corpus Check
- 580 files · ~4,037,754 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: (none) 3, .csv 2, .example 1)

## Summary
- 4465 nodes · 11903 edges · 226 communities (162 shown, 64 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 423 edges (avg confidence: 0.88)
- Token cost: 90,627 input · 0 output

## Graph Freshness
- Built from commit: `a706ffc4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)
- agent-http.ts
- scrape.ts
- main
- План: изборът на продукт да може да се провери
- tones.ts
- build-catalog.ts
- Ticket Blocking and Frontier
- compilerOptions
- placement.ts
- scripts
- Фаза 0 — основа
- status.test.ts
- inquiries/store.ts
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
- quality.ts
- visualizer/floors.ts
- Фаза 1 — дизайн система и начална страница
- SeriesView.tsx
- Product
- Предаване — Фаза 1 (дизайн система и начална страница)
- SeriesCard.tsx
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
- query.ts
- studio-scene.ts
- ortWasmThreaded
- Точка по точка
- studio-types.ts
- characteristics
- ai-enrichment
- tone-from-photo
- docs-graph-report
- 01-full-scrape.md
- 02-types-source.md
- 07-visualizer-slots.md
- 08-review-list.md
- fetch-maker-images.mjs
- CatalogSource
- ref_node_path
- Фаза 3 — Намиране (спецификация)
- dev.ts
- rows.ts
- admin-seed.ts
- dependencies
- recommendedRank
- site-fields.ts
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
- capture.ts
- Чужди материали в сайта (модели и текстури)
- RoomId
- plank-layout.ts
- app/layout.tsx
- Отчет: прегледът на данните — решен без ръчен преглед
- guard.ts
- Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9)
- rooms2.py
- Фаза 4 — визуализатор (само подове)
- ref_node_child_process
- zapitvania/[id]/page.tsx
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
- catalog/view.ts
- inquiry.ts
- lib/catalog/types.ts
- Отчет: Фаза 5 — 3D къщата и страниците на помещенията
- Снимка на друг цвят — вероятна грешка в данните на стария сайт
- ort.wasm.min.mjs
- textures.mjs
- next
- planks.ts
- (panel)/page.tsx
- parse.ts
- Снимки с надписи, лога, чертежи
- lib/catalog/types.ts
- CatalogFilters.tsx
- defaults.ts
- Фаза 5: 3D къщата и страниците на помещенията
- requirePage
- „Помещения“: план и избор (декември 2026, шести кръг на полирането)
- RoomStudio.tsx
- createSiteSource
- check-admin-agent.ts
- [staya]/page.tsx
- ref_node_fs
- Редизайн на М2 Флорингс
- 03-mostra-snimka-na-staya.md
- 04-proverka-na-istinski-ustroystva.md
- createLocalStore
- product-type.ts
- vizualizator/page.tsx
- helper.ts
- lib.py
- content/index.ts
- Какво се промени и защо
- image-role-thumbs.mjs
- v
- check-room-studio.mjs
- Editors.tsx
- fetch-images.mjs
- rooms.py
- eval-detect.mjs
- repair-links.ts
- inquiries_example.py
- package.json
- Примерните стаи, второ поколение (`public/visualizer/rooms2/`)
- a
- HouseBlock.tsx
- Намиране на продукт в М2 Флорингс
- gate_camera
- wa
- seg-worker.mjs
- probe-seg.mjs
- page
- Как посетителят намира продукт сред около 7 300 артикула
- Преглед на началната страница на М2 Флорингс
- snapshot-public.mjs
- catalog/actions.ts
- auth/index.ts
- swap
- lib/my-room.ts
- RoomStudio.tsx
- serii/[slug]/page.tsx
- catalog.test.ts
- check-admin.ts
- check-admin-catalog.ts
- slice-images.ts
- redirects.ts
- inquiries/types.ts
- content/actions.ts
- editorial-parts.ts
- createLocalContent
- content/validate.ts
- check-admin-prod.ts
- signer.py
- ADMIN_QUESTIONS.md
- InquiryFields.tsx
- StudioStage.tsx
- Админ панелът в локален режим
- Header
- loadSampleScene
- Front.tsx
- check-admin-content.ts
- review-photo-captions.mjs
- Digest: Codex redesign as the base for polish (2026-12-06)
- content.test.ts
- StudioRenderer
- customer-complaints-2026-12.md
- check-discovery.mjs
- CategoryTree
- audit-discovery.mjs
- 5. Етапите (по §11 на спецификацията)
- M2 agent contract v1
- ref_node_fs
- 4. Синхрон с Gensoft
- 3. Етапи
- M2 Python reference signer
- Админ панел на М2 Флорингс: проверка на спецификацията и план
- site.spec.mjs
- 6. Етап 1 подробно
- 3. Архитектура
- Reveal.tsx
- Важно (разваля удобството, данните или пречи на намирането)
- 5. Endpoints
- pathOf
- rooms2/fetch-assets.mjs
- admin/layout.tsx
- house/fetch-assets.mjs
- Production browser smoke tests
- Price
- assignHomeCategory
- slugify
- Comments
- main
- pretsizen-pod/page.tsx
- LocalStore
- formatLabel
- typescript-5@npm:typescript@^5.9.3

## God Nodes (most connected - your core abstractions)
1. `next` - 102 edges
2. `ortWasmThreaded()` - 84 edges
3. `Series` - 67 edges
4. `Oa()` - 64 edges
5. `requirePage()` - 63 edges
6. `CategoryTree` - 59 edges
7. `Header()` - 54 edges
8. `Denied()` - 53 edges
9. `ArrowIcon()` - 53 edges
10. `Footer()` - 50 edges

## Surprising Connections (you probably didn't know these)
- `Модел (както ще бъде в базата: `content_block`, `page`, `post`, `location`, `company_fact`, `redirect`, `seo_meta` с `*_version`)` --references--> `ContentRepository`  [INFERRED]
  .scratch/admin-content/spec.md → lib/admin/store/types.ts
- `2026-12-08 — Агентът „Сийка“, M2: подписани адреси за теглене на запитванията` --references--> `ReplayStore`  [INFERRED]
  DECISIONS.md → lib/agent-auth/replay.ts
- `В2. Размерите на плочките в Баня излизат в милиметри вместо в сантиметри (10× грешка)` --references--> `formatFrom()`  [INFERRED]
  REVIEW-ANTIGRAVITY.md → lib/catalog/parse.ts
- `2026-12-06 — Полиране, пети кръг: всеки раздел със свой характер` --references--> `doorPortrait()`  [INFERRED]
  DESIGN.md → lib/catalog/presentation.ts
- `PRODUCT_LAYOUTS.md: layout per product type` --references--> `productLayout()`  [INFERRED]
  .scratch/polish/digest.md → lib/catalog/presentation.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Catalog sources implementing the CatalogSource contract** — integrations_catalogsource_contract, integrations_json_source, integrations_gensoft_source, integrations_composite_source, integrations_getcatalog_registry [EXTRACTED 1.00]
- **Visualizer product readiness pipeline** — integrations_product_visualizer_fields, integrations_isvisualizerready, integrations_onlyvisualizer_query, integrations_room_visualizer, integrations_demo_records [EXTRACTED 1.00]
- **Wayfinding ticket flow (map, blocking, frontier, claim/resolve)** — docs_agents_issue_tracker_map, docs_agents_issue_tracker_blocking, docs_agents_issue_tracker_frontier, docs_agents_issue_tracker_claim_resolve, docs_agents_issue_tracker_issue_file [EXTRACTED 1.00]

## Communities (226 total, 64 thin omitted)

### Community 0 - "M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)"
Cohesion: 0.07
Nodes (36): Action priority: showroom visit, phone, inquiry form (content/site.ts actions), Bulgarian UI, normal case, tabular digits, Not done now: admin panel, Gensoft integration, visualizer, AI agent, graphify knowledge graph usage rules, M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3), Section themes (data-theme dark/light/wine, data-section, SectionTheme component), Architecture Decision Records (docs/adr/), Domain Docs consumption guide (+28 more)

### Community 1 - "agent-http.ts"
Cohesion: 0.04
Nodes (82): M2 agent request signing, Server integration, Wire format, loadAgentSecrets(), readDirection(), readKey(), env, createMemoryReplayStore() (+74 more)

### Community 2 - "scrape.ts"
Cohesion: 0.05
Nodes (39): args, ATTR_KEYS, BLOCK_TAGS, CACHE_DIR, CachedResponse, cacheFile(), categories, DATA_DIR (+31 more)

### Community 3 - "main"
Cohesion: 0.14
Nodes (14): diversify(), htmlToText(), main(), catHref(), mapLink(), resolveOld(), pathVariants(), pickSamples() (+6 more)

### Community 4 - "План: изборът на продукт да може да се провери"
Cohesion: 0.15
Nodes (12): 2.1. Общото правило за „не се знае“, 2.2. Полетата, 2. Промени в модела на данните, 4.1. Панелът (към етапите на `ADMIN_PLAN.md`), 4.2. Агентите и бота в Telegram (проект, без изграждане), 4. Изисквания към панела и към агентите, 5. Сценарии преди пускането, 6. Нужно от М2 (данни, не решения) (+4 more)

### Community 5 - "tones.ts"
Cohesion: 0.23
Nodes (12): RICH_SECTIONS, bandOf(), lin(), offWoodHue(), rgbToLab(), toneFromRgb(), cellRange(), DELAY_MS (+4 more)

### Community 6 - "build-catalog.ts"
Cohesion: 0.06
Nodes (34): AiFact, applyEnrichment(), Key, merge(), SeriesFacts, SeriesFactsFile, TonesFile, SiteFilters (+26 more)

### Community 8 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 9 - "placement.ts"
Cohesion: 0.08
Nodes (42): placedOn(), Своя снимка, fixturePlace(), widthFromName(), allowed(), at(), bestSpot(), box() (+34 more)

### Community 10 - "scripts"
Cohesion: 0.06
Nodes (32): scripts, admin:seed, ai, blog:links, browsers, build, catalog, catalog:quality (+24 more)

### Community 11 - "Фаза 0 — основа"
Cohesion: 0.33
Nodes (5): Готово, когато, Извън обхвата, Обхват, Фаза 0 — основа, Цел

### Community 12 - "status.test.ts"
Cohesion: 0.05
Nodes (55): AgentStatusPage(), failedOf(), metadata, spend(), agentHealthLabel, agentJobResultLabel, 2026-12-08 — M4: състоянието на агента и запитванията от сайта в панела, createLocalAgentStatusStore() (+47 more)

### Community 13 - "inquiries/store.ts"
Cohesion: 0.07
Nodes (38): createLocalInquiryStore(), mutate(), crossProcessLock(), empty(), LocalInquiryData, queues, readData(), serialized() (+30 more)

### Community 14 - "Решения"
Cohesion: 0.07
Nodes (25): 2026-12-03 — grill-me, Фаза 0 (общи решения), 2026-12-03 — grill-me, Фаза 2 (данните), 2026-12-03 — grill-me, Фаза 4 (визуализатор), 2026-12-03 — технически решения (Фаза 0, без въпрос към собственика), 2026-12-03 — Фаза 4: решения при изпълнението (без въпрос към собственика), 2026-12-04 — Поправки след независимия преглед (REVIEW-ANTIGRAVITY.md), 2026-12-05 — grill-me, Фаза 5 (3D къщата и страниците на помещенията), 2026-12-05 — Фаза 5: решения при изпълнението (без въпрос към собственика) (+17 more)

### Community 16 - "Дизайн решения"
Cohesion: 0.15
Nodes (12): 2026-12-03 — Фаза 0: основа, 2026-12-03 — Фаза 1: дизайн система и начална страница, 2026-12-03 — Фаза 3: каталог, страница на серия, помощник, 2026-12-03 — Фаза 4: визуализатор (подове), „Моята стая“, запитвания, 2026-12-04 — Поправки след независимия преглед (REVIEW-ANTIGRAVITY.md), 2026-12-05 — Фаза 5: 3D къщата и страниците на помещенията, 2026-12-06 — Полиране: ветрилото на телефон, „Шоурум“, „За нас“, блог, 2026-12-06 — Полиране, пети кръг: всеки раздел със свой характер (+4 more)

### Community 26 - "3D къщата (Фаза 5)"
Cohesion: 0.25
Nodes (7): 3D къщата (Фаза 5), Бюджет, Как се прави моделът, Какво следва, Накратко, Проверката на качеството (решение 5), Файловете

### Community 27 - "quality.ts"
Cohesion: 0.07
Nodes (55): canonicalPath(), catalogImagePaths(), catalogQualityExitCode(), CatalogQualityRule, catalogQualityRules, CatalogQualitySnapshot, CategoryRow, checkCatalogQuality() (+47 more)

### Community 28 - "visualizer/floors.ts"
Cohesion: 0.16
Nodes (15): pieces(), build(), DATA, deltaE(), lab(), lin(), main(), MATERIALS (+7 more)

### Community 29 - "Фаза 1 — дизайн система и начална страница"
Cohesion: 0.29
Nodes (6): Готово, когато, Извън обхвата, Обхват, Правила за съдържанието, Фаза 1 — дизайн система и начална страница, Цел

### Community 30 - "SeriesView.tsx"
Cohesion: 0.06
Nodes (63): revalidate, sitemap(), card(), CatalogView(), distinct(), promoOff(), InquiryForm(), COLS() (+55 more)

### Community 31 - "Product"
Cohesion: 0.10
Nodes (19): 1.2. Каталогът и слоят за данни, 2. Разминавания със спецификацията и какво предлагам, AI обогатяване (Фаза 2) — в Claude Code, НЕ през API, Данните, Известни особености, Моделът „Серия → Варианти“ (`lib/catalog/types.ts`), Откъде идват, Правила за агента (входът: една серия = slug, name, material, known, description, variants) (+11 more)

### Community 32 - "Предаване — Фаза 1 (дизайн система и начална страница)"
Cohesion: 0.33
Nodes (5): Връзки към още несъществуващи страници (идват по-късно), Какво има, Предаване — Фаза 1 (дизайн система и начална страница), Проверено, Следващо

### Community 33 - "SeriesCard.tsx"
Cohesion: 0.14
Nodes (17): DraftPreviewPage(), metadata, SeriesCard(), seriesMeta(), tagOf(), factRows(), n(), 1. Таблица на проверката (+9 more)

### Community 34 - "group.ts"
Cohesion: 0.12
Nodes (26): ACCESSORY, ACRONYMS, brandFromDescription(), brandKey(), buildSeries(), cheaper(), cleanCollection(), CollectionHint (+18 more)

### Community 47 - "query.ts"
Cohesion: 0.10
Nodes (33): appearance(), FINISH_IDS, FINISH_RULES, finishGroup(), FinishId, finishOf(), SHOWERS_CATEGORY, TILE_SHAPES (+25 more)

### Community 48 - "studio-scene.ts"
Cohesion: 0.05
Nodes (83): startBrush(), Измерване на разпознаването (2026-12-07), apart(), BaseLine, baseLines(), blur3(), boxBlur(), convexHull() (+75 more)

### Community 49 - "ortWasmThreaded"
Cohesion: 0.07
Nodes (50): ortWasmThreaded(), ac(), $b(), bc(), cc(), db(), dc(), dd() (+42 more)

### Community 50 - "Точка по точка"
Cohesion: 0.08
Nodes (24): 10. В6 — текстът върху снимката на телефон, 11. В7 и Д4 — визуализаторът, 12. В8 — защита на запитванията, 13. Д2, Д1, Д3 — снимки, описания, варианти, 14. Правните адреси, 15. ESLint, 16. В9 — страницата за преглед на данните, 1. К3 — „намалено движение“ (+16 more)

### Community 51 - "studio-types.ts"
Cohesion: 0.10
Nodes (28): Props, StageHandle, Mat3, Pt, GLOW_SCALE, PlaceWall, FloorLaying, FloorPattern (+20 more)

### Community 60 - "fetch-maker-images.mjs"
Cohesion: 0.12
Nodes (21): allowed(), CACHE, EXT, FIXTURE_ADAPTERS, FIXTURES_REJECTED, FIXTURES_VERIFIED, imageAny(), load() (+13 more)

### Community 61 - "CatalogSource"
Cohesion: 0.07
Nodes (23): 2026-12-08 — Запитванията като един нормализиран запис (подготовка за агента „Сийка“, M0 + M1), Catalog quality checks, Reuse in admin and import, Етап Г. Визуалните инструменти (успоредно, M), CatalogSource, Architecture decisions (assumptions, reversible), Facts from a read-only discovery of the agent (Dec 2026), M2 website ↔ M2 agent ("Сийка") integration — master specification (+15 more)

### Community 62 - "ref_node_path"
Cohesion: 0.09
Nodes (11): contact, CustomerText(), act(), admin, adminFile, form(), inquiries, inquiryFile (+3 more)

### Community 63 - "Фаза 3 — Намиране (спецификация)"
Cohesion: 0.22
Nodes (8): SEO, Адреси, Задачи, Каталог (по `catalog.html`), Не е в тази фаза, Помощник `/pomoshtnik`, Серия (по `product.html`), Фаза 3 — Намиране (спецификация)

### Community 64 - "dev.ts"
Cohesion: 0.11
Nodes (11): 0а.1. Какво е направено, 0а.3. Проверки за приемане на локалния режим (резултатите са в отчета към собственика), 0а.4. Раздел „Каталог“ в локален режим (7 декември 2026), 0а. Локален режим (7 декември 2026, клон `claude/admin-local`), createDevAuth(), DEV_COOKIE, devAuthAllowed(), AuthProvider (+3 more)

### Community 65 - "rows.ts"
Cohesion: 0.07
Nodes (46): metadata, QualityPage(), metadata, SeriesListPage(), BulkBar(), problemHelp, problemLabel, Роля на снимките и вид на продукта (полиране r6, 2026-12-07) (+38 more)

### Community 66 - "admin-seed.ts"
Cohesion: 0.09
Nodes (18): checkPromotion(), isDay(), overlaps(), parsePrice(), PromoDraft, PromoInput, PromoOutcome, variantByCode() (+10 more)

### Community 67 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, next@^16.5.0, onnxruntime-web@^1.31.1, react@^19.3.1, react-dom@^19.3.1, @react-three/drei@^10.7.9, @react-three/fiber@^9.8.2, server-only@^0.0.1 (+5 more)

### Community 68 - "recommendedRank"
Cohesion: 0.13
Nodes (18): Пети кръг: снимките на плочките и душ частите, MenuSectionId, 2026-12-06 — Полиране върху редизайна на Codex (отговори на собственика, кръг 1), Първият екран: втори опит (2026-12-06, след прегледа на собственика), isShowerPart(), helperResults(), rank(), tier() (+10 more)

### Community 69 - "site-fields.ts"
Cohesion: 0.19
Nodes (16): add(), activePromotions(), applyFields(), applySiteData(), applyVariant(), cheaper(), codeIndex(), dayFmt (+8 more)

### Community 70 - "house.py"
Cohesion: 0.17
Nodes (30): asset(), backdrop(), ball(), banya(), books(), box(), build(), cyl() (+22 more)

### Community 71 - "tryable.ts"
Cohesion: 0.07
Nodes (41): backdrop(), backgroundFlood(), push(), Box, components(), contentBox(), CutoutCheck, cutoutCheck() (+33 more)

### Community 81 - "HouseCanvas.tsx"
Cohesion: 0.12
Nodes (20): atlasCache, BOXES, Controls, HouseCanvas(), HouseCanvasProps, loadAtlas(), Scene(), View (+12 more)

### Community 82 - "pomoshtnik/page.tsx"
Cohesion: 0.06
Nodes (63): GET(), css(), DiscoveryPage(), featuredRooms, no(), Props, ComparePage(), metadata (+55 more)

### Community 83 - "capture.ts"
Cohesion: 0.08
Nodes (35): legacyError(), POST(), CONSENT_POLICY_VERSION, 4. Capture and storage (implemented), CaptureDeps, captureInquiry(), CaptureResult, CheckResult (+27 more)

### Community 84 - "Чужди материали в сайта (модели и текстури)"
Cohesion: 0.12
Nodes (16): Какво замениха, Модели, Модели (мебели и растения), Направено от нас (без чужди права), Направено от нас (без чужди права), Нови файлове, Примерните стаи на визуализатора, второ поколение (`public/visualizer/rooms2/`), Разпознаването на под и стени във визуализатора (`public/visualizer/seg/`) (+8 more)

### Community 85 - "RoomId"
Cohesion: 0.23
Nodes (12): finderDefaults, finderQuestions, NeedId, ToneId, RoomId, DiscoveryChoice, HelperAnswers, FinderAnswers (+4 more)

### Community 86 - "plank-layout.ts"
Cohesion: 0.09
Nodes (36): Визуализаторът на стая, Какво не е проверено и слабите места, Кои продукти се пробват (`npx tsx scripts/visualizer/tryable.ts`), Накратко, Подовете на дъски: от мостра към атлас (`npm run visualizer:floors`), Примерните стаи, Проверка, Реденето на дъските (`lib/visualizer/plank-layout.ts`, от 2026-12-07) (+28 more)

### Community 87 - "app/layout.tsx"
Cohesion: 0.21
Nodes (8): display, font, metadata, RootLayout(), viewport, MobileBar(), mainPhone(), localBusinessLd()

### Community 88 - "Отчет: прегледът на данните — решен без ръчен преглед"
Cohesion: 0.14
Nodes (13): `/admin-pregled`, Втори път: 2 явни грешки от 50, под прага, Допълнение, 5 декември: снимката печели пред името, Как се връща назад, Колко са приети по всеки начин, Накратко, Отклонения от макета, Отчет: прегледът на данните — решен без ръчен преглед (+5 more)

### Community 89 - "guard.ts"
Cohesion: 0.08
Nodes (38): PanelLayout(), AuditPage(), Change(), fieldLabel, metadata, one(), Raw, show() (+30 more)

### Community 90 - "Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9)"
Cohesion: 0.33
Nodes (5): 1. Supabase, 2. Brevo (имейлите), 3. Записване на ключовете, Акаунти и ключове за изпращане на запитванията (Фаза 4, решение 9), При пускането на живо (Фаза 6 и след нея)

### Community 91 - "rooms2.py"
Cohesion: 0.12
Nodes (33): accent_mat(), bed(), book(), bulb(), chair(), cushion(), dining_table(), drape() (+25 more)

### Community 92 - "Фаза 4 — визуализатор (само подове)"
Cohesion: 0.40
Nodes (4): Извън обхвата, Как работи (накратко), Стъпки, Фаза 4 — визуализатор (само подове)

### Community 93 - "ref_node_child_process"
Cohesion: 0.33
Nodes (4): [label = "run", runsArg = "5", base = "http://localhost:3100", ...given], out, results, tmp

### Community 94 - "zapitvania/[id]/page.tsx"
Cohesion: 0.06
Nodes (64): internalPath(), metadata, SiteInquiryPage(), assignText(), staffName(), metadata, SiteInquiriesPage(), OldInquiries() (+56 more)

### Community 95 - "own-photo.ts"
Cohesion: 0.07
Nodes (35): apply(), homography(), invert(), mul(), scale(), solve(), autoFloorMask(), below() (+27 more)

### Community 104 - "tones-ai.ts"
Cohesion: 0.19
Nodes (12): AiTone, BATCHES, [cmd, arg], earlierMeasure(), exportBatches(), merge(), OUT, readJson() (+4 more)

### Community 105 - "catalog/view.ts"
Cohesion: 0.14
Nodes (21): decision(), hrefOf(), metadata, one(), Raw, STATES, SURFACES, TryablePage() (+13 more)

### Community 106 - "inquiry.ts"
Cohesion: 0.11
Nodes (16): BUCKET, env(), esc(), HONEYPOT, Inquiry, inquiryEmailHtml(), row(), InquiryProduct (+8 more)

### Community 107 - "lib/catalog/types.ts"
Cohesion: 0.05
Nodes (49): 3.4. Как публичният сайт чете, без да става бавен, SectionId, 2.3. Как временните данни показват „не се знае“, CatalogRow, ListParams, CatalogView, s(), v() (+41 more)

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
Cohesion: 0.11
Nodes (9): { crops }, force, require, ROOT, sharp, H, sharp, derived (+1 more)

### Community 112 - "next"
Cohesion: 0.06
Nodes (100): ContentPreview(), metadata, one(), pages, Search, BlogPage(), date(), generateMetadata() (+92 more)

### Community 113 - "planks.ts"
Cohesion: 0.23
Nodes (15): at(), bestStrips(), detectPlanks(), endJoints(), findStrips(), Gray, layoutFrom(), median() (+7 more)

### Community 114 - "(panel)/page.tsx"
Cohesion: 0.29
Nodes (11): Count, Counter(), Dashboard(), inquiries(), Later(), Quality(), safe(), teamRows() (+3 more)

### Community 115 - "parse.ts"
Cohesion: 0.13
Nodes (25): BRAND_FIX, brandName(), CATEGORY_MATERIAL, colorNameFrom(), DURABILITY_ORDER, durabilityFrom(), formatFrom(), fromAc() (+17 more)

### Community 116 - "Снимки с надписи, лога, чертежи"
Cohesion: 0.40
Nodes (4): Comments, Какво да се направи, Снимки с надписи, лога, чертежи, Списък

### Community 117 - "lib/catalog/types.ts"
Cohesion: 0.06
Nodes (46): characteristicNames, durabilityLabels, materialLabels, moistureLabels, plankKindLabels, roomLabels, toneLabels, yesNo (+38 more)

### Community 118 - "CatalogFilters.tsx"
Cohesion: 0.21
Nodes (12): CatalogFilters(), applyRange(), change(), select(), Facet, FacetPicker(), looks, swatches (+4 more)

### Community 119 - "defaults.ts"
Cohesion: 0.05
Nodes (67): ContentCard(), frontBrands, frontFacts, frontHero, frontOffers, frontRooms, frontStory, frontTry (+59 more)

### Community 120 - "Фаза 5: 3D къщата и страниците на помещенията"
Cohesion: 0.33
Nodes (5): Две части, Договорът, Край на фазата, Проверка на качеството (DECISIONS Фаза 5 №5), Фаза 5: 3D къщата и страниците на помещенията

### Community 121 - "requirePage"
Cohesion: 0.08
Nodes (69): LegalEditorPage(), metadata, FirmPage(), metadata, metadata, PostEditorPage(), Props, BlogList() (+61 more)

### Community 122 - "„Помещения“: план и избор (декември 2026, шести кръг на полирането)"
Cohesion: 0.13
Nodes (14): 3D къщата, А. Да оставим 3D къщата и да я подобрим, Ако данните се сменят, Б. Избор на стая със снимки и продуктите веднага под него (избрано), В. Проста галерия, Избрах Б. Защо, Какво беше грешно, Какво е направено (+6 more)

### Community 123 - "RoomStudio.tsx"
Cohesion: 0.07
Nodes (44): applyCorners(), download(), onStroke(), colorFloorInto(), DetectResult, roomFromSegmentation(), SEG_GROUP_OF, SEG_GROUPS (+36 more)

### Community 124 - "createSiteSource"
Cohesion: 0.19
Nodes (6): 2026-12-07 — Админ панел: раздел „Каталог“ в локален режим, 2026-12-08 — Решения на собственика след M4 (връзките в блога, телефонът, публикуването, дискът), categoryWithChildren(), createSiteSource(), all(), siteFile()

### Community 125 - "check-admin-agent.ts"
Cohesion: 0.10
Nodes (25): agent(), ago(), check(), ctxFor(), enc, health(), main(), overflow() (+17 more)

### Community 126 - "[staya]/page.tsx"
Cohesion: 0.10
Nodes (32): metadata, Props, dynamicParams, generateMetadata(), Props, roomOf(), RoomPage(), RoomPicker() (+24 more)

### Community 127 - "ref_node_fs"
Cohesion: 0.09
Nodes (15): sourceCatalog, playwright, check(), main(), records(), results, shots, main() (+7 more)

### Community 128 - "Редизайн на М2 Флорингс"
Cohesion: 0.05
Nodes (39): Каталог на М2 Флорингс, Три варианта, Визуализатор, Връщане към предишната версия, Използвани скилове, Какво направих, Локален преглед и публикуване, Намиране и сравняване на продукти (+31 more)

### Community 131 - "createLocalStore"
Cohesion: 0.13
Nodes (30): contentFileFor(), redirectsFileFor(), audit(), changedFields(), clean(), createLocalStore(), mutate(), mutateContent() (+22 more)

### Community 132 - "product-type.ts"
Cohesion: 0.23
Nodes (10): productTypes, clean(), deriveProductType(), labelOf(), looksLikeType(), namesOf(), positionIn(), productTypeOf() (+2 more)

### Community 133 - "vizualizator/page.tsx"
Cohesion: 0.43
Nodes (6): generateMetadata(), itemId(), one(), Props, StudioPage(), studioRooms()

### Community 134 - "helper.ts"
Cohesion: 0.18
Nodes (16): RoomGroupId, Check, checksFor(), HelperItem, toneMatch(), RoomGroup, roomGroupOf(), INDOOR (+8 more)

### Community 135 - "lib.py"
Cohesion: 0.13
Nodes (11): curtain(), grid_plane(), _link(), quad(), sphere(), srgb(), tex_files(), tex_mat() (+3 more)

### Community 136 - "content/index.ts"
Cohesion: 0.10
Nodes (42): metadata, one(), Props, LocationsList(), metadata, Hours, ShowroomHours(), locationLabel (+34 more)

### Community 137 - "Какво се промени и защо"
Cohesion: 0.10
Nodes (20): Бележки от полирането (декември 2026), Ветрилото на телефон (трети кръг), Визуализатор, Горна лента и голямо меню (одобрени, не се пипат), Използвани skills, Какво се промени и защо, Каталози, Останалата начална страница (+12 more)

### Community 138 - "image-role-thumbs.mjs"
Cohesion: 0.18
Nodes (12): CACHES, firsts, lead, local(), name(), noFetch, rest, { series } (+4 more)

### Community 139 - "v"
Cohesion: 0.16
Nodes (15): ab(), bb(), cb(), lb(), Nb(), pb(), qa(), qb() (+7 more)

### Community 140 - "check-room-studio.mjs"
Cohesion: 0.12
Nodes (26): anchor(), args, dist(), EXPECT, failed, fallbackFlow(), LAMP, LOUNGE (+18 more)

### Community 141 - "Editors.tsx"
Cohesion: 0.11
Nodes (49): Action, AreaField(), CheckField(), Ctx, DocCtx, DocForm(), set(), FieldError() (+41 more)

### Community 142 - "fetch-images.mjs"
Cohesion: 0.12
Nodes (16): catalogFile, count, OUT, roles, ROOT, byId, cats, file() (+8 more)

### Community 143 - "rooms.py"
Cohesion: 0.33
Nodes (5): box(), cyl(), furniture_hol(), furniture_kuhnya(), furniture_spalnya()

### Community 144 - "eval-detect.mjs"
Cohesion: 0.15
Nodes (9): args, cpu, floorId, photos, pickFloor(), rows, settle(), summary (+1 more)

### Community 145 - "repair-links.ts"
Cohesion: 0.23
Nodes (9): decode(), encode(), LinkChange, LinkDecision, repairLinks(), main(), decide(), live() (+1 more)

### Community 146 - "inquiries_example.py"
Cohesion: 0.14
Nodes (6): AgentClient, main(), _NoRedirect, build_snapshot(), iso(), main()

### Community 147 - "package.json"
Cohesion: 0.08
Nodes (36): devDependencies, cheerio@^1.2.0, domhandler@^6.0.1, eslint@^9.39.5, eslint-config-next@^16.5.0, playwright@^1.65.2, postcss@^8.5.34, sharp@^0.35.6 (+28 more)

### Community 148 - "Примерните стаи, второ поколение (`public/visualizer/rooms2/`)"
Cohesion: 0.25
Nodes (7): `room.json`, Как се правят, Примерните стаи, второ поколение (`public/visualizer/rooms2/`), Проверка, Слоевете (една и съща камера за всички), Стаите, Цвят и сметката за светлината

### Community 149 - "a"
Cohesion: 0.25
Nodes (8): a(), Aa(), Ba(), hb(), Ia(), ob(), Xa(), ya()

### Community 150 - "HouseBlock.tsx"
Cohesion: 0.08
Nodes (22): Guard, HouseBlock(), HouseCanvas, Stage, HouseApi, brandsBlock, finderBlock, hero (+14 more)

### Community 151 - "Намиране на продукт в М2 Флорингс"
Cohesion: 0.29
Nodes (6): Измерване в Playwright, Как се получават предложенията, Какво казват данните, Критерии за приемане, Намиране на продукт в М2 Флорингс, Сравнение на решенията

### Community 153 - "wa"
Cohesion: 0.29
Nodes (7): J(), Ka(), kc(), La(), Na(), wa(), a()

### Community 154 - "seg-worker.mjs"
Cohesion: 0.40
Nodes (5): download(), FILES, load(), MEAN, STD

### Community 155 - "probe-seg.mjs"
Cohesion: 0.17
Nodes (9): ADE, DUMP, MEAN, MODEL, photos, SIDE, STD, sums (+1 more)

### Community 156 - "page"
Cohesion: 0.25
Nodes (9): Roca: временно извън визуализатора (2026-12-06, кръг 4), Другите марки: същият преглед на ъгъла (2026-12-06, кръг 5), Санитария: снимки отпред от сайта на производителя (`public/visualizer/materials/fixture/`), Снимки от сайтовете на производителите (`public/visualizer/materials/panel/`), Снимките на продуктите за пробване (`public/visualizer/materials/`), ADAPTERS, image(), norm() (+1 more)

### Community 157 - "Как посетителят намира продукт сред около 7 300 артикула"
Cohesion: 0.29
Nodes (6): Как посетителят намира продукт сред около 7 300 артикула, Какво още бави или обърква (честно), Какво поправихме сега, Пример 1: начинаещ, който ремонтира баня, Пример 2: светъл дървен под за хол, Пример 3: клиент с точен код на продукт

### Community 158 - "Преглед на началната страница на М2 Флорингс"
Cohesion: 0.40
Nodes (4): Посока, Преглед на началната страница на М2 Флорингс, Преди преработката, След преработката

### Community 159 - "snapshot-public.mjs"
Cohesion: 0.43
Nodes (6): base, fixed, get(), main(), normalize(), safe()

### Community 160 - "catalog/actions.ts"
Cohesion: 0.34
Nodes (18): actorOf(), bulkApply(), createPromotion(), draftStep(), fail(), liftBrand(), ok(), refreshSite() (+10 more)

### Community 161 - "auth/index.ts"
Cohesion: 0.22
Nodes (11): 0а.2. Какво остава, за да се свържат истинската база и входът, metadata, SignInPage(), signInAs(), signOut(), file, jar, store (+3 more)

### Community 164 - "lib/my-room.ts"
Cohesion: 0.20
Nodes (7): cache, EMPTY, MAX_PICTURES, read(), SavedPicture, SavedProduct, subscribe()

### Community 165 - "RoomStudio.tsx"
Cohesion: 0.07
Nodes (60): findMaterial(), Fix, place(), make(), Placed, Props, RoomStudio(), boxDrag() (+52 more)

### Community 166 - "serii/[slug]/page.tsx"
Cohesion: 0.06
Nodes (63): BulkReviewPage(), metadata, generateMetadata(), one(), Search, SeriesEditorPage(), ImagesTab(), SeoTab() (+55 more)

### Community 167 - "catalog.test.ts"
Cohesion: 0.14
Nodes (15): clock, file, form(), jar, owner, publish(), record(), saveBasics() (+7 more)

### Community 168 - "check-admin.ts"
Cohesion: 0.27
Nodes (15): check(), ctxFor(), failedCounter(), inquiryDir, keyboardAndPhone(), main(), menusAndDenials(), results (+7 more)

### Community 169 - "check-admin-catalog.ts"
Cohesion: 0.23
Nodes (19): check(), ctxFor(), digits(), fileOf(), flow(), main(), publicCard(), publicLabel() (+11 more)

### Community 170 - "slice-images.ts"
Cohesion: 0.25
Nodes (7): findSwatch(), Job, jobs, main(), OUT, ROOT, SRC

### Community 171 - "redirects.ts"
Cohesion: 0.11
Nodes (17): 0а.5. Раздел „Съдържание и SEO“ в локален режим (8 декември 2026), createContentReader(), read(), Админ панел: „Съдържание“ и „SEO“ в локален режим (етап 4 без пускането), Модел (както ще бъде в базата: `content_block`, `page`, `post`, `location`, `company_fact`, `redirect`, `seo_meta` с `*_version`), Права (§7), Проверки, byVariantSlug (+9 more)

### Community 172 - "inquiries/types.ts"
Cohesion: 0.09
Nodes (32): AgentInquiry, AgentInquiryItem, agentItem(), toAgentInquiry(), normalizePhone(), PhoneResult, StatusUpdate, InquiryAgentRefs (+24 more)

### Community 173 - "content/actions.ts"
Cohesion: 0.15
Nodes (31): Outcome(), useContentAction(), DraftTools(), History(), HistoryRow, PreviewFrames(), Viewport(), actorOf() (+23 more)

### Community 174 - "editorial-parts.ts"
Cohesion: 0.14
Nodes (13): aboutContent(), Brand, BrandGroup, linksIn(), collectPageLinks(), homeContent(), Part, Phone (+5 more)

### Community 175 - "createLocalContent"
Cohesion: 0.18
Nodes (10): audit(), blank(), copy(), createLocalContent(), docDiff(), publishInto(), same(), short() (+2 more)

### Community 176 - "content/validate.ts"
Cohesion: 0.15
Nodes (35): arr(), Checked, Errors, isImagePath(), isInternal(), obj(), Raw, readDoc() (+27 more)

### Community 177 - "check-admin-prod.ts"
Cohesion: 0.18
Nodes (15): actionIds(), ADMIN_URLS, check(), contentFiles, hash(), main(), MARKERS, publicBundles() (+7 more)

### Community 178 - "signer.py"
Cohesion: 0.24
Nodes (3): sign_request(), verify_test_vectors(), render()

### Community 180 - "InquiryFields.tsx"
Cohesion: 0.11
Nodes (19): FieldMessages, fieldMessages(), FormProduct, FormRoom, FormSource, InquiryFields(), submit(), newKey() (+11 more)

### Community 181 - "StudioStage.tsx"
Cohesion: 0.27
Nodes (10): StudioStage(), boxDown(), boxMove(), brushDown(), brushMove(), brushUp(), moveRing(), paint() (+2 more)

### Community 182 - "Админ панелът в локален режим"
Cohesion: 0.22
Nodes (8): Админ панелът в локален режим, Запитвания и агент „Сийка“, Каталогът, Къде е кодът, Проверките, Смяна на ролите, Стартиране, Съдържание и SEO

### Community 183 - "Header"
Cohesion: 0.10
Nodes (28): metadata, MyRoomPage(), barSections, HeartButton(), MyRoomCount(), base(), CheckIcon(), ChevronIcon() (+20 more)

### Community 184 - "loadSampleScene"
Cohesion: 0.33
Nodes (9): center(), facing(), floorMatrix(), keepMask(), loadImage(), loadSampleScene(), optional(), set() (+1 more)

### Community 185 - "Front.tsx"
Cohesion: 0.08
Nodes (28): OffersPage(), options, Props, departments, Front(), proofIcons, spaced(), thousands() (+20 more)

### Community 186 - "check-admin-content.ts"
Cohesion: 0.17
Nodes (26): check(), checks(), ctxFor(), flowFaq(), flowHours(), flowPage(), flowPhone(), flowPost() (+18 more)

### Community 187 - "review-photo-captions.mjs"
Cohesion: 0.28
Nodes (8): found, require, ROOT, score(), { series }, sharp, urls, worker()

### Community 188 - "Digest: Codex redesign as the base for polish (2026-12-06)"
Cohesion: 0.09
Nodes (21): 1. Git, 2. What Codex built and why (doc by doc), 3. Current state: header, home, catalog, product page, 4. Visualizer [V unless marked], 5. Test and quality commands, 6. The 10k-code-websites skill, 7. CLAUDE.md vs. Codex's design (the new design wins, so CLAUDE.md must change), 8. Open questions for the owner (+13 more)

### Community 189 - "content.test.ts"
Cohesion: 0.09
Nodes (25): homeRedirectDecisions, file, form(), jar, save(), store, checkLinks(), follow() (+17 more)

### Community 190 - "StudioRenderer"
Cohesion: 0.17
Nodes (10): compile(), isData(), StudioRenderer, make(), bind(), mat(), pick(), u() (+2 more)

### Community 193 - "CategoryTree"
Cohesion: 0.06
Nodes (61): DraftPagePreview(), metadata, CategoryPage(), generateMetadata(), load(), Props, generateMetadata(), load() (+53 more)

### Community 194 - "audit-discovery.mjs"
Cohesion: 0.20
Nodes (4): categories, products, { series }, vars

### Community 195 - "5. Етапите (по §11 на спецификацията)"
Cohesion: 0.22
Nodes (9): 5. Етапите (по §11 на спецификацията), Етап 1. Основа (подробно в §6) — ОТЛОЖЕН (раздел 0а), проверките за приемане са непроменени, Етап 2. Запитвания, Етап 3. Каталог, Етап 4. Съдържание, SEO, пускане, Етап 5. Истинските данни от Gensoft, Етап 6. Агенти (API), Етап 6б (по избор, по-късно). MCP (+1 more)

### Community 196 - "M2 agent contract v1"
Cohesion: 0.17
Nodes (12): 1. Principles, 2.1 Sources (the entry points that exist on the site), 2.2 Items, 2.3 Visualizer block, 2. Inquiry schema (implemented), 3. Status lifecycle (implemented; endpoint in section 5.2), 6. Request signing (implemented for the endpoints in section 5), 7. Versioning (+4 more)

### Community 197 - "ref_node_fs"
Cohesion: 0.09
Nodes (11): sharp, palettes, photos, REFS, tiles, [before, after, name = "predi-sled"], view(), VIEWS (+3 more)

### Community 198 - "4. Синхрон с Gensoft"
Cohesion: 0.25
Nodes (8): 4.1. Вътрешен договор, който конекторът трябва да изпълни, 4.2. Кой притежава кои полета, 4.3. Съпоставяне по код и пренасочвания, 4.4. Нови, променени, спрени, скок в цената, 4.5. Когато Gensoft не отговаря, 4.6. Първото истинско зареждане, 4.7. Какво трябва да се разбере от страната на Gensoft, 4. Синхрон с Gensoft

### Community 199 - "3. Етапи"
Cohesion: 0.18
Nodes (11): 3. Етапи, Етап А0. Честни текстове (S) — може веднага, Етап А1. Моделът на данните и „не се знае“ (L), Етап А2. Ясна цена (M), Етап А3. Проследимо запитване (L) — съвпада с етап 2 на `ADMIN_PLAN.md`, Етап А4. Статус „мостра в шоурума“ в панела (M), Етап Б1. „Моят проект“ без регистрация (M), Етап Б2. Предаване към шоурума (S/M) (+3 more)

### Community 200 - "M2 Python reference signer"
Cohesion: 0.50
Nodes (3): Example: list inquiries and update one status, Example: push the agent status, M2 Python reference signer

### Community 201 - "Админ панел на М2 Флорингс: проверка на спецификацията и план"
Cohesion: 0.22
Nodes (6): 0. Статус и решения (7 декември 2026), 10. Решенията от §12 на спецификацията, 7. Стратегия за тестовете, 8. Рискове (общо), 9. Какво трябва от собственика преди всеки етап, Админ панел на М2 Флорингс: проверка на спецификацията и план

### Community 202 - "site.spec.mjs"
Cohesion: 0.23
Nodes (10): audit(), auditProductPhotos(), categories, chooseDepartment(), productAltByPage, productPhotoIssues(), redirects, redirectSamples (+2 more)

### Community 203 - "6. Етап 1 подробно"
Cohesion: 0.25
Nodes (8): 6.1. Какво трябва преди началото, 6.2. Миграция `supabase/migrations/0001_foundation.sql`, 6.3. Код, 6.4. Проверки за приемане на етап 1, 6.5. Тестове на етап 1, 6.6. Рискове на етап 1, 6.7. Спиране, 6. Етап 1 подробно

### Community 205 - "3. Архитектура"
Cohesion: 0.29
Nodes (7): 3.1. База и схема, 3.2. Вход и права, 3.3. Файлове, 3.5. Фонови задачи, 3.6. Имейли, 3.7. Агенти, 3. Архитектура

### Community 206 - "Reveal.tsx"
Cohesion: 0.28
Nodes (8): reached(), Reveal(), show(), К1. Глобалното търсене в горната лента води към страница „404“, К2. При връщане към началната страница секциите остават напълно невидими (бял екран), К3. Синтактична грешка в CSS чупи правилото за „намалено движение“ (`prefers-reduced-motion`), К4. На мобилната версия липсва лепкавата долна лента „Обадете се“ / „Към шоурума“, Критично (чупи работата на сайта или нарушава задължително правило)

### Community 207 - "Важно (разваля удобството, данните или пречи на намирането)"
Cohesion: 0.11
Nodes (18): 1. Присъда по фази, 2. Резултати от техническите проверки, 3. Забележки по тежест, В1. Банята (5 501 продукта) трудно се филтрира по вид и няма филтър по покритие, В2. Размерите на плочките в Баня излизат в милиметри вместо в сантиметри (10× грешка), В3. Бутонът „Към продуктите“ в къщата на началната страница води към „404“, В5. Началната страница все още показва „Демо“ продукти и „Демо“ визуализатор вместо реалните, В6. Слаб контраст на текста върху снимката за визуализатора в мобилния каталог (+10 more)

### Community 208 - "5. Endpoints"
Cohesion: 0.29
Nodes (7): 5.1 List inquiries, 5.2 Update a status, 5.3 The inquiry as the agent sees it, 5.4 Errors, 5.5 Agent status push (implemented, M4), 5.6 What is not there yet, 5. Endpoints

### Community 209 - "pathOf"
Cohesion: 0.19
Nodes (18): cleanHtml(), collectTileImages(), crawlCategory(), addItems(), fetchHtml(), normKey(), parseAmount(), parseAvailability() (+10 more)

### Community 210 - "rooms2/fetch-assets.mjs"
Cohesion: 0.38
Nodes (6): dl(), get(), [kind, ...ids], sleep(), UA, USED

### Community 211 - "admin/layout.tsx"
Cohesion: 0.40
Nodes (4): AdminRoot(), dynamic, metadata, adminEnabled()

### Community 212 - "house/fetch-assets.mjs"
Cohesion: 0.40
Nodes (5): dl(), get(), [kind, ...ids], UA, USED

### Community 213 - "Production browser smoke tests"
Cohesion: 0.40
Nodes (4): Offline reports, Production browser smoke tests, Skipped by the owner's decision, What runs at both widths

### Community 214 - "Price"
Cohesion: 0.40
Nodes (5): 1.1. Технология, 1.3. Запитванията, 1.4. Визуализаторът, 1.5. Снимките, пренасочванията, съдържанието, променливите, 1. Какво е сайтът днес (проверено в кода)

### Community 215 - "assignHomeCategory"
Cohesion: 0.50
Nodes (3): 2026-12-03 — grill-me, Фаза 3 (намиране), Изпълнение на Фаза 3 — уточнения и отклонения (2026-12-03), assignHomeCategory()

### Community 217 - "Comments"
Cohesion: 0.40
Nodes (4): hintFitsName(), words(), Comments, series-grouping

### Community 221 - "main"
Cohesion: 0.50
Nodes (4): fixtures(), fixturesMain(), main(), ours()

### Community 224 - "formatLabel"
Cohesion: 1.00
Nodes (3): formatLabel(), d(), n()

## Knowledge Gaps
- **9 isolated node(s):** `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)`, `In-browser floor segmentation (ONNX Runtime, public/visualizer/models)`, `Demo records (data/products.demo.json, categories.demo.json, isDemo)` (+4 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1611 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **64 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `agent-http.ts`, `vizualizator/page.tsx`, `content/index.ts`, `status.test.ts`, `Editors.tsx`, `package.json`, `HouseBlock.tsx`, `SeriesView.tsx`, `catalog/actions.ts`, `SeriesCard.tsx`, `auth/index.ts`, `RoomStudio.tsx`, `serii/[slug]/page.tsx`, `content/actions.ts`, `InquiryFields.tsx`, `Header`, `Front.tsx`, `dev.ts`, `rows.ts`, `CategoryTree`, `dependencies`, `Reveal.tsx`, `pomoshtnik/page.tsx`, `admin/layout.tsx`, `app/layout.tsx`, `guard.ts`, `zapitvania/[id]/page.tsx`, `pretsizen-pod/page.tsx`, `catalog/view.ts`, `(panel)/page.tsx`, `CatalogFilters.tsx`, `defaults.ts`, `requirePage`, `[staya]/page.tsx`?**
  _High betweenness centrality (0.095) - this node is a cross-community bridge._
- **Are the 24 inferred relationships involving `ortWasmThreaded()` (e.g. with `ab()` and `bb()`) actually correct?**
  _`ortWasmThreaded()` has 24 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Bulgarian UI, normal case, tabular digits`, `graphify knowledge graph usage rules`, `Feature spec (.scratch/<feature-slug>/spec.md)` to the rest of the system?**
  _9 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `M2 Florings new website (Next.js App Router, TypeScript, Tailwind 3)` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `lib/catalog/types.ts` to `agent-http.ts`, `product-type.ts`, `tones.ts`, `content/index.ts`, `placement.ts`, `status.test.ts`, `inquiries/store.ts`, `repair-links.ts`, `package.json`, `quality.ts`, `SeriesView.tsx`, `auth/index.ts`, `group.ts`, `SeriesCard.tsx`, `RoomStudio.tsx`, `catalog.test.ts`, `inquiries/types.ts`, `content.test.ts`, `ref_node_path`, `rows.ts`, `CategoryTree`, `capture.ts`, `RoomId`, `plank-layout.ts`, `slugify`, `guard.ts`, `zapitvania/[id]/page.tsx`, `own-photo.ts`, `inquiry.ts`, `parse.ts`, `lib/catalog/types.ts`?**
  _High betweenness centrality (0.055) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `Series` (e.g. with `2. Разминавания със спецификацията и какво предлагам` and `3.4. Как публичният сайт чете, без да става бавен`) actually correct?**
  _`Series` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `agent-http.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.042071197411003236 - nodes in this community are weakly interconnected._