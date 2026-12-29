/* =====================================================================
 * Toba Fit · contas dos Treinos (v3.21). Só conta: não lê tela, não grava.
 * Anilhas da barra, fila dos treinos salvos, dias do mês e recorde ao vivo.
 * Precisa de toba-common.js e health-metrics.js antes.
 * ===================================================================== */
const GYM_PLATES = [20, 15, 10, 5, 2.5, 1.25]; // kg de cada anilha
const GYM_BARS = [20, 15, 10, 8, 0]; // 0 = a pessoa anota só as anilhas
// Exercícios de barra com anilha -> barra mais comum (a pessoa troca no toque)
const GYM_BAR_EXERCISES = {
  "supino-reto-barra": 20,
  "supino-inclinado-barra": 20,
  "supino-declinado": 20,
  "remada-curvada": 20,
  terra: 20,
  "desenvolvimento-barra": 20,
  "agachamento-livre": 20,
  "agachamento-smith": 15,
  stiff: 20,
  "elevacao-pelvica": 20,
  "rosca-direta": 10,
  "triceps-testa": 10,
};

// { side: [anilhas de um lado], perSide, left: kg que não dá pra montar, onlyBar, under }
function calcPlates(kg, bar) {
  const total = Number(kg) || 0;
  const base = Number(bar) || 0;
  let grams = Math.round(((total - base) / 2) * 1000);
  if (total <= 0 || grams < 0) return { side: [], perSide: 0, left: 0, onlyBar: false, under: total > 0 };
  const perSide = grams / 1000;
  const side = [];
  GYM_PLATES.forEach((plate) => {
    while (grams >= plate * 1000) {
      side.push(plate);
      grams -= plate * 1000;
    }
  });
  return { side, perSide, left: Math.round(grams * 2) / 1000, onlyBar: perSide === 0, under: false };
}

function gymDaysBetween(from, to) {
  return Math.round((new Date(`${to}T12:00:00`) - new Date(`${from}T12:00:00`)) / 86400000);
}

function gymAgo(days) {
  if (days <= 0) return "hoje";
  return days === 1 ? "ontem" : `há ${days} dias`;
}

/* Treinos salvos, na ordem em que a pessoa salvou (não pula de lugar).
 * turn = o que tá parado há mais tempo, só com 2+ treinos já feitos. */
function calcRoutineBoard(db, today) {
  const workouts = (db && db.workouts) || [];
  const list = ((db && db.strengthRoutines) || []).map((routine) => {
    const done = workouts
      .filter((w) => w && w.type === "strength" && w.routineId === routine.id && String(w.date) <= today)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
    const exercises = (routine.exercises || []).filter((e) => e && STRENGTH_EXERCISES.some((x) => x.id === e.exerciseId));
    return { id: routine.id, name: String(routine.name || "Treino"), exercises, count: done.length, last: done[0] || null, days: done[0] ? gymDaysBetween(done[0].date, today) : null, turn: false };
  });
  const made = list.filter((r) => r.count && r.exercises.length);
  if (made.length > 1) {
    const idle = made.reduce((a, b) => (b.days > a.days ? b : a));
    if (idle.days > 0 && made.some((r) => r.days < idle.days)) idle.turn = true;
  }
  return list;
}

// Dias do mês: [{ day, date, minutes, count, type (o que mais durou), future }]
function calcMonthDays(workouts, monthKey, today) {
  const [year, month] = monthKey.split("-").map(Number);
  const days = Array.from({ length: new Date(year, month, 0).getDate() }, (_, i) => {
    const date = `${monthKey}-${String(i + 1).padStart(2, "0")}`;
    return { day: i + 1, date, minutes: 0, count: 0, type: "", top: -1, future: date > today };
  });
  (workouts || []).forEach((w) => {
    if (!w || String(w.date).slice(0, 7) !== monthKey || w.date > today) return;
    const slot = days[Number(String(w.date).slice(8, 10)) - 1];
    if (!slot) return;
    const minutes = Math.max(0, Number(w.durationMinutes) || 0);
    slot.minutes += minutes;
    slot.count += 1;
    if (minutes > slot.top) {
      slot.top = minutes;
      slot.type = w.type;
    }
  });
  return days;
}

// Melhor série de um exercício no histórico (mais kg; empate = mais reps)
function calcBestSet(sets) {
  return (sets || []).reduce((best, set) => {
    const reps = Number(set && set.reps) || 0;
    const kg = Number(set && set.kg) || 0;
    if (!reps) return best;
    return !best || kg > best.kg || (kg === best.kg && reps > best.reps) ? { reps, kg } : best;
  }, null);
}

function calcBestEver(workouts, exerciseId) {
  const sets = [];
  (workouts || []).forEach((w) => ((w && w.exercises) || []).forEach((e) => {
    if (e && e.exerciseId === exerciseId) sets.push(...(e.sets || []));
  }));
  return calcBestSet(sets);
}

// Índice da série feita que bateu o recorde (-1 = nenhuma ou 1ª vez do exercício)
function calcLiveRecord(entry, before) {
  if (!before || !entry) return -1;
  const done = entry.sets.map((set) => (set.done ? set : null));
  const best = calcBestSet(done.filter(Boolean));
  if (!best || best.kg < before.kg || (best.kg === before.kg && best.reps <= before.reps)) return -1;
  return done.findIndex((set) => set && Number(set.kg) === best.kg && Number(set.reps) === best.reps);
}

// Séries iguais seguidas viram uma: [{ count, reps, kg }]
function groupEqualSets(sets) {
  const out = [];
  (sets || []).forEach((set) => {
    const reps = Number(set && set.reps) || 0;
    const kg = Number(set && set.kg) || 0;
    if (!reps) return;
    const last = out[out.length - 1];
    if (last && last.reps === reps && last.kg === kg) last.count += 1;
    else out.push({ count: 1, reps, kg });
  });
  return out;
}

// Última vez que o exercício apareceu ANTES deste treino: { date, best } ou null
function calcPreviousBest(workouts, workout, exerciseId) {
  let found = null;
  (workouts || []).forEach((w) => {
    if (!w || String(w.id) === String(workout.id) || String(w.date) > String(workout.date)) return;
    if (w.date === workout.date && String(w.id) > String(workout.id)) return;
    const best = calcBestSet(((w.exercises || []).find((e) => e && e.exerciseId === exerciseId) || {}).sets);
    if (best && (!found || w.date > found.date || (w.date === found.date && String(w.id) > found.id))) found = { date: w.date, id: String(w.id), best };
  });
  return found;
}
