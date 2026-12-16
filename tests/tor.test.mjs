import test from "node:test";
import assert from "node:assert/strict";
import { torOptions, proxyConfig, hardenTor } from "../core/tor.cjs";

test("Tor accepts only explicit mode, managed/external source and loopback port", () => {
  assert.deepEqual(torOptions([]), { enabled: false });
  assert.deepEqual(torOptions(["--bruma-tor"]), { enabled: true, source: "managed", port: 9152 });
  assert.deepEqual(torOptions(["--bruma-tor", "--bruma-tor-source=external"]), {
    enabled: true,
    source: "external",
    port: 9050,
  });
  for (const value of ["0", "65536", "localhost:9050", "9050;DIRECT", "1.2", "-1", ""]) {
    assert.throws(() => torOptions(["--bruma-tor", `--bruma-tor-port=${value}`]));
  }
  assert.throws(() => torOptions(["--bruma-tor", "--bruma-tor-source=remote"]));
  for (const value of [0, -1, 65536, "9050", NaN]) assert.throws(() => proxyConfig(value));
});
test("Tor startup disables local resolution, direct WebRTC UDP and QUIC; no DIRECT fallback", () => {
  const switches = new Map();
  hardenTor({ appendSwitch: (key, value) => switches.set(key, value) }, 9050);
  assert.equal(switches.get("proxy-server"), "socks5://127.0.0.1:9050");
  assert.equal(switches.get("proxy-bypass-list"), "<-loopback>");
  assert.equal(switches.get("host-resolver-rules"), "MAP * ~NOTFOUND , EXCLUDE 127.0.0.1");
  assert.equal(switches.get("force-webrtc-ip-handling-policy"), "disable_non_proxied_udp");
  assert.ok(switches.has("disable-quic"));
  assert.ok(!proxyConfig(9050).proxyRules.includes("direct"));
});

test("managed Tor lifecycle handles split bootstrap lines, stops and reports unexpected exits", async () => {
  const { startTor } = await import("../core/tor.cjs");
  const { spawn } = await import("node:child_process");
  const { mkdtemp, writeFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const directory = await mkdtemp(path.join(tmpdir(), "bruma-tor-lifecycle-"));
  const fixture = path.join(directory, "fixture.cjs");
  let processHandle;
  try {
    await writeFile(
      fixture,
      'process.stdout.write("Bootstrapped 25%\\nBootstr"); setTimeout(() => process.stdout.write("apped 100%: Done\\n"), 20); setInterval(() => {}, 1000);',
    );
    const progress = [],
      exits = [];
    processHandle = await startTor({
      directory,
      port: 9152,
      onProgress: (p) => progress.push(p),
      onExit: () => exits.push(true),
      spawnProcess: (binary, args, options) => {
        assert.equal(binary, "tor");
        assert.ok(args.includes("127.0.0.1:9152"));
        assert.equal(args[args.indexOf("--ControlPort") + 1], "0");
        return spawn(process.execPath, [fixture], options);
      },
    });
    await processHandle.ready;
    assert.deepEqual(progress, [25, 100]);
    await processHandle.stop();
    assert.equal(exits.length, 0);
    processHandle = await startTor({
      directory,
      port: 9152,
      onExit: () => exits.push(true),
      spawnProcess: (_binary, _args, options) => spawn(process.execPath, [fixture], options),
    });
    await processHandle.ready;
    processHandle.child.kill();
    await new Promise((r) => processHandle.child.once("exit", r));
    assert.equal(exits.length, 1);
    processHandle = await startTor({
      directory,
      port: 9152,
      binary: path.join(directory, "missing-executable"),
    });
    await assert.rejects(processHandle.ready, /No se pudo iniciar Tor/);
    processHandle = await startTor({
      directory,
      port: 9152,
      timeout: 100,
      spawnProcess: (_binary, _args, options) =>
        spawn(process.execPath, ["-e", "setInterval(()=>{},1000)"], options),
    });
    await assert.rejects(processHandle.ready, /tardó demasiado/);
    await processHandle.stop();
  } finally {
    await processHandle?.stop();
    await rm(directory, { recursive: true, force: true });
  }
});
