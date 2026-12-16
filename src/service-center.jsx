import React, { useState } from "react";
import {
  ArrowUpRight,
  Mail,
  ShieldCheck,
  CalendarDays,
  NotebookPen,
  Timer,
  Check,
  ArrowLeftRight,
  Calculator,
  ExternalLink,
  Search,
} from "lucide-react";
import integrations from "../core/integrations.json";
import { mobile, openMobileIntegration } from "./mobile-bridge.js";
const LOCAL = [
  ["notes", "Notas", NotebookPen],
  ["calendar", "Calendario", CalendarDays],
  ["habits", "Hábitos", Check],
  ["focus", "Concentración", Timer],
  ["dates", "Fechas", Calculator],
  ["mail", "Correo", Mail],
  ["transfer", "Copia cifrada", ArrowLeftRight],
];
export function ServiceCenter({ open, navigate, act, notify, desktop, privateMode }) {
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState("Todos");
  const rows = integrations.filter(
    (i) =>
      (category === "Todos" || i.category === category) &&
      `${i.title} ${i.detail}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  );
  async function launch(item) {
    try {
      if (item.kind === "web") await navigate(item.url);
      else if (mobile) await openMobileIntegration(item.id);
      else if (desktop) await act("integration-open", item.id);
      else window.open(item.url, "_blank", "noopener,noreferrer");
    } catch (e) {
      notify(e.message);
    }
  }
  return (
    <div className="service-center">
      <h2>Servicios</h2>
      <p className="drawer-intro">
        Tus herramientas locales y los servicios que eliges. Ninguna cuenta se conecta
        automáticamente.
      </p>
      <div className="service-local">
        {LOCAL.map(([id, title, Icon]) => (
          <button key={id} onClick={() => open(id)}>
            <Icon size={20} aria-hidden="true" />
            <span>{title}</span>
          </button>
        ))}
      </div>
      <label className="preferences-search">
        <Search size={17} aria-hidden="true" />
        <input
          type="search"
          name="services-search"
          aria-label="Buscar servicios"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar un servicio…"
          autoComplete="off"
        />
      </label>
      <label className="field-label">
        Categoría
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {["Todos", ...new Set(integrations.map((i) => i.category))].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      {rows.map((item) => (
        <article className="service-row" key={item.id}>
          <span className="service-glyph">
            {item.category === "VPN y red" ? (
              <ShieldCheck size={21} />
            ) : item.kind === "web" ? (
              <ArrowUpRight size={21} />
            ) : (
              <ExternalLink size={21} />
            )}
          </span>
          <div>
            <strong>{item.title}</strong>
            <p>{item.detail}</p>
            <small>
              {item.kind === "web"
                ? "Sitio oficial dentro de Siam"
                : mobile
                  ? "Aplicación instalada o web oficial"
                  : "Sitio oficial de la aplicación"}
            </small>
          </div>
          <button
            className="secondary-button"
            disabled={privateMode && item.kind === "app"}
            onClick={() => launch(item)}
            aria-label={`Abrir ${item.title}`}
          >
            Abrir
          </button>
        </article>
      ))}
      {!rows.length && <p role="status">No hay servicios con ese nombre.</p>}
      <p className="fineprint">
        Proton y URnetwork gestionan su propia conexión. No se marca un túnel como activo por abrir
        su app. Android permite una VPN del sistema a la vez; evita activar simultáneamente varios
        modos VPN. Los inicios de sesión web normales de Android comparten cookies de Siam.
      </p>
    </div>
  );
}
