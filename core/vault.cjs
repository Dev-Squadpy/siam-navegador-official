const crypto = require("node:crypto");
const { promisify } = require("node:util");
const scrypt = promisify(crypto.scrypt);
function parsePasswordCSV(csv, profile = "Importado") {
  if (typeof csv !== "string" || Buffer.byteLength(csv) > 5000000)
    throw Error("El CSV admite hasta 5 MB.");
  const rows = [];
  let row = [],
    field = "",
    quoted = false;
  for (let i = csv.charCodeAt(0) === 0xfeff ? 1 : 0; i < csv.length; i++) {
    const c = csv[i];
    if (c === '"') {
      if (quoted && csv[i + 1] === '"') {
        field += '"';
        i++;
      } else if (quoted) quoted = false;
      else if (!field) quoted = true;
      else throw Error("CSV con comillas no válidas.");
    } else if (c === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && csv[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
      field = "";
    } else field += c;
    if (field.length > 12000 || row.length > 30 || rows.length > 2001)
      throw Error("CSV fuera de los límites de importación.");
  }
  if (quoted) throw Error("CSV incompleto.");
  row.push(field);
  if (row.some((v) => v !== "")) rows.push(row);
  if (!rows.length) throw Error("El CSV está vacío.");
  const header = rows.shift().map((v) => v.trim().toLowerCase()),
    index = (k) => header.indexOf(k),
    urlIndex = index("url"),
    userIndex = index("username"),
    passIndex = index("password");
  if ([urlIndex, userIndex, passIndex].some((i) => i < 0))
    throw Error("Exporta un CSV de Chrome, Edge o Firefox con url, username y password.");
  const source = String(profile || "Importado")
      .replace(/[\x00-\x1f\x7f]/g, "")
      .slice(0, 60),
    records = new Map();
  let skipped = 0;
  for (const values of rows) {
    try {
      const u = new URL(values[urlIndex]);
      const username = values[userIndex] || "",
        password = values[passIndex] || "";
      if (
        !["http:", "https:"].includes(u.protocol) ||
        u.username ||
        u.password ||
        !password ||
        password.length > 4096 ||
        username.length > 2000 ||
        /[\x00]/.test(password + username)
      )
        throw Error();
      const id = crypto
        .createHash("sha256")
        .update(source + "\0" + u.origin + "\0" + username)
        .digest("hex")
        .slice(0, 32);
      records.set(id, {
        id,
        origin: u.origin,
        url: u.href.slice(0, 8192),
        username,
        password,
        profile: source,
        name: String(values[index("name")] || u.hostname).slice(0, 120),
      });
    } catch {
      skipped++;
    }
  }
  if (!records.size) throw Error("No hay contraseñas web válidas en el CSV.");
  return { records: [...records.values()], skipped };
}
function validRecords(value) {
  if (!Array.isArray(value) || value.length > 2000) throw Error("Bóveda no válida.");
  for (const r of value) {
    if (
      !r ||
      typeof r.id !== "string" ||
      !/^[a-f0-9]{32}$/.test(r.id) ||
      typeof r.origin !== "string" ||
      new URL(r.origin).origin !== r.origin ||
      !["https:", "http:"].includes(new URL(r.origin).protocol) ||
      typeof r.profile !== "string" ||
      r.profile.length > 60 ||
      typeof r.name !== "string" ||
      r.name.length > 120 ||
      typeof r.url !== "string" ||
      r.url.length > 8192 ||
      new URL(r.url).origin !== r.origin ||
      typeof r.password !== "string" ||
      r.password.length > 4096 ||
      typeof r.username !== "string" ||
      r.username.length > 2000
    )
      throw Error("Bóveda no válida.");
  }
  return value;
}
async function derive(pass, salt) {
  if (typeof pass !== "string" || pass.length < 16 || pass.length > 256)
    throw Error("Usa una frase de 16 a 256 caracteres.");
  return scrypt(pass, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
}
function createVault({ read, write, storage, now = Date.now, onLock = () => {} }) {
  let document = null,
    records = null,
    key = null,
    expires = 0,
    error = "",
    busy = false,
    pending = null;
  function lock() {
    if (key) key.fill(0);
    key = null;
    if (records) for (const r of records) r.password = "";
    records = null;
    expires = 0;
    pending = null;
    onLock();
  }
  function ready() {
    if (!records || now() >= expires) {
      lock();
      throw Error("Desbloquea la bóveda.");
    }
    expires = now() + 300000;
  }
  const b64 = (s, max) => {
    if (typeof s !== "string" || s.length > max || !/^[a-z0-9+/]+={0,2}$/i.test(s))
      throw Error("Bóveda cifrada no válida.");
    return Buffer.from(s, "base64");
  };
  async function osAvailable() {
    if (
      process.platform === "linux" &&
      ["basic_text", "unknown"].includes(storage.getSelectedStorageBackend?.())
    )
      return false;
    return storage.isAsyncEncryptionAvailable
      ? await storage.isAsyncEncryptionAvailable()
      : storage.isEncryptionAvailable();
  }
  async function seal(records) {
    if (Buffer.byteLength(JSON.stringify(records)) > 4000000) throw Error("La bóveda supera 4 MB.");
    let out;
    if (document.mode === "os") {
      if (!(await osAvailable())) throw Error("El almacén cifrado del sistema no está disponible.");
      out = {
        format: "siam-vault",
        version: 1,
        mode: "os",
        data: (await storage.encryptStringAsync(JSON.stringify(records))).toString("base64"),
      };
    } else {
      const iv = crypto.randomBytes(12),
        cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
      const data = Buffer.concat([cipher.update(JSON.stringify(records), "utf8"), cipher.final()]);
      out = {
        format: "siam-vault",
        version: 1,
        mode: "passphrase",
        salt: document.salt,
        iv: iv.toString("base64"),
        tag: cipher.getAuthTag().toString("base64"),
        data: data.toString("base64"),
      };
    }
    return out;
  }
  async function save() {
    const out = await seal(records);
    await write(JSON.stringify(out));
    document = out;
  }
  return {
    async load() {
      try {
        const raw = await read();
        if (raw.length > 6000000) throw Error();
        const d = JSON.parse(raw);
        if (d.format !== "siam-vault" || d.version !== 1 || !["os", "passphrase"].includes(d.mode))
          throw Error();
        document = d;
      } catch (e) {
        if (e.code !== "ENOENT") {
          error = "No se pudo leer la bóveda; no se sobrescribirá.";
          document = { mode: "invalid" };
        }
      }
    },
    snapshot() {
      if (records && now() >= expires) lock();
      return {
        exists: !!document,
        locked: !records,
        mode: document?.mode || "",
        error,
        busy,
        expiresAt: expires,
        entries: records ? records.map(({ password, url, ...r }) => ({ ...r })) : [],
      };
    },
    lock,
    async create(mode, pass) {
      if (busy) throw Error("La bóveda está ocupada.");
      if (document) throw Error("La bóveda ya existe.");
      if (!["os", "passphrase"].includes(mode)) throw Error("Modo no válido.");
      busy = true;
      try {
        if (mode === "os" && !(await osAvailable()))
          throw Error("No hay almacén seguro del sistema; usa una frase propia.");
        const salt = crypto.randomBytes(16);
        if (mode === "passphrase") key = await derive(pass, salt);
        document = { mode, salt: salt.toString("base64") };
        records = [];
        expires = now() + 300000;
        await save();
      } catch (e) {
        document = null;
        lock();
        throw e;
      } finally {
        busy = false;
      }
    },
    async unlock(pass) {
      if (busy) throw Error("La bóveda está ocupada.");
      if (!document || document.mode === "invalid") throw Error("Bóveda no disponible.");
      busy = true;
      try {
        let plain;
        if (document.mode === "os") {
          if (!(await osAvailable())) throw Error();
          const result = await storage.decryptStringAsync(b64(document.data, 6000000));
          plain = typeof result === "string" ? result : result.result;
        } else {
          const salt = b64(document.salt, 24),
            iv = b64(document.iv, 16),
            tag = b64(document.tag, 24);
          if (salt.length !== 16 || iv.length !== 12 || tag.length !== 16) throw Error();
          key = await derive(pass, salt);
          const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
          decipher.setAuthTag(tag);
          plain = Buffer.concat([
            decipher.update(b64(document.data, 6000000)),
            decipher.final(),
          ]).toString("utf8");
        }
        records = validRecords(JSON.parse(plain));
        expires = now() + 300000;
        error = "";
      } catch {
        lock();
        throw Error("No se pudo desbloquear: clave, almacén del sistema o archivo no válido.");
      } finally {
        busy = false;
      }
    },
    stageRecords(values) {
      ready();
      const staged = validRecords(values);
      pending = { ticket: crypto.randomUUID(), expires: now() + 60000, records: staged };
      return { ticket: pending.ticket, count: staged.length };
    },
    preview(csv, profile) {
      ready();
      const result = parsePasswordCSV(csv, profile);
      pending = { ticket: crypto.randomUUID(), expires: now() + 60000, records: result.records };
      return {
        ticket: pending.ticket,
        count: result.records.length,
        skipped: result.skipped,
        duplicates: result.records.filter((r) => records.some((old) => old.id === r.id)).length,
      };
    },
    async apply(ticket) {
      ready();
      if (!pending || pending.ticket !== ticket || pending.expires <= now())
        throw Error("La importación expiró.");
      const staged = pending.records;
      pending = null;
      const map = new Map(records.map((r) => [r.id, r]));
      for (const r of staged) map.set(r.id, r);
      if (map.size > 2000) throw Error("Máximo 2000 contraseñas por espacio.");
      const old = records;
      records = [...map.values()];
      try {
        await save();
      } catch (e) {
        records = old;
        throw e;
      }
      return staged.length;
    },
    get(id) {
      ready();
      const r = records.find((r) => r.id === id);
      if (!r) throw Error("Credencial desconocida.");
      return { ...r };
    },
    async remove(id) {
      ready();
      const old = records;
      records = records.filter((r) => r.id !== id);
      try {
        await save();
      } catch (e) {
        records = old;
        throw e;
      }
    },
    async exportProfile(profile) {
      ready();
      const chosen = records.filter((r) => r.profile === profile);
      if (!chosen.length) throw Error("Perfil sin contraseñas.");
      return JSON.stringify(await seal(chosen));
    },
    exportEncrypted() {
      if (!document || document.mode === "invalid") throw Error("Bóveda no disponible.");
      return JSON.stringify(document);
    },
  };
}
module.exports = { createVault, parsePasswordCSV, validRecords };
