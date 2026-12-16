import { _electron as electron, expect } from "@playwright/test";
import http from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const profile = await mkdtemp(path.join(os.tmpdir(), "bruma-test-"));
const server = http.createServer((req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(
    `<title>${req.url === "/next" ? "Segunda página" : "Página de prueba"}</title><h1>Una web real</h1><script>document.body.dataset.script='yes'</script><a href="/next">Siguiente</a>`,
  );
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const url = `http://127.0.0.1:${server.address().port}/`;
let app;
try {
  app = await electron.launch({
    args: [
      ".",
      ...(process.platform !== "linux" || process.env.DISPLAY ? [] : ["--ozone-platform=headless"]),
    ],
    env: { ...process.env, BRUMA_DATA_DIR: profile },
    timeout: 20000,
  });
  const page = await app.firstWindow();
  await expect(
    page.getByRole("heading", { name: "Tu navegador. Tus reglas.", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Elegir privacidad", exact: true }).click();
  await page.getByRole("button", { name: "Aplicar y elegir datos", exact: true }).click();
  await page.getByRole("button", { name: "Empezar a navegar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "siam", exact: true })).toBeVisible();
  const command = (action, data) =>
    page.evaluate(([a, d]) => window.bruma.invoke(a, d), [action, data]);
  const guest = (expression) =>
    app.evaluate(async ({ webContents }, source) => {
      const wc = webContents
        .getAllWebContents()
        .find((w) => w.getURL().startsWith("http://127.0.0.1:"));
      if (!wc) return null;
      try {
        return await wc.executeJavaScript(source);
      } catch {
        return "__loading__";
      }
    }, expression);
  await command("navigate", url);
  await expect.poll(async () => (await command("state")).tabs[0].title).toBe("Página de prueba");
  expect(await guest('document.querySelector("h1").textContent')).toBe("Una web real");
  expect(await guest("document.body.dataset.script")).toBe("yes");
  expect(await guest("typeof window.bruma")).toBe("undefined");
  expect(await guest("typeof require")).toBe("undefined");
  await guest('document.cookie="normal=present;path=/"');
  await command("bookmark");
  expect((await command("state")).bookmarks).toHaveLength(1);
  await command("navigate", `${url}next`);
  await expect.poll(async () => (await command("state")).tabs[0].canBack).toBe(true);
  await command("back");
  await expect.poll(async () => (await command("state")).tabs[0].url).toBe(url);
  await page.getByRole("button", { name: "Opciones del navegador", exact: true }).click();
  await page.getByRole("button", { name: "Nueva pestaña privada", exact: true }).click();
  const privateId = (await command("state")).activeId;
  await command("navigate", url);
  await expect
    .poll(async () => (await command("state")).tabs.find((t) => t.id === privateId)?.loading)
    .toBe(false);
  const privateCookies = await app.evaluate(async ({ webContents }) => {
    const wc = webContents
      .getAllWebContents()
      .find((w) => w.getURL().startsWith("http:") && !w.session.isPersistent());
    await wc.executeJavaScript('document.cookie="private=secret;path=/"');
    await wc.executeJavaScript('localStorage.setItem("private-secret","temporary")');
    return wc.session.cookies.get({});
  });
  expect(privateCookies.some((c) => c.name === "normal")).toBe(false);
  expect(privateCookies.some((c) => c.name === "private")).toBe(true);
  await command("close-tab", privateId);
  const afterClose = await app.evaluate(
    async ({ session }, id) => session.fromPartition(`private-${id}`).cookies.get({}),
    privateId,
  );
  expect(afterClose).toHaveLength(0);
  await command("new-tab", { private: true });
  const reopenedPrivate = (await command("state")).activeId;
  await command("navigate", url);
  await expect
    .poll(async () => (await command("state")).tabs.find((t) => t.id === reopenedPrivate)?.loading)
    .toBe(false);
  const freshPrivate = await app.evaluate(async ({ webContents }) => {
    const wc = webContents
      .getAllWebContents()
      .find((w) => w.getURL().startsWith("http:") && !w.session.isPersistent());
    return {
      cookies: await wc.session.cookies.get({}),
      saved: await wc.executeJavaScript('localStorage.getItem("private-secret")'),
    };
  });
  expect(freshPrivate.cookies.some((c) => c.name === "normal" || c.name === "private")).toBe(false);
  expect(freshPrivate.saved).toBe(null);
  await command("close-tab", reopenedPrivate);
  await command("settings", { mode: "minimal" });
  await expect.poll(async () => (await command("state")).tabs[0].loading).toBe(false);
  // JavaScript is disabled even for executeJavaScript; inspect the DOM through CDP instead.
  const minimalHTML = await app.evaluate(async ({ webContents }) => {
    const wc = webContents
      .getAllWebContents()
      .find((w) => w.getURL().startsWith("http://127.0.0.1:"));
    wc.debugger.attach("1.3");
    try {
      const { root } = await wc.debugger.sendCommand("DOM.getDocument");
      return (
        await wc.debugger.sendCommand("DOM.getOuterHTML", {
          nodeId: root.nodeId,
        })
      ).outerHTML;
    } finally {
      wc.debugger.detach();
    }
  });
  expect(minimalHTML).toContain("Una web real");
  expect(minimalHTML).not.toMatch(/<body[^>]*data-script=/);
  await command("settings", { mode: "balanced" });
  await expect.poll(async () => await guest("document.body.dataset.script")).toBe("yes");
  await guest('fetch("https://www.google-analytics.com/collect").catch(() => {})');
  await expect.poll(async () => (await command("state")).tabs[0].blocked).toBeGreaterThan(0);
  const lookup = await command("network", "http://localhost");
  expect(lookup.addresses.length).toBeGreaterThan(0);
  await expect(command("assistant", "hola")).rejects.toThrow(/Activa/);
  await expect(command("navigate", "file:///etc/passwd")).rejects.toThrow(/HTTP/);
  await command("settings", { theme: "forest" });
  await command("clear-data");
  expect((await command("state")).tabs).toHaveLength(1);
  const cookies = await app.evaluate(async ({ session }) =>
    session.fromPartition("persist:bruma-web").cookies.get({}),
  );
  expect(cookies).toHaveLength(0);
  await app.close();
  app = null;
  app = await electron.launch({
    args: [
      ".",
      ...(process.platform !== "linux" || process.env.DISPLAY ? [] : ["--ozone-platform=headless"]),
    ],
    env: { ...process.env, BRUMA_DATA_DIR: profile },
  });
  const restarted = await app.firstWindow();
  await expect(restarted.locator("html")).toHaveAttribute("data-theme", "forest");
  const restored = await restarted.evaluate(() => window.bruma.invoke("state"));
  expect(restored.bookmarks).toHaveLength(1);
  expect(restored.tabs[0].url).toBe("bruma://inicio");
  console.log(
    "PASS: real Chromium navigation + history, renderer isolation, bookmarks, private cookie isolation + deletion, script blocking, tracker blocking, DNS, AI opt-in, unsafe URL rejection, clear data, restart + persistence.",
  );
} finally {
  if (app) await app.close();
  await new Promise((resolve) => server.close(resolve));
  await rm(profile, { recursive: true, force: true });
}
