import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { WIDGETS } from "../core/appearance.mjs";
import { board } from "../core/board-sdk.mjs";
const calls = [
  ["initialize", {}],
  ["tools/list", {}],
  ["tools/call", { name: "siam.tools.list" }],
  ["prompts/get", { name: "plan-workspace" }],
  [
    "tools/call",
    { name: "siam.widgets.create", arguments: { name: "Mi día", widgets: ["calc", "world"] } },
  ],
  [
    "tools/call",
    {
      name: "siam.widgets.create",
      arguments: { name: "test", widgets: ["calc"], permissions: ["session"] },
    },
  ],
];
const input =
  calls
    .map(([method, params], id) => JSON.stringify({ jsonrpc: "2.0", method, params, id }))
    .join("\n") + "\n";
const run = spawnSync(process.argv[2], [], { input, encoding: "utf8" });
assert.equal(run.status, 0, run.stderr);
const results = run.stdout
  .trim()
  .split("\n")
  .map((line, i) => {
    const msg = JSON.parse(line);
    assert.equal(msg.id, i);
    return msg.result;
  });
assert.equal(results[1].tools.length, 5);
assert.deepEqual(JSON.parse(results[2].content[0].text), WIDGETS);
assert.equal(results[3].messages[0].role, "user");
assert.deepEqual(board(JSON.parse(results[4].content[0].text)).widgets, ["calc", "world"]);
assert.equal(results[5].isError, true);
console.log("PASS native MCP, skill, catalog parity, Creator and denied extra permissions");

const { catalog } = await import("../core/board-sdk.mjs");
const design = catalog[0];
const extra = [
  ["siam.store.search", {}],
  ["siam.widgets.preview", { design }],
  ["siam.widgets.configure", { design, style: { studioLayout: "grid" } }],
  ["siam.widgets.configure", { design, style: { url: "file:" } }],
];
const batch = spawnSync(process.argv[2], [], {
  input:
    input.split("\n")[0] +
    "\n" +
    extra
      .map(([name, args], id) =>
        JSON.stringify({
          jsonrpc: "2.0",
          method: "tools/call",
          params: { name, arguments: args },
          id: id + 1,
        }),
      )
      .join("\n") +
    "\n",
  encoding: "utf8",
});
const rows = batch.stdout
  .trim()
  .split("\n")
  .slice(1)
  .map((l) => JSON.parse(l).result);
assert.deepEqual(JSON.parse(rows[0].content[0].text), catalog);
assert.deepEqual(
  JSON.parse(rows[1].content[0].text),
  design.widgets.map((k) => WIDGETS[k]),
);
assert.equal(board(JSON.parse(rows[2].content[0].text)).style.studioLayout, "grid");
assert.equal(rows[3].isError, true);
