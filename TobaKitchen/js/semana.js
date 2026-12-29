/* =====================================================================
 * Toba Kitchen · Programação da Semana (js/semana.js)
 * v3.11: 🧲 quadro da geladeira. 7 dias lado a lado, uma linha por refeição,
 * cada comida é um ímã; embaixo, o dia tocado por extenso.
 * A lista de compras mora na página própria (TobaKitchen-Compras.html).
 * Depende de toba-common.js, kitchen-recipes.js, kitchen-core.js e semana-contas.js.
 * ===================================================================== */
const WEEK_QUICK = [{ name: "Comer fora", emoji: "🍕" }, { name: "Sobra", emoji: "🥡" }];

let weekToday = toIsoDate();
let weekMonday = kitchenWeekMonday(weekToday);
let weekDay = weekToday; // dia aberto embaixo do quadro
let pickDate = weekToday;
let pickMeal = "almoco";
let pickQuery = "";
let entryId = null;
let weekUndoFn = null;
let weekUndoTimer = 0;
let weekRolling = 0; // sorteio em andamento (cada um novo cancela o anterior)

const weekCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const weekShort = (iso) => WEEK_DAYS[weekDayIndex(iso)].slice(0, 3).toLowerCase();
const weekMealOf = (key) => kitchenMeal(key) || KITCHEN_MEALS[1];
const weekKcal = (n) => Math.round(n).toLocaleString("pt-BR");
const weekDates = () => WEEK_DAYS.map((_, i) => kitchenAddDays(weekMonday, i));
const weekDayName = (iso) => (iso === weekToday ? "Hoje" : iso === kitchenAddDays(weekToday, 1) ? "Amanhã" : WEEK_DAYS[weekDayIndex(iso)]);

function weekRangeLabel(monday) {
  return `${isoToBrDate(monday).slice(0, 5)} a ${isoToBrDate(kitchenAddDays(monday, 6)).slice(0, 5)}`;
}

function weekAt(date, meal) {
  return weekEntries(kitchenDb, weekMonday).filter((p) => p.date === date && p.meal === meal);
}

/* ---------------------------------------------------------------------
 * Quadro
 * ------------------------------------------------------------------- */
function renderWeek() {
  renderBoard();
  renderDay();
  const pending = kitchenShoppingPending(kitchenDb, weekMonday);
  const shop = document.getElementById("shopBtn");
  shop.hidden = !kitchenPlanOfWeek(kitchenDb, weekMonday).length && !kitchenExtrasOf(kitchenDb).length;
  shop.innerHTML = `<span>🛒 Lista de compras</span><b>${pending ? `${pending} pra pegar` : "tudo certo"}</b>`;
  const copy = weekCopyList(kitchenDb, weekMonday, weekToday).length;
  const copyBtn = document.getElementById("copyWeekBtn");
  copyBtn.hidden = !copy;
  copyBtn.innerHTML = `<span>📋 Copiar da semana anterior</span><b>${copy} ${copy === 1 ? "rango" : "rangos"}</b>`;
}

function weekTilt(id) {
  let sum = 0;
  for (const c of String(id)) sum = (sum * 31 + c.charCodeAt(0)) % 997;
  return (sum % 9) - 4; // ímã nunca fica retinho
}

function weekCell(entries, date, meal) {
  const on = date === weekDay ? " is-day" : "";
  const where = `${WEEK_DAYS[weekDayIndex(date)]}, ${meal.name}`;
  if (!entries.length) {
    return `<button type="button" class="wk-cell is-empty${on}${date < weekToday ? " is-past" : ""}" data-click="openPicker" data-date="${date}" data-meal="${meal.key}" aria-label="${where}: vazio, pôr comida"><span class="wk-plus">+</span></button>`;
  }
  // Mais de um no mesmo horário: mostra o que falta fazer
  const entry = entries.find((p) => !kitchenPlanDone(kitchenDb, p)) || entries[entries.length - 1];
  const done = entries.every((p) => kitchenPlanDone(kitchenDb, p));
  const state = done ? " is-done" : date < weekToday ? " is-missed" : "";
  const names = entries.map((p) => kitchenPlanLook(p).name).join(" e ");
  return `<button type="button" class="wk-cell${on}${state}" data-click="openEntry" data-id="${escapeHtml(entry.id)}" data-date="${date}" data-meal="${meal.key}" aria-label="${escapeHtml(`${where}: ${names}${done ? ", feito" : ""}`)}">
      <span class="wk-magnet" style="--tilt:${weekTilt(entry.id)}deg"><span class="wk-emoji">${escapeHtml(kitchenPlanLook(entry).emoji)}</span>${done ? '<i class="wk-ok">✓</i>' : ""}${entries.length > 1 ? `<i class="wk-more">${entries.length}</i>` : ""}</span>
    </button>`;
}

function renderBoard() {
  const thisWeek = kitchenWeekMonday(weekToday);
  const all = weekEntries(kitchenDb, weekMonday);
  const dates = weekDates();
  const done = all.filter((p) => kitchenPlanDone(kitchenDb, p)).length;
  const free = dates.filter((d) => d >= weekToday && !all.some((p) => p.date === d)).length;
  const label = document.getElementById("weekLabel");
  const isNow = weekMonday === thisWeek;
  label.disabled = isNow && weekDay === weekToday;
  label.innerHTML = `<strong>${isNow ? "Esta semana" : weekMonday === kitchenAddDays(thisWeek, 7) ? "Semana que vem" : weekMonday === kitchenAddDays(thisWeek, -7) ? "Semana passada" : weekRangeLabel(weekMonday)}</strong>
    <small>${isNow ? (all.length ? `${done} de ${all.length} ${all.length === 1 ? "feito" : "feitos"}${free ? ` · ${free} ${free === 1 ? "dia livre" : "dias livres"}` : ""}` : weekRangeLabel(weekMonday)) : "↩ voltar pra hoje"}</small>`;

  const kcals = dates.map((d) => kitchenDayKcal(kitchenDb, d));
  const fed = kcals.filter(Boolean);
  const board = document.getElementById("weekBoard");
  board.style.setProperty("--sel", weekDayIndex(weekDay));
  board.innerHTML = `
    <span class="wk-column" aria-hidden="true"></span>
    <div class="wk-row wk-head">${dates.map((d) => `
      <button type="button" class="wk-date${d === weekToday ? " is-today" : ""}${d < weekToday ? " is-past" : ""}" data-click="pickDay" data-date="${d}" aria-pressed="${d === weekDay}" aria-label="${WEEK_DAYS[weekDayIndex(d)]} ${isoToBrDate(d).slice(0, 5)}${d === weekToday ? ", hoje" : ""}">
        <small>${weekShort(d)}</small><b>${Number(d.slice(8))}</b>
      </button>`).join("")}
    </div>
    ${KITCHEN_MEALS.map((meal) => `
      <div class="wk-meal" style="--mc:${meal.color}">${meal.icon} ${meal.short}</div>
      <div class="wk-row" style="--mc:${meal.color}">${dates.map((d) => weekCell(all.filter((p) => p.date === d && p.meal === meal.key), d, meal)).join("")}</div>`).join("")}
    ${fed.length ? `
      <div class="wk-meal wk-kcal-title">🔥 kcal por dia${fed.length > 1 ? `<span>média ${weekKcal(fed.reduce((a, b) => a + b, 0) / fed.length)}</span>` : ""}</div>
      <div class="wk-row wk-kcal">${kcals.map((k) => `<span>${k ? weekKcal(k) : "·"}</span>`).join("")}</div>` : ""}`;
}

/* ---------------------------------------------------------------------
 * O dia tocado, por extenso
 * ------------------------------------------------------------------- */
function renderDay() {
  const entries = weekEntries(kitchenDb, weekMonday).filter((p) => p.date === weekDay);
  const next = weekDay === weekToday ? weekNext(kitchenDb, weekToday, new Date().getHours()) : null;
  const empty = ["cafe", "almoco", "janta"].filter((m) => !entries.some((p) => p.meal === m));
  const canLuck = weekDay >= weekToday && empty.length;
  const rows = entries.map((entry) => {
    const look = kitchenPlanLook(entry);
    const meal = weekMealOf(entry.meal);
    const done = kitchenPlanDone(kitchenDb, entry);
    const now = next && next.id === entry.id;
    const id = escapeHtml(entry.id);
    return `
      <div class="toba-row${done ? " is-done" : ""}${now ? " is-now" : ""}" style="--rc:${meal.color}" role="button" tabindex="0" data-click="openEntry" data-id="${id}">
        <span class="toba-row-icon">${escapeHtml(look.emoji)}</span>
        <span class="toba-row-body">
          <span class="toba-row-name">${escapeHtml(look.name)}</span>
          <span class="toba-row-sub"><em>${meal.short}</em>${look.free ? "" : ` · ${look.minutes} min · ${look.kcal} kcal`}</span>
        </span>
        ${now ? '<span class="toba-row-tag">agora</span>' : ""}
        <button type="button" class="toba-go" data-click="toggleDone" data-id="${id}" aria-pressed="${done}" aria-label="${done ? "Desmarcar" : "Marcar como feito"}: ${escapeHtml(look.name)}">✓</button>
      </div>`;
  }).join("");
  const cook = next && next.recipeId ? next : null;
  document.getElementById("weekDay").innerHTML = `
    <div class="wk-day-head">
      <h2>${weekDayName(weekDay)}</h2>
      <span>${weekDayName(weekDay) === WEEK_DAYS[weekDayIndex(weekDay)] ? "" : `${WEEK_DAYS[weekDayIndex(weekDay)].toLowerCase()}, `}${isoToBrDate(weekDay).slice(0, 5)}</span>
    </div>
    ${rows || `<p class="wk-nothing">${weekDay < weekToday ? "Nada anotado nesse dia." : weekEntries(kitchenDb, weekMonday).length ? "Nada nesse dia ainda. Toca num + dele no quadro." : "Geladeira pelada 🧲 Toca num + do quadro e gruda o primeiro rango."}</p>`}
    ${cook ? `<button type="button" class="btn kt-btn-fire wk-cook" data-click="cookEntry" data-id="${escapeHtml(cook.id)}">👨‍🍳 Cozinhar ${escapeHtml(weekMealOf(cook.meal).short.toLowerCase())}</button>` : ""}
    ${canLuck ? `<button type="button" class="btn btn-secondary wk-luck" data-click="luckDay">🎲 ${entries.length ? "Cloba completa o dia" : "Cloba monta o dia"}</button>` : ""}`;
}

function weekSelect(date) {
  weekDay = date;
  weekMonday = kitchenWeekMonday(date);
}

/* ---------------------------------------------------------------------
 * Movimento: gravou primeiro, o ímã se mexe depois
 * ------------------------------------------------------------------- */
function weekMagnet(entry) {
  return document.querySelector(`.wk-cell[data-date="${entry.date}"][data-meal="${entry.meal}"] .wk-magnet`);
}

function weekPlay(entries, cls) {
  if (weekCalm()) return;
  entries.forEach((entry, i) => {
    const el = weekMagnet(entry);
    if (!el) return;
    el.style.animationDelay = `${i * 55}ms`;
    el.classList.add(cls);
    el.addEventListener("animationend", () => { el.classList.remove(cls); el.style.animationDelay = ""; }, { once: true });
  });
}

// O ímã solta e cai da geladeira (uma cópia; o quadro já está certo embaixo)
function weekDropGhosts(entries) {
  if (weekCalm()) return () => {};
  const ghosts = entries.map((entry) => {
    const el = weekMagnet(entry);
    if (!el) return null;
    const box = el.getBoundingClientRect();
    const ghost = el.cloneNode(true);
    ghost.classList.add("wk-ghost");
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.cssText += `left:${box.left}px;top:${box.top}px;width:${el.offsetWidth}px;height:${el.offsetHeight}px;--mc:${weekMealOf(entry.meal).color}`;
    return ghost;
  }).filter(Boolean);
  return () => ghosts.forEach((ghost) => {
    document.body.appendChild(ghost);
    ghost.addEventListener("animationend", () => ghost.remove(), { once: true });
    setTimeout(() => ghost.remove(), 1200);
  });
}

function weekSlide(dir) {
  const board = document.getElementById("weekBoard");
  if (weekCalm()) return;
  board.classList.remove("is-next", "is-prev");
  void board.offsetWidth;
  board.classList.add(dir > 0 ? "is-next" : "is-prev");
}

function offerUndo(text, fn) {
  weekUndoFn = fn;
  document.getElementById("undoText").textContent = text;
  document.getElementById("undoBar").hidden = false;
  clearTimeout(weekUndoTimer);
  weekUndoTimer = setTimeout(hideUndo, 7000);
}

function hideUndo() {
  clearTimeout(weekUndoTimer);
  weekUndoFn = null;
  document.getElementById("undoBar").hidden = true;
}

function undoWeek() {
  const fn = weekUndoFn;
  hideUndo();
  if (!fn || !kitchenCommit(fn)) return;
  renderWeek();
  tobaToast("↩ Desfeito");
}

/* ---------------------------------------------------------------------
 * Pôr comida: a folha fica aberta. Dia e refeição em cima dizem onde gruda;
 * tocar na comida põe, tocar de novo tira (a já feita não sai por aqui).
 * ------------------------------------------------------------------- */
function openPicker(date, meal) {
  pickDate = date;
  pickMeal = meal;
  pickQuery = "";
  document.getElementById("pickerSearch").value = "";
  weekSelect(date);
  hideUndo();
  renderWeek();
  renderPicker();
  openTobaModal("pickerSheet");
}

function dayStrip(action, stateOf) {
  return weekDates().map((d) => {
    const s = stateOf(d);
    return `<button type="button" class="wk-day-btn${s.on ? " is-on" : ""}${d === weekToday ? " is-today" : ""}" data-click="${action}" data-date="${d}" aria-pressed="${s.on}"${s.locked ? " disabled" : ""} aria-label="${WEEK_DAYS[weekDayIndex(d)]} ${isoToBrDate(d).slice(0, 5)}"><small>${weekShort(d)}</small><b>${s.mark || Number(d.slice(8))}</b></button>`;
  }).join("");
}

function mealStrip(action, active) {
  return KITCHEN_MEALS.map((m) => `<button type="button" class="wk-meal-btn${active === m.key ? " is-on" : ""}" style="--mc:${m.color}" data-click="${action}" data-meal="${m.key}" aria-pressed="${active === m.key}"><span>${m.icon}</span>${m.short}</button>`).join("");
}

function renderPicker() {
  const meal = weekMealOf(pickMeal);
  document.getElementById("pickerTitle").textContent = `${meal.icon} ${meal.short} de ${weekDayName(pickDate).toLowerCase()}`;
  document.getElementById("pickerDays").innerHTML = dayStrip("pickPickerDay", (d) => {
    const here = weekAt(d, pickMeal)[0];
    return { on: d === pickDate, mark: here ? escapeHtml(kitchenPlanLook(here).emoji) : "" };
  });
  document.getElementById("pickerMeals").innerHTML = mealStrip("pickPickerMeal", pickMeal);
  const here = weekAt(pickDate, pickMeal);
  const q = kitchenNormalizeText(pickQuery);
  const quick = [...WEEK_QUICK, ...weekFreeNames(kitchenDb).filter((f) => !WEEK_QUICK.some((x) => kitchenNormalizeText(x.name) === kitchenNormalizeText(f.name)))];
  const freeBtn = (f) => {
    const on = here.some((p) => !p.recipeId && kitchenNormalizeText(p.name) === kitchenNormalizeText(f.name));
    return `<button type="button" class="chip-btn kt-chip${on ? " is-on" : ""}" data-click="addFree" data-name="${escapeHtml(f.name)}" data-emoji="${escapeHtml(f.emoji)}" aria-pressed="${on}">${escapeHtml(f.emoji)} ${escapeHtml(f.name)}</button>`;
  };
  document.getElementById("pickerQuick").innerHTML = q ? "" : `<button type="button" class="chip-btn kt-chip wk-dice" data-click="luckSlot">🎲 Cloba escolhe</button>${quick.map(freeBtn).join("")}`;

  const pantry = new Set(kitchenDb.pantry);
  const found = kitchenRecipesByName().filter((r) => !q || kitchenNormalizeText(r.name).includes(q));
  const row = (r) => {
    const count = here.filter((p) => p.recipeId === r.id).length;
    const miss = pantry.size ? kitchenMatchRecipe(r, pantry).missing.length : -1;
    return `
      <div class="toba-row kt-recipe${count ? " is-picked" : ""}" style="--rc:${meal.color}" role="button" tabindex="0" data-click="addRecipe" data-id="${r.id}" aria-pressed="${count > 0}">
        <span class="toba-row-icon">${r.emoji}</span>
        <span class="toba-row-body">
          <span class="toba-row-name">${escapeHtml(r.name)}</span>
          <span class="toba-row-sub">${r.minutes} min · ${r.kcal} kcal${miss === 0 ? ' · <em class="wk-have">tem tudo em casa</em>' : miss > 0 ? ` · ${miss === 1 ? "falta" : "faltam"} ${miss}` : ""}</span>
        </span>
        <span class="toba-hub-chevron">${count ? "✓" : "＋"}</span>
      </div>`;
  };
  const fits = found.filter((r) => r.meals.includes(pickMeal));
  const others = found.filter((r) => !r.meals.includes(pickMeal));
  const typed = String(pickQuery).trim();
  const write = typed ? `
      <div class="toba-row kt-recipe" style="--rc:${meal.color}" role="button" tabindex="0" data-click="addFree" data-name="${escapeHtml(typed)}" data-emoji="🍽️">
        <span class="toba-row-icon">✍️</span>
        <span class="toba-row-body"><span class="toba-row-name">${escapeHtml(typed)}</span><span class="toba-row-sub">Pôr assim mesmo, sem receita</span></span>
        <span class="toba-hub-chevron">＋</span>
      </div>` : "";
  document.getElementById("pickerList").innerHTML = fits.map(row).join("")
    + (others.length ? `<div class="wk-others">${fits.length ? "Também dá" : "Do livro"}</div>${others.map(row).join("")}` : "") + write;
}

const pickerWhere = () => `${weekMealOf(pickMeal).short} de ${weekShort(pickDate)} ${isoToBrDate(pickDate).slice(0, 5)}`;

function pickerToggle(food, look) {
  const same = weekAt(pickDate, pickMeal).filter((p) => weekFoodKey(p) === weekFoodKey(food));
  const open = same.filter((p) => !kitchenPlanDone(kitchenDb, p));
  if (same.length && !open.length) return tobaToast("Essa já foi feita. Pra tirar, toca nela no quadro");
  if (open.length) {
    const drop = weekDropGhosts([open[open.length - 1]]);
    if (!kitchenCommit((db) => { db.plan = db.plan.filter((p) => String(p.id) !== String(open[open.length - 1].id)); })) return;
    renderWeek();
    drop();
    tobaToast(`↩ ${look.emoji} ${look.name} saiu`);
  } else {
    const entry = { id: kitchenNewId("p"), date: pickDate, meal: pickMeal, ...food };
    if (!kitchenCommit((db) => db.plan.push(entry))) return;
    renderWeek();
    weekPlay([entry], "is-slap");
    tobaToast(`${look.emoji} ${look.name} · ${pickerWhere()}`);
  }
  renderPicker();
}

function addRecipe(id) {
  const recipe = kitchenRecipe(id);
  if (recipe) pickerToggle({ recipeId: recipe.id, servings: recipe.servings }, recipe);
}

function addFree(name, emoji) {
  const clean = String(name || "").trim().slice(0, 40);
  if (!clean) return;
  pickQuery = "";
  document.getElementById("pickerSearch").value = "";
  pickerToggle({ name: clean, emoji: emoji || "🍽️", servings: 1 }, { name: clean, emoji: emoji || "🍽️" });
}

/* 🎲 Sorteio: a escolha já sai gravada; o ímã roda feito caça-níquel até parar nela */
function weekRoll(entries, done) {
  const turn = ++weekRolling;
  if (weekCalm()) return done();
  const pool = KITCHEN_RECIPES.map((r) => r.emoji);
  entries.forEach((entry, i) => {
    let n = 0;
    const stop = 9 + i * 5;
    const tick = () => {
      if (turn !== weekRolling) return;
      const el = weekMagnet(entry);
      if (!el) return;
      const face = el.querySelector(".wk-emoji");
      n += 1;
      if (n < stop) {
        el.classList.add("is-rolling");
        face.textContent = pool[(n * 7 + i * 3) % pool.length];
        setTimeout(tick, 45 + n * 5);
        return;
      }
      face.textContent = kitchenPlanLook(entry).emoji;
      el.classList.remove("is-rolling");
      weekPlay([entry], "is-slap");
      if (i === entries.length - 1) done();
    };
    tick();
  });
}

function luckDay() {
  const added = [];
  const date = weekDay;
  const draft = { ...kitchenDb, plan: [...kitchenDb.plan] };
  ["cafe", "almoco", "janta"].forEach((meal) => {
    if (weekAt(date, meal).length) return;
    const recipe = weekLuck(draft, weekMonday, meal, { not: added.map((p) => p.recipeId) });
    if (!recipe) return;
    const entry = { id: kitchenNewId("p"), date, recipeId: recipe.id, meal, servings: recipe.servings };
    added.push(entry);
    draft.plan.push(entry);
  });
  if (!added.length || !kitchenCommit((db) => db.plan.push(...added))) return;
  renderWeek();
  const ids = new Set(added.map((p) => p.id));
  weekRoll(added, () => {});
  offerUndo(`🎲 ${added.length} ${added.length === 1 ? "rango sorteado" : "rangos sorteados"}`, (db) => { db.plan = db.plan.filter((p) => !ids.has(p.id) || kitchenPlanDone(db, p)); });
}

function luckSlot() {
  const here = weekAt(pickDate, pickMeal).filter((p) => !kitchenPlanDone(kitchenDb, p));
  const last = here[here.length - 1]; // tocar de novo troca o último, não empilha
  const recipe = weekLuck(kitchenDb, weekMonday, pickMeal, { not: here.map((p) => p.recipeId) });
  if (!recipe) return;
  const entry = { id: kitchenNewId("p"), date: pickDate, recipeId: recipe.id, meal: pickMeal, servings: recipe.servings };
  const replace = last && last.id === luckSlot.last;
  if (!kitchenCommit((db) => {
    if (replace) db.plan = db.plan.filter((p) => p.id !== last.id);
    db.plan.push(entry);
  })) return;
  luckSlot.last = entry.id;
  renderWeek();
  renderPicker();
  weekRoll([entry], () => {});
  const btn = document.querySelector("#pickerDays .wk-day-btn.is-on b");
  if (btn && !weekCalm()) btn.classList.add("is-slap");
  const picked = document.querySelector("#pickerList .is-picked");
  if (picked) picked.scrollIntoView({ block: "nearest", behavior: weekCalm() ? "auto" : "smooth" });
  tobaToast(`🎲 ${recipe.emoji} ${recipe.name}`);
}

/* ---------------------------------------------------------------------
 * 📋 Copiar da semana anterior
 * ------------------------------------------------------------------- */
function copyLastWeek() {
  const added = weekCopyList(kitchenDb, weekMonday, weekToday).map((p) => ({ id: kitchenNewId("p"), ...p }));
  if (!added.length || !kitchenCommit((db) => db.plan.push(...added))) return;
  renderWeek();
  weekPlay(added, "is-slap");
  const ids = new Set(added.map((p) => p.id));
  offerUndo(`📋 ${added.length} ${added.length === 1 ? "rango copiado" : "rangos copiados"}`, (db) => { db.plan = db.plan.filter((p) => !ids.has(p.id) || kitchenPlanDone(db, p)); });
}

/* ---------------------------------------------------------------------
 * Um rango: em quais dias, refeição, porções, cozinhar, fiz, tirar
 * ------------------------------------------------------------------- */
function findEntry(id = entryId) {
  return kitchenDb.plan.find((p) => String(p.id) === String(id)) || null;
}

function openEntry(id) {
  const entry = findEntry(id);
  if (!entry) return;
  entryId = entry.id;
  weekSelect(entry.date);
  hideUndo();
  renderWeek();
  renderEntry();
  openTobaModal("entrySheet");
}

function weekTwins(entry) {
  return weekEntries(kitchenDb, weekMonday).filter((p) => p.meal === entry.meal && weekFoodKey(p) === weekFoodKey(entry));
}

function renderEntry() {
  const entry = findEntry();
  if (!entry) return closeTobaModal("entrySheet");
  const look = kitchenPlanLook(entry);
  const done = kitchenPlanDone(kitchenDb, entry);
  const servings = Number(entry.servings) || 1;
  const twins = weekTwins(entry);
  const mates = weekAt(entry.date, entry.meal);
  document.getElementById("entryTitle").textContent = `${look.emoji} ${look.name}`;
  document.getElementById("entryBody").innerHTML = `
    ${mates.length > 1 ? `<div class="wk-mates">${mates.map((p) => `<button type="button" class="chip-btn kt-chip${p.id === entry.id ? " is-on" : ""}" data-click="showMate" data-id="${escapeHtml(p.id)}" aria-pressed="${p.id === entry.id}">${escapeHtml(kitchenPlanLook(p).emoji)} ${escapeHtml(kitchenPlanLook(p).name)}</button>`).join("")}</div>` : ""}
    <p class="toba-sheet-text">${weekDayName(entry.date)}, ${isoToBrDate(entry.date).slice(0, 5)}${look.free ? "" : ` · ${look.minutes} min · ${look.kcal} kcal por porção`}${done ? " · ✅ feito" : ""}</p>
    <div class="wk-field">Em quais dias</div>
    <div class="wk-days">${dayStrip("toggleEntryDay", (d) => {
      const twin = twins.filter((p) => p.date === d);
      const locked = twin.length > 0 && twin.every((p) => kitchenPlanDone(kitchenDb, p));
      return { on: twin.length > 0, locked, mark: locked ? "✓" : "" };
    })}</div>
    <div class="wk-field">Refeição</div>
    <div class="wk-meals">${mealStrip("setEntryMeal", entry.meal)}</div>
    ${look.free ? "" : `
    <div class="kt-ing kt-entry-servings">
      <span class="kt-ing-name">🍽️ Porções pra comprar</span>
      <span class="kt-stepper">
        <button type="button" class="round-btn" data-click="setEntryServings" data-dir="-1" aria-label="Menos porções"${servings <= 1 ? " disabled" : ""}>−</button>
        <strong>${servings}</strong>
        <button type="button" class="round-btn" data-click="setEntryServings" data-dir="1" aria-label="Mais porções"${servings >= 20 ? " disabled" : ""}>+</button>
      </span>
    </div>`}
    <div class="toba-sheet-footer">
      ${look.free ? "" : `<button type="button" class="btn kt-btn-fire" data-click="cookEntry">👨‍🍳 Cozinhar passo a passo</button>`}
      <div class="btn-row wk-actions">
        <button type="button" class="btn ${done ? "btn-secondary" : "btn-primary"}" data-click="toggleDone">${done ? "↩ Ainda não fiz" : "✅ Fiz / comi"}</button>
        ${look.free ? "" : '<button type="button" class="btn btn-secondary" data-click="viewEntryRecipe">📖 Receita</button>'}
      </div>
      <div class="btn-row wk-actions">
        <button type="button" class="btn btn-secondary" data-click="addMate">➕ Mais um aqui</button>
        <button type="button" class="btn btn-secondary text-red" data-click="removeEntry">🗑️ Tirar</button>
      </div>
    </div>`;
}

// Acende um dia = põe lá também; apaga = tira de lá. É assim que muda de dia.
function toggleEntryDay(date) {
  const entry = findEntry();
  if (!entry) return;
  const twins = weekTwins(entry);
  const there = twins.filter((p) => p.date === date && !kitchenPlanDone(kitchenDb, p));
  if (there.length) {
    if (twins.length === there.length) return tobaToast("É o único dia. Pra tirar, usa o 🗑️");
    const drop = weekDropGhosts([there[0]]);
    const ids = new Set(there.map((p) => p.id));
    if (!kitchenCommit((db) => { db.plan = db.plan.filter((p) => !ids.has(p.id)); })) return;
    if (ids.has(entryId)) entryId = twins.find((p) => !ids.has(p.id)).id;
    renderWeek();
    drop();
  } else {
    const copy = { id: kitchenNewId("p"), date, meal: entry.meal, servings: entry.servings };
    if (entry.recipeId) copy.recipeId = entry.recipeId;
    else Object.assign(copy, { name: entry.name, emoji: entry.emoji });
    if (!kitchenCommit((db) => db.plan.push(copy))) return;
    renderWeek();
    weekPlay([copy], "is-slap");
  }
  renderEntry();
}

function setEntryMeal(meal) {
  if (!findEntry() || !kitchenCommit(() => { findEntry().meal = meal; })) return;
  renderEntry();
  renderWeek();
  weekPlay([findEntry()], "is-slap");
}

function setEntryServings(dir) {
  if (!findEntry() || !kitchenCommit(() => {
    const entry = findEntry();
    entry.servings = Math.max(1, Math.min(20, (Number(entry.servings) || 1) + dir));
  })) return;
  renderEntry();
  renderWeek();
}

async function toggleDone(id) {
  const entry = findEntry(id);
  if (!entry) return;
  const look = kitchenPlanLook(entry);
  const key = String(entry.id);
  if (kitchenPlanDone(kitchenDb, entry)) {
    const old = kitchenDb.cooked.filter((c) => String(c.planId || "") === key);
    const set = (db, on) => {
      const p = db.plan.find((x) => String(x.id) === key);
      if (p && !p.recipeId) p.done = on;
      if (!old.length) return;
      db.cooked = db.cooked.filter((c) => String(c.planId || "") !== key);
      if (on) db.cooked.push(...old);
    };
    if (!kitchenCommit((db) => set(db, false))) return;
    closeTobaModal("entrySheet");
    renderWeek();
    offerUndo(`${look.emoji} Voltou a faltar`, (db) => set(db, true));
    return;
  }
  let saved = null;
  if (look.free) {
    if (!kitchenCommit(() => { findEntry(key).done = true; })) return;
  } else {
    const improvised = await kitchenAskImprovised(look);
    if (!findEntry(key) || kitchenPlanDone(kitchenDb, findEntry(key))) return; // tocou duas vezes
    saved = kitchenMarkCooked(entry.recipeId, { servings: entry.servings, planId: key, improvised, date: entry.date });
    if (!saved) return;
  }
  closeTobaModal("entrySheet");
  weekStamped(findEntry(key));
  const count = saved ? kitchenCookedCount(kitchenDb, entry.recipeId) : 0;
  offerUndo(count ? `${look.emoji} Feito! ${count === 1 ? "1ª vez" : `Já são ${count} vezes`}` : `${look.emoji} Feito!`, (db) => {
    if (saved) db.cooked = db.cooked.filter((c) => c.id !== saved.id);
    else (db.plan.find((x) => String(x.id) === key) || {}).done = false;
  });
  if (saved) kitchenPlayerCheck();
}

function weekStamped(entry) {
  renderWeek();
  weekPlay([entry], "is-stamp");
  if (weekCalm()) return;
  // Dia inteiro feito: a coluna toda comemora
  const day = weekEntries(kitchenDb, weekMonday).filter((p) => p.date === entry.date);
  if (day.length > 1 && day.every((p) => kitchenPlanDone(kitchenDb, p))) setTimeout(() => weekPlay(day, "is-party"), 450);
}

function removeEntry() {
  const entry = findEntry();
  if (!entry) return;
  const look = kitchenPlanLook(entry);
  const drop = weekDropGhosts([entry]);
  if (!kitchenCommit((db) => { db.plan = db.plan.filter((p) => String(p.id) !== String(entry.id)); })) return;
  closeTobaModal("entrySheet");
  renderWeek();
  drop();
  offerUndo(`${look.emoji} ${look.name} saiu`, (db) => { db.plan.push(entry); });
}

function goToRecipePage(params) {
  window.location.href = `TobaKitchen-Receitas.html?${new URLSearchParams(params).toString()}`;
}

/* ---------------------------------------------------------------------
 * Ações e abertura da página
 * ------------------------------------------------------------------- */
function moveWeek(dir) {
  weekRolling += 1;
  hideUndo();
  weekSelect(kitchenAddDays(weekDay, 7 * dir));
  if (weekMonday === kitchenWeekMonday(weekToday)) weekDay = weekToday; // voltou pra semana de hoje = abre no hoje
  renderWeek();
  weekSlide(dir);
}

function goToday() {
  const dir = weekMonday < kitchenWeekMonday(weekToday) ? 1 : -1;
  const moved = weekMonday !== kitchenWeekMonday(weekToday);
  weekSelect(weekToday);
  renderWeek();
  if (moved) weekSlide(dir);
}

function onKitchenDataReplaced() {
  hideUndo();
  renderWeek();
}

tobaActions({
  moveWeek: (el) => moveWeek(Number(el.dataset.dir)),
  goToday,
  pickDay: (el) => {
    weekSelect(el.dataset.date);
    renderDay();
    // só move o foco do quadro: redesenhar mataria a coluna deslizando
    document.getElementById("weekBoard").style.setProperty("--sel", weekDayIndex(weekDay));
    document.querySelectorAll("#weekBoard .wk-date").forEach((b) => b.setAttribute("aria-pressed", b.dataset.date === weekDay));
    document.querySelectorAll("#weekBoard .wk-cell").forEach((c) => c.classList.toggle("is-day", c.dataset.date === weekDay));
    document.getElementById("weekLabel").disabled = weekDay === weekToday;
  },
  openPicker: (el) => openPicker(el.dataset.date, el.dataset.meal),
  filterPicker: (el) => {
    pickQuery = el.value;
    renderPicker();
  },
  pickPickerDay: (el) => {
    pickDate = el.dataset.date;
    weekSelect(pickDate);
    renderWeek();
    renderPicker();
  },
  pickPickerMeal: (el) => {
    pickMeal = el.dataset.meal;
    renderPicker();
  },
  addRecipe: (el) => addRecipe(el.dataset.id),
  addFree: (el) => addFree(el.dataset.name, el.dataset.emoji),
  luckSlot,
  luckDay,
  openEntry: (el) => openEntry(el.dataset.id),
  showMate: (el) => {
    entryId = el.dataset.id;
    renderEntry();
  },
  addMate: () => {
    const entry = findEntry();
    closeTobaModal("entrySheet");
    if (entry) openPicker(entry.date, entry.meal);
  },
  toggleEntryDay: (el) => toggleEntryDay(el.dataset.date),
  setEntryMeal: (el) => setEntryMeal(el.dataset.meal),
  setEntryServings: (el) => setEntryServings(Number(el.dataset.dir)),
  toggleDone: (el) => toggleDone(el.dataset.id || entryId),
  removeEntry,
  undoWeek,
  cookEntry: (el) => {
    const entry = findEntry(el.dataset.id || entryId);
    if (entry) goToRecipePage({ cook: entry.recipeId, plan: entry.id, s: entry.servings });
  },
  viewEntryRecipe: () => {
    const entry = findEntry();
    if (entry) goToRecipePage({ r: entry.recipeId, s: entry.servings });
  },
  copyLastWeek,
  openShopping: () => {
    window.location.href = `TobaKitchen-Compras.html?semana=${weekMonday}`;
  },
});

// 👈👉 arrastar o quadro de lado troca a semana
(function weekSwipe() {
  const board = document.getElementById("weekBoard");
  let start = null;
  board.addEventListener("touchstart", (e) => {
    start = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  board.addEventListener("touchend", (e) => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    start = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 40) moveWeek(dx < 0 ? 1 : -1);
  }, { passive: true });
})();

// Voltou pra tela (modo cozinha, compras, outro dia): relê o banco e o "hoje"
function weekRefresh() {
  const today = toIsoDate();
  kitchenDb = loadKitchenDb();
  if (today !== weekToday) {
    const wasToday = weekDay === weekToday;
    weekToday = today;
    if (wasToday) weekSelect(today);
  }
  renderWeek();
  if (document.getElementById("entrySheet").classList.contains("active")) renderEntry();
  if (document.getElementById("pickerSheet").classList.contains("active")) renderPicker();
}

window.addEventListener("pageshow", (event) => {
  if (event.persisted) weekRefresh();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") weekRefresh();
});

// ?ok=<id>: acabou de cozinhar pelo passo a passo, carimba o ímã
(function initWeek() {
  const done = findEntry(new URLSearchParams(location.search).get("ok"));
  if (location.search) history.replaceState(null, "", location.pathname);
  if (done && kitchenPlanLook(done)) {
    weekSelect(done.date);
    renderWeek();
    setTimeout(() => weekStamped(done), 350);
    kitchenPlayerCheck();
    return;
  }
  renderWeek();
})();
