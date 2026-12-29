import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { nativeBuild } from "../scripts/native-build.mjs";
import { domainRulesFromLists } from "../core/domain-filter.mjs";
const folder = mkdtempSync(join(tmpdir(), "siam-build-"));
try {
  const lists = ["easylist", "easyprivacy"].map((k) => "assets/filters/" + k + ".txt");
  const sum = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");
  const file = join(folder, "domains.txt");
  const args = ["domains", file, ...lists.flatMap((f) => [f, sum(f)])];
  nativeBuild(args);
  const { deny, allow } = domainRulesFromLists(lists.map((f) => readFileSync(f, "utf8")));
  assert.equal(readFileSync(file, "utf8"), [...deny, ...allow.map((v) => "!" + v)].join("\n"));
  console.log("Exact filter parity", deny.length, allow.length);
  const apk = join(folder, "Siam.apk");
  writeFileSync(apk, Buffer.alloc(100000, 21));
  nativeBuild(["checksums", folder]);
  assert.equal(readFileSync(join(folder, "SHA256SUMS"), "utf8"), sum(apk) + "  Siam.apk\n");
} finally {
  rmSync(folder, { recursive: true, force: true });
}
