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
export function Gadgets({ pocket, setPocket, launch, go, state, children, close, askAI }) {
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
        children
      ) : group === "Clima" ? (
        <WeatherWidget privateMode={false} networkBlocked={state.tor?.enabled} />
      ) : group === "Apps" ? (
        <div className="g-grid">
          <button onClick={() => choose("Clima")}>Clima</button>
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
