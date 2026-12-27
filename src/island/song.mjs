import { parseLyrics } from "./tools.mjs";
const clean = (s) =>
  String(s || "")
    .replace(/\s*[-|·]\s*(?:YouTube(?: Music)?|Spotify|Deezer)$/i, "")
    .replace(
      /\s*[([][^\])]*(?:official|oficial|lyrics?|letra|videoclip|visualizer|audio|4k|hd)[^\])]*[\])]/gi,
      "",
    )
    .replace(/\s+/g, " ")
    .trim();
const norm = (s) =>
  clean(s)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export function identify(p) {
  let title = clean(p?.title),
    artist = clean(p?.artist).replace(/\s*-\s*Topic$/i, "");
  const parts = title.split(/\s+[–—-]\s+/);
  if (parts.length > 1 && artist && norm(parts.at(-1)) === norm(artist)) {
    parts.pop();
    title = parts.join(" - ");
  } else if (
    parts.length > 1 &&
    (!artist || norm(parts[0]) === norm(artist) || norm(parts[0]).startsWith(norm(artist) + " "))
  ) {
    artist = parts.shift();
    title = parts.join(" - ");
  }
  title = title.replace(/\s*[(\[]?(?:feat\.|ft\.)\s+.+$/i, "").trim();
  artist = artist.split(/,| feat\.| ft\./i)[0].trim();
  return { title, artist, key: JSON.stringify([p?.id, title, artist]), duration: p?.duration || 0 };
}
export function matchSong(results, query) {
  if (!Array.isArray(results)) return null;
  let best = null,
    score = -Infinity;
  for (const r of results) {
    if (!r || (!r.syncedLyrics && !r.plainLyrics) || norm(r.trackName) !== norm(query.title))
      continue;
    const a = norm(r.artistName),
      b = norm(query.artist);
    if (!a || (b && !(a === b || a.startsWith(b + " ") || b.startsWith(a + " ")))) continue;
    const delta = query.duration ? Math.abs(query.duration - r.duration) : 0;
    if (!Number.isFinite(delta) || delta > 12) continue;
    const value = (r.syncedLyrics ? 30 : 0) + (a === b ? 5 : 0) - delta;
    if (value > score) {
      score = value;
      best = r;
    }
  }
  return best;
}
export async function lyrics(q, signal) {
  const url = new URL("https://lrclib.net/api/search");
  url.searchParams.set("track_name", q.title);
  if (q.artist) url.searchParams.set("artist_name", q.artist.split(/,| feat\.| ft\./i)[0]);
  const res = await fetch(url, {
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    signal,
  });
  if (!res.ok) throw Error();
  const hit = matchSong(await res.json(), q);
  return {
    key: q.key,
    title: q.title,
    lines: parseLyrics(hit?.syncedLyrics),
    plain: hit?.plainLyrics?.slice(0, 32000) || "",
  };
}
