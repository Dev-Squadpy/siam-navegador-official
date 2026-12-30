import { Deck } from "./island/Deck";
import { shelfFiles } from "../core/island-manager.mjs";
import React, { useState, useRef } from "react";
import { Pocket } from "./pocket";
import { islandTools } from "../core/island-tools.mjs";
import { WeatherWidget } from "./dashboard-widgets";
import {
  ChevronLeft,
  X,
  LayoutGrid,
  Wrench,
  CircleDot,
  PanelsTopLeft,
  Sparkles,
} from "lucide-react";
export function Gadgets({
  island,
  shelf,
  setShelf,
  act,
  pocket,
  setPocket,
  launch,
  go,
  state,
  children,
  close,
  askAI,
}) {
  const [group, setGroup] = useState("Hoy"),
    [tool, setTool] = useState(null),
    [input, setInput] = useState(""),
    [result, show] = useState(""),
    [query, search] = useState("");
  const request = useRef(0);
  const [menu, showMenu] = useState(false);
  function choose(g, t = null) {
    request.current++;
    setTool(t);
    setGroup(g);
    showMenu(g !== "Hoy");
    setInput("");
    show("");
    search("");
  }
  const groups = [...new Set(islandTools.map((t) => t.group))];
  return (
    <>
      <nav data-compact={!menu} className="g-tabs" aria-label="Vistas de la isla">
        {!menu && (
          <button aria-label="Más vistas" onClick={() => showMenu(true)}>
            <LayoutGrid size={17} />
          </button>
        )}{" "}
        {menu && (
          <>
            <button onClick={() => choose("Hoy")} aria-pressed={group === "Hoy"}>
              <CircleDot size={15} /> Hoy
            </button>
            <button onClick={() => choose("Apps")} aria-pressed={group === "Apps"}>
              <LayoutGrid size={15} /> Apps
            </button>
            <button onClick={() => choose("Útiles")} aria-pressed={group === "Útiles"}>
              <Wrench size={15} /> Útiles
            </button>
            <button aria-pressed={group === "Panel"} onClick={() => choose("Panel")}>
              <PanelsTopLeft size={15} /> Panel
            </button>
          </>
        )}
        {askAI && menu && (
          <button className="orbit-ai" onClick={askAI} aria-label="Pedir ayuda a la IA">
            <Sparkles size={17} />
          </button>
        )}
        <button onClick={close} aria-label="Contraer isla">
          <X size={17} />
        </button>
      </nav>
      {group === "Panel" ? (
        <Pocket data={pocket} set={setPocket} launch={launch} blocked={state.tor?.enabled} />
      ) : group === "Hoy" ? (
        menu ? (
          children
        ) : (
          <Deck launch={launch} {...island} {...{ go, act, choose, state, shelf, setShelf, askAI }}>
            {children}
          </Deck>
        )
      ) : group === "Clima" ? (
        <WeatherWidget
          profile={state.identity?.id}
          privateMode={state.tabs?.find((t) => t.id === state.activeId)?.private}
          networkBlocked={state.tor?.enabled || !!state.managed?.enabled}
        />
      ) : group === "Estante" ? (
        <div
          className="local-shelf"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const files = shelfFiles(shelf.files, e.dataTransfer.files);
            setShelf({ ...shelf, files });
            show(
              files.length < shelf.files.length + e.dataTransfer.files.length
                ? "Límite alcanzado o archivo repetido."
                : "",
            );
          }}
        >
          <button onClick={() => choose("Apps")}>‹ Apps</button>
          <label>
            Arrastra o elige archivos · 8 como máximo, 32 MB en total
            <input
              type="file"
              multiple
              onChange={(e) => {
                const files = shelfFiles(shelf.files, e.target.files);
                show(
                  files.length < shelf.files.length + e.target.files.length
                    ? "Límite alcanzado o archivo repetido."
                    : "",
                );
                setShelf({ ...shelf, files });
                e.target.value = "";
              }}
            />
          </label>
          {shelf.files.map((f, i) => (
            <div key={i}>
              <span>{f.name}</span>
              <button
                onClick={() => {
                  const url = URL.createObjectURL(f),
                    a = document.createElement("a");
                  a.href = url;
                  a.download = f.name;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 10000);
                }}
              >
                Guardar
              </button>
              <button
                aria-label={"Quitar " + f.name}
                onClick={() => setShelf({ ...shelf, files: shelf.files.filter((x) => x !== f) })}
              >
                ×
              </button>
            </div>
          ))}
          <textarea
            aria-label="Texto temporal"
            maxLength={5000}
            placeholder="Pega aquí una nota temporal"
            value={shelf.text}
            onChange={(e) => setShelf({ ...shelf, text: e.target.value })}
          />
          <button
            disabled={!shelf.text}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(shelf.text);
                show("Copiado");
              } catch {
                show("Selecciona el texto y usa Copiar.");
              }
            }}
          >
            Copiar texto
          </button>
          <button
            onClick={() => {
              setShelf({ text: "", files: [] });
              show("");
            }}
          >
            Vaciar
          </button>
          <small role="status">{result || "Solo en memoria mientras esta isla siga activa."}</small>
        </div>
      ) : group === "Pestañas activas" ? (
        <div className="siam-tabs">
          <button onClick={() => choose("Apps")}>‹ Apps</button>
          <button
            onClick={() => {
              close();
              act("reopen-tab");
            }}
          >
            Recuperar pestaña
          </button>
          {state.tabs
            .filter((t) => !t.private)
            .sort((a, b) => Number(b.audible) - Number(a.audible))
            .map((t) => (
              <button
                key={t.id}
                aria-pressed={state.activeId === t.id}
                onClick={() => {
                  close();
                  act("activate", t.id);
                }}
              >
                {t.audible ? "♫ " : ""}
                {t.title || "Nueva pestaña"}
              </button>
            ))}
        </div>
      ) : group === "Apps" ? (
        <div className="g-grid">
          <button onClick={() => choose("Pestañas activas")}>Tab Island</button>
          <button onClick={() => choose("Estante")}>Estante</button>
          <button onClick={go("privacy")}>
            Shield · {state.tabs.reduce((s, t) => s + (t.private ? 0 : t.blocked || 0), 0)}{" "}
            bloqueadas
          </button>
          <button onClick={() => choose("Clima")}>Clima</button>
          <button
            disabled={!!state.tor?.enabled}
            onClick={() => launch("https://github.com/Dev-Squadpy/siam-navegador-official/actions")}
          >
            GitHub Actions ↗
          </button>
          {Object.entries({
            calendar: "Agenda",
            notes: "Notas",
            media: "Conversión",
            weather: "Pronóstico",
            research: "Investigación",
            molly: "Molly AI",
            feeds: "Fuentes",
            mail: "Correo",
            panels: "Paneles web",
            chains: "Rutinas",
            transfer: "Transferencia",
            downloads: "Descargas",
            tasks: "Tareas",
            focus: "Enfoque",
            bookmarks: "Favoritos",
            history: "Historial",
            tools: "Herramientas",
            services: "Servicios",
            personalize: "Diseño",
            settings: "Ajustes",
            tabs: "Pestañas",
            privacy: "Privacidad",
          }).map(([id, name]) => (
            <button key={id} onClick={go(id)}>
              {name}
            </button>
          ))}
        </div>
      ) : tool ? (
        <form
          className="g-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const id = ++request.current;
            try {
              if (tool.hint && !input.trim()) throw Error();
              const value = await tool.run(input);
              if (request.current === id) show(String(value) || "Resultado vacío");
            } catch {
              show("Comprueba el formato de los datos.");
            }
          }}
        >
          <button type="button" onClick={() => choose("Útiles")}>
            <ChevronLeft size={16} />
            {tool.label}
          </button>
          {tool.hint && (
            <textarea
              aria-label={tool.hint}
              placeholder={tool.hint}
              maxLength={8000}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                show("");
                request.current++;
              }}
            />
          )}
          <button type="submit">Obtener resultado</button>
          {result && <output>{result}</output>}
        </form>
      ) : (
        <div className="g-tools">
          <input
            type="search"
            placeholder={"Buscar entre " + islandTools.length + " herramientas"}
            aria-label="Buscar herramientas"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {groups.map((g) => {
            const list = islandTools.filter(
              (t) =>
                t.group === g &&
                (t.label + " " + g).toLowerCase().includes(query.trim().toLowerCase()),
            );
            return list.length ? (
              <details open={!!query || undefined} key={g}>
                <summary>
                  {g} · {list.length}
                </summary>
                <div className="g-grid">
                  {list.map((t) => (
                    <button key={t.label} onClick={() => choose("Útiles", t)}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </details>
            ) : null;
          })}
        </div>
      )}
    </>
  );
}
