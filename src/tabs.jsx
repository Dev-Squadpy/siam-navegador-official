import React, { useEffect, useState } from "react";
import {
  ChevronRight,
  ChevronDown,
  Plus,
  X,
  LockKeyhole,
  LoaderCircle,
  VolumeX,
  EyeOff,
  Home,
} from "lucide-react";
import { SiteIcon } from "./workbench";
import { tabRows } from "../core/tab-sessions.mjs";
function groupHue(name) {
  return [...name].reduce((h, char) => (h * 31 + char.charCodeAt(0)) % 360, 0);
}
export function TabsView({ tabs, activeId, settings, act, clock }) {
  const [collapsed, setCollapsed] = useState(new Set()),
    [filter, setFilter] = useState("");
  const toggle = (id) =>
    setCollapsed((old) => {
      const next = new Set(old);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  useEffect(() => {
    setCollapsed((old) => {
      const next = new Set(old),
        active = tabs.find((t) => t.id === activeId);
      let t = active,
        steps = 0;
      while (t?.parentId && steps++ < 8) {
        next.delete(t.parentId);
        t = tabs.find((p) => p.id === t.parentId);
      }
      if (active) {
        const group =
          active.group ||
          (settings.tabMode === "accordion" || settings.groupTabs
            ? (() => {
                try {
                  return new URL(active.url).hostname || "Inicio";
                } catch {
                  return "Pestañas";
                }
              })()
            : "");
        next.delete(`group:${active.private ? "p" : "n"}:${group}`);
      }
      return next;
    });
  }, [activeId, settings.tabMode]);
  const matching = tabs
      .map((t) => ({ ...t, active: t.id === activeId }))
      .filter(
        (t) =>
          !filter ||
          `${t.title} ${t.url} ${t.group || ""}`
            .toLocaleLowerCase()
            .includes(filter.toLocaleLowerCase()),
      ),
    rows = tabRows(matching, settings.tabMode, filter ? new Set() : collapsed, settings.groupTabs);
  const styledRows = rows.map((row) => {
    let group = row.type === "group" ? row.name : row.tab.group;
    if (!group && row.type === "tab" && (settings.tabMode === "accordion" || settings.groupTabs)) {
      try {
        group = new URL(row.tab.url).hostname || "Inicio";
      } catch {
        group = "Pestañas";
      }
    }
    return { ...row, groupHue: group ? groupHue(group) : null };
  });
  return (
    <>
      <div className="tab-search">
        <input
          aria-label="Buscar pestañas abiertas"
          placeholder="Buscar pestañas"
          value={filter}
          maxLength={200}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>
      <div
        className="tabs"
        onKeyDown={(e) => {
          if (
            settings.tabMode !== "tree" ||
            !["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)
          )
            return;
          e.preventDefault();
          const buttons = [
            ...e.currentTarget.querySelectorAll(":scope > .tab .tab-select, :scope > .tab-stack"),
          ];
          const i = buttons.indexOf(document.activeElement);
          buttons[
            e.key === "Home"
              ? 0
              : e.key === "End"
                ? buttons.length - 1
                : Math.max(0, Math.min(buttons.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))
          ]?.focus();
        }}
        role={settings.tabMode === "tree" ? "tree" : undefined}
        aria-label={settings.tabMode === "tree" ? "Árbol de pestañas" : undefined}
      >
        {styledRows.map((row) =>
          row.type === "group" ? (
            <button
              role={settings.tabMode === "tree" ? "treeitem" : undefined}
              aria-level={settings.tabMode === "tree" ? 1 : undefined}
              className={`tab-stack ${row.active ? "active-stack" : ""}`}
              style={{ "--group-hue": row.groupHue }}
              key={row.id}
              aria-expanded={!row.collapsed}
              onClick={() => toggle(row.id)}
            >
              {row.collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
              <span>
                {row.private ? "Privadas · " : ""}
                {row.name}
              </span>
              <small>{row.count}</small>
            </button>
          ) : (
            <div
              key={row.tab.id}
              role={settings.tabMode === "tree" ? "treeitem" : undefined}
              aria-level={settings.tabMode === "tree" ? row.depth + 1 : undefined}
              aria-expanded={
                settings.tabMode === "tree" && row.children ? !row.collapsed : undefined
              }
              aria-selected={settings.tabMode === "tree" ? row.tab.id === activeId : undefined}
              className={`tab ${row.groupHue !== null ? "grouped-tab" : ""} ${row.tab.id === activeId ? "current" : ""} ${row.tab.pinned ? "pinned" : ""} ${row.tab.suspended ? "suspended" : ""}`}
              style={{
                "--tab-depth": row.depth,
                "--group-hue": row.groupHue,
                ...(row.tab.customColor
                  ? {
                      borderInlineStart: `3px solid ${row.tab.customColor}`,
                      background: `color-mix(in srgb, ${row.tab.customColor} 15%, var(--bg))`,
                    }
                  : {}),
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                act("tab-menu", row.tab.id);
              }}
            >
              {row.children && settings.tabMode === "tree" && (
                <button
                  className="branch-toggle"
                  aria-label={`${row.collapsed ? "Expandir" : "Plegar"} rama ${row.tab.title}`}
                  onClick={() => toggle(row.tab.id)}
                >
                  {row.collapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                </button>
              )}
              <button
                className="tab-select"
                onClick={() => act("activate", row.tab.id)}
                title={row.tab.url}
              >
                {row.tab.private ? (
                  <EyeOff size={14} />
                ) : row.tab.loading ? (
                  <LoaderCircle size={14} className="spin" />
                ) : row.tab.url === "bruma://inicio" ? (
                  <Home size={15} className="tab-logo" />
                ) : (
                  <SiteIcon value={row.tab.customIcon || row.tab.favicon} size={15} />
                )}
                <span>{row.tab.title}</span>
                {row.tab.muted && <VolumeX size={12} />}{" "}
                {row.tab.pinned && <LockKeyhole size={10} />}
              </button>
              {row.tab.reloadSeconds > 0 && !row.tab.suspended && (
                <small className="reload-countdown" title="Recarga periódica">
                  {Math.max(0, Math.ceil((row.tab.reloadAt - clock.getTime()) / 1000))}s
                </small>
              )}
              {!row.tab.pinned && (
                <button
                  className="icon-button"
                  title={`Cerrar ${row.tab.title}`}
                  aria-label={`Cerrar ${row.tab.title}`}
                  onClick={() => act("close-tab", row.tab.id)}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          ),
        )}
        {!rows.length && <span className="tabs-empty">Sin coincidencias</span>}
      </div>
      <div className="tab-scroll-controls">
        <button
          aria-label="Desplazar pestañas atrás"
          onClick={(e) =>
            e.currentTarget
              .closest(".tab-strip")
              .querySelector(".tabs")
              .scrollBy({
                left: -300,
                top: -200,
                behavior: settings.animations ? "smooth" : "instant",
              })
          }
        >
          <ChevronRight size={12} style={{ transform: "rotate(180deg)" }} />
        </button>
        <button
          aria-label="Desplazar pestañas adelante"
          onClick={(e) =>
            e.currentTarget
              .closest(".tab-strip")
              .querySelector(".tabs")
              .scrollBy({
                left: 300,
                top: 200,
                behavior: settings.animations ? "smooth" : "instant",
              })
          }
        >
          <ChevronRight size={12} />
        </button>
      </div>
    </>
  );
}
export function TabsPanel({ state, act, settings, update, notify }) {
  const [name, setName] = useState(""),
    [filter, setFilter] = useState("");
  const tab = state.tabs.find((t) => t.id === state.activeId);
  return (
    <section>
      <h2>Pestañas y sesiones</h2>
      <label className="field-label">
        Organización
        <select
          aria-label="Organización de pestañas"
          value={settings.tabMode}
          onChange={(e) =>
            update({
              tabMode: e.target.value,
              ...(e.target.value === "tree" ? { tabLayout: "vertical" } : {}),
            })
          }
        >
          <option value="flat">Lista clásica</option>
          <option value="tree">Árbol en la barra lateral</option>
          <option value="accordion">Pilas en acordeón</option>
        </select>
      </label>
      <p className="fineprint">
        Los enlaces abiertos desde una pestaña forman ramas. Las pilas con nombre se pueden plegar
        con un clic; las pestañas fijadas quedan al principio.
      </p>
      <label className="field-label">
        Grupo de la pestaña actual
        <input
          key={`${tab?.id}:${tab?.group || ""}`}
          defaultValue={tab?.group || ""}
          maxLength={40}
          placeholder="Sin grupo"
          onBlur={(e) => act("tab-properties", { id: tab.id, group: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
      </label>
      <label className="field-label">
        Buscar en todas las pestañas
        <input value={filter} onChange={(e) => setFilter(e.target.value)} maxLength={200} />
      </label>
      {state.tabs
        .filter((t) => `${t.title} ${t.url}`.toLowerCase().includes(filter.toLowerCase()))
        .map((t) => (
          <div className="tab-manager-row" key={t.id}>
            <button onClick={() => act("activate", t.id)}>
              <SiteIcon value={t.favicon} />
              <span>{t.title}</span>
            </button>
            <button
              className="text-button"
              disabled={
                t.id === state.activeId || t.private || t.audible || t.loading || t.suspended
              }
              onClick={() => act("suspend-tab", t.id)}
            >
              Hibernar
            </button>
          </div>
        ))}
      <label className="field-label">
        Recarga periódica de la actual
        <select
          value={tab?.reloadSeconds || 0}
          disabled={tab?.private || state.tor?.enabled}
          onChange={(e) => act("periodic-reload", { id: tab.id, seconds: Number(e.target.value) })}
        >
          {[
            [0, "Desactivada"],
            [30, "30 segundos"],
            [60, "1 minuto"],
            [120, "2 minutos"],
            [300, "5 minutos"],
            [600, "10 minutos"],
            [1800, "30 minutos"],
          ].map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <p className="fineprint">
        Solo páginas normales. Se pausa durante cargas e hibernación y no se restaura
        automáticamente. Puede descartar formularios no guardados.
      </p>
      <h4>Sesiones guardadas</h4>
      <label className="field-label">
        Nombre de la sesión
        <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
      </label>
      <button
        className="primary-button full"
        disabled={tab?.private || state.tor?.enabled}
        onClick={async () => {
          if (await act("save-session", name || "Mi sesión")) setName("");
        }}
      >
        Guardar pestañas normales y mosaico
      </button>
      {(state.organizer?.sessions || []).map((s) => (
        <article className="personal-card" key={s.id}>
          <strong>{s.name}</strong>
          <small>{s.tabs.length} pestañas</small>
          <button className="secondary-button" onClick={() => act("restore-session", s.id)}>
            Abrir sesión {s.name}
          </button>
          <button className="text-button" onClick={() => act("delete-session", s.id)}>
            Eliminar sesión {s.name}
          </button>
        </article>
      ))}
      <h4>Cerradas recientemente</h4>
      <p className="fineprint">
        Solo en memoria y sin pestañas privadas. Ctrl/⌘+Mayús+T recupera la última; Ctrl/⌘+Tab
        cambia de pestaña y Alt+rueda lo hace sobre la barra.
      </p>
      {(state.recentlyClosed || []).map((t) => (
        <button className="closed-tab" key={t.id} onClick={() => act("reopen-tab", t.id)}>
          {t.title}
        </button>
      ))}
      <button
        className="secondary-button full"
        disabled={!state.recentlyClosed?.length || tab?.private}
        onClick={() => act("reopen-tab")}
      >
        Recuperar última pestaña cerrada
      </button>
    </section>
  );
}
