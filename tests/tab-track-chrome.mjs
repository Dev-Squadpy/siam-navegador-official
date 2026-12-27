import { chromium } from "playwright";
import assert from "node:assert/strict";
import probe from "../core/tab-track.cjs";
const browser = await chromium.launch({
  channel: process.env.SIAM_CHROME || "chrome",
  args: ["--autoplay-policy=no-user-gesture-required"],
});
try {
  const page = await browser.newPage();
  await page.route("**/*", (r) =>
    r.fulfill({ contentType: "text/html", body: "<title>Player</title><audio></audio>" }),
  );
  await page.goto("https://open.spotify.com/fixture");
  await page.evaluate(async () => {
    const audio = document.querySelector("audio");
    const ctx = new OfflineAudioContext(1, 8000 * 20, 8000);
    const osc = ctx.createOscillator();
    osc.connect(ctx.destination);
    osc.start();
    const pcm = (await ctx.startRendering()).getChannelData(0);
    const buf = new ArrayBuffer(44 + 2 * pcm.length),
      v = new DataView(buf);
    for (const [at, str] of [
      [0, "RIFF"],
      [8, "WAVEfmt "],
      [36, "data"],
    ])
      Array.from(str).forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
    for (const [at, n] of [
      [4, buf.byteLength - 8],
      [16, 16],
      [24, 8000],
      [28, 16000],
      [40, buf.byteLength - 44],
    ])
      v.setUint32(at, n, true);
    for (const [at, n] of [
      [20, 1],
      [22, 1],
      [32, 2],
      [34, 16],
    ])
      v.setUint16(at, n, true);
    pcm.forEach((x, i) => v.setInt16(44 + i * 2, x * 10, true));
    audio.src = URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
    await audio.play();
    navigator.mediaSession.metadata = new MediaMetadata({ title: "Noche", artist: "Grupo" });
  });
  const session = await page.context().newCDPSession(page);
  const {
    frameTree: { frame },
  } = await session.send("Page.getFrameTree");
  const { executionContextId: contextId } = await session.send("Page.createIsolatedWorld", {
    frameId: frame.id,
    worldName: "siam-test",
  });
  const read = async () =>
    (
      await session.send("Runtime.evaluate", {
        expression: "(" + probe.toString() + ")()",
        contextId,
        returnByValue: true,
      })
    ).result.value;
  const track = await read();
  console.log(track);
  assert.equal(track.eligible, true);
  assert.equal(track.artist, "Grupo");
  assert.equal(track.title, "Noche");
  await page.evaluate(() => {
    const a = document.querySelector("audio");
    a.pause();
    a.currentTime = 9;
  });
  const paused = await read();
  assert.equal(paused.playing, false);
  assert.equal(paused.time, 9);
} finally {
  await browser.close();
}
