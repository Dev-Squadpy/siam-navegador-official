import { pipeline, env } from "@huggingface/transformers";
import wasm from "../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm?url";
import mjs from "../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.mjs?url";
self.onmessage = async ({ data }) => {
  try {
    env.allowLocalModels = true;
    env.allowRemoteModels = false;
    env.useBrowserCache = false;
    env.localModelPath = data.base;
    env.backends.onnx.wasm.numThreads = 1;
    env.backends.onnx.wasm.wasmPaths = {
      wasm: new URL(wasm, self.location.href).href,
      mjs: new URL(mjs, self.location.href).href,
    };
    const asr = await pipeline("automatic-speech-recognition", "Xenova/whisper-tiny", {
      device: "wasm",
      dtype: "q8",
    });
    self.postMessage({ progress: true });
    const result = await asr(data.samples, {
      language: data.lang,
      task: "transcribe",
      chunk_length_s: 28,
      stride_length_s: 4,
    });
    self.postMessage({ text: result.text.trim() });
  } catch (e) {
    console.error("Whisper", e.message);
    self.postMessage({ error: true });
  }
};
