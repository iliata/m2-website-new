# Фаза 2 — предаване (2026-12-03)

Състояние: всички задачи 01–09 са `done`. Чака одобрение от собственика → после commit.

## Какво има
- `data/products.json` — 7 319 продукта (пълно изтегляне, после `--offline` с новия код: `secondaryPrice`, `isPromo`, `listedIn`).
- `data/catalog.json` — 6 432 серии / 7 295 варианта (`npm run catalog`). Чете се само през `lib/catalog/json-source.ts`.
- `data/review/review.csv` — 682 реда за собственика (тон 641, влага 16, вид 15, издръжливост 8, отопление 1, групиране 1).
  Попълнен → запазва се като `data/review/answers.csv` → `npm run catalog`.
- AI (само в Claude Code, решение 8): `data/enrichment/series-facts.json`, `color-names.json`, `tones.json`,
  `collections.json`, `grouping-ok.json`; входове `batches/`, изходи на агентите `out/`.
- Снимки за тона: `D:/dev-cache/tone-images` (оригинали), `D:/dev-cache/tone-thumbs` (320 px) — извън проекта.

## Команди
`npm run scrape` · `npx tsx scripts/scrape.ts --offline` · `npm run catalog` · `npm run ai -- export 25 | merge` ·
`npm run tones` · `npm run tones-ai -- export 50 | merge` · `npm test` (85) · `npm run typecheck` · `npm run build`.

## За Фаза 3 (бележки от агентите и проверката)
- `data/catalog.json` е ~24 MB → да се раздели (индекс + серии), за да не се чете целият при всяка страница.
- Описанията имат остатъци от стария сайт („Виж пода в твоята стая…“, „Проектирай залата си в 3D…“, празни
  „Data sheet“, телефон/имейл в текста) → чистене преди показване.
- Първата снимка не е подходяща като основна при: Grabo спортни (технически разрез с надписи), HDPS IL14 (чертеж),
  HK холкер (надписи „този продукт“), Yles Kytos (надписи); сцени с табели („CREATIVITY IS EVERYTHING“, „sisters“,
  „CHALLENGE YOURSELF“) → правило 6, решение на собственика.
- Вариантите на Murso/ESCO се различават по модел, не по цвят → етикетът на варианта е „име · код“ (labelTwins).
- Баня (5 501) и Врати (242): по решение 5 — старата таблица на човешки език, без AI.
- Подробни бележки: `issues/04`, `05`, `06` (раздел Comments).
