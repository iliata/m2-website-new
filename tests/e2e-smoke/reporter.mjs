import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

export default class SmokeReporter {
  started = 0;
  results = [];

  onBegin() { this.started = performance.now(); }

  onTestEnd(test, result) {
    const data = result.attachments.find(({ name }) => name === "offline-observations");
    const observations = data?.body ? JSON.parse(data.body.toString("utf8")) : { pages: [], filteredConsole: [] };
    const unexpected = Object.values(observations.unexpected ?? {}).some((entries) => entries.length > 0);
    const status = unexpected ? "FAIL"
      : result.status === "failed" && test.expectedStatus === "failed" ? "EXPECTED FAIL"
      : result.status === "passed" && test.expectedStatus === "passed" ? "PASS"
      : result.status === "skipped" ? "NOT RUN" : "FAIL";
    this.results.push({
      journey: test.title, viewport: test.parent.project()?.name, status, durationMs: result.duration,
      reasons: test.annotations.map(({ description }) => description).filter(Boolean),
      errors: result.errors.map(({ message }) => message?.replace(/\x1b\[[0-9;]*m/g, "")),
      ...observations,
    });
  }

  async onEnd(result) {
    const folder = resolve("reports/e2e-smoke");
    const domains = new Map();
    const pages = new Map();
    const productAltIssues = new Map();
    for (const test of this.results) for (const [page, count] of Object.entries(test.productAltIssues ?? {})) {
      const key = JSON.stringify([test.viewport, page]);
      productAltIssues.set(key, Math.max(count, productAltIssues.get(key) ?? 0));
    }
    for (const test of this.results) for (const { page, domain, kind, count } of test.pages) {
      domains.set(domain, (domains.get(domain) ?? 0) + count);
      const key = JSON.stringify([test.viewport, page, domain, kind]);
      pages.set(key, (pages.get(key) ?? 0) + count);
    }
    const byPage = [...pages].map(([key, count]) => {
      const [viewport, page, domain, kind] = JSON.parse(key);
      return { viewport, page, domain, kind, count };
    }).sort((a, b) => a.page.localeCompare(b.page) || a.viewport.localeCompare(b.viewport));
    const durationMs = Math.round(performance.now() - this.started);
    const status = this.results.some((test) => test.status === "FAIL") ? "failed" : result.status;
    const productAltIssuesByPage = [...productAltIssues].map(([key, count]) => {
      const [viewport, page] = JSON.parse(key);
      return { viewport, page, count };
    }).sort((a, b) => a.page.localeCompare(b.page) || a.viewport.localeCompare(b.viewport));
    const report = { status, durationMs, domains: Object.fromEntries([...domains].sort()), byPage, productAltIssuesByPage, tests: this.results };
    const escape = (value) => String(value).replace(/[|\r\n]/g, " ");
    const lines = [
      "# E2E smoke · blocked requests", "",
      `Run status: ${status}. Duration: ${(durationMs / 1000).toFixed(1)} s.`, "",
      "| Domain | Blocked attempts |", "| --- | ---: |",
      ...Object.entries(report.domains).map(([domain, count]) => `| ${domain} | ${count} |`),
      "", "| Viewport | Page | Domain | Kind | Count |", "| --- | --- | --- | --- | ---: |",
      ...byPage.map((row) => `| ${row.viewport} | ${escape(row.page)} | ${row.domain} | ${row.kind} | ${row.count} |`),
      "", "## Product image accessibility issues", "",
      ...(productAltIssuesByPage.length ? [
        "| Viewport | Page | Largest observed count |", "| --- | --- | ---: |",
        ...productAltIssuesByPage.map((row) => `| ${row.viewport} | ${escape(row.page)} | ${row.count} |`),
      ] : ["None observed."]),
      "", "## Journeys", "", "| Viewport | Journey | Status | Time (ms) | Reason |", "| --- | --- | --- | ---: | --- |",
      ...this.results.map((row) => `| ${row.viewport} | ${escape(row.journey)} | ${row.status} | ${row.durationMs} | ${escape(row.reasons.join("; "))} |`),
    ];
    await mkdir(folder, { recursive: true });
    await Promise.all([
      writeFile(resolve(folder, "network.json"), JSON.stringify(report, null, 2) + "\n"),
      writeFile(resolve(folder, "network.md"), lines.join("\n") + "\n"),
    ]);
    return { status };
  }
}
