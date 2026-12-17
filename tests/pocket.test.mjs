import test from "node:test";
import assert from "node:assert/strict";
import { changeTimer, elapsed, duration, route, progress } from "../core/pocket.mjs";
test("stopwatch preserves elapsed time during pauses and resumes", () => {
  const a = changeTimer({ since: null, accumulated: 0 }, 100);
  const b = changeTimer(a, 1400);
  assert.equal(elapsed(b, 9000), 1300);
  assert.equal(elapsed(changeTimer(b, 9400), 10100), 2000);
  assert.equal(duration(3700000), "01:01:40");
});
test("island meters clamp input and route queries isolate user text", () => {
  assert.equal(progress(8, 4), 100);
  assert.equal(progress(-10, 2), 0);
  assert.equal(progress(3, 0), 0);
  const u = new URL(route("A&x=1", "B #2", "transit"));
  assert.equal(u.hostname, "www.google.com");
  assert.equal(u.searchParams.get("origin"), "A&x=1");
  assert.equal(u.searchParams.get("destination"), "B #2");
  assert.equal(route("A", "B", "unknown"), "");
});
