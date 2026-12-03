# Предаване — Фаза 1 (дизайн система и начална страница)

Статус: готово, чака одобрение от собственика. **Commit още не е направен** (прави се след одобрение).

## Какво има
- `styles/tokens.css` — всички дизайн стойности (+ мобилни замени до 700 px); `styles/globals.css` — връзка токени → класове,
  компонентни класове (`.btn*`, `.chip`, `.sw`, `.arr*`, `.nav-link`, `.pin`…), анимации, reveal.
- `app/page.tsx` — началната страница: Hero, Strengths, SectionsGrid, Finder, RoomsHouse, VisualizerTeaser,
  NewInShowroom, ShowroomBlock, Brands, Footer (`components/home/*`, `components/Header.tsx`, `SearchDialog.tsx`, `Footer.tsx`).
- Текстовете: `content/home.ts`, `site.ts`, `navigation.ts`, `rooms.ts`, `finder.ts`, `brands.ts`, `demo.ts`.
- Логика с тестове: `lib/finder.ts` (адрес и обобщение на помощника), `lib/slug.ts`. 8 теста минават.
- Решенията и отклоненията: `DESIGN.md` (раздел Фаза 1).

## Проверено
- `npm run typecheck`, `npm test`, `npm run build` — минават.
- Браузър 1440: падащото меню (Esc затваря), търсенето (фокус, писане). 390: менюто на цял екран.
- Скрийншоти: `screenshots/phase-1/`.

## Връзки към още несъществуващи страници (идват по-късно)
`/produkti`, `/podove`, `/steni`, `/vrati`, `/banya`, `/navan`, `/za-profesionalisti`, `/pomoshtnik`, `/pomeshtenia/*`,
`/tarsene` (Фаза 3); `/vizualizator` (Фаза 4); `/shourum`, `/zapitvane`, `/moyata-staya`, страниците във футъра (Фаза 6).

## Следващо
- След одобрение: commit „Фаза 1: дизайн система и начална страница“.
- Фаза 2 (данни) на Opus high: първо grill-me (макс. 10 въпроса), отговорите в `DECISIONS.md`.
- Демо съдържание за смяна: „Ново в шоурума“ (`content/demo.ts`), „Светъл дъб · демо“ в hero, подовете във визуализатора.
