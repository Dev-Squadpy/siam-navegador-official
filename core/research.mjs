export const RESEARCH_TOOLS = [
  {
    id: "dns",
    name: "DNS",
    accepts: ["domain", "ip"],
    description: "Registros públicos o nombre inverso de una IP.",
    key: false,
  },
  {
    id: "rdap",
    name: "Registro RDAP",
    accepts: ["domain", "ip"],
    description: "Registro público, fechas y servidores de nombres.",
    key: false,
  },
  {
    id: "tls",
    name: "Certificado HTTPS",
    accepts: ["domain"],
    description: "Certificado observado y validado en el puerto 443.",
    key: false,
  },
];
export function normalizeTarget(value) {
  if (typeof value !== "string" || value.length > 2048)
    throw Error("Introduce un dominio, IP o URL HTTP/HTTPS.");
  let host = value.trim();
  if (/^https?:\/\//i.test(host)) {
    const url = new URL(host);
    if (url.username || url.password) throw Error("No incluyas credenciales.");
    host = url.hostname;
  } else if (/[/?#@\s]/.test(host)) throw Error("Introduce solo el dominio o la IP.");
  host = host
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "")
    .toLowerCase();
  if (host.includes(":")) {
    if (!/^[0-9a-f:]+$/i.test(host)) throw Error("IP no válida.");
    return { value: host, type: "ip" };
  }
  if (/^\d+(\.\d+){3}$/.test(host)) {
    if (host.split(".").some((v) => Number(v) > 255)) throw Error("IP no válida.");
    return { value: host, type: "ip" };
  }
  try {
    host = new URL(`https://${host}`).hostname;
  } catch {
    throw Error("Dominio no válido.");
  }
  if (/^\d+(\.\d+){3}$/.test(host)) return { value: host, type: "ip" };
  if (
    host.length > 253 ||
    !host.includes(".") ||
    host
      .split(".")
      .some((p) => !p || p.length > 63 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(p))
  )
    throw Error("Dominio no válido.");
  return { value: host, type: "domain" };
}
const text = (v, n = 500) => (typeof v === "string" ? v.slice(0, n) : "");
export function cleanProject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Proyecto no válido.");
  const target = normalizeTarget(value.target || "example.com").value;
  const runs = (Array.isArray(value.runs) ? value.runs : []).slice(-40).map((run) => {
    if (
      !run ||
      !RESEARCH_TOOLS.some((t) => t.id === run.tool) ||
      !["ok", "error"].includes(run.status)
    )
      throw Error("Consulta guardada no válida.");
    const data = JSON.stringify(run.data ?? null);
    if (data.length > 150000) throw Error("Evidencia demasiado grande.");
    return {
      id: text(run.id, 100) || crypto.randomUUID(),
      tool: run.tool,
      target: normalizeTarget(run.target).value,
      status: run.status,
      imported: run.imported === true,
      at: text(run.at, 40),
      source: text(run.source, 1000),
      method: text(run.method, 120),
      data: JSON.parse(data),
      evidence: text(run.evidence, 30000),
      error: text(run.error, 1000),
    };
  });
  const documents = (Array.isArray(value.documents) ? value.documents : [])
    .slice(0, 20)
    .map((d) => ({
      id: text(d.id, 100) || crypto.randomUUID(),
      name: text(d.name, 160),
      at: text(d.at, 40),
      links: (Array.isArray(d.links) ? d.links : [])
        .slice(0, 50)
        .filter((u) => typeof u === "string" && u.length < 4096)
        .filter((u) => {
          try {
            const p = new URL(u);
            return ["http:", "https:"].includes(p.protocol) && !p.username && !p.password;
          } catch {
            return false;
          }
        }),
    }));
  return {
    version: 1,
    id: text(value.id, 100) || crypto.randomUUID(),
    name: text(value.name, 120).trim() || target,
    target,
    notes: text(value.notes, 20000),
    updatedAt: text(value.updatedAt, 40) || new Date().toISOString(),
    runs,
    documents,
    hypotheses: (Array.isArray(value.hypotheses) ? value.hypotheses : [])
      .slice(0, 100)
      .map((h) => ({
        id: text(h.id, 100) || crypto.randomUUID(),
        from: text(h.from, 1000),
        to: text(h.to, 1000),
        label: text(h.label, 100),
        at: text(h.at, 40),
      })),
  };
}
export function importResearch(value) {
  if (
    !value ||
    Array.isArray(value) ||
    value.version !== 1 ||
    typeof value.target !== "string" ||
    !Array.isArray(value.runs)
  )
    throw Error("El archivo no es un proyecto de investigación versión 1.");
  return cleanProject({
    ...value,
    id: crypto.randomUUID(),
    runs: value.runs.map((run) => ({ ...run, imported: true })),
  });
}
export function createProject(name, target) {
  return cleanProject({ id: crypto.randomUUID(), name, target, runs: [], documents: [] });
}
export function graphFor(project) {
  const nodes = new Map(),
    edges = [];
  const node = (type, value) => {
    const id = `${type}:${value}`;
    if (!nodes.has(id)) {
      if (nodes.size >= 250) return null;
      nodes.set(id, { id, type, value });
    }
    return id;
  };
  const edge = (from, to, label, evidence, kind = "observation") => {
    if (!from || !to || edges.length >= 400) return;
    const key = `${from}|${to}|${label}`;
    const existing = edges.find((e) => e.id === key);
    if (existing) {
      if (evidence && !existing.evidence.includes(evidence)) existing.evidence.push(evidence);
      return;
    }
    edges.push({ id: key, from, to, label, kind, evidence: evidence ? [evidence] : [] });
  };
  node(normalizeTarget(project.target).type, project.target);
  for (const run of project.runs.filter((r) => r.status === "ok")) {
    const root = node(normalizeTarget(run.target).type, run.target),
      data = run.data || {};
    if (run.tool === "dns")
      for (const record of (Array.isArray(data.records) ? data.records : [])
        .filter((r) => r && typeof r === "object" && typeof r.value === "string")
        .slice(0, 100)) {
        if (["A", "AAAA"].includes(record.type))
          edge(root, node("ip", String(record.value)), "resuelve a", run.id);
        if (["CNAME", "MX", "NS", "PTR"].includes(record.type))
          edge(root, node("domain", String(record.value)), record.type, run.id);
      }
    if (run.tool === "rdap") {
      if (typeof data.registrar === "string" && data.registrar)
        edge(root, node("registrar", String(data.registrar)), "registrado mediante", run.id);
      for (const ns of (Array.isArray(data.nameservers)
        ? data.nameservers.filter((n) => typeof n === "string")
        : []
      ).slice(0, 30))
        edge(root, node("domain", String(ns)), "servidor de nombres", run.id);
    }
    if (run.tool === "tls" && typeof data.fingerprint === "string" && data.fingerprint) {
      const cert = node("certificate", String(data.fingerprint));
      edge(
        root,
        cert,
        data.viaProxy ? "certificado observado mediante proxy" : "certificado observado",
        run.id,
      );
      if (!data.viaProxy)
        for (const name of (Array.isArray(data.names)
          ? data.names.filter((n) => typeof n === "string")
          : []
        ).slice(0, 30))
          edge(cert, node("domain", String(name)), "incluye nombre DNS", run.id);
    }
  }
  for (const document of project.documents)
    for (const url of document.links)
      edge(node("document", document.name), node("url", url), "contiene enlace", document.id);
  for (const h of project.hypotheses)
    if (nodes.has(h.from) && nodes.has(h.to))
      edge(h.from, h.to, h.label || "hipótesis", h.id, "hypothesis");
  return {
    nodes: [...nodes.values()].slice(0, 250),
    edges: edges.filter((e) => nodes.has(e.from) && nodes.has(e.to)),
  };
}
export function researchReport(project) {
  const escape = (v) =>
    String(v ?? "")
      .replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c])
      .replace(/([\\`*_[\]#])/g, "\\$1");
  return [
    `# ${escape(project.name)}`,
    `Objetivo: ${escape(project.target)}`,
    `Actualizado: ${escape(project.updatedAt)}`,
    "Compartir IP o servidor no demuestra propiedad común. Las hipótesis se identifican por separado.",
    "## Notas",
    escape(project.notes),
    ...project.runs.flatMap((run) => [
      `## ${run.tool.toUpperCase()} · ${escape(run.target)}`,
      `Estado: ${run.status} · ${escape(run.at)}${run.imported ? " · evidencia importada, sin revalidar" : ""}`,
      `Fuente: ${escape(run.source)}`,
      `Método: ${escape(run.method)}`,
      run.status === "error"
        ? escape(run.error)
        : "```json\n" + JSON.stringify(run.data, null, 2).replace(/```/g, "` ` `") + "\n```",
    ]),
    "## Relaciones",
    ...graphFor(project).edges.map(
      (e) =>
        `- [${e.kind === "hypothesis" ? "HIPÓTESIS" : "OBSERVACIÓN"}] ${escape(e.from)} → ${escape(e.to)}: ${escape(e.label)}. Evidencia: ${escape(e.evidence.join(", "))}`,
    ),
  ].join("\n\n");
}
export function extractLinks(value) {
  const links = [];
  for (const match of String(value).matchAll(/https?:\/\/[^\s<>"'`]+/gi))
    try {
      const url = new URL(match[0].replace(/[),.;]+$/, ""));
      if (!url.username && !url.password && url.href.length < 4096 && !links.includes(url.href))
        links.push(url.href);
      if (links.length >= 50) break;
    } catch {}
  return links;
}
export function proposeResearch(message, target) {
  const scope = normalizeTarget(target);
  if (typeof message !== "string" || message.length > 4000) throw Error("Mensaje demasiado largo.");
  const selected = [];
  if (/dns|direcci[oó]n|resuelv|\bip\b/i.test(message)) selected.push("dns");
  if (/rdap|registr|caduc|vence|expira/i.test(message)) selected.push("rdap");
  if (/certific|https|tls|ssl/i.test(message)) selected.push("tls");
  return (selected.length ? selected : ["dns", "rdap", "tls"])
    .filter((id) => RESEARCH_TOOLS.find((t) => t.id === id).accepts.includes(scope.type))
    .map((tool) => ({ tool, target: scope.value }));
}
