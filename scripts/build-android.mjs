import tabTrack from "../core/tab-track.cjs";
import { execFileSync } from "node:child_process";
import { readFile, writeFile, mkdir, readdir, cp, rm } from "node:fs/promises";
import path from "node:path";
import { zipSync, unzipSync } from "fflate";
import { createHash } from "node:crypto";
import { domainRulesFromLists } from "../core/domain-filter.mjs";
const root = process.cwd();
const { version } = JSON.parse(await readFile("package.json", "utf8"));
const sdk = process.env.ANDROID_SDK_ROOT;
const java = process.env.JAVA_HOME;
const key = process.env.SIAM_ANDROID_KEYSTORE;
if (!sdk || !java || !key || !process.env.SIAM_ANDROID_KEYSTORE_PASSWORD)
  throw Error(
    "Set ANDROID_SDK_ROOT, JAVA_HOME, SIAM_ANDROID_KEYSTORE and SIAM_ANDROID_KEYSTORE_PASSWORD.",
  );
const tools = path.join(sdk, "build-tools", "36.0.0");
const androidJar = path.join(sdk, "platforms", "android-36", "android.jar");
const output = path.join(root, "release", "android");
for (const dir of ["generated", "classes", "dex", "assets", "res/drawable-nodpi"]) {
  const generated = path.resolve(output, dir);
  if (!generated.startsWith(path.resolve(root, "release", "android") + path.sep))
    throw Error("Invalid Android build directory.");
  await rm(generated, { recursive: true, force: true });
  await mkdir(path.join(output, dir), { recursive: true });
}
await writeFile(path.join(output, "assets", "tab-track.js"), "(" + tabTrack.toString() + ")()");
await cp("dist", path.join(output, "assets", "web"), { recursive: true });
await cp("public/brand/siam.png", path.join(output, "res/drawable-nodpi/siam.png"));
await cp("artifacts/THIRD_PARTY_NOTICES.txt", path.join(output, "assets/THIRD_PARTY_NOTICES.txt"));
await cp("LICENSE", path.join(output, "assets/SIAM_LICENSE.txt"));
await cp("core/integrations.json", path.join(output, "assets/integrations.json"));
const lists = [];
for (const [file, manifest] of [
  ["easylist.txt", "manifest-easylist.json"],
  ["easyprivacy.txt", "manifest.json"],
]) {
  const bytes = await readFile("assets/filters/" + file),
    meta = JSON.parse(await readFile("assets/filters/" + manifest, "utf8"));
  if (createHash("sha256").update(bytes).digest("hex") !== meta.sha256)
    throw Error("Filter integrity mismatch: " + file);
  lists.push(bytes.toString("utf8"));
}
const domains = domainRulesFromLists(lists);
await writeFile(
  path.join(output, "assets/adblock-domains.txt"),
  [...domains.deny, ...domains.allow.map((d) => "!" + d)].join("\n"),
);
await cp("assets/filters/NOTICE.txt", path.join(output, "assets/FILTER_NOTICES.txt"));
console.log(
  `Android domain filter: ${domains.deny.length} block rules, ${domains.allow.length} allow rules.`,
);
const run = (exe, args) =>
  execFileSync(process.platform === "win32" ? exe : exe.replace(/\.exe$/, ""), args, {
    stdio: "inherit",
  });
await mkdir(path.join(output, "policy-test"), { recursive: true });
run(path.join(java, "bin/javac.exe"), [
  "--release",
  "8",
  "-d",
  path.join(output, "policy-test"),
  "android/src/org/devsquadpy/siam/SafeUrl.java",
  "android/src/org/devsquadpy/siam/PrivateSessionFiles.java",
  "android/src/org/devsquadpy/siam/DomainFilter.java",
  "android/tests/SafeUrlTest.java",
  "android/tests/PrivateSessionFilesTest.java",
  "android/tests/DomainFilterTest.java",
]);
run(path.join(java, "bin/java.exe"), ["-cp", path.join(output, "policy-test"), "SafeUrlTest"]);
run(path.join(java, "bin/java.exe"), ["-cp", path.join(output, "policy-test"), "DomainFilterTest"]);
run(path.join(java, "bin/java.exe"), [
  "-cp",
  path.join(output, "policy-test"),
  "PrivateSessionFilesTest",
]);
let manifest = (await readFile("android/AndroidManifest.xml", "utf8")).replace(
  'package="org.devsquadpy.siam"',
  `package="org.devsquadpy.siam" android:versionName="${version}" android:versionCode="${version
    .split(".")
    .map(Number)
    .reduce((v, n) => v * 100 + n, 0)}"`,
);
if (process.env.SIAM_ANDROID_BETA === "1")
  manifest = manifest
    .replace('package="org.devsquadpy.siam"', 'package="org.devsquadpy.siam.beta"')
    .replaceAll('android:name=".', 'android:name="org.devsquadpy.siam.')
    .replace('android:label="Siam"', 'android:label="Siam Beta"');
const manifestFile = path.join(output, "AndroidManifest.xml");
await writeFile(manifestFile, manifest);
run(path.join(tools, "aapt2.exe"), [
  "compile",
  "--dir",
  path.join(output, "res"),
  "-o",
  path.join(output, "resources.zip"),
]);
run(path.join(tools, "aapt2.exe"), [
  "link",
  "-I",
  androidJar,
  "--manifest",
  manifestFile,
  "--custom-package",
  "org.devsquadpy.siam",
  "--java",
  path.join(output, "generated"),
  "-A",
  path.join(output, "assets"),
  "-R",
  path.join(output, "resources.zip"),
  "-o",
  path.join(output, "resources.apk"),
]);
async function files(dir, extension) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map((e) =>
        e.isDirectory()
          ? files(path.join(dir, e.name), extension)
          : e.name.endsWith(extension)
            ? [path.join(dir, e.name)]
            : [],
      ),
    )
  ).flat();
}
run(path.join(java, "bin/javac.exe"), [
  "--release",
  "8",
  "-encoding",
  "UTF-8",
  "-classpath",
  androidJar,
  "-d",
  path.join(output, "classes"),
  ...(await files("android/src", ".java")),
  ...(await files(path.join(output, "generated"), ".java")),
]);
run(path.join(java, "bin/java.exe"), [
  "-cp",
  path.join(tools, "lib/d8.jar"),
  "com.android.tools.r8.D8",
  "--lib",
  androidJar,
  "--min-api",
  "29",
  "--output",
  path.join(output, "dex"),
  ...(await files(path.join(output, "classes"), ".class")),
]);
const apk = unzipSync(await readFile(path.join(output, "resources.apk")));
apk["classes.dex"] = new Uint8Array(await readFile(path.join(output, "dex/classes.dex")));
const entries = Object.fromEntries(
  Object.entries(apk).map(([name, data]) => [
    name.replaceAll("\\", "/"),
    name === "resources.arsc" ? [data, { level: 0 }] : data,
  ]),
);
for (const name of [
  "assets/web/index.html",
  "assets/SIAM_LICENSE.txt",
  "classes.dex",
  "resources.arsc",
])
  if (!entries[name]) throw Error(`Missing APK resource: ${name}`);
if (Object.keys(entries).some((name) => name.includes("\\")))
  throw Error("Invalid APK asset separator.");
await writeFile(path.join(output, "unaligned.apk"), zipSync(entries, { level: 6 }));
run(path.join(tools, "zipalign.exe"), [
  "-f",
  "-p",
  "4",
  path.join(output, "unaligned.apk"),
  path.join(output, "aligned.apk"),
]);
const destination = path.join(root, "release", `Siam-${version}-android.apk`);
run(path.join(java, "bin/java.exe"), [
  "-jar",
  path.join(tools, "lib/apksigner.jar"),
  "sign",
  "--ks",
  key,
  "--ks-pass",
  "env:SIAM_ANDROID_KEYSTORE_PASSWORD",
  "--key-pass",
  "env:SIAM_ANDROID_KEYSTORE_PASSWORD",
  "--out",
  destination,
  path.join(output, "aligned.apk"),
]);
run(path.join(java, "bin/java.exe"), [
  "-jar",
  path.join(tools, "lib/apksigner.jar"),
  "verify",
  "--verbose",
  destination,
]);
run(path.join(tools, "aapt2.exe"), ["dump", "badging", destination]);
console.log(`Built and verified ${destination}`);
