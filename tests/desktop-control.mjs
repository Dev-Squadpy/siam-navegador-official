import { _electron as electron, expect } from "@playwright/test";
import http from "node:http";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const profile = await mkdtemp(path.join(os.tmpdir(), "bruma-control-"));
let forbidden = 0;
const server = http.createServer((req, res) => {
  if (req.headers.host.startsWith("localhost")) forbidden++;
  if (req.url === "/redirect") {
    res.writeHead(302, { location: `http://localhost:${server.address().port}/blocked` });
    res.end();
  } else {
    res.setHeader("Content-Type", "text/html");
    res.end("<title>Control</title><h1>Texto seleccionado</h1>");
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;
const policyFile = path.join(profile, "policy.json");
await writeFile(
  policyFile,
  JSON.stringify({
    version: 1,
    allowedOrigins: [origin],
    settings: { historyDays: 0, blockTrackers: true },
    downloads: false,
    features: { agents: true },
  }),
);
let app;
try {
  app = await electron.launch({
    args: [
      ".",
      ...(process.platform === "linux" && !process.env.DISPLAY
        ? ["--ozone-platform=headless"]
        : []),
    ],
    env: { ...process.env, BRUMA_DATA_DIR: profile, BRUMA_POLICY_FILE: policyFile },
  });
  const page = await app.firstWindow();
  await page.waitForFunction(() => !!window.bruma);
  const command = (a, d) => page.evaluate(([a, d]) => window.bruma.invoke(a, d), [a, d]);
  expect((await command("state")).managed.downloads).toBe(false);
  await expect(command("settings", { historyDays: 7 })).rejects.toThrow(/administrado/);
  await expect(command("navigate", "https://example.com")).rejects.toThrow(/política/);
  const proposal = await command("propose-action", { type: "navigate", url: origin + "/approved" });
  expect(proposal.tabs[0].url).toBe("bruma://inicio");
  await expect(command("vpn", { action: "connect", consent: true })).rejects.toThrow(
    /perfil administrado/,
  );
  await page.getByRole("button", { name: "Opciones del navegador" }).click();
  await page.getByRole("button", { name: "Herramientas", exact: true }).click();
  await page.getByRole("button", { name: "Abrir asistente", exact: true }).click();
  await page.getByRole("button", { name: "Aprobar navegación", exact: true }).click();
  await expect.poll(async () => (await command("state")).tabs[0].title).toBe("Control");
  await expect(
    command("decide-action", { id: proposal.proposals[0].id, approve: true }),
  ).rejects.toThrow(/utilizada/);
  await expect(command("tracker-exception", { origin, disabled: true })).rejects.toThrow(
    /administrado/,
  );
  await app.evaluate(async ({ webContents }) => {
    const wc = webContents.getAllWebContents().find((w) => w.getURL().startsWith("http:"));
    await wc.executeJavaScript("window.getSelection().selectAllChildren(document.body)");
  });
  expect(await command("page-selection")).toContain("Texto seleccionado");
  expect(JSON.stringify((await command("state")).operations)).not.toContain(origin);
  await command("navigate", origin + "/redirect");
  await new Promise((r) => setTimeout(r, 300));
  expect(forbidden).toBe(0);
  console.log(
    "PASS: managed navigation/redirects, locked settings, approval UI, replay rejection, explicit selection and private operation log.",
  );
} finally {
  if (app) await app.close();
  await new Promise((r) => server.close(r));
  await rm(profile, { recursive: true, force: true });
}
