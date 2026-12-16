import test from "node:test";
import assert from "node:assert/strict";
import { createVPN, candidates } from "../core/vpn.cjs";

test("missing native VPN client never claims a connection or installs anything", async () => {
  const v = createVPN({
    find: async () => null,
    exec: async () => assert.fail("no executable"),
    trace: async () => assert.fail("no network"),
  });
  assert.equal((await v.command("status")).status, "unavailable");
  assert.equal(v.snapshot().busy, false);
});
test("connected CLI alone or DNS-only mode does not produce a verified tunnel", async () => {
  const v = createVPN({
    find: async () => "/safe/warp-cli",
    exec: async () => "Status update: Connected\n",
    trace: async () => "warp=off\nip=private-test-value\n",
  });
  assert.equal((await v.command("status")).status, "unverified");
  assert.ok(!JSON.stringify(v.snapshot()).includes("private-test-value"));
});
test("disconnected status cannot be mistaken for Connected", async () => {
  const v = createVPN({
    find: async () => "/safe/warp-cli",
    exec: async () => "Status update: Disconnected\n",
    trace: async () => assert.fail("no verification when disconnected"),
  });
  assert.equal((await v.command("status")).status, "disconnected");
});
test("verification expires and does not retain diagnostic IPs", async () => {
  let time = 1000;
  const v = createVPN({
    now: () => time,
    find: async () => "/safe/warp-cli",
    exec: async () => "Status update: Connected\n",
    trace: async () => "warp=on\nip=private-test-value\n",
  });
  const result = await v.command("status");
  assert.equal(result.status, "connected");
  assert.equal(result.busy, false);
  assert.ok(!JSON.stringify(result).includes("private-test-value"));
  time += 60001;
  assert.equal(v.snapshot().status, "unknown");
});
test("connect and disconnect require explicit consent and use only fixed CLI commands", async () => {
  const calls = [];
  const v = createVPN({
    find: async () => "/safe/warp-cli",
    exec: async (file, args) => {
      calls.push([file, args]);
      return "Status update: Disconnected\n";
    },
  });
  await assert.rejects(v.command("connect"), /Confirma/);
  assert.equal(calls.length, 0);
  await v.command("connect", true);
  assert.deepEqual(calls, [
    ["/safe/warp-cli", ["mode", "warp+doh"]],
    ["/safe/warp-cli", ["connect"]],
    ["/safe/warp-cli", ["status"]],
  ]);
  await assert.rejects(v.command("registration delete", true), /inválida/);
  await assert.rejects(v.command("disconnect"), /Confirma/);
  await v.command("disconnect", true);
  assert.deepEqual(calls.at(-2), ["/safe/warp-cli", ["disconnect"]]);
});
test("native and verification failures fail closed and hide raw client output", async () => {
  const v = createVPN({
    find: async () => "/safe/warp-cli",
    exec: async () => {
      throw Error("registration account-id secret");
    },
  });
  assert.equal((await v.command("status")).status, "error");
  assert.ok(!JSON.stringify(v.snapshot()).includes("secret"));
  const w = createVPN({
    find: async () => "/safe/warp-cli",
    exec: async () => "Connected",
    trace: async () => {
      throw Error("network");
    },
  });
  assert.equal((await w.command("status")).status, "unverified");
});
test("native executable overrides require absolute paths", () => {
  assert.throws(() => candidates("linux", { BRUMA_WARP_BINARY: "./warp-cli" }), /absoluta/);
  assert.deepEqual(candidates("linux", {}), ["/usr/bin/warp-cli", "/usr/local/bin/warp-cli"]);
});
