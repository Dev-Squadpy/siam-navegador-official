export async function selectSettings(page, name) {
  const nav = page
    .getByRole("navigation", { name: "Categorías de configuración" })
    .getByRole("button", { name, exact: true });
  if (await nav.isVisible()) await nav.click();
  else {
    const back = page.getByRole("button", { name: "Todas las categorías", exact: true });
    if (await back.isVisible()) await back.click();
    await page.locator(".preferences-results button").filter({ hasText: name }).click();
  }
  if (name === "Inicio y personalización")
    await page.locator(".advanced-personalization:not([open]) > summary").click();
}
