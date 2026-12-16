import React, { useEffect, useState } from "react";
import { mollyCall, exportMolly } from "./molly-api";
import { rowsCSV } from "../core/export-data.mjs";
import { cleanThemeMod } from "../core/personalization.mjs";
const TEMPLATES = {
  omniroute: { name: "OmniRoute", endpoint: "http://127.0.0.1:20128/v1", model: "auto" },
  g4f: { name: "GPT4Free", endpoint: "http://127.0.0.1:1337/v1", model: "auto" },
  ollama: { name: "Ollama", endpoint: "http://127.0.0.1:11434", model: "llama3.2" },
  openai: { name: "API compatible", endpoint: "https://api.openai.com/v1", model: "" },
};
export function Molly({ state, tab, act, notify, desktop }) {
  const [section, setSection] = useState("chat"),
    [engine, setEngine] = useState({ providers: [], chats: [], documents: [] }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [kind, setKind] = useState("omniroute"),
    [provider, setProvider] = useState(""),
    [name, setName] = useState("OmniRoute"),
    [endpoint, setEndpoint] = useState(TEMPLATES.omniroute.endpoint),
    [model, setModel] = useState("auto"),
    [key, setKey] = useState(""),
    [models, setModels] = useState([]);
  const [editingProvider, setEditingProvider] = useState("");
  const [text, setText] = useState(""),
    [messages, setMessages] = useState([]),
    [mode, setMode] = useState("auto"),
    [remember, setRemember] = useState(false),
    [allowExternal, setAllowExternal] = useState(false),
    [chatId, setChatId] = useState(""),
    [context, setContext] = useState([]),
    [documents, setDocuments] = useState([]),
    [proposal, setProposal] = useState(null);
  const [docTitle, setDocTitle] = useState(""),
    [docText, setDocText] = useState(""),
    [search, setSearch] = useState(""),
    [found, setFound] = useState(null);
  const [html, setHTML] = useState(""),
    [selector, setSelector] = useState("article, main"),
    [selectorMode, setSelectorMode] = useState("css"),
    [sourceURL, setSourceURL] = useState(""),
    [extracted, setExtracted] = useState(null);
  const privateMode = !!tab.private || !!state.tor?.enabled;
  const refresh = async () => setEngine(await mollyCall("state"));
  useEffect(() => {
    refresh().catch((e) => setError(e.message));
    return () => {
      mollyCall("cancel").catch(() => {});
    };
  }, []);
  useEffect(() => {
    if (privateMode) {
      setMessages([]);
      setContext([]);
      setDocuments([]);
      setChatId("");
      setRemember(false);
      setAllowExternal(false);
    }
    refresh().catch((e) => setError(e.message));
  }, [privateMode]);
  const run = async (fn) => {
    setBusy(true);
    setError("");
    try {
      return await fn();
    } catch (e) {
      setError(e.message);
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };
  const changeKind = (kind) => {
    const t = TEMPLATES[kind];
    setEditingProvider("");
    setKind(kind);
    setName(t.name);
    setEndpoint(t.endpoint);
    setModel(t.model);
    setKey("");
  };
  const editProvider = (p) => {
    setEditingProvider(p.id);
    setKind(p.kind);
    setName(p.name);
    setEndpoint(p.endpoint);
    setModel(p.model);
    setKey("");
  };
  async function readPages(ids) {
    const pages = await mollyCall("snapshot", { ids });
    if (!pages.length) throw Error("Abre una página web normal para leerla");
    return pages;
  }
  return (
    <section className="molly-workspace">
      <header className="molly-heading">
        <h2>Molly</h2>
        <span>{privateMode ? "Solo Ollama local" : "Tu asistente · motores intercambiables"}</span>
      </header>
      {!desktop && (
        <p className="fineprint">
          La web usa un backend local. Las sesiones de chat y biblioteca duran mientras se ejecuta;
          exporta lo que quieras conservar. En escritorio se guardan en SQLite cuando activas
          memoria.
        </p>
      )}
      <nav className="molly-nav" aria-label="Secciones de Molly">
        {[
          ["chat", "Chat"],
          ["providers", "Motores"],
          ["library", "Biblioteca"],
          ["extract", "Extraer datos"],
        ].map(([id, label]) => (
          <button key={id} aria-pressed={section === id} onClick={() => setSection(id)}>
            {label}
          </button>
        ))}
      </nav>
      {error && (
        <p role="alert" className="molly-error">
          {error}
        </p>
      )}
      {section === "providers" && (
        <>
          <p>
            Conecta una instalación propia de OmniRoute o GPT4Free, Ollama o una API compatible.
            Disponibilidad y cuotas dependen de cada proveedor.
          </p>
          <label className="field-label">
            Tipo de motor
            <select
              aria-label="Tipo de motor"
              value={kind}
              onChange={(e) => changeKind(e.target.value)}
              disabled={privateMode}
            >
              {Object.entries(TEMPLATES).map(([id, t]) => (
                <option key={id} value={id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <div className="molly-form-grid">
            <label className="field-label">
              Nombre del motor
              <input
                aria-label="Nombre del motor"
                value={name}
                maxLength={80}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="field-label">
              URL base
              <input
                aria-label="URL base del motor"
                value={endpoint}
                maxLength={2048}
                onChange={(e) => setEndpoint(e.target.value)}
              />
            </label>
            <label className="field-label">
              Modelo
              <input
                aria-label="Modelo de Molly"
                value={model}
                maxLength={160}
                onChange={(e) => setModel(e.target.value)}
              />
            </label>
            <label className="field-label">
              Clave API (solo sesión)
              <input
                aria-label="Clave API de Molly"
                type="password"
                autoComplete="off"
                value={key}
                maxLength={4096}
                onChange={(e) => setKey(e.target.value)}
              />
            </label>
          </div>
          <button
            className="primary-button"
            disabled={busy || privateMode}
            onClick={() =>
              run(async () => {
                setEngine(
                  await mollyCall("provider-save", {
                    kind,
                    name,
                    endpoint,
                    model,
                    ...(editingProvider ? { id: editingProvider } : {}),
                    ...(!editingProvider || key ? { key } : {}),
                  }),
                );
                setKey("");
                notify("Motor conectado a la configuración");
              })
            }
          >
            Guardar motor
          </button>
          <p className="fineprint">
            Las claves se mantienen en RAM y se borran al cerrar el servicio. Nunca se incluyen en
            temas, historial ni páginas visitadas. GPT4Free y OmniRoute pueden reenviar
            conversaciones aunque su dirección sea local.
          </p>
          {engine.providers.map((p) => (
            <article className="personal-card" key={p.id}>
              <strong>{p.name}</strong>
              <small>
                {p.kind} · {p.model} · {p.localOnly ? "Local" : "Puede usar proveedores externos"}
                {p.hasKey ? " · clave cargada" : ""}
              </small>
              <div className="card-actions">
                <button onClick={() => editProvider(p)}>Editar motor {p.name}</button>
                <button
                  onClick={() =>
                    run(async () => {
                      editProvider(p);
                      setModels(await mollyCall("models", { id: p.id }));
                    })
                  }
                >
                  Consultar modelos de {p.name}
                </button>
                <button
                  onClick={() =>
                    run(async () => setEngine(await mollyCall("provider-remove", { id: p.id })))
                  }
                >
                  Eliminar motor {p.name}
                </button>
              </div>
            </article>
          ))}
          {models.length > 0 && (
            <label className="field-label">
              Modelos del motor
              <select aria-label="Modelos disponibles" onChange={(e) => setModel(e.target.value)}>
                {models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      {section === "chat" && (
        <>
          <label className="personal-check">
            <input
              type="checkbox"
              checked={state.settings.assistantEnabled}
              disabled={!!state.tor?.enabled}
              onChange={(e) => act("settings", { assistantEnabled: e.target.checked })}
            />
            Activar Molly
          </label>
          <div className="molly-form-grid">
            <label className="field-label">
              Modo de respuesta
              <select
                aria-label="Modo de Molly"
                value={privateMode ? "private" : mode}
                disabled={privateMode}
                onChange={(e) => setMode(e.target.value)}
              >
                {[
                  ["auto", "Automático con respaldo"],
                  ["manual", "Solo el motor elegido"],
                  ["fast", "Rápido (OmniRoute)"],
                  ["coding", "Programación (OmniRoute)"],
                  ["cheap", "Menor coste (OmniRoute)"],
                  ["long", "Contexto largo (OmniRoute)"],
                  ["private", "Privado, solo Ollama local"],
                ].map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label">
              Motor preferido
              <select
                aria-label="Motor preferido"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
              >
                <option value="">Orden configurado</option>
                {engine.providers
                  .filter((p) => !privateMode || p.localOnly)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          {!privateMode && mode !== "private" && (
            <label className="personal-check">
              <input
                type="checkbox"
                checked={allowExternal}
                onChange={(e) => setAllowExternal(e.target.checked)}
              />
              Permitir enviar esta conversación y sus referencias a los motores externos
              configurados
            </label>
          )}
          <label className="personal-check">
            <input
              type="checkbox"
              checked={remember && !privateMode && mode !== "private"}
              disabled={privateMode || mode === "private"}
              onChange={(e) => setRemember(e.target.checked)}
            />
            Guardar conversación en la memoria local
          </label>
          {desktop && !privateMode && (
            <div className="molly-page-picker">
              <span>Adjuntar páginas, previa revisión</span>
              {state.tabs
                .filter((t) => !t.private && /^https?:/.test(t.url))
                .slice(0, 12)
                .map((t) => (
                  <button
                    key={t.id}
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const [page] = await readPages([t.id]);
                        setContext((old) =>
                          [...old.filter((p) => p.url !== page.url), page].slice(-4),
                        );
                      })
                    }
                  >
                    Leer {t.title}
                  </button>
                ))}
            </div>
          )}
          {context.map((p) => (
            <details key={p.url}>
              <summary>
                {p.title} · {p.url}
              </summary>
              <p className="molly-reference">{p.content}</p>
              <button onClick={() => setContext(context.filter((s) => s.url !== p.url))}>
                Quitar referencia
              </button>
            </details>
          ))}
          <div className="molly-messages" role="log" aria-label="Conversación de Molly">
            {messages.map((m, i) => (
              <article key={i} className={`molly-message ${m.role}`}>
                <strong>{m.role === "user" ? "Tú" : m.provider || "Molly"}</strong>
                <p>{m.content}</p>
              </article>
            ))}
            {!messages.length && (
              <p className="empty-personal">
                Configura un motor en Motores para empezar. No se lee ni se envía ninguna página
                automáticamente.
              </p>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                const input = text;
                setMessages((old) => [...old, { role: "user", content: input }]);
                const result = await mollyCall("chat", {
                  text: input,
                  chatId,
                  mode: privateMode ? "private" : mode,
                  provider,
                  allowExternal: !privateMode && allowExternal,
                  remember: !privateMode && remember,
                  context: privateMode
                    ? []
                    : context.map(({ title, url, content }) => ({ title, url, content })),
                  documents: privateMode ? [] : documents,
                  privateMode,
                });
                setChatId(result.chatId);
                setMessages((old) => [
                  ...old,
                  {
                    role: "assistant",
                    content: result.answer,
                    provider: `Molly · ${result.provider} · ${result.model}`,
                  },
                ]);
                setText("");
                await refresh();
                try {
                  const code = /```(?:json)?\s*(\{[\s\S]*?\})\s*```/.exec(result.answer);
                  if (code) setProposal(cleanThemeMod(JSON.parse(code[1])));
                } catch {
                  setProposal(null);
                }
              });
            }}
          >
            <label className="field-label">
              Mensaje a Molly
              <textarea
                aria-label="Mensaje a Molly"
                rows={4}
                maxLength={12000}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            <div className="card-actions">
              <button
                className="primary-button"
                type="submit"
                disabled={
                  busy || !text.trim() || !state.settings.assistantEnabled || !!state.tor?.enabled
                }
              >
                Enviar a Molly
              </button>
              <button type="button" disabled={!busy} onClick={() => mollyCall("cancel")}>
                Cancelar respuesta
              </button>
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setChatId("");
                  setContext([]);
                  setDocuments([]);
                }}
              >
                Nueva conversación
              </button>
            </div>
          </form>
          {proposal && (
            <details open className="info-card">
              <summary>Propuesta de apariencia · revisar antes de aplicar</summary>
              <div
                className="molly-theme-preview"
                style={{
                  background:
                    proposal.customBackground ||
                    (proposal.theme === "dusk"
                      ? "#11131b"
                      : proposal.theme === "forest"
                        ? "#19251f"
                        : "#f4f5f5"),
                  color:
                    proposal.customForeground ||
                    (["dusk", "forest"].includes(proposal.theme) ? "#fff" : "#202329"),
                  borderRadius: proposal.cornerRadius ?? 12,
                }}
              >
                <strong>Vista previa de colores</strong>
                <p>siam · tu espacio</p>
                <span
                  style={{
                    background: proposal.customAccent || "#8b5cf6",
                    borderRadius: proposal.cornerRadius ?? 12,
                  }}
                >
                  Buscar
                </span>
              </div>
              <pre>{JSON.stringify(proposal, null, 2)}</pre>
              <button
                className="primary-button"
                onClick={async () => {
                  if (await act("settings", proposal)) {
                    setProposal(null);
                    notify("Apariencia aplicada");
                  }
                }}
              >
                Aplicar esta propuesta
              </button>
              <button onClick={() => setProposal(null)}>Descartar propuesta</button>
            </details>
          )}
          {!privateMode && engine.chats.length > 0 && (
            <details>
              <summary>Conversaciones guardadas</summary>
              {engine.chats.map((c) => (
                <div className="card-actions" key={c.id}>
                  <button
                    onClick={() =>
                      run(async () => {
                        setMessages(await mollyCall("history", { id: c.id }));
                        setChatId(c.id);
                      })
                    }
                  >
                    {c.title}
                  </button>
                  <button
                    aria-label={`Eliminar conversación ${c.title}`}
                    onClick={() =>
                      run(async () => setEngine(await mollyCall("chat-delete", { id: c.id })))
                    }
                  >
                    Eliminar
                  </button>
                </div>
              ))}
            </details>
          )}
        </>
      )}
      {section === "library" && (
        <>
          <p>
            Biblioteca local con búsqueda por texto. Selecciona documentos para usarlos como
            referencias; no se envían automáticamente.
          </p>
          <label className="field-label">
            Buscar documentos
            <input
              aria-label="Buscar documentos de Molly"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <button
            onClick={() => run(async () => setFound(await mollyCall("search", { text: search })))}
          >
            Buscar en biblioteca
          </button>
          {(found || engine.documents).map((d) => (
            <article className="personal-card" key={d.id}>
              <label className="personal-check">
                <input
                  type="checkbox"
                  disabled={privateMode}
                  checked={documents.includes(d.id)}
                  onChange={(e) =>
                    setDocuments(
                      e.target.checked
                        ? [...documents, d.id].slice(-4)
                        : documents.filter((id) => id !== d.id),
                    )
                  }
                />
                {d.title}
              </label>
              {d.excerpt && <p>{d.excerpt}</p>}
              <div className="card-actions">
                <button
                  onClick={() =>
                    run(async () => {
                      const item = await mollyCall("document-get", { id: d.id });
                      await exportMolly("md", item.content);
                    })
                  }
                >
                  Exportar {d.title}
                </button>
                <button
                  disabled={privateMode}
                  onClick={() =>
                    run(async () => {
                      setEngine(await mollyCall("document-delete", { id: d.id }));
                      setFound(null);
                      setDocuments(documents.filter((id) => id !== d.id));
                    })
                  }
                >
                  Eliminar {d.title}
                </button>
              </div>
            </article>
          ))}
          <label className="field-label">
            Título del documento
            <input
              aria-label="Título del documento de Molly"
              value={docTitle}
              maxLength={200}
              onChange={(e) => setDocTitle(e.target.value)}
            />
          </label>
          <label className="field-label">
            Contenido del documento
            <textarea
              aria-label="Contenido del documento de Molly"
              value={docText}
              maxLength={200000}
              rows={5}
              onChange={(e) => setDocText(e.target.value)}
            />
          </label>
          <label className="field-label">
            Abrir texto o Markdown
            <input
              aria-label="Abrir documento de Molly"
              type="file"
              accept=".txt,.md,text/plain,text/markdown"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                if (f.size > 200000) return notify("Máximo 200 KB");
                setDocTitle(f.name);
                setDocText(await f.text());
              }}
            />
          </label>
          <button
            className="primary-button"
            disabled={privateMode || busy || !docText.trim()}
            onClick={() =>
              run(async () => {
                setEngine(await mollyCall("document-add", { title: docTitle, content: docText }));
                setDocText("");
                setDocTitle("");
                setFound(null);
              })
            }
          >
            Guardar documento local
          </button>
        </>
      )}
      {section === "extract" && (
        <>
          <p>
            Scrapling procesa una copia de la página o HTML que elijas. No abre otros sitios, no usa
            cookies ni rastrea enlaces.
          </p>
          {desktop && (
            <button
              disabled={privateMode || busy}
              onClick={() =>
                run(async () => {
                  const [page] = await readPages([state.activeId]);
                  setHTML(page.html);
                  setSourceURL(page.url);
                })
              }
            >
              Leer HTML de la pestaña actual
            </button>
          )}
          <label className="field-label">
            HTML para extraer
            <textarea
              aria-label="HTML para Scrapling"
              value={html}
              onChange={(e) => setHTML(e.target.value.slice(0, 1500000))}
              rows={6}
            />
          </label>
          <div className="molly-form-grid">
            <label className="field-label">
              Tipo de selector
              <select
                aria-label="Tipo de selector"
                value={selectorMode}
                onChange={(e) => setSelectorMode(e.target.value)}
              >
                <option value="css">CSS</option>
                <option value="xpath">XPath</option>
              </select>
            </label>
            <label className="field-label">
              Selector
              <input
                aria-label="Selector de Scrapling"
                maxLength={300}
                value={selector}
                onChange={(e) => setSelector(e.target.value)}
              />
            </label>
          </div>
          <button
            className="primary-button"
            disabled={privateMode || busy || !html}
            onClick={() =>
              run(async () =>
                setExtracted(
                  await mollyCall("extract", {
                    html,
                    selector,
                    mode: selectorMode,
                    url: sourceURL,
                  }),
                ),
              )
            }
          >
            Extraer con Scrapling
          </button>
          {extracted && (
            <>
              <p role="status">
                {extracted.engine} · {extracted.rows.length} resultados
              </p>
              <pre className="molly-extracted">{JSON.stringify(extracted.rows, null, 2)}</pre>
              <div className="card-actions">
                <button
                  onClick={() =>
                    exportMolly("json", JSON.stringify(extracted.rows, null, 2)).catch((e) =>
                      notify(e.message),
                    )
                  }
                >
                  Exportar JSON
                </button>
                <button
                  onClick={() =>
                    exportMolly("csv", rowsCSV(extracted.rows)).catch((e) => notify(e.message))
                  }
                >
                  Exportar CSV
                </button>
                <button
                  onClick={() =>
                    exportMolly("md", extracted.markdown).catch((e) => notify(e.message))
                  }
                >
                  Exportar Markdown
                </button>
                <button
                  onClick={() =>
                    run(async () => {
                      setEngine(
                        await mollyCall("document-add", {
                          title: docTitle || "Página extraída",
                          url: sourceURL,
                          content: extracted.markdown,
                        }),
                      );
                      notify("Extracción guardada en la biblioteca");
                    })
                  }
                >
                  Guardar en biblioteca
                </button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
