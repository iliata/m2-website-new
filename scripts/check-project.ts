/**
 * Проверка на „Моят проект“ в браузър (docs/plans/customer-trust-plan.md, етап Б1), на 390 и на 1440 px:
 * човек добавя 3 продукта от различни страници в 2 стаи, презарежда, праща ги като едно запитване и получава номер;
 * в панела запитването показва трите кода по стаи; връзката за споделяне възстановява списъка в чист браузър;
 * изгледът за шоурума показва кодовете по стаи и контактите на шоурума. Гледа и клавиатурата, съобщенията за
 * екранен четец и че нищо не става по-широко от екрана. Скрийншотите са в `screenshots/project/`.
 *
 * Сайтът трябва да върви при разработка, със същия файл за запитванията:
 *   INQUIRY_LOCAL_STORE=<файл> NEXT_DIST_DIR=.next-agent npx next dev -p 3210
 *   INQUIRY_LOCAL_STORE=<файл> BASE_URL=http://localhost:3210 npx tsx --conditions=react-server scripts/check-project.ts
 *
 * Данните са измислени (име „Тест…“, телефон 0885 000 00x); продуктите се четат от каталога. Нищо не излиза навън.
 */
import "./env-d";
import fs from "node:fs";
import path from "node:path";
import type { Page } from "playwright";
import { sourceCatalog as catalog } from "../lib/catalog";
import { discoveryHref } from "../lib/catalog/discovery";
import { CategoryTree, seriesHref } from "../lib/catalog/routes";
import type { Inquiry } from "../lib/inquiries/types";

const base = process.env.BASE_URL ?? "http://localhost:3210";
const storeFile = process.env.INQUIRY_LOCAL_STORE;
const shots = path.join("screenshots", "project");
const run = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const numberPattern = /^Z-\d{4}-\d{6,}$/;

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

  const tree = new CategoryTree(await catalog.categories());
  const floors = await catalog.listSeries({ sectionId: "floors" });
  const floorSeries = floors.find((s) => s.variants[0]?.price?.unit === "м²") ?? floors[0];
  const floor = floorSeries.variants[0];
  const floorPath = seriesHref(floorSeries, tree, floor);
  const finderPath = discoveryHref({ room: "kuhnya", kind: "floors" });

  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    for (const [index, width] of [390, 1440].entries()) {
      const tag = `${width}`;
      const phone = width === 390;
      const options = { viewport: { width, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone, extraHTTPHeaders: { "x-forwarded-for": `${run}.${30 + index}` } };
      const context = await browser.newContext(options);
      await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));

      const noOverflow = async (p: Page = page) => ((await p.evaluate("document.documentElement.scrollWidth")) as number) <= width;
      const open = async (url: string, p: Page = page) => {
        await p.goto(`${base}${url}`, { waitUntil: "networkidle" });
        await p.waitForTimeout(300);
      };
      const picker = page.locator("dialog[data-project-picker]");
      /** последното съобщение за екранен четец на страницата */
      const said = async () => (await page.locator("[data-project-said]").allInnerTexts()).map((s) => s.trim()).filter(Boolean).join(" | ");
      const stored = () => page.evaluate(() => (JSON.parse(window.localStorage.getItem("m2-moyata-staya") ?? "{}").products ?? []) as { variantId: string; room?: string; code?: string }[]);

      /* ── 1. от страницата на продукт: бутонът, прозорчето, стая „Хол“ ── */
      await open(floorPath);
      const addOnProduct = page.locator(`button.btn[data-project-add="${floor.id}"]`);
      await addOnProduct.scrollIntoViewIfNeeded();
      check(`${tag} продукт: бутонът „Добавете в проекта“ е на страницата`, (await addOnProduct.innerText()).includes("Добавете в проекта"));
      await addOnProduct.click();
      await picker.waitFor();
      check(`${tag} продукт: отваря се прозорче с въпроса и стаите на сайта`, (await picker.innerText()).includes("В коя стая е този продукт?") && (await picker.locator(".pj-room").count()) === 8);
      check(`${tag} продукт: прозорчето има име за екранен четец и не е по-широко от екрана`, !!(await picker.getAttribute("aria-labelledby")) && (await picker.evaluate((el) => el.getBoundingClientRect().right)) <= width && (await noOverflow()));
      await picker.screenshot({ path: path.join(shots, `${tag}-1-izbor-na-staya.png`) });
      await picker.locator('[data-room="hol"]').click();
      await picker.waitFor({ state: "detached" });
      check(`${tag} продукт: след избора бутонът показва стаята, а съобщението се чете от екранен четец`, (await addOnProduct.innerText()).includes("В проекта: Хол") && (await said()).includes("е добавен в „Моят проект“, Хол"), await said());
      check(`${tag} продукт: броят в горната лента е 1`, (await page.locator('a[href="/moyata-staya"] .count-dot').first().innerText()) === "1");

      /* ── 2. от помощника (резултатите): само с клавиатура, стая „Кухня“ ── */
      await open(finderPath);
      // първата карта, чийто продукт още не е в проекта
      const finderId = (await page.locator(".dv-card [data-project-add]:not([data-saved])").first().getAttribute("data-project-add"))!;
      const finderAdd = page.locator(`.dv-card [data-project-add="${finderId}"]`);
      check(`${tag} помощник: всяка карта с резултат има „Добавете в проекта“`, (await page.locator(".dv-card").count()) > 0 && (await page.locator(".dv-card").count()) === (await page.locator(".dv-card [data-project-add]").count()) && (await finderAdd.innerText()) === "Добавете в проекта");
      await finderAdd.focus();
      await page.keyboard.press("Enter");
      await picker.waitFor();
      await page.keyboard.press("Escape");
      await picker.waitFor({ state: "detached" });
      check(`${tag} клавиатура: Esc затваря прозорчето, нищо не се добавя и фокусът се връща на бутона`, (await stored()).length === 1 && (await finderAdd.evaluate((el) => el === document.activeElement)));
      await page.keyboard.press("Enter");
      await picker.waitFor();
      await picker.locator('[data-room="kuhnya"]').focus();
      await page.keyboard.press("Enter");
      await picker.waitFor({ state: "detached" });
      check(`${tag} клавиатура: Enter върху стаята добавя продукта в „Кухня“`, (await stored()).some((p) => p.variantId === finderId && p.room === "kuhnya") && (await finderAdd.innerText()) === "В проекта: Кухня" && (await said()).includes("Кухня"));
      check(`${tag} помощник: страницата не е по-широка от екрана`, await noOverflow());

      /* ── 3. от карта с продукт (сърцето върху снимката, страницата „За дома“): трети продукт, пак в „Хол“ ── */
      await open("/obekti/dom");
      const ids = (await stored()).map((p) => p.variantId);
      const hearts = page.locator("button.heart[data-project-add]");
      const total = await hearts.count();
      let heart = hearts.first();
      for (let i = 0; i < total; i++) {
        const id = await hearts.nth(i).getAttribute("data-project-add");
        if (id && !ids.includes(id)) {
          heart = hearts.nth(i);
          break;
        }
      }
      const cardId = (await heart.getAttribute("data-project-add"))!;
      await heart.scrollIntoViewIfNeeded();
      check(`${tag} карта: сърцето има име с продукта за екранен четец`, ((await heart.getAttribute("aria-label")) ?? "").startsWith("Добавете в проекта: "));
      await heart.click();
      await picker.waitFor();
      await picker.locator('[data-room="hol"]').click();
      await picker.waitFor({ state: "detached" });
      check(`${tag} карта: третият продукт е в „Хол“; в браузъра са 3 продукта в 2 стаи, всеки с код`, (await stored()).length === 3 && new Set((await stored()).map((p) => p.room)).size === 2 && (await stored()).every((p) => !!p.code));

      // местене и махане от същото прозорче
      await heart.click();
      await picker.waitFor();
      check(`${tag} прозорчето: избраната стая е отбелязана; има „Махнете от проекта“`, (await picker.locator('[data-room="hol"]').getAttribute("aria-pressed")) === "true" && (await picker.locator("[data-project-remove]").count()) === 1);
      await picker.locator('[data-room="spalnya"]').click();
      await picker.waitFor({ state: "detached" });
      check(`${tag} прозорчето: продуктът се мести в „Спалня“ и това се съобщава`, (await stored()).find((p) => p.variantId === cardId)?.room === "spalnya" && (await said()).includes("е преместен в Спалня"));
      await heart.click();
      await picker.locator("[data-project-remove]").click();
      await picker.waitFor({ state: "detached" });
      check(`${tag} прозорчето: „Махнете от проекта“ го маха и това се съобщава`, (await stored()).length === 2 && (await said()).includes("е махнат от проекта"));
      await heart.click();
      await picker.locator('[data-room="hol"]').click();
      await picker.waitFor({ state: "detached" });

      /* ── 4. „Моят проект“: по стаи, с кодове; презареждане ── */
      const codes = (await stored()).map((p) => p.code!).sort();
      const expectRooms = async (label: string, p: Page = page) => {
        const groups = await p.locator("[data-project-room]").evaluateAll((els) => els.map((el) => [el.getAttribute("data-project-room"), [...el.querySelectorAll("[data-project-code]")].map((c) => c.textContent?.trim())]));
        const byRoom = Object.fromEntries(groups) as Record<string, string[]>;
        const all = groups.flatMap(([, list]) => list as string[]).sort();
        check(label, groups.length === 2 && byRoom.hol?.length === 2 && byRoom.kuhnya?.length === 1 && JSON.stringify(all) === JSON.stringify(codes), JSON.stringify(groups));
      };
      await open("/moyata-staya");
      await expectRooms(`${tag} моят проект: 3 продукта в 2 стаи („Хол“ 2, „Кухня“ 1), всеки с код`);
      check(`${tag} моят проект: всеки продукт има име, снимка и връзка към страницата си`, (await page.locator("[data-project-item]").evaluateAll((els) => els.every((el) => !!el.querySelector(".pj-item-text a[href^='/']")?.textContent?.trim() && !!el.querySelector(".pj-item-photo img")))));
      check(`${tag} моят проект: няма цени, количества и калкулатор`, !/€|лв\.|цена|количество|калкулатор/i.test(await page.locator("[data-project]").innerText()) && (await page.locator("[data-project] input[type=number]").count()) === 0);
      check(`${tag} моят проект: страницата не е по-широка от екрана`, await noOverflow());
      await page.reload({ waitUntil: "networkidle" });
      await expectRooms(`${tag} моят проект: след презареждане списъкът е същият`);
      await page.locator("[data-project]").screenshot({ path: path.join(shots, `${tag}-2-moyat-proekt.png`) });

      // местене със списъка „Стая“ и връщане
      const firstInKitchen = page.locator('[data-project-room="kuhnya"] [data-project-item]').first();
      const movedId = (await firstInKitchen.getAttribute("data-project-item"))!;
      check(`${tag} моят проект: списъкът „Стая“ има надпис с името на продукта`, ((await firstInKitchen.locator("label").innerText()) ?? "").startsWith("Стая"));
      await firstInKitchen.locator("[data-project-move]").selectOption("banya");
      await page.locator(`[data-project-room="banya"] [data-project-item="${movedId}"]`).waitFor();
      check(`${tag} моят проект: преместването в „Баня“ се вижда и се съобщава`, (await said()).includes("е преместен в Баня"));
      await page.locator(`[data-project-item="${movedId}"] [data-project-move]`).selectOption("kuhnya");
      await page.locator(`[data-project-room="kuhnya"] [data-project-item="${movedId}"]`).waitFor();

      /* ── 5. връзка за споделяне: в чист браузър възстановява списъка, само за четене ── */
      await page.locator("[data-project-share] button").click();
      await page.getByText("Връзката е копирана.").waitFor();
      const shareUrl = await page.evaluate(() => navigator.clipboard.readText());
      const shareQuery = new URL(shareUrl).search;
      check(`${tag} споделяне: връзката носи само стаите и id на вариантите`, /^\?spisak=[A-Za-z0-9._~-]+$/.test(shareQuery) && new URL(shareUrl).pathname === "/moyata-staya" && !/Тест|0885|primer|%/.test(shareUrl), shareUrl);
      const other = await browser.newContext(options);
      const guest = await other.newPage();
      await open(new URL(shareUrl).pathname + shareQuery, guest);
      await expectRooms(`${tag} споделяне: в друг браузър се вижда същият списък по стаи`, guest);
      check(
        `${tag} споделяне: само за четене (без местене, махане и форма) и нищо не се записва в този браузър`,
        (await guest.locator("[data-project-shared]").count()) === 1 && (await guest.locator("[data-project-move], [data-project-remove], main form, main select").count()) === 0 && (await guest.evaluate(() => window.localStorage.getItem("m2-moyata-staya"))) === null,
      );
      check(`${tag} споделяне: няма цени; страницата не е по-широка от екрана`, !/€|лв\.|цена/i.test(await guest.locator("[data-project-shared]").innerText()) && (await noOverflow(guest)));
      await guest.locator("main").screenshot({ path: path.join(shots, `${tag}-3-spodelen.png`) });

      /* ── 6. изглед за шоурума и печат ── */
      await guest.locator("[data-project-print]").click();
      await guest.waitForURL(/\/moyata-staya\/pechat\?spisak=/);
      await guest.waitForLoadState("networkidle");
      // изгледът чете продуктите в браузъра (готова страница, № 146): редовете идват след зареждането
      await guest.locator("[data-project-printview] [data-project-item]").first().waitFor();
      await expectRooms(`${tag} печат: кодовете са по стаи`, guest);
      const printText = await guest.locator("[data-project-printview]").innerText();
      check(`${tag} печат: заглавията на стаите и контактите на шоурума от панела`, printText.includes("Хол") && printText.includes("Кухня") && printText.includes("София") && printText.includes("Телефон:") && printText.includes("Работно време"), printText.slice(0, 200));
      check(`${tag} печат: без горната лента, менюто и долната част на сайта; без цени`, (await guest.locator("header.hx, footer, nav.hx-nav").count()) === 0 && !/€|лв\.|цена/i.test(printText));
      check(`${tag} печат: страницата не е по-широка от екрана`, await noOverflow(guest));
      await guest.screenshot({ path: path.join(shots, `${tag}-4-pechat.png`), fullPage: true });
      await guest.emulateMedia({ media: "print" });
      check(`${tag} печат: на хартия няма бутони и лента „Към шоурума“`, (await guest.locator("[data-print-hide]").isHidden()) && (await guest.locator(".m-bar").isHidden()));
      const pdf = await guest.pdf({ format: "A4" });
      fs.writeFileSync(path.join(shots, `${tag}-4-pechat.pdf`), pdf);
      check(`${tag} печат: излиза PDF на A4`, pdf.length > 5_000);
      await guest.emulateMedia({ media: "screen" });
      await other.close();

      /* ── 7. едно запитване за всичко ── */
      const form = page.locator("form[data-bar-hide]:not([data-sample-form])").filter({ has: page.locator('input[name="consent"]') });
      await form.scrollIntoViewIfNeeded();
      check(`${tag} запитване: формата изрежда трите продукта със стаите им`, (await form.locator("ul.field li").count()) === 3 && (await form.locator("ul.field").innerText()).includes("Хол:") && (await form.locator("ul.field").innerText()).includes("Кухня:"));
      await form.locator('input[name="name"]').fill("Тест Проект");
      await form.locator('input[name="phone"]').fill(`0885 000 01${index}`);
      await form.locator('input[name="consent"]').check();
      const before = records().length;
      await form.locator('button[type="submit"]').click();
      const numberEl = page.locator("#zapitvane [data-inquiry-number]");
      await numberEl.waitFor();
      const number = (await numberEl.innerText()).trim();
      const saved = records().at(-1)!;
      check(`${tag} запитване: един запис с източник project и номер на екрана (${number})`, records().length === before + 1 && saved.source === "project" && numberPattern.test(number) && saved.number === number && (await page.locator("#zapitvane").innerText()).includes("до един работен ден"));
      const savedByRoom = saved.items.map((i) => `${i.room}:${i.productCode}`).sort();
      check(`${tag} запитване: трите продукта са намерени в каталога, всеки със стаята си (2 в „Хол“, 1 в „Кухня“)`, saved.items.length === 3 && saved.items.every((i) => i.verified && !!i.productCode) && saved.items.filter((i) => i.room === "hol").length === 2 && saved.items.filter((i) => i.room === "kuhnya").length === 1 && JSON.stringify(saved.items.map((i) => i.productCode).sort()) === JSON.stringify(codes), savedByRoom.join(", "));
      check(`${tag} запитване: в записа няма цени и количества`, !/price|quantity|€/i.test(JSON.stringify(saved)));
      await page.locator("#zapitvane").screenshot({ path: path.join(shots, `${tag}-5-nomer.png`) });

      /* ── 8. панелът: запитването показва трите кода по стаи ── */
      const adminCtx = await browser.newContext({ viewport: options.viewport, isMobile: phone, hasTouch: phone });
      await adminCtx.addCookies([{ name: "m2_admin_dev", value: "u-owner", url: base }]);
      const admin = await adminCtx.newPage();
      await open(`/admin/agent/zapitvania?q=${number}`, admin);
      check(`${tag} панел: търсенето по номера намира запитването, с източник „Моят проект“`, (await admin.locator("table.ad-list tbody tr").count()) === 1 && (await admin.locator("table.ad-list tbody tr").innerText()).includes("Моят проект"));
      await open(`/admin/agent/zapitvania/${saved.id}`, admin);
      const adminRooms = await admin.locator("[data-inquiry-room]").evaluateAll((els) => els.map((el) => [el.getAttribute("data-inquiry-room"), el.querySelector("h3")?.textContent?.trim(), [...el.querySelectorAll(".ad-item .ad-code")].map((c) => c.textContent?.trim())]));
      const adminBy = Object.fromEntries(adminRooms.map(([id, , list]) => [id, list])) as Record<string, string[]>;
      check(
        `${tag} панел: трите кода са по стаи („Хол“ 2, „Кухня“ 1)`,
        adminRooms.length === 2 && adminRooms[0][1] === "Хол" && adminRooms[1][1] === "Кухня" && adminBy.hol.length === 2 && adminBy.kuhnya.length === 1 && JSON.stringify([...adminBy.hol, ...adminBy.kuhnya].sort()) === JSON.stringify(codes),
        JSON.stringify(adminRooms),
      );
      const copy = await admin.locator("[data-customer-copy] [data-copy-text]").innerText();
      check(`${tag} панел: копието до клиента е по стаи и без цени`, copy.includes("Хол:") && copy.includes("Кухня:") && codes.every((c) => copy.includes(c)) && !/€|лв\.|цена/i.test(copy));
      check(`${tag} панел: страницата не е по-широка от екрана`, await noOverflow(admin));
      await admin.locator("#sh-products").locator("xpath=..").screenshot({ path: path.join(shots, `${tag}-6-panel.png`) });
      await adminCtx.close();

      /* ── 9. празен проект и повреден запис в браузъра ── */
      await page.evaluate(() => window.localStorage.setItem("m2-moyata-staya", "{повредено"));
      await open("/moyata-staya");
      check(`${tag} повреден запис в браузъра: страницата работи и показва празен проект`, (await page.locator(".mr-empty").innerText()).includes("Още нищо не сте добавили"));
      await open("/moyata-staya?spisak=hol.няма-такъв~<script>");
      check(`${tag} пипната връзка: страницата работи и казва, че няма продукти`, (await page.locator("[data-project-shared]").innerText()).includes("няма продукти"));
      check(`${tag} няма грешки в браузъра`, errors.length === 0, errors.join(" | "));
      await context.close();
    }
  } finally {
    await browser.close();
  }

  const failed = results.filter(([, ok]) => !ok);
  console.log(`\n${results.length - failed.length} от ${results.length} проверки минаха.`);
  if (failed.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
