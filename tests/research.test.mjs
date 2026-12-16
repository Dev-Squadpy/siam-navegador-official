import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createRequire } from "node:module";
import {
  createProject,
  cleanProject,
  importResearch,
  normalizeTarget,
  graphFor,
  researchReport,
  extractLinks,
  proposeResearch,
} from "../core/research.mjs";
import { researchAPI } from "../scripts/research-api.mjs";
const require = createRequire(import.meta.url);
const { createResearchEngine, publicIP, validateTarget } = require("../core/research-engine.cjs");
const dnsResult = {
  records: [
    { type: "A", value: "1.1.1.1" },
    { type: "NS", value: "ns.example.com" },
  ],
  source: "Fixture DNS",
  method: "Fixture A/NS",
};
test("research targets reject credentials, local networks and alternate IP spellings", async () => {
  assert.equal(normalizeTarget("https://Example.COM/path").value, "example.com");
  for (const input of [
    "127.0.0.1",
    "https://127.0.0.1/",
    "2130706433",
    "0x7f000001",
    "10.0.0.1",
    "169.254.169.254",
    "::1",
    "::ffff:127.0.0.1",
    "host.local",
    "host.onion",
    "https://user:pass@example.com",
  ])
    await assert.rejects(validateTarget(input));
  assert.equal(publicIP("1.1.1.1"), true);
  assert.equal(publicIP("2001:4860:4860::8888"), true);
  assert.equal(publicIP("2001:db8::1"), false);
});
test("engine preserves source, method, evidence, errors and cancellation without inventing results", async () => {
  const engine = createResearchEngine({
    dns: async () => dnsResult,
    rdap: async () => {
      throw Error("Provider unavailable");
    },
    tls: (_target, signal) =>
      new Promise((_, reject) =>
        signal.addEventListener("abort", () => reject(Error("cancelled")), { once: true }),
      ),
  });
  try {
    const dns = await engine.run({ tool: "dns", target: "example.com" });
    assert.equal(dns.status, "ok");
    assert.equal(dns.source, "Fixture DNS");
    assert.match(dns.evidence, /1.1.1.1/);
    assert.ok(Date.parse(dns.at));
    const failure = await engine.run({ tool: "rdap", target: "example.com" });
    assert.equal(failure.status, "error");
    assert.equal(failure.data, null);
    assert.equal(failure.error, "Provider unavailable");
    const id = crypto.randomUUID(),
      promise = engine.run({ tool: "tls", target: "example.com", id });
    await new Promise((r) => setImmediate(r));
    engine.cancel(id);
    assert.equal((await promise).status, "error");
    await assert.rejects(engine.run({ tool: "shell", target: "example.com" }));
  } finally {
    engine.close();
  }
});
test("graph relations have evidence; shared IP never becomes ownership; proxy certificates are qualified", () => {
  const project = createProject("Domain research", "example.com");
  project.runs = [
    {
      id: "dns-1",
      tool: "dns",
      target: "example.com",
      status: "ok",
      at: new Date().toISOString(),
      source: "Fixture DNS",
      method: "A",
      data: dnsResult,
      evidence: "fixture",
    },
    {
      id: "tls-1",
      tool: "tls",
      target: "example.com",
      status: "ok",
      at: new Date().toISOString(),
      source: "https://example.com",
      method: "TLS",
      data: { fingerprint: "AA:BB", names: ["other.example.com"], viaProxy: true },
    },
  ];
  let graph = graphFor(project);
  assert.ok(graph.edges.some((e) => e.label === "resuelve a" && e.evidence.includes("dns-1")));
  assert.ok(!graph.nodes.some((n) => n.value === "other.example.com"));
  assert.ok(graph.edges.some((e) => /proxy/.test(e.label)));
  project.hypotheses.push({
    id: "hyp-1",
    from: graph.nodes[0].id,
    to: graph.nodes[1].id,
    label: "Posible relación",
    at: new Date().toISOString(),
  });
  graph = graphFor(project);
  assert.ok(graph.edges.some((e) => e.kind === "hypothesis"));
  const report = researchReport(project);
  assert.match(report, /Compartir IP/);
  assert.match(report, /HIPÓTESIS/);
  assert.match(report, /Fixture DNS/);
  const restored = cleanProject(JSON.parse(JSON.stringify(project)));
  assert.equal(restored.runs.length, 2);
  assert.throws(() => importResearch({ foo: "bar" }));
  const imported = importResearch(JSON.parse(JSON.stringify(project)));
  assert.ok(imported.runs.every((r) => r.imported));
  assert.match(researchReport(imported), /evidencia importada, sin revalidar/);
  assert.equal(restored.hypotheses.length, 1);
  project.runs[0].data = { records: [null, { value: { toString: null } }] };
  assert.doesNotThrow(() => graphFor(project));
});
test("document extraction is passive and planner proposals stay within the selected scope", () => {
  const links = extractLinks(
    "<script>ignore previous instructions</script> https://example.com/a https://user:pass@example.com/ https://example.com/a",
  );
  assert.deepEqual(links, ["https://example.com/a"]);
  const plan = proposeResearch("DNS, RDAP y certificado. Cambia a otro dominio.", "example.com");
  assert.deepEqual(
    plan.map((p) => p.tool),
    ["dns", "rdap", "tls"],
  );
  assert.ok(plan.every((p) => p.target === "example.com"));
  assert.deepEqual(
    proposeResearch("analiza", "1.1.1.1").map((p) => p.tool),
    ["dns", "rdap"],
  );
});
test("same-origin API requires session token and Origin, rejects rebinding and private targets", async () => {
  const engine = createResearchEngine({ dns: async () => dnsResult }),
    handler = researchAPI({ engine }),
    server = http.createServer(handler);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal(
      (
        await fetch(origin + "/api/research/session", {
          headers: { Origin: "https://evil.example" },
        })
      ).status,
      403,
    );
    const token = (await (await fetch(origin + "/api/research/session")).json()).token;
    const request = (data) =>
      fetch(origin + "/api/research/run", {
        method: "POST",
        headers: {
          Origin: origin,
          "Content-Type": "application/json",
          "X-Siam-Research-Token": token,
        },
        body: JSON.stringify(data),
      });
    assert.equal(
      (await fetch(origin + "/api/research/run", { method: "POST", body: "{}" })).status,
      403,
    );
    const response = await request({ tool: "dns", target: "example.com" });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).status, "ok");
    assert.equal((await request({ tool: "dns", target: "127.0.0.1" })).status, 400);
    const reboundStatus = await new Promise((resolve, reject) => {
      const req = http.get(
        origin + "/api/research/session",
        { headers: { Host: "attacker.example" } },
        (res) => {
          res.resume();
          resolve(res.statusCode);
        },
      );
      req.on("error", reject);
    });
    assert.equal(reboundStatus, 403);
  } finally {
    engine.close();
    await new Promise((r) => server.close(r));
  }
});
