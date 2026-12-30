/* =====================================================================
 * Toba Kitchen · 👨‍🍳 Modo cozinha (v3.22, saiu do receitas.js)
 * Passo a passo com a tela acesa, o que entra em cada passo e um timer por
 * passo, vários ao mesmo tempo. Fica guardado em toba_kitchen_live: minimizou
 * ou recarregou, continua. Timer = horário (Date.now), nunca contagem (o
 * celular congela a aba).
 * Vem ANTES do receitas.js (que abre a página) e só usa ele dentro de função.
 * ===================================================================== */
const KITCHEN_LIVE_KEY = "toba_kitchen_live"; // receita aberta no modo cozinha (temporário)
const KITCHEN_PREFS_KEY = "toba_kitchen_prefs"; // { keepAwake }

let cookTicker = 0;
let cookWakeLock = null;
let cookAudio = null;
let cookShownStep = -1; // pra animar só quando o passo muda
let cookLanding = -1; // timer que acabou de ir pra fila de cima

function readCookLive() {
  try {
    const live = JSON.parse(localStorage.getItem(KITCHEN_LIVE_KEY) || "null");
    if (!live || !kitchenRecipe(live.recipeId)) return null;
    const total = kitchenRecipe(live.recipeId).steps.length;
    live.step = Math.max(0, Math.min(Number(live.step) || 0, total - 1));
    live.done = Array.isArray(live.done) ? live.done : [];
    live.timers = normalizeCookTimers(live).filter((t) => t.step >= 0 && t.step < total);
    delete live.timer;
    return live;
  } catch (err) {
    return null;
  }
}

function storeCookLive(live) {
  try {
    if (live) localStorage.setItem(KITCHEN_LIVE_KEY, JSON.stringify(live));
    else localStorage.removeItem(KITCHEN_LIVE_KEY);
    return true;
  } catch (err) {
    console.error("Não consegui guardar o modo cozinha", err);
    showPageMessage("A memória do celular encheu e o modo cozinha não guardou esse toque. Libera um espaço em ⚙️ › Dados & Backup.", { title: "Não guardou", icon: "💾" });
    return false;
  }
}

function readKitchenPrefs() {
  try {
    const prefs = JSON.parse(localStorage.getItem(KITCHEN_PREFS_KEY) || "{}");
    return { ...prefs, keepAwake: prefs.keepAwake !== false }; // v3.14: a Compras guarda a dela (shopAwake) aqui também
  } catch (err) {
    return { keepAwake: true };
  }
}

function renderCookResume() {
  const live = readCookLive();
  const box = document.getElementById("cookResume");
  if (!live) {
    box.innerHTML = "";
    return;
  }
  const recipe = kitchenRecipe(live.recipeId);
  const running = live.timers.filter((t) => t.endsAt).length;
  box.innerHTML = `
    <div class="rc-resume">
      <span class="rc-resume-emoji">${recipe.emoji}</span>
      <span class="rc-resume-copy">
        <b>${escapeHtml(recipe.name)} no fogo</b>
        <span>Passo ${live.step + 1} de ${recipe.steps.length}${running ? ` · ⏲️ ${running} ${running === 1 ? "timer rodando" : "timers rodando"}` : ""}</span>
      </span>
      <button type="button" class="btn btn-secondary" data-click="discardCook">Largar</button>
      <button type="button" class="btn kt-btn-fire" data-click="resumeCook">Continuar</button>
    </div>`;
}

async function startCook(options = {}) {
  const recipe = kitchenRecipe(options.recipeId || recipeId);
  if (!recipe) return;
  const live = readCookLive();
  if (live && live.recipeId !== recipe.id) {
    const other = kitchenRecipe(live.recipeId);
    const ok = await showPageMessage(`Tu tava no meio de ${other.emoji} ${other.name}. Largar ela e começar esta?`, { title: "Uma receita por vez", confirm: true, confirmLabel: "Começar esta" });
    if (!ok) return;
    cancelCookAlarm(live);
  }
  if (!live || live.recipeId !== recipe.id) {
    const stored = storeCookLive({
      v: 1,
      recipeId: recipe.id,
      servings: Number(options.servings) || recipeServings || recipe.servings,
      planId: options.planId || null,
      step: 0,
      done: [],
      startedAt: Date.now(),
      timers: [],
      plate: recipePlate, // v2.60: recarregou no meio, ainda sabe voltar pro prato
    });
    if (!stored) return;
  }
  openCookView();
}

function openCookView() {
  const live = readCookLive();
  if (!live) {
    openBook();
    return;
  }
  recipeId = live.recipeId;
  recipeServings = live.servings;
  if (live.plate && !recipePlate) {
    recipePlate = live.plate;
    recipeFrom = "dieta";
  }
  tobaUndoHide();
  tobaAskNotify(); // só por toque: avisar o fim do timer com a tela apagada
  document.querySelectorAll(".container > .app-view").forEach((view) => view.classList.remove("active"));
  document.getElementById("viewCook").classList.add("active");
  window.scrollTo(0, 0);
  cookShownStep = -1;
  renderCook();
  startCookTicker();
  requestCookWakeLock();
}

function renderCook() {
  const live = readCookLive();
  if (!live) return;
  const recipe = kitchenRecipe(live.recipeId);
  const step = recipe.steps[live.step];
  const total = recipe.steps.length;
  const last = live.step === total - 1;
  const moved = cookShownStep !== live.step;
  const back = moved && cookShownStep > live.step;
  cookShownStep = live.step;
  const bar = recipe.steps.map((s, i) => {
    const done = live.done.includes(i);
    return `<button type="button" class="ck-seg${i === live.step ? " is-current" : ""}${done ? " is-done" : ""}" data-click="cookGoto" data-step="${i}" aria-label="Passo ${i + 1}${done ? ", feito" : ""}"${i === live.step ? ' aria-current="step"' : ""}><span></span></button>`;
  }).join("");
  const others = live.timers.filter((t) => t.step !== live.step);
  const uses = calcStepUses(recipe, live.step, live.servings);
  const next = recipe.steps[live.step + 1];
  const awake = readKitchenPrefs().keepAwake;
  document.getElementById("cookBody").innerHTML = `
    <div class="ck-top">
      <button type="button" class="back-nav-btn" data-click="leaveCook">‹ Sair</button>
      <span class="ck-title">${recipe.emoji} ${escapeHtml(recipe.name)}</span>
      <button type="button" class="toba-icon-btn" data-click="cookToggleAwake" aria-pressed="${awake}" aria-label="Manter a tela acesa">${awake ? "🔆" : "🌙"}</button>
      <button type="button" class="toba-icon-btn" data-click="openCookIngredients" aria-label="Todos os ingredientes">🧺</button>
    </div>
    <div class="ck-bar">${bar}</div>
    ${others.length ? `<div class="ck-burners">${others.map((t) => renderCookBurner(recipe, t)).join("")}</div>` : ""}
    <div class="ck-step${moved ? (back ? " is-back" : " is-next") : ""}">
      <span class="ck-count">Passo ${live.step + 1} de ${total}</span>
      <p class="ck-text">${escapeHtml(step.text)}</p>
      ${uses.length ? `<div class="ck-uses">${uses.map((u) => `
        <span class="ck-use"><i>${u.info.emoji}</i><b>${escapeHtml(u.info.name)}</b><small>${escapeHtml(u.text)}</small></span>`).join("")}</div>` : ""}
      ${step.timer ? renderCookTimer(live, step) : ""}
    </div>
    <div class="ck-foot">
      ${next ? `<button type="button" class="ck-next" data-click="cookGoto" data-step="${live.step + 1}"><b>Depois</b> <span>${escapeHtml(next.text)}</span></button>` : ""}
      <div class="btn-row">
        <button type="button" class="btn btn-secondary ck-prev" data-click="cookPrev" aria-label="Passo anterior"${live.step === 0 ? " disabled" : ""}>‹</button>
        <button type="button" class="btn ${last ? "btn-primary" : "kt-btn-fire"}" data-click="cookNext">${last ? "🍽️ Terminei!" : "Feito, próximo ›"}</button>
      </div>
    </div>`;
  cookLanding = -1;
  cookTick();
}

// Minutos do passo: o ponto escolhido (gema mole, ao ponto...) ou o padrão
function cookStepMinutes(live, step) {
  const pick = live.picks && Number(live.picks[live.step]);
  return step.picks && step.picks.some((p) => p.min === pick) ? pick : step.timer;
}

// Boca do fogão: timer de outro passo que segue rodando
function renderCookBurner(recipe, timer) {
  // "Leva a batata pro forno" não põe nada novo: vale o ingrediente do passo de antes
  let food = null;
  for (let i = timer.step; i >= 0 && !food; i -= 1) food = calcStepUses(recipe, i, recipe.servings).find((u) => !u.info.staple);
  return `
    <button type="button" class="ck-burner${cookLanding === timer.step ? " is-landing" : ""}" data-click="cookGoto" data-step="${timer.step}" data-timer="${timer.step}" aria-label="Timer do passo ${timer.step + 1}">
      <span class="ck-ring"><b data-clock>--:--</b></span>
      <small>${food ? food.info.emoji : recipe.emoji} Passo ${timer.step + 1}</small>
    </button>`;
}

function renderCookTimer(live, step) {
  const timer = live.timers.find((t) => t.step === live.step);
  const minutes = cookStepMinutes(live, step);
  const running = timer && timer.endsAt;
  const over = timer && cookTimerLeft(timer) <= 0;
  let buttons;
  if (over) {
    buttons = `
      <button type="button" class="btn btn-secondary" data-click="cookTimerMore">+1 min</button>
      <button type="button" class="btn btn-primary" data-click="cookTimerReset">✓ Desligar</button>`;
  } else if (running) {
    buttons = `
      <button type="button" class="btn btn-secondary" data-click="cookTimerReset">Zerar</button>
      <button type="button" class="btn btn-secondary" data-click="cookTimerPause">Pausar</button>
      <button type="button" class="btn btn-secondary" data-click="cookTimerMore">+1 min</button>`;
  } else {
    buttons = `
      ${timer ? '<button type="button" class="btn btn-secondary" data-click="cookTimerReset">Zerar</button>' : ""}
      <button type="button" class="btn ck-go" data-click="cookTimerStart">▶ ${timer ? "Continuar" : `Contar ${routineLikeMinutes(minutes)}`}</button>`;
  }
  return `
    <div class="ck-timer" data-timer="${timer ? timer.step : ""}">
      ${step.picks ? `<div class="ck-picks">${step.picks.map((p) => `<button type="button" class="${p.min === minutes ? "is-on" : ""}" data-click="cookPick" data-min="${p.min}" aria-pressed="${p.min === minutes}"${timer ? " disabled" : ""}><b>${escapeHtml(p.name)}</b>${routineLikeMinutes(p.min)}</button>`).join("")}</div>` : ""}
      <span class="ck-ring is-big"><b data-clock>${formatCookClock(timer ? cookTimerLeft(timer) : minutes * 60000)}</b></span>
      <div class="btn-row">${buttons}</div>
    </div>`;
}

function cookUpdate(change) {
  const live = readCookLive();
  if (!live) return null;
  change(live);
  return storeCookLive(live) ? live : null;
}

function cookGoto(step) {
  const before = readCookLive();
  if (!before) return;
  if (before.step !== step && before.timers.some((t) => t.step === before.step)) cookLanding = before.step;
  if (!cookUpdate((live) => { live.step = step; })) return;
  renderCook();
  window.scrollTo(0, 0);
}

function cookPrev() {
  const live = readCookLive();
  if (live && live.step > 0) cookGoto(live.step - 1);
}

async function cookNext() {
  const live = cookUpdate((l) => {
    if (!l.done.includes(l.step)) l.done.push(l.step);
  });
  if (!live) return;
  const recipe = kitchenRecipe(live.recipeId);
  if (live.step < recipe.steps.length - 1) {
    cookGoto(live.step + 1);
    return;
  }
  await finishCook();
}

// "em 23 min": só quando o tempo faz sentido (não deixou aberto de um dia pro outro)
function cookElapsedText(live) {
  const min = Math.round((Date.now() - (Number(live.startedAt) || 0)) / 60000);
  return min >= 1 && min <= 360 ? ` Do começo ao prato em ${routineLikeMinutes(min)}.` : "";
}

let cookFinishing = false;

async function finishCook() {
  if (cookFinishing) return; // dois toques no Terminei não contam duas vezes
  cookFinishing = true;
  try {
    await finishCookNow();
  } finally {
    cookFinishing = false;
  }
}

async function finishCookNow() {
  let live = readCookLive();
  if (!live) return;
  const recipe = kitchenRecipe(live.recipeId);
  const running = live.timers.filter((t) => t.endsAt && t.endsAt > Date.now());
  if (running.length) {
    const ok = await showPageMessage(`Ainda tem timer rodando no passo ${running.map((t) => t.step + 1).join(" e no ")}. Terminar desliga ele.`, { title: "E o timer?", icon: "⏲️", confirm: true, danger: false, confirmLabel: "Terminar", cancelLabel: "Esperar" });
    if (!ok) return;
  }
  if (recipe.basic) {
    // o básico não entra na contagem de receitas: só fecha e devolve pro prato
    closeCook(live);
    openRecipe(recipe.id);
    if (!recipePlate) return void showPageMessage(`${recipe.emoji} ${recipe.name} no jeito!`, { title: "Chef Toba 👨‍🍳", icon: "🍽️" });
    const back = await showPageMessage(`${recipe.emoji} ${recipe.name} no jeito! Bora voltar pro prato?`, { title: "Chef Toba 👨‍🍳", icon: "🍽️", confirm: true, danger: false, confirmLabel: "🍽️ Voltar", cancelLabel: "Ficar aqui" });
    if (back) backToPlate();
    return;
  }
  const improvised = await kitchenAskImprovised(recipe);
  live = readCookLive() || live;
  let before = null;
  if (live.planId) { // v3.11: já marcada na Semana enquanto cozinhava = não conta duas vezes
    kitchenDb = loadKitchenDb();
    before = kitchenDb.cooked;
    kitchenDb.cooked = before.filter((c) => String(c.planId || "") !== String(live.planId));
  }
  const entry = kitchenMarkCooked(recipe.id, { servings: live.servings, planId: live.planId, improvised });
  if (!entry) { // não gravou: o modo cozinha continua guardado e a contagem fica como estava
    if (before) kitchenDb.cooked = before;
    return;
  }
  closeCook(live);
  const count = kitchenCookedCount(kitchenDb, recipe.id);
  openRecipe(recipe.id);
  const quip = `${recipe.emoji} ${recipe.name} saiu!${cookElapsedText(live)} ${kitchenCookedQuip(count)}`;
  if (live.planId && kitchenDb.plan.some((p) => String(p.id) === String(live.planId))) {
    // v3.11: veio da Semana = dá pra voltar e ver o ímã carimbado
    const back = await showPageMessage(quip, { title: "Chef Toba 👨‍🍳", icon: "🍽️", confirm: true, danger: false, confirmLabel: "📅 Ver a semana", cancelLabel: "Ficar aqui" });
    if (back) return void (window.location.href = `TobaKitchen-Semana.html?ok=${encodeURIComponent(live.planId)}`);
  } else {
    await showPageMessage(quip, { title: "Chef Toba 👨‍🍳", icon: "🍽️" });
  }
  kitchenPlayerCheck();
}

function closeCook(live) {
  cancelCookAlarm(live);
  storeCookLive(null);
  stopCookTicker();
}

function leaveCook() {
  const live = readCookLive();
  stopCookTicker();
  openRecipe(live ? live.recipeId : recipeId);
}

function discardCook() {
  const live = readCookLive();
  if (!live) return;
  closeCook(live);
  renderCookResume();
  const recipe = kitchenRecipe(live.recipeId);
  offerUndo(`${recipe.emoji} ${recipe.name} largada`, () => {
    if (readCookLive()) return false; // já começou outra: não passa por cima
    if (!storeCookLive(live)) return false;
    syncCookAlarm();
    startCookTicker();
    renderCookResume();
    return true;
  });
}

/* ---------------------------------------------------------------------
 * Timers
 * ------------------------------------------------------------------- */
function changeCookTimer(change) {
  cookUpdate((live) => {
    const step = kitchenRecipe(live.recipeId).steps[live.step];
    change(live, live.timers.find((t) => t.step === live.step) || null, step);
  });
  syncCookAlarm();
  renderCook();
}

function cookTimerStart() {
  unlockCookSound();
  changeCookTimer((live, timer, step) => {
    if (timer) {
      if (!timer.endsAt) Object.assign(timer, { endsAt: Date.now() + (Number(timer.left) || 0), left: 0, alerted: false });
      return;
    }
    const total = cookStepMinutes(live, step) * 60000;
    live.timers.push({ step: live.step, endsAt: Date.now() + total, left: 0, total, alerted: false });
  });
}

function cookTimerPause() {
  changeCookTimer((live, timer) => {
    if (!timer || !timer.endsAt) return;
    timer.left = Math.max(1000, timer.endsAt - Date.now());
    timer.endsAt = null;
  });
}

// Passou da hora: +1 min conta a partir de agora
function cookTimerMore() {
  changeCookTimer((live, timer) => {
    if (!timer || !timer.endsAt) return;
    const left = Math.max(0, timer.endsAt - Date.now()) + 60000;
    timer.total = Math.max(Number(timer.total) || 0, left);
    timer.endsAt = Date.now() + left;
    timer.alerted = false;
  });
}

function cookTimerReset() {
  changeCookTimer((live) => {
    live.timers = live.timers.filter((t) => t.step !== live.step);
  });
}

/* App Android: o alarme do sistema avisa o próximo timer mesmo com a tela apagada
 * ou outro app na frente (é o mesmo do descanso do treino). Só desliga o que ligou. */
function syncCookAlarm() {
  if (!TOBA_NATIVE || typeof TOBA_NATIVE.scheduleRest !== "function") return;
  const live = readCookLive();
  if (!live) return;
  const next = nextCookTimer(live.timers);
  if (next) {
    const recipe = kitchenRecipe(live.recipeId);
    TOBA_NATIVE.scheduleRest(next.endsAt, "⏰ Deu o tempo!", `${recipe.emoji} ${recipe.name}: passo ${next.step + 1}. Corre pro fogão!`);
    if (!live.alarm) cookUpdate((l) => { l.alarm = true; });
  } else if (live.alarm && !live.timers.some((t) => t.alerted)) {
    cancelCookAlarm(live);
    cookUpdate((l) => { l.alarm = false; });
  }
}

function cancelCookAlarm(live) {
  if (live && live.alarm && TOBA_NATIVE && typeof TOBA_NATIVE.cancelRest === "function") TOBA_NATIVE.cancelRest();
}

// O som só sai se o áudio foi liberado num toque
function unlockCookSound() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    cookAudio = cookAudio || new Ctx();
    if (cookAudio.state === "suspended") cookAudio.resume();
  } catch (err) {
    cookAudio = null;
  }
}

function playCookBell() {
  if (!cookAudio || (typeof getPlayerPrefs === "function" && !getPlayerPrefs().sound)) return;
  try {
    const now = cookAudio.currentTime;
    [0, 0.45, 0.9].forEach((start) => {
      [1319, 1976].forEach((freq, i) => {
        const osc = cookAudio.createOscillator();
        const gain = cookAudio.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, now + start);
        gain.gain.exponentialRampToValueAtTime(i ? 0.1 : 0.28, now + start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + start + 0.4);
        osc.connect(gain).connect(cookAudio.destination);
        osc.start(now + start);
        osc.stop(now + start + 0.42);
      });
    });
  } catch (err) {
    console.warn("Sino do timer não tocou:", err);
  }
}

function cookTick() {
  const live = readCookLive();
  if (!live || !live.timers.length) return;
  const now = Date.now();
  live.timers.forEach((timer) => {
    const left = cookTimerLeft(timer, now);
    document.querySelectorAll(`#cookBody [data-timer="${timer.step}"]`).forEach((box) => {
      box.querySelector("[data-clock]").textContent = formatCookClock(left);
      box.classList.toggle("is-over", Boolean(timer.endsAt) && left <= 0);
      box.classList.toggle("is-paused", !timer.endsAt);
      box.style.setProperty("--part", cookTimerPart(timer, now).toFixed(4));
    });
  });
  const rang = live.timers.filter((t) => t.endsAt && t.endsAt <= now && !t.alerted);
  if (!rang.length) return;
  cookUpdate((l) => {
    l.timers.forEach((t) => {
      if (rang.some((r) => r.step === t.step)) t.alerted = true;
    });
  });
  const recipe = kitchenRecipe(live.recipeId);
  const steps = rang.map((t) => t.step + 1).join(" e ");
  if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 600]);
  playCookBell();
  tobaToast(`⏰ Deu o tempo do passo ${steps}!`);
  // No APK minimizado quem avisa é o alarme do sistema
  if (!live.alarm || !document.hidden) tobaNotify("⏰ Deu o tempo!", `${recipe.emoji} ${recipe.name}: passo ${steps}. Corre pro fogão!`, { tag: "toba-kitchen-timer" });
  syncCookAlarm();
  if (isCookViewActive() && rang.some((t) => t.step === live.step)) renderCook(); // troca os botões do timer deste passo
}

function startCookTicker() {
  clearInterval(cookTicker);
  cookTicker = setInterval(cookTick, 500);
}

// Saiu do modo cozinha: a tela pode apagar, mas timer rodando continua avisando na página
function stopCookTicker() {
  const live = readCookLive();
  if (!live || !live.timers.some((t) => t.endsAt && !t.alerted)) {
    clearInterval(cookTicker);
    cookTicker = 0;
  }
  releaseCookWakeLock();
}

function openCookIngredients() {
  const live = readCookLive();
  if (!live) return;
  const recipe = kitchenRecipe(live.recipeId);
  document.getElementById("cookIngredientsList").innerHTML = recipe.basic ? kitchenPlateHtml(recipe) + kitchenNeedsHtml(recipe) : kitchenScaledIngredients(recipe, live.servings).map((ing) => `
    <div class="kt-ing">
      <span class="kt-ing-name">${ing.info.emoji} ${escapeHtml(ing.info.name)}${ing.optional ? ' <span class="text-muted">(opcional)</span>' : ""}</span>
      <span class="kt-ing-qty">${kitchenFormatAmount(ing.amount, ing.unit)}</span>
    </div>`).join("");
  openTobaModal("cookIngredientsSheet");
}

/* ---------------------------------------------------------------------
 * Tela acesa
 * ------------------------------------------------------------------- */
function cookToggleAwake() {
  const on = !readKitchenPrefs().keepAwake;
  try {
    localStorage.setItem(KITCHEN_PREFS_KEY, JSON.stringify({ ...readKitchenPrefs(), keepAwake: on }));
  } catch (err) {
    console.error("Não consegui salvar a preferência", err);
  }
  if (on) requestCookWakeLock();
  else releaseCookWakeLock();
  tobaToast(on ? "🔆 Tela acesa até sair do modo cozinha" : "🌙 A tela pode apagar sozinha");
  renderCook();
}

async function requestCookWakeLock() {
  if (!readKitchenPrefs().keepAwake) return;
  if (TOBA_NATIVE && typeof TOBA_NATIVE.keepScreenOn === "function") {
    TOBA_NATIVE.keepScreenOn(true);
    return;
  }
  if (!("wakeLock" in navigator) || cookWakeLock || document.hidden) return;
  try {
    cookWakeLock = await navigator.wakeLock.request("screen");
    cookWakeLock.addEventListener("release", () => {
      cookWakeLock = null;
    });
  } catch (err) {
    cookWakeLock = null; // navegador não deixou: a receita segue igual
  }
}

function releaseCookWakeLock() {
  if (TOBA_NATIVE && typeof TOBA_NATIVE.keepScreenOn === "function") TOBA_NATIVE.keepScreenOn(false);
  if (!cookWakeLock) return;
  cookWakeLock.release().catch(() => {});
  cookWakeLock = null;
}

function isCookViewActive() {
  return document.getElementById("viewCook").classList.contains("active");
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden || !isCookViewActive()) return;
  requestCookWakeLock(); // a tela acesa é liberada sozinha quando o app sai da frente
  cookTick();
  syncCookAlarm();
});

tobaActions({
  startCook: () => startCook(),
  resumeCook: openCookView,
  discardCook,
  leaveCook,
  cookGoto: (el) => cookGoto(Number(el.dataset.step)),
  cookPrev,
  cookNext,
  cookPick: (el) => {
    cookUpdate((live) => { live.picks = { ...(live.picks || {}), [live.step]: Number(el.dataset.min) }; });
    renderCook();
  },
  cookTimerStart,
  cookTimerPause,
  cookTimerMore,
  cookTimerReset,
  openCookIngredients,
  cookToggleAwake,
});
