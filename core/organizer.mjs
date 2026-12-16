import { cleanSessions } from "./tab-sessions.mjs";
import { cleanHabits } from "./life-tools.mjs";
const text = (value, max) =>
  typeof value === "string"
    ? value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "").slice(0, max)
    : "";
export function localWebURL(value) {
  try {
    if (typeof value !== "string" || value.length > 8192) return "";
    const u = new URL(value);
    return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password ? u.href : "";
  } catch {
    return "";
  }
}
const entries = (input, key, max, convert) => {
  const seen = new Set();
  return (Array.isArray(input?.[key]) ? input[key] : []).slice(0, max).flatMap((v) => {
    if (!v || typeof v.id !== "string" || !/^[a-z0-9-]{1,64}$/i.test(v.id) || seen.has(v.id))
      return [];
    const result = convert(v);
    if (!result) return [];
    seen.add(v.id);
    return [{ id: v.id, ...result }];
  });
};
export const CHAIN_ACTIONS = [
  "new-tab",
  "home",
  "reload",
  "mute-tab",
  "theme-dark",
  "theme-light",
  "compact-on",
  "compact-off",
];
export function cleanOrganizer(input = {}) {
  return {
    habits: cleanHabits(input?.habits),
    focus: {
      deadline: Number.isFinite(input?.focus?.deadline)
        ? Math.max(0, Math.min(Date.now() + 86400000, input.focus.deadline))
        : 0,
      seconds: Number.isInteger(input?.focus?.seconds)
        ? Math.max(0, Math.min(7200, input.focus.seconds))
        : 1500,
    },
    sessions: cleanSessions(input?.sessions),
    tasks: entries(input, "tasks", 200, (v) => {
      const title = text(v.title, 200).trim();
      return title ? { title, done: v.done === true } : null;
    }),
    collections: entries(
      {
        collections: input.collections ?? [
          { id: "work", title: "Trabajo" },
          { id: "reading", title: "Lectura" },
          { id: "projects", title: "Proyectos" },
        ],
      },
      "collections",
      30,
      (v) => {
        const title = text(v.title, 60).trim();
        return title ? { title } : null;
      },
    ),
    notes: entries(input, "notes", 100, (v) => ({
      title: text(v.title, 120) || "Sin título",
      body: text(v.body, 12000),
      url: localWebURL(v.url),
      updatedAt: Number.isFinite(v.updatedAt) ? Math.max(0, Math.min(Date.now(), v.updatedAt)) : 0,
    })),
    events: entries(input, "events", 250, (v) => {
      const start = Date.parse(v.start),
        end = Date.parse(v.end);
      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        end < start ||
        start < Date.UTC(2000, 0, 1) ||
        end > Date.UTC(2101, 0, 1)
      )
        return null;
      return {
        title: text(v.title, 160) || "Evento",
        start: new Date(start).toISOString(),
        end: new Date(end).toISOString(),
        notes: text(v.notes, 2000),
        url: localWebURL(v.url),
      };
    }),
    feeds: entries(input, "feeds", 16, (v) => {
      const url = localWebURL(v.url);
      if (!url) return null;
      return {
        url,
        title: text(v.title, 160) || new URL(url).hostname,
        updatedAt: Number.isFinite(v.updatedAt) ? v.updatedAt : 0,
        items: (Array.isArray(v.items) ? v.items : []).slice(0, 50).flatMap((item) => {
          const link = localWebURL(item?.url);
          return link
            ? [
                {
                  title: text(item.title, 250) || link,
                  url: link,
                  summary: text(item.summary, 1200),
                  date: text(item.date, 100),
                },
              ]
            : [];
        }),
      };
    }),
    panels: entries(input, "panels", 12, (v) =>
      localWebURL(v.url)
        ? { title: text(v.title, 40) || new URL(v.url).hostname, url: localWebURL(v.url) }
        : null,
    ),
    mailAccounts: entries(input, "mailAccounts", 8, (v) =>
      localWebURL(v.url) ? { title: text(v.title, 80) || "Correo", url: localWebURL(v.url) } : null,
    ),
    chains: entries(input, "chains", 12, (v) => ({
      title: text(v.title, 80) || "Rutina",
      steps: (Array.isArray(v.steps) ? v.steps : [])
        .filter((a) => CHAIN_ACTIONS.includes(a))
        .slice(0, 8),
    })),
  };
}
const esc = (s) =>
  String(s)
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
const unesc = (s) => s.replace(/\\([nN,;\\])/g, (_, c) => (c.toLowerCase() === "n" ? "\n" : c));
const stamp = (s) =>
  new Date(s)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
function fold(line) {
  const parts = [];
  let part = "",
    count = 0;
  for (const c of line) {
    const size = new TextEncoder().encode(c).length;
    if (count + size > 74) {
      parts.push(part);
      part = " ";
      count = 1;
    }
    part += c;
    count += size;
  }
  parts.push(part);
  return parts.join("\r\n");
}
export function exportCalendar(events) {
  const clean = cleanOrganizer({ events }).events;
  return (
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Siam//Local Calendar//ES",
      ...clean.flatMap((e) => [
        "BEGIN:VEVENT",
        `UID:${e.id}@siam.local`,
        `DTSTAMP:${stamp(Date.now())}`,
        `DTSTART:${stamp(e.start)}`,
        `DTEND:${stamp(e.end)}`,
        `SUMMARY:${esc(e.title)}`,
        `DESCRIPTION:${esc(e.notes)}`,
        ...(e.url ? [`URL:${e.url}`] : []),
        "END:VEVENT",
      ]),
      "END:VCALENDAR",
    ]
      .map(fold)
      .join("\r\n") + "\r\n"
  );
}
export function importCalendar(source) {
  if (typeof source !== "string" || source.length > 1000000 || !source.includes("BEGIN:VCALENDAR"))
    throw Error("Usa un calendario ICS de hasta 1 MB.");
  const events = [],
    warnings = [];
  const lines = source.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  let current = null,
    skip = false;
  const date = (value) => {
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(value);
    if (!m) return "";
    const [y, mo, d, h, mi, se] = m.slice(1, 7).map((v) => Number(v || 0));
    const dt = m[7]
      ? new Date(Date.UTC(y, mo - 1, d, h, mi, se))
      : new Date(y, mo - 1, d, h, mi, se);
    const parts = m[7]
      ? [
          dt.getUTCFullYear(),
          dt.getUTCMonth() + 1,
          dt.getUTCDate(),
          dt.getUTCHours(),
          dt.getUTCMinutes(),
          dt.getUTCSeconds(),
        ]
      : [
          dt.getFullYear(),
          dt.getMonth() + 1,
          dt.getDate(),
          dt.getHours(),
          dt.getMinutes(),
          dt.getSeconds(),
        ];
    return Number.isFinite(dt.getTime()) && parts.every((v, i) => v === [y, mo, d, h, mi, se][i])
      ? dt.toISOString()
      : "";
  };
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      current = { id: crypto.randomUUID(), title: "Evento", notes: "", url: "" };
      skip = false;
      continue;
    }
    if (line === "END:VEVENT") {
      if (current && !skip) {
        current.end ||= current.start;
        if (cleanOrganizer({ events: [current] }).events.length) events.push(current);
      } else if (skip)
        warnings.push(
          "Se omitió un evento recurrente o con TZID; importa esos eventos desde su proveedor.",
        );
      current = null;
      if (events.length > 250) throw Error("Máximo 250 eventos.");
      continue;
    }
    if (!current) continue;
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const field = line.slice(0, colon),
      value = line.slice(colon + 1);
    if (field.startsWith("RRULE") || field.includes("TZID=")) {
      skip = true;
      continue;
    }
    const key = field.split(";")[0];
    if (key === "DTSTART") current.start = date(value);
    if (key === "DTEND") current.end = date(value);
    if (key === "SUMMARY") current.title = unesc(value);
    if (key === "DESCRIPTION") current.notes = unesc(value);
    if (key === "URL") current.url = value;
  }
  return { events: cleanOrganizer({ events }).events, warnings: [...new Set(warnings)] };
}
