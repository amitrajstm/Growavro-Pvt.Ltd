import { spawn } from "node:child_process";
import { createRequire } from "node:module";

function childEnv() {
  return Object.fromEntries(
    Object.entries(process.env).filter(
      ([key, value]) => key && key !== "NODE_ENV" && !key.startsWith("=") && value !== undefined,
    ),
  );
}

function run(command, args, env, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", env, ...options });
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

const require = createRequire(import.meta.url);
const playwrightCli = require.resolve("@playwright/test/cli");
const testArgs = process.argv.slice(2);

try {
  if (process.env.E2E_SKIP_BUILD !== "true") {
    if (process.env.npm_execpath) {
      await run(process.execPath, [process.env.npm_execpath, "run", "build"], childEnv());
    } else {
      const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
      await run(npmCommand, ["run", "build"], childEnv(), {
        shell: process.platform === "win32",
      });
    }
  }

  await run(
    process.execPath,
    [playwrightCli, "test", ...(testArgs.length ? testArgs : ["public-regression.spec.ts"])],
    {
      ...childEnv(),
      PLAYWRIGHT_USE_BUILT_SERVER: "true",
    },
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
