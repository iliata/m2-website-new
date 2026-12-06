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
