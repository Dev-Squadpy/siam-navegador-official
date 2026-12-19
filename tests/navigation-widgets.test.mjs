import test from "node:test";
import assert from "node:assert/strict";
import { sessionVisit, sessionMove } from "../core/session-navigation.mjs";
import {
  cleanPlaces,
  cleanWeather,
  weatherURL,
  dayProgress,
  taskProgress,
} from "../core/widget-data.mjs";
test("session back/forward preserves home and truncates a replaced branch without persistence", () => {
  const t = { url: "bruma://inicio" };
  sessionVisit(t, "https://example.org/a");
  sessionVisit(t, "https://example.org/b");
  assert.equal(t.canBack, true);
  assert.equal(t.canForward, false);
  assert.equal(sessionMove(t, -1), "https://example.org/a");
  assert.equal(t.canForward, true);
  assert.equal(sessionMove(t, -1), "bruma://inicio");
  assert.equal(t.canBack, false);
  assert.equal(sessionMove(t, -1), "");
  assert.equal(sessionMove(t, 1), "https://example.org/a");
  sessionVisit(t, "https://example.org/c");
  assert.equal(t.canForward, false);
  assert.equal(sessionMove(t, 1), "");
  assert.deepEqual(t.trail, ["bruma://inicio", "https://example.org/a", "https://example.org/c"]);
  for (let i = 0; i < 150; i++) sessionVisit(t, "https://example.org/" + i);
  assert.equal(t.trail.length, 100);
});
test("weather uses fixed providers and rejects invalid coordinates or malformed payloads", () => {
  assert.equal(cleanPlaces({ results: [{ name: "City", latitude: 500, longitude: 0 }] }).length, 0);
  const p = cleanPlaces({
    results: [{ name: "Encarnación", country: "Paraguay", latitude: -27.33, longitude: -55.86 }],
  })[0];
  const u = new URL(weatherURL(p));
  assert.equal(u.origin, "https://api.open-meteo.com");
  assert.equal(u.searchParams.get("latitude"), "-27.33");
  assert.throws(() => weatherURL({ latitude: Infinity, longitude: 0 }));
  assert.throws(() => cleanWeather({ current: { temperature_2m: 1000, weather_code: 0 } }));
  const w = cleanWeather({
    current: { temperature_2m: 23, weather_code: 3 },
    daily: {
      time: ["2026-12-06", "bad"],
      temperature_2m_min: [15, 20],
      temperature_2m_max: [26, 27],
    },
  });
  assert.equal(w.days.length, 1);
  assert.equal(w.temperature, 23);
  assert.equal(w.wind, null);
});
test("widgets calculate progress from actual task and clock data", () => {
  assert.deepEqual(taskProgress([]), { done: 0, total: 0, percent: 0 });
  assert.deepEqual(taskProgress([{ done: true }, { done: false }]), {
    done: 1,
    total: 2,
    percent: 50,
  });
  assert.equal(dayProgress(new Date(2026, 11, 6, 12, 0)), 50);
});

test("hourly forecast uses city time, excludes older and invalid temperatures, and keeps zero rain", () => {
  const w = cleanWeather({
    current: {
      temperature_2m: 20,
      weather_code: 0,
      time: "2026-12-19T22:45",
      relative_humidity_2m: 68,
      apparent_temperature: 22,
    },
    hourly: {
      time: ["2026-12-19T21:00", "2026-12-19T22:00", "2026-12-19T23:00", "2026-12-20T00:00"],
      temperature_2m: [20, 19, null, 17],
      precipitation_probability: [30, 0, 0, 40],
    },
  });
  assert.deepEqual(
    w.hours.map((h) => [h.time, h.temperature, h.rain]),
    [
      ["22:00", 19, 0],
      ["00:00", 17, 40],
    ],
  );
  assert.equal(w.humidity, 68);
  assert.equal(w.apparent, 22);
});
