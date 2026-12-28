// Guarda os arquivos do app para abrir rápido; os dados sempre vêm do Supabase.
const CACHE = "fittracker-v17";
const SHELL = ["./", "styles.css", "jogo.js", "exercicios.js", "app.js", "config.js", "manifest.webmanifest", "icons/fit-180.png", "icons/fit-192.png",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"]
  .concat(["barra-pronada", "barra-supinada", "negativa-na-barra", "barra-escapular", "remada-nas-argolas", "remada-argola-aberta", "face-pull", "dead-hang", "rosca-direta", "flexao", "flexao-aberta", "flexao-diamante", "mergulho-nas-argolas", "prancha", "agachamento", "passada", "agachamento-bulgaro",
    "capa-costas", "capa-peito", "capa-perna", "capa-braco", "capa-abdomen"].map((n) => "exercicios/" + n + ".webp"))
  .concat(["tempo", "folia", "hidra", "guardiao", "colosso", "gelo", "kraken", "cao", "sombra", "ceifador", "gravidade", "ceia"].map((n) => "chefes/" + n + ".webp"));

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "no-cache" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.hostname.endsWith("supabase.co")) return;
  // Já guardado: abre na hora, sem esperar a internet. Versão nova chega quando o CACHE muda.
  const guarda = url.origin === location.origin || ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"].includes(url.hostname);
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const pronto = await c.match(e.request); if (pronto) return pronto;
    const r = await fetch(e.request); if (r.ok && guarda) c.put(e.request, r.clone()); return r;
  }));
});
