import bytes from "./runtime-bytes.mjs";
let instance;
export function runtime() {
  if (instance !== undefined) return instance;
  try {
    const module = new WebAssembly.Module(Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0)));
    if (WebAssembly.Module.imports(module).length) throw Error("Unexpected imports");
    instance = new WebAssembly.Instance(module).exports;
  } catch {
    // Some older WebViews cannot compile Wasm under a restrictive content policy.
    instance = null;
  }
  return instance;
}
