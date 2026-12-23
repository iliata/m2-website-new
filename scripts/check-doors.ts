/**
 * Проверка на конфигуратора на врати в браузър (DECISIONS.md № 96–104), на 390 и на 1440 px, с демо данните
 * (измислени цени, data/door-configurator/demo.json):
 * човек влиза от страницата на врата, минава седемте стъпки БЕЗ да отваря „Още настройки“, вижда цената по
 * редове и обща сума, равна на сбора им, праща запитване и получава номер; панелът показва конфигурацията;
 * връзката и изгледът за печат дават същата врата; невъзможната опция е изключена с причина; при ред без цена
 * няма обща сума; никъде няма време за производство. Гледа клавиатурата, намаленото движение и ширината.
 * Скрийншот на всяка стъпка е в `screenshots/doors/`.
 *
 * Сайтът трябва да върви при разработка с включени цени и със същия файл за запитванията:
 *   M2_DOOR_CONFIG_PRICES=1 INQUIRY_LOCAL_STORE=<файл> NEXT_DIST_DIR=.next-agent npx next dev -p 3270
 *   INQUIRY_LOCAL_STORE=<файл> BASE_URL=http://localhost:3270 npx tsx --conditions=react-server scripts/check-doors.ts
 *
 * Данните на клиента са измислени (име „Тест…“, телефон 0885 000 00x). Нищо не излиза навън.
 */
import "./env-d";
import fs from "node:fs";
import path from "node:path";
import type { Page } from "playwright";
import type { Inquiry } from "../lib/inquiries/types";

const base = process.env.BASE_URL ?? "http://localhost:3270";
const storeFile = process.env.INQUIRY_LOCAL_STORE;
const shots = path.join("screenshots", "doors");
const run = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const numberPattern = /^Z-\d{4}-\d{6,}$/;
/** думи за срок на производство и наличност: не бива да ги има никъде в конфигуратора */
const FORBIDDEN = /седмиц|работни дни|срок на|срок за|време за производство|производствен|наличност|на склад|в наличност/i;
const PRODUCT = "/vrati/interiorni-vrati/vrata-sofia-baranski-optimo";

const results: [string, boolean][] = [];
const check = (label: string, ok: boolean, detail = "") => {
  results.push([label, ok]);
  console.log(`${ok ? "✓" : "✗"} ${label}${!ok && detail ? ` — ${detail}` : ""}`);
};

function records(): Inquiry[] {
  try {
    return (JSON.parse(fs.readFileSync(storeFile!, "utf8")) as { inquiries: Inquiry[] }).inquiries;
  } catch {
    return [];
  }
}

async function main() {
  if (!storeFile) throw new Error("Задайте INQUIRY_LOCAL_STORE (същия файл като на сървъра).");
  fs.mkdirSync(shots, { recursive: true });
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    for (const [index, width] of [390, 1440].entries()) {
      const tag = `${width}`;
      const phone = width === 390;
      const options = { viewport: { width, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone, extraHTTPHeaders: { "x-forwarded-for": `${run}.${40 + index}` } };
      const context = await browser.newContext({ ...options, permissions: ["clipboard-read", "clipboard-write"] });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      const open = async (url: string, p: Page = page) => {
        await p.goto(`${base}${url}`, { waitUntil: "networkidle" });
      };
      const noOverflow = async (p: Page = page) => ((await p.evaluate("document.documentElement.scrollWidth")) as number) <= width;
      const stepIs = (id: string) => page.locator(`[data-door-configurator][data-door-step="${id}"]`).waitFor();
      const option = (id: string) => page.locator(`[data-door-panel] [data-door-option="${id}"]`);
      const pick = async (id: string) => {
        await option(id).scrollIntoViewIfNeeded();
        await option(id).click();
        await page.locator(`[data-door-option="${id}"] input:checked`).waitFor({ state: "attached" });
      };
      const next = async () => {
        const button = page.locator(phone ? "[data-door-bar-next]" : "[data-door-next]");
        await button.click();
      };
      const shot = async (name: string) => {
        // цялата стъпка: само съдържанието (без долната част на сайта); закрепената лента на телефон се снима отделно,
        // както се вижда на екрана, защото в дълга снимка тя излиза по средата
        if (phone) {
          await page.locator("[data-door-panel]").scrollIntoViewIfNeeded();
          await page.screenshot({ path: path.join(shots, `${tag}-${name}-ekran.png`) });
        }
        // в дългата снимка залепващата горна лента и връзката „Към съдържанието“ биха излезли върху съдържанието
        const hide = await page.addStyleTag({ content: `header.hx,a[href="#main"]{display:none!important}${phone ? ".dc-bar,.dc-aside{display:none!important}" : ""}` });
        await page.locator("main").screenshot({ path: path.join(shots, `${tag}-${name}.png`) });
        await hide.evaluate((el) => (el as Element).remove());
      };
      const advancedClosed = async () => (await page.locator("[data-door-advanced-toggle]").getAttribute("aria-expanded")) === "false";
      /** цената по редове: на телефон е в листа над лентата, на широк екран е вдясно */
      const priceBox = page.locator("[data-door-aside] [data-door-price]");
      const showPrice = async () => {
        if (phone && (await page.locator("[data-door-bar-price]").getAttribute("aria-expanded")) === "false") await page.locator("[data-door-bar-price]").click();
        await priceBox.waitFor({ state: "visible" });
      };
      const hidePrice = async () => {
        if (phone && (await page.locator("[data-door-bar-price]").getAttribute("aria-expanded")) === "true") await page.locator("[data-door-bar-price]").click();
      };
      const lineCents = async (root = priceBox) => root.locator("[data-door-line] [data-cents]").evaluateAll((els) => els.map((el) => Number(el.getAttribute("data-cents"))));

      /* ── 1. входът от страницата на врата ── */
      await open(PRODUCT);
      const entry = page.locator("[data-door-entry]");
      check(`${tag} вход: страницата на колекцията има бутон „Конфигурирай вратата“`, (await entry.count()) === 1 && (await entry.innerText()).trim() === "Конфигурирай вратата");
      await entry.click();
      await page.waitForURL(/\/konfigurator-vrati/);
      await stepIs("model");
      await page.waitForLoadState("networkidle");
      check(`${tag} вход: конфигураторът се отваря с колекцията на вратата (Sofia)`, (await page.locator('[data-door-collection="sofia"]').getAttribute("aria-pressed")) === "true");
      check(`${tag} демо данните са означени на видно място`, (await page.locator("[data-door-demo]").innerText()).includes("демо данни"));
      check(`${tag} няма лента „Към шоурума“ върху конфигуратора; има негова лента на телефон`, (await page.locator(".m-bar").count()) === 0 && (await page.locator("[data-door-bar]").isVisible()) === phone);

      /* ── 2. седемте стъпки, без „Още настройки“ ── */
      // бутонът от страницата на врата избира модела предварително (решение № 125): остава цветът
      check(`${tag} вход: моделът от страницата на вратата е избран в адреса`, new URL(page.url()).searchParams.get("m") === "sofia-a0");
      check(`${tag} стъпка 1: „Напред“ чака цвета и казва какво липсва`, (await page.locator(phone ? "[data-door-bar-next]" : "[data-door-next]").isDisabled()) && (await page.locator("[data-door-needs]").innerText()).includes("цвят"));
      await pick("model:sofia-b1");
      await pick("colour:15");
      check(`${tag} стъпка 1: изгледът показва избраната врата`, (await page.locator("[data-door-aside] [data-door-name]").textContent())?.includes("Sofia B.1, 15 светлосиво") === true);
      check(`${tag} стъпка 1: не е по-широка от екрана`, await noOverflow());
      await shot("1-model");
      await next();
      await stepIs("size");
      check(`${tag} след „Напред“ заглавието на стъпката е на фокус`, await page.evaluate(() => document.activeElement?.classList.contains("dc-step-title") === true));

      await pick("width:80");
      check(`${tag} стъпка 2: чертежът за отвора показва размерите за 80 см`, ((await page.locator("[data-door-panel] svg.dc-diagram").first().textContent()) ?? "").includes("88 см") && (await page.locator("[data-door-panel]").innerText()).includes("Как да измерите отвора"));
      check(`${tag} стъпка 2: не е по-широка от екрана`, await noOverflow());
      await shot("2-shirina");
      await next();
      await stepIs("side");

      // чертежът отгоре се натиска: дясната половина = пантите отдясно
      await page.locator("[data-door-panel] svg.dc-diagram").scrollIntoViewIfNeeded();
      const box = (await page.locator("[data-door-panel] svg.dc-diagram").boundingBox())!;
      await page.mouse.click(box.x + box.width * 0.8, box.y + box.height * 0.5);
      await page.locator('[data-door-option="side:right"] input:checked').waitFor({ state: "attached" });
      check(`${tag} стъпка 3: натискане на дясната страна на чертежа избира „дясна“ и чертежът го показва`, (await page.locator("[data-door-panel] figcaption").innerText()).includes("Дясна") && (await page.locator("[data-door-panel] .dc-svg-door.is-on").count()) === 1);
      await pick("side:left");
      await pick("side:right");
      check(`${tag} стъпка 3: не е по-широка от екрана`, await noOverflow());
      await shot("3-posoka");
      await next();
      await stepIs("rebate");

      await pick("rebate:flush");
      check(`${tag} стъпка 4: двете изпълнения са с чертеж един до друг`, (await page.locator("[data-door-panel] .dc-card svg.dc-diagram").count()) === 2);
      check(`${tag} стъпка 4: не е по-широка от екрана`, await noOverflow());
      await shot("4-falts");
      await next();
      await stepIs("frame");

      await page.locator("[data-door-wall]").fill("9999");
      check(`${tag} стъпка 5: невъзможна дебелина се отказва с обяснение`, (await page.locator("[data-door-wall-said]").innerText()).includes("между 40 и 760"));
      await page.locator("[data-door-wall]").fill("130");
      await page.getByText("Касата е с обхват 120–140 мм.").waitFor();
      check(`${tag} стъпка 5: за 130 мм касата е с обхват 120–140 мм; има чертеж как се мери стената`, (await page.locator("[data-door-panel]").innerText()).includes("Как да измерите стената") && ((await page.locator("[data-door-panel] svg.dc-diagram").first().textContent()) ?? "").includes("130 мм"));
      check(`${tag} стъпка 5: не е по-широка от екрана`, await noOverflow());
      await shot("5-kasa");
      await next();
      await stepIs("lock");

      check(`${tag} стъпка 6: четири начина на заключване на човешки език`, JSON.stringify(await page.locator("[data-door-panel] .dc-card-label").allInnerTexts()) === JSON.stringify(["Без заключване", "С ключ", "Със секретен патрон", "За баня"]));
      await pick("lockFunction:cylinder");
      check(`${tag} стъпка 6: един избор дава брава и розетка`, (await page.locator("[data-door-lock-picked]").innerText()).includes("Магнитна, със секретен патрон") && (await option("lockFunction:cylinder").innerText()).includes("розетка за патрон"));
      check(`${tag} стъпка 6: не е по-широка от екрана`, await noOverflow());
      await shot("6-zaklyuchvane");
      await next();
      await stepIs("handle");

      await pick("handleModel:scala");
      await pick("handleColour:nickel-brushed");
      check(`${tag} стъпка 7: дръжката е с цена, където е известна`, /\d+,\d\d €/.test(await option("handleModel:scala").innerText()));
      check(`${tag} стъпка 7: не е по-широка от екрана`, await noOverflow());
      await shot("7-drazhka");
      check(`${tag} „Още настройки“ не е отваряно през целия път`, await advancedClosed());
      await next();
      await stepIs("review");

      /* ── 3. прегледът: цена по редове, сбор, без срокове ── */
      check(`${tag} преглед: изборът е пълен и формата за запитване е на екрана`, (await page.locator("[data-door-configurator]").getAttribute("data-door-complete")) !== null && (await page.locator("[data-door-finish] form").count()) === 1);
      await showPrice();
      const cents = await lineCents();
      const total = Number(await priceBox.locator("[data-door-total]").getAttribute("data-door-total"));
      check(`${tag} цена: всеки ред има цена и общата сума е точно сборът на редовете`, cents.length >= 4 && cents.reduce((a, b) => a + b, 0) === total && (await priceBox.locator(".dc-ask").count()) === 0, `${cents.join("+")} ≠ ${total}`);
      check(`${tag} цена: с ДДС и с надпис „ориентировъчна цена, предстои потвърждение“`, (await priceBox.innerText()).includes("с ДДС") && (await priceBox.innerText()).includes("ориентировъчна цена, предстои потвърждение"));
      if (phone) await page.locator("[data-door-aside]").screenshot({ path: path.join(shots, `${tag}-8b-tsena.png`) });
      await hidePrice();
      const reviewText = await page.locator("main").innerText();
      check(`${tag} никъде няма време за производство или наличност`, !FORBIDDEN.test(reviewText), FORBIDDEN.exec(reviewText)?.[0]);
      const choices = await page.locator("[data-door-panel] [data-door-choices] > div").evaluateAll((els) => els.map((el) => `${el.querySelector("dt")?.textContent}: ${el.querySelector("dd > span")?.textContent}`));
      check(`${tag} преглед: изборът е четим на български`, choices.includes("Модел: Sofia B.1") && choices.includes("Стена: 130 мм, каса с обхват 120–140 мм") && choices.some((c) => c.startsWith("Посока: дясна")) && choices.includes("Дръжка: Scala, Четкан никел мат, розетка за патрон"), choices.join(" | "));
      check(`${tag} преглед: не е по-широк от екрана`, await noOverflow());
      await shot("8-pregled");

      // брой еднакви врати: сумата се умножава
      await page.locator("[data-door-qty-more]").click();
      await showPrice();
      check(`${tag} брой: за 2 врати общата сума е два пъти цената за една`, Number(await priceBox.locator("[data-door-total]").getAttribute("data-door-total")) === total * 2 && Number(await priceBox.locator("[data-door-per-door]").getAttribute("data-door-per-door")) === total);
      await hidePrice();
      await page.locator("[data-door-qty-less]").click();

      /* ── 4. връзката и печатът възстановяват конфигурацията ── */
      await page.locator("[data-door-share]").click();
      await page.getByText("Връзката е копирана").waitFor();
      const shareUrl = await page.evaluate(() => navigator.clipboard.readText());
      check(`${tag} връзка: носи само избора, без лични данни`, new URL(shareUrl).pathname === "/konfigurator-vrati" && /m=sofia-b1/.test(shareUrl) && /t=130/.test(shareUrl) && !/Тест|0885|primer/.test(shareUrl), shareUrl);
      const other = await browser.newContext(options);
      const guest = await other.newPage();
      await open(new URL(shareUrl).pathname + new URL(shareUrl).search, guest);
      await guest.locator('[data-door-configurator][data-door-step="review"]').waitFor();
      const guestChoices = await guest.locator("[data-door-panel] [data-door-choices] > div").evaluateAll((els) => els.map((el) => `${el.querySelector("dt")?.textContent}: ${el.querySelector("dd > span")?.textContent}`));
      check(`${tag} връзка: в друг браузър се отваря същата врата, направо на прегледа`, JSON.stringify(guestChoices) === JSON.stringify(choices), guestChoices.join(" | "));
      if (phone) await guest.locator("[data-door-bar-price]").click();
      check(`${tag} връзка: същата обща сума`, Number(await guest.locator("[data-door-aside] [data-door-total]").getAttribute("data-door-total")) === total);
      if (phone) await guest.locator("[data-door-bar-price]").click();

      await guest.locator("[data-door-print]").click();
      await guest.waitForURL(/\/konfigurator-vrati\/pechat\?/);
      await guest.waitForLoadState("networkidle");
      // изгледът чете избора в браузъра (готова страница, № 146)
      await guest.locator("[data-door-print-lines] tr").first().waitFor();
      const printChoices = await guest.locator("[data-door-print-lines] tr").evaluateAll((els) => els.map((el) => `${el.querySelector("th")?.textContent}: ${el.querySelector("td")?.textContent}`));
      const printText = await guest.locator("[data-door-printview]").innerText();
      check(`${tag} печат: същите редове и същата обща сума`, JSON.stringify(printChoices) === JSON.stringify(choices) && Number(await guest.locator("[data-door-print-price] [data-door-total]").getAttribute("data-door-total")) === total, printChoices.join(" | "));
      check(`${tag} печат: контактите на шоурума; без лентата и менюто; без срокове`, printText.includes("Телефон:") && printText.includes("Това не е оферта") && (await guest.locator("header.hx, footer, nav.hx-nav, .dc-bar").count()) === 0 && !FORBIDDEN.test(printText));
      check(`${tag} печат: не е по-широк от екрана`, await noOverflow(guest));
      await guest.screenshot({ path: path.join(shots, `${tag}-9-pechat.png`), fullPage: true });
      await guest.emulateMedia({ media: "print" });
      const pdf = await guest.pdf({ format: "A4" });
      check(`${tag} печат: излиза PDF на A4, без бутоните`, pdf.length > 5_000 && (await guest.locator("[data-print-hide]").isHidden()));
      await guest.emulateMedia({ media: "screen" });

      /* ── 5. невъзможна комбинация и ред без цена (в другия браузър, за да остане основният път чист) ── */
      await open(new URL(shareUrl).pathname + new URL(shareUrl).search, guest);
      await guest.locator('[data-door-configurator][data-door-step="review"]').waitFor();
      await guest.locator("[data-door-advanced-toggle]").click();
      const hinge = guest.locator('[data-door-advanced] [data-door-option="hinges:std3"]');
      await hinge.scrollIntoViewIfNeeded();
      check(`${tag} невъзможна опция: изключена е и причината се вижда`, (await hinge.locator("input").isDisabled()) && (await hinge.innerText()).includes("Вратата без фалц е със скрити панти"), await hinge.innerText());
      await hinge.click({ force: true });
      check(`${tag} невъзможна опция: не може да се избере`, (await guest.locator('[data-door-option="hinges:hidden3d"] input').isChecked()) && !(await hinge.locator("input").isChecked()));
      await guest.locator("[data-door-advanced]").screenshot({ path: path.join(shots, `${tag}-10-oshte-nastroyki.png`) });
      // цвят 16 няма ред в демо листата: редът е „цена при запитване“ и обща сума няма
      await guest.locator('[data-door-go="model"]').click();
      await guest.locator('[data-door-panel] [data-door-option="colour:16"]').click();
      await guest.locator('[data-door-go="review"]').click();
      await guest.locator('[data-door-configurator][data-door-step="review"]').waitFor();
      if (phone) await guest.locator("[data-door-bar-price]").click();
      const guestPrice = guest.locator("[data-door-aside] [data-door-price]");
      check(
        `${tag} ред без цена: „цена при запитване“ на реда, „Крайна цена при запитване“ вместо сбор`,
        (await guestPrice.getAttribute("data-door-price")) === "ask" && (await guestPrice.locator("[data-door-total]").count()) === 0 && (await guestPrice.locator("[data-door-ask-total]").innerText()) === "Крайна цена при запитване" && (await guestPrice.locator('[data-door-line="leaf:colour:16"]').innerText()).includes("цена при запитване"),
        await guestPrice.innerText(),
      );
      await guestPrice.screenshot({ path: path.join(shots, `${tag}-11-bez-tsena.png`) });
      await other.close();

      /* ── 6. клавиатура и намалено движение ── */
      await page.locator('[data-door-go="lock"]').click();
      await stepIs("lock");
      await page.locator('[data-door-option="lockFunction:cylinder"] input').focus();
      await page.keyboard.press("ArrowLeft");
      check(`${tag} клавиатура: стрелките сменят избора`, await page.locator('[data-door-option="lockFunction:key"] input').isChecked());
      const outline = await page.locator('[data-door-option="lockFunction:key"]').evaluate((el) => getComputedStyle(el).outlineStyle);
      check(`${tag} клавиатура: избраната с клавиатура карта има видим фокус`, outline === "solid", outline);
      await page.keyboard.press("ArrowRight");
      check(`${tag} клавиатура: връщане на избора`, await page.locator('[data-door-option="lockFunction:cylinder"] input').isChecked());
      await page.emulateMedia({ reducedMotion: "reduce" });
      const motion = await page.locator('[data-door-option="lockFunction:key"]').evaluate((el) => getComputedStyle(el).transitionDuration);
      check(`${tag} намалено движение: преходите са изключени`, motion.split(",").every((d) => parseFloat(d) === 0), motion);
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.locator('[data-door-go="review"]').click();
      await stepIs("review");

      /* ── 7. „Моят проект“ по стая ── */
      await page.locator("[data-door-room]").selectOption("spalnya");
      await page.locator("[data-door-project]").click();
      await page.getByText("Добавено в „Моят проект“").waitFor();
      const saved = (await page.evaluate(() => JSON.parse(window.localStorage.getItem("m2-moyata-staya") ?? "{}"))) as { products?: { variantId: string; room?: string; name: string; config?: string }[] };
      check(`${tag} моят проект: вратата е запазена в стаята с конфигурацията си`, saved.products?.length === 1 && saved.products[0].room === "spalnya" && saved.products[0].variantId.startsWith("door-") && saved.products[0].name === "Врата по конфигурация: Sofia B.1, 15 светлосиво, 80 см" && !!saved.products[0].config);

      /* ── 8. запитването ── */
      const form = page.locator("[data-door-finish] form");
      await form.scrollIntoViewIfNeeded();
      check(`${tag} запитване: формата показва вратата и не пита за квадратура`, (await form.locator("ul.field").innerText()).includes("Врата по конфигурация: Sofia B.1") && (await form.locator('input[name="area"]').count()) === 0);
      await form.locator('input[name="name"]').fill("Тест Врата");
      await form.locator('input[name="phone"]').fill(`0885 000 02${index}`);
      await form.locator('input[name="consent"]').check();
      const before = records().length;
      await form.locator('button[type="submit"]').click();
      const numberEl = page.locator("[data-door-finish] [data-inquiry-number]");
      await numberEl.waitFor();
      const number = (await numberEl.innerText()).trim();
      const record = records().at(-1)!;
      const door = record.items[0]?.doorConfig;
      check(`${tag} запитване: един запис с източник door_config и номер на екрана (${number})`, records().length === before + 1 && record.source === "door_config" && numberPattern.test(number) && record.number === number);
      check(
        `${tag} запитване: записът носи конфигурацията, прочетена от сървъра`,
        !!door && door.quantity === 1 && door.priceShown === "total" && door.demoData === true && door.lines.some((l) => l.label === "Модел" && l.value === "Sofia B.1") && door.lines.some((l) => l.label === "Стена" && l.value.startsWith("130 мм")) && record.items[0].name === "Врата по конфигурация: Sofia B.1, 15 светлосиво, 80 см",
        JSON.stringify(door?.lines.slice(0, 3)),
      );
      check(`${tag} запитване: в записа няма цени и няма измислени кодове`, !/cents|"price"|€/.test(JSON.stringify(record)) && !door?.codes && door!.lines.every((l) => !l.code));
      await page.locator("[data-door-finish]").screenshot({ path: path.join(shots, `${tag}-12-nomer.png`) });

      /* ── 9. панелът ── */
      const adminCtx = await browser.newContext({ viewport: options.viewport, isMobile: phone, hasTouch: phone });
      await adminCtx.addCookies([{ name: "m2_admin_dev", value: "u-owner", url: base }]);
      const admin = await adminCtx.newPage();
      await open(`/admin/agent/zapitvania/${record.id}`, admin);
      const adminDoor = await admin.locator("[data-door-config]").innerText();
      check(`${tag} панел: запитването показва конфигурацията по редове, без да се пита клиентът пак`, adminDoor.includes("Sofia B.1") && adminDoor.includes("Без фалц") && adminDoor.includes("130 мм, каса с обхват 120–140 мм") && adminDoor.includes("Със секретен патрон") && adminDoor.includes("Клиентът е видял ориентировъчна обща цена") && adminDoor.includes("демо данни"), adminDoor.slice(0, 300));
      check(`${tag} панел: източникът е „Конфигуратор на врати“; има връзка към същата конфигурация`, (await admin.locator("main").innerText()).includes("Конфигуратор на врати") && ((await admin.locator("[data-door-config] a").getAttribute("href")) ?? "").startsWith("/konfigurator-vrati?"));
      check(`${tag} панел: страницата не е по-широка от екрана`, await noOverflow(admin));
      await admin.locator("[data-door-config]").screenshot({ path: path.join(shots, `${tag}-13-panel.png`) });
      await adminCtx.close();

      /* ── 10. „Моят проект“ показва вратата и я праща с конфигурацията ── */
      await open("/moyata-staya");
      const item = page.locator('[data-project-room="spalnya"] [data-project-item]');
      check(`${tag} моят проект: вратата е в „Спалня“ и води обратно към конфигурацията`, (await item.count()) === 1 && (await item.innerText()).includes("Врата по конфигурация: Sofia B.1") && ((await item.locator("a").first().getAttribute("href")) ?? "").startsWith("/konfigurator-vrati?"));
      check(`${tag} моят проект: страницата не е по-широка от екрана`, await noOverflow());

      /* ── 12. двукрила плъзгаща врата (D3): стъпките се сменят, второто крило е отделен ред ── */
      await open("/konfigurator-vrati?kol=sofia");
      await pick("model:sofia-b1");
      await pick("colour:15");
      await page.locator("[data-door-advanced-toggle]").click();
      const adv = (id: string) => page.locator(`[data-door-advanced] [data-door-option="${id}"]`);
      for (const id of ["leafCount:double", "construction:slide-cassette"]) {
        await adv(id).scrollIntoViewIfNeeded();
        await adv(id).click();
      }
      const chips = (await page.locator(".dc-step-chip").allInnerTexts()).join(" ");
      check(`${tag} двукрила плъзгаща: стъпките са с „Второ крило“ и „Система“, без „Фалц“ и „Каса“`, chips.includes("Второ крило") === !phone && !chips.includes("Фалц") && !chips.includes("Каса") && (await page.locator(".dc-step-chip").count()) === 8, chips);
      await next();
      await stepIs("size");
      await pick("width:80");
      await next();
      await stepIs("second");
      check(`${tag} второ крило: „Напред“ чака модел и ширина`, await page.locator(phone ? "[data-door-bar-next]" : "[data-door-next]").isDisabled());
      check(`${tag} второ крило: само модели от същата колекция`, (await page.locator('[data-door-panel] [data-door-option^="passiveModel:"]').count()) === 3 && (await option("passiveModel:sofia-b1").innerText()).includes("Същият модел"));
      await pick("passiveModel:sofia-a0");
      await pick("passiveWidth:60");
      check(`${tag} второ крило: не е по-широка от екрана`, await noOverflow());
      await shot("11-vtoro-krilo");
      await next();
      await stepIs("side");
      check(`${tag} плъзгаща: посоката пита накъде се плъзга, без чертежа с пантите`, (await page.locator("[data-door-panel] h2").innerText()) === "Накъде се плъзга" && (await page.locator("[data-door-panel] svg.dc-diagram").count()) === 0);
      await pick("side:right");
      await next();
      await stepIs("sliding");
      const single = option("slidingSystem:cassette-single");
      check(`${tag} плъзгаща: за две крила касетата е двойна; единичната е изключена с причина`, (await page.locator('[data-door-option="slidingSystem:cassette-double"] input').isChecked()) && (await single.locator("input").isDisabled()) && (await single.innerText()).includes("За двукрила врата касетата е двойна"));
      check(`${tag} плъзгаща: чертежът отгоре показва крилата в стената`, (await page.locator("[data-door-sliding]").getAttribute("data-door-sliding")) === "cassette" && (await page.locator("[data-door-sliding] svg .dc-svg-leafcut").count()) === 2);
      check(`${tag} плъзгаща: не е по-широка от екрана`, await noOverflow());
      await shot("12-plazgashta-sistema");
      await next();
      await stepIs("lock");
      await pick("lockFunction:none");
      await next();
      await stepIs("handle");
      await pick("handleModel:scala");
      await pick("handleColour:nickel-brushed");
      await next();
      await stepIs("review");
      await showPrice();
      const dCents = await lineCents();
      const dTotal = Number(await priceBox.locator("[data-door-total]").getAttribute("data-door-total"));
      const dPrice = await priceBox.innerText();
      check(`${tag} двукрила плъзгаща: второто крило и системата са отделни редове; сборът е точен`, dPrice.includes("Второ крило Sofia A.0") && dPrice.includes("касета за две крила") && !dPrice.includes("Каса ") && dCents.reduce((a, b) => a + b, 0) === dTotal, `${dCents.join("+")} ≠ ${dTotal}`);
      await hidePrice();
      const dChoices = await page.locator("[data-door-panel] [data-door-choices] > div").evaluateAll((els) => els.map((el) => `${el.querySelector("dt")?.textContent}: ${el.querySelector("dd > span")?.textContent}`));
      check(`${tag} двукрила плъзгаща: прегледът изброява второто крило и системата`, dChoices.includes("Второ крило: Sofia A.0") && dChoices.includes("Ширина на второто крило: 60 см") && dChoices.some((c) => c.startsWith("Плъзгаща система: В стената")) && dChoices.includes("Посока: Дясна"), dChoices.join(" | "));
      check(`${tag} двукрила плъзгаща: изгледът рисува две крила на релса`, (await page.locator("[data-door-aside] .dc-preview-svg .dc-svg-rail").count()) === 1 && (await page.locator("[data-door-aside] .dc-preview-svg").getAttribute("viewBox")) === "0 0 260 262");
      await shot("13-dvukrila-pregled");
      const dUrl = page.url();
      check(`${tag} двукрила плъзгаща: връзката носи второто крило`, /pm=sofia-a0/.test(dUrl) && /pw=60/.test(dUrl) && /lc=double/.test(dUrl), dUrl);
      await open(`/konfigurator-vrati/pechat${new URL(dUrl).search}`);
      check(`${tag} двукрила плъзгаща: печатът показва същите редове`, (await page.locator("main").innerText()).includes("Второ крило") && (await page.locator("main").innerText()).includes("касета за две крила") && (await noOverflow()));

      /* ── 11. пипната връзка ── */
      await open("/konfigurator-vrati?m=sofia-b1&c=99&w=80&x=%3Cscript%3E");
      check(`${tag} пипната връзка: страницата работи и казва, че част от избора е пропусната`, (await page.locator("[data-door-dropped]").innerText()).includes("пропусната") && (await page.locator("[data-door-configurator]").getAttribute("data-door-complete")) === null);
      check(`${tag} няма грешки в браузъра`, errors.length === 0, errors.join(" | "));
      await context.close();
    }
  } finally {
    await browser.close();
  }
  const failed = results.filter(([, ok]) => !ok);
  console.log(`\n${results.length - failed.length}/${results.length} проверки минаха.`);
  if (failed.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
