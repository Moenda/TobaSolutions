/* =====================================================================
 * Toba Kitchen · Semana, regras puras (js/semana-contas.js, v3.11)
 * Não grava nem mexe na tela. Depende de toba-common.js e kitchen-recipes.js.
 * Teste: testes/semana.test.js
 * ===================================================================== */
const WEEK_DAYS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];

function weekDayIndex(iso) {
  return (new Date(`${iso}T12:00:00`).getDay() + 6) % 7;
}

function weekMealIndex(key) {
  const index = KITCHEN_MEALS.findIndex((m) => m.key === key);
  return index < 0 ? 99 : index;
}

// Tudo que aparece na semana, receita ou "outra coisa", na ordem do dia
function weekEntries(db, monday) {
  const sunday = kitchenAddDays(monday, 6);
  return (db && Array.isArray(db.plan) ? db.plan : [])
    .filter((p) => p && p.date >= monday && p.date <= sunday && kitchenPlanLook(p))
    .sort((a, b) => a.date.localeCompare(b.date) || weekMealIndex(a.meal) - weekMealIndex(b.meal));
}

// Mesma comida? receita pelo id, "outra coisa" pelo nome
function weekFoodKey(entry) {
  return entry.recipeId ? `r:${entry.recipeId}` : `n:${kitchenNormalizeText(entry.name)}`;
}

const weekSlotKey = (entry) => `${entry.date}|${entry.meal}|${weekFoodKey(entry)}`;

/* 📋 Copiar da semana anterior: mesmo dia da semana, refeição e porções.
 * Pula o que já está igual (tocar duas vezes não duplica) e os dias que já passaram. */
function weekCopyList(db, monday, today) {
  const have = new Set(weekEntries(db, monday).map(weekSlotKey));
  return weekEntries(db, kitchenAddDays(monday, -7))
    .map((p) => {
      const copy = { date: kitchenAddDays(p.date, 7), meal: p.meal, servings: Number(p.servings) || 1 };
      if (p.recipeId) copy.recipeId = p.recipeId;
      else Object.assign(copy, { name: p.name, emoji: p.emoji });
      return copy;
    })
    .filter((p) => p.date >= today && !have.has(weekSlotKey(p)));
}

/* 🎲 Cloba escolhe: receita que serve pra refeição, puxando pro que ainda não
 * está na semana e pro que falta menos coisa em casa. Não repete a que estava lá (`not`). */
function weekLuck(db, monday, meal, { rnd = Math.random, not = [] } = {}) {
  const fits = KITCHEN_RECIPES.filter((r) => r.meals.includes(meal));
  const pool = fits.filter((r) => !not.includes(r.id));
  if (!pool.length) return fits[0] || null;
  const used = {};
  weekEntries(db, monday).forEach((p) => { if (p.recipeId) used[p.recipeId] = (used[p.recipeId] || 0) + 1; });
  const pantry = new Set(db && Array.isArray(db.pantry) ? db.pantry : []);
  const weights = pool.map((r) => {
    const miss = pantry.size ? kitchenMatchRecipe(r, pantry).missing.length : 0;
    return 1 / ((1 + 2 * (used[r.id] || 0)) * (1 + miss));
  });
  let left = rnd() * weights.reduce((sum, w) => sum + w, 0);
  return pool.find((r, i) => (left -= weights[i]) < 0) || pool[pool.length - 1];
}

// Próximo rango de hoje: o primeiro que falta, da refeição desta hora em diante
function weekNext(db, today, hour) {
  const now = hour < 11 ? 0 : hour < 15 ? 1 : hour < 18 ? 2 : 3;
  const left = weekEntries(db, kitchenWeekMonday(today)).filter((p) => p.date === today && !kitchenPlanDone(db, p));
  return left.find((p) => weekMealIndex(p.meal) >= now) || null;
}

// O que a pessoa já escreveu à mão, mais novo primeiro (vira chip)
function weekFreeNames(db, max = 6) {
  const seen = new Map();
  [...(db && Array.isArray(db.plan) ? db.plan : [])].reverse().forEach((p) => {
    const look = kitchenPlanLook(p);
    const key = look && look.free ? kitchenNormalizeText(look.name) : "";
    if (key && !seen.has(key)) seen.set(key, { name: look.name, emoji: look.emoji });
  });
  return [...seen.values()].slice(0, max);
}
