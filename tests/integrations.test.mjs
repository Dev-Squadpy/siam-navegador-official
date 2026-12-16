import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, rm, mkdir, symlink } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { DatabaseSync } from "node:sqlite";
import { createMolly, endpoint } from "../core/molly.cjs";
import { createBrowserImporter } from "../core/browser-import.cjs";
import { cleanAppearance } from "../core/appearance.mjs";
import { cleanPersonalization, cleanThemeMod } from "../core/personalization.mjs";
import { resolverOptions } from "../core/privacy.cjs";
import { cleanSnapshot, extract } from "../core/extraction.cjs";

test("appearance accepts only bounded local surfaces and widgets; themes cannot change DNS", () => {
  const s = cleanPersonalization({
    homeWidgets: ["notes", "unknown", "notes"],
    sidebarWidth: 900,
    sidebarMode: "edge",
    widgetOpacity: -2,
    surfaceStyles: {
      page: {
        mode: "animated",
        color: "red;url(x)",
        secondary: "#123456",
        speed: 1,
        image: "https://example.org/x.gif",
      },
      widget: { mode: "image", image: "data:image/svg+xml;base64,PHN2Zz4=" },
    },
  });
  assert.deepEqual(s.homeWidgets, ["notes"]);
  assert.equal(s.sidebarWidth, 420);
  assert.equal(s.widgetOpacity, 0);
  assert.equal(s.surfaceStyles.page.color, "#8b5cf6");
  assert.equal(s.surfaceStyles.page.speed, 4);
  assert.equal(s.surfaceStyles.page.image, "");
  assert.equal(s.surfaceStyles.widget.image, "");
  assert.deepEqual(cleanAppearance().homeWidgets, []);
  assert.throws(() =>
    cleanThemeMod({ format: "siam-theme", version: 1, appearance: { secureDNS: "cloudflare" } }),
  );
  assert.equal(resolverOptions("cloudflare").secureDnsMode, "secure");
  assert.equal(resolverOptions("quad9").secureDnsServers[0], "https://dns.quad9.net/dns-query");
  assert.deepEqual(resolverOptions("quad9", true), {
    enableBuiltInResolver: false,
    secureDnsMode: "off",
  });
  assert.throws(() => resolverOptions("arbitrary"));
});
test("Molly routes only authorized providers, keeps independent SQLite memory and never persists API keys", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "siam-molly-"));
  const database = path.join(dir, "molly.sqlite");
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url, body: options.body ? JSON.parse(options.body) : null });
    if (url.includes(":19991")) return new Response("", { status: 429 });
    return new Response(
      JSON.stringify(
        url.endsWith("/api/chat")
          ? { message: { content: "Respuesta local" } }
          : { choices: [{ message: { content: "Respuesta con citas https://example.org" } }] },
      ),
    );
  };
  let engine = createMolly({ database, fetcher });
  try {
    engine.saveProvider({
      kind: "g4f",
      name: "Gateway de prueba",
      endpoint: "http://127.0.0.1:19991/v1",
      model: "auto",
      key: "fixture-secret-only-in-ram",
    });
    const first = engine.snapshot().providers[0];
    engine.saveProvider({
      kind: "openai",
      name: "Respaldo de prueba",
      endpoint: "http://127.0.0.1:19992/v1",
      model: "fixture-model",
    });
    const document = engine.addDocument({
      title: "Referencia",
      url: "https://example.org",
      content: "Datos para comparar",
    }).documents[0];
    await assert.rejects(engine.chat({ text: "Hola", mode: "private" }), /solo admite Ollama/);
    assert.equal(calls.length, 0);
    const answer = await engine.chat({
      text: "Compara",
      allowExternal: true,
      remember: true,
      documents: [document.id],
    });
    assert.equal(answer.provider, "Respaldo de prueba");
    assert.equal(calls.length, 2);
    assert.ok(calls[1].body.messages.at(-1).content.includes("Datos para comparar"));
    engine.saveProvider({
      kind: "ollama",
      name: "Local de prueba",
      endpoint: "http://127.0.0.1:19993",
      model: "local",
    });
    const before = calls.length;
    const local = await engine.chat({
      text: "Privado",
      mode: "private",
      chatId: answer.chatId,
      remember: true,
      documents: [document.id],
      context: [{ content: "NO COMPARTIR", url: "https://private.invalid" }],
    });
    assert.equal(local.saved, false);
    assert.equal(calls.length, before + 1);
    assert.equal(calls.at(-1).body.messages.length, 2);
    assert.equal(calls.at(-1).body.messages.at(-1).content, "Privado");
    assert.equal(engine.search("comparar").length, 1);
    assert.equal(engine.history(answer.chatId).length, 2);
    engine.close();
    assert.equal(
      (await readFile(database)).includes(Buffer.from("fixture-secret-only-in-ram")),
      false,
    );
    engine = createMolly({ database, fetcher });
    assert.equal(engine.snapshot().chats.length, 1);
    assert.equal(engine.snapshot().providers.find((p) => p.id === first.id).hasKey, false);
    assert.equal(engine.snapshot().documents.length, 1);
    engine.deleteChat(answer.chatId);
    engine.deleteDocument(document.id);
    assert.equal(engine.snapshot().chats.length, 0);
    assert.throws(() => endpoint("http://example.org/v1"));
    assert.throws(() => endpoint("https://user:pass@example.org/v1"));
    assert.throws(() => endpoint("https://192.168.1.1/v1"));
  } finally {
    engine.close();
    await rm(dir, { recursive: true, force: true });
  }
});
test("browser imports keep source profiles separate, handle real Chromium timestamps, hide secrets and reject expired or foreign selections", async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "siam-import-"));
  const stamp = Date.now() - 86400000;
  try {
    for (const name of ["Default", "Profile 1"]) {
      const dir = path.join(root, name);
      await mkdir(dir);
      await writeFile(
        path.join(dir, "Bookmarks"),
        JSON.stringify({
          roots: {
            bookmark_bar: {
              name: "Barra",
              children: [
                { name: "Documento", url: `https://example.org/${name.replaceAll(" ", "")}` },
                { name: "No", url: "javascript:alert(1)" },
              ],
            },
          },
        }),
      );
      const db = new DatabaseSync(path.join(dir, "History"));
      db.exec("CREATE TABLE urls(url TEXT,title TEXT,last_visit_time INTEGER)");
      db.prepare("INSERT INTO urls VALUES(?,?,?)").run(
        `https://example.org/${name.replaceAll(" ", "")}`,
        name,
        (BigInt(stamp) + 11644473600000n) * 1000n,
      );
      db.close();
    }
    const importer = createBrowserImporter({ roots: [["Chrome", root, "chromium"]] });
    const profiles = await importer.discover();
    assert.equal(profiles.length, 2);
    assert.equal("directory" in profiles[0], false);
    const preview = await importer.preview({
      profiles: profiles.map((p) => p.id),
      types: ["bookmark", "history"],
      passwordFiles: [
        {
          profile: "Trabajo",
          csv: "name,url,username,password\nEjemplo,https://example.org,user,fixture-password",
        },
        {
          profile: "Personal",
          csv: "name,url,username,password\nEjemplo,https://example.org,user,fixture-other",
        },
      ],
    });
    assert.equal(preview.rows.filter((r) => r.kind === "bookmark").length, 2);
    assert.equal(preview.rows.filter((r) => r.kind === "history").length, 2);
    assert.equal(preview.rows.find((r) => r.kind === "history").visitedAt, stamp);
    assert.equal(preview.rows.filter((r) => r.kind === "password").length, 2);
    assert.equal(JSON.stringify(preview).includes("fixture-password"), false);
    const row = preview.rows.find((r) => r.kind === "password");
    assert.equal(importer.selection(preview.ticket, [row.id]).length, 1);
    assert.throws(() => importer.selection(preview.ticket, ["foreign"]));
    importer.cancel(preview.ticket);
    assert.throws(() => importer.selection(preview.ticket, []));
    const outside = path.join(root, "outside.json");
    await writeFile(
      outside,
      JSON.stringify({
        roots: { bar: { children: [{ name: "Outside", url: "https://outside.invalid" }] } },
      }),
    );
    await t.test("rejects bookmark files symlinked outside the profile", async (t) => {
      await rm(path.join(root, "Default", "Bookmarks"));
      try {
        await symlink(outside, path.join(root, "Default", "Bookmarks"));
      } catch (error) {
        if (process.platform === "win32" && error.code === "EPERM") {
          t.skip("Windows requires Developer Mode or symlink privilege for this fixture");
          return;
        }
        throw error;
      }
      const safe = await importer.preview({
        profiles: [profiles.find((p) => p.label.endsWith("Default")).id],
        types: ["bookmark"],
      });
      assert.equal(safe.rows.length, 0);
      assert.equal(safe.errors.length, 1);
    });
    importer.close();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test("snapshots remove credentials, forms, executable content and hidden data without executing scripts", () => {
  const s = cleanSnapshot(
    '<main><h1>Visible</h1><form><p>account secret</p><input value="password"></form><div hidden>hidden secret</div><div style="display:none">hidden inline secret</div><script>globalThis.bad=true</script><p onclick="evil()">Texto</p></main>',
  );
  assert.ok(s.content.includes("Visible"));
  assert.ok(!s.html.includes("password"));
  assert.ok(!s.html.includes("hidden secret"));
  assert.ok(!s.html.includes("hidden inline secret"));
  assert.ok(!s.html.includes("onclick"));
  assert.ok(!s.html.includes("<script"));
});
test(
  "installed Scrapling extracts CSS and XPath and generates clean Markdown",
  { skip: !process.env.SIAM_PYTHON },
  async () => {
    const html =
      '<main><h1>Prueba real</h1><a href="/next">Siguiente</a><form><input value="secreto"></form></main>';
    const css = await extract({
      html,
      selector: "h1::text",
      mode: "css",
      url: "https://example.org",
    });
    assert.equal(css.engine, "Scrapling");
    assert.equal(css.rows[0].text, "Prueba real");
    assert.ok(css.markdown.includes("Prueba real"));
    assert.ok(!css.markdown.includes("secreto"));
    const xpath = await extract({
      html,
      selector: "//a",
      mode: "xpath",
      url: "https://example.org",
    });
    assert.equal(xpath.rows[0].href, "https://example.org/next");
  },
);
