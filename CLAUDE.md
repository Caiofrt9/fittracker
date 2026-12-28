# FitTracker: instruções para o Claude

App pessoal do Caio no iPhone pra registrar treinos (muay thai e musculação em casa) e acompanhar o peso. Interface toda em português do Brasil.

## Como o Caio quer que eu trabalhe
- **Antes de publicar qualquer mudança visual**, mandar prints da tela (Playwright em viewport de celular 390×844) e esperar ele aprovar. Só depois dar push.
- Respostas curtas e diretas: ele lê pelo celular e quer economizar tokens.

## Stack e publicação
- Site estático, sem build. O Netlify publica a pasta `app/` (ver `netlify.toml`) a cada push na `main`.
- `app/index.html`, `app/styles.css`, `app/app.js`, `app/config.js` (URL e chave anon do Supabase), `app/sw.js` (service worker) e `app/manifest.webmanifest`.
- **Ao mudar qualquer arquivo do app, aumentar a versão `CACHE` em `app/sw.js`** (ex.: `fittracker-v7` → `v8`). O app abre direto do que está guardado no aparelho: sem aumentar a versão, a mudança nunca chega ao iPhone.
- **Sem conta por enquanto (pedido do Caio em 28/12/2026):** `semConta: true` no `config.js` e `app/banco-local.js` no lugar do Supabase; os dados ficam no aparelho, com Salvar/Restaurar cópia em Ajustes. Só volta o login quando ele pedir (passos no topo do `banco-local.js`).
- Supabase (parado): projeto **"Fit Tracker"**, id `zcfqmanozkcnoogomvtc`. Tabelas usadas: `config` (meta de peso), `pesagens`, `treinos`, `series` e `rotinas`. A pasta `supabase/` guarda o SQL.
- `widget/`: widget à parte, só mexer se ele pedir.

## Jogo (pontos, níveis, sequência, missões, desafio, chefe, conquistas)
- As regras ficam em `app/jogo.js`, sem tela e sem banco: tudo é **calculado** a partir de `treinos`, `series` e `pesagens`. Não gravar pontos no banco.
- `jogoInicio` em `app/config.js` é o dia zero. Treinos anteriores só servem de base para recordes.
- Peso nunca vale pontos pelo número, só pelo registro (1 por semana).
- Chefes: `CHEFES` em `app/jogo.js` (um por mês, imagem `app/chefes/<id>.webp`, ponto fraco com dano em dobro, 3 falas). O dano em dobro nunca muda os pontos.
- Ao mudar regras: `node --test testes/`.

## Ilustrações dos exercícios
- `app/exercicios.js` liga o nome do exercício (e apelidos) à imagem `app/exercicios/<id>.webp` e aos músculos. Sem ilustração, o app não mostra nada.
- Verde forte = músculo alvo, verde apagado = ajuda. Fundo preto, igual ao app.
- Cartão de rotina: **uma imagem só** (`capa-<grupo>.webp`), à direita. O nome da rotina escolhe o grupo; sem pista no nome, vale a maioria dos exercícios (`Exercicios.capa`).
- Para criar uma nova (`ferramentas/ilustracoes/`): postura e músculos em `boneco.py` (gera cor, cinza e mapa), acabamento com `gerar.sh` no gerador de imagens local (sobre a versão cinza), cor com `pintar.py`. Conferir a postura no olho. Depois, incluir no `exercicios.js` e na lista do `sw.js`.

## Visual
Preto puro com verde-limão: fontes Sora e Figtree, cartões arredondados e só modo escuro. Verde (`--blue`, nome antigo) é musculação e a cor do app, laranja (`--gold`) é muay thai, vermelho é dia sem treino. Domingo é folga e nunca conta como falta.

## Testar sem o banco real
`uv run --no-project --with playwright python testes/telas.py PASTA_DOS_PRINTS [1|2|3|4]` (banco falso em `testes/banco-falso.js`) e `node --test testes/`.
