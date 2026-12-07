/* =====================================================================
 * Toba Health · 🟣 Elástico por SÉRIES × REPS ao vivo (v2.57)
 * Pedido do Rafa: "faz muito mais sentido ser por repetição e não por
 * tempo" + "eu monto o treino, então escolho o número de reps" + "enquanto
 * tá rodando deveria aparecer tipo + fiz mais?" + "vê o módulo da academia
 * e faz algo similar pro elástico".
 *
 * Os planos el-* agora rodam igual a academia (sessao.js): exercício por
 * exercício, cada um com as séries dele, régua de reps, ✓ Série feita e o
 * MESMO timer de descanso (liveSession.rest, startLiveRest/renderLiveRest).
 * O motor de intervalos do 🏠 (sessao-casa.js) segue nos outros planos e
 * no treino de elástico por tempo que já estava rolando antes do patch.
 *
 * Mesma chave do treino ao vivo, kind "home", com:
 *   liveSession.home.mode = "sets"
 *   liveSession.home.list = [{ id, skipped, sets: [{ reps, done }] }]
 *   liveSession.home.cur  = índice do exercício na tela
 * (+ plan, bands, split, feel, finished, finishedAt de sempre). Exercício de
 * um lado só (sides / rosca ✋) = reps de CADA lado.
 * Montagem (abertura): pref elasticSets { planId: { exerciseId: { sets, reps } } }
 * (padrão = voltas do plano × 12, abdominal/encolhimento 15). Descanso: pref
 * elasticRest (s, padrão 60; muda nos chips do timer).
 * Salvo: home.mode "sets", home.sets { exerciseId: [reps...] } e home.done em
 * segundos equivalentes (homeSetsDone, health-metrics.js).
 *
 * Carregado DEPOIS de sessao-casa.js e ANTES de treinos.js.
 * ===================================================================== */

const ELASTIC_REST_DEFAULT = 60;
const ELASTIC_SETS_MAX = 8;
let elasticFocus = null; // série em foco (só tela; null = primeira não feita)

function isHomeSets(session = liveSession) {
  return Boolean(session && session.kind === "home" && session.home && session.home.mode === "sets");
}

function elasticRestPref() {
  const secs = Number(readLivePrefs().elasticRest);
  return secs > 0 ? secs : ELASTIC_REST_DEFAULT;
}

function elasticClampSets(value) {
  return Math.min(ELASTIC_SETS_MAX, Math.max(1, Math.round(Number(value) || 3)));
}

/* ---------------------------------------------------------------------
 * 🔢 Montagem: séries × reps de cada exercício (o Toba lembra por plano)
 * ------------------------------------------------------------------- */
function elasticPlanSetup(plan) {
  if (!plan) return [];
  const saved = (readLivePrefs().elasticSets || {})[plan.id] || {};
  return plan.list.filter((id) => getHomeExercise(id)).map((id) => {
    const row = saved[id] || {};
    return { id, sets: elasticClampSets(row.sets || plan.rounds), reps: elasticClampReps(row.reps || elasticDefaultReps(id)) };
  });
}

function elasticStoreSetup(planId, exerciseId, patch) {
  const all = { ...(readLivePrefs().elasticSets || {}) };
  const plan = { ...(all[planId] || {}) };
  plan[exerciseId] = { ...(plan[exerciseId] || {}), ...patch };
  all[planId] = plan;
  storeLivePrefs({ elasticSets: all });
}

// Tempo estimado: as reps no ritmo do exercício + o descanso entre as séries
function elasticPlanSeconds(plan, opts = homeSplitOpts(plan)) {
  let secs = 0;
  let sets = 0;
  elasticPlanSetup(plan).forEach((row) => {
    const rpm = getHomeExercise(row.id)?.rpm || 14;
    secs += (row.sets * row.reps * (homeIsSplit(row.id, opts) ? 2 : 1) * 60) / rpm;
    sets += row.sets;
  });
  return Math.round(secs + Math.max(0, sets - 1) * elasticRestPref());
}

function elasticPlanTotalSets(plan) {
  return elasticPlanSetup(plan).reduce((sum, row) => sum + row.sets, 0);
}

// [12, 12, 12] = "3 × 12"; [13] = "1 × 13"; [12, 12, 10] = "12, 12, 10"
function elasticRepsText(reps) {
  if (!reps || !reps.length) return "";
  return reps.every((n) => n === reps[0]) ? `${reps.length} × ${reps[0]}` : reps.join(", ");
}

function elasticStepper(planId, exerciseId, field, value, label) {
  const btn = (delta, text, aria) => `<button type="button" class="elastic-step-btn" data-click="elasticSetupStep" data-plan="${planId}" data-ex="${exerciseId}" data-field="${field}" data-delta="${delta}" aria-label="${aria}">${text}</button>`;
  return `<span class="elastic-step">${btn(-1, "−", `Menos ${label}`)}<b>${value}</b><small>${label}</small>${btn(1, "+", `Mais ${label}`)}</span>`;
}

// Linha da abertura: [− 3 séries +] [− 12 reps +]
function elasticSetupHtml(plan, row) {
  return `<span class="elastic-steps">${elasticStepper(plan.id, row.id, "sets", row.sets, row.sets === 1 ? "série" : "séries")}${elasticStepper(plan.id, row.id, "reps", row.reps, "reps")}</span>`;
}

function elasticSetupStep(el) {
  const plan = getHomePlan(el.dataset.plan);
  const row = elasticPlanSetup(plan).find((item) => item.id === el.dataset.ex);
  if (!plan || !row) return;
  const delta = Number(el.dataset.delta) || 0;
  if (el.dataset.field === "sets") elasticStoreSetup(plan.id, row.id, { sets: elasticClampSets(row.sets + delta) });
  else elasticStoreSetup(plan.id, row.id, { reps: elasticClampReps(row.reps + delta) });
  openHomeIntro(plan.id, { keepScroll: true });
}

// Última vez desse exercício num treino por séries: { reps: [...], band, date }
function elasticLastSets(exerciseId) {
  const list = (healthDb.workouts || [])
    .filter((workout) => workout.type === "home" && isHomeSetsWorkout(workout) && Array.isArray(workout.home.sets[exerciseId]))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
  for (const workout of list) {
    const reps = workout.home.sets[exerciseId].map((n) => Math.round(Number(n) || 0)).filter((n) => n > 0);
    if (reps.length) return { reps, band: workout.home.bands?.[exerciseId] || "", date: workout.date };
  }
  return null;
}

/* ---------------------------------------------------------------------
 * ▶ Começar
 * ------------------------------------------------------------------- */
function startElasticLive(plan) {
  const setup = elasticPlanSetup(plan);
  if (!setup.length) return;
  const now = Date.now();
  const rest = elasticRestPref();
  liveSession = {
    v: 1,
    id: `s-${now}-${Math.random().toString(36).slice(2, 6)}`,
    kind: "home",
    startedAt: now,
    date: toIsoDate(),
    routineId: "",
    title: plan.name,
    current: 0,
    exercises: [],
    home: normalizeHomeLive({
      plan: plan.id,
      mode: "sets",
      split: homeSplitFor(plan),
      bands: homeStartBands(plan),
      cur: 0,
      list: setup.map((row) => ({ id: row.id, sets: Array.from({ length: row.sets }, () => ({ reps: row.reps, done: false })) })),
    }),
    rest: { duration: rest, startedAt: null, endsAt: null, alerted: false },
    restDefault: rest,
    updatedAt: now,
  };
  elasticFocus = null;
  storeLiveSession();
  closeTobaModal("liveStartModal");
  closeTobaModal("workoutModal");
  openLiveSessionView();
  liveBuzz(120);
  homeSpeak(`Bora! Primeiro: ${elasticSayName(liveSession.home, 0)}`);
}

// "Remada sentada, elástico roxo, 12 repetições cada lado"
function elasticSayName(data, index) {
  const entry = data.list[index];
  if (!entry) return "";
  const exercise = getHomeExercise(entry.id);
  const band = getElasticBand(data.bands[entry.id] || elasticPick(entry.id));
  const next = entry.sets.find((set) => !set.done) || entry.sets[0];
  const split = homeIsSplit(entry.id, homeStepOpts(data));
  return `${exercise?.name || ""}${band ? `, elástico ${band.name.toLowerCase()}` : ""}${next ? `, ${next.reps} repetições${split ? " cada lado" : ""}` : ""}`;
}

/* ---------------------------------------------------------------------
 * Contas
 * ------------------------------------------------------------------- */
function elasticExDone(entry) {
  return entry.sets.length > 0 && entry.sets.every((set) => set.done);
}

function elasticCounts(data) {
  let sets = 0;
  let done = 0;
  let reps = 0;
  const opts = homeStepOpts(data);
  data.list.forEach((entry) => {
    sets += entry.sets.length;
    entry.sets.forEach((set) => {
      if (!set.done) return;
      done += 1;
      reps += set.reps * (homeIsSplit(entry.id, opts) ? 2 : 1);
    });
  });
  return { exercises: data.list.length, completed: data.list.filter(elasticExDone).length, sets, done, reps };
}

// Próximo exercício que ainda falta (nem completo nem pulado), dando a volta
function elasticNextEx(data, from) {
  const list = data.list;
  for (let step = 1; step <= list.length; step += 1) {
    const index = (from + step) % list.length;
    if (index !== from && !elasticExDone(list[index]) && !list[index].skipped) return index;
  }
  return -1;
}

function elasticFocusIndex(entry) {
  if (!entry) return -1;
  if (elasticFocus !== null && entry.sets[elasticFocus]) return elasticFocus;
  return entry.sets.findIndex((set) => !set.done);
}

// Séries feitas { exerciseId: [reps...] }
function elasticSetsOf(data) {
  const out = {};
  data.list.forEach((entry) => {
    const reps = entry.sets.filter((set) => set.done).map((set) => set.reps);
    if (reps.length) out[entry.id] = (out[entry.id] || []).concat(reps);
  });
  return out;
}

// home.done (segundos equivalentes) a partir das séries marcadas
function elasticSyncDone(data) {
  const reps = getHomeSetReps({ home: { mode: "sets", sets: elasticSetsOf(data), split: data.split || [] } }) || {};
  data.done = homeSetsDone(reps);
  data.sides = {};
}

/* ---------------------------------------------------------------------
 * Tela ao vivo (igual a academia)
 * ------------------------------------------------------------------- */
function renderElasticLive(session) {
  const data = session.home;
  const plan = getHomePlan(data.plan);
  const counts = elasticCounts(data);
  const percent = data.finished ? 100 : counts.sets ? Math.round((counts.done / counts.sets) * 100) : 0;
  const top = `
    <div class="live-top">
      <div class="live-top-text">
        <span class="live-badge">● AO VIVO</span>
        <strong class="live-title">${plan?.icon || "🟣"} ${escapeHtml(session.title)}</strong>
      </div>
      <div class="live-clock" id="liveClock" role="timer" aria-label="Tempo de treino">${formatLiveClock(homeMovingMs(session))}</div>
    </div>
    <div class="live-progress">
      <div class="live-progress-bar"><span style="width: ${percent}%"></span></div>
      <span class="live-progress-text">${counts.completed}/${counts.exercises} exercícios · ${counts.done}/${counts.sets} séries · ${counts.reps} reps</span>
    </div>`;
  if (data.finished) return top + renderHomeDone(session);

  const entry = data.list[data.cur] || null;
  const dots = data.list.map((item, index) => {
    const cls = [index === data.cur ? "is-current" : "", elasticExDone(item) ? "is-done" : "", item.skipped ? "is-skipped" : ""].filter(Boolean).join(" ");
    return `<button type="button" class="live-dot ${cls}" data-click="elasticGoTo" data-index="${index}" aria-label="${index + 1}: ${escapeHtml(getHomeExercise(item.id)?.name || item.id)}">${elasticExDone(item) ? "✓" : index + 1}</button>`;
  }).join("");

  return `${top}
    ${data.list.length ? `<div class="live-dots">${dots}</div>` : ""}
    ${entry ? renderElasticExercise(session, entry) : tobaEmpty("🟣", "Nenhum exercício", "Volta na abertura e monta o treino.", { compact: true })}
    ${entry ? `
      <div class="live-nav">
        <button type="button" class="btn btn-secondary" data-click="elasticGoTo" data-index="${data.cur - 1}"${data.cur > 0 ? "" : " disabled"}>‹ Anterior</button>
        <button type="button" class="btn btn-secondary" data-click="elasticToggleSkip">${entry.skipped ? "↩ Desfazer" : "Pular ⏭"}</button>
        <button type="button" class="btn btn-secondary" data-click="elasticGoTo" data-index="${data.cur + 1}"${data.cur < data.list.length - 1 ? "" : " disabled"}>Próximo ›</button>
      </div>` : ""}
    <div class="live-footer">
      <label class="live-check">
        <input type="checkbox" data-change="homeToggleVoice"${readHomePrefs().voice ? " checked" : ""} />
        <span>🔊 Voz falando o próximo exercício, a cor e as reps</span>
      </label>
      ${renderLiveAwakeToggle()}
      <button type="button" class="btn btn-primary live-finish" data-click="homeFinishNow">🏁 Terminar treino</button>
      <button type="button" class="btn btn-secondary" data-click="discardLiveSession">Cancelar treino</button>
    </div>`;
}

function renderElasticExercise(session, entry) {
  const data = session.home;
  const exercise = getHomeExercise(entry.id);
  const split = homeIsSplit(entry.id, homeStepOpts(data));
  const each = split ? " cada lado" : "";
  const band = data.bands[entry.id] || elasticPick(entry.id);
  const last = elasticLastSets(entry.id);
  const lastBand = last && getElasticBand(last.band);
  const focus = elasticFocusIndex(entry);
  const rows = entry.sets.map((set, index) => {
    if (index === focus) {
      return `
        <div class="live-set is-focus">
          <div class="live-set-head">
            <span class="live-set-label">${index + 1}ª série${set.done ? " ✓" : ""}</span>
            <span class="live-set-preview" id="elasticFocusPreview">${set.reps} reps${each}</span>
          </div>
          <div class="live-wheel" data-wheel="elastic" data-set="${index}"></div>
          <div class="elastic-more">
            <span>💪 Fiz mais?</span>
            ${[1, 2, 5].map((n) => `<button type="button" class="live-chip" data-click="elasticMoreReps" data-set="${index}" data-delta="${n}">+${n}</button>`).join("")}
            <button type="button" class="live-chip" data-click="elasticMoreReps" data-set="${index}" data-delta="-1" aria-label="Uma a menos">−1</button>
          </div>
          ${set.done
            ? `<button type="button" class="btn btn-primary live-done-btn" data-click="elasticCloseFocus">✓ Pronto, corrigido</button>`
            : `<button type="button" class="btn btn-primary live-done-btn" data-click="elasticToggleSet" data-set="${index}">✓ Série feita</button>`}
        </div>`;
    }
    return `
      <div class="live-set${set.done ? " is-done" : ""}">
        <button type="button" class="live-set-main" data-click="elasticFocusSet" data-set="${index}" aria-label="${set.done ? "Corrigir" : "Ir pra"} a ${index + 1}ª série">
          <span class="live-set-label">${index + 1}ª</span>
          <span class="live-set-value" data-row="${index}">${set.reps} reps${each}${set.done ? ' <small class="elastic-fix">✏️</small>' : ""}</span>
        </button>
        <button type="button" class="live-set-check" data-click="elasticToggleSet" data-set="${index}" aria-label="${set.done ? "Desmarcar" : "Marcar"} a ${index + 1}ª série como feita">${set.done ? "✓" : ""}</button>
      </div>`;
  }).join("");

  let complete = "";
  if (focus === -1) {
    const next = elasticNextEx(data, data.cur);
    complete = entry.sets.length
      ? `<div class="live-complete">
          <strong>✅ Exercício completo!</strong>
          ${next !== -1
            ? `<button type="button" class="btn btn-primary" data-click="elasticGoTo" data-index="${next}">Próximo: ${escapeHtml(getHomeExercise(data.list[next].id)?.name || "")} ›</button>`
            : '<button type="button" class="btn btn-primary" data-click="homeFinishNow">🏁 Tudo feito! Finalizar treino</button>'}
        </div>`
      : '<p class="live-hint">Sem séries. Toca em + Série.</p>';
  }

  const lastText = last
    ? `última vez ${elasticRepsText(last.reps)}${lastBand ? ` · ${lastBand.dot} ${escapeHtml(lastBand.name)}` : ""}`
    : "primeira vez por reps 🆕";
  return `
    <div class="live-exercise elastic-exercise">
      <div class="home-stage is-work elastic-stage">
        ${homeFigureSvg(entry.id, { size: "lg", band })}
      </div>
      <div class="live-exercise-head">
        <div>
          <div class="live-exercise-name">${escapeHtml(exercise?.name || entry.id)}</div>
          <div class="live-exercise-meta">${split ? "✋ cada lado · " : ""}${lastText}</div>
          ${exercise?.band ? `<div class="elastic-live">${elasticChip(entry.id, band, "homeCycleBand")}<small>toca pra trocar a cor</small></div>` : ""}
        </div>
        ${entry.skipped ? '<span class="live-skip-badge">⏭ Pulado</span>' : ""}
      </div>
      <details class="elastic-how">
        <summary>❔ Como faz</summary>
        <p>${escapeHtml(exercise?.how || "")}</p>
        ${split && exercise?.sideOpt ? `<p>✋ Um braço por vez: faz as reps com o esquerdo e depois com o direito.</p>` : ""}
        ${exercise?.tip ? `<p>💡 ${escapeHtml(exercise.tip)}</p>` : ""}
      </details>
      <div class="live-sets">${rows}</div>
      ${complete}
      <div class="btn-row live-set-actions">
        <button type="button" class="btn btn-secondary" data-click="elasticRemoveSet"${entry.sets.length ? "" : " disabled"}>− Série</button>
        <button type="button" class="btn btn-secondary" data-click="elasticAddSet">+ Série</button>
      </div>
    </div>`;
}

// Régua de reps da série em foco (chamado pelo renderLiveSession)
function elasticMountWheels(box) {
  const data = liveSession?.home;
  const entry = data?.list[data.cur];
  if (!entry) return;
  box.querySelectorAll('.live-wheel[data-wheel="elastic"]').forEach((el) => {
    const setIndex = Number(el.dataset.set);
    if (!entry.sets[setIndex]) return;
    liveWheels.push(tobaWheelPicker(el, {
      min: 1,
      max: ELASTIC_SET_MAX,
      step: 1,
      value: entry.sets[setIndex].reps,
      majorEvery: 5,
      unit: "reps",
      label: "Repetições",
      onChange: (value) => elasticSetValue(setIndex, value),
    }));
  });
}

// A régua mexe só no dado e nos textos (sem redesenhar). Séries seguintes
// ainda não feitas com o mesmo número acompanham, igual a academia.
function elasticSetValue(setIndex, value) {
  const data = liveSession?.home;
  const entry = data?.list[data.cur];
  if (!entry || !entry.sets[setIndex]) return;
  const each = homeIsSplit(entry.id, homeStepOpts(data)) ? " cada lado" : "";
  const old = entry.sets[setIndex].reps;
  entry.sets[setIndex].reps = elasticClampReps(value);
  entry.sets.forEach((set, index) => {
    if (index <= setIndex || set.done || set.reps !== old) return;
    set.reps = entry.sets[setIndex].reps;
    const row = document.querySelector(`#liveSessionContent [data-row="${index}"]`);
    if (row) row.textContent = `${set.reps} reps${each}`;
  });
  const preview = document.getElementById("elasticFocusPreview");
  if (preview) preview.textContent = `${entry.sets[setIndex].reps} reps${each}`;
  if (entry.sets[setIndex].done) elasticSyncDone(data);
  storeLiveSessionSoon();
}

/* ---------------------------------------------------------------------
 * Ações
 * ------------------------------------------------------------------- */
function elasticEntry() {
  const data = liveSession?.home;
  return data && data.mode === "sets" ? data.list[data.cur] || null : null;
}

function elasticToggleSet(el) {
  const data = liveSession?.home;
  const entry = elasticEntry();
  const set = entry?.sets[Number(el.dataset.set)];
  if (!set) return;
  set.done = !set.done;
  elasticFocus = null;
  elasticSyncDone(data);
  if (set.done) {
    entry.skipped = false;
    const counts = elasticCounts(data);
    if (counts.done === counts.sets) {
      endLiveRest();
      liveBuzz([200, 100, 200]);
      tobaToast("Última série! Bora finalizar 🏁");
      homeSpeak("Última série! Termina o treino e salva no Toba.");
    } else {
      startLiveRest();
      if (elasticExDone(entry)) {
        const next = elasticNextEx(data, data.cur);
        if (next !== -1) {
          data.cur = next;
          tobaToast(`✅ ${getHomeExercise(entry.id)?.name || ""} completo! Próximo: ${getHomeExercise(data.list[next].id)?.name || ""}`);
        }
      }
      homeSpeak(`Descansa. ${elasticExDone(entry) ? "Próximo" : "Próxima série"}: ${elasticSayName(data, data.cur)}`);
    }
  }
  storeLiveSession();
  renderLiveSession();
}

// 💪 Fiz mais? +1 / +2 / +5 (ou −1) na série em foco
function elasticMoreReps(el) {
  const data = liveSession?.home;
  const entry = elasticEntry();
  const index = Number(el.dataset.set);
  const set = entry?.sets[index];
  if (!set) return;
  elasticFocus = index;
  const old = set.reps;
  set.reps = elasticClampReps(set.reps + (Number(el.dataset.delta) || 0));
  if (!set.done) {
    entry.sets.forEach((other, i) => {
      if (i > index && !other.done && other.reps === old) other.reps = set.reps;
    });
  }
  if (set.done) elasticSyncDone(data);
  storeLiveSession();
  renderLiveSession();
}

function elasticFocusSet(el) {
  elasticFocus = Number(el.dataset.set);
  renderLiveSession();
}

function elasticCloseFocus() {
  elasticFocus = null;
  storeLiveSession();
  renderLiveSession();
}

function elasticAddSet() {
  const entry = elasticEntry();
  if (!entry || entry.sets.length >= 12) return;
  const last = entry.sets[entry.sets.length - 1] || { reps: elasticDefaultReps(entry.id) };
  entry.sets.push({ reps: last.reps, done: false });
  elasticFocus = entry.sets.length - 1;
  storeLiveSession();
  renderLiveSession();
}

function elasticRemoveSet() {
  const data = liveSession?.home;
  const entry = elasticEntry();
  if (!entry || !entry.sets.length) return;
  entry.sets.pop();
  elasticFocus = null;
  elasticSyncDone(data);
  storeLiveSession();
  renderLiveSession();
}

function elasticGoTo(el) {
  const data = liveSession?.home;
  const index = Number(el.dataset.index);
  if (!data || !data.list[index]) return;
  data.cur = index;
  elasticFocus = null;
  storeLiveSession();
  renderLiveSession();
  document.getElementById("liveSessionContent")?.scrollIntoView({ block: "start" });
}

function elasticToggleSkip() {
  const data = liveSession?.home;
  const entry = elasticEntry();
  if (!entry) return;
  entry.skipped = !entry.skipped;
  elasticFocus = null;
  if (entry.skipped) {
    const next = elasticNextEx(data, data.cur);
    if (next !== -1) data.cur = next;
  }
  storeLiveSession();
  renderLiveSession();
}

// 🏁 Terminar: vale só o que foi marcado
function elasticFinishNow() {
  const data = liveSession?.home;
  if (!data) return;
  if (!data.finished) {
    data.finished = true;
    data.finishedAt = Date.now();
    endLiveRest();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }
  elasticSyncDone(data);
  elasticFocus = null;
  storeLiveSession();
  renderLiveSession();
  window.scrollTo(0, 0);
}

tobaActions({
  elasticSetupStep,
  elasticToggleSet,
  elasticMoreReps,
  elasticFocusSet,
  elasticCloseFocus,
  elasticAddSet,
  elasticRemoveSet,
  elasticGoTo,
  elasticToggleSkip,
});
