/**
 * Какво точно заема главната нишка при зареждане на страница: запис на Chrome trace с Playwright
 * (390 × 844, процесор ×4 по-бавен) и обобщение на дългите задачи (над 50 ms) с това, което е вътре в тях.
 * Употреба: node scripts/perf-trace.mjs <адрес> [брой=3] [CSS за проба]
 *   третият аргумент вмъква <style> в страницата преди зареждането: бърза проба на идея, преди да се пипа кодът.
 * Изисква продукционна версия на :3100 (виж scripts/perf-lighthouse.mjs).
 */
process.env.PLAYWRIGHT_BROWSERS_PATH ??= "D:/dev-cache/ms-playwright";
process.env.TEMP = process.env.TMP = "D:/dev-cache/tmp";
const { chromium } = await import("playwright");

const url = process.argv[2] ?? "http://localhost:3100/";
const runs = Number.parseInt(process.argv[3] ?? "3", 10);
const tryCss = process.argv[4] ?? "";
const CATS = ["devtools.timeline", "disabled-by-default-devtools.timeline", "loading", "blink.user_timing", "v8.execute"];

async function once() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  if (tryCss)
    await page.route(url, async (route) => {
      const res = await route.fetch();
      await route.fulfill({ response: res, body: (await res.text()).replace("</head>", `<style>${tryCss}</style></head>`) });
    });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const events = [];
  cdp.on("Tracing.dataCollected", (d) => events.push(...d.value));
  await cdp.send("Tracing.start", { categories: CATS.join(","), transferMode: "ReportEvents" });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(2500);
  const done = new Promise((r) => cdp.once("Tracing.tracingComplete", r));
  await cdp.send("Tracing.end");
  await done;
  await browser.close();
  return events;
}

function summarize(events) {
  // главната нишка на страницата: тази с най-много работа в RunTask от renderer процеса с ParseHTML
  const parse = events.find((e) => e.name === "ParseHTML");
  const pid = parse?.pid;
  const tid = parse?.tid;
  const main = events.filter((e) => e.pid === pid && e.tid === tid && e.ph === "X");
  const nav = events.find((e) => e.name === "navigationStart" && e.pid === pid)?.ts ?? main[0].ts;
  const tasks = main.filter((e) => e.name === "RunTask" && e.dur > 50_000).sort((a, b) => a.ts - b.ts);
  const out = [];
  for (const t of tasks) {
    const inside = main.filter((e) => e !== t && e.ts >= t.ts && e.ts + (e.dur ?? 0) <= t.ts + t.dur && e.name !== "RunTask");
    const by = {};
    for (const e of inside) by[e.name] = (by[e.name] ?? 0) + e.dur;
    const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${Math.round(v / 1000)}`);
    const script = inside.find((e) => (e.name === "EvaluateScript" || e.name === "v8.compile" || e.name === "FunctionCall") && e.args?.data?.url)?.args.data.url ?? "";
    const layout = inside.filter((e) => e.name === "Layout").map((e) => `${e.args?.beginData?.dirtyObjects ?? "?"}/${e.args?.beginData?.totalObjects ?? "?"}`).join(",");
    out.push({ at: Math.round((t.ts - nav) / 1000), ms: Math.round(t.dur / 1000), top, script: script.split("/").pop().slice(0, 30), layout });
  }
  const totals = {};
  for (const e of main) if (["Layout", "UpdateLayoutTree", "ParseHTML", "EvaluateScript", "v8.compile", "FunctionCall", "Paint", "PrePaint", "Layerize", "Commit", "ParseAuthorStyleSheet", "Decode Image", "MinorGC", "MajorGC", "RunMicrotasks", "TimerFire", "FireAnimationFrame", "IntersectionObserverController::computeIntersections", "HitTest", "EventDispatch"].includes(e.name)) totals[e.name] = Math.round(((totals[e.name] ?? 0) * 1000 + e.dur) / 1000);
  const tbt = tasks.reduce((n, t) => n + (t.dur / 1000 - 50), 0);
  return { tbt: Math.round(tbt), tasks: out, totals };
}

for (let i = 0; i < runs; i++) {
  const s = summarize(await once());
  console.log(`\n#${i + 1}  блокиране ${s.tbt} ms`);
  console.log("  общо:", Object.entries(s.totals).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", "));
  if (process.env.BRIEF) continue;
  for (const t of s.tasks) console.log(`  ${String(t.at).padStart(5)} ms  ${String(t.ms).padStart(4)} ms  ${t.top.join(", ")}${t.script ? `  [${t.script}]` : ""}${t.layout ? `  layout ${t.layout}` : ""}`);
}
