/* =====================================================================
 * Toba Kitchen · Programação da Semana (js/semana.js)
 * Receitas por dia (seg a dom). A lista de compras que sai delas mora na
 * página própria desde a v1.53 (TobaKitchen-Compras.html, js/compras.js).
 * Depende de ../assets/toba-common.js, kitchen-recipes.js e kitchen-core.js.
 * ===================================================================== */
const KITCHEN_WEEK_NAMES = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];

let weekMonday = kitchenWeekMonday();
let pickerDate = null;
let pickerMeal = null;
let pickerQuery = "";
let entryId = null;

function weekRangeLabel(monday) {
  return `${isoToBrDate(monday).slice(0, 5)} – ${isoToBrDate(kitchenAddDays(monday, 6)).slice(0, 5)}`;
}

function planEntryDone(entry) {
  return kitchenDb.cooked.some((c) => String(c.planId || "") === String(entry.id));
}

function mealOrder(key) {
  const index = KITCHEN_MEALS.findIndex((m) => m.key === key);
  return index < 0 ? 99 : index;
}

function showWeekView(id) {
  document.querySelectorAll(".container > .app-view").forEach((view) => view.classList.toggle("active", view.id === id));
  window.scrollTo(0, 0);
}

/* ---------------------------------------------------------------------
 * Semana
 * ------------------------------------------------------------------- */
function openWeek() {
  showWeekView("viewWeek");
  tobaSetHeader({ page: "📅 Semana" });
  renderWeek();
}

function renderWeek() {
  const today = toIsoDate();
  const thisWeek = kitchenWeekMonday(today);
  document.getElementById("weekLabel").textContent = `${weekRangeLabel(weekMonday)}${weekMonday === thisWeek ? " · esta semana" : ""}`;
  const plan = kitchenPlanOfWeek(kitchenDb, weekMonday);
  const pending = kitchenShoppingPending(kitchenDb, weekMonday);
  const daysWithFood = new Set(plan.map((p) => p.date));
  const kcal = [...daysWithFood].reduce((sum, day) => sum + kitchenDayKcal(kitchenDb, day), 0);
  const done = plan.filter(planEntryDone).length;
  // Uma fatia por receita, na cor da refeição; apagadinha = ainda não fez
  const parts = [...plan].sort((a, b) => Number(planEntryDone(b)) - Number(planEntryDone(a)) || a.date.localeCompare(b.date) || mealOrder(a.meal) - mealOrder(b.meal))
    .map((p) => ({ value: 1, color: (kitchenMeal(p.meal) || KITCHEN_MEALS[1]).color, ahead: !planEntryDone(p) }));
  const free = 7 - daysWithFood.size;
  document.getElementById("weekStats").innerHTML = `
    <div class="toba-hero-main">
      ${tobaRing({ parts, top: done === 1 ? "Feita" : "Feitas", value: done, bottom: `de ${plan.length}`, label: `${done} de ${plan.length} receitas da semana feitas` })}
      <div class="toba-hero-side">
        <div class="toba-hero-top"><span class="toba-hero-label">Por dia</span></div>
        <div class="toba-hero-big${daysWithFood.size ? "" : " is-text"}">${daysWithFood.size ? `${Math.round(kcal / daysWithFood.size)} <small>kcal</small>` : "Nada programado"}</div>
        <div class="toba-hero-line">${plan.length ? "Contando 1 porção de cada." : "Toca num ➕ e escolhe o rango."}</div>
        ${plan.length && free ? `<div class="toba-hero-line">🍽️ <b>${free}</b> ${free === 1 ? "dia livre" : "dias livres"}</div>` : ""}
      </div>
    </div>`;
  const shopBtn = document.getElementById("shopBtn");
  shopBtn.hidden = !plan.length && !kitchenExtrasOf(kitchenDb).length;
  shopBtn.textContent = `🛒 Lista de compras (${pending} pra pegar)`;
  const toCopy = weekCopyCandidates().length;
  const copyBtn = document.getElementById("copyWeekBtn");
  copyBtn.hidden = !toCopy;
  copyBtn.textContent = `📋 Copiar da semana anterior (${toCopy})`;

  document.getElementById("weekDays").innerHTML = KITCHEN_WEEK_NAMES.map((name, i) => {
    const day = kitchenAddDays(weekMonday, i);
    const entries = plan.filter((p) => p.date === day).sort((a, b) => mealOrder(a.meal) - mealOrder(b.meal));
    const dayKcal = kitchenDayKcal(kitchenDb, day);
    const items = entries.map((entry) => {
      const recipe = kitchenRecipe(entry.recipeId);
      const meal = kitchenMeal(entry.meal);
      const isDone = planEntryDone(entry);
      return `
        <div class="toba-row${isDone ? " is-done" : ""}" style="--rc:${(meal || KITCHEN_MEALS[1]).color}" role="button" tabindex="0" data-click="openEntry" data-id="${escapeHtml(entry.id)}">
          <span class="toba-row-icon">${recipe.emoji}</span>
          <span class="toba-row-body">
            <span class="toba-row-name">${escapeHtml(recipe.name)}</span>
            <span class="toba-row-sub">${isDone ? "✅ " : ""}${meal ? `${meal.short} · ` : ""}${entry.servings} ${Number(entry.servings) === 1 ? "porção" : "porções"}</span>
          </span>
          ${recipe.kcal ? `<span class="toba-row-num"><b>${recipe.kcal}</b><small>kcal</small></span>` : '<span class="toba-hub-chevron">›</span>'}
        </div>`;
    }).join("");
    return `
      <div class="card kt-day${day === today ? " is-today" : ""}${day < today ? " is-past" : ""}${entries.length ? "" : " is-empty"}">
        <div class="kt-day-head">
          <span class="kt-day-name">${name} · ${isoToBrDate(day).slice(0, 5)}${day === today ? ' <span class="kt-tag">hoje</span>' : ""}</span>
          ${dayKcal ? `<span class="kt-day-kcal">🔥 ~${dayKcal} kcal</span>` : ""}
        </div>
        <div class="kt-plan-list">${items}</div>
        <button type="button" class="chip-btn kt-add-day" data-click="openPicker" data-date="${day}">➕ Receita</button>
      </div>`;
  }).join("");
}

/* ---------------------------------------------------------------------
 * Copiar da semana anterior (v1.48): mesma receita, mesmo dia da semana,
 * mesma refeição e porções, com id novo. O que já está igual na semana
 * aberta é pulado (tocar duas vezes não duplica).
 * ------------------------------------------------------------------- */
function weekCopyCandidates() {
  const current = new Set(kitchenPlanOfWeek(kitchenDb, weekMonday).map((p) => `${p.date}|${p.recipeId}|${p.meal}`));
  return kitchenPlanOfWeek(kitchenDb, kitchenAddDays(weekMonday, -7))
    .map((p) => ({ ...p, date: kitchenAddDays(p.date, 7) }))
    .filter((p) => !current.has(`${p.date}|${p.recipeId}|${p.meal}`));
}

async function copyLastWeek() {
  const list = weekCopyCandidates();
  if (!list.length) return;
  const hasPlan = kitchenPlanOfWeek(kitchenDb, weekMonday).length > 0;
  if (hasPlan) {
    const ok = await showPageMessage(`Copia ${list.length} ${list.length === 1 ? "receita" : "receitas"} da semana ${weekRangeLabel(kitchenAddDays(weekMonday, -7))} pra esta. O que já tá programado aqui continua.`, { title: "Copiar a semana", confirm: true, confirmLabel: "Copiar" });
    if (!ok) return;
  }
  const added = list.map((p) => ({ id: kitchenNewId("p"), date: p.date, recipeId: p.recipeId, meal: p.meal, servings: Number(p.servings) || kitchenRecipe(p.recipeId).servings }));
  kitchenDb.plan.push(...added);
  if (!saveKitchenDb({ silent: true })) {
    kitchenDb.plan = kitchenDb.plan.filter((p) => !added.includes(p));
    return;
  }
  renderWeek();
  tobaSaved(`📋 ${added.length} ${added.length === 1 ? "receita copiada" : "receitas copiadas"}`);
}

/* ---------------------------------------------------------------------
 * Escolher receita pro dia. A folha fica aberta (fecha no ✕): toca pra pôr,
 * as que já estão no dia ficam contornadas de amarelo; tocar de novo tira.
 * ------------------------------------------------------------------- */
function openPicker(date) {
  pickerDate = date;
  pickerMeal = null;
  pickerQuery = "";
  document.getElementById("pickerSearch").value = "";
  const i = (new Date(`${date}T12:00:00`).getDay() + 6) % 7;
  document.getElementById("pickerTitle").textContent = `➕ ${KITCHEN_WEEK_NAMES[i]} ${isoToBrDate(date).slice(0, 5)}`;
  renderPicker();
  openTobaModal("pickerSheet");
}

function renderPicker() {
  const chips = [{ key: null, icon: "📚", short: "Todas" }, ...KITCHEN_MEALS];
  document.getElementById("pickerMeals").innerHTML = chips.map((m) => `
    <button type="button" class="chip-btn kt-chip${pickerMeal === m.key ? " is-on" : ""}" data-click="pickPickerMeal" data-meal="${m.key || ""}">${m.icon} ${m.short}</button>`).join("");
  const q = String(pickerQuery || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const list = kitchenRecipesByName()
    .filter((r) => !pickerMeal || r.meals.includes(pickerMeal))
    .filter((r) => !q || r.name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(q));
  const dayPlan = kitchenDb.plan.filter((p) => p.date === pickerDate);
  document.getElementById("pickerList").innerHTML = list.length
    ? list.map((r) => {
      const picked = dayPlan.filter((p) => p.recipeId === r.id).sort((a, b) => mealOrder(a.meal) - mealOrder(b.meal));
      const meals = [...new Set(picked.map((p) => kitchenMeal(p.meal)).filter(Boolean).map((m) => `${m.icon} ${m.short}`))].join(" + ");
      return `
      <div class="toba-row kt-recipe${picked.length ? " is-picked" : ""}" style="--rc:${(kitchenMeal(pickerMeal && r.meals.includes(pickerMeal) ? pickerMeal : r.meals[0]) || KITCHEN_MEALS[1]).color}" role="button" tabindex="0" data-click="addEntry" data-id="${r.id}" aria-pressed="${picked.length > 0}">
        <span class="toba-row-icon">${r.emoji}</span>
        <span class="toba-row-body">
          <span class="toba-row-name">${escapeHtml(r.name)}</span>
          <span class="toba-row-sub">${picked.length ? `<span class="kt-picked-tag">✓ no dia${meals ? `: ${meals}` : ""}${picked.length > 1 ? ` (${picked.length}×)` : ""}</span>` : `⏱️ ${r.minutes} min · 🔥 ${r.kcal} kcal · 🍽️ ${r.servings}`}</span>
        </span>
        <span class="toba-hub-chevron">${picked.length ? "✓" : "＋"}</span>
      </div>`;
    }).join("")
    : tobaEmpty("🤷", "Nada com esse nome", "Tenta outra palavra.");
}

// Toque numa receita da folha: põe no dia. Se ela já está no dia, tira a
// última posta que ainda não foi feita (a feita fica, por causa do contador).
function addEntry(recipeId) {
  const recipe = kitchenRecipe(recipeId);
  if (!recipe || !pickerDate) return;
  const day = `${KITCHEN_WEEK_NAMES[(new Date(`${pickerDate}T12:00:00`).getDay() + 6) % 7].slice(0, 3)} ${isoToBrDate(pickerDate).slice(0, 5)}`;
  const open = kitchenDb.plan.filter((p) => p.date === pickerDate && p.recipeId === recipe.id && !planEntryDone(p));
  const already = kitchenDb.plan.some((p) => p.date === pickerDate && p.recipeId === recipe.id);
  if (already && open.length) {
    const last = open[open.length - 1];
    kitchenDb.plan = kitchenDb.plan.filter((p) => p !== last);
    if (!saveKitchenDb({ silent: true })) {
      kitchenDb.plan.push(last);
      return;
    }
    tobaToast(`↩ ${recipe.emoji} ${recipe.name} saiu de ${day}`);
  } else {
    const meal = pickerMeal && recipe.meals.includes(pickerMeal) ? pickerMeal : pickerMeal || recipe.meals[0];
    const entry = { id: kitchenNewId("p"), date: pickerDate, recipeId: recipe.id, meal, servings: recipe.servings };
    kitchenDb.plan.push(entry);
    if (!saveKitchenDb({ silent: true })) {
      kitchenDb.plan = kitchenDb.plan.filter((p) => p !== entry);
      return;
    }
    const mealInfo = kitchenMeal(meal);
    tobaToast(`➕ ${recipe.emoji} ${recipe.name}${mealInfo ? ` · ${mealInfo.icon} ${mealInfo.short}` : ""} · ${day}`);
  }
  renderPicker();
  renderWeek();
}

/* ---------------------------------------------------------------------
 * Uma receita do dia: porções, refeição, cozinhar, fiz/comi, tirar
 * ------------------------------------------------------------------- */
function findEntry(id = entryId) {
  return kitchenDb.plan.find((p) => String(p.id) === String(id)) || null;
}

function openEntry(id) {
  entryId = id;
  if (!findEntry()) return;
  renderEntry();
  openTobaModal("entrySheet");
}

function renderEntry() {
  const entry = findEntry();
  if (!entry) return;
  const recipe = kitchenRecipe(entry.recipeId);
  const isDone = planEntryDone(entry);
  const servings = Number(entry.servings) || recipe.servings;
  document.getElementById("entryTitle").textContent = `${recipe.emoji} ${recipe.name}`;
  document.getElementById("entryBody").innerHTML = `
    <p class="toba-sheet-text">${isoToBrDate(entry.date)} · ⏱️ ${recipe.minutes} min · 🔥 ${recipe.kcal} kcal por porção${isDone ? " · ✅ já feita" : ""}</p>
    <div class="kt-chips is-wrap">${KITCHEN_MEALS.map((m) => `
      <button type="button" class="chip-btn kt-chip${entry.meal === m.key ? " is-on" : ""}" data-click="setEntryMeal" data-meal="${m.key}">${m.icon} ${m.short}</button>`).join("")}
    </div>
    <div class="kt-ing kt-entry-servings">
      <span class="kt-ing-name">🍽️ Porções (pra lista de compras)</span>
      <span class="kt-stepper">
        <button type="button" class="round-btn" data-click="setEntryServings" data-dir="-1" aria-label="Menos porções"${servings <= 1 ? " disabled" : ""}>−</button>
        <strong>${servings}</strong>
        <button type="button" class="round-btn" data-click="setEntryServings" data-dir="1" aria-label="Mais porções"${servings >= 20 ? " disabled" : ""}>+</button>
      </span>
    </div>
    <div class="toba-sheet-footer">
      <button type="button" class="btn kt-btn-fire" data-click="cookEntry">👨‍🍳 Cozinhar agora (passo a passo)</button>
      <div class="btn-row" style="margin-top: 8px">
        ${isDone
          ? '<button type="button" class="btn btn-secondary" data-click="undoEntryDone">↩ Ainda não fiz</button>'
          : '<button type="button" class="btn btn-primary" data-click="entryDone">✅ Fiz / comi</button>'}
        <button type="button" class="btn btn-secondary" data-click="viewEntryRecipe">📖 Receita</button>
      </div>
      <button type="button" class="btn btn-secondary text-red" style="margin-top: 8px" data-click="removeEntry">🗑️ Tirar do dia</button>
    </div>`;
}

function setEntryMeal(meal) {
  const entry = findEntry();
  if (!entry) return;
  entry.meal = meal;
  saveKitchenDb({ silent: true });
  renderEntry();
  renderWeek();
}

function setEntryServings(dir) {
  const entry = findEntry();
  if (!entry) return;
  entry.servings = Math.max(1, Math.min(20, (Number(entry.servings) || 1) + dir));
  saveKitchenDb({ silent: true });
  renderEntry();
  renderWeek();
}

async function entryDone() {
  const entry = findEntry();
  if (!entry) return;
  const improvised = await kitchenAskImprovised(kitchenRecipe(entry.recipeId));
  const saved = kitchenMarkCooked(entry.recipeId, { servings: entry.servings, planId: entry.id, improvised });
  if (!saved) return;
  const count = kitchenCookedCount(kitchenDb, entry.recipeId);
  closeTobaModal("entrySheet");
  renderWeek();
  tobaSaved(`👨‍🍳 +1! ${count}× feita`);
  kitchenPlayerCheck();
}

async function undoEntryDone() {
  const entry = findEntry();
  if (!entry) return;
  const cooked = kitchenDb.cooked.filter((c) => String(c.planId || "") === String(entry.id));
  if (!cooked.length) return;
  kitchenDb.cooked = kitchenDb.cooked.filter((c) => String(c.planId || "") !== String(entry.id));
  saveKitchenDb();
  renderEntry();
  renderWeek();
}

async function removeEntry() {
  const entry = findEntry();
  if (!entry) return;
  const recipe = kitchenRecipe(entry.recipeId);
  const ok = await showPageMessage(`Tirar ${recipe.name} de ${isoToBrDate(entry.date).slice(0, 5)}? (Se já fez, o contador continua.)`, { title: "Tirar do dia", confirm: true, confirmLabel: "Tirar" });
  if (!ok) return;
  kitchenDb.plan = kitchenDb.plan.filter((p) => String(p.id) !== String(entry.id));
  saveKitchenDb();
  closeTobaModal("entrySheet");
  renderWeek();
}

function goToRecipePage(params) {
  window.location.href = `TobaKitchen-Receitas.html?${new URLSearchParams(params).toString()}`;
}

// Lista de compras (v1.53: página própria, abre na semana que está na tela)
function openShopping() {
  window.location.href = `TobaKitchen-Compras.html?semana=${weekMonday}`;
}

/* ---------------------------------------------------------------------
 * Ações e abertura da página
 * ------------------------------------------------------------------- */
function onKitchenDataReplaced() {
  openWeek();
}

tobaActions({
  moveWeek: (el) => {
    weekMonday = kitchenAddDays(weekMonday, 7 * Number(el.dataset.dir));
    renderWeek();
  },
  openPicker: (el) => openPicker(el.dataset.date),
  filterPicker: (el) => {
    pickerQuery = el.value;
    renderPicker();
  },
  pickPickerMeal: (el) => {
    pickerMeal = el.dataset.meal || null;
    renderPicker();
  },
  addEntry: (el) => addEntry(el.dataset.id),
  openEntry: (el) => openEntry(el.dataset.id),
  setEntryMeal: (el) => setEntryMeal(el.dataset.meal),
  setEntryServings: (el) => setEntryServings(Number(el.dataset.dir)),
  entryDone,
  undoEntryDone,
  removeEntry,
  cookEntry: () => {
    const entry = findEntry();
    if (entry) goToRecipePage({ cook: entry.recipeId, plan: entry.id, s: entry.servings });
  },
  viewEntryRecipe: () => {
    const entry = findEntry();
    if (entry) goToRecipePage({ r: entry.recipeId, s: entry.servings });
  },
  copyLastWeek,
  openShopping,
});

// Voltou do modo cozinha pelo "‹": redesenha (pode ter virado ✅)
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    kitchenDb = loadKitchenDb();
    renderWeek();
  }
});

openWeek();
