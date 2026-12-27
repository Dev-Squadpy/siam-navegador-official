import test from "node:test";
import assert from "node:assert/strict";
import { plan, investigate } from "../core/autonomous.mjs";
test("agent can calculate, preview and finish without applying changes", async () => {
  const actions = [
    ["calcular", "2+3*4"],
    ["tablero", ["world", "ram"]],
    ["terminar", "Listo"],
  ];
  const job = await plan(
    "Mi tablero",
    async (q) => {
      if (actions.length === 2) assert.match(q, /"result":"14"/);
      const [action, value] = actions.shift();
      return JSON.stringify({ action, value });
    },
    () => {},
  );
  assert.equal(job.output, "Listo");
  assert.deepEqual(job.proposal.widgets, ["world", "ram"]);
});
test("reject unknown tools, unbounded loops and cancelled tasks", async () => {
  for (const action of ["shell", "calcular"]) {
    let calls = 0;
    await assert.rejects(
      plan(
        "x",
        async () => {
          calls++;
          return JSON.stringify({ action, value: "2+2" });
        },
        () => {},
      ),
      /permitida|Límite/,
    );
    assert.equal(calls, action === "shell" ? 1 : 5);
  }
  let stop = false;
  await assert.rejects(
    plan(
      "x",
      async () => {
        stop = true;
        return "{}";
      },
      () => {
        if (stop) throw Error("cancel");
      },
    ),
    /cancel/,
  );
});
test("research limits requests to specified GitHub repositories", async () => {
  let hits = [];
  const get = async (url) => {
    hits.push(url);
    return url.endsWith("a/b") ? { archived: true } : [];
  };
  await assert.rejects(investigate("a/b a/..", get, () => {}));
  assert.equal(hits.length, 0);
  await investigate("a/b c/d", get, () => {});
  assert.equal(hits.length, 4);
  assert.ok(hits.every((url) => url.startsWith("https://api.github.com/repos/")));
});
