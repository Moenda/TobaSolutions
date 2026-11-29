/* =====================================================================
 * 🗡️ Toba RPG (v2.23) · regras puras, SÓ LEITURA
 * - Lê TOBA_HEALTH_DB, TOBA_ROUTINE_DB, TOBA_BANK_DB e TOBA_DRIVE_DB direto
 *   do localStorage e nunca grava nada em nenhum deles.
 * - Tudo é CALCULADO (igual ao XP do Perfil): atributos, classe, boss da
 *   semana e o 🏆 Cemitério dos Bosses saem do histórico. Apagou um treino,
 *   o número desce junto; o histórico antigo já conta.
 * - O único dado gravado é playerDb.rpg.seenBoss (toba-player.js / perfil-rpg.js):
 *   a segunda-feira do último boss cuja explosão já passou na tela.
 * - Carregado ANTES do toba-player.js em toda página do player (as conquistas
 *   rpg-* entram no álbum por calcRpgPlayer dentro do computePlayer).
 *   Precisa do health-metrics.js antes (calcWorkoutLift, kg igual ao Hall).
 * ===================================================================== */

// Atributos 1–99 (v2.23, conta refeita a pedido do Rafa: "RuneScape é 1 ano pro 99"):
// vale a FORMA dos últimos 365 dias (RPG_WINDOW) e o 99 pede um ANO INTEIRO de dia
// monstro. T = pontos de um ano de grind (day = dia monstro, tipo RuneScape no talo).
// nível = 1 + 98 × (pontos ÷ T)^0,75: o começo anda, o fim é grind.
// Ids gravados em lugar nenhum, mas não renomear (aparecem nas classes).
const RPG_ATTRS = [
  { id: "forca", icon: "💪", name: "Força", short: "FOR", color: "#f85149", day: 350 },
  { id: "vigor", icon: "🦵", name: "Vigor", short: "VIG", color: "#3fb950", day: 120 },
  { id: "sabedoria", icon: "🧠", name: "Sabedoria", short: "SAB", color: "#a371f7", day: 90 },
  { id: "ouro", icon: "💰", name: "Ouro", short: "OUR", color: "#e3b341", day: 60 },
].map((a) => ({ ...a, T: a.day * 365 }));
const RPG_MAX = 99;
const RPG_WINDOW = 365; // dias que contam pro atributo
const RPG_CURVE = 0.75;
const RPG_SLEEP_GOOD = 420; // 7 h = noite boa (cheia)
const RPG_SLEEP_OK = 360; //   6 h = meia noite boa
const RPG_TASK_PTS = 10;
const RPG_TASK_CAP = 70; // teto por dia das tarefas na Sabedoria
const RPG_OURO_PTS = 60;
const RPG_FORCA_CAP = 600; // teto por dia da Força
const RPG_STEPS_BASE = 5000; // passo de rotina (ir ao banheiro, pegar café) não conta
const RPG_STEPS_TOP = 15000;
const RPG_KM_CAP = 10;
const RPG_ASPHALT_MIN = 5; // chegadas no Toba Drive pro "do Asfalto"

// Classe = maior atributo. Equilibrado (diferença ≤ 3 com todos 10+) = Paladino.
const RPG_CLASSES = {
  forca: { icon: "⚔️", name: "Bárbaro", line: "Resolve tudo no braço. Até pote de azeitona." },
  vigor: { icon: "🏹", name: "Andarilho", line: "Conhece cada calçada torta de SP pelo nome." },
  sabedoria: { icon: "🔮", name: "Mago", line: "Dorme bem, risca tarefa e ainda solta feitiço." },
  ouro: { icon: "💰", name: "Mercador", line: "Pix só sai com autorização do conselho de anciões." },
  paladino: { icon: "🛡️", name: "Paladino", line: "Equilibrado igual café coado na V60: na medida." },
  aldeao: { icon: "🐣", name: "Aldeão", line: "Todo herói começou varrendo a taverna." },
};

// Bosses da semana: um por semana, em rodízio entre os que têm dado.
// id NUNCA muda (vira conquista rpg-b-<id> e o item do Perfil).
const RPG_BOSSES = [
  { id: "golem", attr: "forca", icon: "🗿", name: "Golem de Concreto da Marginal", unit: "reps",
    task: (t) => `Treinar com ${rpgFmt(t)}+ reps no dia`,
    lore: "Feito do concreto que sobrou da obra da Marginal. Só cai na base da repetição.",
    death: "Virou brita. A prefeitura já vai usar pra tapar buraco." },
  { id: "dragao", attr: "vigor", icon: "🐲", name: "Dragão do Sedentarismo", unit: "passos",
    task: (t) => `${rpgFmt(t)}+ passos no dia`,
    lore: "Dorme no sofá em cima de uma pilha de controle remoto. Odeia passo.",
    death: "Tomou tanto passo na cara que foi morar numa academia." },
  { id: "kraken", attr: "vigor", icon: "🦑", name: "Kraken do Sofá", unit: "km",
    task: (t) => `${rpgFmt(t, 1)}+ km no dia`,
    lore: "Oito tentáculos, todos segurando você no sofá. Só solta com quilômetro.",
    death: "Foi devolvido pro fundo do mar. O sofá agradece." },
  { id: "lich", attr: "sabedoria", icon: "💀", name: "Lich da Insônia", unit: "min",
    task: (t) => `Dormir ${rpgFmtSleep(t)}+ na noite`,
    lore: "Rouba o sono de quem rola o feed às 2h da manhã. Fraco contra travesseiro.",
    death: "Dormiu pra sempre. Literalmente. Que descanse em paz (e em silêncio)." },
  { id: "hidra", attr: "sabedoria", icon: "🐍", name: "Hidra da Procrastinação", unit: "tarefas",
    task: (t) => `${t}+ ${t === 1 ? "tarefa feita" : "tarefas feitas"} no dia`,
    lore: "Corta uma tarefa, nascem duas. Só morre riscando a lista todo dia.",
    death: "Todas as cabeças riscadas. Até a do \"amanhã eu faço\"." },
  { id: "goblin", attr: "ouro", icon: "👺", name: "Goblin do Pix", unit: "dias",
    task: () => "Fechar o dia dentro do ritmo do Gastos",
    lore: "Mora no app do banco e sussurra \"compra, tá barato\". Odeia orçamento.",
    death: "Ficou sem saldo e foi despejado do app do banco." },
];
const RPG_EPOCH = "2024-01-01"; // segunda-feira: base do rodízio

// ✨ Boss DOURADO (v2.25, ideia do Rafa): cada 10 vitórias contra UM boss dão 1 🎟️ ficha
// lendária DAQUELE boss (10 Krakens = ficha de Kraken). Na semana em que ele aparece, gastar
// a ficha deixa ele dourado = dobro de dificuldade e dobro de XP. A escolha fica em
// playerDb.rpg.golden (segundas-feiras).
const RPG_TICKET_EVERY = 10;
const RPG_BOSS_XP = 100; // XP por boss derrotado (dourado = ×2)
const RPG_GOLD_HOW = {
  golem: "dobro de reps no dia",
  dragao: "dobro de passos acima de 5.000 no dia",
  kraken: "dobro de km no dia",
  lich: "a meta de sono inteira e 2 noites a mais",
  hidra: "dobro de tarefas no dia",
  goblin: "os 7 dias da semana no ritmo",
};

// 🎟️ por boss: { bossId: { have, earned, next } } (next = vitórias que faltam pra próxima)
function rpgTickets(killsByBoss, fights) {
  const out = {};
  RPG_BOSSES.forEach((b) => {
    const kills = killsByBoss[b.id] || 0;
    const earned = Math.floor(kills / RPG_TICKET_EVERY);
    const used = (fights[b.id] && fights[b.id].goldUsed) || 0;
    out[b.id] = { have: Math.max(0, earned - used), earned, next: RPG_TICKET_EVERY - (kills % RPG_TICKET_EVERY) };
  });
  return out;
}

function rpgGoldenWeeks() {
  try {
    const g = typeof playerDb !== "undefined" && playerDb && playerDb.rpg && playerDb.rpg.golden;
    return new Set(Array.isArray(g) ? g.filter(rpgIso) : []);
  } catch (err) {
    return new Set();
  }
}

// Desafio do boss dourado: "o dobro" de verdade onde dá (semana só tem 7 dias)
function rpgGoldSetup(boss, setup, sleepGoal) {
  if (boss.id === "golem") return { target: setup.target * 2, hp: setup.hp };
  if (boss.id === "dragao") return { target: rpgRound(RPG_STEPS_BASE + (setup.target - RPG_STEPS_BASE) * 2, 500), hp: setup.hp };
  if (boss.id === "kraken") return { target: setup.target * 2, hp: setup.hp };
  if (boss.id === "lich") return { target: Math.max(sleepGoal, setup.target), hp: Math.min(7, setup.hp + 2) };
  if (boss.id === "hidra") return { target: setup.target * 2, hp: setup.hp };
  return { target: 1, hp: 7 };
}

// Falas do Cloba quando o boss cai (sorteio fixo pela semana)
const RPG_KILL_LINES = [
  "Nunca foi sorte, Cloba. Nunca foi sorte. 🙏",
  "Chama o SAMU pro boss que aqui é só treino.",
  "Esse boss vai precisar de um ano de terapia.",
  "O Killua viu e já tá pedindo autógrafo.",
  "Diablo IV? Fichinha. Aqui é Toba RPG.",
  "Dropou loot e dignidade. Só uma das duas presta.",
  "O Gon tá cheirando o loot. Deixa ele.",
  "Boss nerfado na base da disciplina. GG EZ.",
];

/* ---------------------------------------------------------------------
 * Ajudinhas
 * ------------------------------------------------------------------- */
function rpgFmt(n, decimals = 0) {
  return Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function rpgFmtSleep(min) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

function rpgIso(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function rpgReadRaw(key) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return { ok: true, data: {} };
    const data = JSON.parse(raw);
    return { ok: Boolean(data && typeof data === "object" && !Array.isArray(data)), data: data && typeof data === "object" ? data : {} };
  } catch (err) {
    return { ok: false, data: {} };
  }
}

function rpgMonday(iso) {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return toIsoDate(date);
}

function rpgDaysBetween(a, b) {
  return Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);
}

function rpgDay(series, date) {
  if (!series[date]) series[date] = { reps: 0, kg: 0, steps: 0, km: 0, trainKm: 0, sleepMin: 0, tasks: 0, ritmo: null, trained: false, xp: { forca: 0, vigor: 0, sabedoria: 0, ouro: 0 } };
  return series[date];
}

/* ---------------------------------------------------------------------
 * 💰 Ouro: dias dentro do ritmo do orçamento (mesma conta do Cofre do Gastos:
 * orçamento diário líquido × dias passados − gasto à vista do mês ≥ 0).
 * Mês sem orçamento diário = não conta. Só lê o TOBA_BANK_DB.
 * ------------------------------------------------------------------- */
function rpgBankStart(bank) {
  const s = String((bank.config && bank.config.startDate) || "");
  if (s.includes("/")) {
    const [d, m, y] = s.split("/");
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  return rpgIso(s) ? s : "";
}

function rpgBankRitmo(bank, today) {
  const out = {};
  const months = bank && bank.months && typeof bank.months === "object" ? bank.months : {};
  const spent = {};
  (Array.isArray(bank.transactions) ? bank.transactions : []).forEach((t) => {
    if (!t || !rpgIso(t.date)) return;
    spent[t.date] = (spent[t.date] || 0) + (Number(t.amount) || 0);
  });
  const start = rpgBankStart(bank);
  const thisMonth = today.slice(0, 7);
  Object.keys(months).filter((mk) => /^\d{4}-\d{2}$/.test(mk) && mk <= thisMonth).forEach((mk) => {
    const base = Number(months[mk] && months[mk].dailyBudget) || 0;
    if (base <= 0) return;
    const [y, m] = mk.split("-").map(Number);
    const total = new Date(y, m, 0).getDate();
    const snap = months[mk].fixedExpensesSnapshot;
    const fixedList = mk < thisMonth && Array.isArray(snap) ? snap : ((bank.config && bank.config.fixedExpenses) || []);
    const fixed = fixedList.reduce((acc, f) => acc + (Number(f && f.amount) || 0), 0);
    let inst = 0;
    (Array.isArray(bank.installments) ? bank.installments : []).forEach((p) => {
      if (!p || !p.startDate) return;
      const [sy, sm] = String(p.startDate).split("-").map(Number);
      const n = Number(p.totalInstallments) || 1;
      const diff = (y - sy) * 12 + (m - sm);
      if (diff >= 0 && diff < n) inst += (Number(p.totalAmount) || 0) / n;
    });
    const net = Math.max(base - inst / total - fixed / total, 0);
    if (net <= 0) return;
    let passed = 0;
    let cum = 0;
    for (let d = 1; d <= total; d++) {
      const iso = `${mk}-${String(d).padStart(2, "0")}`;
      if (iso > today) break;
      if (start && iso < start) continue;
      passed += 1;
      cum += spent[iso] || 0;
      out[iso] = cum <= net * passed + 0.005;
    }
  });
  return out;
}

/* ---------------------------------------------------------------------
 * Série por dia de tudo que dá ponto de atributo
 * ------------------------------------------------------------------- */
function rpgBuildSeries(today) {
  const series = {};
  const health = rpgReadRaw("TOBA_HEALTH_DB");
  const routine = rpgReadRaw("TOBA_ROUTINE_DB");
  const bank = rpgReadRaw("TOBA_BANK_DB");
  const drive = rpgReadRaw("TOBA_DRIVE_DB");
  const h = health.data;

  // 💪 Força + 🦵 km de treino
  (Array.isArray(h.workouts) ? h.workouts : []).forEach((w) => {
    if (!w || !rpgIso(w.date) || w.date > today) return;
    // 🤖 treino que o relógio gravou sozinho (caminhada automática) NÃO é exercício no RPG
    if (w.auto) return;
    const day = rpgDay(series, w.date);
    day.trained = true;
    if (typeof calcWorkoutLift === "function") {
      const lift = calcWorkoutLift(w, h);
      day.reps += Number(lift.reps) || 0;
      day.kg += Number(lift.kg) || 0;
    }
    if (["walking", "bike", "elliptical"].includes(w.type)) day.trainKm += Number(w.distanceKm) || 0;
  });

  // ⌚ passos, km e sono do relógio
  const watchDays = h.watch && h.watch.days && typeof h.watch.days === "object" ? h.watch.days : {};
  Object.keys(watchDays).forEach((date) => {
    if (!rpgIso(date) || date > today) return;
    const w = watchDays[date] || {};
    const steps = Number(w.steps) || 0;
    const km = (Number(w.distanceM) || 0) / 1000;
    const sleep = w.sleep && Number(w.sleep.min) > 0 ? Number(w.sleep.min) : 0;
    if (!steps && !km && !sleep) return;
    const day = rpgDay(series, date);
    day.steps = steps;
    day.km = km;
    day.sleepMin = sleep;
  });
  const sleepGoal = Math.max(RPG_SLEEP_OK, Number(h.watch && h.watch.goals && h.watch.goals.sleepMin) || 450);

  // ✅ tarefas do Routine (rotina marcada + sessões de Task feitas)
  const r = routine.data;
  (Array.isArray(r.log) ? r.log : []).forEach((entry) => {
    if (!entry || !rpgIso(entry.date) || entry.date > today) return;
    rpgDay(series, entry.date).tasks += 1;
  });
  (Array.isArray(r.oneoffs) ? r.oneoffs : []).forEach((o) => {
    (o && Array.isArray(o.sessions) ? o.sessions : []).forEach((s) => {
      if (!s || !s.doneAt || !rpgIso(s.date) || s.date > today) return;
      rpgDay(series, s.date).tasks += 1;
    });
  });

  // 💰 ritmo do Gastos
  const ritmo = rpgBankRitmo(bank.data, today);
  Object.keys(ritmo).forEach((date) => { rpgDay(series, date).ritmo = ritmo[date]; });

  // pontos de cada dia
  Object.keys(series).forEach((date) => {
    const d = series[date];
    d.xp.forca = Math.min(RPG_FORCA_CAP, d.reps + d.kg / 100);
    d.xp.vigor = Math.max(0, Math.min(d.steps, RPG_STEPS_TOP) - RPG_STEPS_BASE) / 100 + Math.min(d.trainKm, RPG_KM_CAP) * 5;
    const sleepPts = d.sleepMin >= RPG_SLEEP_GOOD ? 30 : d.sleepMin >= RPG_SLEEP_OK ? 15 : 0;
    d.xp.sabedoria = sleepPts + Math.min(RPG_TASK_CAP, d.tasks * RPG_TASK_PTS);
    d.xp.ouro = d.ritmo === true ? RPG_OURO_PTS : 0;
  });

  const trips = drive.data && Array.isArray(drive.data.trips) ? drive.data.trips : [];
  const arrived = trips.filter((t) => t && t.arrived && rpgIso(t.date) && t.date <= today).length;
  return {
    series, sleepGoal, arrived,
    ok: health.ok && routine.ok && bank.ok && drive.ok,
    has: { health: Boolean(h.workouts || h.watch), routine: Boolean(r.log), bank: Object.keys(ritmo).length > 0, drive: trips.length > 0 },
  };
}

function rpgAttrLevel(points, T) {
  const p = Math.max(0, Math.min(1, points / T));
  return Math.min(RPG_MAX, 1 + Math.floor(98 * Math.pow(p, RPG_CURVE) + 1e-9));
}

// Pontos (na janela de 365 dias) pra estar no nível
function rpgAttrNeed(level, T) {
  return T * Math.pow((level - 1) / 98, 1 / RPG_CURVE);
}

/* ---------------------------------------------------------------------
 * 👹 Boss da semana
 * ------------------------------------------------------------------- */
function rpgRound(n, step) {
  return Math.round(n / step) * step;
}

// Desafio do boss tirado da média dos 28 dias ANTES da segunda-feira.
function rpgBossSetup(boss, series, monday, sleepGoal) {
  const vals = [];
  let trained = 0;
  for (let i = 28; i >= 1; i--) {
    const d = series[tobaAddDays(monday, -i)];
    if (!d) continue;
    if (boss.id === "golem" && d.reps > 0) { vals.push(d.reps); trained += 1; }
    if (boss.id === "dragao" && d.steps > 0) vals.push(d.steps);
    if (boss.id === "kraken" && (d.km + d.trainKm) > 0) vals.push(Math.max(d.km, d.trainKm));
    if (boss.id === "lich" && d.sleepMin > 0) vals.push(d.sleepMin);
    if (boss.id === "hidra" && d.tasks > 0) vals.push(d.tasks);
    if (boss.id === "goblin" && d.ritmo !== null) vals.push(d.ritmo ? 1 : 0);
  }
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  const need = { golem: 2, dragao: 10, kraken: 10, lich: 10, hidra: 7, goblin: 10 }[boss.id];
  if (vals.length < need) return null;
  if (boss.id === "golem") return { target: Math.max(30, rpgRound(avg * 0.8, 5)), hp: Math.min(5, Math.max(2, Math.round(trained / 4))) };
  if (boss.id === "dragao") return { target: Math.max(3000, rpgRound(avg * 1.05, 500)), hp: 5 };
  if (boss.id === "kraken") return { target: Math.max(2, rpgRound(avg * 1.05, 0.5)), hp: 4 };
  if (boss.id === "lich") return { target: Math.min(sleepGoal, Math.max(RPG_SLEEP_OK, rpgRound(avg + 10, 5))), hp: 5 };
  if (boss.id === "hidra") return { target: Math.max(1, Math.round(avg)), hp: 5 };
  return { target: 1, hp: 5 };
}

function rpgBossValue(boss, d) {
  if (!d) return 0;
  return { golem: d.reps, dragao: d.steps, kraken: Math.max(d.km, d.trainKm), lich: d.sleepMin, hidra: d.tasks, goblin: d.ritmo ? 1 : 0 }[boss.id] || 0;
}

function rpgBossWeek(series, monday, today, sleepGoal, golden = false) {
  const options = RPG_BOSSES.map((boss) => ({ boss, setup: rpgBossSetup(boss, series, monday, sleepGoal) })).filter((x) => x.setup);
  if (!options.length) return null;
  const weekNo = Math.floor(rpgDaysBetween(RPG_EPOCH, monday) / 7);
  const pick = options[((weekNo % options.length) + options.length) % options.length];
  const { boss } = pick;
  const baseSetup = pick.setup;
  const setup = golden ? rpgGoldSetup(boss, baseSetup, sleepGoal) : baseSetup;
  const days = [];
  let hits = 0;
  let killDate = "";
  for (let i = 0; i < 7; i++) {
    const date = tobaAddDays(monday, i);
    const d = series[date];
    const value = rpgBossValue(boss, d);
    const future = date > today;
    // 👺 Goblin: o dia de hoje ainda não fechou (pode estourar até a meia-noite)
    const pending = boss.id === "goblin" && date === today;
    const hit = !future && !pending && (boss.id === "goblin" ? Boolean(d && d.ritmo === true) : value >= setup.target);
    if (hit) {
      hits += 1;
      if (hits === setup.hp && !killDate) killDate = date;
    }
    days.push({ date, value, hit, future, pending, today: date === today });
  }
  const sunday = tobaAddDays(monday, 6);
  const defeated = hits >= setup.hp;
  const status = defeated ? "won" : sunday < today ? "fled" : "live";
  const lines = RPG_KILL_LINES;
  return {
    monday, sunday, boss, golden, baseTarget: baseSetup.target, baseHp: baseSetup.hp, target: setup.target, hp: setup.hp, hits: Math.min(hits, setup.hp), extra: Math.max(0, hits - setup.hp),
    left: Math.max(0, setup.hp - hits), defeated, killDate, status, days, weekNo,
    line: lines[((weekNo % lines.length) + lines.length) % lines.length],
  };
}

/* ---------------------------------------------------------------------
 * Tudo junto: calcRpg(today) -> ficha, boss da semana e cemitério
 * ------------------------------------------------------------------- */
function calcRpg(todayInput) {
  const today = rpgIso(todayInput) ? todayInput : toIsoDate(todayInput || new Date());
  const built = rpgBuildSeries(today);
  const { series } = built;
  const dates = Object.keys(series).sort();
  const monday = rpgMonday(today);
  const lastMonday = tobaAddDays(monday, -7);

  const totals = { forca: 0, vigor: 0, sabedoria: 0, ouro: 0 }; // últimos 365 dias
  const totalsBefore = { forca: 0, vigor: 0, sabedoria: 0, ouro: 0 }; // janela que fechou domingo passado
  const winStart = tobaAddDays(today, -(RPG_WINDOW - 1));
  const beforeEnd = tobaAddDays(monday, -1);
  const beforeStart = tobaAddDays(beforeEnd, -(RPG_WINDOW - 1));
  const todayPts = { forca: 0, vigor: 0, sabedoria: 0, ouro: 0 };
  const weekPts = { forca: 0, vigor: 0, sabedoria: 0, ouro: 0 };
  const lastWeekPts = { forca: 0, vigor: 0, sabedoria: 0, ouro: 0 };
  dates.forEach((date) => {
    const xp = series[date].xp;
    RPG_ATTRS.forEach((a) => {
      if (date >= winStart) totals[a.id] += xp[a.id];
      if (date >= beforeStart && date <= beforeEnd) totalsBefore[a.id] += xp[a.id];
      if (date === today) todayPts[a.id] += xp[a.id];
      if (date >= monday) weekPts[a.id] += xp[a.id];
      else if (date >= lastMonday) lastWeekPts[a.id] += xp[a.id];
    });
  });
  // nível do atributo antes desta semana (pra mostrar ▲ quanto subiu)
  const attrs = RPG_ATTRS.map((a) => {
    const level = rpgAttrLevel(totals[a.id], a.T);
    const before = rpgAttrLevel(totalsBefore[a.id], a.T);
    const floor = rpgAttrNeed(level, a.T);
    const next = level >= RPG_MAX ? null : rpgAttrNeed(level + 1, a.T);
    const ratio = next === null ? 1 : Math.min(1, (totals[a.id] - floor) / (next - floor));
    return { ...a, points: totals[a.id], level, before, ratio, next, today: todayPts[a.id], week: weekPts[a.id], lastWeek: lastWeekPts[a.id] };
  });

  // Classe
  const sorted = [...attrs].sort((a, b) => b.level - a.level || b.points / b.k - a.points / a.k);
  const max = sorted[0].level;
  const min = sorted[sorted.length - 1].level;
  let classId = sorted[0].id;
  if (max <= 2) classId = "aldeao";
  else if (max - min <= 3 && min >= 10) classId = "paladino";
  const cls = RPG_CLASSES[classId];
  const asphalt = built.arrived >= RPG_ASPHALT_MIN;
  const className = `${cls.name}${asphalt ? " do Asfalto" : ""}`;
  const power = attrs.reduce((s, a) => s + a.level, 0);

  // Bosses: toda semana desde o 1º dado (+28 dias de média) até a atual
  const graveyard = [];
  const fights = {}; // { bossId: { seen, won, fled, last } } = toda semana que ele apareceu
  let current = null;
  const goldenWeeks = rpgGoldenWeeks();
  if (dates.length) {
    let m = tobaAddDays(rpgMonday(dates[0]), 7);
    let guard = 0;
    while (m <= monday && guard < 1500) {
      const week = rpgBossWeek(series, m, today, built.sleepGoal, goldenWeeks.has(m));
      if (week && m === monday) current = week;
      if (week) {
        fights[week.boss.id] = fights[week.boss.id] || { seen: 0, won: 0, fled: 0, last: "", goldUsed: 0 };
        if (week.golden) fights[week.boss.id].goldUsed += 1;
        const f = fights[week.boss.id];
        f.seen += 1;
        if (week.defeated) f.won += 1;
        else if (week.status === "fled") f.fled += 1;
        f.last = week.monday;
      }
      if (week && week.defeated) graveyard.push(week);
      m = tobaAddDays(m, 7);
      guard += 1;
    }
  }
  const killsByBoss = {};
  graveyard.forEach((w) => { killsByBoss[w.boss.id] = (killsByBoss[w.boss.id] || 0) + 1; });

  return {
    today, monday, series, attrs, classId, cls, className, asphalt, arrived: built.arrived, power,
    current, graveyard, killsByBoss, fights,
    tickets: rpgTickets(killsByBoss, fights),
    goldKills: graveyard.filter((w) => w.golden).length, sleepGoal: built.sleepGoal, ok: built.ok, has: built.has,
  };
}

/* ---------------------------------------------------------------------
 * Conquistas do RPG (cat "rpg"): entram no álbum do Perfil pelo computePlayer.
 * Item novo do Perfil = avatar com achievement: "rpg-b-<boss>" (toba-player.js).
 * ------------------------------------------------------------------- */
const RPG_ACHIEVEMENTS = [
  ...RPG_BOSSES.map((b) => ({
    id: `rpg-b-${b.id}`, cat: "rpg", tier: "prata", icon: b.icon, name: `Caiu: ${b.name}`,
    desc: `${b.death} Dropou o avatar ${b.icon} no 🧱 Personalizar.`,
    hint: `Derrote o ${b.name} quando ele aparecer como boss da semana (🗡️ Toba RPG no Perfil).`,
    metric: (s) => s[`rpgB_${b.id}`], goal: 1,
  })),
  { id: "rpg-1", cat: "rpg", tier: "bronze", icon: "🗡️", name: "Primeiro sangue (pixelado)", desc: "Primeiro boss da semana derrotado. Os bosses já tão comentando no grupo deles.", hint: "Derrote um boss da semana no 🗡️ Toba RPG.", metric: (s) => s.rpgBosses, goal: 1 },
  { id: "rpg-5", cat: "rpg", tier: "prata", icon: "⚔️", name: "Matador de chefão", desc: "5 bosses no chão. O sindicato dos bosses abriu processo.", hint: "Derrote 5 bosses da semana.", metric: (s) => s.rpgBosses, goal: 5 },
  { id: "rpg-10", cat: "rpg", tier: "ouro", icon: "🏹", name: "Caçador de Bosses", desc: "10 bosses derrotados. Teu nome tá no cartaz de procurado do submundo.", hint: "Derrote 10 bosses da semana.", metric: (s) => s.rpgBosses, goal: 10, title: "🗡️ Caçador de Bosses" },
  { id: "rpg-25", cat: "rpg", tier: "ouro", icon: "🪦", name: "Coveiro oficial", desc: "25 túmulos no Cemitério dos Bosses. Já dá pra cobrar visita.", hint: "Derrote 25 bosses da semana.", metric: (s) => s.rpgBosses, goal: 25 },
  { id: "rpg-52", cat: "rpg", tier: "lenda", icon: "👑", name: "Um ano de pancadaria", desc: "52 bosses: um ano inteiro de semana vencida. Nunca foi sorte, Cloba. Nunca foi sorte.", hint: "Derrote 52 bosses da semana.", metric: (s) => s.rpgBosses, goal: 52, title: "👑 Rei dos Bosses" },
  { id: "rpg-ouro", cat: "rpg", tier: "ouro", icon: "✨", name: "Midas da porrada", desc: "Derrotou um boss DOURADO. Dobro de suor, dobro de XP, e o boss virou barra de ouro.", hint: "Derrote o mesmo boss 10 vezes, ganhe a 🎟️ ficha lendária dele e derrote ele DOURADO.", metric: (s) => s.rpgGold, goal: 1, title: "✨ Midas da Porrada" },
  { id: "rpg-ouro5", cat: "rpg", tier: "lenda", icon: "🏛️", name: "Tesouro dos bosses", desc: "5 bosses dourados no chão. O Banco Central quer saber de onde veio tanto ouro.", hint: "Derrote 5 bosses dourados.", metric: (s) => s.rpgGold, goal: 5 },
  { id: "rpg-zoo", cat: "rpg", tier: "lenda", icon: "📖", name: "Bestiário completo", desc: "Derrotou todos os tipos de boss do Toba. O Cloba vai ter que inventar mais.", hint: "Derrote cada um dos bosses do Toba RPG pelo menos uma vez.", metric: (s) => s.rpgKinds, goal: RPG_BOSSES.length, mystery: true },
];

// Linha do tempo pro computePlayer: um passo por boss derrotado (no dia em que caiu).
function calcRpgPlayer(today) {
  const rpg = calcRpg(today);
  const stats = { rpgBosses: 0, rpgKinds: 0, rpgGold: 0 };
  RPG_BOSSES.forEach((b) => { stats[`rpgB_${b.id}`] = 0; });
  const zero = { ...stats };
  const timeline = rpg.graveyard
    .slice()
    .sort((a, b) => a.killDate.localeCompare(b.killDate))
    .map((w) => {
      stats.rpgBosses += 1;
      stats[`rpgB_${w.boss.id}`] += 1;
      stats.rpgKinds = RPG_BOSSES.filter((b) => stats[`rpgB_${b.id}`] > 0).length;
      if (w.golden) stats.rpgGold += 1;
      return { date: w.killDate, stats: { ...stats } };
    });
  // v2.25: boss derrotado dá XP (dourado = dobro)
  const events = rpg.graveyard.map((w) => ({
    date: w.killDate, kind: "boss", xp: RPG_BOSS_XP * (w.golden ? 2 : 1), icon: w.golden ? "✨" : w.boss.icon,
    label: `${w.golden ? "Boss DOURADO" : "Boss"}: ${w.boss.name}`,
  }));
  return { ok: rpg.ok, timeline, zero, rpg, events };
}
