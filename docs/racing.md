# 🏁 Toba Racing (combustível)

> Veio do `CLAUDE.md` (seção 3.12) na v2.21, quando o CLAUDE.md passou do limite de tamanho. **Nada foi resumido nem cortado:** é o texto de antes, só mudou de arquivo (links agora com `../`).
> As regras gerais (fluxo do patch, princípios do banco, chaves do `localStorage`, tipos, checklist) continuam no [CLAUDE.md](../CLAUDE.md): leia ele primeiro.
> Mudou alguma regra deste assunto? Atualize **este arquivo** (não o CLAUDE.md), no mesmo patch.

### 3.12 Toba Racing — `TOBA_RACING_DB` (desde v1.51)

Arquivos: [TobaRacing/js/racing-core.js](../TobaRacing/js/racing-core.js) (dono do banco; variável `racingDb`, trava `isRacingDbLoaded`) e [TobaRacing/js/racing-metrics.js](../TobaRacing/js/racing-metrics.js) (regras puras, também no portal).

```js
{
  version: 1,
  car: { name: "", tank: number|null },   // apelido e litros do tanque (⚙️ "🚗 Meu carro"); tank dá a autonomia
  fuelings: [ {
    id: "f-<ts>-<rand4>", date: "AAAA-MM-DD", odometer: number|null /* km do painel; null = anotado sem ele (v3.09) */,
    liters: number, price: number|null /* R$/l, até 3 casas */, total: number|null /* R$ */,
    fuel: "gasolina"|"etanol"|"diesel" /* key de RACING_FUELS */, full: bool /* encheu o tanque */,
    missed: bool /* teve abastecimento antes deste que não foi anotado */, note: string, createdAt: ms
  } ]
}
```

- **km/l de tanque cheio a tanque cheio** (`calcRacingSegments`): abastecimentos em ordem de **odômetro**; entre dois `full`, km = diferença do odômetro e litros = soma dos litros de todos depois do primeiro cheio (parciais inclusos, o primeiro não). Um `missed` no meio (ou no cheio que fecha) invalida aquele trecho. Antes do 1º cheio nada é medido. Regra nova de consumo entra **só** em `racing-metrics.js` (tela, hub e portal leem dali).
- **Média** = soma dos km ÷ soma dos litros dos trechos (não média das médias). "Pé leve"/"Pé de chumbo" = último trecho contra a média dos anteriores, margem `RACING_TREND_MARGIN` (3%).
- **Etanol x gasolina**: rendimento do etanol ÷ gasolina medido nos trechos de um combustível só; sem os dois, 70% (`RACING_ETHANOL_DEFAULT_RATIO`).
- Salvar recusa odômetro repetido e odômetro que não bate com a data (menor que um abastecimento mais antigo ou maior que um mais novo). Litros/preço/total: preencheu 2, o terceiro é calculado.
- `fuel` é key gravada: nunca renomeie; combustível novo = item novo em `RACING_FUELS`.
- Conquistas `rc-*` no Perfil desde v1.56 (ver 3.9). Portal: linha do card (`renderRacingCard`, só leitura, ilegível = card sem números). Se for dar XP por abastecimento, siga a regra da 3.9 (`racing-metrics.js` em todas as páginas do player + bloco em `computePlayer()`).
- Backup do app: `toba_racing_backup_*.json` (objeto puro, precisa de `fuelings`). Importar passa pelo `normalizeRacingDb()`.

- **🏁 Hub repaginado (v2.40, pedido do Rafa: "gostei de tudo, faz um revamp lá, TUDOOO"):** regras puras em [TobaRacing/js/racing-stats.js](../TobaRacing/js/racing-stats.js) (só leitura, recebe os bancos por parâmetro) e a tela em [TobaRacing/js/racing-hub.js](../TobaRacing/js/racing-hub.js), CSS `rcx-*` no `racing-base.css`. **Nada gravado:** mês do Raio-X, período e rota aberta ficam só na memória.
  - 🩻 **Raio-X do mês** (`calcRacingXray`): mês escolhido x anterior; no mês de agora o anterior vai **até o mesmo dia** (`prevUpTo`). Mês de agora vazio = abre no mês passado (`rcxDefaultMonth`). ▲▼ verde/vermelho/cinza pelo sentido bom de cada linha (`rcxDeltaChip`). Frase do Cloba (`rcxClobaLine`) sem sorteio: a coisa mais chamativa do mês ganha.
  - 🚦 **Trânsito** (`calcRacingLostMap` + `calcRacingTraffic`): tempo perdido = tempo dirigindo (`endedAt − startedAt − stopMs`) − tempo no ritmo livre. Ritmo livre = melhor min/km da mesma rota (2+ viagens) ou, rota nova, o percentil 80 da velocidade das viagens de distância parecida (faixas <5, <15, <40, 40+ km; precisa de 4). Nunca mais que 70% da viagem. Fora: <2 min ou <1 km. Pior/melhor horário = faixa `RCX_HOURS` (hora da saída) com maior/menor % de trânsito, 2+ viagens.
  - 🏆 **Rotas** (`calcRacingRoutes`): destino a até 200 m = mesma rota (sem pino, pelo nome); destino a até 150 m de um ⭐ ganha nome/emoji do favorito. Top 5 com 2+ viagens; tocar abre recorde, pior vez, melhor/pior dia da semana, custo por ida e 🧭 Ir de novo.
  - 📸 **Radares e limites** (`calcRacingRadars`): soma de `trips[].radars`, % de `cleanSpeed`, contagem de `limitFixes`/`radarFixes`/`reports`; rua que mais pega = mais itens com o mesmo `street` (2+).
  - 💸 **Custo por km** (`calcRacingCostPerKm`): `costPerKm` dos tanques medidos; sem isso, gasto ÷ km do odômetro dos últimos 3 meses (`calcRacingMonth`).
  - 🔥 **Sequência** (`calcRacingStreak`): semanas (seg–dom) seguidas com 1+ viagem; a semana de agora sem viagem não zera. Conquistas: o hub carrega o `toba-player.js` (e todos os `*-metrics.js` + `toba-rpg.js` antes, regra da 3.9) só pra ler `computePlayer().achievements` da categoria `pista` (não chama `tobaPlayerCheck`, não comemora nem grava).
  - 🛠️ **Correções e Customizações**: card fixo com 4 atalhos pro `TobaDrive.html?tools=style|fixes|radar|reports` (`?tools=1` = só a folha). Quem abre é o fim do `drive-tools.js` (só na tela de escolher; limpa o `?tools`).
  - O `racing-hub.js` embrulha o `renderDriveHub` (racing-drive.js): apagar/juntar/separar viagem nas folhas redesenha o Raio-X e as análises junto.
- **Funções de mês no racing-metrics.js (v2.40):** `racingAddMonths`, `racingDaysBetween`, `calcRacingMonth(db, "AAAA-MM", upTo?)` (gasto, litros, paradas, preço médio pesado pelos litros, km/l dos trechos que fecham no mês, R$/km, km do odômetro), `calcRacingMonths(db, n)`, `calcRacingInterval(db, hoje, lista?)` (⏱️ "1 a cada X dias" = média dos intervalos entre as últimas `RACING_INTERVAL_MAX` = 10 paradas, mesmo dia conta uma vez; `next` = próxima prevista, `late` = dias de atraso) e `formatRacingDays`.
- **⛽ Combustível repaginado (v2.40):** quadradinhos 📅 Gasto no mês e ⏱️ Ritmo viram botões → folha `#fuelMonthSheet` (‹ › mês, datas com dia da semana, "↕ X dias depois", ⏱️ ritmo do mês e geral, 🔮 próxima, ↔️ intervalo mais curto/longo; tocar na parada abre a edição). 🩻 **Raio-X do combustível** (`renderFuelXray`, mesma régua do mês até o mesmo dia; ❔ `#fuelXrayHelp`). 📈 **Gráficos** com abas (`fuelUi.chart`, só memória): 🏁 km/l por tanque, 💸 gasto por mês (12 meses, média dos meses fechados) e 💲 preço do litro (últimos 20, bolinha na cor do combustível).
- **📡 Telemetria virou módulo (v2.42, Rafa: "são sempre módulos as coisas, mas o Racing não... estranho"):** o hub (`TobaRacing-Index.html`) voltou a ser **só cards de módulo**, igual aos outros apps: 🧭 Toba Drive, ⛽ Combustível, 📡 **Telemetria** e 🛠️ **Oficina** (= Correções e Customizações do Drive, abre `TobaDrive.html?tools=1`; badge vermelho = 📍 do carro pra conferir). Cada card só mostra uma linha de resumo (o hub não carrega mais o `toba-player.js` nem o `racing-drive.js`). O Raio-X do mês, o 🧭 Na estrada (folhas de km, viagens e ⭐) e as 📊 análises moram em **`TobaRacing-Telemetria.html`** (mesmo `racing-hub.js`/`racing-stats.js`/`racing-drive.js`). O "⛽ Seu pit stop" saiu (os mesmos números estão no Combustível). Endereço velho `TobaRacing-Index.html#km|#trips|#favs` (o ⭐ do Toba Drive volta pra `#favs`) é redirecionado pra Telemetria. Janelinhas `.rcx-card`/`.rcx-block` = `--surface-2` (mais escuras que a tela, como o `.card`); caixinha dentro delas = `--surface`.
- **⛽ → 💸 Bank** (v2.94): abastecimento NOVO com total oferece o Toba Bank (`racingBankOffer`, regra pura: não oferece se já tem gasto ou compra pendente de mesmo valor a até 3 dias, sem Bank em uso ou tanque antigo). Só abre o Gastos preenchido (`?action=add_expense&nome=&valor=&data=&cat=<id de categoria>`); quem grava é ele. Teste: `testes/puxa-o-outro.test.js`.
- **⛽ Combustível, tela nova (v3.07)**. Vale por cima do que está escrito acima:
  - **De quem é o trecho** (`segments[].fuels`): do que JÁ estava no tanque (o cheio que abre) mais os parciais do meio. O que entra no cheio que fecha só mede os litros. Antes o 1º tanque de gasolina gasto e completado com etanol contava como etanol.
  - **Etanol só se compara com etanol** (`racingSameFuel`): selo pé leve/chumbo, zonas do conta-giros e verde/vermelho da lista. 1º tanque de um combustível = sem selo (`trend: null`). No Raio-X, mês de etanol contra mês de gasolina fica cinza (`boughtFuels`/`burnedFuels`). A conquista de pé leve aceita a régua velha OU a nova: troféu ganho nunca some.
  - **Autonomia** (`rangeKm`) usa o km/l do combustível do último abastecimento. **Quanto sobrou** no painel = `driveFuelEstimate` (drive-metrics.js), a MESMA conta do aviso do Toba Drive: mudou uma, muda a outra. Viagem do mesmo dia conta se saiu depois do `createdAt`.
  - **Painel** (`combustivel-painel.js`): conta-giros em SVG; `dialShown` guarda o que estava na tela pro ponteiro e as barrinhas saírem dali. Abriu a página = o ponteiro varre e volta (`prefers-reduced-motion` desliga).
  - **🌽 ou ⛽?** (`calcFuelDuel`): preços digitados na bomba, nada gravado.
  - **Folha**: `racingOdoGuess` (digitou só "912"), `racingPreviewSegment` (km/l antes de salvar) e `racingFuelingDoubts` (número estranho só pergunta). Data no futuro é recusada. Gravar = `racingCommit` (volta atrás se não couber). Apagar tem Desfazer (`.undo-bar`, agora no toba-common.css).
  - **Gráficos** (`combustivel-graficos.js`): um desenho só pros três (`FUEL_CHARTS`); tocar num ponto mostra os números em cima.
  - Testes: `testes/combustivel.test.js`.
- **📍 Tanque sem odômetro (v3.09)**: `odometer: null` no banco. O palpite **nunca é gravado**.
  - `racingOrderedFuelings` põe ele no lugar pela data. `racingSortedFuelings` (a que as telas usam) devolve uma **cópia** com `odoEst: true` e o odômetro estimado: km entre dois odômetros de verdade repartidos por litros x km/l do combustível; sem o próximo ainda, a média do carro. Pra gravar, sempre buscar o original em `racingDb.fuelings` pelo id.
  - **km/l:** ele não abre nem fecha trecho, só soma os litros. O próximo cheio com odômetro mede todos juntos (`segments[].tanks`), e esse número é real. Km/l de um tanque estimado sozinho não existe.
  - **Conquistas:** estimado não dá km (`racingKm`), e trecho com `tanks > 1` não vale pro "um tanque só com 500 km" (`racingRoad`).
  - **Validação:** só contra odômetro de verdade (`racingNeighbors`, `racingOdoClash`). O palpite de quem digita "912" parte do estimado (`expect`).
  - **Mês:** `kmEst` = uma ponta é estimada: a tela mostra `~` e o custo por km não usa esses km.
- **📥 Colar do Cloba (v3.09)**: `combustivel-colar.js`, sempre depois do combustivel.js. Texto `TANQUE | dd/mm/aaaa` com uma linha por dado (Combustível, Litros, Total, Preço, Odômetro, Encheu, Obs); só data e litros são obrigatórios. `fuelPastePlan`: mesma data e mesmos litros = já anotado (não duplica; só completa o odômetro que faltava). Não oferece o Toba Bank. A data colada é lida por `tobaPasteDay` (toba-common), a mesma da Pesagem.
