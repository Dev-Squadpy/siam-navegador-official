import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { catalog, board, fromPrompt, snapshot, settingsFor } from "../core/board-sdk.mjs";
test("Reviewed community and integrated layouts round trip without browser data", () => {
  for (const item of [...catalog, ...JSON.parse(readFileSync("community/boards.json", "utf8"))]) {
    const patch = settingsFor(item);
    assert.deepEqual(snapshot(item.name, { ...patch, history: ["private"] }).widgets, item.widgets);
    assert.equal("history" in patch, false);
  }
});
test("Boards reject unknown components, scripts, extra privileges and external styles", () => {
  for (const props of [
    { widgets: ["constructor"] },
    { widgets: ["__proto__"] },
    { widgets: [] },
    { schema: 2 },
    { permissions: ["tabs"] },
    { script: "bad" },
    { style: { url: "file:///x" } },
  ])
    assert.throws(() => board({ ...catalog[0], ...props }));
  assert.equal(
    board({ ...catalog[0], style: { studioTint: "url(bad)", studioRadius: 100 } }).style.studioTint,
    "",
  );
  assert.deepEqual(fromPrompt("Garden", '["garden","garden","tasks"]').widgets, [
    "garden",
    "tasks",
  ]);
  assert.throws(() => fromPrompt("x", '["evil"]'));
});
test("Local MCP proposes widgets without granting page control", () => {
  const requests = [
    ["initialize"],
    ["tools/list"],
    ["tools/call", { name: "siam.widgets.create", arguments: { name: "Local", widgets: ["ram"] } }],
    ["tools/call", { name: "siam.tabs.open" }],
    [
      "tools/call",
      { name: "siam.widgets.create", arguments: { name: "Unsafe", widgets: ["script"] } },
    ],
  ];
  const input =
    requests
      .map(([method, params], id) => JSON.stringify({ jsonrpc: "2.0", id, method, params }))
      .join("\n") + "\n";
  const results = execFileSync(process.execPath, ["cli/studio-mcp.mjs"], {
    input,
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .map(JSON.parse);
  assert.equal(results[1].result.tools.length, 5);
  assert.deepEqual(JSON.parse(results[2].result.content[0].text).widgets, ["ram"]);
  assert.equal(results[3].error.code, -32601);
  assert.equal(results[4].result.isError, true);
});
