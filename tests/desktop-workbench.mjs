import { selectSettings } from "./settings-navigation.mjs";
import { readyProfile } from "./desktop-profile.mjs";
import { _electron, expect } from "@playwright/test";
import { NAVIGATION_LAYOUTS } from "../core/navigation-layouts.mjs";
import { mkdtemp, rm } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { zipSync, strToU8 } from "fflate";
const profile = await mkdtemp(path.join(os.tmpdir(), "siam-workbench-"));
await readyProfile(profile);
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAGklEQVR4nGNoWPD/PyWYYdSAUQNGDRguBgAAZPweLu+tah0AAAAASUVORK5CYII=",
  "base64",
);
let blockedRequests = 0;
const server = http.createServer((req, res) => {
  if (req.headers.host.startsWith("blocked.fixture.test")) {
    blockedRequests++;
    res.end("window.adLoaded=true");
    return;
  }
  if (req.url === "/icon.png") {
    res.setHeader("content-type", "image/png");
    res.end(png);
    return;
  }
  res.setHeader("content-type", "text/html");
  res.end(
    '<meta name="theme-color" content="#aaccff"><link rel="icon" href="/icon.png"><title>Workbench fixture</title><h1>Local fixture</h1><div class="siam-user-style-target">Sponsor</div>',
  );
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port,
  url = `http://127.0.0.1:${port}`;
let app, page;
try {
  app = await _electron.launch({
    ...(process.env.BRUMA_EXECUTABLE
      ? { executablePath: path.resolve(process.env.BRUMA_EXECUTABLE) }
      : {}),
    args: [
      ...(process.env.BRUMA_EXECUTABLE ? [] : ["."]),
      "--host-resolver-rules=MAP blocked.fixture.test 127.0.0.1",
      ...(process.platform === "linux" && !process.env.DISPLAY
        ? ["--ozone-platform=headless"]
        : []),
    ],
    env: { ...process.env, BRUMA_DATA_DIR: profile },
  });
  page = await app.firstWindow();
  const command = (a, d) => page.evaluate(([a, d]) => window.bruma.invoke(a, d), [a, d]);
  await expect(page.getByRole("heading", { name: "siam", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Barras y distribución");
  await page.getByRole("button", { name: /^Siam GX/ }).click();
  await expect(page.locator(".app")).toHaveClass(/edition-gamer/);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dusk");
  const zipped = zipSync({
    "manifest.json": strToU8(
      JSON.stringify({
        name: "Portable theme",
        theme: {
          colors: {
            frame: [17, 19, 27],
            tab_background_text: [240, 240, 240],
            bookmark_text: [170, 204, 255],
          },
        },
      }),
    ),
  });
  await page.getByText("Temas de Chrome, Firefox y Opera GX", { exact: true }).click();
  await page
    .getByLabel("Importar tema externo", { exact: true })
    .setInputFiles({ name: "theme.zip", mimeType: "application/zip", buffer: Buffer.from(zipped) });
  await expect(page.getByText("Portable theme", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Aplicar tema importado", exact: true }).click();
  await expect.poll(async () => (await command("state")).settings.customAccent).toBe("#aaccff");
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await command("navigate", url);
  const first = (await command("state")).activeId;
  await expect
    .poll(async () => (await command("state")).tabs.find((t) => t.id === first).title)
    .toBe("Workbench fixture");
  await expect
    .poll(async () => (await command("state")).tabs.find((t) => t.id === first).favicon || "")
    .toMatch(/^data:image\/png;base64,/);
  await expect
    .poll(async () => (await command("state")).tabs.find((t) => t.id === first).pageColor)
    .toBe("#aaccff");
  const content = async (code) =>
    app.evaluate(
      async ({ webContents }, { url, code }) => {
        const wc = webContents
          .getAllWebContents()
          .find((w) => w.getURL() === url || w.getURL() === url + "/");
        return wc.executeJavaScript(code);
      },
      { url, code },
    );
  expect(
    await content('getComputedStyle(document.querySelector(".siam-user-style-target")).display'),
  ).toBe("block");
  await command("settings", {
    siteStyles: [{ origin: url, css: ".siam-user-style-target {display:none !important}" }],
    forceDarkPages: true,
    blockedDomains: ["blocked.fixture.test"],
  });
  expect(
    await content('getComputedStyle(document.querySelector(".siam-user-style-target")).display'),
  ).toBe("none");
  expect(await content("getComputedStyle(document.documentElement).filter")).toContain("invert");
  expect(
    await app.evaluate(
      ({ webContents }, url) =>
        webContents
          .getAllWebContents()
          .find((w) => w.getURL() === url + "/")
          ?.getWebRTCIPHandlingPolicy(),
      url,
    ),
  ).toBe("disable_non_proxied_udp");
  await content(`fetch('http://blocked.fixture.test:${port}/ad.js').catch(()=>null)`);
  expect(blockedRequests).toBe(0);
  await command("settings", { siteStyles: [], forceDarkPages: false });
  await expect
    .poll(() =>
      content('getComputedStyle(document.querySelector(".siam-user-style-target")).display'),
    )
    .toBe("block");
  await expect
    .poll(() => content("getComputedStyle(document.documentElement).filter"))
    .toBe("none");
  for (const patch of [
    ...NAVIGATION_LAYOUTS.map((p) => p.settings),
    {
      tabLayout: "horizontal",
      addressPosition: "bottom",
      tabsBottom: true,
      sidebar: ["chatgpt"],
      sidebarPosition: "bottom",
    },
    {
      tabLayout: "vertical",
      addressPosition: "bottom",
      tabSide: "right",
      focusTabs: false,
      sidebarPosition: "right",
    },
    {
      tabLayout: "vertical",
      addressPosition: "top",
      tabSide: "left",
      focusTabs: true,
      sidebarPosition: "left",
    },
  ]) {
    await command("settings", patch);
    await expect
      .poll(async () => {
        const rect = await page.locator(".content").evaluate((e) => {
          const r = e.getBoundingClientRect();
          return {
            x: Math.round(r.x),
            y: Math.round(r.y),
            width: Math.round(r.width),
            height: Math.round(r.height),
          };
        });
        const native = await app.evaluate(
          ({ BrowserWindow }, url) =>
            BrowserWindow.getAllWindows()[0]
              .contentView.children.find((v) => v.webContents?.getURL() === url + "/")
              ?.getBounds(),
          url,
        );
        return (
          native &&
          Math.abs(native.x - rect.x) <= 1 &&
          Math.abs(native.y - rect.y) <= 1 &&
          Math.abs(native.width - rect.width) <= 1 &&
          Math.abs(native.height - rect.height) <= 1
        );
      })
      .toBe(true);
  }
  await command("new-tab");
  await command("suspend-tab", first);
  expect((await command("state")).tabs.find((t) => t.id === first).suspended).toBe(true);
  await command("activate", first);
  await expect
    .poll(async () => (await command("state")).tabs.find((t) => t.id === first).loading)
    .toBe(false);
  expect((await command("state")).tabs.find((t) => t.id === first).suspended).toBe(false);
  await command("mute-tab", first);
  expect((await command("state")).tabs.find((t) => t.id === first).muted).toBe(true);
  await command("home");
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Barras y distribución");
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1280, 900));
  await page.locator("#siam-workbench").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "artifacts/siam-0.10-workbench.png", animations: "disabled" });
  console.log(
    "PASS: gamer layout, cross-browser theme conversion, local favicon/color, reversible per-site CSS/dark mode, WebRTC policy, custom domain blocking, native bounds for modular layouts, suspend/resume and mute.",
  );
} finally {
  if (app) await app.close();
  await new Promise((r) => server.close(r));
  await rm(profile, { recursive: true, force: true });
}
