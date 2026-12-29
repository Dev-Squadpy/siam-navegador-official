import { readyProfile } from "./desktop-profile.mjs";
import { _electron as electron, expect } from "@playwright/test";
import http from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const base = await mkdtemp(path.join(os.tmpdir(), "bruma-spaces-"));
await readyProfile(base);
const server = http.createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end(`<title>${req.url}</title><h1>Identidad</h1>`);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;
const apps = [];
async function launch(id) {
  const binary = process.env.BRUMA_EXECUTABLE;
  const app = await electron.launch({
    ...(binary ? { executablePath: path.resolve(binary) } : {}),
    args: [
      ...(!binary ? ["."] : []),
      ...(id ? [`--bruma-profile=${id}`] : []),
      ...(process.platform === "linux" && !process.env.DISPLAY
        ? ["--ozone-platform=headless"]
        : []),
    ],
    env: { ...process.env, BRUMA_DATA_DIR: base },
  });
  apps.push(app);
  const page = await app.firstWindow();
  await page.waitForFunction(() => !!window.bruma);
  const command = (a, d) => page.evaluate(([a, d]) => window.bruma.invoke(a, d), [a, d]);
  const visit = async (url) => {
    await command("navigate", url);
    await expect
      .poll(async () => {
        const s = await command("state");
        return s.tabs.find((t) => t.id === s.activeId).loading;
      })
      .toBe(false);
  };
  const guest = (source) =>
    app.evaluate(async ({ webContents }, source) => {
      const wc = webContents.getAllWebContents().find((w) => w.getURL().startsWith("http:"));
      return wc.executeJavaScript(source);
    }, source);
  return { app, page, command, visit, guest };
}
try {
  const primary = await launch();
  if (process.platform === "win32" && !process.env.BRUMA_EXECUTABLE) {
    const link = await primary.app.evaluate(async ({ shell, app, nativeImage }, base) => {
      const { saveLauncher } = process.getBuiltinModule("module").createRequire(process.execPath)(
        app.getAppPath() + "/electron/launcher.cjs",
      );
      const img = nativeImage.createFromPath(app.getAppPath() + "/dist/brand/siam.png");
      await saveLauncher(shell, base, base, process.execPath, "default", img);
      return shell.readShortcutLink(
        base + "/Microsoft/Windows/Start Menu/Programs/Siam Personal.lnk",
      );
    }, base);
    expect(link.icon).toContain("siam-personal.ico");
  }
  await primary.visit(origin + "/principal");
  expect(
    await primary.guest(
      "typeof window.bruma + '/' + typeof window.require + '/' + typeof window.process",
    ),
  ).toBe("undefined/undefined/undefined");
  await primary.guest('sessionStorage.setItem("secret","A");indexedDB.open("onlyA",1)');
  await primary.command("settings", { clickEffect: "stars" });
  await primary.page.emulateMedia({ reducedMotion: "no-preference" });
  expect(
    await primary.page.evaluate(() => {
      document.dispatchEvent(new PointerEvent("pointerdown", { button: 0, isPrimary: true }));
      return document.querySelectorAll("[data-siam-particle]").length;
    }),
  ).toBe(7);
  await expect(primary.page.locator("[data-siam-particle]")).toHaveCount(0);
  await primary.page.emulateMedia({ reducedMotion: "reduce" });
  await primary.page.evaluate(() =>
    document.dispatchEvent(new PointerEvent("pointerdown", { button: 0, isPrimary: true })),
  );
  expect(await primary.page.locator("[data-siam-particle]").count()).toBe(0);
  await primary.page.waitForTimeout(1000);
  console.log(
    "Siam one local page",
    await primary.app.evaluate(({ app }) => {
      const metrics = app.getAppMetrics();
      return {
        chrome: process.versions.chrome,
        electron: process.versions.electron,
        processes: metrics.length,
        workingSetMiB: Math.round(
          metrics.reduce((sum, p) => sum + p.memory.workingSetSize, 0) / 1024,
        ),
        privateMiB: Math.round(metrics.reduce((sum, p) => sum + p.memory.privateBytes, 0) / 1024),
      };
    }),
  );

  await primary.guest(
    'document.cookie="identity=principal;path=/";localStorage.setItem("identity","principal")',
  );
  await primary.command("bookmark", { title: "Solo principal" });
  // Create via UI; opening uses the same validated profile argument exercised below.
  await primary.page.getByRole("button", { name: "Opciones del navegador" }).click();
  await primary.page.getByRole("button", { name: "Tu espacio", exact: true }).click();
  await primary.page.getByRole("button", { name: "Gestionar espacios", exact: true }).click();
  await primary.page.getByLabel("Nombre del espacio").fill("Trabajo");
  await primary.page.getByRole("button", { name: "Crear espacio", exact: true }).click();
  await expect(
    primary.page.getByRole("button", { name: "Abrir Trabajo", exact: true }),
  ).toBeVisible();
  const info = (await primary.command("state")).identities.find((i) => i.name === "Trabajo");
  await primary.page.getByLabel("Cerrar panel").click();
  const other = await launch(info.id);
  await other.visit(origin + "/trabajo");
  expect((await other.command("state")).identity.id).toBe(info.id);
  expect((await other.command("state")).settings.theme).toBe("forest");
  expect((await other.command("state")).bookmarks).toHaveLength(0);
  expect(await other.guest('sessionStorage.getItem("secret")')).toBe(null);
  expect(await other.guest("indexedDB.databases().then(d=>d.map(x=>x.name))")).not.toContain(
    "onlyA",
  );
  expect(await other.guest("document.cookie")).not.toContain("principal");
  expect(await other.guest('localStorage.getItem("identity")')).toBe(null);
  await other.guest('document.cookie="identity=trabajo;path=/;max-age=86400"');
  expect(await primary.guest("document.cookie")).toContain("principal");
  await other.app.close();
  apps.splice(apps.indexOf(other.app), 1);
  const restarted = await launch(info.id);
  await restarted.visit(origin + "/again");
  expect(await restarted.guest("document.cookie")).toContain("trabajo");
  await primary.command("new-tab");
  await primary.visit(origin + "/segunda");
  const tabs = (await primary.command("state")).tabs;
  await primary.command("split-tab", tabs[0].id);
  const rectangles = await primary.app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]
      .contentView.children.filter(
        (v) => v.webContents?.getURL().startsWith("http:") && v.getVisible(),
      )
      .map((v) => v.getBounds())
      .sort((a, b) => a.x - b.x),
  );
  expect(rectangles).toHaveLength(2);
  expect(rectangles[0].x + rectangles[0].width).toBeLessThan(rectangles[1].x);
  await primary.command("activate", tabs[0].id);
  expect((await primary.command("state")).splitIds).toHaveLength(2);
  await primary.command("overlay", true);
  expect(
    await primary.app.evaluate(
      ({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()[0].contentView.children.filter(
          (v) => v.webContents?.getURL().startsWith("http:") && v.getVisible(),
        ).length,
    ),
  ).toBe(0);
  await primary.command("overlay", false);
  await primary.command("close-tab", tabs[0].id);
  expect((await primary.command("state")).splitIds).toBe(null);
  console.log(
    "PASS: identity creation UI, independent processes, cookie/localStorage/bookmark isolation, cookie persistence after restart, split geometry, focus, overlays and close.",
  );
} finally {
  for (const app of apps) await app.close();
  await new Promise((r) => server.close(r));
  await rm(base, { recursive: true, force: true });
}
