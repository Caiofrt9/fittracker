// Ilustrações dos exercícios: nome do exercício → imagem e músculos trabalhados.
// Imagens em exercicios/<id>.webp (verde forte = músculo alvo, verde apagado = ajuda).
// Exercício sem ilustração simplesmente aparece sem imagem.
(function (raiz) {
  const LISTA = {
    "barra-pronada": { alvo: "Costas (dorsal)", ajuda: "Meio das costas e bíceps", nomes: ["barra fixa", "barra fixa pronada", "pull up"] },
    "barra-supinada": { alvo: "Costas (dorsal) e bíceps", ajuda: "Meio das costas", nomes: ["barra fixa supinada", "chin up"] },
    "negativa-na-barra": { alvo: "Costas (dorsal)", ajuda: "Meio das costas e bíceps", nomes: ["barra negativa", "negativa"] },
    "barra-escapular": { alvo: "Trapézio e meio das costas", ajuda: "Dorsal", nomes: ["escapular na barra"] },
    "remada-nas-argolas": { alvo: "Costas (dorsal e meio)", ajuda: "Bíceps e ombro de trás", nomes: ["remada argola", "remada argolas", "remada na argola", "remada invertida"] },
    "remada-argola-aberta": { alvo: "Meio das costas e ombro de trás", ajuda: "Dorsal e trapézio", nomes: ["remada argolas aberta", "remada aberta nas argolas", "remada aberta"] },
    "face-pull": { alvo: "Ombro de trás e meio das costas", ajuda: "Trapézio", nomes: ["face pull nas argolas"] },
    "dead-hang": { alvo: "Antebraço (pegada)", ajuda: "Dorsal e ombro", nomes: ["pendurar na barra", "suspensao na barra"] },
    "rosca-direta": { alvo: "Bíceps", ajuda: "Antebraço", nomes: ["rosca biceps", "rosca com barra"] },
    "flexao": { alvo: "Peito", ajuda: "Tríceps e ombro", nomes: ["flexao de braco", "flexoes", "push up"] },
    "flexao-aberta": { alvo: "Peito", ajuda: "Ombro", nomes: [] },
    "flexao-diamante": { alvo: "Tríceps", ajuda: "Peito", nomes: ["flexao fechada"] },
    "mergulho-nas-argolas": { alvo: "Peito e tríceps", ajuda: "Ombro", nomes: ["mergulho", "mergulho argola", "dips"] },
    "prancha": { alvo: "Abdômen", ajuda: "Ombro", nomes: ["prancha abdominal"] },
    "agachamento": { alvo: "Coxa da frente (quadríceps)", ajuda: "Glúteo e coxa de trás", nomes: ["agachamento livre"] },
    "passada": { alvo: "Coxa da frente e glúteo", ajuda: "Coxa de trás", nomes: ["passadas", "afundo", "avanco"] },
    "agachamento-bulgaro": { alvo: "Coxa da frente e glúteo", ajuda: "Coxa de trás", nomes: ["bulgaro"] }
  };
  const id = (n) => String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const porNome = new Map();
  Object.keys(LISTA).forEach((k) => { porNome.set(k, k); LISTA[k].nomes.forEach((n) => porNome.set(id(n), k)); });
  function achar(nome) {
    const k = porNome.get(id(nome)); if (!k) return null;
    return { id: k, img: "exercicios/" + k + ".webp", alvo: LISTA[k].alvo, ajuda: LISTA[k].ajuda };
  }
  const api = { achar, ids: Object.keys(LISTA) };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else raiz.Exercicios = api;
})(this);
