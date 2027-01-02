# CLAUDE.md — Toba Solutions

Guia para quem (humano ou IA) for mexer neste projeto. **O ponto mais sensível é o banco de dados**: ele vive no `localStorage` do navegador de cada usuário, não existe servidor nem migração centralizada. Um erro de formato apaga ou corrompe dados reais que não dá para recuperar daqui. Leia a seção "Banco de dados" inteira antes de alterar qualquer coisa que grave dados.

**Onde está cada coisa (desde v2.21 o guia é dividido; o CLAUDE.md passava do limite de tamanho e nada foi cortado):**

| Assunto | Arquivo |
|---|---|
| Fluxo do patch, visão geral, estrutura, princípios do banco, chaves do `localStorage`, tipos, Bank, leitores fora do dono, armadilhas, checklist, service worker, estilo, testar | este `CLAUDE.md` |
| 🫀 Health / 🏋️ Fit / 🩻 Raio-X / 📱 Screen (`TOBA_HEALTH_DB`, seção 3.5) | [docs/health.md](docs/health.md) |
| 🎮 Perfil do jogador, XP, conquistas (`TOBA_PLAYER_DB`, 3.9) | [docs/player.md](docs/player.md) |
| ✅ Routine (`TOBA_ROUTINE_DB`, 3.10) | [docs/routine.md](docs/routine.md) |
| 🍳 Kitchen (`TOBA_KITCHEN_DB`, 3.11) | [docs/kitchen.md](docs/kitchen.md) |
| 🍽️ Dieta / Ozemtoba (`TOBA_DIET_DB`, 3.15) | [docs/diet.md](docs/diet.md) |
| 🏁 Racing (`TOBA_RACING_DB`, 3.12) | [docs/racing.md](docs/racing.md) |
| 🗺️ Turism / Places (`TOBA_TURISM_DB`, 3.13) | [docs/turism.md](docs/turism.md) |
| 🧭 Toba Drive (`TOBA_DRIVE_DB`, 3.14) | [docs/drive.md](docs/drive.md) |
| 📱 APK + 🚘 Android Auto (4.1) | [docs/android.md](docs/android.md) |
| ☁️ Conta/nuvem + 🤝 amigos (4.2, 4.3) | [docs/cloud.md](docs/cloud.md) + regras em [firebase/firestore.rules](firebase/firestore.rules) |
| 🎨 Pra quem é o Toba, voz e princípios de produto (o Impeccable lê antes de mexer em tela) | [PRODUCT.md](PRODUCT.md) |
| Ideias guardadas pro futuro (não implementadas) | [docs/ideias-futuro.md](docs/ideias-futuro.md) |

**Regra (IA):** antes de mexer num app, **leia o `docs/<app>.md` dele inteiro**, além deste arquivo. As referências "ver 3.9", "ver 4.1" etc. continuam valendo: o número da seção está no título de cada doc. Regra nova de um app vai no doc dele, no mesmo patch; regra que vale pra todos vai aqui.

---

## 0. Fluxo de trabalho (OBRIGATÓRIO)

**Proibido fazer qualquer `git push`, `git commit`, `git add`/stage, criar branch, PR, tag ou publicar qualquer coisa automaticamente.** Também não rodar nada que altere o histórico ou o remoto (`reset`, `rebase`, `merge`, `pull`, `stash` etc.). Comandos de leitura (`git status`, `git diff`, `git log`) são permitidos.

O fluxo é sempre este:

1. O usuário pede o patch (descreve o que quer / o patch notes).
2. A IA **só edita os arquivos locais** nesta pasta e registra o patch no `PATCH-NOTES.md` (ver abaixo).
3. O usuário abre os arquivos no **VS Code** e testa.
4. **O usuário** faz o commit e o push, se e quando achar necessário.

Ao terminar um patch, informe a lista de arquivos alterados e o que testar — nunca ofereça nem execute commit/push. Mesmo que pareça conveniente, não pule essa regra; ela só muda se o próprio usuário editar este arquivo.

### 0.1 PATCH-NOTES.md (obrigatório em TODO patch)

- As notas de versão ficam em **`PATCH-NOTES.md`** na raiz (substitui o antigo `LEIA-ME.md`). Se o `PATCH-NOTES.md` ainda não existir e houver um `LEIA-ME.md`, no primeiro patch renomeie o `LEIA-ME.md` para `PATCH-NOTES.md` **mantendo todo o conteúdo** e troque as referências a ele.
- **Todo patch, sem exceção**, ganha uma entrada nova no `PATCH-NOTES.md`, acrescentada no **final** do arquivo (o conteúdo antigo nunca é apagado nem reescrito).
- **Todo patch, sem exceção (desde v1.86)**, sobe também `TOBA_PATCH_VERSION` no `assets/toba-common.js` pro mesmo número da entrada (ex.: `"v1.87"`). É o "APK 2.1 · Patch v1.86" amarelinho embaixo do Dados & Backup na ⚙️ de todo app: é por ali que o Rafa confere se o celular pegou o patch. Se juntar vários patches num commit só, vale o número da versão do commit. Mexeu no APK: `versionName` do `app/build.gradle` aparece sozinho ali (vem do `TobaApp/x` do User-Agent).
- Modelo da entrada (em pt-BR, linguagem de usuário, sem jargão técnico):

```markdown
---

## vX.YY — Título curto do patch

**Arquivos novos/alterados:** `caminho/arquivo1.js`, `caminho/arquivo2.css` (NOVO), ...

1. **Nome da mudança:** o que muda para quem usa o app.
2. ...

**Dados:** "Nenhuma mudança no banco." — ou descreva o campo novo, onde ele fica e que bancos/backups antigos continuam funcionando.

**Como testar:** passos rápidos para conferir no VS Code / navegador.

**Commit sugerido:** `vX.YY - descrição`
```

- A versão segue a sequência do último commit (`git log -1`): depois de `v1.16` vem `v1.17`, e assim por diante. Vários pedidos antes de um push entram na **mesma** entrada (atualize-a em vez de criar outra).

---

## 1. Visão geral

- PWA estático (HTML + CSS + JS puro, **sem build, sem npm, sem framework, sem módulos ES**). Publicado no **GitHub Pages**.
- Idioma da interface, comentários e commits: **português (pt-BR)**. Valores em **BRL**, datas exibidas como `dd/mm/aaaa`.
- Três apps dentro do portal, mais o Perfil do jogador (XP de tudo):
  - **Toba Bank** — Gastos, Investimentos, Raxador (divisão de contas).
  - **Toba Health** (🫀 desde v2.17, era 🥗) — Pesagem (balança + bioimpedância) e 🩻 Raio-X (relógio: sono, passos, calorias, corpo por dentro).
  - **Toba Fit** (🏋️, desde v2.17) — os Treinos que eram do Health (força, elástico, Saitama, treino em casa, caminhada, alongamento, ⌚ treinos do relógio, Hall). **Não tem banco próprio**: lê e grava o `TOBA_HEALTH_DB` pelo `health-core.js` de sempre, e os JS/CSS dos treinos continuam em `TobaHealth/js|css/` (só as páginas mudaram de pasta). O 📱 Toba Screen mudou pro **Toba Routine** (mesmo esquema: dados no `TOBA_HEALTH_DB`, JS em `TobaHealth/js/screen*.js`).
  - **Toba Routine** — Rotina (tarefas com XP e cobranças, desde v1.41), Task (tarefas não rotineiras com sugestão de dia, desde v1.42), Agenda (24 h, desde v1.46), Calendar (eventos com dia marcado, desde v1.49) e 🌱 Garden (plantas e rega com a previsão do tempo, desde v2.45).
  - **Toba Kitchen** — Livro de Receitas (receitas no código, busca pelo que tem em casa, modo cozinha) e Programação da Semana, desde v1.43, e Lista de compras com catálogo do mercado pra tocar (página própria desde v1.53).
  - **Toba Diet** (na tela **"Ozemtoba"**, nome provisório, desde v2.58) — plano de refeições por horário (gramas em casa, colherada no trabalho), comi fora da dieta com conta depois, catálogo de comidas e análise com a balança e o relógio (só leitura do `TOBA_HEALTH_DB`).
  - **Toba Racing** — Combustível (abastecimentos e histórico de km/l de tanque cheio a tanque cheio), desde v1.51. Dá só conquistas no Perfil (categoria 🏁 Pista, desde v1.56).
  - **Toba Turism** (na tela **"Toba Tourism"** desde v1.56; pasta, arquivos e banco continuam `TobaTurism`/`TOBA_TURISM_DB`) — Toba Places (listas de lugares pra visitar com link do Google Maps, tipo, anotação, "por que entrou", nota/custo-benefício/"iria de novo" de quem já foi e 🗺️ Mapa com os pinos desde v1.56), desde v1.55; Toba Travel aparece no hub como "SOON" (desabilitado). Não dá XP.
  - **Toba Drive** — desde v1.66 é o módulo **🧭 Toba Drive do Toba Racing** (sem card próprio no portal; desde v1.83 os arquivos moram em `TobaRacing/TobaDrive/`; na tela é sempre "Toba Drive", nunca "Toba Drive"). Toba Drive (GPS com voz em pt-BR, rota, recálculo e chegada no celular com a tela acesa; destino pela busca, ⭐ favoritos, recentes ou do Toba Places), desde v1.65; Android Auto: desde v1.75 no **APK 1.4** (GPS do site no APK desde v1.76, APK 1.5; v1.78 / APK 1.7: mapa 3D clean do site na tela do carro + rota junta carro ↔ celular) (`TobaAndroid/app/auto/`, nativo, ver 4.1); o card "Android Auto SOON" do hub saiu na v1.83 (o Auto já é automático). Não dá XP.
- Dependências externas, sempre **fixadas** (nunca versão flutuante), pelo jsdelivr: Chart.js `chart.js@4.4.7` e, desde v1.56, Leaflet `leaflet@1.9.4` (só o 🗺️ Mapa do Toba Places, carregado na hora que abre; os dois no `PRECACHE`). O mapa usa os quadradinhos do OpenStreetMap da CARTO (`basemaps.cartocdn.com/rastertiles/<estilo>/...png?key=`, não vão pro cache): desde v1.60 o padrão é o colorido `voyager` (o escuro `dark_all` ficava preto demais pra ler), com o 🌙/☀️ da barra do mapa pra trocar; a escolha fica só no celular em `localStorage["toba_turism_map_style"]` ("light"|"dark", conveniência, não é dado nem vai pra nuvem). **Desde v1.57 a CARTO exige chave**: a chave grátis de navegador do Rafa fica em `TURISM_CARTO_KEY` (places-map.js), pública no site como toda chave de mapa de front-end; trocar/limitar ao domínio é no painel da CARTO (Basemaps). Sem `{r}`/`@2x` na URL (não confirmado no endpoint novo) e a busca de endereço do Nominatim (`nominatim.openstreetmap.org`, sem chave, no máximo 1 busca por segundo).
- Commits seguem o padrão `vX.YY - descrição` (ex.: `v1.16 - Novo modulo de treino de força...`).

## 2. Estrutura

```
index.html                 Portal (card do jogador, cards, Configurador de cards, backup GERAL)
                             -> TobaBank/js/bank-metrics.js + TobaHealth/js/health-metrics.js + TobaRoutine/js/routine-metrics.js
                                + assets/toba-player.js + TobaRoutine/js/routine-alerts.js + TobaKitchen/js/kitchen-recipes.js
                                + TobaRacing/js/racing-metrics.js (desde v1.51) + TobaTurism/js/turism-metrics.js (desde v1.55)
                                + assets/portal.js + portal.css
Toba-Perfil.html           Perfil do jogador (XP, nível, streak, conquistas, recompensas, 🏆 Hall dos Heróis desde v1.47, 🗡️ Toba RPG desde v2.23)
                             -> TobaHealth/js/health-metrics.js + TobaRoutine/js/routine-metrics.js + TobaKitchen/js/kitchen-recipes.js
                                + assets/toba-rpg.js + assets/toba-player.js + TobaHealth/js/hall-shared.js + assets/perfil-hall.js + assets/perfil-corpo.js
                                + assets/rpg-art.js + assets/perfil-rpg.js + assets/perfil.js + perfil.css + perfil-rpg.css
manifest.webmanifest       PWA (atalhos: add_expense, Pesagem, Treinos, Rotina de hoje -> TobaRoutine-Rotina.html;
                           share_target desde v1.55: "Compartilhar" do Google Maps -> TobaTurism-Places.html?title=&text=&url=;
                           só vale pro Toba instalado pelo Chrome. No APK o mesmo caminho é o ACTION_SEND do MainActivity, desde v1.85 / APK 2.1)
sw.js                      Service worker (lista PRECACHE + VERSION)
assets/toba-common.js      Base de TODOS os apps: datas, dinheiro, decimais, escapeHtml, ações
                           (data-click...), folhas/modais, avisos, "Salvo ✓", estado vazio, ⚙️, backup
                           e a régua de arrastar tobaWheelPicker
assets/toba-common.css     Base visual de TODOS os apps: cores, botões, cards, quadradinhos, folhas, cabeçalho
assets/portal.js / .css    Só do portal
assets/portal-widgets.js   Só do portal (v2.17): ⭐ Meus widgets = home de widgets coloridos por app (WG_APPS hue, WG_OPENS destinos do "Ao tocar, abre", WG_KINDS widgets, WG_BODY desenho), ＋ escolhe o app → galeria P/M/G, ⚙️ por widget, ⠿ arrasta, folha #widgetModal. Lê os bancos; só grava o marcado da lista de compras (wgShopToggle, regra kitchenCheckShopItem, a mesma da Compras) e marca task pelo toggleRoutineFromCard. **v2.19:** hl_raiox (anel triplo passos/ativas/sono + calcWatchDayScore no meio), hl_nota, hl_coracao, hl_passos7, hl_noite, kt_sorvete (kitchenIceFreezerOf), x_cloba (WG_CLOBA_LINES) **v2.46:** rt_tasks mostra as atrasadas em vermelho (calcRoutineOverdueList, opção `late`) e marca com data-date pelo toggleRoutineFromCard
assets/portal-views.js     Só do portal (v2.13): visões Linha / Quadradinho / ⭐ Meus widgets / Completo da página inicial. Números de cada app em PORTAL_APP_STATS (data-id do card), só leitura. PORTAL_LAYOUTS e `slots` são do painel antigo da v2.14 (a tela saiu na v3.20): só servem pra montar os widgets de quem nunca abriu a visão nova
assets/dia-contas.js / portal-dia.js / .css  v3.20: 🧭 Teu dia na home. Contas puras (calcDia, diaNext, diaTrack; testes/dia.test.js) + a tela. Junta Rotina, Garden, Calendar, Task, Ozemtoba, Kitchen e Boss do Sono numa linha do tempo. Nos ⭐ widgets é o widget x_dia; nas outras visões é o #portalDay. **Exceção que grava:** tarefa/rega pelo toggleRoutineFromCard e refeição pela dietApplyNativeBites (a regra do launcher)
assets/portal-sync.js      Só do portal (v2.22): ⌚ relógio + 📱 tempo de tela puxados sozinhos ao abrir/voltar pra home (no máx. a cada 15 min) e puxar pra baixo = sincronizar (relógio + tela + ☁️). Quem puxa é o iframe escondido TobaHealth/TobaHealth-Sync.html; repassa os onTobaHealthData/onTobaScreenData do APK pra ele. O portal NUNCA grava no TOBA_HEALTH_DB
assets/launcher-feed.js    v2.82: 📱 manda pro APK a cópia dos números do dia (Toba Launcher, ver docs/android.md). Só leitura. Home, Ozemtoba, Rotina, Agenda, Calendar, Garden, Boss do Sono
assets/toba-player.js/.css Perfil do jogador (desde v1.40): cálculo de XP/nível/streak/conquistas e as comemorações
                           (+XP, medalha, level up). Usado no portal, no Toba-Perfil.html e no Treinos (ver 3.9)
assets/perfil.js / .css    Só da página Toba-Perfil.html
assets/amigos-contas.js + amigos.js / .css  Só do Toba-Amigos.html (v3.24: 🏁 corrida do mês, 📣 novidades, duelo no cabo de guerra). Contas puras no amigos-contas.js (testes/amigos-corrida.test.js), sempre antes
Toba-Cloba.html            🔮 Pergunte ao Cloba (v3.36): pergunta solta, resposta com gráfico. ?q=<pergunta> já abre respondida. Sem internet e sem IA de fora. Só lê os bancos; a única coisa que grava é o ✍️ anotar (v3.37)
assets/cloba-dados.js      O que o Cloba sabe: CLOBA_METRICS (assunto = palavras + `day()` que devolve o valor de um dia). Usa as regras puras dos *-metrics.js, nunca conta própria
assets/cloba-entende.js    Frase -> assunto(s), período, modo (total, comparar, recorde, quando, dia da semana, cruzar). Só texto; conserta erro de digitação
assets/cloba-responde.js   Contas e montagem da resposta: clobaAnswer(texto, cx, anterior) devolve objeto pronto; clobaPairs/clobaRelation cruzam dois assuntos quaisquer
assets/cloba-especiais.js  CLOBA_SPECIALS: perguntas que não são "número por dia" (tô emagrecendo, resumo, livre hoje, músculo parado, maior compra...)
assets/cloba-anota.js      v3.37: ✍️ "tomei um whey, anota aí" -> rascunho (clobaNote) -> clobaNoteSave no TOBA_DIET_DB. Regra pura + gravação (testes/cloba-anota.test.js)
assets/cloba-anota-tela.js O cartão de conferir, Anotar e Desfazer. Antes do cloba.js
assets/cloba.js / .css     A tela (conversa, gráficos com toque, prateleiras). Testes: testes/cloba.test.js com o banco inventado do testes/cloba-ficticio.js
assets/perfil-hall.js      Hall dos Heróis no Perfil (desde v1.47): vitrine do peso, grade 2×2 e páginas (só lê o TOBA_HEALTH_DB)
assets/perfil-corpo.js / .css v3.19: 🔥 Meu corpo (período, evolução, descanso, ficha do músculo) e 🗓️ ano de treino, depois do perfil-hall.js. Só leitura
assets/toba-rpg.js         v2.23: 🗡️ Toba RPG, regras puras SÓ LEITURA (atributos, classe, boss da semana, cemitério, conquistas rpg-*).
                           Lê Health/Routine/Bank/Drive. Vai ANTES do toba-player.js em TODA página do player (ver docs/player.md)
assets/rpg-art.js          v2.23: pixel art do RPG em código (herói por classe, bosses, lápide). Só no Toba-Perfil.html
assets/perfil-rpg.js / .css v2.23: telona do RPG no Perfil (Ficha / Boss / Diário, explosão do boss, ❔ Papo do Cloba)
assets/pwa-register.js     Registra o sw.js (caminho relativo ao próprio script)
_molde-app/                Molde de app novo (copiar e preencher; ver _molde-app/README.md). Fora do PRECACHE.
icons/
TobaBank/
  TobaBank-Index.html      Hub do Bank (carrega o bank-core só para a ⚙️/backup)
  TobaBank-Gastos.html       -> js/bank-core.js + js/bank-metrics.js + js/categorias.js (gaveta de categorias) + js/gastos.js
  TobaBank-Investimento.html -> Chart.js (async) + js/bank-core.js + js/investimento-contas.js (v3.36: contas puras, também no Toba-Cloba.html) + js/investimento.js (folhas, gráficos) + js/investimento-carteira.js (v3.03: curva do patrimônio, linhas, 🔄 Atualizar saldos; sempre depois)
  TobaBank-Raxador.html      -> js/bank-core.js + js/raxador-contas.js (v3.04: contas puras em centavos) + js/raxador.js
  css/bank-base.css + 1 css por módulo
TobaHealth/
  TobaHealth-Index.html    Hub do Health (carrega o health-core só para a ⚙️/backup)
  TobaHealth-Pesagem.html    -> js/health-core.js + js/pesagem.js + js/pesagem-colar.js (v2.99: 📥 texto do Cloba, sempre depois do pesagem.js)
  TobaHealth-Relogio.html    -> js/health-core.js + js/relogio.js + js/relogio-samsung.js + js/relogio-analise.js (🔬 análise de cada quadrado, v1.90) + js/relogio-dia.js (📆 visão do dia, v1.95) + js/relogio-recordes.js (🏆 Hall dos Recordes, v1.96) + js/relogio-balanca.js (⚖️ balança e basal da balança, v1.95) + js/relogio-menu.js (🎛️ menu de quadradinhos, v2.69, sempre o último) (🩻 Raio-X, era "⌚ Relógio" até v1.88; Health Connect pelo APK 2.2+, 📥 histórico do Samsung desde v1.89)
  TobaHealth-Boss.html       v2.58: 👿 Boss do Sono (campanha da hora de deitar) -> js/health-core.js + health-metrics.js (contas calcSleepBoss) + relogio.js + screen-core.js (puxam sozinhos) + ../assets/rpg-art.js + routine-metrics/garden-metrics/routine-alerts (reagendar os avisos) + js/boss-contas.js (v3.25: contas puras da tela, testes/boss-sono.test.js) + js/boss-sono.js + css/boss-sono.css
  TobaHealth-Despertador.html v2.68: ⏰ Despertador com desafio (só ajustes, em abas desde v2.90; quem toca é o APK, Wake*.java) -> js/health-core.js + health-metrics.js (só leitura: hora do Boss do Sono) + js/despertador.js + css/despertador.css. Não grava no banco: a configuração mora no APK
  TobaHealth-Sync.html       v2.22: página INVISÍVEL (iframe da home, assets/portal-sync.js) -> js/health-sync.js (ANTES do toba-common: pega o TobaNative da janela de cima) + toba-common + health-core + health-metrics + relogio + screen-core. Puxa relógio/tela com o motor do Raio-X e avisa a home por postMessage. #screenPage desliga a puxada própria do screen-core
  TobaHealth-Screen.html     v2.17: só REDIRECIONA (com ?query e #hash) pro ../TobaRoutine/TobaRoutine-Screen.html. Não apagar (links/atalhos velhos)
  TobaHealth-Treinos.html    v2.17: só REDIRECIONA (com ?query, ex. ?live=1 da notificação, e #hash) pro ../TobaFit/TobaFit-Treinos.html. Não apagar.
                             Até v2.16 era a página dos treinos; a lista de scripts abaixo vale pro TobaFit-Treinos.html (com ../TobaHealth/ na frente):
                             -> js/health-core.js + js/health-metrics.js + ../TobaRoutine/js/routine-metrics.js + ../TobaKitchen/js/kitchen-recipes.js + ../assets/toba-player.js + js/hall-shared.js + js/hall.js + js/forca.js + js/sessao.js + js/sessao-saitama.js + js/relogio.js (v2.04: motor do relógio, sem a tela do Raio-X) + js/treinos-relogio.js (v2.04: ⌚ Treinos do relógio + ⌚ Sincronizar) + js/treino-mes.js (v2.12: ⚡ Carga do mês + 🔁 Repetições; ANTES do treinos.js) + js/treinos.js + js/treino-raiox.js
  (screen-core.js segue também no hub do Health e no Raio-X: leitura calada do tempo de tela)
  js/hall-shared.js        Cálculo puro do Hall (totais, mapa de calor, boneco SVG, formato do corpo, escadas de marcos,
                           frases). Recebe o banco por parâmetro; usado no Treinos e no Perfil (desde v1.47)
  css/health-base.css + 1 css por módulo
TobaFit/                     🏋️ Toba Fit (desde v2.17; sem banco próprio, usa o TOBA_HEALTH_DB)
  TobaFit-Index.html       Hub do Fit (Treinos & Cargas, 🏆 Hall dos Heróis -> Perfil, resumo do mês)
                             -> ../TobaHealth/js/health-core.js + js/fit-core.js + ../TobaHealth/js/health-metrics.js + js/fit-hub.js
  TobaFit-Treinos.html     Os treinos (era TobaHealth/TobaHealth-Treinos.html): mesma ordem de scripts de antes, todos de ../TobaHealth/js/,
                           com js/fit-core.js logo depois do health-core.js; css/fit-base.css no lugar do health-base.css + ../TobaHealth/css/<módulo>.css
  ../TobaHealth/js/treinos-contas.js + treinos-tela.js  v3.21: tela dos Treinos (treinos salvos pelo boneco, mês por dia, histórico, anilhas do ao vivo, desfazer) + contas puras (testes/treinos.test.js); css/treinos-tela.css. Contas antes do hall-shared, tela antes do sessao.js
  js/fit-core.js           Só ajusta o texto da ⚙️ (o backup/apagar é o do Health inteiro). NÃO é dono de banco
  css/fit-base.css         Igual ao health-base.css com --accent coral
TobaRoutine/
  TobaRoutine-Screen.html  📱 Toba Screen (v2.17, era TobaHealth-Screen.html) -> ../TobaHealth/js/health-core.js + health-metrics.js + screen-core.js
                           + screen.js + js/screen-routine.js (texto da ⚙️); css: ../TobaHealth/css/health-base.css + css/screen-routine.css (cor do Routine)
                           + ../TobaHealth/css/relogio.css + screen.css. Grava no TOBA_HEALTH_DB (a ⚙️ é a do Health)
  TobaRoutine-Index.html   Hub do Routine (desde v1.42; antes era a rotina). Chegou com ?task=... (notificação/atalho
                           antigo) = redireciona pra Rotina. -> js/routine-metrics.js + js/routine-core.js + js/routine-plan.js
  TobaRoutine-Rotina.html  Rotina (Hoje / Tarefas / Histórico) + as sessões de task do dia
                             -> js/routine-metrics.js + js/routine-core.js + ../TobaHealth/js/health-metrics.js
                                + ../assets/toba-player.js + js/routine-alerts.js + js/routine-plan.js
                                + js/routine-task-sheet.js + js/routine.js
  TobaRoutine-Task.html    Task (tarefas não rotineiras; v3.15: quadro dos 14 dias com as peças) -> mesma ordem + js/routine-dates.js, com js/task-contas.js (contas puras) + js/task-encaixe.js (quadro e folha de encaixar) + js/task.js no fim; css/task.css
  TobaRoutine-Agenda.html  Agenda (desde v1.46): calendário 24 h em Dia/Semana. Abre do "Seu tempo livre" do
                           Hub (?view=day|week&date=AAAA-MM-DD) -> js/routine-metrics.js + js/routine-core.js
                           + ../TobaHealth/js/health-metrics.js + ../TobaKitchen/js/kitchen-recipes.js + ../assets/toba-player.js
                           + js/routine-alerts.js + js/routine-plan.js + js/routine-task-sheet.js + js/routine-dates.js + js/routine-events.js
                           + js/agenda-contas.js (v3.23: contas puras) + js/agenda.js; css/routine-base.css + css/agenda.css. Desde v1.49 grava: concluir/editar
                           rotina (visão Dia) e criar/editar evento
  TobaRoutine-Calendar.html  Calendar (desde v1.49): eventos com dia marcado (mês + próximos + já foi, ?date=)
                           -> js/routine-metrics.js + js/routine-core.js + js/routine-alerts.js + js/routine-plan.js
                           + js/routine-dates.js + js/routine-events.js + js/calendar.js (v3.12: folhinha, mês com faixas); css/routine-base.css + css/calendar.css
  TobaRoutine-Garden.html  🌱 Toba Garden (desde v2.45): plantas, rega pela caixinha d'água + previsão do Open-Meteo, 🤚 Conferi, nível da planta, + Planta em 2 passos, 🪦 cemitério, 🗑️ apagar (v2.46), 📚 Enciclopédia + 🩻 Raio-X 5000 (v2.47)
                           -> js/routine-metrics.js + js/garden-metrics.js + js/routine-core.js + js/routine-alerts.js + js/routine-plan.js
                           + js/garden-book.js + js/garden-book-ui.js + js/garden-shelf.js (v3.10: a tela: vasos, topo, semana, prateleiras, rega animada) + js/garden.js; css/routine-base.css + css/garden.css + css/garden-shelf.css. Dados no garden do TOBA_ROUTINE_DB (ver docs/routine.md)
  TobaRoutine-Launcher.html  📱 Toba Launcher (v2.82): ajustes da tela inicial do APK 4.3+ (v2.86: estilo Niagara, no 4.4) -> health-metrics + routine/garden-metrics + routine-core
                           + ../assets/launcher-feed.js + js/launcher.js; css/launcher.css. Não grava em banco nenhum
  js/garden-book.js        📚 Fichas das plantas (foto do Wikimedia Commons, cuidados, pets, problemas) + sintomas e laudo do 🩻 Raio-X. Só conteúdo
  js/garden-book-ui.js     Tela da 📚 Enciclopédia / 🩻 Raio-X (subpágina #gdBook do Garden) + 📶 fotos pro offline. Só lê o banco
  js/garden-metrics.js     Regras puras do Garden (catálogo, caixinha, nível, aviso de rega). Vai logo depois do routine-metrics.js em
                           TODA página que carrega o routine-alerts.js (portal incluso) e no hub
  js/routine-metrics.js    Regras puras (quando a tarefa cai, streak por tarefa, XP, dia livre, sugestão de dia da task).
                           Também no portal, Perfil e Treinos
  js/routine-alerts.js     Frases das cobranças + agenda de avisos (APK) / conferência com a página aberta. Também no portal
  js/routine-plan.js       ⚙️ "Meu dia fixo" (folha) + marcar sessão de task. Em todas as páginas do Routine
  js/routine-task-sheet.js Folha da tarefa da rotina (#taskSheet, posta pelo JS) + routineToggleOccurrence (marca/desmarca
                           e grava; a regra é a routineToggleDone do routine-metrics.js). Na Rotina e na Agenda (desde v1.49); cada página define onRoutineTaskSaved()
  js/routine-dates.js      v3.12: feriados do Brasil, lua e o leitor de "churras sábado 13h" (só conta). Antes do routine-events.js no Calendar e na Agenda. v3.15: em toda página que calcula tempo livre (portal, hub, Rotina, Task, Garden), pro feriado de folga
  js/routine-events.js     Folha de evento do Calendar (#eventSheet, posta pelo JS). No Calendar e na Agenda (desde v1.49)
  css/routine-base.css
TobaKitchen/                 (desde v1.43; ver 3.11)
  TobaKitchen-Index.html   Hub do Kitchen (placar de receitas feitas) -> js/kitchen-recipes.js + js/kitchen-core.js
  TobaKitchen-Receitas.html  Livro de Receitas + "O que tem aí?" + detalhe + Modo cozinha
                             -> js/kitchen-recipes.js + ../TobaHealth/js/health-metrics.js + ../TobaRoutine/js/routine-metrics.js
                                + ../assets/toba-player.js + js/kitchen-core.js + js/receitas-contas.js (v3.22: contas puras) + js/cozinha.js (v3.22: 👨‍🍳 Modo cozinha e timers, antes do receitas.js) + js/receitas.js + js/chas.js (v1.96: 🍵 Chás) + js/sorvetes.js (v2.18: 🍦 Sorvetes); css/receitas.css
  TobaKitchen-Semana.html    Programação da Semana (v3.11: quadro de ímãs) -> mesma ordem, com js/semana-contas.js (regras puras) + js/semana.js no fim; css/semana.css. ?ok=<id do plan> = acabou de cozinhar
  TobaKitchen-Compras.html   Lista de compras (desde v1.53; 🧺 Escolher itens por chip + 🛒 Lista desde v1.54); ?semana=AAAA-MM-DD abre aquela semana, ?aba=escolher abre no Escolher
                             -> js/kitchen-recipes.js + ../TobaDiet/js/diet-foods.js + diet-metrics.js + diet-shopping.js (v2.88: 🍽️ Puxar da dieta) + js/kitchen-core.js + js/compras-contas.js (v3.14: regras puras) + js/compras-escolher.js (v3.14: 🧺, texto colado, repetir, dieta) + js/compras-editar.js (v3.28: ✏️ segurar o item edita) + js/compras.js (🛒 Lista, sempre o último); css/compras.css (não carrega o player: não dá XP)
  js/kitchen-recipes.js    CATÁLOGO das receitas e ingredientes (no código, não no banco) + regras puras
                           (falta o quê, lista de compras, resumo). Também no portal
  css/kitchen-base.css
TobaRacing/                  (desde v1.51; ver 3.12)
  TobaRacing-Index.html    Hub do Racing (um card por módulo + resumo; Combustivel?add=1 abre a folha) -> js/racing-metrics.js + js/racing-core.js
  TobaRacing-Combustivel.html  Abastecimentos + km/l (painel do carro, etanol x gasolina, Raio-X, gráficos); css/racing-base.css + css/combustivel.css
                             -> js/racing-metrics.js + ../TobaHealth/js/health-metrics.js + ../TobaRoutine/js/routine-metrics.js
                                + ../TobaKitchen/js/kitchen-recipes.js + ../TobaTurism/js/turism-metrics.js + ../assets/toba-player.js (desde v1.56)
                                + js/racing-core.js + js/combustivel-painel.js (v3.07: conta-giros, tanque, 🌽 ou ⛽?) + js/combustivel-graficos.js (v3.07) + js/combustivel.js + js/combustivel-colar.js (v3.09: 📥 texto do Cloba, sempre o último)
  js/racing-metrics.js     Regras puras do km/l (trechos de tanque cheio a cheio, resumo). Também no portal
  js/racing-core.js        Dono do TOBA_RACING_DB + ⚙️ "🚗 Meu carro" (apelido e litros do tanque)
  css/racing-base.css
TobaDiet/                    (desde v2.58; ver 3.15; na tela "Ozemtoba")
  TobaDiet-Index.html      Hoje, Plano, Comidas e Análise; ?tab= abre a aba, ?fora=1 abre o "Comi fora"
                             -> ../TobaKitchen/js/kitchen-recipes.js + ../assets/toba-rpg.js (👹 Boss) + js/diet-foods.js + js/diet-metrics.js + js/diet-core.js + js/diet.js
  js/diet-foods.js         CATÁLOGO (TACO + medidas caseiras do IBGE). Ids nunca mudam. Também no portal
  js/diet-metrics.js       Regras puras (contas, dia, sequência, análise, texto colado). Também no portal
  js/diet-shopping.js      v2.88: o plano vira lista de compras (regra pura, só na Compras do Kitchen)
  js/diet-core.js          Dono do TOBA_DIET_DB
  css/diet.css
TobaTurism/                  (desde v1.55; ver 3.13)
  TobaTurism-Index.html    Hub do Turism (card do Toba Places + Toba Travel "SOON" desabilitado + resumo) -> js/turism-metrics.js + js/turism-core.js
  TobaTurism-Places.html   Toba Places: listas (?lista=<id> abre uma) e lugares; ?title=&text=&url= = veio do Compartilhar (abre "Lugar novo" já preenchido)
                             -> js/turism-metrics.js + ../TobaHealth/js/health-metrics.js + ../TobaRoutine/js/routine-metrics.js
                                + ../TobaKitchen/js/kitchen-recipes.js + ../TobaRacing/js/racing-metrics.js + ../assets/toba-player.js (desde v1.56)
                                + js/turism-core.js + js/places-contas.js (v3.16: contas puras) + js/places-dupla.js (v3.18: 👥 lista junto pela nuvem) + js/places-map.js + js/places-varios.js (v3.35: 🧺 vários de uma vez, textin da IA) + js/places-tela.js (v3.16: a tela: ingresso, carimbo, ficha, Fui, roteiro, sorteio) + js/places.js (formulários e abertura, sempre o último); css/places.css
  js/places-map.js         🗺️ Mapa (Leaflet carregado na hora, pinos, busca no Nominatim, pôr pino tocando, "perto de mim") (desde v1.56)
  js/turism-metrics.js     Regras puras (resumo, link do Maps / busca, roteiro) + catálogos TURISM_TAGS e TURISM_RATINGS. Também no portal
  js/turism-core.js        Dono do TOBA_TURISM_DB + turismOpenExternal (abre o Maps; no APK vai pelo próprio WebView)
  css/turism-base.css
TobaRacing/TobaDrive/        🧭 Toba Drive (desde v1.65; dentro do TobaRacing/ desde v1.83, antes era TobaDrive/ na raiz; ver 3.14)
  TobaDrive.html           Toba Drive (era TobaDrive.html): escolher destino -> prévia da rota -> navegando -> chegou (?lat=&lng=&name= abre já com destino)
                             -> js/drive-metrics.js + ../../TobaTurism/js/turism-metrics.js + js/drive-core.js + js/drive-route.js + js/drive-models.js (v1.70) + js/drive-map.js (v1.69, antes do drive.js) + js/drive.js + js/drive-game.js (v1.68, sempre depois do drive.js)
  TobaDrive-Auto.html      v1.78: mapa 3D da tela do carro (Android Auto). Só o WebMap.java abre (URL fixa no APK: TobaRacing/TobaDrive/TobaDrive-Auto.html desde o APK 2.0); css/auto-map.css + js/auto-map.js (window.tobaAuto)
  js/drive.js              v1.83: era js/drive.js. Telas do Toba Drive (pick / rota / navegando), 📌 Do Toba Places (card por lista + popup #placesSheet)
  js/drive-metrics.js      Regras puras (resumo, distância, projeção do GPS na rota, polyline, frases das manobras, links Maps/Waze). Também no portal e em toda página com toba-player
  js/drive-contas.js + js/drive-tela.js  v3.26: contas puras da tela (testes/drive-tela.test.js) e o desenho (destino provável, favoritos, caminho numa linha, chegada); tela sempre antes do drive.js
  js/drive-core.js         Dono do TOBA_DRIVE_DB + driveOpenExternal
  js/drive-route.js        Rota (TomTom, cai pro Valhalla e OSRM), radares do OSM (v1.73: speed_camera + enforcement=maxspeed com limite, 3 espelhos do Overpass, cache 7 dias), busca (v1.72: com número da casa vai primeiro no geocode do TomTom e do Mapbox v6, só aceita resultado com o número; senão Nominatim), voz e tela acesa
  js/drive-models.js       v1.70: carangos 3D montados em código e virando glTF em memória pro Mapbox (v1.77: TODOS os carangos do 🎨, DRIVE_MODELS + DRIVE_MODEL_SPECS)
  js/drive-map.js          v1.69: motor do mapa do Toba Drive (só Mapbox 3D desde v1.70: carango, rota e 🚦 trânsito dentro do mapa); nav.map é o objeto dele
  js/drive-game.js         v1.68: modo jogo do Toba Drive (mapa 3D, velocímetro, copiloto, fantasma, card pra tropa, posto, Fui do Places)
  css/drive-base.css + css/drive.css (era drive.css) + css/auto-map.css
TobaAndroid/               App Android (APK): WebView que abre o site publicado + ponte window.TobaNative
                           (gastos lidos das notificações, alarmes, salvar arquivo). Java puro, Android Studio.
                           v1.75 (APK 1.4): Android Auto em app/auto/br/com/toba/auto/ (Car App Library, ver 4.1)
                           v1.76 (APK 1.5): GPS liberado pro site no WebView (MainActivity)
                           v1.77 (APK 1.6): MainActivity e TobaBridge mudaram pra app/auto/br/com/toba/app/
                           v1.78 (APK 1.7): WebMap/CarMap (mapa 3D do site no carro) + DriveSync (rota junta)
                           (mesmo pacote; os de src/main/java/br/com/toba/app/ foram apagados). Toba Drive com
                           a tela apagada: navKeepAlive (NavService + GPS nativo + voz nativa)
                           v2.21 (APK 3.7): os 7 que sobravam em src/main/java (AlarmReceiver, Alarms, BootReceiver,
                           Notifier, PurchaseListener, PurchaseParser, TobaStore) também foram pra app/auto/br/com/toba/app/:
                           TODO o Java mora em app/auto/ e src/main/java/ fica vazio
                           Fora do PRECACHE. Passo a passo em TobaAndroid/README.md (ver seção 4.1)
PATCH-NOTES.md             Notas de cada patch (antigo LEIA-ME.md — ver seção 0.1)
CLAUDE.md                  Este guia (a parte de cada app mora em docs/, ver tabela no topo)
docs/                      v2.21: guia de cada app (health, player, routine, kitchen, racing, turism, drive,
                           android, cloud) + ideias-futuro.md. Fora do PRECACHE (é só pra quem mexe no código)
testes/                    v2.78: testes das regras que gravam banco (só Node, sem npm; ver seção 6). Fora do PRECACHE
firebase/firestore.rules   v2.21: cópia oficial das regras do Firestore publicadas no console (ver 4.2)
.gitignore                 v2.21: graphify-out/ (mapa do código do Graphify fica só no PC)
```

- Tudo é **global** (funções e variáveis no `window`). A ordem dos `<script>` importa: `../assets/toba-common.js` vem **primeiro** em toda página, depois o `*-core.js`, depois o módulo; em Treinos a ordem é `health-core.js` → `health-metrics.js` (catálogo de força, escalas do Hall e conta do kg levantado, desde v1.40) → `../TobaRoutine/js/routine-metrics.js` → `../assets/toba-player.js` → `hall-shared.js` (cálculo puro do Hall, desde v1.47) → `hall.js` (páginas de detalhe do Hall **do mês**, view `viewDetail`; só leitura do banco) → `forca.js` → `sessao.js` (treino ao vivo, view `viewSession`) → `sessao-saitama.js` (Saitama ao vivo, mesma view) → `treinos.js`; `hall.js`, `forca.js`, `sessao.js`, `sessao-saitama.js` (e qualquer arquivo novo carregado antes de `treinos.js`) só chama funções de `treinos.js` dentro de funções (nunca na carga do arquivo). Arquivo JS novo: acrescente o `<script>` na ordem certa **e** no `PRECACHE` do `sw.js`.
- Desde a v1.22 os cores não repetem mais helpers (tudo comum está no `toba-common.js`) e cada um tem nomes próprios (`exportBankBackup`/`exportHealthBackup`...). Ainda assim cada página registra **um** app em `tobaSetupApp` (a ⚙️ faz backup de um app só); não misture dois cores numa página sem necessidade.
- Os nomes dos arquivos HTML **não podem mudar** (links, favoritos, atalhos do manifest e o atalho `?action=add_expense` dependem deles).

---

## 3. Banco de dados (LEIA ANTES DE MEXER)

### 3.1 Princípios inegociáveis

1. **Os dados estão presos à origem do site** (domínio + caminho do GitHub Pages). Mudar o nome do repositório, o domínio ou mover para outro host = o usuário abre o app "vazio". Não faça isso sem um plano de exportar/importar backup.
2. **Nunca renomeie as chaves do `localStorage`** nem campos já existentes. Só **acrescente** campos novos.
3. **Todo campo novo precisa ser opcional na leitura**: bancos antigos e backups `.json` antigos não terão o campo. Garanta o valor padrão na função de normalização (ver 3.4) **e** leia de forma defensiva (`x || []`, `x ?? null`, `Number(x) || 0`).
4. **Nunca remova dados do usuário silenciosamente.** Se precisar transformar formato, transforme em memória no load e mantenha compatibilidade de import/export.
5. **Não grave antes de carregar.** O Bank tem trava (`isDbLoaded`); respeite-a.
6. **Backups antigos precisam continuar importáveis.** Qualquer mudança de formato tem que passar pelo mesmo normalizador usado no load.
7. O service worker **nunca** toca no `localStorage`; não mude isso.
8. **Gravar banco = `tobaStoreDb(CHAVE, CHAVE_AUTO_BACKUP, JSON.stringify(db))`** (toba-common, desde v2.20). A cópia `_AUTO_BACKUP` é "se der, deu" (nunca impede a gravação de verdade); se nem o banco couber, a cópia sai pra abrir espaço e avisa uma vez ("Memória quase cheia"). Devolve `"ok"`, `"nobackup"` ou `false` (não gravou: mostrar o "Não salvou"). Todos os cores (Bank, Health, Routine, Kitchen, Racing, Turism, Drive, Perfil e o `_molde-app`) usam; app novo também. **Quem grava de FORA do dono também** (v2.78: tarefa e compra pela home, "✅ Feito" da notificação, viagem do carro e o hub do Racing): nunca `setItem` direto num `TOBA_*_DB`.
   **v3.30, guarda-banco:** o dono do banco grava com `tobaDbWrite(CHAVE, COPIA, db)` (que chama o `tobaStoreDb`) e avisa o que leu com `tobaDbOpen(CHAVE, raw, db, regras)`. Se outra tela ou aba gravou no meio, o write **junta** os dois em vez de passar por cima (`tobaDbMerge`, regra pura; `testes/guarda-banco.test.js`). Lista nova no banco: item com `id` já funciona; saco de valores sem id entra em `sets`; pedaço que não pode misturar entra em `whole`. Restaurar backup = `{ replace: true }`. Quem grava de FORA do dono lê e grava na mesma hora e segue no `tobaStoreDb`. Health e Bank também abrem de novo se voltaram pelo "voltar" com banco velho (`tobaDbStale`).
9. **Nunca cortar lista de dado do usuário com `slice(-N)`** (o Drive cortava as viagens em 500 até a v2.20 e os km/troféus desciam). Limite só em cache/conveniência.

### 3.2 Chaves do `localStorage`

| Chave | Dono | Conteúdo |
|---|---|---|
| `TOBA_BANK_DB` | `bank-core.js` | Banco principal do Toba Bank (JSON) |
| `TOBA_BANK_DB_AUTO_BACKUP` | `bank-core.js` | Cópia do valor **anterior** do banco, atualizada a cada `saveDatabase()` e no load |
| `TOBA_BANK_DB_PRE_REFACTOR_BACKUP` | `bank-core.js` | Cópia única feita na 1ª abertura da versão reorganizada. **Nunca sobrescrever** |
| `TOBA_BANK_DB_PRE_CATEGORIES_BACKUP` | `bank-core.js` | Cópia única do banco antes da 1ª troca para as categorias novas (v1.35). **Nunca sobrescrever** |
| `TOBA_HEALTH_DB` | `health-core.js` | Banco principal do Toba Health (JSON) |
| `TOBA_HEALTH_DB_PRE_REFACTOR_BACKUP` | `health-core.js` | Cópia única, mesma regra acima |
| `TOBA_HEALTH_DB_AUTO_BACKUP` | `health-core.js` | Cópia do valor **anterior** do banco, atualizada a cada `saveHealthDb()` e no load (desde v1.21) |
| `TOBA_HEALTH_DB_CORRUPT_<timestamp>` | `health-core.js` | Texto original quando o JSON do Health não pôde ser lido (uma cópia por conteúdo) |
| `TOBA_HEALTH_ACTIVE_SESSION` | `TobaHealth/js/sessao.js` | Treino ao vivo em andamento (desde v1.27): `{ v: 1, id, startedAt (ms), date, routineId, title, current, exercises: [{ exerciseId, skipped, sets: [{ reps, kg, done }] }], rest: { duration, startedAt, endsAt, alerted }, restDefault, updatedAt, kind?, saitama? }`. `kind` (desde v1.36): ausente/`"strength"` ou `"saitama"`; no Saitama `exercises` fica `[]` e `saitama = { pushups, situps, squats, step, autoRest, log: [{ field, n, at }] }`. Temporário: apagado ao finalizar (vira um treino `strength` normal em `workouts`, só com as séries `done`, ou um treino `saitama` normal com os totais) ou descartar. Ilegível = só oferece "Descartar". Não é lido por backup do módulo nem por `normalizeHealthDb`. **v1.84:** `kind: "stretch"` (🧘 alongamento, `stretch = { plan, step, endsAt, left, pausedAt, pausedMs, held: { exerciseId: s }, finished, finishedAt }`) e `kind: "walk"` (🚶 GPS, `walk = { activity, segs: [[[lat, lng, t]]], meters, kmAt, pausedAt, pausedMs, acc }`), os dois com `exercises: []` |
| `toba_health_live_prefs` | `TobaHealth/js/sessao.js` | Preferências de tela do treino ao vivo (desde v1.36): `{ keepAwake, saitamaStep, saitamaAutoRest, saitamaRest, autoNext }`. Ausente = tela acesa ligada, passo 10, descanso automático ligado, 60 s, nova série automática desligada. `stretchVoice` (v1.84, ausente = ligada): voz avisando a troca no alongamento. `autoNext` (desde v1.50): descanso que zera fecha sozinho (força e Saitama). `bars` (v3.21, opcional): `{ exerciseId: 20\|15\|10\|8\|0 }` = barra usada no desenho das anilhas (0 = anota só as anilhas) |
| `toba_health_compare_prefs` | `TobaHealth/js/pesagem.js` | Período escolhido no gráfico de evolução da Pesagem (desde v1.64): `{ period: "2w"\|"1m"\|"3m"\|"6m"\|"1y"\|"all" }` (desde v1.68; o `"5"`/`"10"` antigo vira o padrão). Ausente/ilegível = `"3m"`. Só deste aparelho (fora de `TOBA_CLOUD_KEYS`). A tendência e o veredito do Cloba (`calcTrend`, `buildTrendVerdict`) são só cálculo: nada gravado no `TOBA_HEALTH_DB` |
| `toba_health_watch_state` | `TobaHealth/js/relogio.js` | ⌚ Relógio (desde v1.87): `{ pulledAt: ms }` = última vez que puxou do Health Connect neste aparelho (o 🔄 automático espera 10 min). `diag` (v1.88) = resumo da última leitura pro 🩺 Diagnóstico: `{ at, from, to, granted, errors, counts: { steps, kcal, activeKcal, distance, heart, restHr, sleep, exercise }, origins }`. Só deste aparelho (fora de `TOBA_CLOUD_KEYS`). Conveniência, não é dado |
| `toba_screen_state` | `TobaHealth/js/screen-core.js` | 📱 Toba Screen (desde v2.08): `{ pulledAt: ms, diag: { at, from, to, events, oldest, days } }` = última leitura do Acesso ao uso neste aparelho (a leitura calada espera 5 min). Só deste aparelho (fora de `TOBA_CLOUD_KEYS`). Conveniência, não é dado |
| `toba_boss_seen` | `TobaHealth/js/boss-sono.js` | 👿 Boss do Sono (desde v3.25): `"AAAA-MM-DD"` = última noite cujo golpe já animou neste aparelho. Só deste aparelho (fora de `TOBA_CLOUD_KEYS`). Conveniência, não é dado: apagar só repete a animação |
| `toba_portal_sync` | `assets/portal-sync.js` | 🔄 Home (desde v2.22): `{ at: ms }` = última tentativa automática da home de puxar relógio/tela (espera 15 min, junto com o `pulledAt` do relógio/tela). Só deste aparelho (fora de `TOBA_CLOUD_KEYS`). Conveniência, não é dado |
| `toba_cloba_ask` | `assets/cloba.js` | 🔮 Pergunte ao Cloba (desde v3.36): `{ recent: [texto], missed: [texto] }` = últimas 12 perguntas e as 30 últimas que ele não entendeu (dá pra copiar e mandar no chat). Só deste aparelho (fora de `TOBA_CLOUD_KEYS`). Conveniência, não é dado. **v3.45:** a conversa de agora fica no **`sessionStorage`** `toba_cloba_talk` = `{ v: 1, at, turns: [{ raw, draft? }] }` (até 12, vale 3 h): voltar pra tela refaz as contas, e rascunho volta como rascunho, nunca grava sozinho |
| `toba_screen_icons` | `TobaHealth/js/screen-core.js` | Ícones dos apps do 📱 Toba Screen (desde v2.08): `{ pacote: "data:image/png;base64,..." }`, PNG 48 px do APK, até 150. Fica FORA do `TOBA_HEALTH_DB` de propósito (imagem não vai no banco). Só deste aparelho; apagar só some com os ícones |
| `toba_health_ex_detail` | `TobaHealth/js/treino-raiox.js` | 🔬 Raio-X do treino (desde v2.10): séries do treino lidas do Health Connect `{ "início-fim-tipo": { start, end, hr: [[s,bpm]], spd: [[s,km/h]], cad: [[s,ppm]], after: [[s depois do fim,bpm]], dist: [[s,m]], laps, route: [[s,lat,lng,alt]], vo2: [[ms,val]], used } }`, até 15 treinos (LRU, afinado em ~360 pontos). Só cache deste aparelho: apagar = relê do Health Connect ao abrir o treino. O resumo fica em `workouts[].watch.det` |
| `TOBA_PLAYER_DB` | `assets/toba-player.js` | Perfil do jogador (desde v1.40), ver 3.9: `{ v: 1, createdAt, settings: { weeklyGoal }, seen: { xp, level, achievements: [ids] }, equipped: { title, avatar, frame, color, bg } }` (`bg` desde v1.62, opcional; `rpg: { seenBoss: "AAAA-MM-DD", golden?: ["AAAA-MM-DD"], rgb?: ["AAAA-MM-DD"] }` desde v2.23, opcional = segunda do último boss do 🗡️ Toba RPG que já explodiu na tela; `golden` (v2.25) = segundas em que gastou a 🎟️ ficha lendária; `rgb` (v2.25) = segundas em que gastou a 🌈 ficha RGB). **Não guarda XP de verdade**: o XP é calculado dos treinos; `seen` só serve para saber o que já foi comemorado |
| `TOBA_PLAYER_DB_AUTO_BACKUP` | `assets/toba-player.js` | Cópia do valor **anterior** do perfil, atualizada a cada `savePlayerDb()` e no load |
| `TOBA_PLAYER_DB_CORRUPT_<timestamp>` | `assets/toba-player.js` | Texto original quando o perfil não pôde ser lido (uma cópia por conteúdo); com ele ilegível nada é gravado até restaurar ou "Recomeçar perfil" |
| `toba_player_prefs` | `assets/toba-player.js` | `{ sound, vibrate, rpgMusic? }` das comemorações (desde v1.40). Ausente = os dois ligados. `rpgMusic` (v2.28, opcional) = `false` desliga a 🎵 trilha do Toba RPG |
| `toba_perfil_album` | `assets/perfil.js` | 🏅 Álbum de conquistas do Perfil (desde v2.26): `{ open: [ids de categoria abertas], filter: "all"\|"near"\|"got"\|"locked" }`. Ausente/ilegível = tudo fechado, filtro Todas. Só deste aparelho (fora de `TOBA_CLOUD_KEYS`). Conveniência de tela, não é dado |
| `TOBA_ROUTINE_DB` | `TobaRoutine/js/routine-core.js` | Banco do Toba Routine (desde v1.41), ver 3.10 |
| `TOBA_ROUTINE_DB_AUTO_BACKUP` | `TobaRoutine/js/routine-core.js` | Cópia do valor **anterior** da rotina, atualizada a cada `saveRoutineDb()` e no load |
| `TOBA_GARDEN_PHOTOS` | `TobaRoutine/js/garden.js` | 📸 Fotos das plantas do Toba Garden (desde v2.55): `{ version: 1, photos: { <plantId>: { src: "data:image/jpeg;base64,...", at: ms } } }`, foto quadrada de 320 px (~20-30 KB). Chave própria (fora do `TOBA_ROUTINE_DB`) pra cada 💧 não regravar as fotos; ESTÁ em `TOBA_CLOUD_KEYS` (📸) e no backup geral. Some com 🗑️ Apagar a planta, 🧹 Zerar o jardim e o Apagar tudo do Routine |
| `toba_garden_weather` | `TobaRoutine/js/garden.js` | 🌱 Toba Garden (desde v2.45): cache da previsão do Open-Meteo `{ at, lat, lng, days: { "AAAA-MM-DD": [et0, chuvaMm, máx, código, chance] } }`, 45 dias, rebuscado a cada 3 h. Só deste aparelho (fora de `TOBA_CLOUD_KEYS`). Conveniência, não é dado: apagar só busca de novo |
| `TOBA_KITCHEN_DB` | `TobaKitchen/js/kitchen-core.js` | Banco do Toba Kitchen (desde v1.43), ver 3.11 |
| `TOBA_KITCHEN_DB_AUTO_BACKUP` | `TobaKitchen/js/kitchen-core.js` | Cópia do valor **anterior** do Kitchen, atualizada a cada `saveKitchenDb()` |
| `TOBA_DIET_DB` | `TobaDiet/js/diet-core.js` | Banco da dieta (desde v2.58), ver 3.15 |
| `TOBA_DIET_DB_AUTO_BACKUP` | `TobaDiet/js/diet-core.js` | Cópia do valor **anterior** da dieta, atualizada a cada `saveDietDb()` |
| `toba_kitchen_live` | `TobaKitchen/js/cozinha.js` | Modo cozinha em andamento (desde v1.43): `{ v: 1, recipeId, servings, planId, step, done: [índices], startedAt, timers: [{ step, endsAt (ms) \| null, left (ms), total (ms), alerted }], alarm? }`. `timers` (v3.22): um por passo, vários juntos; o `timer` único de antes ainda é lido (`normalizeCookTimers`). `alarm` = o alarme do APK foi ligado por aqui. Temporário: apagado ao terminar (vira entrada em `cooked`) ou largar. Ilegível = ignorado |
| `toba_kitchen_prefs` | `TobaKitchen/js/cozinha.js` | `{ keepAwake, shopAwake? }`: tela acesa no modo cozinha (desde v1.43, ausente = ligada) e na Lista de compras (v3.14, ausente = desligada). Quem grava uma mantém a outra |
| `TOBA_RACING_DB` | `TobaRacing/js/racing-core.js` | Banco do Toba Racing (desde v1.51), ver 3.12 |
| `TOBA_RACING_DB_AUTO_BACKUP` | `TobaRacing/js/racing-core.js` | Cópia do valor **anterior** do Racing, atualizada a cada `saveRacingDb()` |
| `TOBA_TURISM_DB` | `TobaTurism/js/turism-core.js` | Banco do Toba Turism (desde v1.55), ver 3.13 |
| `TOBA_TURISM_DB_AUTO_BACKUP` | `TobaTurism/js/turism-core.js` | Cópia do valor **anterior** do Turism, atualizada a cada `saveTurismDb()` |
| `toba_turism_last_pick` | `TobaTurism/js/places-tela.js` | 🎲 Bora hoje? (desde v3.39): id do último lugar que apareceu, pra próxima abertura não repetir. Só deste aparelho (fora de `TOBA_CLOUD_KEYS`). Conveniência, não é dado |
| `TOBA_DRIVE_DB` | `TobaRacing/TobaDrive/js/drive-core.js` | Banco do Toba Drive (desde v1.65), ver 3.14 |
| `TOBA_DRIVE_DB_AUTO_BACKUP` | `TobaRacing/TobaDrive/js/drive-core.js` | Cópia do valor **anterior** do Drive, atualizada a cada `saveDriveDb()` |
| `toba_drive_prefs` | `TobaRacing/TobaDrive/js/drive-route.js` | Preferências do Toba Drive (desde v1.65): `{ voice, keepAwake, avoidTolls, traffic, vehicle /* v1.67, id de DRIVE_VEHICLES */, routeColor /* v1.67, id de DRIVE_ROUTE_COLORS */, copilot, gameView /* v1.68 */, mapLight: "auto"|"dawn"|"day"|"dusk"|"night" /* v1.69 */, speedo /* v1.70, id de DRIVE_SPEEDOS */ }`. Ausente = voz, tela acesa, 🚦 trânsito, 🤡 copiloto e 🎮 mapa de jogo ligados, luz 🌗 automática, velocímetro Toba, pedágio liberado. `mapStyle`, `autoNight` e `map3d` (mapa clássico, até v1.69) saíram na v1.70: o `storeDrivePrefs` já regrava sem eles. Só deste aparelho (fora de `TOBA_CLOUD_KEYS`) |
| `toba_mapbox_state` | (ninguém, desde v1.70) | v1.69: `{ offUntil: ms, offWhy }` do plano B do mapa clássico. Desde v1.70 não é mais lido nem gravado; **v2.21: o toba-common apaga ela ao abrir** (`TOBA_DEAD_KEYS`). Nunca reusar o nome. Chave morta nova = entra nessa lista |
| `toba_drive_active` | `TobaRacing/TobaDrive/js/drive.js` | v1.77: viagem do Toba Drive **em andamento** (`{ v: 1, savedAt, dest: { name, lat, lng, ... }, trip: { startedAt, m, etaS, path, startLat, startLng, maxKmh, radars, limitS, overS, ... } }`), regravada a cada ~5 s, ao esconder a página e no `pagehide`. Abriu o Toba Drive com ela (até 3 h): a rota volta sozinha (`resumeActiveTrip`, rota nova daqui). Mais velha, outro destino no `?lat=` ou ‹ na prévia: vira viagem "encerrada" no `TOBA_DRIVE_DB.trips` (se rodou 300 m+) e a chave some. `finishTrip` apaga, mas só depois de gravar: não coube no banco = fica com `done` (a viagem pronta) e entra ao reabrir (v3.26). Só deste aparelho (fora de `TOBA_CLOUD_KEYS`) |
| `toba_drive_radar_cache` | `TobaRacing/TobaDrive/js/drive-route.js` | v1.73: radares do OSM por caixa arredondada (0,01°): `{ "s,w,n,e": { t, r: [[lat,lng,limite, id do nó, vias?]] } }` (v2.81: `vias` = `[[rumo, mão única 1/0]]`, só dos radares que já caíram numa rota; linha antiga sem isso vale), 7 dias, no máximo 15 caixas. Conveniência, não é dado |
| `toba_tomtom_nospeed` | `TobaRacing/TobaDrive/js/drive-route.js` | v1.68: `"1"` = o TomTom recusou `sectionType=speedLimit` (HTTP 400) neste aparelho; a rota passa a vir sem limite de velocidade. Conveniência, não é dado |
| `toba_tomtom_state` | `assets/toba-maps.js` | TomTom (desde v1.66): `{ offUntil: ms, offWhy, day: "AAAA-MM-DD", routes: n }` = desligado até (recusou/cota) e rotas pedidas hoje. Conveniência deste aparelho, não é dado |
| `toba_modules_config` | `assets/portal.js` | `[{ id, visible }]` — ordem/visibilidade dos cards do portal |
| `toba_bank_card_config` | `assets/portal.js` | `{ type: "personalizado"\|"simples", orcamento, cofre, gastos, sobra, addGasto, privacy }` (mesclado com defaults) |
| `toba_health_card_config` | `assets/portal.js` | Desde v1.37: `{ type: "personalizado"\|"simples", metrics: { peso, pesoMes, treinos, km, semana, kcal, minutos, saitama, gordura }, links, privacy }`. `metrics` é mesclado com os defaults de `HEALTH_CARD_METRICS` (número novo = item novo na lista, nunca renomear a `key`) |
| `toba_routine_card_config` | `assets/portal.js` | Desde v1.43: `{ type: "personalizado"\|"simples", metrics: { hoje, livreSemana, mes, tasks, livreHoje, semana, amanha, atrasadas, streak, xp }, links, todayList? }`, mesma regra do Health (`ROUTINE_CARD_METRICS`). "Simples" = a linha de chips de antes. `todayList` (desde v1.48, ausente = `false`): lista das tarefas de hoje no card, vale nos dois tipos |
| `toba_portal_view` | `assets/portal-views.js` | Desde v2.13: `{ view: "quad"\|"linha"\|"painel"\|"cards", pins: ["<data-id>:<key>"] }` (ausente = `quad` + 4 pins padrão; máx. 8 pins). Visão da página inicial escolhida na ⚙️ › Painel e os números do ⭐ Meu painel. `<key>` = `items[].key` de `PORTAL_APP_STATS`: nunca renomear **v2.14:** + `layout` (`classico`\|`destaque`\|`mostrador`\|`mini`\|`faixas`, PORTAL_LAYOUTS) e `slots` (9 posições: `"<data-id>:<key>"` número, `"app:<data-id>"` atalho, `"x:hora"`/`"x:aprovar"` extra, `""` vazio = ＋). Sem `slots` = os `pins` viram os primeiros quadradinhos; `pins` segue gravado só com os números. Nunca renomear id de molde nem key de extra. **v2.17:** + `widgets: [{ id, kind /* key de WG_KINDS, nunca renomear */, size: "P"\|"M"\|"G", open /* key de WG_OPENS, "app" ou "nada" */, look: "cor"\|"escuro", opts }]` (portal-widgets.js). Sem `widgets` = os `slots` viram widgets parecidos (wgFromSlots, id fixo m0, m1… até gravar); sem slots = WG_DEFAULT. Os `slots` seguem gravados **v2.22:** + `appsBar: 1` (já ganhou o widget 📱 Barra de apps `x_apps`; sem ele = a barra entra no fim da lista uma vez, id fixo `apps0` até gravar; tirou = não volta). `x_apps.opts` = `{ order: [data-id], off: [data-id], names }` (sem `order` = ordem/esconder do 🔀 Ordem dos apps). **v3.20:** + `dayBar: 1` (já ganhou o widget 🧭 `x_dia`, que entra uma vez no topo; tirou = não volta) e `dayOff: true` (🧭 Teu dia desligado nas outras visões), os dois opcionais. A barra não fica na grade: cada uma quebra a `.wg-grid` (wgSplitGrids) |
| `toba_cloud_state` | `assets/toba-cloud.js` | Desde v1.59: estado da ☁️ Conta **deste aparelho**: `{ v: 1, deviceId, uid, email, syncedUid, lastSync, keys: { CHAVE: { hash, at } }, localAt: { CHAVE: ms }, deleted: { CHAVE: ms }, off: { CHAVE: true }, daily: { CHAVE: "AAAA-MM-DD" }, presync: { uid: ms } }`. Só o `toba-cloud.js` grava (o `setItem` de fora nessa chave é ignorado de propósito: um backup geral antigo traria o estado de outro aparelho). Não é dado do usuário; apagar só faz o próximo login perguntar de novo |
| `toba_social_state` | `assets/toba-social.js` | Desde v1.61: cache do 🤝 Toba dos amigos **deste aparelho**: `{ v: 1, uid, on, username, name, show: { treinos, rotina, cozinha, racing, places, peso }, hash, at, checked, facts?, friends? }`. `friends` = `{ uid, at, list }` (v3.24): última lista de amigos vista, pra tela abrir na hora; só vale pra mesma conta. A verdade fica na nuvem (`profiles/{uid}`); estado de outro `uid` é ignorado e relido. `facts` = `{ onAt, ghostAt, friends: { uid: data }, duels: { uid: data }, beat: { uid: data } }` (datas `AAAA-MM-DD`), só cresce, e vira as conquistas 🤝 Amizade (`calcSocialPlayer`, toba-player.js). `ghost: { at }` (desde v1.62) = 👻 Cloba fantasma na lista deste aparelho (vale sem conta). Não vai pra nuvem (não está em `TOBA_CLOUD_KEYS`) |

Ao criar uma chave nova: use prefixo `TOBA_` (bancos) ou `toba_` (preferências de UI) e documente aqui. O backup geral do portal já pega **todas** as chaves automaticamente.

### 3.3 Convenções de tipos (onde mais dá erro)

- **Datas**: string ISO local `"AAAA-MM-DD"`. Mês: `"AAAA-MM"` (chave de `db.months`). Gerar com `toIsoDate()` (toba-common; aceita um `Date`). **Não use `new Date().toISOString().slice(0,10)` para dado gravado** — é UTC e erra o dia à noite no Brasil. Comparações de data são feitas como string (`startsWith(monthKey)`, `<`), então o formato tem que ser exatamente esse. **Somar/tirar dias = `tobaAddDays(iso, n)`** (toba-common, v2.21; meio-dia local, não pula dia no horário de verão). Os `playerAddDays`/`kitchenAddDays`/`routineAddDays`/`watchAddDays`/`screenAddDays`/`tmesAddDays`/`watchMetricAddDays` são só apelidos dela: código novo usa `tobaAddDays` direto, nada de conta própria.
- **Dinheiro**: `number` em **reais** (float, ex.: `12.5`), não centavos. Ler inputs com `getMoney(id)`; exibir com `formatCurrency()` / `formatMoneyInput()`.
- **Decimais do Health**: `number` ou `null`. Ler com `parseTobaDecimal()`; exibir com `formatDec1/formatDec2` (mostram `--` para null).
- **IDs** (tipos diferentes por coleção — não "padronize" sem migração):
  - Bank (tudo): **string** `Date.now().toString()`. Compare sempre com `String(a) === String(b)`.
  - Health `weighIns[].id`: **number** `Date.now()` (compare com `String(a) === String(b)`; na edição o id original é mantido).
  - Health `workouts[].id`: **string** `` `${Date.now()}-${rand6}` `` (bancos antigos podem ter outros formatos; compare com `String()`).
  - Health `strengthRoutines[].id`: **string** `` `r-${Date.now()}-${rand4}` ``.
  - Cuidado: dois `Date.now()` no mesmo tick geram o mesmo id (veja `newFund`, que usa `Date.now() + 1`). Ao criar vários itens de uma vez, acrescente sufixo aleatório.
- **Categorias** do Gastos (desde v1.35) são gravadas como **id** curto (`"mercado"`, `"uber"`...) da tabela `BANK_CATEGORY_GROUPS` em `bank-core.js`; nome e emoji vêm de lá (`getBankCategory`/`getCleanCategory`). Nunca troque nem remova um `id` (deixa gastos órfãos); renomear é só mudar `name`/`short`. Categoria nova = item novo na tabela. O texto antigo (até v1.34, ex. `"Moradia - Aluguel/Condomínio"`) é convertido no load por `migrateBankCategories()` via `BANK_CATEGORY_MIGRATION` (em `transactions`, `installments`, `config.fixedExpenses` e `fixedExpensesSnapshot`); o texto original fica em `oldCategory` (opcional) e texto desconhecido vira `"outros"`. **Não remova essa migração**: backup antigo importado depende dela. Na tela, campo de categoria = `<input type="hidden">` + botão `.category-field` (`categorias.js`); mude o valor pelo JS com `setCategoryField(id, valor)`. O Raxador tem categorias próprias (texto com emoji), fora disso.

### 3.4 Toba Bank — `TOBA_BANK_DB`

Arquivo: [TobaBank/js/bank-core.js](TobaBank/js/bank-core.js). Variável global `db`.

```js
{
  version: 29,                       // hoje é fixado em 29 no load (não é usado para migrar)
  config: {
    startDate: "AAAA-MM-DD",         // início do controle (formato antigo "dd/mm/aaaa" é convertido no load)
    fixedExpenses: [ { id, name, amount, category } ],
    // fixedTotal: number            // LEGADO — convertido em fixedExpenses no load
  },
  months: {
    "AAAA-MM": {
      dailyBudget: number,           // orçamento diário do mês
      budgetFrom?: "AAAA-MM",        // v3.00: orçamento herdado deste mês; some ao trocar ou tocar em "Tá certo"
      fixedExpensesSnapshot: [ ... ] // cópia de config.fixedExpenses congelada para meses passados
    }
  },
  transactions: [ { id, description, amount, category, date, notifId?, oldCategory? } ], // gasto à vista; category = id (3.3)
                                     // notifId (opcional, desde v1.34): id da notificação de compra que o app
                                     // Android leu; só evita lançar duas vezes. Sem default no load (ausente = manual)
  installments: [ { id, description, totalAmount, totalInstallments, startDate, category, notifId? } ],
  investmentFunds: [ {
    id, name,
    isCofrinho: bool,                // cofrinho não tem balanceLogs de rendimento
    deposits:    [ { id, date, amount, afterLog?: true } ], // v3.03: afterLog = lançado no mesmo dia, DEPOIS do saldo (soma por cima); vale em withdrawals também
    withdrawals: [ { id, date, amount, isIncome?: true } ], // v2.44: isIncome = 💸 renda (juros que o investimento pagou na conta)
    balanceLogs: [ { id, date, amount, isSystem?: true } ], // isSystem = gerado pelo app (criação, resgate, encerramento)
    isFinished: bool,
    irAmount: number,
    irExempt?: bool,                 // v1.70: isento de IR (LCI, LCA, poupança...). Ausente/false = paga IR. Só muda a prévia do IR
    closeAmount?: number, closeDate?: "AAAA-MM-DD"            // só quando encerrado
  } ],
  splitterGroups: [ {
    id, name, category, date,
    members: [ "Nome", ... ],        // nomes são a CHAVE (ver armadilhas)
    expenses: [ { id, desc, amount, payer: "Nome", date, shares: { "Nome": pct } } ], // pct soma 100
    payments?: [ { id, from: "Nome", to: "Nome", amount, date } ], // v3.04: Pix já feitos
    me?: "Nome",                     // v3.04: quem é "tu" no rolê (sem ele, vale o do rolê mais novo: raxMe)
    txId?: string,                   // v3.04: id do gasto em transactions com a minha parte
    isFinished: bool
  } ]
}
```

**Ciclo de vida**
- `loadDatabase()` roda no `DOMContentLoaded` de cada página do Bank. Ele: cria o `_PRE_REFACTOR_BACKUP` (uma vez), faz `JSON.parse`, **preenche campos ausentes** (é a "migração"), atualiza o `_AUTO_BACKUP`, e só então marca `isDbLoaded = true`.
- Se o JSON estiver ilegível: mostra alerta e **não** libera gravação (`isDbLoaded` fica `false`) — isso protege o dado original. Não "conserte" isso trocando por um banco vazio.
- Se não há dado: grava o banco padrão.
- `saveDatabase(options)`: copia o valor atual para `_AUTO_BACKUP`, grava `JSON.stringify(db)`, chama `onBankDataSaved()` (cada página sobrescreve para redesenhar) e mostra "Salvo ✓" (`{ silent: true }` não mostra). Devolve `true` se gravou, `false` se não (desde v1.34).
- **Gastos automáticos (app Android), pendentes desde v1.47:** a fila do app (`TOBA_NATIVE.getPendingPurchases()`) **não** entra mais sozinha no mês. `refreshPendingPurchases()` em `gastos.js` (no load do Gastos e no `window.onTobaAppResume`) lê a fila, tira lixo e o que já tem gasto com o mesmo `notifId` (ack automático) e mostra o card "🤖 N compras esperando você" + a folha `pendingModal`. Lançar = formulário de gasto preenchido (`expensePendingId`), grava com `notifId` e só então `ackPurchases`; "Lançar todas" idem em lote; descartar = `ackPurchases` direto. A pendente mora **só na fila do app** (nada novo no `TOBA_BANK_DB`). "⚠️ Parece repetida" (mesmo valor + loja + dia) só avisa. **Desde v1.96** cada pendente tem "✏️ Ajustar nome" (campo ali mesmo) e "🏷️ Ajustar categoria" (abre direto a gaveta, `openCategoryPickerFor(atual, callback)` em categorias.js); as escolhas ficam só na memória (`pendingNamePick` / `pendingCategoryPick`, id -> valor) e vão junto pras outras pendentes da mesma loja (`orig` = nome da notificação) ainda não ajustadas. **✅ Lançar grava direto** (sem abrir o formulário) com `notifId` e só então `ackPurchases`; Lançar todas idem. O caminho do formulário (`expensePendingId` + `finishPendingLaunch`) ficou no saveExpense mas ninguém mais abre ele. **Desde v2.06** "💳 Compra parcelada?" (chips À vista/2x…12x, `pendingParcelPick`, palpite "em Nx"/"N parcelas" no texto da notificação): parcelada vira item de `installments` com `totalAmount` = valor da notificação e `notifId`; a fila trata como já lançada se o `notifId` estiver em `transactions` **ou** `installments` (`pendingAlreadySaved`). Gravação das pendentes em `savePendingRecords`. O portal mostra a faixa `#portalPending` (renderPortalPending, só leitura). Nunca tire da fila antes de gravar.
- `importBankBackup(text)`: aceita JSON com `version` ou `transactions`, grava **sem normalizar** e dá `location.reload()` — a normalização acontece no load seguinte. Logo, **toda migração precisa estar em `loadDatabase()`**.
- `resetBankData()`: remove só `TOBA_BANK_DB` (os backups automáticos ficam).

**Como adicionar um campo/coleção no Bank (receita)**
1. Adicione o default no objeto inicial `db` (topo do `bank-core.js`).
2. Adicione o preenchimento em `loadDatabase()` no mesmo estilo: `if (!parsed.novoCampo) parsed.novoCampo = [];` (e, para itens de lista, dentro do `forEach` correspondente com `=== undefined`).
3. Leia de forma defensiva em todo lugar (inclusive no portal, ver 3.6).
4. Se for uma transformação real de formato, faça-a idempotente (rodar 2× não pode estragar) — o load roda em toda abertura de página.
5. Se quiser começar a usar `version` para migrações, faça `if ((parsed.version || 0) < 30) { ...; }` **antes** da linha que fixa `parsed.version`, e atualize o número nos dois lugares (objeto inicial e load).

### 3.5 Toba Health — `TOBA_HEALTH_DB` → **[docs/health.md](docs/health.md)**

Dono: [TobaHealth/js/health-core.js](TobaHealth/js/health-core.js) (variável `healthDb`, carrega **na carga do script**; trava `isHealthDbLoaded`; ilegível = cópia em `TOBA_HEALTH_DB_CORRUPT_<ts>` e não grava). Toda migração/compatibilidade entra em `normalizeHealthDb()` (load **e** import). Usam esse banco: 🫀 Health (Pesagem, 🩻 Raio-X), 🏋️ Toba Fit (treinos, sem banco próprio) e 📱 Toba Screen (no Routine). **Antes de mexer em pesagem, treino, Raio-X/relógio, Health Connect, Screen, Hall ou mapa de calor, leia o docs/health.md inteiro**: formato completo do banco (`weighIns` com hora, `workouts`, `watch.days`, `screen`), catálogos com `id` gravado (força, alongamento, casa, elástico: nunca renomear), regras do relógio (Mesclar = relógio manda, nada some calado, `WATCH_IMPORT_FIELDS`), Raio-X por arquivo (relogio-*.js) e o que só lê.

### 3.6 Leitores "fora do dono" (precisam acompanhar mudanças de formato)

- **Risquinho do ritmo** do Gastos (desde v2.07, `renderHeroPace`/`sobraPaceHelpHtml` em gastos.js): usa `ritmoHoje`/`ritmoDiff` de `calcBankMonthSummary` = fixos + parcelas do mês + `netDailyBudget` × `diasPassados` (onde o gasto total devia estar hoje); `ritmoDiff` = `totalMonthlySpent − ritmoHoje` = `−vaultBalance`. Mudou a regra do Cofre ou da barra? Mude o ritmo junto. **Listrado claro** (v3.08, `heroProgressNext`): do gasto de agora até `projecaoTotalMes`, verde se cabe, vermelho se estoura; o vermelho forte (`heroProgressOver`) é outra coisa, o excesso depois do risquinho.
- **👛 Carteira de hoje** do Gastos (desde v3.00, `renderWallet` em gastos.js; tirou a rodela e a faixa da jaca): Livre hoje grande, uma coluna por dia (`spentByDay` contra `netDailyBudget`), barra com risquinho, Cofre e previsão. "Pisou na jaca" = `recoveryDays`/`recoveryInMonth` de `calcBankMonthSummary`: dias sem gastar (a partir de amanhã) até o Livre hoje ficar positivo pela regra do `carryDebt`.
- **Orçamento de mês novo** (desde v3.00): `calcBankDailyBudget()` (bank-metrics.js) usa o do mês ou, se ele não tem, o do último mês que teve; `0` gravado vale zero. O Gastos põe esse valor no mês com `budgetFrom` (só pro aviso "Mês novo, mesmo orçamento") e ele vai pro banco na próxima gravação. O Toba RPG segue lendo só mês com `dailyBudget` gravado, pra não mudar boss antigo.
- **Mudança no banco pelo Gastos, Investimentos e Raxador** = `bankCommit(() => { ... })` (bank-core.js, desde v3.03; no Racing é `racingCommit`, v3.07; no Garden é `gardenCommit`, v3.10; nas tasks do Routine, `commitOneoffs`, v3.15; no Health inteiro, `healthCommit` (health-core.js), v3.21, e no Boss do Sono `bossCommit`, que chama ela e reagenda os avisos; no Kitchen, `kitchenCommit`, v3.11, na Semana, na Compras e no Livro; no Places, `turismCommit`, v3.16): não gravou, volta tudo como estava e devolve `false` (a folha fica aberta).
- **Portal `assets/portal.js` → `obterMetricasReaisTobaBank()`** lê `TOBA_BANK_DB` direto, mas o cálculo é o **mesmo** da tela de Gastos: os dois chamam `calcBankMonthSummary()` de [TobaBank/js/bank-metrics.js](TobaBank/js/bank-metrics.js) (desde v1.21). Regra nova do painel do Gastos entra **só** em `bank-metrics.js`. Esse arquivo não pode depender de `bank-core.js` (o portal carrega ele sozinho) e só lê o banco, nunca grava.
- **Portal → card do Health** (desde v1.37) lê `TOBA_HEALTH_DB` direto por `calcHealthSummary()` de [TobaHealth/js/health-metrics.js](TobaHealth/js/health-metrics.js) (só leitura, não depende de `health-core.js`). Treinos do mês seguem a **mesma regra** de `getWorkoutMonthStats` (treinos.js): mudou lá, mude aqui. Peso levantado fica de fora do card. Campo novo em pesagem/treino que o card mostre precisa de leitura defensiva ali.
- **Portal → card do Routine** (desde v1.43) lê `TOBA_ROUTINE_DB` por `readRoutineDbRaw()` + `calcRoutineSummary()` de [routine-metrics.js](TobaRoutine/js/routine-metrics.js), que só junta as regras das telas (`calcRoutineToday`, `calcRoutineDayLoad` = mesmo livre do hub, `routineOneoffStatus`, `calcRoutineTaskStreak`, `calcRoutinePlayer` pro XP do mês). Regra nova da rotina entra nessas funções, não no portal. **Exceção que grava (desde v1.48):** a lista "📋 Tarefas de hoje" do card (`calcRoutineTodayList` + `toggleRoutineFromCard` em portal.js) marca/desmarca a tarefa de **hoje** pela `routineToggleDone` (a mesma regra da Rotina e da Agenda, v2.79), relendo o texto cru na hora, copiando o valor anterior em `TOBA_ROUTINE_DB_AUTO_BACKUP` e devolvendo o resto do banco como estava. Banco ilegível = não grava.
- **Portal → card do Turism** (desde v1.55) lê `TOBA_TURISM_DB` direto por `calcTurismSummary()` de [turism-metrics.js](TobaTurism/js/turism-metrics.js) (só leitura; lugar de lista apagada não conta; ilegível = card sem números).
- **Portal → card, números e widgets do Ozemtoba** (desde v2.58) leem `TOBA_DIET_DB` por `calcDietSummary()` de [diet-metrics.js](TobaDiet/js/diet-metrics.js) (só leitura). **TobaDiet → Health e Kitchen** (só leitura): `weighIns`, `height`, `age`, `gender`, `watch.days[].activeKcal`; receitas e sorvetes por id.
- **🩻 Raio-X → Ozemtoba** (desde v2.63): [relogio-dieta.js](TobaHealth/js/relogio-dieta.js) lê `TOBA_DIET_DB` pelas funções do `diet-metrics.js` (`dietDay`, `dietAnalysis`, `dietGoal`, `dietBody`, `dietSpend`, `dietSlope`, `dietProtein`), só leitura. Mudou a assinatura ou o retorno delas? Confira o Raio-X.
- **Portal → card do Kitchen** (desde v1.43) lê `TOBA_KITCHEN_DB` direto por `calcKitchenSummary()` de [kitchen-recipes.js](TobaKitchen/js/kitchen-recipes.js) (só leitura; ilegível = card sem números).
- **Compras do Kitchen → Ozemtoba** (v2.88): lê o plano do `TOBA_DIET_DB` pela `dietShopping()` (só leitura; quem grava é a Compras, no `TOBA_KITCHEN_DB`).
- **✍️ Pergunte ao Cloba → Ozemtoba** (v3.37, **exceção que grava**): `clobaNoteSave()` (cloba-anota.js) acrescenta UMA anotação no `log` do `TOBA_DIET_DB`, só no toque em "Anotar", relendo o banco na hora e por `tobaStoreDb`. Nunca troca refeição que já tem anotação. Detalhes em docs/diet.md. Outra coisa pra anotar (gasto, treino, peso...) só leva pra tela dona (`CLOBA_NOTE_OTHER`).
- **🔮 Pergunte ao Cloba → todos os bancos** (v3.36, só leitura): `Toba-Cloba.html` lê Bank, Health, Routine, Kitchen, Diet, Racing, Turism, Drive e o Perfil. **Dado novo por dia em qualquer app = item novo em `CLOBA_METRICS`** (cloba-dados.js) + pergunta no `testes/cloba.test.js`; com isso ele já responde total, recorde, dia da semana e cruza com o resto. Pergunta que não é número por dia = item em `CLOBA_SPECIALS`. Não entendeu ou falta dia = diz isso, nunca chuta. Período pela metade só se compara com o anterior **até o mesmo ponto** (`clobaVersus`, v3.45). Relação entre dois assuntos pede no mínimo 10 pares (5 tanques no km/l) e a tela sempre avisa que andar junto não prova causa.
- **🤖 Rotina ← Health, Fit e Ozemtoba** (v2.92, **exceção que grava** no `TOBA_ROUTINE_DB`): `routineAbsorbAuto()` marca a tarefa com `auto` quando a coisa foi feita no outro app (treino, pesagem, refeições, sono). Lê os outros bancos, só grava o da Rotina. Gravação sem toque da pessoa só depois do `tobaCloudSettled()` (ver docs/routine.md).
- **📱 Toba Launcher → Ozemtoba** (v2.82, **exceção que grava**): `dietAbsorbNative()` em diet-metrics.js põe no `TOBA_DIET_DB` a refeição marcada na tela inicial (portal, Ozemtoba e Raio-X), por `tobaStoreDb`. `launcher-feed.js` só lê.
- **Backup geral do portal** (`exportAllData`/`importAllData`): formato `{ "<chave localStorage>": "<valor como STRING>" }`. Na importação, cada chave do arquivo é gravada como está (chaves ausentes no arquivo não são apagadas). A importação recusa arquivo sem nenhuma chave `TOBA_`/`toba_` ou com valor que não seja texto (backup de módulo). Não mude para guardar objetos já parseados — quebraria backups existentes.
- **Backups por módulo** (`toba_bank_backup_*.json`, `toba_health_backup_*.json`): são o objeto do banco puro. Não misturar com o formato do backup geral.

### 3.7 Outras armadilhas conhecidas

- `getFixedExpensesForMonth()` (gastos.js) **grava** `db.months[mKey].fixedExpensesSnapshot` como efeito colateral de leitura: o mês atual sempre recebe cópia de `config.fixedExpenses`; meses passados congelam a primeira cópia criada. Alterar gasto fixo hoje **não** deve mudar meses passados.
- Parcelas: valor da parcela = `totalAmount / totalInstallments`; ativas enquanto `0 <= diferençaDeMeses < totalInstallments`, contando a partir do mês de `startDate`.
- Raxador: membros são identificados **pelo nome** (`payer`, chaves de `shares`, `payments[].from/to`, `me`). Trocar nome só por `raxRename()` (raxador-contas.js, v3.04), que muda tudo junto; quem tem gasto ou Pix não sai da lista, e nome que sobrou de rolê antigo continua na conta (`raxNames`). Conta de divisão **só** em raxador-contas.js, em centavos inteiros: `calcRax(g)` dá total, saldo de cada um e os Pix que faltam. Pix marcado não muda o combinado dos outros; só refaz se a conta mudou depois. O Raxador grava em `transactions` só no toque de "👛 Pôr no Gastos".
- Investimentos (longo prazo): toda conta passa por `getFundStats()` em `investimento-contas.js` (desde v3.36). Saldo atual = último `balanceLogs` **não** `isSystem` + `deposits` − `withdrawals` com data posterior a ele; sem log, é `deposits` − `withdrawals`. Investido = `deposits` − `withdrawals`. Logs `isSystem` (criação, resgates antigos, encerramento) são ignorados nos cálculos — não os apague. Retiradas não geram mais log `isSystem` (desde v1.18). Cofrinhos têm conta própria (`withdrawals` = rendimento sacado). **Desde v1.70 (só cálculo, nada gravado além de `irExempt`):** prévia do IR em `estimateFundIr()` (tabela regressiva 22,5/20/17,5/15% por dias corridos de cada aporte, retirada sai do aporte mais antigo, lucro dividido entre aportes pela taxa pro-rata; IOF regressivo abaixo de 30 dias); ritmo por mês em `getFundMonthlyPace()` (`(1+dailyRate)^30,4167−1`); rendimento de cada mês em `calcMonthlyYields()` (fatiado por dia entre saldos lançados, inclui resgatados); gráfico ⏪ Evolução usa o saldo de verdade em cada data por `fundValueAt()` (interpola entre saldos lançados, sem inventar crescimento depois do último). Cofrinho só mostra a faixa do IR (o lucro já sai nos saques). **💸 Renda (v2.44):** retirada com `isIncome: true` (CDB que paga juros todo mês) não entra no Investido (`principalWithdrawals`), soma no Rendeu (`profit` = saldo − investido + `incomeReceived`), não tira dos aportes no FIFO do IR e fica fora do lucro da prévia do IR (o banco já descontou). Ela continua baixando o saldo como qualquer saída. Sem o campo = retirada normal. **v3.03:** saldo novo só entra por `putBalance()` (troca o do mesmo dia e limpa o `afterLog` do que ele já inclui); "veio depois do saldo?" é sempre `isAfterPoint()`, nunca comparar data na mão. Menos de `MIN_RATE_DAYS` (15) dias de história = `isEarly`, sem projeção. A base do mês em `calcMonthlyYields()` é a **soma** dos investimentos. Encerrar cofrinho: o bruto é a base (o lucro já saiu nos saques). Lucro da carteira = soma das linhas (renda e saque de cofrinho contam).
- `localStorage` tem limite (~5 milhões de letras por origem ≈ 10 MB no Chrome/WebView, que guarda em UTF-16). Sempre envolver `setItem` em `try/catch` (padrão já usado; banco = `tobaStoreDb`). Não guardar imagens/base64 no banco. **📦 Espaço usado** (v2.20, ⚙️ › Dados & Backup de qualquer app, `renderTobaSpace` no toba-common, só leitura): mostra quanto cada app ocupa (banco, cópias, cache, ajustes) contra ~10 MB. Chave nova de app novo: acrescentar o prefixo em `TOBA_SPACE_APPS`.
- **Restaurar o backup geral** (`restoreAllEntries` no portal.js, v2.20): grava os `TOBA_*_DB` primeiro, tudo ou nada (não coube = apaga as `_AUTO_BACKUP` deste aparelho e tenta de novo; ainda não = volta os bancos como estavam e nada muda); depois preferências e por último cópias/caches, pulando o que não couber. O formato do arquivo não mudou.
- iPhone: app instalado na Tela de Início tem `localStorage` **separado** do Safari.

### 3.8 Checklist antes de entregar qualquer mudança que toque dados

- [ ] Nenhuma chave de `localStorage` renomeada/removida; nenhum campo existente renomeado.
- [ ] Campo novo tem default no objeto inicial **e** no normalizador (`loadDatabase` / `normalizeHealthDb`).
- [ ] Testado abrindo com **banco antigo** (sem o campo novo) e com **banco vazio** (aba anônima).
- [ ] Testado **exportar → apagar tudo → importar** o backup do módulo, e importar um backup **antigo**.
- [ ] Testado o backup **geral** do portal (exportar/importar).
- [ ] Se mudou algo do Gastos: o card do Toba Bank no portal continua batendo com a tela de Gastos.
- [ ] Se mudou pesagens/treinos: o card do Toba Health continua batendo com Pesagem e Treinos (`health-metrics.js`).
- [ ] Se mudou tarefas/log da rotina: o Perfil do jogador e o card do Routine no portal continuam batendo (`routine-metrics.js`, inclusive `calcRoutineSummary`).
- [ ] Se mexeu no catálogo do Kitchen: nenhum `id` de receita/ingrediente/refeição renomeado ou apagado sem querer.
- [ ] Se mudou treinos/pesagens: o Perfil do jogador (`computePlayer` em `toba-player.js`) continua lendo o formato (XP, kg levantado igual ao Hall).
- [ ] Datas gravadas em `AAAA-MM-DD` local; dinheiro como `number` em reais; IDs no tipo da coleção.
- [ ] Migração idempotente (abrir a página duas vezes dá o mesmo resultado).
- [ ] Nenhum `alert`/`confirm`/`on*=` novo e nenhum erro no console ao carregar cada página.

### 3.9 Perfil do jogador — `TOBA_PLAYER_DB` (desde v1.40) → **[docs/player.md](docs/player.md)**

Dono: [assets/toba-player.js](assets/toba-player.js). **O XP é calculado, nunca somado** (`computePlayer()` relê os bancos; nada de "XP ganho" gravado). `id` de conquista/recompensa/temporada nunca muda. Toda página que carrega o `toba-player.js` precisa carregar antes `health-metrics.js`, `routine-metrics.js`, `kitchen-recipes.js`, `racing-metrics.js`, `turism-metrics.js`, `drive-metrics.js` e (v2.23) `assets/toba-rpg.js` (senão `state.ok = false`). Regras de XP, streak, conquistas, recompensas, temporadas e comemorações: docs/player.md.

### 3.10 Toba Routine — `TOBA_ROUTINE_DB` (desde v1.41) → **[docs/routine.md](docs/routine.md)**

Dono: [TobaRoutine/js/routine-core.js](TobaRoutine/js/routine-core.js) (`routineDb`, trava `isRoutineDbLoaded`). Regras puras em `routine-metrics.js` (também no portal/Perfil). Marcar/desmarcar = `routineToggleDone` (routine-metrics.js, v2.79), regra única da Rotina, da Agenda (`routineToggleOccurrence`, que grava) e da home (`toggleRoutineFromCard`). `key` de dificuldade nunca muda. Formato do banco (tasks, log, dayPlan, oneoffs, skipped, events), XP, atrasadas, avisos do APK, Task, Agenda e Calendar: docs/routine.md.

### 3.11 Toba Kitchen — `TOBA_KITCHEN_DB` (desde v1.43) → **[docs/kitchen.md](docs/kitchen.md)**

Dono: [TobaKitchen/js/kitchen-core.js](TobaKitchen/js/kitchen-core.js) (`kitchenDb`, trava `isKitchenDbLoaded`); catálogo no código em [kitchen-recipes.js](TobaKitchen/js/kitchen-recipes.js). **Receitas moram no código; o banco só guarda `id`**: id de receita, ingrediente, refeição, seção do mercado, item do catálogo, erva, ingrediente/receita/programa de sorvete **nunca mudam**. Formato do banco, lista de compras, chás, sorvetes e conquistas `kt-*`: docs/kitchen.md.

### 3.12 Toba Racing — `TOBA_RACING_DB` (desde v1.51) → **[docs/racing.md](docs/racing.md)**

Dono: [TobaRacing/js/racing-core.js](TobaRacing/js/racing-core.js) (`racingDb`, trava `isRacingDbLoaded`). km/l de tanque cheio a tanque cheio **só** em `racing-metrics.js`. `fuel` é key gravada. Detalhes: docs/racing.md.

### 3.13 Toba Turism — `TOBA_TURISM_DB` (desde v1.55) → **[docs/turism.md](docs/turism.md)**

Dono: [TobaTurism/js/turism-core.js](TobaTurism/js/turism-core.js) (`turismDb`, trava `isTurismDbLoaded`). Keys de `TURISM_TAGS`, `TURISM_RATINGS`, `TURISM_KINDS`, `TURISM_VALUES`, `TURISM_AGAIN` são gravadas (nunca renomear). Mudou o formato do 📤 Mandar? Mude o 📥 Colar junto e continue lendo o antigo. Nominatim no máximo 1 busca/1,1 s. Detalhes (pino, bairro, roteiro, colar do Maps, APK): docs/turism.md.

### 3.14 Toba Drive — `TOBA_DRIVE_DB` (desde v1.65) → **[docs/drive.md](docs/drive.md)**

Dono: [TobaRacing/TobaDrive/js/drive-core.js](TobaRacing/TobaDrive/js/drive-core.js) (`driveDb`, trava `isDriveDbLoaded`). Mora dentro do Toba Racing (na tela é sempre "Toba Drive"). **`trips` SEM limite desde v2.20** (nunca `slice(-N)`). drive.js e drive-game.js nunca chamam `mapboxgl.*` direto (só pelo `nav.map` do drive-map.js). Id de carango/velocímetro nunca muda. Formato do banco, Mapbox/TomTom, trânsito, modo jogo, viagens do Android Auto e o hub: docs/drive.md. O Android Auto em si (Java + auto-map.js) está em docs/android.md.

### 3.15 Toba Diet — `TOBA_DIET_DB` (desde v2.58) → **[docs/diet.md](docs/diet.md)**

Dono: [TobaDiet/js/diet-core.js](TobaDiet/js/diet-core.js) (`dietDb`, trava `isDietDbLoaded`). Na tela é "Ozemtoba" (nome provisório); pasta, chave e ids são neutros e **nunca mudam**. Id de comida e key de medida nunca mudam. A anotação guarda a foto dos valores: mudar catálogo ou plano não reescreve o passado. **Dieta, peso e meta de alguém nunca no código** (repositório público). Meta sugerida nunca abaixo do basal. Detalhes: docs/diet.md.

---

## 4. Service worker / PWA

- [sw.js](sw.js) (v2.84): tudo que está no `PRECACHE` abre **na hora, da 📸 foto do site** guardada no celular (cache `toba-foto-<VERSION>-<hora>`). A foto é o site inteiro da mesma versão: baixa todos os arquivos com `cache: "no-cache"` e só troca se vier tudo (caiu no meio = fica a antiga). Desde a v3.01 ela baixa com `?foto=<hora>`: o GitHub Pages entrega cópia velha de alguns arquivos por até 10 min depois do push, e a foto misturava HTML novo com JS velho. Os arquivos da foto são guardados com `Cache-Control: no-cache` (`askAgain`), senão a memória do Chrome entrega por 10 min o JS que outra tela já usou, sem passar pelo sw. Não tirar nenhum dos dois. A tela termina de carregar com a foto em que começou, então HTML novo nunca roda com JS velho.
- **Como o patch chega:** 3 s depois de abrir uma tela (no máximo 1x por minuto), o sw compara o `assets/toba-common.js` publicado com o da foto. Mudou = foto nova, que vale **a partir da próxima tela aberta**. Por isso subir o `TOBA_PATCH_VERSION` em TODO patch (0.1) é obrigatório de verdade: sem ele o celular só pega o patch na conferência geral de 1x por dia.
- Arquivo fora do `PRECACHE` e o `localhost`/`127.0.0.1` (VS Code) seguem **network-first** (timeout 4 s, cai no cache). Sem cópia, só **navegação** cai no `index.html`; JS/CSS faltando devolvem erro (desde v1.37).
- jsdelivr (Chart.js, Leaflet, Firebase) é **cache-first** no `toba-libs-v1`, que sobrevive à troca de `VERSION`.
- **Fotos das plantas do 📚 Garden** (desde v2.47): `upload.wikimedia.org/wikipedia/commons/thumb/...` vai **cache-first** num cache à parte (`PLANT_CACHE = "toba-plants-v1"`, sobrevive à troca de `VERSION`, igual ao `TILE_CACHE`). Só entra resposta `ok` (as `<img>` usam `crossorigin="anonymous"`; resposta opaca pesaria demais na cota). Mudou o nome? Mude junto o `GARDEN_PHOTO_CACHE` do garden-book.js.
- **Arquivo novo ou renomeado?** Acrescente em `PRECACHE` **e** aumente `VERSION` no `sw.js`. Sem isso ele não entra na foto do site (o `testes/liso.test.js` acusa).
- Atualizar a versão do Chart.js exige trocar a URL nos HTML **e** no `PRECACHE`.
- Toda página nova deve incluir `<script src="../assets/pwa-register.js"></script>` (ou `assets/...` na raiz), as metas de `color-scheme: dark` e o link do manifest, como as existentes.

### 4.1 App Android (`TobaAndroid/`) → **[docs/android.md](docs/android.md)**

- O APK abre o site publicado (`START_URL`): **patch no site não precisa de APK novo**. Mudou algo em `TobaAndroid/`? Suba `versionCode` **e** `versionName` no `app/build.gradle` e avise o Rafa pra gerar e instalar.
- **Todo o Java mora em `TobaAndroid/app/auto/`** (`sourceSets { main { java.srcDir 'auto' } }`): `auto/br/com/toba/app/` (pacote `br.com.toba.app`: MainActivity, TobaBridge, HealthReader, alarmes, compras...) e `auto/br/com/toba/auto/` (Android Auto). As ferramentas da IA só alcançam 7 pastas pra dentro do repo; `src/main/java/` fica **vazio** desde a v2.21 (APK 3.7). Arquivo Java novo vai em `app/auto/`; nunca deixar a mesma classe nos dois lugares ("duplicate class").
- Ponte `TOBA_NATIVE` (toba-common; `null` no navegador): todo uso funciona sem ela; ponte nova = sobe o `version()` do TobaBridge.java.
- **Instalar APK que mexe no Auto: SEMPRE pelo KingInstaller. Nunca desinstalar** (apaga os dados do WebView). Nunca commitar a chave `.jks`.
- Health Connect, Toba Screen, compras lidas, alarmes, Android Auto (WebMap/CarMap, DriveSync, voz, radar, 📍 marcar), histórico de cada APK: docs/android.md.

### 4.2 ☁️ Conta e nuvem + 4.3 🤝 Toba dos amigos → **[docs/cloud.md](docs/cloud.md)**

- Local primeiro: o `localStorage` é a casa dos dados; a nuvem (Firebase `toba-solutions`) é cópia por conta. Toda página carrega `toba-cloud.js` logo depois do `toba-common.js`. Banco novo de app novo = item novo em `TOBA_CLOUD_KEYS` (nunca trocar uma `key`).
- Amigos veem só a vitrine (`profiles/{uid}`), **Bank nunca**. Lista do Places só é compartilhada com quem aceitou o convite dela (`shared/{sid}`, v3.18).
- **Regras do Firestore = [firebase/firestore.rules](firebase/firestore.rules)** (desde v2.21 no repo; antes só no projeto do Claude). Mudou a estrutura da nuvem (toba-cloud.js / toba-social.js)? Mude esse arquivo **e** avise o Rafa pra colar no console do Firebase › Firestore › Regras › Publicar (sem isso dá "A nuvem recusou"). Ver [firebase/README.md](firebase/README.md).
- Formato no Firestore, sincronização, versões guardadas, vitrine, pedidos e regras explicadas: docs/cloud.md.

## 5. Estilo de código

- JS puro, funções globais, `const`/`let`, aspas duplas, ponto e vírgula, indentação de 2 espaços.
- HTML gerado via template string; escapar texto do usuário antes de inserir no DOM com `escapeHtml()` (toba-common). Passe id/índice em `data-id`/`data-index` e busque o dado na função.
- **Nada de `onclick=`/`onchange=`/`onsubmit=`/`on*=` no HTML (nem no gerado por JS).** Use `data-click`, `data-change`, `data-input` ou `data-submit` com o nome de uma função registrada em `tobaActions({ nome(el, event) {...} })`. `data-close` fecha a folha onde está; `data-open="id"` abre uma. Ação com nome errado aparece no console. (O Treino de Força usa `data-action` com handler próprio no painel; não reaproveite esse nome.)
- **Número sem teclado:** `tobaWheelPicker(el, { min, max, step, value, majorEvery, unit, label, onChange })` (toba-common) cria a régua de arrastar. Não redesenhe a régua dentro do próprio `onChange` (o dedo perde o arraste); atualize só textos.
- **Gráfico de tocar = gráfico de passar o dedo** (v3.49): `<svg ${tobaSlide("nome", "id único na tela")}>` com os pedaços em `data-click` + `data-tip` e um letreiro `aria-live` do lado. Arrastar, toque no vão e setas do teclado vêm prontos do toba-common; não fazer pedaço pequeno (menos de 44 px) que só funciona no toque certeiro.
- **Notificações / lembretes:** não há servidor, então não existe push agendado (no app Android, `tobaOpenReminder` e o descanso usam alarmes nativos pela ponte; ver 4.1). `tobaNotify(title, body, { tag })` (toba-common) mostra notificação do sistema só com o app aberto ou recém-minimizado (pede permissão com `tobaAskNotify()`, sempre num toque); o clique é tratado no `notificationclick` do `sw.js`. Lembrete com horário vai pela agenda: `tobaOpenReminder({ id, title, message, times, days })` baixa um `.ics` com repetição (o `id` fixo faz a agenda substituir em vez de duplicar). Nada disso grava no `localStorage`.
- **Avisos e confirmações:** só `showPageMessage(msg, { title, icon, confirm, confirmLabel })` (retorna Promise). Proibido `alert`/`confirm`/`prompt`.
- **Feedback:** gravou → "Salvo ✓" (`tobaSaved()`, já chamado pelos cores). Lista vazia → `tobaEmpty(icone, titulo, dica)`.
- **Padrão de tela** (igual em todos os apps): cabeçalho `.toba-header` com `‹` à esquerda (sobe um nível: módulo → hub do app → portal), título do app + página no meio, botão "+" e ⚙️ à direita. "Subpáginas" no mesmo HTML usam `tobaSetHeader({ page, back: "acao" })`. Números em quadradinhos `.toba-stats > .toba-stat` (desde a v1.29 o quadradinho é mais escuro que a tela; dentro de `.card`/`.app-card` ele fica mais claro, para sempre destacar do fundo). Card de lista que abre detalhe: `role="button" tabindex="0" data-click=...` no card inteiro; botões dentro dele com `data-click` próprio têm prioridade.
- **Cada Toba com a sua cara (v2.98, corrige a v2.87):** o Hoje do Ozemtoba e o Raio-X são a régua de **capricho**, não um molde nem um dogma. Cada tela tem que ficar linda do jeito que faz sentido pro uso dela; **não sair pondo anel (nem hero, nem linha colorida) em todo app só pra combinar**. Antes de desenhar, pergunte o que a pessoa vem fazer ali e escolha a forma por isso. As duas telas têm peças próprias (`dt-*`, `wm-*`) e podem evoluir quando o Rafa pedir. **Peças prontas do toba-common, pra usar só quando servirem:** topo `.card.toba-hero` com `tobaRing({ parts, total, top, value, bottom, label })` (anel fatiado: uma fatia por coisa, na cor dela; `ahead` = ainda falta) e do lado `.toba-hero-top` (rótulo + `.toba-hero-chip`), `.toba-hero-big` (número grande), `.toba-hero-line`, `tobaMeter({...})`; lista em `.toba-row` com `style="--rc: cor"`: `.toba-row-icon` (ou `.is-date`), `.toba-row-body` > `.toba-row-name` (`<em>` = detalhe colorido) + `.toba-row-sub`, `.toba-row-num` (número + unidade) e `.toba-go` (botão redondo, `aria-pressed`). Feito acende (`is-done`), o próximo tem contorno e selo (`is-now` + `.toba-row-tag`), atrasado `is-late`. Cor: por hora do dia `tobaTimeColor("13:00")`, por assunto `--c-*`, por item `tobaColorOf(id)`. Quadradinho na cor do assunto = `.toba-stat.is-tint` com `--rc`. O molde completo está no comentário do toba-common.css.
- **Hub em quadradinhos (v2.72):** `.toba-hub-card` com `style="--hc: var(--c-azul)"` (paleta `--c-*` no `:root` do toba-common.css, a mesma do menu do Raio-X), 2 por linha; quantidade ímpar = o 1º ocupa a linha. Número vivo opcional: `<span class="toba-hub-val" id="..." hidden>` + `tobaHubVal(id, valor, unidade)`, só leitura e respeitando o 🙈 esconder valores do card do portal. Descrição de até 2 linhas curtas. O `.toba-stat` pega sozinho a cor do número (`text-green`, `text-red`...).
- **Folhas (modais):** `.toba-modal > .toba-sheet` com `.toba-sheet-header` e o botão principal dentro de `.toba-sheet-footer` (preso no rodapé da caixa, o teclado não esconde). Desde a v1.24 a folha abre **no meio da tela** (não grudada no fundo); páginas com formulário precisam do `interactive-widget=resizes-content` no meta viewport para a caixa encolher junto com o teclado. Abrir/fechar com `openTobaModal(id)` / `closeTobaModal(id)`; `data-backdrop="static"` impede fechar tocando fora.
- **⚙️ Configurações** é a mesma em todo app: `tobaSetupApp({ name, exportBackup, importBackup, resetData })` no core; itens só da página ficam num `<div id="tobaSettingsExtra" hidden>`.
- Cada página sobrescreve o hook do core: `onBankDataSaved()` (Bank) / `onHealthDataReplaced()` (Health).
- **Letra e contraste (v3.50):** nada abaixo de 11 px (`0.6875rem`) na tela; texto de ler, 12 px ou mais. Em SVG vale o tamanho **depois** de encolher: num `viewBox` de 340 a letra é 13. Apagar coisa passada/vazia = mexer na caixa ou no desenho, nunca `opacity` em cima do texto (`--muted` é o cinza mais escuro que ainda dá pra ler). De fora: pixel art do RPG, mapas e mostradores do Drive.
- **Telas de 360px (S24) a 384px (S24+):** rótulos curtos que caibam em 1 linha; teste nas duas larguras.
- **App novo:** copie `_molde-app/` e siga o `_molde-app/README.md` (página, core, PRECACHE, backup, card no portal). Card com números configuráveis entra no **Configurador de cards** do portal (`#cardsModal` no `index.html`, desde v1.37): um botão por app ali + a folha dele; nunca um item solto na ⚙️.
- Tema sempre escuro: use as variáveis de `toba-common.css` (`--bg`, `--surface`, `--border`, `--blue`, `--green`, `--red`, `--gold`...). Cada app define só `--accent` no seu CSS base.
- Interface responsiva pensada primeiro para celular (retrato).
- **Exemplo é sempre fictício** (desde v1.62, pedido do Rafa): placeholder, username de exemplo, texto de ajuda e fantasma usam nomes inventados (Cloba, ClobaMonstro, "a tropa"...), nunca gente de verdade (o Toba é multiplayer: outras pessoas leem). Gon e Killua (os gatos) podem.

## 6. Como rodar/testar

**↩ Desfazer** (v3.30) = `tobaUndo(texto, fn)` / `tobaUndoHide()` do toba-common, uma barra por página (`#tobaUndoBar`, o lugar é do CSS da página). `fn` que devolve `false` = não gravou, a barra volta. Só a Rotina tem a barrinha própria (`showRoutineUndo`, outro desenho).

**Página nova com o jogador:** o `testes/paginas.test.js` acusa script que falta ou fora de ordem antes do `toba-player.js`, e arquivo fora do `PRECACHE`.

**Testes das regras** (desde v2.78, pasta `testes/`, sem npm): `node --test testes/*.test.js` (Node 22+). O `testes/carregar.js` abre os scripts fora do navegador com um `localStorage` de mentira que tem tamanho máximo. Dado sempre fictício. Mexeu em regra que grava banco? Rode, e ponha o caso novo lá. Fica fora do `PRECACHE`.

Não há build. Pra ver a tela, sirva a pasta com um servidor estático (o service worker não funciona em `file://`):

```bash
python -m http.server 8080
```

Abra `http://localhost:8080/`. Para testar migrações, cole um JSON antigo em `localStorage.setItem("TOBA_BANK_DB", ...)` pelo console e recarregue. Lembre: `localhost` é outra origem, não afeta os dados do site publicado.

## 7. Ao lançar versão

1. Acrescentar a entrada do patch no `PATCH-NOTES.md` (seção 0.1).
2. Se mudou lista de arquivos: `PRECACHE` + `VERSION` no `sw.js`.
   Desde v1.86: subir também `TOBA_PATCH_VERSION` no `assets/toba-common.js` pro número do patch (aparece na ⚙️ como "APK 2.1 · Patch v1.86"; APK = `TobaApp/x` do User-Agent, no navegador mostra "Site").
3. Sugerir a mensagem de commit no padrão `vX.YY - descrição` — **quem commita e faz push é o usuário** (ver seção 0).
