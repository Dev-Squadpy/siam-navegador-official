import { test } from "node:test";
import assert from "node:assert/strict";
import { runtime } from "../core/runtime.mjs";
import { dateOrdinal, differenceDays } from "../core/life-tools.mjs";
test("Rust calendar matches every UTC day 1900–2200", () => {
  const core = runtime();
  assert.ok(core);
  for (let i = Date.UTC(1900, 0, 1); i < Date.UTC(2201, 0, 1); i += 86400000) {
    const date = new Date(i).toISOString().slice(0, 10);
    assert.equal(dateOrdinal(date), i / 86400000, date);
  }
  for (const date of ["1900-02-29", "2100-02-29", "2000-13-01", "1999-11-31", "2201-01-01"])
    assert.throws(() => dateOrdinal(date));
  for (let start = -12; start <= 12; start++) {
    for (const direction of [-1, 1]) {
      let n = 0;
      for (let i = 1; i <= 150; i++) {
        const end = start + i * direction;
        if (new Date(end * 86400000).getUTCDay() % 6) n += direction;
        assert.equal(core.business_days(start, end), n);
      }
    }
  }
  assert.equal(differenceDays("2000-01-01", "2100-01-01", true), 26090);
});
test("Rust conversion round trips and notch boundaries", () => {
  const r = runtime();
  for (let i = 0; i < 15; i++)
    for (const n of [-40, 0, 1, 55, 800])
      assert.ok(Math.abs(n - r.convert(i, 1, r.convert(i, 0, n))) < 1e-9);
  assert.equal(r.rank(6, 0, 60), 85);
  assert.equal(r.rank(6, 0, 61), 50);
  assert.equal(r.accept_file(7, 31999999, 1), 1);
  assert.equal(r.accept_file(8, 0, 1), 0);
});
