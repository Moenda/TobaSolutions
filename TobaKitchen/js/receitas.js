/* =====================================================================
 * Toba Kitchen · Livro de Receitas (js/receitas.js)
 * v3.22: quadradinhos com os ingredientes (aceso = tem em casa), na ordem do que
 * dá pra fazer; "O que tem aí?" (despensa), receita aberta e desfazer.
 * O Modo cozinha é o cozinha.js; as contas puras são o receitas-contas.js.
 * Depende de ../assets/toba-common.js, kitchen-recipes.js e kitchen-core.js.
 * ===================================================================== */
let bookMeal = "all";
let bookQuery = "";
let pantryQuery = "";
let recipeId = null;
let recipeServings = 1;
let recipeFrom = "book"; // pra onde o "‹" da receita volta: book | dieta
// v2.60: veio do prato do Ozemtoba: { slot, day, g (peso pronto), text ("2 unidades") }
let recipePlate = null;
let recipeUndoFn = null;
let recipeUndoTimer = 0;

/* ---------------------------------------------------------------------
 * Navegação entre as telas da página
 * ------------------------------------------------------------------- */
function showKitchenView(id) {
  document.querySelectorAll(".container > .app-view").forEach((view) => view.classList.toggle("active", view.id === id));
  document.getElementById("viewCook").classList.remove("active");
  document.getElementById("pantryDock").hidden = id !== "viewPantry";
  hideUndo();
  window.scrollTo(0, 0);
}

/* Desfazer no lugar da pergunta. `fn` devolve true se voltou de verdade. */
function offerUndo(text, fn) {
  recipeUndoFn = fn;
  document.getElementById("undoText").textContent = text;
  document.getElementById("undoBar").hidden = false;
  clearTimeout(recipeUndoTimer);
  recipeUndoTimer = setTimeout(hideUndo, 7000);
}

function hideUndo() {
  clearTimeout(recipeUndoTimer);
  recipeUndoFn = null;
  document.getElementById("undoBar").hidden = true;
}

function undoRecipe() {
  const fn = recipeUndoFn;
  hideUndo();
  if (fn && fn()) tobaToast("↩ Desfeito");
}

function openBook() {
  stopCookTicker();
  showKitchenView("viewBook");
  tobaSetHeader({ page: "📖 Receitas" });
  renderBook();
}

function kitchenNormalize(text) {
  return String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/* ---------------------------------------------------------------------
 * Livro: 4 livros (receitas, básico, chás, sorvetes) + refeição + quadradinhos
 * ------------------------------------------------------------------- */
const BOOK_TABS = [
  { key: "all", icon: "📖", name: "Receitas" },
  { key: "basico", icon: "🥚", name: "Básico" },
  { key: "chas", icon: "🍵", name: "Chás" }, // v1.96: js/chas.js
  { key: "sorvetes", icon: "🍦", name: "Sorvetes" }, // v2.18: js/sorvetes.js
];

function renderBookMeals() {
  const tab = kitchenMeal(bookMeal) ? "all" : bookMeal;
  document.getElementById("bookTabs").innerHTML = BOOK_TABS.map((t) => `
    <button type="button" class="${tab === t.key ? "is-on" : ""}" data-click="pickBookMeal" data-meal="${t.key}" aria-pressed="${tab === t.key}"><i>${t.icon}</i>${t.name}</button>`).join("");
  const meals = document.getElementById("bookMeals");
  meals.hidden = tab !== "all";
  meals.innerHTML = KITCHEN_MEALS.map((m) => `
    <button type="button" class="${bookMeal === m.key ? "is-on" : ""}" style="--rc:${m.color}" data-click="pickBookMeal" data-meal="${m.key}" aria-pressed="${bookMeal === m.key}"><i>${m.icon}</i>${m.short}</button>`).join("");
}

// 90 -> "1h30", 45 -> "45 min", 1.5 -> "1,5 min" (o Kitchen não carrega o routine-metrics)
function routineLikeMinutes(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${String(Math.round(m * 10) / 10).replace(".", ",")} min`;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

// Quadradinho da receita: os ingredientes acesos são os que tem em casa
function recipeCard(recipe, have) {
  const count = recipe.basic ? 0 : kitchenCookedCount(kitchenDb, recipe.id);
  const home = calcRecipeHome(recipe, have);
  const needed = recipe.ingredients.filter((i) => !i.optional && !kitchenIngredient(i.id).staple);
  const bits = needed.map((i) => `<i class="${home && !have.has(i.id) ? "is-off" : ""}">${kitchenIngredient(i.id).emoji}</i>`).join("");
  return `
    <button type="button" class="rc-card${home ? ` is-${home.level}` : ""}" style="--rc:${recipeColor(recipe)}" data-click="openRecipe" data-id="${recipe.id}">
      <span class="rc-card-top"><span class="rc-card-emoji">${recipe.emoji}</span><span class="rc-card-time">${routineLikeMinutes(recipe.minutes)}</span></span>
      <b class="rc-card-name">${escapeHtml(recipe.name)}</b>
      ${bits ? `<span class="rc-bits" aria-hidden="true">${bits}</span>` : ""}
      ${home || count ? `<span class="rc-card-foot">${home ? `<span class="rc-home">${escapeHtml(home.text)}</span>` : ""}${count ? `<span class="rc-count">fiz ${count}×</span>` : ""}</span>` : ""}
    </button>`;
}

// Cor da refeição da receita (a do chip aberto, se ela for dele)
function recipeColor(recipe) {
  const meals = recipe.meals || [];
  const meal = kitchenMeal(meals.includes(bookMeal) ? bookMeal : meals[0]);
  return meal ? meal.color : "var(--c-ouro)";
}

function renderBook() {
  renderBookMeals();
  renderCookResume();
  // v1.96: chip 🍵 Chás mostra os blends (js/chas.js) no lugar das receitas
  const teaMode = bookMeal === "chas" && typeof renderTeaBook === "function";
  const iceMode = bookMeal === "sorvetes" && typeof renderIceBook === "function"; // v2.18
  document.getElementById("pantryLaunch").hidden = teaMode || iceMode;
  document.getElementById("bookSearch").placeholder = teaMode ? "🔎 Buscar blend ou erva" : iceMode ? "🔎 Buscar sorvete ou fruta" : "🔎 Receita ou ingrediente";
  if (typeof iceBookTicker === "function") iceBookTicker(iceMode);
  if (teaMode) {
    renderTeaBook(bookQuery);
    return;
  }
  if (iceMode) {
    renderIceBook(bookQuery);
    return;
  }
  renderPantryLaunch();
  const q = kitchenNormalize(bookQuery.trim());
  // 🥚 O básico: chip próprio; na busca do Todas ele aparece junto
  const pool = bookMeal === "basico" ? KITCHEN_BASICS : bookMeal === "all" && q ? [...KITCHEN_RECIPES, ...KITCHEN_BASICS] : KITCHEN_RECIPES;
  const list = kitchenRecipesByName(pool).filter((r) => bookMeal === "all" || bookMeal === "basico" || r.meals.includes(bookMeal)).filter((r) => {
    if (!q) return true;
    const words = [r.name, r.basic ? "" : kitchenAuthor(r).name, ...(r.needs || []), ...r.ingredients.map((i) => kitchenIngredient(i.id).name)].map(kitchenNormalize).join(" ");
    return words.includes(q);
  });
  const box = document.getElementById("bookList");
  if (!list.length) {
    box.innerHTML = tobaEmpty("🤷", "Nenhuma receita aqui", q ? "Tenta outra palavra (ou outro ingrediente)." : "Essa categoria ainda tá vazia. Pede pro Cloba carregar umas!");
    return;
  }
  const have = new Set(kitchenDb.pantry);
  box.innerHTML = calcBookShelves(bookMeal === "basico" ? [] : list.filter((r) => !r.basic), kitchenDb.pantry)
    .concat({ key: "basic", title: bookMeal === "basico" ? "" : "🥚 O básico", items: list.filter((r) => r.basic) })
    .filter((s) => s.items.length)
    .map((s) => `${s.title ? `<h2 class="rc-shelf">${s.title}</h2>` : ""}<div class="rc-grid">${s.items.map((r) => recipeCard(r, have)).join("")}</div>`).join("");
}

/* ---------------------------------------------------------------------
 * O que tem aí? (despensa)
 * ------------------------------------------------------------------- */
function recipesReady() {
  const have = new Set(kitchenDb.pantry);
  return have.size ? KITCHEN_RECIPES.filter((r) => !kitchenMatchRecipe(r, have).missing.length) : [];
}

function renderPantryLaunch() {
  const pantry = kitchenDb.pantry.filter((id) => KITCHEN_INGREDIENTS[id]).map(kitchenIngredient);
  document.getElementById("pantryLaunchText").textContent = pantry.length ? `Tem ${pantry.length} ${pantry.length === 1 ? "coisa" : "coisas"} em casa` : "O que tem aí?";
  document.getElementById("pantryLaunchBits").textContent = pantry.length ? pantry.map((i) => i.emoji).join(" ") : "Marca e eu digo o que sai";
}

function openPantry() {
  stopCookTicker();
  showKitchenView("viewPantry");
  tobaSetHeader({ page: "🧺 O que tem aí?", back: "backToBook" });
  renderPantry();
}

// Só os ingredientes que aparecem em alguma receita (menos os básicos)
function pantryIngredientIds() {
  const ids = new Set();
  KITCHEN_RECIPES.forEach((r) => r.ingredients.forEach((i) => {
    if (!kitchenIngredient(i.id).staple) ids.add(i.id);
  }));
  return [...ids];
}

function renderPantry() {
  const have = new Set(kitchenDb.pantry);
  const q = kitchenNormalize(pantryQuery.trim());
  const ids = pantryIngredientIds().filter((id) => !q || kitchenNormalize(kitchenIngredient(id).name).includes(q));
  const groups = KITCHEN_AISLES.map((aisle) => ({
    ...aisle,
    ids: ids.filter((id) => (kitchenIngredient(id).aisle || "mercearia") === aisle.key)
      .sort((a, b) => kitchenIngredient(a).name.localeCompare(kitchenIngredient(b).name, "pt-BR")),
  })).filter((g) => g.ids.length);
  document.getElementById("pantryClear").hidden = !have.size;
  document.getElementById("pantryGroups").innerHTML = groups.length
    ? groups.map((g) => `
      <h2 class="rc-shelf">${g.icon} ${g.name}</h2>
      <div class="rc-tiles">${g.ids.map((id) => pantryTile(id, have)).join("")}</div>`).join("")
    : tobaEmpty("🔎", "Nenhum ingrediente com esse nome", "Por enquanto só aparecem os que estão em alguma receita.");
  renderPantryDock();
}

function pantryTile(id, have, extra = "") {
  const info = kitchenIngredient(id);
  return `<button type="button" class="rc-tile${have.has(id) ? " is-on" : ""}" data-click="togglePantry" data-id="${id}" aria-pressed="${have.has(id)}"><i>${info.emoji}</i><b>${escapeHtml(info.name)}</b>${extra}</button>`;
}

// Prato pronto em cima do balcão: cada receita que sai com o que tá marcado
function renderPantryDock(born = []) {
  const ready = recipesReady();
  document.getElementById("pantryDock").innerHTML = `
    <span class="rc-dock-row">${ready.length
      ? ready.map((r) => `<i class="${born.includes(r.id) ? "is-born" : ""}">${r.emoji}</i>`).join("")
      : `<span>${kitchenDb.pantry.length ? "Ainda não sai nada completo" : "Toca no que tem aí"}</span>`}</span>
    <button type="button" class="btn kt-btn-fire" data-click="backToBook">${ready.length ? `${ready.length} ${ready.length === 1 ? "sai" : "saem"} agora` : "Ver receitas"}</button>`;
}

function togglePantry(id) {
  const before = new Set(recipesReady().map((r) => r.id));
  const had = kitchenDb.pantry.includes(id);
  const saved = kitchenCommit((db) => {
    db.pantry = had ? db.pantry.filter((x) => x !== id) : [...db.pantry, id];
  });
  if (!saved) return;
  // Só o quadradinho tocado muda: a tela não pula debaixo do dedo
  document.querySelectorAll(`.app-view.active .rc-tile[data-id="${id}"]`).forEach((tile) => {
    tile.classList.toggle("is-on", !had);
    tile.classList.toggle("is-off", had && tile.classList.contains("has-state"));
    tile.setAttribute("aria-pressed", String(!had));
  });
  if (document.getElementById("viewRecipe").classList.contains("active")) {
    renderMissingButton();
    return;
  }
  document.getElementById("pantryClear").hidden = !kitchenDb.pantry.length;
  const born = recipesReady().filter((r) => !before.has(r.id));
  renderPantryDock(born.map((r) => r.id));
  if (born.length) tobaToast(`${born[0].emoji} ${born[0].name} agora sai!`);
}

function clearPantry() {
  const before = kitchenDb.pantry;
  if (!before.length || !kitchenCommit((db) => { db.pantry = []; })) return;
  renderPantry();
  offerUndo("🧽 Despensa zerada", () => {
    if (!kitchenCommit((db) => { db.pantry = [...new Set([...before, ...db.pantry])]; })) return false;
    renderPantry();
    return true;
  });
}

/* ---------------------------------------------------------------------
 * Detalhe da receita
 * ------------------------------------------------------------------- */
function openRecipe(id, options = {}) {
  const recipe = kitchenRecipe(id);
  if (!recipe) {
    openBook();
    return;
  }
  stopCookTicker();
  if (recipeId !== recipe.id || options.servings) recipeServings = Number(options.servings) || recipe.servings;
  recipeId = recipe.id;
  if (options.from) {
    recipeFrom = options.from;
    recipePlate = options.plate || null;
  }
  showKitchenView("viewRecipe");
  tobaSetHeader({ page: "📖 Receita", back: "backFromRecipe" });
  renderRecipe();
}

function renderRecipe() {
  const recipe = kitchenRecipe(recipeId);
  if (!recipe) return;
  if (recipe.basic) return renderBasic(recipe);
  const cooked = kitchenDb.cooked.filter((c) => c.recipeId === recipe.id).sort((a, b) => (Number(b.doneAt) || 0) - (Number(a.doneAt) || 0));
  const meals = recipe.meals.map((key) => kitchenMeal(key)).filter(Boolean).map((m) => `${m.icon} ${m.short}`).join("  ");
  const steps = recipe.steps.map((step, i) => {
    const uses = calcStepUses(recipe, i, recipeServings).map((u) => u.info.emoji).join("");
    return `
    <li class="rc-step"><span class="rc-step-num">${i + 1}</span><span>${escapeHtml(step.text)}${uses || step.timer ? `<small>${uses}${step.timer ? ` <em>⏲️ ${routineLikeMinutes(step.timer)}</em>` : ""}</small>` : ""}</span></li>`;
  }).join("");
  document.getElementById("viewRecipe").innerHTML = `
    ${kitchenPlateHtml(recipe)}
    <div class="rc-hero" style="--rc:${recipeColor(recipe)}">
      <span class="rc-hero-emoji">${recipe.emoji}</span>
      <div class="rc-hero-copy">
        <h1>${escapeHtml(recipe.name)}</h1>
        <p>${meals}</p>
        <p>${kitchenAuthor(recipe).emoji} do ${kitchenAuthor(recipe).name}</p>
      </div>
      <dl class="rc-facts">
        <div><dt>Tempo</dt><dd>${routineLikeMinutes(recipe.minutes)}</dd></div>
        <div><dt>Por porção</dt><dd>${recipe.kcal} kcal</dd></div>
        <div><dt>${cooked.length ? `Última ${isoToBrDate(cooked[0].date).slice(0, 5)}` : "Tu fez"}</dt><dd>${cooked.length}×</dd></div>
      </dl>
    </div>
    <div class="rc-ing-head">
      <h2 class="rc-shelf">🧺 Ingredientes</h2>
      <span class="kt-stepper">
        <button type="button" class="round-btn" data-click="changeServings" data-dir="-1" aria-label="Menos porções"${recipeServings <= 1 ? " disabled" : ""}>−</button>
        <b>${recipeServings} ${recipeServings === 1 ? "porção" : "porções"}</b>
        <button type="button" class="round-btn" data-click="changeServings" data-dir="1" aria-label="Mais porções"${recipeServings >= 20 ? " disabled" : ""}>+</button>
      </span>
    </div>
    ${recipeTiles(recipe)}
    <div id="recipeMissing"></div>
    ${recipe.tip ? `<div class="hint-box kt-hint">💡 ${escapeHtml(recipe.tip)}</div>` : ""}
    <h2 class="rc-shelf">👣 Como faz</h2>
    <ol class="rc-steps">${steps}</ol>
    <div class="btn-row rc-actions">
      <button type="button" class="btn btn-secondary" data-click="cookedNow">✅ Já fiz (+1)</button>
      <button type="button" class="btn btn-secondary" data-click="openPlanSheet">📅 Pôr na semana</button>
    </div>
    ${cooked.length ? `
      <h2 class="rc-shelf">📜 Vezes que tu fez</h2>
      <div class="toba-list">${cooked.slice(0, 5).map((c, i) => `
        <div class="toba-list-item kt-history">
          <span>${isoToBrDate(c.date)} · ${c.servings || recipe.servings} ${(c.servings || recipe.servings) === 1 ? "porção" : "porções"}</span>
          ${i === 0 ? `<button type="button" class="chip-btn" data-click="undoCooked" data-id="${escapeHtml(c.id)}">Tirar esta</button>` : ""}
        </div>`).join("")}</div>` : ""}
    ${cookDockHtml(recipe)}`;
  renderMissingButton();
}

function cookDockHtml(recipe) {
  const live = readCookLive();
  const resume = live && live.recipeId === recipe.id;
  return `<div class="rc-dock"><button type="button" class="btn kt-btn-fire" data-click="startCook">👨‍🍳 ${resume ? `Continuar no passo ${live.step + 1}` : "Bora cozinhar"}</button></div>`;
}

// Ingredientes: toca = tem em casa. Básico (sal, óleo) o Toba já conta que tem.
function recipeTiles(recipe) {
  const have = new Set(kitchenDb.pantry);
  const list = kitchenScaledIngredients(recipe, recipeServings);
  const tiles = list.filter((ing) => !ing.info.staple).map((ing) => {
    const extra = `<small>${kitchenFormatAmount(ing.amount, ing.unit)}</small>${ing.optional || ing.note ? `<em>${escapeHtml(ing.note || "opcional")}</em>` : ""}`;
    return pantryTile(ing.id, have, extra).replace('class="rc-tile', `class="rc-tile has-state${have.size && !have.has(ing.id) ? " is-off" : ""}`);
  }).join("");
  const staples = list.filter((ing) => ing.info.staple).map((ing) => `<span>${ing.info.emoji} ${escapeHtml(ing.info.name)} <b>${kitchenFormatAmount(ing.amount, ing.unit)}</b></span>`).join("");
  return `
    <div class="rc-tiles is-3">${tiles}</div>
    ${staples ? `<div class="rc-staples"><strong>🧂 Do armário</strong>${staples}</div>` : ""}`;
}

/* 🛒 O que falta vai pra lista de compras */
function renderMissingButton() {
  const recipe = kitchenRecipe(recipeId);
  const box = document.getElementById("recipeMissing");
  if (!box || !recipe) return;
  const have = new Set(kitchenDb.pantry);
  const match = kitchenMatchRecipe(recipe, have);
  const n = match.missing.length;
  if (!n) box.innerHTML = '<p class="rc-ready">✅ Tem tudo em casa</p>';
  else if (isRecipeOnWeekList(kitchenDb, recipe.id)) box.innerHTML = `<p class="rc-note">🛒 ${n === 1 ? "O que falta já tá" : "Os que faltam já tão"} na lista, porque essa receita tá na Semana.</p>`;
  else if (match.missing.every((id) => { const t = kitchenShopTwin(kitchenDb, id); return t && !t.checked; })) box.innerHTML = `<p class="rc-note">🛒 ${n === 1 ? "O que falta já tá" : "Os que faltam já tão"} na lista de compras.</p>`;
  else box.innerHTML = `<button type="button" class="btn btn-secondary rc-missing" data-click="missingToList">🛒 ${have.size ? `Pôr ${n === 1 ? "o que falta" : `os ${n} que faltam`} na lista` : "Pôr tudo na lista de compras"}</button>`;
}

function missingToList() {
  const recipe = kitchenRecipe(recipeId);
  const before = JSON.stringify(kitchenDb.extras);
  let result = null;
  if (!kitchenCommit((db) => { result = cookMissingToList(db, recipe, recipeServings); })) return;
  const after = JSON.stringify(kitchenDb.extras);
  renderMissingButton();
  offerUndo(`🛒 ${result.added} ${result.added === 1 ? "item" : "itens"} na lista${result.already ? ` (${result.already} já tava)` : ""}`, () => {
    if (JSON.stringify(kitchenDb.extras) !== after || !kitchenCommit((db) => { db.extras = JSON.parse(before); })) return false;
    renderMissingButton();
    return true;
  });
}

/* ---------------------------------------------------------------------
 * 🥚 O básico (v2.60): preparo simples, com o peso do prato do Ozemtoba
 * ------------------------------------------------------------------- */
function kitchenRawText(recipe, grams) {
  const g = grams * recipe.raw;
  return `${kitchenFormatNumber(g < 50 ? Math.round(g / 5) * 5 || 5 : Math.round(g / 10) * 10)} g ${recipe.rawName}`;
}

// Faixa "no teu prato": quanto o plano manda e quanto separar cru
function kitchenPlateHtml(recipe) {
  if (recipePlate) {
    return `<div class="kt-plate-card"><span class="kt-plate-label">🍽️ No teu prato</span><b>${escapeHtml(recipePlate.text)}</b>${recipe.raw && recipePlate.g ? `<span>Separa uns <strong>${kitchenRawText(recipe, recipePlate.g)}</strong>, que no fogo o peso muda.</span>` : ""}</div>`;
  }
  return recipe.raw ? `<div class="kt-plate-card"><span class="kt-plate-label">⚖️ Pra 100 g prontos</span><b>uns ${kitchenRawText(recipe, 100)}</b></div>` : "";
}

const kitchenStepTime = (step) => (step.picks ? step.picks.map((p) => `${p.name} ${routineLikeMinutes(p.min)}`).join(", ") : routineLikeMinutes(step.timer));

function renderBasic(recipe) {
  document.getElementById("viewRecipe").innerHTML = `
    <div class="rc-hero" style="--rc:var(--c-ouro)">
      <span class="rc-hero-emoji">${recipe.emoji}</span>
      <div class="rc-hero-copy">
        <h1>${escapeHtml(recipe.name)}</h1>
        <p>🥚 O básico · ${routineLikeMinutes(recipe.minutes)}</p>
      </div>
    </div>
    ${kitchenPlateHtml(recipe)}
    ${recipePlate ? '<button type="button" class="btn btn-secondary kt-cook-btn" data-click="backToPlate">🍽️ Voltar pro prato</button>' : ""}
    <h2 class="rc-shelf">🧺 Vai precisar</h2>
    <div class="rc-staples is-first">${recipe.needs.map((n) => `<span>${escapeHtml(n)}</span>`).join("")}</div>
    <h2 class="rc-shelf">👣 Como faz</h2>
    <ol class="rc-steps">${recipe.steps.map((step, i) => `
      <li class="rc-step"><span class="rc-step-num">${i + 1}</span><span>${escapeHtml(step.text)}${step.timer ? `<small><em>⏲️ ${kitchenStepTime(step)}</em></small>` : ""}</span></li>`).join("")}</ol>
    ${recipe.tip ? `<div class="hint-box kt-hint">💡 ${escapeHtml(recipe.tip)}</div>` : ""}
    ${cookDockHtml(recipe)}`;
}

const kitchenNeedsHtml = (recipe) => recipe.needs.map((n) => `<div class="kt-ing"><span class="kt-ing-name">${escapeHtml(n)}</span></div>`).join("");

// Volta pra refeição aberta no Ozemtoba (replace: o "voltar" do celular não fica em círculo)
function backToPlate() {
  if (!recipePlate) return openBook();
  location.replace(`../TobaDiet/TobaDiet-Index.html?${new URLSearchParams({ refeicao: recipePlate.slot, dia: recipePlate.day })}`);
}

async function cookedNow() {
  const improvised = await kitchenAskImprovised(kitchenRecipe(recipeId));
  const entry = kitchenMarkCooked(recipeId, { servings: recipeServings, improvised });
  if (!entry) return;
  renderRecipe();
  const count = kitchenCookedCount(kitchenDb, recipeId);
  tobaSaved(`👨‍🍳 +1! ${count}× feita`);
  kitchenPlayerCheck();
}

function undoCooked(id) {
  const index = kitchenDb.cooked.findIndex((c) => String(c.id) === String(id));
  if (index < 0) return;
  const entry = kitchenDb.cooked[index];
  if (!kitchenCommit((db) => { db.cooked.splice(index, 1); })) return;
  renderRecipe();
  offerUndo("Uma vez a menos no contador", () => {
    if (!kitchenCommit((db) => { db.cooked.splice(Math.min(index, db.cooked.length), 0, entry); })) return false;
    renderRecipe();
    return true;
  });
}

/* Pôr na semana: refeição + um dos próximos 7 dias */
let planMeal = null;

function openPlanSheet() {
  const recipe = kitchenRecipe(recipeId);
  if (!recipe) return;
  planMeal = recipe.meals[0] || "almoco";
  document.getElementById("planSheetText").textContent = `${recipe.emoji} ${recipe.name} · ${recipeServings} ${recipeServings === 1 ? "porção" : "porções"}. Em qual refeição e qual dia?`;
  renderPlanSheet();
  openTobaModal("planSheet");
}

function renderPlanSheet() {
  document.getElementById("planMeals").innerHTML = KITCHEN_MEALS.map((m) => `
    <button type="button" class="${planMeal === m.key ? "is-on" : ""}" style="--rc:${m.color}" data-click="pickPlanMeal" data-meal="${m.key}" aria-pressed="${planMeal === m.key}"><i>${m.icon}</i>${m.short}</button>`).join("");
  const today = toIsoDate();
  document.getElementById("planDays").innerHTML = Array.from({ length: 7 }, (_, i) => kitchenAddDays(today, i)).map((day, i) => {
    const count = kitchenDb.plan.filter((p) => p.date === day && kitchenPlanLook(p)).length;
    const label = i === 0 ? "Hoje" : i === 1 ? "Amanhã" : kitchenWeekdayShort(day);
    return `<button type="button" class="kt-day-btn" data-click="addToPlan" data-date="${day}">
      <strong>${label}</strong><span>${isoToBrDate(day).slice(0, 5)}</span><span class="text-muted">${count ? `${count} já` : "livre"}</span>
    </button>`;
  }).join("");
}

function kitchenWeekdayShort(iso) {
  return ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][new Date(`${iso}T12:00:00`).getDay()];
}

function addToPlan(date) {
  const recipe = kitchenRecipe(recipeId);
  if (!recipe) return;
  const entry = { id: kitchenNewId("p"), date, recipeId: recipe.id, meal: planMeal, servings: recipeServings };
  if (!kitchenCommit((db) => db.plan.push(entry))) return;
  closeTobaModal("planSheet");
  renderMissingButton();
  tobaSaved(`📅 ${kitchenWeekdayShort(date)} ${isoToBrDate(date).slice(0, 5)}: ${recipe.name}`);
}

/* ---------------------------------------------------------------------
 * Ações e abertura da página
 * ------------------------------------------------------------------- */
function onKitchenDataReplaced() {
  openBook();
}

tobaActions({
  filterBook: (el) => {
    bookQuery = el.value;
    renderBook();
  },
  pickBookMeal: (el) => {
    bookMeal = bookMeal === el.dataset.meal && kitchenMeal(bookMeal) ? "all" : el.dataset.meal; // tocou de novo na refeição = todas
    renderBook();
  },
  openPantry: () => openPantry(),
  backToBook: openBook,
  filterPantry: (el) => {
    pantryQuery = el.value;
    renderPantry();
  },
  togglePantry: (el) => togglePantry(el.dataset.id),
  clearPantry,
  openRecipe: (el) => openRecipe(el.dataset.id, { from: "book" }),
  backFromRecipe: () => (recipeFrom === "dieta" ? backToPlate() : openBook()),
  missingToList,
  undoRecipe,
  backToPlate,
  changeServings: (el) => {
    recipeServings = Math.max(1, Math.min(20, recipeServings + Number(el.dataset.dir)));
    renderRecipe();
    document.querySelectorAll("#viewRecipe .rc-tile small").forEach((q) => q.classList.add("is-bump"));
  },
  cookedNow,
  undoCooked: (el) => undoCooked(el.dataset.id),
  openPlanSheet,
  pickPlanMeal: (el) => {
    planMeal = el.dataset.meal;
    renderPlanSheet();
  },
  addToPlan: (el) => addToPlan(el.dataset.date),
});

// ?r=<id> abre a receita · ?cook=<id>&plan=<id>&s=<porções> abre o modo cozinha
// (vem da Programação da Semana) · ?r=<id>&slot=<refeição>&dia=<data>&g=<peso>&t=<quanto> vem do prato do Ozemtoba (v2.60) · ?pantry=1 abre o "O que tem aí?"
(function initReceitas() {
  const params = new URLSearchParams(location.search);
  const live = readCookLive();
  if (live && live.timers.some((t) => t.endsAt && !t.alerted)) startCookTicker(); // reabriu com timer rodando: ainda avisa
  if (params.get("cook") && kitchenRecipe(params.get("cook"))) {
    history.replaceState(null, "", location.pathname);
    recipeId = params.get("cook");
    recipeServings = Number(params.get("s")) || kitchenRecipe(recipeId).servings;
    openRecipe(recipeId, { servings: recipeServings });
    startCook({ recipeId, servings: recipeServings, planId: params.get("plan") });
    return;
  }
  if (params.get("r") && kitchenRecipe(params.get("r"))) {
    const plate = params.get("slot") ? { slot: params.get("slot"), day: params.get("dia") || "", g: Number(params.get("g")) || 0, text: (params.get("t") || "").slice(0, 60) } : null;
    openRecipe(params.get("r"), { servings: Number(params.get("s")) || 0, from: plate ? "dieta" : "book", plate });
    return;
  }
  if (params.get("pantry")) {
    openPantry();
    return;
  }
  openBook();
})();
