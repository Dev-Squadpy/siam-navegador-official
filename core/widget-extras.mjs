export const extras = {
  translate: "Traductor",
  github: "Actividad en GitHub",
  issues: "Issues y PR",
  terminal: "Terminal de Siam",
  news: "Noticias de tecnología",
  api: "Probar GET",
  regex: "Expresiones regulares",
  server: "Estado de servicios",
  agents: "Agentes locales",
  visual: "Visualizador de audio",
  lyrics: "Letra en vivo",
  video: "Minirreproductor",
  garden: "Jardín virtual",
  cpu: "CPU de Siam",
  gpu: "Aceleración gráfica",
  ram: "Memoria de Siam",
  tabRam: "Memoria por pestaña",
  shield: "Escudo de privacidad",
  screen: "Tiempo por sitio",
  launcher: "Accesos favoritos",
  spaces: "Espacios de trabajo",
  chat: "Chat local",
  summary: "Resumen de texto",
  searchAI: "Consulta con IA",
  voice: "Lectura en voz alta",
  models: "Modelos de IA",
  usage: "Uso de IA local",
  alerts: "Avisos de IA",
  monitor: "Estado de Ollama",
  creator: "Creador con IA",
  molly: "Asistente Molly",
};
export function chooseCards(raw, allowed) {
  const parsed = JSON.parse(
    raw
      .trim()
      .replace(/^\x60\x60\x60(?:json)?\s*/i, "")
      .replace(/\x60\x60\x60$/, ""),
  );
  if (!Array.isArray(parsed)) throw Error();
  return [
    ...new Set(
      parsed.filter(
        (id) => typeof id === "string" && Object.hasOwn(allowed, id) && id !== "creator",
      ),
    ),
  ].slice(0, 6);
}
export function repoPath(repo) {
  if (!/^[\w-]{1,39}\/[\w.-]{1,100}$/.test(repo) || /^\.+$/.test(repo.split("/")[1]))
    throw Error("Usa propietario/repositorio");
  return repo;
}
export function publicAddress(value) {
  const u = new URL(value);
  if (u.protocol !== "https:" || u.username || u.password)
    throw Error("Usa HTTPS sin credenciales");
  return u.href;
}
export function appStats(metrics, tabs, features) {
  const byPID = new Map(metrics.map((m) => [m.pid, m]));
  return {
    cpu: metrics.reduce((sum, m) => sum + (m.cpu?.percentCPUUsage || 0), 0),
    ram: Math.round(metrics.reduce((sum, m) => sum + (m.memory?.workingSetSize || 0), 0) / 1024),
    gpu: features.gpu_compositing || "unknown",
    tabs: tabs.map(([id, pid]) => ({
      id,
      pid,
      mb: Math.round((byPID.get(pid)?.memory?.workingSetSize || 0) / 1024),
    })),
  };
}
