import test from "node:test";
import assert from "node:assert/strict";
import { solve, parseLyrics, currentLyric, activityBus } from "../src/island/tools.mjs";
test("calculator and conversions share a bounded arithmetic grammar", () => {
  assert.equal(solve("2+3*4", "Longitud", "m", "km"), "0.014");
  assert.equal(solve("(3,5+6,5)×20%"), "2");
  assert.equal(solve("32", "Temperatura", "°F", "°C"), "0");
  for (const expr of ["1/0", "alert(1)", "globalThis.x", "2+)", "9".repeat(151)])
    assert.throws(() => solve(expr));
});
test("lyric timeline follows playback after a seek", () => {
  const lines = parseLyrics("[00:03.10]B\n[00:01.15]A");
  assert.equal(currentLyric(lines, 0), "");
  assert.equal(currentLyric(lines, 4), "B");
  assert.equal(currentLyric(lines, 1.17), "A");
});
test("untrusted events cannot request code or private data, expiration removes old labels", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let list = [];
  const bus = activityBus(["action"], (v) => (list = v));
  const e = { kind: "action", title: "OK", status: "done", script: "invalid" };
  assert.equal(bus.send({ ...e, private: true }), false);
  assert.equal(bus.send({ ...e, kind: "admin" }), false);
  assert.equal(bus.send(e), true);
  assert.equal(list[0].script, undefined);
  t.mock.timers.tick(3601);
  assert.equal(list.length, 0);
  bus.dispose();
});
