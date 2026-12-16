import test from "node:test";
import assert from "node:assert/strict";
import {
  dateOrdinal,
  addDays,
  differenceDays,
  cleanHabits,
  habitStats,
  toggleHabitDay,
} from "../core/life-tools.mjs";
import { cleanOrganizer } from "../core/organizer.mjs";
import { cleanProfile } from "../core/profile.cjs";
import { domainRulesFromLists } from "../core/domain-filter.mjs";
import catalog from "../core/integrations.json" with { type: "json" };

test("date arithmetic validates leap days and counts calendar days independently of DST", () => {
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
  assert.equal(addDays("2024-02-29", 1), "2024-03-01");
  assert.equal(differenceDays("2026-03-07", "2026-03-09"), 2);
  assert.equal(differenceDays("2026-12-04", "2026-12-07", true), 1);
  assert.equal(differenceDays("2026-12-07", "2026-12-04", true), -1);
  for (const value of ["2025-02-29", "2026-13-01", "2026-04-31", "x", "1899-12-31"])
    assert.throws(() => dateOrdinal(value));
  assert.throws(() => addDays("2026-01-01", 1.2));
});
test("habit completion is reversible, bounded, deduplicated and preserved across profile serialization", () => {
  const h = {
    id: "read",
    title: "Leer",
    days: ["2026-12-04", "2026-12-05", "2026-12-05", "invalid"],
  };
  const done = toggleHabitDay(h, "2026-12-06");
  assert.equal(habitStats(done, "2026-12-06").streak, 3);
  assert.equal(habitStats(done, "2026-12-07").streak, 3);
  assert.equal(habitStats(done, "2026-12-08").streak, 0);
  const undo = toggleHabitDay(done, "2026-12-06");
  assert.equal(habitStats(undo, "2026-12-06").done, false);
  const data = cleanOrganizer({
    habits: [done, done, { id: "bad", title: " " }],
    focus: { seconds: 50000, deadline: -1 },
  });
  assert.equal(data.habits.length, 1);
  assert.equal(data.focus.seconds, 7200);
  assert.equal(data.focus.deadline, 0);
  assert.deepEqual(cleanProfile(JSON.parse(JSON.stringify({ organizer: data }))).organizer.habits, [
    done,
  ]);
  assert.equal(
    cleanHabits(Array.from({ length: 200 }, (_, i) => ({ id: String(i), title: "x" }))).length,
    50,
  );
});
test("mobile domain conversion never reinterprets type/third-party/cosmetic/regex rules as global bans", () => {
  const result = domainRulesFromLists([
    "||ads.example^\n@@||safe.ads.example^\n||cdn.example^$third-party\n||type.example^$image\nsite.test##.ad\n/regexp/\n||evil.test/path^\n||ads.example^",
  ]);
  assert.deepEqual(result, { deny: ["ads.example"], allow: ["safe.ads.example"] });
});
test("service catalog has unique identifiers, explicit types and only fixed credential-free HTTPS targets", () => {
  assert.equal(new Set(catalog.map((i) => i.id)).size, catalog.length);
  for (const service of catalog) {
    assert.match(service.id, /^[a-z-]{1,40}$/);
    const url = new URL(service.url);
    assert.equal(url.protocol, "https:");
    assert.equal(url.username, "");
    assert.equal(url.password, "");
    assert.ok(["app", "web"].includes(service.kind));
  }
});
