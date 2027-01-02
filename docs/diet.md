# 🍽️ Toba Diet (na tela: Ozemtoba, nome provisório)

> As regras gerais (fluxo do patch, princípios do banco, chaves do `localStorage`, tipos, checklist) ficam no [CLAUDE.md](../CLAUDE.md): leia ele primeiro.
> Mudou alguma regra deste assunto? Atualize **este arquivo**, no mesmo patch.

### 3.15 Toba Diet — `TOBA_DIET_DB` (desde v2.58)

A ideia: o usuário monta uma **regra** (que horas come e exatamente o que vai no prato), marca ✓ e o app soma. Comeu fora, anota na hora mesmo sem saber as calorias, e a conta entra depois.

**O nome da tela pode mudar.** Pasta (`TobaDiet/`), banco, ids e chaves são neutros de propósito e **nunca mudam**. Pra trocar o nome: `TobaDiet-Index.html` (título e cabeçalho), `tobaSetupApp` + mensagens do `diet-core.js`, card do `index.html`, `WG_APPS.diet` (portal-widgets.js), `TOBA_CLOUD_KEYS` (toba-cloud.js), `TOBA_SPACE_APPS` (toba-common.js) e `dataHint` do portal.js.

**A dieta de alguém nunca entra no código** (o repositório é público): plano, peso, meta e rótulos moram só no banco. Exemplos sempre fictícios.

#### Arquivos

- [diet-foods.js](../TobaDiet/js/diet-foods.js): **catálogo** (170 comidas), os ingredientes da 🥗 salada (`DIET_SALAD`) e medidas caseiras. Também no portal.
- [diet-metrics.js](../TobaDiet/js/diet-metrics.js): **regras puras** (contas, dia, sequência, análise, texto do vai e vem). Não toca em tela nem grava. Também no portal.
- [diet-core.js](../TobaDiet/js/diet-core.js): dono do banco (`dietDb`, trava `isDietDbLoaded`), backup.
- [diet.js](../TobaDiet/js/diet.js): telas. `?tab=hoje|plano|comidas|analise` abre a aba, `?fora=1` abre o 🍰 Comi outra coisa, `?boss=1` o 👹 Boss.

#### Banco

```js
{
  version: 1,
  goal: { kcal, p, fat },              // meta do dia (kcal, g de proteína) e % de gordura desejada; null = sem
  plan: {
    slots: [ { id: "s-<ts>-<rand4>", time: "HH:MM", name, days: [0-6] /* 0 = domingo */, place: "casa"|"trampo", items: [item], alts?: [ { items: [item] } ] } ], // 🔄 items = Prato 1, alts = Prato 2, 3... (v2.59, até 6)
    start: "AAAA-MM-DD" | null,        // dia em que o giro começa no Prato 1
    prev: { at: ms, slots, start } | null     // plano trocado pelo 📥 Colar (↩ Voltar)
  },
  picks: { "AAAA-MM-DD": { "<slotId>": 1 } }, // 🔄 prato trocado na mão, só naquele dia (posição, 0 = Prato 1)
  dishes: [ { id: "d-...", name, items: [item] } ],              // 🍱 pratos prontos
  foods: [ { id: "f-...", name, emoji, cat, u: "g"|"ml"|"un", kcal, p, c, f, m: { medida: g }, gone?, paste?, del? } ], // comidas da pessoa; apagada = gone + del (plano antigo ainda acha); veio do 📥 Colar = gone + paste (v3.41, aparece nas listas pela dietOwnFoods)
  spoons: { "f:arroz": { cs: 30 } },   // ⚖️ peso da colher da pessoa por cima do catálogo
  labels: { "f:whey": { kcal, p, c, f } }, // 🏷️ rótulo da pessoa por cima do catálogo
  log: [ {
    id: "l-<ts>-<rand4>", date: "AAAA-MM-DD", at: ms, time: "HH:MM", name,
    slotId: "<id do slot>"|"",         // "" = fora do plano
    status?: "ok"|"swap"|"skip",       // só nas do plano: certinho, diferente, pulou
    near?: true,                       // swap com até 10% das calorias da refeição: vale como certinha
    off?: true,                        // 🍕 fora da dieta
    pending?: true,                    // ⏳ sem a conta (kcal null)
    items?: [ { ref, qty, m, n, e, g, kcal, p, c, f } ], // FOTO do item na hora
    kcal, p, c, f, partial?: { p: true } // partial = esse número está incompleto (a tela mostra "+")
  } ],
  days: { "AAAA-MM-DD": { kcal, p, slots: [ { id, time, name, place, menu? } ] } }, // meta, prato (posição) e refeições que valiam no dia
  salad: { std: ["<id do DIET_SALAD>"]|null, days: { "AAAA-MM-DD": { "<slotId>": [ids] } } }, // 🥗 a padrão e a montada só naquele dia (v2.62)
  boss: { runs: [ { start, end? } ], seen } // 👹 lutas; seen = início do último nível comemorado
}
```

- **item** = `{ ref, qty, m }`. `ref`: `f:<id>` catálogo, `u:<id>` comida da pessoa, `k:<id>` receita do Kitchen (só kcal), `i:<id>` sorvete do Kitchen (pote). `m`: `"g"` (grama ou ml), uma key de `DIET_MEASURES`, `"un"` (comida por unidade) ou `"por"` (porção/pote do Kitchen).
- **Nunca mudam:** id de `DIET_FOODS`, key de `DIET_MEASURES`, de `DIET_CATS` e de `DIET_PLACES`. Comida nova = linha nova. Corrigir o número de uma comida do catálogo é livre: o que já foi anotado tem a foto dos valores.
- **O passado não se reescreve:** `log[].items` guarda nome, peso e macros da hora, e `dietFreezeDay` grava em `days` a meta e as refeições do dia a cada gravação (hoje regrava, dia passado só se ainda não tinha).

#### Hoje (desde v2.59: quase um Task)

- Primeiro a **🍩 roda** (`dtRingHtml`, v2.71): comi hoje no meio, uma fatia por refeição na ordem da hora, apagada = ainda vem no plano, risco branco = a meta quando a conta passa dela. Do lado, quanto falta e a proteína. Logo embaixo, **🍰 Comi outra coisa** e **📥 Colar prato**. Depois as refeições; ⏳ e Boss ficam no fim.
- **📅 Data que abre o calendário** (`dtRenderCal`, v3.46): tocar na data abre o mês. Cada dia enche de verde-água até a meta **daquele dia** e fica coral se passou; sem cor = nada anotado. Passear pelos dias ou pelo calendário só lê: nada vai pro banco até anotar.
- **Cor e ícone da refeição** (`DT_MEALS`): pelo nome, senão pela hora. A mesma cor na roda, no cartão (`--meal`) e no Plano. Rosa (`DT_EXTRA_COLOR`) = por fora. Refeição nova com nome próprio = linha nova ali.
- **O cartão fala da comida, não dá bronca**: "diferente do plano" só aparece com ele aberto. Um dia de 5 refeições e 2 extras tem que caber num print (412 px de largura).
- **Por fora do plano** (`dtExtraHtml`, v3.40): com comidas guardadas (`items`), o cartão abre no lugar com os itens um a um, igual às refeições; ✏️ Mudar abre a lista e 📅 Dia e calorias abre a folha antiga. Só o nome (⏳) ou número digitado na mão não tem item: o toque abre a folha. A salada dali não abre a folha da salada (ela grava na refeição do plano, ou na padrão).
- **Café é Café** (`dietMatchLog`, v3.40): trocar o plano dá id novo pras refeições. A anotação com o id velho entra na refeição de mesmo nome que ainda tá vazia, só na leitura (o banco não muda). Quem foi posto "por fora" (`off`) fica por fora. A `calcDietBossDay` repete a regra.
- Editar uma anotação de um plano antigo (v3.52, `dtRowOf`) prende ela na refeição de hoje com aquele nome: senão mudar o nome soltava a anotação e apareciam duas linhas.
- **Desenho da comida** (`dietEmoji`): comida que veio no texto do Cloba nasce com 🍽️ e ganha um pelo nome só na tela; o banco não muda.
- Cada bloco tem o **🍴** do lado (igual a rega do Garden): um toque anota a refeição toda (`status: "ok"`), outro desfaz. Refeição com `swap` não apaga no toque: abre, pra não perder o que foi escrito. O **✕** (não comi) só aparece depois da hora.
- Refeição anotada mostra a hora e o nome da **anotação** (e a lista segue essa hora). O 🍴 de um toque grava a hora do plano.
- **🍰 Comi outra coisa** (`dtQuickSheet`): atalhos (o que mais aparece com `off` + `DT_QUICK_FOODS`), busca, quanto, pronto. Não sabe a conta: anota só o nome (⏳). Tudo entra com `off: true`.

#### 📸 Colar o prato (desde v2.64)

O Cloba olha a foto no chat e devolve:

```
COMI | 28/12 | 11:30 | Almoço
- Strogonoff de frango | 150 g | 260 kcal 20 p 6 c 17 g
- Salada | 1 prato | alface, tomate
```

- `dietParseEaten`. Data (`dd/mm`, `hoje`, `ontem`), hora e nome são opcionais e em qualquer ordem. Vários `COMI` no mesmo texto = várias refeições.
- Nome igual ao de uma refeição do dia entra nela (`swap`, com a regra do `near`). Senão, entra com `off: true`. A prévia deixa trocar o destino.
- Com kcal na linha vale o número da linha, mesmo que a comida exista no catálogo. Ela vai pra `foods` com `gone: true, paste: true`: cada texto cria a comida de novo e a anotação guarda a dela.
- **Comida colada entra nas listas** (v3.41): a `dietOwnFoods` mostra uma por nome. Ordem: criada ou editada pela pessoa > catálogo > última colada. Colada antiga, sem `paste`, é reconhecida por ser `gone`, sem `del`, sem medida e estar em alguma anotação. Nunca filtrar `foods` por `!gone` na mão: usar `dietOwnFoods`/`dietAllRefs`.
- Editar uma colada (`dtFoodSave`) tira `gone`/`paste` e ela vira da pessoa; trocou grama por unidade, nasce outra. Tirar da lista = `dietForgetFood`, que marca `del` nela e nas coladas de mesmo nome.
- Plano colado com kcal na linha ignora as coladas: a estimativa de um prato não passa por cima do número do plano.
- **✏️ Segurar edita** (v3.41): `data-hold="<ref>"` em linha ou quadradinho de comida abre a folha dela, igual à Lista de compras.
- Colar de novo não soma: troca a anotação da refeição, ou a de fora com a mesma hora e nome. Sem hora no texto, a de fora soma.
- Não mexe no plano. O `📥` tenta ler o texto copiado sozinho (`dtPasteFromClipboard`), só se for do Ozemtoba.

#### 🥗 Salada de montar (desde v2.62)

- No plano é um item só: `f:salada`, por prato. A conta sai dos ingredientes (`dietSaladSum`, gramas médios do `DIET_SALAD`), sem pesar nada. Azeite e molho são itens à parte.
- Ordem: `item.sal` (posto no prato ou na anotação) > `salad.days` daquele dia > `salad.std` > `DIET_SALAD_START`. `dietSlotFor` já entrega o item com a do dia.
- A anotação guarda `sal` e os números da hora. Remontar depois do 🍴 troca só a salada dela.
- No 📥 Colar: `SALADA | alface, tomate, palmito` vira a padrão. Vale o `name` do `DIET_SALAD` ou o `aka` dele (v3.34); fora disso, avisa "Não tenho pra salada".
- Folhas (v3.34): alface, rúcula, espinafre, agrião, couve, acelga, almeirão e escarola, sempre os números da folha **crua**. Couve refogada é outra comida (`couve`).

#### 📅 Plano por dia (desde v2.61)

- O jeito principal de montar a regra: cada dia da semana tem as suas refeições. No banco nada mudou: é o `days` de cada refeição (terça = refeição com `days: [2]`).
- Aba Plano: a semana (segunda primeiro, `DIET_WEEK`) é o seletor; embaixo aparece só o dia tocado. `dietIsByDay` = tem refeição que não é de todo dia.
- **Plano x o que eu comi** (v3.38): contorno tracejado = o plano de agora; barra cheia = o comido **desta** semana (`dietWeekEaten`, segunda até hoje), coral no que passou da meta. Os dois na mesma escala. Nunca mostrar o plano como barra cheia: parecia o que ele comeu. Comeu = o número de cima é o comido; senão, o do plano, apagadinho.
- Hoje mostra "📅 Amanhã" quando o plano muda de um dia pro outro.
- **💪 Minha proteína**: `labels["f:whey"]` (por 100 g, com `name` opcional) + `spoons["f:whey"].scoop` = a dose. Ler com `dietProtein`, gravar com `dietSetProtein` (números por dose). O plano aponta sempre pra `f:whey`. No 📥 Colar: `PROTEINA | Beef do Cloba | 40 g | 150 kcal 33 p 3 c 0 g`, sozinha ou com o plano.
- **🍦 Ninja** no 🍰: `dtIceFoods` (potes `i:`), começa em 0,5 pote. `dietIceDb` põe a proteína da pessoa no whey da receita; rótulo posto no Kitchen (`iceLabels`) ganha. O Diet só lê o banco do Kitchen.
- **👨‍🍳 Filtro Kitchen** (Comidas, escolher comida e 🍰): `dtFoodRows` separa sorvetes (`i:`) e receitas (`k:`). Fora dele e da busca, receita nunca entra no meio das comidas.
- **✏️ Comi só parte**: a folha do "comi" tem ✕ em cada comida. Vira `swap`, e a tela diz "Comi uma parte" (`dtIsPart`, só calculado).

#### 👨‍🍳 Como fazer (desde v2.60)

- Comida do prato com preparo no Toba Kitchen vira link (`dtHowToHref`): catálogo por `kitchenHowTo(id)`, receita `k:` abre ela mesma, sorvete `i:` abre o pote. Sem preparo (fruta, iogurte), linha normal.
- Ida: `TobaKitchen-Receitas.html?r=&slot=&dia=&g=&t=`. Volta: `?refeicao=<slotId>&dia=<data>` abre a refeição no mesmo lugar. Só troca de página: nenhum app grava no banco do outro.
- Comida nova no `DIET_FOODS` que vai pro fogo? Põe o id em `foods` de um item do `KITCHEN_BASICS`.

#### 🔄 Prato que gira (desde v2.59)

- `dietMenusOf(slot)` = todos os pratos; `dietSlotFor`/`dietSlotsOn`/`dietDay` já devolvem o slot com o prato **do dia** em `items` (mais `menu` e `menus`). Tela nenhuma lê `slot.items` do banco pra mostrar o dia.
- Troca a cada `DIET_TURN_DAYS` (2) contando de `plan.start`, com todas as refeições no mesmo passo. Ordem: `picks` do dia > `menu` congelado em `days` > o giro.
- O 📥 Colar compara o total por dia com a meta antes de gravar (`dietPlanAhead`).

#### Regras

- **Peso da colher:** o plano mostra grama e colher sempre. `place` só decide qual vem grande (🏠 grama, 🏢 colher). Calibrou a colher, vale pro plano inteiro.
- **Dia na regra** (`dietDay().inRule`): 80% das refeições certinhas (`DIET_OK_SHARE`) e total até 10% acima da meta (`DIET_OK_OVER`). `null` = ainda em aberto, sem plano no dia ou esperando conta: não soma nem quebra a sequência. "Pulei" **não** conta como seguida: comer menos nunca é prêmio.
- **Dia fechado** (Análise): 80% das refeições anotadas e nada ⏳. Só dia fechado entra em média.
- **🔎 `dietInsights`** (v3.38, pura, recebe o `dietAnalysis` pronto): só dias fechados.
  - Fora da curva (`peaks`): 50% **e** 500 kcal acima do dia do meio, com 3+ dias; se passar de 1/3 dos dias é costume, não pico. `calmAvg` é a média sem eles. A média cheia segue na Tendência e no Gasto real: o corpo conta tudo.
  - 💰 Saldo: comido menos o gasto **estimado**. Nunca sugerir comer menos pra compensar um dia alto.
  - Em que refeição e O que mais pesou somam o mesmo total; por fora entra como "Por fora".
  - Dia sem fechar aparece apagado no gráfico e fica fora de toda média.
- **🗓️ Mês a mês** (v3.42): `dietMonths` = um `dietAnalysis` por mês (`from`/`to`, sempre até ontem), com a balança e o gasto **daquela época**.
  - Tudo é média por dia fechado, então mês pela metade compara com mês inteiro. Menos de `DIET_MONTH_MIN` (7) dias fechados = barra apagada e sem veredito.
  - Sem verde/vermelho na diferença: comer menos não é nota boa.
  - `dtMonth` (só na tela) = período aberto: "" são as últimas 4 semanas. O recado do topo, a Balança e o Gasto são sempre de agora.
- **👆 Dia tocado** (v3.43, `dtBarDay`/`dtBarPick`): toque ou dedo deslizando no gráfico de calorias só acende a barra e troca a linha de baixo, sem redesenhar a tela. Quem abre o dia é o **Ver o dia ›**, igual ao Plano. Mais de 7 barras = sem número em cima.
- **De que período é** (v3.43): cada bloco da Análise diz no título ("4 semanas", "Dezembro"); com mês aberto, Balança e Gasto dizem "Agora". Bloco novo segue a regra.
- Tocar num mês não pode fazer a tela pular: o que foi tocado fica no mesmo lugar (`dtMonthPick`). Tocar de novo na barra fecha o mês. Mais de 6 meses = a fila rola de lado.
- **📈 Semana a semana** (`dietTrend`): média por semana e quanto ela muda por semana, sem os dias fora da curva. Pede 7 dias normais em 10+ dias corridos.
- **O 🩻 Raio-X do Health também usa estas contas** (v2.63, `relogio-dieta.js`): mudou `dietDay` ou `dietAnalysis`, confira lá.
- **Balança e relógio** (só leitura do `TOBA_HEALTH_DB`): `weighIns` (`weight`, `fat`, `bmr`), `height`, `age`, `gender` e `watch.days[].activeKcal`.
  - Basal: o da balança; sem ele, Katch-McArdle (massa magra); sem gordura, Mifflin-St Jeor.
  - Gasto: (basal + média das ativas) ÷ 0,9, com 7+ dias de relógio em 4 semanas; senão basal × 1,4.
  - Ritmo: reta das pesagens de 4 semanas (3+ pesagens, 10+ dias).
  - 🕵 Gasto real: média comida menos o que a balança mudou (7.700 kcal por kg), com 14+ dias fechados.
- **Freio de segurança:** sugestão nunca fica abaixo do basal nem de 1.200 kcal; IMC abaixo de 20 só ganha "Manter"; meta digitada abaixo disso pede confirmação. O tom é de parceiro, sem culpa.

#### 👹 Boss da Dieta

`calcDietBoss(data, today)` e `calcDietBossDay` moram em [assets/toba-rpg.js](../assets/toba-rpg.js) (o Perfil soma o XP em toda página). Banco: `boss: { runs: [ { start, end? } ], seen }`; o resto é calculado.

- Nível = 7 dias a partir do início. Vida 60, 70, 80, 90 e 100 (forma final); depois é defesa do trono (100). Parar e voltar segue no mesmo nível.
- Dano do dia: até 10 pelas refeições certinhas (proporcional) + 5 da proteína (90% da meta) + 5 do 💥 crítico (todas certinhas, até 10% acima da meta e nada ⏳).
- Dia sem refeição no plano dá 10, no máximo 2 por nível.
- Fugiu 2 vezes no mesmo nível: 15 de vida a menos. Semana com menos de 4 dias anotados não conta como derrota.
- **Nunca** dar dano por comer menos, pular refeição ou perder peso. Comer fora não cura o boss: anotar tem que ser sempre a melhor jogada.
- Uma luta só (v3.52): parou hoje e quis voltar, a nova fica **marcada pra amanhã** (`current` nulo com `active` = "A luta volta amanhã") e cancelar antes de começar apaga ela. Duas abertas no banco (dava até a v3.51) = vale a primeira, só na leitura.
- As contas do dia repetem as do `dietDay`: mudou uma, mude a outra.

#### 🔔 Lembrete da refeição (APK)

O lembrete mora no APK, com o id `diet-<id da refeição>`. Por isso todo lugar que muda o plano (hora, dias, apagar, colar, ↩ Voltar) chama `dtMoveReminders(antes, depois)` **depois de gravar** (v3.52): a conta é a `dietReminderMoves` (pura, `testes/dieta-caca-bug.test.js`). Hora que a pessoa escolheu na mão fica; refeição que saiu para de tocar. "Apagar tudo" limpa todos.

#### 🤖 Vai e vem com o Cloba (texto puro)

Conta do que comeu fora: "📋 Copiar pro Cloba" manda `[codigo] data hora - texto`; a resposta tem uma linha por item. `codigo` = fim do `id` da anotação.

```
#k3f9 | 540 | 18 | 60 | 24
```

(kcal, proteína, carbo, gordura; os três últimos podem faltar.)

Plano:

```
TOBA PLANO
07:00 | Café | todo dia | casa
- Ovo cozido | 2 un
12:00 | Almoço | seg a sex | trampo
- Arroz branco | 4 cs
- Torta do Cloba | 1 fatia | 320 kcal 12 p 30 c 16 g
```

- Plano por dia (v2.61): linha só com o dia (`SEGUNDA`, `Terça-feira`, `seg a sex`) vale pras refeições de baixo, e a refeição pode vir sem o dia (`06:20 | Café | casa`). Dia escrito na refeição ganha. `dietPlanText` já sai assim quando cada refeição é de um dia só.
- Mais de um prato na mesma refeição (v2.59): linha `Prato 1`, as comidas, linha `Prato 2`, as comidas... Sem essas linhas, é um prato só, como antes.
- Nome precisa ser igual ao do catálogo (ou apelido `aka`): palpite errado viraria conta errada. Não achou, o aviso sugere a parecida.
- Com as calorias na linha, comida desconhecida vira comida da pessoa.
- Nada é gravado antes da prévia. "Trocar plano" guarda o antigo em `plan.prev`.
- Mudou o formato? Mude `dietPlanText`/`dietPendingText` e os `dietParse*` juntos, e continue lendo o antigo.

#### Fontes do catálogo

- `src: "taco"`: TACO, 4ª edição (NEPA/UNICAMP), extraída do pacote MIT `taco-br-mcp`.
- Peso das medidas caseiras: IBGE, POF 2008-2009 (tabela de medidas referidas).
- `src: "rotulo"`: média de rótulo. `src: "est"`: estimativa (lanche de rua muda muito). A tela avisa nos dois casos.

**📱 Refeição marcada no Toba Launcher (v2.82):** `dietAbsorbNative()` (diet-metrics.js) lê a fila do APK em toda página que carrega esse arquivo (Ozemtoba, home, Raio-X) e grava como "✅ comi" pela `dietApplyNativeBites` (regra pura, testada em `testes/launcher.test.js`). Refeição já anotada: o banco manda. Não gravou: a fila fica no APK. A foto dos valores (`dietSnapshot`) e o congelar do dia (`dietFreezeInto`) são os mesmos da tela.

**🛒 Plano na lista de compras (v2.88):** Plano › "Pôr a semana na lista de compras" abre a Compras do Kitchen (`?dieta=1`), que é quem grava. Comida nova no `DIET_FOODS` que se compra diferente de como se come (lata, unidade, cru): linha no `DIET_SHOP` (diet-shopping.js). Detalhes em docs/kitchen.md.

**✍️ Anotar pelo Pergunte ao Cloba (v3.37):** "tomei um whey agora, adiciona no ozemtoba" vira um rascunho na tela do Cloba (`clobaNote`, assets/cloba-anota.js) e só grava no toque em Anotar (`clobaNoteSave`).

- Contas pelas funções daqui (`dietFindExact`, `dietSearch`, `dietParseAmount`, `dietSnapshot`, `dietDay`, `dietFreezeInto`). Mudou o formato do `log` ou a assinatura delas? Confira o cloba-anota.js e rode `testes/cloba-anota.test.js`.
- Sem refeição falada = por fora (`off: true`), igual ao 🍰. Falou a refeição ("no almoço", "jantei") e ela está aberta = entra nela (`ok`, ou `swap` com a regra do `near`). Já tem anotação = entra por fora, nunca troca.
- Não comeu ("pulei o almoço", "não comi nada") nunca vira comida: leva pro ✕ da refeição (v3.53). Quilo e litro viram grama/ml; "ontem à noite" vira 20:00 (manhã 08, tarde 16, madrugada 02), só se a hora já passou.
- Comida igual à de uma refeição aberta do plano, até 3 h da hora dela = sugere essa refeição, com a quantidade do plano.
- Não falou quanto = última vez, senão o plano, senão uma porção; o cartão avisa. Comida que não existe = ⏳ sem conta, nunca chute.
- Mesma comida anotada há menos de 1 h = aviso antes de gravar. Desfazer tira só a anotação feita ali.
