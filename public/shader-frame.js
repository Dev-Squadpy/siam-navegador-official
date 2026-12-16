// This frame has an opaque origin, no IPC/preload, no network and no storage access.
const canvas = document.querySelector("canvas");
const gl = canvas.getContext("webgl", {
  alpha: false,
  antialias: false,
  powerPreference: "low-power",
});
let program,
  buffer,
  frame = 0,
  last = 0,
  time = 0,
  animated = false,
  speed = 0.3,
  serial = 0;
function report(id, error) {
  parent.postMessage({ type: "siam-shader-result", id, error }, "*");
}
function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
}
function resize() {
  canvas.width = Math.min(960, Math.max(1, innerWidth));
  canvas.height = Math.min(540, Math.max(1, innerHeight));
}
function render(now = 0) {
  if (!program || !gl || gl.isContextLost()) return;
  if (now - last >= 33 || !animated) {
    time += (Math.min(100, Math.max(0, now - last)) / 1000) * speed;
    last = now;
    resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    gl.uniform2f(gl.getUniformLocation(program, "iResolution"), canvas.width, canvas.height);
    gl.uniform1f(gl.getUniformLocation(program, "iTime"), time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  if (animated && !document.hidden) frame = requestAnimationFrame(render);
}
addEventListener("message", (event) => {
  if (event.source !== parent || event.data?.type !== "siam-shader") return;
  const { source, id } = event.data;
  serial = id;
  if (!gl) {
    report(id, "WebGL no está disponible. Puedes usar los fondos CSS.");
    return;
  }
  if (
    typeof source !== "string" ||
    source.length > 8192 ||
    /[\[\]]|#|\b(for|while|do|uniform|sampler\w*|image\w*|atomic\w*|buffer|attribute|varying|discard|gl_\w+)\b/.test(
      source,
    )
  ) {
    report(id, "Shader fuera de los límites permitidos.");
    return;
  }
  const functions = source.match(/\b(?:void|float|int|bool|vec[234]|mat[234])\s+\w+\s*\(/g) || [];
  if (functions.length !== 1 || !/^vec3\s+color\s*\(/.test(functions[0])) {
    report(id, "Solo se admite una función de color sin arrays.");
    return;
  }
  stop();
  const shaders = [];
  let next;
  try {
    const compile = (type, text) => {
      const shader = gl.createShader(type);
      shaders.push(shader);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    next = gl.createProgram();
    gl.attachShader(
      next,
      compile(
        gl.VERTEX_SHADER,
        "attribute vec2 position; void main(){gl_Position=vec4(position,0.0,1.0);}",
      ),
    );
    gl.attachShader(
      next,
      compile(
        gl.FRAGMENT_SHADER,
        "precision mediump float; uniform vec2 iResolution; uniform float iTime;\n" +
          source +
          "\nvoid main(){gl_FragColor=vec4(clamp(color(gl_FragCoord.xy/iResolution,iTime),0.0,1.0),1.0);}",
      ),
    );
    gl.linkProgram(next);
    if (!gl.getProgramParameter(next, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(next));
    if (program) gl.deleteProgram(program);
    program = next;
    next = null;
    if (!buffer) buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.useProgram(program);
    const loc = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    animated = event.data.animate === true;
    speed = Math.max(0, Math.min(100, Number(event.data.speed) || 0)) / 30;
    time = 0;
    last = 0;
    render();
    report(id, "");
  } catch (error) {
    if (next) gl.deleteProgram(next);
    report(id, String(error.message).slice(0, 1000));
  } finally {
    shaders.forEach((shader) => gl.deleteShader(shader));
  }
});
canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  stop();
  report(serial, "El contexto gráfico se ha reiniciado. Selecciona otro fondo para recuperarlo.");
});
addEventListener("visibilitychange", () => {
  stop();
  if (!document.hidden && program) render(performance.now());
});
addEventListener("resize", () => {
  if (program && !animated) render();
});
