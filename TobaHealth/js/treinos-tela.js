/* =====================================================================
 * Toba Fit · tela dos Treinos (v3.21)
 * Escolher o treino pelo boneco, o mês dia por dia, histórico enxuto,
 * a barra com as anilhas do treino ao vivo e o desfazer.
 * Contas em treinos-contas.js. Só chama treinos.js/sessao.js dentro de função.
 * ===================================================================== */
const TRAIN_TYPE_COLORS = {
  strength: "var(--c-verde)", walking: "var(--c-azul)", bike: "var(--c-azul)", elliptical: "var(--c-azul)",
  saitama: "var(--c-ouro)", home: "var(--c-coral)", stretch: "var(--c-roxo)", custom: "var(--c-coral)",
};
const trainKg = (kg) => (Number(kg) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

/* ---------------------------------------------------------------------
 * Desfazer (barra de baixo)
 * ------------------------------------------------------------------- */
let trainUndoFn = null;
let trainUndoTimer = 0;

function trainOfferUndo(text, fn) {
  trainUndoFn = fn;
  document.getElementById("trainUndoText").textContent = text;
  document.getElementById("trainUndo").hidden = false;
  clearTimeout(trainUndoTimer);
  trainUndoTimer = setTimeout(trainHideUndo, 8000);
}

function trainHideUndo() {
  clearTimeout(trainUndoTimer);
  trainUndoFn = null;
  document.getElementById("trainUndo").hidden = true;
}

// Muda o banco; não gravou = volta tudo como estava e devolve false
function healthCommit(change) {
  const before = JSON.stringify(healthDb);
  change(healthDb);
  if (saveHealthDb({ silent: true })) return true;
  healthDb = JSON.parse(before);
  return false;
}

/* ---------------------------------------------------------------------
 * Bora treinar: um quadradinho por treino salvo, com os músculos dele acesos
 * ------------------------------------------------------------------- */
function routineMuscleMap(routine) {
  const exercises = routine.exercises.map((e) => {
    const info = getStrengthExercise(e.exerciseId);
    return { exerciseId: e.exerciseId, name: info.name, group: info.group, sets: Array.isArray(e.sets) && e.sets.length ? e.sets : [{ reps: 10, kg: 0 }] };
  });
  return renderMuscleMap(calcMuscleHeat([{ type: "strength", date: toIsoDate(), exercises }], healthDb));
}

function renderTrainingStart() {
  const board = calcRoutineBoard(healthDb, toIsoDate());
  const tiles = board.map((r) => `
    <button type="button" class="tr-tile${r.turn ? " is-turn" : ""}" data-click="openRoutineCard" data-routine="${escapeHtml(r.id)}">
      ${r.turn ? '<span class="tr-turn">a vez dele</span>' : ""}
      <span class="tr-body" aria-hidden="true">${routineMuscleMap(r)}</span>
      <span class="tr-name">${escapeHtml(r.name)}</span>
      <span class="tr-when">${r.last ? `${gymAgo(r.days)} · ${r.count}×` : "ainda não fez"}</span>
    </button>`).join("");
  const door = (action, icon, name) => `<button type="button" class="tr-door" data-click="${action}"><span aria-hidden="true">${icon}</span>${name}</button>`;
  return `
    <div class="section-title is-first">Bora treinar</div>
    ${tiles ? `<div class="tr-tiles">${tiles}</div>` : '<p class="tr-first">Teus treinos moram aqui. Começa um 💪 livre, escolhe os exercícios na hora e salva como modelo no fim: na próxima é só tocar.</p>'}
    <div class="tr-doors">
      ${door("startLiveFree", "💪", "Livre")}
      ${door("openHomeStart", "🏠", "Em casa")}
      ${door("openWalkStart", "🚶", "Caminhada")}
    </div>`;
}

// Ficha do treino: o que tem nele e o que tu fez da última vez
function openRoutineCard(routineId) {
  const routine = calcRoutineBoard(healthDb, toIsoDate()).find((r) => r.id === routineId);
  if (!routine) return;
  document.getElementById("liveStartTitle").textContent = routine.name;
  const last = routine.last;
  const lift = last ? getWorkoutLift(last).kg : 0;
  const facts = last ? [last.durationMinutes ? `${formatWorkoutNumber(last.durationMinutes, 0)} min` : "", lift ? `${formatWorkoutNumber(lift, 0)} kg levantados` : ""].filter(Boolean).join(" · ") : "";
  document.getElementById("liveStartList").innerHTML = `
    <div class="tr-card-top">
      <span class="tr-body" aria-hidden="true">${routineMuscleMap(routine)}</span>
      <p>${last ? `<b>Última vez ${gymAgo(routine.days)}</b>${facts ? `<br>${facts}` : ""}` : "<b>Primeira vez</b><br>Agora nasce a marca pra bater."}</p>
    </div>
    <ol class="tr-list">${routine.exercises.map((e) => {
      const sets = getLastStrengthSets(e.exerciseId) || e.sets;
      return `<li><span>${escapeHtml(getLiveExerciseName(e.exerciseId))}</span><b>${escapeHtml(describeStrengthSets(sets) || "")}</b></li>`;
    }).join("")}</ol>
    ${routine.exercises.length ? "" : '<p class="toba-sheet-text">Esse modelo tá sem exercício. Começa assim mesmo e escolhe na hora.</p>'}
    <div class="toba-sheet-footer">
      <button type="button" class="btn btn-primary" data-click="startLiveRoutine" data-routine="${escapeHtml(routine.id)}">▶ Começar treino</button>
    </div>`;
  openTobaModal("liveStartModal");
}

/* ---------------------------------------------------------------------
 * O mês: um risquinho por dia (altura = minutos, cor = tipo do treino)
 * ------------------------------------------------------------------- */
function renderMonthBars(days, { small = false } = {}) {
  const top = Math.max(60, ...days.map((d) => d.minutes));
  return `<span class="tr-bars${small ? " is-small" : ""}" aria-hidden="true">${days.map((d) => {
    const h = d.count ? Math.max(18, Math.round((d.minutes / top) * 100)) : 0;
    return `<i class="${d.count ? "is-on" : d.future ? "is-future" : ""}"${d.count ? ` style="--h:${h}%;--c:${TRAIN_TYPE_COLORS[d.type] || "var(--accent)"}"` : ""}></i>`;
  }).join("")}</span>`;
}

function renderMonthHero(stats, monthKey) {
  const today = toIsoDate();
  const days = calcMonthDays(healthDb.workouts, monthKey, today);
  const [year, month] = monthKey.split("-").map(Number);
  const marks = [1, 8, 15, 22, days.length].map((d) => `<span style="left:${((d - 0.5) / days.length) * 100}%">${d}</span>`).join("");
  const name = new Date(year, month - 1, 1).toLocaleDateString("pt-BR", { month: "long" });
  return `
    <button type="button" class="card tr-month" data-click="openWorkoutMonth" data-month="${monthKey}" aria-label="Abrir ${formatWorkoutMonth(monthKey)}: ${stats.count} ${stats.count === 1 ? "treino" : "treinos"}">
      <span class="tr-month-top">
        <span class="tr-month-big"><b>${stats.count}</b> ${stats.count === 1 ? "treino" : "treinos"} em ${name}</span>
        <span class="workout-chevron" aria-hidden="true">›</span>
      </span>
      <span class="tr-month-sub">${stats.count ? `${formatWorkoutNumber(stats.durationMinutes, 0)} min · treinou em ${stats.activeDays} de ${stats.elapsedDays} dias` : "O mês tá zerado. O primeiro acende o risquinho de hoje."}</span>
      ${renderMonthBars(days)}
      <span class="tr-marks" aria-hidden="true">${marks}</span>
    </button>`;
}

function renderHistoryRow(monthKey, stats) {
  const heat = getMuscleHeat(stats.workouts);
  const top = Object.keys(heat).length ? describeMuscleHeat(heat).top.join(" · ") : "";
  const [year, month] = monthKey.split("-").map(Number);
  const name = new Date(year, month - 1, 1).toLocaleDateString("pt-BR", { month: "long" });
  const facts = [`${stats.count} ${stats.count === 1 ? "treino" : "treinos"}`, stats.lift.kg > 0 ? `${formatWorkoutNumber(stats.lift.kg, 0)} kg` : "", stats.distance > 0 ? `${formatWorkoutNumber(stats.distance, 1)} km` : ""].filter(Boolean).join(" · ");
  return `
    <button type="button" class="tr-row" data-click="openWorkoutMonth" data-month="${monthKey}" aria-label="Abrir ${formatWorkoutMonth(monthKey)}">
      <span class="tr-row-body" aria-hidden="true">${renderMuscleMap(heat)}</span>
      <span class="tr-row-text">
        <span class="tr-row-name">${name}</span>
        <span class="tr-row-facts">${facts}</span>
        ${top ? `<span class="tr-row-top">🔥 ${top}</span>` : ""}
        ${renderMonthBars(calcMonthDays(stats.workouts, monthKey, toIsoDate()), { small: true })}
      </span>
      <span class="workout-chevron" aria-hidden="true">›</span>
    </button>`;
}

function renderHistory(months) {
  let year = "";
  return months.map(({ key, stats }) => {
    const head = key.slice(0, 4) !== year ? `<div class="tr-year">${(year = key.slice(0, 4))}</div>` : "";
    return head + renderHistoryRow(key, stats);
  }).join("");
}

/* ---------------------------------------------------------------------
 * Treino ao vivo: a barra se monta com o peso escolhido na régua
 * ------------------------------------------------------------------- */
let gymBarShown = []; // anilhas desenhadas agora (só as novas entram deslizando)

function gymBarOf(exerciseId) {
  const saved = (readLivePrefs().bars || {})[exerciseId];
  return GYM_BARS.includes(saved) ? saved : GYM_BAR_EXERCISES[exerciseId];
}

function hasGymBar(exerciseId) {
  return GYM_BAR_EXERCISES[exerciseId] !== undefined && healthDb.exerciseSettings?.[exerciseId]?.load !== "perHand";
}

function renderGymBar(kg, exerciseId) {
  const bar = gymBarOf(exerciseId);
  const plates = calcPlates(kg, bar);
  let same = 0;
  while (same < plates.side.length && plates.side[same] === gymBarShown[same]) same += 1;
  gymBarShown = plates.side;
  const stack = (dir) => `<span class="gb-side is-${dir}">${plates.side.map((p, i) => `<i class="gb-plate${i >= same ? " is-new" : ""}" data-kg="${String(p).replace(".", "-")}"></i>`).join("")}</span>`;
  let text;
  if (plates.under) text = `A barra sozinha já pesa ${bar} kg. Troca ela aqui do lado`;
  else if (plates.onlyBar) text = "Só a barra, sem anilha";
  else if (!plates.side.length) text = kg ? `${trainKg(plates.perSide)} kg de cada lado` : "Escolhe o peso na régua";
  else text = `Cada lado: <b>${plates.side.map(trainKg).join(" + ")}</b>${plates.left ? ` <small>(faltam ${trainKg(plates.left)} kg, não tem anilha)</small>` : ""}`;
  return `
    <span class="gb-draw" aria-hidden="true">${stack("left")}<span class="gb-grip"></span>${stack("right")}</span>
    <span class="gb-text" aria-live="polite">${text}</span>`;
}

function gymBarLabel(bar) {
  return bar ? `barra ${bar} kg ⇄` : "sem barra ⇄";
}

function gymBarBlock(set, exerciseId) {
  if (!hasGymBar(exerciseId)) return "";
  const bar = gymBarOf(exerciseId);
  gymBarShown = [];
  return `
    <div class="gb">
      <div id="gymBar">${renderGymBar(set.kg, exerciseId)}</div>
      <button type="button" class="gb-swap" data-click="gymBarSwap" data-exercise="${escapeHtml(exerciseId)}" aria-label="Trocar o peso da barra">${gymBarLabel(bar)}</button>
    </div>`;
}

function updateGymBar(kg, exerciseId) {
  const box = document.getElementById("gymBar");
  if (box) box.innerHTML = renderGymBar(kg, exerciseId);
}

// Diferença pra última vez, embaixo do peso da série em foco
function liveDeltaText(entry, index) {
  const last = getLastStrengthSets(entry.exerciseId);
  const now = entry.sets[index];
  const was = last && (last[index] || last[last.length - 1]);
  if (!was || !now) return "";
  const kg = Math.round((now.kg - (Number(was.kg) || 0)) * 100) / 100;
  if (kg) return `${kg > 0 ? "▲ +" : "▼ −"}${trainKg(Math.abs(kg))} kg que a última`;
  const reps = now.reps - (Number(was.reps) || 0);
  if (reps) return `${reps > 0 ? "▲ +" : "▼ −"}${Math.abs(reps)} ${Math.abs(reps) === 1 ? "rep" : "reps"} que a última`;
  return "igual à última";
}

tobaActions({
  trainUndo: () => {
    const fn = trainUndoFn;
    trainHideUndo();
    if (fn) fn();
  },
  openRoutineCard: (el) => openRoutineCard(el.dataset.routine),
  openWalkStart: () => openLiveStart("walk"),
  // −5 / −2,5 / +2,5 / +5: mexe na régua do kg sem arrastar
  liveNudgeKg: (el) => {
    const entry = liveSession?.exercises[liveSession.current];
    const index = getLiveFocusIndex(entry);
    if (index < 0) return;
    const kg = clampLiveKg(entry.sets[index].kg + Number(el.dataset.delta));
    liveKgWheel?.setValue(kg);
    setLiveSetValue(index, "kg", kg);
  },
  gymBarSwap: (el) => {
    const id = el.dataset.exercise;
    const next = GYM_BARS[(GYM_BARS.indexOf(gymBarOf(id)) + 1) % GYM_BARS.length];
    storeLivePrefs({ bars: { ...(readLivePrefs().bars || {}), [id]: next } });
    el.textContent = gymBarLabel(next);
    const entry = liveSession?.exercises[liveSession.current];
    const index = getLiveFocusIndex(entry);
    if (index >= 0) updateGymBar(entry.sets[index].kg, id);
  },
});
