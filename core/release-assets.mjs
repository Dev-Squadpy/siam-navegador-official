export function requiredReleaseAssets(version) {
  if (!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(version)) throw Error("Invalid release version.");
  return [
    `Siam-${version}-linux-x86_64.AppImage`,
    `Siam-${version}-linux-amd64.deb`,
    `Siam-${version}-linux-x64.tar.gz`,
    `Siam-${version}-win-x64.exe`,
    `Siam-${version}-win-x64.zip`,
    `Siam-${version}-mac-x64.dmg`,
    `Siam-${version}-mac-x64.zip`,
    `Siam-${version}-mac-arm64.dmg`,
    `Siam-${version}-mac-arm64.zip`,
  ];
}
export function validateReleaseAssets(version, names, manifests) {
  const required = requiredReleaseAssets(version);
  for (const name of required)
    if (!names.includes(name)) throw Error(`Missing release download: ${name}`);
  const expectedManifests = ["linux-x64", "windows-x64", "macos-x64", "macos-arm64"].map(
    (id) => `SHA256SUMS-${id}.txt`,
  );
  if (expectedManifests.some((name) => !Object.hasOwn(manifests, name)))
    throw Error("Missing platform checksum manifest.");
  const checksums = new Map();
  for (const [file, text] of Object.entries(manifests)) {
    if (!expectedManifests.includes(file)) throw Error(`Unexpected checksum manifest: ${file}`);
    for (const line of text.trim().split(/\r?\n/)) {
      const match = /^([a-f0-9]{64})  (Siam-[A-Za-z0-9._-]+)$/.exec(line);
      if (!match || !required.includes(match[2]) || checksums.has(match[2]))
        throw Error(`Invalid or duplicate checksum in ${file}`);
      checksums.set(match[2], match[1]);
    }
  }
  if (required.some((name) => !checksums.has(name)))
    throw Error("Missing checksum for a required download.");
  return required;
}
export function assertDraftRevision(release, revision) {
  if (
    !/^[a-f\d]{40}$/.test(revision || "") ||
    !release?.draft ||
    !release.prerelease ||
    release.target_commitish !== revision
  )
    throw Error("Only the prerelease draft for this exact revision can be changed.");
}
export function assertEmptyPrereleaseDraft(release) {
  if (
    !release?.draft ||
    !release.prerelease ||
    !Array.isArray(release.assets) ||
    release.assets.length
  )
    throw Error(
      "Only an empty prerelease draft can be prepared again. Increment the version otherwise.",
    );
}
export function platformReleaseAssets(version, platform) {
  const markers = {
    "linux-x64": "-linux-",
    "windows-x64": "-win-x64.",
    "macos-x64": "-mac-x64.",
    "macos-arm64": "-mac-arm64.",
  };
  if (!Object.hasOwn(markers, platform)) throw Error("Unknown package platform.");
  return requiredReleaseAssets(version).filter((n) => n.includes(markers[platform]));
}
export function validatePlatformManifest(version, platform, text) {
  const required = platformReleaseAssets(version, platform),
    result = new Map();
  for (const line of text.trim().split(/\r?\n/)) {
    const match = /^([a-f0-9]{64})  (Siam-[A-Za-z0-9._-]+)$/.exec(line);
    if (!match || !required.includes(match[2]) || result.has(match[2]))
      throw Error("Invalid platform checksum.");
    result.set(match[2], match[1]);
  }
  if (required.some((n) => !result.has(n))) throw Error("Missing platform download checksum.");
  return result;
}
