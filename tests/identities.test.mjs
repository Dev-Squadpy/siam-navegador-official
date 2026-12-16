import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  identityPath,
  createIdentity,
  readIdentity,
  listIdentities,
  splitBounds,
} from "../core/identities.cjs";
test("identity registry preserves names and rejects paths and invalid input", async () => {
  const base = await mkdtemp(path.join(os.tmpdir(), "bruma-identities-"));
  try {
    const a = await createIdentity(base, { name: "Trabajo", theme: "forest" });
    const b = await createIdentity(base, { name: "Personal", theme: "sand" });
    assert.notEqual(a.id, b.id);
    assert.deepEqual(await readIdentity(base, a.id), a);
    assert.equal((await listIdentities(base)).length, 3);
    assert.throws(() => identityPath(base, "../../escape"));
    await assert.rejects(createIdentity(base, { name: "\n", theme: "forest" }));
    await assert.rejects(createIdentity(base, { name: "name", theme: "unknown" }));
  } finally {
    await rm(base, { recursive: true, force: true });
  }
});
test("split rectangles do not overlap and fit the content bounds", () => {
  const bounds = { x: 238, y: 110, width: 900, height: 600 };
  const [a, b] = splitBounds(bounds);
  assert.equal(a.x, bounds.x);
  assert.ok(a.x + a.width < b.x);
  assert.equal(b.x + b.width, bounds.x + bounds.width);
  assert.equal(a.y + a.height, bounds.y + bounds.height);
});
