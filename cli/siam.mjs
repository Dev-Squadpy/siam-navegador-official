#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const manifest = fileURLToPath(new URL("../native/siam-launch/Cargo.toml", import.meta.url));
const result = spawnSync(
  "cargo",
  [
    "run",
    "--quiet",
    "--release",
    "--locked",
    "--manifest-path",
    manifest,
    "--",
    ...process.argv.slice(2),
  ],
  { stdio: "inherit" },
);
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
