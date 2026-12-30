/* =====================================================================
 * Toba Routine · núcleo do app
 * - Depende de ../assets/toba-common.js (datas, avisos, ⚙️).
 * - Banco único no localStorage: "TOBA_ROUTINE_DB". NUNCA mude a chave
 *   nem renomeie campos (ver CLAUDE.md, seção 3.10).
 *   {
 *     version: 1,
 *     seeded: bool,                 // já mostrou as sugestões da 1ª abertura
 *     tasks: [ { id: "t-<ts>-<rand4>", name, emoji,
 *                recurrence: { type: "daily"|"weekly"|"monthly"|"situational",
 *                              days?: ["MO","WE"], monthDay?: 1-31 },
 *                time: "HH:MM" | "", difficulty: "easy"|"medium"|"hard",
 *                nag: bool,                 // cobrar de novo (+30 min, +2 h)
 *                carryOver: bool,           // não fez no dia: vira atrasada (true) ou expira (false)
 *                createdAt: "AAAA-MM-DD",
 *                archivedAt?: "AAAA-MM-DD" } ], // "apagada": some da tela, histórico fica
 *     log: [ { id, taskId, date: "AAAA-MM-DD" (dia da tarefa), doneAt: ms,
 *              difficulty (cópia na hora de marcar) } ],
 *     // desde v1.42 (módulo Task e Meu dia fixo):
 *     dayPlan: { configured: bool, breathing: minutos de respiro por dia,
 *                holidaysOff?: bool (v3.15: folga em feriado nacional; ausente = não disse, conta como trabalho),
 *                blocks: [ { id, kind: "sleep"|"work"|"commute"|"custom", name, emoji,
 *                            days: ["MO".."SU"], start: "HH:MM", end: "HH:MM",
 *                            minutes? (só commute: ida + volta) } ] },
 *     oneoffs: [ { id: "o-<ts>-<rand4>", name, emoji, minutes (duração total),
 *                  split: bool (dá pra quebrar), chunk: minutos por sessão,
 *                  heavy: bool, when: "any"|"weekend"|"weekday" (v1.45), deadline: "AAAA-MM-DD" | "", createdAt,
 *                  doneAt?: ms (terminou), archivedAt?: "AAAA-MM-DD",
 *                  sessions: [ { id: "s-<ts>-<rand4>", date: "AAAA-MM-DD",
 *                                minutes, doneAt?: ms } ] } ]
 *   }
 *   tasks[].minutes? (desde v1.42): quanto tempo a tarefa ocupa do dia;
 *   sem ele vale o chute pela dificuldade (ROUTINE_DEFAULT_MINUTES).
 *   minutes: 0 (desde v1.45) = não ocupa tempo do dia (ex: dormir às 23h).
 *   skipped: [ { id: "k-<ts>-<rand4>", taskId, date: "AAAA-MM-DD", at: ms } ]
 *   (desde v1.47): atrasadas que você deslizou pra "deixar pra lá". Só tira a
 *   ocorrência das atrasadas (não dá XP, quebra o streak igual a não fazer);
 *   a tarefa continua caindo nos próximos dias. Ausente = [].
 *   events: [ { id: "e-<ts>-<rand4>", name, emoji, date: "AAAA-MM-DD",
 *               time: "HH:MM" | "" ("" = dia inteiro), end: "HH:MM" | ""
 *               (só com time; vazio = 1 h; antes do time = passa da meia-noite),
 *               endDate: "AAAA-MM-DD" | "" (só dia inteiro: vários dias),
 *               busy: bool (só dia inteiro: dia tomado, Task não marca),
 *               remind: bool (avisa na véspera + no dia), note, createdAt,
 *               yearly?: true (v3.12: cai todo ano; ausente = uma vez só) } ]
 *   (desde v1.49, módulo Calendar): eventos com dia marcado, tipo cirurgia
 *   ou churrasco. Não dão XP. Ausente = [].
 *   garden (desde v2.45, módulo 🌱 Toba Garden; regras em garden-metrics.js):
 *   { plants: [ { id: "g-<ts>-<rand4>", name, emoji, kind (key de GARDEN_KINDS),
 *                 thirst?: "high"|"mid"|"low" (só kind "outro"), pot: "S"|"M"|"L",
 *                 material: "plastic"|"clay"|"self", hole: bool,
 *                 drain?: true (desde v2.51, só com hole false: 🪨 argila + manta no fundo),
 *                 spot: "in"|"porch"|"out",
 *                 light: "shade"|"half"|"sun", learn: 0.5-2 (o 🤚 Conferi ajusta),
 *                 room?: "sala"|"quarto"|"banheiro"|"cozinha"|"escritorio" (desde v2.48, só com spot "in";
 *                 ausente = não disse; banheiro úmido seca a terra mais devagar),
 *                 note, createdAt, archivedAt?, goneWhy?: "died"|"gave"|"other" (desde v2.46,
 *                 junto do archivedAt = 🪦 cemitério verde) } ],
 *     log: [ { id: "w-<ts>-<rand4>", plantId, date, at: ms, kind: "water"|"wet"|"dry", first?: true, pts?: 0-10 (v3.10) } ],
 *     feeds: [ { id: "f-<ts>-<rand4>", plantId, date, at: ms, type: "chorume"|"foliar"|"npk"|"flor"|"humus"|"outro" } ]
 *            (desde v2.51, 🧪 adubo; se foi na água da rega, o 💧 vai à parte no log),
 *     place: { lat, lng, name } | null (null = São Paulo),
 *     remind: { on: bool (padrão false), time: "HH:MM" },
 *     home?: { rooms: { <sala|quarto|banheiro|cozinha|escritorio|varanda>: { light: "dark"|"bright"|"sun" } },
 *              pets: bool } (v2.50, 🌳 Modo Floresta, que saiu na v2.51: fica guardado, ninguém lê) }
 *   Ausente = jardim vazio. Não dá XP do Perfil (o nível é da planta).
 * - O XP sai do log (routine-metrics.js); nada de XP gravado aqui.
 * - Carregue DEPOIS de routine-metrics.js (usa ROUTINE_DIFFICULTIES).
 * ===================================================================== */
const ROUTINE_KEY = "TOBA_ROUTINE_DB";
const ROUTINE_BACKUP_KEY = "TOBA_ROUTINE_DB_AUTO_BACKUP";

// Trava: fica false se o banco salvo estiver ilegível, para não sobrescrever.
let isRoutineDbLoaded = false;

function createEmptyRoutineDb() {
  return { version: 1, seeded: false, tasks: [], log: [], dayPlan: { configured: false, breathing: 90, blocks: routineDefaultBlocks() }, oneoffs: [], skipped: [], events: [], garden: createEmptyRoutineGarden() };
}

// "Migração": todo campo novo ganha default AQUI (load e import passam por ela).
function normalizeRoutineDb(db) {
  if (!db || typeof db !== "object" || Array.isArray(db)) throw new Error("Formato de banco inválido");
  if (!db.version) db.version = 1;
  db.seeded = db.seeded === true;
  db.tasks = Array.isArray(db.tasks) ? db.tasks.filter((t) => t && typeof t === "object" && t.id) : [];
  db.tasks.forEach((task) => {
    task.id = String(task.id);
    task.name = String(task.name || "Tarefa");
    task.emoji = String(task.emoji || "✅");
    if (!task.recurrence || typeof task.recurrence !== "object") task.recurrence = { type: "daily" };
    if (!["daily", "weekly", "monthly", "situational"].includes(task.recurrence.type)) task.recurrence.type = "daily";
    if (task.recurrence.type === "weekly" && !Array.isArray(task.recurrence.days)) task.recurrence.days = ["MO"];
    if (task.recurrence.type === "monthly") task.recurrence.monthDay = Math.min(31, Math.max(1, Number(task.recurrence.monthDay) || 1));
    task.time = /^\d{2}:\d{2}$/.test(String(task.time || "")) ? task.time : "";
    if (!ROUTINE_DIFFICULTIES[task.difficulty]) task.difficulty = "easy";
    if (task.nag === undefined) task.nag = true;
    task.carryOver = task.carryOver !== false; // desde v1.42; as antigas continuam passando pro dia seguinte
    if (!routineIsIso(task.createdAt)) task.createdAt = toIsoDate();
    if (task.auto !== undefined && (!task.auto || typeof task.auto !== "object" || !routineIsIso(task.auto.from))) delete task.auto; // v2.92: 🤖 ausente = marca na mão
    if (task.minutes !== undefined) {
      const minutes = Math.round(Number(task.minutes) || 0);
      if (minutes > 0) task.minutes = Math.min(1440, minutes);
      else if (task.minutes === 0 || task.minutes === "0") task.minutes = 0; // desde v1.45: não ocupa tempo (ex: dormir às 23h)
      else delete task.minutes; // sem duração = chute pela dificuldade
    }
  });
  normalizeRoutineDayPlan(db);
  normalizeRoutineOneoffs(db);
  normalizeRoutineEvents(db);
  normalizeRoutineGarden(db);
  db.log = Array.isArray(db.log) ? db.log.filter((e) => e && typeof e === "object" && e.taskId && routineIsIso(e.date)) : [];
  // desde v1.47: ocorrências atrasadas descartadas (uma por taskId|data)
  const skippedSeen = new Set();
  db.skipped = (Array.isArray(db.skipped) ? db.skipped : []).filter((k) => {
    if (!k || typeof k !== "object" || !k.taskId || !routineIsIso(k.date)) return false;
    k.taskId = String(k.taskId);
    const key = `${k.taskId}|${k.date}`;
    if (skippedSeen.has(key)) return false;
    skippedSeen.add(key);
    if (!k.id) k.id = `k-${k.date}-${Math.random().toString(36).slice(2, 6)}`;
    k.at = Number(k.at) || new Date(`${k.date}T12:00:00`).getTime();
    return true;
  });
  db.log.forEach((entry) => {
    entry.taskId = String(entry.taskId);
    if (!entry.id) entry.id = `l-${entry.date}-${Math.random().toString(36).slice(2, 6)}`;
    entry.doneAt = Number(entry.doneAt) || new Date(`${entry.date}T12:00:00`).getTime();
    if (!ROUTINE_DIFFICULTIES[entry.difficulty]) entry.difficulty = "easy";
  });
  return db;
}

const ROUTINE_BLOCK_KINDS = ["sleep", "work", "commute", "custom"];

function normalizeRoutineDayPlan(db) {
  const plan = db.dayPlan && typeof db.dayPlan === "object" && !Array.isArray(db.dayPlan) ? db.dayPlan : {};
  plan.configured = plan.configured === true;
  if (plan.holidaysOff !== undefined) plan.holidaysOff = plan.holidaysOff === true; // v3.15: ausente = ainda não disse
  plan.breathing = Number.isFinite(Number(plan.breathing)) ? Math.min(600, Math.max(0, Math.round(Number(plan.breathing)))) : 90;
  plan.blocks = Array.isArray(plan.blocks) ? plan.blocks.filter((b) => b && typeof b === "object") : routineDefaultBlocks();
  plan.blocks.forEach((block, i) => {
    block.id = String(block.id || `b-${Date.now()}-${i}`);
    if (!ROUTINE_BLOCK_KINDS.includes(block.kind)) block.kind = "custom";
    block.name = String(block.name || "Bloco");
    block.emoji = String(block.emoji || "📌");
    block.days = Array.isArray(block.days) ? block.days.filter((d) => ROUTINE_WEEK_CODES.includes(d)) : [];
    if (block.kind === "commute") {
      block.minutes = Math.min(600, Math.max(0, Math.round(Number(block.minutes) || 0)));
    } else {
      if (routineTimeToMin(block.start) === null) block.start = "09:00";
      if (routineTimeToMin(block.end) === null) block.end = "10:00";
    }
  });
  db.dayPlan = plan;
}

function normalizeRoutineOneoffs(db) {
  db.oneoffs = Array.isArray(db.oneoffs) ? db.oneoffs.filter((o) => o && typeof o === "object" && o.id) : [];
  db.oneoffs.forEach((o) => {
    o.id = String(o.id);
    o.name = String(o.name || "Task");
    o.emoji = String(o.emoji || "🛠️");
    o.minutes = Math.min(100 * 60, Math.max(15, Math.round(Number(o.minutes) || 60)));
    o.split = o.split === true;
    o.chunk = Math.min(480, Math.max(30, Math.round(Number(o.chunk) || 60)));
    o.heavy = o.heavy === true;
    if (!ROUTINE_ONEOFF_WHEN[o.when]) o.when = o.heavy ? "weekend" : "any"; // desde v1.45
    o.deadline = routineIsIso(o.deadline) ? o.deadline : "";
    if (!routineIsIso(o.createdAt)) o.createdAt = toIsoDate();
    if (o.doneAt !== undefined && !Number(o.doneAt)) delete o.doneAt;
    if (o.archivedAt !== undefined && !routineIsIso(o.archivedAt)) delete o.archivedAt;
    o.sessions = Array.isArray(o.sessions) ? o.sessions.filter((s) => s && typeof s === "object" && routineIsIso(s.date)) : [];
    o.sessions.forEach((s, i) => {
      s.id = String(s.id || `s-${s.date}-${i}`);
      s.minutes = Math.max(5, Math.round(Number(s.minutes) || 60));
      if (s.doneAt !== undefined && !Number(s.doneAt)) delete s.doneAt;
    });
  });
}

// Calendar (desde v1.49): eventos com dia marcado. Ausente = [].
function normalizeRoutineEvents(db) {
  db.events = Array.isArray(db.events) ? db.events.filter((e) => e && typeof e === "object" && e.id && routineIsIso(e.date)) : [];
  db.events.forEach((e) => {
    e.id = String(e.id);
    e.name = String(e.name || "Evento");
    e.emoji = String(e.emoji || "📅");
    e.time = routineTimeToMin(e.time) === null ? "" : e.time;
    e.end = e.time && routineTimeToMin(e.end) !== null && e.end !== e.time ? e.end : "";
    e.endDate = !e.time && routineIsIso(e.endDate) && e.endDate > e.date ? e.endDate : "";
    e.busy = !e.time && e.busy === true;
    e.remind = e.remind !== false;
    e.note = String(e.note || "").slice(0, 300);
    if (e.yearly !== true) delete e.yearly; // v3.12: ausente = uma vez só
    if (!routineIsIso(e.createdAt)) e.createdAt = toIsoDate();
  });
}

// 🌱 Toba Garden (desde v2.45). Ausente = jardim vazio, aviso desligado.
function createEmptyRoutineGarden() {
  return { plants: [], log: [], place: null, remind: { on: false, time: "08:00" } };
}

const ROUTINE_GARDEN_PICKS = {
  pot: ["S", "M", "L"],
  material: ["plastic", "clay", "self"],
  spot: ["in", "porch", "out"],
  light: ["shade", "half", "sun"],
  thirst: ["high", "mid", "low"],
  log: ["water", "wet", "dry"],
  room: ["sala", "quarto", "banheiro", "cozinha", "escritorio"], // desde v2.48 (GARDEN_ROOMS)
  feed: ["chorume", "foliar", "npk", "flor", "humus", "outro"], // desde v2.51 (GARDEN_FEED_TYPES)
};

function normalizeRoutineGarden(db) {
  const g = db.garden && typeof db.garden === "object" && !Array.isArray(db.garden) ? db.garden : createEmptyRoutineGarden();
  const pick = (list, value, fallback) => (list.includes(value) ? value : fallback);
  g.plants = Array.isArray(g.plants) ? g.plants.filter((p) => p && typeof p === "object" && p.id) : [];
  g.plants.forEach((p) => {
    p.id = String(p.id);
    p.kind = String(p.kind || "outro");
    p.name = String(p.name || "").slice(0, 40);
    p.emoji = String(p.emoji || "🪴");
    if (p.thirst !== undefined) p.thirst = pick(ROUTINE_GARDEN_PICKS.thirst, p.thirst, "mid");
    p.pot = pick(ROUTINE_GARDEN_PICKS.pot, p.pot, "M");
    p.material = pick(ROUTINE_GARDEN_PICKS.material, p.material, "plastic");
    p.hole = p.hole !== false;
    if (p.hole || p.drain !== true) delete p.drain; // 🪨 drenagem só vale em vaso sem furo
    p.spot = pick(ROUTINE_GARDEN_PICKS.spot, p.spot, "in");
    p.light = pick(ROUTINE_GARDEN_PICKS.light, p.light, "half");
    if (p.room !== undefined && !ROUTINE_GARDEN_PICKS.room.includes(p.room)) delete p.room;
    p.learn = Math.min(2, Math.max(0.5, Number(p.learn) || 1));
    p.note = String(p.note || "").slice(0, 300);
    if (!routineIsIso(p.createdAt)) p.createdAt = toIsoDate();
    if (p.archivedAt !== undefined && !routineIsIso(p.archivedAt)) delete p.archivedAt;
    if (!p.archivedAt) delete p.goneWhy;
    else if (p.goneWhy !== undefined) p.goneWhy = pick(["died", "gave", "other"], p.goneWhy, "other");
  });
  g.log = Array.isArray(g.log) ? g.log.filter((e) => e && typeof e === "object" && e.plantId && routineIsIso(e.date)) : [];
  g.log.forEach((e, i) => {
    e.plantId = String(e.plantId);
    e.id = String(e.id || `w-${e.date}-${i}`);
    e.kind = pick(ROUTINE_GARDEN_PICKS.log, e.kind, "water");
    e.at = Number(e.at) || new Date(`${e.date}T12:00:00`).getTime();
    if (e.first !== undefined) e.first = e.first === true;
    if (e.pts !== undefined && !(Number.isFinite(e.pts) && e.pts >= 0 && e.pts <= 10)) delete e.pts; // v3.10: pontos da rega
  });
  // 🧪 Adubo (desde v2.51): separado do log pra não mexer na conta da rega
  g.feeds = Array.isArray(g.feeds) ? g.feeds.filter((f) => f && typeof f === "object" && f.plantId && routineIsIso(f.date)) : [];
  g.feeds.forEach((f, i) => {
    f.plantId = String(f.plantId);
    f.id = String(f.id || `f-${f.date}-${i}`);
    f.type = pick(ROUTINE_GARDEN_PICKS.feed, f.type, "outro");
    f.at = Number(f.at) || new Date(`${f.date}T12:00:00`).getTime();
  });
  const place = g.place && typeof g.place === "object" ? g.place : null;
  g.place = place && Number.isFinite(Number(place.lat)) && Number.isFinite(Number(place.lng))
    ? { lat: Number(place.lat), lng: Number(place.lng), name: String(place.name || "Aqui").slice(0, 40) }
    : null;
  const remind = g.remind && typeof g.remind === "object" ? g.remind : {};
  g.remind = { on: remind.on === true, time: routineTimeToMin(remind.time) === null ? "08:00" : remind.time };
  // home: do 🌳 Modo Floresta (v2.50, saiu na v2.51). Ninguém mais lê, mas o dado fica guardado
  // como veio (luz de cada cômodo), só limpo: pode voltar a ser usado.
  if (g.home !== undefined) {
    const home = g.home && typeof g.home === "object" ? g.home : {};
    const rooms = {};
    const okRooms = [...ROUTINE_GARDEN_PICKS.room, "varanda"];
    Object.keys(home.rooms && typeof home.rooms === "object" ? home.rooms : {}).forEach((key) => {
      const light = home.rooms[key] && home.rooms[key].light;
      if (okRooms.includes(key) && ["dark", "bright", "sun"].includes(light)) rooms[key] = { light };
    });
    g.home = { rooms, pets: home.pets === true };
  }
  db.garden = g;
}

// v3.30: o guarda-banco (toba-common) junta o que outra tela gravou no meio
function openRoutineDb(raw, db) {
  tobaDbOpen(ROUTINE_KEY, raw, db, { normalize: normalizeRoutineDb, once: { log: (e) => `${e.taskId}|${e.date}` } });
  return db;
}

function loadRoutineDb() {
  const raw = localStorage.getItem(ROUTINE_KEY);
  if (raw === null) {
    isRoutineDbLoaded = true;
    return openRoutineDb(null, createEmptyRoutineDb());
  }
  try {
    const db = normalizeRoutineDb(JSON.parse(raw));
    try {
      localStorage.setItem(ROUTINE_BACKUP_KEY, raw);
    } catch (err) {
      console.warn("Aviso ao atualizar auto-backup da rotina:", err);
    }
    isRoutineDbLoaded = true;
    return openRoutineDb(raw, db);
  } catch (err) {
    console.error("Banco do Toba Routine ilegível; gravação travada.", err);
    return createEmptyRoutineDb();
  }
}

let routineDb = loadRoutineDb();

function saveRoutineDb(options = {}) {
  if (!isRoutineDbLoaded) {
    showRoutineLockedMessage();
    return false;
  }
  // v2.20: a cópia de segurança é "se der, deu" (tobaStoreDb no toba-common):
  // se ela não couber, o banco de verdade é gravado mesmo assim
  if (!tobaDbWrite(ROUTINE_KEY, ROUTINE_BACKUP_KEY, routineDb, options)) {
    showPageMessage("A memória do navegador encheu e isso não foi salvo. Baixe um backup e libere espaço.", { title: "Não salvou", icon: "💾" });
    return false;
  }
  if (!options.silent) tobaSaved();
  if (typeof onRoutineDataSaved === "function") onRoutineDataSaved();
  return true;
}

function showRoutineLockedMessage() {
  showPageMessage("Não consegui ler os dados salvos do Toba Routine, então nada será gravado por cima. Restaure um backup em ⚙️ → Dados & Backup (ou Apagar tudo para começar do zero).", { title: "Dados protegidos", icon: "🛡️" });
}

// As páginas sobrescrevem para redesenhar depois de importar/apagar.
function onRoutineDataReplaced() {}

function exportRoutineBackup() {
  tobaDownloadJson(routineDb, `toba_routine_backup_${toIsoDate()}.json`);
}

async function importRoutineBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
    if (!data || !Array.isArray(data.tasks)) throw new Error("Não é backup do Routine");
    data = normalizeRoutineDb(data);
  } catch (err) {
    showPageMessage("Esse arquivo não é um backup do Toba Routine (não serve o do Bank, do Health nem o geral).", { title: "Arquivo inválido", icon: "🤨" });
    return;
  }
  routineDb = data;
  isRoutineDbLoaded = true;
  saveRoutineDb({ silent: true, replace: true });
  closeDataModal();
  onRoutineDataReplaced();
  showPageMessage("Backup restaurado!", { title: "Tudo de volta", icon: "✅" });
}

async function resetRoutineData() {
  const ok = await showPageMessage("Apaga TODAS as tarefas e o histórico do Toba Routine (e o XP que veio delas). Não dá para desfazer!", { title: "Apagar tudo?", icon: "🚨", confirm: true, confirmLabel: "Apagar tudo" });
  if (!ok) return;
  localStorage.removeItem(ROUTINE_KEY); // só a chave deste app
  localStorage.removeItem("TOBA_GARDEN_PHOTOS"); // v2.55: fotos das plantas do Garden vão junto
  routineDb = createEmptyRoutineDb();
  routineDb.seeded = true;
  isRoutineDbLoaded = true;
  closeDataModal();
  onRoutineDataReplaced();
}

tobaSetupApp({
  name: "Toba Routine",
  exportBackup: exportRoutineBackup,
  importBackup: importRoutineBackup,
  resetData: resetRoutineData,
});

if (!isRoutineDbLoaded) showRoutineLockedMessage();

// Voltou pelo "voltar" do navegador com a página guardada (v3.15): o banco dela pode estar
// velho, e gravar por cima apagaria o que a outra tela fez. Abre de novo.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) location.reload();
});
