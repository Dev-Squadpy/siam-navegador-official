import React, { useState } from "react";
import {
  Home,
  UserRound,
  ChevronDown,
  Plus,
  BriefcaseBusiness,
  BookOpen,
  Layers,
  Music2,
  LockKeyhole,
  Bookmark,
  X,
  MoreHorizontal,
  PanelLeft,
  Check,
} from "lucide-react";
import { cleanOrganizer } from "../core/organizer.mjs";
import { SiteIcon, faviconFor } from "./workbench";
import { UtilityRail } from "./productivity";
import { SurfaceLayer } from "./appearance";

const pinned = [
  ["Gmail", "https://mail.google.com", "gmail"],
  ["Calendar", "https://calendar.google.com", "google-calendar"],
  ["Notion", "https://www.notion.so", "notion"],
  ["GitHub", "https://github.com", "github"],
  ["Slack", "https://slack.com", "slack"],
  ["Figma", "https://www.figma.com", "figma"],
  ["Drive", "https://drive.google.com", "google-drive"],
];
export function WorkspaceSidebar({
  state,
  active,
  privateMode,
  open,
  act,
  navigate,
  addBookmark,
  notify,
}) {
  const data = cleanOrganizer(privateMode ? {} : state.organizer);
  const [collapsed, setCollapsed] = useState(new Set());
  const [switching, setSwitching] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const bookmarks = privateMode ? [] : state.bookmarks;
  const collections = [...data.collections];
  for (const b of bookmarks)
    if (b.folder && !collections.some((c) => c.title === b.folder))
      collections.push({ id: `folder:${b.folder}`, title: b.folder });
  const favorites = [
    ...bookmarks.map((b) => [b.title, b.url, ""]),
    ...pinned.filter(([, url]) => !state.settings.hiddenDefaultLinks?.includes(url)),
  ]
    .filter((item, i, all) => all.findIndex((other) => other[1] === item[1]) === i)
    .slice(0, 7);
  return (
    <aside className="workspace-sidebar" aria-label="Espacio de trabajo">
      <SurfaceLayer target="sidebar" settings={state.settings} />
      <div className="workspace-topbar">
        <button aria-label="siam" className="workspace-wordmark" onClick={() => act("home")}>
          <img
            src={state.settings.customAppIcon || "./brand/siam.png"}
            alt=""
            width="40"
            height="40"
          />
        </button>
        <span>Tu espacio</span>
      </div>
      <div className="profile-switcher">
        {" "}
        <button
          className="workspace-switch"
          aria-label={`${state.identity?.name || "Personal"} · Cambiar espacio`}
          aria-expanded={switching}
          onClick={() => {
            setSwitching(!switching);
            if (!switching) act("refresh-identities");
          }}
        >
          <span className="workspace-avatar">
            {state.settings.profilePhoto ? (
              <img src={state.settings.profilePhoto} width="30" height="30" alt="" />
            ) : (
              <UserRound size={18} />
            )}
          </span>
          <span>{state.identity?.name || "Personal"}</span>
          <ChevronDown size={15} />
        </button>
        {switching && (
          <div className="profile-switch-menu">
            {(state.identities || []).map((i) => (
              <button
                key={i.id}
                onClick={() => {
                  setSwitching(false);
                  act("open-identity", i.id);
                }}
              >
                {i.id === state.identity?.id && <Check size={14} />}
                <span>{i.name}</span>
              </button>
            ))}
            <button
              onClick={() => {
                setSwitching(false);
                open("workspaces");
              }}
            >
              Gestionar espacios
            </button>
            <button
              onClick={() => {
                setSwitching(false);
                open("import");
              }}
            >
              Importar de otros navegadores
            </button>
          </div>
        )}
      </div>{" "}
      <nav className="sidebar-favorites" aria-label="Accesos rápidos">
        {favorites.map(([title, url, brand]) => (
          <button
            key={url}
            aria-label={`Ir a ${title}`}
            title={title}
            onClick={() => navigate(url)}
          >
            {faviconFor(state, url) ? (
              <SiteIcon value={faviconFor(state, url)} size={23} />
            ) : brand ? (
              <img src={`./icons/${brand}.svg`} width="23" height="23" alt="" />
            ) : (
              <SiteIcon size={23} />
            )}
          </button>
        ))}
        <button
          aria-label="Organizar accesos rápidos"
          title="Organizar accesos rápidos"
          onClick={() => open("bookmarks")}
        >
          <MoreHorizontal size={20} />
        </button>
      </nav>
      <nav className="workspace-library" aria-label="Colecciones">
        <button
          className={`workspace-home ${state.tabs.find((t) => t.id === state.activeId)?.url === "bruma://inicio" ? "selected" : ""}`}
          onClick={() => act("home")}
        >
          <Home size={18} />
          <span>Inicio</span>
        </button>
        {collections.map((collection, i) => {
          const Icon = [BriefcaseBusiness, BookOpen, Layers][i % 3];
          const items = bookmarks.filter((b) => b.folder === collection.title);
          return (
            <section className="workspace-collection" key={collection.id}>
              <button
                className="collection-heading"
                aria-expanded={!collapsed.has(collection.id)}
                onClick={() =>
                  setCollapsed((old) => {
                    const next = new Set(old);
                    next.has(collection.id) ? next.delete(collection.id) : next.add(collection.id);
                    return next;
                  })
                }
              >
                <Icon size={18} />
                <span>{collection.title}</span>
                <ChevronDown size={14} className={collapsed.has(collection.id) ? "folded" : ""} />
              </button>
              {!collapsed.has(collection.id) && (
                <div className="collection-links">
                  {items.slice(0, 6).map((b) => (
                    <button key={b.id} title={b.url} onClick={() => navigate(b.url)}>
                      <SiteIcon value={faviconFor(state, b.url)} size={14} />
                      <span>{b.title}</span>
                    </button>
                  ))}
                  <button
                    className="collection-add"
                    disabled={privateMode}
                    aria-label={`Añadir enlace a ${collection.title}`}
                    onClick={() => addBookmark(collection.title)}
                  >
                    <Plus size={13} />
                    <span>Añadir enlace</span>
                  </button>
                </div>
              )}
            </section>
          );
        })}
        <button
          className="workspace-destination"
          onClick={() => navigate("https://open.spotify.com")}
        >
          <Music2 size={18} />
          <span>Música</span>
        </button>
        <button className="workspace-destination" onClick={() => act("new-tab", { private: true })}>
          <LockKeyhole size={18} />
          <span>Privado</span>
        </button>
      </nav>
      <button
        className="column-expand"
        aria-label="Expandir columna"
        onClick={() => act("settings", { sidebarMode: "full" })}
      >
        <PanelLeft size={17} />
      </button>
      <div
        className="column-resizer"
        role="separator"
        aria-label="Ancho de columna"
        aria-orientation="vertical"
        aria-valuenow={state.settings.sidebarWidth}
        aria-valuemin={180}
        aria-valuemax={420}
        tabIndex={0}
        onKeyDown={(e) => {
          if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
            e.preventDefault();
            act("settings", {
              sidebarWidth:
                e.key === "Home"
                  ? 180
                  : e.key === "End"
                    ? 420
                    : Math.max(
                        180,
                        Math.min(
                          420,
                          state.settings.sidebarWidth + (e.key === "ArrowRight" ? 10 : -10),
                        ),
                      ),
            });
          }
        }}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          const start = e.clientX,
            width = state.settings.sidebarWidth;
          let next = width;
          const root = e.currentTarget.closest(".app");
          const move = (ev) => {
            next = Math.max(180, Math.min(420, width + ev.clientX - start));
            root.style.setProperty("--workspace-width", `${next}px`);
          };
          const end = () => {
            removeEventListener("pointermove", move);
            removeEventListener("pointerup", end);
            removeEventListener("pointercancel", end);
            act("settings", { sidebarWidth: next });
          };
          addEventListener("pointermove", move);
          addEventListener("pointerup", end, { once: true });
          addEventListener("pointercancel", end, { once: true });
        }}
      />
      <div className="workspace-footer">
        {creating ? (
          <form
            className="collection-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const title = name.trim();
              if (!title) return;
              if (
                collections.some((c) => c.title.toLocaleLowerCase() === title.toLocaleLowerCase())
              )
                return notify("Ya existe una colección con ese nombre");
              if (collections.length >= 30) return notify("Máximo 30 colecciones");
              if (
                await act("organizer", {
                  collections: [...collections, { id: crypto.randomUUID(), title }],
                })
              ) {
                setName("");
                setCreating(false);
              }
            }}
          >
            <input
              autoFocus
              aria-label="Nombre de la colección"
              placeholder="Nombre de la colección"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button type="submit" aria-label="Guardar colección">
              <Plus size={16} />
            </button>
            <button
              type="button"
              aria-label="Cancelar colección"
              onClick={() => setCreating(false)}
            >
              <X size={16} />
            </button>
          </form>
        ) : (
          <button
            className="new-collection"
            disabled={privateMode}
            onClick={() => setCreating(true)}
          >
            <Plus size={18} />
            Nueva colección
          </button>
        )}
        <UtilityRail active={active} open={open} />
      </div>
    </aside>
  );
}
