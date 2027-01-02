import {
  Hourglass,
  BookOpen,
  Timer,
  Brush,
  SquarePlay,
  Activity,
  Video,
  Sunrise,
  Smile,
  CalendarRange,
  Droplets,
  Battery,
  Settings,
  PanelTop,
  Gamepad2,
  Leaf,
  ChartColumn,
  AudioLines,
  FileText,
  Cpu,
  HardDrive,
  Brain,
  Shield,
  Clock3,
  Library,
  Folder,
  Type,
  TrendingUp,
  Radio,
  Newspaper,
  Code,
  GitPullRequest,
  Regex,
  Server,
  Calculator,
} from "lucide-react";
import React from "react";
import { runtime } from "../../core/runtime.mjs";
import {
  Music2,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  CloudSun,
  Sun,
  Check,
  StickyNote,
  Globe,
  ArrowUpRight,
  Cat,
  CalendarDays,
} from "lucide-react";
import { tileStyle } from "../../core/shelf.mjs";
import { WIDGETS } from "../../core/appearance.mjs";
import { icons } from "../Dock";
import "./shelf.css";

const example = {
  prompter: "Guion · 150 ppm",
  breathe: "Inspira · 4 s",
  clips: "Texto · Color · Enlace",
  world: "Lima 08:20 · Tokio 22:20",
  countdown: "02 : 18 : 24",
  tracker: "Diseño · 01:24",
  sketch: "✎   ~  ∿  〰",
  flash: "Bonjour  →  Hola",
  calc: "42 km = 26,1 mi",
  clip: "Enlace copiado",
  snippets: "let t = Date.now()",
  json: '{ "siam": true }',
  palette: "#9B8AFB · Aa",
  qr: "▦ ▧ ▦",
  trending: "★  1 245 estrellas",
  local: "proyectos / siam",
  photos: "Viajes · 12 fotos",
  pet: "Molly",
  ambient: "Lluvia suave",
  audio: "Tu música",
  battery: "84 %",
  network: "En línea · 42 ms",
  transfers: "7,4 / 12 MB",
  tabs: "5 abiertas",
  aquarium: "◂ ◈   ◂ ◇",
  game: "◆  ●  ◆  ?",
  translate: "Hola → Hello",
  github: "24 contribuciones",
  issues: "3 abiertas · 1 PR",
  terminal: "$ help",
  news: "Hacker News · 86 ↑",
  api: "GET  /  200",
  regex: "[a-z]+   →  siam",
  server: "200 OK · 132 ms",
  agents: "Ollama · 2 tareas",
  visual: "♫   01:27",
  lyrics: "♪  01:38 / 03:04",
  video: "▶  04:19",
  garden: "Día 8 · Regar",
  cpu: "18 %",
  gpu: "WebGL 2",
  ram: "492 MiB",
  tabRam: "4 pestañas · 376 MB",
  shield: "128 bloqueos",
  screen: "Hoy · 46 min",
  launcher: "★   Web   Correo",
  spaces: "Casa  /  Estudio",
  chat: "¿Qué quieres saber?",
  summary: "Texto → Resumen",
  searchAI: "Buscar con IA",
  voice: "▶  Leer en voz alta",
  models: "2 modelos",
  usage: "1 240 tokens",
  alerts: "1 aviso",
  monitor: "Ollama · En línea",
  creator: "Crear una tarjeta",
  molly: "Hola, soy Molly",
  agenda: "Hoy",
  tasks: "Revisar diseño",
  notes: "Lista del viernes",
  recents: "Última visita",
  tools: "Descargar · Convertir",
  clock: "10:24",
  progress: "3 / 5 tareas",
  habits: "7 días",
  focus: "25:00",
  weather: "18°",
  services: "Correo · Calendario",
  timer: "25:00",
  charge: "84 %",
  habit: "5 días",
  mood: "Muy bien",
  week: "Hoy",
  next: "11:00 · Reunión",
  time: "58 % del día",
  todos: "3 / 5 tareas",
  memo: "Ideas del día",
  list: "Revisar el diseño",
};
const measures = [
  "120 − 15% = 102",
  "100 + 10% = 110",
  "60 ÷ 3 = 20",
  "5 × 4 = 20 m²",
  "340 / 500 · 68%",
  "25 pág · 37,5 min",
  "150 km · 9 L",
  "60 W · 0,48 kWh",
  "2 GB · 200 s",
  "90 min · 37,5",
  "80 / 16 = 5",
  "2 000 · 50 min",
];
const mmss = (n) => Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
export function CalendarFace({ clock }) {
  const y = clock.getFullYear(),
    m = clock.getMonth(),
    first = (new Date(y, m, 1).getDay() + 6) % 7,
    count = new Date(y, m + 1, 0).getDate(),
    core = runtime();
  return (
    <span className="mt-calendar">
      <b>
        {clock.toLocaleString("es", { month: "long" })} <i>{y}</i>
      </b>
      <span>
        {Array.from("LMXJVSD", (d, i) => (
          <em key={i}>{d}</em>
        ))}
        {Array.from({ length: Math.ceil((first + count) / 7) * 7 }, (_, i) => {
          const day =
            core?.shelf_month(y, m + 1, i) ?? (i >= first && i < first + count ? i - first + 1 : 0);
          return (
            <i key={i} data-today={day === clock.getDate()}>
              {day || ""}
            </i>
          );
        })}
      </span>
    </span>
  );
}
export function Gauge({ left = 1500, active = false }) {
  const n = runtime()?.shelf_ticks(left, 1500, 41) ?? Math.ceil((left * 41) / 1500);
  return (
    <span className="mt-focus">
      <svg viewBox="0 0 156 91" aria-hidden="true">
        {Array.from({ length: 41 }, (_, i) => (
          <path
            key={i}
            d={i % 5 ? "M78 7v10" : "M78 6v15"}
            stroke={i < n ? "currentColor" : "#ffffff32"}
            strokeWidth={i % 5 ? 2 : 3}
            transform={"rotate(" + (i * 4.5 - 90) + " 78 78)"}
          />
        ))}
      </svg>
      <b>{mmss(left)}</b>
      <em>{active ? "Pausa" : "Iniciar"}</em>
    </span>
  );
}
export function Song({ player, query, control, open, preview = false }) {
  const playing = player?.playing;
  const body = (
    <>
      <span className="mt-track">
        <i>
          <Music2 size={19} />
        </i>
        <span>
          <b>{query?.title || "Tu música"}</b>
          <small>
            {query?.artist ||
              (preview ? "Artista" : player ? "Audio de pestaña" : "Abrir reproductor")}
          </small>
        </span>
      </span>
      <span className="mt-trackline">
        <i
          style={{
            width:
              (player?.duration
                ? Math.min(100, (player.time * 100) / player.duration)
                : preview
                  ? 42
                  : 0) + "%",
          }}
        />
      </span>
    </>
  );
  const actions = [
    ["back", SkipBack, "Retroceder 10 segundos"],
    ["toggle", playing ? Pause : Play, playing ? "Pausar audio" : "Reproducir audio"],
    ["forward", SkipForward, "Adelantar 10 segundos"],
  ];
  return (
    <span className="mt-song">
      {preview ? body : <button onClick={open}>{body}</button>}
      <span className="mt-controls">
        {actions.map(([op, I, label]) =>
          preview ? (
            <I key={op} size={15} fill="currentColor" />
          ) : (
            <button
              key={op}
              aria-label={label}
              disabled={!player && op !== "toggle"}
              onClick={() => (player ? control(op) : open())}
            >
              <I size={16} fill="currentColor" />
            </button>
          ),
        )}
      </span>
    </span>
  );
}
const samples = new Date(2026, 5, 16);
export function Mini({ id, tile, clock = samples }) {
  const I =
    icons[id] ||
    (id.startsWith("metric") ? Calculator : null) ||
    {
      prompter: BookOpen,
      breathe: Activity,
      clips: FileText,
      countdown: Hourglass,
      tracker: Timer,
      sketch: Brush,
      flash: BookOpen,
      trending: TrendingUp,
      local: Folder,
      aquarium: Droplets,
      game: Gamepad2,
      github: Code,
      issues: GitPullRequest,
      news: Newspaper,
      api: Radio,
      regex: Regex,
      server: Server,
      visual: AudioLines,
      lyrics: FileText,
      video: Video,
      garden: Leaf,
      cpu: Cpu,
      gpu: PanelTop,
      ram: HardDrive,
      tabRam: ChartColumn,
      screen: Clock3,
      spaces: Library,
      summary: FileText,
      models: Brain,
      usage: Activity,
      alerts: Shield,
      monitor: Activity,
      creator: Type,
      molly: Cat,
      recents: Clock3,
      tools: Settings,
      progress: ChartColumn,
      habits: Leaf,
      services: SquarePlay,
      charge: Battery,
      habit: Leaf,
      mood: Smile,
      time: Sunrise,
      todos: Check,
      list: CalendarRange,
      memo: StickyNote,
      next: CalendarDays,
    }[id] ||
    Globe;
  const detail = example[id] ?? measures[Number(id.slice(6))];
  return (
    <span aria-hidden="true" className="mt-mini" style={tileStyle(tile)} data-mini={id}>
      {id === "agenda" || id === "week" ? (
        <CalendarFace clock={clock} />
      ) : id === "focus" || id === "timer" ? (
        <Gauge />
      ) : id === "audio" ? (
        <Song preview />
      ) : id === "weather" ? (
        <span className="mt-weather">
          <CloudSun />
          <b>18°</b>
          <small>Parcialmente nublado</small>
          <svg viewBox="0 0 154 30">
            <path fill="none" stroke="#fff" d="M0 24 Q27 20 42 14T89 9T154 25" />
          </svg>
        </span>
      ) : (
        <span className="mt-sample">
          <I size={19} />
          <b>{detail || WIDGETS[id]}</b>
          {["github", "habits", "habit", "mood", "garden", "time"].includes(id) ? (
            <span className="mt-matrix">
              {Array.from({ length: 32 }, (_, i) => (
                <i key={i} style={{ opacity: 0.16 + ((i * 7) % 11) / 13 }} />
              ))}
            </span>
          ) : ["tasks", "list", "todos", "progress", "notes", "memo"].includes(id) ? (
            <span className="mt-check">
              <Check size={12} /> Enviar informe
            </span>
          ) : [
              "cpu",
              "gpu",
              "ram",
              "tabRam",
              "network",
              "visual",
              "ambient",
              "usage",
              "server",
              "tracker",
              "screen",
              "monitor",
              "lyrics",
            ].includes(id) ? (
            <span className="mt-wave">
              {Array.from({ length: 24 }, (_, i) => (
                <i
                  key={i}
                  style={{ height: 5 + Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.2)) * 24 }}
                />
              ))}
            </span>
          ) : ["palette", "photos", "spaces", "launcher", "services"].includes(id) ? (
            <span className="mt-colors" />
          ) : (
            <span className="mt-meter">
              <i />
            </span>
          )}
        </span>
      )}
    </span>
  );
}
