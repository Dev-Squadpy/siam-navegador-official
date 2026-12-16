const path = require("node:path");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const fsSync = require("node:fs");
const os = require("node:os");
function safeFilename(name) {
  const filename = path
    .basename(String(name).replace(/\\/g, "/"))
    .replace(/[\x00-\x1f\x7f<>:"|?*\u202a-\u202e\u2066-\u2069]/g, "_")
    .slice(0, 180)
    .replace(/[. ]+$/g, "");
  if (!filename) return "descarga";
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(filename) ? `_${filename}` : filename;
}
function createDownloads({
  dialog,
  getWindow,
  getDirectory,
  onChange,
  getCapture,
  offerConversion,
  stageSource,
}) {
  const entries = [],
    items = new Map();
  let prompts = 0;
  return {
    list: () => entries.map(({ tabId, ...entry }) => ({ ...entry })),
    cancel(id) {
      items.get(id)?.cancel();
    },
    clearPrivate(tabId) {
      for (let i = entries.length - 1; i >= 0; i--) {
        if (entries[i].private && entries[i].tabId === tabId) {
          items.get(entries[i].id)?.cancel();
          entries.splice(i, 1);
        }
      }
      onChange();
    },
    clearCompleted() {
      for (let i = entries.length - 1; i >= 0; i--)
        if (!items.has(entries[i].id)) entries.splice(i, 1);
      onChange();
    },
    handle(event, item, tab) {
      if (!tab || !/^https?:\/\//.test(item.getURL()) || prompts >= 3 || entries.length >= 100) {
        event.preventDefault();
        return;
      }
      let capture = !tab.private && getCapture?.() === true;
      if (!tab.private && !capture && offerConversion) {
        let choice;
        try {
          choice = offerConversion(safeFilename(item.getFilename()), item.getTotalBytes());
        } catch {
          choice = "cancel";
        }
        if (choice === "cancel") {
          event.preventDefault();
          return;
        }
        capture = choice === "convert";
      }
      let staging;
      if (capture) {
        // Electron only supports setSavePath inside will-download. Preparing the
        // internal destination synchronously also avoids pausing a tiny download
        // whose response may have finished before an async directory is ready.
        try {
          staging = fsSync.mkdtempSync(path.join(os.tmpdir(), "siam-download-"));
          item.setSavePath(path.join(staging, safeFilename(item.getFilename())));
        } catch {
          event.preventDefault();
          if (staging) fs.rm(staging, { recursive: true, force: true }).catch(() => {});
          return;
        }
      } else item.pause();
      if (!capture) prompts++;
      const entry = {
        id: crypto.randomUUID(),
        tabId: tab.id,
        private: tab.private,
        filename: safeFilename(item.getFilename()),
        url: item.getURL(),
        status: capture ? "progressing" : "confirming",
        received: 0,
        total: item.getTotalBytes(),
      };
      entries.unshift(entry);
      items.set(entry.id, item);
      item.on("updated", (_event, status) => {
        if (!items.has(entry.id)) return;
        if (entry.status === "confirming") return;
        entry.received = item.getReceivedBytes();
        if (capture && entry.received > 2 * 1024 * 1024 * 1024) {
          item.cancel();
          return;
        }
        entry.total = item.getTotalBytes();
        entry.status = status;
        onChange();
      });
      item.once("done", async (_event, status) => {
        entry.received = item.getReceivedBytes();
        entry.total = item.getTotalBytes();
        entry.status = status;
        items.delete(entry.id);
        if (staging) {
          try {
            if (status === "completed") {
              await stageSource(path.join(staging, entry.filename), entry.filename);
              entry.status = "ready";
            } else await fs.rm(staging, { recursive: true, force: true });
          } catch {
            entry.status = "interrupted";
            await fs.rm(staging, { recursive: true, force: true });
          }
        }
        entry.finishedAt = Date.now();
        onChange();
      });
      onChange();
      if (capture) return;
      let selection;
      try {
        selection = dialog.showSaveDialog(getWindow(), {
          title: `Guardar descarga de ${new URL(entry.url).origin}`,
          defaultPath: path.join(getDirectory(), entry.filename),
          buttonLabel: "Guardar archivo",
          properties: ["showOverwriteConfirmation"],
        });
      } catch {
        prompts--;
        item.cancel();
        return;
      }
      selection
        .then((result) => {
          if (!items.has(entry.id)) return;
          if (result.canceled || !result.filePath) {
            item.cancel();
            return;
          }
          item.setSavePath(result.filePath);
          entry.status = "progressing";
          item.resume();
          onChange();
        })
        .catch(() => {
          if (items.has(entry.id)) item.cancel();
        })
        .finally(() => {
          prompts--;
        });
    },
  };
}
module.exports = { createDownloads, safeFilename };
