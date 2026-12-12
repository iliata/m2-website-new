/**
 * Проверка на визуализатора на стая (/vizualizator) в истински браузър: Playwright, Chromium без видеокарта.
 *
 *   PLAYWRIGHT_BROWSERS_PATH=D:/dev-cache/ms-playwright node scripts/check-room-studio.mjs [адрес] [изглед…]
 *
 * Изгледи (по подразбиране всички шест): w320, w375, mobile (390), w768, w1024, desktop (1440). Пример: „desktop mobile“.
 *
 * Сайтът трябва да върви (по подразбиране http://localhost:3000). Снимките за своя снимка са CC0 панорами от
 * Poly Haven, изрязани като кадри от телефон (scripts/visualizer/test-photos.mjs → D:/dev-cache/viz-tests/).
 * Скрийншотите отиват в screenshots/polish/visualizer/. Запитване не се изпраща: проверява се само, че формата
 * получава всички продукти.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const args = process.argv.slice(2);
const origin = args.find((a) => a.startsWith("http")) ?? "http://localhost:3000";
const only = args.filter((a) => !a.startsWith("http"));
const OUT = "screenshots/polish/visualizer";
const PHOTOS = "D:/dev-cache/viz-tests";
await mkdir(OUT, { recursive: true });
/** Комплектите шкаф с умивалник (широки): за двойката умивалник + тоалетна се взима обикновен умивалник */
const SETS = new Set(Object.entries(JSON.parse(readFileSync("data/visualizer/materials.json", "utf8"))).filter(([, v]) => v.set).map(([k]) => k));

/** Какво очакваме от разпознаването: част от снимката, която е под и стена (с толеранс) */
const EXPECT = {
  lounge: { floor: [0.2, 0.4], wall: [0.08, 0.3] },
  empty: { floor: [0.14, 0.34], wall: [0.4, 0.75] },
  kitchen: { floor: [0.12, 0.32], wall: [0.06, 0.3] },
  phone: { floor: [0.26, 0.48], wall: [0.38, 0.68] },
  door: { floor: [0.05, 0.3], wall: [0.3, 0.62] },
};
/**
 * Какво очакваме от поставянето върху своя снимка. door: "free" = на свободна стена, "replace" = на мястото на
 * вратата от снимката, null = няма свободна стена (показва се съобщение). depth = стената е коса и размерът следва дълбочината.
 * pair: false = свободната стена е тясна: до умивалника тоалетна не се побира (показва се съобщение, не се застъпват).
 */
const PLACE = {
  empty: { door: "free", fixture: true },
  phone: { door: "free", fixture: true, depth: true },
  door: { door: "replace", fixture: true },
  kitchen: { door: null, fixture: true, pair: false },
};
/** Холът „lounge“: апликът на лявата стена (част от кадъра) и чиста стена до него */
const SCONCE = { box: [0.17, 0.11, 0.235, 0.21], wall: [0.1, 0.3] };
/** Снимката „door“: светещият аплик под тавана (рамка, стъклото на лявата лампа, чиста стена под него), части от кадъра */
const LAMP = { box: [0.43, 0, 0.67, 0.2], globe: [0.505, 0.045], wall: [0.56, 0.3], bulb: [0.507, 0.058], area: [0.43, 0, 0.58, 0.14] };
/**
 * Стъкленото кълбо на лявата лампа (px при ширина 1600): център и радиус. Около крушката не се гледа (тя остава и
 * без абажура). corr/energy: най-малките съвпадение и сила на шарката в стъклото спрямо снимката (изтрит абажур: съвпадение ~0)
 */
const SHADE = { center: [811, 62], r: 40, bulbClear: 32, corr: 0.15, energy: 0.2 };
/** Холът от снимката „lounge“: място върху дивана, върху раирания стол и върху свободния под (части от кадъра) */
const LOUNGE = { sofa: [0.2, 0.55], chair: [0.56, 0.66], floor: [0.3, 0.93] };

/** Шестте ширини; „desktop“ и „mobile“ пазят старите имена на скрийншотите */
const VIEWS = {
  w320: { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  w375: { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  mobile: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  w768: { viewport: { width: 768, height: 1024 }, hasTouch: true, deviceScaleFactor: 1 },
  w1024: { viewport: { width: 1024, height: 768 } },
  desktop: { viewport: { width: 1440, height: 900 } },
};
/** Снимките за своя снимка по изглед: на 1440 всички пет, на другите трите с врата, санитария и аплик */
const PHOTO_SETS = { desktop: ["lounge", "kitchen", "door", "phone", "empty"], other: ["lounge", "door", "phone"] };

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
  const press = (locator) => (VIEWS[view].hasTouch ? locator.tap() : locator.click());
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
    const status = (await page.locator(".vz-status").first().textContent()) ?? "";
    // при несигурно разпознаване четката е отворена с подсказка (DECISIONS.md № 79); проверява се и се затваря с
    // „Готово“, както би направил човек, за да вървят нататък стъпките за поставянето
    const brushOpened = (await page.locator(".vz-brushbar[data-active]").count()) > 0;
    const uncertain = (await root.getAttribute("data-uncertain")) ?? "";
    // при „по цвят“ и „без под“ студиото води само към ъглите, затова там четката не се отваря
    const auto = await root.getAttribute("data-auto");
    const expectBrush = uncertain !== "" && auto !== "color" && auto !== "noFloor";
    assert.equal(brushOpened, expectBrush, `четката ${brushOpened ? "е отворена" : "не е отворена"}, разпознаване „${auto}“, несигурно: „${uncertain}“`);
    if (brushOpened) {
      assert.ok(status.includes("Не сме сигурни"), `няма подсказка за несигурното разпознаване: ${status}`);
      await press(page.locator(".vz-brushbar[data-active]").getByRole("button", { name: "Готово" }));
    }
    return {
      auto: await root.getAttribute("data-auto"),
      uncertain,
      brushOpened,
      ms: Number(await root.getAttribute("data-seg-ms")),
      floor: Number(await root.getAttribute("data-floor-cover")),
      wall: Number(await root.getAttribute("data-wall-cover")),
      status,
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
  /** Къде стои предметът: ъглите му в px на снимката и каква част от него е върху стена, прозорец/завеса и стара врата */
  const placed = (surface, nth = 0) => page.locator(`.vz-layer[data-surface="${surface}"]`).nth(nth).evaluate((el) => ({
    quad: (el.getAttribute("data-quad") ?? "").split(" ").filter(Boolean).map((c) => c.split(",").map(Number)),
    wall: Number(el.getAttribute("data-on-wall")),
    blocked: Number(el.getAttribute("data-on-blocked")),
    door: Number(el.getAttribute("data-on-door")),
    replace: el.hasAttribute("data-replace"),
  }));
  const search = (text) => page.locator(".vz-search input").fill(text);
  /** Скрива рамката за местене, за да се види самата снимка */
  const clean = (on) => page.evaluate((hide) => {
    document.getElementById("vz-check-clean")?.remove();
    if (!hide) return;
    const style = document.createElement("style");
    style.id = "vz-check-clean";
    style.textContent = ".vz-outline, .vz-box { visibility: hidden !important; }";
    document.head.append(style);
  }, on);
  /** Всички точки в правоъгълник от нарисуваната стая (части от кадъра), в пълната ѝ големина */
  const pixels = ([u0, v0, u1, v1]) => page.evaluate(([a, b, c, d]) => {
    const gl = document.querySelector(".vz-canvas");
    const copy = document.createElement("canvas");
    copy.width = gl.width;
    copy.height = gl.height;
    const ctx = copy.getContext("2d");
    ctx.drawImage(gl, 0, 0);
    const x = Math.round(a * gl.width), y = Math.round(b * gl.height);
    return [...ctx.getImageData(x, y, Math.max(1, Math.round(c * gl.width) - x), Math.max(1, Math.round(d * gl.height) - y)).data];
  }, [u0, v0, u1, v1]);
  return { context, page, errors, press, shot, pageShot, settle, tab, pick, layers, layerNames, sample, openRoom, upload, drag, placed, search, clean, pixels };
}

const dist = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));

const anchor = (quad) => [(quad[2][0] + quad[3][0]) / 2, (quad[2][1] + quad[3][1]) / 2];
/** Каква част от по-малкия от два предмета е покрита от другия (по обхващащите им правоъгълници) */
const shared = (a, b) => {
  const box = (q) => [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))];
  const p = box(a), q = box(b);
  const w = Math.min(p[2], q[2]) - Math.max(p[0], q[0]), h = Math.min(p[3], q[3]) - Math.max(p[1], q[1]);
  return w <= 0 || h <= 0 ? 0 : (w * h) / Math.min((p[2] - p[0]) * (p[3] - p[1]), (q[2] - q[0]) * (q[3] - q[1]));
};
const tall = (quad) => (quad[3][1] - quad[0][1] + quad[2][1] - quad[1][1]) / 2;
/** Предметът е на позволено място: върху стена, не върху прозорец, завеса или чужда врата */
const valid = (at, what, minWall = 0.86) => {
  assert.equal(at.quad.length, 4, `${what}: няма място`);
  assert.ok(at.blocked <= 0.02, `${what} е върху прозорец или завеса (${at.blocked})`);
  if (at.replace) return;
  assert.ok(at.door <= 0.03, `${what} е върху вратата от снимката (${at.door})`);
  assert.ok(at.wall >= minWall, `${what} не е върху стена (${at.wall})`);
};
/** Отвесните ръбове остават почти отвесни, а горният и долният ръб се събират в една посока (перспектива на стената) */
const upright = ([tl, tr, br, bl], what) => {
  const left = bl[1] - tl[1], right = br[1] - tr[1];
  assert.ok(left > 20 && right > 20, `${what}: обърнат или смачкан (${left}, ${right})`);
  assert.ok(Math.abs(tl[0] - bl[0]) < 0.16 * left && Math.abs(tr[0] - br[0]) < 0.16 * right, `${what}: ръбовете не са отвесни`);
  // по-високата страна е по-близката: там и горният ръб е по-високо, и долният е по-ниско
  if (Math.abs(left - right) > 4) assert.ok((left > right) === (bl[1] >= br[1] - 1) && (left > right) === (tl[1] <= tr[1] + 1), `${what}: ръбовете не следват стената`);
};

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
    assert.deepEqual(s.errors, [], `грешки в конзолата: ${s.errors.join(" | ")}`);
  });
  await s.context.close();
}

/** Изрезка около аплика в хола, за да се види отблизо (в px на страницата) */
async function sconceClip(page) {
  const box = await page.locator(".vz-stage").boundingBox();
  const [u0, v0, u1, v1] = SCONCE.box;
  const pad = 0.06;
  return { x: box.x + Math.max(0, u0 - pad) * box.width, y: box.y + Math.max(0, v0 - pad) * box.height, width: (u1 - u0 + 2 * pad) * box.width, height: (v1 - v0 + 2 * pad) * box.height };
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
      const sconce = name === "lounge" ? await s.pixels(SCONCE.box) : null;
      const wallBefore = name === "lounge" ? await s.sample([SCONCE.wall]) : null;
      const lampBefore = name === "door" ? await s.pixels(LAMP.area) : null;
      await s.pick("Стени", name === "phone" ? 2 : 0);
      await s.shot(`12-${name}-wall`);
      if (name === "door") {
        // светещият аплик под тавана: сиянието му е върху новата стена (в нейния цвят), не петно от старата
        assert.equal(await page.locator(".vz-work").getAttribute("data-glow"), "", "сиянието на лампата не е намерено");
        const [globe, plain] = await s.sample([LAMP.globe, LAMP.wall]);
        const lum = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
        assert.ok(lum(globe) > lum(plain) * 1.1, `сиянието не се вижда (${lum(globe).toFixed(0)} срещу ${lum(plain).toFixed(0)})`);
        // сиянието е гладко: пръстени около лявата крушка (вляво и нагоре, без рамото отдолу), след леко размазване
        // на шарката на стената. Близо до крушката яркостта по пръстена е почти еднаква (без петна от старата стена),
        // и пада плавно навън (без ръб)
        const W = await page.locator(".vz-canvas").evaluate((c) => c.width), H = await page.locator(".vz-canvas").evaluate((c) => c.height);
        const area = LAMP.area;
        const px = await s.pixels(area);
        const x0 = Math.round(area[0] * W), bw = Math.round(area[2] * W) - x0, bh = px.length / 4 / bw;
        const at = (x, y) => {
          let sum = 0, c = 0;
          for (let dy = -3; dy <= 3; dy++)
            for (let dx = -3; dx <= 3; dx++) {
              const X = Math.min(bw - 1, Math.max(0, Math.round(x) - x0 + dx)), Y = Math.min(bh - 1, Math.max(0, Math.round(y) + dy));
              const i = (Y * bw + X) * 4;
              sum += lum([px[i], px[i + 1], px[i + 2]]);
              c++;
            }
          return sum / c;
        };
        const cx = LAMP.bulb[0] * W, cy = LAMP.bulb[1] * H, k = W / 1600;
        const rings = [22, 34, 46].map((r) => {
          const v = [];
          for (let a = 150; a <= 300; a += 10) {
            const y = cy + r * k * Math.sin((a * Math.PI) / 180);
            if (y >= 0) v.push(at(cx + r * k * Math.cos((a * Math.PI) / 180), y));
          }
          const m = v.reduce((p, q) => p + q, 0) / v.length;
          return { m, cv: Math.sqrt(v.reduce((p, q) => p + (q - m) ** 2, 0) / v.length) / m };
        });
        assert.ok(rings[0].cv < 0.08, `сиянието е на петна: по пръстена около крушката яркостта се мени с ${(rings[0].cv * 100).toFixed(1)} %`);
        assert.ok(rings[0].m > rings[1].m && rings[1].m > rings[2].m, `сиянието не намалява плавно навън: ${rings.map((r) => r.m.toFixed(0)).join(", ")}`);
        // стъкленият абажур не е изтрит: дребната шарка в кълбото (гравюра, ръб, отблясъци) е същата като на снимката
        // (корелация на разликата от средното 5×5) и остава поне част от силата ѝ. Ако кълбото стане нова стена,
        // шарката изчезва (корелация около 0)
        const hp = (data, x, y) => {
          let m = 0;
          for (let dy = -2; dy <= 2; dy++)
            for (let dx = -2; dx <= 2; dx++) {
              const X = Math.min(bw - 1, Math.max(0, x + dx)), Y = Math.min(bh - 1, Math.max(0, y + dy)), i = (Y * bw + X) * 4;
              m += lum([data[i], data[i + 1], data[i + 2]]) / 25;
            }
          const i = (y * bw + x) * 4;
          return lum([data[i], data[i + 1], data[i + 2]]) - m;
        };
        let sa = 0, sb = 0, sab = 0, saa = 0, sbb = 0, count = 0;
        for (let y = 0; y < bh; y++)
          for (let x = 0; x < bw; x++) {
            const X = (x0 + x + 0.5) / k, Y = (y + 0.5) / k;
            if (Math.hypot(X - SHADE.center[0], Y - SHADE.center[1]) > SHADE.r || Math.hypot(X - LAMP.bulb[0] * 1600, Y - LAMP.bulb[1] * 1200) < SHADE.bulbClear) continue;
            const a = hp(lampBefore, x, y), b = hp(px, x, y);
            sa += a; sb += b; sab += a * b; saa += a * a; sbb += b * b; count++;
          }
        const va = saa / count - (sa / count) ** 2, vb = sbb / count - (sb / count) ** 2;
        const corr = (sab / count - (sa / count) * (sb / count)) / Math.sqrt(va * vb), energy = Math.sqrt(vb / va);
        assert.ok(count > 40 && corr > SHADE.corr && energy > SHADE.energy, `абажурът на лампата е изтрит: шарката в стъклото съвпада с ${corr.toFixed(2)}, сила ${energy.toFixed(2)} (${count} точки)`);
        await page.locator(".vz-stage").scrollIntoViewIfNeeded();
        const box = await page.locator(".vz-stage").boundingBox();
        const [u0, v0, u1, v1] = LAMP.box;
        await page.screenshot({ path: `${OUT}/${view}-12-door-lamp.png`, clip: { x: box.x + u0 * box.width, y: box.y + v0 * box.height, width: (u1 - u0) * box.width, height: (v1 - v0) * box.height } });
        return `сиянието: ${lum(globe).toFixed(0)} срещу стената ${lum(plain).toFixed(0)}; пръстени ${rings.map((r) => `${r.m.toFixed(0)} (±${(r.cv * 100).toFixed(1)} %)`).join(", ")}; абажурът: шарка ${corr.toFixed(2)}, сила ${energy.toFixed(2)}`;
      }
      if (sconce) {
        // аплик на стената: остава същият и рязък пред новата стена, а стената около него е сменена
        const objects = Number(await page.locator(".vz-work").getAttribute("data-wall-objects"));
        assert.ok(objects >= 1, `предмети на стената: ${objects}`);
        const after = await s.pixels(SCONCE.box);
        let same = 0, changed = 0, between = 0;
        for (let i = 0; i < after.length; i += 4) {
          const d = Math.max(Math.abs(after[i] - sconce[i]), Math.abs(after[i + 1] - sconce[i + 1]), Math.abs(after[i + 2] - sconce[i + 2]));
          if (d <= 6) same++;
          else if (d >= 24) changed++;
          else between++;
        }
        const n = after.length / 4;
        assert.ok(same / n > 0.03, `апликът е покрит от новата стена (непипнати ${(same / n).toFixed(3)})`);
        assert.ok(changed / n > 0.4, `стената около аплика не е сменена (${(changed / n).toFixed(3)})`);
        const wallAfter = await s.sample([SCONCE.wall]);
        assert.ok(dist(wallBefore[0], wallAfter[0]) > 8, "стената не е сменена");
        await page.locator(".vz-stage").scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${OUT}/${view}-12-lounge-sconce.png`, clip: await sconceClip(page) });
        return `предмети на стената ${objects}; в рамката на аплика: непипнати ${(same / n).toFixed(2)}, сменени ${(changed / n).toFixed(2)}, преход ${(between / n).toFixed(2)}`;
      }
    });
    if (name !== "lounge") await step(view, `своя снимка „${name}“: врата само върху свободна стена`, async () => {
      const want = PLACE[name];
      await s.pick("Врата", 2);
      if (!want.door) {
        assert.equal(await page.locator('.vz-layer[data-surface="door"]').count(), 0, "вратата е сложена, макар че няма свободна стена");
        const note = await page.locator('[data-testid="vz-no-place"]').innerText();
        assert.ok(note.includes("не намерихме свободна стена за врата"), `съобщението: ${note}`);
        await s.pageShot(`13-${name}-no-door`);
        return "няма свободна стена: показано е съобщение";
      }
      assert.equal(await page.locator('[data-testid="vz-no-place"]').count(), 0, "съобщение „няма място“, а място има");
      assert.equal(await page.locator(".vz-box").count(), 1, "рамка за местене");
      const first = await s.placed("door");
      valid(first, "вратата");
      upright(first.quad, "вратата");
      const text = await page.locator(".vz-options").innerText();
      if (want.door === "replace") {
        assert.ok(first.replace, "новата врата не е на мястото на старата");
        assert.ok(text.includes("на мястото на вратата"), "бележката за смяна на вратата");
      } else {
        assert.ok(!first.replace, "вратата е върху стара врата, каквато няма");
        assert.ok(text.includes("свободна стена"), "бележката „само върху свободна стена“");
      }
      await s.shot(`13-${name}-door-frame`);
      await s.clean(true);
      await s.shot(`13-${name}-door`);
      await s.clean(false);
      // плъзгане наляво, надясно, нагоре и далеч извън стената: вратата остава на позволено място
      const stage = await page.locator(".vz-stage").boundingBox();
      const seen = [first];
      for (const [fx, fy] of [[-0.14, 0], [0.3, 0.05], [0.25, -0.3], [-0.7, 0.2], [0.33, 0]]) {
        await s.drag(page.locator(".vz-box"), fx * stage.width, fy * stage.height);
        await s.settle();
        const now = await s.placed("door");
        valid(now, `вратата след плъзгане (${fx}, ${fy})`);
        upright(now.quad, "вратата след плъзгане");
        seen.push(now);
      }
      const xs = seen.map((p) => anchor(p.quad)[0]);
      const heights = seen.filter((p) => !p.replace).map((p) => tall(p.quad));
      if (want.door === "free") assert.ok(Math.max(...xs) - Math.min(...xs) > 20, "вратата не се мести при плъзгане");
      // на коса стена вратата става по-малка, когато отива по-далеч
      if (want.depth) assert.ok(Math.max(...heights) / Math.min(...heights) > 1.06, `размерът не следва дълбочината (${heights.map((h) => Math.round(h)).join(", ")})`);
      // със стрелките: всяка стъпка е на позволено място
      await page.locator(".vz-box").focus();
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press(i < 3 ? "ArrowRight" : "Shift+ArrowLeft");
        valid(await s.placed("door"), "вратата след стрелка");
      }
      await s.clean(true);
      await s.shot(`13-${name}-door-moved`);
      await s.clean(false);
      return `${want.door === "replace" ? "на мястото на старата врата" : "на свободна стена"}; места x: ${[...new Set(xs.map((x) => Math.round(x)))].join(", ")}; височини: ${[...new Set(heights.map((h) => Math.round(h)))].join(", ")}`;
    });
    if (name !== "lounge") await step(view, `своя снимка „${name}“: умивалник и тоалетна до стена`, async () => {
      const want = PLACE[name];
      const out = [];
      for (const [word, label] of [["умивалник стенен монтаж 55", "умивалникът"], ["тоалетна", "тоалетната"]]) {
        await s.tab("Санитария");
        await s.search(word);
        const before = await page.locator('.vz-layer[data-surface="fixture"]').count();
        // обикновен стенен умивалник: комплектите шкаф с умивалник са по-широки и се проверяват отделно
        const item = page.locator(".vz-list .vz-item").first();
        await item.scrollIntoViewIfNeeded();
        await s.press(item);
        await s.settle();
        const count = await page.locator('.vz-layer[data-surface="fixture"]').count();
        if (!want.fixture) {
          assert.equal(count, before, `${label} е сложен, макар че няма свободна стена`);
          continue;
        }
        if (want.pair === false && out.length) {
          // тясна стена: вторият не се побира до първия → не се слага и се казва защо (не застава върху него)
          assert.equal(count, before, `${label} е сложен, макар че няма място до другия`);
          const note = (await page.locator('[data-testid="vz-no-place"]').allInnerTexts()).join(" ");
          assert.ok(note.includes("заета от продуктите, които сложихте"), `съобщението: „${note}“`);
          out.push(`${label}: няма място до другия, показано е съобщение`);
          continue;
        }
        assert.equal(count, before + 1, `${label} не е сложен: ${await page.locator('[data-testid="vz-no-place"]').allInnerTexts()}`);
        const now = await s.placed("fixture", count - 1);
        valid(now, label, 0.9);
        out.push(`${label} ${Math.round(tall(now.quad))} px`);
        const stage = await page.locator(".vz-stage").boundingBox();
        await s.drag(page.locator(".vz-box"), 0.2 * stage.width, -0.1 * stage.height);
        await s.settle();
        valid(await s.placed("fixture", count - 1), `${label} след плъзгане`, 0.9);
      }
      await s.search("");
      if (want.fixture) {
        // предметите не стъпват един върху друг, нито върху новата врата
        const all = [];
        for (let i = 0; i < (await page.locator('.vz-layer[data-surface="fixture"]').count()); i++) all.push(await s.placed("fixture", i));
        if (await page.locator('.vz-layer[data-surface="door"]').count()) all.push(await s.placed("door"));
        for (let i = 0; i < all.length; i++)
          for (let j = i + 1; j < all.length; j++) assert.ok(shared(all[i].quad, all[j].quad) <= 0.05, `два предмета са един върху друг (${shared(all[i].quad, all[j].quad).toFixed(2)})`);
      }
      await s.clean(true);
      await s.shot(`13-${name}-fixtures`);
      await s.clean(false);
      return out.join("; ");
    });
    if (name === "empty") await step(view, "своя снимка „empty“: комплект шкаф с умивалник се вижда цял и е обяснен", async () => {
      await s.tab("Санитария");
      // стената е заета от умивалника, тоалетната и вратата: тоалетната се маха, за да има място за комплекта
      // (най-тесния, 45 см)
      await s.press(page.locator('.vz-layer[data-surface="fixture"]').nth(1).getByRole("button", { name: "Премахнете" }));
      await s.settle();
      await s.tab("Санитария");
      await s.search("модул 45");
      const items = page.locator(".vz-list .vz-item");
      let at = 0;
      while (!SETS.has(await items.nth(at).getAttribute("data-material"))) at++;
      const id = await items.nth(at).getAttribute("data-material");
      const before = await page.locator('.vz-layer[data-surface="fixture"]').count();
      await items.nth(at).scrollIntoViewIfNeeded();
      await s.press(items.nth(at));
      await s.settle();
      await s.search("");
      assert.equal(await page.locator('.vz-layer[data-surface="fixture"]').count(), before + 1, `комплектът ${id} не е сложен`);
      valid(await s.placed("fixture", before), "комплектът", 0.9);
      assert.equal(await page.locator('[data-testid="vz-set"]').count(), 1, "няма обяснение, че това е комплект");
      await s.clean(true);
      await s.shot(`13-${name}-set`);
      await s.clean(false);
      return id;
    });
    if (PLACE[name]?.fixture) await step(view, `своя снимка „${name}“: санитарията никога не се застъпва`, async () => {
      // всички пробвани тук предмети стоят „долу“ (умивалник, комплект, тоалетна, врата): два от тях не могат да са един
      // над друг, значи участъците им по ширина не се застъпват
      const apart = async (when) => {
        const all = [];
        const n = await page.locator('.vz-layer[data-surface="fixture"]').count();
        for (let i = 0; i < n; i++) all.push(await s.placed("fixture", i));
        if (await page.locator('.vz-layer[data-surface="door"]').count()) all.push(await s.placed("door"));
        const span = (q) => [Math.min(...q.map((p) => p[0])), Math.max(...q.map((p) => p[0]))];
        for (let i = 0; i < all.length; i++)
          for (let j = i + 1; j < all.length; j++) {
            const [a0, a1] = span(all[i].quad), [b0, b1] = span(all[j].quad);
            assert.ok(Math.min(a1, b1) - Math.max(a0, b0) <= 1, `${when}: два предмета са един върху друг или един над друг (${Math.round(Math.min(a1, b1) - Math.max(a0, b0))} px)`);
          }
        return all.length;
      };
      await apart("в началото");
      // добавяме тоалетни, докато стената се напълни: всяка застава на свободно място или се показва ясно съобщение
      await s.tab("Санитария");
      await s.search("тоалетна");
      let added = 0, full = false;
      for (let i = 1; i < 8 && !full; i++) {
        const before = await page.locator('.vz-layer[data-surface="fixture"]').count();
        if (before >= 6) break;
        const item = page.locator(".vz-list .vz-item").nth(i);
        await item.scrollIntoViewIfNeeded();
        await s.press(item);
        await s.settle();
        const count = await page.locator('.vz-layer[data-surface="fixture"]').count();
        if (count > before) added++;
        else {
          const note = (await page.locator('[data-testid="vz-no-place"]').allInnerTexts()).join(" ");
          assert.ok(note.includes("заета от продуктите, които сложихте"), `продуктът не е сложен, а съобщението не обяснява защо: „${note}“`);
          full = true;
        }
        await apart(`след ${i}-та тоалетна`);
      }
      await s.search("");
      // посетителят дърпа последния предмет право върху първия: той застава до него, не върху него
      const count = await page.locator('.vz-layer[data-surface="fixture"]').count();
      const first = await s.placed("fixture", 0), last = await s.placed("fixture", count - 1);
      await s.press(page.locator('.vz-layer[data-surface="fixture"]').nth(count - 1).locator(".vz-layer-main"));
      const ratio = (await page.locator(".vz-stage").boundingBox()).width / (await page.locator(".vz-canvas").evaluate((c) => c.width));
      const ax = (q) => (q[2][0] + q[3][0]) / 2, ay = (q) => (q[2][1] + q[3][1]) / 2;
      await s.drag(page.locator(".vz-box"), (ax(first.quad) - ax(last.quad)) * ratio, (ay(first.quad) - ay(last.quad)) * ratio);
      await s.settle();
      const total = await apart("след плъзгане върху друг предмет");
      // списъкът с продуктите е превъртян: снимката отново цяла под горната лента
      await page.locator(".vz-stage").evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - (document.querySelector("header")?.getBoundingClientRect().height ?? 0)));
      await s.clean(true);
      await s.shot(`13-${name}-full`);
      await s.clean(false);
      return `предмети: ${total}; добавени тоалетни: ${added}; ${full ? "стената се напълни и се показа съобщение" : "стигнат е най-големият брой"}`;
    });
    if (name === "lounge") await step(view, "своя снимка „lounge“: няма свободна стена → съобщение, а не лошо поставяне", async () => {
      await s.pick("Врата", 2);
      assert.equal(await page.locator('.vz-layer[data-surface="door"]').count(), 0, "вратата е сложена върху прозорец, завеса или мебел");
      const door = await page.locator('[data-testid="vz-no-place"]').innerText();
      assert.ok(door.includes("не намерихме свободна стена за врата"), `съобщението: ${door}`);
      await s.pageShot("13-lounge-no-place");
      // тоалетна и умивалник искат стена, която стига до пода; такава на тази снимка не се вижда
      // тоалетна и умивалник искат стена, която стига до пода. На тази снимка такава има само в тясната ивица вляво
      // от дивана (от 2026-12-07 стената се разпознава по-точно и ивицата се вижда): или съобщение, или там.
      const canvasW = await page.locator(".vz-canvas").evaluate((c) => c.width);
      let placed = 0;
      for (const word of ["тоалетна", "умивалник"]) {
        await s.tab("Санитария");
        await s.search(word);
        await s.press(page.locator(".vz-list .vz-item").first());
        await s.settle();
        const quads = await page.locator('.vz-layer[data-surface="fixture"]').evaluateAll((list) => list.map((el) => el.getAttribute("data-quad")));
        placed = quads.length;
        for (const quad of quads) {
          const xs = (quad ?? "").split(" ").map((c) => Number(c.split(",")[0]));
          assert.ok(quad && Math.max(...xs) < canvasW * 0.16, `„${word}“ е сложена извън свободната ивица стена (x до ${Math.max(...xs)} от ${canvasW})`);
        }
      }
      await s.search("");
      if (placed < 2) {
        const fixture = await page.locator('[data-testid="vz-no-place"]').innerText();
        assert.ok(/не намерихме свободна стена за този продукт|не се побира/.test(fixture), `съобщението: ${fixture}`);
      }
      // избор на под след това скрива съобщението
      await s.pick("Под", 4);
      assert.equal(await page.locator('[data-testid="vz-no-place"]').count(), 0, "съобщението остана след друг избор");
    });
  }
  await step(view, "четка и връщане назад", async () => {
    // при несигурно разпознаване четката е вече отворена с подсказка: проверява се и се затваря с „Готово“
    if (await page.locator(".vz-brushbar[data-active]").count()) {
      assert.ok((await page.locator(".vz-work").getAttribute("data-uncertain")), "четката е отворена без несигурно разпознаване");
      assert.ok((await page.locator(".vz-status").first().textContent()).includes("Не сме сигурни"), "няма подсказка за несигурното разпознаване");
      await s.press(page.locator(".vz-brushbar[data-active]").getByRole("button", { name: "Готово" }));
    }
    // бутонът за четката е точно под снимката, без да се отваря нищо друго
    const open = page.locator('[data-testid="vz-brush-open"]');
    assert.equal(await open.count(), 1, "няма бутон „Поправете с четка“ след разпознаването");
    await open.scrollIntoViewIfNeeded();
    const stageBox = await page.locator(".vz-stage").boundingBox();
    const openBox = await open.boundingBox();
    assert.ok(openBox.y - (stageBox.y + stageBox.height) < 160, `бутонът за четката е далеч под снимката (${Math.round(openBox.y - stageBox.y - stageBox.height)} px)`);
    assert.ok(openBox.height >= 40, `бутонът за четката е нисък за пръст (${openBox.height} px)`);
    await s.press(open);
    const bar = page.locator(".vz-brushbar[data-active]");
    assert.equal(await bar.count(), 1, "лентата на четката не се отвори");
    await s.press(bar.getByRole("button", { name: "Под", exact: true }));
    const root = page.locator(".vz-work");
    const before = Number(await root.getAttribute("data-floor-cover"));
    await s.press(bar.getByRole("button", { name: "Изтрийте", exact: true }));
    assert.ok((await page.locator('[data-testid="vz-brush-hint"]').innerText()).includes("не е под"), "няма упътване за изтриването");
    await page.locator(".vz-stage").scrollIntoViewIfNeeded();
    const box = await page.locator(".vz-stage").boundingBox();
    const stroke = async () => {
      await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.9);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.9, { steps: 8 });
      await page.mouse.up();
      await s.settle();
    };
    await stroke();
    assert.equal(await page.locator(".vz-ring:not([hidden])").count(), 1, "кръгчето на четката не се вижда");
    const erased = Number(await root.getAttribute("data-floor-cover"));
    assert.ok(erased < before - 0.005, `изтриването не намали пода (${before} → ${erased})`);
    await s.shot("14-own-brush");
    // дорисуването връща изтритото
    await s.press(bar.getByRole("button", { name: "Дорисувайте", exact: true }));
    await stroke();
    const added = Number(await root.getAttribute("data-floor-cover"));
    assert.ok(added > erased + 0.005, `дорисуването не увеличи пода (${erased} → ${added})`);
    await s.press(bar.getByRole("button", { name: "Върнете назад" }));
    await s.press(bar.getByRole("button", { name: "Върнете назад" }));
    await s.settle();
    const back = Number(await root.getAttribute("data-floor-cover"));
    assert.ok(Math.abs(back - before) < 0.002, `връщането назад (${before} → ${back})`);
    await s.press(bar.getByRole("button", { name: "Готово" }));
    assert.equal(await page.locator(".vz-brushbar[data-active]").count(), 0, "лентата на четката остана отворена след „Готово“");
    return `под ${before} → ${erased} → ${added} → ${back}`;
  });
  await step(view, "своя снимка: запазване и отваряне след презареждане", async () => {
    const names = await s.layerNames();
    const root = page.locator(".vz-work");
    const cover = Number(await root.getAttribute("data-floor-cover"));
    const quads = await page.locator(".vz-layer").evaluateAll((list) => list.map((el) => el.getAttribute("data-quad")));
    assert.ok(quads.filter(Boolean).length >= 2, `преди запазването няма поставени предмети (${quads.filter(Boolean).length})`);
    await s.press(page.getByRole("button", { name: "Запазете стаята" }));
    await page.waitForFunction(() => location.search.includes("proekt="), null, { timeout: 30000 });
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector('.vz-work[data-scene="own"]', { timeout: 60000 });
    await s.settle();
    assert.deepEqual(await s.layerNames(), names);
    const again = Number(await page.locator(".vz-work").getAttribute("data-floor-cover"));
    assert.ok(Math.abs(again - cover) < 0.01, `подът след отваряне ${again}, преди ${cover}`);
    // вратата и санитарията са точно където са били
    assert.deepEqual(await page.locator(".vz-layer").evaluateAll((list) => list.map((el) => el.getAttribute("data-quad"))), quads);
    for (const surface of ["door", "fixture"]) valid(await s.placed(surface), surface === "door" ? "вратата след отваряне" : "санитарията след отваряне", surface === "door" ? 0.86 : 0.9);
    await s.clean(true);
    await s.shot("15-own-restored");
  });
  await step(view, "без грешки в конзолата (своя снимка)", async () => {
    assert.deepEqual(s.errors, [], `грешки в конзолата: ${s.errors.join(" | ")}`);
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
    assert.deepEqual(s.errors, [], `грешки в конзолата: ${s.errors.join(" | ")}`);
  });
  await s.context.close();
}

try {
  for (const view of Object.keys(VIEWS)) {
    if (only.length && !only.includes(view)) continue;
    await sampleRoomFlow(view);
    // последната снимка е с врата и санитария: с нея се проверяват четката и запазването
    await ownPhotoFlow(view, PHOTO_SETS[view] ?? PHOTO_SETS.other);
    await fallbackFlow(view);
  }
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.ok);
for (const view of Object.keys(VIEWS)) {
  const mine = results.filter((r) => r.view === view);
  if (mine.length) console.log(`${view} (${VIEWS[view].viewport.width} px): ${mine.filter((r) => r.ok).length} от ${mine.length}`);
}
console.log(`\n${results.length - failed.length} от ${results.length} проверки минаха.`);
process.exit(failed.length ? 1 : 0);
