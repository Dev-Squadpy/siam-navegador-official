import { createWorker } from "tesseract.js";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";
import lang from "@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz?url";
export async function scan(file) {
  if (!file || file.size > 8000000 || !/^image\/(png|jpeg|webp)$/.test(file.type))
    throw Error("Elige PNG, JPEG o WebP de hasta 8 MB");
  const image = await createImageBitmap(file);
  const big = image.width * image.height > 14000000;
  image.close();
  if (big) throw Error("Imagen demasiado grande");
  const worker = await createWorker("spa", 1, {
    workerBlobURL: false,
    workerPath: new URL(workerPath, location.href).href,
    corePath: new URL(corePath, location.href).href,
    langPath: new URL(".", new URL(lang, location.href)).href,
    cacheMethod: "none",
    errorHandler: () => {},
  });
  try {
    return (await worker.recognize(file)).data.text.trim();
  } finally {
    await worker.terminate();
  }
}
