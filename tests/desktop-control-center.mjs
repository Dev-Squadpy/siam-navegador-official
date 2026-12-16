import { readyProfile } from "./desktop-profile.mjs";
import { _electron, expect } from "@playwright/test";
import http from "node:http";
import https from "node:https";
import selfsigned from "selfsigned";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const profile = await mkdtemp(path.join(os.tmpdir(), "siam-center-"));
await readyProfile(profile);
const ext = path.join(profile, "extension");
await mkdir(ext);
await writeFile(
  path.join(ext, "manifest.json"),
  JSON.stringify({
    manifest_version: 3,
    name: "Siam fixture",
    version: "1.0",
    content_scripts: [
      { matches: ["http://127.0.0.1/*"], js: ["content.js"], run_at: "document_end" },
    ],
  }),
);
await writeFile(
  path.join(ext, "content.js"),
  'document.documentElement.dataset.extensionLoaded="yes";',
);
const server = http.createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end(
    '<title>Control center fixture</title><article><h1>Evidence page</h1><p>A local fixture for tab sessions, sharing and explicit agent reads.</p></article><input type="text"><input type="password"><button id="target" onclick="document.body.dataset.clicked=\'yes\'">Test target</button>',
  );
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;
const tls = await selfsigned.generate([{ name: "commonName", value: "Siam local test" }], {
  algorithm: "sha256",
  extensions: [{ name: "subjectAltName", altNames: [{ type: 7, ip: "127.0.0.1" }] }],
});
const secureServer = https.createServer({ key: tls.private, cert: tls.cert }, (req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end(
    `<title>Secure login fixture</title><form action="${req.url === "/cross" ? "https://other.invalid/" : "/submit"}" onsubmit="document.body.dataset.submitted='yes';return false"><input name="username" type="text" autocomplete="username"><input name="password" type="password"><button>Submit</button></form>`,
  );
});
await new Promise((r) => secureServer.listen(0, "127.0.0.1", r));
const secureOrigin = `https://127.0.0.1:${secureServer.address().port}`;
let app;
try {
  app = await _electron.launch({
    ...(process.env.BRUMA_EXECUTABLE
      ? { executablePath: path.resolve(process.env.BRUMA_EXECUTABLE) }
      : {}),
    args: [
      ...(process.env.BRUMA_EXECUTABLE ? [] : ["."]),
      ...(process.platform === "linux" && !process.env.DISPLAY
        ? ["--ozone-platform=headless"]
        : []),
    ],
    env: { ...process.env, BRUMA_DATA_DIR: profile },
  });
  const page = await app.firstWindow();
  await page.waitForFunction(() => !!window.bruma);
  const cmd = (a, d) => page.evaluate(([a, d]) => window.bruma.invoke(a, d), [a, d]);
  const loaded = () =>
    expect
      .poll(async () => {
        const s = await cmd("state");
        return (
          s.tabs.find((t) => t.id === s.activeId)?.loading === false &&
          s.tabs.find((t) => t.id === s.activeId)?.title === "Control center fixture"
        );
      })
      .toBe(true);
  await cmd("navigate", origin + "/one");
  await loaded();
  let s = await cmd("state");
  const first = s.activeId;
  await cmd("tab-properties", { id: first, group: "Work", pinned: true });
  await cmd("new-tab");
  await cmd("navigate", origin + "/two");
  await loaded();
  s = await cmd("state");
  const second = s.activeId;
  await cmd("periodic-reload", { id: second, seconds: 30 });
  expect((await cmd("state")).tabs.find((t) => t.id === second).reloadSeconds).toBe(30);
  await cmd("save-session", "Project");
  s = await cmd("state");
  expect(s.organizer.sessions[0].tabs.length).toBe(2);
  await expect(cmd("close-tab", first)).rejects.toThrow(/Desfija/);
  expect((await cmd("state")).tabs.some((t) => t.id === first)).toBe(true);
  await cmd("close-tab", second);
  await cmd("reopen-tab");
  await loaded();
  expect((await cmd("state")).tabs.length).toBe(2);
  await cmd("restore-session", s.organizer.sessions[0].id);
  await loaded();
  expect((await cmd("state")).tabs.length).toBe(4);
  await cmd("settings", { tabMode: "tree" });
  expect((await cmd("state")).settings.tabLayout).toBe("vertical");
  await cmd("vault-create", { mode: "passphrase", pass: "native test correct horse phrase" });
  const preview = await cmd("vault-preview", {
    csv: `name,url,username,password\nFixture,${origin}/login,ana,test-secret-unique`,
    profile: "Chrome Personal",
  });
  await cmd("vault-apply", { ticket: preview.ticket });
  s = await cmd("state");
  const entry = s.vault.entries[0];
  expect(entry.password).toBeUndefined();
  expect(await cmd("vault-reveal", { id: entry.id })).toBe("test-secret-unique");
  expect(
    (await readFile(path.join(profile, "vault.json"), "utf8")).includes("test-secret-unique"),
  ).toBe(false);
  await expect(cmd("vault-fill", { id: entry.id })).rejects.toThrow(/HTTPS/);
  await app.evaluate(
    ({ session }, cert) =>
      session
        .fromPartition("persist:bruma-web")
        .setCertificateVerifyProc((request, callback) =>
          callback(
            request.hostname === "127.0.0.1" && request.certificate.data.trim() === cert.trim()
              ? 0
              : -3,
          ),
        ),
    tls.cert,
  );
  const securePreview = await cmd("vault-preview", {
    csv: `url,username,password\n${secureOrigin}/login,ana,https-only-secret`,
    profile: "Secure",
  });
  await cmd("vault-apply", { ticket: securePreview.ticket });
  const secureId = (await cmd("state")).vault.entries.find((e) => e.origin === secureOrigin).id;
  await cmd("navigate", secureOrigin + "/login");
  await expect
    .poll(async () => {
      const s = await cmd("state");
      return s.tabs.find((t) => t.id === s.activeId)?.title;
    })
    .toBe("Secure login fixture");
  await cmd("vault-fill", { id: secureId });
  const readLogin = () =>
    app.evaluate(
      ({ webContents }, url) =>
        webContents
          .getAllWebContents()
          .find((w) => w.getURL() === url)
          .executeJavaScript(
            `({user:document.querySelector('[name="username"]').value,pass:document.querySelector('[name="password"]').value,submitted:document.body.dataset.submitted||""})`,
          ),
      secureOrigin + "/login",
    );
  expect(await readLogin()).toEqual({ user: "ana", pass: "https-only-secret", submitted: "" });
  await cmd("navigate", secureOrigin + "/cross");
  await expect
    .poll(async () => {
      const s = await cmd("state");
      return s.tabs.find((t) => t.id === s.activeId)?.loading;
    })
    .toBe(false);
  await expect(cmd("vault-fill", { id: secureId })).rejects.toThrow(/otro origen/);
  await cmd("navigate", origin + "/two");
  await loaded();
  await cmd("vault-lock");
  await expect(cmd("vault-reveal", { id: entry.id })).rejects.toThrow(/Desbloquea/);
  await app.evaluate(({ dialog }, ext) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [ext] });
  }, ext);
  const review = await cmd("extensions-prepare");
  await cmd("extensions-install", { ticket: review.ticket });
  await loaded();
  const content = async (expression) =>
    app.evaluate(
      ({ webContents }, { url, expression }) =>
        webContents
          .getAllWebContents()
          .find((w) => w.getURL() === url)
          .executeJavaScript(expression),
      { url: s.tabs.find((t) => t.id === s.activeId)?.url || origin + "/two", expression },
    );
  await expect.poll(() => content("document.documentElement.dataset.extensionLoaded")).toBe("yes");
  expect(await content("typeof window.bruma")).toBe("undefined");
  await cmd("agent-read-proposal");
  s = await cmd("state");
  const proposal = s.proposals[0];
  expect(proposal.action.type).toBe("read-page");
  await cmd("decide-action", { id: proposal.id, approve: true });
  expect((await cmd("state")).lastAgentRead.text).toContain("Evidence page");
  await cmd("agent-read-proposal");
  await cmd("agents-pause", true);
  expect((await cmd("state")).proposals.length).toBe(0);
  await expect(cmd("agent-read-proposal")).rejects.toThrow(/pausados/);
  await cmd("agents-pause", false);
  const evidence = await cmd("verify-source", origin + "/one");
  expect(evidence.sha256).toMatch(/^[a-f0-9]{64}$/);
  expect(evidence.notice).toContain("No certifica");
  await cmd("sharing-start", { scope: "tab", consent: true, allowControl: false, port: 0 });
  s = await cmd("state");
  expect(s.sharing.active).toBe(true);
  expect(s.vault.locked).toBe(true);
  await expect(cmd("vault-unlock", { pass: "native test correct horse phrase" })).rejects.toThrow(
    /Detén compartir/,
  );
  // Verify the ephemeral certificate fingerprint, then use that exact certificate as the local CA.
  const link = new URL(s.sharing.urls[0]);
  const cert = await new Promise((resolve, reject) => {
    const r = https.request(
      { hostname: "127.0.0.1", port: s.sharing.port, path: "/status", rejectUnauthorized: false },
      (res) => {
        const peer = res.socket.getPeerCertificate();
        expect(peer.fingerprint256).toBe(s.sharing.fingerprint);
        resolve(
          "-----BEGIN CERTIFICATE-----\n" +
            peer.raw
              .toString("base64")
              .match(/.{1,64}/g)
              .join("\n") +
            "\n-----END CERTIFICATE-----",
        );
        res.resume();
      },
    );
    r.on("error", reject);
    r.end();
  });
  const frame = await new Promise((resolve, reject) => {
    const r = https.get(
      {
        hostname: "127.0.0.1",
        port: s.sharing.port,
        path: "/frame",
        ca: cert,
        headers: { Authorization: `Bearer ${link.hash.slice(1)}` },
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve({ status: res.statusCode, data: Buffer.concat(chunks) }));
      },
    );
    r.on("error", reject);
  });
  expect(frame.status).toBe(200);
  expect(frame.data[0]).toBe(255);
  expect(frame.data[1]).toBe(216);
  await cmd("sharing-stop");
  expect((await cmd("state")).sharing.active).toBe(false);
  await cmd("vault-unlock", { pass: "native test correct horse phrase" });
  await cmd("new-tab", { private: true });
  expect((await cmd("state")).vault.locked).toBe(true);
  await expect(cmd("extensions-prepare")).rejects.toThrow(/normal/);
  await expect(cmd("sharing-start", { scope: "tab", consent: true })).rejects.toThrow(/normal/);
  console.log(
    "PASS: named sessions, protected pins, tree mode, periodic reload, encrypted native vault, real extension injection + isolated bridge, approved agent reading + revocation, source evidence, authenticated JPEG sharing and private-mode boundaries.",
  );
} finally {
  await app?.close();
  secureServer.closeAllConnections();
  await new Promise((r) => secureServer.close(r));
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
}
