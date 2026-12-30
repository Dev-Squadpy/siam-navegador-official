import { plan, investigate } from "../core/autonomous.mjs";
import { active, useAgentJobs } from "./agent-session";
import React, { useState, useRef } from "react";
import { createPortal } from "react-dom";
import {
  Layers3,
  X,
  Sparkles,
  Bookmark,
  ArrowUpRight,
  LibraryBig,
  SlidersHorizontal,
} from "lucide-react";
import { WIDGETS } from "../core/appearance.mjs";
import { board, catalog, snapshot, settingsFor, fromPrompt } from "../core/board-sdk.mjs";
import { studioFetch, mobile, overlayIsland } from "./mobile-bridge.js";
import { desktop } from "./bridge.js";

import "./universe.css";

const key = "siam.boards.1";
function stored() {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]")
      .slice(0, 30)
      .map(board);
  } catch {
    return [];
  }
}
async function request(url) {
  const r = await studioFetch(url, {
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw Error("Consulta no disponible");
  const text = await r.text();
  if (text.length > 500000) throw Error("Respuesta demasiado grande");
  return JSON.parse(text);
}
const pages = ["Store", "Creator", "Agent Lab"];
export default function Universe({ state, act, navigate, compact = false }) {
  const s = state.settings,
    ref = useRef();
  const [page, go] = useState(compact ? 2 : 0),
    [saved, save] = useState(stored),
    [shared, share] = useState([]),
    [message, tell] = useState(""),
    [filter, search] = useState("");
  const [draft, set] = useState(catalog[0]),
    [code, edit] = useState(""),
    [prompt, type] = useState(""),
    [model, change] = useState(s.model || "llama3.2"),
    [role, select] = useState("Resumen"),
    [jobs, record] = useAgentJobs();
  const running = jobs.filter((j) => j.active).length;
  const limited = state.managed || state.tor?.enabled;
  const canAI = (mobile || desktop) && s.assistantEnabled && !limited && !s.freeSoftwareOnly;
  function patch(data) {
    return act("settings", data);
  }
  function choose(item) {
    set(item);
    edit("");
    go(1);
    tell("");
  }
  function style(data) {
    set({ ...draft, style: { ...draft.style, ...data } });
  }
  function persist(list) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
      save(list);
      tell("Biblioteca actualizada");
    } catch {
      tell("Sin espacio local");
    }
  }
  function keep(item) {
    try {
      const b = board(item);
      if (saved.length >= 30 && !saved.some((x) => x.name === b.name))
        throw Error("Máximo 30 tableros");
      if (saved.some((x) => x.name === b.name) && !confirm("¿Reemplazar " + b.name + "?")) return;
      persist([b, ...saved.filter((x) => x.name !== b.name)]);
    } catch (e) {
      tell(e.message);
    }
  }
  async function community() {
    tell("Leyendo catálogo…");
    try {
      const data = await request(
        "https://api.github.com/repos/Dev-Squadpy/siam-navegador-official/contents/community/boards.json",
      );
      const rows = JSON.parse(
        new TextDecoder().decode(Uint8Array.from(atob(data.content), (c) => c.charCodeAt(0))),
      )
        .slice(0, 40)
        .map(board);
      share(rows);
      tell(rows.length + " diseños de la comunidad");
    } catch {
      tell("No se pudo actualizar. Las colecciones integradas siguen disponibles.");
    }
  }
  async function run(create) {
    const input = prompt.trim();
    if (!input || running >= 3) return;
    const id = crypto.randomUUID(),
      task = create ? "Creator" : role;
    const update = (changes) =>
      record((old) => old.map((j) => (j.id === id ? { ...j, ...changes } : j)));
    record((old) => [
      { id, task, active: true, text: "Procesando…" },
      ...old.filter((j, i) => j.active || i < 11),
    ]);
    tell("Tarea en Agent Lab");
    type("");
    try {
      let output, proposal;
      function step(text) {
        if (!active(id)) throw Error("Cancelado");
        update({ text });
      }
      if (task === "GitHub") {
        output = await investigate(input, request, step);
      } else if (task === "Autónomo") {
        if (!canAI) throw Error("Activa Ollama");
        ({ proposal, output } = await plan(
          input,
          async (q) => (await act("studio-ai", q))?.text,
          step,
        ));
      } else {
        if (!canAI) throw Error("Activa Ollama local en Agent Lab");
        const instruction = create
          ? "Devuelve solo un array JSON con 1 a 8 claves exactas de este catálogo para un tablero. " +
            JSON.stringify(WIDGETS)
          : task === "Resumen"
            ? "Resume el texto en 5 puntos"
            : task === "Comparar"
              ? "Compara los dos textos, indicando coincidencias y diferencias"
              : "Resuelve esta consulta";
        const result = await act("studio-ai", instruction + "\n" + input);
        if (!result?.text) throw Error("Comprueba Ollama y el modelo seleccionado");
        if (create) {
          proposal = fromPrompt(input, result.text);
          output = proposal.widgets.map((k) => WIDGETS[k]).join(" · ");
        } else output = result.text;
      }
      update({ text: output, proposal, active: false });
      tell("Resultado disponible en Agent Lab");
    } catch (e) {
      update({ active: false, text: e.message });
      tell(e.message);
    }
  }
  function editor() {
    const st = draft.style;
    return (
      <>
        <input
          aria-label="Nombre del tablero"
          maxLength={52}
          value={draft.name}
          onChange={(e) => set({ ...draft, name: e.target.value })}
        />
        <div className="uni-grid">
          <label>
            Diseño
            <select
              value={st.studioLayout}
              onChange={(e) => style({ studioLayout: e.target.value })}
            >
              <option value="grid">Cuadrícula</option>
              <option value="bento">Bento</option>
              <option value="masonry">Mosaico</option>
            </select>
          </label>
          <label>
            Fuente
            <select value={st.studioFont} onChange={(e) => style({ studioFont: e.target.value })}>
              {["inherit", "system-ui", "serif", "monospace"].map((k, i) => (
                <option key={k} value={k}>
                  {["Del tema", "Sistema", "Serif", "Mono"][i]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Acento
            <input
              type="color"
              value={st.studioTint || "#cfc6ff"}
              onChange={(e) => style({ studioTint: e.target.value })}
            />
          </label>
          {[
            ["studioRadius", "Esquinas", 0, 40],
            ["studioOpacity", "Opacidad", 55, 100],
            ["studioBlur", "Desenfoque", 0, 32],
          ].map(([k, n, min, max]) => (
            <label key={k}>
              {n} · {st[k]}
              <input
                type="range"
                min={min}
                max={max}
                value={st[k]}
                onChange={(e) => style({ [k]: +e.target.value })}
              />
            </label>
          ))}
        </div>
        <div className="uni-sample" style={{ fontFamily: st.studioFont }}>
          {draft.widgets.map((k) => (
            <button
              key={k}
              style={{
                borderRadius: st.studioRadius,
                backgroundColor: st.studioTint || "#dad2ff",
                opacity: st.studioOpacity / 100,
              }}
              onClick={() => set({ ...draft, widgets: draft.widgets.filter((x) => x !== k) })}
            >
              {WIDGETS[k]} ×
            </button>
          ))}
        </div>
        <select
          aria-label="Añadir tarjeta"
          value=""
          onChange={(e) => set({ ...draft, widgets: [...draft.widgets, e.target.value] })}
        >
          <option value="" disabled>
            ＋ Añadir tarjeta
          </option>
          {Object.entries(WIDGETS)
            .filter(([k]) => !draft.widgets.includes(k))
            .map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
        </select>
        <div className="uni-row">
          <button
            className="uni-primary"
            onClick={() => {
              try {
                patch(settingsFor(draft));
                ref.current.close();
              } catch (e) {
                tell(e.message);
              }
            }}
          >
            Aplicar al inicio
          </button>
          <button onClick={() => keep(draft)}>
            <Bookmark size={16} />
            Guardar
          </button>
          <button
            onClick={() => {
              try {
                edit(JSON.stringify(board(draft), null, 2));
              } catch (e) {
                tell(e.message);
              }
            }}
          >
            Ver JSON
          </button>
        </div>
        <details open={!!code || undefined}>
          <summary>Importar o compartir diseño</summary>
          <textarea
            aria-label="Manifiesto JSON"
            placeholder="Pega un diseño v1"
            maxLength={16000}
            value={code}
            onChange={(e) => edit(e.target.value)}
          />
          <input
            aria-label="Cargar diseño JSON"
            type="file"
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files[0];
              if (f && f.size <= 16000) edit(await f.text());
              else tell("Máximo 16 KB");
            }}
          />
          <div className="uni-row">
            <button
              onClick={() => {
                try {
                  choose(board(JSON.parse(code)));
                  tell("Diseño validado. Revisa antes de aplicar.");
                } catch (e) {
                  tell(e.message);
                }
              }}
            >
              Validar e importar
            </button>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(JSON.stringify(board(draft), null, 2));
                  tell("Diseño copiado");
                } catch {
                  tell("Usa Ver JSON y copia el texto");
                }
              }}
            >
              Copiar diseño
            </button>
          </div>
        </details>
        <textarea
          aria-label="Instrucción de Creator"
          placeholder="Un tablero violeta #c7baff para estudiar…"
          value={prompt}
          maxLength={2000}
          onChange={(e) => type(e.target.value)}
        />
        <button disabled={!canAI || !prompt.trim() || running >= 3} onClick={() => run(true)}>
          <Sparkles size={16} />
          Proponer con Ollama
        </button>
        {!canAI && <small>Configura Ollama en Agent Lab para generar diseños.</small>}
      </>
    );
  }
  return (
    <>
      <button
        onClick={() => {
          ref.current.showModal();
          tell("");
        }}
      >
        <Layers3 size={16} />
        {compact ? "Agentes" : "Studio"}
        {running ? " · " + running : ""}
      </button>
      {createPortal(
        <dialog
          ref={ref}
          className="uni"
          aria-label="Siam Studio"
          onKeyDown={(e) => e.stopPropagation()}
        >
          <div className="uni-top">
            <strong>SIAM / Studio</strong>
            <button aria-label="Cerrar Studio" onClick={() => ref.current.close()}>
              <X size={18} />
            </button>
          </div>
          <div className="uni-row">
            {pages.map((title, i) => (
              <button
                key={title}
                aria-pressed={page === i}
                onClick={() => {
                  go(i);
                  tell("");
                }}
              >
                {title}
              </button>
            ))}
          </div>
          <div role="status">{message}</div>
          {page === 1 && !limited && (
            <button
              onClick={() => {
                try {
                  const design = board(code.trim() ? JSON.parse(code) : draft);
                  if (
                    !window.confirm(
                      "Abrir en GitHub un borrador público con el diseño «" +
                        design.name +
                        "» y el autor " +
                        design.author +
                        "? Revisa los datos antes de enviarlo.",
                    )
                  )
                    return;
                  ref.current.close();
                  navigate(
                    "https://github.com/Dev-Squadpy/siam-navegador-official/issues/new?title=" +
                      encodeURIComponent("Studio · " + design.name) +
                      "&body=" +
                      encodeURIComponent(JSON.stringify(design, null, 2)),
                  );
                } catch {
                  tell("Revisa el JSON del diseño");
                }
              }}
            >
              Proponer diseño en GitHub <ArrowUpRight size={15} />
            </button>
          )}
          {page === 0 ? (
            <>
              {mobile && (
                <details className="uni-job">
                  <summary>Isla al salir de Siam</summary>
                  <p>
                    Permite mostrar sobre otras apps. Toca el reloj para expandir. Mantén pulsado
                    para cambiar de borde.
                  </p>
                  <div className="uni-row">
                    <button onClick={() => overlayIsland(true, s).catch((e) => tell(e.message))}>
                      Activar isla
                    </button>
                    <button onClick={() => overlayIsland(false, s).catch((e) => tell(e.message))}>
                      Detener isla
                    </button>
                  </div>
                </details>
              )}
              <h2>Tu colección</h2>
              <input
                type="search"
                aria-label="Buscar diseños"
                value={filter}
                onChange={(e) => search(e.target.value)}
                placeholder="Buscar por diseño o tarjeta"
              />
              <div className="uni-row">
                <button
                  onClick={() => {
                    try {
                      choose(snapshot("Mi espacio", s));
                    } catch {
                      tell("Elige tarjetas antes de guardar tu inicio");
                    }
                  }}
                >
                  <SlidersHorizontal size={16} />
                  Editar inicio
                </button>
                <button disabled={limited} onClick={community}>
                  <LibraryBig size={16} />
                  Comunidad · GitHub
                </button>
              </div>
              <div className="uni-gallery">
                {[...saved, ...shared, ...catalog]
                  .filter((x) =>
                    [x.name, ...x.widgets.map((k) => WIDGETS[k])]
                      .join(" ")
                      .toLowerCase()
                      .includes(filter.toLowerCase()),
                  )
                  .map((item, i) => (
                    <article key={i} style={{ "--card": item.style.studioTint || "#bfc8ff" }}>
                      <button onClick={() => choose(item)}>
                        <small>
                          {saved.includes(item) ? "Biblioteca" : item.author} · {item.version}
                        </small>
                        <strong>{item.name}</strong>
                        <span>{item.widgets.map((k) => WIDGETS[k]).join(" · ")}</span>
                        <span>Personalizar ↗</span>
                      </button>
                      {saved.includes(item) && (
                        <button
                          onClick={() => {
                            if (confirm("¿Quitar este diseño de tu biblioteca?"))
                              persist(saved.filter((x) => x !== item));
                          }}
                        >
                          Quitar
                        </button>
                      )}
                    </article>
                  ))}
              </div>
              <button
                onClick={() => {
                  ref.current.close();
                  navigate(
                    "https://github.com/Dev-Squadpy/siam-navegador-official/tree/main/community",
                  );
                }}
              >
                Contribuir en GitHub <ArrowUpRight size={16} />
              </button>
            </>
          ) : page === 1 ? (
            editor()
          ) : (
            <>
              <h2>Agent Lab</h2>
              <small>
                Hasta tres tareas independientes por sesión. Solo se procesa el texto que envíes.
                GitHub consulta un repositorio público. Las demás tareas usan Ollama en este
                dispositivo.
              </small>
              <label>
                Modelo local
                <input maxLength={90} value={model} onChange={(e) => change(e.target.value)} />
              </label>
              <div className="uni-row">
                <button
                  disabled={
                    limited ||
                    s.freeSoftwareOnly ||
                    (!mobile && !desktop) ||
                    !/^[a-zA-Z0-9_./:-]{1,90}$/.test(model)
                  }
                  onClick={() => patch({ assistantEnabled: true, model })}
                >
                  Activar modelo
                </button>
                {s.assistantEnabled && (
                  <button onClick={() => patch({ assistantEnabled: false })}>
                    Desactivar IA local
                  </button>
                )}
              </div>
              <select
                aria-label="Tarea del agente"
                value={role}
                onChange={(e) => select(e.target.value)}
              >
                {["Resumen", "Comparar", "Consulta", "Autónomo", "GitHub"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <textarea
                aria-label="Texto del agente"
                value={prompt}
                onChange={(e) => type(e.target.value)}
                maxLength={7000}
                placeholder={
                  role === "GitHub"
                    ? "Hasta 3 propietario/repositorio separados por comas"
                    : role === "Autónomo"
                      ? "Describe un objetivo. Puedo calcular, analizar y preparar un tablero."
                      : "Pega el texto que quieres analizar"
                }
              />
              <button
                className="uni-primary"
                disabled={
                  limited || !prompt.trim() || running >= 3 || (!canAI && role !== "GitHub")
                }
                onClick={() => run(false)}
              >
                Iniciar tarea
              </button>
              {jobs.map((j) => (
                <article className="uni-job" key={j.id}>
                  <strong>{j.task}</strong>
                  {j.active ? (
                    <>
                      <progress aria-label="En curso" />
                      <button
                        onClick={() =>
                          record((list) =>
                            list.map((x) =>
                              x.id === j.id
                                ? {
                                    ...x,
                                    id: crypto.randomUUID(),
                                    active: false,
                                    text: "Cancelado",
                                  }
                                : x,
                            ),
                          )
                        }
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <button onClick={() => record((old) => old.filter((x) => x.id !== j.id))}>
                      Quitar
                    </button>
                  )}
                  <p>{j.text}</p>
                  {j.proposal && (
                    <button onClick={() => choose(j.proposal)}>Revisar en Creator</button>
                  )}
                </article>
              ))}
            </>
          )}
        </dialog>,
        document.body,
      )}
    </>
  );
}
