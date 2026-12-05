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
