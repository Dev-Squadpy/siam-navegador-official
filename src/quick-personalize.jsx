import { mobile, mobileIsland, overlayIsland } from "./mobile-bridge.js";
import { Gallery } from "./Gallery";
import { TypeLibrary } from "./type-library.jsx";
import { localArt } from "./local-art.js";
import React, { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  ChevronRight,
  CircleUserRound,
  Image,
  LayoutGrid,
  PanelsTopLeft,
  Sparkles,
  Type,
} from "lucide-react";
import { WidgetCatalog } from "./WidgetCatalog";
import { AI_SERVICES, ECOSYSTEMS } from "../core/experience.mjs";
import { cleanFont, cleanImage } from "../core/personalization.mjs";
import { services } from "./personalization";

const pages = [
  ["shortcuts", "Accesos rápidos", Bookmark],
  ["cards", "Widgets", LayoutGrid],
  ["look", "Tema, fondo y bordes", Image],
  ["bars", "Barras e islas", PanelsTopLeft],
  ["column", "Columna lateral", PanelsTopLeft],
  ["profile", "Perfil e IA", CircleUserRound],
  ["fonts", "Fuentes", Type],
];
function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(Error("No se pudo leer el archivo."));
    reader.readAsDataURL(file);
  });
}
export async function profilePhoto(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8000000)
    throw Error("Usa JPG, PNG o WebP de hasta 8 MB.");
  const image = await createImageBitmap(file);
  try {
    if (image.width * image.height > 32000000) throw Error("La imagen supera 32 megapíxeles.");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 192;
    const size = Math.min(image.width, image.height);
    canvas
      .getContext("2d")
      .drawImage(
        image,
        (image.width - size) / 2,
        (image.height - size) / 2,
        size,
        size,
        0,
        0,
        192,
        192,
      );
    const result = cleanImage(canvas.toDataURL("image/webp", 0.86));
    if (!result) throw Error("No se pudo preparar la foto.");
    return result;
  } finally {
    image.close();
  }
}
export function ProfilePhoto({ value, update, notify }) {
  return (
    <div className="profile-config">
      {value ? (
        <img src={value} alt="Foto del perfil" width="56" height="56" />
      ) : (
        <CircleUserRound size={45} aria-hidden="true" />
      )}
      <label className="field-label">
        Foto del perfil
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            try {
              await update({ profilePhoto: await profilePhoto(file) });
            } catch (error) {
              notify(error.message);
            }
          }}
        />
      </label>
      {value && (
        <button className="text-button" onClick={() => update({ profilePhoto: "" })}>
          Quitar foto
        </button>
      )}
    </div>
  );
}
const Row = ({ children, ...props }) => (
  <button className="customize-row" {...props}>
    {children}
    <ChevronRight size={16} aria-hidden="true" />
  </button>
);
export function QuickPersonalize({
  settings,
  update,
  open,
  notify,
  addShortcut,
  navigate,
  desktop,
  themes,
  initialPage = "root",
}) {
  const [page, setPage] = useState(initialPage === "island-cards" ? "cards" : initialPage);
  const [target, setTarget] = useState("page");
  const [busy, setBusy] = useState(false);
  const heading = useRef(null);
  function choose(id) {
    setPage(id);
    requestAnimationFrame(() => heading.current?.focus());
  }
  const surface = settings.surfaceStyles?.[target] || {};
  const patch = (values) =>
    update({ surfaceStyles: { ...settings.surfaceStyles, [target]: { ...surface, ...values } } });
  async function upload(e, destination = target) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const data = await localArt(file);
      await update({
        surfaceStyles: {
          ...settings.surfaceStyles,
          [destination]: {
            ...settings.surfaceStyles?.[destination],
            mode: "image",
            image: data,
            tint:
              settings.surfaceStyles?.[destination]?.tint ?? (destination === "chrome" ? 68 : 0),
          },
        },
      });
    } catch (error) {
      notify(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="quick-personalize customize-compact">
      <header>
        {page !== "root" && (
          <button
            className="icon-button"
            aria-label="Volver a personalizar inicio"
            onClick={() => choose("root")}
          >
            <ArrowLeft size={20} />
          </button>
        )}
        <h2 ref={heading} tabIndex={-1}>
          {pages.find((row) => row[0] === page)?.[1] || "Personalizar Siam"}
        </h2>
      </header>
      {page === "root" && (
        <>
          <div className="studio-links">
            <button onClick={() => choose("look")}>
              <Image size={22} />
              Fondos y temas
            </button>
            <button onClick={() => choose("fonts")}>
              <Type size={22} />
              Tienda de fuentes
            </button>
          </div>
          <div className="quick-options">
            {pages
              .filter(([id]) => !["look", "fonts"].includes(id))
              .map(([id, title, Icon]) => (
                <Row key={id} onClick={() => choose(id)}>
                  <Icon size={20} aria-hidden="true" />
                  <span>{title}</span>
                </Row>
              ))}
          </div>
          <button className="text-button full" onClick={() => open("settings")}>
            Todos los ajustes
          </button>
        </>
      )}
      {page === "shortcuts" && (
        <>
          <label className="field-label">
            Mostrar accesos
            <select
              value={settings.shortcutsMode}
              onChange={(e) => update({ shortcutsMode: e.target.value })}
            >
              <option value="auto">Solo cuando haya accesos</option>
              <option value="show">Siempre</option>
              <option value="hide">Ocultos</option>
            </select>
          </label>
          <Row onClick={addShortcut}>Añadir acceso</Row>
          <Row onClick={() => open("bookmarks")}>Administrar marcadores</Row>
          <p className="fineprint">Edita o quita un acceso con sus tres puntos.</p>
          {settings.hiddenHomeBookmarks.length > 0 && (
            <button className="text-button" onClick={() => update({ hiddenHomeBookmarks: [] })}>
              Mostrar los marcadores ocultos
            </button>
          )}
        </>
      )}
      {page === "cards" && (
        <WidgetCatalog
          islandFirst={initialPage === "island-cards"}
          settings={settings}
          update={update}
        />
      )}
      {page === "look" && (
        <>
          <label className="field-label">
            Logo de inicio e icono de interfaz
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                let file = e.target.files[0];
                e.target.value = "";
                if (file)
                  try {
                    await update({ customAppIcon: await localArt(file, true) });
                  } catch (err) {
                    notify(err.message);
                  }
              }}
            />
          </label>
          <label className="field-label">
            Animación al pulsar en Siam
            <select
              value={settings.clickEffect || "off"}
              onChange={(e) => update({ clickEffect: e.target.value })}
            >
              <option value="off">Sin efecto</option>
              <option value="ring">Onda</option>
              <option value="stars">Destellos</option>
              <option value="bubbles">Burbujas</option>
              <option value="pulse">Doble pulso</option>
            </select>
          </label>
          {window.bruma?.windowsLauncher && (
            <button
              onClick={async () => {
                try {
                  await window.bruma.invoke("windows-launcher");
                  notify("Acceso Siam Personal guardado en Inicio");
                } catch {
                  notify("No se pudo guardar el acceso en Inicio");
                }
              }}
            >
              Guardar icono en Inicio de Windows
            </button>
          )}
          {settings.customAppIcon && (
            <button onClick={() => update({ customAppIcon: "" })}>Restablecer logo</button>
          )}
          <div className="theme-options">
            {themes.map((t) => (
              <button
                key={t.id}
                aria-pressed={settings.theme === t.id}
                onClick={() => update({ theme: t.id })}
              >
                <span style={{ background: t.color }} />
                {t.name}
              </button>
            ))}
          </div>
          <label className="field-label">
            Superficie
            <select value={target} disabled={busy} onChange={(e) => setTarget(e.target.value)}>
              <option value="page">Inicio</option>
              <option value="search">Buscador</option>
              <option value="sidebar">Columna</option>
              <option value="chrome">Barra</option>
              <option value="island">Islas de actividad</option>
              <option value="frame">Bordes</option>
            </select>
          </label>
          <Gallery apply={patch} navigate={navigate} />
          <div className="button-pair">
            <label className="field-label">
              Color
              <input
                type="color"
                value={surface.color || "#8b5cf6"}
                disabled={busy}
                onChange={(e) => patch({ mode: "solid", color: e.target.value })}
              />
            </label>
            <button
              className="secondary-button"
              disabled={busy}
              onClick={() => {
                const surfaceStyles = { ...settings.surfaceStyles, [target]: { mode: "theme" } };
                update(
                  target === "page"
                    ? { surfaceStyles, wallpaper: "none", wallpaperImage: "" }
                    : { surfaceStyles },
                );
              }}
            >
              Restablecer
            </button>
          </div>
          <label className="field-label">
            Imagen
            <input
              aria-label={
                target === "page"
                  ? "Fondo rápido de inicio"
                  : "Fondo de " +
                    {
                      sidebar: "la columna",
                      search: "el buscador",
                      chrome: "la barra",
                      island: "las islas",
                      frame: "los bordes",
                    }[target]
              }
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={upload}
            />
          </label>
          {target === "frame" && (
            <label className="field-label">
              Grosor del borde <output>{settings.frameWidth} px</output>
              <input
                type="range"
                min="0"
                max="16"
                value={settings.frameWidth}
                onChange={(e) => update({ frameWidth: +e.target.value })}
              />
            </label>
          )}
          <label className="field-label">
            Lectura de tarjetas
            <select
              value={settings.homeReadability}
              onChange={(e) => update({ homeReadability: e.target.value })}
            >
              <option value="solid">Sólida</option>
              <option value="glass">Cristal suave</option>
            </select>
          </label>
          <Row onClick={() => open("settings:home")}>Más opciones de apariencia</Row>
        </>
      )}
      {page === "bars" && (
        <>
          <div className="orbit-setups">
            <button
              type="button"
              onClick={() =>
                update({
                  activityPlacement: "side",
                  notchSize: "mini",
                  notchContent: "live",
                  notchShape: "pill",
                  toolbarPresentation: "dock",
                  addressPosition: "bottom",
                  tabsBottom: true,
                })
              }
            >
              <span aria-hidden="true">
                <i />
              </span>
              <strong>Una mano</strong>
              <small>Barra inferior y botón lateral</small>
            </button>
            <button
              type="button"
              onClick={() =>
                update({
                  activityPlacement: "side",
                  notchSize: "normal",
                  notchContent: "live",
                  notchShape: "edge",
                  toolbarPresentation: "floating",
                  addressPosition: "top",
                  tabsBottom: false,
                })
              }
            >
              <span aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <strong>Indicadores</strong>
              <small>Actividad en el borde</small>
            </button>
          </div>
          <label className="quick-toggle">
            <span>Modo simple</span>
            <input
              type="checkbox"
              checked={settings.simpleLayout}
              onChange={(e) => update({ simpleLayout: e.target.checked })}
            />
          </label>
          <label className="field-label">
            Islas de actividad
            <select
              value={settings.activityPlacement}
              onChange={(e) => update({ activityPlacement: e.target.value })}
            >
              <option value="auto">Automático</option>
              <option value="top">Arriba</option>
              <option value="bottom">Abajo</option>
              <option value="side">Lateral derecha</option>
              <option value="both">Arriba y abajo</option>
              <option value="hidden">Ocultas</option>
            </select>
          </label>
          {mobile && (
            <button
              className="secondary-button"
              onClick={() => mobileIsland().catch((err) => notify(err.message))}
            >
              Isla flotante de Android · Reloj, batería y enfoque
            </button>
          )}
          {mobile && (
            <div className="si-overlay-controls">
              <strong>Isla sobre otras apps</strong>
              <small>
                Se mantiene al cerrar Siam. Permite mostrar sobre otras apps. Mantén pulsado el
                botón para cambiar de borde. Vuelve a activar la isla para aplicar los ajustes.
              </small>
              <button
                className="secondary-button"
                onClick={() => overlayIsland(true, settings).catch((e) => notify(e.message))}
              >
                Activar isla persistente
              </button>
              <button
                className="secondary-button"
                onClick={() => overlayIsland(false, settings).catch((e) => notify(e.message))}
              >
                Detener isla
              </button>
            </div>
          )}
          <NotchEditor desktop={desktop} settings={settings} update={update} />
          <label className="quick-toggle">
            <span>Animaciones de la interfaz</span>
            <input
              type="checkbox"
              checked={settings.animations}
              onChange={(e) => update({ animations: e.target.checked })}
            />
          </label>
          <label className="quick-toggle">
            <span>Detectar música de otras apps en Windows</span>
            <input
              type="checkbox"
              disabled={!desktop}
              checked={settings.systemActivities}
              onChange={(e) => update({ systemActivities: e.target.checked })}
            />
          </label>
          <div className="island-finishes" role="group" aria-label="Acabado de la isla">
            {Object.entries({ ink: "Tinta", aurora: "Aurora", paper: "Marfil" }).map(
              ([id, label]) => (
                <button
                  key={id}
                  data-finish={id}
                  aria-pressed={settings.islandFinish === id}
                  onClick={() => update({ islandFinish: id })}
                >
                  <span aria-hidden="true">
                    <Sparkles size={16} />
                    12:45
                  </span>
                  {label}
                </button>
              ),
            )}
          </div>
          <label className="field-label">
            Tipografía de la isla
            <select
              value={settings.islandTypeface}
              onChange={(e) => update({ islandTypeface: e.target.value })}
            >
              <option value="inherit">Del navegador</option>
              <option value="rounded">Redondeada</option>
              <option value="mono">Monoespaciada</option>
              <option value="serif">Serif</option>
            </select>
          </label>
          <label className="field-label">
            Trazo de iconos Lucide
            <select
              value={settings.iconWeight}
              onChange={(e) => update({ iconWeight: e.target.value })}
            >
              <option value="fine">Fino</option>
              <option value="regular">Normal</option>
              <option value="bold">Grueso</option>
            </select>
          </label>
          {["island", "chrome"].map((id) => (
            <div className="skin-choice" key={id}>
              <label className="field-label">
                {id === "island" ? "Fondo de las islas" : "Fondo de la barra"} · Imagen o GIF
                <input
                  type="file"
                  disabled={busy}
                  accept="image/*"
                  onChange={(e) => upload(e, id)}
                />
              </label>
              {settings.surfaceStyles?.[id]?.mode === "image" && (
                <button
                  disabled={busy}
                  className="text-button"
                  onClick={() =>
                    update({
                      surfaceStyles: { ...settings.surfaceStyles, [id]: { mode: "theme" } },
                    })
                  }
                >
                  Quitar fondo {id === "island" ? "de las islas" : "de la barra"}
                </button>
              )}
            </div>
          ))}
          <Row onClick={() => open("settings:navigation")}>Distribución de pestañas y buscador</Row>
        </>
      )}
      {page === "column" && (
        <>
          <label className="field-label">
            Vista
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
            Lado
            <select
              value={settings.sidebarPosition}
              onChange={(e) => update({ sidebarPosition: e.target.value, tabSide: e.target.value })}
            >
              <option value="left">Izquierda</option>
              <option value="right">Derecha</option>
            </select>
          </label>
          <label className="field-label">
            Ancho <output>{settings.sidebarWidth} px</output>
            <input
              type="range"
              min="180"
              max="420"
              value={settings.sidebarWidth}
              onChange={(e) => update({ sidebarWidth: +e.target.value })}
            />
          </label>
          <details>
            <summary>Aplicaciones en la columna</summary>
            <div className="widget-options">
              {services.map(([id, name]) => (
                <label className="quick-toggle" key={id}>
                  <span>{name}</span>
                  <input
                    type="checkbox"
                    checked={settings.sidebar.includes(id)}
                    disabled={settings.freeSoftwareOnly}
                    onChange={(e) =>
                      update({
                        sidebar: e.target.checked
                          ? [...settings.sidebar, id]
                          : settings.sidebar.filter((key) => key !== id),
                      })
                    }
                  />
                </label>
              ))}
            </div>
          </details>
          <Row
            onClick={() => {
              setTarget("sidebar");
              choose("look");
            }}
          >
            Fondo de la columna
          </Row>
        </>
      )}
      {page === "profile" && (
        <>
          <ProfilePhoto value={settings.profilePhoto} update={update} notify={notify} />
          <label className="field-label">
            <span>
              <Sparkles size={16} /> Botón de IA
            </span>
            <select
              value={settings.aiService}
              onChange={(e) => update({ aiService: e.target.value })}
            >
              {Object.entries(AI_SERVICES).map(([id, [name]]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="field-label">
            Ecosistema personal
            <select
              value={settings.ecosystem}
              onChange={(e) => update({ ecosystem: e.target.value })}
            >
              {Object.entries(ECOSYSTEMS).map(([id, p]) => (
                <option key={id} value={id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {page === "fonts" && (
        <>
          <TypeLibrary settings={settings} update={update} />
          <div className="font-stores">
            {[
              ["Google Fonts", "https://fonts.google.com/"],
              ["Adobe Fonts", "https://fonts.adobe.com/"],
              ["Font Library", "https://fontlibrary.org/"],
            ].map(([name, url]) => (
              <button className="secondary-button" key={name} onClick={() => navigate(url)}>
                {name}
                <ArrowUpRight size={16} />
              </button>
            ))}
          </div>
          <label className="field-label">
            Aplicar una fuente local
            <input
              type="file"
              accept=".woff,.woff2,.ttf,.otf"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                try {
                  if (file.size > 1000000) throw Error("La fuente debe ocupar hasta 1 MB.");
                  const extension = file.name.split(".").at(-1).toLowerCase();
                  const data = cleanFont(
                    (await readFile(file)).replace(/^data:[^;]*;/, "data:font/" + extension + ";"),
                  );
                  if (!data) throw Error("Usa WOFF, WOFF2, TTF u OTF.");
                  await update({ customFont: data, fontName: file.name });
                } catch (error) {
                  notify(error.message);
                }
              }}
            />
          </label>
          {settings.fontName && (
            <button
              className="text-button"
              onClick={() => update({ customFont: "", fontName: "" })}
            >
              Restablecer {settings.fontName}
            </button>
          )}
        </>
      )}
    </div>
  );
}

import { notchOptions } from "../core/experience.mjs";
function NotchEditor({ settings: s, update, desktop }) {
  const chosen = s.notchWidgets ?? Object.keys(notchOptions);
  return (
    <div className="notch-editor">
      <div className="n-sample" data-shape={s.notchShape} data-size={s.notchSize}>
        <div>
          {s.notchContent === "live" ? (
            <>
              <i />
              12:48 <b>▂▆▃▅</b>
            </>
          ) : s.notchContent === "picture" ? (
            "Imagen o GIF"
          ) : null}
        </div>
      </div>
      {Object.entries({
        dockTone: ["Color del Dock", { mint: "Menta", sunset: "Atardecer", mono: "Grafito" }],
        notchShape: [
          "Forma",
          { pill: "Isla flotante", edge: "Notch al borde", siamese: "Siamese Mode" },
        ],
        notchSize: ["Tamaño", { mini: "Botón", normal: "Normal", wide: "Amplio" }],
        notchContent: [
          "Al contraer",
          { live: "Actividad", picture: "Solo imagen", clean: "Solo barra" },
        ],
      }).map(([key, [label, items]]) => (
        <div key={key} role="group" aria-label={label}>
          <strong>{label}</strong>
          <div className="n-picks">
            {Object.entries(items).map(([v, n]) => (
              <button key={v} aria-pressed={s[key] === v} onClick={() => update({ [key]: v })}>
                {n}
              </button>
            ))}
          </div>
        </div>
      ))}
      <label className="quick-toggle">
        Abrir al pasar el cursor
        <input
          type="checkbox"
          checked={!!s.notchHover}
          onChange={(e) => update({ notchHover: e.target.checked })}
        />
      </label>
      {desktop && navigator.platform.startsWith("Win") && (
        <>
          <label className="quick-toggle">
            Sobre otras ventanas de Windows
            <input
              type="checkbox"
              checked={!!s.notchDesktop}
              onChange={(e) =>
                update({
                  notchDesktop: e.target.checked,
                  keepIsland: e.target.checked && s.keepIsland,
                })
              }
            />
          </label>
          {s.notchDesktop && (
            <>
              <label className="quick-toggle">
                Mantener la isla al cerrar la ventana
                <input
                  type="checkbox"
                  checked={!!s.keepIsland}
                  onChange={(e) => update({ keepIsland: e.target.checked })}
                />
              </label>
              <p className="fineprint">
                Siam y sus pestañas seguirán en segundo plano. Usa el icono de la bandeja para
                volver o salir por completo. Se omite si hay pestañas privadas o una sesión
                compartida.
              </p>
            </>
          )}
        </>
      )}
      <details>
        <summary>Actividades visibles · {chosen.length}</summary>
        {Object.entries(notchOptions).map(([k, n]) => (
          <label className="quick-toggle" key={k}>
            {n}
            <input
              type="checkbox"
              checked={chosen.includes(k)}
              onChange={(e) =>
                update({
                  notchWidgets: e.target.checked ? [...chosen, k] : chosen.filter((x) => x !== k),
                })
              }
            />
          </label>
        ))}
      </details>
    </div>
  );
}
