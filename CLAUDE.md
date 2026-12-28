# FitTracker: instruções para o Claude

App pessoal do Caio no iPhone pra registrar treinos (muay thai e musculação em casa) e acompanhar o peso. Interface toda em português do Brasil.

## Como o Caio quer que eu trabalhe
- **Antes de publicar qualquer mudança visual**, mandar prints da tela (Playwright em viewport de celular 390×844) e esperar ele aprovar. Só depois dar push.
- Respostas curtas e diretas: ele lê pelo celular e quer economizar tokens.

## Stack e publicação
- Site estático, sem build. O Netlify publica a pasta `app/` (ver `netlify.toml`) a cada push na `main`.
- `app/index.html`, `app/styles.css`, `app/app.js`, `app/config.js` (URL e chave anon do Supabase), `app/sw.js` (service worker) e `app/manifest.webmanifest`.
- **Ao mudar qualquer arquivo do app, aumentar a versão `CACHE` em `app/sw.js`** (ex.: `fittracker-v7` → `v8`). Senão o iPhone continua mostrando a versão antiga.
- Supabase: projeto **"Fit Tracker"**, id `zcfqmanozkcnoogomvtc`. Tabelas usadas: `config` (meta de peso), `pesagens`, `treinos`, `series` e `rotinas`. A pasta `supabase/` guarda o SQL.
- `widget/`: widget à parte, só mexer se ele pedir.

## Jogo (pontos, níveis, sequência, missões, desafio, chefe, conquistas)
- As regras ficam em `app/jogo.js`, sem tela e sem banco: tudo é **calculado** a partir de `treinos`, `series` e `pesagens`. Não gravar pontos no banco.
- `jogoInicio` em `app/config.js` é o dia zero. Treinos anteriores só servem de base para recordes.
- Peso nunca vale pontos pelo número, só pelo registro (1 por semana).
- Ao mudar regras: `node --test testes/`.

## Visual
Mesmo estilo do MoneyTracker (app irmão), mas em **preto e azul**: fontes Bricolage Grotesque e Figtree, cartões arredondados, cartão de destaque escuro e modo escuro automático. Azul é musculação e a cor do app, dourado é muay thai, vermelho é dia sem treino.

## Testar sem o banco real
Interceptar `supabase.min.js` e `config.js` com mocks e rodar o Playwright em `app/index.html` local (Chrome em `/usr/bin/google-chrome`, com `service_workers="block"`).
