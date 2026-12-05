# Фаза 5: 3D къщата и страниците на помещенията

Status: in progress

Решенията: `DECISIONS.md` → „grill-me, Фаза 5“ (1–16). Тук е разделението на работата и договорът между частите.

## Две части

| Част | Кой | Файлове (само тези) |
|---|---|---|
| A. 3D къщата | агент Claude Fable 5.2 | `visualizer/blender/house/**`, `public/house/**`, `components/house3d/**`, `lib/house3d/**`, `content/house3d.ts`, `docs/ASSETS.md`, `docs/HOUSE3D.md`, `components/home/RoomsHouse.tsx` (вграждане с резервна снимка), `package.json` (three, @react-three/fiber, @react-three/drei), `styles/tokens.css` (само нови токени за 3D панела, ако трябват) |
| B. Стаите | основната сесия | `lib/catalog/rooms.ts` (+ тест), `app/pomeshtenia/**`, `content/rooms.ts`, `content/navigation.ts`, картата на сайта, `DECISIONS.md` |

## Договорът

- `components/house3d/HouseBlock.tsx` (клиентски): `HouseBlock({ mode: "section" | "full", initialRoom?: RoomId, zoomed?: boolean })`.
  Решава сам: 3D или резервната снимка с точките (днешният `RoomsHouse`). `section` — на началната (същата рамка);
  `full` — `/pomeshtenia` (на цял екран). `initialRoom` + `zoomed` идват от `/pomeshtenia?staya=<стая>` („Вижте в 3D“).
- Панелът на избраната стая: „Към продуктите“ → `roomProductsHref(id)` = `/pomeshtenia/<стая>` (`content/rooms.ts`).
- Кадри на стаите за страниците: `public/house/rooms/<стая>.jpg` (≈ 1600×1000, от Blender, без надписи) —
  ползват се в `/pomeshtenia/<стая>`. Докато ги няма — снимката на къщата.
- Подовете в 3D: същите атласи и истински размер като визуализатора (`data/visualizer/floors.json`,
  `public/visualizer/floors/*.webp`, `lib/visualizer/planks.ts`), списъкът — `visualizerFloors()`.
- „Запазете в Моята стая“ — `lib/my-room.ts`, както във визуализатора.

## Проверка на качеството (DECISIONS Фаза 5 №5)

Преди вграждането: рендер от ъгъла на `_start/images/dollhouse.jpg`, сравнение едно до друго
(`D:/dev-cache/house/compare.png`). Не стига → спиране, предложение за готов модел (цена, лиценз).

## Край на фазата

Скрийншоти desktop 1440 и mobile 390 (`screenshots/phase-5/`): къщата, приближена стая със сменен под,
страница на стая, `/pomeshtenia`, резервната снимка на слаб телефон. Отчет, спиране, commit след одобрение.
