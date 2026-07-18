import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, relative } from "node:path";

const SERVER_OUTPUT_DIR = ".output/server";
const EXECUTABLE_EXTENSIONS = new Set([".js", ".mjs", ".cjs"]);

const PROBLEM_PATTERNS = [
  {
    label: "react/jsx-dev-runtime import",
    pattern:
      /(?:from\s*["']react\/jsx-dev-runtime["']|require\(\s*["']react\/jsx-dev-runtime["']\s*\)|jsx-dev-runtime)/,
  },
  {
    label: "jsxDEV call/reference",
    pattern: /(?:\bjsxDEV\s*\(|\.\s*jsxDEV\b|\bjsxDEV\b)/,
  },
];

function walkFiles(dir) {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath));
    } else {
      files.push(fullPath);
    }
  }

  return files;
}

function toOutputPath(path) {
  return relative(process.cwd(), path).replace(/\\/g, "/");
}

function isExecutableApplicationFile(path) {
  const relativeServerPath = relative(SERVER_OUTPUT_DIR, path).replace(/\\/g, "/");

  if (!EXECUTABLE_EXTENSIONS.has(extname(path))) return false;
  if (relativeServerPath.endsWith(".map")) return false;

  return (
    relativeServerPath === "index.mjs" ||
    relativeServerPath.startsWith("_ssr/") ||
    relativeServerPath.startsWith("_chunks/")
  );
}

function getLineNumber(source, index) {
  return source.slice(0, index).split(/\r?\n/).length;
}

function getSafeSnippet(source, index) {
  const start = Math.max(0, index - 90);
  const end = Math.min(source.length, index + 140);

  return source.slice(start, end).replace(/\s+/g, " ").trim().slice(0, 240);
}

if (!existsSync(SERVER_OUTPUT_DIR)) {
  console.error(
    `Missing ${SERVER_OUTPUT_DIR}. Run npm run build before npm run build:check-jsx-runtime.`,
  );
  process.exit(1);
}

const applicationFiles = walkFiles(SERVER_OUTPUT_DIR).filter(isExecutableApplicationFile);
const rootShellFiles = [];
const findings = [];

for (const file of applicationFiles) {
  const source = readFileSync(file, "utf8");

  if (source.includes("RootShell")) {
    rootShellFiles.push(toOutputPath(file));
  }

  for (const { label, pattern } of PROBLEM_PATTERNS) {
    const match = pattern.exec(source);
    if (!match) continue;

    findings.push({
      file: toOutputPath(file),
      line: getLineNumber(source, match.index),
      label,
      snippet: getSafeSnippet(source, match.index),
    });
  }
}

if (rootShellFiles.length === 0) {
  console.error("Unable to locate RootShell in generated application SSR output.");
  console.error(`Scanned ${applicationFiles.length} executable application files.`);
  process.exit(1);
}

if (findings.length > 0) {
  console.error("Production JSX runtime check failed.");
  for (const finding of findings) {
    console.error(`- ${finding.file}:${finding.line} ${finding.label}`);
    console.error(`  ${finding.snippet}`);
  }
  process.exit(1);
}

console.log("Production JSX runtime check passed.");
console.log(`RootShell chunk(s): ${rootShellFiles.join(", ")}`);
console.log(`Scanned executable application files: ${applicationFiles.length}`);
