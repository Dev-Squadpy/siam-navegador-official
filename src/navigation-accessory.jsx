import React from "react";
import { Home, Bookmark, Clock3, Plus, Sparkles, Settings2, MoreHorizontal } from "lucide-react";
export function NavigationAccessory({ presentation, open, act }) {
  if (!["dock", "notch"].includes(presentation)) return null;
  return (
    <nav
      className={`navigation-accessory accessory-${presentation}`}
      aria-label={presentation === "dock" ? "Dock de navegación" : "Menú notch"}
    >
      {[
        ["home", Home, "Inicio"],
        ["bookmarks", Bookmark, "Marcadores"],
        ["history", Clock3, "Historial"],
        ["new-tab", Plus, "Nueva pestaña"],
        ["molly", Sparkles, "Molly"],
        ["settings", Settings2, "Configuración"],
        ["menu", MoreHorizontal, "Menú"],
      ].map(([id, Icon, title]) => (
        <button
          key={id}
          aria-label={`${title} · ${presentation}`}
          title={title}
          onClick={() => (["home", "new-tab"].includes(id) ? act(id) : open(id))}
        >
          <Icon size={20} aria-hidden="true" />
          <span>{title}</span>
        </button>
      ))}
    </nav>
  );
}
