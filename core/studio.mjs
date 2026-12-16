export const SHADERS = {
  nebula: `vec3 color(vec2 uv, float t) {
  vec2 p = uv * 2.0 - 1.0;
  float wave = sin(p.x * 4.0 + t * 0.35) * cos(p.y * 3.0 - t * 0.2);
  float glow = 0.3 / (0.3 + length(p + vec2(sin(t * 0.2), cos(t * 0.15)) * 0.3));
  return mix(vec3(0.08, 0.02, 0.22), vec3(0.65, 0.15, 0.8), (wave * 0.3 + 0.4) * glow);
}`,
  glacier: `vec3 color(vec2 uv, float t) {
  float rays = sin(uv.x * 8.0 + sin(uv.y * 4.0 + t * 0.3) * 2.0);
  return mix(vec3(0.01, 0.05, 0.18), vec3(0.05, 0.65, 0.9), smoothstep(-1.0, 1.0, rays) * 0.7);
}`,
  solar: `vec3 color(vec2 uv, float t) {
  vec2 p = uv - 0.5;
  float rings = 0.5 + 0.5 * sin(length(p) * 22.0 - t * 0.6);
  return mix(vec3(0.12, 0.02, 0.04), vec3(1.0, 0.4, 0.1), rings * exp(-length(p) * 2.0));
}`,
};
export function shaderError(source) {
  if (typeof source !== "string" || source.length > 8192)
    return "El shader admite hasta 8192 caracteres.";
  if (!/\bvec3\s+color\s*\(/.test(source)) return "Define vec3 color(vec2 uv, float t).";
  if (
    /[\[\]]|#|\b(for|while|do|uniform|sampler\w*|image\w*|atomic\w*|buffer|attribute|varying|discard|gl_\w+)\b/.test(
      source,
    )
  )
    return "Usa GLSL de color sin bucles, directivas, texturas ni variables reservadas.";
  const functions = source.match(/\b(?:void|float|int|bool|vec[234]|mat[234])\s+\w+\s*\(/g) || [];
  if (functions.length !== 1 || !/^vec3\s+color\s*\(/.test(functions[0]))
    return "Define una sola función vec3 color; usa operaciones de color sin arrays ni funciones auxiliares.";
  return "";
}
export const STUDIO_DEFAULTS = {
  brandVariant: "classic",
  shaderSource: SHADERS.nebula,
  shaderSpeed: 30,
  musicTrack: "nebula",
  musicVolume: 20,
  musicName: "",
};
export const THEME_PACKS = [
  {
    id: "classic",
    name: "Siam Cósmico",
    description: "Violeta, nebulosa y ambiente espacial",
    theme: "dusk",
    accent: "violet",
    shaderSource: SHADERS.nebula,
    musicTrack: "nebula",
  },
  {
    id: "ice",
    name: "Glaciar",
    description: "Plata y azul, luces frías y calma",
    theme: "dusk",
    accent: "ocean",
    shaderSource: SHADERS.glacier,
    musicTrack: "rain",
  },
  {
    id: "calico",
    name: "Supernova",
    description: "Naranja y rosa, ondas solares",
    theme: "dusk",
    accent: "rose",
    shaderSource: SHADERS.solar,
    musicTrack: "dawn",
  },
  {
    id: "gold",
    name: "Eclipse Dorado",
    description: "Ámbar sobre noche profunda",
    theme: "dusk",
    accent: "amber",
    shaderSource: SHADERS.solar,
    musicTrack: "dawn",
  },
];
export function cleanStudio(value) {
  const choice = (key, allowed) =>
    allowed.includes(value[key]) ? value[key] : STUDIO_DEFAULTS[key];
  return {
    brandVariant: choice("brandVariant", ["classic", "ice", "calico", "gold"]),
    shaderSource: shaderError(value.shaderSource) ? SHADERS.nebula : value.shaderSource,
    shaderSpeed: Number.isFinite(value.shaderSpeed)
      ? Math.max(0, Math.min(100, value.shaderSpeed))
      : 30,
    musicTrack: choice("musicTrack", ["nebula", "rain", "dawn", "local"]),
    musicVolume: Number.isFinite(value.musicVolume)
      ? Math.max(0, Math.min(50, value.musicVolume))
      : 20,
    musicName:
      typeof value.musicName === "string"
        ? value.musicName.replace(/[\x00-\x1f\x7f]/g, "").slice(0, 100)
        : "",
  };
}
