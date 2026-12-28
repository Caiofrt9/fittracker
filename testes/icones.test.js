const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = path.join(__dirname, "../app"), ler = (f) => fs.readFileSync(path.join(app, f), "utf8");
test("todo ícone citado existe e tem o tamanho certo", () => {
  const citados = new Set([ler("index.html"), ler("sw.js"), ler("manifest.webmanifest")].flatMap((t) => t.match(/icons\/[\w-]+\.png/g)));
  assert.ok(citados.size >= 4);
  citados.forEach((f) => { const b = fs.readFileSync(path.join(app, f)), n = Number(f.match(/(\d+)\.png/)[1]); assert.equal(b.readUInt32BE(16), n, f); assert.equal(b.readUInt32BE(20), n, f); });
  JSON.parse(ler("manifest.webmanifest"));
});
