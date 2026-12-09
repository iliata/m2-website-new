/**
 * Проверка на формите за запитване в браузър (.scratch/agent-integration/spec.md, M1): всеки вход прави точно един
 * запис с верния източник и свой номер (Z-ГГГГ-000123), на 1440 и на 390 px. Тук е и „Обадете ми се“ (на „Контакти“ и
 * на страницата на продукт). Гледа и състоянията (празно, грешка по поле, изпращане, прието),
 * работата само с клавиатура и че страницата не става по-широка от екрана. Скрийншотите са в
 * `screenshots/inquiries/`.
 *
 * Сайтът трябва да върви при разработка, със същия файл за запитванията:
 *   INQUIRY_LOCAL_STORE=<файл> NEXT_DIST_DIR=.next-agent npx next dev -p 3210
 *   INQUIRY_LOCAL_STORE=<файл> BASE_URL=http://localhost:3210 npx tsx --conditions=react-server scripts/check-inquiries.ts
 *
 * Данните са измислени (име „Тест…“, телефон 0885 000 00x, имейл …@primer.test); продуктите се четат от каталога.
 * Нищо не излиза навън: без ключовете формата е „Демо“.
 *
 * Имейлите (DECISIONS.md № 36–38): сървърът и проверката четат същите MAIL_OUTBOX_DIR, MAIL_LOG_FILE и MAIL_ALLOWLIST
 * (launch.json → m2-dev-inquiries). За всяко запитване от това пускане: писмо до екипа и копие до клиента (ако е
 * оставил имейл), всяко веднъж, в местната пощенска кутия, само до адреса за проби и без цени.
 */
import "./env-d";
import fs from "node:fs";
import path from "node:path";
import { sourceCatalog as catalog } from "../lib/catalog";
import { CategoryTree, seriesHref } from "../lib/catalog/routes";
import type { Inquiry } from "../lib/inquiries/types";
import { findPriceMention } from "../lib/mail/guard";
import type { OutboxEntry } from "../lib/mail/outbox";
import type { MailRecord } from "../lib/mail/types";

const base = process.env.BASE_URL ?? "http://localhost:3210";
const storeFile = process.env.INQUIRY_LOCAL_STORE;
const outboxDir = process.env.MAIL_OUTBOX_DIR;
const mailLogFile = process.env.MAIL_LOG_FILE;
const allow = (process.env.MAIL_ALLOWLIST ?? "").split(/[,;\s]+/).filter(Boolean)[0]?.toLowerCase();
const shots = path.join("screenshots", "inquiries");
/** измислен „адрес“ за това пускане, за да не се натрупва ограничението от предишното */
const run = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
/** най-малкият истински JPEG: само за да има картинка в „Моята стая“ */
const JPEG =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

const results: [string, boolean][] = [];
/** номерата, показани на екрана след изпращане: всеки трябва да е различен */
const shown: string[] = [];
const numberPattern = /^Z-\d{4}-\d{6,}$/;
const check = (label: string, ok: boolean) => {
  results.push([label, ok]);
  console.log(`${ok ? "✓" : "✗"} ${label}`);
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
  if (!outboxDir || !mailLogFile || !allow) throw new Error("Задайте MAIL_OUTBOX_DIR, MAIL_LOG_FILE и MAIL_ALLOWLIST (същите като на сървъра).");
  const firstNew = records().length;
  fs.mkdirSync(shots, { recursive: true });

  const tree = new CategoryTree(await catalog.categories());
  const floors = await catalog.listSeries({ sectionId: "floors" });
  const walls = await catalog.listSeries({ sectionId: "walls" });
  const floorSeries = floors.find((s) => s.variants[0]?.price?.unit === "м²") ?? floors[0];
  const floor = floorSeries.variants[0];
  const wall = walls[0].variants[0];
  const productPath = seriesHref(floorSeries, tree, floor);

  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    for (const [index, width] of [1440, 390].entries()) {
      const tag = `${width}`;
      // отделен „адрес“ за всяка ширина, за да не пречи ограничението по адрес
      const context = await browser.newContext({
        viewport: { width, height: width === 390 ? 844 : 900 },
        isMobile: width === 390,
        hasTouch: width === 390,
        extraHTTPHeaders: { "x-forwarded-for": `${run}.${10 + index}` },
      });
      const page = await context.newPage();
      const form = page.locator("form[data-bar-hide]:not([data-callback-form]):not([data-sample-form])").filter({ has: page.locator('input[name="consent"]') });
      const alert = form.locator('[role="alert"]');
      const noOverflow = async () => ((await page.evaluate("document.documentElement.scrollWidth")) as number) <= width;
      const shot = (name: string) => form.screenshot({ path: path.join(shots, `${tag}-${name}.png`) });
      /** номерът на екрана е във вид Z-ГГГГ-000123 и е този на последния запис; до него стои срокът за отговор */
      const numberShown = async (label: string, scope = form) => {
        const text = ((await scope.locator("[data-inquiry-number]").first().textContent().catch(() => null)) ?? "").trim();
        const around = await scope.innerText().catch(() => "");
        shown.push(text);
        check(`${tag} ${label}: след изпращане се вижда номерът (${text || "няма"}) и срокът „до един работен ден“`, numberPattern.test(text) && text === records().at(-1)?.number && around.includes("Запишете си номера") && around.includes("до един работен ден"));
      };
      const open = async (url: string) => {
        await page.goto(`${base}${url}`, { waitUntil: "networkidle" });
        await form.scrollIntoViewIfNeeded();
        await page.waitForTimeout(400);
      };

      /* ── общата форма: всички състояния ── */
      await open("/zapitvane");
      check(`${tag} обща: страницата не е по-широка от екрана`, await noOverflow());
      check(`${tag} обща: има отметка за съгласие, не е отметната`, !(await form.locator('input[name="consent"]').isChecked()));
      await shot("general-1-empty");

      let before = records().length;
      await form.locator('button[type="submit"]').click();
      await alert.waitFor();
      check(`${tag} обща: празна форма → съобщение, без запис`, (await alert.innerText()).includes("телефон или имейл") && records().length === before);
      check(`${tag} обща: грешката за съгласието е под отметката и полето сочи към нея`, (await form.locator('input[name="consent"]').getAttribute("aria-invalid")) === "true" && (await form.getByText("Отметнете съгласието").count()) === 1);
      await shot("general-2-client-error");

      // грешка от сървъра по поле: телефон с букви
      await form.locator('input[name="phone"]').fill("обадете ми се");
      await form.locator('input[name="consent"]').check();
      await form.locator('button[type="submit"]').click();
      await form.getByText("Телефонът не изглежда верен").waitFor();
      check(`${tag} обща: невалиден телефон → грешка под полето от сървъра, без запис`, (await form.locator('input[name="phone"]').getAttribute("aria-invalid")) === "true" && records().length === before);
      await shot("general-3-field-error");
      check(`${tag} обща: с грешките страницата не е по-широка от екрана`, await noOverflow());

      // само с клавиатура: от името до бутона с Tab, отметката с интервал, изпращане с Enter
      await page.reload({ waitUntil: "networkidle" });
      await form.scrollIntoViewIfNeeded();
      await page.route("**/api/zapitvane", async (route) => {
        await new Promise((r) => setTimeout(r, 700));
        await route.continue();
      });
      await form.locator('input[name="name"]').focus();
      await page.keyboard.type("Тест Клавиатура");
      await page.keyboard.press("Tab");
      await page.keyboard.type("0885 000 001");
      await page.keyboard.press("Tab");
      await page.keyboard.type("klaviatura@primer.test");
      await page.keyboard.press("Tab");
      // общата форма пита и за квадратурата
      if ((await page.evaluate("document.activeElement?.getAttribute('name')")) === "area") {
        await page.keyboard.type("24,5");
        await page.keyboard.press("Tab");
      }
      await page.keyboard.type("Проба само с клавиатура.");
      await page.keyboard.press("Tab");
      const onConsent = (await page.evaluate("document.activeElement?.getAttribute('name')")) === "consent";
      await page.keyboard.press("Space");
      // връзката към политиката е след отметката; бутонът е последен
      for (let i = 0; i < 4 && (await page.evaluate("document.activeElement?.getAttribute('type')")) !== "submit"; i++) await page.keyboard.press("Tab");
      const onSubmit = (await page.evaluate("document.activeElement?.getAttribute('type')")) === "submit";
      before = records().length;
      await page.keyboard.press("Enter");
      await page.waitForTimeout(150);
      const button = form.locator('button[type="submit"]');
      check(`${tag} обща: докато се изпраща, бутонът е спрян и пише „Изпращане…“`, (await button.isDisabled()) && (await button.innerText()).includes("Изпращане"));
      await shot("general-4-sending");
      await alert.waitFor();
      await page.unroute("**/api/zapitvane");
      const general = records().at(-1);
      check(`${tag} обща: само с клавиатура (Tab стига до отметката и до бутона)`, onConsent && onSubmit);
      check(`${tag} обща: точно един запис, източник general, телефонът е нормализиран`, records().length === before + 1 && general?.source === "general" && general.customer.phone === "+359885000001" && general.consent.given === true && general.areaM2 === 24.5);
      check(`${tag} обща: прието („Демо“, защото няма ключове)`, (await alert.innerText()).includes("Демо"));
      await numberShown("обща");
      await shot("general-5-done");

      // втори път със същата форма: същият ключ, няма втори запис
      before = records().length;
      await form.locator('button[type="submit"]').click();
      await page.waitForTimeout(800);
      check(`${tag} обща: второ натискане на същата форма не прави втори запис и номерът е същият`, records().length === before && ((await form.locator("[data-inquiry-number]").first().textContent()) ?? "").trim() === general?.number);

      /* ── продукт ── */
      await open(productPath);
      check(`${tag} продукт: страницата не е по-широка от екрана`, await noOverflow());
      await form.locator('input[name="name"]').fill("Тест Продукт");
      await form.locator('input[name="email"]').fill("produkt@primer.test");
      await form.locator('input[name="consent"]').check();
      await shot("product-1-filled");
      before = records().length;
      await form.locator('button[type="submit"]').click();
      await alert.waitFor();
      const product = records().at(-1);
      check(
        `${tag} продукт: един запис, източник product, кодът е от каталога (${floor.code})`,
        records().length === before + 1 && product?.source === "product" && product.items.length === 1 && product.items[0].productCode === floor.code && product.items[0].verified && product.customer.preferredContact === "email",
      );
      await numberShown("продукт");
      await shot("product-2-done");

      /* ── „Обадете ми се“ на страницата на продукт: затворено, докато не го поискат ── */
      {
        const box = page.locator("[data-callback]");
        const cb = box.locator("form[data-callback-form]");
        check(`${tag} обаждане (продукт): формата е затворена в началото`, !(await cb.isVisible()));
        await box.locator("summary").click();
        await cb.waitFor();
        before = records().length;
        await cb.locator('button[type="submit"]').click();
        await cb.locator('[role="alert"]').waitFor();
        check(
          `${tag} обаждане (продукт): празна форма → грешки под името, телефона и съгласието, без запис`,
          (await cb.getByText("Напишете името си").count()) === 1 && (await cb.getByText("Оставете телефон, на който").count()) === 1 && (await cb.locator('input[name="consent"]').getAttribute("aria-invalid")) === "true" && records().length === before,
        );
        await cb.locator('input[name="name"]').fill("Тест Обаждане");
        await cb.locator('input[name="phone"]').fill("0885 000 005");
        await cb.locator('select[name="preferredTime"]').selectOption("afternoon");
        await cb.locator('input[name="consent"]').check();
        await box.screenshot({ path: path.join(shots, `${tag}-callback-product-1-filled.png`) });
        check(`${tag} обаждане (продукт): страницата не е по-широка от екрана`, await noOverflow());
        await cb.locator('button[type="submit"]').click();
        const done = box.locator("[data-callback-done]");
        await done.waitFor();
        const rec = records().at(-1);
        check(
          `${tag} обаждане (продукт): един запис, източник callback, продуктът е от каталога (${floor.code}), удобното време е записано`,
          records().length === before + 1 && rec?.source === "callback" && rec.items.length === 1 && rec.items[0].productCode === floor.code && rec.items[0].verified && rec.preferredTime === "afternoon" && rec.customer.phone === "+359885000005" && rec.customer.email === "",
        );
        await numberShown("обаждане (продукт)", done);
        await box.screenshot({ path: path.join(shots, `${tag}-callback-product-2-done.png`) });
      }

      /* ── „Обадете ми се“ на „Контакти“ ── */
      {
        await page.goto(`${base}/kontakti`, { waitUntil: "networkidle" });
        const box = page.locator("#obadete-mi-se");
        const cb = box.locator("form[data-callback-form]");
        await cb.scrollIntoViewIfNeeded();
        await page.waitForTimeout(900);
        check(`${tag} обаждане (контакти): страницата не е по-широка от екрана`, await noOverflow());
        await box.screenshot({ path: path.join(shots, `${tag}-callback-contacts-1-empty.png`) });
        // само с клавиатура: име, телефон, удобно време (остава „Без значение“), отметка, бутон
        await cb.locator('input[name="name"]').focus();
        await page.keyboard.type("Тест Контакти");
        await page.keyboard.press("Tab");
        await page.keyboard.type("0885 000 006");
        await page.keyboard.press("Tab");
        const onTime = (await page.evaluate("document.activeElement?.getAttribute('name')")) === "preferredTime";
        await page.keyboard.press("Tab");
        const onConsent = (await page.evaluate("document.activeElement?.getAttribute('name')")) === "consent";
        await page.keyboard.press("Space");
        for (let i = 0; i < 4 && (await page.evaluate("document.activeElement?.getAttribute('type')")) !== "submit"; i++) await page.keyboard.press("Tab");
        before = records().length;
        await page.keyboard.press("Enter");
        const done = box.locator("[data-callback-done]");
        await done.waitFor();
        const rec = records().at(-1);
        check(`${tag} обаждане (контакти): само с клавиатура (Tab минава през удобното време и отметката)`, onTime && onConsent);
        check(
          `${tag} обаждане (контакти): един запис, източник callback, без продукт и без удобно време`,
          records().length === before + 1 && rec?.source === "callback" && rec.items.length === 0 && rec.preferredTime === undefined && rec.sourcePage === "/kontakti" && rec.customer.name === "Тест Контакти",
        );
        await numberShown("обаждане (контакти)", done);
        await box.screenshot({ path: path.join(shots, `${tag}-callback-contacts-2-done.png`) });
      }

      /* ── „Моят проект“ (преди „Моята стая“): запазен продукт и картинка от визуализатора (в браузъра) ── */
      const roomId = `mcheck${tag}abc`;
      const myRoom = {
        products: [{ variantId: wall.id, name: wall.name, href: seriesHref(walls[0], tree, wall), price: "не се праща" }],
        pictures: [
          {
            id: roomId,
            src: JPEG,
            room: "Хол",
            roomId: "hol",
            floor: floor.name,
            floorHref: productPath,
            editable: false,
            savedAt: 1,
            materials: [
              { name: floor.name, code: floor.code, href: productPath, price: "не се праща", surface: "floor" },
              { name: wall.name, code: wall.code, href: seriesHref(walls[0], tree, wall), surface: "wall" },
            ],
          },
        ],
      };
      await page.goto(`${base}/moyata-staya`, { waitUntil: "domcontentloaded" });
      await page.evaluate((value) => window.localStorage.setItem("m2-moyata-staya", value), JSON.stringify(myRoom));

      await open("/moyata-staya");
      check(`${tag} моята стая: страницата не е по-широка от екрана`, await noOverflow());
      await form.locator('input[name="phone"]').fill("+44 20 7946 0958");
      await form.locator('input[name="consent"]').check();
      before = records().length;
      await form.locator('button[type="submit"]').click();
      await alert.waitFor();
      const all = records().at(-1);
      check(
        `${tag} моят проект: един запис, източник project, запазеният продукт е намерен по id, чуждият телефон е приет`,
        records().length === before + 1 && all?.source === "project" && all.visualizer === undefined && all.items.some((i) => i.productCode === wall.code && i.verified) && all.customer.phone === "+442079460958",
      );
      await numberShown("моята стая");
      await shot("my-room-done");

      /* ── стая от визуализатора: адресът, към който води бутонът „Запитване“ в него ── */
      await open(`/moyata-staya?staya=${roomId}&snimka=1`);
      await form.locator('input[name="phone"]').fill("0885 000 002");
      await form.locator('input[name="consent"]').check();
      await shot("room-1-filled");
      before = records().length;
      await form.locator('button[type="submit"]').click();
      await alert.waitFor();
      const room = records().at(-1);
      check(
        `${tag} стая: един запис, източник visualizer_room, с препратката към стаята и кодовете по повърхност`,
        records().length === before + 1 &&
          room?.source === "visualizer_room" &&
          room.visualizer?.savedRoomId === roomId &&
          room.visualizer.roomType.id === "hol" &&
          room.visualizer.productCodesBySurface.floor?.[0] === floor.code &&
          room.visualizer.productCodesBySurface.wall?.[0] === wall.code &&
          room.visualizer.picturesAttached === 1,
      );
      await numberShown("стая");
      await shot("room-2-done");
      await context.close();
    }

    /* ── истинският път: визуализаторът → под и стена в примерна стая → бутонът за запитване ── */
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { "x-forwarded-for": `${run}.20` } });
      const page = await context.newPage();
      const settle = async () => {
        await page.waitForFunction(`!document.querySelector(".vz-busy") && (document.querySelector(".vz-work")?.getAttribute("data-pending") ?? "0") === "0"`, null, { timeout: 180_000 });
        await page.waitForTimeout(700);
      };
      await page.goto(`${base}/vizualizator`, { waitUntil: "networkidle" });
      await page.locator('[data-room="hol"]').click();
      await page.waitForSelector(".vz-work", { timeout: 60_000 });
      await settle();
      for (const surface of ["Под", "Стени"]) {
        await page.locator(".vz-tabs").getByRole("button", { name: surface, exact: true }).click();
        const item = page.locator(".vz-list .vz-item").first();
        await item.scrollIntoViewIfNeeded();
        await item.click();
        await settle();
      }
      await page.getByRole("button", { name: "Изпратете запитване за всичко" }).click();
      await page.waitForURL(/\/moyata-staya\?staya=/, { timeout: 30_000 });
      await page.waitForLoadState("networkidle");
      const savedId = new URL(page.url()).searchParams.get("staya");
      const form = page.locator("form[data-bar-hide]:not([data-callback-form]):not([data-sample-form])").filter({ has: page.locator('input[name="consent"]') });
      await form.scrollIntoViewIfNeeded();
      await form.locator('input[name="phone"]').fill("0885 000 004");
      await form.locator('input[name="consent"]').check();
      const before = records().length;
      await form.locator('button[type="submit"]').click();
      await form.locator('[role="alert"]').waitFor();
      const real = records().at(-1);
      const codes = real?.visualizer?.productCodesBySurface ?? {};
      check(
        `визуализатор → запитване: един запис, стаята ${savedId}, примерна стая „hol“, код за пода и за стената (${codes.floor?.[0]}, ${codes.wall?.[0]})`,
        records().length === before + 1 && real?.source === "visualizer_room" && real.visualizer?.savedRoomId === savedId && real.visualizer.roomType.id === "hol" && !!codes.floor?.[0] && !!codes.wall?.[0] && real.items.every((i) => i.verified),
      );
      await form.screenshot({ path: path.join(shots, "1440-visualizer-real-done.png") });
      await context.close();
    }

    /* ── „Проверете мостра преди посещение“ (продукт и „Моят проект“) и страницата на шоурума, на 1440 и на 390 px ── */
    for (const [index, width] of [1440, 390].entries()) {
      const tag = `${width}`;
      const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, isMobile: width === 390, hasTouch: width === 390, extraHTTPHeaders: { "x-forwarded-for": `${run}.${30 + index}` } });
      const page = await context.newPage();
      const noOverflow = async () => ((await page.evaluate("document.documentElement.scrollWidth")) as number) <= width;
      // ден след три дни: винаги „от днес нататък“ и по софийско време
      const day = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
      // без ключовете за поща формата е „Демо“: номерът се показва в нея; с ключовете е „прието“ с текста „ще Ви потвърдим“
      const sampleDone = async (label: string, box: import("playwright").Locator) => {
        const numberEl = box.locator("[data-inquiry-number]").first();
        await numberEl.waitFor({ timeout: 30_000 });
        const text = await box.innerText();
        const number = ((await numberEl.textContent().catch(() => null)) ?? "").trim();
        const live = (await box.locator("[data-sample-done]").count()) > 0;
        shown.push(number);
        check(`${tag} мостра (${label}): след изпращане се вижда номерът (${number || "няма"})${live ? " и „ще Ви потвърдим“" : " (Демо)"}, без да казва, че мострата е там`, numberPattern.test(number) && number === records().at(-1)?.number && (!live || text.includes("ще Ви потвърдим")) && !/изложена е|е в шоурума|има я/i.test(text));
      };

      // продукт
      await page.goto(`${base}${productPath}`, { waitUntil: "networkidle" });
      const box = page.locator("[data-sample-check]");
      const sf = box.locator("form[data-sample-form]");
      await box.scrollIntoViewIfNeeded();
      check(`${tag} мостра (продукт): блокът е затворен в началото`, (await box.count()) === 1 && !(await sf.isVisible()));
      await box.locator("summary").click();
      await sf.waitFor();
      check(`${tag} мостра (продукт): пита за деня на посещението, не за квадратура`, (await sf.locator('input[name="visitDate"][type="date"]').count()) === 1 && (await sf.locator('input[name="area"]').count()) === 0);
      let before = records().length;
      await sf.locator('button[type="submit"]').click();
      await sf.locator('[role="alert"]').waitFor();
      check(`${tag} мостра (продукт): празна форма → съобщение, без запис`, (await sf.locator('[role="alert"]').innerText()).includes("телефон или имейл") && records().length === before);
      await sf.locator('input[name="name"]').fill("Тест Мостра");
      await sf.locator('input[name="email"]').fill("mostra@primer.test");
      await sf.locator('input[name="visitDate"]').fill(day);
      await sf.locator('input[name="consent"]').check();
      check(`${tag} мостра (продукт): страницата не е по-широка от екрана`, await noOverflow());
      await box.screenshot({ path: path.join(shots, `${tag}-sample-product-1-filled.png`) });
      await sf.locator('button[type="submit"]').click();
      await sampleDone("продукт", box);
      const fromProduct = records().at(-1);
      check(
        `${tag} мостра (продукт): един запис, източник sample_check, кодът от каталога (${floor.code}) и денят ${day}`,
        records().length === before + 1 && fromProduct?.source === "sample_check" && fromProduct.items.length === 1 && fromProduct.items[0].productCode === floor.code && fromProduct.items[0].verified && fromProduct.visitDate === day && fromProduct.areaM2 === undefined,
      );
      await box.screenshot({ path: path.join(shots, `${tag}-sample-product-2-done.png`) });

      // „Моят проект“
      await page.goto(`${base}/moyata-staya`, { waitUntil: "domcontentloaded" });
      await page.evaluate((value) => window.localStorage.setItem("m2-moyata-staya", value), JSON.stringify({ products: [{ variantId: wall.id, name: wall.name, href: seriesHref(walls[0], tree, wall), price: "не се праща" }], pictures: [] }));
      await page.goto(`${base}/moyata-staya`, { waitUntil: "networkidle" });
      const pbox = page.locator("[data-sample-check]");
      const pf = pbox.locator("form[data-sample-form]");
      await pbox.scrollIntoViewIfNeeded();
      await pbox.locator("summary").click();
      await pf.waitFor();
      await pf.locator('input[name="phone"]').fill("0885 000 008");
      await pf.locator('input[name="consent"]').check();
      check(`${tag} мостра (проект): страницата не е по-широка от екрана`, await noOverflow());
      before = records().length;
      await pf.locator('button[type="submit"]').click();
      await sampleDone("проект", pbox);
      const fromProject = records().at(-1);
      check(
        `${tag} мостра (проект): един запис, източник sample_check, запазеният продукт е намерен по id (${wall.code}), без ден`,
        records().length === before + 1 && fromProject?.source === "sample_check" && fromProject.items.some((i) => i.productCode === wall.code && i.verified) && fromProject.visitDate === undefined && fromProject.sourcePage === "/moyata-staya",
      );
      await pbox.screenshot({ path: path.join(shots, `${tag}-sample-project-done.png`) });

      // страницата на шоурума: адрес и карта, часове, статус, телефон, имейл; „Как да ни намерите“ е скрито, докато е празно
      await page.goto(`${base}/shourum`, { waitUntil: "networkidle" });
      await page.waitForFunction(`(document.querySelector(".sr-status")?.textContent ?? "").trim().length > 2`, null, { timeout: 15_000 });
      const card = page.locator(".sr-card");
      check(`${tag} шоурум: страницата не е по-широка от екрана`, await noOverflow());
      check(
        `${tag} шоурум: адрес с връзка към картата, седмичен график, надпис „отворено/затворено“, телефон и имейл`,
        (await card.locator("a.sr-address[href^='https://']").count()) === 1 &&
          (await card.locator(".sr-hours > div").count()) >= 2 &&
          /Отворено сега|Сега е затворено/.test(await card.locator(".sr-status").innerText()) &&
          (await card.locator("a.sr-phone[href^='tel:']").count()) === 1 &&
          (await card.locator("a.sr-mail[href^='mailto:']").count()) === 1,
      );
      check(`${tag} шоурум: „Как да ни намерите“ не се показва, докато нищо не е потвърдено`, (await page.locator("[data-visit]").count()) === 0);
      await page.screenshot({ path: path.join(shots, `${tag}-showroom.png`) });
      await context.close();
    }

    /* ── ограничението по адрес: след 10 заявки формата казва да се опита пак ── */
    const limited = await browser.newContext({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { "x-forwarded-for": `${run}.99` } });
    const page = await limited.newPage();
    for (let i = 0; i < 10; i++) await limited.request.post(`${base}/api/zapitvane`, { data: { source: "general", website: "x" } });
    await page.goto(`${base}/zapitvane`, { waitUntil: "networkidle" });
    const form = page.locator("form[data-bar-hide]:not([data-callback-form]):not([data-sample-form])").filter({ has: page.locator('input[name="consent"]') });
    await form.locator('input[name="phone"]').fill("0885 000 003");
    await form.locator('input[name="consent"]').check();
    const before = records().length;
    await form.locator('button[type="submit"]').click();
    await form.getByText("за кратко време").waitFor();
    check("ограничение: единадесетата заявка от един адрес се отказва със съобщение, без запис", records().length === before);
    await form.screenshot({ path: path.join(shots, "390-rate-limited.png") });
    await limited.close();

    check(`номерата на екрана са различни за всяко запитване (${shown.length})`, shown.length === 16 && new Set(shown).size === shown.length);
    const numbers = records().map((r) => r.number);
    check("всеки запис има номер и няма два еднакви", numbers.every((n) => numberPattern.test(n)) && new Set(numbers).size === numbers.length);
    const raw = JSON.stringify(records());
    check("в записите няма цени и картинки", !/price|не се праща|data:image/i.test(raw));

    await checkMail(records().slice(firstNew));
  } finally {
    await browser.close();
  }

  const failed = results.filter(([, ok]) => !ok);
  console.log(`\n${results.length - failed.length} от ${results.length} проверки минаха.`);
  if (failed.length) process.exit(1);
}

/** Писмата се пращат след отговора: чакаме, докато всички редове в журнала излязат от „изпраща се“ */
async function checkMail(made: Inquiry[]) {
  const ids = new Set(made.map((r) => r.id));
  const expected = made.length + made.filter((r) => r.customer.email).length;
  const readLog = (): (MailRecord & { recipientKey?: string })[] => {
    try {
      return (JSON.parse(fs.readFileSync(mailLogFile!, "utf8")) as { rows: MailRecord[] }).rows.filter((r) => ids.has(r.inquiryId));
    } catch {
      return [];
    }
  };
  let rows = readLog();
  for (let i = 0; i < 60 && rows.filter((r) => r.status !== "pending").length < made.length * 2; i++) {
    await new Promise((r) => setTimeout(r, 500));
    rows = readLog();
  }
  const outbox: OutboxEntry[] = fs
    .readdirSync(outboxDir!)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(outboxDir!, f), "utf8")) as OutboxEntry)
    .filter((e) => ids.has(e.key.split(":")[0]));

  check(`имейли: в журнала по два реда на запитване (${rows.length} за ${made.length}), без „изпраща се“`, rows.length === made.length * 2 && rows.every((r) => r.status !== "pending"));
  check(`имейли: в пощенската кутия ${outbox.length} писма, очаквани ${expected} (до екипа за всяко, копие при имейл)`, outbox.length === expected);
  for (const inq of made) {
    const mine = outbox.filter((e) => e.key.startsWith(`${inq.id}:`));
    const staff = mine.filter((e) => e.key.endsWith(":staff"));
    const copy = mine.filter((e) => e.key.endsWith(":customer"));
    const log = rows.filter((r) => r.inquiryId === inq.id);
    const staffTo = inq.pro ? "contract@m2-bg.com" : "office@m2-bg.com";
    const okStaff = staff.length === 1 && staff[0].to === allow && staff[0].subject.includes(`за: ${staffTo}`) && staff[0].subject.includes(inq.number) && log.some((r) => r.kind === "staff" && r.status === "sent");
    const okCopy = inq.customer.email
      ? copy.length === 1 && copy[0].to === allow && copy[0].subject.includes(`за: ${inq.customer.email}`) && copy[0].replyTo?.email === "office@m2-bg.com" && !findPriceMention(copy[0].subject, copy[0].text, copy[0].html) && log.some((r) => r.kind === "customer" && r.status === "sent")
      : copy.length === 0 && log.some((r) => r.kind === "customer" && r.status === "skipped" && r.reason === "no_email");
    check(`имейли ${inq.number} (${inq.source}${inq.customer.email ? ", с имейл" : ", без имейл"}): до екипа веднъж, ${inq.customer.email ? "копие веднъж, без цени" : "без копие"}, само до адреса за проби`, okStaff && okCopy);
  }
  check("имейли: никое писмо не е тръгнало към истински адрес", outbox.every((e) => e.to === allow));
  const copies = outbox.filter((e) => e.key.endsWith(":customer"));
  check(`имейли: в копията няма цени, съобщения на клиента и „не се праща“ (${copies.length})`, copies.every((e) => !findPriceMention(e.subject, e.text, e.html) && !/не се праща|price/i.test(e.text + e.html)));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
