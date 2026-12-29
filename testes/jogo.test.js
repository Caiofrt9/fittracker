// Rodar: node --test testes/
const test = require("node:test"), assert = require("node:assert");
const J = require("../app/jogo.js");
const PLAN = { 1: "mt", 3: "mt", 5: "mt", 2: "mu", 4: "mu", 6: "mu" };
const inicio = "2026-12-27"; // domingo
const T = (data, tipo, series, extra) => ({ data, tipo, nota: null, series: series || [], ...extra });
const S = (exercicio, reps, x) => ({ exercicio, reps, segundos: null, carga_kg: null, ...x });
const calc = (treinos, hoje, pesos) => J.calcular({ treinos, pesos: pesos || [], hoje, inicio, plan: PLAN });
const soma = (j, p) => j.extrato.filter((e) => e.chave.startsWith(p)).reduce((a, e) => a + e.xp, 0);
const dia = (n) => { const d = new Date(2026, 11, 27 + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const seguidos = (ns) => ns.map((n) => T(dia(n), PLAN[(n) % 7] || "ou"));

test("começa do zero, mesmo com histórico antigo", () => {
  const j = calc([T("2026-11-02", "mu", [S("Flexão", 20)]), T("2026-12-26", "mu")], inicio, [{ data: "2026-11-01", kg: 114.5 }]);
  assert.equal(j.xp, 0); assert.equal(j.nivel, 1); assert.equal(j.seq, 0); assert.ok(j.conquistas.every((c) => !c.ok));
});
test("treino do plano: 50 + 20 e missão", () => {
  const j = calc([T(dia(1), "mt")], dia(1));
  assert.equal(soma(j, "treino:"), 50); assert.equal(soma(j, "plano:"), 20); assert.equal(soma(j, "missao:"), 20); assert.equal(j.seq, 1);
  assert.equal(j.xp, j.extrato.reduce((a, e) => a + e.xp, 0));
});
test("domingo não quebra nem conta; hoje em aberto não quebra", () => {
  const j = calc(seguidos([1, 2, 3, 4, 5, 6]), dia(8)); // dia 7 = domingo, dia 8 = hoje
  assert.equal(j.seq, 6); assert.equal(j.escudos, 1);
});
test("escudo cobre uma falta; a segunda zera", () => {
  let j = calc(seguidos([1, 2]), dia(4)); assert.equal(j.seq, 2); assert.equal(j.escudos, 0); assert.deepEqual(j.congelados, [dia(3)]);
  j = calc(seguidos([1, 2]), dia(5)); assert.equal(j.seq, 0);
});
test("falta sem sequência não gasta escudo", () => { const j = calc([], dia(5)); assert.equal(j.escudos, 1); assert.equal(j.seq, 0); });
test("7 dias dão escudo, no máximo 2", () => {
  const j = calc(seguidos([...Array(30).keys()].map((n) => n + 1).filter((n) => n % 7)), dia(30));
  assert.equal(j.escudos, 2); assert.equal(j.seq, 26); assert.equal(j.mult, 1.5);
  assert.ok(j.conquistas.find((c) => c.id === "sp").ok);
});
test("recorde usa o histórico antigo como base; primeira vez não conta", () => {
  const velho = T("2026-12-20", "mu", [S("Barra pronada", 5)]);
  assert.equal(soma(calc([velho, T(dia(2), "mu", [S("Barra pronada", 5), S("Rosca direta", 9)])], dia(2)), "rec:"), 0);
  assert.equal(soma(calc([velho, T(dia(2), "mu", [S("Barra pronada", 6)])], dia(2)), "rec:"), 40);
});
test("séries: teto de 60, aquecimento e vazias fora", () => {
  const m = Array.from({ length: 30 }, () => S("Flexão", 10));
  assert.equal(soma(calc([T(dia(2), "mu", m)], dia(2)), "series:"), 60);
  assert.equal(soma(calc([T(dia(2), "mu", [S("Flexão", 10, { tipo_serie: "A" }), S("Flexão", null)])], dia(2)), "series:"), 0);
});
test("pesagem pontua uma vez por semana e ignora o valor", () => {
  const p = [{ data: dia(1), kg: 110 }, { data: dia(2), kg: 115 }];
  assert.equal(soma(calc([], dia(3), p), "peso:"), 15);
});
test("missões do dia são fixas, distintas e cabem no tipo de dia", () => {
  for (let n = 0; n < 400; n++) { const a = J.missoesDoDia(dia(n), PLAN); assert.deepEqual(a, J.missoesDoDia(dia(n), PLAN)); assert.equal(new Set(a).size, a.length); assert.equal(a.length, n % 7 ? 3 : 2); assert.ok(a.every(Boolean)); }
});
test("desafio muda a cada semana, inclusive no horário de verão de outros fusos", () => {
  for (let n = 0; n < 700; n += 7) assert.notEqual(J.desafioDe(dia(n)).id, J.desafioDe(dia(n + 7)).id);
});
test("chefe: vida proporcional no 1º mês e recompensa única", () => {
  assert.equal(J.chefeDe("2026-12", inicio).vida, 500); assert.equal(J.chefeDe("2027-01", inicio).vida, 3100);
  const j = calc(seguidos([1, 2, 3, 4]).map((t) => ({ ...t, series: Array.from({ length: 20 }, () => S("Flexão", 10)) })), dia(4));
  assert.equal(j.extrato.filter((e) => e.chave === "chefe:2026-12").length, 1); assert.ok(j.chefe.derrotado);
});
test("chefe: ponto fraco tira vida em dobro sem mudar os pontos; fica furioso na metade", () => {
  const ini = "2027-01-04", d = (ts) => J.calcular({ treinos: ts, pesos: [], hoje: ini, inicio: ini, plan: PLAN }); // janeiro: fraco contra muay thai
  const mt = d([T(ini, "mt")]), mu = d([T(ini, "mu")]), dano = (j) => j.chefe.vida - j.chefe.resta;
  assert.equal(dano(mt), mt.xp + 50); assert.equal(dano(mu), mu.xp); assert.equal(mt.chefe.furioso, false); assert.equal(mt.chefe.fraqueza, "Muay thai");
  const fim = "2026-12-31", f = J.calcular({ treinos: [T(fim, "mu")], pesos: [], hoje: fim, inicio: fim, plan: PLAN });
  assert.ok(f.chefe.furioso || f.chefe.derrotado); assert.notEqual(f.chefe.fala, mt.chefe.fala);
  assert.equal(new Set(J.CHEFES.map((c) => c.id)).size, 12); J.CHEFES.forEach((c) => assert.equal(c.falas.length, 3));
});
test("chefes: imagem existe, é leve e está no cache offline", () => {
  const fs = require("fs"), p = require("path").join(__dirname, "../app/"), sw = fs.readFileSync(p + "sw.js", "utf8");
  J.CHEFES.forEach((c) => { const t = fs.statSync(p + "chefes/" + c.id + ".webp").size; assert.ok(t > 3000 && t < 70000, c.id + " " + t); assert.ok(sw.includes('"' + c.id + '"')); });
});
test("missão de flexão conta as variações (aberta, diamante)", () => {
  let n = 0; while (!J.missoesDoDia(dia(n), PLAN).includes("flexao")) n++;
  const j = calc([T(dia(n), "mt", [S("Flexão Aberta", 12), S("Flexão Diamante", 8)])], dia(n));
  assert.ok(j.missoes.find((m) => m.id === "flexao").ok);
});
test("níveis", () => {
  assert.equal(J.nivelDe(199).nivel, 1); assert.equal(J.nivelDe(200).nivel, 2); assert.equal(J.nivelDe(499).nivel, 2); assert.equal(J.nivelDe(500).nivel, 3); assert.equal(J.nivelDe(500).titulo, "Aprendiz");
});
test("ganhos batem com a diferença; apagar devolve os pontos", () => {
  const a = calc([], dia(1)), b = calc([T(dia(1), "mt")], dia(1)), g = J.ganhos(a, b);
  assert.equal(g.xp, b.xp); assert.equal(g.itens.reduce((x, e) => x + e.xp, 0), g.xp); assert.deepEqual(g.novas.map((c) => c.id), ["t1"]);
  assert.ok(J.ganhos(b, a).xp < 0);
});

test("cardio: vale pontos, não soma nem quebra a sequência, e 5 km dá conquista", () => {
  const base = seguidos([1, 2]), k = [{ data: dia(2), tipo: "corda", minutos: 10 }, { data: dia(2), tipo: "corrida", minutos: 35, km: 5 }, { data: dia(-3), tipo: "corrida", km: 9 }];
  const a = calc(base, dia(2)), j = J.calcular({ treinos: base, pesos: [], cardios: k, hoje: dia(2), inicio, plan: PLAN });
  assert.equal(j.seq, a.seq); assert.equal(soma(j, "cardio:"), 50); assert.equal(j.xp - a.xp, 50); assert.ok(j.conquistas.find((c) => c.id === "k5").ok); assert.equal(j.conquistas.find((c) => c.id === "k1").v, 1);
  assert.equal(J.calcular({ treinos: [], pesos: [], cardios: k, hoje: dia(3), inicio, plan: PLAN }).seq, 0);
});
test("objetivos: 100 pontos cada, conquista, e não mexem na sequência", () => {
  const base = seguidos([1, 2]), o = [{ objetivo: "barra5", data: dia(2) }, { objetivo: "flexao10", data: dia(2) }, { objetivo: "xx", data: dia(2) }];
  const a = calc(base, dia(2)), j = J.calcular({ treinos: base, pesos: [], objetivos: o, hoje: dia(2), inicio, plan: PLAN }), ok = (id) => j.conquistas.find((c) => c.id === id).ok;
  assert.equal(j.xp - a.xp, 200); assert.equal(j.seq, a.seq); assert.ok(ok("b5") && ok("f10") && !ok("b10"));
});
