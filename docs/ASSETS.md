# Чужди материали в сайта (модели и текстури)

Правило (DECISIONS, grill-me Фаза 5 №5): в 3D къщата влизат **само материали с лиценз CC0** (обществено достояние —
могат да се ползват търговски, без да се посочва автор и без заплащане). Без CC-BY, без „non-commercial“, без платени
модели, без услуги за генериране. Всяко ново нещо се записва тук, преди да влезе в модела.

Източник на всичко долу: **Poly Haven** (https://polyhaven.com, лиценз CC0 за всички материали:
https://polyhaven.com/license). Свалят се с `node visualizer/blender/house/fetch-assets.mjs` в
`D:/dev-cache/house/assets/polyhaven/` (извън проекта). В сайта стига само олекотеният `public/house/house.glb`.
От ambientCG не е взето нищо.

## Модели (мебели и растения)

| Модел | Адрес | Лиценз | Къде е в къщата | Промени |
|---|---|---|---|---|
| Sofa 02 | https://polyhaven.com/a/sofa_02 | CC0 | хол — диванът | уголемен 1,3×; тапицерията е пребоядисана в синьо (релефът е оригиналният) |
| Coffee Table Round 01 | https://polyhaven.com/a/coffee_table_round_01 | CC0 | хол — масичката | смалена до 0,72× |
| Mid Century Lounge Chair | https://polyhaven.com/a/mid_century_lounge_chair | CC0 | хол — креслото | — |
| Side Table Tall 01 | https://polyhaven.com/a/side_table_tall_01 | CC0 | хол — стойката с вазата | по-малко триъгълници |
| Side Table 01 | https://polyhaven.com/a/side_table_01 | CC0 | спалня — двете нощни шкафчета | — |
| Modern Arm Chair 01 | https://polyhaven.com/a/modern_arm_chair_01 | CC0 | кабинет — столът | възглавниците са пребоядисани в червено |
| Steel Frame Shelves 03 | https://polyhaven.com/a/steel_frame_shelves_03 | CC0 | кабинет — етажерката | — |
| Desk Lamp Arm 01 | https://polyhaven.com/a/desk_lamp_arm_01 | CC0 | кабинет — лампата на бюрото | по-малко триъгълници |
| Outdoor Table Chair Set 01 | https://polyhaven.com/a/outdoor_table_chair_set_01 | CC0 | тераса — масата с двата стола | — |
| Wicker Basket 01 | https://polyhaven.com/a/wicker_basket_01 | CC0 | коридор — кошницата на пейката | по-малко триъгълници |
| Ceramic Vase 01 | https://polyhaven.com/a/ceramic_vase_01 | CC0 | хол, кабинет — вази | по-малко триъгълници |
| Ceramic Vase 03 | https://polyhaven.com/a/ceramic_vase_03 | CC0 | хол, баня — вази | по-малко триъгълници |
| Potted Plant 01 | https://polyhaven.com/a/potted_plant_01 | CC0 | тераса — високото растение | по-малко триъгълници |
| Potted Plant 02 | https://polyhaven.com/a/potted_plant_02 | CC0 | хол, спалня, баня, кабинет, тераса — саксията с големите листа | по-малко триъгълници |
| Potted Plant 04 | https://polyhaven.com/a/potted_plant_04 | CC0 | хол, кухня, кабинет, тераса — малкото сукулентче | по-малко триъгълници |

При изнасянето за сайта текстурите на моделите се смаляват до 512 px и остава само цветът (без картите за релеф и
грапавост; изключение — релефът на дивана).

## Текстури

| Текстура | Адрес | Лиценз | Къде е | Промени |
|---|---|---|---|---|
| Laminate Floor 02 | https://polyhaven.com/a/laminate_floor_02 | CC0 | подът по подразбиране в хола, спалнята и кухнята | променена яркост и наситеност (`textures.mjs`) |
| Laminate Floor 03 | https://polyhaven.com/a/laminate_floor_03 | CC0 | подът по подразбиране в кабинета | по-светла |
| Wood Floor | https://polyhaven.com/a/wood_floor | CC0 | подът по подразбиране в коридора | по-тъмна |
| Wood Floor Deck | https://polyhaven.com/a/wood_floor_deck | CC0 | дъските на терасата | леко приглушена |
| Oak Veneer 01 | https://polyhaven.com/a/oak_veneer_01 | CC0 | светлото дърво: леглото, плотовете, бюрото, пейката | по-светла |

Подовете по подразбиране са само „декор“ на къщата. Когато посетителят смени пода, се зареждат **нашите** атласи от
визуализатора (снимките на продуктите, `public/visualizer/floors/`), не тези текстури.

## Направено от нас (без чужди права)

- Цялата къща, стените, покривът, леглото, гардеробът, кухнята с острова, ваната, мивката, бюрото, пейката, вратата,
  лампите, парапетът и останалите дребни неща — геометрия от `visualizer/blender/house/house.py`.
- Плочките (зелени за стената, бели за пода на банята) и двете абстрактни картини на стените — рисувани от
  `visualizer/blender/house/textures.mjs`. Без надписи, лога и чужди изображения.

## Свалени за проба, но неизползвани

Останаха само в `D:/dev-cache/house/assets/` и не са в сайта: sofa_03, calathea_orbifolia_01, anthurium_botany_01,
bar_chair_round_01, modern_ceiling_lamp_01, throw_pillows_01, hanging_picture_frame_01, Ottoman_01,
modern_coffee_table_01, wooden_display_shelves_01, GreenChair_01, painted_wooden_nightstand, dining_chair_02,
planter_box_01, pachira_aquatica_01; текстури: plank_flooring_02, dark_wooden_planks, white_oak_veneer, marble_01,
square_tiles, long_white_tiles, velour_velvet, wool_boucle, rough_linen, clay_roof_tiles_02, terrazzo_tiles,
kitchen_wood, wood_table_001 (всички от Poly Haven, CC0).

## Примерните стаи на визуализатора, второ поколение (`public/visualizer/rooms2/`)

Същото правило: **само CC0**, всичко е от **Poly Haven** (https://polyhaven.com/license). Сваля се с
`node visualizer/blender/rooms2/fetch-assets.mjs` в `D:/dev-cache/rooms2/assets/polyhaven/` (модели glTF с текстури 2k;
текстури: цвят, релеф и грапавост 2k). В сайта влизат само готовите снимки на стаите, не самите модели.
HDRI не е ползвано: небето е процедурното небе на Blender (Nishita) плюс отделно слънце. От ambientCG не е взето нищо.

### Модели

| Модел | Адрес | Лиценз | Къде е | Промени |
|---|---|---|---|---|
| Modern Arm Chair 01 | https://polyhaven.com/a/modern_arm_chair_01 | CC0 | хол — креслото | кожата е пребоядисана в светлокафяво |
| Side Table 01 | https://polyhaven.com/a/side_table_01 | CC0 | хол — масичката до дивана; спалня — двете нощни шкафчета | смалена до 0,8× |
| Modern Wooden Cabinet | https://polyhaven.com/a/modern_wooden_cabinet | CC0 | хол — ниският шкаф вдясно | смален до 0,85× |
| Pachira Aquatica 01 | https://polyhaven.com/a/pachira_aquatica_01 | CC0 | хол, спалня, кухня — дръвчетата | по едно растение от комплекта, в наша саксия |
| Calathea Orbifolia 01 | https://polyhaven.com/a/calathea_orbifolia_01 | CC0 | хол (на шкафа), кухня (на рафта), баня | по едно растение от комплекта, в наша саксия |
| Potted Plant 01 | https://polyhaven.com/a/potted_plant_01 | CC0 | спалня — дръвчето вдясно | само стъблото и листата, в наша саксия |
| Potted Plant 04 | https://polyhaven.com/a/potted_plant_04 | CC0 | хол (на масичката), кухня (на плота) | — |
| Ceramic Vase 01 | https://polyhaven.com/a/ceramic_vase_01 | CC0 | хол (на шкафа), кухня (на рафта) | — |
| Ceramic Vase 02 | https://polyhaven.com/a/ceramic_vase_02 | CC0 | хол (на масичката), кухня (на рафта) | — |
| Ceramic Vase 04 | https://polyhaven.com/a/ceramic_vase_04 | CC0 | спалня (на шкафчето), кухня (на масата) | — |
| Wooden Bowl 01 | https://polyhaven.com/a/wooden_bowl_01 | CC0 | хол, кухня — купите | — |
| Wicker Basket 02 | https://polyhaven.com/a/wicker_basket_02 | CC0 | хол, спалня, баня — кошниците | без капака |
| Jug 01 | https://polyhaven.com/a/jug_01 | CC0 | кухня — каната на плота | едноцветна (без рисунката с цветя) |
| Wooden Stool 01 | https://polyhaven.com/a/wooden_stool_01 | CC0 | баня — табуретката с кърпите | — |

### Текстури

| Текстура | Адрес | Лиценз | Къде е | Промени |
|---|---|---|---|---|
| Laminate Floor 02 | https://polyhaven.com/a/laminate_floor_02 | CC0 | подът по подразбиране в хола, спалнята и кухнята (`beauty.jpg`) | по-светла, по-малко наситена |
| Oak Veneer 01 | https://polyhaven.com/a/oak_veneer_01 | CC0 | дървото на нашите мебели: масички, легло, маса, столове, плот, рамки | по-светла |
| Rough Linen | https://polyhaven.com/a/rough_linen | CC0 | диванът, таблата на леглото, спалното бельо | само шарката, цветът е наш |
| Cotton Jersey | https://polyhaven.com/a/cotton_jersey | CC0 | декоративните възглавници, одеялото | само шарката, цветът е наш |
| Hessian 230 | https://polyhaven.com/a/hessian_230 | CC0 | килимът в хола | само шарката, цветът е наш |
| Marble 01 | https://polyhaven.com/a/marble_01 | CC0 | подът по подразбиране в банята | по-светла, по-малко жълта |
| Terry Cloth | https://polyhaven.com/a/terry_cloth | CC0 | кърпите в банята | само шарката, цветът е наш |

### Направено от нас (без чужди права)

Стаите, вратите, прозорците, пердетата, диванът, леглото със завивката и възглавниците (плат-симулация в Blender),
масичките, кухнята, масата и столовете, лампите, саксиите, книгите (без надписи), картините (само геометрични форми),
плочките в банята, умивалникът и тоалетната (макети) — всичко е геометрия от `visualizer/blender/rooms2.py`.
Няма лога, надписи и чужди изображения.

### Свалени за проба, но неизползвани в стаите

Само в `D:/dev-cache/rooms2/assets/`: sofa_02, sofa_03, mid_century_lounge_chair, ArmChair_01, modern_coffee_table_01,
modern_coffee_table_02, coffee_table_round_01, side_table_tall_01, anthurium_botany_01, potted_plant_02, throw_pillows_01,
hanging_picture_frame_01/02/03, book_encyclopedia_set_01, ceramic_vase_03, wicker_basket_01, modern_ceiling_lamp_01,
painted_wooden_nightstand, dining_table, dining_chair_02, tea_set_01, wooden_stool_02, Ottoman_01, drawer_cabinet,
planter_pot_clay, round_wooden_table_01, bar_chair_round_01, wooden_display_shelves_01, standing_picture_frame_01,
ClassicNightstand_01, small_wooden_table_01, wooden_candlestick, brass_vase_01; текстури: white_oak_veneer,
plank_flooring_04, wood_floor, wool_boucle, velour_velvet, waffle_pique_cotton (всички от Poly Haven, CC0).

## Разпознаването на под и стени във визуализатора (`public/visualizer/seg/`)

> **ОТВОРЕН ВЪПРОС, решава се от собственика преди пускане на живо.** Моделът EfficientViT-B1 е с лиценз
> Apache-2.0, но е обучен върху ADE20K, чиито снимки са „само за нетърговска употреба“. Дали това ограничение се
> пренася върху обучения модел не е решено правно. Моделът остава в сайта засега (сайтът е само на localhost).
> Преди пускане на живо собственикът избира: (а) приема риска и моделът остава; (б) моделът се изключва и
> визуализаторът работи с намиране по цвят, четка и ъгли (вече е направено и проверено); (в) търси се модел,
> обучен върху данни с ясен търговски лиценз. Записано на 2026-12-06; подробностите са по-долу.

Тук правилото „само CC0“ не може да се спази (няма такъв модел), затова изискването е: **лиценз, който позволява
търговска употреба**, проверен и за модела, и за данните, с които е обучен. Всичко е на нашия сървър; нищо не се
тегли от чужд адрес и снимката на посетителя не излиза от устройството.

| Какво | Файл | Размер | Източник | Лиценз |
|---|---|---|---|---|
| Модел EfficientViT-Seg-B1 (ADE20K, 150 класа) | `room-seg.onnx` | 9,77 MB | код: https://github.com/mit-han-lab/efficientvit; тегла: https://huggingface.co/han-cai/efficientvit-seg (`efficientvit_seg_b1_ade20k.pt`) | Apache-2.0 (файлът LICENSE в хранилището; етикетът „apache-2.0“ в Hugging Face) |
| onnxruntime-web 1.31.1 (изпълнява модела) | `ort.wasm.min.mjs`, `ort-wasm-simd-threaded.mjs`, `ort-wasm-simd-threaded.wasm` | 14,9 MB | npm пакет `onnxruntime-web` (Microsoft) | MIT |
| Работникът | `seg-worker.mjs` | 4 KB | наш (от 2026-12-06 връща и прозорци, завеси и щори: класове 8, 18, 63 и 58 на същия модел; моделът не е сменян) | — |

**2026-12-07, без нов файл:** моделът е същият; снимката вече влиза в него с дълга страна 640 px вместо 512
(по-точни стени). Пробвани и НЕ добавени в сайта (стоят само в `D:\dev-cache\viz-model\`): EfficientViT-Seg-B2 и
B3 (същият източник и лиценз, 30,8 и 79,5 MB) и DETR-ResNet-50 panoptic (Xenova, Apache-2.0, COCO, 44,5 MB).
Сравнението е в `docs/VISUALIZER.md` → „Измерване на разпознаването“. Шестте пробни снимки на стаи
(`test-photos/`) са само за измерване, не влизат в git и не се показват в сайта.

Промени по модела: изнесен в ONNX (опсет 17) с `scripts/visualizer/export-model.py`; теглата са записани като float16
(файлът е наполовина), сметките остават във float32. Нищо не е дообучавано.

**Данните за обучение (ADE20K), честно:** условията на https://ade20k.csail.mit.edu/terms/ казват, че
анотациите и софтуерът са с лиценз BSD-3, но **снимките** са „само за нетърговски изследователски и образователни
цели“ и MIT не притежава авторските права върху тях. Ние не разпространяваме нито една снимка от ADE20K: в сайта е
само моделът, чиито автори го дават под Apache-2.0. Картата на модела в Hugging Face е празна и не казва нищо
за данните. Тоест лицензът на модела позволява търговска употреба, но остава малък, неразрешен докрай правен
въпрос, общ за почти всички свободни модели за разпознаване на помещения: дали условията на снимките за обучение
се пренасят върху обучения модел. Ако това е недопустимо за М2, моделът се изключва с една промяна (инструментът
вече работи и без него: намиране на пода по цвят, ъгли и четка), или се сменя с модел, обучен върху данни с ясен
търговски лиценз (за стаи такъв свободен модел не намерихме).

Не се ползват: WebGPU вариантът на onnxruntime (още 29,5 MB за сваляне), външни CDN, платени услуги.

### Снимки за проверка (не са в сайта)

`D:/dev-cache/viz-tests/` — снимки на стаи, изрязани от панорами на Poly Haven (CC0), свалени с
`node scripts/visualizer/test-photos.mjs`. Служат само на `scripts/check-room-studio.mjs`.

### Снимките на продуктите за пробване (`public/visualizer/materials/`)

Изрязани от снимките на самите продукти от m2-bg.com (нашият стар сайт) със `scripts/visualizer/tryable.ts`.
Автоматичната проверка отхвърля снимки с надписи, стаи и чужди елементи; отчетът е в
`data/review/visualizer-tryable-report.json`. Всяка текстура на плочка и пано е прегледана и на око, и с усилен
контраст (2026-12-06): `item-4015` е спряна заради блед воден знак „PIETRA“
(`data/review/visualizer-tryable-reject.json`); в останалите няма надписи, лога и водни знаци.

#### Снимки от сайтовете на производителите (`public/visualizer/materials/panel/`)

Одобрено от собственика. Това не са свободни материали: снимките са на производителя и се ползват, за да се покаже
неговият продукт, който М2 продава като търговец. Свалени са със `scripts/visualizer/fetch-maker-images.mjs`
(една заявка на 1,5 s, общ User-Agent без лични данни, robots.txt е спазен), само при точно съвпадение по име и
код на декора. Всяка е смалена и записана като WebP; прегледана е за надписи, лога и водни знаци (няма).
Общо 11 файла, 86 KB. Страницата на декора е в `data/visualizer/maker-images.json` (поле `page`).

| Продукт (вариант) | Декор на производителя | Файл в сайта | Свалена от |
|---|---|---|---|
| `item-1418` | Kronospan Rocko K564 Almond | `panel/item-1418.webp` | https://kronospan.com/public/thumbs/960x0/decors/kronodesign/K/K564_960x0_fit_478b24840a.jpg |
| `item-1421` | Kronospan Rocko K024 Beige Pietra Marble | `panel/item-1421.webp` | https://kronospan.com/public/thumbs/960x0/decors/spc-wall-panels-rocko/K024_960x0_fit_478b24840a.jpg |
| `item-1422` | Kronospan Rocko K190 Black | `panel/item-1422.webp` | https://kronospan.com/public/thumbs/960x0/decors/kronodesign/K/K190_960x0_fit_478b24840a.jpg |
| `item-1425` | Kronospan Rocko K5981 Cashmere | `panel/item-1425.webp` | https://kronospan.com/public/thumbs/960x0/decors/kronodesign/K/K5981_960x0_fit_478b24840a.jpg |
| `item-1427` | Kronospan Rocko R109 Concrete | `panel/item-1427.webp` | https://kronospan.com/public/thumbs/960x0/decors/spc-wall-panels-rocko/R109_960x0_fit_478b24840a.jpg |
| `item-1432` | Kronospan Rocko R162B Golden Cane B | `panel/item-1432.webp` | https://kronospan.com/public/thumbs/960x0/decors/spc-wall-panels-rocko/R162B_960x0_fit_478b24840a.jpg |
| `item-1434` | Kronospan Rocko R166 Greige | `panel/item-1434.webp` | https://kronospan.com/public/thumbs/960x0/decors/spc-wall-panels-rocko/R166_960x0_fit_478b24840a.jpg |
| `item-1436` | Kronospan Rocko R154 Marble Gold | `panel/item-1436.webp` | https://kronospan.com/public/thumbs/960x0/decors/spc-wall-panels-rocko/R154_960x0_fit_478b24840a.jpg |
| `item-1443` | Kronospan Rocko K349 Silk Flow | `panel/item-1443.webp` | https://kronospan.com/public/thumbs/960x0/decors/kronodesign/K/K349_960x0_fit_478b24840a.jpg |
| `item-1444` | Kronospan Rocko R163 Silver Sage | `panel/item-1444.webp` | https://kronospan.com/public/thumbs/960x0/decors/spc-wall-panels-rocko/R163_960x0_fit_478b24840a.jpg |
| `item-1445` | Kronospan Rocko R160 Skali | `panel/item-1445.webp` | https://kronospan.com/public/thumbs/960x0/decors/spc-wall-panels-rocko/R160_960x0_fit_478b24840a.jpg |

#### Санитария: снимки отпред от сайта на производителя (`public/visualizer/materials/fixture/`)

Същото основание като при Kronospan: това не са свободни материали, а снимки на производителя на продукт, който М2
продава. Свалени са със `scripts/visualizer/fetch-maker-images.mjs` (режим за санитария; една заявка на 1,5 s, общ
User-Agent без лични данни, robots.txt е спазен) от idealstandard.bg и idealstandard.it, **само при точно
съвпадение на кода на артикула** (напр. T568001), никога „подобен“ модел. Оригиналите са TIFF с прозрачен фон
(2048 px) или JPEG на бял фон; `scripts/visualizer/tryable.ts` ги изрязва, смалява до 640 px и записва като WebP.
Всяка е прегледана на око: изгледът е отпред, няма надписи, лога, водни знаци и чужди предмети. Списъкът на
прегледаните е в `data/visualizer/fixture-images.json` (поле `page` е страницата на продукта). Общо 33 файла, 382 KB.

| Продукт (вариант) | Код | Серия | Файл в сайта | Свалена от |
|---|---|---|---|---|
| `item-5345` | T5588V3 | Tesi | `fixture/item-5345.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/455138-source/is-tesi-t5588v3-cuto-nn-whbowlrimlsabl-trfront-view |
| `item-5346` | T558801 | Tesi | `fixture/item-5346.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/455116-source/is-tesi-t558801-cuto-nn-vct4932whbowlrimlsfront-view |
| `item-5347` | T459301 | i.life S | `fixture/item-5347.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/296057-source/is-ilifes-t459301-cuto-nn-whbidetcompfront-view |
| `item-5349` | T461501 | i.life B | `fixture/item-5349.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/278311-source/is-ilifeb-t461501-cuto-nn-mainstreamwhbidetfront-view |
| `item-5351` | T481801 | i.life A | `fixture/item-5351.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/295994-source/is-ilifea-t481801-cuto-nn-vct4523wh-bowlrlablfront-view |
| `item-5352` | T3552V3 | Tesi | `fixture/item-5352.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/297005-source/is-tesi-t3552v3-cuto-nn-vct3504whbidetfront-view |
| `item-5842` | T568001 | i.life O | `fixture/item-5842.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/1054167-source/is-ilifeo-t568001-cuto-nn-wh-bowlvxfront-view |
| `item-5846` | T461458 | i.life B | `fixture/item-5846.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/347875-source/is-ilifeb-t461458-cuto-nn-wh-bowlrlhffront-view |
| `item-5848` | T461401 | i.life B | `fixture/item-5848.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/278307-source/is-ilifeb-t461401-cuto-nn-wh-bowlrlhffront-view |
| `item-5850` | E228801 | Connect Air | `fixture/item-5850.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/277890-50067/is-connectair-e228801-cuto-nn-wh-bowlrlfront-view |
| `item-5851` | T374901 | Blend Curve | `fixture/item-5851.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/277159-50067/is-blendcurve-t374901-cuto-nn-whbowlaqcurvefront-view |
| `item-5855` | T008201 | Tesi | `fixture/item-5855.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/284932-source/is-tesi-t008201-cuto-nn-vct3557cc-bowl-btw-hoaqbfront-view |
| `item-5869` | T509101 | i.life B | `fixture/item-5869.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/349558-source/is-ilifeb-t509101-cuto-nn-vessel40ofrndfront-view |
| `item-5870` | T508701 | i.life B | `fixture/item-5870.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/349554-source/is-ilifeb-t508701-cuto-nn-vessel60nofrectfront-view |
| `item-5871` | T509201 | i.life B | `fixture/item-5871.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/349565-source/is-ilifeb-t509201-cuto-nn-vessel45ofrectfront-view |
| `item-5873` | T459001 | i.life S | `fixture/item-5873.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/296045-source/is-ilifes-t459001-cuto-nn-vanity601thoffront-view |
| `item-5874` | T460558 | i.life B | `fixture/item-5874.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/347908-source/is-ilifeb-t460558-cuto-nn-vanity641thoffront-view |
| `item-5876` | T461001 | i.life B | `fixture/item-5876.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/308514-source/is-ilifeb-t461001-cuto-nn-hwb451thofspedfront-view |
| `item-5877` | T462001 | i.life A | `fixture/item-5877.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/278265-source/is-ilifea-t462001-cuto-nn-vck7328vanity801thoffront-view |
| `item-5879` | T461901 | i.life A | `fixture/item-5879.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/278261-source/is-ilifea-t461901-cuto-nn-vanity601thoffront-view |
| `item-5880` | T462101 | i.life A | `fixture/item-5880.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/278269-source/is-ilifea-t462101-cuto-nn-vck7335vanity1001thoffront-view |
| `item-5883` | E0307V3 | Connect Air | `fixture/item-5883.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/295759-source/is-connectair-e0307v3-cuto-nn-hwbbasin40cube-shape1th1offront-view |
| `item-5884` | E0298V3 | Connect Air | `fixture/item-5884.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/295756-source/is-connectair-e0298v3-cuto-nn-bsn601thoffront-view |
| `item-5902` | T352201 | Tesi | `fixture/item-5902.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/284836-source/is-tesi-multiproduct-cuto-nn-t352201t026501vct3522basin601thoffront-view |
| `item-5909` | K078001 | Strada | `fixture/item-5909.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/421815-source/is-strada-k078001-cuto-nn-vck0779ctp60nthoffront-view |
| `item-5915` | E505501 | Connect | `fixture/item-5915.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/382522-source/ash-edits-s081001-cuto-nn-vce5056uctop42offront-view |
| `item-5916` | E506101 | Connect | `fixture/item-5916.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/319729-source/is-connect-mp-cuto-nn-e505901e506101vce5061ctp58nthofrectfront-view |
| `item-11564` | T534701 | i.life B | `fixture/item-11564.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/307754-source/is-ilifeb-t534701-cuto-nn-vct4614wh-bowlrlhfabltfront-view |
| `item-11566` | T459201 | i.life S | `fixture/item-11566.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/296053-source/is-ilifes-t459201-cuto-nn-wh-bowlrlcompfront-view |
| `item-11570` | T007801 | Tesi | `fixture/item-11570.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/284812-source/is-tesi-multiproduct-cuto-nn-t350201t007801whbowlbox-rimhffront-view |
| `item-11573` | T537101 | i.life B | `fixture/item-11573.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/311401-source/is-ilifeb-t537101-cuto-nn-vct4612cc-bowl-rlhoabl-trfront-view |
| `item-11581` | E505801 | Connect | `fixture/item-11581.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/443739-source/is-connect-e505801-cuto-nn-uctp50nthofrectfront-view |
| `item-11590` | E505001 | Connect | `fixture/item-11590.webp` | https://www.idealstandard.bg/dfsmedia/9e07a8a15f014cab9f19c3786cffba89/320519-source/is-connect-e505001-cuto-nn-underctop62nthoffront-view |

Неизползвани и защо (2026-12-06):

- **Roca** (по-голямата част от санитарията): снимките на сайта им се дават през `RocaResourceServlet`, който
  robots.txt забранява. Не са свалени; остават нашите снимки от m2-bg.com.
- **15 артикула на Ideal Standard само със снимка под ъгъл** (`FIXTURES_REJECTED` в `fetch-maker-images.mjs`):
  `item-5853`, `item-5854`, `item-11563`, `item-11571`, `item-5899`, `item-5900`, `item-5910`, `item-11578`,
  `item-11582` (и с плот и смесител), `item-11583`, `item-5350` (биде), огледалата `item-5600`, `item-5605`,
  `item-5609`, `item-5610`. Снимка под ъгъл не може да се постави плоско на стена; остава нашата снимка (ако мине
  проверката) или продуктът не се пробва.
- **4 снимки отпред, които автоматичната проверка не прие** (продуктът опира в горния ръб на снимката, затова
  фонът „не е чисто бял“): `item-5602` R0268WG, `item-5843` T461601, `item-5845` T4932V3, `item-11572` W843301.
  Остава нашата снимка от m2-bg.com.
- **`item-12058`**: умивалникът е сниман с полуколона отдолу, която не се продава с него
  (`data/review/visualizer-tryable-reject.json`).
- **`item-6379`** (комплект шкаф с умивалник): снимката показва само умивалника. Комплект се показва само с целия
  шкаф, затова не се пробва (вместо да изглежда като самостоятелен умивалник).
- **Кухненски мивки и принадлежности** (`item-11216`, `item-11220`, `item-11471`): не се окачват на стена в баня.

#### Roca: временно извън визуализатора (2026-12-06, кръг 4)

Собственикът реши: от Roca не се сваля нищо; М2 ще поиска от Roca снимки отпред и ще ги прати по-късно. Дотогава
санитарията на Roca е с нашите снимки от m2-bg.com. Всеки артикул на Roca с наша снимка (214) е прегледан на око
(листове на сив фон и в стаята). 162 са снимани отстрани под ъгъл, отгоре (ваните са в план, умивалниците с
голяма видима вътрешност) или с ясно видима страна на шкафа: в стаята личат като залепени. Те са записани в
`data/review/visualizer-tryable-reject.json` с причина „временно: снимка под ъгъл, чакаме фронтални снимки от
Roca“ и `tryable.ts` ги пропуска. Когато снимките дойдат, тези записи се махат и `tryable.ts` се пуска наново.
Остават 52 артикула на Roca, които изглеждат приемливо: умивалници почти отпред, кръгли и правоъгълни огледала
отпред, комплекти шкаф с умивалник почти отпред, писоарът Mini, казанчето Access и челният панел за вана Easy.

Махнати (номер на варианта `item-…`, по вид):

- тоалетна (46): 5997, 5998, 6737, 6749, 6750, 6751, 6752, 6753, 6754, 6755, 6757, 6758, 6759, 6760, 6762, 6763, 6764, 6766, 6769, 6770, 11944, 11945, 11946, 11947, 11948, 11949, 11950, 11952, 11953, 11955, 11956, 11957, 11958, 11959, 11960, 11961, 11965, 11966, 11967, 11968, 11976, 11977, 11978, 11979, 11980, 11981
- биде (14): 6078, 6079, 6080, 6081, 6083, 6085, 6086, 6087, 6089, 6090, 6091, 6092, 6093, 6094
- вана (52): 6097, 6098, 6099, 6100, 6101, 6102, 6105, 6106, 6107, 6108, 6109, 6110, 6111, 6114, 6116, 6118, 6120, 6124, 6126, 6128, 6130, 6131, 6135, 6138, 6139, 6140, 6141, 6142, 6143, 6144, 6146, 6148, 6149, 6150, 6151, 6154, 6155, 11644, 11645, 11646, 11647, 11648, 11649, 11650, 11651, 11652, 11653, 11654, 11655, 11657, 11659, 11660
- комплект шкаф с умивалник (14): 6380, 6383, 6389, 6399, 6420, 6422, 6426, 6427, 6428, 6429, 6435, 6440, 6441, 6442
- шкаф/мебел (2): 6384, 6385
- огледало (13): 6391, 6392, 6393, 6430, 6438, 11786, 11789, 11790, 11791, 11792, 11793, 11794, 11795
- писоар (6): 6479, 6480, 6482, 6484, 11801, 11803
- умивалник (15): 6794, 6799, 6804, 6813, 6820, 6842, 6846, 6850, 11984, 11989, 11993, 12021, 12033, 12039, 12040

Санитарията във визуализатора по вид, преди и след:

| Вид | Преди | След |
|---|---|---|
| Умивалник | 71 | 56 |
| Комплект шкаф с умивалник | 27 | 13 |
| Тоалетна | 72 | 26 |
| Биде | 21 | 7 |
| Вана и панел за вана | 60 | 8 |
| Огледало | 33 | 20 |
| Писоар | 9 | 3 |
| Шкаф, колона | 3 | 1 |
| Общо | 296 | 134 |

#### Другите марки: същият преглед на ъгъла (2026-12-06, кръг 5)

Собственикът поиска същото като при Roca за Ideal Standard и всички други марки. Прегледани са на око всички
останали изрязани продукти за пробване: 82 артикула санитария (Ideal Standard, Grohe, Geberit, Hansgrohe) и 71
врати (Baranski, Venus Design), в листове на сив фон и в примерната баня. Махнати са 43, записани в
`data/review/visualizer-tryable-reject.json` с причина „временно: снимка под ъгъл, търсим фронтална снимка
(марка)“ (при ваните „снимка отгоре под ъгъл“). Махат се оттам, когато дойде снимка отпред, и `tryable.ts` се
пуска наново. Двете кухненски композитни мивки на Grohe (K700) са махнати за постоянно: не са за баня.
Листът с махнатите: `screenshots/polish-r5/vizualizator/sanitariya-mahnati-list.jpg`.

Остават: снимките отпред от сайта на Ideal Standard (33, леко отгоре, както се снима санитария), умивалникът
Strada K077901 (почти отпред), колоната Eurovit+ R0268WG (едва личи страната), двата писоара Grohe Bau Ceramic и
двете увеличителни огледала Hansgrohe AddStoris (почти отпред; в стаята изглеждат приемливо,
`sanitariya-ostavat-v-banyata.jpg`). Всички 71 врати са снимани отпред и остават. При стъклените врати (напр.
`item-9867`, `item-9943`, `item-10010`, `item-10139`) през стъклото се вижда чужда стая от снимката на
производителя; това не е ъгъл и не е пипано.

Махнати (номер на варианта `item-…`):

- Ideal Standard, умивалник (7): 5899, 5900, 11575, 11576, 11578, 11582 (с плот и смесител), 11583
- Ideal Standard, тоалетна (7): 5843, 5845, 5853, 5854, 11563, 11571, 11572
- Ideal Standard, биде (1): 5350
- Ideal Standard, вана и корито (7): 5358, 5359, 5360, 5362, 5363, 5364, 11512
- Ideal Standard, огледало и шкаф с огледало (4): 5600, 5605, 5609, 5610
- Grohe, тоалетна (7): 11204, 11205, 11206, 11207, 11208, 11209, 11210
- Grohe, умивалник (5): 11212, 11213, 11214, 11218, 11219; кухненска мивка (2): 11215, 11217
- Geberit (3): тоалетна 10963, умивалници 10965, 10966

По марка и вид, преди и след:

| Марка | Вид | Преди | След |
|---|---|---|---|
| Ideal Standard | умивалник | 25 | 18 |
| Ideal Standard | тоалетна | 17 | 10 |
| Ideal Standard | биде (и тоалетна с биде) | 7 | 6 |
| Ideal Standard | вана, корито, вана с панели | 7 | **0** |
| Ideal Standard | огледало | 4 | **0** |
| Ideal Standard | колона | 1 | 1 |
| Grohe | умивалник | 7 | **0** |
| Grohe | тоалетна | 7 | **0** |
| Grohe | писоар | 2 | 2 |
| Geberit | умивалник и тоалетна | 3 | **0** |
| Hansgrohe | огледало | 2 | 2 |
| Roca (прегледан в кръг 4) | всички | 52 | 52 |
| Baranski Optimo / Premium | врата | 26 | 26 |
| Venus Design | врата | 45 | 45 |

Санитарията във визуализатора по вид (всички марки):

| Вид | Преди | След |
|---|---|---|
| Умивалник | 56 | 40 |
| Комплект шкаф с умивалник | 13 | 13 |
| Тоалетна (с казанчето Access) | 26 | 11 |
| Биде | 7 | 6 |
| Вана и панел за вана | 8 | **1** (само челният панел Roca Easy) |
| Огледало | 20 | 16 |
| Писоар | 3 | 3 |
| Шкаф, колона | 1 | 1 |
| Общо | 134 | 91 |

Почти празни: **вани** (няма нито една вана, остава само панелът Roca Easy), **колона** (1), **писоари** (3, от
които 2 на Grohe). Тоалетните (11) и бидетата (6) са само Ideal Standard (с изключение на казанчето Roca Access).
Grohe остава само с писоарите, Geberit изчезва изцяло. Снимки отпред на ваните (Ideal Standard и Roca) са
най-важните за поискване.

## Шести кръг (2026-12-07): истински снимки вместо рисуваните стаи

Прегледани са на око всички собствени изображения на сайта (`public/img/**`, `public/house/**`, примерните стаи в
`public/visualizer/rooms*/`). Правило: никъде не се показва видимо генерирано или рисувано изображение. Новите
снимки са **снимки на производителите от продукти в каталога** (взети през `lib/catalog`, адресът е от стария сайт
m2-bg.com), изрязани и записани като WebP. Всяка е гледана на пълен размер: без надписи, лога и водни знаци.
От Roca не е сваляно нищо. Не е ползвана нито една снимка от външен сайт, затова няма нови лицензи на трети страни.

Лиценз за всички долу: рекламни снимки на производителя за неговия продукт, който М2 Флорингс продава като
вносител (същото основание като снимките в каталога). Не са CC0.

### Нови файлове

| Файл | Къде се вижда | Продукт в каталога (откъде е снимката) | Оригинал |
|---|---|---|---|
| `public/img/staya/hol.webp`, `hol-shiroka.webp` | „Помещения“, страницата на хола, началната, помощникът | ESCO Kolonial, `item-4773`, втора снимка | `20261110-98b1e19327408ef7641a0cc8-or.webp` |
| `public/img/staya/spalnya.webp`, `spalnya-shiroka.webp` | същите места, спалня | Skema Lumbertech Oil, `item-175`, втора снимка | `20261109-48912ee2bcd556416f7ab5c5-or.webp` |
| `public/img/staya/kuhnya.webp`, `kuhnya-shiroka.webp` | кухня | Tarkett DEAL SPC 30, `item-10748`, трета снимка | `20261116-b93bfff61ad23ca1146e2ba5-or.webp` |
| `public/img/staya/banya.webp`, `banya-shiroka.webp` | баня | Tarkett ICONIK, `item-10719`, втора снимка | `20261116-941d2978d2068e742877ebc0-or.webp` |
| `public/img/staya/kabinet.webp`, `kabinet-shiroka.webp` | кабинет | Skema Syncro Parquet Hydro Plus, `item-3972`, трета снимка | `20261109-6228d0066d9019a93be20114-or.webp` |
| `public/img/staya/koridor.webp`, `koridor-shiroka.webp` | коридор | Kährs Master Herringbone, `item-3152`, трета снимка | `20261108-2945180cc0e89626dc8cbb52-or.webp` |
| `public/img/staya/terasa.webp`, `terasa-shiroka.webp` | тераса | Skema Marina Real, `item-1481`, четвърта снимка | `20261109-c2aa219d5bc6f6dc4362ceb9-or.webp` |
| `public/img/try/staya-759.webp` | началната, „Вижте го у дома“ | Skema Star.KS, `item-759`, втора снимка | `20261109-f71d2dd426b3eec9f8b57895-or.webp` |
| `public/img/try/staya-156.webp` | същото | Skema Prestige L Hydro, `item-156`, втора снимка | `20261109-48f1d1b0f27ff0dcd3f42f8c-or.webp` |
| `public/img/try/staya-185.webp` | същото | Skema Lumbertech Varnish, `item-185`, втора снимка | `20261109-bd380c8ef134a9faec85a0a5-or.webp` |
| `public/img/try/staya-193.webp` | същото | Skema Lumbertech Varnish S700, `item-193`, втора снимка | `20261109-0cfbf9339c21722254e118f2-or.webp` |
| `public/img/sections/photo-visit.webp` | началната, картата в блока за шоурума | Tarkett iDEAL SPC 50, `item-10747`, втора снимка | `20261116-93677814db035a51cff7e037-or.webp` |
| `public/img/og-home.jpg` (1200 × 630) | снимката при споделяне на началната | ESCO Kolonial, `item-4773`, втора снимка | `20261110-98b1e19327408ef7641a0cc8-or.webp` |

Оригиналите са на `https://m2-bg.com/img/<име>`. Размери: широките са до 1600 × 1000 (38–143 KB), високите
900 × 1035 или по-малки (20–67 KB). Ако продуктът изчезне от каталога, снимката остава в сайта; тогава се сменя
в `content/room-pages.ts` (`roomPhotos`) или `content/front.ts` (`frontTry.floors`).

### Какво замениха

| Старо (рисувано или генерирано) | Ново |
|---|---|
| `public/house/rooms/<стая>.jpg` (кадри от 3D къщата на страниците на стаите) | `public/img/staya/<стая>.webp` |
| `public/img/dollhouse.webp` и 3D къщата на „Помещения“ | изборът на стая със `public/img/staya/*-shiroka.webp` |
| `public/img/try/hol-1652.webp`, `hol-194.webp`, `hol-4108.webp`, `hol-4039.webp` (зеленият хол на началната) | `public/img/try/staya-759/156/185/193.webp` |
| `public/img/rooms/*.webp` на началната, в помощника и на „Помещения“ (истински снимки, но слаби за „стая“: врата, пано на стена; `hol.webp` и `kabinet.webp` остават на „Услуги“, „Контакти“ и „Работи с нас“) | `public/img/staya/*.webp` |
| `public/img/sections/floors.webp` в блока за шоурума на началната (изрязано от макета) | `public/img/sections/photo-visit.webp` |
| `public/img/m2-interior.webp` (снимката при споделяне, изглеждаше генерирана) | `public/img/og-home.jpg`; старият файл е изтрит |

Старите файлове (без `m2-interior.webp`) са оставени на диска, но страниците вече не ги показват, с изключенията долу.

### Рисувани изображения, които остават, и защо

| Файл | Къде | Защо не е сменено |
|---|---|---|
| `public/img/sections/floors.webp`, `walls.webp`, `bath.webp`, `outdoor.webp`, `public/img/try/hol-1652.webp` | картите в голямото меню (`content/menu.ts`) | Менюто е одобрено от собственика и не се променя без негово решение. Четирите са изрязани от макета и изглеждат генерирани, петото е рисуваната стая. Готови заместители: `public/img/sections/photo-*.webp` и `public/img/staya/*.webp`. |
| `public/visualizer/rooms2/<стая>/beauty.jpg` (хол, спалня, кухня, баня) | примерните стаи във визуализатора | Това са 3D стаи, направени от нас (CC0 модели от Poly Haven). Всяка върви с маски за пода, стените и вратата и с точни размери; без тях продуктът не може да се сложи в стаята. Истинска снимка иска същите слоеве, направени на ръка, и е отделна задача. |
| `public/visualizer/rooms/*`, `public/house/**`, `public/img/dollhouse.webp`, `public/img/hero.webp`, `public/img/room-floors/*`, `public/img/planks/*` | никъде в сайта | Остатъци от по-стари версии и от 3D къщата. Могат да се изтрият, когато се реши съдбата на 3D къщата. |
