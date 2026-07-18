import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import net from "node:net";

const ERROR_BOUNDARY_TEXT = "This page didn't load";

function parseDotEnvFile(path) {
  if (!existsSync(path)) return {};

  const values = {};
  for (const rawLine of readFileSync(path, "utf8").split(/\r?\n/)) {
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

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => {
        if (!address || typeof address === "string") {
          reject(new Error("Unable to allocate a preview smoke-test port."));
          return;
        }
        resolve(address.port);
      });
    });
  });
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

async function waitForServer(url, processOutput) {
  const deadline = Date.now() + 30_000;
  let lastError;

  while (Date.now() < deadline) {
    if (processOutput.exitCode !== null) {
      throw new Error(
        `Built server exited before smoke test could connect.\n${processOutput.output.trim()}`,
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

  throw new Error(`Timed out waiting for built server. Last error: ${lastError}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function main() {
  const port = await getFreePort();
  const baseUrl = `http://localhost:${port}`;
  const dotenv = parseDotEnvFile(".env");
  const childEnv = {
    ...dotenv,
    ...process.env,
    NODE_ENV: "production",
    PORT: String(port),
    APP_URL: baseUrl,
    VITE_SITE_URL: baseUrl,
    ALLOW_INSECURE_LOCAL_PREVIEW: "true",
    LINKEDIN_OAUTH_ENABLED: "false",
    MEDIA_STORAGE_PROVIDER: "cloudinary",
  };

  const server = spawn(process.execPath, [".output/server/index.mjs"], {
    env: childEnv,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });

  const processOutput = { output: "", exitCode: null };
  server.stdout.on("data", (chunk) => {
    processOutput.output += chunk.toString();
  });
  server.stderr.on("data", (chunk) => {
    processOutput.output += chunk.toString();
  });
  server.on("exit", (code) => {
    processOutput.exitCode = code;
  });

  try {
    const homepageResponse = await waitForServer(`${baseUrl}/`, processOutput);
    const homepageHtml = await homepageResponse.text();
    assert(
      homepageResponse.status === 200,
      `Expected homepage HTTP 200, received ${homepageResponse.status}.`,
    );
    assert(
      !homepageHtml.includes(ERROR_BOUNDARY_TEXT),
      "Homepage returned the generic application error boundary.",
    );
    assert(homepageHtml.includes("Growavro"), "Homepage did not contain normal Growavro content.");

    const capabilitiesResponse = await fetchWithTimeout(`${baseUrl}/api/capabilities`);
    const capabilitiesText = await capabilitiesResponse.text();
    assert(
      capabilitiesResponse.status === 200,
      `Expected capabilities HTTP 200, received ${capabilitiesResponse.status}.`,
    );

    const capabilities = JSON.parse(capabilitiesText);
    const linkedinCapability = capabilities?.data?.auth?.linkedin ?? capabilities?.auth?.linkedin;
    assert(linkedinCapability === false, "Expected auth.linkedin capability to be false.");

    console.log(`Preview smoke test passed at ${baseUrl}`);
    console.log("Homepage status: 200");
    console.log("Capabilities status: 200");
    console.log("LinkedIn capability: false");
  } finally {
    if (server.exitCode === null) {
      server.kill();
      await new Promise((resolve) => server.once("exit", resolve));
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
