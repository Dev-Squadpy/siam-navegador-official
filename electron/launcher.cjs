const path = require("node:path"),
  fs = require("node:fs/promises");
exports.saveLauncher = async (shell, roaming, profile, exe, id, image) => {
  if (!/^[a-z0-9_-]{1,80}$/i.test(id)) throw Error("Perfil inválido");
  const dir = path.join(roaming, "Microsoft", "Windows", "Start Menu", "Programs");
  const icon = path.join(profile, "siam-personal.ico");
  const png = image.resize({ width: 256, height: 256 }).toPNG();
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(icon, Buffer.concat([header, png]));
  const suffix = id === "default" ? "" : " - " + id;
  if (
    !shell.writeShortcutLink(path.join(dir, "Siam Personal" + suffix + ".lnk"), "create", {
      target: exe,
      args: id === "default" ? "" : "--bruma-profile=" + id,
      icon,
      iconIndex: 0,
      cwd: path.dirname(exe),
    })
  )
    throw Error("Error al guardar");
  return true;
};
