// Banco no próprio aparelho (sem conta): responde como o Supabase, mas guarda tudo no localStorage.
// Para voltar ao login: em index.html trocar este script pelo do Supabase, tirar semConta do config.js e ajustar o sw.js.
(function () {
  const CHAVE = "ft_banco", TABS = ["config", "pesagens", "treinos", "series", "rotinas"];
  const UNICO = { config: ["user_id"], pesagens: ["data"], treinos: ["data", "tipo"] };
  const novoId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const vazio = () => Object.fromEntries(TABS.map((t) => [t, []]));
  function ler() {
    const g = localStorage.getItem(CHAVE); if (g) return { ...vazio(), ...JSON.parse(g) };
    // primeira vez: aproveita os últimos dados que a versão com conta deixou no aparelho
    const b = vazio();
    try {
      const v = JSON.parse(localStorage.getItem("ft_dados") || "null");
      if (v) juntar(b, { config: [{ meta_kg: v.metaKg }], pesagens: v.pesos, treinos: v.treinos, rotinas: v.rotinas, series: (v.treinos || []).flatMap((t) => (t.series || []).map((s) => ({ ...s, treino_id: t.id }))) });
    } catch (e) {}
    return b;
  }
  const gravar = (b) => localStorage.setItem(CHAVE, JSON.stringify(b));

  // Junta uma cópia ao que já existe: nunca apaga nem troca o que está no aparelho
  function juntar(b, c) {
    const n = (v) => (v == null || !isFinite(Number(v)) ? null : Number(v)), txt = (v, max) => (v == null ? null : String(v).slice(0, max));
    const id = (v) => (/^[\w-]{1,64}$/.test(v) ? v : novoId()), dia = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v), lista = (v) => (Array.isArray(v) ? v : []), agora = new Date().toISOString();
    const r = { treinos: 0, rotinas: 0, pesagens: 0 };
    if (!b.config.length && lista(c.config)[0] && n(c.config[0].meta_kg)) b.config.push({ user_id: "local", meta_kg: n(c.config[0].meta_kg) });
    lista(c.pesagens).forEach((p) => { if (dia(p.data) && n(p.kg) && !b.pesagens.some((x) => x.data === p.data)) { b.pesagens.push({ id: id(p.id), data: p.data, kg: n(p.kg) }); r.pesagens++; } });
    lista(c.treinos).forEach((t) => {
      if (!dia(t.data) || !["mt", "mu", "ou"].includes(t.tipo) || b.treinos.some((x) => x.data === t.data && x.tipo === t.tipo)) return;
      const tid = id(t.id); r.treinos++;
      b.treinos.push({ id: tid, data: t.data, tipo: t.tipo, nota: txt(t.nota, 400), duracao_seg: n(t.duracao_seg) });
      lista(c.series).filter((s) => s.treino_id === t.id).forEach((s) => b.series.push({ id: id(s.id), treino_id: tid, exercicio: txt(s.exercicio, 60) || "Exercício", ordem: n(s.ordem) || 0, serie: n(s.serie) || 1, reps: n(s.reps), segundos: n(s.segundos), carga_kg: n(s.carga_kg), tipo_serie: ["A", "F", "N"].includes(s.tipo_serie) ? s.tipo_serie : null }));
    });
    lista(c.rotinas).forEach((o) => {
      if (!o.nome || b.rotinas.some((x) => x.id === o.id || x.nome === o.nome)) return; r.rotinas++;
      b.rotinas.push({ id: id(o.id), nome: txt(o.nome, 60), ordem: n(o.ordem) || 0, criado_em: txt(o.criado_em, 40) || agora, exercicios: lista(o.exercicios).map((e) => ({ nome: txt(e.nome, 60) || "Exercício", unid: e.unid === "seg" ? "seg" : "reps", descanso: n(e.descanso) ?? 90, nota: txt(e.nota, 140) || "", sets: lista(e.sets).map((s) => ({ tipo: ["A", "F"].includes(s.tipo) ? s.tipo : "N", alvo: n(s.alvo), kg: n(s.kg) })) })) });
    });
    return r;
  }

  function from(tab) {
    let op = "select", corpo = null, um = false; const filtros = [], ordens = [];
    const q = {
      select: () => q, order: (c) => (ordens.push(c), q), single: () => ((um = true), q), maybeSingle: () => ((um = true), q),
      insert: (c) => ((op = "insert"), (corpo = c), q), upsert: (c) => ((op = "upsert"), (corpo = c), q), update: (c) => ((op = "update"), (corpo = c), q), delete: () => ((op = "delete"), q),
      eq: (c, v) => (filtros.push((r) => r[c] === v), q), in: (c, vs) => (filtros.push((r) => vs.includes(r[c])), q),
      then: (ok, er) => Promise.resolve().then(() => {
        const b = ler(), passa = (r) => filtros.every((f) => f(r)); let out = b[tab].filter(passa);
        if (op === "select") {
          if (tab === "treinos") out = out.map((t) => ({ ...t, series: b.series.filter((s) => s.treino_id === t.id) }));
          out.sort((x, y) => { for (const c of ordens) { if (x[c] < y[c]) return -1; if (x[c] > y[c]) return 1; } return 0; });
        } else {
          if (op === "update") out.forEach((r) => Object.assign(r, corpo));
          if (op === "delete") { const fora = new Set(out); b[tab] = b[tab].filter((r) => !fora.has(r)); if (tab === "treinos") b.series = b.series.filter((s) => !out.some((t) => t.id === s.treino_id)); }
          if (op === "insert" || op === "upsert") out = [].concat(corpo).map((c) => {
            const velho = UNICO[tab] && b[tab].find((r) => UNICO[tab].every((k) => r[k] === c[k]));
            if (velho && op === "insert") throw new Error("já existe um registro nesse dia");
            if (velho) return Object.assign(velho, c);
            const r = { id: novoId(), criado_em: new Date().toISOString(), ...c }; b[tab].push(r); return r;
          });
          gravar(b);
        }
        return { data: JSON.parse(JSON.stringify(um ? out[0] || null : out)), error: null };
      }).catch((e) => ({ data: null, error: { message: /quota/i.test(e.name + e.message) ? "o iPhone está sem espaço" : e.message } })).then(ok, er)
    };
    return q;
  }
  const session = { user: { id: "local", email: "" } };
  window.supabase = { createClient: () => ({ from, auth: { getSession: async () => ({ data: { session } }), onAuthStateChange() {} } }) };
  window.BancoLocal = {
    copia: () => JSON.stringify({ app: "FitTracker", feita_em: new Date().toISOString(), ...ler() }),
    restaurar(texto) { const c = JSON.parse(texto); if (!c || !Array.isArray(c.treinos) || !Array.isArray(c.series)) throw new Error("formato"); const b = ler(), r = juntar(b, c); gravar(b); return r; }
  };
  // já fixa os dados da versão antiga no lugar novo e pede ao aparelho para não limpar
  try { if (!localStorage.getItem(CHAVE)) gravar(ler()); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
})();
