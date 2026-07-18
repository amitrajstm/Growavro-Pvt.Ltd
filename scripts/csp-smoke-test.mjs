import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";
import path from "node:path";

const BASE_URL = "http://localhost:3000";
const EXECUTABLE_TYPES = new Set(["", "text/javascript", "application/javascript", "module"]);
const DOCUMENT_ROUTES = [
  "/",
  "/services",
  "/projects",
  "/blog",
  "/contact",
  "/get-quote",
  "/login",
  "/admin/login",
  "/client/login",
];
const NOT_FOUND_ROUTE = "/__csp-smoke-missing-route";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function spawnCommand(name, args, options) {
  if (process.platform !== "win32") {
    return spawn(name, args, options);
  }

  return spawn("cmd.exe", ["/d", "/s", "/c", [`${name}.cmd`, ...args].join(" ")], options);
}

function runCommand(name, args, label) {
  return new Promise((resolve, reject) => {
    const child = spawnCommand(name, args, {
      env: { ...process.env },
      stdio: "inherit",
      windowsHide: true,
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${label} failed with exit code ${code}.`));
    });
  });
}

async function ensureBuild() {
  if (existsSync(path.join(".output", "server", "index.mjs"))) return;
  await runCommand("npm", ["run", "build"], "npm run build");
}

function assertPortAvailable(port) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", () => {
      reject(new Error(`Port ${port} is already in use; stop the existing process first.`));
    });
    server.listen(port, "127.0.0.1", () => {
      server.close(resolve);
    });
  });
}

function startPreview() {
  const child = spawnCommand("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", "3000"], {
    env: { ...process.env },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });

  const processOutput = { output: "", exitCode: null };
  child.stdout.on("data", (chunk) => {
    const text = chunk.toString();
    processOutput.output += text;
    process.stdout.write(text);
  });
  child.stderr.on("data", (chunk) => {
    const text = chunk.toString();
    processOutput.output += text;
    process.stderr.write(text);
  });
  child.on("exit", (code) => {
    processOutput.exitCode = code;
  });
  child.on("error", (error) => {
    processOutput.output += error instanceof Error ? error.message : String(error);
    processOutput.exitCode = 1;
  });

  return { child, processOutput };
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 5000);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

async function waitForPreview(url, processOutput) {
  const deadline = Date.now() + 45_000;
  let lastError;

  while (Date.now() < deadline) {
    if (processOutput.output.includes("Port 3000 is in use, trying another one")) {
      throw new Error("Plain vite preview did not bind localhost:3000.");
    }
    if (processOutput.exitCode !== null) {
      throw new Error(
        `Plain vite preview exited before CSP smoke test could connect.\n${processOutput.output.trim()}`,
      );
    }

    try {
      const response = await fetchWithTimeout(url, { timeoutMs: 1000 });
      return response;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  throw new Error(`Timed out waiting for plain vite preview. Last error: ${lastError}`);
}

function getHeaderNonce(csp) {
  assert(csp, "Missing Content-Security-Policy header.");
  const scriptSrc = csp
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("script-src "));
  assert(scriptSrc, "Missing script-src directive.");
  assert(!scriptSrc.includes("'unsafe-inline'"), "script-src must not contain unsafe-inline.");

  const nonceMatches = [...scriptSrc.matchAll(/'nonce-([^']+)'/g)].map((match) => match[1]);
  assert(
    nonceMatches.length === 1,
    `Expected exactly one script-src nonce, found ${nonceMatches.length}.`,
  );
  return nonceMatches[0];
}

function getInlineExecutableScripts(html) {
  const scripts = [];
  const pattern = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let index = 0;

  for (const match of html.matchAll(pattern)) {
    index += 1;
    const attrs = match[1] ?? "";
    const body = match[2] ?? "";
    const hasSrc = /\bsrc\s*=/i.test(attrs);
    const typeMatch = attrs.match(/\btype\s*=\s*["']?([^"'\s>]+)/i);
    const type = (typeMatch?.[1] ?? "").toLowerCase();
    const executable = !hasSrc && EXECUTABLE_TYPES.has(type);
    if (!executable) continue;

    const nonceMatch = attrs.match(/\bnonce\s*=\s*["']?([^"'\s>]+)/i);
    scripts.push({ index, length: body.length, nonce: nonceMatch?.[1] });
  }

  return scripts;
}

async function validateDocument(url, expectedStatuses = [200]) {
  const response = await fetchWithTimeout(url);
  const html = await response.text();
  assert(
    expectedStatuses.includes(response.status),
    `Expected ${url} HTTP ${expectedStatuses.join(" or ")}, received ${response.status}.`,
  );

  const nonce = getHeaderNonce(response.headers.get("content-security-policy"));
  const scripts = getInlineExecutableScripts(html);
  assert(scripts.length > 0, "Expected at least one inline executable SSR script.");

  for (const script of scripts) {
    assert(
      script.nonce === nonce,
      `Inline executable script ${script.index} nonce mismatch or missing.`,
    );
  }

  return { nonce, scriptCount: scripts.length };
}

async function stopPreview(child) {
  if (child.exitCode !== null) return;
  if (process.platform === "win32" && child.pid) {
    spawnSync("taskkill.exe", ["/pid", String(child.pid), "/t", "/f"], {
      stdio: "ignore",
      windowsHide: true,
    });
    await new Promise((resolve) => child.once("exit", resolve));
    return;
  }
  child.kill();
  await new Promise((resolve) => child.once("exit", resolve));
}

async function main() {
  await ensureBuild();
  await assertPortAvailable(3000);

  const { child, processOutput } = startPreview();
  try {
    await waitForPreview(`${BASE_URL}/`, processOutput);
    const routeResults = [];

    for (const route of DOCUMENT_ROUTES) {
      const result = await validateDocument(`${BASE_URL}${route}`);
      routeResults.push({ route, ...result });
    }

    const first = routeResults[0];
    const second = await validateDocument(`${BASE_URL}/`);
    assert(first.nonce !== second.nonce, "Expected nonce to differ across homepage requests.");

    const notFound = await validateDocument(`${BASE_URL}${NOT_FOUND_ROUTE}`, [404]);
    routeResults.push({ route: NOT_FOUND_ROUTE, ...notFound });

    const capabilitiesResponse = await fetchWithTimeout(`${BASE_URL}/api/capabilities`);
    assert(
      capabilitiesResponse.status === 200,
      `Expected capabilities HTTP 200, received ${capabilitiesResponse.status}.`,
    );

    console.log("CSP smoke test passed at http://localhost:3000");
    for (const result of routeResults) {
      console.log(
        `${result.route}: ${result.scriptCount} inline executable script(s) nonce-matched`,
      );
    }
    console.log(`Second homepage nonce check: ${second.scriptCount} inline executable script(s)`);
    console.log("Capabilities status: 200");
  } finally {
    await stopPreview(child);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
