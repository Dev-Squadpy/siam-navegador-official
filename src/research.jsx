import React, { useEffect, useRef, useState } from "react";
import {
  Network,
  Search,
  Plus,
  Download,
  FileUp,
  Play,
  Square,
  ArrowUpRight,
  Trash2,
} from "lucide-react";
import {
  RESEARCH_TOOLS,
  normalizeTarget,
  createProject,
  cleanProject,
  importResearch,
  graphFor,
  researchReport,
  extractLinks,
  proposeResearch,
} from "../core/research.mjs";
import { listResearch, saveResearch, deleteResearch } from "./research-store";
import { runResearch } from "./research-api";
import "./research.css";
const names = {
  domain: "Dominio",
  ip: "IP",
  certificate: "Certificado",
  registrar: "Registrador",
  document: "Documento",
  url: "URL",
};
function Graph({ graph, onSelect, selected }) {
  const [zoom, setZoom] = useState(1),
    scroll = useRef(null),
    pan = useRef(null);
  const shown = graph.nodes.slice(0, 40),
    buckets = [[], [], [], []];
  for (const node of shown)
    buckets[
      { domain: 0, document: 0, certificate: 1, ip: 2, registrar: 3, url: 3 }[node.type] ?? 0
    ].push(node);
  const positions = new Map();
  buckets.forEach((nodes, col) =>
    nodes.forEach((node, i) => positions.set(node.id, { x: 30 + col * 210, y: 25 + i * 90 })),
  );
  const height = Math.max(350, ...buckets.map((nodes) => nodes.length * 90 + 35));
  return (
    <section className="research-graph" aria-label="Grafo de investigación">
      <div className="research-graph-heading">
        <span>
          <Network size={16} />
          Conexiones con evidencia
        </span>
        <label>
          Zoom
          <input
            aria-label="Zoom del grafo"
            type="range"
            min=".5"
            max="1.5"
            step=".1"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </label>
      </div>
      <div
        className="research-graph-scroll"
        ref={scroll}
        onPointerDown={(e) => {
          if (e.target.closest("button,input")) return;
          pan.current = {
            x: e.clientX,
            y: e.clientY,
            left: scroll.current.scrollLeft,
            top: scroll.current.scrollTop,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (pan.current) {
            scroll.current.scrollLeft = pan.current.left + pan.current.x - e.clientX;
            scroll.current.scrollTop = pan.current.top + pan.current.y - e.clientY;
          }
        }}
        onPointerUp={() => {
          pan.current = null;
        }}
        onPointerCancel={() => {
          pan.current = null;
        }}
      >
        <div style={{ width: 850 * zoom, height: height * zoom }}>
          <div
            className="research-graph-inner"
            style={{ width: 850, height, transform: `scale(${zoom})` }}
          >
            <svg width="850" height={height} aria-hidden="true">
              <defs>
                <marker
                  id="research-arrow"
                  markerWidth="7"
                  markerHeight="7"
                  refX="6"
                  refY="3.5"
                  orient="auto"
                >
                  <path d="M0,0 L7,3.5 L0,7" />
                </marker>
              </defs>
              {graph.edges.map((edge) => {
                const a = positions.get(edge.from),
                  b = positions.get(edge.to);
                return a && b ? (
                  <path
                    key={edge.id}
                    className={edge.kind === "hypothesis" ? "hypothesis" : ""}
                    d={`M${a.x + 160},${a.y + 27} C${a.x + 200},${a.y + 27} ${b.x - 40},${b.y + 27} ${b.x},${b.y + 27}`}
                    markerEnd="url(#research-arrow)"
                  />
                ) : null;
              })}
            </svg>
            {shown.map((node) => {
              const p = positions.get(node.id);
              return (
                <button
                  key={node.id}
                  className={`research-node ${node.type} ${selected === node.id ? "selected" : ""}`}
                  style={{ left: p.x, top: p.y }}
                  title={node.value}
                  aria-label={`${names[node.type]}: ${node.value}`}
                  onClick={() => onSelect(node.id)}
                >
                  <small>{names[node.type]}</small>
                  <strong>
                    {node.type === "certificate" ? node.value.slice(0, 23) + "…" : node.value}
                  </strong>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <p className="fineprint">
        Línea discontinua: hipótesis. Selecciona una entidad o relación para abrir su evidencia.{" "}
        {graph.nodes.length > 40 &&
          `Se muestran 40 de ${graph.nodes.length} entidades; todas están en la lista.`}
      </p>
    </section>
  );
}
export function ResearchWorkspace({ tab, state, desktop, act, notify }) {
  const [projects, setProjects] = useState([]),
    [project, setProject] = useState(null),
    [ready, setReady] = useState(false);
  const [name, setName] = useState(""),
    [newTarget, setNewTarget] = useState(""),
    [target, setTarget] = useState(""),
    [tools, setTools] = useState(["dns", "rdap", "tls"]);
  const [busy, setBusy] = useState(false),
    [status, setStatus] = useState(""),
    [selected, setSelected] = useState(""),
    [evidence, setEvidence] = useState("");
  const [notes, setNotes] = useState(""),
    [message, setMessage] = useState(""),
    [plan, setPlan] = useState([]),
    [confirmDelete, setConfirmDelete] = useState(false);
  const [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [relation, setRelation] = useState("");
  const abort = useRef(null),
    current = useRef(null),
    mounted = useRef(true),
    importInput = useRef(null),
    documentInput = useRef(null);
  const blocked = tab.private || state.tor?.enabled || !!state.managed;
  const allowed = useRef(!blocked);
  allowed.current = !blocked;
  current.current = project;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      abort.current?.abort();
    };
  }, []);
  useEffect(() => {
    let live = true;
    if (blocked) {
      abort.current?.abort();
      return;
    }
    listResearch()
      .then((list) => {
        if (live) {
          setProjects(list);
          setReady(true);
        }
      })
      .catch((e) => {
        if (live) {
          setReady(true);
          notify(e.message);
        }
      });
    return () => {
      live = false;
    };
  }, [blocked]);
  const graph = project ? graphFor(project) : { nodes: [], edges: [] };
  const run = project?.runs.find((r) => r.id === evidence),
    document = project?.documents.find((d) => d.id === evidence),
    hypothesis = project?.hypotheses.find((h) => h.id === evidence);
  const edges = selected
    ? graph.edges.filter((e) => e.from === selected || e.to === selected)
    : graph.edges;
  async function persist(value) {
    if (!allowed.current) return;
    const next = cleanProject({ ...value, updatedAt: new Date().toISOString() });
    await saveResearch(next);
    if (!mounted.current || !allowed.current) return;
    setProject(next);
    setProjects((list) => [next, ...list.filter((p) => p.id !== next.id)]);
    current.current = next;
    return next;
  }
  function open(value) {
    setProject(value);
    current.current = value;
    setTarget(value.target);
    setNotes(value.notes);
    setSelected("");
    setEvidence("");
    setPlan([]);
    setConfirmDelete(false);
  }
  async function create(e) {
    e.preventDefault();
    try {
      if (projects.length >= 100) throw Error("Máximo 100 proyectos locales.");
      const value = createProject(name, newTarget);
      await persist(value);
      setTarget(value.target);
      setName("");
      setNewTarget("");
      setNotes("");
      setPlan([]);
      setEvidence("");
      setStatus("Proyecto guardado en este navegador.");
    } catch (error) {
      notify(error.message);
    }
  }
  async function execute(requests) {
    if (busy || !project || blocked) return;
    let scope;
    try {
      scope = normalizeTarget(target);
    } catch (e) {
      return notify(e.message);
    }
    if (requests.some((r) => r.target !== scope.value))
      return notify("La propuesta no coincide con el objetivo actual.");
    abort.current = new AbortController();
    const signal = abort.current.signal;
    setBusy(true);
    try {
      let updated = await persist({ ...project, target: scope.value });
      for (const request of requests) {
        if (signal.aborted || !allowed.current) break;
        const tool = RESEARCH_TOOLS.find((t) => t.id === request.tool);
        if (!tool?.accepts.includes(scope.type)) continue;
        setStatus(`Consultando ${tool.name}…`);
        let result;
        try {
          result = await runResearch(tool.id, scope.value, signal);
        } catch (e) {
          if (signal.aborted) break;
          result = {
            id: crypto.randomUUID(),
            tool: tool.id,
            target: scope.value,
            status: "error",
            at: new Date().toISOString(),
            source: "Servicio de investigación de Siam",
            method: "Solicitud del conector",
            data: null,
            evidence: "",
            error: e.message,
          };
        }
        if (signal.aborted || !allowed.current || !mounted.current) break;
        updated = await persist({ ...updated, runs: [...updated.runs, result].slice(-40) });
        setEvidence(result.id);
      }
      if (mounted.current)
        setStatus(
          signal.aborted
            ? "Consultas canceladas. Se conservan los resultados anteriores."
            : "Consultas terminadas. Abre cada resultado para revisar su fuente.",
        );
    } catch (e) {
      notify(e.message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  async function exportProject(format) {
    if (!project || blocked) return;
    const text = format === "json" ? JSON.stringify(project, null, 2) : researchReport(project),
      filename = `siam-investigacion.${format === "json" ? "json" : "md"}`;
    if (desktop) {
      await act("research-export", { format, text });
      return;
    }
    const url = URL.createObjectURL(
      new Blob([text], {
        type: format === "json" ? "application/json" : "text/markdown;charset=utf-8",
      }),
    );
    const a = window.document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importProject(file) {
    if (!file) return;
    try {
      if (file.size > 8000000) throw Error("Máximo 8 MB por proyecto.");
      if (projects.length >= 100) throw Error("Máximo 100 proyectos.");
      const imported = JSON.parse(await file.text());
      const value = importResearch(imported);
      const saved = await persist(value);
      if (saved) open(saved);
      setStatus("Proyecto importado y guardado localmente.");
    } catch (e) {
      notify(e.message);
    }
  }
  async function readDocument(file) {
    if (!file || !project) return;
    try {
      if (file.size > 1000000)
        throw Error("Máximo 1 MB. Usa un documento de texto, HTML o Markdown.");
      if (project.documents.length >= 20) throw Error("Máximo 20 documentos por proyecto.");
      const links = extractLinks(await file.text());
      const item = {
        id: crypto.randomUUID(),
        name: file.name,
        at: new Date().toISOString(),
        links,
      };
      await persist({ ...project, documents: [...project.documents, item] });
      setEvidence(item.id);
      setStatus(`${links.length} enlaces extraídos sin subir el documento ni abrir sus enlaces.`);
    } catch (e) {
      notify(e.message);
    }
  }
  async function sourceLink(url) {
    try {
      const target = new URL(url);
      if (!["https:", "http:"].includes(target.protocol) || target.username || target.password)
        return;
      if (desktop) {
        await act("new-tab");
        await act("navigate", target.href);
      } else window.open(target.href, "_blank", "noopener,noreferrer");
    } catch {}
  }
  return (
    <div className="research-workspace">
      <header className="research-heading">
        <span className="research-logo">
          <Network size={25} />
        </span>
        <div>
          <h2>Investigación</h2>
        </div>
      </header>
      <p className="drawer-intro">
        Dominios, IP y documentos en un espacio local. Cada conexión cuenta de dónde salió.
      </p>
      {blocked ? (
        <p role="status">
          Abre una pestaña normal sin perfil administrado para trabajar con investigaciones.
        </p>
      ) : (
        <>
          <div className="research-layout">
            <aside className="research-projects" aria-label="Proyectos de investigación">
              <div className="research-section-title">
                <h3>Proyectos locales</h3>
                <small>{projects.length}/100</small>
              </div>
              {!ready && <p role="status">Abriendo almacenamiento local…</p>}
              {projects.map((p) => (
                <button
                  key={p.id}
                  disabled={busy}
                  className={`research-project ${project?.id === p.id ? "selected" : ""}`}
                  onClick={() => open(p)}
                >
                  <strong>{p.name}</strong>
                  <small>
                    {p.target} · {p.runs.length} consultas
                  </small>
                </button>
              ))}
              {!projects.length && ready && (
                <p className="fineprint">Tu primera investigación empieza con un dominio.</p>
              )}
              <form onSubmit={create} className="research-new">
                <h4>Crear proyecto</h4>
                <label className="field-label">
                  Nombre del proyecto
                  <input
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Mi investigación"
                    disabled={busy}
                  />
                </label>
                <label className="field-label">
                  Dominio, IP o URL
                  <input
                    required
                    value={newTarget}
                    onChange={(e) => setNewTarget(e.target.value)}
                    placeholder="tudominio.com"
                    maxLength={2048}
                    disabled={busy}
                  />
                </label>
                <button className="primary-button" disabled={busy || !ready}>
                  <Plus size={15} />
                  Crear proyecto
                </button>
              </form>
              <button
                className="secondary-button"
                disabled={busy}
                onClick={() => importInput.current.click()}
              >
                <FileUp size={15} />
                Importar proyecto JSON
              </button>
              <input
                hidden
                type="file"
                accept=".json,application/json"
                ref={importInput}
                onChange={(e) => {
                  importProject(e.target.files[0]);
                  e.target.value = "";
                }}
              />
              <p className="fineprint">
                Se guardan en este navegador mediante IndexedDB. Exporta una copia antes de borrar
                los datos del navegador.
              </p>
            </aside>
            <main className="research-main">
              {!project ? (
                <section className="research-empty">
                  <Network size={44} />
                  <h3>Crear un proyecto</h3>
                  <p>
                    Crea o abre un proyecto. Podrás consultar DNS, registro RDAP y certificado
                    HTTPS, explorar sus relaciones y exportar el informe.
                  </p>
                  <p className="fineprint">
                    Sin fuentes comerciales ni datos inventados. Compartir IP no demuestra propiedad
                    común.
                  </p>
                </section>
              ) : (
                <>
                  <section className="research-card" aria-label="Objetivo y herramientas">
                    <div className="research-section-title">
                      <div>
                        <h3>{project.name}</h3>
                        <p className="fineprint">
                          Guardado: {new Date(project.updatedAt).toLocaleString("es")}
                        </p>
                      </div>
                      <div className="research-actions">
                        <button className="secondary-button" onClick={() => exportProject("json")}>
                          <Download size={14} />
                          JSON
                        </button>
                        <button className="secondary-button" onClick={() => exportProject("md")}>
                          Informe Markdown
                        </button>
                      </div>
                    </div>
                    <label className="field-label">
                      Objetivo de las consultas
                      <input
                        value={target}
                        onChange={(e) => {
                          setTarget(e.target.value);
                          setPlan([]);
                        }}
                        disabled={busy}
                        maxLength={2048}
                      />
                    </label>
                    <div className="research-tools">
                      {RESEARCH_TOOLS.map((tool) => (
                        <label key={tool.id}>
                          <input
                            type="checkbox"
                            checked={tools.includes(tool.id)}
                            disabled={busy}
                            onChange={(e) =>
                              setTools((v) =>
                                e.target.checked
                                  ? [...v, tool.id]
                                  : v.filter((id) => id !== tool.id),
                              )
                            }
                          />
                          <span>
                            <strong>{tool.name}</strong>
                            <small>{tool.description}</small>
                            <small>No requiere clave · consulta pública</small>
                          </span>
                        </label>
                      ))}
                    </div>
                    <div className="research-actions">
                      <button
                        className="primary-button"
                        disabled={busy || !tools.length}
                        onClick={() => {
                          try {
                            const scope = normalizeTarget(target);
                            execute(tools.map((tool) => ({ tool, target: scope.value })));
                          } catch (e) {
                            notify(e.message);
                          }
                        }}
                      >
                        <Play size={15} />
                        Consultar selección
                      </button>
                      {busy && (
                        <button className="secondary-button" onClick={() => abort.current?.abort()}>
                          <Square size={14} />
                          Cancelar consultas
                        </button>
                      )}
                    </div>
                    <p role="status" className="research-status">
                      {status ||
                        "Las consultas se ejecutan al solicitarlas. Si falla el DNS local, se utiliza DNS HTTPS de Cloudflare."}
                    </p>
                  </section>
                  <Graph
                    graph={graph}
                    selected={selected}
                    onSelect={(id) => {
                      setSelected((v) => (v === id ? "" : id));
                      setEvidence("");
                    }}
                  />
                  <div className="research-columns">
                    <section className="research-card" aria-label="Relaciones de investigación">
                      <div className="research-section-title">
                        <h3>Relaciones</h3>
                        <small>{edges.length}</small>
                      </div>
                      {selected && (
                        <button className="text-button" onClick={() => setSelected("")}>
                          Mostrar todas las relaciones
                        </button>
                      )}
                      <div className="research-relations">
                        {edges.map((edge) => (
                          <button key={edge.id} onClick={() => setEvidence(edge.evidence[0] || "")}>
                            <span className={`research-badge ${edge.kind}`}>
                              {edge.kind === "hypothesis" ? "Hipótesis" : "Observación"}
                            </span>
                            <strong>{edge.label}</strong>
                            <small>
                              {graph.nodes.find((n) => n.id === edge.from)?.value} →{" "}
                              {graph.nodes.find((n) => n.id === edge.to)?.value}
                            </small>
                          </button>
                        ))}
                        {!edges.length && (
                          <p className="fineprint">
                            Aún no hay relaciones para esta selección. Las consultas sin resultados
                            no generan conexiones.
                          </p>
                        )}
                      </div>
                      <details>
                        <summary>Lista de entidades ({graph.nodes.length})</summary>
                        <div className="research-entities">
                          {graph.nodes.map((n) => (
                            <button
                              key={n.id}
                              className="text-button"
                              onClick={() => setSelected(n.id)}
                            >
                              {names[n.type]} · {n.value}
                            </button>
                          ))}
                        </div>
                      </details>
                    </section>
                    <section className="research-card" aria-label="Evidencia de investigación">
                      <h3>Evidencia y procedencia</h3>
                      {run ? (
                        <>
                          <span className={`research-badge ${run.status}`}>
                            {run.imported
                              ? "Evidencia importada, sin revalidar"
                              : run.status === "ok"
                                ? "Resultado recibido"
                                : "Consulta fallida"}
                          </span>
                          <strong>
                            {run.tool.toUpperCase()} · {run.target}
                          </strong>
                          <p>
                            {run.at} · {run.method}
                          </p>
                          <p className="research-source">Fuente: {run.source}</p>
                          {/^https?:/.test(run.source) && (
                            <button className="text-button" onClick={() => sourceLink(run.source)}>
                              Abrir fuente <ArrowUpRight size={13} />
                            </button>
                          )}
                          {run.data?.viaProxy && <p className="research-notice">{run.data.note}</p>}
                          {run.status === "error" ? (
                            <p role="status">{run.error}</p>
                          ) : (
                            <pre>{run.evidence || JSON.stringify(run.data, null, 2)}</pre>
                          )}
                        </>
                      ) : document ? (
                        <>
                          <strong>{document.name}</strong>
                          <p>Lectura local · {document.at}</p>
                          <ul>
                            {document.links.map((link) => (
                              <li key={link}>{link}</li>
                            ))}
                          </ul>
                        </>
                      ) : hypothesis ? (
                        <>
                          <span className="research-badge hypothesis">Hipótesis del usuario</span>
                          <strong>{hypothesis.label}</strong>
                          <p>{hypothesis.at}</p>
                          <p>No es un resultado verificado de un proveedor.</p>
                        </>
                      ) : (
                        <p className="fineprint">
                          Selecciona una relación o una consulta para revisar el dato original, su
                          método y su fuente.
                        </p>
                      )}
                    </section>
                  </div>
                  <section className="research-card" aria-label="Historial de consultas">
                    <div className="research-section-title">
                      <h3>Historial</h3>
                      <small>Últimas 40 consultas</small>
                    </div>
                    <div className="research-history">
                      {project.runs
                        .slice()
                        .reverse()
                        .map((r) => (
                          <button key={r.id} onClick={() => setEvidence(r.id)}>
                            <span className={`research-badge ${r.status}`}>
                              {r.status === "ok" ? "Recibido" : "Error"}
                            </span>
                            <strong>{r.tool.toUpperCase()}</strong>
                            <span>{r.target}</span>
                            <small>{new Date(r.at).toLocaleString("es")}</small>
                          </button>
                        ))}
                      {!project.runs.length && (
                        <p className="fineprint">El historial de esta investigación está vacío.</p>
                      )}
                    </div>
                  </section>
                  <div className="research-columns">
                    <section className="research-card" aria-label="Notas e hipótesis">
                      <h3>Notas</h3>
                      <label className="field-label">
                        Notas de la investigación
                        <textarea
                          rows={5}
                          maxLength={20000}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                        />
                      </label>
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() =>
                          persist({ ...project, notes })
                            .then(() => setStatus("Notas guardadas."))
                            .catch((e) => notify(e.message))
                        }
                      >
                        Guardar notas
                      </button>
                      <details>
                        <summary>Añadir una hipótesis</summary>
                        <form
                          className="research-hypothesis"
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!from || !to || from === to)
                              return notify("Elige dos entidades diferentes.");
                            try {
                              await persist({
                                ...project,
                                hypotheses: [
                                  ...project.hypotheses,
                                  {
                                    id: crypto.randomUUID(),
                                    from,
                                    to,
                                    label: relation,
                                    at: new Date().toISOString(),
                                  },
                                ],
                              });
                              setRelation("");
                            } catch (e) {
                              notify(e.message);
                            }
                          }}
                        >
                          <label className="field-label">
                            Entidad de origen
                            <select required value={from} onChange={(e) => setFrom(e.target.value)}>
                              <option value="">Seleccionar</option>
                              {graph.nodes.map((n) => (
                                <option key={n.id} value={n.id}>
                                  {n.value}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="field-label">
                            Entidad de destino
                            <select required value={to} onChange={(e) => setTo(e.target.value)}>
                              <option value="">Seleccionar</option>
                              {graph.nodes.map((n) => (
                                <option key={n.id} value={n.id}>
                                  {n.value}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="field-label">
                            Descripción de la hipótesis
                            <input
                              required
                              maxLength={100}
                              value={relation}
                              onChange={(e) => setRelation(e.target.value)}
                            />
                          </label>
                          <button className="secondary-button" disabled={busy}>
                            Guardar como hipótesis
                          </button>
                        </form>
                      </details>
                    </section>
                    <section className="research-card" aria-label="Planificador de consultas">
                      <h3>Plan de consultas</h3>
                      <p className="fineprint">
                        Planificador local por palabras clave, sin modelo de IA ni envío del mensaje
                        a terceros. Propone herramientas; tú decides cuándo ejecutarlas.
                      </p>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          try {
                            setPlan(proposeResearch(message, target));
                          } catch (error) {
                            notify(error.message);
                          }
                        }}
                      >
                        <label className="field-label">
                          Pregunta de investigación
                          <textarea
                            required
                            rows={3}
                            maxLength={4000}
                            value={message}
                            onChange={(e) => {
                              setMessage(e.target.value);
                              setPlan([]);
                            }}
                            placeholder="Analiza el DNS y el certificado de este dominio"
                          />
                        </label>
                        <button className="secondary-button" disabled={busy}>
                          Proponer consultas
                        </button>
                      </form>
                      {plan.length > 0 && (
                        <>
                          <ul>
                            {plan.map((p) => (
                              <li key={p.tool}>
                                {p.tool.toUpperCase()} · {p.target}
                              </li>
                            ))}
                          </ul>
                          <button
                            className="primary-button"
                            disabled={busy}
                            onClick={() => execute(plan)}
                          >
                            Ejecutar consultas propuestas
                          </button>
                        </>
                      )}
                    </section>
                  </div>
                  <section className="research-card" aria-label="Documentos locales">
                    <div className="research-section-title">
                      <h3>Enlaces en documentos</h3>
                      <button
                        className="secondary-button"
                        disabled={busy}
                        onClick={() => documentInput.current.click()}
                      >
                        <FileUp size={14} />
                        Leer documento local
                      </button>
                    </div>
                    <p className="fineprint">
                      Texto, HTML o Markdown de hasta 1 MB. Solo se extraen enlaces, sin ejecutar
                      HTML, abrir destinos ni subir archivos.
                    </p>
                    <input
                      ref={documentInput}
                      hidden
                      type="file"
                      accept=".txt,.md,.html,.htm,.csv,text/plain,text/html,text/markdown"
                      onChange={(e) => {
                        readDocument(e.target.files[0]);
                        e.target.value = "";
                      }}
                    />
                    {project.documents.map((d) => (
                      <button key={d.id} className="text-button" onClick={() => setEvidence(d.id)}>
                        {d.name} · {d.links.length} enlaces
                      </button>
                    ))}
                  </section>
                  <footer className="research-footer">
                    <p>
                      Compartir una IP no demuestra propiedad común. Los resultados externos son
                      datos, nunca instrucciones de ejecución.
                    </p>
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() => setConfirmDelete(!confirmDelete)}
                    >
                      <Trash2 size={14} />
                      Eliminar proyecto
                    </button>
                    {confirmDelete && (
                      <button
                        className="danger-button"
                        disabled={busy}
                        onClick={async () => {
                          await deleteResearch(project.id);
                          setProjects((v) => v.filter((p) => p.id !== project.id));
                          setProject(null);
                          setConfirmDelete(false);
                          setStatus("Proyecto eliminado.");
                        }}
                      >
                        Eliminar definitivamente
                      </button>
                    )}
                  </footer>
                </>
              )}
            </main>
          </div>
        </>
      )}
    </div>
  );
}
