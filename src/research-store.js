import { cleanProject } from "../core/research.mjs";
function database() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("siam-research", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("projects", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(Error("No se pudo abrir el almacenamiento local."));
  });
}
async function operation(mode, work) {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction("projects", mode);
      let result;
      work(transaction.objectStore("projects"), (value) => {
        result = value;
      });
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () =>
        reject(Error("No se pudo guardar la investigación; revisa el espacio disponible."));
      transaction.onabort = () => reject(Error("La operación local se canceló."));
    });
  } finally {
    db.close();
  }
}
export const listResearch = () =>
  operation("readonly", (store, done) => {
    const request = store.getAll();
    request.onsuccess = () => {
      try {
        done(
          request.result.map(cleanProject).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        );
      } catch {
        store.transaction.abort();
      }
    };
  });
export const saveResearch = (project) =>
  operation("readwrite", (store, done) => {
    const clean = cleanProject(project);
    store.put(clean);
    done(clean);
  });
export const deleteResearch = (id) => operation("readwrite", (store) => store.delete(id));
