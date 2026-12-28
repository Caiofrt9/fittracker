// Ilustrações dos exercícios: nome do exercício → imagem e músculos trabalhados.
// Imagens em exercicios/<id>.webp (verde forte = músculo alvo, verde apagado = ajuda).
// Exercício sem ilustração simplesmente aparece sem imagem.
(function (raiz) {
  const LISTA = {
    "barra-pronada": { nome: "Barra pronada", equip: "barra", grupo: "costas", alvo: "Costas (dorsal)", ajuda: "Meio das costas e bíceps", nomes: ["barra fixa", "barra fixa pronada", "pull up"] },
    "barra-supinada": { nome: "Barra supinada", equip: "barra", grupo: "costas", alvo: "Costas (dorsal) e bíceps", ajuda: "Meio das costas", nomes: ["barra fixa supinada", "chin up"] },
    "negativa-na-barra": { nome: "Negativa na barra", equip: "barra", grupo: "costas", alvo: "Costas (dorsal)", ajuda: "Meio das costas e bíceps", nomes: ["barra negativa", "negativa"] },
    "barra-escapular": { nome: "Barra escapular", equip: "barra", grupo: "costas", alvo: "Trapézio e meio das costas", ajuda: "Dorsal", nomes: ["escapular na barra"] },
    "remada-nas-argolas": { nome: "Remada nas argolas", equip: "argolas", grupo: "costas", alvo: "Costas (dorsal e meio)", ajuda: "Bíceps e ombro de trás", nomes: ["remada argola", "remada argolas", "remada na argola", "remada invertida"] },
    "remada-argola-aberta": { nome: "Remada argola aberta", equip: "argolas", grupo: "costas", alvo: "Meio das costas e ombro de trás", ajuda: "Dorsal e trapézio", nomes: ["remada argolas aberta", "remada aberta nas argolas", "remada aberta"] },
    "face-pull": { nome: "Face pull", equip: "argolas", grupo: "costas", alvo: "Ombro de trás e meio das costas", ajuda: "Trapézio", nomes: ["face pull nas argolas"] },
    "dead-hang": { nome: "Dead hang", equip: "barra", grupo: "braco", alvo: "Antebraço (pegada)", ajuda: "Dorsal e ombro", nomes: ["pendurar na barra", "suspensao na barra"] },
    "rosca-direta": { nome: "Rosca direta", equip: "pesos", grupo: "braco", alvo: "Bíceps", ajuda: "Antebraço", nomes: ["rosca biceps", "rosca com barra"] },
    "flexao": { nome: "Flexão", equip: "corpo", grupo: "peito", alvo: "Peito", ajuda: "Tríceps e ombro", nomes: ["flexao de braco", "flexoes", "push up"] },
    "flexao-aberta": { nome: "Flexão aberta", equip: "corpo", grupo: "peito", alvo: "Peito", ajuda: "Ombro", nomes: [] },
    "flexao-diamante": { nome: "Flexão diamante", equip: "corpo", grupo: "braco", alvo: "Tríceps", ajuda: "Peito", nomes: ["flexao fechada"] },
    "mergulho-nas-argolas": { nome: "Mergulho nas argolas", equip: "argolas", grupo: "peito", alvo: "Peito e tríceps", ajuda: "Ombro", nomes: ["mergulho", "mergulho argola", "dips"] },
    "prancha": { nome: "Prancha", equip: "corpo", grupo: "abdomen", alvo: "Abdômen", ajuda: "Ombro", nomes: ["prancha abdominal"] },
    "agachamento": { nome: "Agachamento", equip: "corpo", grupo: "perna", alvo: "Coxa da frente (quadríceps)", ajuda: "Glúteo e coxa de trás", nomes: ["agachamento livre"] },
    "passada": { nome: "Passada", equip: "corpo", grupo: "perna", alvo: "Coxa da frente e glúteo", ajuda: "Coxa de trás", nomes: ["passadas", "afundo", "avanco"] },
    "agachamento-bulgaro": { nome: "Agachamento búlgaro", equip: "corpo", grupo: "perna", alvo: "Coxa da frente e glúteo", ajuda: "Coxa de trás", nomes: ["bulgaro"] }
  };
  const id = (n) => String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const porNome = new Map();
  Object.keys(LISTA).forEach((k) => { porNome.set(k, k); LISTA[k].nomes.forEach((n) => porNome.set(id(n), k)); });
  function achar(nome) {
    const k = porNome.get(id(nome)); if (!k) return null;
    return { id: k, img: "exercicios/" + k + ".webp", alvo: LISTA[k].alvo, ajuda: LISTA[k].ajuda, grupo: LISTA[k].grupo, equip: LISTA[k].equip, nomes: LISTA[k].nomes };
  }
  // Capa da rotina: uma imagem só. O nome da rotina manda; sem pista no nome, vale o grupo da maioria dos exercícios.
  const PISTAS = [["costas", /costa|dorsal|pull|barra/], ["peito", /peito|flex|push|supino/], ["perna", /perna|coxa|gluteo|agacha/], ["braco", /braco|biceps|triceps|ombro/], ["abdomen", /abd|core|barriga/]];
  function capa(nome, exercicios) {
    const n = id(nome), p = PISTAS.find((x) => x[1].test(n)); let g = p && p[0];
    if (!g) {
      const c = {}; (exercicios || []).forEach((e) => { const k = porNome.get(id(e)); if (k) c[LISTA[k].grupo] = (c[LISTA[k].grupo] || 0) + 1; });
      g = Object.keys(c).sort((a, b) => c[b] - c[a])[0];
    }
    return g ? "exercicios/capa-" + g + ".webp" : null;
  }
  const api = { achar, capa, chave: id, nome: (k) => LISTA[k].nome, ids: Object.keys(LISTA), capas: PISTAS.map((x) => "capa-" + x[0]) };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else raiz.Exercicios = api;
})(this);
