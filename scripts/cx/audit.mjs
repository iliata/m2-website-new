// Обход на осемте пътя от задачата за клиентското преживяване (Фаза 0), на 390 и 1440 px.
//   node scripts/cx/audit.mjs <адрес> [етикет]
// Нищо не изпраща: запитванията стигат до формата и спират. Записва screenshots/cx/audit/ и reports/cx-audit.json.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const base = process.argv[2];
const tag = process.argv[3] ?? "staging";
const out = "screenshots/cx/audit";
mkdirSync(out, { recursive: true });
mkdirSync("reports", { recursive: true });
const headers = base.includes("workers.dev") ? { "CF-Access-Client-Id": process.env.CF_ACCESS_CLIENT_ID, "CF-Access-Client-Secret": process.env.CF_ACCESS_CLIENT_SECRET } : {};
const report = [];
const browser = await chromium.launch();

for (const [width, height] of [[390, 844], [1440, 900]]) {
  const context = await browser.newContext({ viewport: { width, height }, extraHTTPHeaders: headers, isMobile: width < 700, hasTouch: width < 700 });
  const page = await context.newPage();
  let errors = [];
  let bad = [];
  let rsc = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => errors.push(`pageerror: ${String(e).slice(0, 200)}`));
  page.on("response", (r) => {
    const u = r.url().replace(base, "");
    if (r.status() >= 500) bad.push(`${r.status()} ${u.slice(0, 120)}`);
    if (u.includes("_rsc=")) rsc.push(`${r.status()} ${u.slice(0, 90)}`);
  });
  const note = (journey, step, data = {}) => {
    const row = { width, journey, step, url: page.url().replace(base, ""), ...data, errors: errors.splice(0), bad: bad.splice(0), rsc: rsc.splice(0).length };
    report.push(row);
    console.log(width, journey, "|", step, "|", JSON.stringify({ ...data, url: row.url, err: row.errors.length, bad: row.bad, rsc: row.rsc }).slice(0, 420));
  };
  const shot = (name) => page.screenshot({ path: `${out}/${tag}-${width}-${name}.png` }).catch(() => {});
  const go = async (url) => { const t = Date.now(); const r = await page.goto(base + url, { waitUntil: "load" }).catch((e) => ({ status: () => String(e).slice(0, 80) })); await page.waitForLoadState("networkidle").catch(() => {}); return { status: r?.status?.(), ms: Date.now() - t }; };
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  const total = async () => (await page.locator(".material-filter-head strong").first().innerText().catch(() => "")).trim();
  const settle = async () => { const t = Date.now(); await page.waitForTimeout(250); await page.locator('.material-filter-head strong[aria-busy="true"]').waitFor({ state: "detached", timeout: 20000 }).catch(() => {}); await page.waitForLoadState("networkidle").catch(() => {}); return Date.now() - t; };
  const cards = () => page.locator(".material-entry").count();
  const errorPage = async () => /This page couldn.t load|Application error|Internal Server Error/i.test(await page.locator("body").innerText().catch(() => ""));
  const step = async (journey, name, fn) => { try { await fn(); } catch (e) { note(journey, name, { FAILED: String(e).split("\n")[0].slice(0, 200) }); await shot(`${journey}-FAIL-${name.replace(/\W+/g, "-").slice(0, 30)}`); } };

  /* ── 1. водоустойчив светъл дъб за кухня под цена → сравнение → проект → запитване ── */
  await step("J1", "ламинат + филтри", async () => {
    note("J1", "отваря /podove", await go("/podove"));
    const flag = page.getByRole("button", { name: /кухня и баня/i }).first();
    note("J1", "филтър „за кухня и баня“ видим без отваряне", { visible: await flag.isVisible().catch(() => false), total: await total() });
    await page.locator("details.material-details > summary").click();
    await flag.click();
    note("J1", "за кухня и баня", { ms: await settle(), total: await total(), cards: await cards(), error: await errorPage() });
    await page.getByRole("group", { name: "Тон" }).getByRole("button", { name: /Светло/ }).click();
    note("J1", "тон светло", { ms: await settle(), total: await total(), cards: await cards() });
    await page.getByRole("group", { name: "Външен вид" }).getByRole("button", { name: /Дървесен/ }).click();
    note("J1", "дървесен вид", { ms: await settle(), total: await total() });
    if (!(await page.locator('input[name="do"]').isVisible())) await page.locator("details.material-details > summary").click();
    await page.locator('input[name="do"]').fill("40");
    await page.getByRole("button", { name: /Приложете диапазона/ }).click();
    note("J1", "цена до 40 €/м²", { ms: await settle(), total: await total(), cards: await cards(), chips: await page.locator(".material-active button").allInnerTexts().catch(() => []), overflow: await overflow() });
    await shot("J1-filters");
    const hasOak = await page.locator("body").innerText().then((t) => /дъб|oak/i.test(t));
    note("J1", "има ли филтър по дървесен вид (дъб)", { facetLabels: await page.locator(".material-picker summary span").allInnerTexts(), oakInResults: hasOak });
    const hearts = await page.locator(".material-entry [data-project-add], .material-entry button[aria-label*='проект' i], .material-entry button[aria-label*='стая' i]").count();
    note("J1", "сърце на картите в списъка", { hearts });
  });
  const picked = [];
  await step("J1", "сравнение на 3", async () => {
    const links = await page.locator(".material-entry a.material-photo").evaluateAll((els) => els.slice(0, 3).map((e) => e.getAttribute("href")));
    for (const href of links) {
      const r = await go(href);
      const compare = page.getByRole("button", { name: /сравн/i }).first();
      const has = await compare.count();
      if (has) await compare.click();
      picked.push(href);
      note("J1", "продукт → сравни", { ...r, compareButton: has, price: await page.locator(".text-price").first().innerText().catch(() => null) });
    }
    const tray = page.locator("a[href^='/sravnenie']").first();
    note("J1", "лента за сравнение", { tray: await tray.count() });
    if (await tray.count()) { await tray.click(); await page.waitForLoadState("networkidle").catch(() => {}); }
    else await go("/sravnenie");
    note("J1", "страница за сравнение", { h1: await page.locator("h1").first().innerText().catch(() => ""), columns: await page.locator("table th, [data-compare-item]").count(), overflow: await overflow(), error: await errorPage() });
    await shot("J1-compare");
  });
  await step("J1", "моят проект", async () => {
    await go(picked[0] ?? "/podove");
    const add = page.locator("[data-project-add]").first();
    note("J1", "бутон за проекта на продукта", { count: await add.count(), text: await add.innerText().catch(() => "") });
    await add.click();
    await page.waitForTimeout(400);
    const picker = page.locator("[data-project-picker]");
    if (await picker.count()) { await picker.locator("button").first().click().catch(() => {}); }
    await page.waitForTimeout(300);
    note("J1", "отваря /moyata-staya", await go("/moyata-staya"));
    note("J1", "проектът", { items: await page.locator("[data-project-item]").count(), inquiry: await page.getByRole("button", { name: /запитване/i }).count() + await page.getByRole("link", { name: /запитване/i }).count(), overflow: await overflow() });
    await shot("J1-project");
  });

  /* ── 2. бяла интериорна врата със стъкло → конфигуратор → запитване ── */
  await step("J2", "врати", async () => {
    note("J2", "отваря /vrati/interiorni-vrati", await go("/vrati/interiorni-vrati"));
    note("J2", "филтри при вратите", { labels: await page.locator(".material-picker summary span").allInnerTexts(), tones: await page.getByRole("group", { name: "Тон" }).getByRole("button").allInnerTexts().catch(() => []), total: await total() });
    const white = page.getByRole("group", { name: "Тон" }).getByRole("button", { name: /Бяло/ });
    if (await white.count()) { await white.click(); note("J2", "тон бяло", { ms: await settle(), total: await total(), cards: await cards(), error: await errorPage() }); }
    else note("J2", "няма филтър за бял цвят", {});
    note("J2", "филтър „със стъкло“", { exists: await page.getByText(/стъкл/i).count() });
    await shot("J2-doors");
    const r = await go("/vrati/interiorni-vrati/vrata-trend-baranski-optimo");
    const entry = page.locator("[data-door-entry]").first();
    note("J2", "страница на врата", { ...r, price: await page.locator(".text-price").first().innerText().catch(() => null), button: await entry.getAttribute("href").catch(() => null) });
    await entry.click();
    await page.waitForURL(/konfigurator-vrati/);
    await page.waitForLoadState("networkidle").catch(() => {});
    note("J2", "конфигураторът", { step: await page.locator("[data-door-configurator]").getAttribute("data-door-step"), demo: await page.locator("[data-door-demo]").count(), overflow: await overflow(), error: await errorPage() });
    await go("/konfigurator-vrati?m=trend-a3&c=o01&w=80&s=left&r=rebated&t=100&l=key&hm=o-goya");
    note("J2", "готова врата от връзка", { step: await page.locator("[data-door-configurator]").getAttribute("data-door-step"), totalCents: await page.locator("[data-door-total]").first().getAttribute("data-door-total").catch(() => null), glassOption: await page.locator('[data-door-option^="glass:"]').count() });
    await shot("J2-configurator");
  });

  /* ── 3. черна окачена тоалетна и черен смесител за мивка ── */
  await step("J3", "тоалетна", async () => {
    note("J3", "отваря тоалетни чинии", await go("/banya/sanitaren-fayans/toaletni-chinii"));
    note("J3", "филтри", { labels: await page.locator(".material-picker summary span").allInnerTexts(), tones: await page.getByRole("group", { name: "Тон" }).getByRole("button").allInnerTexts().catch(() => []), total: await total(), wallHung: await page.getByText(/окачен|стенн|конзол/i).count() });
    await page.locator("details.material-details > summary").click();
    const finish = page.locator("details.material-picker", { hasText: "Покритие" });
    if (await finish.count()) {
      await finish.locator("summary").click();
      const opts = await finish.locator(".material-picker-options button").allInnerTexts();
      const black = finish.locator(".material-picker-options button", { hasText: /Черн/ });
      if (await black.count()) { await black.first().click(); note("J3", "покритие черно", { ms: await settle(), total: await total(), cards: await cards(), opts, error: await errorPage() }); }
      else note("J3", "няма „черно“ в покритие", { opts });
    } else note("J3", "няма филтър покритие", {});
    await shot("J3-toilets");
    note("J3", "отваря смесители", await go("/banya/sanitaren-fayans/smesiteli"));
    note("J3", "филтри смесители", { labels: await page.locator(".material-picker summary span").allInnerTexts(), total: await total(), basin: await page.getByText(/за умивалник|за мивка/i).count() });
    await shot("J3-faucets");
  });

  /* ── 4. облицовки за стена в баня ── */
  await step("J4", "стени за баня", async () => {
    note("J4", "отваря /steni", await go("/steni"));
    const room = page.locator("details.material-picker", { hasText: "Стая" });
    if (await room.count()) {
      await room.locator("summary").click();
      const opts = await room.locator(".material-picker-options button").allInnerTexts();
      const bath = room.locator(".material-picker-options button", { hasText: /Баня/ });
      if (await bath.count()) { await bath.first().click(); note("J4", "стая баня", { ms: await settle(), total: await total(), cards: await cards(), opts, note: await page.locator(".material-help, .material-unknown").allInnerTexts().catch(() => []) }); }
      else note("J4", "няма „Баня“ в стая", { opts });
    } else note("J4", "няма филтър стая", { labels: await page.locator(".material-picker summary span").allInnerTexts() });
    await shot("J4-walls");
  });

  /* ── 5. работно време на шоурума ── */
  await step("J5", "шоурум", async () => {
    const r = await go("/");
    const link = width < 1000 ? page.locator(".m-bar a, a[href='/shourum']").first() : page.locator("header a[href='/shourum']").first();
    note("J5", "начало", { ...r, showroomLinks: await page.locator("a[href='/shourum']").count() });
    await link.click();
    await page.waitForLoadState("networkidle").catch(() => {});
    const text = await page.locator("main").innerText().catch(() => "");
    note("J5", "страница на шоурума", { hours: (text.match(/(понеделник|работно време|събота|неделя)[^\n]{0,80}/gi) ?? []).slice(0, 5), todo: (text.match(/\[TODO[^\]]*\]|уточнява се|предстои/gi) ?? []).slice(0, 5), phone: /885 28 10 01/.test(text), overflow: await overflow() });
    await shot("J5-showroom");
  });

  /* ── 6. търсене ── */
  for (const q of ["ламинат ак4", "spc", "дъб натурал", "grohe черен", "vrata", "смесител за мивка черен", "ламинта", "паркет дъб", "грое", "laminat", "тоалетна чиния окачена", "врата бяла със стъкло", "hansgrohe", "гранитогрес 60x60", "ac5"]) {
    await step("J6", q, async () => {
      const r = await go(`/tarsene?q=${encodeURIComponent(q)}`);
      const main = await page.locator("main").innerText().catch(() => "");
      note("J6", q, { ...r, results: await page.locator("main article, main .material-entry, main .card").count(), first: await page.locator("main article a, main .material-entry a").evaluateAll((els) => [...new Set(els.map((e) => e.textContent.trim()).filter(Boolean))].slice(0, 3)), empty: /няма резултат|не намерихме|нищо не/i.test(main), heading: (await page.locator("main h1, main h2").allInnerTexts()).slice(0, 4), error: await errorPage() });
    });
  }
  await step("J6", "диалогът за търсене", async () => {
    await go("/");
    await page.locator("header button[aria-label*='ърс']").first().click();
    await page.keyboard.type("spc");
    await page.keyboard.press("Enter");
    await page.waitForLoadState("networkidle").catch(() => {});
    note("J6", "търсене от лентата", { results: await page.locator("main article, main .material-entry").count() });
    await shot("J6-search");
  });

  /* ── 7. назад след филтър и продукт ── */
  await step("J7", "назад", async () => {
    await go("/podove/laminat");
    await page.getByRole("group", { name: "Тон" }).getByRole("button", { name: /Сиво/ }).click();
    await settle();
    const filtered = page.url().replace(base, "");
    const before = await total();
    await page.evaluate(() => scrollTo(0, 1400));
    await page.waitForTimeout(300);
    const y = await page.evaluate(() => scrollY);
    const card = page.locator(".material-entry a.material-photo").nth(4);
    await card.scrollIntoViewIfNeeded();
    const y2 = await page.evaluate(() => scrollY);
    await card.click();
    await page.waitForLoadState("networkidle").catch(() => {});
    const product = page.url().replace(base, "");
    const t = Date.now();
    await page.goBack();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(600);
    note("J7", "назад от продукт", { filtered, product, backMs: Date.now() - t, sameUrl: page.url().replace(base, "") === filtered, totalBefore: before, totalAfter: await total(), pressed: await page.getByRole("group", { name: "Тон" }).getByRole("button", { name: /Сиво/ }).getAttribute("aria-pressed").catch(() => null), scrollBefore: y2 || y, scrollAfter: await page.evaluate(() => scrollY), error: await errorPage() });
    await shot("J7-back");
  });

  /* ── 8. визуализаторът с една снимка ── */
  await step("J8", "визуализатор", async () => {
    const r = await go("/vizualizator");
    const text = await page.locator("main").innerText().catch(() => "");
    note("J8", "отваря визуализатора", { ...r, approxNotice: /приблизител|ориентировъч/i.test(text), sampleRooms: await page.locator("main button img, main [data-room]").count(), upload: await page.locator("input[type=file]").count(), overflow: await overflow(), error: await errorPage() });
    await shot("J8-visualizer");
  });
  await context.close();
}
await browser.close();
writeFileSync(`reports/cx-audit-${tag}.json`, JSON.stringify(report, null, 1));
console.log("редове:", report.length, "с грешка:", report.filter((r) => r.FAILED).length);
