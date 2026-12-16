import test from "node:test";
import assert from "node:assert/strict";
import { cleanOrganizer, localWebURL, exportCalendar, importCalendar } from "../core/organizer.mjs";
import { encryptTransfer, decryptTransfer } from "../core/transfer.mjs";
import { parseFeed, fetchFeed } from "../core/feeds.cjs";

import { splitBounds } from "../core/identities.cjs";

test("dashboard tasks and empty collections validate and survive profile persistence", async () => {
  const { cleanProfile } = await import("../core/profile.cjs");
  const input = {
    tasks: [
      { id: "task", title: "  Revisar diseño  ", done: true },
      { id: "task", title: "duplicada" },
      { id: "empty", title: "   " },
      { id: "next", title: "Enviar nota", done: "true" },
    ],
    collections: [
      { id: "work", title: " Diseño " },
      { id: "work", title: "Duplicada" },
      { id: "empty", title: "" },
    ],
  };
  const clean = cleanOrganizer(input);
  assert.deepEqual(clean.tasks, [
    { id: "task", title: "Revisar diseño", done: true },
    { id: "next", title: "Enviar nota", done: false },
  ]);
  assert.deepEqual(clean.collections, [{ id: "work", title: "Diseño" }]);
  assert.deepEqual(cleanProfile(JSON.parse(JSON.stringify({ organizer: clean }))).organizer, clean);
  assert.equal(cleanOrganizer().tasks.length, 0);
  assert.equal(cleanOrganizer().collections.length, 3);
  assert.deepEqual(cleanOrganizer({ collections: [] }).collections, []);
  assert.equal(
    cleanOrganizer({
      tasks: Array.from({ length: 210 }, (_, i) => ({ id: `task-${i}`, title: "Tarea" })),
    }).tasks.length,
    200,
  );
});

test("personal collections validate schemes, limits and local command allowlist", () => {
  const c = cleanOrganizer({
    notes: [
      { id: "one", title: "Idea", body: "<script>literal</script>", url: "javascript:alert(1)" },
      { id: "one", body: "duplicate" },
    ],
    panels: [{ id: "panel", url: "file:///etc/passwd" }],
    chains: [{ id: "chain", steps: ["new-tab", "shell", "javascript:alert(1)", "theme-dark"] }],
    events: [{ id: "bad", start: "invalid", end: "invalid" }],
  });
  assert.equal(c.notes.length, 1);
  assert.equal(c.notes[0].url, "");
  assert.equal(c.notes[0].body, "<script>literal</script>");
  assert.equal(c.panels.length, 0);
  assert.equal(c.events.length, 0);
  assert.deepEqual(c.chains[0].steps, ["new-tab", "theme-dark"]);
  assert.equal(localWebURL("https://user:pass@example.com"), "");
  assert.equal(localWebURL("https://example.com"), "https://example.com/");
});
test("ICS roundtrips escaped Unicode text and declines unsupported recurring/TZID events", () => {
  const event = {
    id: "calendar",
    title: "Reunión, equipo; ✨",
    start: "2026-11-03T14:00:00.000Z",
    end: "2026-11-03T15:00:00.000Z",
    notes: "línea 1\nlínea 2\\more",
    url: "https://example.org/",
  };
  const out = exportCalendar([event]),
    result = importCalendar(out);
  assert.equal(result.events.length, 1);
  assert.equal(result.events[0].title, event.title);
  assert.equal(result.events[0].notes, event.notes);
  assert.equal(result.events[0].start, event.start);
  const unsupported =
    "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;TZID=America/New_York:20261103T090000\r\nRRULE:FREQ=DAILY\r\nSUMMARY:Skip\r\nEND:VEVENT\r\nEND:VCALENDAR";
  assert.equal(importCalendar(unsupported).events.length, 0);
  assert.equal(importCalendar(unsupported).warnings.length, 1);
});
test("encrypted manual transfer roundtrips and rejects wrong phrase and tampering", async () => {
  const payload = {
    format: "siam-personal",
    version: 1,
    organizer: { notes: [{ id: "n", body: "privado" }] },
  };
  const pass = "frase suficientemente larga";
  const encrypted = await encryptTransfer(payload, pass);
  assert.equal(JSON.stringify(encrypted).includes("privado"), false);
  assert.deepEqual(await decryptTransfer(encrypted, pass), payload);
  await assert.rejects(decryptTransfer(encrypted, "otra frase suficientemente larga"), /frase/);
  const changed = {
    ...encrypted,
    data: (encrypted.data[0] === "A" ? "B" : "A") + encrypted.data.slice(1),
  };
  await assert.rejects(decryptTransfer(changed, pass), /modificado/);
  await assert.rejects(encryptTransfer(payload, "short"), /16/);
});
test("RSS and Atom are plain data with bounded safe links, no scripts or XML entities", () => {
  const rss =
    "<rss><channel><title>News</title><item><title>A &amp; B</title><link>https://example.org/article</link><description>&lt;img src=x onerror=alert(1)&gt;Hello</description></item><item><title>Unsafe</title><link>javascript:alert(1)</link></item></channel></rss>";
  const r = parseFeed(rss, "https://example.org/feed");
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].summary, "Hello");
  assert.equal(r.items[0].title, "A & B");
  const atom =
    '<feed xmlns="http://www.w3.org/2005/Atom"><title>Atom</title><entry><title>Entry</title><link href="/article"/><summary>Text</summary></entry></feed>';
  assert.equal(
    parseFeed(atom, "https://example.org/feed").items[0].url,
    "https://example.org/article",
  );
  assert.throws(
    () =>
      parseFeed(
        '<!DOCTYPE a [<!ENTITY x SYSTEM "file:///etc/passwd">]><rss/>',
        "https://example.org",
      ),
    /XML/,
  );
  assert.throws(() => parseFeed("<html/>", "https://example.org"), /RSS/);
});
test("feed redirects recheck destination policy and enforce size before parsing", async () => {
  let calls = 0;
  await assert.rejects(
    fetchFeed("https://example.org/feed", {
      allowed: (url) => url.startsWith("https://example.org/"),
      fetcher: async () => {
        calls++;
        return new Response(null, {
          status: 302,
          headers: { location: "https://denied.example/feed" },
        });
      },
    }),
    /política/,
  );
  assert.equal(calls, 1);
  await assert.rejects(
    fetchFeed("https://example.org", { fetcher: async () => new Response("a".repeat(1000001)) }),
    /grande/,
  );
});
test("mosaic cells stay separate", () => {
  const cells = splitBounds({ x: 40, y: 80, width: 1200, height: 800 }, 4);
  assert.equal(cells.length, 4);
  assert.ok(cells[2].y > cells[0].y + cells[0].height);
  assert.ok(cells[1].x > cells[0].x + cells[0].width);
});
