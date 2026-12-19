export function dayProgress(date = new Date()) {
  return Math.min(100, Math.max(0, ((date.getHours() * 60 + date.getMinutes()) / 1440) * 100));
}
export function taskProgress(tasks = []) {
  const total = tasks.length,
    done = tasks.filter((t) => t.done).length;
  return { total, done, percent: total ? Math.round((done / total) * 100) : 0 };
}
export function cleanPlaces(data) {
  return (Array.isArray(data?.results) ? data.results : [])
    .slice(0, 5)
    .filter(
      (p) =>
        typeof p.name === "string" &&
        Number.isFinite(p.latitude) &&
        Math.abs(p.latitude) <= 90 &&
        Number.isFinite(p.longitude) &&
        Math.abs(p.longitude) <= 180,
    )
    .map((p) => ({
      name: p.name.slice(0, 100),
      country: String(p.country || "").slice(0, 80),
      latitude: p.latitude,
      longitude: p.longitude,
    }));
}
export function weatherURL(place) {
  if (
    !Number.isFinite(place?.latitude) ||
    Math.abs(place.latitude) > 90 ||
    !Number.isFinite(place.longitude) ||
    Math.abs(place.longitude) > 180
  )
    throw Error("Ubicación inválida");
  const u = new URL("https://api.open-meteo.com/v1/forecast");
  u.search = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    current: "temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m,apparent_temperature",
    hourly: "temperature_2m,weather_code,precipitation_probability",
    daily: "temperature_2m_max,temperature_2m_min,weather_code",
    timezone: "auto",
    forecast_days: "5",
  }).toString();
  return u.href;
}
export function cleanWeather(data) {
  const c = data?.current,
    d = data?.daily;
  if (
    !Number.isFinite(c?.temperature_2m) ||
    c.temperature_2m < -100 ||
    c.temperature_2m > 80 ||
    !Number.isFinite(c.weather_code)
  )
    throw Error("Respuesta de clima inválida");
  const days = (Array.isArray(d?.time) ? d.time : []).slice(0, 5).flatMap((date, i) =>
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(d.temperature_2m_min?.[i]) &&
    Number.isFinite(d.temperature_2m_max?.[i])
      ? [
          {
            date,
            min: d.temperature_2m_min[i],
            max: d.temperature_2m_max[i],
            code: d.weather_code?.[i],
          },
        ]
      : [],
  );
  return {
    humidity: Number.isFinite(c.relative_humidity_2m) ? c.relative_humidity_2m : null,
    apparent: Number.isFinite(c.apparent_temperature) ? c.apparent_temperature : null,
    hours: (Array.isArray(data.hourly?.time) ? data.hourly.time : [])
      .slice(0, 120)
      .flatMap((t, i) => {
        const v = data.hourly.temperature_2m?.[i],
          rain = data.hourly.precipitation_probability?.[i];
        return typeof t === "string" &&
          typeof c.time === "string" &&
          t >= c.time.slice(0, 13) &&
          Number.isFinite(v) &&
          v >= -100 &&
          v <= 80
          ? [
              {
                time: t.slice(11, 16),
                temperature: v,
                rain: Number.isFinite(rain) ? rain : null,
                code: data.hourly.weather_code?.[i],
              },
            ]
          : [];
      })
      .slice(0, 6),
    temperature: c.temperature_2m,
    code: c.weather_code,
    wind: Number.isFinite(c.wind_speed_10m) ? c.wind_speed_10m : null,
    days,
  };
}
export function weatherLabel(code) {
  if (code === 0) return "Despejado";
  if (code <= 3) return "Nubosidad variable";
  if (code <= 48) return "Niebla";
  if (code <= 67) return "Lluvia";
  if (code <= 77) return "Nieve";
  if (code <= 82) return "Chubascos";
  if (code <= 86) return "Nieve";
  return "Tormenta";
}
