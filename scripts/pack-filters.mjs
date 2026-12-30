import { loadBundledBlocker } from "../core/blocker.cjs";
import { mkdir, writeFile } from "node:fs/promises";
await mkdir("artifacts", { recursive: true });
await loadBundledBlocker(undefined, null, async (bytes, info) => {
  await writeFile("artifacts/filters.bin", bytes);
  await writeFile("artifacts/filters.json", JSON.stringify(info));
});
const check = await loadBundledBlocker(undefined, "artifacts");
if (!check.status.precompiled) throw Error("Filter cache validation failed");
console.log(check.ruleCount, "network rules");
