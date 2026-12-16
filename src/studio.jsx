import React, { useEffect, useRef, useState } from "react";
import { SHADERS, THEME_PACKS, shaderError } from "../core/studio.mjs";
export function Brand({ variant = "classic", className = "", customIcon = "" }) {
  if (customIcon) return <img className={`siam-logo ${className}`} src={customIcon} alt="Siam" />;
  return <span aria-hidden="true" className={`siam-logo logo-${variant} ${className}`} />;
}
export function ShaderSurface({ source, speed = 30, animate = true, onResult, preview = false }) {
  const ref = useRef(null),
    callback = useRef(onResult),
    serial = useRef(0);
  callback.current = onResult;
  const [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [shaderState, setShaderState] = useState("loading");
  const [reduced, setReduced] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const handler = () => setReduced(media.matches);
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, []);
  useEffect(() => {
    const result = (e) => {
      if (
        e.source !== ref.current?.contentWindow ||
        e.data?.type !== "siam-shader-result" ||
        e.data.id !== serial.current
      )
        return;
      setError(e.data.error);
      setShaderState(e.data.error ? "unavailable" : "ready");
      callback.current?.(e.data.error);
    };
    addEventListener("message", result);
    return () => removeEventListener("message", result);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const id = ++serial.current;
    setError("");
    setShaderState("loading");
    ref.current?.contentWindow?.postMessage(
      {
        type: "siam-shader",
        id,
        source: source || SHADERS.nebula,
        speed,
        animate: animate && !reduced,
      },
      "*",
    );
    const timer = setTimeout(() => {
      setError("No se pudo iniciar el fondo gráfico.");
      setShaderState("unavailable");
      callback.current?.("No se pudo iniciar el fondo gráfico.");
    }, 5000);
    const receive = (e) => {
      if (
        e.source === ref.current?.contentWindow &&
        e.data?.type === "siam-shader-result" &&
        e.data.id === id
      )
        clearTimeout(timer);
    };
    addEventListener("message", receive);
    return () => {
      clearTimeout(timer);
      removeEventListener("message", receive);
    };
  }, [ready, source, speed, animate, reduced]);
  return (
    <div className={preview ? "shader-preview" : "shader-surface"} data-shader-state={shaderState}>
      <iframe
        ref={ref}
        title={preview ? "Vista previa del shader" : "Fondo gráfico Siam"}
        sandbox="allow-scripts"
        src="./shader-frame.html"
        tabIndex={-1}
        onLoad={() => setReady(true)}
      />
      {error && (
        <span className="shader-error" role={preview ? "status" : undefined}>
          {error}
        </span>
      )}
    </div>
  );
}
function mediaDB(operation) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("siam-local-media", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("tracks");
    request.onerror = () => reject(Error("No se pudo abrir el almacenamiento de música."));
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("tracks", operation.type === "get" ? "readonly" : "readwrite");
      const store = tx.objectStore("tracks");
      const op =
        operation.type === "get"
          ? store.get("current")
          : operation.type === "delete"
            ? store.delete("current")
            : store.put(operation.file, "current");
      let result;
      op.onsuccess = () => (result = op.result);
      tx.oncomplete = () => {
        db.close();
        resolve(result);
      };
      tx.onerror = () => {
        db.close();
        reject(Error("No se pudo guardar la música."));
      };
    };
  });
}
export function useAmbientMusic(settings, audible, notify) {
  const audio = useRef(null),
    [playing, setPlaying] = useState(false),
    [ready, setReady] = useState(false),
    [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!settings) return;
    let cancelled = false,
      url;
    const player = audio.current;
    setReady(false);
    setPlaying(false);
    player?.pause();
    (async () => {
      try {
        if (settings.musicTrack === "local") {
          const file = await mediaDB({ type: "get" });
          if (!file) {
            if (!cancelled) notify("Selecciona un archivo para tu música local.");
            return;
          }
          url = URL.createObjectURL(file);
        } else url = new URL(`audio/${settings.musicTrack}.wav`, document.baseURI).href;
        if (cancelled) {
          if (url.startsWith("blob:")) URL.revokeObjectURL(url);
          return;
        }
        player.src = url;
        player.load();
        setReady(true);
      } catch (error) {
        if (!cancelled) notify(error.message);
      }
    })();
    return () => {
      cancelled = true;
      player?.pause();
      if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
    };
  }, [settings?.musicTrack, revision]);
  useEffect(() => {
    if (audio.current)
      audio.current.volume = ((settings?.musicVolume || 0) / 100) * (audible ? 0.15 : 1);
  }, [settings?.musicVolume, audible, ready]);
  async function toggle() {
    if (!ready) return;
    try {
      if (audio.current.paused) {
        await audio.current.play();
        setPlaying(true);
      } else {
        audio.current.pause();
        setPlaying(false);
      }
    } catch {
      notify("No se pudo reproducir este audio. Selecciona otro archivo.");
      setPlaying(false);
    }
  }
  async function upload(file, update) {
    if (!file) return;
    if (file.size > 20_000_000) throw Error("El archivo debe ocupar como máximo 20 MB.");
    const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const magic = String.fromCharCode(...bytes);
    const valid =
      (magic.startsWith("RIFF") && magic.slice(8, 12) === "WAVE") ||
      magic.startsWith("ID3") ||
      (bytes[0] === 255 && (bytes[1] & 224) === 224) ||
      magic.startsWith("OggS") ||
      magic.startsWith("fLaC");
    if (!valid) throw Error("Usa un archivo MP3, WAV, Ogg o FLAC válido.");
    await mediaDB({ type: "put", file });
    await update({ musicTrack: "local", musicName: file.name });
    setRevision((n) => n + 1);
  }
  async function remove(update) {
    audio.current?.pause();
    setPlaying(false);
    await mediaDB({ type: "delete" });
    await update({ musicTrack: "nebula", musicName: "" });
    setRevision((n) => n + 1);
  }
  return { audio, playing, ready, toggle, upload, remove, audible };
}
export function AdvancedStudio({ settings, update, notify, music }) {
  const [draft, setDraft] = useState(settings.shaderSource || SHADERS.nebula),
    [result, setResult] = useState(""),
    [compiled, setCompiled] = useState(false),
    [webglUnavailable, setWebglUnavailable] = useState(false);
  const localError = shaderError(draft);
  useEffect(() => {
    setCompiled(false);
    setResult("");
  }, [draft]);
  return (
    <div className="advanced-studio">
      <h4 id="siam-collection">Colección Siam</h4>
      <div className="theme-catalog">
        {THEME_PACKS.map((pack) => (
          <button
            key={pack.id}
            aria-pressed={settings.brandVariant === pack.id}
            className={`theme-card ${settings.brandVariant === pack.id ? "selected" : ""}`}
            onClick={() => {
              const { id, name, description, ...appearance } = pack;
              setDraft(pack.shaderSource);
              update({
                ...appearance,
                brandVariant: id,
                wallpaper: webglUnavailable ? "aurora" : "shader",
                animations: true,
              });
            }}
          >
            <Brand variant={pack.id} />
            <strong>{pack.name}</strong>
            <small>{pack.description}</small>
          </button>
        ))}
      </div>
      <label className="field-label">
        Variante del logo
        <select
          value={settings.brandVariant}
          onChange={(e) => update({ brandVariant: e.target.value })}
        >
          {THEME_PACKS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <h4 id="siam-shaders">Laboratorio de shaders</h4>
      <p className="fineprint">
        Programa tu fondo en GLSL con vec3 color(vec2 uv, float t). Se ejecuta en un marco aislado,
        a un máximo de 30 FPS y 960 × 540. Sin bucles, texturas ni JavaScript.
      </p>
      <label className="field-label">
        Plantilla de shader
        <select defaultValue="nebula" onChange={(e) => setDraft(SHADERS[e.target.value])}>
          {Object.keys(SHADERS).map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
      </label>
      <label className="field-label">
        Código GLSL
        <textarea
          className="shader-editor"
          spellCheck="false"
          maxLength={8192}
          rows={10}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
      </label>
      {!localError && (
        <ShaderSurface
          preview
          source={draft}
          animate={settings.animations && !settings.reduceEffects}
          speed={settings.shaderSpeed}
          onResult={(error) => {
            setResult(error);
            setCompiled(!error);
            if (!error) setWebglUnavailable(false);
            else if (error === "WebGL no está disponible. Puedes usar los fondos CSS.")
              setWebglUnavailable(true);
          }}
        />
      )}
      <p className="fineprint" role="status">
        {localError ||
          result ||
          (compiled ? "Shader compilado. Listo para aplicar." : "Compilando vista previa…")}
      </p>
      <label className="field-label">
        Velocidad del shader
        <input
          aria-label="Velocidad del shader"
          type="range"
          min="0"
          max="100"
          value={settings.shaderSpeed}
          onChange={(e) => update({ shaderSpeed: Number(e.target.value) })}
        />
      </label>
      <button
        className="primary-button"
        disabled={!!localError || !compiled}
        onClick={() => update({ shaderSource: draft, wallpaper: "shader" })}
      >
        Aplicar shader
      </button>
      <button className="text-button" onClick={() => update({ wallpaper: "none" })}>
        Desactivar shader
      </button>
      <h4 id="siam-music">Música de fondo</h4>
      <p className="fineprint">
        Pistas ambientales originales incluidas o tu propio archivo. Solo suena al pulsar
        Reproducir; no se inicia al abrir el navegador. En escritorio baja de volumen cuando una
        página reproduce audio.
      </p>
      <label className="field-label">
        Pista ambiental
        <select
          value={settings.musicTrack}
          onChange={(e) => update({ musicTrack: e.target.value })}
        >
          <option value="nebula">Nebulosa</option>
          <option value="rain">Bruma azul</option>
          <option value="dawn">Amanecer</option>
          <option value="local">
            Mi archivo{settings.musicName ? ` · ${settings.musicName}` : ""}
          </option>
        </select>
      </label>
      <label className="field-label">
        Volumen de música: {settings.musicVolume}%
        <input
          aria-label="Volumen de música"
          type="range"
          min="0"
          max="50"
          value={settings.musicVolume}
          onChange={(e) => update({ musicVolume: Number(e.target.value) })}
        />
      </label>
      <button className="secondary-button full" disabled={!music.ready} onClick={music.toggle}>
        {music.playing ? "Pausar música" : "Reproducir música"}
      </button>
      <label className="field-label">
        Subir música (MP3, WAV, Ogg, FLAC · 20 MB)
        <input
          type="file"
          accept="audio/mpeg,audio/wav,audio/ogg,audio/flac,.mp3,.wav,.ogg,.flac"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            try {
              await music.upload(file, update);
            } catch (error) {
              notify(error.message);
            }
          }}
        />
      </label>
      {settings.musicName && (
        <button
          className="text-button"
          onClick={() => music.remove(update).catch((error) => notify(error.message))}
        >
          Eliminar música local
        </button>
      )}
      <p className="fineprint">
        Los archivos locales quedan en este perfil, no se envían por red ni se incluyen al exportar
        un mod.
      </p>
    </div>
  );
}
