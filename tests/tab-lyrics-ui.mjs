import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  configFile: false,
  server: { host: "127.0.0.1", port: 4199 },
  optimizeDeps: { entries: ["tests/lyrics-fixture.jsx"] },
});
await server.listen();
const b = await chromium.launch({ channel: process.env.SIAM_CHROME || "chrome" });
try {
  const p = await b.newPage({ reducedMotion: "reduce" });
  p.setDefaultTimeout(30000);
  const calls = [],
    errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  await p.route(server.resolvedUrls.local[0], (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<main class="app"></main><script>window.bruma={}</script><script type="module" src="/tests/lyrics-fixture.jsx"></script>',
    }),
  );
  await p.route("https://lrclib.net/**", (r) => {
    const params = new URL(r.request().url()).searchParams;
    calls.push([...params.keys()]);
    return r.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      json: [
        {
          artistName: "Grupo",
          trackName: params.get("track_name"),
          duration: 180,
          syncedLyrics: "[00:01]Primera\n[00:09]Segunda",
        },
      ],
    });
  });
  await p.goto(server.resolvedUrls.local[0], { waitUntil: "commit" });
  const label = p.locator(".activity-summary strong");
  await label.waitFor();
  await p.waitForTimeout(1150);
  assert.equal(calls.length, 0);
  await p.evaluate(() => window.render());
  const expectLine = async (line) => label.filter({ hasText: line }).waitFor();
  await expectLine("Primera");
  await p.evaluate(() => Object.assign(window.track, { playing: false, time: 11 }));
  await expectLine("Segunda");
  await p.evaluate(() => Object.assign(window.track, { playing: true, time: 2 }));
  await expectLine("Primera");
  assert.deepEqual(calls, [["track_name", "artist_name"]]);
  await p.evaluate(() => {
    window.track.title = "Nuevo";
  });
  await p.waitForFunction(() =>
    document.querySelector(".activity-summary").textContent.includes("Nuevo"),
  );
  await expectLine("Primera");
  assert.equal(calls.length, 2);
  await p.evaluate(() => window.render(false, true));
  await p.locator(".si-verses .si-line").filter({ hasText: "Primera" }).waitFor({ timeout: 6000 });
  for (const width of [1100, 360]) {
    await p.setViewportSize({ width, height: 720 });
    await p.waitForTimeout(400);
    assert.ok(
      await p
        .locator(".activity-island")
        .evaluate((el) => el.getBoundingClientRect().width <= innerWidth),
    );
    if (process.env.SIAM_LYRICS_SHOTS)
      await p.locator(".activity-island").screenshot({ path: "../lyrics" + width + ".png" });
  }
  await p.locator(".auto-lyrics input").uncheck();
  await p.evaluate(() => (window.track.title = "Otra"));
  await p.waitForTimeout(2400);
  assert.equal(calls.length, 2);
  await p.evaluate(() => window.render(true));
  await p.waitForFunction(
    () => !document.querySelector(".activity-summary").textContent.includes("Primera"),
  );
  assert.deepEqual(errors, []);
  console.log("OK private, automatic lookup, pause, seek, change and private reset");
} finally {
  await b.close();
  await server.close();
}
