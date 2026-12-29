import { readyProfile } from "./desktop-profile.mjs";
import { _electron as electron, expect } from "@playwright/test";
import http from "node:http";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const profile = await mkdtemp(path.join(os.tmpdir(), "bruma-features-"));
await readyProfile(profile);
const server = http.createServer((req, res) => {
  if (req.url === "/fail") {
    req.socket.destroy();
    return;
  }
  if (req.url === "/download") {
    res.writeHead(200, {
      "content-type": "application/octet-stream",
      "content-disposition": 'attachment; filename="example.txt"',
    });
    res.end("Downloaded with explicit consent.");
  } else {
    res.setHeader("content-type", "text/html");
    res.end(
      `<title>${req.url === "/private" ? "Private secret" : "Public page"}</title><h1>Test page</h1>`,
    );
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let app, page;
const launch = async () => {
  app = await electron.launch({
    args: [
      ".",
      ...(process.platform !== "linux" || process.env.DISPLAY ? [] : ["--ozone-platform=headless"]),
    ],
    env: { ...process.env, BRUMA_DATA_DIR: profile },
  });
  page = await app.firstWindow();
  await page.waitForFunction(() => !!window.bruma);
};
const command = (action, data) =>
  page.evaluate(([a, d]) => window.bruma.invoke(a, d), [action, data]);
const guest = (source) =>
  app.evaluate(async ({ webContents }, expression) => {
    const wc = webContents
      .getAllWebContents()
      .filter((w) => w.getURL().startsWith("http://127.0.0.1:"))
      .at(-1);
    return wc.executeJavaScript(expression);
  }, source);
const ready = async (url) => {
  await command("navigate", url);
  await expect
    .poll(async () => {
      const state = await command("state");
      return state.tabs.find((t) => t.id === state.activeId)?.loading;
    })
    .toBe(false);
};
try {
  await launch();
  await ready(`${origin}/public`);
  expect((await command("state")).history).toHaveLength(0);
  await command("settings", { historyDays: 7, restoreTabs: true });
  await ready(`${origin}/public`);
  await expect.poll(async () => (await command("state")).history.length).toBe(1);
  expect(await guest("Notification.requestPermission()")).toBe("denied");
  await command("permission", { origin, permission: "notifications", allow: true });
  await expect.poll(async () => (await command("state")).tabs[0].loading).toBe(false);
  expect(await guest("Notification.requestPermission()")).toBe("granted");
  await expect(
    command("permission", { origin: "https://other.test", permission: "camera", allow: true }),
  ).rejects.toThrow(/origen/);
  await command("bookmark", { title: "Saved page", folder: "Trabajo" });
  const bookmark = (await command("state")).bookmarks[0];
  await command("move-bookmark", { id: bookmark.id, folder: "Lectura" });
  expect((await command("state")).bookmarks[0].folder).toBe("Lectura");
  // Stub only the native chooser; keep real Electron DownloadItems and filesystem writes.
  await app.evaluate(({ dialog }) => {
    dialog.showSaveDialog = async () => ({ canceled: true });
  });
  await guest(`location.href=${JSON.stringify(`${origin}/download`)}`);
  await expect.poll(async () => (await command("state")).downloads[0]?.status).toBe("cancelled");
  const destination = path.join(profile, "example.txt");
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath });
  }, destination);
  await guest(`location.href=${JSON.stringify(`${origin}/download`)}`);
  await expect
    .poll(async () => (await command("state")).downloads[0]?.status, { timeout: 10000 })
    .toBe("completed");
  expect(await readFile(destination, "utf8")).toBe("Downloaded with explicit consent.");
  await command("new-tab", { private: true });
  await ready(`${origin}/private`);
  expect((await command("state")).site.permissions).toEqual({});
  await command("permission", { origin, permission: "camera", allow: true });
  await expect.poll(async () => (await command("state")).tabs.at(-1).loading).toBe(false);
  expect((await command("state")).site.permissions.camera).toBe(true);
  await app.close();
  app = null;
  const saved = JSON.parse(await readFile(path.join(profile, "preferences.json"), "utf8"));
  expect(JSON.stringify(saved)).not.toContain("/private");
  expect(saved.permissions[origin].camera).toBeUndefined();
  expect(saved.savedTabs).toEqual([{ url: `${origin}/public` }]);
  saved.savedTabs.push({ url: origin + "/active" });
  await writeFile(path.join(profile, "preferences.json"), JSON.stringify(saved));
  await launch();
  await expect.poll(async () => (await command("state")).tabs[0].url).toBe(`${origin}/public`);
  await expect.poll(async () => (await command("state")).tabs[0].loading).toBe(false);
  const cold = await command("state");
  expect(cold.tabs[0].suspended).toBe(true);
  expect(cold.tabs[1].id).toBe(cold.activeId);
  await command("close-tab", cold.activeId);
  await expect.poll(async () => (await command("state")).tabs[0].loading).toBe(false);
  const restored = await command("state");
  expect(restored.tabs[0].suspended).toBe(false);
  expect(restored.tabs).toHaveLength(1);
  expect(restored.tabs[0].url).toBe(`${origin}/public`);
  expect(restored.bookmarks[0].folder).toBe("Lectura");
  expect(restored.site.permissions.notifications).toBe(true);
  await command("reset-permissions");
  await expect.poll(async () => (await command("state")).tabs[0].loading).toBe(false);
  expect(await guest("Notification.requestPermission()")).toBe("denied");
  await command("settings", { historyDays: 0, restoreTabs: false });
  expect((await command("state")).history).toEqual([]);
  await command("navigate", `${origin}/fail`);
  await expect(page.getByRole("heading", { name: "Esta página no está disponible" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reintentar", exact: true })).toBeVisible();
  await command("clear-data");
  await app.close();
  app = null;
  const cleared = JSON.parse(await readFile(path.join(profile, "preferences.json"), "utf8"));
  expect(cleared.history).toEqual([]);
  expect(cleared.savedTabs).toEqual([]);
  expect(cleared.bookmarks).toHaveLength(1);
  await writeFile(path.join(profile, "preferences.json"), "{corrupt-profile");
  await launch();
  expect((await command("state")).storageError).toContain("No se modificará");
  await expect(command("settings", { restoreTabs: true })).rejects.toThrow(/No se modificará/);
  await command("new-tab");
  await app.close();
  app = null;
  expect(await readFile(path.join(profile, "preferences.json"), "utf8")).toBe("{corrupt-profile");
  console.log(
    "PASS: history opt-in, private exclusion, restore, bookmark folders, real permission grants/revocation, cancelled and completed downloads, persistence, deletion and preservation of unreadable profiles.",
  );
} finally {
  if (app) await app.close();
  await new Promise((resolve) => server.close(resolve));
  await rm(profile, { recursive: true, force: true });
}
