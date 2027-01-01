import { runtime } from "./runtime.mjs";

function classify(raw, wasm) {
  const key = decodeURIComponent(raw);
  if (!/^[a-z0-9_-]{1,16}$/i.test(key)) return 0;
  const words = [0, 0, 0, 0];
  for (let i = 0; i < key.length; i++) words[i >> 2] |= key.charCodeAt(i) << (8 * (i % 4));
  return wasm.tracking_key(...words, key.length);
}

// Only direct navigations. Preserve escaped values, order, duplicates and fragments.
export function cleanLink(input) {
  if (typeof input !== "string" || input.length > 8192 || !/^https?:\/\//i.test(input))
    return input;
  const start = input.indexOf("?"),
    hash = input.indexOf("#");
  if (start < 0 || (hash >= 0 && hash < start)) return input;
  const wasm = runtime();
  if (!wasm?.tracking_key) return input;
  const params = input.slice(start + 1, hash < 0 ? undefined : hash).split("&");
  const kept = [];
  try {
    for (const p of params) {
      const kind = classify(p.split("=", 1)[0], wasm);
      if (kind === 2) return input;
      if (kind !== 1) kept.push(p);
    }
  } catch {
    return input;
  }
  if (kept.length === params.length) return input;
  return (
    input.slice(0, start) +
    (kept.length ? "?" + kept.join("&") : "") +
    (hash < 0 ? "" : input.slice(hash))
  );
}

export function privateHeaders(headers, enabled) {
  if (!enabled) return headers;
  const output = { ...headers };
  for (const key of Object.keys(output)) if (/^sec-gpc$/i.test(key)) delete output[key];
  output["Sec-GPC"] = "1";
  return output;
}
