# FitTracker: instruções para o Claude

App pessoal do Caio no iPhone pra registrar treinos (muay thai e musculação em casa) e acompanhar o peso. Interface toda em português do Brasil.

## Como o Caio quer que eu trabalhe
- **Antes de publicar qualquer mudança visual**, mandar prints da tela (Playwright em viewport de celular 390×844) e esperar ele aprovar. Só depois dar push.
- Respostas curtas e diretas: ele lê pelo celular e quer economizar tokens.

## Stack e publicação
- Site estático, sem build. O Netlify publica a pasta `app/` (ver `netlify.toml`) a cada push na `main`.
- `app/index.html`, `app/styles.css`, `app/app.js`, `app/config.js` (URL e chave anon do Supabase), `app/sw.js` (service worker) e `app/manifest.webmanifest`.
- **Ao mudar qualquer arquivo do app, aumentar a versão `CACHE` em `app/sw.js`** (ex.: `fittracker-v7` → `v8`). O app abre direto do que está guardado no aparelho: sem aumentar a versão, a mudança nunca chega ao iPhone.
- Supabase: projeto **"Fit Tracker"**, id `zcfqmanozkcnoogomvtc`. Tabelas usadas: `config` (meta de peso), `pesagens`, `treinos`, `series`, `rotinas`, `cardios` (corda e corrida, à parte dos treinos) e `objetivos` (objetivos de força confirmados). A pasta `supabase/` guarda o SQL.
- `widget/`: widget à parte, só mexer se ele pedir.

## Jogo (pontos, níveis, sequência, missões, desafio, chefe, conquistas)
- As regras ficam em `app/jogo.js`, sem tela e sem banco: tudo é **calculado** a partir de `treinos`, `series` e `pesagens`. Não gravar pontos no banco.
- `jogoInicio` em `app/config.js` é o dia zero. Treinos anteriores só servem de base para recordes.
- Cardio (`cardios`): vale pontos, mas não soma nem quebra a sequência. O muay thai já conta como cardio. Meta: correr 5 km de uma vez.
- Objetivos de força: `OBJETIVOS` em `app/jogo.js` (5 barras seguidas, depois 10; 10 flexões seguidas). O Caio confirma tocando: a série anotada repete o alvo da rotina, então não serve de prova. Objetivo novo precisa entrar também no `check` da tabela.
- Peso nunca vale pontos pelo número, só pelo registro (1 por semana).
- Chefes: `CHEFES` em `app/jogo.js` (um por mês, imagem `app/chefes/<id>.webp`, ponto fraco com dano em dobro, 3 falas). O dano em dobro nunca muda os pontos.
- Ao mudar regras: `node --test testes/`.

## Ilustrações dos exercícios
- `app/exercicios.js` liga o nome do exercício (e apelidos) à imagem `app/exercicios/<id>.webp` e aos músculos. Sem ilustração, o app não mostra nada.
- Verde forte = músculo alvo, verde apagado = ajuda. Fundo preto, igual ao app.
- Cartão de rotina: **uma imagem só** (`capa-<grupo>.webp`), à direita. O nome da rotina escolhe o grupo; sem pista no nome, vale a maioria dos exercícios (`Exercicios.capa`).
- Para criar uma nova (`ferramentas/ilustracoes/`): postura e músculos em `boneco.py` (gera cor, cinza e mapa), acabamento com `gerar.sh` no gerador de imagens local (sobre a versão cinza), cor com `pintar.py`. Conferir a postura no olho. Depois, incluir no `exercicios.js` e na lista do `sw.js`.

## Telas de rotina e treino
Estilo do Hevy (vídeo que ele mandou em 28/12/2026) com as cores do app. Criar rotina, escolher exercício (`#pk`: busca, equipamento, músculo, criar o seu) e treino ao vivo são telas cheias (`body.cheia` esconde cabeçalho e abas). Opções ficam em `menu()` (⋯ da rotina, ⋮ do exercício, toque no número da série). Nota escrita no exercício durante o treino vai para a nota do treino. `exercicios.js` guarda nome, equipamento e grupo de cada exercício ilustrado.

## Visual
Preto puro com verde-limão: fontes Sora e Figtree, cartões arredondados e só modo escuro. Verde (`--blue`, nome antigo) é musculação e a cor do app, laranja (`--gold`) é muay thai, vermelho é dia sem treino. Domingo é folga e nunca conta como falta.

## Testar sem o banco real
`uv run --no-project --with playwright python testes/telas.py PASTA_DOS_PRINTS [1|2|3|4|5|6]` (banco falso em `testes/banco-falso.js`) e `node --test testes/`.
