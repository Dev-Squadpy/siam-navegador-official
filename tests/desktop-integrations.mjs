import { readyProfile } from "./desktop-profile.mjs";
import { _electron, expect } from "@playwright/test";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import http from "node:http";
import path from "node:path";
import os from "node:os";
const root = await mkdtemp(path.join(os.tmpdir(), "siam-integrations-"));
const profile = path.join(root, "siam"),
  source = path.join(root, "source"),
  sourceProfile = path.join(source, "Default");
await readyProfile(profile);
await mkdir(sourceProfile, { recursive: true });
await writeFile(
  path.join(sourceProfile, "Bookmarks"),
  JSON.stringify({
    roots: {
      bar: {
        name: "Trabajo",
        children: [{ name: "Marcador importado", url: "https://example.org/importado" }],
      },
    },
  }),
);
const sourceDB = new DatabaseSync(path.join(sourceProfile, "History"));
sourceDB.exec("CREATE TABLE urls(url TEXT,title TEXT,last_visit_time INTEGER)");
sourceDB
  .prepare("INSERT INTO urls VALUES(?,?,?)")
  .run(
    "https://example.org/history",
    "Historial importado",
    (BigInt(Date.now() - 1000) + 11644473600000n) * 1000n,
  );
sourceDB.close();
const server = http.createServer(async (req, res) => {
  if (req.url === "/api/chat") {
    let body = "";
    for await (const c of req) body += c;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ message: { content: "Respuesta del motor local de prueba" } }));
    return;
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(
    '<title>Referencia pública</title><style>.hidden-private{display:none}</style><div class="hidden-private">no-compartir</div><main><h1>Referencia local</h1><p>Contenido autorizado</p></main><form><input value="no-compartir"></form><script>window.secret="no-compartir"</script>',
  );
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const endpoint = `http://127.0.0.1:${server.address().port}`;
let app;
const launch = async () => {
  app = await _electron.launch({
    ...(process.env.BRUMA_EXECUTABLE
      ? { executablePath: path.resolve(process.env.BRUMA_EXECUTABLE) }
      : {}),
    chromiumSandbox: true,
    args: [...(process.env.BRUMA_EXECUTABLE ? [] : ["."]), "--ozone-platform=headless"],
    env: { ...process.env, BRUMA_DATA_DIR: profile },
    timeout: 30000,
  });
  return app.firstWindow();
};
try {
  let page = await launch();
  const cmd = (action, data) =>
    page.evaluate(([a, d]) => window.bruma.invoke(a, d), [action, data]);
  await expect(page.getByRole("heading", { name: "siam", exact: true })).toBeVisible();
  await expect(page.locator(".workspace-card")).toHaveCount(0);
  await cmd("settings", {
    surfaceStyles: { sidebar: { mode: "gradient", color: "#f5e4ff", secondary: "#daf7ff" } },
    sidebarWidth: 310,
    homeWidgets: ["notes"],
    assistantEnabled: true,
  });
  await expect
    .poll(async () => Math.round((await page.locator(".workspace-sidebar").boundingBox()).width))
    .toBe(310);
  await cmd("create-identity", { name: "Trabajo", theme: "dusk", sameAppearance: true });
  let state = await cmd("state");
  const identity = state.identities.find((i) => i.name === "Trabajo");
  const cloned = JSON.parse(
    await readFile(path.join(profile, "identities", identity.id, "preferences.json"), "utf8"),
  );
  expect(cloned.settings.sidebarWidth).toBe(310);
  expect(cloned.settings.theme).toBe("paper");
  expect(cloned.settings.surfaceStyles.sidebar.mode).toBe("gradient");
  expect(cloned.bookmarks).toBeUndefined();
  await page.getByRole("button", { name: "Opciones del navegador", exact: true }).click();
  await page.getByRole("button", { name: "Tu espacio", exact: true }).click();
  await page.getByRole("button", { name: "Importar datos de navegadores", exact: true }).click();
  await app.evaluate(({ dialog }, directory) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [directory] });
  }, source);
  await page
    .getByRole("button", { name: "Elegir carpeta Chrome / Edge / Brave / Vivaldi", exact: true })
    .click();
  await page.getByRole("checkbox", { name: "Carpeta elegida · Default", exact: true }).check();
  await page.getByRole("checkbox", { name: "Historial", exact: true }).check();
  await page
    .getByLabel("Frase de la bóveda de importación", { exact: true })
    .fill("frase de prueba suficientemente larga");
  await page.getByRole("button", { name: "Crear bóveda para importar", exact: true }).click();
  await page.getByLabel("CSV de contraseñas para importar", { exact: true }).setInputFiles([
    {
      name: "trabajo.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "name,url,username,password\nTrabajo,https://example.org,user-one,fixture-one",
      ),
    },
    {
      name: "personal.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "name,url,username,password\nPersonal,https://example.org,user-two,fixture-two",
      ),
    },
  ]);
  await page.getByRole("button", { name: "Revisar selección", exact: true }).click();
  await expect(page.locator(".import-row")).toHaveCount(4);
  await page.locator(".import-row").filter({ hasText: "user-two" }).getByRole("checkbox").uncheck();
  await page.getByRole("checkbox", { name: /Importar historial y activar/ }).check();
  await page.getByRole("button", { name: "Importar elementos seleccionados", exact: true }).click();
  await expect(
    page.getByText("Datos importados en el espacio actual", { exact: true }),
  ).toBeVisible();
  state = await cmd("state");
  expect(state.bookmarks).toHaveLength(1);
  expect(state.history).toHaveLength(1);
  expect(state.vault.entries).toHaveLength(1);
  expect(state.vault.entries[0].username).toBe("user-one");
  expect((await readFile(path.join(profile, "vault.json"), "utf8")).includes("fixture-one")).toBe(
    false,
  );
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await cmd("molly-provider-save", {
    kind: "ollama",
    name: "Motor de prueba",
    endpoint,
    model: "fixture",
  });
  await page.getByRole("button", { name: "Opciones del navegador", exact: true }).click();
  await page.getByRole("button", { name: "Herramientas", exact: true }).click();
  await page.getByRole("button", { name: "Molly", exact: true }).click();
  await page
    .getByRole("checkbox", { name: "Guardar conversación en la memoria local", exact: true })
    .check();
  await page.getByLabel("Mensaje a Molly", { exact: true }).fill("Hola");
  await page.getByRole("button", { name: "Enviar a Molly", exact: true }).click();
  await expect(page.getByRole("log", { name: "Conversación de Molly" })).toContainText(
    "Respuesta del motor local de prueba",
  );
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await cmd("navigate", endpoint);
  await expect
    .poll(async () => (await cmd("state")).tabs.find((t) => t.id === state.activeId)?.title)
    .toBe("Referencia pública");
  const [snapshot] = await cmd("molly-snapshot", {});
  expect(snapshot.html).not.toContain("no-compartir");
  expect(snapshot.content).toContain("Contenido autorizado");
  const extraction = await cmd("molly-extract", {
    html: snapshot.html,
    url: snapshot.url,
    mode: "css",
    selector: "h1::text",
  });
  expect(extraction.rows[0].text).toBe("Referencia local");
  await cmd("molly-document-add", {
    title: "Página guardada",
    url: snapshot.url,
    content: extraction.markdown,
  });
  await cmd("settings", { secureDNS: "quad9" });
  expect((await cmd("privacy-diagnostics"))["DNS"]).toBe("quad9");
  await cmd("settings", { secureDNS: "system" });
  await cmd("new-tab", { private: true });
  const privateState = await cmd("molly-state");
  expect(privateState.documents).toHaveLength(0);
  expect(privateState.chats).toHaveLength(0);
  await expect(cmd("import-browser-discover")).rejects.toThrow(/perfil normal/);
  await expect(cmd("molly-snapshot", {})).rejects.toThrow(/ventana normal/);
  await cmd("home");
  await app.close();
  app = null;
  page = await launch();
  const restored = await page.evaluate(() => window.bruma.invoke("molly-state"));
  expect(restored.documents).toHaveLength(1);
  expect(restored.chats).toHaveLength(1);
  console.log(
    "PASS: native customization, style-only profile copy, multi-profile import selection and encrypted vault, actual IPC chat/SQLite, private isolation, installed Scrapling and DNS configuration; Electron sandbox enabled.",
  );
} finally {
  await app?.close();
  await new Promise((r) => server.close(r));
  await rm(root, { recursive: true, force: true });
}
