import { execFileSync } from "node:child_process";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { createHash } from "node:crypto";
import {
  validateReleaseAssets,
  assertDraftRevision,
  validatePlatformManifest,
} from "../core/release-assets.mjs";

const { version } = JSON.parse(await readFile("package.json", "utf8"));
const tag = `v${version}`;
const repo = process.env.GITHUB_REPOSITORY;
const revision = process.env.GITHUB_SHA;
if (!repo || !revision || !/^[a-f\d]{40}$/.test(revision))
  throw Error("Expected a GitHub Actions repository and exact commit.");
const gh = (...args) =>
  execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
// Drafts have pending tag names, so the REST tag endpoint cannot find them.
const { databaseId } = JSON.parse(
  gh("release", "view", tag, "--repo", repo, "--json", "databaseId"),
);
if (!Number.isSafeInteger(databaseId) || databaseId <= 0) throw Error("Invalid release ID.");
const release = JSON.parse(gh("api", `repos/${repo}/releases/${databaseId}`));
assertDraftRevision(release, revision);
if (process.argv.includes("--upload")) {
  const manifest = `SHA256SUMS-${process.env.SIAM_PACKAGE_PLATFORM}.txt`;
  const checksums = validatePlatformManifest(
    version,
    process.env.SIAM_PACKAGE_PLATFORM,
    await readFile(`release/${manifest}`, "utf8"),
  );
  for (const [name, expected] of checksums) {
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(`release/${name}`)) hash.update(chunk);
    if (hash.digest("hex") !== expected) throw Error(`Package hash mismatch: ${name}`);
  }
  const names = [...checksums.keys(), manifest];
  gh("release", "upload", tag, ...names.map((n) => `release/${n}`), "--repo", repo);
  console.log(`Uploaded ${names.length} verified platform files to the draft ${tag}.`);
} else {
  gh(
    "release",
    "download",
    tag,
    "--repo",
    repo,
    "--pattern",
    "SHA256SUMS-*.txt",
    "--dir",
    "release",
  );
  const files = await readdir("release");
  const manifests = Object.fromEntries(
    await Promise.all(files.map(async (n) => [n, await readFile(`release/${n}`, "utf8")])),
  );
  const assets = release.assets.filter((a) => a.state === "uploaded" && a.size > 0);
  const required = validateReleaseAssets(
    version,
    assets.map((a) => a.name),
    manifests,
  );
  const checksumText =
    Object.keys(manifests)
      .sort()
      .map((n) => manifests[n].trim())
      .join("\n") + "\n";
  await writeFile("release/SHA256SUMS", checksumText);
  gh("release", "upload", tag, "release/SHA256SUMS", "--repo", repo);
  gh("release", "edit", tag, "--repo", repo, "--draft=false", "--prerelease");
  console.log(
    `Published ${tag}: ${required.length} downloads and SHA256SUMS. https://github.com/${repo}/releases/tag/${tag}`,
  );
}
