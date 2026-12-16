import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { assertEmptyPrereleaseDraft } from "../core/release-assets.mjs";

const { version } = JSON.parse(await readFile("package.json", "utf8"));
const tag = `v${version}`;
const repo = process.env.GITHUB_REPOSITORY;
const revision = process.env.GITHUB_SHA;
if (!repo || !/^[a-f\d]{40}$/.test(revision || ""))
  throw Error("Expected an exact Actions revision.");
const gh = (...args) =>
  execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
// Listing includes drafts, including those whose tags have not been created.
const pages = JSON.parse(gh("api", `repos/${repo}/releases`, "--paginate", "--slurp"));
const existing = pages.flat().find((release) => release.tag_name === tag);
const notes = `docs/RELEASE-${version.split(".").slice(0, 2).join(".")}.md`;
if (existing) {
  assertEmptyPrereleaseDraft(existing);
  gh(
    "release",
    "edit",
    tag,
    "--repo",
    repo,
    "--target",
    revision,
    "--title",
    `Siam ${tag}`,
    "--notes-file",
    notes,
  );
  console.log(`Prepared the empty draft ${tag} for ${revision}.`);
} else {
  gh(
    "release",
    "create",
    tag,
    "--repo",
    repo,
    "--target",
    revision,
    "--draft",
    "--prerelease",
    "--title",
    `Siam ${tag}`,
    "--notes-file",
    notes,
  );
  console.log(`Created draft ${tag} for ${revision}.`);
}
