/* =====================================================================
 * Toba Kitchen · regras puras do Livro de Receitas (v3.22)
 * O que entra em cada passo, o que sai com o que tem em casa, o que falta indo
 * pra lista de compras e os timers do modo cozinha. Não grava nada, não mexe
 * na tela. Depende de kitchen-recipes.js.
 * ===================================================================== */

const COOK_TIMERS_MAX = 6;

/* O que entra no passo, já na quantidade das porções: [{ id, info, text, optional }] */
function calcStepUses(recipe, index, servings) {
  const step = recipe && recipe.steps[index];
  if (!step || !Array.isArray(step.uses)) return [];
  const factor = (Number(servings) || recipe.servings) / recipe.servings;
  return step.uses.map((use) => {
    const [id, part] = Array.isArray(use) ? use : [use, undefined];
    const item = recipe.ingredients.find((i) => i.id === id);
    if (!item) return null;
    const qty = part === undefined ? item.qty : part;
    const text = qty === null
      ? (part === undefined ? kitchenFormatAmount(null, item.unit) : "um pouquinho")
      : kitchenFormatAmount(kitchenRoundQty(qty * factor, item.unit), item.unit);
    return { id, info: kitchenIngredient(id), text, optional: Boolean(item.optional) };
  }).filter(Boolean);
}

/* Estado da receita com a despensa: null = despensa vazia (não dá pra dizer nada) */
function calcRecipeHome(recipe, pantry) {
  const have = pantry instanceof Set ? pantry : new Set(pantry || []);
  if (!have.size || !recipe || recipe.basic) return null;
  const match = kitchenMatchRecipe(recipe, have);
  const names = match.missing.map((id) => kitchenIngredient(id).name.toLowerCase());
  const level = !names.length ? "ready" : names.length <= 2 ? "close" : "far";
  const text = !names.length ? "tem tudo" : names.length <= 2 ? `falta ${names.join(" e ")}` : `faltam ${names.length} coisas`;
  return { ...match, level, text };
}

/* Livro na ordem do que dá pra fazer. Despensa vazia = um grupo só, por nome. */
function calcBookShelves(recipes, pantry) {
  const have = new Set(pantry || []);
  if (!have.size) return [{ key: "all", title: "", items: recipes }];
  const shelves = [
    { key: "ready", title: "✅ Sai agora", items: [] },
    { key: "close", title: "🤏 Falta pouco", items: [] },
    { key: "far", title: "🛒 Pede mercado", items: [] },
  ];
  recipes.map((r) => ({ r, home: calcRecipeHome(r, have) }))
    .sort((a, b) => (a.home ? a.home.missing.length : 0) - (b.home ? b.home.missing.length : 0))
    .forEach(({ r, home }) => shelves.find((s) => s.key === (home ? home.level : "ready")).items.push(r));
  return shelves.filter((s) => s.items.length);
}

/* Já está na lista de compras por estar marcada na Semana (e ainda não foi feita)? */
function isRecipeOnWeekList(db, recipeId, today = toIsoDate()) {
  return kitchenPlanToBuy(db, kitchenWeekMonday(today)).some((p) => p.recipeId === recipeId);
}

/* Põe na lista de compras o que falta pra receita. MUDA o `db` recebido (quem
 * grava é o kitchenCommit). Já tava na lista = não repete nem soma.
 * Devolve { added, already }. */
function cookMissingToList(db, recipe, servings, newId = kitchenNewId) {
  const missing = new Set(kitchenMatchRecipe(recipe, new Set(db.pantry || [])).missing);
  const out = { added: 0, already: 0 };
  kitchenScaledIngredients(recipe, servings).filter((ing) => missing.has(ing.id)).forEach((ing) => {
    const qty = ing.amount === null ? "" : kitchenShopAmount(ing.amount, ing.unit);
    const same = kitchenShopTwin(db, ing.id);
    if (same && !same.checked) {
      out.already += 1;
      return;
    }
    out.added += 1;
    if (same) {
      same.checked = false; // comprou da outra vez e acabou: volta pra lista
      same.qty = qty;
      return;
    }
    db.extras.push({ id: newId("x"), itemId: `i-${ing.id}`, name: ing.info.name, aisle: ing.info.aisle || "mercearia", qty, checked: false, addedAt: Date.now() });
  });
  return out;
}

/* ---------------------------------------------------------------------
 * Timers: um por passo, vários ao mesmo tempo (forno + frigideira).
 * { step, endsAt (ms) | null, left (ms), total (ms), alerted }
 * ------------------------------------------------------------------- */
// Receita aberta antes da v3.22 guardava um timer só, em `timer`
function normalizeCookTimers(live) {
  const list = Array.isArray(live.timers) ? live.timers : live.timer ? [live.timer] : [];
  const seen = new Set();
  return list.filter((t) => {
    if (!t || typeof t !== "object" || !Number.isInteger(t.step) || seen.has(t.step)) return false;
    if (!(Number(t.endsAt) > 0) && !(Number(t.left) > 0)) return false;
    seen.add(t.step);
    return true;
  }).slice(0, COOK_TIMERS_MAX);
}

function cookTimerLeft(timer, now = Date.now()) {
  if (!timer) return 0;
  return timer.endsAt ? timer.endsAt - now : Number(timer.left) || 0;
}

// Quanto do timer já foi (0 a 1), pro anel
function cookTimerPart(timer, now = Date.now()) {
  const total = Number(timer.total) || 0;
  if (!total) return 0;
  return Math.max(0, Math.min(1, 1 - cookTimerLeft(timer, now) / total));
}

// O próximo que vai tocar (pro alarme do celular), ou null
function nextCookTimer(timers, now = Date.now()) {
  return (timers || []).filter((t) => t.endsAt && t.endsAt > now).sort((a, b) => a.endsAt - b.endsAt)[0] || null;
}

function formatCookClock(ms) {
  const over = ms < 0;
  const total = over ? Math.floor(-ms / 1000) : Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const two = (n) => String(n).padStart(2, "0");
  const text = `${h ? `${h}:` : ""}${two(Math.floor((total % 3600) / 60))}:${two(total % 60)}`;
  return over ? `+${text}` : text;
}
