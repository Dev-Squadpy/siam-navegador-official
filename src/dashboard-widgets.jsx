import { tileStyle } from "../core/shelf.mjs";
import { studioFetch, mobile } from "./mobile-bridge.js";
import { Choice, Options, useLocalPanel, StorageWarning } from "./personal-ui";
import React, { useState } from "react";
import {
  Sun,
  Cloud,
  CloudSnow,
  CloudFog,
  CloudLightning,
  CloudRain,
  RefreshCw,
  Clock3,
  Flame,
  Timer,
  Check,
  ExternalLink,
  CalendarDays,
  NotebookPen,
} from "lucide-react";
import {
  dayProgress,
  taskProgress,
  cleanPlaces,
  cleanWeather,
  weatherURL,
  weatherLabel,
} from "../core/widget-data.mjs";
import { localDay, habitStats, addDays, toggleHabitDay } from "../core/life-tools.mjs";

async function requestJSON(url) {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await studioFetch(url, {
      signal: controller.signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
    });
    if (!response.ok) throw Error("El servicio no respondió. Inténtalo más tarde.");
    const reader = response.body.getReader();
    let size = 0,
      parts = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 150000) {
        await reader.cancel();
        throw Error("Respuesta demasiado grande");
      }
      parts.push(value);
    }
    const bytes = new Uint8Array(size);
    let at = 0;
    for (const p of parts) {
      bytes.set(p, at);
      at += p.length;
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  } finally {
    clearTimeout(timer);
  }
}
function WeatherMark({ code, size }) {
  const Icon =
    code === 0
      ? Sun
      : code <= 3
        ? Cloud
        : code <= 48
          ? CloudFog
          : code >= 95
            ? CloudLightning
            : (code >= 71 && code <= 77) || (code >= 85 && code <= 86)
              ? CloudSnow
              : CloudRain;
  return <Icon size={size} aria-hidden="true" />;
}
function Sky({ weather: w, temp, place }) {
  const values = w.hours.map((h) => h.temperature),
    lo = Math.min(...values),
    hi = Math.max(...values);
  const pts = values.map((v, i) => [
    50 + i * 100,
    50 - (64 * (v - (lo + hi) / 2)) / Math.max(2, hi - lo),
  ]);
  const line = pts
    .map(([x, y], i) =>
      i
        ? "C" + (x - 50) + " " + pts[i - 1][1] + " " + (x - 50) + " " + y + " " + x + " " + y
        : "M" + x + " " + y,
    )
    .join(" ");
  return (
    <div className="sky">
      <div>
        <span>
          {place.name} · {place.country}
        </span>
        <h2>{weatherLabel(w.code)}</h2>
        <p>
          {w.apparent !== null && "Sensación de " + temp(w.apparent) + "°  "}
          {w.humidity !== null && " · Humedad " + Math.round(w.humidity) + "%"}
        </p>
      </div>
      {pts.length > 1 && (
        <div className="sky-chart">
          <div>
            {w.hours.map((h) => (
              <div key={h.time}>
                <small>{h.time}</small>
                <b>{temp(h.temperature)}°</b>
                <WeatherMark code={h.code} size={19} />
              </div>
            ))}
          </div>
          <svg
            aria-hidden="true"
            viewBox={"0 0 " + pts.length * 100 + " 110"}
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="skyFade" x2="0" y2="1">
                <stop stopColor="white" stopOpacity=".36" />
                <stop offset="1" stopColor="white" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={line + " V110 H50 Z"} fill="url(#skyFade)" />
            <path d={line} fill="none" stroke="white" strokeWidth="2" />
            {pts.map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r="4" fill="white" />
            ))}
          </svg>
          <div>
            {w.hours.map((h) => (
              <small key={h.time}>{h.rain !== null ? h.rain + "%" : "–"}</small>
            ))}
          </div>
          <small>Probabilidad de lluvia · Hora local de la ciudad</small>
        </div>
      )}
    </div>
  );
}
function cityKey(p) {
  return p.latitude + "," + p.longitude;
}
function forecast(entry) {
  try {
    const place = cleanPlaces({ results: [entry.place] })[0];
    if (!place || !Number.isFinite(entry.updated)) return null;
    return { place, weather: cleanWeather(entry.raw), updated: entry.updated };
  } catch {
    return null;
  }
}
export function WeatherWidget({ decoration, profile, privateMode, networkBlocked, full = false }) {
  const disabled = privateMode || networkBlocked;
  const [prefs, set, failed] = useLocalPanel(profile, "weather", disabled);
  const cache = (Array.isArray(prefs.cities) ? prefs.cities : [])
    .slice(0, 4)
    .filter((entry) => forecast(entry));
  const [looking, search] = useState(false);
  const result = looking
    ? null
    : forecast(cache.find((x) => cityKey(x.place) === prefs.active) || cache[0]);
  const fahrenheit = prefs.units === "F";
  async function load(place) {
    const raw = await requestJSON(weatherURL(place));
    cleanWeather(raw);
    const active = cityKey(place);
    set({
      active,
      cities: [
        { place, raw, updated: Date.now() },
        ...cache.filter((x) => cityKey(x.place) !== active),
      ].slice(0, 4),
    });
    search(false);
    setPlaces([]);
    setCity("");
  }
  const temp = (v) => Math.round(fahrenheit ? v * 1.8 + 32 : v);
  const [city, setCity] = useState(""),
    [places, setPlaces] = useState([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");

  async function run(fn) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.name === "AbortError" ? "La conexión tardó demasiado." : e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article
      className="workspace-card weather-widget"
      {...decoration}
      data-full={full}
      data-ready={!!result}
      data-scenery={prefs.scene || "sky"}
    >
      <header>
        <h3>
          <Sun size={19} />
          Clima
        </h3>
        {result && (
          <button
            disabled={disabled || busy}
            aria-label="Actualizar clima"
            onClick={() => run(() => load(result.place))}
          >
            <RefreshCw size={17} />
          </button>
        )}
      </header>
      {result ? (
        <>
          {full && (
            <Sky
              weather={prefs.chart === "off" ? { ...result.weather, hours: [] } : result.weather}
              temp={temp}
              place={result.place}
            />
          )}
          <div
            className="weather-now"
            data-sky={
              result.weather.code === 0 ? "sun" : result.weather.code >= 51 ? "rain" : "cloud"
            }
          >
            <WeatherMark code={result.weather.code} size={40} />
            <div>
              <strong>
                {temp(result.weather.temperature)}°{fahrenheit ? "F" : "C"}
              </strong>
              <span>{result.place.name}</span>
              <small>
                {weatherLabel(result.weather.code)}
                {result.weather.wind !== null && ` · ${Math.round(result.weather.wind)} km/h`}
              </small>
            </div>
          </div>
          <button className="text-button" onClick={() => set({ units: fahrenheit ? "C" : "F" })}>
            Mostrar en {fahrenheit ? "°C" : "°F"}
          </button>
          <div className="forecast-strip">
            {result.weather.days.slice(0, prefs.days === "3" ? 3 : 5).map((d) => (
              <div key={d.date}>
                <small>
                  {new Date(d.date + "T12:00:00").toLocaleDateString("es", { weekday: "short" })}
                </small>
                <WeatherMark code={d.code} size={18} />
                <strong>{temp(d.max)}°</strong>
                <span>{temp(d.min)}°</span>
              </div>
            ))}
          </div>
          <small className="widget-caption">
            Última consulta ·{" "}
            {new Date(result.updated).toLocaleDateString("es", { day: "numeric", month: "short" })}{" "}
            {new Date(result.updated).toLocaleTimeString("es", {
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            ·{" "}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              Open-Meteo · CC BY 4.0
            </a>
          </small>
          <button
            className="text-button"
            onClick={() => {
              search(true);
              setPlaces([]);
            }}
          >
            Cambiar ciudad
          </button>
        </>
      ) : (
        <>
          {full && <h2>¿Qué tiempo hace?</h2>}
          <p className="widget-caption">
            Consulta una ciudad cuando lo decidas. Envía la búsqueda, coordenadas de la ciudad e IP
            a Open-Meteo. Sin GPS ni consultas automáticas.
          </p>
          <form
            className="weather-search"
            onSubmit={(e) => {
              e.preventDefault();
              if (!city.trim() || disabled) return;
              run(async () => {
                const found = cleanPlaces(
                  await requestJSON(
                    "https://geocoding-api.open-meteo.com/v1/search?count=5&language=es&name=" +
                      encodeURIComponent(city.trim()),
                  ),
                );
                setPlaces(found);
                if (!found.length) setError("No encontramos esa ciudad. Prueba con otro nombre.");
              });
            }}
          >
            <label>
              <span className="sr-only">Ciudad para el clima</span>
              <input
                name="weather-city"
                placeholder="Busca una ciudad…"
                maxLength={80}
                autoComplete="off"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setPlaces([]);
                  setError("");
                }}
                disabled={busy || disabled}
              />
            </label>
            <button className="secondary-button" disabled={disabled || busy || !city.trim()}>
              {busy ? "Buscando…" : "Consultar"}
            </button>
          </form>
          <div className="weather-places">
            {places.map((p, i) => (
              <button key={i} disabled={busy || disabled} onClick={() => run(() => load(p))}>
                {p.name}, {p.country}
                <ExternalLink size={14} />
              </button>
            ))}
          </div>
        </>
      )}
      {!disabled && (
        <div className="weather-preferences">
          {cache.length > 0 && (
            <div className="saved-cities" aria-label="Ciudades guardadas">
              {cache.map((x) => (
                <button
                  disabled={busy}
                  key={cityKey(x.place)}
                  aria-pressed={!!result && cityKey(result.place) === cityKey(x.place)}
                  onClick={() => {
                    set({ active: cityKey(x.place) });
                    search(false);
                    setError("");
                    setCity("");
                    setPlaces([]);
                  }}
                >
                  {x.place.name} · {temp(x.raw.current.temperature_2m)}°
                </button>
              ))}
            </div>
          )}
          {full && (
            <Options name="clima">
              <Choice
                label="Temperatura"
                value={fahrenheit ? "F" : "C"}
                choices={{ C: "Celsius", F: "Fahrenheit" }}
                change={(units) => set({ units })}
              />
              <Choice
                label="Pronóstico"
                value={prefs.days || "5"}
                choices={{ 3: "3 días", 5: "5 días" }}
                change={(days) => set({ days })}
              />
              <Choice
                label="Gráfico por hora"
                value={prefs.chart || "on"}
                choices={{ on: "Visible", off: "Oculto" }}
                change={(chart) => set({ chart })}
              />
              <Choice
                label="Ambiente"
                value={prefs.scene || "sky"}
                choices={{ sky: "Cielo", night: "Medianoche", sea: "Océano" }}
                change={(scene) => set({ scene })}
              />
            </Options>
          )}
          <small>
            Se conservan las últimas cuatro ciudades en este dispositivo. Actualiza para ver datos
            nuevos.
          </small>
          {result && (
            <button
              disabled={busy}
              className="text-button"
              onClick={() =>
                set({
                  active: "",
                  cities: cache.filter((x) => cityKey(x.place) !== cityKey(result.place)),
                })
              }
            >
              Olvidar {result.place.name}
            </button>
          )}
          {failed && <StorageWarning />}
        </div>
      )}
      {disabled && (
        <p className="widget-caption">Consulta desactivada en modo privado, Tor o por política.</p>
      )}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}
export function HabitHeatmap({ habit, today = localDay(), small = false }) {
  const days = new Set(habit.days);
  return (
    <div
      className={small ? "habit-heatmap mini-heatmap" : "habit-heatmap"}
      role="img"
      aria-label={`Últimos ${small ? 35 : 91} días de ${habit.title}: ${habit.days.length} registros totales`}
    >
      {Array.from({ length: small ? 35 : 91 }, (_, i) => {
        const date = addDays(today, i - (small ? 34 : 90));
        return (
          <i
            key={date}
            data-done={days.has(date)}
            title={date + (days.has(date) ? " · Completado" : " · Sin registro")}
          />
        );
      })}
    </div>
  );
}
export function DashboardWidgets({ state, data, clock, act, open, navigate, privateMode }) {
  const widgets = new Set(state.settings.homeWidgets),
    today = localDay(clock),
    progress = taskProgress(data.tasks);
  const left = data.focus.deadline
    ? Math.max(0, Math.ceil((data.focus.deadline - clock.getTime()) / 1000))
    : data.focus.seconds;
  return (
    <>
      {widgets.has("clock") && (
        <article className="workspace-card clock-widget" {...tileProps(state.settings, "clock")}>
          <header>
            <h3>
              <Clock3 size={19} />
              Tu día
            </h3>
            <span>{clock.toLocaleDateString("es", { day: "numeric", month: "short" })}</span>
          </header>
          <time>{clock.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}</time>
          <div
            className="day-dots"
            role="img"
            aria-label={`${Math.round(dayProgress(clock))}% del día transcurrido`}
          >
            {Array.from({ length: 24 }, (_, i) => (
              <i key={i} data-done={i < clock.getHours()} />
            ))}
          </div>
          <small className="widget-caption">
            {Math.round(dayProgress(clock))}% del día · Hora del dispositivo
          </small>
        </article>
      )}
      {widgets.has("progress") && (
        <article
          className="workspace-card progress-widget"
          {...tileProps(state.settings, "progress")}
        >
          <header>
            <h3>
              <Check size={19} />
              Tu progreso
            </h3>
            <button onClick={() => open("tasks")}>Ver tareas</button>
          </header>
          <div className="progress-body">
            <div className="progress-ring" style={{ "--progress": progress.percent + "%" }}>
              <strong>{progress.percent}%</strong>
            </div>
            <div>
              <strong>
                {progress.done} de {progress.total}
              </strong>
              <span>Tareas completadas</span>
              <small>{progress.total - progress.done} pendientes</small>
            </div>
          </div>
        </article>
      )}
      {widgets.has("habits") && (
        <article className="workspace-card habits-widget" {...tileProps(state.settings, "habits")}>
          <header>
            <h3>
              <Flame size={19} />
              Hábitos
            </h3>
            <button onClick={() => open("habits")}>Ver todos</button>
          </header>
          {data.habits.slice(0, 2).map((h) => {
            const stats = habitStats(h, today);
            return (
              <div className="mini-habit" key={h.id}>
                <div>
                  <strong>{h.title}</strong>
                  <small>{stats.streak} días de racha</small>
                </div>
                <button
                  className="icon-button"
                  aria-label={`Completar ${h.title} hoy`}
                  aria-pressed={stats.done}
                  disabled={privateMode}
                  onClick={() =>
                    act("organizer", {
                      habits: data.habits.map((x) =>
                        x.id === h.id ? toggleHabitDay(x, today) : x,
                      ),
                    })
                  }
                >
                  <Check size={18} />
                </button>
                <HabitHeatmap habit={h} today={today} small />
              </div>
            );
          })}
          {!data.habits.length && (
            <button className="widget-empty-action" onClick={() => open("habits")}>
              Crear tu primer hábito
            </button>
          )}
        </article>
      )}
      {widgets.has("focus") && (
        <article className="workspace-card focus-widget" {...tileProps(state.settings, "focus")}>
          <header>
            <h3>
              <Timer size={19} />
              Concentración
            </h3>
            <button onClick={() => open("focus")}>Abrir</button>
          </header>
          <output className="focus-widget-time">
            {String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}
          </output>
          <div className="button-pair">
            <button
              className="secondary-button"
              disabled={privateMode || !left}
              onClick={() =>
                act("organizer", {
                  focus: data.focus.deadline
                    ? { deadline: 0, seconds: left }
                    : { deadline: Date.now() + left * 1000, seconds: left },
                })
              }
            >
              {data.focus.deadline ? "Pausar" : "Empezar"}
            </button>
            <button
              className="text-button"
              disabled={privateMode}
              onClick={() => act("organizer", { focus: { deadline: 0, seconds: 1500 } })}
            >
              25 min
            </button>
          </div>
        </article>
      )}
      {widgets.has("weather") && (
        <WeatherWidget
          decoration={tileProps(state.settings, "weather")}
          profile={state.identity?.id}
          privateMode={privateMode}
          networkBlocked={state.tor?.enabled || !!state.managed?.enabled}
        />
      )}
      {widgets.has("services") && (
        <article
          className="workspace-card connected-widget"
          {...tileProps(state.settings, "services")}
        >
          <header>
            <h3>
              <ExternalLink size={19} />
              Tus aplicaciones
            </h3>
            <button onClick={() => open("services")}>Servicios</button>
          </header>
          <p className="widget-caption">
            Abre tu calendario y notas oficiales. La agenda local admite archivos ICS; no se
            sincroniza automáticamente.
          </p>
          <button
            className="connected-service"
            onClick={() => navigate("https://calendar.proton.me/")}
          >
            <CalendarDays size={22} />
            <span>
              Proton Calendar<small>Abrir calendario</small>
            </span>
            <ExternalLink size={15} />
          </button>
          <button
            className="connected-service"
            onClick={() => navigate("https://app.standardnotes.com/")}
          >
            <NotebookPen size={22} />
            <span>
              Standard Notes<small>Abrir notas</small>
            </span>
            <ExternalLink size={15} />
          </button>
          <button className="text-button" onClick={() => open("calendar")}>
            Importar un calendario ICS
          </button>
        </article>
      )}
    </>
  );
}

function tileProps(settings, id) {
  const t = settings.islandShelf?.tiles[id];
  return t ? { "data-custom": true, "data-shelf-wide": t.wide, style: tileStyle(t) } : {};
}
