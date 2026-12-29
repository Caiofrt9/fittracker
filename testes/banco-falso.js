// Supabase de mentira para testes e demonstração: guarda tudo na memória.
(function () {
  const banco = window.BANCO || { treinos: [], pesagens: [], config: [{ user_id: "u", meta_kg: 80 }], rotinas: [], series: [] };
  banco.cardios = banco.cardios || []; banco.objetivos = banco.objetivos || []; window.BANCO = banco; let id = 1;
  const chave = { treinos: ["data", "tipo"], pesagens: ["data"], cardios: ["data", "tipo"], objetivos: ["objetivo"], config: ["user_id"] };
  function Q(tab) {
    let op = "select", corpo = null, filtros = [], um = false;
    const q = {
      select: () => q, order: () => q, single: () => ((um = true), q), maybeSingle: () => ((um = true), q),
      insert: (b) => ((op = "insert"), (corpo = b), q), upsert: (b) => ((op = "upsert"), (corpo = b), q),
      update: (b) => ((op = "update"), (corpo = b), q), delete: () => ((op = "delete"), q), eq: (c, v) => (filtros.push((r) => r[c] === v), q), in: (c, vs) => (filtros.push((r) => vs.includes(r[c])), q),
      then: (ok, er) => Promise.resolve().then(() => {
        if (window.FALHAR === 1 || window.FALHAR === op + " " + tab) return { data: null, error: { message: "sem rede" } };
        const passa = (r) => filtros.every((f) => f(r)); let out;
        if (op === "select") { out = banco[tab].filter(passa); if (tab === "treinos") out = out.map((t) => ({ ...t, series: banco.series.filter((s) => s.treino_id === t.id) })); if (chave[tab] && tab !== "config") out = out.slice().sort((a, b) => a.data.localeCompare(b.data)); }
        if (op === "insert" || op === "upsert") out = [].concat(corpo).map((b) => { const velho = chave[tab] && banco[tab].find((r) => chave[tab].every((c) => r[c] === b[c])); if (velho && op === "insert") throw new Error("duplicate key"); if (velho) return Object.assign(velho, b); const n = { id: "n" + id++, ...b }; banco[tab].push(n); return n; });
        if (op === "update") { out = banco[tab].filter(passa); out.forEach((r) => Object.assign(r, corpo)); }
        if (op === "delete") { out = banco[tab].filter(passa); banco[tab] = banco[tab].filter((r) => !passa(r)); if (tab === "treinos") banco.series = banco.series.filter((s) => !out.some((t) => t.id === s.treino_id)); }
        return { data: JSON.parse(JSON.stringify(um ? out[0] || null : out)), error: null };
      }).catch((e) => ({ data: null, error: e })).then(ok, er)
    };
    return q;
  }
  const session = { user: { id: "u", email: "teste@exemplo.com" } };
  window.supabase = { createClient: () => ({ from: Q, auth: { getSession: async () => ({ data: { session: window.SEMLOGIN ? null : session } }), getUser: async () => ({ error: window.CONTA_APAGADA ? { status: 403 } : null }),
    signUp: async (d) => ((window.CRIOU = d), { data: { session: null }, error: null }), signInWithPassword: async (d) => { if (window.SENHA_ERRADA) return { error: { message: "Invalid login credentials" } }; setTimeout(() => window.AUTH("SIGNED_IN", session)); return { data: { session }, error: null }; }, onAuthStateChange(f) { window.AUTH = f; if (window.RECUPERAR) setTimeout(() => f("PASSWORD_RECOVERY", session)); },
    updateUser: async (d) => { window.SENHA = d.password; return { error: window.ERRO_SENHA || null }; }, resetPasswordForEmail: async (e, o) => { window.PEDIU = [e, o.redirectTo]; return { error: null }; }, signOut: async () => {} } }) };
})();
