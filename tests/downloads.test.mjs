import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFile, rm } from "node:fs/promises";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { createDownloads, safeFilename } from "../electron/downloads.cjs";
class Item extends EventEmitter {
  getURL() {
    return "https://example.com/download";
  }
  getFilename() {
    return "../../report.txt";
  }
  getTotalBytes() {
    return 10;
  }
  getReceivedBytes() {
    return 5;
  }
  pause() {
    this.paused = true;
  }
  resume() {
    this.resumed = true;
  }
  cancel() {
    this.cancelled = true;
    this.emit("done", {}, "cancelled");
  }
  setSavePath(value) {
    this.savePath = value;
  }
}
const tick = () => new Promise((resolve) => setImmediate(resolve));
test("download requires confirmation before choosing a path or resuming", async () => {
  let decide;
  const downloads = createDownloads({
    dialog: { showSaveDialog: () => new Promise((r) => (decide = r)) },
    getWindow: () => null,
    getDirectory: () => "/tmp",
    onChange() {},
  });
  const item = new Item();
  downloads.handle(
    {
      preventDefault() {
        assert.fail();
      },
    },
    item,
    { id: "normal", private: false },
  );
  assert.equal(item.paused, true);
  assert.equal(item.resumed, undefined);
  assert.equal(item.savePath, undefined);
  decide({ canceled: false, filePath: "/tmp/report.txt" });
  await tick();
  assert.equal(item.savePath, "/tmp/report.txt");
  assert.equal(item.resumed, true);
  item.emit("updated", {}, "progressing");
  assert.equal(downloads.list()[0].received, 5);
  item.emit("done", {}, "completed");
  assert.equal(downloads.list()[0].status, "completed");
  downloads.clearCompleted();
  assert.deepEqual(downloads.list(), []);
});
test("closing a private tab cancels downloads and late dialog approval cannot resume them", async () => {
  let decide;
  const downloads = createDownloads({
    dialog: { showSaveDialog: () => new Promise((r) => (decide = r)) },
    getWindow: () => null,
    getDirectory: () => "/tmp",
    onChange() {},
  });
  const item = new Item();
  downloads.handle({ preventDefault() {} }, item, { id: "private", private: true });
  downloads.clearPrivate("private");
  decide({ canceled: false, filePath: "/tmp/report.txt" });
  await tick();
  assert.equal(item.cancelled, true);
  assert.equal(item.resumed, undefined);
  assert.deepEqual(downloads.list(), []);
});
test("unowned downloads are rejected and dialog failures cancel safely", async () => {
  let rejected = false;
  const downloads = createDownloads({
    dialog: {
      showSaveDialog: async () => {
        throw Error("closed");
      },
    },
    getWindow: () => null,
    getDirectory: () => "/tmp",
    onChange() {},
  });
  downloads.handle(
    {
      preventDefault() {
        rejected = true;
      },
    },
    new Item(),
    null,
  );
  assert.equal(rejected, true);
  const item = new Item();
  downloads.handle({ preventDefault() {} }, item, { id: "normal" });
  await tick();
  assert.equal(item.cancelled, true);
  assert.equal(safeFilename("..\\..\\test.txt"), "test.txt");
  assert.equal(safeFilename("../a\u001b.txt"), "a_.txt");
  assert.equal(safeFilename("../.."), "descarga");
  assert.equal(safeFilename("CON.txt"), "_CON.txt");
});

test(
  "captured downloads choose their internal path synchronously and ignore late progress events",
  { timeout: 5000 },
  async () => {
    let release;
    const importing = new Promise((resolve) => {
      release = resolve;
    });
    let imported;
    let ready;
    const finished = new Promise((resolve) => {
      ready = resolve;
    });
    const downloads = createDownloads({
      dialog: {
        showSaveDialog() {
          assert.fail("capture must not open a save dialog");
        },
      },
      getWindow: () => null,
      getDirectory: () => "/tmp",
      getCapture: () => true,
      onChange() {
        if (downloads.list()[0]?.status === "ready") ready();
      },
      stageSource: async (file) => {
        imported = await readFile(file, "utf8");
        await importing;
      },
    });
    const item = new Item();
    downloads.handle(
      {
        preventDefault() {
          assert.fail();
        },
      },
      item,
      { id: "normal", private: false },
    );
    assert.ok(path.isAbsolute(item.savePath));
    assert.equal(item.paused, undefined);
    assert.equal(item.resumed, undefined);
    const done = new Promise((resolve) => item.once("done", resolve));
    try {
      writeFileSync(item.savePath, "tiny response");
      item.emit("done", {}, "completed");
      await done;
      item.emit("updated", {}, "progressing");
      assert.equal(downloads.list()[0].status, "completed");
      release();
      await finished;
      assert.equal(imported, "tiny response");
      assert.equal(downloads.list()[0].status, "ready");
      item.emit("updated", {}, "progressing");
      assert.equal(downloads.list()[0].status, "ready");
    } finally {
      release();
      await rm(path.dirname(item.savePath), { recursive: true, force: true });
    }
  },
);
