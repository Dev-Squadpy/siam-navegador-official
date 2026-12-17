import test from "node:test";
import assert from "node:assert/strict";
import { islandTools } from "../core/island-tools.mjs";
test("all island tools produce a result for representative input", async () => {
  assert.equal(new Set(islandTools.map((t) => t.label)).size, 71);
  const examples = {
    "Formatear JSON": "[]",
    "Compactar JSON": "{}",
    "Decodificar Base64": "YWJj",
    "Color HEX a RGB": "#123456",
  };
  for (const t of islandTools) {
    const s =
      examples[t.label] ??
      (t.group === "Unidades"
        ? "10"
        : t.group === "Cálculo"
          ? "12 3"
          : "https://example.org/path?utm_source=demo");
    const v = String(await t.run(s));
    assert.ok(v.length && !v.includes("NaN"), t.label);
  }
  const run = (label, s) => islandTools.find((t) => t.label === label).run(s);
  assert.equal(run("Mediana", "8 3 5"), "5");
  assert.equal(run("°C → °F", "0"), "32 °F");
  assert.equal(
    run("Limpiar rastreadores", "https://example.org/?utm_source=demo&a=1"),
    "https://example.org/?a=1",
  );
  assert.throws(() => run("Repartir cuenta", "10 0"));
});
