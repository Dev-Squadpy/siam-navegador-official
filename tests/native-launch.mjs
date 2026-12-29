import { execFileSync } from "node:child_process";
import { SETUP_LAYOUTS } from "../core/setup.mjs";
for (const { id } of SETUP_LAYOUTS) {
  execFileSync(process.execPath, [
    "cli/siam.mjs",
    "--list-profiles",
    "--data-dir=native/siam-launch/tests",
    "--layout=" + id,
  ]);
}
console.log("CLI layouts:", SETUP_LAYOUTS.length);
