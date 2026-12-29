import { runtime } from "./runtime.mjs";
const DAY = 86400000;
export function dateOrdinal(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw Error("Usa una fecha válida.");
  const wasm = runtime();
  if (wasm) {
    const result = wasm.ordinal(+value.slice(0, 4), +value.slice(5, 7), +value.slice(8));
    if (result === -2147483648) throw Error("Usa una fecha entre 1900 y 2200.");
    return result;
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value ||
    value < "1900-01-01" ||
    value > "2200-12-31"
  )
    throw Error("Usa una fecha entre 1900 y 2200.");
  return date.getTime() / DAY;
}
export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function differenceDays(start, end, workdays = false) {
  const first = dateOrdinal(start),
    last = dateOrdinal(end);
  if (Math.abs(last - first) > 36600) throw Error("El intervalo máximo es de 100 años.");
  if (!workdays) return last - first;
  if (runtime()) return runtime().business_days(first, last);
  const direction = Math.sign(last - first);
  let count = 0;
  for (let d = first; d !== last; d += direction) {
    const weekday = new Date((d + direction) * DAY).getUTCDay();
    if (weekday !== 0 && weekday !== 6) count += direction;
  }
  return count;
}
export function addDays(start, amount) {
  if (!Number.isInteger(amount) || Math.abs(amount) > 36600)
    throw Error("Usa un número entero de hasta 36.600 días.");
  const result = new Date((dateOrdinal(start) + amount) * DAY).toISOString().slice(0, 10);
  dateOrdinal(result);
  return result;
}
export function cleanHabits(value) {
  const ids = new Set();
  return (Array.isArray(value) ? value : []).slice(0, 50).flatMap((h) => {
    if (
      !h ||
      typeof h.id !== "string" ||
      !/^[a-z0-9-]{1,64}$/i.test(h.id) ||
      ids.has(h.id) ||
      typeof h.title !== "string" ||
      !h.title.trim()
    )
      return [];
    ids.add(h.id);
    const days = [
      ...new Set(
        (Array.isArray(h.days) ? h.days : []).slice(0, 3660).filter((d) => {
          try {
            dateOrdinal(d);
            return true;
          } catch {
            return false;
          }
        }),
      ),
    ].sort();
    return [{ id: h.id, title: h.title.trim().slice(0, 120), days }];
  });
}
export function habitStats(habit, today = localDay()) {
  const ordinal = dateOrdinal(today),
    days = new Set(cleanHabits([habit])[0]?.days.map(dateOrdinal) || []);
  let current = days.has(ordinal) ? ordinal : ordinal - 1,
    streak = 0;
  while (days.has(current--)) streak++;
  return {
    done: days.has(ordinal),
    streak,
    total: days.size,
    week: Array.from({ length: 7 }, (_, i) => days.has(ordinal - 6 + i)),
  };
}
export function toggleHabitDay(habit, day = localDay()) {
  dateOrdinal(day);
  const clean = cleanHabits([habit])[0];
  if (!clean) throw Error("Hábito no válido.");
  return {
    ...clean,
    days: clean.days.includes(day)
      ? clean.days.filter((d) => d !== day)
      : [...clean.days, day].sort().slice(-3660),
  };
}
