import { ECOSYSTEMS } from "../core/experience.mjs";
import React, { useState, useEffect, useRef, lazy, Suspense } from "react";
const DashboardWidgets = lazy(() =>
  import("./dashboard-widgets").then((m) => ({ default: m.DashboardWidgets })),
);
import {
  Network,
  Sparkles,
  PanelsTopLeft,
  NotebookPen,
  CalendarDays,
  Rss,
  Mail,
  Columns2,
  ArrowLeftRight,
  Workflow,
  Camera,
  Languages,
  Code2,
  Globe2,
  Clock3,
  Layers,
  KeyRound,
  Puzzle,
  Share2,
  ShieldCheck,
  UserRound,
  Download,
  SquareCheckBig,
  Plus,
  ArrowUpRight,
  Trash2,
} from "lucide-react";
import {
  cleanOrganizer,
  localWebURL,
  importCalendar,
  exportCalendar,
  CHAIN_ACTIONS,
} from "../core/organizer.mjs";
import { LocalUtilities } from "./local-utilities";
import { SiteIcon, faviconFor } from "./workbench";
import { encryptTransfer, decryptTransfer } from "../core/transfer.mjs";
import { mobile, saveMobileFile } from "./mobile-bridge.js";
import { MonthCalendar } from "./month-calendar.jsx";
const STANDARD_ICONS = {
  research: Network,
  molly: Sparkles,
  media: Download,
  tasks: SquareCheckBig,
  tools: PanelsTopLeft,
  notes: NotebookPen,
  calendar: CalendarDays,
  feeds: Rss,
  mail: Mail,
  panels: Columns2,
  transfer: ArrowLeftRight,
  chains: Workflow,
  capture: Camera,
  translate: Languages,
  code: Code2,
  globe: Globe2,
  clock: Clock3,
  tabs: Layers,
  vault: KeyRound,
  extensions: Puzzle,
  sharing: Share2,
  enterprise: ShieldCheck,
  accounts: UserRound,
};
export function SiamGlyph({ name, size = 20 }) {
  const Icon = STANDARD_ICONS[name] || PanelsTopLeft;
  return <Icon size={size} strokeWidth={1.6} aria-hidden="true" />;
}
export const CONTROL_SECTIONS = [
  ["tabs", "Pestañas y sesiones"],
  ["vault", "Contraseñas"],
  ["extensions", "Extensiones locales"],
  ["sharing", "Compartir con permiso"],
  ["enterprise", "Empresa y agentes"],
  ["accounts", "Cuentas y perfiles"],
];
export const PERSONAL_SECTIONS = [
  ["tools", "Herramientas"],
  ["notes", "Notas"],
  ["tasks", "Tareas"],
  ["calendar", "Calendario"],
  ["feeds", "Fuentes"],
  ["mail", "Correo"],
  ["panels", "Paneles web"],
  ["chains", "Rutinas"],
  ["transfer", "Transferencia cifrada"],
];
export function UtilityRail({ open, active }) {
  const [expanded, setExpanded] = useState(false);
  const sections = [
    ...CONTROL_SECTIONS.slice(0, 1),
    ["research", "Investigación"],
    ["molly", "Molly AI"],
    ...PERSONAL_SECTIONS,
    ["media", "Descargas y conversión"],
    ...CONTROL_SECTIONS.slice(1),
  ];
  return (
    <nav className="utility-rail" aria-label="Herramientas de Siam">
      {sections
        .filter(([id], index) => expanded || index < 3 || id === active)
        .map(([id, label]) => (
          <button
            key={id}
            aria-label={label}
            title={label}
            className={active === id ? "selected" : ""}
            onClick={() => open(id)}
          >
            <SiamGlyph name={id} />
          </button>
        ))}
      <button
        aria-label={expanded ? "Menos herramientas" : "Más herramientas"}
        title={expanded ? "Menos herramientas" : "Más herramientas"}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <span aria-hidden="true">{expanded ? "−" : "···"}</span>
      </button>
    </nav>
  );
}
export function downloadText(name, text, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const LANGUAGES = {
  es: "Español",
  en: "English",
  pt: "Português",
  fr: "Français",
  de: "Deutsch",
  it: "Italiano",
  ja: "日本語",
  ko: "한국어",
  zh: "中文",
  ru: "Русский",
  ar: "العربية",
  hi: "हिन्दी",
  gn: "Guaraní",
  nl: "Nederlands",
  uk: "Українська",
  pl: "Polski",
  tr: "Türkçe",
};
export function ToolsPanel({ tab, tabs, state, act, notify, desktop, onClose }) {
  const [find, setFind] = useState(""),
    [lang, setLang] = useState("es"),
    [consent, setConsent] = useState(false),
    [documentView, setDocumentView] = useState(null),
    [preview, setPreview] = useState(null),
    [rect, setRect] = useState(null),
    [group, setGroup] = useState(tab.group || ""),
    [busy, setBusy] = useState(false);
  const drag = useRef(null),
    image = useRef(null);
  const tool = async (type, extra = {}) => {
    setBusy(true);
    try {
      const result = await act("tool", { type, tabId: tab.id, ...extra });
      if (type === "translate" && result?.ok) onClose?.();
      return result;
    } finally {
      setBusy(false);
    }
  };
  const web = !!localWebURL(tab.url),
    disabled = !desktop || !web || busy;
  useEffect(() => {
    setDocumentView(null);
    setPreview(null);
    setRect(null);
    setGroup(tab.group || "");
  }, [tab.id, tab.url]);
  return (
    <div className="personal-tools">
      <div className="personal-heading">
        <SiamGlyph name="tools" />
        <h2>Herramientas</h2>
        <p>Herramientas reales para la página que estás visitando.</p>
      </div>
      <LocalUtilities notify={notify} />
      <form
        className="find-form"
        onSubmit={async (e) => {
          e.preventDefault();
          await tool("find", { text: find, next: false });
        }}
      >
        <label className="field-label">
          Buscar en la página
          <input
            aria-label="Buscar en la página"
            value={find}
            maxLength={250}
            onChange={(e) => setFind(e.target.value)}
          />
        </label>
        <button className="primary-button" disabled={disabled}>
          Buscar
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={disabled || !find}
          onClick={() => tool("find", { text: find, next: true })}
        >
          Siguiente
        </button>
        <button
          type="button"
          className="text-button"
          disabled={disabled}
          onClick={() => {
            setFind("");
            tool("find", { text: "" });
          }}
        >
          Limpiar
        </button>
      </form>
      {state.findResult?.tabId === tab.id && (
        <p role="status">
          {state.findResult.active} de {state.findResult.matches} coincidencias
        </p>
      )}
      <div className="tool-grid">
        {[
          ["inspect", "Inspector", "code"],
          ["close-inspector", "Cerrar inspector", "code"],
          ["source", "Código fuente", "code"],
          ["reader", "Modo lectura", "notes"],
          ["capture", "Capturar vista", "capture"],
          ["capture-full", "Página completa", "capture"],
          ["pdf", "Guardar PDF", "notes"],
          ["save-page", "Guardar HTML", "code"],
          ["print", "Imprimir", "notes"],
          ["pip", "Vídeo flotante", "panels"],
        ].map(([id, label, icon]) => (
          <button
            className="tool-tile"
            disabled={disabled}
            key={id}
            onClick={async () => {
              const result = await tool(id);
              if (result && id === "reader") setDocumentView(result);
            }}
          >
            <SiamGlyph name={icon} />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <details>
        <summary>Tamaño de la web</summary>
        <div className="tool-grid">
          {[
            [390, 844, "Móvil"],
            [768, 1024, "Tableta"],
            [1440, 900, "Escritorio"],
            [0, 0, "Restablecer"],
          ].map(([width, height, label]) => (
            <button
              disabled={disabled}
              key={label}
              onClick={() => tool("viewport", { width, height })}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="fineprint">
          Emulación de viewport; no sustituye probar en un dispositivo real.
        </p>
      </details>
      <button
        className="secondary-button full"
        disabled={disabled}
        onClick={async () => {
          const result = await tool("dom");
          if (result) setDocumentView({ ...result, code: true });
        }}
      >
        Ver DOM actual como texto
      </button>
      {documentView && (
        <div className="document-preview">
          <strong>{documentView.title}</strong>
          <p className="fineprint">
            {documentView.code
              ? "DOM actual; el código original se abre en Código fuente."
              : "Lectura local, sin enviar el contenido a un servicio."}
          </p>
          <pre>{documentView.text}</pre>
          <button className="text-button" onClick={() => setDocumentView(null)}>
            Cerrar lectura
          </button>
        </div>
      )}
      <label className="field-label">
        Zoom de la página: {Math.round((tab.zoom || 1) * 100)}%
        <input
          type="range"
          aria-label="Zoom de la página"
          min="50"
          max="200"
          step="10"
          value={Math.round((tab.zoom || 1) * 100)}
          disabled={disabled}
          onChange={(e) => tool("zoom", { factor: Number(e.target.value) / 100 })}
        />
      </label>
      <details>
        <summary>Capturar un área</summary>
        <p className="fineprint">
          Obtén una vista previa y arrastra sobre la imagen para elegir el área.
        </p>
        <button
          className="secondary-button"
          disabled={disabled}
          onClick={async () => {
            const result = await tool("preview-capture");
            if (result) {
              setPreview(result);
              setRect(null);
            }
          }}
        >
          Preparar selección
        </button>
        {preview && (
          <>
            <div
              className="capture-preview"
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                const b = image.current.getBoundingClientRect();
                drag.current = {
                  x: Math.max(0, Math.min(b.width, e.clientX - b.left)),
                  y: Math.max(0, Math.min(b.height, e.clientY - b.top)),
                };
              }}
              onPointerUp={(e) => {
                if (!drag.current) return;
                const b = image.current.getBoundingClientRect(),
                  end = {
                    x: Math.max(0, Math.min(b.width, e.clientX - b.left)),
                    y: Math.max(0, Math.min(b.height, e.clientY - b.top)),
                  },
                  start = drag.current;
                drag.current = null;
                setRect({
                  x: Math.floor((Math.min(start.x, end.x) * preview.size.width) / b.width),
                  y: Math.floor((Math.min(start.y, end.y) * preview.size.height) / b.height),
                  width: Math.floor((Math.abs(end.x - start.x) * preview.size.width) / b.width),
                  height: Math.floor((Math.abs(end.y - start.y) * preview.size.height) / b.height),
                });
              }}
            >
              <img
                ref={image}
                src={preview.image}
                alt="Vista previa para seleccionar un área"
                draggable="false"
              />
            </div>
            <p>
              {rect
                ? `${rect.width} × ${rect.height} px en ${rect.x}, ${rect.y}`
                : "Arrastra sobre la imagen."}
            </p>
            <button
              className="primary-button"
              disabled={!rect?.width || !rect?.height || busy}
              onClick={() => tool("capture-area", { rect, url: preview.url })}
            >
              Guardar área seleccionada
            </button>
          </>
        )}
      </details>
      <h4>Traductor</h4>
      <label className="field-label">
        Traducir al idioma
        <select
          aria-label="Traducir al idioma"
          value={lang}
          onChange={(e) => setLang(e.target.value)}
        >
          {Object.entries(LANGUAGES).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label className="personal-check">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        Acepto enviar la URL o selección a Google Translate
      </label>
      <p className="fineprint">
        Traducción web externa, no privada ni sin conexión. No se envía nada hasta pulsar traducir;
        algunos sitios protegidos no funcionan. Desactivada en pestañas privadas y Tor.
      </p>
      <button
        className="primary-button full"
        disabled={disabled || !consent || tab.private || state.tor?.enabled}
        onClick={() => tool("translate", { language: lang, consent })}
      >
        Traducir página completa
      </button>
      <button
        className="secondary-button full"
        disabled={disabled || !consent || tab.private || state.tor?.enabled}
        onClick={async () => {
          const selected = await act("page-selection");
          if (!selected)
            return notify("Selecciona texto en la página antes de abrir Herramientas.");
          await tool("translate", { language: lang, consent, text: selected });
        }}
      >
        Traducir selección
      </button>
      <h4>Pestañas y mosaico</h4>
      <button
        className="secondary-button full"
        onClick={() => act("tab-properties", { id: tab.id, pinned: !tab.pinned })}
      >
        {tab.pinned ? "Desfijar pestaña" : "Fijar pestaña"}
      </button>
      <label className="field-label">
        Pila de esta pestaña
        <input
          aria-label="Pila de esta pestaña"
          value={group}
          maxLength={40}
          onChange={(e) => setGroup(e.target.value)}
        />
      </label>
      <button
        className="secondary-button full"
        onClick={() => act("tab-properties", { id: tab.id, group })}
      >
        Guardar pila
      </button>
      <p className="fineprint">
        Activa Agrupar pestañas por sitio en Personalizar para ver primero las pilas con nombre. Las
        pilas se mantienen durante esta sesión.
      </p>
      <button
        className="secondary-button full"
        disabled={!desktop || !web || tabs.filter((t) => localWebURL(t.url)).length < 2}
        onClick={() =>
          act(
            "tile-tabs",
            [
              tab.id,
              ...tabs.filter((t) => t.id !== tab.id && localWebURL(t.url)).map((t) => t.id),
            ].slice(0, 4),
          )
        }
      >
        Mosaico de hasta cuatro pestañas
      </button>
      {state.splitIds && (
        <button className="text-button" onClick={() => act("unsplit")}>
          Cerrar mosaico
        </button>
      )}
      <p className="fineprint">
        F12 abre el inspector; Ctrl/⌘+U, código; Ctrl/⌘+P, imprimir; Ctrl/⌘+S, guardar; Ctrl/⌘+F,
        buscar. En las páginas, el botón derecho ofrece opciones de imagen, enlaces y edición.
        Guardar imágenes HTTP(S) usa el gestor de descargas y pide destino.
      </p>
    </div>
  );
}
const localDate = (value) => {
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export function OrganizerPanel({
  section,
  organizer,
  act,
  notify,
  navigate,
  tab,
  state,
  desktop,
  onClose,
}) {
  const [findNote, filterNotes] = useState("");
  const data = cleanOrganizer(organizer),
    [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    [url, setURL] = useState(""),
    [editing, setEditing] = useState(null),
    [start, setStart] = useState(() => localDate(Date.now())),
    [end, setEnd] = useState(() => localDate(Date.now() + 3600000)),
    [pass, setPass] = useState(""),
    [pending, setPending] = useState(null),
    [chainSteps, setChainSteps] = useState(["new-tab", "theme-dark"]),
    [busy, setBusy] = useState(false);
  const saveText = (kind, text) =>
    mobile
      ? saveMobileFile(kind, text)
      : desktop
        ? act("save-personal-file", { kind, text })
        : downloadText(
            kind === "calendar" ? "siam-calendario.ics" : "siam-transferencia.siam",
            text,
            kind === "calendar" ? "text/calendar" : "application/json",
          );
  const patch = (key, value) => act("organizer", { [key]: value });
  const reset = () => {
    setTitle("");
    setBody("");
    setURL("");
    setEditing(null);
  };
  const remove = (key, id) =>
    patch(
      key,
      data[key].filter((v) => v.id !== id),
    );
  const addLink = async (key) => {
    const safe = localWebURL(url);
    if (!safe) return notify("Usa una URL HTTP(S) sin credenciales.");
    if (data[key].length >= (key === "panels" ? 12 : 8))
      return notify("Se alcanzó el límite de accesos.");
    await patch(key, [...data[key], { id: crypto.randomUUID(), title, url: safe }]);
    reset();
  };
  const openPanel = async (item) => {
    const previous = state.activeId;
    if (!desktop) return navigate(item.url);
    await act("new-tab");
    const result = await act("navigate", item.url);
    if (result && tab.url !== "bruma://inicio") await act("split-tab", previous);
    if (result) onClose?.();
  };
  return (
    <div className="organizer">
      <div className="personal-heading">
        <SiamGlyph name={section} />
        <h2>{PERSONAL_SECTIONS.find((s) => s[0] === section)?.[1]}</h2>
      </div>
      {section === "tasks" && (
        <TasksPanel data={data} act={act} notify={notify} privateMode={tab.private} />
      )}
      {section === "notes" && (
        <>
          <p className="drawer-intro">
            Ideas, fragmentos y enlaces. Guardados en este espacio, sin servidor.
          </p>
          <label className="field-label">
            Título de nota
            <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field-label">
            Contenido de nota
            <textarea
              value={body}
              maxLength={12000}
              rows={7}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
          <button
            className="primary-button full"
            disabled={!body.trim() || busy}
            onClick={async () => {
              if (!editing && data.notes.length >= 100) return notify("Máximo 100 notas.");
              const note = {
                id: editing || crypto.randomUUID(),
                title,
                body,
                url: tab.private ? "" : localWebURL(tab.url),
                updatedAt: Date.now(),
              };
              if (await patch("notes", [note, ...data.notes.filter((n) => n.id !== editing)]))
                reset();
            }}
          >
            Guardar nota
          </button>
          {editing && (
            <button className="text-button" onClick={reset}>
              Cancelar edición
            </button>
          )}
          {data.notes.length > 0 && (
            <input
              type="search"
              aria-label="Buscar notas"
              placeholder="Buscar en títulos y notas"
              value={findNote}
              onChange={(e) => filterNotes(e.target.value)}
            />
          )}
          <div className="note-mosaic">
            {data.notes
              .filter((n) =>
                (n.title + " " + n.body).toLowerCase().includes(findNote.trim().toLowerCase()),
              )
              .map((n) => (
                <article className="personal-card" key={n.id}>
                  <strong>{n.title}</strong>
                  <p className="note-body">{n.body}</p>
                  {n.url && (
                    <button className="text-button" onClick={() => navigate(n.url)}>
                      Abrir origen
                    </button>
                  )}
                  <div className="card-actions">
                    <button
                      className="text-button"
                      onClick={() => {
                        setTitle(n.title);
                        setBody(n.body);
                        setEditing(n.id);
                      }}
                    >
                      Editar nota
                    </button>
                    <button className="text-button" onClick={() => remove("notes", n.id)}>
                      Eliminar nota {n.title}
                    </button>
                  </div>
                </article>
              ))}
          </div>
          {!data.notes.length && <p className="empty-personal">Tu próxima idea empieza aquí.</p>}
        </>
      )}
      {section === "calendar" && (
        <>
          <MonthCalendar
            events={data.events}
            onChoose={(date) => {
              setStart(`${date}T09:00`);
              setEnd(`${date}T10:00`);
            }}
          />
          <p className="drawer-intro">
            Agenda local en la zona horaria del equipo. Importa y exporta eventos simples ICS; sin
            CalDAV, invitaciones ni avisos automáticos.
          </p>
          <label className="field-label">
            Título del evento
            <input value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field-label">
            Inicio del evento
            <input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className="field-label">
            Fin del evento
            <input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
          <label className="field-label">
            Detalles del evento
            <textarea
              rows={3}
              value={body}
              maxLength={2000}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
          <button
            className="primary-button full"
            disabled={!title.trim()}
            onClick={async () => {
              if (data.events.length >= 250) return notify("Máximo 250 eventos.");
              if (!Number.isFinite(Date.parse(start)) || !Number.isFinite(Date.parse(end)))
                return notify("Completa las fechas del evento.");
              const event = {
                id: crypto.randomUUID(),
                title,
                start: new Date(start).toISOString(),
                end: new Date(end).toISOString(),
                notes: body,
                url: tab.private ? "" : localWebURL(tab.url),
              };
              if (!cleanOrganizer({ events: [event] }).events.length)
                return notify(
                  "Usa fechas válidas entre 2000 y 2100, con el fin después del inicio.",
                );
              if (Date.parse(event.end) < Date.parse(event.start))
                return notify("El fin debe ser posterior al inicio.");
              await patch("events", [...data.events, event]);
              reset();
            }}
          >
            Añadir evento
          </button>
          <div className="card-actions">
            <button
              className="secondary-button"
              onClick={() => saveText("calendar", exportCalendar(data.events))}
              disabled={tab.private || state.tor?.enabled || state.managed?.downloads === false}
            >
              Exportar ICS
            </button>
            <label className="field-label">
              Importar ICS
              <input
                aria-label="Importar ICS"
                type="file"
                accept=".ics,text/calendar"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  try {
                    if (f.size > 1000000) throw Error("Máximo 1 MB.");
                    const imported = importCalendar(await f.text());
                    if (data.events.length + imported.events.length > 250)
                      throw Error("Máximo 250 eventos.");
                    await patch("events", [...data.events, ...imported.events]);
                    notify(
                      imported.warnings.join(" ") ||
                        `${imported.events.length} eventos importados.`,
                    );
                  } catch (err) {
                    notify(err.message);
                  }
                }}
              />
            </label>
          </div>
          {[...data.events]
            .sort((a, b) => a.start.localeCompare(b.start))
            .map((ev) => (
              <article className="personal-card" key={ev.id}>
                <time>{new Date(ev.start).toLocaleString("es")}</time>
                <strong>{ev.title}</strong>
                <p>{ev.notes}</p>
                <button className="text-button" onClick={() => remove("events", ev.id)}>
                  Eliminar evento {ev.title}
                </button>
              </article>
            ))}
        </>
      )}
      {section === "feeds" && (
        <>
          <p className="drawer-intro">
            RSS y Atom, sin recomendaciones ni seguimiento añadido. Solo se consultan al actualizar;
            el servidor de la fuente recibe tu conexión.
          </p>
          <label className="field-label">
            URL de la fuente
            <input
              value={url}
              maxLength={8192}
              placeholder="https://example.org/feed.xml"
              onChange={(e) => setURL(e.target.value)}
            />
          </label>
          <button
            className="primary-button full"
            disabled={!desktop || busy || tab.private || state.tor?.enabled}
            onClick={async () => {
              if (!localWebURL(url) || data.feeds.length >= 16)
                return notify("Usa una URL HTTP(S). Máximo 16 fuentes.");
              const id = crypto.randomUUID();
              if (await patch("feeds", [...data.feeds, { id, url, title: "", items: [] }])) {
                setURL("");
                setBusy(true);
                await act("refresh-feed", id);
                setBusy(false);
              }
            }}
          >
            Añadir y leer fuente
          </button>
          {data.feeds.map((f) => (
            <section className="personal-card" key={f.id}>
              <strong>{f.title}</strong>
              <small>{f.url}</small>
              <div className="card-actions">
                <button
                  className="text-button"
                  disabled={busy || tab.private || state.tor?.enabled}
                  onClick={async () => {
                    setBusy(true);
                    await act("refresh-feed", f.id);
                    setBusy(false);
                  }}
                >
                  Actualizar fuente
                </button>
                <button className="text-button" onClick={() => remove("feeds", f.id)}>
                  Eliminar fuente {f.title}
                </button>
              </div>
              {f.items.map((item, i) => (
                <article className="feed-item" key={`${item.url}-${i}`}>
                  <button onClick={() => navigate(item.url)}>{item.title}</button>
                  <small>{item.date}</small>
                  <p>{item.summary}</p>
                </article>
              ))}
            </section>
          ))}
        </>
      )}
      {(section === "panels" || section === "mail") && (
        <>
          <p className="drawer-intro">
            {section === "mail"
              ? "Tus correos web a mano: Gmail, Outlook, Proton Mail o tu proveedor. Son sus webs normales, no un cliente IMAP/SMTP ni una bandeja unificada. Usa espacios separados para cuentas con sesiones independientes."
              : "Cualquier sitio a tu lado, con la sesión y protecciones de tu espacio. No se carga hasta abrirlo."}
          </p>
          {section === "mail" && (
            <div className="mail-providers">
              {[
                ["Gmail", "https://mail.google.com/"],
                ["Outlook", "https://outlook.live.com/mail/"],
                ["Proton Mail", "https://mail.proton.me/"],
              ].map(([name, link]) => (
                <button
                  key={name}
                  className="secondary-button"
                  onClick={() => {
                    setTitle(name);
                    setURL(link);
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          <label className="field-label">
            Nombre del acceso
            <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field-label">
            Dirección del acceso
            <input
              value={url}
              maxLength={8192}
              placeholder="https://"
              onChange={(e) => setURL(e.target.value)}
            />
          </label>
          <button
            className="primary-button full"
            onClick={() => addLink(section === "mail" ? "mailAccounts" : "panels")}
          >
            Guardar acceso
          </button>
          {data[section === "mail" ? "mailAccounts" : "panels"].map((item) => (
            <article className="personal-card link-card" key={item.id}>
              <SiamGlyph name={section === "mail" ? "mail" : "globe"} />
              <strong>{item.title}</strong>
              <small>{item.url}</small>
              <button className="secondary-button" onClick={() => openPanel(item)}>
                Abrir en panel
              </button>
              <button
                className="text-button"
                onClick={() => remove(section === "mail" ? "mailAccounts" : "panels", item.id)}
              >
                Eliminar acceso {item.title}
              </button>
            </article>
          ))}
        </>
      )}
      {section === "chains" && (
        <>
          <p className="drawer-intro">
            Combina hasta ocho acciones locales. Se ejecutan al pulsar, sin scripts ni comandos del
            sistema.
          </p>
          <label className="field-label">
            Nombre de rutina
            <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
          </label>
          {chainSteps.map((step, i) => (
            <label className="field-label" key={i}>
              Paso {i + 1}
              <select
                aria-label={`Acción del paso ${i + 1}`}
                value={step}
                onChange={(e) =>
                  setChainSteps(chainSteps.map((s, j) => (i === j ? e.target.value : s)))
                }
              >
                {CHAIN_ACTIONS.map((a) => (
                  <option key={a} value={a}>
                    {
                      {
                        "new-tab": "Nueva pestaña",
                        home: "Inicio",
                        reload: "Recargar",
                        "mute-tab": "Silenciar/activar audio",
                        "theme-dark": "Tema oscuro",
                        "theme-light": "Tema claro",
                        "compact-on": "Interfaz compacta",
                        "compact-off": "Interfaz amplia",
                      }[a]
                    }
                  </option>
                ))}
              </select>
            </label>
          ))}
          <button
            className="text-button"
            disabled={chainSteps.length >= 8}
            onClick={() => setChainSteps([...chainSteps, "home"])}
          >
            Añadir paso
          </button>
          <button
            className="primary-button full"
            disabled={!title.trim()}
            onClick={async () => {
              if (data.chains.length >= 12) return notify("Máximo 12 rutinas.");
              await patch("chains", [
                ...data.chains,
                { id: crypto.randomUUID(), title, steps: chainSteps },
              ]);
              reset();
            }}
          >
            Guardar rutina
          </button>
          {data.chains.map((c) => (
            <article className="personal-card" key={c.id}>
              <strong>{c.title}</strong>
              <small>{c.steps.length} pasos</small>
              <button
                className="secondary-button"
                disabled={!desktop || state.tor?.enabled}
                onClick={() => act("run-chain", c.id)}
              >
                Ejecutar rutina {c.title}
              </button>
              <button className="text-button" onClick={() => remove("chains", c.id)}>
                Eliminar rutina {c.title}
              </button>
            </article>
          ))}
        </>
      )}
      {section === "transfer" && (
        <>
          <p className="drawer-intro">
            Lleva marcadores, notas, agenda, hábitos, fuentes y accesos a otro Siam mediante un
            archivo cifrado. Transferencia manual, sin cuenta ni sincronización automática en la
            nube. No incluye cookies, contraseñas ni pestañas privadas.
          </p>
          <p className="fineprint">
            AES-256-GCM con PBKDF2-SHA256. Conserva la frase: Siam no puede recuperarla. Al importar
            se reemplazan esas colecciones; la apariencia y los permisos del destino se conservan.
          </p>
          <label className="field-label">
            Frase de cifrado
            <input
              type="password"
              autoComplete="new-password"
              value={pass}
              minLength={16}
              maxLength={256}
              onChange={(e) => setPass(e.target.value)}
            />
          </label>
          <button
            className="primary-button full"
            disabled={
              busy ||
              pass.length < 16 ||
              tab.private ||
              state.tor?.enabled ||
              state.managed?.downloads === false
            }
            onClick={async () => {
              setBusy(true);
              try {
                const payload = await act("export-personal-data");
                if (payload) {
                  const encrypted = await encryptTransfer(payload, pass);
                  await saveText("transfer", JSON.stringify(encrypted));
                  setPass("");
                }
              } catch (err) {
                notify(err.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Exportar copia cifrada
          </button>
          <label className="field-label">
            Abrir copia cifrada
            <input
              aria-label="Abrir copia cifrada"
              type="file"
              accept=".siam,.json"
              disabled={
                busy ||
                pass.length < 16 ||
                tab.private ||
                state.tor?.enabled ||
                state.managed?.downloads === false
              }
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                setBusy(true);
                try {
                  if (f.size > 8100000) throw Error("El archivo supera el límite.");
                  const value = await decryptTransfer(JSON.parse(await f.text()), pass);
                  if (value?.format !== "siam-personal" || value.version !== 1)
                    throw Error("Contenido no válido.");
                  setPending(value);
                  setPass("");
                } catch (err) {
                  notify(err.message);
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
          {pending && (
            <div className="info-card">
              <strong>Revisar antes de reemplazar</strong>
              <p>
                {Array.isArray(pending.bookmarks) ? pending.bookmarks.length : 0} marcadores ·{" "}
                {cleanOrganizer(pending.organizer).notes.length} notas ·{" "}
                {cleanOrganizer(pending.organizer).events.length} eventos
              </p>
              <button
                className="primary-button"
                onClick={async () => {
                  if (await act("import-personal-data", pending)) {
                    setPending(null);
                    notify("Colecciones restauradas.");
                  }
                }}
              >
                Reemplazar mis colecciones
              </button>
              <button className="text-button" onClick={() => setPending(null)}>
                Cancelar restauración
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
function TaskList({ tasks, update, disabled = false }) {
  return (
    <div className="dashboard-task-list">
      {tasks.map((task) => (
        <label key={task.id} className={task.done ? "task-done" : ""}>
          <input
            type="checkbox"
            aria-label={`Completar ${task.title}`}
            checked={task.done}
            disabled={disabled}
            onChange={() => update(task.id, !task.done)}
          />
          <span>{task.title}</span>
        </label>
      ))}
    </div>
  );
}
export function TasksPanel({ data, act, notify, privateMode = false }) {
  const [title, setTitle] = useState("");
  const save = (tasks) => act("organizer", { tasks });
  return (
    <section className="task-manager">
      <p className="drawer-intro">Tareas guardadas en este espacio</p>
      <form
        className="dashboard-task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!title.trim() || privateMode) return;
          if (data.tasks.length >= 200) return notify("Máximo 200 tareas");
          if (
            await save([
              ...data.tasks,
              { id: crypto.randomUUID(), title: title.trim(), done: false },
            ])
          )
            setTitle("");
        }}
      >
        <input
          aria-label="Nueva tarea"
          placeholder="Añadir una tarea"
          maxLength={200}
          value={title}
          disabled={privateMode}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button aria-label="Añadir tarea" type="submit" disabled={privateMode || !title.trim()}>
          <Plus size={18} />
        </button>
      </form>
      {privateMode ? (
        <p className="empty-personal">Abre una pestaña normal para gestionar tus tareas</p>
      ) : (
        data.tasks.map((task) => (
          <div className="task-manager-row" key={task.id}>
            <TaskList
              tasks={[task]}
              update={(id, done) => save(data.tasks.map((t) => (t.id === id ? { ...t, done } : t)))}
            />
            <button
              aria-label={`Eliminar tarea ${task.title}`}
              onClick={() => save(data.tasks.filter((t) => t.id !== task.id))}
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))
      )}
    </section>
  );
}
export function HomeDashboard({ state, open, clock, privateMode, act, navigate }) {
  const widgets = new Set(state.settings.homeWidgets || []);
  const data = cleanOrganizer(privateMode ? {} : state.organizer);
  const upcoming = [...data.events]
    .filter((e) => Date.parse(e.end) >= clock.getTime())
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 3);
  const notes = [...data.notes].sort((a, b) => b.updatedAt - a.updatedAt);
  const recent = privateMode
    ? []
    : [...state.tabs.filter((t) => !t.private && /^https?:/.test(t.url)), ...(state.history || [])]
        .filter((item, i, all) => all.findIndex((other) => other.url === item.url) === i)
        .slice(0, 2);
  const updateTask = (id, done) =>
    act("organizer", { tasks: data.tasks.map((t) => (t.id === id ? { ...t, done } : t)) });
  return (
    <section className="workspace-dashboard" aria-label="Tu escritorio">
      {["clock", "progress", "habits", "focus", "weather", "services"].some((k) =>
        widgets.has(k),
      ) && (
        <Suspense fallback={null}>
          <DashboardWidgets
            state={state}
            data={data}
            clock={clock}
            act={act}
            open={open}
            navigate={navigate}
            privateMode={privateMode}
          />
        </Suspense>
      )}
      {!privateMode && ECOSYSTEMS[state.settings.ecosystem]?.links.length > 0 && (
        <article className="workspace-card connected-widget">
          <header>
            <h3>
              <PanelsTopLeft size={19} />
              {ECOSYSTEMS[state.settings.ecosystem].name}
            </h3>
          </header>
          {ECOSYSTEMS[state.settings.ecosystem].links.map(([name, url]) => (
            <button className="connected-service" key={url} onClick={() => navigate(url)}>
              <span>{name}</span>
              <ArrowUpRight size={15} />
            </button>
          ))}
        </article>
      )}
      {widgets.has("agenda") && (
        <article className="workspace-card agenda-card">
          <header>
            <h3>
              <CalendarDays size={19} />
              Agenda
            </h3>
            <button onClick={() => open("calendar")}>
              Ver calendario <ArrowUpRight size={14} />
            </button>
          </header>
          <div className="agenda-content">
            <div className="agenda-date">
              <span>{clock.toLocaleDateString("es", { weekday: "short" }).replace(".", "")}</span>
              <strong>{clock.getDate()}</strong>
            </div>
            <div className="agenda-events">
              {upcoming.length ? (
                upcoming.map((e, i) => (
                  <button key={e.id} onClick={() => open("calendar")}>
                    <i className={`event-color-${i}`} />
                    <span>
                      <strong>{e.title}</strong>
                      <small>
                        {new Date(e.start).toLocaleTimeString("es", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        –{" "}
                        {new Date(e.end).toLocaleTimeString("es", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </small>
                    </span>
                  </button>
                ))
              ) : (
                <div className="dashboard-empty">
                  <p>{privateMode ? "Agenda oculta en esta sesión" : "Sin próximos eventos"}</p>
                  <button onClick={() => open("calendar")}>
                    Crear un evento <Plus size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </article>
      )}
      {widgets.has("tasks") && (
        <article className="workspace-card tasks-card">
          <header>
            <h3>
              <SquareCheckBig size={19} />
              Tareas
            </h3>
            <button onClick={() => open("tasks")}>
              Ver todas <ArrowUpRight size={14} />
            </button>
          </header>
          {data.tasks.length ? (
            <TaskList tasks={data.tasks.slice(0, 4)} update={updateTask} disabled={privateMode} />
          ) : (
            <div className="dashboard-empty">
              <p>{privateMode ? "Tareas ocultas en esta sesión" : "Todo al día"}</p>
              <button onClick={() => open("tasks")}>
                Añadir una tarea <Plus size={14} />
              </button>
            </div>
          )}
        </article>
      )}
      {(widgets.has("notes") || widgets.has("recents")) && (
        <div className="dashboard-sidecards">
          {widgets.has("notes") && (
            <article className="workspace-card notes-card">
              <header>
                <h3>
                  <NotebookPen size={19} />
                  Notas
                </h3>
                <button aria-label="Crear nota" onClick={() => open("notes")}>
                  <Plus size={19} />
                </button>
              </header>
              <button className="dashboard-note" onClick={() => open("notes")}>
                <strong>
                  {notes[0]?.title ||
                    (privateMode ? "Notas ocultas en esta sesión" : "Crear tu primera nota")}
                </strong>
                <span>{notes[0]?.body || "Guardar una idea o un enlace"}</span>
              </button>
            </article>
          )}
          {widgets.has("recents") && (
            <article className="workspace-card recents-card">
              <header>
                <h3>
                  <Clock3 size={19} />
                  Recientes
                </h3>
                <button onClick={() => open("history")}>
                  Ver todos <ArrowUpRight size={14} />
                </button>
              </header>
              {recent.length ? (
                recent.map((item) => (
                  <button
                    className="dashboard-recent"
                    key={item.url}
                    onClick={() => navigate(item.url)}
                  >
                    <SiteIcon value={faviconFor(state, item.url)} size={23} />
                    <span>
                      <strong>{item.title}</strong>
                      <small>{new URL(item.url).hostname}</small>
                    </span>
                    <ArrowUpRight size={14} />
                  </button>
                ))
              ) : (
                <p className="dashboard-empty-text">
                  {privateMode ? "Sesión privada" : "Aún no hay páginas recientes"}
                </p>
              )}
            </article>
          )}
        </div>
      )}
      {widgets.has("tools") && (
        <nav className="dashboard-tools" aria-label="Herramientas rápidas">
          <button onClick={() => open("media")}>
            <Download size={17} />
            <span>Descargar y convertir</span>
            <ArrowUpRight size={14} />
          </button>
          <button onClick={() => open("research")}>
            <Network size={17} />
            <span>Abrir investigación</span>
            <ArrowUpRight size={14} />
          </button>
          <button onClick={() => open("tools")}>
            <PanelsTopLeft size={17} />
            <span>Abrir herramientas</span>
            <ArrowUpRight size={14} />
          </button>
        </nav>
      )}
    </section>
  );
}
