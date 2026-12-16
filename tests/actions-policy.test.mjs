import test from "node:test";
import assert from "node:assert/strict";
import { createActions, validateAction } from "../core/actions.cjs";
import { parsePolicy, permitsURL, managedSettings } from "../core/policy.cjs";
test("navigation proposals require a one-time approval and expire without execution", async () => {
  const executed = [];
  let now = 0;
  const actions = createActions({ execute: async (a) => executed.push(a), now: () => now });
  const p = await actions.propose({ type: "navigate", url: "https://example.com/" });
  assert.equal(executed.length, 0);
  await actions.decide(p.id, true);
  assert.equal(executed.length, 1);
  await assert.rejects(actions.decide(p.id, true));
  const expired = await actions.propose({ type: "navigate", url: "https://example.com/" });
  now = 61000;
  await assert.rejects(actions.decide(expired.id, true));
  assert.equal(executed.length, 1);
  const rejected = await actions.propose({ type: "navigate", url: "https://example.com/" });
  await actions.decide(rejected.id, false);
  assert.equal(executed.length, 1);
  assert.equal(JSON.stringify(actions.audit()).includes("example.com"), false);
  assert.throws(() => validateAction({ type: "shell", command: "id" }));
  assert.throws(() => validateAction({ type: "navigate", url: "file:///etc/passwd" }));
});
test("managed policies enforce exact origins and locked settings", () => {
  const policy = parsePolicy({
    version: 1,
    allowedOrigins: ["https://example.com"],
    settings: { historyDays: 0, assistantEnabled: false },
    downloads: false,
  });
  assert.equal(permitsURL(policy, "https://example.com/page"), true);
  assert.equal(permitsURL(policy, "https://example.com:444/page"), false);
  assert.equal(permitsURL(policy, "https://evil.example.com"), false);
  assert.equal(
    permitsURL(parsePolicy({ version: 1, allowedOrigins: [] }), "https://example.com"),
    false,
  );
  assert.throws(() => managedSettings(policy, {}, { historyDays: 7 }));
  assert.equal(managedSettings(policy, { historyDays: 7 }).historyDays, 0);
  assert.throws(() => parsePolicy({ version: 1, settings: { historyDays: 999 } }));
  assert.throws(() => parsePolicy({ version: 1, unknown: true }));
  assert.throws(() => parsePolicy({ version: 1, allowedOrigins: [null] }));
  assert.equal(permitsURL(policy, "wss://example.com/socket"), true);
  const search = parsePolicy({ version: 1, settings: { searchEngine: "google" } });
  assert.equal(managedSettings(search, {}).searchEngine, "google");
  assert.throws(() => managedSettings(search, {}, { searchEngine: "bing" }));
  assert.throws(() =>
    parsePolicy({ version: 1, settings: { searchEngine: "https://untrusted.test" } }),
  );
});
