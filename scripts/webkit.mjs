import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { unzipSync } from "fflate";

export function webkitJars(output) {
  const cache = process.env.SIAM_WEBKIT_CACHE || path.join(tmpdir(), "siam-android-deps");
  mkdirSync(cache, { recursive: true });
  function get(name, url, digest) {
    const file = path.join(cache, name);
    if (!existsSync(file)) execFileSync("curl", ["-q", "-fsSL", "--retry", "2", url, "-o", file]);
    const data = readFileSync(file);
    if (createHash("sha256").update(data).digest("hex") !== digest)
      throw Error("Invalid Android dependency, clear " + file);
    const dest = path.join(output, name.replace(".aar", ".jar"));
    writeFileSync(
      dest,
      name.endsWith(".aar")
        ? unzipSync(data, { filter: (f) => f.name === "classes.jar" })["classes.jar"]
        : data,
    );
    return dest;
  }
  return [
    get(
      "webkit.aar",
      "https://dl.google.com/dl/android/maven2/androidx/webkit/webkit/1.16.0/webkit-1.16.0.aar",
      "031706e8350a0b238aac2ed705189ec01267cdce02a3d51d8b6a13f41bab1201",
    ),
    get(
      "stdlib.jar",
      "https://repo.maven.apache.org/maven2/org/jetbrains/kotlin/kotlin-stdlib/2.1.20/kotlin-stdlib-2.1.20.jar",
      "1bcc74e8ce84e2c25eaafde10f1248349cce3062b6e36978cbeec610db1e930a",
    ),
  ];
}
