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
    id: "f-<ts>-<rand4>", date: "AAAA-MM-DD", odometer: number /* km do painel */,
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
