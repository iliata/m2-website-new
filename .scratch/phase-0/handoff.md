# Предаване — край на сесията, Фаза 0 (2026-12-03)

## Състояние
Фаза 0 е готова и чака одобрение. **Нищо не е commit-нато** (commit само след одобрение, CLAUDE.md правило 7).
Git е инициализиран локално (`main`), без отдалечено хранилище (решение 2).

## Какво има
- `DECISIONS.md` — 10-те решения от grill-me + техническите. `CLAUDE.md` — пренаписан с общите правила.
- Next.js 16.5 / React 19 / Tailwind 4 / TypeScript 7 / Vitest 5 / Playwright 1.65 / sharp.
- `data/` (идентично с D:\M2\data), `.scrape-cache/` (1 597 файла), `scripts/scrape.ts` + `lib/slug.ts`
  (оправена грешка с „-ия“) + минимални `lib/catalog/types.ts` и `config/sections.ts`, без които скриптът не тръгва.
- `public/img/` — 30 нарязани WebP (`npm run images`). `content/placeholder-images.ts` — списъкът им с alt текстове.
- `.claude/skills/m2-brand/SKILL.md`.
- Временна страница `/` за преглед. Скрийншоти: `screenshots/phase-0/`.

## Следващо (Фаза 1, след одобрение)
1. commit на Фаза 0.
2. Пълните токени от заданието в `styles/tokens.css` (типография, движение, отстъпи).
3. Началната страница по `_start/home.html`, секция по секция, + мобилна версия; меню без BG/EN (решение 1).
4. unslop одит, скрийншоти, спиране.

## Капани
- Кешовете са на D: (`D:/dev-cache/…`; в TS пътищата са с наклонени напред черти — обратните се губят в heredoc).
- В Git Bash `npm run screenshots -- phase-x /` превръща `/` в път към Git; без път скриптът снима `/`.
  За други адреси: `MSYS_NO_PATHCONV=1`.
- При подмяна на снимка със същото име next/image показва старата: `npm run images` вече чисти кеша сам.
- `INTEGRATIONS.md` е от стария проект; описанието на `CatalogSource` в него се обновява във Фаза 2.
- `AGENTS.md` се пише от `next dev` — оставя се и се commit-ва.
