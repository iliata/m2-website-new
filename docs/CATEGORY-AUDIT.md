# Категориите: старият сайт срещу новия

Генерирано от `npx tsx scripts/check-category-tree.ts` (решение № 88). Не се редактира на ръка.

- Еталонът е менюто „Продукти“ на m2-bg.com (`data/old-site-menu.json`, прочетено на 2026-12-12) и категорията на всеки продукт от изтеглянето.
- „Стари / нови“: продуктите, чиято категория на стария сайт е тази / продуктите в същата категория на новия сайт.
- Продукти: 7319 на стария сайт, 7295 на новия; 24 са услуги „КОНСУЛТАЦИЯ“.
- **Необяснени разлики: 0.**
- Одобрените разлики (DECISIONS.md № 88): няма „По помещение“; има „По вид обект“; „Стени“ показва само облицовки, аксесоарите към тях се стигат от панела; разделът „Навън“ събира „Декинг“ и „Изкуствена трева“.
- \* Категорията има страница на стария сайт, но я няма в менюто му.

| Стара категория | Нова категория · адрес | Стари / нови | Разлика | Обяснение |
|---|---|---|---|---|
| ЛАМИНАТ | Ламинат · `/podove/laminat` | 83 / 83 | 0 | същото |
| ПАРКЕТ | Паркет · `/podove/parket` | 0 / 0 | 0 | същото |
|   МАСИВЕН ПАРКЕТ | — (води към `/podove/parket`) | 0 / 0 | 0 | на стария сайт няма нито един продукт; не се създава |
|   ТРИСЛОЕН ПАРКЕТ | Трислоен паркет · `/podove/parket?vid=trisloen-parket` | 118 / 118 | 0 | същото |
|   ДВУСЛОЕН ПАРКЕТ | Двуслоен паркет · `/podove/parket?vid=dvusloen-parket` | 32 / 32 | 0 | същото |
|   МНОГОСЛОЕН ПАРКЕТ | Многослоен паркет · `/podove/parket?vid=mnogosloen-parket` | 10 / 10 | 0 | същото |
| ХИБРИДЕН ПАРКЕТ | Хибриден паркет · `/podove/hibriden-parket` | 20 / 19 | -1 | −1: „КОНСУЛТАЦИЯ“ е услуга без снимка и цена, не продукт; старият адрес води към категорията |
| LVT (SPC) НАСТИЛКИ | LVT (SPC) настилки · `/podove/lvt-spc-nastilki` | 215 / 212 | -3 | −3: „КОНСУЛТАЦИЯ“ е услуга без снимка и цена, не продукт; старият адрес води към категорията |
| PVC НАСТИЛКИ | PVC настилки · `/podove/pvc-nastilki` | 93 / 93 | 0 | същото |
| ЛИНОЛЕУМ | Линолеум · `/podove/linoleum` | 11 / 11 | 0 | същото |
| МОКЕТ | Мокет · `/podove/moket` | 0 / 0 | 0 | същото |
|   МОКЕТ НА РОЛКА | Мокет на ролка · `/podove/moket?vid=moket-na-rolka` | 59 / 59 | 0 | същото |
|   МОКЕТ НА ПЛОЧИ | Мокет на плочи · `/podove/moket?vid=moket-na-plochi` | 96 / 91 | -5 | −5: „КОНСУЛТАЦИЯ“ е услуга без снимка и цена, не продукт; старият адрес води към категорията |
| ПРИНТИРАН МОКЕТ | Принтиран мокет · `/podove/printiran-moket` | 3 / 3 | 0 | същото |
| СПОРТНИ НАСТИЛКИ | Спортни настилки · `/podove/sportni-nastilki` | 0 / 0 | 0 | същото |
|   КАУЧУКОВА НАСТИЛКА | Каучукова настилка · `/podove/sportni-nastilki?vid=kauchukova-nastilka` | 23 / 23 | 0 | същото |
|   PVC СПОРТНА НАСТИЛКА | PVC спортна настилка · `/podove/sportni-nastilki?vid=pvc-sportna-nastilka` | 38 / 38 | 0 | същото |
| ИЗКУСТВЕНА ТРЕВА | Изкуствена трева · `/navan/izkustvena-treva` | 8 / 8 | 0 | същото |
| ДЕКИНГ | Декинг · `/navan/deking` | 0 / 0 | 0 | същото |
|   ДЕКИНГ | Декинг · `/navan/deking?vid=deking-deking` | 28 / 28 | 0 | същото |
| ПОДЛОЖКИ | Подложки · `/podove/podlozhki` | 8 / 8 | 0 | същото |
| ПЕРВАЗИ | Первази · `/podove/pervazi` | 122 / 122 | 0 | същото |
| ЛАЙСНИ | Лайсни · `/podove/laysni` | 89 / 89 | 0 | същото |
| ПРОФЕСИОНАЛНИ ИНСТРУМЕНТИ И АКСЕСОАРИ ROMUS | Професионални инструменти и аксесоари Romus · `/za-profesionalisti/profesionalni-instrumenti-i-aksesoari-romus` | 9 / 9 | 0 | същото |
| СТЕННИ ОБЛИЦОВКИ | Стенни облицовки · `/steni/stenni-oblitsovki` | 0 / 0 | 0 | същото |
|   ПАНЕЛИ | Панели · `/steni/stenni-oblitsovki?vid=paneli` | 389 / 317 | -72 | 72 аксесоара към облицовките не са в списъка на „Стени“ (одобрена разлика); стигат се от панела и от търсенето |
|     ДЪРВЕНИ 3D ПАНЕЛИ | Дървени 3D панели · `/steni/stenni-oblitsovki?vid=darveni-3d-paneli` | 23 / 23 | 0 | същото |
|   PVC РОЛКИ | PVC ролки · `/steni/stenni-oblitsovki?vid=pvc-rolki` | 3 / 3 | 0 | същото |
| ПЛОЧКИ - ГРАНИТОГРЕС И ФАЯНС | Плочки - гранитогрес и фаянс · `/banya/plochki-granitogres-i-fayans` | 856 / 856 | 0 | същото |
| САНИТАРЕН ФАЯНС | Санитарен фаянс · `/banya/sanitaren-fayans` | 1807 / 18 | -1789 | −1784: изброени на стария сайт само тук, отиват в подкатегорията по полето „Тип“ (поискано от собственика); −5: „КОНСУЛТАЦИЯ“ е услуга без снимка и цена, не продукт; старият адрес води към категорията |
|   ТОАЛЕТНИ ЧИНИИ | Тоалетни чинии · `/banya/sanitaren-fayans/toaletni-chinii` | 110 / 143 | +33 | +33 от „Санитарен фаянс“ по полето „Тип“ |
|   КАЗАНЧЕТА И СТРУКТУРИ | Казанчета и структури · `/banya/sanitaren-fayans/kazancheta-i-strukturi` | 206 / 273 | +67 | +67 от „Санитарен фаянс“ по полето „Тип“ |
|   ЧАСТИ ЗА ВГРАЖДАНЕ | Части за вграждане · `/banya/sanitaren-fayans/chasti-za-vgrazhdane` | 35 / 65 | +30 | +30 от „Санитарен фаянс“ по полето „Тип“ |
|   СЕДАЛКИ И КАПАЦИ | Седалки и капаци · `/banya/sanitaren-fayans/sedalki-i-kapatsi` | 101 / 110 | +9 | +9 от „Санитарен фаянс“ по полето „Тип“ |
|   БИДЕТА | Бидета · `/banya/sanitaren-fayans/bideta` | 29 / 34 | +5 | +5 от „Санитарен фаянс“ по полето „Тип“ |
|   ПИСОАРИ | Писоари · `/banya/sanitaren-fayans/pisoari` | 11 / 17 | +6 | +6 от „Санитарен фаянс“ по полето „Тип“ |
|   УМИВАЛНИЦИ | Умивалници · `/banya/sanitaren-fayans/umivalnitsi` | 218 / 300 | +82 | +82 от „Санитарен фаянс“ по полето „Тип“ |
|   СИФОНИ | Сифони · `/banya/sanitaren-fayans/sifoni` | 42 / 48 | +6 | +6 от „Санитарен фаянс“ по полето „Тип“ |
|   СМЕСИТЕЛИ | Смесители · `/banya/sanitaren-fayans/smesiteli` | 780 / 1494 | +714 | +720 от „Санитарен фаянс“ по полето „Тип“; −6: „КОНСУЛТАЦИЯ“ е услуга без снимка и цена, не продукт; старият адрес води към категорията |
|   ДУШОВЕ И ДУШ СИСТЕМИ | Душове и душ системи · `/banya/sanitaren-fayans/dushove-i-dush-sistemi` | 588 / 1003 | +415 | +418 от „Санитарен фаянс“ по полето „Тип“; −3: „КОНСУЛТАЦИЯ“ е услуга без снимка и цена, не продукт; старият адрес води към категорията |
|   ВАНИ | Вани · `/banya/sanitaren-fayans/vani` | 65 / 82 | +17 | +17 от „Санитарен фаянс“ по полето „Тип“ |
|   ПАРАВАНИ И ДУШ КАБИНИ | Паравани и душ кабини · `/banya/sanitaren-fayans/paravani-i-dush-kabini` | 42 / 45 | +3 | +3 от „Санитарен фаянс“ по полето „Тип“ |
|   МЕБЕЛИ | Мебели · `/banya/sanitaren-fayans/mebeli` | 72 / 73 | +1 | +1 от „Санитарен фаянс“ по полето „Тип“ |
|   АКСЕСОАРИ | Аксесоари · `/banya/sanitaren-fayans/aksesoari` | 342 / 646 | +304 | +304 от „Санитарен фаянс“ по полето „Тип“ |
|   РЕЗЕРВНИ ЧАСТИ | Резервни части · `/banya/sanitaren-fayans/rezervni-chasti` | 24 / 51 | +27 | +27 от „Санитарен фаянс“ по полето „Тип“ |
|   ПРОМО КОМПЛЕКТИ | Промо комплекти · `/banya/sanitaren-fayans/promo-komplekti` | 140 / 147 | +7 | +7 от „Санитарен фаянс“ по полето „Тип“ |
|   ДРУГИ | Други · `/banya/sanitaren-fayans/drugi` | 31 / 80 | +49 | +49 от „Санитарен фаянс“ по полето „Тип“ |
| ИНТЕРИОРНИ ВРАТИ | Интериорни врати · `/vrati/interiorni-vrati` | 0 / 0 | 0 | същото |
|   REZZO (С И БЕЗ ФАЛЦ) | Rezzo (с и без фалц) · `/vrati/interiorni-vrati?vid=rezzo-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   VELORA (С И БЕЗ ФАЛЦ) | Velora (с и без фалц) · `/vrati/interiorni-vrati?vid=velora-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   ARTE (С И БЕЗ ФАЛЦ) | ARTE (с и без фалц) · `/vrati/interiorni-vrati?vid=arte-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   AURI (С И БЕЗ ФАЛЦ) | AURI (с и без фалц) · `/vrati/interiorni-vrati?vid=auri-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   BERGE (С И БЕЗ ФАЛЦ) | Berge (с и без фалц) · `/vrati/interiorni-vrati?vid=berge-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   BINITO ( С И БЕЗ ФАЛЦ) | Binito (с и без фалц) · `/vrati/interiorni-vrati?vid=binito-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   CITY (БЕЗ ФАЛЦ) SUPREME | CITY (без фалц) Supreme · `/vrati/interiorni-vrati?vid=city-bez-falts-supreme` | 1 / 1 | 0 | същото |
|   DECO CELL (С И БЕЗ ФАЛЦ) | DECO CELL (с и без фалц) · `/vrati/interiorni-vrati?vid=deco-cell-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   DECO CPL (С И БЕЗ ФАЛЦ) | DECO CPL (с и без фалц) · `/vrati/interiorni-vrati?vid=deco-cpl-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   ELSA (С И БЕЗ ФАЛЦ) | — (води към `/vrati/interiorni-vrati`) | 0 / 0 | 0 | на стария сайт няма нито един продукт; не се създава |
|   ENA ( С И БЕЗ ФАЛЦ) | ENA (с и без фалц) · `/vrati/interiorni-vrati?vid=ena-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   ESTRA (С И БЕЗ ФАЛЦ) | Estra (с и без фалц) · `/vrati/interiorni-vrati?vid=estra-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   EVEN (С И БЕЗ ФАЛЦ) | EVEN (с и без фалц) · `/vrati/interiorni-vrati?vid=even-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   FANO (С И БЕЗ ФАЛЦ) | FANO (с и без фалц) · `/vrati/interiorni-vrati?vid=fano-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   FARGO (С И БЕЗ ФАЛЦ) | Fargo (с и без фалц) · `/vrati/interiorni-vrati?vid=fargo-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   FINEA ( С И БЕЗ ФАЛЦ) | Finea (с и без фалц) · `/vrati/interiorni-vrati?vid=finea-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   FOLDE (СГЪВАЕМА) | Folde (сгъваема) · `/vrati/interiorni-vrati?vid=folde-sgavaema` | 1 / 1 | 0 | същото |
|   FOSCA (С И БЕЗ ФАЛЦ) | Fosca (с и без фалц) · `/vrati/interiorni-vrati?vid=fosca-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   GALERIA ALU (С И БЕЗ ФАЛЦ) | Galeria ALU (с и без фалц) · `/vrati/interiorni-vrati?vid=galeria-alu-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   GALERIA ALU CPL (С И БЕЗ ФАЛЦ) | Galeria ALU CPL (с и без фалц) · `/vrati/interiorni-vrati?vid=galeria-alu-cpl-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   GALLA | Galla · `/vrati/interiorni-vrati?vid=galla` | 1 / 1 | 0 | същото |
|   GRAFI (БЕЗ ФАЛЦ) | — (води към `/vrati/interiorni-vrati`) | 0 / 0 | 0 | на стария сайт няма нито един продукт; не се създава |
|   HAMPTON (БЕЗ ФАЛЦ И ОБРАТЕН ФАЛЦ) SUPREME | Hampton (без фалц и обратен фалц) Supreme · `/vrati/interiorni-vrati?vid=hampton-bez-falts-i-obraten-falts-supreme` | 1 / 1 | 0 | същото |
|   ILIS (БЕЗ ФАЛЦ) | ILIS (без фалц) · `/vrati/interiorni-vrati?vid=ilis-bez-falts` | 1 / 1 | 0 | същото |
|   KIOTO (БЕЗ ФАЛЦ) SUPREME | Kioto (без фалц) Supreme · `/vrati/interiorni-vrati?vid=kioto-bez-falts-supreme` | 1 / 1 | 0 | същото |
|   LUMIO (С ФАЛЦ) | Lumio (с фалц) · `/vrati/interiorni-vrati?vid=lumio-s-falts` | 1 / 1 | 0 | същото |
|   LUX (БЕЗ ФАЛЦ) | LUX (без фалц) · `/vrati/interiorni-vrati?vid=lux-bez-falts` | 1 / 1 | 0 | същото |
|   MODERN CELL (С И БЕЗ ФАЛЦ) | Modern CELL (с и без фалц) · `/vrati/interiorni-vrati?vid=modern-cell-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   MODERN CPL (С И БЕЗ ФАЛЦ) | Modern CPL (с и без фалц) · `/vrati/interiorni-vrati?vid=modern-cpl-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   NELLA (БЕЗ ФАЛЦ) | Nella (без фалц) · `/vrati/interiorni-vrati?vid=nella-bez-falts` | 1 / 1 | 0 | същото |
|   NESTOR (С И БЕЗ ФАЛЦ) | Nestor (с и без фалц) · `/vrati/interiorni-vrati?vid=nestor-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   NESTOR PAINTED (С И БЕЗ ФАЛЦ) | Nestor Painted (с и без фалц) · `/vrati/interiorni-vrati?vid=nestor-painted-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   NOVA CELL (С И БЕЗ ФАЛЦ) | NOVA CELL (с и без фалц) · `/vrati/interiorni-vrati?vid=nova-cell-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   NOVA SYNCHRO (С И БЕЗ ФАЛЦ) | NOVA Synchro (с и без фалц) · `/vrati/interiorni-vrati?vid=nova-synchro-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   OTTO (БЕЗ ФАЛЦ) | OTTO (без фалц) · `/vrati/interiorni-vrati?vid=otto-bez-falts` | 1 / 1 | 0 | същото |
|   PIANO (С И БЕЗ ФАЛЦ) | Piano (с и без фалц) · `/vrati/interiorni-vrati?vid=piano-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   PLUS CELL ( С И БЕЗ ФАЛЦ) | PLUS CELL (с и без фалц) · `/vrati/interiorni-vrati?vid=plus-cell-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   PLUS CPL ( С И БЕЗ ФАЛЦ) | PLUS CPL (с и без фалц) · `/vrati/interiorni-vrati?vid=plus-cpl-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   PREMIUM (С И БЕЗ ФАЛЦ) | Premium (с и без фалц) · `/vrati/interiorni-vrati?vid=premium-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   PROFI (БЕЗ ФАЛЦ И ОБРАТЕН ФАЛЦ) | Profi (без фалц и обратен фалц) · `/vrati/interiorni-vrati?vid=profi-bez-falts-i-obraten-falts` | 1 / 1 | 0 | същото |
|   REVA (С И БЕЗ ФАЛЦ) | REVA (с и без фалц) · `/vrati/interiorni-vrati?vid=reva-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   RIVIA (С И БЕЗ ФАЛЦ) | Rivia (с и без фалц) · `/vrati/interiorni-vrati?vid=rivia-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   SARA ECO 2 (С И БЕЗ ФАЛЦ) | SARA ECO 2 (с и без фалц) · `/vrati/interiorni-vrati?vid=sara-eco-2-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   SCALA (С И БЕЗ ФАЛЦ) | Scala (с и без фалц) · `/vrati/interiorni-vrati?vid=scala-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   SILIA (БЕЗ ФАЛЦ) | Silia (без фалц) · `/vrati/interiorni-vrati?vid=silia-bez-falts` | 1 / 1 | 0 | същото |
|   SOHO (БЕЗ ФАЛЦ) SUPREME | SOHO (без фалц) Supreme · `/vrati/interiorni-vrati?vid=soho-bez-falts-supreme` | 1 / 1 | 0 | същото |
|   SOL (БЕЗ ФАЛЦ) SUPREME | SOL (без фалц) Supreme · `/vrati/interiorni-vrati?vid=sol-bez-falts-supreme` | 1 / 1 | 0 | същото |
|   STANDARD CELL (С И БЕЗ ФАЛЦ) | Standard CELL (с и без фалц) · `/vrati/interiorni-vrati?vid=standard-cell-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   STANDARD CPL (С И БЕЗ ФАЛЦ) | Standard CPL (с и без фалц) · `/vrati/interiorni-vrati?vid=standard-cpl-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   STANDARD INVEST CPL (С ФАЛЦ) | Standard Invest CPL (с фалц) · `/vrati/interiorni-vrati?vid=standard-invest-cpl-s-falts` | 1 / 1 | 0 | същото |
|   STANDARD INVEST FINISH (С ФАЛЦ) | Standard Invest Finish (с фалц) · `/vrati/interiorni-vrati?vid=standard-invest-finish-s-falts` | 1 / 1 | 0 | същото |
|   TRIESTA (С И БЕЗ ФАЛЦ) | Triesta (с и без фалц) · `/vrati/interiorni-vrati?vid=triesta-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   UNI (С И БЕЗ ФАЛЦ) | UNI (с и без фалц) · `/vrati/interiorni-vrati?vid=uni-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   VERSO (С И БЕЗ ФАЛЦ) | Verso (с и без фалц) · `/vrati/interiorni-vrati?vid=verso-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   VETRO D1 (С И БЕЗ ФАЛЦ) | Vetro D1 (с и без фалц) · `/vrati/interiorni-vrati?vid=vetro-d1-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   VETRO D2 (БЕЗ ФАЛЦ) | Vetro D2 (без фалц) · `/vrati/interiorni-vrati?vid=vetro-d2-bez-falts` | 1 / 1 | 0 | същото |
|   VETRO E PAINTED (С И БЕЗ ФАЛЦ) | Vetro E Painted (с и без фалц) · `/vrati/interiorni-vrati?vid=vetro-e-painted-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   VETRO E - SYNCHRO (С И БЕЗ ФАЛЦ) | Vetro E - Synchro (с и без фалц) · `/vrati/interiorni-vrati?vid=vetro-e-synchro-s-i-bez-falts` | 1 / 1 | 0 | същото |
|   VICO (С ФАЛЦ) | VICO (с фалц) · `/vrati/interiorni-vrati?vid=vico-s-falts` | 1 / 1 | 0 | същото |
|   WOOD (БЕЗ ФАЛЦ) | — (води към `/vrati/interiorni-vrati`) | 0 / 0 | 0 | на стария сайт няма нито един продукт; не се създава |
|   CLASSIC | Classic · `/vrati/interiorni-vrati?vid=classic` | 1 / 1 | 0 | същото |
|   GLASS | Glass · `/vrati/interiorni-vrati?vid=glass` | 1 / 1 | 0 | същото |
|   GRANDE | Grande · `/vrati/interiorni-vrati?vid=grande` | 1 / 1 | 0 | същото |
|   MODERN | Modern · `/vrati/interiorni-vrati?vid=modern` | 1 / 1 | 0 | същото |
|   OPERA | Opera · `/vrati/interiorni-vrati?vid=opera` | 1 / 1 | 0 | същото |
|   PRESTIGE | Prestige · `/vrati/interiorni-vrati?vid=prestige` | 1 / 1 | 0 | същото |
|   RETRO | Retro · `/vrati/interiorni-vrati?vid=retro` | 1 / 1 | 0 | същото |
|   SOFIA | Sofia · `/vrati/interiorni-vrati?vid=sofia` | 1 / 1 | 0 | същото |
|   STYL | STYL · `/vrati/interiorni-vrati?vid=styl` | 1 / 1 | 0 | същото |
|   TREND | Trend · `/vrati/interiorni-vrati?vid=trend` | 1 / 1 | 0 | същото |
|   VERTICAL | Vertical · `/vrati/interiorni-vrati?vid=vertical` | 1 / 1 | 0 | същото |
|   BARCELONA PREMIUM | Barcelona Premium · `/vrati/interiorni-vrati?vid=barcelona-premium` | 1 / 1 | 0 | същото |
|   BARON PREMIUM | Baron Premium · `/vrati/interiorni-vrati?vid=baron-premium` | 1 / 1 | 0 | същото |
|   FOCUS PREMIUM | Focus Premium · `/vrati/interiorni-vrati?vid=focus-premium` | 1 / 1 | 0 | същото |
|   GLASS PREMIUM | Glass Premium · `/vrati/interiorni-vrati?vid=glass-premium` | 1 / 1 | 0 | същото |
|   GRAND PREMIUM | Grand Premium · `/vrati/interiorni-vrati?vid=grand-premium` | 1 / 1 | 0 | същото |
|   LAGO PREMIUM | LAGO Premium · `/vrati/interiorni-vrati?vid=lago-premium` | 1 / 1 | 0 | същото |
|   LAMELO PREMIUM | Lamelo Premium · `/vrati/interiorni-vrati?vid=lamelo-premium` | 1 / 1 | 0 | същото |
|   LEPRE PREMIUM | Lepre Premium · `/vrati/interiorni-vrati?vid=lepre-premium` | 1 / 1 | 0 | същото |
|   LUPO PREMIUM | LUPO Premium · `/vrati/interiorni-vrati?vid=lupo-premium` | 1 / 1 | 0 | същото |
|   MAGNAT PREMIUM | Magnat Premium · `/vrati/interiorni-vrati?vid=magnat-premium` | 1 / 1 | 0 | същото |
|   MALAGA PREMIUM | Malaga Premium · `/vrati/interiorni-vrati?vid=malaga-premium` | 1 / 1 | 0 | същото |
|   MERKURY PREMIUM | Merkury Premium · `/vrati/interiorni-vrati?vid=merkury-premium` | 1 / 1 | 0 | същото |
|   SEVILLA PREMIUM | Sevilla Premium · `/vrati/interiorni-vrati?vid=sevilla-premium` | 1 / 1 | 0 | същото |
|   VENETO PREMIUM | Veneto Premium · `/vrati/interiorni-vrati?vid=veneto-premium` | 1 / 1 | 0 | същото |
|   WENECJA PREMIUM | Wenecja Premium · `/vrati/interiorni-vrati?vid=wenecja-premium` | 1 / 1 | 0 | същото |
|   WENUS PREMIUM | Wenus Premium · `/vrati/interiorni-vrati?vid=wenus-premium` | 1 / 1 | 0 | същото |
|   VENUS VERA | Venus VERA · `/vrati/interiorni-vrati?vid=venus-vera` | 31 / 31 | 0 | същото |
|   VENUS EXTRA | Venus Extra · `/vrati/interiorni-vrati?vid=venus-extra` | 7 / 7 | 0 | същото |
|   VENUS LIBERTY | Venus Liberty · `/vrati/interiorni-vrati?vid=venus-liberty` | 11 / 11 | 0 | същото |
|   VENUS VENERE | Venus Venere · `/vrati/interiorni-vrati?vid=venus-venere` | 3 / 3 | 0 | същото |
|   VENUS HOTEL | Venus Hotel · `/vrati/interiorni-vrati?vid=venus-hotel` | 1 / 1 | 0 | същото |
|   VENUS НОВОСТИ 2026 | Venus новости 2026 · `/vrati/interiorni-vrati?vid=venus-novosti-2026` | 3 / 3 | 0 | същото |
| КАСИ ЗА ИНТЕРИОРНИ ВРАТИ | Каси за интериорни врати · `/vrati/kasi-za-interiorni-vrati` | 58 / 58 | 0 | същото |
| ДРЪЖКИ ЗА ИНТЕРИОРНИ ВРАТИ | Дръжки за интериорни врати · `/vrati/drazhki-za-interiorni-vrati` | 0 / 0 | 0 | същото |
|   ALAMBRE | Alambre · `/vrati/drazhki-za-interiorni-vrati?vid=alambre` | 1 / 1 | 0 | същото |
|   ARCTUS | Arctus · `/vrati/drazhki-za-interiorni-vrati?vid=arctus` | 1 / 1 | 0 | същото |
|   ATRIA | Atria · `/vrati/drazhki-za-interiorni-vrati?vid=atria` | 1 / 1 | 0 | същото |
|   AVIOR | Avior · `/vrati/drazhki-za-interiorni-vrati?vid=avior` | 1 / 1 | 0 | същото |
|   BELLA SLIM | Bella SLIM · `/vrati/drazhki-za-interiorni-vrati?vid=bella-slim` | 1 / 1 | 0 | същото |
|   CORSA | Corsa · `/vrati/drazhki-za-interiorni-vrati?vid=corsa` | 1 / 1 | 0 | същото |
|   CUBE | CUBE · `/vrati/drazhki-za-interiorni-vrati?vid=cube` | 1 / 1 | 0 | същото |
|   DIVA FIT | DIVA FIT · `/vrati/drazhki-za-interiorni-vrati?vid=diva-fit` | 2 / 2 | 0 | същото |
|   EDER | EDER · `/vrati/drazhki-za-interiorni-vrati?vid=eder` | 1 / 1 | 0 | същото |
|   FOKUS | Fokus · `/vrati/drazhki-za-interiorni-vrati?vid=fokus` | 1 / 1 | 0 | същото |
|   IBIZA | Ibiza · `/vrati/drazhki-za-interiorni-vrati?vid=ibiza` | 1 / 1 | 0 | същото |
|   IMPERIA | Imperia · `/vrati/drazhki-za-interiorni-vrati?vid=imperia` | 2 / 1 | -1 | −1: „КОНСУЛТАЦИЯ“ е услуга без снимка и цена, не продукт; старият адрес води към категорията |
|   JOWISZ | Jowisz · `/vrati/drazhki-za-interiorni-vrati?vid=jowisz` | 1 / 1 | 0 | същото |
|   LUNA SLIM | LUNA SLIM · `/vrati/drazhki-za-interiorni-vrati?vid=luna-slim` | 1 / 1 | 0 | същото |
|   MAGNI | Magni · `/vrati/drazhki-za-interiorni-vrati?vid=magni` | 1 / 1 | 0 | същото |
|   MEDA | MEDA · `/vrati/drazhki-za-interiorni-vrati?vid=meda` | 2 / 2 | 0 | същото |
|   NAOS | NAOS · `/vrati/drazhki-za-interiorni-vrati?vid=naos` | 1 / 1 | 0 | същото |
|   NOX SLIM | NOX SLIM · `/vrati/drazhki-za-interiorni-vrati?vid=nox-slim` | 2 / 2 | 0 | същото |
|   ORGANIC | Organic · `/vrati/drazhki-za-interiorni-vrati?vid=organic` | 1 / 1 | 0 | същото |
|   ORION | Orion · `/vrati/drazhki-za-interiorni-vrati?vid=orion` | 1 / 1 | 0 | същото |
|   PIXEL SLIM | Pixel SLIM · `/vrati/drazhki-za-interiorni-vrati?vid=pixel-slim` | 1 / 1 | 0 | същото |
|   POLARIS | Polaris · `/vrati/drazhki-za-interiorni-vrati?vid=polaris` | 1 / 1 | 0 | същото |
|   QUBIK | Qubik · `/vrati/drazhki-za-interiorni-vrati?vid=qubik` | 1 / 1 | 0 | същото |
|   QUBIK FIT | Qubik FIT · `/vrati/drazhki-za-interiorni-vrati?vid=qubik-fit` | 1 / 1 | 0 | същото |
|   ROMANA | Romana · `/vrati/drazhki-za-interiorni-vrati?vid=romana` | 1 / 1 | 0 | същото |
|   RUMBA | Rumba · `/vrati/drazhki-za-interiorni-vrati?vid=rumba` | 1 / 1 | 0 | същото |
|   SCALA | Scala · `/vrati/drazhki-za-interiorni-vrati?vid=scala` | 1 / 1 | 0 | същото |
|   STARK FIT | Stark FIT · `/vrati/drazhki-za-interiorni-vrati?vid=stark-fit` | 1 / 1 | 0 | същото |
|   STELLA SLIM | Stella SLIM · `/vrati/drazhki-za-interiorni-vrati?vid=stella-slim` | 1 / 1 | 0 | същото |
|   TELESTA | Telesta · `/vrati/drazhki-za-interiorni-vrati?vid=telesta` | 1 / 1 | 0 | същото |
|   TIK-QR | TIK-QR · `/vrati/drazhki-za-interiorni-vrati?vid=tik-qr` | 1 / 1 | 0 | същото |
|   TOMA | TOMA · `/vrati/drazhki-za-interiorni-vrati?vid=toma` | 1 / 1 | 0 | същото |
|   TOPAZ | Topaz · `/vrati/drazhki-za-interiorni-vrati?vid=topaz` | 1 / 1 | 0 | същото |
|   UNICO | Unico · `/vrati/drazhki-za-interiorni-vrati?vid=unico` | 1 / 1 | 0 | същото |
|   UNO | UNO · `/vrati/drazhki-za-interiorni-vrati?vid=uno` | 1 / 1 | 0 | същото |
|   WARNA | Warna · `/vrati/drazhki-za-interiorni-vrati?vid=warna` | 1 / 1 | 0 | същото |
|   WEGA | WEGA · `/vrati/drazhki-za-interiorni-vrati?vid=wega` | 1 / 1 | 0 | същото |
|   ZETA | ZETA · `/vrati/drazhki-za-interiorni-vrati?vid=zeta` | 1 / 1 | 0 | същото |
|   ZOJA | ZOJA · `/vrati/drazhki-za-interiorni-vrati?vid=zoja` | 1 / 1 | 0 | същото |
|   ZORBA | Zorba · `/vrati/drazhki-za-interiorni-vrati?vid=zorba` | 1 / 1 | 0 | същото |
|   ДРЪЖКИ ЗА СТЪКЛЕНИ ВРАТИ | Дръжки за стъклени врати · `/vrati/drazhki-za-interiorni-vrati?vid=drazhki-za-stakleni-vrati` | 0 / 0 | 0 | празна и на стария сайт; старият адрес води към `/vrati/drazhki-za-interiorni-vrati` |
| РАЗПРОДАЖБА | Разпродажба · `/kategorii/razprodazhba` | 97 / 97 | 0 | показва се на /kategorii/razprodazhba; страницата на всеки продукт е под неговия вид |
|   VOLTA (БЕЗ ФАЛЦ) * | Volta (без фалц) · `/vrati/interiorni-vrati?vid=volta-bez-falts` | 1 / 1 | 0 | същото |
