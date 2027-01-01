#!/usr/bin/env node
/**
 * Historic entry point. Canonical live suite: tests/e2e/live-consolidated-list.test.mjs
 * Run via: npm run test:e2e
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const build = spawnSync("npm", ["run", "build"], { cwd: root, stdio: "inherit" });
if (build.status !== 0) process.exit(build.status ?? 1);
const result = spawnSync(
  process.execPath,
  ["--test", join(root, "tests/e2e/live-consolidated-list.test.mjs")],
  { cwd: root, stdio: "inherit" }
);
process.exit(result.status ?? 1);
