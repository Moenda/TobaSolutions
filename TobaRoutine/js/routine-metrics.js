/* =====================================================================
 * Toba Routine · regras puras (só leitura do banco recebido)
 * - Quando uma tarefa "cai" num dia, streak por tarefa e o XP da rotina.
 * - Desde v1.42: Task (não rotineira), Meu dia fixo, dia livre e a sugestão
 *   de qual dia encaixar a task (fim do arquivo).
 * - Não depende de routine-core.js: o portal, o Perfil e o Treinos carregam
 *   este arquivo sozinho para o XP do jogador bater em todas as telas.
 *   (toba-player.js chama calcRoutinePlayer.) Nunca grava nada, com UMA
 *   exceção (v1.83, fim do arquivo): a fila do "✅ Feito" da notificação do
 *   APK, que entra no log em qualquer tela que carregue este arquivo.
 * ===================================================================== */

// A key é gravada em tasks[].difficulty e log[].difficulty: não renomeie.
const ROUTINE_DIFFICULTIES = {
  easy: { icon: "☕", name: "Fácil", tag: "Café com leite", xp: 10 },
  medium: { icon: "😐", name: "Médio", tag: "Não fez mais que sua obrigação", xp: 25 },
  hard: { icon: "🧘", name: "Difícil", tag: "Monge tibetano da proatividade", xp: 60 },
};
const ROUTINE_XP_DAY_CAP = 250; // teto de XP de rotina por dia
const ROUTINE_SITUATIONAL_PER_DAY = 3; // "quando acontecer": no máximo 3 por dia valem XP
const ROUTINE_WEEK_CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"]; // Date.getDay()

function routineIsIso(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
}

function routineAddDays(iso, days) { return tobaAddDays(iso, days); } // v2.21: conta única no toba-common

// 90 -> "1h30", 60 -> "1h", 45 -> "45 min"
function routineFormatMinutes(minutes) {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

function routineDifficulty(key) {
  return ROUTINE_DIFFICULTIES[key] || ROUTINE_DIFFICULTIES.easy;
}

// A tarefa cai neste dia? Situacional nunca "cai" (é quando acontecer).
function isRoutineTaskDue(task, iso) {
  if (!task || !routineIsIso(iso)) return false;
  if (routineIsIso(task.createdAt) && iso < task.createdAt) return false;
  if (routineIsIso(task.archivedAt) && iso >= task.archivedAt) return false;
  const rec = task.recurrence || {};
  if (rec.type === "daily") return true;
  const date = new Date(`${iso}T12:00:00`);
  if (rec.type === "weekly") return Array.isArray(rec.days) && rec.days.includes(ROUTINE_WEEK_CODES[date.getDay()]);
  if (rec.type === "monthly") {
    const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    return date.getDate() === Math.min(Number(rec.monthDay) || 1, last); // dia 31 em mês curto = último dia
  }
  return false;
}

function isRoutineScheduled(task) {
  return task && task.recurrence && task.recurrence.type !== "situational";
}

// Não fez no dia: vira atrasada (padrão) ou expira (ex: dormir na hora).
// Expirada só some das atrasadas; o XP e o streak seguem a mesma regra.
function routineCarriesOver(task) {
  return !task || task.carryOver !== false;
}

// "taskId|AAAA-MM-DD" das ocorrências feitas
function routineDoneKeys(log) {
  return new Set((log || []).map((entry) => `${entry.taskId}|${entry.date}`));
}

// "taskId|AAAA-MM-DD" das atrasadas descartadas (desde v1.47)
function routineSkippedKeys(db) {
  return new Set((Array.isArray(db?.skipped) ? db.skipped : []).map((k) => `${k.taskId}|${k.date}`));
}

const ROUTINE_OVERDUE_DAYS = 7; // atrasada fica na lista por 7 dias

/* Situação de uma ocorrência (tarefa com agenda, num dia em que ela cai):
 * "done" feita · "skipped" deixada pra lá · "today" hoje, aberta
 * "overdue" atrasada (ainda dá pra fazer) · "expired" não passa pro dia
 * seguinte e o dia acabou · "missed" ficou atrasada mais de 7 dias. */
function routineOccurrenceStatus(task, day, doneKeys, skippedKeys, today) {
  const key = `${task.id}|${day}`;
  if (doneKeys.has(key)) return "done";
  if (skippedKeys.has(key)) return "skipped";
  if (day >= today) return "today";
  if (!routineCarriesOver(task)) return "expired";
  return day >= routineAddDays(today, -ROUTINE_OVERDUE_DAYS) ? "overdue" : "missed";
}

// Streak de uma tarefa com agenda: ocorrências seguidas feitas (atrasada
// também conta). A de hoje ainda aberta não quebra.
function calcRoutineTaskStreak(task, doneKeys, today) {
  const result = { current: 0, best: 0, done: 0, runs: [] };
  if (!isRoutineScheduled(task) || !routineIsIso(task.createdAt)) return result;
  let run = 0;
  for (let day = task.createdAt; day <= today; day = routineAddDays(day, 1)) {
    if (!isRoutineTaskDue(task, day)) continue;
    if (doneKeys.has(`${task.id}|${day}`)) {
      run += 1;
      result.done += 1;
      result.runs.push({ date: day, length: run });
      result.best = Math.max(result.best, run);
    } else if (day !== today) {
      run = 0;
    }
  }
  result.current = run;
  return result;
}

function routineIsLate(entry) {
  const doneDay = toIsoDate(new Date(Number(entry.doneAt) || 0));
  return Number(entry.doneAt) > 0 && doneDay > entry.date;
}

/* Tudo que o perfil do jogador precisa, em ordem de data:
 * events: XP de cada tarefa feita; facts: números acumulados para as
 * conquistas da rotina (o toba-player confere a cada data). */
function calcRoutinePlayer(data, today) {
  const db = data && typeof data === "object" ? data : {};
  const tasks = Array.isArray(db.tasks) ? db.tasks.filter((t) => t && t.id) : [];
  const byId = Object.fromEntries(tasks.map((t) => [String(t.id), t]));
  const log = (Array.isArray(db.log) ? db.log : [])
    .filter((e) => e && byId[String(e.taskId)] && routineIsIso(e.date) && e.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date) || (Number(a.doneAt) || 0) - (Number(b.doneAt) || 0));
  const events = [];
  const facts = []; // { date, add: { tasks?, hard?, perfect? }, seq?: { len, sleep } }
  const dayXp = {};
  const situationalCount = {};

  log.forEach((entry) => {
    const task = byId[String(entry.taskId)];
    const diff = routineDifficulty(entry.difficulty || task.difficulty);
    const late = routineIsLate(entry);
    let xp = late ? Math.round(diff.xp / 2) : diff.xp;
    if (!isRoutineScheduled(task)) {
      const key = `${task.id}|${entry.date}`;
      situationalCount[key] = (situationalCount[key] || 0) + 1;
      if (situationalCount[key] > ROUTINE_SITUATIONAL_PER_DAY) xp = 0;
    }
    const used = dayXp[entry.date] || 0;
    const granted = Math.max(0, Math.min(xp, ROUTINE_XP_DAY_CAP - used));
    dayXp[entry.date] = used + granted;
    events.push({ date: entry.date, kind: "task", xp: granted, icon: task.emoji || "✅", label: `${task.name || "Tarefa"}${late ? " (atrasada)" : ""}`, capped: granted < xp });
    facts.push({ date: entry.date, add: { tasks: 1, hard: entry.difficulty === "hard" ? 1 : 0 } });
  });

  // Task (não rotineira, desde v1.42): cada sessão feita vale pela duração,
  // fora do teto diário da rotina. Conta no dia em que foi marcada.
  (Array.isArray(db.oneoffs) ? db.oneoffs : []).forEach((oneoff) => {
    if (!oneoff || !oneoff.id) return;
    (Array.isArray(oneoff.sessions) ? oneoff.sessions : []).forEach((session) => {
      if (!session || !Number(session.doneAt)) return;
      const date = toIsoDate(new Date(Number(session.doneAt)));
      if (date > today) return;
      events.push({ date, kind: "oneoff", xp: routineOneoffXp(session.minutes), icon: oneoff.emoji || "🛠️", label: `${oneoff.name || "Task"} (${routineFormatMinutes(session.minutes)})` });
    });
    if (Number(oneoff.doneAt)) {
      const date = toIsoDate(new Date(Number(oneoff.doneAt)));
      if (date <= today) facts.push({ date, add: { oneoffs: 1, bigOneoff: (Number(oneoff.minutes) || 0) >= ROUTINE_ONEOFF_BIG ? 1 : 0 } });
    }
  });

  // Sequências por tarefa (7, 30, 100 seguidas) e "sono" (tarefa de dormir)
  const doneKeys = routineDoneKeys(log);
  const sleepy = /dorm|sono|deitar|😴|🛌|🛏/i;
  tasks.forEach((task) => {
    const streak = calcRoutineTaskStreak(task, doneKeys, today);
    const isSleep = sleepy.test(`${task.name || ""} ${task.emoji || ""}`);
    streak.runs.forEach((r) => facts.push({ date: r.date, seq: { len: r.length, sleep: isSleep } }));
  });

  // Dia perfeito: pelo menos 2 tarefas com agenda no dia, todas feitas NO dia
  const onTime = new Set(log.filter((e) => !routineIsLate(e)).map((e) => `${e.taskId}|${e.date}`));
  const firstDay = tasks.filter((t) => routineIsIso(t.createdAt)).map((t) => t.createdAt).sort()[0];
  if (firstDay) {
    for (let day = firstDay; day <= today; day = routineAddDays(day, 1)) {
      const due = tasks.filter((t) => isRoutineTaskDue(t, day));
      if (due.length >= 2 && due.every((t) => onTime.has(`${t.id}|${day}`))) facts.push({ date: day, add: { perfect: 1 } });
    }
  }

  facts.sort((a, b) => a.date.localeCompare(b.date));
  const stats = { routineTasks: 0, routineHard: 0, routineBestSeq: 0, routineSleepSeq: 0, routinePerfect: 0, routineOneoffs: 0, routineBigOneoff: 0 };
  const timeline = facts.map((fact) => {
    if (fact.add) {
      stats.routineTasks += fact.add.tasks || 0;
      stats.routineHard += fact.add.hard || 0;
      stats.routinePerfect += fact.add.perfect || 0;
      stats.routineOneoffs += fact.add.oneoffs || 0;
      stats.routineBigOneoff += fact.add.bigOneoff || 0;
    }
    if (fact.seq) {
      stats.routineBestSeq = Math.max(stats.routineBestSeq, fact.seq.len);
      if (fact.seq.sleep) stats.routineSleepSeq = Math.max(stats.routineSleepSeq, fact.seq.len);
    }
    return { date: fact.date, stats: { ...stats } };
  });
  return { events, timeline, stats };
}

// 💧 A rega do Garden como tarefa do dia (v2.85, gardenTask). Página sem o garden-metrics.js = sem ela.
const GARDEN_TASK_ID = "garden-water"; // o mesmo do aviso de rega no Android: nunca mudar
function routineGardenTask(db, day, today = toIsoDate()) {
  return typeof gardenTask === "function" ? gardenTask(db, day, today) : null;
}

// Resumo do dia para o portal e para a tela da rotina.
function calcRoutineToday(data, today = toIsoDate()) {
  const db = data && typeof data === "object" ? data : {};
  const tasks = (Array.isArray(db.tasks) ? db.tasks : []).filter((t) => t && t.id && !t.archivedAt);
  const doneKeys = routineDoneKeys(db.log);
  const skippedKeys = routineSkippedKeys(db);
  const due = tasks.filter((t) => isRoutineTaskDue(t, today));
  const done = due.filter((t) => doneKeys.has(`${t.id}|${today}`));
  let overdue = 0;
  for (let i = 1; i <= ROUTINE_OVERDUE_DAYS; i++) {
    const day = routineAddDays(today, -i);
    overdue += tasks.filter((t) => isRoutineTaskDue(t, day)
      && routineOccurrenceStatus(t, day, doneKeys, skippedKeys, today) === "overdue").length;
  }
  const water = routineGardenTask(db, today, today); // 💧 v2.85
  return { total: due.length + (water ? 1 : 0), done: done.length + (water && water.done ? 1 : 0), overdue, tasks: tasks.length + (water ? 1 : 0) };
}

// Tarefas que caem hoje, na ordem da tela da Rotina (horário, depois nome),
// com feita ou não. Lista do card do portal (desde v1.48).
function calcRoutineTodayList(data, today = toIsoDate()) {
  const db = data && typeof data === "object" ? data : {};
  const doneKeys = routineDoneKeys(db.log);
  const water = routineGardenTask(db, today); // o launcher pede dia futuro: "hoje" é o de verdade
  return [...(water ? [water] : []), ...(Array.isArray(db.tasks) ? db.tasks : []).filter((t) => t && t.id && !t.archivedAt && isRoutineTaskDue(t, today))]
    .sort((a, b) => String(a.time || "99:99").localeCompare(String(b.time || "99:99")) || String(a.name || "").localeCompare(String(b.name || "")))
    .map((t) => ({ id: String(t.id), name: String(t.name || "Tarefa"), emoji: String(t.emoji || "✅"), time: t.time || "", difficulty: t.difficulty, done: t === water ? water.done : doneKeys.has(`${t.id}|${today}`) }));
}

// Atrasadas que ainda dá pra fazer (mesma regra da tela da Rotina: últimos
// 7 dias, a mais recente primeiro; deixada pra lá e expirada ficam de fora).
// Widget ✅ Tarefas de hoje da home (desde v2.46). ago = dias de atraso.
function calcRoutineOverdueList(data, today = toIsoDate()) {
  const db = data && typeof data === "object" ? data : {};
  const tasks = (Array.isArray(db.tasks) ? db.tasks : [])
    .filter((t) => t && t.id && !t.archivedAt)
    .sort((a, b) => String(a.time || "99:99").localeCompare(String(b.time || "99:99")) || String(a.name || "").localeCompare(String(b.name || "")));
  const doneKeys = routineDoneKeys(db.log);
  const skippedKeys = routineSkippedKeys(db);
  const list = [];
  for (let i = 1; i <= ROUTINE_OVERDUE_DAYS; i++) {
    const day = routineAddDays(today, -i);
    tasks.forEach((t) => {
      if (isRoutineTaskDue(t, day) && routineOccurrenceStatus(t, day, doneKeys, skippedKeys, today) === "overdue") {
        list.push({ id: String(t.id), name: String(t.name || "Tarefa"), emoji: String(t.emoji || "✅"), difficulty: t.difficulty, date: day, ago: i });
      }
    });
  }
  return list;
}

/* Números do card do Routine no portal (desde v1.43): mesma regra das telas
 * (calcRoutineToday, calcRoutineDayLoad, routineOneoffStatus, calcRoutinePlayer). */
function calcRoutineSummary(data, now = new Date()) {
  const db = data && typeof data === "object" ? data : {};
  const today = toIsoDate(now);
  const month = today.slice(0, 7);
  const monday = routineAddDays(today, -((now.getDay() + 6) % 7));
  const sunday = routineAddDays(monday, 6);
  const tomorrow = routineAddDays(today, 1);
  const tasks = (Array.isArray(db.tasks) ? db.tasks : []).filter((t) => t && t.id && !t.archivedAt);
  const log = (Array.isArray(db.log) ? db.log : []).filter((e) => e && routineIsIso(e.date) && e.date <= today);
  const oneoffs = routineOneoffsOf(db).filter((o) => !o.archivedAt);

  let freeWeek = 0;
  for (let day = today; day <= sunday; day = routineAddDays(day, 1)) freeWeek += calcRoutineDayLoad(db, day, { now }).free;

  let monthSessions = 0;
  oneoffs.forEach((o) => (o.sessions || []).forEach((s) => {
    if (s && Number(s.doneAt) && toIsoDate(new Date(Number(s.doneAt))).startsWith(month)) monthSessions += 1;
  }));
  const open = oneoffs.filter((o) => !o.doneAt);

  const doneKeys = routineDoneKeys(log);
  let streak = { len: 0, name: "", emoji: "" };
  tasks.forEach((task) => {
    const run = calcRoutineTaskStreak(task, doneKeys, today).current;
    if (run > streak.len) streak = { len: run, name: task.name || "Tarefa", emoji: task.emoji || "✅" };
  });

  const monthXp = calcRoutinePlayer(db, today).events
    .filter((e) => e.date.startsWith(month))
    .reduce((sum, e) => sum + (Number(e.xp) || 0), 0);

  return {
    today: calcRoutineToday(db, today),
    freeToday: calcRoutineDayLoad(db, today, { now }).free,
    freeWeek,
    weekDaysLeft: Math.round((new Date(`${sunday}T12:00:00`) - new Date(`${today}T12:00:00`)) / 86400000) + 1,
    weekDone: log.filter((e) => e.date >= monday).length,
    monthDone: log.filter((e) => e.date.startsWith(month)).length,
    monthSessions,
    monthXp,
    tomorrow: tasks.filter((t) => isRoutineTaskDue(t, tomorrow)).length
      + open.filter((o) => (o.sessions || []).some((s) => s.date === tomorrow && !s.doneAt)).length,
    oneoffsOpen: open.length,
    oneoffsToday: open.filter((o) => (o.sessions || []).some((s) => s.date === today && !s.doneAt)).length,
    oneoffsQueue: open.filter((o) => routineOneoffStatus(o, today).toPlan > 0).length,
    streak,
    isEmpty: !tasks.length && !oneoffs.length,
  };
}

/* =====================================================================
 * Task (tarefas não rotineiras) e Meu dia fixo (desde v1.42)
 * Tudo puro: recebe o banco e devolve números. Nada é gravado aqui.
 * ===================================================================== */

// XP de uma sessão de task feita: 20 XP por hora, mínimo 15, teto 150.
// Fora do teto diário da rotina (pintar o quarto tem que valer a pena).
const ROUTINE_ONEOFF_XP = { perHour: 20, min: 15, max: 150 };
const ROUTINE_ONEOFF_BIG = 240; // task de 4 h ou mais = "Pedreiro de fim de semana"
const ROUTINE_PLAN_DAYS = 14; // a sugestão olha os próximos 14 dias
const ROUTINE_PLAN_FAR = 42; // não coube em 14 dias: olha até aqui (v3.15)
// Sem "duração" a tarefa da rotina ocupa isso do dia (pela dificuldade)
const ROUTINE_DEFAULT_MINUTES = { easy: 15, medium: 30, hard: 60 };

// Palpites do Toba pela palavra do nome, sem acento (minutos). O 1º que casar vale.
const ROUTINE_ONEOFF_GUESSES = [
  { match: /\b(marmita|congela)/, emoji: "🍱", minutes: 180, heavy: true },
  { match: /\b(desenh|aquarela|pintura\b|quadro)/, emoji: "🎨", minutes: 120, split: true },
  { match: /\bpint/, emoji: "🎨", minutes: 360, heavy: true },
  { match: /\b(privada|descarga|vaso sanitario|entup)/, emoji: "🚽", minutes: 90 },
  { match: /\b(torneira|chuveiro|consert|lampada|tomada\b)|\barrum\w* .*\b(porta|gaveta)/, emoji: "🔧", minutes: 90 },
  { match: /\bmudanca/, emoji: "📦", minutes: 240, heavy: true },
  { match: /\bfaxin|\b(organiz|arrum)\w* .*\b(guarda|armario|quarto)|\blimp\w* .*geral/, emoji: "🧹", minutes: 240, heavy: true },
  { match: /\b(livro|ler|leitura)\b/, emoji: "📚", minutes: 480, split: true },
  { match: /\b(movel|moveis|montar|estante|prateleira)\b/, emoji: "🪑", minutes: 120, heavy: true },
  { match: /\b(curso|estudar|aulas?|prova)\b/, emoji: "✏️", minutes: 300, split: true },
  { match: /\b(mercado|compras|feira)\b/, emoji: "🛒", minutes: 90 },
  { match: /\b(medic[oa]|dentista|exames?|consulta)\b/, emoji: "🩺", minutes: 120 },
  { match: /\bcarro\b/, emoji: "🚗", minutes: 90 },
  { match: /\b(jardim|grama|horta|vasos?|plantar)\b/, emoji: "🪴", minutes: 120, heavy: true },
  { match: /\blimp/, emoji: "🧹", minutes: 60 },
  { match: /\broupas?\b/, emoji: "🧺", minutes: 60 },
];

const routinePlain = (text) => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/-feira/g, "");

function routineGuessOneoff(name) {
  const plain = routinePlain(name);
  const hit = ROUTINE_ONEOFF_GUESSES.find((g) => g.match.test(plain));
  return hit ? { emoji: hit.emoji, minutes: hit.minutes, heavy: Boolean(hit.heavy), split: Boolean(hit.split) } : null;
}

function routineOneoffXp(minutes) {
  const raw = Math.round(((Number(minutes) || 0) / 60) * ROUTINE_ONEOFF_XP.perHour);
  return Math.min(ROUTINE_ONEOFF_XP.max, Math.max(ROUTINE_ONEOFF_XP.min, raw));
}

function routineTimeToMin(hhmm) {
  const m = /^(\d{2}):(\d{2})$/.exec(String(hhmm || ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

// Duração de um bloco "HH:MM → HH:MM" (passa da meia-noite = soma 24 h)
function routineSpan(start, end) {
  const a = routineTimeToMin(start);
  const b = routineTimeToMin(end);
  if (a === null || b === null) return 0;
  return b > a ? b - a : b + 1440 - a;
}

function routineBlockMinutes(block) {
  if (!block) return 0;
  if (block.kind === "commute") return Math.max(0, Number(block.minutes) || 0);
  return routineSpan(block.start, block.end);
}

function routineWeekCode(iso) {
  return ROUTINE_WEEK_CODES[new Date(`${iso}T12:00:00`).getDay()];
}

// Dia fixo com padrão (bancos sem dayPlan usam isso só para a conta)
function routineDayPlan(db) {
  const plan = db && db.dayPlan && typeof db.dayPlan === "object" ? db.dayPlan : {};
  const blocks = Array.isArray(plan.blocks) ? plan.blocks.filter((b) => b && typeof b === "object") : routineDefaultBlocks();
  const breathing = Number.isFinite(Number(plan.breathing)) ? Math.max(0, Number(plan.breathing)) : 90;
  return { blocks, breathing, configured: plan.configured === true, holidaysOff: plan.holidaysOff === true };
}

/* Feriado nacional em que a pessoa folga (v3.15, dayPlan.holidaysOff; ausente = trabalha).
 * Precisa do routine-dates.js na página; ponto facultativo não conta. */
function routineHolidayOff(plan, iso) {
  if (!plan.holidaysOff || typeof calendarHoliday !== "function") return null;
  const holiday = calendarHoliday(iso);
  return holiday && !holiday.optional ? holiday : null;
}

// Os blocos que valem nesse dia (feriado de folga tira trabalho e transporte)
function routineBlocksOn(plan, iso) {
  const code = routineWeekCode(iso);
  const off = routineHolidayOff(plan, iso);
  return plan.blocks.filter((b) => Array.isArray(b.days) && b.days.includes(code) && !(off && (b.kind === "work" || b.kind === "commute")));
}

function routineDefaultBlocks() {
  return [
    { id: "sleep", kind: "sleep", name: "Sono", emoji: "😴", days: ["MO", "TU", "WE", "TH", "FR", "SA", "SU"], start: "23:30", end: "07:00" },
    { id: "work", kind: "work", name: "Trabalho", emoji: "💼", days: ["MO", "TU", "WE", "TH", "FR"], start: "09:00", end: "18:00" },
    { id: "commute", kind: "commute", name: "Transporte", emoji: "🚌", days: ["MO", "TU", "WE", "TH", "FR"], minutes: 60 },
  ];
}

function routineTaskMinutes(task) {
  if (task && task.minutes === 0) return 0; // desde v1.45: tarefa que não ocupa tempo (dormir às 23h)
  const own = Number(task && task.minutes);
  if (own > 0) return own;
  return ROUTINE_DEFAULT_MINUTES[task && task.difficulty] || 15;
}

function routineOneoffsOf(db) {
  return (db && Array.isArray(db.oneoffs) ? db.oneoffs : []).filter((o) => o && o.id);
}

/* Situação de uma task: quanto já foi feito, o que está agendado (hoje em
 * diante), o que furou (dia passou sem marcar) e quanto falta agendar. */
function routineOneoffStatus(oneoff, today) {
  const sessions = Array.isArray(oneoff.sessions) ? oneoff.sessions : [];
  const total = Math.max(0, Number(oneoff.minutes) || 0);
  const doneMin = sessions.filter((s) => s.doneAt).reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);
  const planned = sessions.filter((s) => !s.doneAt && routineIsIso(s.date) && s.date >= today);
  const missed = sessions.filter((s) => !s.doneAt && routineIsIso(s.date) && s.date < today);
  const plannedMin = planned.reduce((sum, s) => sum + (Number(s.minutes) || 0), 0);
  const finished = Boolean(oneoff.doneAt);
  const toPlan = finished ? 0 : Math.max(0, total - doneMin - plannedMin);
  let state = "queue";
  if (finished) state = "done";
  else if (!toPlan && planned.length) state = "planned";
  return { total, doneMin, planned, missed, plannedMin, toPlan, state, ratio: total ? Math.min(1, doneMin / total) : 0 };
}

/* Quanto o dia está ocupado e quanto sobra livre (minutos).
 * options.skipOneoff: id da task que está sendo agendada (não conta ela).
 * options.now: Date (só para hoje: o que já passou do dia não está livre). */
function calcRoutineDayLoad(db, iso, options = {}) {
  const plan = routineDayPlan(db);
  const code = routineWeekCode(iso);
  const items = [];
  const dayBlocks = routineBlocksOn(plan, iso);
  dayBlocks.forEach((block) => {
    const minutes = routineBlockMinutes(block);
    if (minutes > 0) items.push({ kind: block.kind, emoji: block.emoji || "📌", name: block.name || "Bloco", minutes });
  });
  const fixed = items.reduce((sum, i) => sum + i.minutes, 0);

  const tasks = (db && Array.isArray(db.tasks) ? db.tasks : []).filter((t) => t && t.id && !t.archivedAt);
  const routine = tasks.filter((t) => isRoutineTaskDue(t, iso)).reduce((sum, t) => sum + routineTaskMinutes(t), 0);

  const oneoffList = [];
  routineOneoffsOf(db).forEach((o) => {
    if (o.archivedAt || String(o.id) === String(options.skipOneoff || "")) return;
    (o.sessions || []).forEach((s) => {
      if (s.date === iso) oneoffList.push({ id: o.id, emoji: o.emoji, name: o.name, minutes: Number(s.minutes) || 0, done: Boolean(s.doneAt) });
    });
  });
  const oneoffs = oneoffList.reduce((sum, s) => sum + s.minutes, 0);

  // Calendar (v1.49): evento com hora ocupa o pedaço dele; dia inteiro só pesa se for "dia tomado"
  const eventList = routineEventsOn(db, iso).map((slot) => ({
    id: slot.event.id, emoji: slot.event.emoji || "📅", name: slot.event.name || "Evento", allDay: slot.allDay,
    busy: slot.allDay && slot.event.busy === true, start: slot.start, end: slot.end, minutes: slot.allDay ? 0 : slot.end - slot.start,
  }));
  const events = eventList.reduce((sum, e) => sum + e.minutes, 0);
  const busyDay = eventList.some((e) => e.busy);

  let free = 1440 - fixed - routine - oneoffs - events - plan.breathing;
  // Hoje: o que já passou não volta. Livre = até a hora de dormir (ou meia-noite),
  // tirando o trabalho/transporte que ainda falta.
  const now = options.now instanceof Date ? options.now : null;
  if (now && iso === toIsoDate(now)) {
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const sleep = dayBlocks.find((b) => b.kind === "sleep");
    let end = 1440;
    const sleepStart = sleep ? routineTimeToMin(sleep.start) : null;
    if (sleepStart !== null && sleepStart > 12 * 60) end = sleepStart;
    let left = Math.max(0, end - nowMin);
    dayBlocks.forEach((block) => {
      if (block.kind === "sleep" || block.kind === "commute") return;
      const a = routineTimeToMin(block.start);
      const b = routineTimeToMin(block.end);
      if (a === null || b === null || b <= a) return;
      left -= Math.max(0, Math.min(b, end) - Math.max(a, nowMin));
    });
    const work = dayBlocks.find((b) => b.kind === "work");
    const workEnd = work ? routineTimeToMin(work.end) : null;
    if (workEnd !== null && nowMin < workEnd) {
      left -= dayBlocks.filter((b) => b.kind === "commute").reduce((sum, b) => sum + routineBlockMinutes(b), 0);
    }
    const doneKeys = routineDoneKeys(db && db.log);
    left -= tasks.filter((t) => isRoutineTaskDue(t, iso) && !doneKeys.has(`${t.id}|${iso}`)).reduce((sum, t) => sum + routineTaskMinutes(t), 0);
    left -= oneoffList.filter((s) => !s.done).reduce((sum, s) => sum + s.minutes, 0);
    left -= eventList.filter((e) => !e.allDay).reduce((sum, e) => sum + Math.max(0, Math.min(e.end, end) - Math.max(e.start, nowMin)), 0);
    free = Math.min(free, left - Math.min(plan.breathing, Math.max(0, left) / 3));
  }
  if (busyDay) free = 0; // dia tomado (cirurgia, viagem): nada de task
  const hasWork = items.some((i) => i.kind === "work");
  const weekend = code === "SA" || code === "SU";
  return { date: iso, items, fixed, routine, oneoffs, oneoffList, events, eventList, busyDay, breathing: plan.breathing, free: Math.max(0, Math.round(free)), hasWork, weekend };
}

/* Sugestão do Toba: os melhores dias para encaixar o que falta da task.
 * Inteira (não quebra): devolve até 3 dias onde cabe, do melhor pro pior;
 * se não cabe em nenhum, devolve os dias mais livres com fits = false.
 * Quebrável: devolve um plano de sessões (1 h nos dias de trabalho, até 3 h
 * nos de folga) até completar. */
/* Dia preferido da task (desde v1.45): "any" tanto faz, "weekend" fim de
 * semana/folga, "weekday" durante a semana. Task antiga sem `when` usa o
 * heavy (pesada = melhor na folga). */
const ROUTINE_ONEOFF_WHEN = {
  any: { icon: "🎲", name: "Tanto faz" },
  weekend: { icon: "🛋️", name: "Fim de semana / folga" },
  weekday: { icon: "💼", name: "Durante a semana" },
};

function routineOneoffWhen(oneoff) {
  const when = oneoff && oneoff.when;
  if (ROUTINE_ONEOFF_WHEN[when]) return when;
  return oneoff && oneoff.heavy ? "weekend" : "any";
}

// Não coube em 14 dias e o prazo deixa? Olha mais pra frente (v3.15)
function suggestRoutineOneoff(db, oneoff, options = {}) {
  const near = suggestRoutineOneoffIn(db, oneoff, options, ROUTINE_PLAN_DAYS);
  if (near.mode === "none" || near.fits) return near;
  const far = suggestRoutineOneoffIn(db, oneoff, options, ROUTINE_PLAN_FAR);
  return far.fits || far.mode === "split" ? far : near;
}

function suggestRoutineOneoffIn(db, oneoff, options, span) {
  const now = options.now instanceof Date ? options.now : new Date();
  const today = toIsoDate(now);
  const status = routineOneoffStatus(oneoff, today);
  const need = Math.max(0, options.minutes || status.toPlan);
  const lastDay = routineIsIso(oneoff.deadline) && oneoff.deadline >= today
    ? [routineAddDays(today, span - 1), oneoff.deadline].sort()[0]
    : routineAddDays(today, span - 1);
  const when = routineOneoffWhen(oneoff);
  const days = [];
  for (let day = today; day <= lastDay; day = routineAddDays(day, 1)) {
    const load = calcRoutineDayLoad(db, day, { skipOneoff: oneoff.id, now });
    const ownToday = (oneoff.sessions || []).some((s) => s.date === day && !s.doneAt);
    const ahead = days.length;
    // Folga além do que precisa (+2 h) não conta ponto: cabendo igual, o dia mais perto ganha (v3.15)
    let score = Math.min(load.free, need + 120) / 60 - ahead * 0.15;
    const easyDay = load.weekend || !load.hasWork;
    // Dia preferido (v1.45) vem antes de tudo; os outros só completam a lista
    const preferred = when === "weekend" ? easyDay : when === "weekday" ? !load.weekend : true;
    if (load.oneoffList.some((s) => !s.done)) score -= 3; // não empilhar task
    if (day === today) score -= 1; // hoje só se for o melhor mesmo
    days.push({ date: day, free: load.free, load, score, ownToday, easyDay, preferred });
  }
  if (!need) return { need, mode: "none", options: [], days };

  if (!oneoff.split) {
    // Cabe no dia preferido? Esses primeiro (por nota); o resto completa.
    const fit = days.filter((d) => d.free >= need)
      .sort((a, b) => Number(b.preferred) - Number(a.preferred) || b.score - a.score);
    // Sem lugar: os dias mais livres, menos os tomados por evento (v1.49)
    const picks = (fit.length ? fit : days.filter((d) => !d.load.busyDay).sort((a, b) => b.free - a.free)).slice(0, 3);
    return {
      need,
      mode: "whole",
      fits: fit.length > 0,
      options: picks.map((d) => ({ date: d.date, minutes: need, free: d.free, fits: d.free >= need, tight: d.free - need < 60, easyDay: d.easyDay, load: d.load })),
      days,
    };
  }

  // Quebrável: 1 sessão por dia, em ordem de data, nos dias que têm espaço.
  // 1ª passada pula dia que já tem outra task; só usa eles se faltar.
  // Com dia preferido, as passadas nos dias preferidos vêm antes.
  const chunk = Math.max(30, Number(oneoff.chunk) || 60);
  const picked = {};
  let left = need;
  const passes = when === "any"
    ? [[false, false], [true, false]]
    : [[false, true], [true, true], [false, false], [true, false]];
  passes.forEach(([allowBusy, onlyPreferred]) => {
    days.forEach((d) => {
      if (left <= 0 || picked[d.date] || d.ownToday) return; // já tem um pedaço dela nesse dia (v3.15)
      if (onlyPreferred && !d.preferred) return;
      if (!allowBusy && d.load.oneoffList.some((s) => !s.done)) return;
      const cap = d.easyDay ? chunk * 3 : chunk;
      const room = Math.floor(Math.min(cap, d.free) / 15) * 15;
      if (room < 30) return;
      const minutes = Math.min(left, room);
      picked[d.date] = { date: d.date, minutes, free: d.free, easyDay: d.easyDay };
      left -= minutes;
    });
  });
  const sessions = Object.values(picked).sort((a, b) => a.date.localeCompare(b.date));
  return { need, mode: "split", fits: left <= 0, missing: Math.max(0, left), options: sessions, days };
}

/* Calendar (desde v1.49): eventos com dia marcado (cirurgia, churrasco,
 * viagem). Não é rotina (não repete) nem task (não precisa achar dia).
 * - Com hora (time + end): ocupa esse pedaço do dia. end vazio = 1 h;
 *   end antes do time = passa da meia-noite (festa até 2h pinta o dia
 *   seguinte até 02h).
 * - Dia inteiro (time ""): faixa do topo da Agenda; pode durar vários dias
 *   (date até endDate). busy = dia tomado: livre 0 e a Task não sugere.
 * - yearly (v3.12, opcional): cai todo ano no mesmo dia (aniversário). O banco
 *   guarda uma vez só; routineEventsOn e routineUpcomingEvents devolvem a vez
 *   certa (cópia com a data daquele ano e o mesmo id).
 * Só cálculo, nada gravado. */
const ROUTINE_EVENT_DEFAULT_MINUTES = 60;
const ROUTINE_EVENT_REMIND_EVE = "20:00"; // aviso na véspera
const ROUTINE_EVENT_REMIND_MORNING = "08:00"; // dia inteiro: aviso no dia
const ROUTINE_EVENT_REMIND_BEFORE = 60; // com hora: aviso 1 h antes

// Chute do emoji pelo nome (e se costuma tomar o dia inteiro)
const ROUTINE_EVENT_GUESSES = [
  { match: /cirurgi|opera[cç][aã]o|interna[cç]/i, emoji: "🏥", busy: true },
  { match: /mudan[cç]a/i, emoji: "📦", busy: true },
  { match: /viag|viaj|\bvoo\b|aeroporto|praia|\btrip\b/i, emoji: "✈️", busy: true },
  { match: /dentist|\bdentes?\b|\bcanal\b|aparelho/i, emoji: "🦷" },
  { match: /m[eé]dic|consulta|exame|check.?up|hospital|vacina/i, emoji: "🩺" },
  { match: /churras/i, emoji: "🍖" },
  { match: /anivers|\bniver|bday/i, emoji: "🎂", yearly: true },
  { match: /casament|noivad/i, emoji: "💍" },
  { match: /milena|namor|\bdate\b|jantar a dois/i, emoji: "💘" },
  { match: /\bshows?\b|festival|\brock/i, emoji: "🎸" },
  { match: /barbe|cabelo|\bcorte\b/i, emoji: "💈" },
  { match: /festa|balada|\brol[eê]/i, emoji: "🎉" },
  { match: /\bbar\b|cerveja|happy|chopp/i, emoji: "🍻" },
  { match: /reuni|entrevista|apresenta|evento da firma/i, emoji: "💼" },
  { match: /\bvet|\bgatos?\b|killua|\bgon\b/i, emoji: "🐱" },
  { match: /\bjogos?\b|futebol|est[aá]dio|pelada/i, emoji: "⚽" },
  { match: /cinema|filme/i, emoji: "🎬" },
  { match: /\bprova\b|vestibular|concurso/i, emoji: "📝" },
  { match: /corrida|maratona|trilha/i, emoji: "🏃" },
  { match: /oficina|revis[aã]o do carro|mec[aâ]nico/i, emoji: "🔧" },
  { match: /almo[cç]o|jantar|restaurante|pizza/i, emoji: "🍽️" },
  { match: /maracujeba/i, emoji: "🥭" },
];

function routineGuessEvent(name) {
  const text = String(name || "");
  return ROUTINE_EVENT_GUESSES.find((g) => g.match.test(text)) || null;
}

function routineEventsOf(db) {
  return (db && Array.isArray(db.events) ? db.events : []).filter((e) => e && e.id && routineIsIso(e.date));
}

function routineEventIsAllDay(event) {
  return routineTimeToMin(event && event.time) === null;
}

// Último dia do evento (dia inteiro pode durar vários; com hora é 1 dia só)
function routineEventLastDay(event) {
  if (!routineEventIsAllDay(event)) return event.date;
  return routineIsIso(event.endDate) && event.endDate > event.date ? event.endDate : event.date;
}

// Duração do evento com hora, em minutos (0 = dia inteiro)
function routineEventSpan(event) {
  const start = routineTimeToMin(event && event.time);
  if (start === null) return 0;
  const end = routineTimeToMin(event.end);
  if (end === null || end === start) return ROUTINE_EVENT_DEFAULT_MINUTES;
  return routineSpan(event.time, event.end);
}

// Quando acaba de verdade, em ms (dia inteiro: a meia-noite depois do último dia)
function routineEventEndAt(event) {
  if (routineEventIsAllDay(event)) return new Date(`${routineAddDays(routineEventLastDay(event), 1)}T00:00:00`).getTime();
  return new Date(`${event.date}T${event.time}:00`).getTime() + routineEventSpan(event) * 60000;
}

/* As vezes do evento que tocam no ano (v3.12). Sem yearly = ele mesmo. Todo ano =
 * a do ano pedido e a do ano anterior (viagem de réveillon passa pro ano novo).
 * 29/02 cai em 28/02 quando o ano não é bissexto. Nunca antes do dia marcado. */
function routineEventTimes(event, year) {
  if (event.yearly !== true) return [event];
  const length = Math.max(0, routineDayDiff(event.date, routineEventLastDay(event)));
  return [year - 1, year].map((y) => {
    const leap = new Date(y, 1, 29).getMonth() === 1;
    const date = `${y}-${event.date.slice(5) === "02-29" && !leap ? "02-28" : event.date.slice(5)}`;
    return { ...event, date, endDate: length ? routineAddDays(date, length) : "" };
  }).filter((time) => time.date >= event.date);
}

// "07h", "19h30"
function routineClock(minutes) {
  const total = ((Math.round(Number(minutes) || 0) % 1440) + 1440) % 1440;
  const h = String(Math.floor(total / 60)).padStart(2, "0");
  const m = total % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

// "07h–09h", "Dia inteiro", "Dia inteiro · até 08/11"
function routineEventWhen(event) {
  if (routineEventIsAllDay(event)) {
    const last = routineEventLastDay(event);
    return last === event.date ? "Dia inteiro" : `Dia inteiro · até ${last.slice(8, 10)}/${last.slice(5, 7)}`;
  }
  const start = routineTimeToMin(event.time);
  return `${routineClock(start)}–${routineClock(start + routineEventSpan(event))}`;
}

// Dias de a até b (b - a), contando pelo calendário
function routineDayDiff(a, b) {
  return Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);
}

/* O que cada evento ocupa num dia, em minutos do 00:00:
 * [{ event, allDay, start, end, fromYesterday?, toTomorrow? }] (dia inteiro = 0–1440). */
function routineEventsOn(db, iso) {
  const out = [];
  const yesterday = routineAddDays(iso, -1);
  routineEventsOf(db).flatMap((e) => routineEventTimes(e, Number(iso.slice(0, 4)))).forEach((event) => {
    if (routineEventIsAllDay(event)) {
      if (event.date <= iso && routineEventLastDay(event) >= iso) out.push({ event, allDay: true, start: 0, end: 1440 });
      return;
    }
    const start = routineTimeToMin(event.time);
    const end = start + routineEventSpan(event);
    if (event.date === iso) out.push({ event, allDay: false, start, end: Math.min(1440, end), toTomorrow: end > 1440 });
    else if (event.date === yesterday && end > 1440) out.push({ event, allDay: false, start: 0, end: end - 1440, fromYesterday: true });
  });
  return out.sort((a, b) => a.start - b.start || String(a.event.name).localeCompare(String(b.event.name)));
}

// Ordem de calendário: dia, depois dia inteiro primeiro, depois a hora
function routineEventSortKey(event) {
  return `${event.date} ${routineEventIsAllDay(event) ? "00:00" : event.time}`;
}

// Eventos que ainda não acabaram, do mais perto pro mais longe (todo ano = a próxima vez).
// Festa que passou da meia-noite segue na lista até a hora de acabar (v3.12).
function routineUpcomingEvents(db, now = new Date()) {
  const year = now.getFullYear();
  return routineEventsOf(db)
    .map((event) => {
      const times = event.yearly === true ? [...routineEventTimes(event, year), ...routineEventTimes(event, year + 1).slice(-1)] : [event];
      return times.find((time) => routineEventEndAt(time) > now.getTime()) || (event.yearly === true && event.date > toIsoDate(now) ? event : null);
    })
    .filter(Boolean)
    .sort((a, b) => routineEventSortKey(a).localeCompare(routineEventSortKey(b)));
}

// "hoje", "amanhã", "em 13 dias", "rolando" (dia inteiro de vários dias já começou)
function routineEventCountdown(event, today = toIsoDate()) {
  const diff = routineDayDiff(today, event.date);
  if (diff < 0) return routineEventLastDay(event) >= today ? "rolando agora" : diff === -1 ? "foi ontem" : `foi há ${-diff} dias`;
  if (diff === 0) return "hoje";
  if (diff === 1) return "amanhã";
  return `em ${diff} dias`;
}

/* Agenda do dia (desde v1.46): o que acontece em cada hora, pra visão de
 * calendário (TobaRoutine-Agenda.html). Minutos contados do 00:00 do dia.
 * - Dia fixo no horário. Bloco que passa da meia-noite aparece nos dois dias
 *   (o sono de seg 23h30–07h pinta seg 23h30–24h e ter 00h–07h).
 * - Transporte só tem minutos: metade antes do trabalho (ida), metade depois
 *   (volta). Dia sem trabalho = vai pra faixa "sem horário".
 * - Rotina com horário entra na hora, ocupando routineTaskMinutes (0 = só um
 *   risquinho). Rotina sem horário e sessão de task (que só tem dia) vão pra
 *   faixa "sem horário" do topo: o Toba não inventa hora que você não marcou.
 * - Evento do Calendar (v1.49): com hora entra em timed (kind "event"); dia
 *   inteiro vai em allDay (faixa de cima, antes do "sem horário").
 * Só cálculo, nada gravado. */
function calcRoutineDayAgenda(db, iso, today = toIsoDate()) {
  const plan = routineDayPlan(db);
  const todayBlocks = routineBlocksOn(plan, iso);
  const prevBlocks = routineBlocksOn(plan, routineAddDays(iso, -1));
  const blocks = [];
  const timed = [];
  const untimed = [];

  plan.blocks.forEach((block) => {
    if (block.kind === "commute") return;
    const a = routineTimeToMin(block.start);
    const b = routineTimeToMin(block.end);
    if (a === null || b === null || a === b) return;
    const base = { kind: block.kind, emoji: block.emoji || "📌", name: block.name || "Bloco", startAt: a, endAt: b };
    if (b > a) {
      if (todayBlocks.includes(block)) blocks.push({ ...base, start: a, end: b });
      return;
    }
    if (todayBlocks.includes(block)) blocks.push({ ...base, start: a, end: 1440, toTomorrow: true });
    if (prevBlocks.includes(block)) blocks.push({ ...base, start: 0, end: b, fromYesterday: true });
  });

  const work = blocks.filter((b) => b.kind === "work" && !b.fromYesterday).sort((x, y) => x.start - y.start)[0];
  todayBlocks.filter((b) => b.kind === "commute").forEach((block) => {
    const minutes = routineBlockMinutes(block);
    if (!minutes) return;
    const base = { kind: "commute", emoji: block.emoji || "🚌", name: block.name || "Transporte" };
    if (!work) {
      untimed.push({ ...base, minutes });
      return;
    }
    const half = Math.round(minutes / 2);
    blocks.push({ ...base, leg: "ida", start: Math.max(0, work.start - half), end: work.start });
    if (work.end < 1440) blocks.push({ ...base, leg: "volta", start: work.end, end: Math.min(1440, work.end + minutes - half) });
  });
  blocks.sort((x, y) => x.start - y.start);

  const sleeps = blocks.filter((b) => b.kind === "sleep");
  const wake = sleeps.filter((b) => b.end < 1440 && b.end <= 14 * 60).sort((x, y) => x.end - y.end)[0];
  const sleep = sleeps.filter((b) => b.start > 0 && b.start >= 12 * 60).sort((x, y) => y.start - x.start)[0];

  const doneKeys = routineDoneKeys(db && db.log);
  const skippedKeys = routineSkippedKeys(db);
  const tasks = (db && Array.isArray(db.tasks) ? db.tasks : []).filter((t) => t && t.id && isRoutineTaskDue(t, iso));
  tasks.forEach((task) => {
    const minutes = routineTaskMinutes(task);
    const done = doneKeys.has(`${task.id}|${iso}`);
    const skipped = !done && skippedKeys.has(`${task.id}|${iso}`); // deixada pra lá (v1.47)
    const item = { kind: "routine", id: task.id, emoji: task.emoji || "✅", name: task.name || "Tarefa", minutes, done, skipped, missed: !done && !skipped && iso < today };
    const at = routineTimeToMin(task.time);
    if (at === null) untimed.push(item);
    else timed.push({ ...item, start: at, end: Math.min(1440, at + minutes) });
  });
  const allDay = [];
  routineEventsOn(db, iso).forEach((slot) => {
    const e = slot.event;
    const item = { kind: "event", id: e.id, emoji: e.emoji || "📅", name: e.name || "Evento", note: e.note || "", busy: slot.allDay && e.busy === true, when: routineEventWhen(e) };
    if (slot.allDay) allDay.push({ ...item, multi: routineEventLastDay(e) !== e.date });
    else timed.push({ ...item, start: slot.start, end: slot.end, minutes: slot.end - slot.start, fromYesterday: Boolean(slot.fromYesterday), toTomorrow: Boolean(slot.toTomorrow) });
  });
  timed.sort((x, y) => x.start - y.start || x.name.localeCompare(y.name));

  routineOneoffsOf(db).forEach((o) => {
    if (o.archivedAt) return;
    (o.sessions || []).forEach((s) => {
      if (s.date !== iso) return;
      untimed.push({ kind: "oneoff", id: o.id, session: s.id, emoji: o.emoji || "🛠️", name: o.name || "Task", minutes: Number(s.minutes) || 0, done: Boolean(s.doneAt), missed: !s.doneAt && iso < today });
    });
  });

  const water = routineGardenTask(db, iso, today); // 💧 v2.85
  if (water) untimed.push({ kind: "garden", id: water.id, emoji: water.emoji, name: water.name, minutes: 0, done: water.done });

  return { date: iso, blocks, timed, untimed, allDay, wakeAt: wake ? wake.end : null, sleepAt: sleep ? sleep.start : null };
}

/* ---------------------------------------------------------------------
 * "✅ Feito" tocado na notificação do APK (desde v1.83 em TODA tela que
 * carrega este arquivo: portal, Perfil, hub do Routine, Task, Agenda...).
 * Antes só a página da Rotina lia a fila, então quem marcava pela
 * notificação e abria o portal não via a tarefa feita nem o XP.
 * ------------------------------------------------------------------- */
const ROUTINE_NATIVE_DONE_KEEP_DAYS = 30; // tarefa que não aparece no banco fica na fila até isso

// Fila do Android: [{ taskId, date, at }] que o site ainda não gravou
function readNativeRoutineDone() {
  if (typeof TOBA_NATIVE === "undefined" || !TOBA_NATIVE || typeof TOBA_NATIVE.getDoneTasks !== "function") return [];
  try {
    const list = JSON.parse(TOBA_NATIVE.getDoneTasks() || "[]");
    return Array.isArray(list) ? list.filter((item) => item && item.taskId && routineIsIso(item.date)) : [];
  } catch (err) {
    return [];
  }
}

function newRoutineLogId() {
  return `l-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

// Regra única de marcar feito (v2.79): entrada nova no log e, se tinha deixado pra lá, o feito
// ganha. Troca as listas por outras (não mexe nas antigas: dá pra desfazer), não grava.
function routineMarkDone(db, task, date, doneAt = Date.now()) {
  const entry = { id: newRoutineLogId(), taskId: String(task.id), date, doneAt, difficulty: ROUTINE_DIFFICULTIES[task.difficulty] ? task.difficulty : "easy" };
  db.log = [...(Array.isArray(db.log) ? db.log : []), entry];
  if (Array.isArray(db.skipped)) db.skipped = db.skipped.filter((k) => !(k && String(k.taskId) === String(task.id) && k.date === date));
  return entry;
}

// Regra única de marcar/desmarcar (v2.79): Rotina, Agenda e home. Não grava. Devolve { result, entry? }:
// "undone" (desmarcou, o XP sai junto), "done" ou "expired" (não passa pro dia seguinte e o dia já foi).
function routineToggleDone(db, task, date, today = toIsoDate()) {
  const log = Array.isArray(db.log) ? db.log : [];
  const same = (e) => e && String(e.taskId) === String(task.id) && e.date === date;
  if (log.some(same)) {
    db.log = log.filter((e) => !same(e));
    return { result: "undone" };
  }
  if (!routineCarriesOver(task) && date < today) return { result: "expired" };
  return { result: "done", entry: routineMarkDone(db, task, date) };
}

// Regra pura: põe a fila no banco recebido (muda o objeto, não grava).
// Devolve { added, ack, names }: ack = "taskId|data" que já pode sair da fila
// (gravou, já estava no log, expirou ou é evento do Calendar = "ciente").
// Tarefa que não está no banco (ex.: nuvem ainda descendo) fica na fila.
function routineApplyNativeDone(db, list, now = Date.now()) {
  const result = { added: 0, watered: 0, ack: [], names: [] };
  if (!db || !Array.isArray(db.tasks)) return result;
  if (!Array.isArray(db.log)) db.log = [];
  const today = toIsoDate(new Date(now));
  list.forEach((item) => {
    const key = `${item.taskId}|${item.date}`;
    // 💧 v2.85: "✅ Feito" da rega rega de verdade. Sem o garden-metrics.js nesta página, espera na fila.
    if (String(item.taskId) === GARDEN_TASK_ID) {
      const old = routineAddDays(item.date, ROUTINE_NATIVE_DONE_KEEP_DAYS) < today;
      if (typeof gardenWaterDue !== "function" && !old) return;
      result.ack.push(key);
      if (!old) result.watered += gardenWaterDue(db, item.date, Number(item.at) || now);
      return;
    }
    const task = db.tasks.find((t) => t && String(t.id) === String(item.taskId));
    if (!task) {
      // Evento do Calendar: o "✅ Feito" só vira ciente
      const isEvent = (Array.isArray(db.events) && db.events.some((e) => e && String(e.id) === String(item.taskId)));
      if (isEvent || routineAddDays(item.date, ROUTINE_NATIVE_DONE_KEEP_DAYS) < today) result.ack.push(key);
      return;
    }
    result.ack.push(key);
    if (db.log.some((e) => e && String(e.taskId) === String(task.id) && e.date === item.date)) return;
    const doneAt = Number(item.at) || now;
    // "✅ Feito" tocado depois da meia-noite numa tarefa que não passa pro dia seguinte: expirou
    if (!routineCarriesOver(task) && toIsoDate(new Date(doneAt)) > item.date) return;
    routineMarkDone(db, task, item.date, doneAt);
    result.added += 1;
    result.names.push(`${task.emoji || "✅"} ${task.name}`);
  });
  return result;
}

// EXCEÇÃO QUE GRAVA (v1.83, ver CLAUDE.md): tira a fila do Android e grava no TOBA_ROUTINE_DB.
// Com routine-core.js já carregado, mexe no routineDb da memória e salva por ele
// (senão a próxima gravação da página passaria por cima). Sem ele (portal, Perfil,
// ou o load antes do core), relê o texto cru, guarda o anterior no _AUTO_BACKUP e
// grava. Banco ilegível/inexistente = não grava nem tira nada da fila.
// Devolve quantas tarefas entraram no log.
function routineAbsorbNativeDone() {
  const list = readNativeRoutineDone();
  if (!list.length) return 0;
  let result;
  if (typeof routineDb !== "undefined" && typeof saveRoutineDb === "function") {
    if (!isRoutineDbLoaded) return 0;
    result = routineApplyNativeDone(routineDb, list);
    if ((result.added || result.watered) && !saveRoutineDb({ silent: true })) return 0;
  } else {
    const raw = localStorage.getItem("TOBA_ROUTINE_DB");
    if (raw === null) return 0;
    let data = null;
    try {
      data = JSON.parse(raw);
    } catch (err) {
      return 0;
    }
    if (!data || typeof data !== "object" || Array.isArray(data) || !Array.isArray(data.tasks)) return 0;
    result = routineApplyNativeDone(data, list);
    if (result.added || result.watered) {
      // não gravou nem sem a cópia: fica tudo na fila pra próxima (v2.78: tobaStoreDb)
      if (!tobaStoreDb("TOBA_ROUTINE_DB", "TOBA_ROUTINE_DB_AUTO_BACKUP", JSON.stringify(data))) return 0;
    }
  }
  // Só tira da fila do app o que ficou resolvido no banco
  if (result.ack.length && typeof TOBA_NATIVE.ackDoneTasks === "function") TOBA_NATIVE.ackDoneTasks(JSON.stringify(result.ack));
  if (result.added) {
    if (typeof tobaPlayerCheck === "function") {
      tobaPlayerCheck({ reason: `✅ ${result.added === 1 ? `${result.names[0]} marcada` : `${result.added} tarefas marcadas`} pela notificação` });
    }
  }
  return result.added + result.watered;
}

/* ---------------------------------------------------------------------
 * 🤖 Tarefa que se marca sozinha (v2.92). task.auto = { kind, from, seen: [dias] }
 * from = dia em que ligou (não mexe pra trás); seen = dias que ela já marcou: desmarcou
 * na mão, não volta a marcar. `key` é gravada: nunca renomear.
 * done(dia, { health, diet, kitchen }): fez de verdade naquele dia? Só lê os outros bancos.
 * ------------------------------------------------------------------- */
const routineAutoWorkout = (types, inside) => (iso, { health }) => (Array.isArray(health && health.workouts) ? health.workouts : [])
  .some((w) => w && w.date === iso && types.includes(w.type) === inside);
const ROUTINE_AUTO_CARDIO = ["walking", "bike", "elliptical"];
const ROUTINE_AUTO = {
  treino: { icon: "🏋️", name: "Quando eu treinar", hint: "Força, elástico, Saitama, treino em casa ou alongamento no Toba Fit. Caminhada não conta aqui.", words: ["trein", "academia", "muscula", "malhar"], done: routineAutoWorkout(ROUTINE_AUTO_CARDIO, false) },
  cardio: { icon: "🚶", name: "Quando eu caminhar ou pedalar", hint: "Caminhada, corrida, bike ou elíptico, do relógio ou anotado.", words: ["caminha", "correr", "corrida", "bike", "pedal", "cardio", "esteira"], done: routineAutoWorkout(ROUTINE_AUTO_CARDIO, true) },
  pesagem: { icon: "⚖️", name: "Quando eu me pesar", hint: "Pesagem anotada no Toba Health.", words: ["pesar", "pesagem", "balanca"], done: (iso, { health }) => (Array.isArray(health && health.weighIns) ? health.weighIns : []).some((w) => w && w.date === iso) },
  dieta: {
    icon: "🍽️", name: "Quando eu anotar as refeições", hint: "Todas as refeições do plano do dia anotadas no Ozemtoba.", words: ["dieta", "refeic", "comida", "ozemtoba"],
    done: (iso, { diet, kitchen }) => {
      if (!diet || typeof dietDay !== "function") return false;
      const day = dietDay(diet, iso, { kitchenDb: kitchen });
      return day.due > 0 && day.logged === day.due;
    },
  },
  sono: {
    icon: "🌙", name: "Quando eu deitar na hora", hint: "O relógio confere de manhã, pela hora do Boss do Sono. Precisa de uma luta em andamento.", words: ["dormir", "deitar", "sono"],
    // a noite do dia X é a que acaba no X+1
    done: (iso, { health }) => {
      if (!health || typeof calcSleepBoss !== "function") return false;
      const wake = routineAddDays(iso, 1);
      return calcSleepBoss(health).weeks.some((w) => w.nights.some((n) => n.date === wake && n.night && n.night.bed === 10));
    },
  },
};
const ROUTINE_AUTO_KEEP = 14; // dias guardados em `seen` (só olha hoje e ontem)

const routineAutoOf = (task) => (task && task.auto && typeof task.auto === "object" && ROUTINE_AUTO[task.auto.kind] && routineIsIso(task.auto.from) ? { ...ROUTINE_AUTO[task.auto.kind], ...task.auto } : null);

// Regra pura: marca no banco recebido (não grava) o que foi feito hoje e ontem. Devolve as tarefas marcadas.
// O feito leva a hora de agora ou o fim do dia dele: foi feito no dia, então não vale metade.
function routineApplyAuto(db, sources, now = Date.now()) {
  const marked = [];
  const today = toIsoDate(new Date(now));
  const doneKeys = routineDoneKeys(db.log);
  (Array.isArray(db.tasks) ? db.tasks : []).forEach((task) => {
    const auto = task && !task.archivedAt ? routineAutoOf(task) : null;
    if (!auto) return;
    const seen = Array.isArray(auto.seen) ? auto.seen : [];
    [routineAddDays(today, -1), today].forEach((day) => {
      if (day < auto.from || seen.includes(day) || !isRoutineTaskDue(task, day) || !auto.done(day, sources)) return;
      seen.push(day);
      task.auto.seen = seen.filter((d) => d > routineAddDays(today, -ROUTINE_AUTO_KEEP));
      if (doneKeys.has(`${task.id}|${day}`)) return; // já tinha marcado na mão
      routineMarkDone(db, task, day, Math.min(now, new Date(`${day}T23:59:00`).getTime())).via = "auto";
      marked.push(task);
    });
  });
  return marked;
}

/* EXCEÇÃO QUE GRAVA (v2.92), mesmo jeito do routineAbsorbNativeDone. Home, Rotina e Agenda chamam
 * antes de desenhar. Com conta na ☁️ só marca depois que a nuvem conferiu: aparelho parado há dias
 * não pode gravar por cima do que é mais novo. Devolve quantas marcou. */
function routineAbsorbAuto() {
  if (typeof tobaCloudSettled === "function" && !tobaCloudSettled()) return 0;
  const read = (key) => {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "null");
      return v && typeof v === "object" && !Array.isArray(v) ? v : null;
    } catch (err) {
      return null;
    }
  };
  const live = typeof routineDb !== "undefined" && typeof saveRoutineDb === "function";
  if (live && !isRoutineDbLoaded) return 0;
  const db = live ? routineDb : read("TOBA_ROUTINE_DB");
  if (!db || !Array.isArray(db.tasks) || !db.tasks.some((t) => t && !t.archivedAt && routineAutoOf(t))) return 0;
  const before = live ? JSON.stringify([db.log, db.skipped, db.tasks.map((t) => t.auto)]) : "";
  const marked = routineApplyAuto(db, { health: read("TOBA_HEALTH_DB"), diet: read("TOBA_DIET_DB"), kitchen: read("TOBA_KITCHEN_DB") });
  if (!marked.length) return 0; // só `seen` mudou: vai junto na próxima gravação
  if (live ? !saveRoutineDb({ silent: true }) : !tobaStoreDb("TOBA_ROUTINE_DB", "TOBA_ROUTINE_DB_AUTO_BACKUP", JSON.stringify(db))) {
    if (live) {
      const [log, skipped, autos] = JSON.parse(before);
      Object.assign(db, { log, skipped });
      db.tasks.forEach((t, i) => { if (autos[i]) t.auto = autos[i]; });
    }
    return 0;
  }
  if (typeof tobaPlayerCheck === "function") tobaPlayerCheck({ reason: `🤖 ${marked.length === 1 ? `${marked[0].emoji || "✅"} ${marked[0].name}: o Toba já marcou` : `O Toba marcou ${marked.length} tarefas`}` });
  return marked.length;
}

// Já entra no load (antes do routine-core ler o banco e antes do portal/Perfil
// desenharem) e de novo sempre que o app volta pra frente. Os ouvintes daqui
// são registrados antes dos das páginas, então elas já redesenham com o feito.
routineAbsorbNativeDone();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") routineAbsorbNativeDone();
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) routineAbsorbNativeDone();
});
