import { test as base, expect } from "playwright/test";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";

const redirects = JSON.parse(readFileSync(new URL("../../data/redirects.json", import.meta.url), "utf8"));
const productPath = "/podove/laminat/balterio-vitality-jumbo-aqua";
// Вътрешните кодове не се показват на страницата (DECISIONS.md, „Запитване от продукт“ №29),
// но запитването трябва да носи кода на избрания вариант.
const selectedVariantCode = "6965283119737864212";
const inquiryApi = "/api/zapitvane";
const offlineFontFolder = process.env.M2_SMOKE_FONT_FIXTURE;
const offlineFontPrefix = `/${basename(process.cwd())}/.tmp/agent-auth-offline-fonts/`;
const categories = [
  ["Подове", "Всички подове", "/podove"], ["Стени", "Всички стени", "/steni"],
  ["Врати", "Всички врати", "/vrati"], ["Баня", "Всичко за банята", "/banya"],
  ["Навън", "Всичко за навън", "/navan"],
  // „По вид обект“ (DECISIONS.md № 54): свой панел на мястото на „Помещения“
  ["По вид обект", "Всички видове обекти", "/obekti"],
];
const menuName = "Основно меню";
const openMenu = "Отворете менюто";
const finderResults = "/pomoshtnik?pomeshtenie=hol&vid=floors&vizhiya=light-wood";
const thumbnails = ".material-photo img, .cb-col-photos img, .material-swatches img, .product-swatch img, .product-detail-image img, .dv-card-photo img, .vz-thumb img";
const productPhotos = `.product-main-image img, .product-zoom img, .card-photo img, ${thumbnails}`;
const photoControls = 'a[href], button, [role="link"], [role="button"]';
const productAltByPage = new WeakMap();

const test = base.extend({
  smokeNetwork: [async ({ context, page, baseURL }, run, info) => {
    const attempts = new Map();
    const blocked = new Set();
    const filteredConsole = new Set();
    const pageErrors = [];
    const consoleErrors = [];
    const posts = [];
    // A test may capture one inquiry POST. It is answered here and never reaches the server.
    const capture = { path: null, bodies: [] };
    const productAltIssues = new Map();
    productAltByPage.set(page, productAltIssues);
    const allowed = new URL(baseURL).origin;
    function record(url, kind, request) {
      let owner = page.url();
      try { owner = request?.frame().url() || owner; } catch { /* No frame during navigation. */ }
      const key = JSON.stringify([owner.startsWith(allowed) ? owner.slice(allowed.length) : "(initial navigation)", url.hostname, kind]);
      attempts.set(key, (attempts.get(key) ?? 0) + 1);
    }
    await context.routeWebSocket("**/*", (socket) => {
      const url = new URL(socket.url());
      if (url.protocol === "ws:" && url.host === new URL(baseURL).host) socket.connectToServer();
      else { record(url, "websocket"); return socket.close(); }
    });
    await context.route("**/*", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      let externalImage;
      if (url.origin === allowed && url.pathname === "/_next/image") {
        try {
          const target = new URL(url.searchParams.get("url") ?? "", baseURL);
          if (target.origin !== allowed) externalImage = target;
        } catch { /* Invalid optimizer input is left to the local server. */ }
      }
      if (url.origin !== allowed || externalImage) {
        record(externalImage ?? url, externalImage ? "image optimizer target" : "direct", request);
        blocked.add(request.url());
        await route.abort("blockedbyclient");
      } else if (offlineFontFolder && url.pathname.startsWith(offlineFontPrefix)
          && /^[a-z0-9._-]+\.woff2$/i.test(url.pathname.slice(offlineFontPrefix.length))) {
        await route.fulfill({ path: join(offlineFontFolder, basename(url.pathname)), contentType: "font/woff2" });
      } else if (request.method() === "POST" && capture.path === url.pathname) {
        capture.bodies.push(request.postDataJSON());
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, demo: true }) });
      } else if (!["GET", "HEAD"].includes(request.method())) {
        posts.push(url.pathname);
        blocked.add(request.url());
        await route.abort("blockedbyclient");
      } else {
        await route.continue();
      }
    });
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      const url = message.location().url;
      const value = message.text();
      if (blocked.has(url) && /Failed to load resource|ERR_BLOCKED_BY_CLIENT/.test(value)) filteredConsole.add("Blocked external resource or inquiry write");
      else if (/Failed to load resource.*404/.test(value) && url.endsWith("/smoke-missing-page")) filteredConsole.add("Intentional 404 document");
      else consoleErrors.push({ url, value });
    });
    try { await run({ captureInquiry() { capture.path = inquiryApi; return capture.bodies; } }); }
    finally {
      await info.attach("offline-observations", {
        contentType: "application/json",
        body: JSON.stringify({
          pages: [...attempts].map(([key, count]) => {
            const [page, domain, kind] = JSON.parse(key);
            return { page, domain, kind, count };
          }),
          filteredConsole: [...filteredConsole],
          productAltIssues: Object.fromEntries(productAltIssues),
          unexpected: { posts, pageErrors, consoleErrors },
        }),
      });
      expect(posts, "No write may leave the page (only a captured inquiry is answered locally)").toEqual([]);
      expect(pageErrors, "No uncaught exceptions").toEqual([]);
      expect(consoleErrors, "No unexpected console errors").toEqual([]);
    }
  }, { auto: true }],
});

async function productPhotoIssues(page) {
  const images = page.getByRole("main").locator(productPhotos).filter({ visible: true });
  const standalone = images.and(page.locator(`img:not(:is(${photoControls}) img)`));
  // The role locators compute names from control text, aria-label and aria-labelledby.
  const unnamed = page.getByRole("link", { name: "", exact: true })
    .or(page.getByRole("button", { name: "", exact: true }));
  const inUnnamedControls = images.and(unnamed.locator("img"));
  const blankCount = (photos) => photos.evaluateAll((nodes) => nodes.filter((image) => !image.alt.trim()).length);
  const [standaloneWithoutAlt, unnamedControlWithoutAlt] = await Promise.all([
    blankCount(standalone), blankCount(inUnnamedControls),
  ]);
  return { standaloneWithoutAlt, unnamedControlWithoutAlt };
}

async function auditProductPhotos(page) {
  const issues = await productPhotoIssues(page);
  const count = issues.standaloneWithoutAlt + issues.unnamedControlWithoutAlt;
  if (count) {
    const url = new URL(page.url());
    const path = url.pathname + url.search;
    const observed = productAltByPage.get(page);
    observed.set(path, Math.max(observed.get(path) ?? 0, count));
  }
  expect(issues, `Product image accessibility on ${page.url()}`).toEqual({
    standaloneWithoutAlt: 0, unnamedControlWithoutAlt: 0,
  });
}

async function audit(page) {
  const banner = page.getByRole("banner");
  await expect(page.getByRole("main").getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    { message: "No document horizontal overflow" }).toBeLessThanOrEqual(0);
  await auditProductPhotos(page);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.getByRole("link", { name: "Към съдържанието", exact: true }).focus();
  const mobile = banner.getByRole("button", { name: openMenu });
  const target = await mobile.isVisible() ? mobile
    : banner.getByRole("navigation", { name: menuName }).getByRole("button", { name: "Подове", exact: true });
  for (let tab = 0; tab < 8; tab++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((node) => node === document.activeElement)) break;
  }
  await expect(target).toBeFocused();
  const focusRing = await target.evaluate((node) => {
    const style = getComputedStyle(node);
    return node.matches(":focus-visible")
      && ((style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== "none");
  });
  expect(focusRing, "Keyboard focus indicator in header").toBe(true);
  await page.keyboard.press("Escape");
  await page.evaluate(() => document.activeElement?.blur());
}

async function visit(page, path, status = 200) {
  const response = await page.goto(path, { waitUntil: "domcontentloaded" });
  expect(response?.status(), path).toBe(status);
  await audit(page);
}

/**
 * Clicks a link and waits for the address it leads to.
 *
 * A client-side navigation changes the address only after the destination has rendered. Asserting the address right
 * after the click measured that render against the 3.5 s assertion window: under load (two workers starting cold) the
 * first department page took 3.4–4.2 s and the step failed although the menu had opened and the click had landed.
 * The wait is therefore a navigation wait (bounded by the test's own time budget) that starts before the click, and
 * the address is asserted once it has arrived.
 */
async function follow(page, address, link) {
  const arrived = page.waitForURL(address);
  await link.click();
  await arrived;
  await expect(page).toHaveURL(address);
}

async function chooseDepartment(page, isMobile, [name, all, path]) {
  const header = page.getByRole("banner");
  let menu = header;
  if (isMobile) {
    await header.getByRole("button", { name: openMenu }).click();
    menu = page.getByRole("dialog", { name: menuName });
    await menu.getByRole("button", { name, exact: true }).click();
  } else {
    const button = header.getByRole("navigation", { name: menuName }).getByRole("button", { name, exact: true });
    await button.focus();
    // the panel of this department is open before its link is used
    await expect(button).toHaveAttribute("aria-expanded", "true");
  }
  await follow(page, new RegExp(`${path}$`), menu.getByRole("link", { name: all, exact: true }));
  await audit(page);
}

test("Home and main navigation", async ({ page, isMobile }) => {
  await visit(page, "/");
  for (const department of categories) {
    await chooseDepartment(page, isMobile, department);
  }
  const links = [
    ["Визуализатор", "/vizualizator"],
    [isMobile ? "Посетете шоурума" : "Шоурум", "/shourum"],
  ];
  for (const [label, path] of links) {
    if (isMobile) await page.getByRole("banner").getByRole("button", { name: openMenu }).click();
    const navigation = isMobile ? page.getByRole("dialog", { name: menuName }) : page.getByRole("banner");
    await follow(page, new RegExp(`${path}$`), navigation.getByRole("link", { name: label, exact: true }));
    await audit(page);
  }
  const header = page.getByRole("banner");
  if (isMobile) await header.getByRole("button", { name: openMenu }).click();
  else await header.getByRole("navigation", { name: menuName }).getByRole("button", { name: "Подове", exact: true }).focus();
  const menu = isMobile ? page.getByRole("dialog", { name: menuName }) : header;
  await follow(page, /\/kategorii\/promotsii$/, menu.getByRole("link", { name: "Промоции", exact: true }));
  await audit(page);
});

test("Category, series, main image, variant and unknown stock (T01/T02)", async ({ page }) => {
  await visit(page, "/podove");
  await follow(page, /\/podove\/laminat(?:[?#]|$)/, page.getByRole("main").getByRole("link", { name: "Ламинат", exact: true }).first());
  await audit(page);
  const category = page.getByRole("main");
  await follow(page, /\/balterio-vitality-superb-aqua(?:[?#]|$)/, category.getByRole("heading", { name: "Balterio Vitality Superb Aqua", exact: true }).getByRole("link"));
  await audit(page);
  const main = page.getByRole("main");
  const image = main.getByRole("figure").getByRole("img", { name: /Balterio Vitality Superb Aqua/i }).first();
  await expect(image).toBeVisible();
  const src = await image.getAttribute("src");
  const choice = main.getByRole("link", { name: /Oak Vancouver/i }).first();
  await follow(page, /tsvyat=.*oak-vancouver/, choice);
  await expect(image).not.toHaveAttribute("src", src);
  await audit(page);
  // наличност не се показва никога (решение 41); цената е с ДДС (решение 50)
  await expect(main.getByText(/наличност|^на склад$|^по поръчка$|^налично$/i)).toHaveCount(0);
  await expect(main.getByText(/с ДДС|Цена при запитване/).first()).toBeVisible();
});

test("Inquiry from a selected variant carries that variant's code (T02)", async ({ page, smokeNetwork }) => {
  const sent = smokeNetwork.captureInquiry();
  await visit(page, productPath);
  const main = page.getByRole("main");
  await follow(page, /tsvyat=.*oak-urban/, main.getByRole("link", { name: /Oak Urban/i }).first());
  await audit(page);
  // DECISIONS.md №29: the numeric catalog code stays hidden on the page.
  await expect(page.getByText(selectedVariantCode, { exact: true })).toHaveCount(0);
  await main.getByRole("link", { name: /Изпратете запитване/i }).first().click();
  await expect(page.getByRole("heading", { name: /Запитване за оферта/i })).toBeVisible();
  const form = page.locator("form").filter({ has: page.getByRole("textbox", { name: /имейл/i }) });
  // Synthetic contact only. The POST is answered by the fixture and never reaches the server.
  await form.getByRole("textbox", { name: /имейл/i }).fill("smoke-test@primer.test");
  await form.getByRole("checkbox", { name: /Съгласявам се/i }).check();
  await form.getByRole("button", { name: /Изпратете/i }).click();
  await expect.poll(() => sent.length, { message: "The inquiry is posted once" }).toBe(1);
  const [inquiry] = sent;
  expect(inquiry.source, "Inquiry source").toBe("product");
  expect(inquiry.products.map((product) => product.code), "The inquiry carries the selected variant's code")
    .toEqual([selectedVariantCode]);
  expect(inquiry.products[0].name, "The inquiry names the selected variant").toMatch(/Oak Urban/i);
  expect(inquiry.page, "The inquiry records the variant's page").toMatch(/tsvyat=.*oak-urban/);
});

async function rejectEmptyInquiry(page) {
  const form = page.locator("form").filter({ has: page.getByRole("textbox", { name: /имейл/i }) });
  await expect(form.getByRole("textbox", { name: /телефон/i })).toBeVisible();
  await form.getByRole("button", { name: /Изпратете/i }).click();
  await expect(form.getByRole("alert")).toHaveText("Оставете телефон или имейл.");
  const consent = form.getByRole("checkbox", { name: /Съгласявам се/i });
  await expect(consent).toHaveAttribute("aria-invalid", "true");
  await expect(consent).toHaveAccessibleDescription("Отметнете съгласието, за да изпратим запитването.");
}

test("Product inquiry validates an empty form", async ({ page }) => {
  await visit(page, productPath);
  await expect(page.getByRole("main").getByRole("link", { name: /Обадете се|885 28 10 01/i }).first()).toHaveAttribute("href", /^tel:/);
  await page.getByRole("main").getByRole("link", { name: /Изпратете запитване/i }).first().click();
  await expect(page.getByRole("heading", { name: /Запитване за оферта/i })).toBeVisible();
  await rejectEmptyInquiry(page);
});

test("Contacts inquiry entry point validates an empty form", async ({ page }) => {
  await visit(page, "/kontakti");
  await follow(page, /\/zapitvane$/, page.getByRole("main").getByRole("link", { name: /Изпратете запитване/i }));
  await audit(page);
  await rejectEmptyInquiry(page);
});

test("Showroom and contacts opening details", async ({ page }) => {
  for (const route of ["/shourum", "/kontakti"]) {
    await visit(page, route);
    const main = page.getByRole("main");
    await expect(main.getByText(/Симеоновско шосе 120/).first()).toBeVisible();
    await expect(main.getByRole("link", { name: /885 28 10 01/ }).first()).toHaveAttribute("href", "tel:+359885281001");
    await expect(main.getByText(/09:00\s*[–-]\s*18:30/).first()).toBeVisible();
    await expect(main.getByText(/Отворено сега|Сега е затворено/).first()).toBeVisible();
  }
});

test("Finder returns products for a light wood living-room floor", async ({ page }) => {
  await visit(page, "/pomoshtnik");
  await follow(page, /pomeshtenie=hol/, page.getByRole("main").getByRole("link", { name: "Хол", exact: true }));
  await audit(page);
  await follow(page, /vid=floors/, page.getByRole("main").getByRole("link", { name: /^Под\b|Дървесен вид/iu }).first());
  await audit(page);
  await follow(page, /vizhiya=light-wood/, page.getByRole("link", { name: "Светло дърво" }));
  await audit(page);
  await expect(page.getByRole("heading", { name: /[1-9]\d* предложения за начало/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Сравни / }).first()).toBeVisible();
});

test("Visualizer loads sample room and products", async ({ page }) => {
  await visit(page, "/vizualizator");
  await page.getByRole("button", { name: /^Хол/ }).click();
  await expect(page.getByRole("group", { name: "Какво да сменим" })).toBeVisible({ timeout: 12000 });
  await expect(page.getByRole("searchbox", { name: "Търсене по име" })).toBeVisible({ timeout: 12000 });
  await expect(page.getByText(/^[1-9]\d* продукта$/)).toBeVisible();
  await expect(page.getByRole("main").getByRole("listitem").getByRole("button", { name: /Balterio Vitality Jumbo Aqua Oak Loft/ })).toBeVisible();
  await audit(page);
});

test("3D dollhouse loads room floor list", async ({ page }) => {
  test.skip(true, "DECISIONS.md №53 and №54: the 3D house is hidden and /pomeshtenia is gone (301). Re-enable with a new address when the house returns.");
  await visit(page, "/pomeshtenia");
  const activate = page.getByRole("button", { name: "Отворете 3D къщата" });
  await expect(activate).toBeVisible();
  await activate.click();
  await page.getByRole("button", { name: "Хол", exact: true }).filter({ visible: true }).last().click();
  await expect(page.getByRole("button", { name: /^Сложете / }).first()).toBeVisible({ timeout: 12000 });
  await audit(page);
});

test("WebGL refusal leaves usable navigation from both tools (T10)", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind.startsWith("webgl") || kind === "experimental-webgl" ? null : original.call(this, kind, ...args);
    };
  });
  await visit(page, "/vizualizator");
  const room = page.getByRole("button", { name: /^Хол/ });
  if (await room.isVisible()) await room.click();
  const fallback = page.getByRole("alert").getByRole("link", { name: /шоурума/i });
  await expect(fallback).toBeVisible();
  await follow(page, /\/shourum$/, fallback);
  await audit(page);
  // „По вид обект“ (на мястото на „По помещение“): от индекса към вида обект и оттам към филтрирана категория
  await visit(page, "/obekti");
  await follow(page, /\/obekti\/ofis$/, page.getByRole("main").getByRole("link", { name: /^Офис/ }));
  await follow(page, /\?obekt=ofis$/, page.getByRole("main").getByRole("link", { name: /^Всички \d/ }).first());
  await audit(page);
  await visit(page, "/produkti");
});

const redirectSamples = [
  "/bg/index.htm", "/bg/75/blog.htm", "/bg/2/za-nas.htm", "/bg/6/uslugi.htm", "/bg/3/kontakti.htm",
  "/bg/38/laminat.htm", "/bg/38/:page(\\d+)/laminat.htm", "/bg/44/trisloen-parket.htm",
  "/bg/item/1/balterio-vitality-jumbo-aqua-4v-8mm-oak-loft-jum00430apl.htm",
  // махнатите страници „По помещение“ (DECISIONS.md № 54)
  "/pomeshtenia", "/pomeshtenia/hol", "/pomeshtenia/banya", "/pomeshtenia/terasa",
  // категориите на стария сайт (DECISIONS.md № 88): подкатегориите на санитарния фаянс, декингът, празните категории
  "/bg/280/sanitaren-faqns.htm", "/bg/346/smesiteli.htm", "/bg/347/toaletni-chinii.htm", "/bg/335/promo-komplekti.htm", "/bg/339/drugi.htm",
  "/bg/66/deking.htm", "/bg/48/masiven-parket.htm", "/bg/91/elsa-s-i-bez-falc.htm", "/bg/284/razprodajba.htm",
  // промо комплектите с тоалетна са в „Промо комплекти“; скрита в панела серия води към категорията си
  "/bg/item/4662/promo-komplekt-grohe-rapid-slx-wc-3-6-l-1-13m-3-v-1-s-buton-37535000-39603000.htm",
  "/bg/item/4671/promo-komplekt-roca-cala-smesitel-za-vgrajdane-cala-higienen-dush-be-fresh-dyrjach-cheren-mat.htm",
];
test("Old links redirect permanently in one hop", async ({ page, baseURL }) => {
  // всеки пример отваря и проверява цялата страница: около 4 s на адрес
  test.setTimeout(redirectSamples.length * 6_000);
  for (const source of redirectSamples) {
    const mapping = redirects.find(({ from }) => from === source);
    expect(mapping, source).toBeDefined();
    const path = source.replace(":page(\\d+)", "2");
    const from = await page.request.get(path, { maxRedirects: 0 });
    expect([301, 308], path).toContain(from.status());
    const destination = new URL(from.headers().location, baseURL);
    expect(destination.origin, path).toBe(baseURL);
    expect(destination.pathname + destination.search, path).toBe(mapping.to);
    const result = await page.request.get(destination.href, { maxRedirects: 0 });
    expect(result.status(), mapping.to).toBe(200);
    await visit(page, mapping.to);
  }
});

test("Robots, sitemap and branded 404", async ({ page }) => {
  const robots = await page.request.get("/robots.txt", { maxRedirects: 0 });
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toMatch(/Sitemap: .*\/sitemap\.xml/i);
  const sitemap = await page.request.get("/sitemap.xml", { maxRedirects: 0 });
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toMatch(/<urlset[\s>]/);
  await visit(page, "/smoke-missing-page", 404);
  await expect(page.getByRole("heading", { name: /Тази страница\s+я няма/i })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Към каталога" })).toBeVisible();
});

test("Product images describe standalone content or belong to named controls", async ({ page }) => {
  await test.step("Distinguish named controls from unlabeled image-only controls and standalone photos", async () => {
    await page.setContent(`<main>
      <a class="material-photo" href="#" aria-label="Oak"><img alt="" width="50" height="50"></a>
      <a class="dv-card-photo" href="#" aria-labelledby="product-name"><img alt="" width="50" height="50"></a>
      <span id="product-name" hidden>Walnut</span>
      <button><span class="vz-thumb"><img alt="" width="50" height="50"></span>Birch</button>
      <a class="material-photo" href="#"><span><img alt="" width="50" height="50"></span></a>
      <a class="material-photo" href="#"><img alt="Ash" width="50" height="50"></a>
      <figure class="product-main-image"><img alt="" width="50" height="50"></figure>
      <div class="card-photo"><img width="50" height="50"></div>
      <figure class="product-main-image"><img alt="Beech" width="50" height="50"></figure>
    </main>`);
    expect(await productPhotoIssues(page)).toEqual({ standaloneWithoutAlt: 2, unnamedControlWithoutAlt: 1 });
  });
  for (const path of ["/podove", "/steni", "/vrati", "/banya", "/navan", "/podove/laminat", productPath, finderResults, "/vizualizator"]) {
    await visit(page, path);
    if (path === "/vizualizator") await page.getByRole("button", { name: /^Хол/ }).click();
    const thumbs = page.getByRole("main").locator(thumbnails);
    await expect(thumbs.first()).toBeAttached({ timeout: 12000 });
    await auditProductPhotos(page);
  }
});
