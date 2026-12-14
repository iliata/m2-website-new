# M2 Флорингс — нов сайт

Нов сайт за М2 Флорингс (стар сайт: https://m2-bg.com), започнат от нулата на 2026-12-03.
Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4. Само локално (без GitHub), засега само localhost;
по-късно Cloudflare (виж `DECISIONS.md`).

**Основата на дизайна вече е редизайнът на Codex** (tag `codex-redesign-v1`) **плюс полирането върху него**
(клон `claude/polish`, `DECISIONS.md` → „2026-12-06 — Полиране върху редизайна на Codex“, `CLAUDE_POLISH_NOTES.md`).
Макетът в `_start/` остава само за справка; той вече НЕ е закон.
Посоката: жив, въздушен, луксозен шоурум по примера на ekomia.de: светъл фон, големи снимки, движение,
безсерифен шрифт. Топлите цветове и бордото се пазят.
- **Горната лента и голямото меню са одобрени от собственика и не се променят** (`components/Header.tsx`,
  `content/menu.ts`, стиловете `.hx*` в `styles/polish.css`). Новото се прави в техния стил.
- **Първият екран е одобрен:** ветрило от смесени истински мостри + текст, два бутона и разделите до него
  (`components/home/FrontHero.tsx`, `content/front.ts`). Заглавието, бутоните и разделите трябва да се виждат
  без скрол на всички ширини (`scripts/check-polish.mjs` го проверява).
- **Шрифтове:** Onest за текста, Geologica за заглавията (`--m2-display`).
- **Снимки:** истински снимки на производителите, проверени за надписи и лога. Рисуваните 3D стаи се ползват
  само в 3D къщата. AI изображения са позволени само ако показват истински продукти от каталога.
СЪДЪРЖАНИЕТО идва от заданието и истинските данни.

Старият проект `D:\M2` НЕ се продължава. От него са взети само `data/`, кешът на изтеглянето и `scripts/scrape.ts`.

## Общи правила (задължителни)

1. **Не продаваме онлайн.** Няма количка, плащане и поръчки. Действията, по важност:
   1. посещение в шоурума (водещо) — София, бул. Симеоновско шосе 120;
   2. телефон **+359 885 28 10 01**;
   3. запитване. **Запитване за оферта е позволено**: от продукт и от „Моята стая“.
   Текстовете и адресите на действията са в `content/site.ts`.
2. **Човешки език навсякъде.** Техническият термин стои само като пояснение:
   „Клас 32“ се показва като „За дом с деца и домашни любимци“, а „клас 32“ е в скоби или в подсказка.
3. **Никакви измислени данни.** Цени, характеристики и марки идват само от данните. Липсващото остава празно.
   Демо данни са позволени само временно и са ясно означени като демо.
4. **Всички цветове, шрифтове, разстояния, радиуси и анимации са само в `styles/tokens.css` и в началото на
   `styles/polish.css`** (променливите `--m2-*` и `--px-*`; `polish.css` се зарежда последен и надделява).
   В компонентите няма твърди стойности: без `#hex`, `rgb()`, `style={{ color }}`, без вградената палитра на Tailwind
   (изключена е). Само семантични класове, които четат токените.
5. **Къде се записва какво:** дизайн решения → `DESIGN.md`; общи решения и отговори от grill-me → `DECISIONS.md`;
   данните → `docs/DATA.md`; визуализаторът → `docs/VISUALIZER.md`. Решеното не се пита отново.
6. **Всяка снимка се проверява** за надписи, ругатни, чужди лога и водни знаци, преди да влезе в сайта.
7. **Работа по фази.** След всяка фаза: скрийншоти desktop 1440 и mobile 390 (`npm run screenshots`), СПИРАНЕ и
   чакане на одобрение. **Commit се прави едва след одобрение.**
8. **Диск C: е почти пълен.** Временните файлове, кешът на npm и браузърите за скрийншоти са на D:
   (`D:\dev-cache\…`, зададено в `.npmrc` и в `scripts/`). Не се инсталира нищо глобално на C:.
9. **Продуктите се четат само през `lib/catalog/`** (`CatalogSource`). Компонентите не четат `data/*.json` директно.
   Сега източникът е JSON, по-късно Gensoft (`INTEGRATIONS.md`).
10. **Текстовете и списъците** (меню, раздели, марки, помещения, контакти) са в `content/*.ts`, не в JSX.
11. **Отчетите към собственика** са пълни, на български и разбираеми за човек без технически познания.
    Caveman е само за вътрешната работа.

## Фази

0. Основа (проект, данни, нарязани снимки, skill `m2-brand`).
1. Дизайн система и начална страница по `home.html` (+ мобилна версия).
2. Данните: пълно изтегляне, Серия → Варианти, характеристики, AI обогатяване. grill-me преди началото.
3. Намиране: каталог по `catalog.html`, страница на серия по `product.html`, помощник за избор, SEO.
4. Визуализатор (нов, от нулата), само подове: примерни стаи + своя снимка, „Моята стая“, изпращане на запитвания. grill-me преди началото.
   4б. Визуализатор: стени (панели, плочки, фаянс) и врати — веднага след Фаза 4.
   4в. Визуализатор: баня — веднага след 4б.
5. 3D къщата (react-three-fiber). grill-me преди началото.
6. Останалите страници, 301 пренасочвания, SEO.
7. MCP сървър (mcp-builder).

**Не правим сега:** връзка с Gensoft, пускане на живо, финално доизпипване на дизайна. Админ панелът е само в
локален режим (`docs/ADMIN.md`, `ADMIN_PLAN.md` §0а): без база, без истински вход, в продукционна сборка дава 404.

## Структура

```
_start/              одобреният макет и оригиналните снимки (само за справка)
app/                 страници (App Router)
components/          React компоненти — само семантични класове
config/sections.ts   шестте раздела: Подове, Стени, Врати, Баня, Навън, За професионалисти
content/*.ts         текстове и списъци
lib/catalog/         types.ts (CatalogSource и типовете), източниците на данни
data/*.json          данни от стария сайт (scripts/scrape.ts), redirects.json за 301
styles/tokens.css    дизайн стойностите от основата
styles/polish.css    стойностите и стиловете от полирането (лента, меню, каталози, продуктови страници)
styles/front.css     началната страница
styles/globals.css   Tailwind + връзката токени → класове + базови стилове (само var(--…))
public/img/          нарязаните снимки от макета (временни, докато дойдат истинските)
scripts/             scrape.ts, slice-images.ts, screenshots.ts
.scratch/<фаза>/     spec.md и issues/ за всяка фаза
```

## Команди

- `npm run dev` — разработка на http://localhost:3000
- `npm run build` / `npm start` — продукционна версия
- `npm run typecheck` — проверка на типовете
- `npm test` — тестове (Vitest)
- `npm run scrape` — изтегляне от m2-bg.com (продължава от кеша, 1,5 s между заявките)
- `npm run images` — нарязва снимките от `_start/images/` в `public/img/`
- `node scripts/check-polish.mjs [адрес] [пътища]` — шест ширини (320–1440) × основните страници: отговор, заглавие,
  хоризонтален скрол, грешки, счупени снимки, първият екран на началната (сайтът трябва да върви)
- `NEXT_DIST_DIR=.next-prod npx next build` и `next start -p 3100` със същата променлива — продукционна версия
  до работещия `npm run dev` (за Lighthouse; Lighthouse е в `D:\dev-cache	ools\lh`, не е глобален)
- `npm run screenshots -- <фаза>` — скрийншоти 1440 и 390 (сайтът трябва да върви на :3000) → `screenshots/<фаза>/`; страниците над 8000 px
  се записват на части (`<име>-2.png`, …). В Git Bash пред пътищата: `MSYS_NO_PATHCONV=1`
- Филтрите и търсенето работят в браузъра върху готови файлове `/idx/*.json` (`lib/catalog/facets/`, DECISIONS.md № 131–132):
  `npx tsx --conditions=react-server scripts/cx/facets-report.ts > reports/facets-report.md` — кои групи филтри се показват
  по категории, с покритието, и колко тежат файловете (`docs/plans/filters-facets.md`); проверките с браузър са в
  `tests/e2e-smoke/cx.spec.mjs` (вървят с `npm run test:e2e:smoke` и срещу пробния сайт с `npm run test:e2e:nav-staging`)
- `npm run check:needinfo` — какво още липсва преди пускане: непопълнените ключове в `content/needinfo.ts` и страниците от
  последната сборка с видим маркер `[TODO: …]`; с `-- --launch` спира с грешка (`docs/NEEDINFO.md`, DECISIONS.md № 138)
- `npx tsx --conditions=react-server scripts/collections.ts` — колекциите (DECISIONS.md № 139): отчет по категории в
  `reports/collections-report.md` и списъкът за преглед `data/review/collections.json`; с `--suggest` извежда познатите
  имена в `data/collections.json` от данните (после се преглеждат на ръка). `npx tsx scripts/check-collections-admin.ts` —
  „Каталог → Колекции“ в панела на 1440 и 390 (сайтът при разработка)
- `npm run prices:refresh-old-site` — цените от стария сайт (№ 140): проба, която само пише отчет с разликите в `reports/`;
  с `-- --apply` записва новите цени, пази предишните в `data/prices/history/` и датата в `data/prices/version.json`
  („Цени към <дата>“ на сайта); след това `npm run catalog`
- `npx tsx scripts/check-bath-review.ts` — „Каталог → Преглед на Баня“ в панела на 1440 и 390 (сайтът при разработка; № 134)
- `npm run check:redirects` — всяка цел в `data/redirects.json` е страница на сайта, без вериги (без мрежа)
- `npm run visualizer:floors [вариант…]` — изрязва дъските за визуализатора (праг, отчет, `data/review/visualizer-floors.json`)
- `npm run admin:seed` — примерни данни за панела (`/admin`, само при `npm run dev`); `npm run check:admin` и
  `npm run check:admin-prod` — проверките на панела (`docs/ADMIN.md`)
- `npm run check:agent-catalog` — каталожният индекс за агента на живо (подпис, повторение, 304, страници, нов ETag
  след „Публикувай“); сайтът върви с тестовите ключове и `M2_AGENT_CATALOG_ORIGIN`, виж началото на файла
- `npx tsx --conditions=react-server scripts/check-project.ts` — „Моят проект“ на 390 и 1440: добавяне в стаи, споделяне,
  печат, едно запитване и панелът (сайтът при разработка с `INQUIRY_LOCAL_STORE`, виж началото на файла)
- `npx tsx --conditions=react-server scripts/check-doors.ts` — конфигураторът на врати на 390 и 1440: седемте стъпки,
  цената по редове, запитването, панелът, връзката и печатът (сайтът при разработка с `M2_DOOR_CONFIG_PRICES=1` и
  `INQUIRY_LOCAL_STORE`, виж началото на файла); `npx tsx scripts/door-data.ts` — данните му (`docs/DOOR-CONFIGURATOR.md`);
  `npx tsx scripts/door-prices.ts --markup <коефициент>` — внася ценовите отчети за вратите в `.door-data/` (извън git):
  набор с крайни цени за сборката (`M2_DOOR_DATA=public`) и отчет по колекции (`docs/DOOR-CONFIGURATOR.md` § 10);
  `npx tsx scripts/check-door-data.ts` — предпазителят преди сборка: наборът с крайните цени, дялът модели без цена, дръжките
  (`cf:build` го пуска сам и спира при проблем);
  `npx tsx scripts/door-catalog.ts` — вратите и дръжките Barański в каталога от същия набор (`data/door-catalog.json` без цени,
  чертежите в `public/img/door-drawings/`); след него `npm run catalog` и `npm run redirects` (`docs/DOOR-CONFIGURATOR.md` § 11);
  `npx tsx scripts/door-catalog-match.ts` — кой продукт от каталога към коя колекция и модел води бутонът „Конфигурирай вратата“;
  `npx tsx scripts/check-doors-admin.ts` — внасянето на данните му през панела („Каталог → Конфигуратор на врати“)
- `npm run cf:build` — сборката за пробния сайт в Cloudflare Workers (нищо не качва): каталогът на парчета
  (`npm run shards` → `.shards/`), Worker-ът в `.open-next/`, готовите страници под `_html/` и проверка на лимитите
  на безплатния план. `npm run cf:preview` го пуска местно на :8787 (workerd, местна D1; ключовете за проба са в
  `.dev.vars`, извън git). `npm run cf:deploy` (с предпазител: качва само завършена и цяла сборка, `docs/DEPLOY.md`) качва на `*.workers.dev` — **само след изрично потвърждение от
  собственика**. Подробности: `DECISIONS.md` → „Пробен сайт в Cloudflare Workers“
- Имейлите (Brevo): без ключ при разработка писмата отиват в `.admin-local/mail-outbox/`; ръчните стъпки за
  ключа и DNS са в `docs/MAIL.md`

## Език и стил на текста

Целият интерфейс е на български. Малките надписи (13 px, главни, 0.08em) идват от макета и са позволени;
другаде без ГЛАВНИ БУКВИ. Цифрите са tabular (зададено глобално).

## Skills

Installed for this project. Plugins are enabled in `.claude/settings.json` (project scope); copied skills live in `.claude/skills/`.

### Design (pages, components, look and feel)
- **unslop** (`unslop:unslop`) and **taste-skill** (`taste-skill:design-taste-frontend`) are the main drivers for any page or component work. Use them together: taste-skill builds, unslop removes anything that looks AI-made or templated.
  taste-skill has a Stop hook that runs its own browser "finish gate" after design turns. It needs Node 22+ and Chrome/Edge.
  **The approved header, mega menu and home hero are never changed**, even if unslop flags them: unslop audits run after every design phase and fix only new work.
- **m2-brand** (`.claude/skills/m2-brand/`) holds M2's brand facts, palette, type, voice and action order. Load it for any page, copy or design work.
- **ui-ux-pro-max** (`ui-ux-pro-max:ui-ux-pro-max`, plus `design-system`, `ui-styling`) is for the design system: tokens, type scale, palettes, UX rules. Its output goes into `styles/tokens.css` / `styles/polish.css` only, never into components (rule 4). It never changes the approved header and hero; in this project it is used only for UX rules (forms, filters, navigation, the product finder, accessibility).
  Its `brand`, `banner-design`, `slides` and `design` (logo/CIP generation with paid image APIs) skills are not part of this project's workflow.
- **frontend-design** (`example-skills:frontend-design`) is a fallback only, when the skills above don't fit. Never run all three design drivers at full strength on the same task.
- Do not use `example-skills:brand-guidelines` or `example-skills:theme-factory`: they apply Anthropic's/preset brands, not M2's.
- All design rules above still apply: tokens only in `tokens.css`, every design decision logged in `DESIGN.md`.

### 3D dollhouse / room visualizer
- **threejs-react-three-fiber** is the only React Three Fiber skill (R3F 9 / React 19, matches this project). Use it for every R3F component.
- Supporting three.js skills (three.js r186): `threejs-fundamentals`, `threejs-geometry`, `threejs-materials`, `threejs-textures`, `threejs-lighting` (includes shadows), `threejs-loaders`, `threejs-asset-pipeline` (glTF/Draco/KTX2 optimisation), `threejs-interaction` (raycasting, controls), `threejs-animation`, `threejs-shaders`, `threejs-postprocessing`, `threejs-performance`, `threejs-errors-rendering` (black screen, wrong colours, z-fighting).
- Rarely needed here: `threejs-impl-physics`, `threejs-impl-audio`, `threejs-impl-xr`, `threejs-impl-ifc-viewer`.

### Before big features
- Run **/grill-me** (mattpocock-skills) before starting the visualizer, the product finder, the dollhouse, or any other large feature, so the plan is questioned before code is written.
- Other mattpocock-skills (`to-spec`, `to-tickets`, `tdd`, `diagnosing-bugs`, `domain-modeling`, `code-review`, …) are available; issue tracker and domain docs are configured below.

### Understanding the codebase and catalog
- **graphify** (`.claude/skills/graphify/`) builds a knowledge graph in `graphify-out/` (`graph.html`, `GRAPH_REPORT.md`). Rules for using it are in the `## graphify` section below. Rebuild with `/graphify .` after big changes, `graphify update .` after code changes.

### Long build sessions (Caveman)
- **caveman** (plugin `caveman@caveman`, skill only, no CLI/proxy) makes replies short to save tokens. `.caveman.json` sets `defaultMode: "manual"`, so every session starts **off**.
- Turn on with `/caveman` (or `/ultracave` for even shorter) for long build or refactor sessions. Turn off with `/caveman off` or "stop caveman". `/caveman status` shows the mode.
- **Always off when writing or editing Bulgarian website copy** (`content/*.ts`, page texts, blog, product descriptions) and any user-facing text. Code, commands and error messages are never shortened.
- Do not use its Caveman Cloud skills (`caveman-setup`, `caveman-discover`, `caveman-manage`, `caveman-optimize`, `caveman-evidence-review`): they route LLM traffic through an external service.

### SEO, schema, keeping rankings
- **seo-audit**: technical and on-page SEO: indexing, canonicals, redirects, titles and meta, Core Web Vitals, internal linking. Use it whenever routes, metadata or redirects change. The old URLs (`/bg/38/laminat.htm`, `/bg/item/...`, `/bg/blog-...`) must keep working; 301s come from `data/redirects.json`.
- **schema**: JSON-LD structured data (Product, Organization/LocalBusiness for the showroom, BreadcrumbList, Article for the blog). Product has an `Offer` with price, EUR and availability `InStoreOnly` and `valueAddedTaxIncluded` (never a stock state: no InStock/BackOrder, DECISIONS.md № 41), no buy button; no Offer for „цена при запитване“ (owner decision, DECISIONS.md Фаза 3 №13).

### Connecting external agents and platforms
- **mcp-builder** (`example-skills:mcp-builder`) is for building an MCP server that exposes the catalog (through `CatalogSource`, never `data/*.json`), inquiries and saved rooms. Follow `INTEGRATIONS.md`.

### Skill authoring
- **skill-creator** (`example-skills:skill-creator`) is for creating or tuning project skills and running their evals.

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
