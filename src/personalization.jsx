import { localArt } from "./local-art.js";
import React, { useEffect, useRef, useState } from "react";
import {
  cleanPersonalization,
  cleanSoundFiles,
  SOUND_EVENTS,
  DEFAULT_PERSONALIZATION,
  MOD_KEYS,
  cleanThemeMod,
} from "../core/personalization.mjs";
import { AppearanceEditor } from "./appearance";
export const services = [
  ["whatsapp", "WhatsApp", "https://web.whatsapp.com", "WA"],
  ["telegram", "Telegram", "https://web.telegram.org", "TG"],
  ["discord", "Discord", "https://discord.com/app", "DI"],
  ["messenger", "Messenger", "https://www.messenger.com", "ME"],
  ["instagram", "Instagram", "https://www.instagram.com", "IG"],
  ["x", "X", "https://x.com", "X"],
  ["tiktok", "TikTok", "https://www.tiktok.com", "TK"],
  ["spotify", "Spotify", "https://open.spotify.com", "SP"],
  ["deezer", "Deezer", "https://www.deezer.com", "DE"],
  ["youtube", "YouTube Music", "https://music.youtube.com", "YM"],
  ["chatgpt", "ChatGPT", "https://chatgpt.com", "AI"],
  ["gemini", "Gemini", "https://gemini.google.com", "GE"],
];

export function Personalization({ settings, update, notify }) {
  const [engineName, setEngineName] = useState(""),
    [engineUrl, setEngineUrl] = useState(""),
    [engineKeyword, setEngineKeyword] = useState("");
  const [keys, setKeys] = useState(settings.shortcuts);
  const [pendingMod, setPendingMod] = useState(null);
  const patch = (key, value) =>
    update({
      [key]: value,
      ...(key === "wallpaper"
        ? {
            surfaceStyles: {
              ...settings.surfaceStyles,
              page: { ...settings.surfaceStyles?.page, mode: "theme" },
            },
          }
        : {}),
    });
  async function uploadImage(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const data = await localArt(file);
      const clean = cleanPersonalization({ wallpaperImage: data });
      if (!clean.wallpaperImage) throw Error("Imagen no válida.");
      await update(
        data.startsWith("data:image/gif")
          ? {
              wallpaper: "none",
              surfaceStyles: {
                ...settings.surfaceStyles,
                page: {
                  ...settings.surfaceStyles?.page,
                  mode: "image",
                  image: clean.wallpaperImage,
                },
              },
            }
          : {
              wallpaperImage: clean.wallpaperImage,
              wallpaper: "image",
              surfaceStyles: {
                ...settings.surfaceStyles,
                page: { ...settings.surfaceStyles?.page, mode: "theme" },
              },
            },
      );
    } catch (err) {
      notify(err.message || "No se pudo leer la imagen.");
    }
  }
  async function uploadAsset(e, key) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const font = key === "customFont";
      if (file.size > (font ? 1000000 : 250000)) throw Error("Archivo demasiado grande.");
      const data = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = reject;
        r.readAsDataURL(file);
      });
      const ext = file.name.split(".").pop().toLowerCase();
      const normalized =
        font && ["woff", "woff2", "ttf", "otf"].includes(ext)
          ? data.replace(/^data:[^;]*;/, `data:font/${ext};`)
          : data;
      if (!cleanPersonalization({ [key]: normalized })[key]) throw Error("Formato no compatible.");
      if (!font) {
        const bitmap = await createImageBitmap(file);
        const valid =
          bitmap.width <= (key === "customCursor" ? 128 : 512) &&
          bitmap.height <= (key === "customCursor" ? 128 : 512);
        bitmap.close();
        if (!valid) throw Error("Cursor: máximo 128 px. Icono: máximo 512 px.");
      }
      await update({ [key]: normalized, ...(font ? { fontName: file.name } : {}) });
    } catch (err) {
      notify(err.message || "No se pudo cargar el archivo.");
    }
  }
  async function loadMod(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      if (file.size > 3_000_000) throw Error("El mod supera 3 MB.");
      const value = JSON.parse(await file.text());
      const appearance = cleanThemeMod(value);
      setPendingMod(appearance);
    } catch (err) {
      notify(err.message || "No se pudo importar el mod.");
    }
  }
  function exportMod() {
    const url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              format: "siam-theme",
              version: 1,
              appearance: Object.fromEntries(
                MOD_KEYS.map((k) => [
                  k,
                  k === "musicTrack" && settings[k] === "local" ? "nebula" : settings[k],
                ]),
              ),
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "siam-theme.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const select = (key, label, options) => (
    <label className="field-label">
      {label}
      <select value={settings[key]} onChange={(e) => patch(key, e.target.value)}>
        {options.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
  const check = (key, label) => (
    <label className="personal-check">
      <input
        type="checkbox"
        checked={settings[key]}
        onChange={(e) => patch(key, e.target.checked)}
      />
      {label}
    </label>
  );
  return (
    <div className="personalization">
      <AppearanceEditor settings={settings} update={update} notify={notify} />
      <h4>Estudio Siam</h4>
      <p className="drawer-intro">
        Tu espacio, a tu ritmo. Fondos locales, color y movimiento sin descargas al iniciar.
      </p>
      {select("accent", "Color de acento", [
        ["theme", "Del tema"],
        ["violet", "Violeta"],
        ["ocean", "Océano"],
        ["rose", "Rosa"],
        ["amber", "Ámbar"],
      ])}
      {select("wallpaper", "Fondo de inicio", [
        ["none", "Sin fondo"],
        ["aurora", "Aurora animada"],
        ["mesh", "Malla luminosa"],
        ["orbit", "Órbita"],
        ["image", "Mi imagen"],
        ["shader", "Shader programable"],
      ])}
      <label className="field-label">
        Subir fondo (PNG, JPEG, WebP, GIF · 8 MB)
        <input type="file" accept="image/*" onChange={uploadImage} />
      </label>
      {settings.wallpaperImage && (
        <button
          className="text-button"
          onClick={() => update({ wallpaperImage: "", wallpaper: "none" })}
        >
          Eliminar mi imagen
        </button>
      )}
      {check("animations", "Animaciones de interfaz y fondo")}
      {check("splash", "Animación de bienvenida")}
      <p className="fineprint">Se respeta la preferencia de movimiento reducido del sistema.</p>
      {select("cursor", "Cursor de la interfaz", [
        ["default", "Sistema"],
        ["crosshair", "Precisión"],
        ["cell", "Celda"],
      ])}
      <details>
        <summary>Tipografía, cursor e identidad</summary>
        <p className="fineprint">
          Archivos locales. Fuente hasta 1 MB; cursor e icono hasta 250 KB. Se aplican a la
          interfaz.
        </p>
        {[
          ["customFont", "Tipografía WOFF/WOFF2/TTF/OTF", ".woff,.woff2,.ttf,.otf"],
          ["customCursor", "Cursor PNG (hasta 128 px)", "image/png"],
          ["customAppIcon", "Icono de interfaz (hasta 512 px)", "image/png,image/webp"],
        ].map(([key, label, accept]) => (
          <label className="field-label" key={key}>
            {label}
            <input type="file" accept={accept} onChange={(e) => uploadAsset(e, key)} />
            {settings[key] && <button onClick={() => patch(key, "")}>Restablecer</button>}
          </label>
        ))}
        {settings.fontName && settings.customFont && <small>{settings.fontName}</small>}
      </details>
      <h4 id="siam-tabs">Pestañas y accesos</h4>
      {select("tabLayout", "Posición de pestañas", [
        ["horizontal", "Horizontal"],
        ["vertical", "Vertical"],
      ])}
      {check("groupTabs", "Agrupar pestañas por sitio")}
      {select("dialSize", "Tamaño de accesos", [
        ["small", "Pequeño"],
        ["medium", "Mediano"],
        ["large", "Grande"],
      ])}
      <label className="field-label">
        Carpeta del inicio
        <input
          value={settings.dialFolder}
          placeholder="Todas las carpetas"
          maxLength={80}
          onChange={(e) => patch("dialFolder", e.target.value)}
        />
      </label>
      <p className="fineprint">
        Los accesos siguen el orden de tus marcadores. Organiza sus carpetas desde Marcadores. Los
        espacios independientes están en Menú → Gestionar espacios.
      </p>
      <h4>Barra lateral</h4>
      <p className="fineprint">
        Elige tus accesos. Se abren como sitios normales, con sus propios términos y sesiones; no
        reciben datos antes de abrirlos.
      </p>
      <div className="service-options">
        {services.map(([id, name]) => (
          <label key={id}>
            <input
              type="checkbox"
              checked={settings.sidebar.includes(id)}
              onChange={(e) =>
                patch(
                  "sidebar",
                  e.target.checked
                    ? [...settings.sidebar, id]
                    : settings.sidebar.filter((s) => s !== id),
                )
              }
            />
            {name}
          </label>
        ))}
      </div>
      {check("sidebarSplit", "Abrir accesos en vista dividida (escritorio)")}
      <h4>Sonido y controles</h4>
      {select("soundPack", "Sonidos de interfaz", [
        ["off", "Silencio"],
        ["soft", "Suave"],
        ["arcade", "Arcade"],
        ["glass", "Cristal"],
      ])}
      <label className="field-label">
        Volumen de efectos: {settings.soundVolume}%
        <input
          aria-label="Volumen de efectos"
          type="range"
          min="0"
          max="50"
          value={settings.soundVolume}
          onChange={(e) => patch("soundVolume", Number(e.target.value))}
        />
      </label>
      {select("soundMode", "Asignación de archivos", [
        ["group", "Un sonido para todos"],
        ["individual", "Un sonido por evento"],
      ])}
      <p className="fineprint">
        Audio local WAV, MP3 u Ogg · 250 KB por efecto · máximo 5 segundos. Activa un paquete para
        escuchar los efectos.
      </p>
      {Object.entries(SOUND_EVENTS).map(([id, label]) => (
        <label className="personal-check" key={id}>
          <input
            type="checkbox"
            checked={settings.soundEvents?.[id] !== false}
            onChange={(e) =>
              patch("soundEvents", { ...settings.soundEvents, [id]: e.target.checked })
            }
          />
          {label}
        </label>
      ))}
      {(settings.soundMode === "individual"
        ? Object.entries(SOUND_EVENTS)
        : [["group", "Todos los eventos"]]
      ).map(([id, label]) => (
        <div className="info-card" key={id}>
          <label className="field-label">
            {label}
            <input
              aria-label={`Audio ${label}`}
              type="file"
              accept="audio/wav,audio/mpeg,audio/ogg,.wav,.mp3,.ogg"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                try {
                  if (file.size > 250000) throw Error("El efecto supera 250 KB.");
                  const data = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                  });
                  const files = cleanSoundFiles({
                    [id]: {
                      data: data.replace(
                        /^data:[^;]+;/,
                        `data:audio/${file.name.toLowerCase().endsWith(".mp3") ? "mpeg" : file.name.toLowerCase().endsWith(".ogg") ? "ogg" : "wav"};`,
                      ),
                      name: file.name,
                    },
                  });
                  if (!files[id]) throw Error("Archivo de audio no válido.");
                  const ctx = new AudioContext();
                  try {
                    const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
                    if (buffer.duration > 5) throw Error("Máximo 5 segundos por efecto.");
                  } finally {
                    await ctx.close();
                  }
                  await update({
                    soundFiles: { ...settings.soundFiles, ...files },
                    soundPack: settings.soundPack === "off" ? "soft" : settings.soundPack,
                  });
                } catch (err) {
                  notify(err.message || "No se pudo cargar el audio.");
                }
              }}
            />
          </label>
          {settings.soundFiles?.[id] && (
            <>
              <span>{settings.soundFiles[id].name}</span>
              <audio controls preload="none" src={settings.soundFiles[id].data} />
              <button
                className="text-button"
                onClick={() => {
                  const files = { ...settings.soundFiles };
                  delete files[id];
                  patch("soundFiles", files);
                }}
              >
                Eliminar audio {label}
              </button>
            </>
          )}
        </div>
      ))}
      {check("gestures", "Gestos con botón derecho en la interfaz")}
      <p className="fineprint">
        En la interfaz: arrastra a izquierda/derecha para atrás/adelante, o hacia abajo para cerrar
        la pestaña. No se interceptan gestos dentro de sitios.
      </p>
      <div className="shortcut-editor">
        {Object.entries({
          address: "Dirección",
          newTab: "Nueva pestaña",
          closeTab: "Cerrar pestaña",
          assistant: "Asistente",
          reload: "Recargar",
        }).map(([id, label]) => (
          <label key={id}>
            {label}
            <span>
              Ctrl/⌘ +{" "}
              <input
                aria-label={`Atajo ${label}`}
                maxLength={1}
                value={keys[id]}
                onChange={(e) => setKeys({ ...keys, [id]: e.target.value.toLowerCase() })}
              />
            </span>
          </label>
        ))}
      </div>
      <button
        className="secondary-button full"
        onClick={() => {
          if (
            !Object.values(keys).every((k) => /^[a-z]$/.test(k)) ||
            new Set(Object.values(keys)).size !== 5
          )
            return notify("Elige cinco letras distintas de a a z.");
          update({ shortcuts: keys });
          notify("Atajos guardados.");
        }}
      >
        Guardar atajos
      </button>
      <h4>Buscadores propios</h4>
      <label className="field-label">
        Palabra clave (opcional)
        <input
          aria-label="Palabra clave del buscador"
          value={engineKeyword}
          maxLength={12}
          placeholder="wiki"
          onChange={(e) => setEngineKeyword(e.target.value.toLowerCase())}
        />
      </label>
      <p className="fineprint">
        Ejemplo: wiki gatos busca con ese motor desde la barra de direcciones.
      </p>
      <label className="field-label">
        Nombre del buscador
        <input value={engineName} maxLength={40} onChange={(e) => setEngineName(e.target.value)} />
      </label>
      <label className="field-label">
        URL HTTPS con {"{searchTerms}"}
        <input
          value={engineUrl}
          maxLength={2048}
          placeholder="https://example.org/search?q={searchTerms}"
          onChange={(e) => setEngineUrl(e.target.value)}
        />
      </label>
      <button
        className="secondary-button full"
        onClick={async () => {
          const id = `custom-${crypto.randomUUID().slice(0, 8)}`;
          const engines = [
            ...settings.customSearchEngines,
            {
              id,
              name: engineName,
              url: engineUrl,
              ...(engineKeyword ? { keyword: engineKeyword } : {}),
            },
          ];
          const clean = cleanPersonalization({ customSearchEngines: engines });
          if (clean.customSearchEngines.length !== engines.length)
            return notify(
              "Usa nombre y URL HTTPS sin credenciales con un {searchTerms}. Máximo ocho buscadores.",
            );
          await update({ customSearchEngines: clean.customSearchEngines, searchEngine: id });
          setEngineKeyword("");
          setEngineName("");
          setEngineUrl("");
        }}
      >
        Añadir buscador
      </button>
      {settings.customSearchEngines.map((engine) => (
        <div className="engine-row" key={engine.id}>
          <span>{engine.name}</span>
          <button
            className="text-button"
            onClick={() =>
              update({
                customSearchEngines: settings.customSearchEngines.filter((e) => e.id !== engine.id),
                ...(settings.searchEngine === engine.id ? { searchEngine: "duckduckgo" } : {}),
              })
            }
          >
            Eliminar {engine.name}
          </button>
        </div>
      ))}
      <h4>Mods de apariencia</h4>
      <p className="fineprint">
        Comparte temas Siam en JSON: colores, fondos, cursor, shaders GLSL limitados y pistas
        incluidas. No se ejecuta JavaScript ni se cambian permisos, red o privacidad.
      </p>
      <button className="secondary-button full" onClick={exportMod}>
        Exportar mod Siam
      </button>
      <label className="field-label">
        Importar mod Siam
        <input type="file" accept="application/json,.json" onChange={loadMod} />
      </label>
      {pendingMod && (
        <div className="info-card">
          <strong>Revisar mod</strong>
          <p>Opciones: {Object.keys(pendingMod).join(", ")}</p>
          <button
            className="primary-button"
            onClick={async () => {
              const result = await update(pendingMod);
              if (result) {
                setPendingMod(null);
                notify("Mod aplicado.");
              }
            }}
          >
            Aplicar mod
          </button>
          <button className="text-button" onClick={() => setPendingMod(null)}>
            Cancelar mod
          </button>
        </div>
      )}
      <button className="text-button" onClick={() => update({ ...DEFAULT_PERSONALIZATION })}>
        Restablecer personalización
      </button>
      <p className="fineprint">
        Las extensiones de Opera/Chrome y las intros o sonidos ejecutables de terceros no están
        disponibles en esta versión.
      </p>
    </div>
  );
}
export function useSiamEffects(settings, activeId, notification) {
  const audio = useRef(null),
    latest = useRef(settings),
    previous = useRef(activeId);
  latest.current = settings;
  useEffect(() => {
    const effect = settings?.clickEffect;
    if (!effect || effect === "off") return;
    const particles = new Set();
    function tap(e) {
      if (
        !e.isPrimary ||
        e.button !== 0 ||
        matchMedia("(prefers-reduced-motion: reduce)").matches ||
        document.hidden ||
        particles.size >= 24
      )
        return;
      const count = effect === "ring" ? 1 : effect === "pulse" ? 2 : 7;
      for (let i = 0; i < count; i++) {
        const dot = document.createElement("span"),
          angle = (i * Math.PI * 2) / count;
        const size = count <= 2 ? 20 : effect === "stars" ? 14 : 7;
        dot.dataset.siamParticle = effect;
        dot.setAttribute("aria-hidden", "true");
        Object.assign(dot.style, {
          position: "fixed",
          left: e.clientX - size / 2 + "px",
          top: e.clientY - size / 2 + "px",
          width: size + "px",
          height: size + "px",
          pointerEvents: "none",
          zIndex: 2147483647,
          borderRadius: "50%",
          color: "var(--accent,#976bff)",
          border: effect === "stars" ? "none" : "2px solid currentColor",
          background: effect === "pulse" ? "currentColor" : "transparent",
          fontSize: "14px",
          lineHeight: "14px",
        });
        if (effect === "stars") dot.textContent = "✦";
        document.body.append(dot);
        particles.add(dot);
        const end =
          count <= 2
            ? "scale(2.4)"
            : "translate(" + Math.cos(angle) * 32 + "px," + Math.sin(angle) * 32 + "px) scale(.45)";
        const a = dot.animate(
          [
            { transform: "scale(.4)", opacity: 0.85 },
            { transform: end, opacity: 0 },
          ],
          {
            duration: 460,
            delay: effect === "pulse" ? i * 95 : 0,
            fill: "both",
            easing: "ease-out",
          },
        );
        a.onfinish = a.oncancel = () => {
          dot.remove();
          particles.delete(dot);
        };
      }
    }
    document.addEventListener("pointerdown", tap, true);
    return () => {
      document.removeEventListener("pointerdown", tap, true);
      particles.forEach((p) => p.remove());
      particles.clear();
    };
  }, [settings?.clickEffect]);
  useEffect(() => {
    const playing = new Set();
    let lastPlayed = 0;
    const play = (kind) => {
      const s = latest.current;
      if (!s || s.soundPack === "off" || !s.soundVolume || s.soundEvents?.[kind] === false) return;
      if (performance.now() - lastPlayed < 65) return;
      lastPlayed = performance.now();
      const file = s.soundFiles?.[s.soundMode === "individual" ? kind : "group"];
      if (file) {
        if (playing.size >= 4) return;
        const player = new Audio(file.data);
        player.volume = s.soundVolume / 100;
        playing.add(player);
        const timer = setTimeout(() => {
          player.pause();
          playing.delete(player);
        }, 5000);
        player.onended = player.onerror = () => {
          clearTimeout(timer);
          playing.delete(player);
        };
        player.play().catch(() => {
          clearTimeout(timer);
          playing.delete(player);
        });
        return;
      }
      try {
        const ctx = (audio.current ||= new AudioContext());
        if (ctx.state === "suspended") ctx.resume().catch(() => {});
        const osc = ctx.createOscillator(),
          gain = ctx.createGain();
        const base = { soft: 240, arcade: 520, glass: 900 }[s.soundPack] || 240;
        osc.type = s.soundPack === "arcade" ? "triangle" : "sine";
        osc.frequency.value = base * (kind === "key" ? 1.3 : kind === "tab" ? 0.8 : 1);
        gain.gain.setValueAtTime(Math.max(0.001, s.soundVolume / 500), ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.08);
      } catch {}
    };
    let entered = false;
    const click = (e) => {
      if (e.isTrusted && !entered) {
        entered = true;
        play("window");
      } else if (e.isTrusted) play("click");
    };
    const key = (e) => {
      if (e.isTrusted && !e.repeat && e.key.length === 1) play("key");
    };
    document.addEventListener("click", click);
    document.addEventListener("keydown", key);
    audio.play = play;
    const stopSound = window.bruma?.onSound?.(play);
    const focused = () => play("window");
    window.addEventListener("focus", focused);
    return () => {
      document.removeEventListener("click", click);
      document.removeEventListener("keydown", key);
      stopSound?.();
      window.removeEventListener("focus", focused);
      for (const player of playing) player.pause();
      playing.clear();
      audio.current?.close().catch(() => {});
      audio.current = null;
    };
  }, []);
  useEffect(() => {
    if (previous.current && activeId !== previous.current) audio.play?.("tab");
    previous.current = activeId;
  }, [activeId]);
  useEffect(() => {
    if (notification) audio.play?.("notification");
  }, [notification]);
}
