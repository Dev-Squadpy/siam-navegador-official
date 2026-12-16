import { _electron as electron, expect } from "@playwright/test";
import http from "node:http";
import net from "node:net";
import { mkdtemp, rm, readFile, access } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const base = await mkdtemp(path.join(os.tmpdir(), "bruma-tor-test-"));
const requests = [],
  targets = [],
  sockets = new Set();
const server = http.createServer((req, res) => {
  requests.push(req.url);
  res.setHeader("Content-Type", "text/html");
  res.end(`<title>Tor fixture</title><h1>Through SOCKS</h1><img src="/pixel">`);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const socks = net.createServer((socket) => {
  sockets.add(socket);
  socket.on("close", () => sockets.delete(socket));
  socket.on("error", () => {});
  let buffer = Buffer.alloc(0),
    stage = "greeting";
  const consume = (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    if (stage === "greeting") {
      if (buffer.length < 2 || buffer.length < 2 + buffer[1]) return;
      buffer = buffer.subarray(2 + buffer[1]);
      socket.write(Buffer.from([5, 0]));
      stage = "request";
    }
    if (stage !== "request" || buffer.length < 5) return;
    const size = buffer[3] === 3 ? buffer[4] : buffer[3] === 1 ? 4 : 16;
    const offset = buffer[3] === 3 ? 5 : 4;
    if (buffer.length < offset + size + 2) return;
    const host =
      buffer[3] === 3
        ? buffer.subarray(offset, offset + size).toString()
        : [...buffer.subarray(offset, offset + size)].join(".");
    targets.push(host);
    const remaining = buffer.subarray(offset + size + 2);
    stage = "relay";
    socket.removeListener("data", consume);
    const upstream = net.connect(server.address().port, "127.0.0.1", () => {
      socket.write(Buffer.from([5, 0, 0, 1, 127, 0, 0, 1, 0, 0]));
      if (remaining.length) upstream.write(remaining);
      socket.pipe(upstream).pipe(socket);
    });
    upstream.on("error", () => socket.destroy());
    socket.on("close", () => upstream.destroy());
  };
  socket.on("data", consume);
});
await new Promise((r) => socks.listen(0, "127.0.0.1", r));
let app, torPath;
try {
  // Normal-profile content must never be loaded by the temporary Tor process.
  const { writeFile } = await import("node:fs/promises");
  await writeFile(
    path.join(base, "preferences.json"),
    JSON.stringify({ version: 2, bookmarks: [{ title: "secret" }] }),
  );
  const binary = process.env.BRUMA_EXECUTABLE;
  app = await electron.launch({
    ...(binary ? { executablePath: path.resolve(binary) } : {}),
    args: [
      ...(!binary ? ["."] : []),
      "--bruma-tor",
      "--bruma-tor-source=external",
      `--bruma-tor-port=${socks.address().port}`,
      ...(process.platform === "linux" && !process.env.DISPLAY
        ? ["--ozone-platform=headless"]
        : []),
    ],
    env: { ...process.env, BRUMA_DATA_DIR: base },
  });
  const page = await app.firstWindow();
  await page.waitForFunction(() => !!window.bruma);
  const command = (action, data) =>
    page.evaluate(([a, d]) => window.bruma.invoke(a, d), [action, data]);
  await expect.poll(async () => (await command("state")).tor.status).toBe("blocked");
  expect((await command("state")).bookmarks).toHaveLength(0);
  expect((await command("state")).tabs[0].private).toBe(true);
  await expect(command("navigate", "http://fixture.invalid/")).rejects.toThrow(/Tor no está listo/);
  await expect(command("network", "example.com")).rejects.toThrow(/desactivada/);
  await expect(command("assistant", "hello")).rejects.toThrow(/desactivada/);
  await expect(command("open-identity", "default")).rejects.toThrow(/desactivada/);
  torPath = await app.evaluate(({ app }) => app.getPath("userData"));
  expect(torPath).not.toBe(base);
  // Controlled verdict only: this test does not claim access to the live Tor network.
  await app.evaluate(({ session }) => {
    session.fromPartition("tor-verification").fetch = async () => new Response('{"IsTor":false}');
  });
  await command("connect-tor");
  expect((await command("state")).tor.status).toBe("blocked");
  await app.evaluate(({ session }) => {
    session.fromPartition("tor-verification").fetch = async () => new Response('{"IsTor":true}');
  });
  await command("connect-tor");
  expect((await command("state")).tor.status).toBe("ready");
  await page.getByRole("button", { name: "Opciones del navegador" }).click();
  await page.getByRole("button", { name: "Privacidad", exact: true }).click();
  await page.getByRole("button", { name: "Red y Tor", exact: true }).click();
  await expect(page.getByText("Tor conectado", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Consultar DNS" })).toBeDisabled();
  await page.getByLabel("Cerrar panel").click();
  await command("settings", { historyDays: 90, restoreTabs: true, assistantEnabled: true });
  expect((await command("state")).settings.historyDays).toBe(0);
  expect((await command("state")).settings.restoreTabs).toBe(false);
  expect((await command("state")).settings.assistantEnabled).toBe(false);
  await command("navigate", "http://fixture.invalid/page");
  await expect.poll(() => targets.includes("fixture.invalid")).toBe(true);
  await expect.poll(() => requests.includes("/pixel")).toBe(true);
  expect((await command("state")).history).toHaveLength(0);
  // Chromium must route literal loopback through SOCKS too.
  const before = targets.length;
  await command("new-tab");
  await command("navigate", `http://127.0.0.1:${server.address().port}/loopback`);
  await expect.poll(() => targets.length).toBeGreaterThan(before);
  await expect.poll(() => targets.includes("127.0.0.1")).toBe(true);
  await expect.poll(() => requests.includes("/loopback")).toBe(true);
  // Shut proxy down while the actual HTTP destination remains reachable.
  for (const socket of sockets) socket.destroy();
  await new Promise((r) => socks.close(r));
  const hits = requests.length;
  await command("navigate", `http://127.0.0.1:${server.address().port}/must-not-go-direct`);
  await expect
    .poll(async () => {
      const s = await command("state");
      return s.tabs.find((t) => t.id === s.activeId)?.error || "";
    })
    .not.toBe("");
  expect(requests.length).toBe(hits);
  await command("connect-tor"); // fake positive verdict does not restore the absent SOCKS transport
  await command("navigate", "http://fixture.invalid/no-proxy");
  await expect.poll(async () => (await command("state")).tabs.at(-1).error).not.toBe("");
  expect(requests.length).toBe(hits);
  expect(JSON.parse(await readFile(path.join(base, "preferences.json"), "utf8"))).toEqual({
    version: 2,
    bookmarks: [{ title: "secret" }],
  });
  console.log(
    "PASS: temporary Tor profile, blocked/negative verdict, SOCKS remote hostname and subresource routing, loopback proxying, no DIRECT fallback after outage, disabled DNS/AI, no history/restore.",
  );
} finally {
  if (app) await app.close();
  for (const socket of sockets) socket.destroy();
  if (socks.listening) await new Promise((r) => socks.close(r));
  await new Promise((r) => server.close(r));
  await rm(base, { recursive: true, force: true });
  if (torPath) await rm(torPath, { recursive: true, force: true });
}
