import React, { useState } from "react";
import {
  Pin,
  PinOff,
  LayoutGrid,
  Timer,
  Calculator,
  Cat,
  CalendarDays,
  ListChecks,
  StickyNote,
  CloudSun,
  ShieldCheck,
  PanelsTopLeft,
  Music2,
  ArrowUpRight,
  Clock3,
  Download,
  Globe,
  Clipboard,
  BatteryCharging,
  SquareLibrary,
  AudioLines,
  Bookmark,
  Search,
  QrCode,
  Palette,
  Bot,
  Code2,
  Sparkles,
  Network,
  Images,
  Command,
  Braces,
  Languages,
  FileText,
} from "lucide-react";
import { WIDGETS } from "../core/appearance.mjs";
import { runtime } from "../core/runtime.mjs";
import "./dock.css";

export const icons = {
  focus: Timer,
  calc: Calculator,
  pet: Cat,
  agenda: CalendarDays,
  tasks: ListChecks,
  notes: StickyNote,
  weather: CloudSun,
  shield: ShieldCheck,
  tabs: PanelsTopLeft,
  audio: Music2,
  clock: Clock3,
  transfers: Download,
  world: Globe,
  clip: Clipboard,
  battery: BatteryCharging,
  ambient: AudioLines,
  launcher: Bookmark,
  searchAI: Search,
  qr: QrCode,
  palette: Palette,
  agents: Bot,
  snippets: Code2,
  chat: Sparkles,
  network: Network,
  photos: Images,
  terminal: Command,
  json: Braces,
  translate: Languages,
  voice: FileText,
};
export function Dock({ state, act, id, pick }) {
  const pins = state.settings.dockPins ?? ["focus", "calc", "pet"],
    pinned = pins.includes(id);
  return (
    <div className="si-pins" role="group" aria-label="Anclados">
      <button
        type="button"
        aria-label="Resumen"
        title="Resumen"
        aria-pressed={!id}
        onClick={() => pick("")}
      >
        <LayoutGrid />
      </button>
      {pins.map((k, i) => {
        const Icon = icons[k] || (k.startsWith("metric") ? Calculator : SquareLibrary);
        return (
          <button
            type="button"
            key={k}
            title={WIDGETS[k]}
            aria-label={WIDGETS[k]}
            aria-pressed={id === k}
            onClick={() => pick(k)}
          >
            {icons[k] ? (
              <Icon />
            ) : (
              <>
                <Icon />
                <small>{i + 1}</small>
              </>
            )}
          </button>
        );
      })}
      {id && (
        <button
          type="button"
          className="si-pin"
          disabled={!pinned && pins.length >= 6}
          title={
            pinned
              ? "Desanclar"
              : pins.length >= 6
                ? "Desancla un widget para añadir otro"
                : "Anclar"
          }
          aria-label={pinned ? "Desanclar" : "Anclar"}
          aria-pressed={pinned}
          onClick={() =>
            act("settings", { dockPins: pinned ? pins.filter((k) => k !== id) : [...pins, id] })
          }
        >
          {pinned ? <PinOff /> : <Pin />}
        </button>
      )}
    </div>
  );
}

export function Overview({ state, clock, pick }) {
  const [period, setPeriod] = useState(0);
  const year = clock.getFullYear(),
    month = clock.getMonth(),
    date = clock.getDate();
  const minutes = clock.getHours() * 60 + clock.getMinutes();
  const progress = runtime()?.calendar_progress?.(year, month + 1, date, minutes, period);
  const labels = ["Día", "Mes", "Año"];
  const tasks = state.organizer?.tasks || [],
    done = tasks.filter((t) => t.done).length;
  const left = Math.ceil(((state.organizer?.focus?.deadline || 0) - clock.getTime()) / 1000);
  const blocked = state.tabs.filter((t) => !t.private).reduce((n, t) => n + (t.blocked || 0), 0);
  const active = state.tabs.find((t) => !t.private && t.audible && !t.muted);
  const day = clock.getDay() || 7;
  return (
    <div className="si-glance">
      <button className="si-week" onClick={() => pick("agenda")} aria-label="Abrir agenda">
        {["L", "M", "X", "J", "V", "S", "D"].map((d, i) => (
          <span key={d} aria-current={i + 1 === day ? "date" : undefined}>
            {d}
            <b>{new Date(year, month, date - day + 1 + i).getDate()}</b>
          </span>
        ))}
      </button>
      <button onClick={() => pick("focus")}>
        <Timer />
        <span>
          <b>
            {left > 0
              ? Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0")
              : clock.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}
          </b>
          {left > 0 ? "Enfoque" : "Temporizador"}
        </span>
      </button>
      <button onClick={() => pick("tasks")}>
        <span
          className="si-ring"
          style={{ "--p": (tasks.length ? done / tasks.length : 0) * 360 + "deg" }}
        >
          <ListChecks />
        </span>
        <span>
          <b>
            {done} / {tasks.length}
          </b>
          Tareas
        </span>
      </button>
      {progress >= 0 && (
        <button
          className="si-year"
          onClick={() => setPeriod((period + 1) % 3)}
          title="Alternar día, mes y año"
        >
          <span className="si-dots" aria-hidden="true">
            {Array.from({ length: 30 }, (_, i) => (
              <i key={i} data-filled={i * 1000 < progress * 30} />
            ))}
          </span>
          <span>
            {labels[period]}
            <b>{Math.floor(progress / 10)}%</b>
          </span>
        </button>
      )}
      <button onClick={() => pick("shield")}>
        <ShieldCheck />
        <span>
          <b>{blocked}</b>Bloqueos
        </span>
      </button>
      <button className="si-song" onClick={() => pick("audio")}>
        <Music2 />
        <span>
          <b>{active?.title || "Música"}</b>
          {active ? "En reproducción" : "Audio de pestañas"}
        </span>
        <ArrowUpRight />
      </button>
    </div>
  );
}
