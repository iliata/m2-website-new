/**
 * Проверка на визуализатора на стая (/vizualizator) в истински браузър: Playwright, Chromium без видеокарта.
 *
 *   PLAYWRIGHT_BROWSERS_PATH=D:/dev-cache/ms-playwright node scripts/check-room-studio.mjs [адрес] [desktop|mobile]
 *
 * Сайтът трябва да върви (по подразбиране http://localhost:3000). Снимките за своя снимка са CC0 панорами от
 * Poly Haven, изрязани като кадри от телефон (scripts/visualizer/test-photos.mjs → D:/dev-cache/viz-tests/).
 * Скрийншотите отиват в screenshots/polish/visualizer/. Запитване не се изпраща: проверява се само, че формата
 * получава всички продукти.
 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const args = process.argv.slice(2);
const origin = args.find((a) => a.startsWith("http")) ?? "http://localhost:3000";
const only = args.find((a) => a === "desktop" || a === "mobile");
const OUT = "screenshots/polish/visualizer";
const PHOTOS = "D:/dev-cache/viz-tests";
await mkdir(OUT, { recursive: true });

/** Какво очакваме от разпознаването: част от снимката, която е под и стена (с толеранс) */
const EXPECT = {
  lounge: { floor: [0.2, 0.4], wall: [0.08, 0.3] },
  empty: { floor: [0.14, 0.34], wall: [0.4, 0.75] },
  kitchen: { floor: [0.12, 0.32], wall: [0.06, 0.3] },
  phone: { floor: [0.26, 0.48], wall: [0.38, 0.68] },
};
/** Холът от снимката „lounge“: място върху дивана, върху раирания стол и върху свободния под (части от кадъра) */
const LOUNGE = { sofa: [0.2, 0.55], chair: [0.56, 0.66], floor: [0.3, 0.93] };

const VIEWS = {
  desktop: { viewport: { width: 1440, height: 900 } },
  mobile: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
};

const results = [];
const record = (view, name, ok, detail = "") => {
  results.push({ view, name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  [${view}] ${name}${detail ? `  — ${detail}` : ""}`);
};

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

async function session(view, options = {}) {
  const context = await browser.newContext(VIEWS[view]);
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    // умишлено спрените заявки в проверката „моделът не се сваля“ не са грешка на сайта
    if (options.blockModel && /ERR_FAILED|Failed to load resource|seg/i.test(text)) return;
    errors.push(text);
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  if (options.blockModel) await page.route("**/visualizer/seg/**", (route) => route.abort());
  const press = (locator) => (view === "mobile" ? locator.tap() : locator.click());
  const shot = (name) => page.locator(".vz-stage").screenshot({ path: `${OUT}/${view}-${name}.png` });
  const pageShot = (name) => page.screenshot({ path: `${OUT}/${view}-${name}.png` });
  const settle = async () => {
    await page.waitForFunction(() => !document.querySelector(".vz-busy") && (document.querySelector(".vz-work")?.getAttribute("data-pending") ?? "0") === "0", null, { timeout: 180000 });
    await page.waitForTimeout(700);
  };
  const tab = (name) => press(page.locator(".vz-tabs").getByRole("button", { name, exact: true }));
  const pick = async (surface, index = 0) => {
    await tab(surface);
    const item = page.locator(".vz-list .vz-item").nth(index);
    await item.scrollIntoViewIfNeeded();
    const id = await item.getAttribute("data-material");
    await press(item);
    await settle();
    return id;
  };
  const layers = () => page.locator(".vz-layer");
  const layerNames = () => page.locator(".vz-layer-name").allTextContents();
  /** Средният цвят в малки квадратчета от нарисуваната стая: [[u, v], …] → [[r, g, b], …] */
  const sample = (points) => page.evaluate((pts) => {
    const gl = document.querySelector(".vz-canvas");
    const c = document.createElement("canvas");
    c.width = 400;
    c.height = Math.round((400 * gl.height) / gl.width);
    const ctx = c.getContext("2d");
    ctx.drawImage(gl, 0, 0, c.width, c.height);
    return pts.map(([u, v]) => {
      const d = ctx.getImageData(Math.round(u * c.width) - 5, Math.round(v * c.height) - 5, 10, 10).data;
      const m = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) m[k] += d[i + k] / 100;
      return m;
    });
  }, points);
  const openRoom = async (id) => {
    await page.goto(`${origin}/vizualizator`, { waitUntil: "networkidle" });
    await press(page.locator(`[data-room="${id}"]`));
    await page.waitForSelector(".vz-work", { timeout: 60000 });
    await settle();
  };
  const upload = async (name) => {
    await page.goto(`${origin}/vizualizator`, { waitUntil: "networkidle" });
    await page.locator('[data-testid="vz-upload"]').setInputFiles(`${PHOTOS}/${name}.jpg`);
    await page.waitForSelector(".vz-work", { timeout: 240000 });
    await settle();
    const root = page.locator(".vz-work");
    return {
      auto: await root.getAttribute("data-auto"),
      ms: Number(await root.getAttribute("data-seg-ms")),
      floor: Number(await root.getAttribute("data-floor-cover")),
      wall: Number(await root.getAttribute("data-wall-cover")),
      status: (await page.locator(".vz-status").first().textContent()) ?? "",
    };
  };
  const drag = async (locator, dx, dy) => {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 });
    await page.mouse.move(x + dx, y + dy, { steps: 4 });
    await page.mouse.up();
  };
  return { context, page, errors, press, shot, pageShot, settle, tab, pick, layers, layerNames, sample, openRoom, upload, drag };
}

const dist = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));

async function step(view, name, run) {
  try {
    const detail = await run();
    record(view, name, true, detail ?? "");
  } catch (error) {
    record(view, name, false, String(error.message ?? error).split("\n")[0].slice(0, 220));
  }
}

async function sampleRoomFlow(view) {
  const s = await session(view);
  const { page } = s;
  let projectId = "";
  await step(view, "началната страница", async () => {
    await page.goto(`${origin}/vizualizator`, { waitUntil: "networkidle" });
    assert.equal(await page.locator("[data-room]").count() >= 3, true, "примерните стаи");
    assert.equal(await page.locator('[data-testid="vz-upload"]').count(), 1);
    await s.pageShot("01-start");
  });
  await step(view, "хол: под, стена и врата", async () => {
    await s.openRoom("hol");
    const before = await s.sample([[0.5, 0.92], [0.5, 0.2], [0.74, 0.4]]);
    await s.pick("Под", 9);
    await s.pick("Стени", 1);
    await s.pick("Врата", 3);
    await s.shot("02-hol");
    assert.equal(await s.layers().count(), 3);
    const after = await s.sample([[0.5, 0.92], [0.5, 0.2], [0.74, 0.4]]);
    assert.ok(dist(before[0], after[0]) > 6, "подът се променя");
    assert.ok(dist(before[1], after[1]) > 6, "стената се променя");
    assert.ok(dist(before[2], after[2]) > 6, "вратата се променя");
    await s.pageShot("02-hol-page");
  });
  await step(view, "баня: под, стени, врата и санитария в списъка", async () => {
    await s.openRoom("banya");
    await s.shot("03-banya-before");
    await s.pick("Под", 2);
    await s.pick("Стени", 0);
    await s.pick("Врата", 5);
    await s.tab("Санитария");
    await page.locator(".vz-search input").fill("мивка");
    await page.waitForTimeout(300);
    const basin = page.locator(".vz-list .vz-item").first();
    await s.press(basin);
    await s.settle();
    const kinds = await page.locator(".vz-layer").evaluateAll((els) => els.map((el) => el.getAttribute("data-surface")));
    assert.deepEqual([...kinds].sort(), ["door", "fixture", "floor", "wall"]);
    await s.shot("04-banya-all");
    return (await s.layerNames()).join(" | ");
  });
  await step(view, "смяна на продукт", async () => {
    const names = await s.layerNames();
    await s.press(page.locator('.vz-layer[data-surface="floor"]').getByRole("button", { name: "Сменете" }));
    await page.waitForTimeout(500);
    const item = page.locator(".vz-list .vz-item").nth(7);
    await item.scrollIntoViewIfNeeded();
    await s.press(item);
    await s.settle();
    const next = await s.layerNames();
    assert.equal(next.length, names.length, "броят остава същият");
    assert.notEqual(next.join("|"), names.join("|"), "името на пода се сменя");
    await s.shot("05-banya-replaced");
  });
  await step(view, "премахване на продукт", async () => {
    const count = await s.layers().count();
    await s.press(page.locator('.vz-layer[data-surface="door"]').getByRole("button", { name: "Премахнете" }));
    await s.settle();
    assert.equal(await s.layers().count(), count - 1);
    assert.equal(await page.locator('.vz-layer[data-surface="door"]').count(), 0);
  });
  await step(view, "преди и след", async () => {
    const points = [[0.2, 0.92], [0.8, 0.92]];
    const full = await s.sample(points);
    await page.locator(".vz-compare input").fill("50");
    await page.waitForTimeout(400);
    const half = await s.sample(points);
    assert.ok(dist(full[0], half[0]) > 5, "вляво е стаята преди");
    assert.ok(dist(full[1], half[1]) < 3, "вдясно остава новото");
    await s.shot("06-banya-compare");
    await page.locator(".vz-compare input").fill("0");
    await page.waitForTimeout(300);
  });
  await step(view, "запазване и отваряне след презареждане", async () => {
    const names = await s.layerNames();
    const colours = await s.sample([[0.3, 0.92], [0.5, 0.1]]);
    await s.press(page.getByRole("button", { name: "Запазете стаята" }));
    await page.waitForFunction(() => location.search.includes("proekt="), null, { timeout: 20000 });
    projectId = new URL(page.url()).searchParams.get("proekt");
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector(".vz-work", { timeout: 60000 });
    await s.settle();
    assert.deepEqual(await s.layerNames(), names, "същите продукти");
    const again = await s.sample([[0.3, 0.92], [0.5, 0.1]]);
    assert.ok(dist(colours[0], again[0]) < 6 && dist(colours[1], again[1]) < 6, "същата картина");
    return `стая ${projectId}`;
  });
  await step(view, "запитване за всички продукти", async () => {
    const names = await s.layerNames();
    await s.press(page.getByRole("button", { name: "Изпратете запитване за всичко" }));
    await page.waitForURL(/\/moyata-staya\?staya=/, { timeout: 30000 });
    await page.waitForLoadState("networkidle");
    const text = await page.locator("main").innerText();
    for (const name of names) assert.ok(text.includes(name), `в запитването липсва „${name}“`);
    assert.ok((await page.locator("form").count()) > 0, "формата за запитване");
    await s.pageShot("07-inquiry");
    return `${names.length} продукта`;
  });
  await step(view, "стари адреси", async () => {
    await page.goto(`${origin}/vizualizator/pretsizen-pod?staya=hol`, { waitUntil: "networkidle" });
    assert.ok(new URL(page.url()).pathname === "/vizualizator", "пренасочване");
    await page.waitForSelector('.vz-work[data-scene="hol"]', { timeout: 60000 });
    const id = await s.pick("Под", 2);
    await page.goto(`${origin}/vizualizator/pretsizen-pod?staya=hol&pod=${id}`, { waitUntil: "networkidle" });
    await page.waitForSelector('.vz-layer[data-surface="floor"]', { timeout: 60000 });
    await page.goto(`${origin}/vizualizator?material=${id}#snimka`, { waitUntil: "networkidle" });
    await page.waitForSelector('.vz-layer[data-surface="floor"]', { timeout: 60000 });
  });
  await step(view, "без грешки в конзолата (примерни стаи)", async () => {
    assert.deepEqual(s.errors, []);
  });
  await s.context.close();
}

async function ownPhotoFlow(view, photos) {
  const s = await session(view);
  const { page } = s;
  for (const name of photos) {
    if (!existsSync(`${PHOTOS}/${name}.jpg`)) {
      record(view, `своя снимка „${name}“`, false, "липсва снимката (scripts/visualizer/test-photos.mjs)");
      continue;
    }
    await step(view, `своя снимка „${name}“: разпознаване`, async () => {
      const found = await s.upload(name);
      assert.equal(found.auto, "model", `разпознаването е „${found.auto}“: ${found.status}`);
      const want = EXPECT[name];
      assert.ok(found.floor >= want.floor[0] && found.floor <= want.floor[1], `под ${found.floor}, очаквано ${want.floor}`);
      assert.ok(found.wall >= want.wall[0] && found.wall <= want.wall[1], `стени ${found.wall}, очаквано ${want.wall}`);
      await s.shot(`10-${name}-photo`);
      return `под ${found.floor}, стени ${found.wall}, моделът ${found.ms} ms`;
    });
    await step(view, `своя снимка „${name}“: под и стени`, async () => {
      const points = name === "lounge" ? [LOUNGE.sofa, LOUNGE.chair, LOUNGE.floor] : name === "kitchen" ? [[0.45, 0.62]] : [[0.5, 0.95]];
      const before = await s.sample(points);
      await s.pick("Под", name === "kitchen" ? 9 : 3);
      const after = await s.sample(points);
      await s.shot(`11-${name}-floor`);
      if (name === "lounge") {
        assert.ok(dist(before[0], after[0]) < 4, `диванът е пипнат (${dist(before[0], after[0]).toFixed(1)})`);
        assert.ok(dist(before[1], after[1]) < 4, `столът е пипнат (${dist(before[1], after[1]).toFixed(1)})`);
        assert.ok(dist(before[2], after[2]) > 6, "подът не е сменен");
      } else assert.ok(dist(before[0], after[0]) > 4, "подът не е сменен");
      await s.pick("Стени", name === "phone" ? 2 : 0);
      await s.shot(`12-${name}-wall`);
    });
  }
  await step(view, "своя снимка: врата и санитария (приблизително)", async () => {
    await s.pick("Врата", 2);
    assert.ok((await page.locator(".vz-box").count()) === 1, "рамка за местене");
    const text = await page.locator(".vz-options").innerText();
    assert.ok(text.includes("приблизителни"), "бележката „приблизително“");
    await s.drag(page.locator(".vz-box"), -40, 10);
    await s.pick("Санитария", 1);
    await s.shot("13-own-door-fixture");
  });
  await step(view, "четка и връщане назад", async () => {
    await s.press(page.locator(".vz-fix summary"));
    await s.press(page.locator(".vz-fix").getByRole("button", { name: "Под", exact: true }));
    const root = page.locator(".vz-work");
    const before = Number(await root.getAttribute("data-floor-cover"));
    await s.press(page.locator(".vz-fix").getByRole("button", { name: "Изтрийте", exact: true }));
    const stage = await page.locator(".vz-stage").boundingBox();
    await page.locator(".vz-stage").scrollIntoViewIfNeeded();
    const box = await page.locator(".vz-stage").boundingBox();
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.9);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.9, { steps: 8 });
    await page.mouse.up();
    await s.settle();
    const erased = Number(await root.getAttribute("data-floor-cover"));
    assert.ok(erased < before - 0.005, `изтриването не намали пода (${before} → ${erased})`);
    await s.shot("14-own-brush");
    await s.press(page.locator(".vz-fix").getByRole("button", { name: "Върнете назад" }));
    await s.settle();
    const back = Number(await root.getAttribute("data-floor-cover"));
    assert.ok(Math.abs(back - before) < 0.002, `връщането назад (${before} → ${back})`);
    await s.press(page.locator(".vz-fix").getByRole("button", { name: "Готово" }));
    return `под ${before} → ${erased} → ${back}; ${stage ? "" : ""}`.trim();
  });
  await step(view, "своя снимка: запазване и отваряне след презареждане", async () => {
    const names = await s.layerNames();
    const root = page.locator(".vz-work");
    const cover = Number(await root.getAttribute("data-floor-cover"));
    await s.press(page.getByRole("button", { name: "Запазете стаята" }));
    await page.waitForFunction(() => location.search.includes("proekt="), null, { timeout: 30000 });
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector('.vz-work[data-scene="own"]', { timeout: 60000 });
    await s.settle();
    assert.deepEqual(await s.layerNames(), names);
    const again = Number(await page.locator(".vz-work").getAttribute("data-floor-cover"));
    assert.ok(Math.abs(again - cover) < 0.01, `подът след отваряне ${again}, преди ${cover}`);
    await s.shot("15-own-restored");
  });
  await step(view, "без грешки в конзолата (своя снимка)", async () => {
    assert.deepEqual(s.errors, []);
  });
  await s.context.close();
}

async function fallbackFlow(view) {
  const s = await session(view, { blockModel: true });
  const { page } = s;
  await step(view, "моделът не се сваля: намиране по цвят", async () => {
    const found = await s.upload("empty");
    assert.equal(found.auto, "color");
    assert.ok(found.status.includes("по цвят"), found.status);
    assert.ok(found.floor > 0.03, `под ${found.floor}`);
    await s.pick("Под", 3);
    await s.shot("20-fallback-color");
    return `под ${found.floor}`;
  });
  await step(view, "ръчно посочване на ъглите", async () => {
    if (!(await page.locator(".vz-fix[open]").count())) await s.press(page.locator(".vz-fix summary"));
    await s.press(page.locator(".vz-fix").getByRole("button", { name: "Посочете ъглите на пода" }));
    assert.equal(await page.locator(".vz-handle").count(), 4);
    await s.drag(page.locator(".vz-handle").nth(0), -30, -20);
    await s.drag(page.locator(".vz-handle").nth(1), 30, -20);
    await s.shot("21-fallback-corners");
    await page.locator(".vz-dim input").nth(0).fill("3,5");
    await page.locator(".vz-dim input").nth(1).fill("2");
    await s.press(page.locator(".vz-fix").getByRole("button", { name: "Приложете" }));
    await s.settle();
    assert.equal(await page.locator(".vz-handle").count(), 0);
    const cover = Number(await page.locator(".vz-work").getAttribute("data-floor-cover"));
    assert.ok(cover > 0.03, `под ${cover}`);
    assert.equal(await page.locator('.vz-layer[data-surface="floor"]').count(), 1);
    await s.shot("22-fallback-applied");
    return `под ${cover}`;
  });
  await step(view, "без грешки в конзолата (без модела)", async () => {
    assert.deepEqual(s.errors, []);
  });
  await s.context.close();
}

try {
  for (const view of ["desktop", "mobile"]) {
    if (only && only !== view) continue;
    await sampleRoomFlow(view);
    await ownPhotoFlow(view, view === "desktop" ? ["empty", "kitchen", "phone", "lounge"] : ["phone", "lounge"]);
    await fallbackFlow(view);
  }
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} от ${results.length} проверки минаха.`);
process.exit(failed.length ? 1 : 0);
