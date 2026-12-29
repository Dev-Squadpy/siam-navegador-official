const { contextBridge, ipcRenderer, webUtils } = require("electron");
contextBridge.exposeInMainWorld(
  "bruma",
  Object.freeze({
    windowsLauncher: process.platform === "win32",
    importFiles: (files) =>
      ipcRenderer.invoke(
        "bruma:media-drop",
        Array.from(files).map((file) => webUtils.getPathForFile(file)),
      ),
    invoke: (action, data) => ipcRenderer.invoke("bruma:command", action, data),
    onFloating: (callback) => {
      const listener = (_, value) => callback(value === true);
      ipcRenderer.on("bruma:floating", listener);
      return () => ipcRenderer.removeListener("bruma:floating", listener);
    },
    onShortcut: (callback) => {
      const listener = (_, value) => callback(value);
      ipcRenderer.on("bruma:shortcut", listener);
      return () => ipcRenderer.removeListener("bruma:shortcut", listener);
    },
    onSound: (callback) => {
      const listener = (_, kind) => {
        if (["key", "click", "tab", "notification", "window"].includes(kind)) callback(kind);
      };
      ipcRenderer.on("bruma:sound", listener);
      return () => ipcRenderer.removeListener("bruma:sound", listener);
    },
    onNotice: (callback) => {
      const listener = (_, value) => callback(value);
      ipcRenderer.on("bruma:notice", listener);
      return () => ipcRenderer.removeListener("bruma:notice", listener);
    },
    onSelectionNote: (callback) => {
      const listener = (_, value) => callback(value);
      ipcRenderer.on("bruma:selection-note", listener);
      return () => ipcRenderer.removeListener("bruma:selection-note", listener);
    },
    subscribe: (callback) => {
      const listener = (_, value) => callback(value);
      ipcRenderer.on("bruma:state", listener);
      return () => ipcRenderer.removeListener("bruma:state", listener);
    },
  }),
);
