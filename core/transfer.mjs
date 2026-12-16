function bytes64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192)
    s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
function from64(value, max) {
  if (typeof value !== "string" || value.length > max || !/^[A-Za-z0-9+/]*={0,2}$/.test(value))
    throw Error("Archivo cifrado no válido.");
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}
async function key(pass, salt, usage) {
  if (typeof pass !== "string" || pass.length < 16 || pass.length > 256)
    throw Error("Usa una frase de 16 a 256 caracteres.");
  const base = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 310000 },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    [usage],
  );
}
export async function encryptTransfer(payload, pass) {
  const plain = new TextEncoder().encode(JSON.stringify(payload));
  if (plain.length > 6000000) throw Error("La copia supera 6 MB.");
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await key(pass, salt, "encrypt"),
    plain,
  );
  return {
    format: "siam-transfer",
    version: 1,
    salt: bytes64(salt),
    iv: bytes64(iv),
    data: bytes64(new Uint8Array(encrypted)),
  };
}
export async function decryptTransfer(input, pass) {
  if (input?.format !== "siam-transfer" || input.version !== 1)
    throw Error("Formato de transferencia no válido.");
  const salt = from64(input.salt, 24),
    iv = from64(input.iv, 16),
    data = from64(input.data, 8000100);
  if (salt.length !== 16 || iv.length !== 12 || data.length < 16 || data.length > 6000016)
    throw Error("Archivo cifrado no válido.");
  try {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      await key(pass, salt, "decrypt"),
      data,
    );
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    throw Error("La frase no coincide o el archivo fue modificado.");
  }
}
