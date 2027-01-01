import { readyProfile } from "./desktop-profile.mjs";
import { _electron as electron, expect } from "@playwright/test";
import http from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const profile = await mkdtemp(path.join(os.tmpdir(), "bruma-blocking-"));
await readyProfile(profile);
let received = 0;
const hits = new Map();
const server = http.createServer((req, res) => {
  hits.set(req.url, req.headers);
  res.setHeader("Cache-Control", "no-store");
  if (req.url === "/matomo.js") {
    received++;
    res.setHeader("Content-Type", "text/javascript");
    res.end("tracker fixture");
  } else {
    res.setHeader("Content-Type", "text/html");
    res.end("<title>Local test</title><h1>Fixture</h1>");
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let app, page;
const launch = async () => {
  const started = Date.now();
  app = await electron.launch({
    args: [
      ".",
      ...(process.platform === "linux" && !process.env.DISPLAY
        ? ["--ozone-platform=headless"]
        : []),
    ],
    env: { ...process.env, BRUMA_DATA_DIR: profile },
  });
  try {
    page = await app.firstWindow({ timeout: process.platform === "win32" ? 90000 : 30000 });
  } catch (error) {
    console.error("Blocking fixture startup failed", {
      elapsedMs: Date.now() - started,
      exitCode: app.process().exitCode,
    });
    throw error;
  }
  console.log(`Blocking fixture window ready in ${Date.now() - started}ms`);
  await page.waitForFunction(() => !!window.bruma);
};
const command = (action, data) =>
  page.evaluate(([a, d]) => window.bruma.invoke(a, d), [action, data]);
const settled = async () => {
  await expect
    .poll(
      async () => {
        const s = await command("state");
        return s.tabs.find((t) => t.id === s.activeId)?.loading;
      },
      { timeout: 20000 },
    )
    .toBe(false);
};
const navigate = async () => {
  await command("navigate", `${origin}/`);
  await settled();
};
const fetchTracker = async () => {
  const s = await command("state");
  return app.evaluate(
    async ({ webContents }, privateMode) => {
      const wc = webContents
        .getAllWebContents()
        .find(
          (w) =>
            w.getURL().startsWith("http://127.0.0.1:") && w.session.isPersistent() !== privateMode,
        );
      return wc.executeJavaScript(
        'fetch("/matomo.js", {cache:"no-store"}).then(r => r.text()).catch(() => "blocked")',
      );
    },
    s.tabs.find((t) => t.id === s.activeId).private,
  );
};
try {
  await launch();
  await command("settings", { privacySignal: true, blockPings: true, cleanLinks: true });
  await command("navigate", origin + "/privacy?utm_source=social&item=42&fbclid=testing");
  await settled();
  expect(hits.get("/privacy?item=42")?.["sec-gpc"]).toBe("1");
  const sendBeacon = (url) =>
    app.evaluate(({ webContents }, url) => {
      const wc = webContents
        .getAllWebContents()
        .find((w) => w.getURL().startsWith("http://127.0.0.1:"));
      return wc.executeJavaScript("navigator.sendBeacon(" + JSON.stringify(url) + ",'ok')");
    }, url);
  const stateBefore = await command("state");
  const before = stateBefore.tabs.find((t) => t.id === stateBefore.activeId).blocked;
  expect(await sendBeacon("/denied")).toBe(true);
  await expect
    .poll(async () => {
      const s = await command("state");
      return s.tabs.find((t) => t.id === s.activeId).blocked;
    })
    .toBeGreaterThan(before);
  expect(hits.has("/denied")).toBe(false);
  await command("settings", { privacySignal: false, blockPings: false });
  expect(await sendBeacon("/allowed")).toBe(true);
  await expect.poll(() => hits.has("/allowed")).toBe(true);
  expect(hits.get("/allowed")["sec-gpc"]).toBeUndefined();
  expect(hits.has("/denied")).toBe(false);
  await navigate();
  expect((await command("state")).blocking.mode).toBe("easyprivacy");
  expect(await fetchTracker()).toBe("blocked");
  expect(received).toBe(0);
  await page.getByRole("button", { name: "Protección de privacidad", exact: true }).click();
  await page.getByRole("switch", { name: "Desactivar bloqueo en este sitio" }).click();
  await settled();
  await expect(
    page.getByRole("switch", { name: "Desactivar bloqueo en este sitio" }),
  ).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Cerrar panel" }).click();
  expect(await fetchTracker()).toBe("tracker fixture");
  expect(received).toBe(1);
  await expect(
    command("tracker-exception", { origin: "https://elsewhere.test", disabled: true }),
  ).rejects.toThrow(/sitio/);
  await app.close();
  app = null;
  expect(
    JSON.parse(await readFile(path.join(profile, "preferences.json"), "utf8")).blockingExceptions,
  ).toEqual([origin]);
  await launch();
  await navigate();
  expect((await command("state")).blocking.excepted).toBe(true);
  expect(await fetchTracker()).toBe("tracker fixture");
  await command("new-tab", { private: true });
  await navigate();
  expect((await command("state")).blocking.excepted).toBe(false);
  expect(await fetchTracker()).toBe("blocked");
  await command("reset-tracker-exceptions");
  await settled();
  await command("tracker-exception", { origin, disabled: true });
  await settled();
  expect(await fetchTracker()).toBe("tracker fixture");
  await command("close-tab", (await command("state")).activeId);
  await command("new-tab", { private: true });
  await navigate();
  expect((await command("state")).blocking.excepted).toBe(false);
  expect(await fetchTracker()).toBe("blocked");
  await command("settings", { blockTrackers: false });
  await settled();
  expect(await fetchTracker()).toBe("tracker fixture");
  await app.close();
  app = null;
  expect(
    JSON.parse(await readFile(path.join(profile, "preferences.json"), "utf8")).blockingExceptions,
  ).toEqual([]);
  console.log(
    "PASS: real EasyPrivacy request blocking, UI site exception, persistence, exact-origin guard, private isolation/deletion and global opt-out; local HTTP fixtures only.",
  );
} finally {
  if (app) await app.close();
  await new Promise((resolve) => server.close(resolve));
  await rm(profile, { recursive: true, force: true });
}
