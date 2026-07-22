import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import net from "node:net";
import path from "node:path";

const BASE_URL = "http://localhost:3000";
const ERROR_BOUNDARY_TEXT = "This page didn't load";
const FORBIDDEN_ENV_TEXT = "APP_URL must use HTTPS in production";

const GENERATED_PATHS = [".output", path.join("node_modules", ".nitro"), ".vercel"];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function parseDotEnvFile(filePath) {
  if (!existsSync(filePath)) return {};

  const values = {};
  for (const rawLine of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;

    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[match[1]] = value;
  }

  return values;
}

function envValue(env, name) {
  return process.env[name] ?? env[name];
}

function envFlag(env, name) {
  const value = envValue(env, name);
  return value === "true" || value === "1";
}

function hasValues(env, names) {
  return names.every((name) => {
    const value = envValue(env, name);
    return typeof value === "string" && value.trim().length > 0;
  });
}

function expectedProviderCapabilities() {
  const env = parseDotEnvFile(".env");
  return {
    linkedin:
      envFlag(env, "LINKEDIN_OAUTH_ENABLED") &&
      hasValues(env, ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET", "LINKEDIN_CALLBACK_URL"]),
    onlinePayments:
      envFlag(env, "RAZORPAY_ENABLED") &&
      hasValues(env, ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"]),
  };
}

function cleanGeneratedOutput() {
  const root = process.cwd();
  for (const relativePath of GENERATED_PATHS) {
    const target = path.resolve(root, relativePath);
    assert(
      target === root || target.startsWith(root + path.sep),
      `Refusing to remove generated output outside the workspace: ${relativePath}`,
    );
    if (existsSync(target)) {
      rmSync(target, { recursive: true, force: true });
    }
  }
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
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk.toString();
      process.stdout.write(chunk);
    });
    child.stderr.on("data", (chunk) => {
      output += chunk.toString();
      process.stderr.write(chunk);
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve(output);
        return;
      }
      reject(new Error(`${label} failed with exit code ${code}.\n${output.trim()}`));
    });
  });
}

function startPreview() {
  const child = spawn(
    process.execPath,
    [path.join("node_modules", "vite", "bin", "vite.js"), "preview"],
    {
      env: { ...process.env },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    },
  );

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
        `Plain vite preview exited before smoke test could connect.\n${processOutput.output.trim()}`,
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

async function readBody(response) {
  return await response.text();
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
  cleanGeneratedOutput();
  await assertPortAvailable(3000);

  await runCommand("npm", ["run", "build"], "npm run build");

  const { child, processOutput } = startPreview();
  try {
    const homepageResponse = await waitForPreview(`${BASE_URL}/`, processOutput);
    const homepageHtml = await readBody(homepageResponse);
    assert(
      homepageResponse.status === 200,
      `Expected homepage HTTP 200, received ${homepageResponse.status}.`,
    );
    assert(homepageHtml.includes("Growavro"), "Homepage did not contain normal Growavro content.");
    assert(
      !homepageHtml.includes(ERROR_BOUNDARY_TEXT),
      "Homepage returned the generic application error boundary.",
    );
    assert(
      !homepageHtml.includes(FORBIDDEN_ENV_TEXT),
      "Homepage contained production HTTPS env failure text.",
    );

    const capabilitiesResponse = await fetchWithTimeout(`${BASE_URL}/api/capabilities`);
    const capabilitiesText = await readBody(capabilitiesResponse);
    assert(
      capabilitiesResponse.status === 200,
      `Expected capabilities HTTP 200, received ${capabilitiesResponse.status}.`,
    );
    assert(
      !capabilitiesText.includes(FORBIDDEN_ENV_TEXT),
      "Capabilities contained production HTTPS env failure text.",
    );

    const capabilities = JSON.parse(capabilitiesText);
    const data = capabilities?.data ?? capabilities;
    const expected = expectedProviderCapabilities();
    assert(
      data?.auth?.linkedin === expected.linkedin,
      `Expected auth.linkedin capability to be ${expected.linkedin}.`,
    );
    assert(
      data?.payments?.online === expected.onlinePayments,
      `Expected payments.online capability to be ${expected.onlinePayments}.`,
    );

    console.log("Plain vite preview smoke test passed at http://localhost:3000");
    console.log("Homepage status: 200");
    console.log("Capabilities status: 200");
    console.log(`LinkedIn capability: ${expected.linkedin}`);
    console.log(`Online payments capability: ${expected.onlinePayments}`);
  } finally {
    await stopPreview(child);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
