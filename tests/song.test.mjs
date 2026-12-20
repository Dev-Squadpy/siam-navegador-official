import test from "node:test";
import assert from "node:assert/strict";
import { identify, matchSong } from "../src/island/song.mjs";
test("song metadata ignores platform tags and separates artists", () => {
  const a = identify({
    title: "La La Love You, Axolotes Mexicanos - El Fin del Mundo (Vídeo Oficial) - YouTube",
  });
  assert.equal(a.artist, "La La Love You");
  assert.equal(a.title, "El Fin del Mundo");
  assert.equal(identify({ artist: "Grupo - Topic", title: "Tema - Grupo" }).title, "Tema");
});
test("lyrics reject unrelated titles, artists and wrong durations, prefer timestamps", () => {
  const q = identify({ title: "Artista - Canción", duration: 188 });
  const r = {
    trackName: "Cancion",
    artistName: "Artista",
    duration: 189,
    syncedLyrics: "[00:01.20]Test",
  };
  assert.equal(
    matchSong(
      [
        { ...r, artistName: "Otro" },
        { ...r, duration: 255 },
        { ...r, trackName: "Otra" },
      ],
      q,
    ),
    null,
  );
  assert.equal(matchSong([{ ...r, syncedLyrics: null, plainLyrics: "A" }, r], q), r);
  assert.equal(matchSong([], q), null);
});
