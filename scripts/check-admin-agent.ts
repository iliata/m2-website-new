/**
 * Сценарий в браузър за M4: екранът „Запитвания“ (всичко от формите на сайта) и състоянието на агента „Сийка“ в панела, заедно с подписаните
 * адреси на агента. Пуска се на 1440 и на 390 px.
 *
 * Сайтът трябва да върви при разработка със същите файлове и същите тестови ключове (стойностите са измислени и се
 * подават само в командата, не се пишат във файл):
 *
 *   INQUIRY_LOCAL_STORE=<файл> AGENT_STATUS_LOCAL_STORE=<файл> M2_AGENT_PULL_KEY_ID=… M2_AGENT_PULL_SECRET=… \
 *   M2_AGENT_PUSH_KEY_ID=… M2_AGENT_PUSH_SECRET=… npx next dev -p 3250
 *   (същите променливи) BASE_URL=http://localhost:3250 npm run check:admin-agent
 *
 * Какво прави на всяка ширина:
 * 1. Зарежда измислени запитвания; панелът за агента показва „още не се е свързвал“.
 * 2. Агентът тегли запитванията с подпис и отбелязва едно като „видяно“; панелът го показва, с агента в историята.
 * 3. Служител сменя статуса ръчно; историята, журналът и следващото теглене на агента го показват.
 * 4. Филтри, търсене, страници и оцветяване на чакащите над прага.
 * 5. Текстът на клиента с HTML и скрипт се вижда като обикновен текст.
 * 6. Агентът изпраща състояние: „не се обажда“ (стара снимка), „на линия“, неуспяла задача. Ключът за теглене се отказва.
 * 7. Правата: редакторът няма достъп; продажбите не виждат състоянието на агента.
 * 8. Отговорник и срок: броячите на таблото, напомнянето за просрочените, две едновременни „Поеми“, „Поеми“ от
 *    списъка, прехвърляне от собственика, историята и журналът; агентът не научава за отговорника; старият адрес
 *    /admin/zapitvania пренасочва към този списък.
 * Скрийншотите са в screenshots/admin-agent/. Накрая файловете и примерните данни на панела се връщат в начален вид.
 */
import "./env-d";
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import type { Browser, BrowserContext, Page } from "playwright";
import { signAgentRequest, type AgentKey } from "../lib/agent-auth/signing";
import { createLocalAgentStatusStore } from "../lib/agent-status/local-store";
import { createLocalInquiryStore } from "../lib/inquiries/local-store";
import type { NewInquiry } from "../lib/inquiries/store";
import type { InquirySource } from "../lib/inquiries/types";

const base = process.env.BASE_URL ?? "http://localhost:3250";
const inquiryFile = process.env.INQUIRY_LOCAL_STORE;
const statusFile = process.env.AGENT_STATUS_LOCAL_STORE;
const key = (prefix: string): AgentKey => ({ id: process.env[`${prefix}_KEY_ID`] ?? "", secret: process.env[`${prefix}_SECRET`] ?? "" });
const pull = key("M2_AGENT_PULL");
const push = key("M2_AGENT_PUSH");
const shots = path.join("screenshots", "admin-agent");
const users = { owner: "u-owner", sales: "u-sales", editor: "u-editor" } as const;
type Role = keyof typeof users;
const enc = new TextEncoder();
const LIST = "/api/agent/v1/inquiries";
const STATUS = "/api/agent/v1/status";
const ADMIN_LIST = "/admin/agent/zapitvania";
const ADMIN_STATUS = "/admin/agent/sastoyanie";
/** истински код от каталога, за да има връзка към публичната страница */
const realCode = "6965283119737864212";
const hostile = '<script>window.__m2x = 1</script><img src=x onerror="window.__m2x = 2"> <b>удебелено</b> https://primer.test/x\nвтори ред & "кавички"';

const results: [string, boolean, string?][] = [];
const check = (name: string, ok: boolean, info?: string) => {
  results.push([name, ok, info]);
  console.log(`${ok ? "OK  " : "FAIL"}  ${name}${info ? `  (${info})` : ""}`);
};

function seedAdmin() {
  const r = spawnSync(process.execPath, ["--import", "tsx", "--conditions=react-server", "scripts/admin-seed.ts"], { stdio: "pipe", encoding: "utf8" });
  if (r.status !== 0) throw new Error(`admin:seed: ${r.stderr}`);
}

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

function sample(n: number, hoursAgo: number, extra: Partial<NewInquiry> = {}): NewInquiry {
  const at = ago(hoursAgo);
  return {
    id: uid(n),
    createdAt: at,
    updatedAt: at,
    source: "general",
    locale: "bg",
    sourcePage: "/zapitvane",
    pro: false,
    customer: { name: `Тест Пълнеж ${n}`, phone: `+3598850001${String(n).padStart(2, "0")}`, email: `test${n}@primer.test`, preferredContact: "any" },
    consent: { given: true, policyVersion: "test-v0", timestamp: at },
    items: [{ productCode: `TEST-${String(n).padStart(3, "0")}`, name: "Тестов продукт", verified: false }],
    message: "",
    status: "new",
    statusHistory: [{ status: "new", at, actor: "site" }],
    agentRefs: {},
    idempotencyKey: `admin-agent-${String(n).padStart(8, "0")}`,
    ...extra,
  };
}

const OVERDUE = 1;
const FRESH = 2;
const ROOM = 3;

async function seedInquiries() {
  rmSync(inquiryFile!, { force: true });
  rmSync(statusFile!, { force: true });
  const store = createLocalInquiryStore(inquiryFile!);
  // пълнежът е по-стар и вече приключен, за да не се брои за чакащ
  for (let n = 10; n < 38; n++) {
    const source: InquirySource = n % 2 ? "general" : "my_room";
    await store.create(sample(n, 72 + n, { source, status: "closed", statusHistory: [{ status: "new", at: ago(72 + n), actor: "site" }, { status: "closed", at: ago(60), actor: "agent" }] }));
  }
  await store.create(
    // 76 часа: над срока от един работен ден и когато между тях има събота и неделя (най-много 72 часа)
    sample(OVERDUE, 76, {
      source: "product",
      sourcePage: "/podove/laminat/balterio-vitality-jumbo-aqua?tsvyat=oak-urban",
      customer: { name: "Тест Просрочен", phone: "+359885000777", email: "prosrochen@primer.test", preferredContact: "phone" },
      items: [{ productCode: realCode, name: "Oak Urban", verified: true, quantity: 24, unit: "m2" }],
      areaM2: 24,
      message: hostile,
    }),
  );
  await store.create(sample(FRESH, 2, { customer: { name: "Мария Тестова", phone: "+359887123456", email: "", preferredContact: "phone" }, message: "Моля, обадете се следобед." }));
  await store.create(
    sample(ROOM, 5, {
      source: "visualizer_room",
      sourcePage: "/moyata-staya?staya=demo",
      customer: { name: "Тест Стая", phone: "", email: "staya@primer.test", preferredContact: "email" },
      items: [{ productCode: realCode, name: "Oak Urban", verified: true, surface: "floor" }],
      visualizer: { savedRoomId: "room-demo-01", shareUrl: null, roomType: { id: "hol", label: "Хол" }, productCodesBySurface: { floor: [realCode] }, picturesAttached: 1 },
    }),
  );
}

let offset = 0;
async function agent(method: string, target: string, opts: { body?: string; key?: AgentKey } = {}) {
  const body = opts.body ?? "";
  // всяка заявка с друго време, за да не се брои за повторение
  const timestamp = Math.floor(Date.now() / 1000) - (offset = (offset + 1) % 200);
  const headers: Record<string, string> = { ...signAgentRequest({ method, path: target, body: enc.encode(body) }, opts.key ?? pull, timestamp) };
  if (body) headers["Content-Type"] = "application/json";
  const response = await fetch(base + target, { method, headers, ...(body ? { body } : {}), redirect: "manual" });
  let json: Record<string, unknown> = {};
  try {
    json = (await response.json()) as Record<string, unknown>;
  } catch {
    json = { error: "non_json_response" };
  }
  return { status: response.status, json };
}

const report = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    agentVersion: "1.4.2-test",
    alive: true,
    lastBackupAt: ago(7),
    dailyModelSpend: { amount: 1.25, currency: "USD" },
    errorsSinceLastSnapshot: 0,
    jobs: [
      { name: "inquiry_poll", lastRunAt: ago(0.05), result: "ok" },
      { name: "backup", lastRunAt: ago(7), result: "ok" },
    ],
    ...extra,
  });

async function ctxFor(browser: Browser, role: Role, width: number): Promise<BrowserContext> {
  const phone = width < 700;
  const ctx = await browser.newContext({ viewport: { width, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone, locale: "en-US" });
  await ctx.addCookies([{ name: "m2_admin_dev", value: users[role], url: base }]);
  return ctx;
}

function watch(page: Page, label: string) {
  const errs: string[] = [];
  page.on("pageerror", (e) => errs.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/Download the React DevTools|favicon/i.test(m.text())) errs.push(m.text());
  });
  return () => check(`${label}: без грешки в страницата`, errs.length === 0, errs.slice(0, 2).join(" | "));
}

const open = (page: Page, url: string) => page.goto(`${base}${url}`, { waitUntil: "networkidle" });
const shot = async (page: Page, name: string) => {
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true });
};
const overflow = async (page: Page, label: string) => {
  const px = (await page.evaluate("document.documentElement.scrollWidth - innerWidth")) as number;
  check(`${label}: без хоризонтален скрол`, px <= 0, `${px}px`);
};
const rowNames = (page: Page) => page.locator("table.ad-list tbody tr th[scope=row] a").allInnerTexts();
const health = (page: Page) => page.locator("[data-agent-health]").getAttribute("data-agent-health");

async function scenario(browser: Browser, width: number) {
  const w = `${width}`;
  await seedInquiries();
  seedAdmin();

  const owner = await ctxFor(browser, "owner", width);
  const sales = await ctxFor(browser, "sales", width);
  const op = await owner.newPage();
  const sp = await sales.newPage();
  const ownerDone = watch(op, `${w} собственик`);
  const salesDone = watch(sp, `${w} продажби`);

  /* 1. още няма снимка от агента */
  await open(op, ADMIN_STATUS);
  check(`${w} състояние: „още не се е свързвал“, когато няма данни`, (await health(op)) === "never" && (await op.locator("[data-agent-health]").innerText()).includes("Още не се е свързвал"));
  await shot(op, `owner-sastoyanie-nikoga-${w}`);

  /* 2. агентът тегли и отбелязва „видяно“ */
  const pulled = await agent("GET", `${LIST}?limit=200`);
  const items = (pulled.json.items ?? []) as { id: string; status: string }[];
  check(`${w} агент: подписаното теглене връща всички запитвания`, pulled.status === 200 && items.length === 31, `${pulled.status}, ${items.length}`);
  const cursor = String(pulled.json.cursor);
  const seen = await agent("POST", `${LIST}/${uid(FRESH)}/status`, { body: JSON.stringify({ status: "seen" }) });
  check(`${w} агент: смяна на статус на „видяно“`, seen.status === 200 && (seen.json.inquiry as { status: string } | undefined)?.status === "seen", String(seen.status));

  await open(sp, ADMIN_LIST);
  const freshRow = sp.locator("table.ad-list tbody tr", { hasText: "Мария Тестова" });
  check(`${w} списък: продажбите виждат промяната от агента („Видяно“)`, (await freshRow.getAttribute("data-status")) === "seen" && (await freshRow.innerText()).includes("Видяно"));
  const names = await rowNames(sp);
  check(`${w} списък: най-новите първи, 25 на страница`, names.length === 25 && names[0] === "Мария Тестова" && names[1] === "Тест Стая" && names[2] === "Тест Просрочен", names.slice(0, 3).join(", "));
  const lateRow = sp.locator("table.ad-list tbody tr", { hasText: "Тест Просрочен" });
  const lateText = await lateRow.innerText();
  check(`${w} списък: „ново“ след срока от един работен ден е оцветено, по-новото не е`, (await lateRow.getAttribute("data-late")) === "true" && lateText.includes("Просрочено") && (await sp.locator("tr[data-late]").count()) === 1);
  check(`${w} списък: редът показва източник, брой продукти и възраст`, lateText.includes("Продукт") && lateText.includes("1 продукт") && /3 дни/.test(lateText), lateText.replace(/\s+/g, " ").slice(0, 120));
  check(`${w} списък: общият брой и страниците`, (await sp.locator(".ad-count").innerText()).includes("1–25 от 31"));
  await overflow(sp, `${w} списък (продажби)`);
  await shot(sp, `sales-zapitvania-${w}`);

  /* 4. филтри, търсене, страници */
  await sp.getByRole("link", { name: "По-старите" }).click();
  await sp.waitForURL(/p=2/);
  check(`${w} списък: втората страница носи останалите шест`, (await rowNames(sp)).length === 6);
  const count = async (query: string) => {
    await open(sp, `${ADMIN_LIST}?${query}`);
    return rowNames(sp);
  };
  const byStatus = await count("status=new");
  check(`${w} филтър по статус „Ново“`, byStatus.length === 2 && byStatus.includes("Тест Просрочен") && byStatus.includes("Тест Стая"), byStatus.join(", "));
  const bySource = await count("source=visualizer_room");
  check(`${w} филтър по източник „Стая от визуализатора“`, bySource.length === 1 && bySource[0] === "Тест Стая");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Sofia" });
  const byDate = await count(`from=${today}&to=${today}`);
  check(`${w} филтър по дата (днес)`, byDate.includes("Мария Тестова") && !byDate.includes("Тест Просрочен") && byDate.every((n) => !n.startsWith("Тест Пълнеж")), byDate.join(", "));
  // търсенето през самата форма
  await open(sp, ADMIN_LIST);
  await sp.getByLabel("Търсене").fill("0887 123 456");
  await sp.getByRole("button", { name: "Покажи" }).click();
  await sp.waitForURL(/q=/);
  const byPhone = await rowNames(sp);
  check(`${w} търсене по телефон (с интервали и 0)`, byPhone.length === 1 && byPhone[0] === "Мария Тестова", byPhone.join(", "));
  const byName = await count(`q=${encodeURIComponent("просрочен")}`);
  check(`${w} търсене по име`, byName.length === 1 && byName[0] === "Тест Просрочен");
  const byCode = await count(`q=${realCode}`);
  check(`${w} търсене по код на продукт`, byCode.length === 2 && byCode.includes("Тест Просрочен") && byCode.includes("Тест Стая"), byCode.join(", "));
  const none = await count(`q=${encodeURIComponent("няма такова")}`);
  check(`${w} търсене без съвпадения: празно състояние`, none.length === 0 && (await sp.locator(".ad-empty").innerText()).includes("Няма съвпадения"));

  /* 3. ръчна смяна на статус от продажбите */
  await open(sp, `${ADMIN_LIST}/${uid(FRESH)}`);
  const history = sp.locator("[data-status-history]");
  check(`${w} запитване: историята показва агента`, (await history.innerText()).includes("Видяно · Агентът „Сийка“"));
  const options = await sp.getByLabel("Нов статус").locator("option").allInnerTexts();
  check(`${w} запитване: предлагат се само позволените следващи статуси`, options.join("|") === "Изберете|Поето|Приключено", options.join("|"));
  await sp.getByLabel("Нов статус").selectOption("claimed");
  await sp.getByRole("button", { name: "Запиши статуса" }).click();
  await sp.getByRole("status").filter({ hasText: "Записано" }).waitFor();
  await sp.waitForFunction(() => document.querySelector("[data-status-history]")?.textContent?.includes("Поето"));
  const after = await history.innerText();
  check(`${w} запитване: ръчната смяна е в историята със служителя`, after.includes("Поето · Мария Пробна (от панела)"), after.replace(/\s+/g, " ").slice(0, 140));
  check(`${w} запитване: значката вече е „Поето“`, (await sp.locator(".ad-meta [data-site-status]").getAttribute("data-site-status")) === "claimed");
  await overflow(sp, `${w} запитване (продажби)`);
  await shot(sp, `sales-zapitvane-${w}`);

  const next = await agent("GET", `${LIST}?cursor=${cursor}`);
  const changed = ((next.json.items ?? []) as { id: string; status: string; statusHistory: { actor: string }[] }[]).find((i) => i.id === uid(FRESH));
  check(`${w} агент: следващото теглене носи промяната от панела`, next.status === 200 && changed?.status === "claimed" && changed.statusHistory.at(-1)?.actor === "admin:u-sales", `${next.status} ${changed?.status}`);
  const skip = await agent("POST", `${LIST}/${uid(FRESH)}/status`, { body: JSON.stringify({ status: "converted" }) });
  check(`${w} агент: същите правила за двамата (прескачане → 409)`, skip.status === 409 && skip.json.error === "illegal_transition");

  // собственикът довежда до оферта с номер
  await open(op, `${ADMIN_LIST}/${uid(FRESH)}`);
  await op.getByLabel("Нов статус").selectOption("offer_created");
  await op.getByLabel(/Номер на оферта/).fill("OF-2026/15");
  await op.getByRole("button", { name: "Запиши статуса" }).click();
  await op.getByRole("status").filter({ hasText: "Записано" }).waitFor();
  await op.waitForFunction(() => document.querySelector("[data-offer-number]")?.textContent?.includes("OF-2026/15"));
  check(`${w} запитване: номерът на офертата е записан`, (await op.locator("[data-offer-number]").innerText()).includes("OF-2026/15"));
  await open(op, ADMIN_LIST);
  check(`${w} списък: редът показва номера на офертата`, (await op.locator("table.ad-list tbody tr", { hasText: "Мария Тестова" }).innerText()).includes("OF-2026/15"));
  await overflow(op, `${w} списък (собственик)`);
  await shot(op, `owner-zapitvania-${w}`);

  /* 5. текстът на клиента е обикновен текст */
  await open(op, `${ADMIN_LIST}/${uid(OVERDUE)}`);
  const text = op.locator("[data-customer-text]");
  check(`${w} текст от клиента: показан точно както е въведен`, (await text.evaluate((el) => el.textContent)) === hostile);
  check(`${w} текст от клиента: без елементи и без връзки вътре`, (await text.locator("*").count()) === 0);
  check(`${w} текст от клиента: скриптът не се е изпълнил`, (await op.evaluate("window.__m2x")) === undefined);
  check(`${w} текст от клиента: означен като текст от клиента`, (await op.locator("#sh-message").innerText()) === "Текст от клиента");
  const body = await op.locator(".ad-inquiry").innerText();
  check(`${w} запитване: контакт, код, съгласие и предупреждение за чакане`, body.includes("+359885000777") && body.includes("prosrochen@primer.test") && body.includes(realCode) && body.includes("test-v0") && body.includes("Стои „Ново“ повече от един работен ден"));
  const link = op.getByRole("link", { name: "Виж на сайта" });
  const href = (await link.count()) ? await link.first().getAttribute("href") : null;
  check(`${w} запитване: кодът води към публичната страница на варианта`, !!href && href.startsWith("/podove/") && /tsvyat=.*oak-urban/.test(href), String(href));
  check(`${w} запитване: няма цени`, !/цена|€|лв\b/i.test(body));

  /* 5а. номерът за клиента: в детайла, в списъка и в търсенето */
  const noteStore = createLocalInquiryStore(inquiryFile!);
  const lateNumber = (await noteStore.getById(uid(OVERDUE)))!.number;
  check(`${w} номер: детайлът показва номера за клиента (${lateNumber})`, /^Z-\d{4}-\d{6}$/.test(lateNumber) && (await op.locator("#sinq-title [data-inquiry-number]").innerText()) === lateNumber && body.includes("Номер за клиента"));
  const byNumber = await count(`q=${lateNumber}`);
  check(`${w} номер: търсенето по целия номер намира точно това запитване`, byNumber.length === 1 && byNumber[0] === "Тест Просрочен", byNumber.join(", "));
  check(`${w} номер: редът в списъка показва номера`, (await sp.locator("table.ad-list tbody tr [data-inquiry-number]").first().innerText()) === lateNumber);
  const byTail = await count(`q=${lateNumber.slice(-6)}`);
  check(`${w} номер: търсенето по поредната част също го намира`, byTail.includes("Тест Просрочен"), byTail.join(", "));

  /* 5б. имейлите и копието до клиента: без цени; запитване, записано без формата, няма ред за писма */
  const mailBox = op.locator("[data-mail-status]");
  check(`${w} имейли: разделът „Имейли“ е над копието и казва, че няма запис`, (await mailBox.count()) === 1 && (await mailBox.innerText()).includes("Имейли") && (await mailBox.locator("[data-mail-none]").count()) === 1);
  const copyBox = op.locator("[data-customer-copy]");
  const copyText = await copyBox.innerText();
  const copyHtml = (await copyBox.locator("iframe[data-copy-html]").getAttribute("srcdoc")) ?? "";
  check(
    `${w} копие до клиента: преглед с номера, кода и контактите на шоурума; препраща към „Имейли“ за изпращането`,
    copyText.includes("Копие до клиента") && copyText.includes("Дали и кога е изпратено") && copyText.includes(lateNumber) && copyText.includes(realCode) && copyText.includes("Какво следва") && copyText.includes("Телефон:"),
  );
  check(`${w} копие до клиента: няма цени и няма текста на клиента`, !/цена|€|лв\b|EUR|BGN/i.test(copyText + copyHtml) && !copyText.includes("__m2x") && !copyHtml.includes("__m2x"));
  check(`${w} копие до клиента: оформеното писмо е в затворена рамка без скриптове`, (await copyBox.locator("iframe[data-copy-html]").getAttribute("sandbox")) === "" && copyHtml.includes(lateNumber) && !/<script/i.test(copyHtml));

  /* 5в. вътрешна бележка: само в панела, с автор и час; агентът не я получава */
  const noteText = `Проба ${w}: обадих се, ще звънне пак. Вътрешно.`;
  const cursorBeforeNote = (await agent("GET", `${LIST}?limit=200`)).json.cursor as string;
  await op.getByLabel("Нова бележка").fill(noteText);
  await op.getByRole("button", { name: "Добави бележката" }).click();
  await op.getByRole("status").filter({ hasText: "Бележката е добавена" }).waitFor();
  await op.waitForFunction((t) => document.querySelector("[data-notes]")?.textContent?.includes(t), noteText);
  const firstNote = await op.locator("[data-notes] [data-note]").first().innerText();
  const savedNote = (await noteStore.getById(uid(OVERDUE)))!.notes!.at(-1)!;
  check(`${w} бележка: вижда се в панела с автора и часа, най-новата първа`, firstNote.includes(noteText) && / · /.test(firstNote) && savedNote.text === noteText && savedNote.authorId === "u-owner" && !Number.isNaN(Date.parse(savedNote.at)), firstNote.replace(/\s+/g, " ").slice(0, 120));
  check(`${w} бележка: полето е празно след записа`, (await op.getByLabel("Нова бележка").inputValue()) === "");
  await op.getByRole("button", { name: "Добави бележката" }).click();
  await op.getByText("Напишете бележката.").waitFor();
  check(`${w} бележка: празна бележка не се записва`, (await noteStore.getById(uid(OVERDUE)))!.notes!.at(-1)!.id === savedNote.id);
  const afterNote = await agent("GET", `${LIST}?cursor=${cursorBeforeNote}&limit=200`);
  const allForAgent = JSON.stringify((await agent("GET", `${LIST}?limit=200`)).json);
  check(`${w} бележка: агентът не я получава и не тегли запитването наново заради нея`, afterNote.status === 200 && ((afterNote.json.items ?? []) as unknown[]).length === 0 && !allForAgent.includes("Вътрешно") && !/"notes"|authorId/.test(allForAgent) && allForAgent.includes(lateNumber));
  await open(op, "/admin/nastroyki/zhurnal");
  const noteLog = await op.locator(".ad-audit").innerText();
  check(`${w} бележка: в журнала има запис за нея, без текста ѝ`, noteLog.includes("Вътрешни бележки (брой)") && !noteLog.includes("обадих се") && !noteLog.includes("Вътрешно"));
  await open(op, `${ADMIN_LIST}/${uid(OVERDUE)}`);
  await overflow(op, `${w} запитване с бележка и копие`);
  await shot(op, `owner-zapitvane-belezhka-kopie-${w}`);
  await overflow(op, `${w} запитване (собственик)`);
  await shot(op, `owner-zapitvane-${w}`);

  await open(op, `${ADMIN_LIST}/${uid(ROOM)}`);
  const room = await op.locator(".ad-inquiry").innerText();
  check(`${w} запитване от стая: стаята, номерът ѝ и липсващият адрес за споделяне`, room.includes("Хол") && room.includes("room-demo-01") && room.includes("Стаята е запазена само в браузъра на клиента"));
  await shot(op, `owner-zapitvane-staya-${w}`);

  /* 8. отговорник, срок за първа реакция и напомняне */
  const store = createLocalInquiryStore(inquiryFile!);
  const dash = async (page: Page) => {
    await open(page, "/admin");
    const labels = await page.locator("[data-inquiry-counters] .ad-stat-label").allInnerTexts();
    const nums = await page.locator("[data-inquiry-counters] .ad-stat-num").allInnerTexts();
    return Object.fromEntries(labels.map((l, i) => [l, Number(nums[i])])) as Record<string, number>;
  };
  const d0 = await dash(op);
  check(`${w} табло: „Нови без отговорник“ и „Просрочени“ броят истинските запитвания`, d0["Нови без отговорник"] === 2 && d0["Просрочени"] === 1, JSON.stringify(d0));
  check(`${w} табло: просроченото е оцветено, с прага`, (await op.locator("[data-inquiry-counters] a.ad-stat[data-alert]").innerText()).includes("Над един работен ден без реакция"));
  await shot(op, `owner-nachalo-${w}`);
  await op.locator("[data-inquiry-counters] a.ad-stat", { hasText: "Просрочени" }).click();
  await op.waitForURL(/prosrocheni=1/);
  const overdueRows = await rowNames(op);
  check(`${w} напомняне: броячът отваря списъка само с просрочените`, overdueRows.length === 1 && overdueRows[0] === "Тест Просрочен", overdueRows.join(", "));

  // сроковете в картата на запитването
  const targetOf = async (page: Page, n: number) => {
    await open(page, `${ADMIN_LIST}/${uid(n)}`);
    return [await page.locator("dd[data-target]").getAttribute("data-target"), await page.locator("dd[data-target]").innerText()] as const;
  };
  const [tLate, tLateText] = await targetOf(op, OVERDUE);
  const [tMet, tMetText] = await targetOf(op, FRESH);
  const [tWait] = await targetOf(op, ROOM);
  check(`${w} срок за първа реакция: просрочено, реагирано в срок и чакащо`, tLate === "overdue" && tLateText.includes("Срокът мина") && tMet === "met" && tMetText.includes("Реагирано в срок") && tWait === "pending", `${tLate} ${tMet} ${tWait}`);

  // две едновременни „Поеми“ от двама служители
  const beforeAssign = String((await agent("GET", `${LIST}?cursor=${cursor}&limit=200`)).json.cursor);
  const roomUrl = `${ADMIN_LIST}/${uid(ROOM)}`;
  await Promise.all([open(op, roomUrl), open(sp, roomUrl)]);
  const claimBtn = (page: Page) => page.locator(".ad-col-work form.ad-claim button");
  check(`${w} отговорник: свободното запитване има „Поеми“ и за двамата`, (await claimBtn(op).count()) === 1 && (await claimBtn(sp).count()) === 1);
  await Promise.all([claimBtn(op).click(), claimBtn(sp).click()]);
  const assigned = (page: Page) => page.waitForFunction(() => !!document.querySelector("dd[data-assignee]")?.getAttribute("data-assignee"), null, { timeout: 15_000 });
  await Promise.all([assigned(op), assigned(sp)]);
  const shown = await Promise.all([op, sp].map((page) => page.locator("dd[data-assignee]").getAttribute("data-assignee")));
  const room1 = (await store.getById(uid(ROOM)))!;
  check(
    `${w} отговорник: от две едновременни „Поеми“ успява едното; двамата виждат един и същ отговорник`,
    (room1.assignmentHistory ?? []).length === 1 && !!room1.assigneeId && shown[0] === room1.assigneeId && shown[1] === room1.assigneeId,
    `${shown.join(" / ")}, записи: ${(room1.assignmentHistory ?? []).length}`,
  );
  check(`${w} отговорник: поетото вече няма бутон „Поеми“`, (await claimBtn(op).count()) === 0 && (await claimBtn(sp).count()) === 0);
  check(`${w} отговорник: поемането не сменя статуса`, room1.status === "new");

  // „Поеми“ от реда в списъка
  await open(sp, `${ADMIN_LIST}?status=new`);
  const overdueRow = sp.locator("table.ad-list tbody tr", { hasText: "Тест Просрочен" });
  await overdueRow.locator("form.ad-claim button").click();
  await sp.waitForFunction(() => [...document.querySelectorAll("table.ad-list tbody tr")].some((tr) => tr.textContent?.includes("Тест Просрочен") && tr.getAttribute("data-assignee") === "u-sales"), null, { timeout: 15_000 });
  const claimedRow = await overdueRow.innerText();
  check(`${w} списък: „Поеми“ в реда записва отговорника; срокът остава просрочен`, claimedRow.includes("Мария Пробна") && (await overdueRow.getAttribute("data-target")) === "overdue" && claimedRow.includes("срокът мина"), claimedRow.replace(/\s+/g, " ").slice(0, 140));
  await overflow(sp, `${w} списък с отговорник`);
  await shot(sp, `sales-zapitvania-otgovornik-${w}`);
  const mine = await count("otgovornik=me");
  check(`${w} филтър „Моите“`, mine.includes("Тест Просрочен") && mine.every((n) => !n.startsWith("Тест Пълнеж")), mine.join(", "));
  const free = await count("status=active&otgovornik=none");
  check(`${w} филтър „В работа“ без отговорник`, free.length === 1 && free[0] === "Мария Тестова", free.join(", "));

  // собственикът поема с клавиатурата (1440) или с докосване (390), после прехвърля чуждо запитване
  await open(op, `${ADMIN_LIST}/${uid(FRESH)}`);
  if (width >= 700) {
    let reached = false;
    for (let i = 0; i < 80 && !reached; i++) {
      await op.keyboard.press("Tab");
      reached = (await op.evaluate(`(() => { const el = document.activeElement; return !!el && el.tagName === "BUTTON" && !!el.closest("form.ad-claim"); })()`)) as boolean;
    }
    check(`${w} клавиатура: стига до „Поеми“`, reached);
    await op.keyboard.press("Enter");
  } else await claimBtn(op).tap();
  await op.waitForFunction(() => document.querySelector("dd[data-assignee]")?.getAttribute("data-assignee") === "u-owner", null, { timeout: 15_000 });
  check(`${w} отговорник: собственикът пое запитването`, (await op.locator("dd[data-assignee]").innerText()).includes("Елена Примерна"));

  const giveTo = async (value: string) => {
    await op.getByLabel("Дай на").selectOption(value);
    await op.getByRole("button", { name: "Запиши отговорника" }).click();
    await op.waitForFunction((want) => document.querySelector("dd[data-assignee]")?.getAttribute("data-assignee") === want, value, { timeout: 15_000 });
  };
  await open(op, `${ADMIN_LIST}/${uid(OVERDUE)}`);
  const people = await op.getByLabel("Дай на").locator("option").allInnerTexts();
  check(`${w} отговорник: избират се само служителите, които работят по запитвания`, people.join("|") === "Без отговорник|Елена Примерна|Мария Пробна", people.join("|"));
  await giveTo("");
  await giveTo("u-owner");
  await giveTo("u-sales");
  const ownerHistory = await op.locator("[data-status-history]").innerText();
  check(
    `${w} отговорник: всяка смяна е в историята, с този, който я е направил`,
    ownerHistory.includes("Мария Пробна пое запитването") && ownerHistory.includes("Елена Примерна махна отговорника") && ownerHistory.includes("Елена Примерна пое запитването") && ownerHistory.includes("Елена Примерна го даде на Мария Пробна"),
    ownerHistory.replace(/\s+/g, " ").slice(0, 200),
  );
  const late1 = (await store.getById(uid(OVERDUE)))!;
  check(`${w} отговорник: в записа стои admin:<id> за всяка смяна`, (late1.assignmentHistory ?? []).map((a) => a.actor).join(",") === "admin:u-sales,admin:u-owner,admin:u-owner,admin:u-owner" && late1.assigneeId === "u-sales");
  await overflow(op, `${w} запитване с отговорник`);
  await shot(op, `owner-zapitvane-otgovornik-${w}`);

  // агентът не научава за отговорника
  const afterAssign = await agent("GET", `${LIST}?cursor=${beforeAssign}&limit=200`);
  check(`${w} агент: смяната на отговорник не връща запитването при следващото теглене`, afterAssign.status === 200 && ((afterAssign.json.items ?? []) as unknown[]).length === 0, `${afterAssign.status}`);
  const full = await agent("GET", `${LIST}?limit=200`);
  check(`${w} агент: в отговора няма отговорник`, full.status === 200 && !/assignee|assignment|u-sales|u-owner"/.test(JSON.stringify(full.json).replace(/admin:u-(sales|owner)/g, "")));

  // таблото след поемането
  const all = (await store.adminList({ status: "active", limit: 200 })).rows;
  const activeOf = (id: string) => all.filter((r) => r.assigneeId === id).length;
  const d1 = await dash(op);
  check(`${w} табло: няма нови без отговорник; просроченото остава`, d1["Нови без отговорник"] === 0 && d1["Просрочени"] === 1, JSON.stringify(d1));
  const teamCells = await op.locator("[data-team] tbody tr").evaluateAll((rows) => rows.map((tr) => [tr.getAttribute("data-staff"), ...[...tr.querySelectorAll("td")].map((td) => td.textContent?.trim())].join(":")));
  check(`${w} табло: „Екипът“ показва в работа и просрочени за всеки`, teamCells.join(" ") === `u-owner:${activeOf("u-owner")}:0 u-sales:${activeOf("u-sales")}:1` && activeOf("u-owner") + activeOf("u-sales") === 3, teamCells.join(" "));
  const d2 = await dash(sp);
  check(`${w} табло на продажбите: „Моите в работа“`, d2["Моите в работа"] === activeOf("u-sales"), JSON.stringify(d2));
  await sp.locator("[data-inquiry-counters] a.ad-stat", { hasText: "Моите в работа" }).click();
  await sp.waitForURL(/otgovornik=me/);
  check(`${w} табло на продажбите: броячът отваря моите запитвания`, (await rowNames(sp)).length === activeOf("u-sales"));
  await shot(sp, `sales-nachalo-${w}`);

  // старият екран: адресът му пренасочва към единствения списък
  for (const old of ["/admin/zapitvania", "/admin/zapitvania/Z-2026-000101"]) {
    await open(sp, old);
    check(`${w} старият адрес ${old} пренасочва към „Запитвания“`, new URL(sp.url()).pathname === ADMIN_LIST && (await sp.locator("h1").innerText()) === "Запитвания");
  }

  /* журналът */
  await open(op, "/admin/nastroyki/zhurnal");
  const log = await op.locator(".ad-audit").innerText();
  check(`${w} журнал: ръчните смени са записани със служителя`, log.includes("Запитване") && log.includes("Мария Пробна") && log.includes("Поето") && log.includes("OF-2026/15"));
  check(`${w} журнал: смените на отговорника са записани с „преди → след“`, /Отговорник:\s*—\s*→\s*Мария Пробна/.test(log) && /Отговорник:\s*Мария Пробна\s*→\s*—/.test(log), log.replace(/\s+/g, " ").slice(0, 160));
  check(`${w} журнал: записът води към запитването`, (await op.locator(`.ad-audit a[href="${ADMIN_LIST}/${uid(OVERDUE)}"]`).count()) > 0);

  /* 6. състоянието на агента */
  const denied = await agent("POST", STATUS, { body: report(), key: pull });
  check(`${w} състояние: ключът за теглене се отказва`, denied.status === 401 && denied.json.error === "invalid_signature", `${denied.status} ${String(denied.json.error)}`);
  const unknown = await agent("POST", STATUS, { body: report({ customerPhone: "+359885000777" }), key: push });
  check(`${w} състояние: непознато поле се отказва`, unknown.status === 400 && unknown.json.error === "bad_request", `${unknown.status}`);
  await open(op, ADMIN_STATUS);
  check(`${w} състояние: отказаните снимки не са записани`, (await health(op)) === "never");

  // стара снимка направо във файла: така се вижда „не се обажда“ без чакане
  await createLocalAgentStatusStore(statusFile!).record({ ...JSON.parse(report()), receivedAt: ago(0.75), keyId: push.id });
  await open(op, ADMIN_STATUS);
  const offlineText = await op.locator("[data-agent-health]").innerText();
  check(`${w} състояние: „не се обажда“ след 30 минути без снимка`, (await health(op)) === "offline" && offlineText.includes("Не се обажда") && offlineText.includes("45 мин"), offlineText.replace(/\s+/g, " ").slice(0, 120));
  await shot(op, `owner-sastoyanie-ne-se-obazhda-${w}`);

  const pushed = await agent("POST", STATUS, { body: report(), key: push });
  check(`${w} състояние: подписаната снимка е приета`, pushed.status === 200 && pushed.json.ok === true, String(pushed.status));
  await open(op, ADMIN_STATUS);
  const online = await op.locator("main").innerText();
  check(`${w} състояние: „на линия“ с версия, архив и разход`, (await health(op)) === "online" && online.includes("На линия") && online.includes("1.4.2-test") && online.includes("1,25 USD") && online.includes("inquiry_poll"));
  check(`${w} състояние: няма оцветени задачи, когато всички са минали`, (await op.locator("tr[data-job-result=failed]").count()) === 0);
  await shot(op, `owner-sastoyanie-na-linia-${w}`);

  const failed = await agent("POST", STATUS, {
    key: push,
    body: report({ alive: false, errorsSinceLastSnapshot: 3, errorCodes: ["bizzio_timeout"], jobs: [{ name: "inquiry_poll", lastRunAt: ago(0.05), result: "ok" }, { name: "backup", lastRunAt: ago(0.2), result: "failed", errorCode: "disk_full" }] }),
  });
  check(`${w} състояние: снимка с неуспяла задача е приета`, failed.status === 200);
  await open(op, ADMIN_STATUS);
  const bad = await op.locator("main").innerText();
  const badRow = op.locator("tr[data-job-result=failed]");
  check(`${w} състояние: неуспялата задача е оцветена, с кода на грешката`, (await health(op)) === "unwell" && (await badRow.getAttribute("data-late")) === "true" && (await badRow.innerText()).includes("disk_full") && bad.includes("Неуспели задачи: backup") && bad.includes("bizzio_timeout"));
  check(`${w} състояние: кратката история показва трите снимки`, (await op.locator("section[aria-labelledby=ag-history] tbody tr").count()) === 3);
  await overflow(op, `${w} състояние`);
  await shot(op, `owner-sastoyanie-neuspyala-zadacha-${w}`);

  /* 7. права */
  await open(sp, ADMIN_STATUS);
  check(`${w} права: продажбите нямат достъп до състоянието на агента`, (await sp.locator(".ad-denied").count()) === 1 && (await sp.locator("[data-agent-health]").count()) === 0);
  const editor = await ctxFor(browser, "editor", width);
  const ep = await editor.newPage();
  for (const [name, url] of [["списъка", ADMIN_LIST], ["запитването", `${ADMIN_LIST}/${uid(OVERDUE)}`], ["състоянието", ADMIN_STATUS]]) {
    await open(ep, url);
    const page = await ep.locator("main").innerText();
    check(`${w} права: редакторът няма достъп до ${name}`, (await ep.locator(".ad-denied").count()) === 1 && !page.includes("Тест Просрочен") && !page.includes("+359885000777"));
  }
  const menu = async (page: Page) => page.locator("#ad-side").evaluate((el) => el.textContent ?? "");
  check(`${w} меню: собственикът вижда „Запитвания“ и състоянието на агента`, (await menu(op)).includes("Запитвания") && !(await menu(op)).includes("Запитвания от сайта") && (await menu(op)).includes("Състояние на агента"));
  check(`${w} меню: продажбите виждат само „Запитвания“`, (await menu(sp)).includes("Запитвания") && !(await menu(sp)).includes("Състояние на агента") && !(await menu(sp)).includes("Агент"));
  check(`${w} меню: редакторът не вижда раздела`, !(await menu(ep)).includes("Запитвания") && !(await menu(ep)).includes("Състояние на агента"));
  await open(op, "/admin/nastroyki/zhurnal");
  check(`${w} журнал: отказите на редактора са записани`, (await op.locator(".ad-audit").innerText()).includes("Отказан достъп"));

  ownerDone();
  salesDone();
  await owner.close();
  await sales.close();
  await editor.close();
}

async function main() {
  if (!inquiryFile || !statusFile) throw new Error("Задайте INQUIRY_LOCAL_STORE и AGENT_STATUS_LOCAL_STORE (същите файлове като на сървъра).");
  if (!pull.id || !pull.secret || !push.id || !push.secret) throw new Error("Задайте тестовите ключове M2_AGENT_PULL_* и M2_AGENT_PUSH_* (същите като на сървъра).");
  if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) throw new Error("Проверката работи само срещу локален сайт.");
  const { chromium } = await import("playwright");
  mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const width of [1440, 390]) await scenario(browser, width);
  } finally {
    await browser.close();
    rmSync(inquiryFile, { force: true });
    rmSync(statusFile, { force: true });
    seedAdmin();
  }
  const bad = results.filter((r) => !r[1]);
  console.log(`\n${results.length - bad.length} от ${results.length} проверки минаха. Скрийншоти: ${shots}`);
  if (bad.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
