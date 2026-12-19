import React, { useState } from "react";
import { mobile } from "./mobile-bridge";
import {
  Plus,
  EyeOff,
  Search,
  UserRound,
  ChevronRight,
  Bookmark,
  Clock3,
  Layers,
  Download,
  LockKeyhole,
  Puzzle,
  Share2,
  ShieldCheck,
  Globe2,
  Sparkles,
  ArrowUp,
  NotebookPen,
  CalendarDays,
  CloudSun,
  Rss,
  LayoutGrid,
  Terminal,
  Network,
  Leaf,
  Settings2,
  CircleHelp,
  SlidersHorizontal,
  Palette,
  PanelsTopLeft,
  Image,
  Gauge,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Timer,
  Calculator,
} from "lucide-react";

const GROUPS = [
  {
    id: "customize",
    name: "Personalizar",
    items: [
      ["settings:appearance", Palette, "Temas y colores"],
      ["settings:navigation", PanelsTopLeft, "Barras y distribución"],
      ["settings:home", Image, "Fondos y página de inicio"],
      ["settings:performance", Gauge, "Rendimiento"],
    ],
  },
  {
    id: "space",
    name: "Tu espacio",
    items: [
      ["bookmarks", Bookmark, "Marcadores", "Ctrl D"],
      ["history", Clock3, "Historial", "Ctrl H"],
      ["tabs", Layers, "Pestañas y sesiones"],
      ["downloads", Download, "Descargas", "Ctrl J"],
      ["vault", LockKeyhole, "Contraseñas"],
      ["workspaces", Layers, "Gestionar espacios"],
      ["import", ArrowUp, "Importar datos de navegadores"],
    ],
  },
  {
    id: "tools",
    name: "Crear y organizar",
    items: [
      ["media", Download, "Descargar y convertir"],
      ["tools", SlidersHorizontal, "Herramientas de página"],
      ["research", Search, "Espacio de investigación"],
      ["molly", Sparkles, "Molly"],
      ["services", LayoutGrid, "Servicios"],
      ["notes", NotebookPen, "Notas"],
      ["habits", Leaf, "Hábitos"],
      ["focus", Timer, "Concentración"],
      ["dates", Calculator, "Fechas"],
      ["transfer", Share2, "Copia cifrada"],
      ["calendar", CalendarDays, "Calendario"],
      ["weather", CloudSun, "Clima"],
      ["feeds", Rss, "Lector de fuentes"],
      ["split", LayoutGrid, "Dividir pestañas"],
      ["terminal", Terminal, "Terminal"],
      ["assistant", Sparkles, "Abrir asistente"],
    ],
  },
  {
    id: "privacy",
    name: "Privacidad y control",
    items: [
      ["privacy", ShieldCheck, "Bloqueo y privacidad"],
      ["privacy-screen", EyeOff, "Ocultar contenido"],
      ["services", Globe2, "Proton y URnetwork"],
      ["extensions", Puzzle, "Extensiones locales"],
      ["site", LockKeyhole, "Permisos de este sitio"],
      ["network", Network, "Red y Tor"],
      ["vpn", ShieldCheck, "VPN gratuita"],
      ["sharing", Share2, "Compartir con permiso"],
      ["modes", Leaf, "Modo de navegación"],
      ["accounts", UserRound, "Cuentas y perfiles"],
      ["enterprise", Globe2, "Empresa y agentes"],
    ],
  },
];
export function BrowserMenu({ collections, state, tab, desktop, open, act, close, version }) {
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState("root");
  const normalized = query.trim().toLocaleLowerCase();
  const groups = GROUPS.filter((g) => normalized || g.id === category)
    .map((g) => ({
      ...g,
      items: g.items.filter(([, , label]) => label.toLocaleLowerCase().includes(normalized)),
    }))
    .filter((g) => g.items.length);
  const disabled = (id) =>
    (id === "private" && !desktop && !mobile) ||
    (["downloads", "media", "split", "site"].includes(id) && !desktop) ||
    (id === "split" && state.tabs.length < 2) ||
    (id === "site" && !state.site?.origin);
  function row(id, Icon, label, hint, action) {
    return (
      <button
        key={id}
        aria-label={label}
        disabled={disabled(id)}
        onClick={action || (() => open(id))}
      >
        <Icon size={19} aria-hidden="true" />
        <span>{label}</span>
        {hint && <kbd aria-hidden="true">{hint}</kbd>}
        <ChevronRight className="menu-row-arrow" size={15} aria-hidden="true" />
      </button>
    );
  }
  return (
    <nav
      className="browser-menu browser-menu-organized browser-menu-simple"
      aria-label="Menú del navegador"
    >
      <div className="menu-navigation" aria-label="Navegación rápida">
        {[
          [ArrowLeft, "Atrás", "back", !tab.canBack],
          [ArrowRight, "Adelante", "forward", !tab.canForward],
          [RotateCw, "Recargar", "reload", !desktop],
          [Bookmark, "Guardar marcador", "bookmark", !/^https?:/.test(tab.url)],
          [Layers, "Pestañas", "tabs", false],
        ].map(([Icon, label, action, disabled]) => (
          <button
            key={label}
            aria-label={label}
            disabled={disabled}
            onClick={() => {
              if (action === "tabs") open("tabs");
              else act(action);
            }}
          >
            <Icon size={22} aria-hidden="true" />
          </button>
        ))}
      </div>
      {category !== "root" && !normalized && (
        <button
          className="menu-back"
          onClick={() => setCategory("root")}
          aria-label="Volver al menú"
        >
          <ArrowLeft size={19} />
          {GROUPS.find((g) => g.id === category)?.name}
        </button>
      )}
      <label className="menu-search">
        <Search size={16} aria-hidden="true" />
        <input
          name="menu-search"
          type="search"
          aria-label="Buscar en el menú"
          placeholder="Buscar una acción…"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="menu-groups">
        {category === "root" && !normalized ? (
          <>
            <section className="menu-group">
              <div>
                {[false, true].map((privateMode) =>
                  row(
                    privateMode ? "private" : "new",
                    privateMode ? EyeOff : Plus,
                    privateMode ? "Nueva pestaña privada" : "Nueva pestaña",
                    null,
                    () => {
                      act("new-tab", { private: privateMode });
                      close();
                    },
                  ),
                )}
              </div>
            </section>
            <section className="menu-group">
              <div>
                {row("history", Clock3, "Historial", "Ctrl H")}
                {row("downloads", Download, "Descargas", "Ctrl J")}
                {row("bookmarks", Bookmark, "Marcadores", "Ctrl D")}
                {row("tabs", Layers, "Pestañas y sesiones")}
              </div>
            </section>
            <section className="menu-group">
              <div>
                {row("tools", SlidersHorizontal, "Herramientas", null, () => setCategory("tools"))}
                {row("services", LayoutGrid, "Servicios")}
                {row("privacy", ShieldCheck, "Privacidad", null, () => setCategory("privacy"))}
              </div>
            </section>
            <section className="menu-group">
              <div>
                {row("settings", Settings2, "Ajustes")}
                {row("personalize", Palette, "Personalizar inicio")}
                {collections &&
                  row("collections", Layers, "Mostrar colecciones", null, collections)}
                {row("space", UserRound, "Tu espacio", null, () => setCategory("space"))}
              </div>
            </section>
          </>
        ) : (
          groups.map((group) => (
            <section className="menu-group" key={group.id} aria-labelledby={`menu-${group.id}`}>
              <h3 id={`menu-${group.id}`}>{group.name}</h3>
              <div>
                {group.items.map(([id, Icon, label, hint]) =>
                  row(
                    id,
                    Icon,
                    id === "split" && state.splitIds ? "Cerrar vista dividida" : label,
                    hint,
                    id === "split" && state.splitIds ? () => act("unsplit") : undefined,
                  ),
                )}
              </div>
            </section>
          ))
        )}
        {(normalized || category !== "root") && !groups.length && (
          <p className="menu-empty" role="status">
            No hay acciones con ese nombre.
          </p>
        )}
      </div>
      <footer className="menu-footer">
        <button aria-label="Acerca de Siam" onClick={() => open("about")}>
          <CircleHelp size={17} aria-hidden="true" />
          Acerca de Siam<small>{version}</small>
        </button>
      </footer>
    </nav>
  );
}
