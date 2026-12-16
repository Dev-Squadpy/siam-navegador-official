import React, { useState, useRef } from "react";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";

export function HomeShortcut({ shortcut, navigate, edit, remove, children }) {
  const [open, setOpen] = useState(false);
  const more = useRef(null);
  return (
    <div
      className="shortcut-tile"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          setOpen(false);
          more.current?.focus();
        }
      }}
    >
      <button
        className="shortcut"
        aria-label={`${shortcut.title} ${shortcut.host}`}
        title={shortcut.url}
        onClick={() => navigate(shortcut.url)}
      >
        {children}
      </button>
      <button
        ref={more}
        className="shortcut-more icon-button"
        aria-label={`Opciones de ${shortcut.title}`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <MoreHorizontal size={16} />
      </button>
      {open && (
        <div className="shortcut-actions">
          <button
            onClick={() => {
              setOpen(false);
              edit(shortcut);
            }}
          >
            <Pencil size={15} />
            Editar acceso
          </button>
          <button
            onClick={() => {
              setOpen(false);
              remove(shortcut);
            }}
          >
            <Trash2 size={15} />
            Quitar del inicio
          </button>
        </div>
      )}
    </div>
  );
}
