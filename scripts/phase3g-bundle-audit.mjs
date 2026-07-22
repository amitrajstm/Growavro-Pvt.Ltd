import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const ASSETS_DIR = path.resolve(process.cwd(), ".output", "public", "assets");

const BUDGETS = {
  cssBytes: 150 * 1024,
  mainChunkBytes: 380 * 1024,
  routesChunkBytes: 70 * 1024,
  phase2dChunkBytes: 110 * 1024,
  largestChunkBytes: 460 * 1024,
};

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function formatBytes(bytes) {
  return `${(bytes / 1024).toFixed(2)} kB`;
}

function assetRows(extension) {
  return readdirSync(ASSETS_DIR)
    .filter((name) => name.endsWith(extension))
    .map((name) => {
      const filePath = path.join(ASSETS_DIR, name);
      const content = readFileSync(filePath);
      return {
        name,
        bytes: statSync(filePath).size,
        gzipBytes: gzipSync(content).length,
        content: extension === ".js" ? content.toString("utf8") : "",
      };
    })
    .sort((a, b) => b.bytes - a.bytes);
}

function findByPrefix(rows, prefix) {
  return rows.find((row) => row.name.startsWith(prefix));
}

function printTable(title, rows) {
  console.log(`\n${title}`);
  console.log("| Asset | Size | Gzip |");
  console.log("| --- | ---: | ---: |");
  for (const row of rows) {
    console.log(`| ${row.name} | ${formatBytes(row.bytes)} | ${formatBytes(row.gzipBytes)} |`);
  }
}

function main() {
  assert(existsSync(ASSETS_DIR), "Missing .output/public/assets. Run npm run build first.");

  const jsRows = assetRows(".js");
  const cssRows = assetRows(".css");
  const mapFiles = readdirSync(ASSETS_DIR).filter((name) => name.endsWith(".map"));

  const mainChunk = findByPrefix(jsRows, "index-");
  const routesChunk = findByPrefix(jsRows, "routes-");
  const phase2dChunk = findByPrefix(jsRows, "Phase2DModulePages-");
  const chartChunk = findByPrefix(jsRows, "vendor-charts-");
  const largestChunk = jsRows[0];
  const cssBytes = cssRows.reduce((sum, row) => sum + row.bytes, 0);

  assert(mainChunk, "Could not find the main index client chunk.");
  assert(routesChunk, "Could not find the TanStack route client chunk.");
  assert(phase2dChunk, "Could not find the Phase 2D admin module chunk.");
  assert(chartChunk, "Expected chart dependencies to be isolated in a vendor-charts chunk.");
  assert(mapFiles.length === 0, `Public source maps are present: ${mapFiles.join(", ")}`);
  assert(
    mainChunk.bytes <= BUDGETS.mainChunkBytes,
    `Main chunk ${mainChunk.name} is ${formatBytes(mainChunk.bytes)}, over ${formatBytes(
      BUDGETS.mainChunkBytes,
    )}.`,
  );
  assert(
    routesChunk.bytes <= BUDGETS.routesChunkBytes,
    `Routes chunk ${routesChunk.name} is ${formatBytes(routesChunk.bytes)}, over ${formatBytes(
      BUDGETS.routesChunkBytes,
    )}.`,
  );
  assert(
    phase2dChunk.bytes <= BUDGETS.phase2dChunkBytes,
    `Phase 2D chunk ${phase2dChunk.name} is ${formatBytes(
      phase2dChunk.bytes,
    )}, over ${formatBytes(BUDGETS.phase2dChunkBytes)}.`,
  );
  assert(
    largestChunk.bytes <= BUDGETS.largestChunkBytes,
    `Largest chunk ${largestChunk.name} is ${formatBytes(largestChunk.bytes)}, over ${formatBytes(
      BUDGETS.largestChunkBytes,
    )}.`,
  );
  assert(
    cssBytes <= BUDGETS.cssBytes,
    `Total CSS is ${formatBytes(cssBytes)}, over ${formatBytes(BUDGETS.cssBytes)}.`,
  );
  assert(
    !mainChunk.content.includes("recharts"),
    "Main chunk appears to contain Recharts code; chart code should stay lazy-loaded.",
  );

  console.log("Phase 3G bundle audit passed.");
  console.log(`Total JS assets: ${jsRows.length}`);
  console.log(`Total CSS: ${formatBytes(cssBytes)}`);
  console.log(`Main chunk: ${mainChunk.name} (${formatBytes(mainChunk.bytes)})`);
  console.log(`Routes chunk: ${routesChunk.name} (${formatBytes(routesChunk.bytes)})`);
  console.log(`Chart chunk: ${chartChunk.name} (${formatBytes(chartChunk.bytes)})`);
  printTable("Largest JavaScript assets", jsRows.slice(0, 12));
  printTable("CSS assets", cssRows);
}

main();
