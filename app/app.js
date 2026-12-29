(function () {
  "use strict";
  // ---------- utilidades ----------
  const $ = (id) => document.getElementById(id);
  const MESES = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
  const DOW = ["dom","seg","ter","qua","qui","sex","sáb"];
  const PLAN = { 1: "mt", 3: "mt", 5: "mt", 2: "mu", 4: "mu", 6: "mu" };
  const NOME = { mt: "Muay thai", mu: "Musculação", ou: "Outro" };
  const COR = { mt: "var(--gold)", mu: "var(--blue)", ou: "var(--gray)" };
  const EXS = [
    { n: "Barra pronada", u: "reps" }, { n: "Barra supinada", u: "reps" }, { n: "Negativa na barra", u: "reps" },
    { n: "Barra escapular", u: "reps" }, { n: "Remada nas argolas", u: "reps" }, { n: "Rosca direta", u: "reps" },
    { n: "Face pull", u: "reps" }, { n: "Dead hang", u: "seg" }, { n: "Flexão", u: "reps" },
    { n: "Mergulho nas argolas", u: "reps" }, { n: "Agachamento", u: "reps" }, { n: "Prancha", u: "seg" }
  ];
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const parse = (s) => { const [a, b, c] = s.split("-").map(Number); return new Date(a, b - 1, c); };
  const hoje = () => iso(new Date());
  const fmtKg = (n) => Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtD = (s) => { const d = parse(s); return pad(d.getDate()) + "/" + pad(d.getMonth() + 1); };
  const fmtDLong = (s) => { const d = parse(s); return DOW[d.getDay()] + ", " + d.getDate() + " de " + MESES[d.getMonth()]; };
  const num = (v) => { if (v === "" || v == null) return null; const n = Number(String(v).replace(",", ".")); return isFinite(n) ? n : null; };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let toastT;
  function toast(t) { const el = $("toast"); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), 2600); }

  // ---------- estado ----------
  let sb = null, user = null;
  let pesos = [], treinos = [], cardios = [], objetivos = [], kd = null, metaKg = 80, temMeta = false;
  let calView = new Date(); calView.setDate(1);
  let calSel = hoje();
  let draft = null, mk = null;
  let authMode = "in";
  let exSel = null;
  let jogo = null, carregou = false; // carregou: os dados reais já chegaram ao menos uma vez
  let rotinas = [], sessao = null, rotEdit = null, descanso = null;

  // ---------- início ----------
  const cfg = window.CANTO_CONFIG || {};
  $("boot").hidden = true;
  if (!cfg.supabaseUrl || cfg.supabaseUrl.indexOf("COLE_AQUI") === 0 || !window.supabase) {
    $("vSetup").hidden = false;
    if (!window.supabase && cfg.supabaseUrl && cfg.supabaseUrl.indexOf("COLE_AQUI") !== 0) {
      $("vSetup").querySelector("p").textContent = "Não consegui carregar a conexão com o banco. Confira sua internet e abra o app de novo.";
    }
    return;
  }
  let recuperando = /type=recovery/.test(location.hash); // veio do link "Esqueci a senha"
  const linkVencido = /error_code=/.test(location.hash);
  sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } });

  if ("serviceWorker" in navigator) {
    const tinha = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register("sw.js").catch(() => {});
    // chegou versão nova: recarrega sozinho, menos se houver algo sendo preenchido
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (tinha && !draft && !rotEdit && !mk && !kd && !$("pKg").value && $("fest").hidden) location.reload(); });
  }

  sb.auth.getSession().then(({ data }) => onSession(data.session));
  sb.auth.onAuthStateChange((e, session) => { if (e === "PASSWORD_RECOVERY") recuperando = true; onSession(session); if (user && recuperando) pedirSenhaNova(); });
  if (linkVencido) { $("aMsg").className = "msg err"; $("aMsg").textContent = "Esse link venceu ou já foi usado. Toque em Esqueci a senha para receber outro."; }

  function onSession(session) {
    const u = session ? session.user : null;
    if (u && user && u.id === user.id) return;
    user = u;
    $("vAuth").hidden = !!user;
    $("vApp").hidden = !user;
    if (user) { $("ajEmail").textContent = user.email; $("nEmail").value = user.email; abrirGuardado(); loadAll(); conferirConta(); }
  }
  // login salvo de uma conta que não existe mais: volta para a tela de entrada
  async function conferirConta() {
    const { error } = await sb.auth.getUser();
    if (!error || ![401, 403, 404].includes(error.status)) return;
    await sb.auth.signOut({ scope: "local" }); user = null; carregou = false; $("vApp").hidden = true; $("vAuth").hidden = false;
  }

  // ---------- login ----------
  document.querySelectorAll("#authTabs button").forEach((b) => b.addEventListener("click", () => {
    authMode = b.dataset.m;
    document.querySelectorAll("#authTabs button").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
    $("aGo").textContent = authMode === "in" ? "Entrar" : "Criar conta";
    $("aEsqueci").hidden = authMode !== "in";
    $("aPass").autocomplete = authMode === "in" ? "current-password" : "new-password";
    $("aMsg").textContent = "";
  }));
  $("fAuth").addEventListener("submit", async (e) => {
    e.preventDefault();
    const m = $("aMsg"); m.className = "msg"; m.textContent = "";
    const email = $("aEmail").value.trim(), password = $("aPass").value;
    $("aGo").disabled = true;
    try {
      if (authMode === "in") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await sb.auth.signUp({ email, password });
        if (error) throw error;
        if (!data.session) { // sem confirmação por e-mail: entra na hora
          const r = await sb.auth.signInWithPassword({ email, password });
          if (r.error) throw /invalid login/i.test(r.error.message) ? new Error("already registered") : r.error;
        }
      }
    } catch (err) {
      m.className = "msg err";
      const t = (err && err.message) || "";
      m.textContent = /invalid login/i.test(t) ? "E-mail ou senha incorretos." :
        /not confirmed/i.test(t) ? "Confirme seu e-mail pelo link que chegou na caixa de entrada." :
        /already registered/i.test(t) ? "Esse e-mail já tem conta. Use Entrar, ou Esqueci a senha." :
        /password/i.test(t) ? "A senha precisa ter pelo menos 6 caracteres." :
        "Não deu certo: " + t;
    }
    $("aGo").disabled = false;
  });
  // ---------- senha ----------
  $("aEsqueci").addEventListener("click", async () => {
    const m = $("aMsg"), email = $("aEmail").value.trim(); m.className = "msg";
    if (!email || !$("aEmail").checkValidity()) { m.className = "msg err"; m.textContent = "Escreva seu e-mail acima e toque de novo."; $("aEmail").focus(); return; }
    const b = $("aEsqueci"); b.disabled = true;
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    b.disabled = false; m.className = error ? "msg err" : "msg";
    m.textContent = !error ? "Se esse e-mail tiver conta, o link chega em alguns minutos. Olhe também o spam." : error.status === 429 ? "Muitos pedidos seguidos. Espere um pouco e tente de novo." : "Não deu certo: " + error.message;
  });
  function pedirSenhaNova() { recuperando = false; history.replaceState(null, "", location.pathname); go("tabAj"); $("nMsg").className = "msg"; $("nMsg").textContent = "Crie sua senha nova aqui."; $("nSenha").focus(); }
  $("fSenha").addEventListener("submit", async (e) => {
    e.preventDefault();
    const m = $("nMsg"), s = $("nSenha").value; m.className = "msg err";
    if (s !== $("nSenha2").value) { m.textContent = "As duas senhas estão diferentes."; return; }
    $("nGo").disabled = true;
    const { error } = await sb.auth.updateUser({ password: s });
    $("nGo").disabled = false;
    if (error) {
      m.textContent = error.code === "same_password" ? "Essa já é a sua senha atual." : error.code === "weak_password" ? "Senha fraca. Use uma maior ou misture letras e números." :
        /reauth|session/i.test((error.code || "") + error.message) ? "Por segurança, saia e use Esqueci a senha na tela de entrada." : "Não salvou: " + error.message;
      return;
    }
    $("fSenha").reset(); $("nEmail").value = user.email; m.className = "msg"; m.textContent = "Senha trocada. Use a nova nas próximas vezes.";
  });
  $("ajSair").addEventListener("click", async () => { await sb.auth.signOut(); try { localStorage.removeItem("ft_dados"); } catch (e) {} user = null; carregou = false; $("vApp").hidden = true; $("vAuth").hidden = false; });

  // ---------- dados ----------
  // Cópia dos últimos dados no aparelho: a tela abre na hora, enquanto os atuais chegam
  function abrirGuardado() {
    try { const g = JSON.parse(localStorage.getItem("ft_dados") || "null"); if (!g || g.uid !== user.id) return; ({ pesos, treinos, rotinas, metaKg } = g); cardios = g.cardios || []; objetivos = g.objetivos || []; renderAll(); } catch (e) {}
  }
  async function loadAll(quieto) {
    $("topNote").textContent = "carregando…";
    try {
      let [p, t, c, r, k, o] = await Promise.all([
        sb.from("pesagens").select("id,data,kg").order("data"),
        sb.from("treinos").select("id,data,tipo,nota,duracao_seg,series(id,exercicio,ordem,serie,reps,segundos,carga_kg,tipo_serie)").order("data"),
        sb.from("config").select("meta_kg").maybeSingle(),
        sb.from("rotinas").select("id,nome,exercicios,ordem,criado_em").order("ordem").order("criado_em"),
        sb.from("cardios").select("id,data,tipo,minutos,km").order("data"),
        sb.from("objetivos").select("objetivo,data").order("data")
      ]);
      if (r.error) throw r.error; if (k.error) throw k.error; if (o.error) throw o.error;
      cardios = (k.data || []).map((x) => ({ ...x, km: x.km == null ? null : Number(x.km) }));
      rotinas = r.data || []; objetivos = o.data || [];
      if (p.error) throw p.error; if (t.error) throw t.error;
      pesos = (p.data || []).map((r) => ({ ...r, kg: Number(r.kg) }));
      treinos = (t.data || []).map((r) => ({ ...r, series: (r.series || []).sort((a, b) => a.ordem - b.ordem || a.serie - b.serie) }));
      temMeta = !!c.data && !c.error; if (c.data && c.data.meta_kg != null) metaKg = Number(c.data.meta_kg);
      $("topNote").textContent = ""; carregou = true;
      try { localStorage.setItem("ft_dados", JSON.stringify({ uid: user.id, pesos, treinos, cardios, objetivos, rotinas, metaKg })); } catch (e) {}
    } catch (err) {
      $("topNote").textContent = "sem conexão";
      if (!quieto) toast("Não consegui carregar seus dados. Confira a internet.");
    }
    renderAll();
    if (carregou && !enviando && localStorage.getItem("ft_banco")) enviarDoAparelho();
  }

  // Treinos marcados na versão sem conta: vão para a conta no primeiro login (só o que ela ainda não tem)
  let enviando = false;
  async function enviarDoAparelho() {
    if (enviando) return; enviando = true;
    try {
      const b = JSON.parse(localStorage.getItem("ft_banco") || "null"); if (!b) return;
      const ok = (r) => { if (r.error) throw r.error; return r.data; }, uid = user.id; let n = 0;
      for (const t of b.treinos || []) {
        const series = (b.series || []).filter((s) => s.treino_id === t.id), ja = treinos.find((x) => x.data === t.data && x.tipo === t.tipo);
        if (ja && (ja.series.length || !series.length)) continue;
        const tid = ja ? ja.id : ok(await sb.from("treinos").insert({ user_id: uid, data: t.data, tipo: t.tipo, nota: t.nota ?? null, duracao_seg: t.duracao_seg ?? null }).select("id").single()).id;
        if (series.length) ok(await sb.from("series").insert(series.map((s) => ({ user_id: uid, treino_id: tid, exercicio: s.exercicio, ordem: s.ordem, serie: s.serie, reps: s.reps ?? null, segundos: s.segundos ?? null, carga_kg: s.carga_kg ?? null, tipo_serie: s.tipo_serie ?? null }))));
        n++;
      }
      const ps = (b.pesagens || []).filter((p) => !pesos.some((x) => x.data === p.data)), rs = (b.rotinas || []).filter((r) => !rotinas.some((x) => x.nome === r.nome));
      if (ps.length) ok(await sb.from("pesagens").insert(ps.map((p) => ({ user_id: uid, data: p.data, kg: p.kg }))));
      if (rs.length) ok(await sb.from("rotinas").insert(rs.map((r) => ({ user_id: uid, nome: r.nome, exercicios: r.exercicios, ordem: r.ordem || 0 }))));
      const m = (b.config || [])[0]; if (m && !temMeta) ok(await sb.from("config").upsert({ user_id: uid, meta_kg: m.meta_kg }));
      localStorage.setItem("ft_banco_enviado", JSON.stringify(b)); localStorage.removeItem("ft_banco"); // fica uma cópia no aparelho
      if (n + ps.length + rs.length) { await loadAll(); toast("Seus dados do iPhone agora estão na conta."); }
    } catch (e) { toast("Ainda não consegui enviar os treinos deste iPhone. Tento de novo quando você reabrir o app."); }
    finally { enviando = false; }
  }

  function inicioData() {
    const ds = pesos.map((p) => p.data).concat(treinos.map((t) => t.data)).sort();
    return ds[0] || null;
  }
  const cardiosDoDia = (s) => cardios.filter((c) => c.data === s);
  function treinosDoDia(s) { return treinos.filter((t) => t.data === s); }
  // Antes do dia de início (config.js) nenhum dia conta como falta
  const antesDoInicio = (s) => !!cfg.jogoInicio && s < cfg.jogoInicio;
  function faltou(s) { const ini = inicioData(); return !!ini && s >= ini && !antesDoInicio(s) && s < hoje() && !!PLAN[parse(s).getDay()] && !treinosDoDia(s).length; }
  function melhorReps(nome) {
    let best = null;
    treinos.forEach((t) => t.series.forEach((s) => { if (s.exercicio === nome && s.reps != null && s.tipo_serie !== "A" && (!best || s.reps > best.v)) best = { v: s.reps, data: t.data }; }));
    return best;
  }

  // ---------- navegação ----------
  const TITLES = { tabHome: "Início", tabTreino: "Treinar", tabCal: "Calendário", tabEvo: "Evolução", tabAj: "Ajustes", tabJogo: "Jornada" };
  let tab = "tabHome";
  function go(t) {
    tab = t;
    document.querySelectorAll(".tab").forEach((s) => (s.hidden = s.id !== t));
    document.querySelectorAll("#tabs button").forEach((b) => { if (b.dataset.tab === t) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    $("title").textContent = TITLES[t];
    if (t === "tabTreino") treinoModo(draft ? "manual" : null); else atualizarBanner();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll("#tabs button[data-tab]").forEach((b) => b.addEventListener("click", () => { if (b.dataset.tab === "tabTreino") draft = null; go(b.dataset.tab); }));

  // ---------- botão + (menu de ações) ----------
  function fabMenu(abrir) {
    $("fabMenu").hidden = !abrir; $("fabBg").hidden = !abrir;
    $("fab").setAttribute("aria-expanded", abrir ? "true" : "false"); $("fab").classList.toggle("on", abrir);
  }
  $("fab").addEventListener("click", () => fabMenu($("fabMenu").hidden));
  $("fabBg").addEventListener("click", () => fabMenu(false));
  $("fmMarcar").addEventListener("click", () => { fabMenu(false); abrirMarcar(hoje()); });
  $("fmPeso").addEventListener("click", () => { fabMenu(false); irPesar(); });
  $("fmAjustes").addEventListener("click", () => { fabMenu(false); go("tabAj"); });

  function renderAll() { calcularJogo(); renderHome(); renderJogo(); renderCardio(); renderObjetivos(); renderCal(); renderPeso(); renderExEvo(); renderHub(); $("mKg").value = fmtKg(metaKg); }

  // =====================================================================
  // JOGO: telas e comemoração (as contas ficam em jogo.js)
  // =====================================================================
  function calcularJogo() { jogo = Jogo.calcular({ treinos, pesos, cardios, objetivos, hoje: hoje(), inicio: cfg.jogoInicio || hoje(), plan: PLAN }); }
  function coberto(s) { return !!jogo && jogo.congelados.includes(s); }
  const plural = (n, um, varios) => n + " " + (n === 1 ? um : varios);
  const barra = (v, max) => '<div class="bar"><i style="width:' + Math.min(100, (v / max) * 100) + '%"></i></div>';
  const fmtN = (n) => n.toLocaleString("pt-BR");

  function renderJogo() {
    const j = jogo;
    $("jNivel").textContent = j.nivel; $("jTitulo").textContent = j.titulo;
    $("jAnel").style.setProperty("--p", (j.noNivel / j.precisa) * 100 + "%");
    $("jFalta").textContent = "faltam " + fmtN(j.precisa - j.noNivel) + " para o nível " + (j.nivel + 1);
    // contador de treinos seguidos
    const feitoHoje = treinosDoDia(hoje()).length > 0, folga = !PLAN[new Date().getDay()], p = j.proxMult;
    $("jSeqCard").classList.toggle("zero", !j.seq); $("jSeqCard").classList.toggle("feito", feitoHoje);
    $("jSeq").textContent = j.seq; $("jSeqT").textContent = j.seq === 1 ? "treino seguido" : "treinos seguidos";
    $("jRec").textContent = "recorde: " + j.melhorSeq;
    const cheios = j.seq ? ((j.seq - 1) % 7) + 1 : 0;
    $("jSeqD").innerHTML = Array.from({ length: 7 }, (_, i) => '<i class="' + (i < cheios ? "ok" : i === cheios && !feitoHoje && !folga ? "prox" : "") + '"></i>').join("");
    const bonus = p ? " Com " + p.dias + " seguidos, os treinos valem ×" + String(p.mult).replace(".", ",") + "." : "";
    $("jSeqMsg").textContent = feitoHoje ? "Hoje está garantido!" + bonus
      : folga ? (j.seq ? "Folga hoje: sua sequência está segura." : "Folga hoje. Comece sua sequência amanhã.")
      : j.seq ? "Treine hoje para chegar a " + (j.seq + 1) + "." + bonus : "Marque o treino de hoje e comece sua sequência.";
    $("jEsc").textContent = "🛡️ " + j.escudos; $("jEsc").setAttribute("aria-label", plural(j.escudos, "escudo", "escudos"));
    $("jMult").hidden = j.mult === 1; $("jMult").textContent = "×" + String(j.mult).replace(".", ",");

    const ok = j.missoes.filter((m) => m.ok).length, m = $("jMis"); m.textContent = "";
    $("jMisN").textContent = ok + " de " + j.missoes.length;
    j.missoes.forEach((x) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "missao" + (x.ok ? " ok" : ""); b.disabled = x.ok;
      b.innerHTML = '<span class="mi-ck" aria-hidden="true">' + (x.ok ? "✓" : "") + "</span><span>" + esc(x.texto) + (x.alvo > 1 && !x.ok ? ' <small class="muted num">' + x.v + "/" + x.alvo + "</small>" : "") + '</span><b class="num">+' + x.xp + "</b>";
      b.setAttribute("aria-label", x.texto + (x.ok ? ", feita" : ", vale " + x.xp + " pontos"));
      b.onclick = () => irMissao(x.id); m.appendChild(b);
    });
    $("jBau").textContent = ok === j.missoes.length ? "Tudo feito hoje: +" + j.bau + " de bônus. Amanhã tem mais." : "Complete todas para ganhar +" + j.bau + " de bônus.";

    const d = j.desafio;
    $("jDes").hidden = !d;
    if (d) $("jDes").innerHTML = '<div class="row-between"><span><span class="lbl">Desafio da semana</span><br><b>' + d.texto + '</b></span><b class="num ' + (d.ok ? "good" : "") + '">' + (d.ok ? "✓ +" : "+") + d.xp + "</b></div>" + barra(d.v, d.alvo) + '<span class="small muted num">' + d.v + " de " + d.alvo + " " + d.u + "</span>";
    const c = j.chefe;
    $("jChefe").hidden = !c; $("jChefe").className = "card chefe" + (c && c.derrotado ? " morto" : c && c.furioso ? " furioso" : "");
    if (c) $("jChefe").innerHTML = '<div class="chefe-pal"><img src="' + c.img + '" alt=""><q>' + c.fala + '</q></div><div class="chefe-txt"><span class="lbl">Chefe do mês' + (c.furioso ? ' · <b class="furia">furioso</b>' : "") + "</span><h2>" + c.nome + '</h2><p class="small muted">' + c.quem + "</p></div>" +
      (c.derrotado ? '<b class="good">Derrotado! Você ganhou +' + c.xp + ".</b>" : barra(c.resta, c.vida) + '<div class="row-between small num"><span class="muted">vida ' + fmtN(c.resta) + " de " + fmtN(c.vida) + '</span><span class="muted">prêmio +' + c.xp + '</span></div><p class="fraco small"><b>Ponto fraco:</b> ' + c.fraqueza + " (dano em dobro)</p>");

    // Jornada
    $("gXp").textContent = fmtN(j.xp); $("gXpD").textContent = "nível " + j.nivel + " · " + j.titulo; $("gSeq").textContent = j.melhorSeq;
    $("gTit").innerHTML = Jogo.TITULOS.map(([n, nome]) => '<li class="' + (j.nivel >= n ? "ok" : "") + (nome === j.titulo ? " atual" : "") + '"><b>' + nome + '</b><span class="small num">nível ' + n + "</span></li>").join("");
    $("gConqN").textContent = j.conquistas.filter((x) => x.ok).length + " de " + j.conquistas.length;
    $("gConq").innerHTML = j.conquistas.map((x) => '<div class="medalha' + (x.ok ? " ok" : "") + '"><span class="med-ic" aria-hidden="true">' + x.icone + "</span><b>" + x.nome + '</b><span class="small muted">' + x.desc + "</span>" + (x.ok ? "" : '<span class="small muted num">' + fmtN(x.v) + "/" + fmtN(x.alvo) + "</span>") + "</div>").join("");
    // coleção: só mostra quem já apareceu; os outros ficam em silhueta
    $("gChN").textContent = new Set(j.derrotados).size + " de " + Jogo.CHEFES.length;
    $("gCh").innerHTML = Jogo.CHEFES.map((x, i) => {
      const venceu = j.derrotados.includes(x.id), agora = !!c && c.id === x.id, visto = venceu || agora;
      return '<div class="carta' + (venceu ? " ok" : agora ? " agora" : "") + '"><img src="chefes/' + x.id + '.webp" alt="" loading="lazy"><b>' + (visto ? x.nome : "???") + '</b><span class="small muted">' + (venceu ? "derrotado" : agora ? "lutando agora" : MESES[i]) + "</span></div>";
    }).join("");
    const ult = j.extrato.slice(-12).reverse();
    $("gExt").innerHTML = ult.length ? ult.map((e) => "<li><span>" + esc(e.nome) + '<br><span class="small muted num">' + fmtD(e.data) + '</span></span><b class="num good">+' + e.xp + "</b></li>").join("") : '<li class="empty">Marque um treino para ganhar os primeiros pontos.</li>';
    $("ajSom").checked = somLigado();
  }
  $("jCard").addEventListener("click", () => go("tabJogo"));
  function irMissao(id) {
    if (id === "pesar") { irPesar(); return; }
    if (id === "treinar") { abrirMarcar(hoje()); return; }
    if (id === "nota") { if (treinosDoDia(hoje()).length) { openDraft(hoje()); go("tabTreino"); $("tNota").focus(); } else { abrirMarcar(hoje()); $("mkNota").focus(); } return; }
    if (id === "descanso") { toast("Essa conta sozinha: 4 dias treinados de domingo a sábado."); return; }
    draft = null; go("tabTreino");
  }

  // ---------- som ----------
  function somLigado() { try { return localStorage.getItem("ft_som") !== "0"; } catch (e) { return true; } }
  $("ajSom").addEventListener("change", () => { try { localStorage.setItem("ft_som", $("ajSom").checked ? "1" : "0"); } catch (e) {} if ($("ajSom").checked) { destravarSom(); fanfarra(false); } });
  function destravarSom() { // o iPhone só libera som a partir de um toque
    if (!somLigado()) return;
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === "suspended") audio.resume(); } catch (e) {}
  }
  function fanfarra(grande) {
    if (navigator.vibrate) { try { navigator.vibrate(grande ? [60, 40, 60, 40, 160] : 60); } catch (e) {} }
    if (!somLigado() || !audio) return;
    try {
      (grande ? [523, 659, 784, 1047, 1319] : [659, 784, 1047]).forEach((f, i) => {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.09;
        o.type = "triangle"; o.frequency.value = f; o.connect(g); g.connect(audio.destination);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.start(t); o.stop(t + 0.32);
      });
    } catch (e) {}
  }

  // ---------- comemoração ----------
  async function recarregarEComemorar() {
    const antes = carregou ? jogo : null; await loadAll();
    if (!antes) return false;
    const g = Jogo.ganhos(antes, jogo);
    if (g.xp <= 0) return false;
    comemorar(g); return true;
  }
  let contagem = null, focoAntes = null;
  function comemorar(g) {
    const j = jogo, calmo = window.matchMedia("(prefers-reduced-motion:reduce)").matches, grande = g.subiu || g.novas.length > 0;
    clearTimeout(toastT); $("toast").hidden = true;
    $("fTopo").innerHTML = g.subiu ? '<span class="lbl">Subiu de nível</span><strong>Nível ' + j.nivel + "</strong><span>" + j.titulo + "</span>" : j.seq > 1 ? "<strong>🔥 " + j.seq + "</strong><span>treinos seguidos</span>" : "<strong>Boa!</strong>";
    const soma = {}; g.itens.forEach((e) => (soma[e.nome] = (soma[e.nome] || 0) + e.xp));
    $("fItens").innerHTML = Object.keys(soma).map((n, i) => '<li style="--i:' + i + '"><span>' + esc(n) + '</span><b class="num">+' + soma[n] + "</b></li>").join("");
    $("fNivel").textContent = "Nível " + j.nivel; $("fNivelXp").textContent = fmtN(j.noNivel) + " de " + fmtN(j.precisa);
    $("fNovas").innerHTML = g.novas.map((c) => '<div class="medalha ok"><span class="med-ic" aria-hidden="true">' + c.icone + "</span><b>" + c.nome + '</b><span class="small muted">' + c.desc + "</span></div>").join("");
    $("fBar").style.width = "0"; $("fConf").textContent = "";
    focoAntes = document.activeElement; $("fest").hidden = false; $("fest").scrollTop = 0; $("fOk").focus({ preventScroll: true });
    requestAnimationFrame(() => requestAnimationFrame(() => ($("fBar").style.width = (j.noNivel / j.precisa) * 100 + "%")));
    clearInterval(contagem);
    if (calmo) $("fXp").textContent = "+" + g.xp + " pontos";
    else {
      const t0 = Date.now();
      const passo = () => { const p = Math.min(1, (Date.now() - t0) / 700); $("fXp").textContent = "+" + Math.round(g.xp * p) + " pontos"; if (p === 1) clearInterval(contagem); };
      passo(); contagem = setInterval(passo, 30);
      const cores = ["#a3e635", "#ff8a3d", "#f4f6f2", "#5f8f1c"];
      for (let i = 0; i < (grande ? 70 : 28); i++) { const p = document.createElement("i"); p.style.cssText = "left:" + Math.random() * 100 + "%;background:" + cores[i % 4] + ";animation-delay:" + Math.random() * 0.5 + "s;animation-duration:" + (1.6 + Math.random() * 1.4) + "s"; $("fConf").appendChild(p); }
    }
    fanfarra(grande);
  }
  function fecharFest() { if ($("fest").hidden) return; clearInterval(contagem); $("fest").hidden = true; if (focoAntes && focoAntes.isConnected) focoAntes.focus({ preventScroll: true }); }
  $("fOk").addEventListener("click", fecharFest);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fecharFest(); else if (e.key === "Tab" && !$("fest").hidden) { e.preventDefault(); $("fOk").focus(); } });

  // ---------- INÍCIO ----------
  function renderHome() {
    $("hMeta").textContent = fmtKg(metaKg).replace(",0", "");
    $("hFim").textContent = fmtKg(metaKg) + " kg";
    if (pesos.length) {
      const i = pesos[0], a = pesos[pesos.length - 1], dif = i.kg - a.kg, tot = i.kg - metaKg;
      const pct = tot > 0 ? Math.max(0, Math.min(100, (dif / tot) * 100)) : 0;
      $("hFill").style.width = pct + "%";
      $("hMetaTxt").textContent = a.kg <= metaKg ? "Meta alcançada!" : "faltam " + fmtKg(a.kg - metaKg) + " kg · " + Math.round(pct) + "%";
      $("hIni").textContent = fmtKg(i.kg) + " kg";
      $("hPeso").textContent = fmtKg(a.kg) + " kg"; $("hPesoD").textContent = "em " + fmtD(a.data) + (dif ? " · " + (dif > 0 ? "−" : "+") + fmtKg(Math.abs(dif)) + " kg desde o início" : "");
    } else {
      $("hMetaTxt").textContent = ""; $("hIni").textContent = ""; $("hPeso").textContent = "Sem pesagem"; $("hPesoD").textContent = "";
    }
    // semana
    const w = $("hWeek"); w.textContent = "";
    const d0 = new Date(); d0.setDate(d0.getDate() - d0.getDay());
    let feitos = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(d0); d.setDate(d0.getDate() + i); const s = iso(d); const ts = treinosDoDia(s);
      if (ts.length) feitos++;
      const el = document.createElement("button"); el.type = "button";
      el.className = "wd" + (ts.length ? " " + (ts.find((t) => t.tipo === "mt") ? "mt" : ts[0].tipo) : coberto(s) ? " coberto" : faltou(s) && PLAN[i] ? " faltou" : "") + (s === hoje() ? " hoje" : "") + (s > hoje() ? " futuro" : "");
      el.innerHTML = "<i><em>" + d.getDate() + "</em></i><span>" + (coberto(s) ? "🛡️" : DOW[i]) + "</span>";
      el.setAttribute("aria-label", fmtDLong(s) + (ts.length ? ": " + ts.map((t) => NOME[t.tipo]).join(" + ") : coberto(s) ? ": escudo usado" : faltou(s) && PLAN[i] ? ": sem treino" : ""));
      if (s <= hoje()) el.onclick = () => abrirMarcar(s);
      w.appendChild(el);
    }
    $("hSemana").textContent = feitos + (feitos === 1 ? " dia treinado" : " dias treinados");

    // dias dos últimos 7 sem registro
    const pend = [];
    for (let k = 7; k >= 1; k--) { const d = new Date(); d.setDate(d.getDate() - k); const s = iso(d); if (faltou(s) && PLAN[d.getDay()]) pend.push(s); }
    $("hPend").hidden = !pend.length;
    $("hPendN").textContent = pend.length + (pend.length === 1 ? " dia" : " dias");
    const pd = $("hPendDias"); pd.textContent = "";
    pend.forEach((s) => { const b = document.createElement("button"); b.type = "button"; b.textContent = DOW[parse(s).getDay()] + " " + fmtD(s); b.onclick = () => abrirMarcar(s); pd.appendChild(b); });

    // hoje
    const plan = PLAN[new Date().getDay()], ts = treinosDoDia(hoje());
    const xpHoje = jogo ? jogo.extrato.filter((e) => e.data === hoje()).reduce((s, e) => s + e.xp, 0) : 0;
    $("hHojeXp").textContent = xpHoje ? "+" + xpHoje + " pontos" : "";
    $("hGo").classList.toggle("feito", !!ts.length);
    if (ts.length) { $("hHoje").textContent = ts.map((t) => NOME[t.tipo]).join(" + ") + " feito ✓"; $("hHojeD").textContent = "Bom trabalho. Ainda dá para completar as missões."; $("hGo").textContent = "Ver treino de hoje"; }
    else if (plan) {
      $("hHoje").textContent = NOME[plan];
      $("hHojeD").textContent = plan === "mt" ? "Treino de muay thai às 19h." : "Comece pela barra fixa pronada, ainda descansado.";
      $("hGo").innerHTML = "Já treinei <span>+" + Jogo.valorTreino(plan, true, jogo ? jogo.hojeMult : 1) + " pontos</span>";
    }
    else { $("hHoje").textContent = "Descanso"; $("hHojeD").textContent = "Domingo é dia de recuperar e não quebra sua sequência."; $("hGo").textContent = "Treinei mesmo assim"; }
  }
  // Um toque marca o treino previsto; sem previsão, abre a janela para escolher
  $("hGo").addEventListener("click", async () => {
    const s = hoje(), plan = PLAN[parse(s).getDay()];
    if (treinosDoDia(s).length || !plan) { abrirMarcar(s); return; }
    destravarSom();
    const b = $("hGo"); b.disabled = true;
    const r = await sb.from("treinos").insert({ user_id: user.id, data: s, tipo: plan });
    if (r.error) toast("Não salvou: " + r.error.message);
    else { toast(NOME[plan] + " marcado hoje."); await recarregarEComemorar(); }
    b.disabled = false;
  });
  $("hSeries").addEventListener("click", () => { draft = null; go("tabTreino"); });
  function irPesar() { setEvoMode("peso"); go("tabEvo"); setTimeout(() => $("pKg").focus(), 50); }

  // ---------- TREINAR ----------
  function seriesToExs(series) {
    const exs = [];
    series.forEach((s) => {
      let ex = exs.find((e) => e.nome === s.exercicio && e.ordem === s.ordem);
      if (!ex) { ex = { nome: s.exercicio, ordem: s.ordem, unid: s.segundos != null && s.reps == null ? "seg" : "reps", sets: [] }; exs.push(ex); }
      ex.sets.push({ v: ex.unid === "seg" ? s.segundos : s.reps, kg: s.carga_kg != null ? Number(s.carga_kg) : null, tipo: s.tipo_serie || null });
    });
    return exs;
  }
  function openDraft(data, tipo) {
    const ts = treinosDoDia(data);
    const t = tipo ? ts.find((x) => x.tipo === tipo) : ts[0];
    const tp = t ? t.tipo : tipo || PLAN[parse(data).getDay()] || "mu";
    draft = t
      ? { id: t.id, origData: t.data, dur: t.duracao_seg, data: t.data, tipo: t.tipo, nota: t.nota || "", exs: seriesToExs(t.series) }
      : { id: null, data, tipo: tp, nota: "", exs: [] };
    renderDraft();
  }
  function renderDraft() {
    $("tData").value = draft.data;
    $("tNota").value = draft.nota;
    document.querySelectorAll("#tTipo button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.t === draft.tipo ? "true" : "false"));
    $("tEditando").hidden = !draft.id;
    $("tEditando").textContent = draft.id ? "Editando o treino de " + fmtDLong(draft.origData) + "." : "";
    $("tSalvar").textContent = draft.id ? "Salvar alterações" : "Salvar treino";
    $("tExBox").hidden = draft.tipo === "mt" && !draft.exs.length;
    renderExs();
  }
  // Miniatura do exercício (toque abre a imagem grande). Sem ilustração, não mostra nada.
  function fig(nome) {
    const e = Exercicios.achar(nome); if (!e) return "";
    return '<button type="button" class="fig" data-fig="' + esc(nome) + '" aria-label="Ver ilustração: ' + esc(nome) + '"><img src="' + e.img + '" alt="" width="56" height="56"></button>';
  }
  function verFig(nome) {
    const e = Exercicios.achar(nome); if (!e) return;
    $("figT").textContent = nome; $("figImg").src = e.img; $("figImg").alt = nome + ". Músculo alvo: " + e.alvo;
    $("figAlvo").textContent = e.alvo; $("figAjuda").textContent = e.ajuda;
    $("figBg").hidden = $("figS").hidden = false; $("figFechar").focus();
  }
  function fecharFig() { $("figBg").hidden = $("figS").hidden = true; }
  document.addEventListener("click", (ev) => { const b = ev.target.closest("[data-fig]"); if (b) verFig(b.dataset.fig); });
  $("figBg").addEventListener("click", fecharFig); $("figFechar").addEventListener("click", fecharFig);
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !$("figS").hidden) { ev.preventDefault(); fecharFig(); } });
  function unidPadrao(n) { const e = EXS.find((x) => x.n === n); if (e) return e.u; for (const t of treinos) for (const s of t.series) if (s.exercicio === n) return s.segundos != null && s.reps == null ? "seg" : "reps"; for (const r of rotinas) for (const x of r.exercicios || []) if (x.nome === n && x.unid) return x.unid; return "reps"; }
  $("tAdd").addEventListener("click", () => abrirPicker((l) => { l.forEach(({ nome, unid }) => draft.exs.push({ nome, unid, sets: [{ v: null, kg: null }] })); renderExs(); }));

  function renderExs() {
    const box = $("tExs"); box.textContent = "";
    if (!draft.exs.length) { box.innerHTML = '<p class="empty">Adicione os exercícios do treino abaixo, ou use "Repetir último treino".</p>'; return; }
    draft.exs.forEach((ex, ei) => {
      const card = document.createElement("div"); card.className = "card ex";
      const rec = melhorReps(ex.nome);
      card.innerHTML =
        '<div class="ex-h">' + fig(ex.nome) + '<div class="ex-n"><b>' + esc(ex.nome) + '</b>' + (rec && ex.unid === "reps" ? '<div class="small muted">recorde: ' + rec.v + " reps</div>" : "") + "</div>" +
        '<div class="unit"><button type="button" data-u="reps" aria-pressed="' + (ex.unid === "reps") + '">reps</button><button type="button" data-u="seg" aria-pressed="' + (ex.unid === "seg") + '">seg</button>' +
        '<button type="button" class="link danger" data-rm="1">remover</button></div></div>' +
        '<div class="set set-h muted"><span></span><span class="lbl">' + (ex.unid === "seg" ? "Segundos" : "Reps") + '</span><span class="lbl">Carga kg</span><span></span></div>';
      ex.sets.forEach((st, si) => {
        const row = document.createElement("div"); row.className = "set";
        row.innerHTML = '<span class="n">' + (si + 1) + 'ª</span>' +
          '<input type="number" inputmode="numeric" min="0" placeholder="' + (ex.unid === "seg" ? "seg" : "reps") + '" value="' + (st.v ?? "") + '" aria-label="' + (ex.unid === "seg" ? "Segundos" : "Repetições") + " da série " + (si + 1) + '">' +
          '<input type="text" inputmode="decimal" placeholder="corpo" value="' + (st.kg != null ? fmtKg(st.kg).replace(",0", "") : "") + '" aria-label="Carga extra em kg da série ' + (si + 1) + '">' +
          '<button type="button" class="rm" aria-label="Apagar série">×</button>';
        const [iv, ik] = row.querySelectorAll("input");
        iv.addEventListener("input", () => (st.v = num(iv.value)));
        ik.addEventListener("input", () => (st.kg = num(ik.value)));
        row.querySelector(".rm").onclick = () => { ex.sets.splice(si, 1); if (!ex.sets.length) draft.exs.splice(ei, 1); renderExs(); };
        card.appendChild(row);
      });
      const add = document.createElement("button"); add.type = "button"; add.className = "ghost"; add.textContent = "+ série";
      add.onclick = () => { const last = ex.sets[ex.sets.length - 1] || { v: null, kg: null }; ex.sets.push({ v: last.v, kg: last.kg }); renderExs(); };
      card.appendChild(add);
      card.querySelectorAll(".unit [data-u]").forEach((b) => (b.onclick = () => { ex.unid = b.dataset.u; renderExs(); }));
      card.querySelector("[data-rm]").onclick = () => { draft.exs.splice(ei, 1); renderExs(); };
      box.appendChild(card);
    });
  }
  document.querySelectorAll("#tTipo button").forEach((b) => b.addEventListener("click", () => {
    draft.tipo = b.dataset.t; draft.nota = $("tNota").value; draft.data = $("tData").value;
    document.querySelectorAll("#tTipo button").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
    $("tExBox").hidden = draft.tipo === "mt" && !draft.exs.length;
  }));
  $("tData").addEventListener("change", () => {
    const d = $("tData").value; if (!d) return;
    if (!draft.id && !draft.exs.length && treinosDoDia(d).length) { openDraft(d); toast("Esse dia já tem treino. Abri para editar."); return; }
    draft.data = d;
  });
  $("tNota").addEventListener("input", () => (draft.nota = $("tNota").value));
  $("tRepetir").addEventListener("click", () => {
    const tipo = draft.tipo === "mt" ? "mu" : draft.tipo;
    const ult = treinos.filter((t) => t.series.length && t.id !== draft.id && (t.tipo === tipo)).sort((a, b) => b.data.localeCompare(a.data))[0]
      || treinos.filter((t) => t.series.length && t.id !== draft.id).sort((a, b) => b.data.localeCompare(a.data))[0];
    if (!ult) { toast("Ainda não há treino com exercícios para repetir."); return; }
    draft.exs = seriesToExs(ult.series);
    renderExs(); toast("Copiei o treino de " + fmtD(ult.data) + ". Ajuste o que mudou.");
  });

  $("fTreino").addEventListener("submit", async (e) => {
    e.preventDefault();
    draft.data = $("tData").value; draft.nota = $("tNota").value.trim();
    if (!draft.data) { toast("Escolha o dia do treino."); return; }
    if (treinos.some((t) => t.data === draft.data && t.tipo === draft.tipo && t.id !== draft.id)) { toast("Já existe " + NOME[draft.tipo].toLowerCase() + " em " + fmtD(draft.data) + ". Edite aquele treino pelo calendário."); return; }
    const btn = $("tSalvar"); btn.disabled = true; destravarSom();
    try {
      const { data: row, error } = await sb.from("treinos")
        .upsert({ user_id: user.id, data: draft.data, tipo: draft.tipo, nota: draft.nota || null, duracao_seg: draft.dur ?? null }, { onConflict: "user_id,data,tipo" })
        .select("id").single();
      if (error) throw error;
      const velhas = await sb.from("series").select("id").eq("treino_id", row.id); if (velhas.error) throw velhas.error;
      const linhas = [];
      draft.exs.forEach((ex, oi) => ex.sets.forEach((st, si) => {
        if (st.v == null && st.kg == null) return;
        linhas.push({ user_id: user.id, treino_id: row.id, exercicio: ex.nome, ordem: oi, serie: si + 1,
          reps: ex.unid === "reps" ? (st.v != null ? Math.round(st.v) : null) : null,
          segundos: ex.unid === "seg" ? (st.v != null ? Math.round(st.v) : null) : null,
          carga_kg: st.kg, tipo_serie: st.tipo || null });
      }));
      // grava as novas primeiro; só depois apaga as antigas (se a internet cair no meio, nada se perde)
      if (linhas.length) { const ins = await sb.from("series").insert(linhas); if (ins.error) throw ins.error; }
      if (velhas.data.length) { const del = await sb.from("series").delete().in("id", velhas.data.map((s) => s.id)); if (del.error) throw del.error; }
      if (draft.id && draft.id !== row.id) { const r = await sb.from("treinos").delete().eq("id", draft.id); if (r.error) throw r.error; }
      if (!(await recarregarEComemorar())) toast(NOME[draft.tipo] + " salvo em " + fmtD(draft.data) + ".");
      calSel = draft.data; draft = null; go("tabHome");
    } catch (err) {
      toast("Não salvou: " + ((err && err.message) || "tente de novo"));
    }
    btn.disabled = false;
  });

  // ---------- CALENDÁRIO ----------
  $("cPrev").onclick = () => { calView.setMonth(calView.getMonth() - 1); renderCal(); };
  $("cNext").onclick = () => { calView.setMonth(calView.getMonth() + 1); renderCal(); };
  function renderCal() {
    const y = calView.getFullYear(), m = calView.getMonth();
    $("cMes").textContent = MESES[m] + " " + y;
    const g = $("cGrid"); g.textContent = "";
    DOW.forEach((d) => { const e = document.createElement("div"); e.className = "dow"; e.textContent = d; g.appendChild(e); });
    const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
    for (let i = 0; i < first; i++) { const e = document.createElement("div"); e.className = "day out"; g.appendChild(e); }
    for (let d = 1; d <= days; d++) {
      const s = y + "-" + pad(m + 1) + "-" + pad(d), plan = PLAN[new Date(y, m, d).getDay()], ts = treinosDoDia(s);
      const b = document.createElement("button"); b.type = "button"; b.className = "day";
      if (s === hoje()) b.classList.add("hoje"); if (s === calSel) b.classList.add("sel");
      if (ts.length) b.classList.add(ts.find((t) => t.tipo === "mt") ? "mt" : ts[0].tipo === "mu" ? "mu" : "x");
      const fal = faltou(s); if (fal) b.classList.add("faltou");
      b.innerHTML = '<span class="d num">' + d + '</span><span class="p">' + (fal ? "Faltou" : ts.length ? ts.map((t) => (t.tipo === "mt" ? "MT" : t.tipo === "mu" ? "Musc" : "Out")).join("+") : antesDoInicio(s) ? "" : plan ? (plan === "mt" ? "MT" : "Musc") : "Desc.") + "</span>" +
        ts.map((t) => '<i class="mk" style="--c:' + COR[t.tipo] + '"></i>').join("") + (cardiosDoDia(s).length ? '<i class="mk" style="--c:var(--cyan)"></i>' : "");
      b.setAttribute("aria-label", d + " de " + MESES[m] + (ts.length ? ", feito: " + ts.map((t) => NOME[t.tipo]).join(" e ") : fal ? ", sem treino" : "") + (cardiosDoDia(s).length ? ", com cardio" : ""));
      b.onclick = () => { calSel = s; renderCal(); };
      g.appendChild(b);
    }
    renderDia();
  }
  function resumoSeries(t) {
    return seriesToExs(t.series).map((ex) =>
      "<li><b>" + esc(ex.nome) + "</b>: " + ex.sets.map((s) => (s.v ?? "–") + (ex.unid === "seg" ? "s" : "") + (s.kg ? " (+" + fmtKg(s.kg).replace(",0", "") + "kg)" : "")).join(" · ") + "</li>").join("");
  }
  function renderDia() {
    const box = $("cDia"), s = calSel, ts = treinosDoDia(s), pz = pesos.find((p) => p.data === s);
    let h = '<div class="row-between"><h2>' + esc(fmtDLong(s)) + "</h2></div>";
    if (pz) h += '<p class="small">Pesagem: <b class="num">' + fmtKg(pz.kg) + " kg</b></p>";
    if (!ts.length) h += '<p class="empty">' + (faltou(s) ? "Nenhum treino registrado neste dia." : s > hoje() ? "Ainda não chegou." : "Nada registrado ainda.") + "</p>";
    ts.forEach((t) => {
      h += '<div class="treino"><div class="row-between"><span class="chip ' + t.tipo + '">' + NOME[t.tipo] + '</span><span class="btns"><button type="button" class="link" data-ed="' + t.id + '">editar</button><button type="button" class="link danger" data-del="' + t.id + '">apagar</button></span></div>' +
        (t.nota ? '<p class="small muted">' + esc(t.nota) + "</p>" : "") + (t.series.length ? "<ul>" + resumoSeries(t) + "</ul>" : "") + "</div>";
    });
    cardiosDoDia(s).forEach((c) => { h += '<div class="treino"><div class="row-between"><span><span class="chip ' + c.tipo + '">' + CNOME[c.tipo] + '</span> <span class="small num">' + detCardio(c) + '</span></span><button type="button" class="link" data-k="' + c.tipo + '">editar</button></div></div>'; });
    if (s <= hoje()) h += '<button type="button" class="ghost" id="cNovo">Marcar treino neste dia</button><button type="button" class="ghost" id="cCardio">Marcar cardio neste dia</button>';
    box.innerHTML = h;
    box.querySelectorAll("[data-ed]").forEach((b) => (b.onclick = () => { const t = treinos.find((x) => x.id === b.dataset.ed); openDraft(t.data, t.tipo); go("tabTreino"); }));
    box.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => {
      if (b.dataset.c !== "1") { b.dataset.c = "1"; b.textContent = "confirmar?"; setTimeout(() => { b.dataset.c = ""; b.textContent = "apagar"; }, 3000); return; }
      const r = await sb.from("treinos").delete().eq("id", b.dataset.del);
      if (r.error) toast("Não apagou: " + r.error.message); else { toast("Treino apagado."); loadAll(); }
    }));
    box.querySelectorAll("[data-k]").forEach((b) => (b.onclick = () => abrirCardio(s, b.dataset.k)));
    const n = $("cNovo"); if (n) { n.onclick = () => abrirMarcar(s); $("cCardio").onclick = () => abrirCardio(s); }
  }

  // ---------- EVOLUÇÃO ----------
  function setEvoMode(m) {
    document.querySelectorAll("#eModo button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.m === m ? "true" : "false"));
    $("ePeso").hidden = m !== "peso"; $("eEx").hidden = m !== "ex";
  }
  document.querySelectorAll("#eModo button").forEach((b) => b.addEventListener("click", () => setEvoMode(b.dataset.m)));

  function chart(pts, opt) {
    opt = opt || {};
    if (!pts.length) return '<p class="empty">' + (opt.empty || "Sem dados ainda.") + "</p>";
    const W = 380, H = 210, L = 34, R = 10, T = 14, B = 24;
    const t0 = parse(pts[0].x).getTime(), t1 = Math.max(parse(pts[pts.length - 1].x).getTime(), t0 + 6 * 864e5);
    const ys = pts.map((p) => p.y).concat(opt.goal != null ? [opt.goal] : []);
    let lo = Math.floor(Math.min(...ys) - (opt.pad ?? 1)), hi = Math.ceil(Math.max(...ys) + (opt.pad ?? 1));
    if (opt.zero) lo = 0;
    if (hi - lo < 4) hi = lo + 4;
    const step = hi - lo > 30 ? 5 : hi - lo > 12 ? 2 : 1;
    const x = (d) => L + ((parse(d).getTime() - t0) / (t1 - t0)) * (W - L - R), y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
    let s = "";
    for (let k = Math.ceil(lo / step) * step; k <= hi; k += step) s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(k) + '" y2="' + y(k) + '" stroke="var(--line)"/><text x="' + (L - 6) + '" y="' + (y(k) + 4) + '" text-anchor="end">' + k + "</text>";
    if (opt.goal != null) s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(opt.goal) + '" y2="' + y(opt.goal) + '" stroke="var(--good)" stroke-width="2"/><text x="' + (W - R) + '" y="' + (y(opt.goal) - 6) + '" text-anchor="end" style="fill:var(--good);font-weight:600">meta ' + fmtKg(opt.goal) + "</text>";
    const poly = pts.map((p) => x(p.x) + "," + y(p.y)).join(" ");
    if (pts.length > 1) s += '<polygon points="' + x(pts[0].x) + "," + (H - B) + " " + poly + " " + x(pts[pts.length - 1].x) + "," + (H - B) + '" fill="' + (opt.color || "var(--blue)") + '" fill-opacity=".1"/><polyline points="' + poly + '" fill="none" stroke="' + (opt.color || "var(--blue)") + '" stroke-width="2.5" stroke-linejoin="round"/>';
    pts.forEach((p, i) => { const last = i === pts.length - 1; s += '<circle cx="' + x(p.x) + '" cy="' + y(p.y) + '" r="' + (last ? 5 : 3) + '" fill="' + (last ? opt.color || "var(--blue)" : "var(--surface)") + '" stroke="' + (opt.color || "var(--blue)") + '" stroke-width="2"/>'; });
    const n = Math.min(4, pts.length), seen = new Set();
    for (let i = 0; i < n; i++) { const p = pts[Math.round((i * (pts.length - 1)) / Math.max(1, n - 1))]; if (seen.has(p.x)) continue; seen.add(p.x); s += '<text x="' + x(p.x) + '" y="' + (H - 8) + '" text-anchor="middle">' + fmtD(p.x) + "</text>"; }
    return '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(opt.label || "Gráfico") + '">' + s + "</svg>";
  }

  function renderPeso() {
    if (!$("pData").value) $("pData").value = hoje();
    $("pChart").innerHTML = chart(pesos.map((p) => ({ x: p.data, y: p.kg })), { goal: metaKg, pad: 2, label: "Peso ao longo do tempo", empty: "Sua linha de peso aparece aqui depois da primeira pesagem." });
    const ul = $("pList"); ul.textContent = "";
    if (!pesos.length) { ul.innerHTML = '<li class="empty">Nenhuma pesagem ainda.</li>'; return; }
    pesos.slice().reverse().forEach((p, i, arr) => {
      const ant = arr[i + 1]; const li = document.createElement("li");
      const dif = ant ? p.kg - ant.kg : null;
      li.innerHTML = '<span class="num">' + fmtD(p.data) + '</span><span class="num"><b>' + fmtKg(p.kg) + " kg</b>" + (dif != null ? ' <span class="small ' + (dif < 0 ? "g" : "muted") + '" style="' + (dif < 0 ? "color:var(--good)" : "") + '">' + (dif > 0 ? "+" : "") + fmtKg(dif) + "</span>" : "") + '</span><button type="button" class="link danger">apagar</button>';
      const b = li.querySelector("button");
      b.onclick = async () => {
        if (b.dataset.c !== "1") { b.dataset.c = "1"; b.textContent = "confirmar?"; setTimeout(() => { b.dataset.c = ""; b.textContent = "apagar"; }, 3000); return; }
        const r = await sb.from("pesagens").delete().eq("id", p.id); if (r.error) toast("Não apagou: " + r.error.message); else loadAll();
      };
      ul.appendChild(li);
    });
  }
  $("fPeso").addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = $("pData").value, kg = num($("pKg").value);
    if (!data || kg == null || kg < 30 || kg > 300) { toast("Informe o dia e um peso entre 30 e 300 kg."); return; }
    const ant = pesos.filter((p) => p.data < data).pop();
    destravarSom();
    const r = await sb.from("pesagens").upsert({ user_id: user.id, data, kg: Math.round(kg * 10) / 10 }, { onConflict: "user_id,data" });
    if (r.error) { toast("Não salvou: " + r.error.message); return; }
    $("pKg").value = "";
    toast("Pesagem salva." + (ant ? " " + (kg < ant.kg ? "−" : "+") + fmtKg(Math.abs(kg - ant.kg)) + " kg desde " + fmtD(ant.data) + "." : ""));
    await recarregarEComemorar();
  });

  function renderExEvo() {
    const nomes = [];
    treinos.forEach((t) => t.series.forEach((s) => { if (!nomes.includes(s.exercicio)) nomes.push(s.exercicio); }));
    const sel = $("xSel");
    if (!nomes.length) {
      sel.innerHTML = "<option>Nenhum exercício registrado</option>"; sel.disabled = true;
      $("xStats").innerHTML = ""; $("xChart").innerHTML = '<p class="empty">Registre um treino com exercícios para ver a evolução de cada um.</p>'; $("xList").innerHTML = ""; return;
    }
    sel.disabled = false;
    if (!exSel || !nomes.includes(exSel)) exSel = nomes.includes("Barra pronada") ? "Barra pronada" : nomes[0];
    sel.innerHTML = nomes.map((n) => '<option value="' + esc(n) + '"' + (n === exSel ? " selected" : "") + ">" + esc(n) + "</option>").join("");
    $("xFig").innerHTML = fig(exSel);
    const sess = [];
    treinos.forEach((t) => { const ss = t.series.filter((s) => s.exercicio === exSel); if (ss.length) sess.push({ data: t.data, ss, val: ss.filter((s) => s.tipo_serie !== "A") }); });
    const seg = sess.some((x) => x.ss.some((s) => s.segundos != null && s.reps == null));
    const val = (s) => (seg ? s.segundos : s.reps);
    const usaCarga = sess.some((x) => x.ss.some((s) => s.carga_kg));
    let rec = null, maxKg = null, tot = 0;
    sess.forEach((x) => x.val.forEach((s) => { const v = val(s); if (v != null) { tot += v; if (!rec || v > rec.v) rec = { v, data: x.data }; } if (s.carga_kg && (!maxKg || Number(s.carga_kg) > maxKg.v)) maxKg = { v: Number(s.carga_kg), data: x.data }; }));
    const u = seg ? "seg" : "reps";
    $("xStats").innerHTML =
      '<div class="stat"><span class="lbl">Recorde</span><b class="num">' + (rec ? rec.v : "—") + '</b><span class="small muted">' + u + " numa série" + (rec ? " · " + fmtD(rec.data) : "") + "</span></div>" +
      '<div class="stat"><span class="lbl">' + (usaCarga ? "Maior carga" : "Total") + '</span><b class="num">' + (usaCarga ? (maxKg ? fmtKg(maxKg.v).replace(",0", "") : "—") : tot) + '</b><span class="small muted">' + (usaCarga ? "kg" + (maxKg ? " · " + fmtD(maxKg.data) : "") : u + " em " + sess.length + " treino" + (sess.length > 1 ? "s" : "")) + "</span></div>";
    $("xChartT").textContent = "Melhor série por treino (" + u + ")";
    $("xChart").innerHTML = chart(sess.filter((x) => x.val.length).map((x) => ({ x: x.data, y: Math.max(0, ...x.val.map((s) => val(s) || 0)) })), { zero: true, color: "var(--gold)", label: "Evolução de " + exSel });
    $("xList").innerHTML = sess.slice().reverse().map((x) =>
      '<li><span class="num">' + fmtD(x.data) + '</span><span class="num small" style="text-align:right">' + x.ss.map((s) => (val(s) ?? "–") + (seg ? "s" : "") + (s.carga_kg ? " +" + fmtKg(s.carga_kg).replace(",0", "") + "kg" : "")).join(" · ") + "</span></li>").join("");
  }
  $("xSel").addEventListener("change", () => { exSel = $("xSel").value; renderExEvo(); });

  // ---------- AJUSTES ----------
  $("fMeta").addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = num($("mKg").value);
    if (v == null || v < 30 || v > 300) { toast("Informe uma meta entre 30 e 300 kg."); return; }
    const r = await sb.from("config").upsert({ user_id: user.id, meta_kg: Math.round(v * 10) / 10 });
    if (r.error) { toast("Não salvou: " + r.error.message); return; }
    metaKg = Math.round(v * 10) / 10; renderAll(); toast("Meta salva: " + fmtKg(metaKg) + " kg.");
  });

  // =====================================================================
  // ROTINAS E TREINO AO VIVO
  // =====================================================================
  const DESCANSOS = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
  const fmtT = (seg) => { seg = Math.max(0, Math.round(seg)); const h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60), x = seg % 60; return (h ? h + ":" + pad(m) : m) + ":" + pad(x); };
  const fmtDesc = (seg) => (seg ? (seg >= 60 ? Math.floor(seg / 60) + "min" + (seg % 60 ? " " + (seg % 60) + "s" : "") : seg + "s") : "sem descanso");
  const SKEY = "ft_sessao";
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(SKEY) || "null"); } catch (e) { return null; } },
    set(v) { try { if (v) localStorage.setItem(SKEY, JSON.stringify(v)); else localStorage.removeItem(SKEY); } catch (e) {} }
  };

  // ---------- modos da aba Treinar ----------
  let modo = "hub";
  function treinoModo(m) {
    if (!m) m = sessao ? "sessao" : "hub";
    modo = m;
    $("tHub").hidden = m !== "hub";
    $("tRotEdit").hidden = m !== "rotina";
    $("tSessao").hidden = m !== "sessao";
    $("fTreino").hidden = m !== "manual";
    $("title").textContent = m === "manual" ? (draft && draft.id ? "Editar" : "Anotar") : "Treinar";
    if (m === "hub") renderHub();
    if (m === "sessao") renderSessao();
    atualizarBanner();
  }
  $("tVoltar").addEventListener("click", () => { draft = null; treinoModo("hub"); window.scrollTo(0, 0); });
  $("hubVazio").addEventListener("click", () => iniciarSessao(null));
  $("hubNova").addEventListener("click", () => abrirRotina(null));
  $("hubExs").addEventListener("click", () => abrirPicker(null));

  // ---------- menu de opções (os três pontinhos) ----------
  function menu(titulo, ops) {
    const box = $("mnB"); $("mnT").textContent = titulo; box.textContent = "";
    ops.concat([["Cancelar", null, "sair"]]).forEach(([t, f, cls]) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; if (cls) b.className = cls; b.onclick = () => { fecharMenu(); if (f) f(); }; box.appendChild(b); });
    $("mnBg").hidden = $("mn").hidden = false; box.firstChild.focus({ preventScroll: true });
  }
  function fecharMenu() { $("mnBg").hidden = $("mn").hidden = true; }
  $("mnBg").addEventListener("click", fecharMenu);
  const mover = (lista, i, d, pronto) => { const j = i + d; if (j < 0 || j >= lista.length) return; [lista[i], lista[j]] = [lista[j], lista[i]]; pronto(); };
  // opções de um exercício, iguais no editor de rotina e no treino ao vivo
  function menuEx(lista, i, pronto, extra) {
    menu(lista[i].nome, [i > 0 && ["Subir", () => mover(lista, i, -1, pronto)], i < lista.length - 1 && ["Descer", () => mover(lista, i, 1, pronto)]].concat(extra || [],
      [["Remover exercício", () => { lista.splice(i, 1); pronto(); }, "danger"]]).filter(Boolean));
  }
  function menuSerie(ex, si, pronto) {
    const st = ex.sets[si], t = (nome, tipo) => [(st.tipo === tipo ? "✓ " : "") + nome, () => { st.tipo = tipo; pronto(); }];
    menu("Série " + (si + 1), [t("Normal", "N"), t("Aquecimento", "A"), t("Até a falha", "F"), ["Apagar série", () => { ex.sets.splice(si, 1); pronto(); }, "danger"]]);
  }
  const tagSerie = (ex, si) => { const st = ex.sets[si]; return '<button type="button" class="tag ' + st.tipo + '" aria-label="Opções da série ' + (si + 1) + '">' + (st.tipo === "N" ? ex.sets.slice(0, si + 1).filter((x) => x.tipo !== "A").length : st.tipo) + "</button>"; };
  const kgTxt = (n) => (n != null ? fmtKg(n).replace(",0", "") : "");
  const iniciais = (n) => n.split(/\s+/).filter((p) => p.length > 2 || /\d/.test(p)).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || n.slice(0, 1).toUpperCase();
  const cabecaEx = (ex, sub) => '<div class="ex-h">' + (fig(ex.nome) || '<span class="fig ini" aria-hidden="true">' + esc(iniciais(ex.nome)) + "</span>") + '<div class="ex-n"><b>' + esc(ex.nome) + "</b>" + (sub ? '<div class="small muted">' + sub + "</div>" : "") + '</div><button type="button" class="mais" aria-label="Opções de ' + esc(ex.nome) + '">⋮</button></div>';
  // linha "Descanso" + "Nota" de cada exercício
  function pilulas(ex, salvo) {
    const box = document.createElement("div"), l = document.createElement("div"); box.className = "pils"; l.className = "pil-l"; box.appendChild(l);
    l.appendChild(descSelect(ex.descanso ?? 90, (v) => { ex.descanso = v; salvo(); }));
    const b = document.createElement("button"), n = document.createElement("input"); b.type = "button"; b.className = "pil"; b.textContent = "✎\uFE0E Nota"; l.appendChild(b);
    n.type = "text"; n.placeholder = "Nota do exercício"; n.setAttribute("aria-label", "Nota de " + ex.nome); n.maxLength = 140; n.value = ex.nota || ""; n.hidden = !ex.nota; box.appendChild(n);
    b.onclick = () => { n.hidden = !n.hidden && !n.value; if (!n.hidden) n.focus(); };
    n.oninput = () => { ex.nota = n.value; salvo(); };
    return box;
  }
  function botaoSerie(f) { const b = document.createElement("button"); b.type = "button"; b.className = "mais-serie"; b.textContent = "+ Adicionar série"; b.onclick = f; return b; }

  // ---------- escolher exercícios (tela cheia com busca e filtros) ----------
  let pk = null;
  function exLista() {
    const lista = [], ids = new Set(), por = (n) => { const e = Exercicios.achar(n), k = Exercicios.chave(n); if (!k || lista.some((x) => Exercicios.chave(x) === k)) return; lista.push(n); if (e) ids.add(e.id); };
    // primeiro os nomes que ele já usa: assim o histórico e o recorde continuam no mesmo nome
    treinos.forEach((t) => t.series.forEach((s) => por(s.exercicio)));
    rotinas.concat(rotEdit || []).forEach((r) => (r.exercicios || []).forEach((e) => por(e.nome)));
    if (sessao) sessao.exs.forEach((e) => por(e.nome));
    EXS.map((e) => e.n).concat(Exercicios.ids.map((i) => Exercicios.nome(i))).forEach((n) => { const e = Exercicios.achar(n); if (!e || !ids.has(e.id)) por(n); });
    return lista.sort((a, b) => a.localeCompare(b, "pt-BR"));
  }
  function recentes() {
    const l = []; treinos.slice().sort((a, b) => b.data.localeCompare(a.data)).forEach((t) => t.series.forEach((s) => { if (l.length < 4 && !l.includes(s.exercicio)) l.push(s.exercicio); })); return l;
  }
  function abrirPicker(onOk) {
    pk = { onOk, sel: [], novos: [] }; $("pkBusca").value = ""; $("pkEquip").value = ""; $("pkMusc").value = "";
    $("pkT").textContent = onOk ? "Adicionar exercício" : "Exercícios"; $("pkSair").textContent = onOk ? "Cancelar" : "Voltar"; $("pkCriar").style.visibility = onOk ? "" : "hidden";
    $("pk").hidden = false; document.body.classList.add("trava"); renderPicker(); $("pkLista").scrollTop = 0;
  }
  function fecharPicker() { pk = null; $("pk").hidden = true; document.body.classList.remove("trava"); }
  function renderPicker() {
    const box = $("pkLista"), q = Exercicios.chave($("pkBusca").value), eq = $("pkEquip").value, mu = $("pkMusc").value; box.textContent = "";
    const passa = (n) => { const e = Exercicios.achar(n); return (!eq || (e && e.equip === eq)) && (!mu || (e && e.grupo === mu)) && (!q || [n].concat(e ? e.nomes : []).some((x) => Exercicios.chave(x).includes(q))); };
    const grupo = (t, l) => {
      if (!l.length) return; const h = document.createElement("h3"); h.textContent = t; box.appendChild(h);
      l.forEach((n) => {
        const e = Exercicios.achar(n), r = document.createElement("div"); r.className = "pk-i"; r.dataset.n = n;
        r.innerHTML = '<button type="button" class="pk-b">' + (e ? '<img src="' + e.img + '" alt="" width="48" height="48">' : '<span class="ini" aria-hidden="true">' + esc(iniciais(n)) + "</span>") + "<span><b>" + esc(n) + "</b><small>" + (e ? esc(e.alvo) : '<i class="pers">Personalizado</i>') + "</small></span></button>" +
          (e && pk.onOk ? '<button type="button" class="pk-info" data-fig="' + esc(n) + '" aria-label="Ver ilustração: ' + esc(n) + '">i</button>' : "");
        r.querySelector(".pk-b").onclick = () => tocarEx(n); box.appendChild(r);
      });
    };
    const todos = exLista(); pk.novos.forEach((x) => { if (!todos.includes(x.nome)) todos.unshift(x.nome); });
    if (!q && !eq && !mu) grupo("Exercícios recentes", recentes());
    grupo(q || eq || mu ? "Resultados" : "Todos os exercícios", todos.filter(passa));
    if (!box.children.length) box.innerHTML = '<p class="empty">Nenhum exercício encontrado.' + (pk.onOk ? " Toque em Criar para adicionar o seu." : "") + "</p>";
    marcarSel();
  }
  function tocarEx(n) {
    if (!pk.onOk) { if (Exercicios.achar(n)) verFig(n); else toast("Esse exercício ainda não tem ilustração."); return; }
    const i = pk.sel.indexOf(n); if (i < 0) pk.sel.push(n); else pk.sel.splice(i, 1); marcarSel();
  }
  function marcarSel() {
    $("pkLista").querySelectorAll(".pk-i").forEach((r) => { const on = pk.sel.includes(r.dataset.n); r.classList.toggle("sel", on); if (pk.onOk) r.firstChild.setAttribute("aria-pressed", on); });
    const n = pk.sel.length; $("pkOkBox").hidden = !n; $("pkOk").textContent = "Adicionar " + n + (n === 1 ? " exercício" : " exercícios");
  }
  $("pkBusca").addEventListener("input", renderPicker); $("pkEquip").addEventListener("change", renderPicker); $("pkMusc").addEventListener("change", renderPicker);
  $("pkSair").addEventListener("click", fecharPicker);
  $("pkOk").addEventListener("click", () => { const p = pk; fecharPicker(); p.onOk(p.sel.map((nome) => { const n = p.novos.find((x) => x.nome === nome); return { nome, unid: n ? n.unid : unidPadrao(nome) }; })); });
  function fecharCriar() { $("crBg").hidden = $("cr").hidden = true; }
  let crUnid = "reps";
  const pintarCr = () => document.querySelectorAll("#crUnid button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.u === crUnid ? "true" : "false"));
  document.querySelectorAll("#crUnid button").forEach((b) => b.addEventListener("click", () => { crUnid = b.dataset.u; pintarCr(); }));
  $("pkCriar").addEventListener("click", () => { crUnid = "reps"; pintarCr(); $("crNome").value = $("pkBusca").value.trim(); $("crBg").hidden = $("cr").hidden = false; $("crNome").focus(); });
  $("crBg").addEventListener("click", fecharCriar); $("crFechar").addEventListener("click", fecharCriar);
  $("cr").addEventListener("submit", (e) => {
    e.preventDefault(); const nome = $("crNome").value.trim(); if (!Exercicios.chave(nome)) { toast("Dê um nome para o exercício."); return; }
    const ja = exLista().concat(pk.novos.map((x) => x.nome)).find((x) => Exercicios.chave(x) === Exercicios.chave(nome)), n = ja || nome;
    if (!ja) pk.novos.push({ nome, unid: crUnid }); else toast("Esse já existe. Selecionei para você.");
    if (!pk.sel.includes(n)) pk.sel.push(n);
    fecharCriar(); $("pkBusca").value = ""; $("pkEquip").value = ""; $("pkMusc").value = ""; renderPicker();
    const r = $("pkLista").querySelector(".sel"); if (r) r.scrollIntoView({ block: "center" });
  });
  document.addEventListener("keydown", (e) => { if (e.key !== "Escape" || e.defaultPrevented) return; if (!$("mn").hidden) fecharMenu(); else if (!$("sc").hidden) fecharSc(); else if (!$("cr").hidden) fecharCriar(); else if (pk) fecharPicker(); });

  function descSelect(valor, onChange) {
    const w = document.createElement("label"); w.className = "rest-pick pil";
    w.innerHTML = "<span>⏱\uFE0E Descanso:</span>";
    const sel = document.createElement("select");
    const opts = DESCANSOS.includes(valor) ? DESCANSOS : DESCANSOS.concat([valor]).sort((a, b) => a - b);
    opts.forEach((v) => { const o = document.createElement("option"); o.value = v; o.textContent = v ? fmtDesc(v) : "não"; if (v === valor) o.selected = true; sel.appendChild(o); });
    sel.onchange = () => onChange(Number(sel.value));
    w.appendChild(sel); return w;
  }

  // ---------- lista de rotinas ----------
  function renderHub() {
    const box = $("hubRotinas");
    box.textContent = ""; $("hubN").textContent = "Minhas rotinas (" + rotinas.length + ")";
    if (!rotinas.length) {
      box.innerHTML = '<p class="empty">Você ainda não tem rotinas. Toque em "Nova rotina" para montar a primeira.</p>'; return;
    }
    rotinas.forEach((r) => {
      const exs = r.exercicios || [];
      const capa = Exercicios.capa(r.nome, exs.map((e) => e.nome));
      const c = document.createElement("div"); c.className = "card rot" + (capa ? " tem-capa" : "");
      const series = exs.reduce((a, e) => a + (e.sets || []).length, 0);
      c.innerHTML = (capa ? '<img class="rot-capa" src="' + capa + '" alt="">' : "") + '<button type="button" class="mais" aria-label="Opções de ' + esc(r.nome) + '">⋯</button><div class="rot-txt"><b>' + esc(r.nome) + "</b><p>" + esc(exs.map((e) => e.nome).join(", ") || "sem exercícios") + "</p>" +
        '<span class="small muted">' + exs.length + " exercício" + (exs.length === 1 ? "" : "s") + " · " + series + " séries</span></div>" +
        '<div class="rot-b"><button type="button" class="go">Começar rotina</button></div>';
      c.querySelector(".go").onclick = () => iniciarSessao(r);
      c.querySelector(".mais").onclick = () => menu(r.nome, [["Editar rotina", () => abrirRotina(r)], ["Duplicar rotina", () => abrirRotina({ nome: r.nome + " (cópia)", exercicios: exs })], ["Apagar rotina", () => menu("Apagar “" + r.nome + "” de vez?", [["Sim, apagar", () => apagarRotina(r), "danger"]]), "danger"]]);
      box.appendChild(c);
    });
  }
  async function apagarRotina(r) {
    const x = await sb.from("rotinas").delete().eq("id", r.id);
    if (x.error) { toast("Não apagou: " + x.error.message); return; }
    toast("Rotina apagada."); await loadAll();
  }

  // ---------- editor de rotina ----------
  let rotAntes = "";
  const rotFoto = () => JSON.stringify([rotEdit.nome.trim(), rotEdit.exercicios]);
  function abrirRotina(r) {
    rotEdit = r ? JSON.parse(JSON.stringify({ id: r.id || null, nome: r.nome, exercicios: r.exercicios || [] })) : { id: null, nome: "", exercicios: [] };
    rotAntes = rotEdit.id || !r ? rotFoto() : ""; $("rNome").value = rotEdit.nome; $("rTit").textContent = rotEdit.id ? "Editar rotina" : "Criar rotina";
    renderRotEx(); treinoModo("rotina"); window.scrollTo(0, 0);
  }
  $("rNome").addEventListener("input", () => { if (rotEdit) { rotEdit.nome = $("rNome").value; prontoRot(); } });
  $("rAdd").addEventListener("click", () => abrirPicker((l) => {
    l.forEach(({ nome, unid }) => rotEdit.exercicios.push({ nome, unid, descanso: unid === "seg" ? 60 : 90, nota: "", sets: Array.from({ length: 3 }, () => ({ tipo: "N", alvo: null, kg: null })) }));
    renderRotEx();
  }));
  $("rCancelar").addEventListener("click", () => {
    const sair = () => { rotEdit = null; treinoModo("hub"); window.scrollTo(0, 0); };
    if (rotFoto() === rotAntes) sair(); else menu("Sair sem salvar a rotina?", [["Descartar mudanças", sair, "danger"]]);
  });
  function prontoRot() { $("rSalvar").classList.toggle("fraco-b", !rotEdit.nome.trim() || !rotEdit.exercicios.length); }

  function renderRotEx() {
    const box = $("rExs"); box.textContent = ""; prontoRot();
    $("rVazio").hidden = !!rotEdit.exercicios.length;
    rotEdit.exercicios.forEach((ex, ei) => {
      const c = document.createElement("div"); c.className = "card ex"; c.innerHTML = cabecaEx(ex);
      c.querySelector(".mais").onclick = () => menuEx(rotEdit.exercicios, ei, renderRotEx, [[ex.unid === "seg" ? "Contar em repetições" : "Contar em segundos", () => { ex.unid = ex.unid === "seg" ? "reps" : "seg"; renderRotEx(); }]]);
      c.appendChild(pilulas(ex, () => {}));
      const h = document.createElement("div"); h.className = "rx h"; h.innerHTML = "<span>Série</span><span>+kg</span><span>" + (ex.unid === "seg" ? "Segundos" : "Reps") + "</span>"; c.appendChild(h);
      ex.sets.forEach((st, si) => {
        const row = document.createElement("div"); row.className = "rx";
        row.innerHTML = tagSerie(ex, si) +
          '<input type="text" inputmode="decimal" placeholder="—" value="' + kgTxt(st.kg) + '" aria-label="Carga em kg da série ' + (si + 1) + '">' +
          '<input type="number" inputmode="numeric" min="0" placeholder="—" value="' + (st.alvo ?? "") + '" aria-label="Meta de ' + (ex.unid === "seg" ? "segundos" : "repetições") + " da série " + (si + 1) + '">';
        const [ik, ia] = row.querySelectorAll("input");
        ia.oninput = () => (st.alvo = num(ia.value)); ik.oninput = () => (st.kg = num(ik.value));
        row.querySelector(".tag").onclick = () => menuSerie(ex, si, renderRotEx);
        c.appendChild(row);
      });
      c.appendChild(botaoSerie(() => { const l = ex.sets[ex.sets.length - 1] || { tipo: "N", alvo: null, kg: null }; ex.sets.push({ tipo: l.tipo === "A" ? "N" : l.tipo, alvo: l.alvo, kg: l.kg }); renderRotEx(); }));
      box.appendChild(c);
    });
  }
  $("rSalvar").addEventListener("click", async () => {
    rotEdit.nome = $("rNome").value.trim();
    if (!rotEdit.nome) { toast("Dê um nome para a rotina."); $("rNome").focus(); return; }
    if (!rotEdit.exercicios.length) { toast("Adicione pelo menos um exercício."); return; }
    $("rSalvar").disabled = true;
    const body = { nome: rotEdit.nome, exercicios: rotEdit.exercicios };
    const r = rotEdit.id ? await sb.from("rotinas").update(body).eq("id", rotEdit.id) : await sb.from("rotinas").insert({ ...body, user_id: user.id, ordem: rotinas.length });
    $("rSalvar").disabled = false;
    if (r.error) { toast("Não salvou: " + r.error.message); return; }
    toast("Rotina salva."); rotEdit = null; await loadAll(); treinoModo("hub"); window.scrollTo(0, 0);
  });

  // ---------- treino ao vivo ----------
  function anterior(nome) {
    const ts = treinos.filter((t) => t.series.some((s) => s.exercicio === nome)).sort((a, b) => b.data.localeCompare(a.data));
    if (!ts.length) return [];
    return ts[0].series.filter((s) => s.exercicio === nome).sort((a, b) => a.serie - b.serie)
      .map((s) => ({ v: s.segundos != null && s.reps == null ? s.segundos : s.reps, kg: s.carga_kg != null ? Number(s.carga_kg) : null, tipo: s.tipo_serie || "N" }));
  }
  function novoEx(nome, base) {
    const unid = (base && base.unid) || unidPadrao(nome);
    const sets = base && base.sets && base.sets.length ? base.sets.map((s) => ({ tipo: s.tipo || "N", alvo: s.alvo ?? null, kgAlvo: s.kg ?? null, v: null, kg: null, feito: false }))
      : [{ tipo: "N", alvo: null, kgAlvo: null, v: null, kg: null, feito: false }];
    const nota = (base && base.nota) || "";
    return { nome, unid, descanso: base && base.descanso != null ? base.descanso : unid === "seg" ? 60 : 90, nota, notaRot: nota, sets };
  }
  function iniciarSessao(rot) {
    if (sessao) { treinoModo("sessao"); toast("Já tem um treino em andamento."); return; }
    sessao = { rotinaId: rot ? rot.id : null, nome: rot ? rot.nome : "Treino livre", inicio: Date.now(), data: hoje(), nota: "", exs: rot ? (rot.exercicios || []).map((e) => novoEx(e.nome, e)) : [] };
    store.set(sessao); treinoModo("sessao"); window.scrollTo(0, 0); tick();
  }
  function salvarSessao() { store.set(sessao); }
  const mudouSessao = () => { salvarSessao(); renderSessao(); };

  function renderSessao() {
    if (!sessao) return;
    $("sNome").textContent = sessao.nome;
    $("sNota").value = sessao.nota || "";
    $("sData").value = sessao.data; $("sData").max = hoje(); $("sDiaAviso").hidden = sessao.data === hoje(); $("sDiaAviso").textContent = "Este treino vai ser salvo em " + fmtDLong(sessao.data) + ".";
    const box = $("sExs"); box.textContent = "";
    $("sVazio").hidden = !!sessao.exs.length;
    sessao.exs.forEach((ex, ei) => {
      const prev = anterior(ex.nome), rec = melhorReps(ex.nome), uni = ex.unid === "seg" ? "Segundos" : "Reps";
      const c = document.createElement("div"); c.className = "card ex";
      c.innerHTML = cabecaEx(ex, rec && ex.unid === "reps" ? "recorde: " + rec.v + " reps" : "");
      c.querySelector(".mais").onclick = () => menuEx(sessao.exs, ei, mudouSessao);
      c.appendChild(pilulas(ex, salvarSessao));
      const h = document.createElement("div"); h.className = "sx h";
      h.innerHTML = "<span>Série</span><span>Anterior</span><span>+kg</span><span>" + (ex.unid === "seg" ? "Seg" : uni) + '</span><span aria-label="Feita">✓</span>';
      c.appendChild(h);
      ex.sets.forEach((st, si) => {
        const p = prev[si];
        const prevTxt = p ? (p.kg ? kgTxt(p.kg) + "kg " : "") + (ex.unid === "seg" ? (p.v ?? "–") + "s" : "x " + (p.v ?? "–")) : "—";
        const phV = p && p.v != null ? p.v : st.alvo != null ? st.alvo : "";
        const phK = p && p.kg ? kgTxt(p.kg) : kgTxt(st.kgAlvo);
        const row = document.createElement("div"); row.className = "sx" + (st.feito ? " done" : "");
        row.innerHTML = tagSerie(ex, si) +
          '<span class="prev num">' + prevTxt + "</span>" +
          '<input type="text" inputmode="decimal" placeholder="' + (phK || "—") + '" value="' + kgTxt(st.kg) + '" aria-label="Carga em kg">' +
          '<input type="number" inputmode="numeric" min="0" placeholder="' + (phV === "" ? "—" : phV) + '" value="' + (st.v ?? "") + '" aria-label="' + (ex.unid === "seg" ? "Segundos" : "Repetições") + '">' +
          '<button type="button" class="ck" aria-pressed="' + !!st.feito + '" aria-label="Marcar série como feita">✓</button>';
        const [ik, iv] = row.querySelectorAll("input");
        ik.oninput = () => { st.kg = num(ik.value); salvarSessao(); };
        iv.oninput = () => { st.v = num(iv.value); salvarSessao(); };
        row.querySelector(".tag").onclick = () => menuSerie(ex, si, mudouSessao);
        row.querySelector(".ck").onclick = () => {
          if (!st.feito) {
            if (st.v == null) { const pv = num(iv.placeholder); if (pv == null) { toast("Anote " + (ex.unid === "seg" ? "quantos segundos" : "quantas repetições") + " você fez."); iv.focus(); return; } st.v = pv; }
            if (st.kg == null && ik.placeholder && ik.placeholder !== "—") st.kg = num(ik.placeholder);
            st.feito = true; salvarSessao();
            const r0 = melhorReps(ex.nome);
            if (ex.unid === "reps" && st.tipo !== "A" && r0 && st.v > r0.v) toast("Novo recorde em " + ex.nome + ": " + st.v + "! 🔥");
            if (ex.descanso > 0) iniciarDescanso(ex.descanso);
          } else { st.feito = false; salvarSessao(); }
          renderSessao();
        };
        c.appendChild(row);
      });
      c.appendChild(botaoSerie(() => { const l = ex.sets[ex.sets.length - 1]; ex.sets.push({ tipo: l && l.tipo !== "A" ? l.tipo : "N", alvo: l ? l.alvo : null, kgAlvo: l ? l.kgAlvo : null, v: null, kg: l ? l.kg : null, feito: false }); mudouSessao(); }));
      box.appendChild(c);
    });
    resumoSessao();
  }
  function resumoSessao() {
    if (!sessao) return;
    let feitas = 0, vol = 0, total = 0;
    sessao.exs.forEach((ex) => ex.sets.forEach((s) => { total++; if (s.feito) { feitas++; if (s.kg && ex.unid === "reps") vol += s.kg * (s.v || 0); } }));
    $("sResumo").textContent = feitas + (total ? "/" + total : ""); $("sVolume").textContent = (vol ? kgTxt(vol) : 0) + " kg";
    $("sProg").style.width = (total ? (feitas / total) * 100 : 0) + "%"; return { feitas, total };
  }
  $("sNota").addEventListener("input", () => { if (sessao) { sessao.nota = $("sNota").value; salvarSessao(); } });
  $("sData").addEventListener("change", () => { const v = $("sData").value; if (sessao && v && v <= hoje()) { sessao.data = v; mudouSessao(); } else if (sessao) $("sData").value = sessao.data; });
  $("sAdd").addEventListener("click", () => abrirPicker((l) => { l.forEach(({ nome, unid }) => sessao.exs.push(novoEx(nome, { unid }))); mudouSessao(); }));
  $("sMin").addEventListener("click", () => go("tabHome"));
  $("sRelogio").addEventListener("click", () => menu("Descansar agora", [30, 60, 90, 120, 180].map((s) => [fmtDesc(s), () => iniciarDescanso(s)])));
  function fecharSc() { $("scBg").hidden = $("sc").hidden = true; }
  $("sConfig").addEventListener("click", () => { $("scBg").hidden = $("sc").hidden = false; });
  $("scBg").addEventListener("click", fecharSc); $("scFechar").addEventListener("click", fecharSc); $("scOk").addEventListener("click", fecharSc);

  $("sDescartar").addEventListener("click", () => menu("Descartar este treino?", [["Sim, descartar", () => { sessao = null; store.set(null); pararDescanso(); treinoModo("hub"); window.scrollTo(0, 0); toast("Treino descartado."); }, "danger"]]));
  $("sFinalizar").addEventListener("click", () => {
    const { feitas, total } = resumoSessao();
    if (!feitas) { toast("Marque pelo menos uma série com ✓ antes de concluir."); return; }
    if (feitas < total) menu("Você fez " + feitas + " de " + total + " séries. Concluir assim?", [["Concluir treino", finalizar, "sim"]]); else finalizar();
  });
  async function finalizar() {
    const feitos = [];
    sessao.exs.forEach((ex, oi) => { let k = 0; ex.sets.forEach((s) => { if (!s.feito) return; k++; feitos.push({ ex, oi, s, k }); }); });
    const b = $("sFinalizar"); b.disabled = true; destravarSom();
    try {
      const dur = Math.min(4 * 3600, Math.round((Date.now() - sessao.inicio) / 1000)); // esquecido aberto conta no máximo 4 h
      const notasEx = sessao.exs.filter((x) => x.notaRot != null && x.nota.trim() && x.nota !== x.notaRot).map((x) => x.nome + ": " + x.nota.trim()).join("; "); // só o que foi escrito neste treino
      const notaBase = [sessao.nome !== "Treino livre" ? sessao.nome : "", sessao.nota, notasEx].filter(Boolean).join(" — ");
      const existente = treinos.find((t) => t.data === sessao.data && t.tipo === "mu");
      let tid, ordemBase = 0;
      if (existente && sessao.tid === existente.id) { tid = existente.id; ordemBase = sessao.ordemBase; } // segunda tentativa: o treino já foi criado, faltam as séries
      else if (existente) {
        tid = existente.id; ordemBase = existente.series.reduce((m, s) => Math.max(m, s.ordem + 1), 0);
        const up = { nota: [existente.nota, notaBase].filter(Boolean).join(" · ") || null };
        up.duracao_seg = (existente.duracao_seg || 0) + dur;
        const r = await sb.from("treinos").update(up).eq("id", tid); if (r.error) throw r.error;
      } else {
        const row = { user_id: user.id, data: sessao.data, tipo: "mu", nota: notaBase || null, duracao_seg: dur };
        const r = await sb.from("treinos").insert(row).select("id").single(); if (r.error) throw r.error; tid = r.data.id;
      }
      sessao.tid = tid; sessao.ordemBase = ordemBase; salvarSessao();
      const linhas = feitos.map(({ ex, oi, s, k }) => ({ user_id: user.id, treino_id: tid, exercicio: ex.nome, ordem: ordemBase + oi, serie: k,
          reps: ex.unid === "reps" ? (s.v != null ? Math.round(s.v) : null) : null,
          segundos: ex.unid === "seg" ? (s.v != null ? Math.round(s.v) : null) : null, carga_kg: s.kg, tipo_serie: s.tipo }));
      const ins = await sb.from("series").insert(linhas); if (ins.error) throw ins.error;
      sessao = null; store.set(null); pararDescanso();
      if (!(await recarregarEComemorar())) toast("Treino salvo: " + feitos.length + (feitos.length === 1 ? " série em " : " séries em ") + fmtT(dur) + ".");
      go("tabHome");
    } catch (err) { toast("Não salvou: " + ((err && err.message) || "tente de novo") + ". Seu treino continua aqui."); if (user) await loadAll(true); }
    b.disabled = false;
  }

  // ---------- cronômetro de descanso ----------
  let audio = null;
  function bip() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.25, 0.5].forEach((t) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
        g.gain.setValueAtTime(0.0001, audio.currentTime + t); g.gain.exponentialRampToValueAtTime(0.4, audio.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.18);
        o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.2); });
    } catch (e) {}
    try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {}
  }
  function iniciarDescanso(seg) {
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === "suspended") audio.resume(); } catch (e) {} // destrava o som no iPhone (precisa de um toque)
    descanso = { fim: Date.now() + seg * 1000, total: seg, avisou: false };
    try { localStorage.setItem("ft_desc", JSON.stringify(descanso)); } catch (e) {}
    $("restBar").hidden = false; $("restBar").classList.remove("fim"); document.body.classList.add("resting"); tick();
  }
  function pararDescanso() { descanso = null; try { localStorage.removeItem("ft_desc"); } catch (e) {} $("restBar").hidden = true; document.body.classList.remove("resting"); }
  $("restMenos").addEventListener("click", () => { if (descanso) { descanso.fim -= 15000; descanso.total = Math.max(1, descanso.total - 15); tick(); } });
  $("restMais").addEventListener("click", () => { if (descanso) { descanso.fim = Math.max(descanso.fim, Date.now()) + 15000; descanso.total += 15; descanso.avisou = false; $("restBar").classList.remove("fim"); tick(); } });
  $("restPular").addEventListener("click", pararDescanso);

  function atualizarBanner() {
    const cheia = tab === "tabTreino" && (modo === "sessao" || modo === "rotina"); // telas cheias: sem cabeçalho nem abas
    document.body.classList.toggle("cheia", cheia);
    const mostrar = !!sessao && !cheia;
    $("sessBanner").hidden = !mostrar;
  }
  $("sessBanner").addEventListener("click", () => { draft = null; go("tabTreino"); treinoModo("sessao"); });

  let relogio = null;
  function tick() {
    if (!sessao && !descanso) { clearInterval(relogio); relogio = null; atualizarBanner(); return; }
    if (!relogio) relogio = setInterval(tick, 500);
    if (sessao) {
      const t = fmtT((Date.now() - sessao.inicio) / 1000);
      $("sTempo").textContent = $("sTempo2").textContent = t; $("sessBannerT").textContent = t;
    }
    if (descanso) {
      const rest = (descanso.fim - Date.now()) / 1000;
      if (rest <= 0) {
        $("restTxt").textContent = "Bora!"; $("restFill").style.width = "100%"; $("restBar").classList.add("fim");
        if (!descanso.avisou) { descanso.avisou = true; bip(); toast("Descanso acabou: hora da próxima série."); setTimeout(() => { if (descanso && descanso.avisou) pararDescanso(); }, 4000); }
      } else {
        $("restTxt").textContent = fmtT(rest);
        $("restFill").style.width = Math.max(0, Math.min(100, (rest / descanso.total) * 100)) + "%";
      }
    }
    atualizarBanner();
  }
  // retoma um treino que ficou aberto (app fechado no meio do treino)
  (function retomar() {
    const s = store.get();
    if (s && s.exs && (Date.now() - s.inicio < 12 * 3600 * 1000 || s.exs.some((e) => e.sets.some((x) => x.feito)))) { sessao = s; } // com série feita, nunca joga fora
    else if (s) store.set(null);
    try { const d = JSON.parse(localStorage.getItem("ft_desc") || "null"); if (sessao && d && d.fim > Date.now()) { descanso = d; $("restBar").hidden = false; document.body.classList.add("resting"); } } catch (e) {}
    tick();
  })();


  // =====================================================================
  // MARCAR TREINO EM QUALQUER DIA (janela rápida)
  // =====================================================================
  const GRUPOS = ["Costas", "Peito", "Perna", "Ombro", "Braço", "Corpo todo"];
  function abrirMarcar(s) {
    if (!s || s > hoje()) return;
    const plan = PLAN[parse(s).getDay()];
    const ja = treinosDoDia(s);
    mk = { data: s, tipo: ja.length ? null : plan || null, grupo: null };
    $("mkTitulo").textContent = s === hoje() ? "Treino de hoje" : fmtDLong(s).replace(/^./, (c) => c.toUpperCase());
    $("mkSub").textContent = ja.length ? "Já marcado neste dia. Pode adicionar outro treino:" : plan ? "Previsto: " + NOME[plan] + "." : "Domingo, dia de descanso. Se treinou, marque aqui.";
    $("mkNota").value = "";
    const f = $("mkFeitos"); f.textContent = "";
    ja.forEach((t) => {
      const row = document.createElement("div"); row.className = "mk-feito";
      row.innerHTML = '<span><span class="chip ' + t.tipo + '">' + NOME[t.tipo] + "</span>" + (t.nota ? ' <span class="small muted">' + esc(t.nota) + "</span>" : "") + "</span>" +
        '<span class="btns"><button type="button" class="link" data-ed="1">editar</button><button type="button" class="link danger" data-del="1">apagar</button></span>';
      row.querySelector("[data-ed]").onclick = () => { fecharMarcar(); openDraft(t.data, t.tipo); go("tabTreino"); };
      const del = row.querySelector("[data-del]");
      del.onclick = async () => {
        if (del.dataset.c !== "1") { del.dataset.c = "1"; del.textContent = "confirmar?"; setTimeout(() => { del.dataset.c = ""; del.textContent = "apagar"; }, 3000); return; }
        const r = await sb.from("treinos").delete().eq("id", t.id);
        if (r.error) { toast("Não apagou: " + r.error.message); return; }
        toast("Treino apagado."); await loadAll(); abrirMarcar(s);
      };
      f.appendChild(row);
    });
    const g = $("mkGrupos"); g.textContent = "";
    GRUPOS.forEach((n) => { const b = document.createElement("button"); b.type = "button"; b.textContent = n; b.setAttribute("aria-pressed", "false");
      b.onclick = () => { mk.grupo = mk.grupo === n ? null : n; g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x.textContent === mk.grupo ? "true" : "false")); }; g.appendChild(b); });
    pintarTipo();
    $("mkBg").hidden = false; $("mk").hidden = false;
  }
  function pintarTipo() {
    document.querySelectorAll("#mkTipos button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.t === mk.tipo ? "true" : "false"));
    $("mkGrupoBox").hidden = mk.tipo !== "mu";
    $("mkSalvar").disabled = !mk.tipo;
    $("mkSalvar").textContent = mk.tipo ? "Salvar" : "Escolha acima";
  }
  function fecharMarcar() { $("mkBg").hidden = true; $("mk").hidden = true; mk = null; }
  document.querySelectorAll("#mkTipos button").forEach((b) => b.addEventListener("click", () => { mk.tipo = b.dataset.t; pintarTipo(); }));
  $("mkFechar").addEventListener("click", fecharMarcar);
  $("mkBg").addEventListener("click", fecharMarcar);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && mk) fecharMarcar(); });
  $("mkDetalhar").addEventListener("click", () => {
    const s = mk.data, tipo = mk.tipo || "mu", nota = [mk.grupo, $("mkNota").value.trim()].filter(Boolean).join(" — ");
    fecharMarcar();
    const ex = treinosDoDia(s).find((t) => t.tipo === tipo);
    if (ex) openDraft(s, tipo); else { draft = { id: null, data: s, tipo, nota, exs: [] }; renderDraft(); }
    go("tabTreino");
  });
  $("mkSalvar").addEventListener("click", async () => {
    if (!mk || !mk.tipo) return;
    const s = mk.data, tipo = mk.tipo;
    const nota = [tipo === "mu" ? mk.grupo : null, $("mkNota").value.trim()].filter(Boolean).join(" — ") || null;
    const b = $("mkSalvar"); b.disabled = true; destravarSom();
    const ex = treinosDoDia(s).find((t) => t.tipo === tipo);
    const r = ex
      ? await sb.from("treinos").update({ nota: [ex.nota, nota].filter(Boolean).join(" · ") || null }).eq("id", ex.id)
      : await sb.from("treinos").insert({ user_id: user.id, data: s, tipo, nota });
    b.disabled = false;
    if (r.error) { toast("Não salvou: " + r.error.message); return; }
    fecharMarcar();
    toast("Treino marcado em " + fmtD(s) + ": " + NOME[tipo] + (nota ? " (" + nota + ")" : "") + ".");
    await recarregarEComemorar();
  });

  // =====================================================================
  // CARDIO (à parte do treino: corda e corrida; o muay thai já conta)
  // =====================================================================
  const CNOME = { corda: "Corda", corrida: "Corrida" }, META_KM = 5;
  const fmtKm = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  const detCardio = (c) => [c.minutos ? c.minutos + " min" : "", c.km ? fmtKm(c.km) + " km" : ""].filter(Boolean).join(" · ");
  function renderCardio() {
    const s = hoje(), cs = cardiosDoDia(s), mt = treinosDoDia(s).some((t) => t.tipo === "mt"), plan = PLAN[new Date().getDay()];
    $("kMsg").textContent = mt ? "Feito com o muay thai ✓" : cs.length ? "Feito ✓" : plan === "mt" ? "O muay thai de hoje já vale como cardio." : plan ? "Extra de hoje: vale pontos e não quebra a sequência." : "Dia de descanso. Só se der vontade.";
    $("kMsg").className = "small " + (mt || cs.length ? "good" : "muted");
    const dom = new Date(); dom.setDate(dom.getDate() - dom.getDay()); const ini = iso(dom);
    const n = new Set(cardios.concat(treinos.filter((t) => t.tipo === "mt")).filter((x) => x.data >= ini && x.data <= s).map((x) => x.data)).size;
    $("kSem").textContent = plural(n, "dia", "dias") + " na semana";
    const b = $("kBts"); b.textContent = "";
    Object.keys(CNOME).forEach((t) => {
      const c = cs.find((x) => x.tipo === t), e = document.createElement("button"); e.type = "button"; e.className = c ? "ok" : "";
      e.innerHTML = "<span>" + CNOME[t] + (c ? " ✓" : "") + '</span><small class="num">' + (c ? detCardio(c) : "+" + Jogo.XP[t] + " pontos") + "</small>";
      e.onclick = () => abrirCardio(s, t); b.appendChild(e);
    });
    const km = Math.max(0, ...cardios.map((c) => (c.tipo === "corrida" && c.km) || 0));
    $("kKm").textContent = km >= META_KM ? "Conseguiu! " + fmtKm(km) + " km" : km ? "maior corrida: " + fmtKm(km) + " km" : "nenhuma corrida ainda";
    $("kFill").style.width = Math.min(100, (km / META_KM) * 100) + "%";
  }
  function abrirCardio(s, tipo) {
    if (!s || s > hoje()) return;
    kd = { data: s, tipo: tipo || "corda" };
    $("kdT").textContent = s === hoje() ? "Cardio de hoje" : "Cardio de " + fmtD(s);
    $("kdMin").value = $("kdKm").value = ""; pintarCardio(true); $("kdBg").hidden = false; $("kd").hidden = false;
  }
  function pintarCardio(preencher) {
    const c = cardiosDoDia(kd.data).find((x) => x.tipo === kd.tipo), corr = kd.tipo === "corrida";
    document.querySelectorAll("#kdTipo button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.t === kd.tipo ? "true" : "false"));
    $("kdKmL").hidden = !corr; $("kdApagar").hidden = !c; $("kdApagar").textContent = "Apagar"; $("kdApagar").dataset.c = "";
    $("kdDica").textContent = corr ? "Pode alternar corrida e caminhada. Conte a distância toda." : "Some os minutos de todos os blocos.";
    if (preencher) { $("kdMin").value = c && c.minutos ? c.minutos : ""; $("kdKm").value = c && c.km ? fmtKm(c.km) : ""; }
  }
  function fecharCardio() { $("kdBg").hidden = true; $("kd").hidden = true; kd = null; }
  document.querySelectorAll("#kdTipo button").forEach((b) => b.addEventListener("click", () => { kd.tipo = b.dataset.t; pintarCardio(true); }));
  $("kdFechar").addEventListener("click", fecharCardio); $("kdBg").addEventListener("click", fecharCardio);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && kd) fecharCardio(); });
  $("kd").addEventListener("submit", async (e) => {
    e.preventDefault(); if (!kd) return;
    const { data, tipo } = kd, corr = tipo === "corrida", mi = num($("kdMin").value.trim()), km = corr ? num($("kdKm").value.trim()) : null;
    const minRuim = $("kdMin").value.trim() && !(Number.isInteger(mi) && mi >= 1 && mi <= 600), kmRuim = corr && $("kdKm").value.trim() && !(km >= 0.01 && km <= 100);
    if (minRuim || kmRuim) { toast(minRuim ? "Minutos: use um número inteiro de 1 a 600." : "Distância: use um número até 100 km."); return; }
    if (mi == null && km == null) { toast(corr ? "Escreva os minutos ou a distância." : "Escreva quantos minutos."); return; }
    const b = $("kdSalvar"); b.disabled = true; destravarSom();
    const r = await sb.from("cardios").upsert({ user_id: user.id, data, tipo, minutos: mi, km: km == null ? null : Math.round(km * 100) / 100 }, { onConflict: "user_id,data,tipo" });
    b.disabled = false;
    if (r.error) { toast("Não salvou: " + r.error.message); return; }
    fecharCardio(); toast(CNOME[tipo] + " salva."); await recarregarEComemorar();
  });
  $("kdApagar").addEventListener("click", async () => {
    const b = $("kdApagar"), c = cardiosDoDia(kd.data).find((x) => x.tipo === kd.tipo); if (!c) return;
    if (b.dataset.c !== "1") { b.dataset.c = "1"; b.textContent = "Confirmar?"; setTimeout(() => { b.dataset.c = ""; b.textContent = "Apagar"; }, 3000); return; }
    const r = await sb.from("cardios").delete().eq("id", c.id);
    if (r.error) { toast("Não apagou: " + r.error.message); return; }
    fecharCardio(); toast("Cardio apagado."); loadAll();
  });

  // =====================================================================
  // OBJETIVOS DE FORÇA (confirmados à mão; regras em Jogo.OBJETIVOS)
  // =====================================================================
  function renderObjetivos() {
    const box = $("oLista"), feito = (id) => objetivos.find((o) => o.objetivo === id); box.textContent = "";
    $("oN").textContent = Jogo.OBJETIVOS.filter((m) => feito(m.id)).length + " de " + Jogo.OBJETIVOS.length;
    Jogo.OBJETIVOS.forEach((m) => {
      const o = feito(m.id), preso = !o && m.depois && !feito(m.depois), b = document.createElement("button");
      b.type = "button"; b.className = o ? "ok" : ""; b.disabled = !!preso;
      b.innerHTML = '<i aria-hidden="true">' + (o ? "✓" : preso ? "🔒" : "") + "</i><span><b>" + m.nome + '</b><small class="num">' + (o ? "Feito em " + fmtD(o.data) : preso ? "Libera depois de " + Jogo.OBJETIVOS.find((x) => x.id === m.depois).nome : "+" + Jogo.XP.objetivo + " pontos") + "</small></span>";
      b.onclick = () => o ? menu(m.nome, [["Desmarcar", () => mudarObjetivo(m, false), "danger"]]) : menu("Fez " + m.nome + ", sem parar?", [["Sim, consegui!", () => mudarObjetivo(m, true), "sim"]]);
      box.appendChild(b);
    });
  }
  async function mudarObjetivo(m, fez) {
    destravarSom();
    const t = sb.from("objetivos"), r = fez ? await t.upsert({ user_id: user.id, objetivo: m.id, data: hoje() }, { onConflict: "user_id,objetivo" })
      : await t.delete().in("objetivo", Jogo.OBJETIVOS.filter((x) => x.id === m.id || x.depois === m.id).map((x) => x.id));
    if (r.error) { toast("Não salvou: " + r.error.message); return; }
    if (fez) await recarregarEComemorar(); else { toast("Objetivo desmarcado."); loadAll(); }
  }

  document.addEventListener("visibilitychange", () => { if (!document.hidden && user) loadAll(); });
})();
