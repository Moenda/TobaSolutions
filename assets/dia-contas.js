/* =====================================================================
 * 🧭 Teu dia (v3.20): o dia de todos os apps numa linha do tempo só.
 * Contas puras: recebem os bancos já lidos e a hora, não tocam na tela nem
 * gravam nada. A tela é o portal-dia.js.
 *
 * Peça do dia = { key, kind, id, emoji, name, at (minutos do dia ou null),
 *   end, done, href, can (dá pra marcar daqui), sub }
 * kind: task (Rotina) · garden (rega) · meal (Ozemtoba) · event (Calendar) ·
 *       oneoff (sessão do Task) · cook (Semana do Kitchen) · bed (hora de deitar)
 * ===================================================================== */
const DIA_LATE_KEEP = 120; // passou da hora e ninguém marcou: segue sendo "a da vez" por 2 h
const DIA_LINKS = {
  task: "./TobaRoutine/TobaRoutine-Rotina.html",
  garden: "./TobaRoutine/TobaRoutine-Garden.html",
  meal: "./TobaDiet/TobaDiet-Index.html",
  event: "./TobaRoutine/TobaRoutine-Calendar.html",
  oneoff: "./TobaRoutine/TobaRoutine-Task.html",
  cook: "./TobaKitchen/TobaKitchen-Semana.html",
  bed: "./TobaHealth/TobaHealth-Boss.html",
};

const diaNowMin = (now) => now.getHours() * 60 + now.getMinutes();
const diaClock = (min) => `${String(Math.floor((((min % 1440) + 1440) % 1440) / 60)).padStart(2, "0")}:${String(Math.round(min % 60)).padStart(2, "0")}`;

// Refeição não tem emoji no plano: vai pela hora, pra não ficar tudo o mesmo prato no trilho
function diaMealEmoji(time) {
  const at = routineTimeToMin(time);
  if (at === null) return "🍽️";
  return at < 630 ? "🍳" : at < 900 ? "🍛" : at < 1080 ? "🍎" : "🍲";
}

/* { today, items (com hora, em ordem), loose (sem hora), blocks (trabalho), late (atrasadas de outros dias),
 *   wakeAt, bedAt, done, total, isEmpty } */
function calcDia({ routine = null, diet = null, health = null, kitchen = null } = {}, now = new Date()) {
  const today = toIsoDate(now);
  const nowMin = diaNowMin(now);
  const items = [];
  const loose = [];
  const push = (x) => {
    const item = { end: null, done: false, can: false, sub: "", href: DIA_LINKS[x.kind], key: `${x.kind}:${x.id}`, ...x };
    (item.at === null ? loose : items).push(item);
  };
  let blocks = [];
  let wakeAt = null;
  let bedAt = null;
  let late = 0;

  if (routine) {
    const agenda = calcRoutineDayAgenda(routine, today, today);
    const fixed = Boolean(routine.dayPlan && routine.dayPlan.configured); // "Meu dia fixo" de fábrica não é horário de ninguém
    wakeAt = fixed ? agenda.wakeAt : null;
    bedAt = fixed ? agenda.sleepAt : null;
    blocks = !fixed ? [] : agenda.blocks.filter((b) => b.kind === "work" && !b.fromYesterday).map((b) => ({ start: b.start, end: b.end, emoji: b.emoji, name: b.name }));
    const water = routineGardenTask(routine, today, today);
    [...agenda.timed, ...agenda.untimed, ...agenda.allDay].forEach((x) => {
      const at = Number.isFinite(x.start) ? x.start : null;
      if (x.kind === "routine") {
        if (!x.skipped) push({ kind: "task", id: String(x.id), emoji: x.emoji, name: x.name, at, done: x.done, can: true });
      } else if (x.kind === "garden") {
        push({ kind: "garden", id: String(x.id), emoji: x.emoji, name: x.name, at: routineTimeToMin(water && water.time), done: x.done, can: true, sub: (water && water.sub) || "" });
      } else if (x.kind === "oneoff") {
        push({ kind: "oneoff", id: String(x.id), emoji: x.emoji, name: x.name, at: null, done: x.done, sub: x.minutes ? routineFormatMinutes(x.minutes) : "" });
      } else if (x.kind === "event") {
        const end = at === null || !(x.end > x.start) ? null : x.end;
        const over = at !== null && !x.toTomorrow && (end === null ? at + 60 : end) <= nowMin;
        push({ kind: "event", id: String(x.id), emoji: x.emoji, name: x.name, at: x.fromYesterday ? null : at, end, done: over, sub: x.note, href: `${DIA_LINKS.event}?date=${today}` });
      }
    });
    late = calcRoutineOverdueList(routine, today).length;
  }

  if (diet && diet.plan) {
    dietDay(diet, today, { today, kitchenDb: kitchen }).slots.filter((s) => s.slot.items.length).forEach(({ slot, entry, totals }) => {
      const names = slot.items.map((i) => dietItemInfo(diet, i, kitchen).n).filter(Boolean);
      push({
        kind: "meal", id: String(slot.id), emoji: diaMealEmoji(slot.time), name: slot.name, at: routineTimeToMin(slot.time), done: Boolean(entry), can: true,
        sub: `${names.slice(0, 2).join(", ")}${names.length > 2 ? ` e mais ${names.length - 2}` : ""}${totals.kcal ? ` · ${Math.round(totals.kcal)} kcal` : ""}`,
      });
    });
  }

  if (kitchen) {
    calcKitchenSummary(kitchen).todayPlan.forEach((r, i) => push({ kind: "cook", id: `${r.id || r.name}-${i}`, emoji: r.emoji || "🍳", name: r.name, at: null }));
  }

  // 👿 a hora do Boss do Sono manda; sem luta, vale o sono do "Meu dia fixo"
  let boss = null;
  // de manhã a noite "de hoje" ainda é a que passou: pergunta pela que vem
  if (health) boss = calcSleepBoss(health, new Date(Math.max(now.getTime(), new Date(`${today}T12:01:00`).getTime()))).current;
  if (boss) bedAt = boss.target + 720;
  if (bedAt !== null) {
    push({ kind: "bed", id: "bed", emoji: "🛌", name: "Deitar", at: bedAt, sub: boss ? `${boss.form.icon} hora do Boss do Sono` : "teu dia fixo", ...(boss ? {} : { href: "./TobaRoutine/TobaRoutine-Agenda.html" }) });
  }

  items.sort((a, b) => a.at - b.at || a.name.localeCompare(b.name));
  loose.sort((a, b) => a.done - b.done);
  const marks = [...items, ...loose].filter((x) => x.can);
  return {
    today, items, loose, blocks, late, wakeAt, bedAt,
    done: marks.filter((x) => x.done).length, total: marks.length,
    isEmpty: !marks.length && ![...items, ...loose].some((x) => x.kind !== "bed"),
  };
}

/* A da vez: evento rolando > a última que passou da hora há pouco > a próxima > a que ficou pra trás > sem hora.
 * Devolve { item, state: "now" | "late" | "next" | "loose" } ou null (dia pago). */
function diaNext(dia, nowMin) {
  const open = dia.items.filter((x) => !x.done && x.kind !== "bed");
  const live = open.find((x) => x.kind === "event" && x.at <= nowMin && nowMin < (x.end === null ? x.at + 60 : x.end));
  if (live) return { item: live, state: "now" };
  const past = open.filter((x) => x.at <= nowMin && x.kind !== "event");
  const recent = past[past.length - 1];
  if (recent && nowMin - recent.at <= DIA_LATE_KEEP) return { item: recent, state: nowMin === recent.at ? "now" : "late" };
  const ahead = open.find((x) => x.at > nowMin);
  if (ahead) return { item: ahead, state: "next" };
  if (recent) return { item: recent, state: "late" };
  const loose = dia.loose.find((x) => !x.done && x.can);
  if (loose) return { item: loose, state: "loose" };
  return null;
}

// "agora", "daqui 4h30", "era 40 min atrás"
function diaWhen(item, nowMin) {
  if (item.at === null) return "hoje, sem hora";
  const diff = item.at - nowMin;
  const span = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}`);
  if (item.done) return "feito";
  if (item.kind === "event" && diff <= 0 && item.end !== null && nowMin < item.end) return `rolando até ${diaClock(item.end)}`;
  if (diff === 0) return "agora";
  return diff > 0 ? `daqui ${span(diff)}` : `passou faz ${span(-diff)}`;
}

/* Trilho: põe cada peça na posição da hora, em 2 fileiras, sem uma cobrir a outra.
 * Sem vaga na hora certa, ela anda pra direita (o risquinho segue marcando a hora de verdade). */
function diaTrack(items, { from, pxHour = 46, size = 46, pad = 23, lanes = 2 }) {
  const free = Array(lanes).fill(-Infinity);
  const pins = items.map((item) => {
    const x = pad + ((item.at - from) / 60) * pxHour;
    let lane = free.findIndex((f) => f <= x);
    if (lane < 0) lane = free.indexOf(Math.min(...free));
    const left = Math.max(x, free[lane]);
    free[lane] = left + size;
    return { item, x, left, lane };
  });
  return { pins, width: Math.max(0, ...pins.map((p) => p.left + pad)), lanes: pins.some((p) => p.lane) ? lanes : 1 };
}

// Horas que o trilho mostra: de acordar (ou da 1ª peça) até deitar (ou a última)
function diaRange(dia, nowMin) {
  const ats = dia.items.map((x) => x.at);
  const from = Math.min(dia.wakeAt === null ? 420 : dia.wakeAt, nowMin, ...ats);
  const to = Math.max(dia.bedAt === null ? 1380 : dia.bedAt, nowMin, ...ats);
  return { from: Math.max(0, Math.floor(from / 60) * 60), to: Math.ceil((to + 1) / 60) * 60 };
}
