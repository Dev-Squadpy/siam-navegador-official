let session;
export async function runResearch(tool, target, signal) {
  const id = crypto.randomUUID();
  if (window.bruma) {
    const abort = () => window.bruma.invoke("research-cancel", id).catch(() => {});
    signal?.addEventListener("abort", abort, { once: true });
    try {
      if (signal?.aborted) throw Error("Consulta cancelada.");
      return await window.bruma.invoke("research-run", { tool, target, id });
    } finally {
      signal?.removeEventListener("abort", abort);
    }
  }
  if (!session) {
    const response = await fetch("./api/research/session", { cache: "no-store", signal });
    if (!response.ok)
      throw Error("El servicio de investigación no está disponible para este origen.");
    const result = await response.json();
    if (typeof result.token !== "string")
      throw Error("Inicia la web con npm run dev, npm run preview o npm run web.");
    session = result.token;
  }
  const response = await fetch("./api/research/run", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", "X-Siam-Research-Token": session },
    body: JSON.stringify({ id, tool, target }),
  });
  if (response.status === 403) session = null;
  let data;
  try {
    data = await response.json();
  } catch {
    throw Error("El servicio de investigación devolvió una respuesta no válida.");
  }
  if (!response.ok) throw Error(data.error || "La consulta falló.");
  return data;
}
