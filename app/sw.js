// Guarda os arquivos do app para abrir rápido; os dados sempre vêm do Supabase.
const CACHE = "fittracker-v13";
const SHELL = ["./", "index.html", "styles.css", "jogo.js", "exercicios.js", "app.js", "config.js", "manifest.webmanifest", "icons/fit-180.png", "icons/fit-192.png",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"]
  .concat(["barra-pronada", "barra-supinada", "negativa-na-barra", "barra-escapular", "remada-nas-argolas", "remada-argola-aberta", "face-pull", "dead-hang", "rosca-direta", "flexao", "flexao-aberta", "flexao-diamante", "mergulho-nas-argolas", "prancha", "agachamento", "passada", "agachamento-bulgaro",
    "capa-costas", "capa-peito", "capa-perna", "capa-braco", "capa-abdomen"].map((n) => "exercicios/" + n + ".webp"))
  .concat(["tempo", "folia", "hidra", "guardiao", "colosso", "gelo", "kraken", "cao", "sombra", "ceifador", "gravidade", "ceia"].map((n) => "chefes/" + n + ".webp"));

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.hostname.endsWith("supabase.co")) return;
  // Rede primeiro (pega atualizações), cache se estiver sem internet
  e.respondWith(
    fetch(e.request).then((r) => {
      if (r.ok && (url.origin === location.origin || url.hostname === "cdn.jsdelivr.net")) {
        const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return r;
    }).catch(() => caches.match(e.request))
  );
});
