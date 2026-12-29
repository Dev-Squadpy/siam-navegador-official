import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const manifest = fileURLToPath(new URL("../native/siam-build/Cargo.toml", import.meta.url));
export function nativeBuild(args) {
  const env = { ...process.env };
  for (const key of Object.keys(env))
    if (/^(SIAM_ANDROID_KEYSTORE|CSC_|WIN_CSC_|APPLE_|RELEASE_GPG_)/i.test(key)) delete env[key];
  execFileSync(
    "cargo",
    ["run", "--quiet", "--release", "--locked", "--manifest-path", manifest, "--", ...args],
    { stdio: "inherit", env },
  );
}
