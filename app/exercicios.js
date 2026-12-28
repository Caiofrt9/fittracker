// Ilustrações dos exercícios: nome do exercício → imagem e músculos trabalhados.
// Imagens em exercicios/<id>.webp (verde forte = músculo alvo, verde apagado = ajuda).
// Exercício sem ilustração simplesmente aparece sem imagem.
(function (raiz) {
  const LISTA = {
    "barra-pronada": { grupo: "costas", alvo: "Costas (dorsal)", ajuda: "Meio das costas e bíceps", nomes: ["barra fixa", "barra fixa pronada", "pull up"] },
    "barra-supinada": { grupo: "costas", alvo: "Costas (dorsal) e bíceps", ajuda: "Meio das costas", nomes: ["barra fixa supinada", "chin up"] },
    "negativa-na-barra": { grupo: "costas", alvo: "Costas (dorsal)", ajuda: "Meio das costas e bíceps", nomes: ["barra negativa", "negativa"] },
    "barra-escapular": { grupo: "costas", alvo: "Trapézio e meio das costas", ajuda: "Dorsal", nomes: ["escapular na barra"] },
    "remada-nas-argolas": { grupo: "costas", alvo: "Costas (dorsal e meio)", ajuda: "Bíceps e ombro de trás", nomes: ["remada argola", "remada argolas", "remada na argola", "remada invertida"] },
    "remada-argola-aberta": { grupo: "costas", alvo: "Meio das costas e ombro de trás", ajuda: "Dorsal e trapézio", nomes: ["remada argolas aberta", "remada aberta nas argolas", "remada aberta"] },
    "face-pull": { grupo: "costas", alvo: "Ombro de trás e meio das costas", ajuda: "Trapézio", nomes: ["face pull nas argolas"] },
    "dead-hang": { grupo: "braco", alvo: "Antebraço (pegada)", ajuda: "Dorsal e ombro", nomes: ["pendurar na barra", "suspensao na barra"] },
    "rosca-direta": { grupo: "braco", alvo: "Bíceps", ajuda: "Antebraço", nomes: ["rosca biceps", "rosca com barra"] },
    "flexao": { grupo: "peito", alvo: "Peito", ajuda: "Tríceps e ombro", nomes: ["flexao de braco", "flexoes", "push up"] },
    "flexao-aberta": { grupo: "peito", alvo: "Peito", ajuda: "Ombro", nomes: [] },
    "flexao-diamante": { grupo: "braco", alvo: "Tríceps", ajuda: "Peito", nomes: ["flexao fechada"] },
    "mergulho-nas-argolas": { grupo: "peito", alvo: "Peito e tríceps", ajuda: "Ombro", nomes: ["mergulho", "mergulho argola", "dips"] },
    "prancha": { grupo: "abdomen", alvo: "Abdômen", ajuda: "Ombro", nomes: ["prancha abdominal"] },
    "agachamento": { grupo: "perna", alvo: "Coxa da frente (quadríceps)", ajuda: "Glúteo e coxa de trás", nomes: ["agachamento livre"] },
    "passada": { grupo: "perna", alvo: "Coxa da frente e glúteo", ajuda: "Coxa de trás", nomes: ["passadas", "afundo", "avanco"] },
    "agachamento-bulgaro": { grupo: "perna", alvo: "Coxa da frente e glúteo", ajuda: "Coxa de trás", nomes: ["bulgaro"] }
  };
  const id = (n) => String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const porNome = new Map();
  Object.keys(LISTA).forEach((k) => { porNome.set(k, k); LISTA[k].nomes.forEach((n) => porNome.set(id(n), k)); });
  function achar(nome) {
    const k = porNome.get(id(nome)); if (!k) return null;
    return { id: k, img: "exercicios/" + k + ".webp", alvo: LISTA[k].alvo, ajuda: LISTA[k].ajuda };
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
  const api = { achar, capa, ids: Object.keys(LISTA), capas: PISTAS.map((x) => "capa-" + x[0]) };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else raiz.Exercicios = api;
})(this);
