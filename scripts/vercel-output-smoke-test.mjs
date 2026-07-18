import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";

const VERCEL_OUTPUT_DIR = ".vercel/output";
const ERROR_BOUNDARY_TEXT = "This page didn't load";
const JSX_RUNTIME_ERROR_TEXT = "jsxDEV is not a function";

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => {
        if (!address || typeof address === "string") {
          reject(new Error("Unable to allocate a Vercel smoke-test port."));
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
  const deadline = Date.now() + 45_000;
  let lastError;

  while (Date.now() < deadline) {
    if (processOutput.exitCode !== null) {
      throw new Error(
        `Vercel prebuilt server exited before smoke test could connect.\n${processOutput.output.trim()}`,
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

  throw new Error(`Timed out waiting for Vercel prebuilt server. Last error: ${lastError}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function getNpxCommand() {
  return process.platform === "win32" ? "npx.cmd" : "npx";
}

async function main() {
  if (!existsSync(VERCEL_OUTPUT_DIR)) {
    console.log(`Skipping Vercel output smoke test; ${VERCEL_OUTPUT_DIR} does not exist.`);
    return;
  }

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn(
    getNpxCommand(),
    ["vercel", "dev", "--prebuilt", "--listen", `127.0.0.1:${port}`],
    {
      env: {
        ...process.env,
        NODE_ENV: "production",
        APP_URL: baseUrl,
        VITE_SITE_URL: baseUrl,
        ALLOW_INSECURE_LOCAL_PREVIEW: "true",
        LINKEDIN_OAUTH_ENABLED: "false",
        MEDIA_STORAGE_PROVIDER: "cloudinary",
      },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    },
  );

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
      !processOutput.output.includes(JSX_RUNTIME_ERROR_TEXT),
      "Vercel logs contain jsxDEV error.",
    );
    assert(
      homepageResponse.status === 200,
      `Expected homepage HTTP 200, received ${homepageResponse.status}.`,
    );
    assert(
      !homepageHtml.includes(ERROR_BOUNDARY_TEXT),
      "Homepage returned the generic application error boundary.",
    );
    assert(homepageHtml.includes("Growavro"), "Homepage did not contain normal Growavro content.");
    assert(
      !homepageHtml.includes(JSX_RUNTIME_ERROR_TEXT),
      "Homepage contained jsxDEV runtime error text.",
    );

    console.log(`Vercel output smoke test passed at ${baseUrl}`);
    console.log("Homepage status: 200");
  } finally {
    if (server.exitCode === null) {
      server.kill();
      await new Promise((resolve) => server.once("exit", resolve));
    }

    if (processOutput.output.includes(JSX_RUNTIME_ERROR_TEXT)) {
      throw new Error("Vercel logs contain jsxDEV error.");
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
