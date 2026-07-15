import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

type Candidate = {
  key: string;
  value: string;
  source: string;
};

type Match = {
  area: string;
  key: string;
  location: string;
};

const envFiles = [
  ".env",
  ".env.local",
  ".env.production",
  ".env.production.local",
  ".env.staging",
  ".env.staging.local",
];
const excludedDirs = new Set([".git", "node_modules"]);
const excludedCurrentFiles = new Set(envFiles.map((file) => path.normalize(file)));
const history = process.argv.includes("--history");
const maxMatches = 100;
let historyScanUnavailable = false;

function parseDotEnv(file: string): Candidate[] {
  const absolute = path.resolve(process.cwd(), file);
  if (!fs.existsSync(absolute)) return [];

  const candidates: Candidate[] = [];
  for (const line of fs.readFileSync(absolute, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const index = trimmed.indexOf("=");
    const key = trimmed.slice(0, index).trim();
    const value = trimmed
      .slice(index + 1)
      .trim()
      .replace(/^(['"])(.*)\1$/, "$2");
    if (isSensitiveCandidate(key, value)) {
      candidates.push({ key, value, source: file });
    }
  }
  return candidates;
}

function isSensitiveCandidate(key: string, value: string): boolean {
  if (!value || value.length < 8) return false;
  if (/^(true|false|null|undefined)$/i.test(value)) return false;
  if (/your-production-domain\.com|example\.com/i.test(value)) return false;

  return (
    /SECRET|PASSWORD|TOKEN|PRIVATE|WEBHOOK/i.test(key) ||
    key === "MONGODB_URI" ||
    key === "SMTP_USER" ||
    key === "SMTP_PASSWORD" ||
    key === "CLOUDINARY_API_KEY" ||
    key === "CLOUDINARY_API_SECRET" ||
    key === "RAZORPAY_KEY_SECRET"
  );
}

function uniqueCandidates(candidates: Candidate[]): Candidate[] {
  const seen = new Set<string>();
  const unique: Candidate[] = [];
  for (const candidate of candidates) {
    const id = `${candidate.key}\0${candidate.value}`;
    if (seen.has(id)) continue;
    seen.add(id);
    unique.push(candidate);
  }
  return unique;
}

function areaFor(relativePath: string): string {
  const normalized = relativePath.replace(/\\/g, "/");
  if (normalized.startsWith(".output/public/")) return "built-client";
  if (normalized.startsWith(".output/")) return "built-server";
  if (normalized.startsWith("playwright-report/")) return "playwright-report";
  if (normalized.startsWith("test-results/")) return "test-results";
  return "source";
}

function shouldSkipPath(absolutePath: string): boolean {
  const relative = path.relative(process.cwd(), absolutePath);
  if (!relative || relative.startsWith("..")) return true;
  const normalized = path.normalize(relative);
  if (excludedCurrentFiles.has(normalized)) return true;
  return relative
    .split(path.sep)
    .some((part) => excludedDirs.has(part) || part === ".vinxi" || part === ".tanstack");
}

function scanCurrentFiles(root: string, candidates: Candidate[], matches: Match[]): void {
  if (matches.length >= maxMatches) return;
  const stat = fs.statSync(root);
  if (shouldSkipPath(root)) return;

  if (stat.isDirectory()) {
    for (const child of fs.readdirSync(root)) {
      scanCurrentFiles(path.join(root, child), candidates, matches);
      if (matches.length >= maxMatches) return;
    }
    return;
  }

  if (stat.size > 5_000_000) return;
  let text: string;
  try {
    text = fs.readFileSync(root, "utf8");
  } catch {
    return;
  }
  if (text.includes("\u0000")) return;

  const relativePath = path.relative(process.cwd(), root);
  for (const candidate of candidates) {
    if (text.includes(candidate.value)) {
      matches.push({
        area: areaFor(relativePath),
        key: candidate.key,
        location: relativePath,
      });
      if (matches.length >= maxMatches) return;
    }
  }
}

function scanGitHistory(candidates: Candidate[]): Match[] {
  const matches: Match[] = [];
  let commits: string[];
  try {
    commits = execFileSync("git", ["rev-list", "--all"], {
      cwd: process.cwd(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  } catch {
    historyScanUnavailable = true;
    console.log("GIT_HISTORY_SCAN_UNAVAILABLE");
    return matches;
  }

  const reported = new Set<string>();
  for (const commit of commits) {
    if (matches.length >= maxMatches) break;
    let text: string;
    try {
      text = execFileSync("git", ["show", "--format=", "--no-ext-diff", "--text", commit], {
        cwd: process.cwd(),
        encoding: "utf8",
        maxBuffer: 60 * 1024 * 1024,
        stdio: ["ignore", "pipe", "ignore"],
      });
    } catch {
      console.log(`GIT_HISTORY_COMMIT_SKIPPED ${commit.slice(0, 12)}`);
      continue;
    }

    for (const candidate of candidates) {
      const id = `${candidate.key}:${commit}`;
      if (reported.has(id)) continue;
      if (text.includes(candidate.value)) {
        reported.add(id);
        matches.push({
          area: "git-history",
          key: candidate.key,
          location: commit.slice(0, 12),
        });
        if (matches.length >= maxMatches) break;
      }
    }
  }
  return matches;
}

const candidates = uniqueCandidates(envFiles.flatMap(parseDotEnv));
const currentMatches: Match[] = [];
scanCurrentFiles(process.cwd(), candidates, currentMatches);
const historyMatches = history ? scanGitHistory(candidates) : [];
const matches = [...currentMatches, ...historyMatches];

console.log("Growavro secret exposure scan");
console.log(`SensitiveCandidates: ${candidates.length}`);
console.log(
  `GitHistoryScanned: ${history ? (historyScanUnavailable ? "unavailable" : "yes") : "no"}`,
);

if (matches.length) {
  console.log("SECRET_EXPOSURE_MATCHES");
  for (const match of matches) {
    console.log(`${match.area} ${match.key} ${match.location}`);
  }
  if (matches.length >= maxMatches) console.log("SECRET_EXPOSURE_MATCH_LIMIT_REACHED");
  process.exitCode = 1;
} else if (historyScanUnavailable) {
  console.log("SECRET_EXPOSURE_CURRENT_CLEAN_HISTORY_INCOMPLETE");
  process.exitCode = 2;
} else {
  console.log("SECRET_EXPOSURE_CLEAN");
}
