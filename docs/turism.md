# 🗺️ Toba Turism / Toba Places

> Veio do `CLAUDE.md` (seção 3.13) na v2.21, quando o CLAUDE.md passou do limite de tamanho. **Nada foi resumido nem cortado:** é o texto de antes, só mudou de arquivo (links agora com `../`).
> As regras gerais (fluxo do patch, princípios do banco, chaves do `localStorage`, tipos, checklist) continuam no [CLAUDE.md](../CLAUDE.md): leia ele primeiro.
> Mudou alguma regra deste assunto? Atualize **este arquivo** (não o CLAUDE.md), no mesmo patch.

### 3.13 Toba Turism — `TOBA_TURISM_DB` (desde v1.55)

Arquivos: [TobaTurism/js/turism-core.js](../TobaTurism/js/turism-core.js) (dono do banco; variável `turismDb`, trava `isTurismDbLoaded`) e [TobaTurism/js/turism-metrics.js](../TobaTurism/js/turism-metrics.js) (regras puras, também no portal).

```js
{
  version: 1,
  lists: [ { id: "l-<ts>-<rand4>", name, emoji, city /* "" = sem cidade */, createdAt: ms } ],
  places: [ {
    id: "p-<ts>-<rand4>", listId /* id da lista, String */, name, url /* link do Maps colado, "" = sem */,
    address /* "" = sem; vem do texto do Compartilhar */, note, tags: [ "key de TURISM_TAGS" ],
    status: "want"|"been", rating: "top"|"bom"|"ok"|"nem"|null /* key de TURISM_RATINGS */,
    visitedAt: "AAAA-MM-DD"|null /* dia do ✅ Fui */, addedAt: ms,
    // v1.56 (opcionais, default no normalizeTurismDb):
    kind: "key de TURISM_KINDS"|null /* tipo: pizza, japonesa, parque... */,
    value: "vale"|"justo"|"caro"|null /* custo-benefício, TURISM_VALUES */, again: "sim"|"nao"|null /* iria de novo, TURISM_AGAIN */,
    lat: number|null, lng: number|null /* pino do 🗺️ Mapa */, geoMiss: bool /* a busca automática não achou */,
    // v1.57:
    region: "" /* bairro/região, texto livre até 40 ("Pinheiros", "Zona Sul"); "" = sem */,
    // v3.16 (opcionais, só existem quando usados):
    visits: ["AAAA-MM-DD"] /* 🔁 outras idas; a primeira continua no visitedAt (as conquistas contam por ela) */,
    pinBy: "mao" /* pino posto pela pessoa: a busca nunca troca */,
    // v3.35 (opcional, só existe quando veio):
    buzz: "" /* 🗣️ o que as últimas resenhas dizem, até 500 (TURISM_BUZZ_MAX) */,
    // v1.65:
    review: "" /* "como foi a visita", texto livre até 500; só com status "been" (salvar como "want" grava "") */
  } ]
}
```

- **Tela nova (v3.16):** lugar pra ir = 🎟️ ingresso (canhoto com "Ir" e "Fui"), lugar visitado = 🛂 carimbo (cor = nota). Início: 🔎 busca em todas as listas, "Bora hoje?" (v3.39: `placesOnOpen` sorteia a cada abertura, sem repetir o último; a fila `placesSuggestOrder` segue no 📍 e no widget da home: com 📍 Perto de mim é o mais perto; sem GPS é quem espera há mais tempo, girando por dia), mapa pequeno, listas e passaporte. Tocar num lugar abre a **ficha** (`openPlace`), não mais o formulário. O 🎲 respeita todos os filtros.
- **GPS só na memória da tela**: `placesState.me` (tocou em 📍 Perto de mim, muda a ordem) e `placesState.hint` (permissão já dada antes: só escreve a distância). Nunca gravar posição da pessoa no banco.
- **Gravar = `turismCommit(() => {...})`** (turism-core.js): não gravou, volta tudo e devolve `false` (a folha fica aberta). Apagar lugar, voltar pra "quero ir", Fui e pino na mão têm ↩ Desfazer (`offerPlacesUndo`).
- **Um mapa só** (`#mapPane`): pequeno e parado (`mode: "list"`) ou grande (`mode: "map"`); o `renderAll` muda ele de lugar entre o início e a lista. O pequeno enquadra onde tem mais lugar (viagem em outra cidade fica de fora do quadro).
- **Pino longe** só sai quando a busca acha outro melhor. Pino posto na mão (`pinBy`) ou vindo do link do Maps nunca é "longe". Busca que caiu por falta de internet para a fila e não marca `geoMiss`.
- **Keys de `TURISM_KINDS` (38 tipos em 2 grupos, `TURISM_KIND_GROUPS`), `TURISM_VALUES` e `TURISM_AGAIN` também são gravadas**: mesma regra. Lista com emoji conhecido sugere o tipo do lugar novo (`TURISM_EMOJI_KIND` em places.js).
- **Pino do mapa**: link comprido do Maps já dá a coordenada (`turismCoordsFromUrl`, também aplicada em memória no `normalizeTurismDb`); senão, depois de salvar, busca no Nominatim (fila, 1,1 s entre buscas: endereço, depois nome + cidade); senão a pessoa toca no mapa. Mudou link ou endereço = pino zerado e procurado de novo. **Desde v1.58 a busca fica presa na cidade da lista**: o centro da cidade é buscado 1 vez (`featureType=city`, guardado só em memória em `placesMap.cities`) e vira uma caixa `viewbox` ±0,6° com `bounded=1`; resultado a mais de 80 km do centro é descartado. Sem cidade, o centro é a mediana dos pinos (3+). Pino a mais de 80 km aparece no mapa como "🌍 longe" e o 🔎 Achar procura de novo (v3.16: sem apagar antes). Toda chamada ao Nominatim passa por `turismNominatim` (1 a cada 1,1 s). O ❔ da barra do mapa (`mapHelp`) explica isso pra pessoa: mudou a regra, muda o texto junto. Bug que isso corrigiu: "Café X, São Paulo" achava a freguesia São Paulo de Lisboa. O link curto `maps.app.goo.gl` não dá pra abrir pra ler o endereço (CORS do Google; precisaria de servidor).
- **Bairro/região** (v1.57, `region`): digitado ou tocando nos chips dos já usados (mesma cidade primeiro). Vem sozinho: do endereço do Compartilhar (`turismRegionFromAddress`, formato "Rua, nº - Bairro, Cidade - UF"), da busca do pino no Nominatim (`addressdetails`, campo `suburb`) ou da busca reversa quando a pessoa põe o pino na mão; nunca sobrescreve um bairro já preenchido. Aparece no card, no balão do mapa e no Roteiro; filtro por bairro na lista (comparação sem acento/caixa, `turismNorm`); 🎲 Sorteia respeita. Sem endereço, entra na busca do Maps e do pino (nome, bairro, cidade). 📤 Mandar leva numa linha `🏘️` (o 📥 Colar lê).
- **Roteiro** desde v1.56 usa o formato de caminho `https://www.google.com/maps/dir//A/B/C` (origem vazia = onde a pessoa está): o app do Maps no celular ignorava o `waypoints` do formato `api=1` e abria só o destino.
- **Colar do Maps**: o "Copiar link" do Maps manda só o link curto `maps.app.goo.gl`, sem nome; o site não consegue abrir esse link pra ler o nome (precisaria de servidor), então a tela leva pro campo do nome. O Compartilhar › Toba (share_target, app instalado pelo Chrome) traz nome + endereço + link. **No APK (desde v1.85 / APK 2.1):** o `MainActivity` tem intent-filter `ACTION_SEND` `text/plain` e abre `TobaTurism-Places.html?title=&text=` (mesmo formato, `sharedPlacesUrl`); e o 📋 Colar lê por `TOBA_NATIVE.clipboardText()` (`readClipboardForPlaces`), porque o WebView não deixa o site usar `navigator.clipboard.readText` (falha calado). APK antigo cai no "Segura o dedo no campo › Colar".
- **Keys de `TURISM_TAGS` ("por que entrou": shorts (v1.88, primeiro chip), insta, tiktok, indicacao, passei, nota, date, tropa, barato, especial, trampo, pet, noite) e de `TURISM_RATINGS` (top, bom, ok, nem) ficam gravadas: nunca renomeie**; item novo = linha nova. Key desconhecida é ignorada na tela (sem regravar).
- Um lugar mora numa lista só (`listId`); trocar a lista na folha do lugar só muda esse campo. Apagar a lista apaga os lugares dela (com confirmação).
- **Abrir no Maps** (`turismMapsUrl`): o `url` colado; sem ele, busca `google.com/maps/search/?api=1&query=nome, endereço ou cidade`. **Roteiro** (`turismRouteUrl`): formato de caminho `maps/dir//A/B` com até 10 lugares (ver acima). Link externo abre por `turismOpenExternal` (no APK, `location.href` cai no `shouldOverrideUrlLoading` e abre o app do Maps).
- **Colar do Maps** (`turismParseShared` em places.js): do texto do Compartilhar pega 1ª linha = nome, 2ª = endereço, link do Maps (ou o 1º link); só o link comprido `/maps/place/<nome>/` também dá o nome. O link curto `maps.app.goo.gl` não é aberto (sem rede/CORS), só guardado.
- **📤 Mandar / 📥 Colar lista**: texto pra WhatsApp (`turismListText`) que o `turismParseListText` lê de volta: cabeçalho `emoji nome · cidade`, cada lugar começa com `📌`/`✅` e tem linhas `📍` endereço, `🗺️` link, `📝` anotação, `🏷️` tags pelo rótulo. Desde a v3.35 o Colar é a 🧺 (abaixo): junta numa lista de mesmo nome+cidade ou cria uma nova, com o repetido desmarcado; tudo entra como `want` (o "já fui" é de quem mandou). Mudou o formato do Mandar? Mude o leitor junto, e continue lendo o antigo.
- **🧺 Vários de uma vez (v3.35, `places-varios.js`):** cola o texto (`importSheet`), confere e desmarca (`manySheet`), grava tudo num `turismCommit` só, com ↩ Desfazer. `turismParseMany` lê três jeitos: o **textin** abaixo, o texto do 📤 Mandar e lista solta de chat (números, tópicos, títulos, tabela). Compartilhar uma lista com o Toba (`turismLooksMany`) cai na mesma conferência; um lugar só do Maps segue no "Lugar novo".
  ```
  TOBA LUGARES | São Paulo
  LISTA | 🍣 | Japonês omakase
  - Nome | bairro | tipo | marcas | endereço
  SOBRE | texto (vai pra anotação, até 300)
  RESENHAS | texto (vai pro buzz, até 500)
  ```
  Tipo = rótulo de `TURISM_KINDS`; marcas = rótulos de `TURISM_TAGS`. Mudou o formato? Mude `manyAskText` (o pedido que a pessoa copia pra IA) e o leitor juntos, e continue lendo o antigo.
  - Cada `LISTA` vira uma lista. **Lista 👥 junto nunca recebe sozinha** (`manyTargets`): mesmo nome = lista nova separada; só entra nela se a pessoa escolher "Tudo em ...", com aviso.
  - `buzz` **não sobe na lista junto**: as regras publicadas do Firestore recusam campo novo no `okPlace`. Pra subir, mudar `SHARE_FIELDS`, `shareCore` e as regras, e publicar.
- Conquistas `tu-*` no Perfil desde v1.56 (ver 3.9); visitar não dá XP sozinho. 📤 Mandar leva o tipo na linha `🏷️` (antes das tags) e custo-benefício/"iria de novo" numa linha `💬` (o 📥 Colar ignora a `💬`).
- **Comentário da visita** (v1.65, `review`): diferente do `note` (lembrete de antes de ir). Campo no ✏️ (dentro do `placeRatingBox`, só com ✅ Já fui) e no ✅ Fui (`rateSheet`, opcional). As frases prontas `TURISM_REVIEW_CHIPS` (places.js) só acrescentam/tiram texto do campo: **não são keys gravadas**, pode mudar à vontade. Aparece no card (`.tr-place-review`, 3 linhas), no balão do mapa e no 📤 Mandar numa linha `✍️` (o 📥 Colar ignora; importado entra com `review: ""`).
- Backup do app: `toba_turism_backup_*.json` (objeto puro, precisa de `lists` e `places`). Importar passa pelo `normalizeTurismDb()`.
- **📅 Marcar o dia no Calendar** (v2.94; desde a v3.16 na ficha do lugar): abre o Calendar com o evento preenchido (`?novo=<nome>&emoji=&nota=&date=`). Quem grava é o Calendar, que guarda `events[].place` = id do lugar (v3.17) e mostra 🎟️ Abrir no Toba Places (`?lugar=<id>` abre a ficha).
- **Ligações da v3.17 (todas só leitura do lado do Places):** `readPlacesWorld()` lê os eventos do `TOBA_ROUTINE_DB` e a previsão que o Garden guardou (`toba_garden_weather`) a cada `renderAll`. `placesPlans` liga evento e lugar por `events[].place` ou pelo nome igual (nome repetido não vale). `placesOfDay` = lugar do dia: marcado pra hoje ganha; chovendo (`placesWet`: 60%+ e 1 mm+), `PLACES_OPEN_AIR` vai pro fim. **O widget `tr_prox` da home usa a `placesOfDay`** (um lugar por dia); o "Bora hoje?" sorteia pela `placesOnOpen` (v3.39), que só cai na `placesOfDay` com evento de hoje ou 📍 Perto de mim. Regra de evento, chuva ou GPS muda nas duas. Sem previsão guardada = nada de chuva.
- **💸 E a conta?** na folha do Fui: depois do carimbo abre o Gastos (`?action=add_expense&nome=&data=&cat=`) ou o Raxador (`?novo=&data=`) preenchido. O Places nunca grava no Bank nem guarda o valor.
- **👥 Montar junto (v3.18, `places-dupla.js`):** uma lista igual em mais de um celular, pela ☁️ Conta (regras no docs/cloud.md 4.4). Campos opcionais: `lists[].share` (`{ id, me, owner, ids, names, open, base }`), `lists[].gone` (`[{ id, at }]`, apagados esperando subir) e `places[].hot` (⭐ quero muito, vale em lista normal também), `by` (quem pôs), `others` (`{ uid: carimbo do outro }`), `base` (última versão que a nuvem e este aparelho concordaram). Sem `share` a lista é a de sempre.
  - `status`, `rating`, `review`, `visits` e `hot` do lugar são SEMPRE os meus; os dos outros ficam em `others`. Nunca misturar.
  - Campo novo do lugar que os dois devem ver = entra em `SHARE_FIELDS`, no `okPlace` das regras do Firestore e no `shareClean`.
  - A junção é por campo contra o `base` (`shareMerge`): cada um mexeu num campo = ficam os dois; no mesmo campo, vale o que chegou na nuvem. Lugar só some por `gone` gravado (8 s depois do apagar, pra dar tempo do ↩). Lugar que alguém carimbou não se apaga.
  - Saiu, foi tirado ou a lista acabou: `shareStrip` tira só os campos da nuvem e a lista fica inteira em cada celular.
  - Gravação sem toque só depois do `tobaCloudSettled()`. Convite = `?convite=<24 letras>`, vale pra uma pessoa.
