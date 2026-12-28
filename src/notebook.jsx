import React, { useState, useRef } from "react";
import { Pin, PenLine, Trash2, Search } from "lucide-react";
import { localWebURL } from "../core/organizer.mjs";
import { Choice, Options, useLocalPanel, StorageWarning } from "./personal-ui";

export default function Notebook({ profile, tab, notes, patch, navigate, notify }) {
  const [prefs, set, issue] = useLocalPanel(profile, "notebook");
  const [draft, write, unsaved] = useLocalPanel(profile, "note-draft");
  const [query, filter] = useState(""),
    [busy, wait] = useState(false),
    [remove, ask] = useState("");
  const heading = useRef(null);
  const pinned = Array.isArray(prefs.pins) ? prefs.pins : [];
  const existing = notes.find((n) => n.id === draft.id);
  const title = typeof draft.title === "string" ? draft.title : "",
    body = typeof draft.body === "string" ? draft.body : "";
  const dirty = !!draft.changed;
  const list = notes
    .filter((n) => (n.title + " " + n.body).toLowerCase().includes(query.toLowerCase().trim()))
    .sort(
      (a, b) =>
        Number(pinned.includes(b.id)) - Number(pinned.includes(a.id)) ||
        (prefs.order === "title"
          ? a.title.localeCompare(b.title, "es")
          : prefs.order === "first"
            ? a.updatedAt - b.updatedAt
            : b.updatedAt - a.updatedAt),
    );
  function start(n) {
    if (dirty) return notify("Guarda o descarta el borrador antes de cambiar de nota.");
    write({ id: n.id, title: n.title, body: n.body, changed: false });
    heading.current?.focus();
  }
  async function save() {
    if (!existing && notes.length >= 100) return notify("Máximo 100 notas.");
    const note = {
      id: existing?.id || crypto.randomUUID(),
      title: title.trim() || body.trim().split("\n")[0].slice(0, 80),
      body,
      url: existing ? existing.url : localWebURL(tab.url),
      updatedAt: Date.now(),
    };
    wait(true);
    if (await patch("notes", [note, ...notes.filter((n) => n.id !== note.id)])) {
      write(null);
      filter("");
      notify("Nota guardada");
    } else notify("No se guardó la nota. Conservamos el borrador.");
    wait(false);
  }
  return (
    <div
      className="notebook"
      data-tone={prefs.tone || "lilac"}
      data-font={prefs.font}
      data-layout={prefs.layout}
    >
      <Options name="notas">
        <Choice
          label="Vista"
          value={prefs.layout || "cards"}
          choices={{ cards: "Tarjetas", list: "Lista" }}
          change={(layout) => set({ layout })}
        />
        <Choice
          label="Orden"
          value={prefs.order || "last"}
          choices={{ last: "Recientes", first: "Antiguas", title: "Alfabético" }}
          change={(order) => set({ order })}
        />
        <Choice
          label="Papel"
          value={prefs.tone || "lilac"}
          choices={{ lilac: "Lavanda", mint: "Menta", sand: "Arena", ink: "Tinta" }}
          change={(tone) => set({ tone })}
        />
        <Choice
          label="Letra"
          value={prefs.font || "default"}
          choices={{ default: "Sistema", book: "Libro", mono: "Código" }}
          change={(font) => set({ font })}
        />
      </Options>
      {(issue || unsaved) && <StorageWarning />}
      <div className="paper-edit">
        <div className="paper-meta">
          <span>{existing ? "Editar nota" : "Nueva nota"}</span>
          <span>{dirty && !unsaved ? "Borrador guardado" : body.length + " / 12000"}</span>
        </div>
        <input
          disabled={busy}
          ref={heading}
          placeholder="Sin título"
          aria-label="Título de nota"
          value={title}
          maxLength={120}
          onChange={(e) => write({ title: e.target.value, changed: true })}
        />
        <textarea
          disabled={busy}
          aria-label="Contenido de nota"
          value={body}
          maxLength={12000}
          rows={6}
          placeholder="Escribe aquí…"
          onChange={(e) => write({ body: e.target.value, changed: true })}
        />
        <div className="paper-actions">
          {(dirty || draft.id) && (
            <button disabled={busy} onClick={() => write(null)}>
              {dirty ? "Descartar borrador" : "Cancelar edición"}
            </button>
          )}
          <button
            className="paper-save"
            disabled={busy || !(body.trim() || title.trim())}
            onClick={save}
          >
            Guardar nota
          </button>
        </div>
      </div>
      {notes.length > 0 && (
        <label className="paper-search">
          <Search size={17} />
          <input
            type="search"
            aria-label="Buscar notas"
            placeholder="Buscar en títulos y notas"
            value={query}
            onChange={(e) => filter(e.target.value)}
          />
        </label>
      )}
      <div className="paper-list">
        {list.map((n) => (
          <article key={n.id}>
            <div className="paper-meta">
              <span>
                {n.updatedAt
                  ? new Date(n.updatedAt).toLocaleDateString("es", {
                      day: "numeric",
                      month: "short",
                    })
                  : "Nota"}
              </span>
              <button
                disabled={busy}
                aria-label={"Fijar " + n.title}
                aria-pressed={pinned.includes(n.id)}
                onClick={() =>
                  set({
                    pins: pinned.includes(n.id)
                      ? pinned.filter((k) => k !== n.id)
                      : [n.id, ...pinned].slice(0, 100),
                  })
                }
              >
                <Pin size={16} />
              </button>
            </div>
            <strong>{n.title}</strong>
            <p>{n.body}</p>
            <div className="paper-actions">
              {n.url && <button onClick={() => navigate(n.url)}>Abrir origen</button>}
              <button disabled={busy} onClick={() => start(n)}>
                <PenLine size={15} />
                Editar nota
              </button>
              {remove === n.id ? (
                <>
                  <button onClick={() => ask("")}>Cancelar</button>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      wait(true);
                      if (
                        await patch(
                          "notes",
                          notes.filter((x) => x.id !== n.id),
                        )
                      ) {
                        if (existing?.id === n.id) write(null);
                        ask("");
                      }
                      wait(false);
                    }}
                  >
                    Confirmar eliminación
                  </button>
                </>
              ) : (
                <button
                  disabled={busy || (dirty && existing?.id === n.id)}
                  aria-label={"Eliminar nota " + n.title}
                  onClick={() => ask(n.id)}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      {!list.length && (
        <p className="empty-personal">
          {notes.length ? "No hay coincidencias." : "Tus notas se guardan en este espacio."}
        </p>
      )}
    </div>
  );
}
