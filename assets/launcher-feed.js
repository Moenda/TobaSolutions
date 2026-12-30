/* =====================================================================
 * 📱 Toba Launcher · manda pro APK os números do dia (v2.82, APK 4.3)
 * A tela inicial é nativa e não abre o site: ela mostra a última cópia que
 * este arquivo mandou (TOBA_NATIVE.launcherData). SÓ LEITURA dos bancos.
 * Cada página manda só o que sabe calcular (função que não carregou = pedaço
 * que não vai); o APK junta. Manda ao abrir, ao voltar e ao sair da tela.
 *   tasks/taskDays, meals/mealDays: hoje e mais 2 dias, pra virar a meia-noite
 *   sem abrir o Toba. events (Calendar, desde o APK 4.4). oneoffs (quantas do Task em aberto), garden, diet (👹), protein e meals[].p, steps (💬 cartão do Cloba, APK 4.8), sleep (👿 hora de deitar e acordar).
 * ===================================================================== */
const LAUNCHER_DAYS = 3;

function launcherReadDb(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "null");
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch (err) {
    return null;
  }
}

function launcherFeed(now = new Date()) {
  const out = {};
  const today = toIsoDate(now);
  const days = Array.from({ length: LAUNCHER_DAYS }, (_, i) => tobaAddDays(today, i));
  // um pedaço que quebre não pode levar os outros junto
  const part = (fn) => {
    try {
      fn();
    } catch (err) {
      console.error("launcher-feed", err);
    }
  };

  const routine = launcherReadDb("TOBA_ROUTINE_DB");
  if (routine && typeof calcRoutineTodayList === "function") part(() => {
    const tasks = days.flatMap((date) => calcRoutineTodayList(routine, date)
      .map(({ id, name, emoji, time, done }) => ({ id, date, name, emoji, time, done })));
    Object.assign(out, { tasks, taskDays: days });
  });
  if (routine && typeof routineEventsOn === "function") part(() => {
    out.events = days.flatMap((date) => routineEventsOn(routine, date).filter((x) => !x.fromYesterday)
      .map((x) => ({ date, name: x.event.name, emoji: x.event.emoji || "📅", time: x.allDay ? "" : x.event.time, end: x.end })));
  });
  if (routine && typeof routineOneoffsOf === "function") part(() => {
    out.oneoffs = routineOneoffsOf(routine).filter((o) => !o.archivedAt && !o.doneAt).length;
  });
  if (routine && typeof gardenSummary === "function") part(() => {
    const g = gardenSummary(routine, today);
    out.garden = { date: today, total: g.total, water: g.water.length };
  });

  const diet = launcherReadDb("TOBA_DIET_DB");
  if (diet && diet.plan && typeof dietDay === "function") part(() => {
    const kitchenDb = launcherReadDb("TOBA_KITCHEN_DB");
    const plan = days.map((date) => ({ date, day: dietDay(diet, date, { today, kitchenDb }) }));
    const meals = plan.flatMap(({ date, day }) => day.slots.filter((s) => s.slot.items.length).map(({ slot, entry, totals }) => {
      const names = slot.items.map((i) => dietItemInfo(diet, i, kitchenDb).n).filter(Boolean);
      const food = names.length > 3 ? `${names.slice(0, 3).join(", ")} e mais ${names.length - 3}` : names.join(", ");
      return { id: String(slot.id), date, name: slot.name, time: slot.time, emoji: "🍴", sub: `${food}${totals.kcal ? `\n${Math.round(totals.kcal)} kcal` : ""}`, p: Math.round(totals.p) || 0, done: Boolean(entry) };
    }));
    Object.assign(out, { meals, mealDays: days });
    out.protein = { goal: dietGoal(diet).p || 0, days: Object.fromEntries(plan.map(({ date, day }) => [date, Math.round(day.eaten.p) || 0])) };
  });
  if (diet && typeof calcDietBoss === "function") part(() => {
    const w = calcDietBoss(diet, today).current;
    out.diet = w ? { icon: w.form.icon, left: w.won ? 0 : w.left, hp: w.hp } : {};
  });

  const health = launcherReadDb("TOBA_HEALTH_DB");
  if (health && health.watch && typeof WATCH_NOTA_DEFAULT_GOALS !== "undefined") part(() => {
    const w = health.watch;
    const d = (w.days || {})[today];
    out.steps = { date: today, goal: Number(w.goals && w.goals.steps) || WATCH_NOTA_DEFAULT_GOALS.steps, ...(d && Number(d.steps) >= 0 ? { n: Number(d.steps), at: Number(d.at) || 0 } : {}) };
  });
  if (health && typeof calcSleepBoss === "function") part(() => {
    const boss = calcSleepBoss(health, now);
    const w = boss.current;
    out.sleep = w ? {
      at: now.getTime(), bed: sleepBossClock(w.target), wake: boss.plan && Number(boss.plan.wake) > 0 ? sleepBossClock(boss.plan.wake) : "",
      icon: w.form.icon, left: w.won ? 0 : w.left, hp: SLEEP_BOSS_HP, on: true,
    } : { on: Boolean(boss.active) }; // on sem hora = luta marcada pra começar
  });
  return out;
}

function launcherSend() {
  if (!TOBA_NATIVE || typeof TOBA_NATIVE.launcherData !== "function") return;
  const data = launcherFeed();
  if (Object.keys(data).length) TOBA_NATIVE.launcherData(JSON.stringify(data));
}

setTimeout(launcherSend, 800); // deixa a página desenhar primeiro
document.addEventListener("visibilitychange", launcherSend);
window.addEventListener("pagehide", launcherSend);
