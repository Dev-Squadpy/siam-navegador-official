import path from "node:path";
import { SETUP_LAYOUTS } from "./setup.mjs";
export function parseLaunch(args) {
  const result = { profiles: [], flags: [], dataDir: null, policy: null, list: false };
  let target;
  for (const a of args) {
    if (a === "--list-profiles") result.list = true;
    else if (a.startsWith("--profile=")) {
      const id = a.slice(10);
      if (
        id !== "default" &&
        !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)
      )
        throw Error("Perfil inválido. Consulta --list-profiles.");
      if (!result.profiles.includes(id)) result.profiles.push(id);
      if (result.profiles.length > 8) throw Error("Abre como máximo 8 perfiles a la vez.");
    } else if (a.startsWith("--layout=")) {
      const id = a.slice(9);
      if (!SETUP_LAYOUTS.some((p) => p.id === id))
        throw Error("Disposición inválida. Consulta --help.");
      result.flags.push(`--siam-layout=${id}`);
    } else if (a === "--free-software-only") result.flags.push("--siam-free-software-only");
    else if (a === "--setup") result.flags.push("--siam-setup");
    else if (a === "--gamer") result.flags.push("--siam-gamer");
    else if (a.startsWith("--data-dir=") && a.slice(11)) result.dataDir = path.resolve(a.slice(11));
    else if (a.startsWith("--policy=") && a.slice(9)) {
      result.policy = path.resolve(a.slice(9));
      result.flags.push(`--siam-policy=${result.policy}`);
    } else if (!a.startsWith("--") && !target) {
      const u = new URL(a);
      if (!["http:", "https:"].includes(u.protocol) || u.username || u.password)
        throw Error("Usa una URL HTTP(S) sin credenciales.");
      target = u.href;
      result.flags.push(`--siam-url=${target}`);
    } else throw Error("Opción no admitida. Consulta --help.");
  }
  if (!result.profiles.length) result.profiles.push("default");
  return result;
}
