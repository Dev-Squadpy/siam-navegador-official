import { chromium, expect } from "@playwright/test";
import { preview } from "vite";
const server = await preview({ preview: { host: "127.0.0.1", port: 4197, strictPort: true } });
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(),
    headless: true,
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 850 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  let requests = 0;
  await page.route("https://*.open-meteo.com/**", (route) => {
    requests++;
    const url = new URL(route.request().url());
    return route.fulfill({
      json: url.hostname.startsWith("geocoding")
        ? {
            results: [
              {
                name: url.searchParams.get("name"),
                country: "España",
                latitude: 40.41,
                longitude: -3.7,
              },
            ],
          }
        : {
            current: {
              temperature_2m: 20,
              weather_code: 1,
              time: "2026-06-12T10:00",
              wind_speed_10m: 12,
            },
            daily: {
              time: ["2026-06-12"],
              temperature_2m_min: [14],
              temperature_2m_max: [22],
              weather_code: [1],
            },
          },
    });
  });
  await page.addInitScript(() => {
    if (!localStorage.getItem("bruma-preferences"))
      localStorage.setItem(
        "bruma-preferences",
        JSON.stringify({
          settings: { setupComplete: true, homeWidgets: ["notes", "agenda", "weather"] },
        }),
      );
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const field = (name) => page.getByLabel(name, { exact: true });
  async function open(name) {
    await page.goto("http://127.0.0.1:4197/", { timeout: 45000 });
    await button("Más herramientas").click();
    await button(name).click();
    await page.locator(".organizer").waitFor();
  }
  const mobile = async (name) => {
    await page.setViewportSize({ width: 360, height: 760 });
    await page.waitForTimeout(340);
    const drawer = page.locator(".drawer:visible").last();
    if (process.env.SIAM_QA_SHOTS) await page.screenshot({ path: "../" + name + ".png" });
    expect(await drawer.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThan(4);
    await page.setViewportSize({ width: 1280, height: 850 });
  };
  await open("Notas");
  await page.locator(".personal-options summary").click();
  await page.getByRole("combobox", { name: "Papel", exact: true }).selectOption("mint");
  await page.getByRole("combobox", { name: "Letra", exact: true }).selectOption("book");
  await field("Título de nota").fill("Lecturas");
  await field("Contenido de nota").fill("Un borrador que sobrevive al cierre");
  await open("Notas");
  await expect(field("Título de nota")).toHaveValue("Lecturas");
  await expect(page.locator(".notebook")).toHaveAttribute("data-tone", "mint");
  await button("Guardar nota").click();
  await button("Fijar Lecturas").click();
  await open("Notas");
  await expect(button("Fijar Lecturas")).toHaveAttribute("aria-pressed", "true");
  await mobile("notas");
  console.log("Notas OK");
  await open("Calendario");
  await page.locator(".plan .personal-options summary").click();
  await page.getByRole("combobox", { name: "Duración inicial", exact: true }).selectOption("45");
  await page.getByRole("combobox", { name: "Inicio de semana", exact: true }).selectOption("sun");
  await page.getByRole("combobox", { name: "Paleta", exact: true }).selectOption("sand");
  await button("Mes").click();
  await button("Nuevo evento").click();
  await field("Título del evento").fill("Club de lectura");
  await open("Calendario");
  await expect(field("Título del evento")).toHaveValue("Club de lectura");
  expect(
    Date.parse(await field("Fin del evento").inputValue()) -
      Date.parse(await field("Inicio del evento").inputValue()),
  ).toBe(2700000);
  await button("Añadir evento").click();
  await expect(page.locator(".plan-edit")).toHaveCount(0);
  await open("Calendario");
  await expect(button("Mes")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".plan")).toContainText("Club de lectura");
  await mobile("calendario");
  console.log("Calendario OK");
  await open("Clima");
  const w = page.locator(".drawer .weather-widget");
  await w.getByLabel("Ciudad para el clima").fill("Madrid");
  await w.getByText("Consultar", { exact: true }).click();
  await w.getByText("Madrid, España", { exact: true }).click();
  await w.getByText("Mostrar en °F").click();
  await w.locator("summary").click();
  await page.getByRole("combobox", { name: "Ambiente", exact: true }).selectOption("night");
  await open("Clima");
  await expect(w.locator(".weather-now")).toContainText("68°F");
  await expect(w).toHaveAttribute("data-scenery", "night");
  expect(
    await page.locator(".planner-drawer").evaluate((e) => getComputedStyle(e).backgroundImage),
  ).toContain("radial-gradient");
  expect(requests).toBe(2);
  await mobile("clima");
  await w.getByText("Olvidar Madrid").click();
  await open("Clima");
  await expect(w.locator("input")).toBeVisible();
  expect(errors).toEqual([]);
  console.log("Clima OK");
} finally {
  await browser?.close();
  await server.close();
}
