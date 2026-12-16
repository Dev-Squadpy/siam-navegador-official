import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { PassThrough } from "node:stream";
import { interactive } from "../cli/interactive.mjs";
test("interactive reader follows numbered links and returns to the previous page", async () => {
  const requests = [];
  const server = http.createServer((req, res) => {
    requests.push(req.url);
    res.setHeader("Content-Type", "text/html");
    res.end(`<title>${req.url}</title><p>Content</p><a href="/next">Next</a>`);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const input = new PassThrough(),
    output = new PassThrough();
  let text = "",
    count = 0;
  output.on("data", (chunk) => {
    text += chunk;
    if (String(chunk).includes("Número de enlace"))
      setImmediate(() => input.write(["1\n", "b\n", "q\n"][count++]));
  });
  try {
    await interactive(`http://127.0.0.1:${server.address().port}/`, { input, output });
    assert.deepEqual(requests, ["/", "/next", "/"]);
    assert.ok(text.includes("Next"));
  } finally {
    input.destroy();
    output.destroy();
    await new Promise((r) => server.close(r));
  }
});
