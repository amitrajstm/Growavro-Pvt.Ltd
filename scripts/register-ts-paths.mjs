import { pathToFileURL } from "node:url";
import { existsSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const root = resolve(".");

function fileExists(candidate) {
  return existsSync(candidate) && statSync(candidate).isFile();
}

function resolveCandidates(basePath) {
  const candidates = [basePath, `${basePath}.ts`, `${basePath}.tsx`, `${basePath}.js`];
  const match = candidates.find(fileExists);
  return match ? pathToFileURL(match).href : null;
}

function resolveAliasedPath(specifier) {
  if (!specifier.startsWith("@/")) return null;

  const withoutAlias = specifier.slice(2);
  const basePath = resolve(root, "src", withoutAlias);
  return resolveCandidates(basePath);
}

function resolveRelativePath(specifier, parentURL) {
  if (!specifier.startsWith(".") || !parentURL?.startsWith("file:")) return null;
  const basePath = resolve(dirname(fileURLToPath(parentURL)), specifier);
  return resolveCandidates(basePath);
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    const aliased = resolveAliasedPath(specifier);
    if (aliased) return { url: aliased, shortCircuit: true };
    const relative = resolveRelativePath(specifier, context.parentURL);
    if (relative) return { url: relative, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
