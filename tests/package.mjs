import { readyProfile } from "./desktop-profile.mjs";
import { _electron as electron, expect } from "@playwright/test";
import { mkdtemp, rm, access, readdir } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
const outputs = await readdir("release");
const binary =
  process.env.BRUMA_EXECUTABLE ||
  (process.platform === "win32"
    ? "release/win-unpacked/Siam.exe"
    : process.platform === "darwin"
      ? `release/${outputs.find((name) => /^mac(-arm64)?$/.test(name))}/Siam.app/Contents/MacOS/Siam`
      : "release/linux-unpacked/siam-browser");
const profile = await mkdtemp(path.join(os.tmpdir(), "bruma-package-"));
await readyProfile(profile);
let app;
try {
  app = await electron.launch({
    executablePath: path.resolve(binary),
    args: process.platform === "linux" && !process.env.DISPLAY ? ["--ozone-platform=headless"] : [],
    env: { ...process.env, BRUMA_DATA_DIR: profile },
  });
  const page = await app.firstWindow();
  await expect(page.getByRole("heading", { name: "siam", exact: true })).toBeVisible();
  await page.screenshot({ path: "artifacts/bruma-native.png" });
  const logo = page.locator(".home-brand .siam-logo");
  await expect(logo).toBeVisible();
  const logoWidth = await logo.evaluate(async (element) => {
    const url = getComputedStyle(element).backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)?.[1];
    const image = new Image();
    image.src = url;
    await image.decode();
    return image.naturalWidth;
  });
  expect(logoWidth).toBeGreaterThan(256);
  const info = await app.evaluate(({ app }) => ({
    packaged: app.isPackaged,
    path: app.getAppPath(),
    resources: process.resourcesPath,
  }));
  expect(info.packaged).toBe(true);
  expect(info.path).toContain("app.asar");
  await access(path.join(info.resources, "THIRD_PARTY_NOTICES.txt"));
  await access(path.join(info.resources, "SIAM_LICENSE.txt"));
  const state = await page.evaluate(() => window.bruma.invoke("state"));
  expect(state.settings.historyDays).toBe(0);
  expect(state.blocking.mode).toBe("easyprivacy");
  expect(state.blocking.ruleCount).toBeGreaterThan(1000);
  expect(state.blocking.adBlocking).toBe(true);
  expect(state.blocking.lists).toHaveLength(2);
  expect(state.settings.searchEngine).toBe("duckduckgo");
  await page.getByRole("button", { name: "Opciones del navegador", exact: true }).click();
  await page.getByRole("button", { name: "Privacidad", exact: true }).click();
  await page.getByRole("button", { name: "VPN gratuita", exact: true }).click();
  await expect(page.getByRole("button", { name: "Conectar", exact: true })).toBeDisabled();
  await expect(page.getByText("Sin túnel verificado", { exact: true })).toBeVisible();
  console.log(
    "PASS: packaged app starts, loads UI and preload, exposes expected defaults and includes license notices.",
  );
} finally {
  if (app) await app.close();
  await rm(profile, { recursive: true, force: true });
}
