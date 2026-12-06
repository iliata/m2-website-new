# Скорост преди и след

Проверих четири маршрута на производствен билд в Chrome. Lighthouse използва мобилния си профил. Отделно Playwright записа Chrome DevTools Performance traces при ширина 390 px, височина 844 px, забавяне на процесора ×4 и програмиран скрол. Това са локални лабораторни измервания. Интервалите между кадрите показват поведението на скрола в тази конфигурация. За потвърждение на 60 fps на конкретен телефон е нужен тест на самото устройство.

| Страница | Lighthouse | LCP | TBT | p95 между кадри при скрол | Интервали над 24 ms |
|---|---:|---:|---:|---:|---:|
| Начало `/` | 80 → 98 | 2 523 → 1 676 ms | 725 → 164 ms | 8,4 → 8,3 ms | 3 → 5 |
| Каталог `/podove` | 97 → 100 | 993 → 1 076 ms | 209 → 78 ms | 8,3 → 4,3 ms | 2 → 1 |
| Помощник · светъл под за хол | 100 → 100 | 941 → 997 ms | 40 → 38 ms | 4,3 → 4,3 ms | 0 → 0 |
| Визуализатор `/vizualizator` | 81 → 100 | 2 035 → 992 ms | 736 → 32 ms | 12,5 → 4,3 ms | 8 → 0 |

CLS е 0 във всички измервания. На началната страница блокиращото време спадна, а броят по-бавни интервали при скрол се повиши от 3 на 5. LCP се увеличи с 83 ms в каталога и с 56 ms в помощника. Общият трансфер се увеличи на началната страница (403 → 477 kB), каталога (424 → 459 kB) и помощника (273 → 358 kB). Във визуализатора спадна от 415 на 283 kB.

## Какво натоварваше страниците

- Началната страница и визуализаторът имаха най-много блокиране от JavaScript в Lighthouse. Изключих автоматичното предварително зареждане на маршрути от връзките с много продукти и зареждам 3D къщата само при действие. Връзките по помещения остават достъпни веднага.
- Старият вход във визуализатора изпращаше начални списъци с материали и създаваше един canvas. Новият вход има 0 canvas елемента. След избор на снимка се зареждат мострите и редакторът. Компонентите на проекта се смесват в Web Worker, потвърден в production Playwright. Началният HTML намаля от 157 151 на 28 356 байта (декодиран).
- Каталогът държи целия масив на сървъра. В браузъра пристигат до 10 серии на страница, с до две миниатюри на варианти на серия и отложено зареждане на изображенията извън първия ред. Декодираният HTML спадна от 153 286 на 133 897 байта. Оптимизаторът генерира WebP в размерите от `sizes`.

## Артефакти

| Страница | Преди | След |
|---|---|---|
| Начало | [Кадър](screenshots/performance/before/home-mobile.png) · [Lighthouse](screenshots/performance/before/home.lighthouse.html) · [Trace](screenshots/performance/before/home.trace.json.gz) | [Кадър](screenshots/performance/after/home-mobile.png) · [Lighthouse](screenshots/performance/after/home.lighthouse.html) · [Trace](screenshots/performance/after/home.trace.json.gz) |
| Каталог | [Кадър](screenshots/performance/before/catalog-mobile.png) · [Lighthouse](screenshots/performance/before/catalog.lighthouse.html) · [Trace](screenshots/performance/before/catalog.trace.json.gz) | [Кадър](screenshots/performance/after/catalog-mobile.png) · [Lighthouse](screenshots/performance/after/catalog.lighthouse.html) · [Trace](screenshots/performance/after/catalog.trace.json.gz) |
| Помощник | [Кадър](screenshots/performance/before/helper-mobile.png) · [Lighthouse](screenshots/performance/before/helper.lighthouse.html) · [Trace](screenshots/performance/before/helper.trace.json.gz) | [Кадър](screenshots/performance/after/helper-mobile.png) · [Lighthouse](screenshots/performance/after/helper.lighthouse.html) · [Trace](screenshots/performance/after/helper.trace.json.gz) |
| Визуализатор | [Кадър](screenshots/performance/before/studio-mobile.png) · [Lighthouse](screenshots/performance/before/studio.lighthouse.html) · [Trace](screenshots/performance/before/studio.trace.json.gz) | [Кадър](screenshots/performance/after/studio-mobile.png) · [Lighthouse](screenshots/performance/after/studio.lighthouse.html) · [Trace](screenshots/performance/after/studio.trace.json.gz) |
