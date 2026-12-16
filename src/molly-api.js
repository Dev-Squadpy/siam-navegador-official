let session;
let sessionPromise;
const space = /^[a-f0-9-]{36}$/.test(new URL(location.href).searchParams.get("space") || "")
  ? new URL(location.href).searchParams.get("space")
  : "default";
export async function mollyCall(action, data = {}) {
  if (window.bruma) return window.bruma.invoke(`molly-${action}`, data);
  if (!session) {
    if (!sessionPromise)
      sessionPromise = (async () => {
        const r = await fetch(`./api/molly/session?space=${space}`, { cache: "no-store" });
        const value = await r.json().catch(() => ({}));
        if (!r.ok || !value.token) throw Error(value.error || "Inicia el backend local de Molly");
        session = value.token;
      })().finally(() => {
        sessionPromise = null;
      });
    await sessionPromise;
  }
  const r = await fetch(`./api/molly/${action}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Siam-Molly-Token": session,
      "X-Siam-Space": space,
    },
    body: JSON.stringify(data),
  });
  if (r.status === 403) session = null;
  const result = await r.json().catch(() => ({ error: "El servicio no devolvió JSON" }));
  if (!r.ok) throw Error(result.error || "No se pudo completar la operación");
  return result;
}
export async function exportMolly(format, text) {
  if (window.bruma) return mollyCall("export", { format, text });
  const url = URL.createObjectURL(
    new Blob([text], {
      type:
        format === "json" ? "application/json" : format === "csv" ? "text/csv" : "text/markdown",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `siam-extraccion.${format}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
