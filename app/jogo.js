// FitTracker — motor do jogo (pontos, níveis, sequência, missões, desafio, chefe e conquistas).
// Nada disso é gravado no banco: tudo é calculado a partir dos treinos e pesagens.
// Assim, editar ou apagar um treino corrige os pontos sozinho.
(function (raiz) {
  "use strict";
  const XP = { treino: { mt: 50, mu: 50, ou: 30 }, plano: 20, serie: 3, tetoSeries: 60, recorde: 40, tetoRecordes: 3, pesagem: 15, corda: 20, corrida: 30, objetivo: 100, missao: 20, bau: 30, desafio: 150, chefe: 300 };
  const MAX_ESCUDOS = 2;
  // Objetivos de força: numa série só, sem parar. O Caio confirma no app (as séries anotadas repetem o alvo da rotina e não provam isso).
  // depois = só libera quando o anterior estiver feito.
  const OBJETIVOS = [
    { id: "barra5", nome: "5 barras seguidas", ex: "barra", n: 5 },
    { id: "barra10", nome: "10 barras seguidas", ex: "barra", n: 10, depois: "barra5" },
    { id: "flexao10", nome: "10 flexões seguidas", ex: "flexao", n: 10 }
  ];
  const TITULOS = [[1, "Iniciante"], [3, "Aprendiz"], [5, "Guerreiro"], [8, "Casca-grossa"], [12, "Lutador"], [16, "Veterano"], [20, "Mestre"], [25, "Campeão"], [30, "Lenda"]];
  // Chefes do mês (janeiro a dezembro): cada um é um motivo real para faltar ao treino.
  // Imagem em chefes/<id>.webp. fraco = o que tira vida em dobro. falas = início, furioso (metade da vida) e derrotado.
  const CHEFES = [
    { id: "tempo", nome: "Kronos, o Ladrão de Horas", quem: "Rouba suas horas e jura que não sobrou tempo para treinar.", fraco: "mt", falas: ["Você não tem tempo para isso.", "Pare! Esses minutos eram meus!", "Então dava tempo mesmo..."] },
    { id: "folia", nome: "Baronesa da Folia", quem: "Vive de noites viradas e treinos perdidos na manhã seguinte.", fraco: "mu", falas: ["Só mais uma festa, querido.", "Ninguém larga o meu baile!", "O bloco acabou para mim."] },
    { id: "hidra", nome: "Hidra das Desculpas", quem: "Cada cabeça tem uma desculpa. Corte uma e nasce outra.", fraco: "missao", falas: ["Hoje não dá... amanhã, quem sabe?", "Está frio! Está quente! Está tarde!", "Fiquei sem desculpas."] },
    { id: "guardiao", nome: "Yak, o Guardião do Templo", quem: "Gigante das lendas tailandesas. Só deixa passar quem treina de verdade.", fraco: "mt", falas: ["Mostre que merece entrar.", "Bons chutes. Agora lute a sério!", "Pode passar, guerreiro."] },
    { id: "colosso", nome: "Colosso da Inércia", quem: "Pedra pura. Quanto mais você fica parado, mais pesado ele fica.", fraco: "series", falas: ["Fique... parado...", "Você está me rachando!", "Eu... me mexi?"] },
    { id: "gelo", nome: "Rainha do Gelo", quem: "Congela sua vontade de sair de casa no inverno.", fraco: "mt", falas: ["Volte para a cama quentinha.", "Quanto suor! Está derretendo tudo!", "Virei uma poça."] },
    { id: "kraken", nome: "Kraken do Sofá", quem: "Oito tentáculos, um controle remoto e só mais um episódio.", fraco: "mu", falas: ["Senta aqui. Só cinco minutinhos.", "Solte o meu tentáculo!", "Próximo episódio: minha derrota."] },
    { id: "cao", nome: "Cérbero, o Cachorro Louco", quem: "Três cabeças: cansaço, sono e dor nas pernas. Solto todo agosto.", fraco: "series", falas: ["Grrr... você parece cansado.", "AU! AU! AU!", "Quem é um bom menino? Você."] },
    { id: "sombra", nome: "Sua Sombra", quem: "É você, do jeito que era antes. Só perde para quem evolui.", fraco: "rec", falas: ["Você nunca vai me passar.", "Desde quando você ficou tão forte?", "Agora eu é que sigo você."] },
    { id: "ceifador", nome: "Ceifador de Sequências", quem: "Vem apagar a sua chama. Um dia perdido é tudo o que ele quer.", fraco: "mult", falas: ["Que chama bonita. Seria uma pena...", "Por que ela não apaga?!", "Essa chama não era para mim."] },
    { id: "gravidade", nome: "Dragão da Gravidade", quem: "Pendura toneladas em você a cada subida na barra.", fraco: "series", falas: ["Tudo que sobe, eu derrubo.", "Impossível! Você continua subindo!", "Você ficou leve demais para mim."] },
    { id: "ceia", nome: "Glutão, o Rei da Ceia", quem: "Reina entre a ceia e a sobremesa. Quer você no trono ao lado.", fraco: "missao", falas: ["Só mais um prato. As festas nem acabaram!", "Largue esse halter e volte para a mesa!", "Aceito... a conta."] }
  ];
  // Fraquezas: qual ponto ganho conta em dobro no dano (os seus pontos não mudam)
  const FRACO = {
    mt: ["Muay thai", (k) => /^treino:.*mt$/.test(k)], mu: ["Musculação", (k) => /^treino:.*mu$/.test(k)], series: ["Séries anotadas", (k) => k.startsWith("series:")],
    rec: ["Recordes", (k) => k.startsWith("rec:")], missao: ["Missões do dia", (k) => k.startsWith("missao:")], mult: ["Bônus de sequência", (k) => k.startsWith("mult:")]
  };

  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const parse = (s) => { const [a, b, c] = s.split("-").map(Number); return new Date(a, b - 1, c); };
  const soma = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const domingo = (s) => soma(s, -parse(s).getDay());
  function semente(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822519); return (h ^ (h >>> 13)) >>> 0; }

  // ---------- níveis ----------
  const custoNivel = (n) => 200 + 100 * (n - 1); // pontos para ir do nível n ao n+1
  function nivelDe(xp) {
    let n = 1, resto = xp;
    while (resto >= custoNivel(n)) { resto -= custoNivel(n); n++; }
    const t = TITULOS.filter((x) => n >= x[0]).pop(), prox = TITULOS.find((x) => x[0] > n);
    return { nivel: n, titulo: t[1], noNivel: resto, precisa: custoNivel(n), proxTitulo: prox ? { nivel: prox[0], nome: prox[1] } : null };
  }
  const multDe = (seq) => (seq >= 30 ? 2 : seq >= 14 ? 1.5 : seq >= 7 ? 1.25 : seq >= 3 ? 1.1 : 1);
  const proxMult = (seq) => [3, 7, 14, 30].filter((n) => n > seq).map((n) => ({ dias: n, mult: multDe(n) }))[0] || null;

  // ---------- resumo de um dia ----------
  function resumir(ts) {
    const r = { treinos: ts.length, tipos: ts.map((t) => t.tipo), series: 0, exs: new Set(), nota: false, dur: 0, reps: {}, segs: {} };
    ts.forEach((t) => {
      if (t.nota && t.nota.trim()) r.nota = true;
      r.dur += t.duracao_seg || 0;
      (t.series || []).forEach((s) => {
        if (s.tipo_serie === "A" || (!s.reps && !s.segundos)) return; // aquecimento e série vazia não pontuam
        r.series++; r.exs.add(s.exercicio);
        r.reps[s.exercicio] = (r.reps[s.exercicio] || 0) + (s.reps || 0);
        r.segs[s.exercicio] = (r.segs[s.exercicio] || 0) + (s.segundos || 0);
      });
    });
    return r;
  }

  // ---------- missões: cada uma devolve [feito, alvo] ----------
  const somaDe = (o, re) => Object.keys(o).reduce((s, n) => s + (re.test(n) ? o[n] : 0), 0); // conta também as variações (flexão aberta, diamante…)
  const M = {
    treinar: { t: "Marque o treino do dia", f: (c) => [Math.min(1, c.r.treinos), 1] },
    nota: { t: "Escreva como foi o treino", f: (c) => [c.r.nota ? 1 : 0, 1] },
    series: { t: "Complete 10 séries", f: (c) => [c.r.series, 10] },
    exs: { t: "Faça 3 exercícios diferentes", f: (c) => [c.r.exs.size, 3] },
    recorde: { t: "Bata um recorde", f: (c) => [c.recordes, 1] },
    tempo: { t: "Treine 30 min com o cronômetro", f: (c) => [Math.floor(c.r.dur / 60), 30] },
    barra: { t: "Some 15 barras no dia", f: (c) => [somaDe(c.r.reps, /^barra (pronada|supinada|fixa)/i), 15] },
    flexao: { t: "Some 20 flexões no dia", f: (c) => [somaDe(c.r.reps, /^flex[ãa]o/i), 20] },
    prancha: { t: "Some 60 s de prancha", f: (c) => [somaDe(c.r.segs, /^prancha/i), 60] },
    pesar: { t: "Faça a pesagem da semana", f: (c) => [c.pesouSemana ? 1 : 0, 1] },
    descanso: { t: "Descanso merecido: 4 dias treinados na última semana", f: (c) => [c.diasSemanaPassada, 4] }
  };
  function missoesDoDia(s, plan) {
    const tipo = plan[parse(s).getDay()];
    if (!tipo) return ["pesar", "descanso"];
    const pool = tipo === "mt" ? ["nota", "flexao", "prancha"] : ["series", "exs", "recorde", "tempo", "barra", "nota"];
    let h = semente(s); const ids = ["treinar"];
    for (let k = 0; k < 2; k++) { ids.push(pool.splice(h % pool.length, 1)[0]); h = semente(s + k); }
    return ids;
  }

  const DESAFIOS = [
    { id: "dias5", t: "Treine em 5 dias", alvo: 5, u: "dias", v: (w) => w.dias },
    { id: "mt3", t: "Vá a 3 treinos de muay thai", alvo: 3, u: "treinos", v: (w) => w.mt },
    { id: "series40", t: "Complete 40 séries", alvo: 40, u: "séries", v: (w) => w.series },
    { id: "mu3", t: "Faça 3 treinos de musculação", alvo: 3, u: "treinos", v: (w) => w.mu },
    { id: "rec2", t: "Bata 2 recordes", alvo: 2, u: "recordes", v: (w) => w.recordes }
  ];
  const desafioDe = (dom) => DESAFIOS[Math.round(parse(dom).getTime() / 6048e5) % DESAFIOS.length];

  // Vida do chefe proporcional aos dias de jogo no mês (importa no primeiro mês)
  function chefeDe(ym, inicio) {
    const [y, m] = ym.split("-").map(Number), dias = new Date(y, m, 0).getDate();
    const de = inicio.slice(0, 7) === ym ? Number(inicio.slice(8)) : 1;
    const c = CHEFES[m - 1];
    return { ...c, ym, img: "chefes/" + c.id + ".webp", fraqueza: FRACO[c.fraco][0], vida: Math.max(200, Math.round(((dias - de + 1) * 100) / 50) * 50) };
  }

  const CONQ = [
    ["t1", "Primeiro passo", "Marque o 1º treino", "👟", (a) => a.treinos, 1], ["t10", "Pegou gosto", "10 treinos", "💪", (a) => a.treinos, 10],
    ["t50", "Rotina de ferro", "50 treinos", "⚙️", (a) => a.treinos, 50], ["t100", "Centurião", "100 treinos", "💯", (a) => a.treinos, 100],
    ["s3", "Aquecendo", "3 treinos seguidos", "🔥", (a) => a.melhorSeq, 3], ["s7", "Imparável", "7 treinos seguidos", "⚡", (a) => a.melhorSeq, 7],
    ["s30", "Fora da curva", "30 treinos seguidos", "🌋", (a) => a.melhorSeq, 30], ["sp", "Semana perfeita", "Todos os 6 dias do plano numa semana", "📅", (a) => a.semanasPerfeitas, 1],
    ["m10", "Oito armas", "10 treinos de muay thai", "🥊", (a) => a.mt, 10], ["m50", "Nak muay", "50 treinos de muay thai", "🐯", (a) => a.mt, 50],
    ["r1", "Mais forte que ontem", "1º recorde", "📈", (a) => a.recordes, 1], ["r10", "Quebra-recordes", "10 recordes", "🏆", (a) => a.recordes, 10],
    ["x100", "Cem séries", "100 séries", "🧱", (a) => a.series, 100], ["x1000", "Mil séries", "1.000 séries", "🏔️", (a) => a.series, 1000],
    ["p4", "De olho na meta", "Pesagem em 4 semanas", "⚖️", (a) => a.semanasPeso, 4], ["c1", "Caça-chefes", "Derrote um chefe do mês", "👑", (a) => a.chefes, 1],
    ["k1", "Primeira corrida", "Marque a 1ª corrida", "🏃", (a) => a.corridas, 1], ["k5", "Os primeiros 5 km", "Corra 5 km de uma vez", "🏅", (a) => a.km, 5], ["j10", "Pés leves", "Pule corda em 10 dias", "🪢", (a) => a.cordas, 10],
    ["b5", "Saiu do chão", "5 barras seguidas", "🦍", (a) => a.barra, 5], ["b10", "Dono da barra", "10 barras seguidas", "🦅", (a) => a.barra, 10], ["f10", "Dez sem parar", "10 flexões seguidas", "✊", (a) => a.flexao, 10]
  ];

  // ---------- cálculo completo ----------
  function calcular({ treinos, pesos, cardios = [], objetivos = [], hoje, inicio, plan }) {
    const porDia = {}; treinos.forEach((t) => (porDia[t.data] = porDia[t.data] || []).push(t));
    const pesoDias = new Set(pesos.map((p) => p.data));
    const extrato = []; // { chave, data, nome, xp }
    const ac = { treinos: 0, mt: 0, series: 0, recordes: 0, melhorSeq: 0, semanasPerfeitas: 0, semanasPeso: 0, chefes: 0, cordas: 0, corridas: 0, km: 0, barra: 0, flexao: 0 };
    let xp = 0, seq = 0, escudos = 1, semana = null, mes = null, missoes = [], hojeMult = 1;
    const congelados = [], semanas = {};
    const dar = (chave, data, nome, v) => { extrato.push({ chave, data, nome, xp: v }); xp += v; mes.dano += FRACO[mes.fraco][1](chave) ? v * 2 : v; };
    const derrotados = [];

    // melhores marcas; o que veio antes do jogo serve de base para os recordes
    const marca = {};
    function recordesDo(ts) {
      const dia = {}, novos = [];
      ts.forEach((t) => (t.series || []).forEach((s) => {
        if (s.tipo_serie === "A") return;
        const d = (dia[s.exercicio] = dia[s.exercicio] || { reps: 0, segundos: 0, kg: 0 });
        d.reps = Math.max(d.reps, s.reps || 0); d.segundos = Math.max(d.segundos, s.segundos || 0); d.kg = Math.max(d.kg, Number(s.carga_kg) || 0);
      }));
      Object.keys(dia).forEach((n) => {
        const d = dia[n], a = marca[n];
        if (a && ["reps", "segundos", "kg"].some((k) => a[k] > 0 && d[k] > a[k])) novos.push(n);
        marca[n] = a ? { reps: Math.max(a.reps, d.reps), segundos: Math.max(a.segundos, d.segundos), kg: Math.max(a.kg, d.kg) } : d;
      });
      return novos;
    }
    Object.keys(porDia).filter((s) => s < inicio).sort().forEach((s) => recordesDo(porDia[s]));

    for (let s = inicio; s <= hoje; s = soma(s, 1)) {
      const ts = porDia[s] || [], dow = parse(s).getDay(), previsto = plan[dow], r = resumir(ts);
      const dom = domingo(s), ym = s.slice(0, 7);
      if (!semana || semana.dom !== dom) semana = semanas[dom] = { dom, dias: 0, planoDias: 0, mt: 0, mu: 0, series: 0, recordes: 0, pesou: false, ok: false };
      if (!mes || mes.ym !== ym) mes = { ...chefeDe(ym, inicio), dano: 0, derrotado: false };

      // sequência: folga não conta nem quebra; um escudo cobre a falta
      if (ts.length) { seq++; if (seq % 7 === 0) escudos = Math.min(MAX_ESCUDOS, escudos + 1); }
      else if (previsto && s < hoje) { if (seq > 0 && escudos > 0) { escudos--; congelados.push(s); } else seq = 0; }
      ac.melhorSeq = Math.max(ac.melhorSeq, seq);
      const mult = multDe(seq);

      // treino
      const recs = recordesDo(ts), xpAntes = xp;
      ts.forEach((t) => { dar("treino:" + s + t.tipo, s, { mt: "Muay thai", mu: "Musculação", ou: "Outro treino" }[t.tipo], XP.treino[t.tipo] || 30); ac.treinos++; if (t.tipo === "mt") { ac.mt++; semana.mt++; } if (t.tipo === "mu") semana.mu++; });
      if (previsto && r.tipos.includes(previsto)) dar("plano:" + s, s, "Seguiu o plano", XP.plano);
      if (r.series) dar("series:" + s, s, r.series + (r.series === 1 ? " série" : " séries"), Math.min(XP.tetoSeries, r.series * XP.serie));
      recs.slice(0, XP.tetoRecordes).forEach((n) => dar("rec:" + s + n, s, "Recorde: " + n, XP.recorde));
      if (ts.length && mult > 1) dar("mult:" + s, s, "Bônus de sequência ×" + String(mult).replace(".", ","), Math.round((xp - xpAntes) * (mult - 1)));

      ac.series += r.series; ac.recordes += recs.length;
      semana.series += r.series; semana.recordes += recs.length;
      if (ts.length) { semana.dias++; if (previsto) semana.planoDias++; if (previsto && semana.planoDias === Object.keys(plan).length) ac.semanasPerfeitas++; }

      // cardio: ponto extra, fora da sequência (nem soma, nem quebra) e sem depender da distância
      cardios.filter((c) => c.data === s).forEach((c) => {
        dar("cardio:" + s + c.tipo, s, c.tipo === "corda" ? "Corda" : "Corrida", XP[c.tipo]);
        if (c.tipo === "corda") ac.cordas++; else { ac.corridas++; ac.km = Math.max(ac.km, c.km || 0); }
      });

      // objetivos de força confirmados neste dia
      objetivos.filter((o) => o.data === s).forEach((o) => {
        const m = OBJETIVOS.find((x) => x.id === o.objetivo); if (!m) return;
        dar("objetivo:" + m.id, s, "Objetivo: " + m.nome, XP.objetivo); ac[m.ex] = Math.max(ac[m.ex], m.n);
      });

      // pesagem: uma vez por semana, valendo pelo registro e nunca pelo número
      if (pesoDias.has(s) && !semana.pesou) { semana.pesou = true; ac.semanasPeso++; dar("peso:" + dom, s, "Pesagem da semana", XP.pesagem); }

      // missões do dia
      const passada = semanas[soma(dom, -7)];
      const ctx = { r, recordes: recs.length, pesouSemana: semana.pesou, diasSemanaPassada: passada ? passada.dias : 0 };
      missoes = missoesDoDia(s, plan).map((id) => { const [v, alvo] = M[id].f(ctx); return { id, texto: M[id].t, v: Math.min(v, alvo), alvo, ok: v >= alvo, xp: XP.missao }; });
      missoes.forEach((m) => { if (m.ok) dar("missao:" + s + m.id, s, "Missão: " + m.texto, m.xp); });
      if (missoes.every((m) => m.ok)) dar("bau:" + s, s, "Todas as missões do dia", XP.bau);

      // desafio da semana
      const d = desafioDe(dom);
      if (!semana.ok && d.v(semana) >= d.alvo) { semana.ok = true; dar("desafio:" + dom, s, "Desafio da semana", XP.desafio); }

      // chefe do mês: cada ponto ganho no mês é dano
      if (!mes.derrotado && mes.dano >= mes.vida) { mes.derrotado = true; ac.chefes++; derrotados.push(mes.id); dar("chefe:" + ym, s, "Derrotou: " + mes.nome, XP.chefe); }
      if (s === hoje) hojeMult = multDe(ts.length ? seq : seq + 1);
    }

    const d = semana ? desafioDe(semana.dom) : null;
    return {
      xp, ...nivelDe(xp), extrato, seq, melhorSeq: ac.melhorSeq, escudos, maxEscudos: MAX_ESCUDOS, congelados, mult: multDe(seq), hojeMult, proxMult: proxMult(seq), missoes, bau: XP.bau,
      desafio: d && { texto: d.t, v: Math.min(d.v(semana), d.alvo), alvo: d.alvo, u: d.u, ok: semana.ok, xp: XP.desafio },
      chefe: mes && { id: mes.id, nome: mes.nome, quem: mes.quem, img: mes.img, fraqueza: mes.fraqueza, vida: mes.vida, resta: Math.max(0, mes.vida - mes.dano), derrotado: mes.derrotado, xp: XP.chefe,
        furioso: !mes.derrotado && mes.dano >= mes.vida / 2, fala: mes.falas[mes.derrotado ? 2 : mes.dano >= mes.vida / 2 ? 1 : 0] },
      derrotados,
      conquistas: CONQ.map(([id, nome, desc, icone, f, alvo]) => ({ id, nome, desc, icone, v: Math.min(f(ac), alvo), alvo, ok: f(ac) >= alvo }))
    };
  }

  // O que mudou entre dois cálculos (para a comemoração)
  function ganhos(antes, depois) {
    const ant = {}; antes.extrato.forEach((e) => (ant[e.chave] = e.xp));
    const itens = depois.extrato.map((e) => ({ nome: e.nome, xp: e.xp - (ant[e.chave] || 0) })).filter((e) => e.xp > 0);
    const tinha = new Set(antes.conquistas.filter((c) => c.ok).map((c) => c.id));
    return { xp: depois.xp - antes.xp, itens, subiu: depois.nivel > antes.nivel, novas: depois.conquistas.filter((c) => c.ok && !tinha.has(c.id)) };
  }

  // Pontos garantidos ao marcar o treino previsto com um toque
  const valorTreino = (tipo, noPlano, mult) => { const b = XP.treino[tipo] + (noPlano ? XP.plano : 0); return b + Math.round(b * (mult - 1)); };

  const Jogo = { calcular, ganhos, nivelDe, multDe, missoesDoDia, chefeDe, desafioDe, valorTreino, TITULOS, CHEFES, OBJETIVOS, XP };
  if (typeof module !== "undefined") module.exports = Jogo; else raiz.Jogo = Jogo;
})(typeof window !== "undefined" ? window : globalThis);
