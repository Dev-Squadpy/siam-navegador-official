import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mollyAPI } from "../scripts/molly-api.mjs";
import { createMolly } from "../core/molly.cjs";
import { rowsCSV } from "../core/export-data.mjs";
test("Molly web requires Origin, CSRF and per-space cookies; sessions never share providers or memory", async () => {
  const engines = [];
  const api = mollyAPI({
    createEngine: () => {
      const engine = createMolly({
        fetcher: async () =>
          new Response(JSON.stringify({ message: { content: "Respuesta controlada de prueba" } })),
      });
      engines.push(engine);
      return engine;
    },
  });
  const server = http.createServer(api);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    const init = await fetch(`${origin}/api/molly/session`);
    assert.equal(init.status, 200);
    const a = await init.json(),
      cookie = init.headers.get("set-cookie").split(";")[0];
    const headers = {
      Origin: origin,
      Cookie: cookie,
      "Content-Type": "application/json",
      "X-Siam-Molly-Token": a.token,
      "X-Siam-Space": "default",
    };
    assert.equal(
      (
        await fetch(`${origin}/api/molly/state`, {
          method: "POST",
          headers: { ...headers, Origin: "https://attacker.invalid" },
          body: "{}",
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await fetch(`${origin}/api/molly/state`, {
          method: "POST",
          headers: { ...headers, "X-Siam-Molly-Token": "wrong" },
          body: "{}",
        })
      ).status,
      403,
    );
    const saved = await fetch(`${origin}/api/molly/provider-save`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        kind: "ollama",
        endpoint: "http://127.0.0.1:11434",
        model: "fixture",
        name: "Local",
      }),
    });
    assert.equal(saved.status, 200);
    assert.equal((await saved.json()).providers.length, 1);
    const space = "11111111-1111-4111-8111-111111111111";
    const second = await fetch(`${origin}/api/molly/session?space=${space}`, {
      headers: { Cookie: cookie },
    });
    const b = await second.json(),
      cookieB = second.headers.get("set-cookie").split(";")[0];
    const isolated = await fetch(`${origin}/api/molly/state`, {
      method: "POST",
      headers: {
        ...headers,
        Cookie: `${cookie}; ${cookieB}`,
        "X-Siam-Space": space,
        "X-Siam-Molly-Token": b.token,
      },
      body: "{}",
    });
    assert.equal(isolated.status, 200);
    assert.deepEqual((await isolated.json()).providers, []);
    const answer = await fetch(`${origin}/api/molly/chat`, {
      method: "POST",
      headers,
      body: JSON.stringify({ text: "Hola", mode: "private", remember: true }),
    });
    assert.equal(answer.status, 200);
    assert.equal((await answer.json()).saved, false);
  } finally {
    await new Promise((r) => server.close(r));
    engines.forEach((e) => e.close());
  }
});
test("CSV exports quote data and neutralize spreadsheet formulas", () => {
  const out = rowsCSV([
    { text: '=HYPERLINK("x")', href: "https://example.org", src: "" },
    { text: "a,b\ntexto", href: "", src: "" },
  ]);
  assert.ok(out.includes('"\'=HYPERLINK(""x"")"'));
  assert.ok(out.includes('"a,b\ntexto"'));
});
