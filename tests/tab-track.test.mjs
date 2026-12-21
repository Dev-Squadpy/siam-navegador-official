import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import tabTrack from "../core/tab-track.cjs";
import { parseLyrics, currentLyric } from "../src/island/tools.mjs";
import { matchSong } from "../src/island/song.mjs";

const probe = (hostname, title, artist, ad = false) =>
  vm.runInNewContext("(" + tabTrack.toString() + ")()", {
    location: { hostname, protocol: "https:" },
    document: {
      title,
      querySelector: (sel) => (ad && sel.includes("ad-showing") ? {} : null),
      querySelectorAll: () => [
        { paused: true, currentTime: 37 },
        { muted: true, currentTime: 5 },
        {
          paused: false,
          currentTime: 22,
          duration: 186,
          playbackRate: 1.5,
          volume: 1,
          muted: false,
        },
      ],
    },
    navigator: { mediaSession: { metadata: { title, artist } } },
  });
test("Probe prioritizes audible media and cleans music videos", () => {
  const song = probe("www.youtube.com", "Grupo - Noche (Vídeo Oficial) - YouTube", "GrupoVEVO");
  assert.equal(song.eligible, true);
  assert.equal(song.artist, "Grupo");
  assert.equal(song.title, "Noche");
  assert.equal(song.time, 22);
  assert.equal(song.rate, 1.5);
  assert.equal(probe("www.youtube.com", "Grupo - Noche", "Grupo").eligible, true);
  assert.equal(probe("music.youtube.com", "Noche - Live", "Grupo").title, "Noche - Live");
  assert.equal(probe("open.spotify.com", "Noche", "Grupo").eligible, true);
});
test("Ads, unrelated sites and nonmusic videos do not trigger automatic search", () => {
  assert.equal(probe("www.youtube.com", "Vídeo oficial", "Grupo", true), null);
  for (const host of [
    "youtube.com.example.org",
    "notyoutube.com",
    "example.org",
    "www.youtube.com",
  ])
    assert.equal(probe(host, "Tutorial", "Canal").eligible, false);
});
test("LRC repeat tags, offset and backward seeks", () => {
  const lines = parseLyrics("[offset:150]\n[00:02.15][00:12.15]uno\n[00:06.15]dos");
  assert.deepEqual(
    [1, 2, 6, 13, 3].map((t) => currentLyric(lines, t)),
    ["", "uno", "dos", "uno", "uno"],
  );
});
test("Prefer timed version within duration tolerance", () => {
  const base = { trackName: "Noche", artistName: "Grupo", duration: 180, plainLyrics: "uno" };
  const timed = { ...base, duration: 191, syncedLyrics: "[00:02]uno" };
  assert.equal(matchSong([base, timed], { title: "Noche", artist: "Grupo", duration: 180 }), timed);
});
