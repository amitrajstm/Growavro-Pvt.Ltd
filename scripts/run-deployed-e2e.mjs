import { spawn } from "node:child_process";
import { createRequire } from "node:module";

function parseArgs(argv) {
  const args = [];
  let profile = "staging";
  for (const arg of argv) {
    if (arg.startsWith("--profile=")) profile = arg.slice("--profile=".length);
    else args.push(arg);
  }
  return { profile, args };
}

function childEnv(extra = {}) {
  return {
    ...Object.fromEntries(
      Object.entries(process.env).filter(
        ([key, value]) => key && key !== "NODE_ENV" && !key.startsWith("=") && value !== undefined,
      ),
    ),
    ...extra,
  };
}

function run(command, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", env });
    child.on("exit", (code, signal) => {
      if (signal) {
        reject(new Error(`${command} ${args.join(" ")} terminated by signal ${signal}.`));
        return;
      }
      if (code) {
        reject(new Error(`${command} ${args.join(" ")} exited with code ${code}.`));
        return;
      }
      resolve();
    });
    child.on("error", reject);
  });
}

function assertSafeBaseUrl(profile, baseUrl) {
  if (!baseUrl) {
    throw new Error("E2E_BASE_URL or PLAYWRIGHT_BASE_URL is required for deployed E2E.");
  }

  const parsed = new URL(baseUrl);
  const local =
    parsed.hostname === "localhost" ||
    parsed.hostname === "127.0.0.1" ||
    parsed.hostname.endsWith(".local");
  if (local && process.env.ALLOW_LOCAL_DEPLOYED_E2E !== "true") {
    throw new Error(
      "Refusing deployed E2E against a local URL without ALLOW_LOCAL_DEPLOYED_E2E=true.",
    );
  }
  if (profile === "production" && process.env.CONFIRM_PRODUCTION_E2E !== "true") {
    throw new Error("Production E2E requires CONFIRM_PRODUCTION_E2E=true.");
  }
}

const { profile, args } = parseArgs(process.argv.slice(2));
const baseUrl = process.env.E2E_BASE_URL ?? process.env.PLAYWRIGHT_BASE_URL;
const requireLive = profile === "live" || process.env.REQUIRE_LIVE_INTEGRATIONS === "true";

try {
  assertSafeBaseUrl(profile, baseUrl);
  if (requireLive && process.env.REQUIRE_LIVE_INTEGRATIONS !== "true") {
    throw new Error("Live integration E2E requires REQUIRE_LIVE_INTEGRATIONS=true.");
  }
  if (requireLive && !process.env.E2E_DEPLOYMENT_SECRET) {
    throw new Error("Live integration E2E requires E2E_DEPLOYMENT_SECRET.");
  }

  const require = createRequire(import.meta.url);
  const playwrightCli = require.resolve("@playwright/test/cli");
  await run(
    process.execPath,
    [playwrightCli, "test", ...(args.length ? args : ["public-regression.spec.ts"])],
    childEnv({
      PLAYWRIGHT_BASE_URL: baseUrl,
      PLAYWRIGHT_SKIP_WEB_SERVER: "true",
      E2E_TARGET: profile,
    }),
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
