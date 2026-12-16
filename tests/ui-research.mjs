import { createServer } from "vite";
import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import os from "node:os";
import path from "node:path";
import { readFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { researchPlugin } from "../scripts/research-api.mjs";
const require = createRequire(import.meta.url);
const { createResearchEngine } = require("../core/research-engine.cjs");
const engine = createResearchEngine({
  dns: async () => ({
    records: [
      { type: "A", value: "1.1.1.1" },
      { type: "NS", value: "ns.example.com" },
    ],
    source: "Fixture DNS — solo pruebas",
    method: "Fixture A/NS",
  }),
  rdap: async () => ({
    handle: "TEST-1",
    registrar: "Registrador de prueba",
    nameservers: ["ns.example.com"],
    source: "https://fixtures.invalid/rdap",
    method: "RDAP de prueba",
  }),
  tls: async () => ({
    fingerprint: "AA:BB:CC:DD",
    names: ["example.com", "www.example.com"],
    issuer: "Emisor de prueba",
    viaProxy: false,
    source: "https://fixtures.invalid/tls",
    method: "Certificado de prueba",
  }),
});
const server = await createServer({
  configFile: false,
  root: process.cwd(),
  plugins: [researchPlugin({ engine })],
  server: { host: "127.0.0.1", port: 5193, strictPort: true },
});
const profile = await mkdtemp(path.join(os.tmpdir(), "siam-research-browser-"));
let browser;
const openBrowser = () =>
  chromium.launchPersistentContext(profile, {
    executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(),
    headless: true,
    chromiumSandbox: true,
    viewport: { width: 1440, height: 1000 },
    acceptDownloads: true,
  });
try {
  await server.listen();
  browser = await openBrowser();
  let page = browser.pages()[0];
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:5193");
  await page.getByRole("button", { name: "Investigación", exact: true }).click();
  await page.getByLabel("Nombre del proyecto", { exact: true }).fill("Investigación de prueba");
  await page.getByLabel("Dominio, IP o URL", { exact: true }).fill("example.com");
  await page.getByRole("button", { name: "Crear proyecto", exact: true }).click();
  await page.getByRole("button", { name: "Consultar selección", exact: true }).click();
  await expect(page.getByText("Consultas terminadas.", { exact: false })).toBeVisible();
  await expect(page.locator(".research-history button")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "IP: 1.1.1.1", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "IP: 1.1.1.1", exact: true }).click();
  await page.locator(".research-relations button").first().click();
  await expect(page.getByText("Fuente: Fixture DNS — solo pruebas", { exact: true })).toBeVisible();
  await page
    .getByRole("textbox", { name: "Notas de la investigación", exact: true })
    .fill("Una IP compartida no demuestra propiedad común.");
  await page.getByRole("button", { name: "Guardar notas", exact: true }).click();
  await expect(page.getByText("Notas guardadas.", { exact: true })).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "JSON", exact: true }).click();
  const exported = await downloadPromise,
    bytes = await readFile(await exported.path()),
    data = JSON.parse(bytes);
  expect(data.runs).toHaveLength(3);
  expect(data.runs[0].source).toContain("Fixture DNS");
  await browser.close();
  browser = await openBrowser();
  page = browser.pages()[0];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:5193");
  await page.getByRole("button", { name: "Investigación", exact: true }).click();
  await page.locator(".research-project").filter({ hasText: "Investigación de prueba" }).click();
  await expect(
    page.getByRole("textbox", { name: "Notas de la investigación", exact: true }),
  ).toHaveValue("Una IP compartida no demuestra propiedad común.");
  await expect(page.locator(".research-history button")).toHaveCount(3);
  await page
    .getByLabel("Pregunta de investigación", { exact: true })
    .fill("Revisar solo el certificado");
  await page.getByRole("button", { name: "Proponer consultas", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Ejecutar consultas propuestas", exact: true }),
  ).toBeVisible();
  expect(await page.locator(".research-history button").count()).toBe(3);
  await page.getByRole("button", { name: "Ejecutar consultas propuestas", exact: true }).click();
  await expect(page.locator(".research-history button")).toHaveCount(4);
  await page
    .locator('.research-workspace input[type="file"]')
    .first()
    .setInputFiles({ name: "import.json", mimeType: "application/json", buffer: bytes });
  await expect(page.locator(".research-project")).toHaveCount(2);
  await page
    .locator('.research-workspace input[type="file"]')
    .last()
    .setInputFiles({
      name: "links.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("https://example.com/article <script>alert(1)</script>"),
    });
  await expect(
    page.getByRole("button", { name: "links.txt · 1 enlaces", exact: true }),
  ).toBeVisible();
  const audit = await new AxeBuilder({ page })
    .include(".research-workspace")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(audit.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual(
    [],
  );
  await mkdir("artifacts", { recursive: true });
  await page.screenshot({ path: "artifacts/siam-research.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
  console.log(
    "PASS: research web queries through controlled providers, evidence graph, local notes/persistence/reopen, JSON export/import, explicit planner execution, passive document links, accessibility and mobile layout.",
  );
} finally {
  if (browser) await browser.close();
  engine.close();
  await server.close();
  await rm(profile, { recursive: true, force: true });
}
