import React, { Children, useEffect, useRef, useState } from "react";
import {
  Search,
  Palette,
  PanelsTopLeft,
  Image,
  Sparkles,
  ShieldCheck,
  Database,
  Gauge,
  Settings2,
  ArrowLeft,
  ChevronRight,
} from "lucide-react";
import {
  NAVIGATION_LAYOUTS,
  navigationLayout,
  suspendableTabs,
} from "../core/navigation-layouts.mjs";

const ICONS = {
  appearance: Palette,
  navigation: PanelsTopLeft,
  home: Image,
  studio: Sparkles,
  general: ShieldCheck,
  assistant: Sparkles,
  data: Database,
  performance: Gauge,
};
export function SettingsSection({ title, children }) {
  return (
    <section className="preferences-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}
export function SettingsWorkspace({ children, initialPage = "overview", settings, update, open }) {
  const [page, setPage] = useState(initialPage),
    [query, setQuery] = useState("");
  const heading = useRef(null),
    content = useRef(null);
  const sections = Children.toArray(children);
  const selected = sections.find((s) => s.props.id === page);
  useEffect(() => {
    setPage(initialPage);
    setQuery("");
  }, [initialPage]);
  const normalized = query
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const matches = sections.filter((s) =>
    `${s.props.title} ${s.props.keywords || ""}`
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .includes(normalized),
  );
  function choose(id) {
    setPage(id);
    setQuery("");
    content.current?.scrollTo({ top: 0 });
    requestAnimationFrame(() => heading.current?.focus());
  }
  return (
    <div className="settings-workspace">
      <aside className="preferences-navigation">
        <strong>Configuración</strong>
        <label className="preferences-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            name="settings-search"
            aria-label="Buscar una sección de ajustes"
            placeholder="Buscar una sección…"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <nav aria-label="Categorías de configuración">
          {sections.map((s) => {
            const Icon = ICONS[s.props.id] || Settings2;
            return (
              <button
                key={s.props.id}
                aria-current={page === s.props.id ? "page" : undefined}
                onClick={() => choose(s.props.id)}
              >
                <Icon size={18} aria-hidden="true" />
                {s.props.title}
              </button>
            );
          })}
        </nav>
      </aside>
      <div className="preferences-content" ref={content}>
        <header className="preferences-page-heading">
          {selected && (
            <button className="text-button" onClick={() => choose("overview")}>
              <ArrowLeft size={17} aria-hidden="true" />
              Todas las categorías
            </button>
          )}
          <span>Preferencias / {normalized ? "Buscar" : selected?.props.title || "Inicio"}</span>
          <h2 ref={heading} tabIndex={-1}>
            {normalized ? "Buscar una sección" : selected?.props.title || "Configuración"}
          </h2>
        </header>
        {!normalized && !selected && settings && (
          <section className="swift" aria-label="Ajustes rápidos">
            <div>
              <strong>Ajustes rápidos</strong>
              <button onClick={() => open("personalize:bars")}>Fondos e iconos ↗</button>
            </div>
            <label>
              Isla{" "}
              <select
                aria-label="Posición rápida de isla"
                value={settings.activityPlacement}
                onChange={(e) => update({ activityPlacement: e.target.value })}
              >
                {Object.entries({
                  auto: "Automática",
                  top: "Arriba",
                  bottom: "Abajo",
                  side: "Lateral",
                  both: "Doble",
                  hidden: "Oculta",
                }).map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Barra
              <select
                aria-label="Posición rápida de barra"
                value={settings.toolbarPresentation}
                onChange={(e) => update({ toolbarPresentation: e.target.value })}
              >
                {Object.entries({
                  standard: "Clásica",
                  floating: "Flotante",
                  dock: "Inferior",
                  notch: "Superior",
                }).map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            {Object.entries({ simpleLayout: "Modo simple", animations: "Animaciones" }).map(
              ([k, label]) => (
                <button
                  key={k}
                  role="switch"
                  aria-checked={!!settings[k]}
                  onClick={() => update({ [k]: !settings[k] })}
                >
                  {label}
                  <i />
                </button>
              ),
            )}
          </section>
        )}
        {normalized || !selected ? (
          <div className="preferences-results">
            {matches.length ? (
              matches.map((s) => {
                const Icon = ICONS[s.props.id] || Settings2;
                return (
                  <button key={s.props.id} onClick={() => choose(s.props.id)}>
                    <Icon size={22} aria-hidden="true" />
                    <span>
                      <strong>{s.props.title}</strong>
                      <small>
                        {{
                          general: "Buscador y privacidad",
                          appearance: "Tema, letra y bordes",
                          navigation: "Barra y columna",
                          home: "Accesos y widgets",
                          studio: "Diseño avanzado",
                          performance: "Memoria y pestañas",
                          assistant: "Modelos y proveedor",
                          data: "Historial y limpieza",
                        }[s.props.id] || "Abrir esta sección"}
                      </small>
                    </span>
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>
                );
              })
            ) : (
              <p role="status">No hay secciones con ese nombre.</p>
            )}
          </div>
        ) : (
          selected || sections[0]
        )}
      </div>
    </div>
  );
}
export function NavigationSettings({ settings, update }) {
  return (
    <>
      <p className="drawer-intro">
        Elige una distribución y ajusta el tamaño. También se guarda al usar Siam en el celular.
      </p>
      <div className="navigation-layout-gallery">
        {NAVIGATION_LAYOUTS.map((p) => (
          <button
            key={p.id}
            className={`navigation-layout layout-preview-${p.id}`}
            onClick={() => update(navigationLayout(p.id))}
          >
            <span className="navigation-layout-preview" aria-hidden="true">
              <i />
              <b />
              <em />
            </span>
            <strong>{p.name}</strong>
            <small>{p.detail}</small>
          </button>
        ))}
      </div>
      <label className="field-label">
        Estilo de barra
        <select
          aria-label="Estilo de barra"
          value={settings.toolbarPresentation}
          onChange={(e) => update({ toolbarPresentation: e.target.value })}
        >
          <option value="standard">Clásica</option>
          <option value="floating">Flotante</option>
          <option value="dock">Dock inferior</option>
          <option value="notch">Isla superior</option>
        </select>
      </label>
      <label className="field-label">
        Densidad de barra lateral
        <select
          value={settings.sidebarMode}
          onChange={(e) => update({ sidebarMode: e.target.value })}
        >
          <option value="full">Completa</option>
          <option value="rail">Solo iconos</option>
          <option value="edge">Borde mínimo</option>
        </select>
      </label>
      <label className="field-label">
        Tamaño de columna lateral <output>{settings.sidebarWidth} px</output>
        <input
          aria-label="Tamaño de columna lateral"
          type="range"
          min="180"
          max="420"
          value={settings.sidebarWidth}
          onChange={(e) => update({ sidebarWidth: +e.target.value })}
        />
      </label>
      <label className="field-label">
        Anchura de pestañas verticales <output>{settings.tabWidth} px</output>
        <input
          aria-label="Anchura de pestañas verticales"
          type="range"
          min="120"
          max="280"
          value={settings.tabWidth}
          onChange={(e) => update({ tabWidth: +e.target.value })}
        />
      </label>
    </>
  );
}
export function PerformanceSettings({ state, update, act, desktop }) {
  const [busy, setBusy] = useState(false),
    [result, setResult] = useState("");
  const targets = suspendableTabs(state);
  return (
    <>
      <p className="drawer-intro">
        Reduce los efectos de la interfaz o libera las páginas que no estás usando.
      </p>
      <div className="performance-summary" role="status">
        <span>
          <strong>{state.tabs.length}</strong> pestañas abiertas
        </span>
        <span>
          <strong>{state.tabs.filter((t) => t.suspended).length}</strong> suspendidas
        </span>
      </div>
      <label className="personal-check">
        <input
          type="checkbox"
          checked={state.settings.reduceEffects}
          onChange={(e) => update({ reduceEffects: e.target.checked })}
        />
        Reducir efectos gráficos
      </label>
      <p className="fineprint">
        Desactiva desenfoques, animaciones y sombras costosas. Mantiene los colores y fondos
        elegidos.
      </p>
      <button
        className="secondary-button full"
        onClick={() =>
          update({ reduceEffects: true, animations: false, glassChrome: false, soundPack: "off" })
        }
      >
        Optimizar interfaz
      </button>
      <button
        className="secondary-button full"
        disabled={!desktop || busy || !targets.length}
        onClick={async () => {
          setBusy(true);
          let count = 0;
          try {
            for (const t of targets) if (await act("suspend-tab", t.id)) count++;
            setResult(`${count} pestañas suspendidas`);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Suspendiendo…" : `Suspender ${targets.length} pestañas inactivas`}
      </button>
      <p className="fineprint">
        Se excluyen la pestaña actual, las privadas, fijadas, con audio, cargando y en vista
        dividida. Al volver se recarga la página; guarda antes los formularios.
      </p>
      {!desktop && (
        <p className="fineprint">La suspensión se aplica en la aplicación de escritorio.</p>
      )}
      {result && <p role="status">{result}</p>}
      <div className="button-pair">
        <button
          className={state.settings.mode === "balanced" ? "primary-button" : "secondary-button"}
          onClick={() => update({ mode: "balanced" })}
        >
          Navegación equilibrada
        </button>
        <button
          className={state.settings.mode === "minimal" ? "primary-button" : "secondary-button"}
          onClick={() => update({ mode: "minimal" })}
        >
          Navegación ligera
        </button>
      </div>
      <p className="fineprint">
        El modo ligero bloquea JavaScript, imágenes y medios; algunas páginas requieren el modo
        equilibrado.
      </p>
    </>
  );
}
