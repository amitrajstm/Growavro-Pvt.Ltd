import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const DEFAULT_ROUTES = [
  "/",
  "/services",
  "/services/website-development",
  "/projects",
  "/blog",
  "/about",
  "/industries",
  "/solutions",
  "/contact",
  "/get-quote",
  "/privacy-policy",
  "/terms-and-conditions",
  "/cookie-policy",
  "/login",
  "/signup",
  "/admin/login",
  "/client/login",
];

function getArg(name) {
  const prefix = `--${name}=`;
  return process.argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length);
}

const baseUrl = (
  getArg("base-url") ??
  process.env.AUDIT_BASE_URL ??
  "http://127.0.0.1:3000"
).replace(/\/$/, "");
const outputPath = getArg("out");
const routes = (getArg("routes")?.split(",") ?? DEFAULT_ROUTES)
  .map((route) => route.trim())
  .filter(Boolean);

function fullUrl(route) {
  return `${baseUrl}${route.startsWith("/") ? route : `/${route}`}`;
}

function bytesFromResource(entry) {
  return entry.transferSize || entry.encodedBodySize || 0;
}

function formatMs(value) {
  return typeof value === "number" && Number.isFinite(value) ? String(Math.round(value)) : "n/a";
}

function formatBytes(bytes) {
  return `${(bytes / 1024).toFixed(1)} kB`;
}

function markdownEscape(value) {
  return String(value).replaceAll("|", "\\|").replace(/\s+/g, " ").trim();
}

async function measureRoute(page, route) {
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  const onConsole = (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  };
  const onPageError = (error) => pageErrors.push(error.message);
  const onRequestFailed = (request) => {
    failedRequests.push(
      `${request.method()} ${request.url()} ${request.failure()?.errorText ?? ""}`,
    );
  };

  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("requestfailed", onRequestFailed);

  let response;
  let htmlBytes = 0;
  try {
    response = await page.goto(fullUrl(route), { waitUntil: "networkidle", timeout: 45_000 });
    if (response) {
      htmlBytes = (await response.body()).length;
    }
    await page.waitForTimeout(1200);
  } finally {
    page.off("console", onConsole);
    page.off("pageerror", onPageError);
    page.off("requestfailed", onRequestFailed);
  }

  const browserMetrics = await page.evaluate(() => {
    const navigation = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");
    const vitals = window.__phase3gVitals ?? {};
    const jsBytes = resources
      .filter((entry) => entry.initiatorType === "script" || entry.name.includes(".js"))
      .reduce((sum, entry) => sum + (entry.transferSize || entry.encodedBodySize || 0), 0);
    const cssBytes = resources
      .filter(
        (entry) =>
          entry.initiatorType === "css" ||
          entry.initiatorType === "link" ||
          entry.name.includes(".css"),
      )
      .reduce((sum, entry) => sum + (entry.transferSize || entry.encodedBodySize || 0), 0);

    return {
      requestCount: resources.length + 1,
      responseTimeMs: navigation ? navigation.responseEnd - navigation.startTime : null,
      ttfbMs: navigation ? navigation.responseStart - navigation.startTime : null,
      jsBytes,
      cssBytes,
      fcpMs: vitals.fcp ?? null,
      lcpMs: vitals.lcp ?? null,
      cls: vitals.cls ?? null,
    };
  });

  return {
    route,
    finalUrl: page.url(),
    status: response?.status() ?? 0,
    htmlBytes,
    consoleErrors,
    pageErrors,
    failedRequests,
    ...browserMetrics,
  };
}

function renderMarkdown(results) {
  const generatedAt = new Date().toISOString();
  const lines = [
    "# Growavro Phase 3G Performance Baseline",
    "",
    `Generated: ${generatedAt}`,
    `Base URL: ${baseUrl}`,
    "Environment: local production-like Vite preview unless noted otherwise.",
    "Device profile: Playwright Chromium default desktop viewport.",
    "",
    "INP is not reported because this audit does not perform representative user interactions.",
    "Lighthouse scores are intentionally not fabricated here; run Lighthouse separately for scorecards.",
    "",
    "| Route | Status | TTFB | HTML response | JS transfer | CSS transfer | Requests | FCP | LCP | CLS | Console/Page/Network issues |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
  ];

  for (const result of results) {
    const issueCount =
      result.consoleErrors.length + result.pageErrors.length + result.failedRequests.length;
    lines.push(
      `| ${markdownEscape(result.route)} | ${result.status} | ${formatMs(result.ttfbMs)} ms | ${formatMs(
        result.responseTimeMs,
      )} ms / ${formatBytes(result.htmlBytes)} | ${formatBytes(result.jsBytes)} | ${formatBytes(
        result.cssBytes,
      )} | ${result.requestCount} | ${formatMs(result.fcpMs)} ms | ${formatMs(
        result.lcpMs,
      )} ms | ${typeof result.cls === "number" ? result.cls.toFixed(3) : "n/a"} | ${issueCount} |`,
    );
  }

  lines.push("", "## Issues");
  for (const result of results) {
    const issues = [
      ...result.consoleErrors.map((item) => `console.error: ${item}`),
      ...result.pageErrors.map((item) => `pageerror: ${item}`),
      ...result.failedRequests.map((item) => `requestfailed: ${item}`),
    ];
    if (!issues.length) continue;
    lines.push("", `### ${result.route}`);
    for (const issue of issues) lines.push(`- ${markdownEscape(issue)}`);
  }
  if (
    !results.some(
      (result) =>
        result.consoleErrors.length || result.pageErrors.length || result.failedRequests.length,
    )
  ) {
    lines.push("", "No console errors, page errors, or failed network requests were captured.");
  }

  return `${lines.join("\n")}\n`;
}

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  await context.addInitScript(() => {
    window.__phase3gVitals = { fcp: null, lcp: null, cls: 0 };
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.name === "first-contentful-paint") {
            window.__phase3gVitals.fcp = entry.startTime;
          }
        }
      }).observe({ type: "paint", buffered: true });
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries.at(-1);
        if (last) window.__phase3gVitals.lcp = last.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) window.__phase3gVitals.cls += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    } catch {
      // Older browsers or disabled performance entry types simply leave metrics null.
    }
  });

  const page = await context.newPage();
  const results = [];
  try {
    for (const route of routes) {
      console.log(`Measuring ${route}`);
      results.push(await measureRoute(page, route));
    }
  } finally {
    await browser.close();
  }

  const markdown = renderMarkdown(results);
  if (outputPath) {
    const absoluteOutputPath = path.resolve(process.cwd(), outputPath);
    mkdirSync(path.dirname(absoluteOutputPath), { recursive: true });
    writeFileSync(absoluteOutputPath, markdown, "utf8");
    console.log(`Wrote ${outputPath}`);
  } else {
    console.log(markdown);
  }

  const issueTotal = results.reduce(
    (sum, result) =>
      sum + result.consoleErrors.length + result.pageErrors.length + result.failedRequests.length,
    0,
  );
  if (issueTotal > 0) {
    console.warn(`Captured ${issueTotal} console/page/network issue(s). Review the report.`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
