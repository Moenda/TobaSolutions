# ✅ Toba Routine (Rotina, Task, Agenda, Calendar, 🌱 Garden)

> Veio do `CLAUDE.md` (seção 3.10) na v2.21, quando o CLAUDE.md passou do limite de tamanho. **Nada foi resumido nem cortado:** é o texto de antes, só mudou de arquivo (links agora com `../`).
> As regras gerais (fluxo do patch, princípios do banco, chaves do `localStorage`, tipos, checklist) continuam no [CLAUDE.md](../CLAUDE.md): leia ele primeiro.
> Mudou alguma regra deste assunto? Atualize **este arquivo** (não o CLAUDE.md), no mesmo patch.

### 3.10 Toba Routine — `TOBA_ROUTINE_DB` (desde v1.41)

Arquivo: [TobaRoutine/js/routine-core.js](../TobaRoutine/js/routine-core.js). Variável global `routineDb`; trava `isRoutineDbLoaded` (ilegível = não grava).

```js
{
  version: 1,
  seeded: bool,                       // já mostrou as sugestões da 1ª abertura
  tasks: [ {
    id: "t-<ts>-<rand4>", name, emoji,
    recurrence: { type: "daily"|"weekly"|"monthly"|"situational", days?: ["MO","WE"], monthDay?: 1-31 },
    time: "HH:MM" | "",               // sem horário = sem aviso
    difficulty: "easy"|"medium"|"hard",
    nag: bool,                        // cobrar de novo +30 min e +2 h
    carryOver: bool,                  // desde v1.42: não fez no dia vira atrasada (true, padrão) ou expira à meia-noite (false)
    createdAt: "AAAA-MM-DD",
    archivedAt?: "AAAA-MM-DD"         // "apagada": não cai mais desse dia em diante; histórico e XP ficam
  } ],
  log: [ { id, taskId, date: "AAAA-MM-DD" /* dia da tarefa */, doneAt: ms, difficulty /* cópia na hora */ } ],
  // desde v1.42:
  dayPlan: {                          // ⚙️ "Meu dia fixo" (routine-plan.js)
    configured: bool,                 // false = ainda no chute padrão (routineDefaultBlocks)
    breathing: minutos,               // respiro por dia (padrão 90)
    blocks: [ { id, kind: "sleep"|"work"|"commute"|"custom", name, emoji, days: ["MO".."SU"],
                start: "HH:MM", end: "HH:MM" /* passa da meia-noite = soma 24 h */, minutes? /* só commute */ } ]
  },
  oneoffs: [ {                        // módulo Task
    id: "o-<ts>-<rand4>", name, emoji, minutes /* total */, split: bool, chunk: minutos, heavy: bool,
    when: "any"|"weekend"|"weekday" /* desde v1.45; ausente = heavy ? "weekend" : "any" (routineOneoffWhen) */,
    deadline: "AAAA-MM-DD" | "", createdAt, doneAt?: ms /* terminou */, archivedAt?: "AAAA-MM-DD",
    sessions: [ { id: "s-<ts>-<rand4>", date: "AAAA-MM-DD" /* dia marcado */, minutes, doneAt?: ms } ]
  } ]
}
// skipped (desde v1.47): [ { id: "k-<ts>-<rand4>", taskId, date: "AAAA-MM-DD", at: ms } ] = atrasadas "deixadas pra lá"
//   (deslizar o card). Uma por taskId|data; ausente = [] (normalizeRoutineDb).
// tasks[].minutes? (desde v1.42): quanto a tarefa ocupa do dia; ausente = ROUTINE_DEFAULT_MINUTES pela dificuldade;
//   0 (desde v1.45) = não ocupa tempo (ex: dormir às 23h). Não confunda 0 com ausente.
// events (desde v1.49, módulo Calendar; ausente = [] em normalizeRoutineEvents):
//   [ { id: "e-<ts>-<rand4>", name, emoji, date: "AAAA-MM-DD",
//       time: "HH:MM" | "" /* "" = dia inteiro */, end: "HH:MM" | "" /* só com time; vazio = 1 h; antes do time = passa da meia-noite */,
//       endDate: "AAAA-MM-DD" | "" /* só dia inteiro: vários dias */, busy: bool /* só dia inteiro: dia tomado */,
//       remind: bool /* padrão true */, note: texto até 300, createdAt } ]
// garden (desde v2.45, módulo 🌱 Toba Garden; ausente = jardim vazio em normalizeRoutineGarden):
//   { plants: [ { id: "g-<ts>-<rand4>", name /* apelido, pode ser "" */, emoji, kind /* key de GARDEN_KINDS */,
//                 thirst?: "high"|"mid"|"low" /* só kind "outro" */, pot: "S"|"M"|"L", material: "plastic"|"clay"|"self",
//                 hole: bool, spot: "in"|"porch"|"out", light: "shade"|"half"|"sun",
//                 learn: 0.5–2 /* ritmo aprendido pelo 🤚 Conferi, padrão 1 */, note, createdAt, archivedAt? } ],
//     log: [ { id: "w-<ts>-<rand4>", plantId, date, at: ms, kind: "water"|"wet"|"dry", first?: true /* chute do cadastro */ } ],
//     place: { lat, lng, name } | null /* null = São Paulo; GPS arredondado em 0,01° */,
//     remind: { on: bool /* padrão false */, time: "HH:MM" } }
```

- **Quando cai** (`isRoutineTaskDue`, routine-metrics.js): diária todo dia; semanal nos `days`; mensal no `monthDay` (dia 31 em mês curto = último dia); situacional nunca (aparece em "Quando acontecer", vale XP até 3× por dia). Nada antes de `createdAt` nem a partir de `archivedAt`.
- **XP** (`ROUTINE_DIFFICULTIES`: fácil 10, médio 25, difícil 60): sai do `log` com a dificuldade **copiada** na entrada; feita depois do dia (`doneAt` > `date`) vale metade; teto `ROUTINE_XP_DAY_CAP` (250) por dia. Desmarcar = apagar a entrada do log (o XP sai junto). A `key` da dificuldade é gravada: não renomeie.
- **Atrasadas**: ocorrências dos últimos 7 dias sem entrada no log, só de tarefas com `carryOver` (`routineCarriesOver`, routine-metrics.js). Com `carryOver: false` a ocorrência expira: some das atrasadas e do contador do portal, `toggleTask` não marca dia passado, `buildRoutineAlerts` não cobra depois da meia-noite e `importNativeRoutineDone` ignora "Feito" tocado depois do dia. O XP (`calcRoutinePlayer`) e o streak **não** olham `carryOver`: entrada atrasada que já existe continua valendo metade. A tela de hoje também lista as tarefas de amanhã (só leitura). **Streak por tarefa** (`calcRoutineTaskStreak`): ocorrências seguidas feitas; a de hoje aberta não quebra.
- **Deixar pra lá** (desde v1.47): deslizar uma atrasada grava em `skipped` (routine.js, `skipOverdue`). Só tira a ocorrência das atrasadas, do contador e dos avisos; não entra no `log`, não dá XP e quebra o streak igual a não fazer (o streak só olha o `log`). A situação de cada ocorrência sai de `routineOccurrenceStatus` (routine-metrics.js: done/skipped/today/overdue/expired/missed), usada na lista, no `calcRoutineToday` (portal) e no Histórico. "Desfazer" por 5 s; depois, tocar no 🗑️ do Histórico traz de volta. "✅ Feito" da notificação de uma ocorrência descartada ganha (vira log e apaga o descarte). No APK 1.3 `clearTaskNotice` tira a notificação já mostrada.
- **Avisos** (`routine-alerts.js`): `buildRoutineAlerts` monta os próximos 3 dias `[{ key: "taskId|data|nível", at, title, body, url, taskId, date }]` (nível 0 no horário, 1 = +30 min, 2 = +2 h; no máximo 300), com frases sorteadas de `ROUTINE_NAG_LINES`/`ROUTINE_TOPIC_LINES`. No APK vão por `TOBA_NATIVE.setTaskAlerts` (substitui a lista), refeito ao abrir o portal ou a rotina e a cada gravação (`onRoutineDataSaved`). No navegador `startRoutineWatcher` confere a cada 30 s só com a página aberta.
- **"✅ Feito" da notificação** (APK): o Android guarda em `task_done` e cancela as cobranças do dia. **Desde v1.83** quem lê a fila é `routineAbsorbNativeDone()` em routine-metrics.js (**exceção que grava** desse arquivo), que roda em toda tela que carrega ele: no load (antes do routine-core ler o banco e antes do portal/hub desenharem) e no `visibilitychange`/`pageshow`. Com `routineDb` na memória grava por `saveRoutineDb`; sem routine-core relê o texto cru, copia o anterior no `TOBA_ROUTINE_DB_AUTO_BACKUP` e grava. Regra pura em `routineApplyNativeDone(db, list)` (mesma entrada de log da Rotina; carryOver false tocado depois da meia-noite expira; o feito apaga o `skipped`). Só chama `ackDoneTasks` com o que resolveu: banco ilegível/vazio não tira nada; tarefa que não existe fica na fila até `ROUTINE_NATIVE_DONE_KEEP_DAYS` (30); evento do Calendar sai como ciente. `importNativeRoutineDone()` (routine.js, load e `onTobaAppResume`) só chama ela e redesenha. Por isso `readNativeRoutineDone` mora no metrics (o `buildRoutineAlerts` usa pra tratar os pendentes como feitos).
- **Task** (`oneoffs`, desde v1.42): estado sai de `routineOneoffStatus` (feito = soma das sessões com `doneAt`; agendado = sessões sem `doneAt` de hoje em diante; "furou" = sem `doneAt` antes de hoje, volta a precisar de dia). Inteira (`split: false`): marcar a sessão termina a task (`doneAt`) e apaga as sessões futuras. Em pedaços: termina quando a soma feita chega em `minutes`. Apagar: sem nada feito some de vez; com sessão feita vira `archivedAt` (o XP fica).
- **XP da Task** (`calcRoutinePlayer`, evento `kind: "oneoff"`): cada sessão feita vale `routineOneoffXp(minutes)` = 20/h, mínimo 15, teto 150, no dia do `doneAt`, **fora** do `ROUTINE_XP_DAY_CAP`. Task terminada soma `routineOneoffs` (e `routineBigOneoff` se ≥ 4 h) para as conquistas `tk-*`.
- **Dia livre e sugestão** (routine-metrics.js): `calcRoutineDayLoad(db, dia)` = 1440 − blocos do dia fixo − rotina do dia (`routineTaskMinutes`) − sessões de task do dia − respiro; hoje só conta o que falta até a hora de dormir. `suggestRoutineOneoff` olha `ROUTINE_PLAN_DAYS` (14) dias ou até o prazo: inteira = até 3 dias onde cabe (dias do `when` preferido primeiro, desde v1.45: "weekend" = fim de semana ou folga sem trabalho, "weekday" = seg–sex; depois a nota: mais livre, perde se já tem task no dia, leve preferência por mais cedo); em pedaços = uma sessão por dia (`chunk` em dia de trabalho, até 3× na folga), primeiro nos dias preferidos sem outra task. Só cálculo, nada gravado; quem grava é `task.js` ao tocar em Agendar.
- **Agenda** (desde v1.46, `TobaRoutine-Agenda.html` + `js/agenda.js`): `calcRoutineDayAgenda(db, dia)` (routine-metrics.js) diz o que cai em cada hora. Bloco do dia fixo que passa da meia-noite aparece nos dois dias; transporte (só tem minutos) vira metade antes e metade depois do trabalho, e sem trabalho no dia vai pra faixa "sem horário"; rotina com `time` entra na hora (`routineTaskMinutes`, 0 = risquinho); rotina sem `time` e sessão de task (só tem `date`) vão pra faixa "📌 Sem horário" do topo: a agenda **não inventa hora**. As brechas verdes são só o que sobra fora dos blocos e rotinas com hora; o "🆓 Livre" do dia continua sendo o `calcRoutineDayLoad` (que também tira o sem horário e o respiro). Nada gravado; configurar continua na ⚙️ → Meu dia fixo.
- **Calendar** (desde v1.49, `TobaRoutine-Calendar.html` + `js/calendar.js`; folha em `js/routine-events.js`): eventos com dia marcado (cirurgia, churrasco, viagem). Não dão XP e não repetem. Regras puras em routine-metrics.js: `routineEventsOn(db, dia)` (o que cada evento ocupa no dia; com hora que passa da meia-noite pinta o dia seguinte até o `end`), `routineUpcomingEvents`, `routineEventWhen`, `routineEventCountdown`, `routineGuessEvent` (emoji pelo nome; cirurgia/viagem/mudança já vêm como dia tomado). **Pesam no tempo livre:** `calcRoutineDayLoad` tira os minutos do evento com hora (e, hoje, só o que falta) e dia inteiro com `busy` zera o livre (`busyDay`); por isso `suggestRoutineOneoff` não põe task nesse dia (nem no "não cabe em lugar nenhum"). Na Agenda, com hora entra em `timed` (`kind: "event"`) e dia inteiro em `allDay` (faixa "📅 Eventos" no Dia, emoji no topo da Semana); dia tomado não mostra brecha. **Avisos:** `buildRoutineAlerts` junta `routineEventAlerts` (véspera 20h; no dia 1 h antes, ou 8h no dia inteiro) com `taskId` = id do evento, `key` = `id|date|0/1`; o "✅ Feito" do APK vira "ciente" (o Android cancela os avisos do evento e o `importNativeRoutineDone` só tira da fila, porque não acha tarefa). Apagar evento = some de vez (não tem XP). Calendar e Agenda carregam o routine-alerts.js e chamam `syncRoutineAlerts` a cada gravação.
- **Concluir/editar na Agenda** (desde v1.49): na visão Dia, tocar numa rotina abre `#agendaTaskSheet` (bolinha + ✏️ Editar). Marcar usa `routineToggleOccurrence` (routine-task-sheet.js), a **mesma** função do `toggleTask` da Rotina (inclui a trava do `carryOver: false` e tira o descarte do `skipped` se marcar uma deixada pra lá); dia futuro não marca. Editar abre a mesma `#taskSheet` da Rotina. O card do portal (`toggleRoutineFromCard`) ainda repete a regra do log: mudou `routineToggleOccurrence`, mude lá junto.
- Backup do app: `toba_routine_backup_*.json` (objeto puro, precisa de `tasks`). Importar passa pelo `normalizeRoutineDb()` (que também dá default ao `dayPlan`, ao `oneoffs`, ao `skipped` e ao `events`).
- **🌱 Toba Garden** (desde v2.45, `TobaRoutine-Garden.html` + `js/garden.js` + `css/garden.css`; regras puras em `js/garden-metrics.js`): plantas com o vaso, quando regar e como cuidar. **Caixinha d'água** (`gardenSimulate`): logo depois de regar o vaso fica 100%; todo dia esvazia `(100 − dryTo) / base` × vaso × material × luz × lugar × sem furo (0,85) × `learn` × tempo (ET0 do dia / 3,5 mm; dentro de casa só 35% do efeito). Ao ar livre (`spot: "out"`) a chuva enche 10% por mm (a partir de 1 mm); varanda é a coberta (não pega chuva). Chegou no `dryTo` da espécie = regar. Marco da conta = último registro do `log` (water = 100%, wet = metade da faixa, dry = seco); sem registro = metade a partir do `createdAt` e o card pede 🤚. **Segura** (`state: "rain"`): devia regar, fica ao ar livre e vem ≥ 4 mm hoje/amanhã. **🤚 Conferi** grava wet/dry e mexe no `learn` só quando a conta errou (úmida com a barrinha ≤ 25% = ×0,88; seca com ≥ 45% = ×1,14). Catálogo `GARDEN_KINDS` (base em dias, dryTo, textos de cuidado) e as escolhas `GARDEN_POTS`/`GARDEN_MATERIALS`/`GARDEN_LIGHTS`/`GARDEN_SPOTS`/`GARDEN_THIRST`: **keys gravadas, nunca renomear** (só o `label`).
- **Previsão do Garden:** Open-Meteo (`api.open-meteo.com/v1/forecast`, grátis e sem chave: ET0, chuva, máxima, código do tempo, 14 dias pra trás + 7 pra frente) buscada pelo `garden.js` no load/volta pra página, no máximo a cada 3 h. Cache em `localStorage["toba_garden_weather"]` = `{ at, lat, lng, days: { "AAAA-MM-DD": [et0, chuvaMm, máx, código, chance] } }`, junta com o que já tinha (mesmo lugar) e guarda 45 dias. Só deste aparelho (fora do `TOBA_CLOUD_KEYS`), conveniência. Sem cache = média do mês de SP (`GARDEN_MONTH_ET0`) e sem chuva.
- **Nível da planta** (`gardenPlantCare`, só cálculo): cada rega (menos a `first`) vale 10 se a barrinha tava ≤ 25%, 6 no meio, 4 se passou 2+ dias do seco, 1 se tava > 70% (afogou); cada 🤚 vale 3. Escada `GARDEN_LEVELS`: 🌱 Muda 0, 🌿 Brotinho 40, 🪴 Firmeza 120, 🌳 Raiz Forte 300, 🌸 Lenda do Jardim 600. **Não dá XP no Perfil.** Tirar do jardim: com registro vira `archivedAt` (🪦 cemitério verde, histórico fica); sem, some de vez.
- **Aviso de rega** (opcional, **desligado por padrão**, ⚙️ › 🔔 Aviso de rega): `gardenAlerts` (garden-metrics.js) entra no `buildRoutineAlerts` = um aviso por dia, no horário escolhido, só nos dias com planta em `state: "water"`. `taskId: "garden-water"`, `key: garden-water|data|0`; o "✅ Feito" do APK vira ciente no `routineApplyNativeDone` (id começando com `garden-`). **Toda página que carrega o routine-alerts.js carrega o garden-metrics.js antes** (portal, Rotina, Task, Agenda, Calendar, Garden): sem ele o `syncRoutineAlerts` daquela página mandaria a lista sem o aviso de rega e apagaria ele no Android. O hub também carrega (descrição do card: 💧 pra regar hoje).
