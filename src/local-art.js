import { cleanImage } from "../core/personalization.mjs";
export async function localArt(file, icon = false) {
  if (file.size > 32000000) throw Error("Usa una foto de hasta 32 MB o un GIF de hasta 8 MB.");
  const b = await createImageBitmap(file).catch(() => null);
  if (!b) throw Error("Formato no compatible. Prueba con JPEG, PNG, WebP, AVIF o GIF.");
  try {
    if (b.width * b.height > 64000000) throw Error("La foto supera 64 megapíxeles.");
    let asset = file;
    const gif = (await file.slice(0, 4).text()) === "GIF8";
    if (gif && !icon) {
      if (file.size > 8000000 || b.width * b.height > 32000000)
        throw Error("Usa un GIF de hasta 8 MB y 32 megapíxeles.");
      asset = file.slice(0, file.size, "image/gif");
    } else {
      const c = document.createElement("canvas"),
        w = icon ? Math.min(b.width, b.height) : b.width,
        h = icon ? w : b.height,
        k = Math.min(1, (icon ? 512 : 2400) / Math.max(w, h));
      c.width = Math.max(1, Math.round(w * k));
      c.height = Math.max(1, Math.round(h * k));
      c.getContext("2d").drawImage(
        b,
        (b.width - w) / 2,
        (b.height - h) / 2,
        w,
        h,
        0,
        0,
        c.width,
        c.height,
      );
      asset = await new Promise((resolve) =>
        c.toBlob(resolve, icon ? "image/png" : "image/webp", 0.88),
      );
    }
    if (!asset) throw Error("No se pudo preparar la imagen.");
    const data = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(Error("Error de lectura"));
      r.readAsDataURL(asset);
    });
    if (!cleanImage(data)) throw Error("La imagen optimizada supera el límite local.");
    return data;
  } finally {
    b.close();
  }
}
