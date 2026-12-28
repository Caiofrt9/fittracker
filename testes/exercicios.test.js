const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const E = require("../app/exercicios.js");
const app = path.join(__dirname, "../app");

test("todo exercício padrão do app tem ilustração", () => {
  const src = fs.readFileSync(path.join(app, "app.js"), "utf8").match(/const EXS = \[([\s\S]*?)\];/)[1];
  const nomes = [...src.matchAll(/n: "([^"]+)"/g)].map((m) => m[1]);
  assert.ok(nomes.length >= 12); nomes.forEach((n) => assert.ok(E.achar(n), n));
});
test("acento, maiúscula e apelido não atrapalham; variações não se confundem", () => {
  assert.equal(E.achar("Flexão Diamante").id, "flexao-diamante"); assert.equal(E.achar("flexao").id, "flexao");
  assert.equal(E.achar("Remada argola aberta").id, "remada-argola-aberta"); assert.equal(E.achar("Agachamento Búlgaro").id, "agachamento-bulgaro");
  assert.equal(E.achar("Afundo").id, "passada");
});
test("desconhecido fica sem imagem", () => { ["Treino argolas", "", null, "constructor"].forEach((n) => assert.equal(E.achar(n), null)); });
test("cada imagem existe, é leve e está no cache offline", () => {
  const sw = fs.readFileSync(path.join(app, "sw.js"), "utf8");
  E.ids.forEach((i) => { const t = fs.statSync(path.join(app, "exercicios", i + ".webp")).size; assert.ok(t > 2000 && t < 60000, i + " " + t); assert.ok(sw.includes('"' + i + '"'), i); });
});
