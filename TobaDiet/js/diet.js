/* =====================================================================
 * Toba Diet · telas (Hoje, Plano, Comidas, Análise)
 * Depende de toba-common.js, kitchen-recipes.js, diet-foods.js,
 * diet-metrics.js e diet-core.js.
 *   ?tab=hoje|plano|comidas|analise   abre naquela aba
 *   ?fora=1                           já abre o 🍰 Comi outra coisa
 *   ?boss=1                           já abre o 👹 Boss da Dieta
 *   ?refeicao=<id>&dia=<AAAA-MM-DD>   volta do Kitchen com a refeição aberta
 * ===================================================================== */
const DT_TABS = { hoje: "Hoje", plano: "Plano", comidas: "Comidas", analise: "Análise" };
const DT_MEAL_NAMES = ["Café da manhã", "Lanche da manhã", "Almoço", "Lanche da tarde", "Pré-treino", "Janta", "Ceia"];
const DT_FAT_CHIPS = [30, 27, 25, 22, 20, 18, 15];

let dtTab = "hoje";
let dtDate = toIsoDate();
let dtToday = toIsoDate(); // vira à meia-noite com o app aberto
let dtOpenSlot = ""; // refeição aberta no toque
let dtPlaceSwap = {}; // { slotId: "casa"|"trampo" } troca só na tela, neste dia
let dtMeal = null; // folha da refeição: { mode: "slot"|"dish"|"log", id, slotId, date, items, days, place, menus } (items = o prato aberto dentro de menus)
let dtQty = null; // folha do quanto: { ref, m, qty, index, quick } (quick = veio do 🍰 Comi outra coisa)
let dtQuickCat = "freq";
let dtOffEdit = null; // folha do fora: { id, items }
let dtFoodEdit = null; // folha da comida: { ref, u, fromPick }
let dtGoalFatPick = null;
let dtPop = ""; // refeição que acabou de ser marcada: o ✓ dá um pulinho, uma vez só
let dtPaste = null;
let dtPasteInto = {}; // 📸 { <posição da refeição no texto>: "<slotId>"|"" }, quando a pessoa troca o destino
let dtSalad = null; // 🥗 folha da salada: { ids, slotId } (hoje), { ids, index } (item do prato aberto) ou { ids } (a padrão)
let dtPlanDay = null; // 📅 dia da semana aberto no Plano (0 a 6); null = hoje
let dtBarDay = ""; // dia tocado no gráfico da Análise
let dtMonth = ""; // 🗓️ mês aberto na Análise ("AAAA-MM"); "" = últimas 4 semanas
let dtCalMonth = ""; // 📅 mês aberto no calendário da data ("AAAA-MM")
let dtFoodCat = "";
let dtPickCat = "freq";

const dtKitchen = () => dietReadOther("TOBA_KITCHEN_DB");
const dtHealth = () => dietReadOther("TOBA_HEALTH_DB");
const dtEl = (id) => document.getElementById(id);
const dtKcal = (v) => (v === null || v === undefined ? "?" : dietFormatNumber(v));
const dtNewId = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6).padEnd(4, "0")}`;
const dtClone = (items) => (items || []).map(({ ref, qty, m, sal }) => ({ ref, qty, m, ...(sal ? { sal } : {}) }));
const dtField = (id) => {
  const text = dtEl(id).value.trim();
  if (!text) return null;
  const n = dietParseNumber(text);
  return n !== null && n >= 0 ? n : NaN;
};
const dtShow = (v) => (v === null || v === undefined || Number.isNaN(v) ? "" : String(Math.round(v * 10) / 10).replace(".", ","));

function dtMacroText(x, partial) {
  const part = (label, k) => (x[k] === null || x[k] === undefined ? "" : `<span>${label} <b>${dietFormatNumber(x[k])} g${partial && partial[k] ? "+" : ""}</b></span>`);
  return part("Proteína", "p") + part("Carbo", "c") + part("Gordura", "f");
}

/* ---------------------------------------------------------------------
 * 🍽️ Hoje
 * ------------------------------------------------------------------- */
function dtDateLabel(iso) {
  const br = isoToBrDate(iso).slice(0, 5);
  const week = DIET_DAY_LONG[dietWeekday(iso)];
  return iso === dtToday ? `Hoje, ${week.toLowerCase()}` : iso === tobaAddDays(dtToday, -1) ? `Ontem, ${week.toLowerCase()}` : `${week}, ${br}`;
}

/* 🎨 Cada refeição tem ícone e cor, e a cor é a mesma na roda, no cartão e no plano.
 * Vale o nome; nome que a gente não conhece, vale a hora. */
const DT_MEALS = [
  { re: /^(cafe|desjejum)/, until: 10, icon: "☕", color: "#ffb03b" },
  { re: /^(almoco|marmita)/, until: 14.5, icon: "🍛", color: "#46c95b" },
  { re: /^(lanche|colacao|merenda|pre.?treino|pos.?treino)/, until: 18, icon: "🥪", color: "#c084fc" },
  { re: /^jant/, until: 21, icon: "🍲", color: "#58a6ff" },
  { re: /^ceia/, until: 25, icon: "🌙", color: "#8b8cff" },
];
const DT_EXTRA_COLOR = "#ff6b9d";

function dtMealLook(name, time) {
  const text = dietNormalizeText(name);
  const hour = Number(String(time || "12").slice(0, 2)) + Number(String(time || "").slice(3, 5) || 0) / 60;
  return DT_MEALS.find((x) => x.re.test(text)) || (hour < 4 ? DT_MEALS[4] : DT_MEALS.find((x) => hour < x.until)) || DT_MEALS[4];
}

const dtExtraIcon = (l) => dietEmoji(l.items && l.items[0] ? l.items[0].e : "", l.name) || "🍰";

/* 🍩 A roda do dia: uma fatia por refeição, na ordem em que comeu. Apagadinha = ainda vem no plano. */
function dtRingHtml(day, scale) {
  const isToday = day.iso === dtToday;
  const R = 52;
  const C = 2 * Math.PI * R;
  const parts = [
    ...day.slots.map(({ slot, entry, totals }) => {
      const time = (entry && entry.time) || slot.time;
      const color = dtMealLook(slot.name, slot.time).color;
      return entry ? { time, color, kcal: entry.kcal } : { time, color, kcal: isToday ? totals.kcal : 0, ahead: true };
    }),
    ...day.extras.map((l) => ({ time: l.time || "99", color: DT_EXTRA_COLOR, kcal: l.kcal })),
  ].filter((x) => Number(x.kcal) > 0).sort((a, b) => Number(Boolean(a.ahead)) - Number(Boolean(b.ahead)) || a.time.localeCompare(b.time));
  let at = 0;
  const arcs = parts.map((x) => {
    const len = (x.kcal / scale) * C;
    const gap = parts.length > 1 ? Math.min(2.5, len * 0.4) : 0;
    const html = `<circle cx="60" cy="60" r="${R}" stroke="${x.color}"${x.ahead ? ` class="is-ahead"` : ""} stroke-dasharray="${Math.max(len - gap, 0.5).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-at).toFixed(2)}"/>`;
    at += len;
    return html;
  }).join("");
  const goal = day.goal.kcal;
  const over = goal && day.eaten.kcal > goal;
  // passou da meta: um risco mostra onde ela ficou
  const mark = goal && scale > goal ? `<line x1="60" y1="1" x2="60" y2="15" transform="rotate(${((goal / scale) * 360).toFixed(1)} 60 60)"/>` : "";
  const plus = day.eaten.partial.kcal || day.pending.length ? "+" : "";
  const total = `${dietFormatNumber(day.eaten.kcal)}${plus}`;
  return `<div class="dt-ring${over ? " is-over" : ""}" role="img" aria-label="${isToday ? "Comi hoje" : "Comi nesse dia"}: ${total}${goal ? ` de ${dietFormatNumber(goal)}` : ""} calorias">
    <svg viewBox="0 0 120 120" aria-hidden="true"><g transform="rotate(-90 60 60)"><circle cx="60" cy="60" r="${R}" class="is-track"/>${arcs}</g>${mark}</svg>
    <div class="dt-ring-text"><small>${isToday ? "Comi hoje" : "Comi"}</small><b${total.length > 5 ? ` class="is-long"` : ""}>${total}</b><small>kcal</small></div></div>`;
}

function dtHeroHtml(day) {
  const { eaten, goal, forecast } = day;
  const isToday = day.iso === dtToday;
  const scale = Math.max(goal.kcal || 0, isToday ? forecast : 0, eaten.kcal, 1);
  const left = goal.kcal ? goal.kcal - eaten.kcal : 0;
  const done = day.log.length && !day.open.length && (!isToday || day.slots.length);
  const chip = `<button type="button" class="chip-btn dt-goal-chip" data-click="dtOpenGoal" aria-label="Meta do dia. Mudar">🎯 ${goal.kcal ? dietFormatNumber(goal.kcal) : "Escolher a meta"}</button>`;
  let side = `${chip}<div class="dt-hero-line">Escolhe quanto quer comer por dia e eu digo quanto falta.</div>`;
  if (goal.kcal) {
    const line = left < 0 ? "Um dia não estraga a semana."
      : isToday && day.open.length ? `No plano, fecha em&nbsp;<b>${dietFormatNumber(forecast)}</b>`
        : done && isToday ? "Tudo do plano marcado 👊"
          : !isToday && day.open.length ? `${day.open.length} ${day.open.length === 1 ? "refeição" : "refeições"} sem marcar` : "";
    side = `<div class="dt-hero-top"><span class="dt-hero-label">${left < 0 ? "Passou" : done ? "Folga de" : isToday ? "Faltam" : "Faltaram"}</span>${chip}</div>
      <div class="dt-big${left < 0 ? " is-over" : ""}">${dietFormatNumber(Math.abs(left))}<small> kcal</small></div>
      ${line ? `<div class="dt-hero-line">${line}</div>` : ""}`;
  }
  const pct = goal.p ? Math.min(100, (eaten.p / goal.p) * 100) : 0;
  const prot = `<div class="dt-prot${pct >= 100 ? " is-full" : ""}"><span>🥩 Proteína</span><b>${dietFormatNumber(eaten.p)}${eaten.partial.p ? "+" : ""}<small>${goal.p ? ` de ${dietFormatNumber(goal.p)}` : ""} g</small></b>${goal.p ? `<div class="dt-prot-bar"><i style="width:${pct.toFixed(1)}%"></i></div>` : ""}</div>`;
  return `<div class="card dt-hero">
    <div class="dt-hero-main">${dtRingHtml(day, scale)}
      <div class="dt-hero-side">${side}${prot}</div></div>
    <div class="dt-add"><button type="button" class="btn btn-outline btn-gold" data-click="dtOpenQuick">🍰 Comi outra coisa</button><button type="button" class="btn btn-secondary" data-click="dtOpenPaste">📥 Colar prato</button></div>
  </div>`;
}

// 👨‍🍳 Como fazer: a tela do Toba Kitchen que ensina essa comida ("" = não precisa de preparo)
function dtHowToHref(info, text, slotId) {
  const ref = String(info.ref || "");
  const id = ref.slice(2);
  let params = null;
  if (ref.startsWith("i:")) params = { sorvete: id };
  else {
    const recipe = ref.startsWith("k:") ? kitchenRecipe(id) : ref.startsWith("f:") ? kitchenHowTo(id) : null;
    if (recipe) params = { r: recipe.id, slot: slotId, dia: dtDate, g: Math.round(info.g || 0), t: text };
  }
  return params ? `../TobaKitchen/TobaKitchen-Receitas.html?${new URLSearchParams(params)}` : "";
}

// extra = por fora: a salada dele só muda no ✏️ Mudar (a folha da salada é por refeição do plano)
function dtItemsHtml(items, place, frozen, slotId, extra = false) {
  return `<ul class="dt-plate">${items.map((item) => {
    const info = frozen ? { ...item, food: dietFood(dietDb, item.ref, dtKitchen()) } : dietItemInfo(dietDb, item, dtKitchen());
    const t = dietItemTexts(info, place);
    if (info.ref === DIET_SALAD_REF) {
      const sal = info.sal || dietSaladStd(dietDb);
      if (extra) return `<li><span class="dt-plate-row"><span class="dt-plate-name">🥗 Salada<em>${escapeHtml(dietSaladText(sal))}</em></span><span class="dt-plate-qty"><b>${escapeHtml(t.main)}</b></span></span></li>`;
      return `<li><button type="button" class="dt-plate-row dt-salad-row" data-click="dtOpenSalad" data-slot="${escapeHtml(slotId)}"><span class="dt-plate-name">🥗 Salada<small>Toca e monta a de hoje</small><em>${escapeHtml(dietSaladText(sal))}</em></span><span class="dt-plate-qty"><b>${escapeHtml(t.main)}</b><small>à vontade</small></span><i aria-hidden="true">›</i></button></li>`;
    }
    const href = dtHowToHref(info, (info.m === "un" ? [t.sub || t.main] : [t.main, t.sub]).filter(Boolean).join(" · "), slotId);
    const row = `<span class="dt-plate-name">${dietEmoji(info.e, info.n)} ${escapeHtml(info.n)}${href ? `<small>👨‍🍳 Como fazer</small>` : ""}</span><span class="dt-plate-qty"><b>${escapeHtml(t.main)}</b>${t.sub ? `<small>${escapeHtml(t.sub)}</small>` : ""}</span>`;
    return `<li>${href ? `<a class="dt-plate-row" href="${escapeHtml(href)}" data-click="dtCook" data-id="${escapeHtml(slotId)}">${row}<i aria-hidden="true">›</i></a>` : `<span class="dt-plate-row">${row}</span>`}</li>`;
  }).join("")}</ul>`;
}

// 🍴 Um toque = comi. Já marcada, outro toque desfaz (a que tem prato trocado abre, pra não perder o que escreveu)
function dtBiteHtml(row, late) {
  const { slot, entry } = row;
  const id = escapeHtml(slot.id);
  const name = escapeHtml(slot.name);
  if (entry) {
    const skip = entry.status === "skip";
    return `<button type="button" class="dt-bite ${skip ? "is-skip" : "is-on"}" data-click="dtBite" data-id="${id}" aria-pressed="true" aria-label="${name}: ${skip ? "não comi" : "comi"}. Desfazer">${skip ? "✕" : "✓"}</button>`;
  }
  return `${late ? `<button type="button" class="dt-bite is-no" data-click="dtSkip" data-id="${id}" aria-label="Não comi: ${name}">✕</button>` : ""}<button type="button" class="dt-bite" data-click="dtBite" data-id="${id}" aria-pressed="false" aria-label="Comi: ${name}">🍴</button>`;
}

// Só tirou coisa do prato (nada novo, nada a mais)
function dtIsPart(entry, slot) {
  const left = dtClone(slot.items);
  return (entry.items || []).every((x) => {
    const i = left.findIndex((p) => p.ref === x.ref && p.m === x.m && x.qty <= p.qty);
    return i >= 0 && left.splice(i, 1).length;
  });
}

function dtSlotHtml(row, day, current) {
  const { slot, entry, totals } = row;
  const id = escapeHtml(slot.id);
  // já comeu: vale a hora e o nome da anotação, não os do plano
  const time = (entry && entry.time) || slot.time;
  const name = (entry && entry.name) || slot.name;
  const isNow = current && current.slot.id === slot.id;
  const isToday = day.iso === dtToday;
  const open = dtOpenSlot === slot.id;
  const place = dtPlaceSwap[slot.id] || slot.place || "casa";
  const items = entry && entry.items && entry.items.length ? entry.items : slot.items || [];
  const look = dtMealLook(slot.name, slot.time);
  const skip = Boolean(entry) && entry.status === "skip";
  const kcal = skip ? "" : dtKcal(entry ? entry.kcal : totals.kcal === null ? null : Math.round(totals.kcal));
  // a comida fala primeiro; que mudou do plano só aparece com o cartão aberto
  const note = entry && entry.status === "swap" ? (entry.near ? "≈ Trocou por parecido, vale igual" : dtIsPart(entry, slot) ? "Comeu uma parte do prato" : "✏️ Diferente do plano") : "";
  const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const tag = isNow && isToday ? (min(slot.time) <= min(dietTimeNow()) + 45 ? "agora" : "próxima") : "";
  const plateText = skip ? "Não comi" : items.map((i) => dtShortName(i.n || dietItemInfo(dietDb, i, dtKitchen()).n)).join(", ");
  // só oferece o ✕ depois que a hora passou: antes disso, não marcar já é "ainda não"
  const late = !entry && (!isToday || slot.time < dietTimeNow());
  let body = "";
  if (open) {
    const plate = skip ? "" : dtItemsHtml(items, place, Boolean(entry), slot.id);
    const p = DIET_PLACES[place];
    const turn = !entry && slot.menus > 1 ? `<button type="button" class="chip-btn" data-click="dtNextMenu" data-id="${id}" aria-label="Trocar o prato desse dia">🔄 Prato ${slot.menu + 1} de ${slot.menus}</button>` : "";
    const buttons = entry
      ? `<div class="btn-row"><button type="button" class="btn btn-secondary" data-click="dtUndo" data-id="${escapeHtml(entry.id)}">↩ Desfazer</button>${skip ? "" : `<button type="button" class="btn btn-secondary" data-click="dtEditLog" data-id="${escapeHtml(entry.id)}">✏️ Mudar</button>`}</div>`
      : `<div class="btn-row"><button type="button" class="btn btn-secondary" data-click="dtAteOther" data-id="${id}">✏️ Comi só parte</button>${late ? "" : `<button type="button" class="btn btn-secondary" data-click="dtSkip" data-id="${id}">✕ Não vou comer</button>`}</div>`;
    body = `<div class="dt-slot-body">${plate ? `<div class="dt-slot-chips"><button type="button" class="chip-btn" data-click="dtSwapPlace" data-id="${id}" data-place="${place}" aria-label="Trocar entre gramas e colher">${p.icon} ${p.name} ⇄</button>${turn}${note ? `<span class="dt-note">${note}</span>` : ""}</div>${plate}<div class="dt-slot-macros">${dtMacroText(entry || totals, (entry || totals).partial)}</div>` : ""}${buttons}</div>`;
  }
  const pop = dtPop === slot.id ? " is-pop" : "";
  return `<div class="dt-slot${tag ? " is-now" : ""}${entry ? ` is-${entry.status}` : ""}${open ? " is-open" : ""}${pop}" style="--meal:${look.color}">
    ${tag ? `<em class="dt-tag">${tag}</em>` : ""}<div class="dt-slot-row">
      <div class="dt-slot-head" role="button" tabindex="0" data-click="dtToggleSlot" data-id="${id}" aria-expanded="${open}">
        <span class="dt-slot-icon" aria-hidden="true">${look.icon}</span>
        <span class="dt-slot-name"><span class="dt-slot-top">${escapeHtml(name)}<i class="dt-time">${escapeHtml(time)}</i></span>${plateText && !open ? `<small>${escapeHtml(plateText)}</small>` : ""}</span>
        ${kcal ? `<span class="dt-slot-num"><b>${kcal}</b><small>kcal</small></span>` : ""}
      </div>${dtBiteHtml(row, late)}
    </div>${body}</div>`;
}

// Tem as comidas guardadas uma a uma? Então abre no cartão. Só o nome, ou número digitado na mão: folha
const dtHasItems = (l) => !l.pending && Array.isArray(l.items) && l.items.length > 0;

// Nome que o app dá pra quem anotou pela comida: "Bolo, 1 fatia"
const dtAutoName = (items) => items.map((x) => `${x.n}, ${dietMeasureText(x.m, x.qty, dietFood(dietDb, x.ref, dtKitchen()))}`).join(", ").slice(0, 300);

// 🍰 Por fora do plano: mesmo cartão das refeições, abre com as comidas item a item
function dtExtraHtml(l) {
  const id = escapeHtml(l.id);
  const has = dtHasItems(l);
  const open = has && dtOpenSlot === l.id;
  const from = l.off ? "por fora" : "saiu do plano";
  // "Bolo, 1 fatia": a quantidade desce pra linha de baixo
  const cut = l.items && l.items.length === 1 ? l.name.lastIndexOf(", ") : -1;
  const names = has ? l.items.map((i) => dtShortName(i.n || "")).filter(Boolean).join(", ") : "";
  const auto = has && l.items.length > 1 && l.name === dtAutoName(l.items);
  const name = cut > 0 ? l.name.slice(0, cut) : auto ? names : l.name;
  const info = l.pending ? "⏳ esperando a conta" : cut > 0 ? l.name.slice(cut + 2) : auto ? from : names || from;
  let body = "";
  if (open) {
    const place = dtPlaceSwap[l.id] || "casa";
    const p = DIET_PLACES[place];
    // grama ou colher: só aparece quando muda alguma coisa
    const swaps = l.items.some((i) => { const x = { ...i, food: dietFood(dietDb, i.ref, dtKitchen()) }; return dietItemTexts(x, "casa").main !== dietItemTexts(x, "trampo").main; });
    const chips = `${swaps ? `<button type="button" class="chip-btn" data-click="dtSwapPlace" data-id="${id}" data-place="${place}" aria-label="Trocar entre gramas e colher">${p.icon} ${p.name} ⇄</button>` : ""}${l.off ? `<button type="button" class="chip-btn" data-click="dtEditOff" data-id="${id}">📅 Dia e calorias</button>` : ""}<span class="dt-note">${l.off ? "🍰 Por fora do plano" : "Saiu do plano"}</span>`;
    body = `<div class="dt-slot-body"><div class="dt-slot-chips">${chips}</div>${dtItemsHtml(l.items, place, true, l.id, true)}<div class="dt-slot-macros">${dtMacroText(l, l.partial)}</div>
      <div class="btn-row"><button type="button" class="btn btn-secondary" data-click="dtExtraDelete" data-id="${id}">🗑️ Apagar</button><button type="button" class="btn btn-secondary" data-click="dtEditLog" data-id="${id}">✏️ Mudar</button></div></div>`;
  }
  return `<div class="dt-slot is-extra${l.pending ? " is-pending" : ""}${open ? " is-open" : ""}" style="--meal:${DT_EXTRA_COLOR}"><div class="dt-slot-row"><div class="dt-slot-head" role="button" tabindex="0" data-click="${has ? "dtToggleSlot" : "dtEditLog"}" data-id="${id}"${has ? ` aria-expanded="${open}"` : ""}>
    <span class="dt-slot-icon" aria-hidden="true">${escapeHtml(dtExtraIcon(l))}</span>
    <span class="dt-slot-name"><span class="dt-slot-top">${escapeHtml(name)}<i class="dt-time">${escapeHtml(l.time || "")}</i></span>${open ? "" : `<small>${escapeHtml(info)}</small>`}</span>
    ${l.pending ? "" : `<span class="dt-slot-num"><b>${dtKcal(l.kcal)}</b><small>kcal</small></span>`}<span class="dt-extra-go" aria-hidden="true">›</span></div></div>${body}</div>`;
}

function dtPendingHtml() {
  const n = dietPendingOf(dietDb).length;
  if (!n) return "";
  return `<div class="card dt-pending">
    <b>⏳ ${n} ${n === 1 ? "item esperando" : "itens esperando"} a conta</b>
    <div class="btn-row"><button type="button" class="btn btn-secondary" data-click="dtCopyPending">📋 Copiar pro Cloba</button><button type="button" class="btn btn-secondary" data-click="dtOpenPaste">📥 Colar a conta</button></div>
  </div>`;
}

// 📅 O que vem amanhã, pra já deixar a carne descongelando. Só quando o plano muda de um dia pro outro
function dtTomorrowHtml() {
  const iso = tobaAddDays(dtToday, 1);
  const slots = dietSlotsOn(dietDb, iso);
  if (!slots.length || !(dietIsByDay(dietPlanSlots(dietDb)) || slots.some((s) => s.menus > 1))) return "";
  const kitchenDb = dtKitchen();
  return `<div class="card dt-tomorrow" role="button" tabindex="0" data-click="dtPlanDay" data-day="${dietWeekday(iso)}"><b>📅 Amanhã, ${DIET_DAY_LONG[dietWeekday(iso)].toLowerCase()}</b>${slots.map((s) => `<span><i><u aria-hidden="true">${dtMealLook(s.name, s.time).icon}</u> ${escapeHtml(s.name)}</i>${escapeHtml(s.items.map((i) => dtShortName(dietItemInfo(dietDb, i, kitchenDb).n)).join(", "))}</span>`).join("")}</div>`;
}

const dtShortName = (n) => n.replace(/\s*\(.*\)/, "");

function dtRenderHoje() {
  const box = dtEl("dtView-hoje");
  const day = dietDay(dietDb, dtDate, { today: dtToday, kitchenDb: dtKitchen() });
  const isToday = dtDate === dtToday;
  const hasPlan = dietPlanSlots(dietDb).length;
  const current = isToday ? dietCurrentSlot(day, dietTimeNow()) : day.open[0] || null;
  const streak = dietStreak(dietDb, { today: dtToday });
  // linha do tempo: refeições do plano e extras juntos, por hora
  const rows = [
    ...day.slots.map((row) => ({ time: (row.entry && row.entry.time) || row.slot.time, html: dtSlotHtml(row, day, current) })),
    ...day.extras.map((l) => ({ time: l.time || "99", html: dtExtraHtml(l) })),
  ].sort((a, b) => a.time.localeCompare(b.time));
  const empty = hasPlan
    ? tobaEmpty("🏖️", "Nada no plano nesse dia", "Comeu algo? 🍰 Comi outra coisa.", { compact: true })
    : `<div class="card dt-start"><b>Bora montar a tua regra</b><p>Que horas tu come e o que vai no prato. Depois é só tocar no 🍴.</p>
       <button type="button" class="btn btn-primary dt-wide" data-click="dtNewSlot">＋ Primeira refeição</button>
       <button type="button" class="btn btn-secondary dt-wide" data-click="dtOpenPaste">📥 Colar plano do Cloba</button></div>`;
  box.innerHTML = `
    <div class="dt-daynav">
      <button type="button" class="round-btn" data-click="dtDay" data-dir="-1" aria-label="Dia anterior">‹</button>
      <button type="button" class="dt-date-btn" data-click="dtOpenCal" aria-haspopup="dialog"><span>${dtDateLabel(dtDate)}<i aria-hidden="true">▾</i></span><small>${[dtDate >= tobaAddDays(dtToday, -1) ? isoToBrDate(dtDate).slice(0, 5) : "", streak ? `🔥 ${streak} ${streak === 1 ? "dia" : "dias"} na regra` : ""].filter(Boolean).join(" · ")}</small></button>
      <button type="button" class="round-btn" data-click="dtDay" data-dir="1" aria-label="Próximo dia"${isToday ? " disabled" : ""}>›</button>
    </div>
    ${dtHeroHtml(day)}
    <div class="dt-timeline">${rows.length ? rows.map((r) => r.html).join("") : empty}</div>
    ${dtPendingHtml()}
    ${isToday ? dtTomorrowHtml() : ""}
    ${dtBossStripHtml()}`;
  dtPop = "";
}

/* 📅 Calendário da data: cada dia é um copo que enche até a meta. Só lê o banco. */
function dtRenderCal() {
  const [year, month] = dtCalMonth.split("-").map(Number);
  const first = `${dtCalMonth}-01`;
  const lead = DIET_WEEK.indexOf(dietWeekday(first));
  const total = new Date(year, month, 0).getDate();
  const kitchenDb = dtKitchen();
  const noted = new Set(dietDb.log.map((l) => l.date));
  // sempre 6 semanas: trocar de mês não mexe na altura da folha
  const cells = Array.from({ length: 42 }, (_, i) => {
    const n = i - lead + 1;
    if (n < 1 || n > total) return "<span></span>";
    const iso = tobaAddDays(first, n - 1);
    const day = noted.has(iso) ? dietDay(dietDb, iso, { today: dtToday, kitchenDb }) : null;
    const over = day && day.goal.kcal && day.eaten.kcal > day.goal.kcal;
    const fill = !day ? 0 : day.goal.kcal ? Math.min(100, Math.max(14, (day.eaten.kcal / day.goal.kcal) * 100)) : 100;
    const cls = ["dt-cal-day", iso === dtDate ? "is-on" : "", iso === dtToday ? "is-today" : "", over ? "is-over" : ""].filter(Boolean).join(" ");
    const note = !day ? "nada anotado" : `${dietFormatNumber(day.eaten.kcal)} calorias${over ? ", passou da meta" : ""}`;
    return `<button type="button" class="${cls}" data-click="dtGoDay" data-date="${iso}"${iso === dtDate ? ' aria-current="date"' : ""} aria-label="${DIET_DAY_LONG[dietWeekday(iso)]}, ${isoToBrDate(iso)}${iso === dtToday ? ", hoje" : ""}: ${note}"${iso > dtToday ? " disabled" : ""}>${day ? `<i style="height:${fill.toFixed(0)}%"></i>` : ""}<b>${n}</b></button>`;
  });
  dtEl("dtCalMonth").textContent = `${DIET_MONTHS[month - 1]} de ${year}`;
  dtEl("dtCalNext").disabled = dtCalMonth >= dtToday.slice(0, 7);
  dtEl("dtCalGrid").innerHTML = DIET_WEEK.map((d) => `<small aria-hidden="true">${DIET_DAY_NAMES[d]}</small>`).join("") + cells.join("");
  dtEl("dtCalToday").dataset.date = dtToday;
  dtEl("dtCalToday").hidden = dtDate === dtToday;
}

// Congela o item na anotação: nome, peso e macros do jeito que valem agora
const dtSnapshot = (items) => dietSnapshot(dietDb, items, dtKitchen());

const dtLogTotalsKeys = ["items", "kcal", "p", "c", "f", "partial"];

function dtFindLog(id) {
  return dietDb.log.find((l) => String(l.id) === String(id));
}

function dtLogSlot(slot, status, items, date = dtDate) {
  const old = dietDb.log.find((l) => l.date === date && l.slotId === slot.id);
  if (old) dietDb.log = dietDb.log.filter((l) => l !== old);
  const snap = status === "skip" ? { items: [], kcal: 0, p: 0, c: 0, f: 0 } : dtSnapshot(items);
  dietDb.log.push({ id: dtNewId("l"), date, at: Date.now(), time: slot.time, slotId: slot.id, status, name: slot.name, ...snap });
  return saveDietDb({ date });
}

/* ---------------------------------------------------------------------
 * 👹 Boss da Dieta (regras: calcDietBoss em assets/toba-rpg.js)
 * ------------------------------------------------------------------- */
const dtBossBar = (w) => `<div class="dt-bar is-life" role="img" aria-label="Vida ${w.left} de ${w.hp}"><i class="is-over" style="width:${((w.left / w.hp) * 100).toFixed(1)}%"></i></div>`;

function dtBossStripHtml() {
  if (!dietPlanSlots(dietDb).length) return ""; // sem plano não tem luta
  const { current: w, active } = calcDietBoss(dietDb, dtToday);
  if (!w && active) return `<button type="button" class="card dt-boss" data-click="dtOpenBoss"><span class="dt-boss-icon">🛡️</span><span class="dt-boss-text"><b>A luta volta amanhã</b><small>Hoje é dia de descanso</small></span><span>›</span></button>`;
  if (!w) return `<button type="button" class="card dt-boss" data-click="dtOpenBoss"><span class="dt-boss-icon">🍗</span><span class="dt-boss-text"><b>A Coxinha Mutante te desafiou</b><small>Cada refeição do plano é um golpe</small></span><span>⚔️</span></button>`;
  const now = w.days.find((x) => x.date === dtToday);
  return `<button type="button" class="card dt-boss" data-click="dtOpenBoss"><span class="dt-boss-icon">${w.won ? "🏆" : w.form.icon}</span><span class="dt-boss-text"><b>${escapeHtml(w.form.name)}</b>${w.won ? `<small>Derrotado! O próximo chega ${dtBossWhen(w)}</small>` : `${dtBossBar(w)}<small>Vida ${w.left} de ${w.hp}. Dano de hoje: ${now.day.dmg}</small>`}</span><span>›</span></button>`;
}

const dtBossWhen = (w) => (w.end === dtToday ? "amanhã" : `dia ${isoToBrDate(tobaAddDays(w.end, 1)).slice(0, 5)}`);

function dtRenderBoss() {
  const boss = calcDietBoss(dietDb, dtToday);
  const w = boss.current;
  const how = `<div class="dt-help dt-boss-how">
    <p><b>🍽️ Refeição certinha</b><br />Fez todas do dia: 10 de dano. Metade, 5.</p>
    <p><b>🥩 Proteína na meta</b><br />Mais 5 de dano.</p>
    <p><b>💥 Crítico</b><br />Todas certinhas e o total dentro da meta: mais 5.</p>
    <p><b>⏭️ Pular não machuca</b><br />O boss só apanha de quem come o que tá no plano.</p>
    <p><b>🍕 Comeu fora?</b><br />Anota sem medo: não cura o boss. Item sem conta só segura o crítico.</p>
  </div>`;
  const footer = dtEl("dtBossFooter");
  if (!w) {
    const form = DIET_BOSS_FORMS[boss.level - 1] || DIET_BOSS_FINAL;
    dtEl("dtBossBody").innerHTML = `<div class="dt-boss-top"><span class="dt-boss-big">${form.icon}</span><b>${escapeHtml(form.name)}</b><p>${escapeHtml(form.lore)}</p></div>
      <p class="toba-sheet-text">Cada nível dura 7 dias. Ele tem <b>${form.hp} de vida</b> e o próximo vem mais forte. Vencer dá XP e troféu no Toba RPG.</p>${how}`;
    const rest = dtBossNextStart() > dtToday; // parou hoje: o dia já foi contado
    footer.innerHTML = boss.active ? `<div class="btn-row"><button type="button" class="btn btn-secondary" data-click="dtBossStop">🏳️ Cancelar</button><button type="button" class="btn btn-primary" data-close>Volta amanhã</button></div>`
      : `<button type="button" class="btn btn-primary" data-click="dtBossStart">⚔️ Começar a luta ${rest ? "amanhã" : "hoje"}</button>`;
    return;
  }
  const left = dietDayNumber(w.end) - dietDayNumber(dtToday) + 1;
  dtEl("dtBossBody").innerHTML = `<div class="dt-boss-top"><span class="dt-boss-big">${w.won ? "🏆" : w.form.icon}</span><b>${escapeHtml(w.form.name)}</b><p>${escapeHtml(w.form.lore)}</p></div>
    ${dtBossBar(w)}
    <p class="toba-sheet-text">${w.won ? `Derrotado! +${w.xp} XP no Perfil. O próximo chega ${dtBossWhen(w)}.` : `<b>Vida ${w.left} de ${w.hp}</b>. ${left === 1 ? "Hoje é o último dia!" : `Faltam ${left} dias.`}`}</p>
    <div class="dt-boss-days">${w.days.map((x) => `<span class="${x.date === dtToday ? "is-today" : ""}"><small>${DIET_DAY_NAMES[dietWeekday(x.date)]}</small><b>${x.future ? "·" : !x.day ? "·" : x.day.crit ? `💥${x.day.dmg}` : x.day.dmg}</b></span>`).join("")}</div>
    <p class="dt-hint">${w.defend ? "Tu já é o dono do trono. Agora é defender." : `Nível ${w.level} de ${DIET_BOSS_FORMS.length + 1}.`} ${boss.wins ? `${boss.wins} ${boss.wins === 1 ? "boss derrotado" : "bosses derrotados"} até agora.` : ""}</p>${how}`;
  footer.innerHTML = `<div class="btn-row"><button type="button" class="btn btn-secondary" data-click="dtBossStop">🏳️ Parar a luta</button><button type="button" class="btn btn-primary" data-close>Bora</button></div>`;
}

function dtOpenBoss() {
  if (!dietPlanSlots(dietDb).length) {
    showPageMessage("Monta a tua regra primeiro: são as refeições do plano que batem no boss.", { title: "Falta a arma", icon: "⚔️" });
    return;
  }
  dtRenderBoss();
  openTobaModal("dtBossSheet");
}

// o dia em que parou já foi contado: a luta nova começa no seguinte
function dtBossNextStart() {
  const lastEnd = dietDb.boss.runs.reduce((max, r) => (r.end && r.end > max ? r.end : max), "");
  return lastEnd >= dtToday ? tobaAddDays(lastEnd, 1) : dtToday;
}

function dtBossStart() {
  if (calcDietBoss(dietDb, dtToday).active) return dtRenderBoss(); // já tem luta marcada
  const start = dtBossNextStart();
  dietDb.boss.runs.push({ start });
  if (!saveDietDb()) return dtRender();
  dtRender();
  if (start > dtToday) {
    closeTobaModal("dtBossSheet");
    showPageMessage("A luta volta amanhã cedo.", { title: "Descansa, guerreiro", icon: "🛡️" });
  } else dtRenderBoss();
}

async function dtBossStop() {
  const waiting = !calcDietBoss(dietDb, dtToday).current; // marcada pra amanhã, ainda não começou
  if (!waiting && !(await showPageMessage("O nível de agora se perde, mas os bosses vencidos e o teu nível ficam.", { title: "Parar a luta?", icon: "🏳️", confirm: true, confirmLabel: "Parar" }))) return;
  dietDb.boss.runs = dietDb.boss.runs.filter((r) => r.end || r.start <= dtToday); // a que nem começou some, não vira luta de um dia
  dietDb.boss.runs.forEach((r) => { if (!r.end) r.end = dtToday; });
  if (saveDietDb()) closeTobaModal("dtBossSheet");
  dtRender();
}

// Comemora uma vez só, na hora em que o golpe final entrou
function dtBossCheer() {
  const w = calcDietBoss(dietDb, dtToday).current;
  if (!w || !w.won || dietDb.boss.seen === w.start || !isDietDbLoaded) return;
  dietDb.boss.seen = w.start;
  if (saveDietDb({ silent: true })) showPageMessage(`${w.form.name} foi de base! +${w.xp} XP no Perfil. O próximo chega ${dtBossWhen(w)}. Nunca foi sorte! 👊`, { title: "BOSS DERROTADO", icon: "🏆" });
}

/* ---------------------------------------------------------------------
 * 📋 Plano
 * ------------------------------------------------------------------- */
// 🔄 Os próximos pratos, juntando os dias que comem igual
function dtTurnHtml(days, kitchenDb) {
  if (!dietDb.plan.slots.some((s) => dietMenusOf(s).length > 1)) return "";
  const groups = [];
  days.forEach((d) => {
    const turning = d.slots.filter((s) => s.menus > 1);
    if (!turning.length) return;
    const key = turning.map((s) => `${s.id}:${s.menu}`).join("|");
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.to = d.iso;
    else groups.push({ key, from: d.iso, to: d.iso, turning });
  });
  const day = (iso) => (iso === dtToday ? "Hoje" : iso === tobaAddDays(dtToday, 1) ? "Amanhã" : `${DIET_DAY_NAMES[dietWeekday(iso)]} ${isoToBrDate(iso).slice(0, 5)}`);
  const title = (g) => (g.from === g.to ? day(g.from) : `${day(g.from)} e ${day(g.to).toLowerCase()}`);
  return `<div class="card dt-gap"><div class="card-title">🔄 O prato muda a cada ${DIET_TURN_DAYS} dias</div>${groups.slice(0, 3).map((g) => `<div class="dt-turn"><b>${title(g)}</b>${g.turning.map((s) => `<span><i>${escapeHtml(s.name)}</i>${escapeHtml(dietMenuName(dietDb, s.items, kitchenDb))}</span>`).join("")}</div>`).join("")}</div>`;
}

/* Barra do que foi comido (Plano e Análise): a parte que passou da meta pinta de coral */
const dtPct = (v, max) => `${((v / max) * 100).toFixed(1)}%`;
const dtIsOver = (kcal, goal) => Boolean(goal && kcal > goal * DIET_OK_OVER);

function dtEatenBar(kcal, goal, max, cls = "") {
  const cut = dtIsOver(kcal, goal) ? ` style="height:${dtPct(kcal, max)};--cut:${dtPct(goal, kcal)}"` : ` style="height:${dtPct(kcal, max)}"`;
  return `<i class="${dtIsOver(kcal, goal) ? "is-over" : ""}${cls}"${cut}></i>`;
}

function dtRenderPlano() {
  const slots = dietPlanSlots(dietDb);
  const kitchenDb = dtKitchen();
  const goal = dietGoal(dietDb);
  const hasPrev = dietDb.plan.prev && Array.isArray(dietDb.plan.prev.slots) && dietDb.plan.prev.slots.length;
  const ahead = dietPlanAhead(dietDb, dtToday, 8, kitchenDb);
  const week = ahead.days.slice(0, 7).map((x) => ({ ...x, d: dietWeekday(x.iso), n: x.slots.length }));
  week.sort((a, b) => DIET_WEEK.indexOf(a.d) - DIET_WEEK.indexOf(b.d));
  const ate = dietWeekEaten(dietDb, dtToday, kitchenDb);
  const max = Math.max(goal.kcal || 0, ...week.map((w) => w.kcal), ...Object.values(ate).map((x) => x.kcal), 1);
  const now = dietWeekday(dtToday);
  const day = dtPlanDay === null ? now : dtPlanDay;
  const open = week.find((w) => w.d === day);
  const num = (x) => `${dietFormatNumber(x.kcal)}${x.plus ? "+" : ""}`;
  const column = (w) => {
    const x = ate[w.d];
    const label = `${DIET_DAY_LONG[w.d]}: plano ${dietFormatNumber(w.kcal)} kcal${x ? `, comi ${num(x)}` : ""}`;
    return `<button type="button" class="dt-week-day${w.d === day ? " is-on" : ""}" data-click="dtPlanDay" data-day="${w.d}" aria-pressed="${w.d === day}" aria-label="${label}"><b class="${x ? "" : "is-plan"}">${x ? num(x) : w.n ? dietFormatNumber(w.kcal) : "-"}</b><span class="dt-duo"><u style="height:${dtPct(w.kcal, max)}"></u>${x ? dtEatenBar(x.kcal, x.goal, max) : ""}${goal.kcal ? `<em style="bottom:${dtPct(goal.kcal, max)}"></em>` : ""}</span><small>${w.d === now ? "hoje" : DIET_DAY_NAMES[w.d]}</small></button>`;
  };
  const eaten = slots.length ? ate[day] : null;
  const planned = open && open.n ? `${dietFormatNumber(open.kcal)} kcal` : "";
  const weekHtml = slots.length ? `<div class="card dt-week-card"><div class="card-title">📅 Plano x o que eu comi</div>
    <div class="dt-week">${week.map(column).join("")}</div>
    <div class="dt-legend"><span><i class="is-plan"></i>Plano</span><span><i></i>Comi</span>${Object.values(ate).some((x) => dtIsOver(x.kcal, x.goal)) ? `<span><i class="is-over"></i>Passou da meta</span>` : ""}${goal.kcal ? `<span><i class="is-line"></i>Meta ${dietFormatNumber(goal.kcal)}</span>` : ""}</div>
    <div class="dt-day-line"><span><b>${DIET_DAY_LONG[day]}</b><span>Plano <b>${planned || "vazio"}</b></span>${eaten ? `<span>${day === now ? "Comi até agora" : "Comi"} <b>${num(eaten)} kcal</b></span>` : ""}</span>${eaten ? `<button type="button" class="chip-btn" data-click="dtGoDay" data-date="${eaten.iso}">Ver o dia ›</button>` : ""}</div>
    <button type="button" class="btn btn-secondary dt-wide" data-click="dtOpenGoal">🎯 ${goal.kcal ? "Mudar a meta" : "Escolher a meta"}</button></div>` : "";
  dtEl("dtView-plano").innerHTML = `
    ${weekHtml}
    <div class="section-title${slots.length ? "" : " is-first"}">${slots.length ? `📋 Plano de ${DIET_DAY_LONG[day].toLowerCase()}` : "📋 A minha regra"} <button type="button" class="btn btn-secondary btn-sm" data-click="dtNewSlot">＋ Refeição</button></div>
    <div class="toba-list">${(slots.length ? open.slots : []).map((s) => {
      const menus = dietMenusOf(dtSlot(s.id));
      const t = dietItemsTotals(dietDb, s.items, kitchenDb);
      const text = (items) => escapeHtml(items.map((i) => dtShortName(dietItemInfo(dietDb, i, kitchenDb).n)).join(", "));
      return `<div class="toba-list-item dt-plan-item" style="--meal:${dtMealLook(s.name, s.time).color}" role="button" tabindex="0" data-click="dtEditSlot" data-id="${escapeHtml(s.id)}">
        <span class="dt-slot-icon" aria-hidden="true">${dtMealLook(s.name, s.time).icon}</span>
        <span class="dt-plan-text"><b>${escapeHtml(s.name)} <i class="dt-time">${escapeHtml(s.time)}</i></b>${menus.length > 1 ? menus.map((m, i) => `<small><b>${i + 1}.</b> ${text(m)}</small>`).join("") : `<small>${text(s.items)}</small>`}<small>${DIET_PLACES[s.place].icon} ${s.days.length > 1 ? dietDaysText(s.days) : DIET_PLACES[s.place].name}${menus.length > 1 ? ` · 🔄 ${menus.length} pratos` : ""}</small></span>
        <span class="dt-slot-kcal">${dietFormatNumber(t.kcal)} kcal${t.p ? `<small>${dietFormatNumber(t.p)} g prot.</small>` : ""}</span></div>`;
    }).join("") || (slots.length ? tobaEmpty("🏖️", "Nada nesse dia", "Toca em ＋ Refeição pra pôr.", { compact: true }) : tobaEmpty("📋", "Sem regra ainda", "Põe a primeira refeição com hora e comida."))}</div>
    ${dtTurnHtml(ahead.days, kitchenDb)}
    ${slots.length ? `<a class="btn btn-secondary dt-wide dt-gap" href="../TobaKitchen/TobaKitchen-Compras.html?dieta=1">🛒 Pôr a semana na lista de compras</a>` : ""}
    <div class="section-title">🤖 Com o Cloba</div>
    <div class="btn-row"><button type="button" class="btn btn-secondary" data-click="dtOpenPaste">📥 Colar plano</button>${slots.length ? `<button type="button" class="btn btn-secondary" data-click="dtCopyPlan">📋 Copiar o meu</button>` : ""}</div>
    ${hasPrev ? `<button type="button" class="btn btn-secondary dt-wide dt-gap" data-click="dtPlanBack">↩ Voltar pro plano anterior</button>` : ""}`;
}

/* ---------------------------------------------------------------------
 * 🥚 Comidas
 * ------------------------------------------------------------------- */
// ✏️ Segurar o dedo edita. Receita e sorvete moram no Kitchen: ali só o toque
const dtHoldAttr = (food) => (food && food.unit !== "por" ? ` data-hold="${escapeHtml(food.ref)}"` : "");

function dtFoodRow(food, action) {
  const unit = food.unit === "un" ? "1 unidade" : food.unit === "por" ? `1 ${food.portion}` : `100 ${food.unit}`;
  const tag = { rotulo: " · média de rótulo", est: " · estimativa", meu: " · do teu jeito", kitchen: " · Toba Kitchen" }[food.src] || "";
  return `<button type="button" class="dt-food" data-click="${action}"${dtHoldAttr(food)} data-ref="${escapeHtml(food.ref)}">
    <span class="dt-food-emoji">${escapeHtml(dietEmoji(food.emoji, food.name))}</span>
    <span class="dt-food-text"><b>${escapeHtml(food.name)}</b><small>${unit}${tag}</small></span>
    <span class="dt-slot-kcal">${dtKcal(food.kcal)} kcal${food.p !== null ? `<small>${dietFormatNumber(food.p, 1)} g prot.</small>` : ""}</span></button>`;
}

// 👨‍🍳 No filtro Kitchen, os sorvetes e as receitas vêm separados
function dtFoodRows(foods, action, cat) {
  const rows = (list) => list.map((f) => dtFoodRow(f, action)).join("");
  if (cat !== "kitchen") return rows(foods);
  const ices = dtIceFoods();
  return `<div class="dt-label">🍦 Sorvetes da Ninja</div>${rows(ices)}<div class="dt-label">🍳 Receitas</div>${rows(foods.filter((f) => f.ref.startsWith("k:")))}`;
}

function dtFoodsOf(cat) {
  const kitchenDb = dtKitchen();
  const foods = dietAllRefs(dietDb, kitchenDb).map((ref) => dietFood(dietDb, ref, kitchenDb)).filter(Boolean);
  const byName = (a, b) => a.name.localeCompare(b.name, "pt-BR");
  if (cat === "meu") return foods.filter((f) => f.own).sort(byName);
  return foods.filter((f) => f.cat === cat && !f.own).sort(byName);
}

// ⭐ O que a pessoa mais põe no prato
function dtFrequent() {
  const count = {};
  const { to } = dietOwnFoods(dietDb); // a mesma comida colada várias vezes conta junto
  const add = (i, w) => { if (i && i.ref) { const ref = to[i.ref] || i.ref; count[ref] = (count[ref] || 0) + w; } };
  dietDb.log.slice(-200).forEach((l) => (l.items || []).forEach((i) => add(i, 1)));
  dietDb.plan.slots.forEach((s) => dietMenusOf(s).forEach((menu) => menu.forEach((i) => add(i, 2))));
  const kitchenDb = dtKitchen();
  return Object.keys(count).sort((a, b) => count[b] - count[a]).map((ref) => dietFood(dietDb, ref, kitchenDb)).filter((f) => f && (!f.gone || to[f.ref])).slice(0, 20);
}

function dtCatChips(active, action, extra) {
  const chips = [...extra, { key: "kitchen", icon: "👨‍🍳", name: "Kitchen" }, ...DIET_CATS];
  return chips.map((c) => `<button type="button" class="dt-chip${c.key === active ? " is-on" : ""}" data-click="${action}" data-cat="${c.key}">${c.icon} ${c.name}</button>`).join("");
}

function dtRenderFoodList() {
  const q = dtEl("dtFoodQuery").value;
  const list = q.trim() ? dietSearch(dietDb, q, dtKitchen()).slice(0, 40) : dtFoodsOf(dtFoodCat || "prot");
  dtEl("dtFoodCats").innerHTML = dtCatChips(q.trim() ? "" : dtFoodCat || "prot", "dtFoodCat", [{ key: "meu", icon: "✍️", name: "Minhas" }]);
  dtEl("dtFoodList").innerHTML = dtFoodRows(list, "dtEditFood", q.trim() ? "" : dtFoodCat) || tobaEmpty("🔎", "Não achei", "Toca em ＋ Comida e cria com os números do rótulo.", { compact: true });
}

/* 🥗 Salada: toca no que tem hoje. Não tocou, vale a padrão. */
function dtRenderSalad() {
  const { ids, slotId, index } = dtSalad;
  const std = dietSaladStd(dietDb);
  const same = ids.length === std.length && ids.every((id) => std.includes(id));
  dtEl("dtSaladTitle").textContent = slotId || index !== undefined ? "🥗 O que tem na salada?" : "🥗 A minha salada";
  dtEl("dtSaladChips").innerHTML = DIET_SALAD.map((x) => `<button type="button" class="dt-tile${ids.includes(x.id) ? " is-on" : ""}" data-click="dtSaladPick" data-id="${x.id}" aria-pressed="${ids.includes(x.id)}"><span>${DIET_FOODS[x.id].emoji}</span>${x.name}</button>`).join("");
  dtEl("dtSaladSum").textContent = ids.length ? `Um prato dá umas ${dietFormatNumber(dietSaladSum(ids).kcal)} kcal. Come à vontade: o que pesa é azeite e molho, e eles contam à parte.` : "Toca no que vai nela.";
  dtEl("dtSaladStd").hidden = same || !ids.length || !(slotId || index !== undefined);
  dtEl("dtSaladRemove").hidden = index === undefined;
}

function dtOpenSaladSheet(target, sal) {
  const ids = dietSaladIds(sal);
  dtSalad = { ...target, ids: ids.length ? ids : [...dietSaladStd(dietDb)] };
  dtRenderSalad();
  openTobaModal("dtSaladSheet");
}

function dtSaladSave() {
  const { ids, slotId, index } = dtSalad;
  if (!ids.length) return showPageMessage("Põe pelo menos uma coisa na salada.", { title: "Salada de vento", icon: "🥗" });
  if (index !== undefined) {
    const item = dtMeal.items[index];
    if (item) item.sal = [...ids];
    closeTobaModal("dtSaladSheet");
    return dtRenderMeal();
  }
  if (!slotId) dietDb.salad.std = [...ids];
  else {
    dietDb.salad.days[dtDate] = { ...(dietDb.salad.days[dtDate] || {}), [slotId]: [...ids] };
    // já marcou comi: troca só a salada na anotação, o resto da foto fica igual
    const entry = dietMatchLog(dietDay(dietDb, dtDate, { today: dtToday }).slots.map((s) => s.slot), dietLogOn(dietDb, dtDate))[slotId];
    if (entry && (entry.items || []).some((i) => i.ref === DIET_SALAD_REF)) {
      const items = entry.items.map((i) => (i.ref === DIET_SALAD_REF ? dtSnapshot([{ ref: i.ref, qty: i.qty, m: i.m, sal: ids }]).items[0] : i));
      const sum = dietSum(items);
      Object.assign(entry, { items, kcal: Math.round(sum.kcal), p: Math.round(sum.p * 10) / 10, c: Math.round(sum.c * 10) / 10, f: Math.round(sum.f * 10) / 10 });
    }
  }
  if (saveDietDb({ date: slotId ? dtDate : undefined, silent: true })) {
    closeTobaModal("dtSaladSheet");
    tobaToast("🥗 Salada montada");
  }
  dtRender();
}

// 💪 Minha proteína: o pó da vez, num lugar só
function dtProteinHtml() {
  const x = dietProtein(dietDb);
  return `<div class="card dt-protein" role="button" tabindex="0" data-click="dtOpenProtein"><span class="dt-food-emoji">💪</span><span class="dt-food-text"><b>${escapeHtml(x ? x.name : "Minha proteína")}</b><small>${x ? `${dietFormatNumber(x.kcal)} kcal${x.p === null ? "" : ` e ${dietFormatNumber(x.p, 1)} g de proteína`} por dose de ${dietFormatNumber(x.g, 1)} g` : "Tá na média de rótulo. Põe a tua aqui."}</small></span><span class="dt-link">${x ? "Trocar" : "Pôr"}</span></div>`;
}

function dtOpenProtein() {
  const x = dietProtein(dietDb) || {};
  dtEl("dtProtName").value = x.name || "";
  [["G", "g"], ["Kcal", "kcal"], ["P", "p"], ["C", "c"], ["F", "f"]].forEach(([id, k]) => { dtEl(`dtProt${id}`).value = dtShow(x[k]); });
  dtEl("dtProtReset").hidden = !x.name;
  openTobaModal("dtProteinSheet");
}

function dtProteinSave() {
  const x = { name: dtEl("dtProtName").value.trim(), g: dtField("dtProtG"), kcal: dtField("dtProtKcal"), p: dtField("dtProtP"), c: dtField("dtProtC"), f: dtField("dtProtF") };
  if (!x.name) return showPageMessage("Qual é a proteína?", { title: "Faltou o nome", icon: "✍️" });
  if (!(x.g > 0) || !(x.kcal > 0) || [x.p, x.c, x.f].some((v) => Number.isNaN(v))) return showPageMessage("Preciso do peso da dose e das calorias dela. Só número.", { title: "Confere os números", icon: "🔢" });
  if (x.kcal / x.g > 9) return showPageMessage("Muita caloria pra pouca dose. Confere o rótulo.", { title: "Não bateu", icon: "🤨" });
  dietSetProtein(dietDb, x);
  if (saveDietDb()) closeTobaModal("dtProteinSheet");
  dtRender();
}

function dtRenderComidas() {
  const kitchenDb = dtKitchen();
  dtEl("dtProtein").innerHTML = `${dtProteinHtml()}<div class="card dt-protein" role="button" tabindex="0" data-click="dtOpenSalad"><span class="dt-food-emoji">🥗</span><span class="dt-food-text"><b>A minha salada</b><small>${escapeHtml(dietSaladText(dietSaladStd(dietDb)))}</small></span><span class="dt-link">Mudar</span></div>`;
  dtEl("dtDishList").innerHTML = [...dietDb.dishes].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).map((d) => {
    const t = dietItemsTotals(dietDb, d.items, kitchenDb);
    return `<div class="toba-list-item dt-plan-item" role="button" tabindex="0" data-click="dtEditDish" data-id="${escapeHtml(d.id)}">
      <span class="dt-plan-text"><b>🍱 ${escapeHtml(d.name)}</b><small>${escapeHtml(d.items.map((i) => dietItemInfo(dietDb, i, kitchenDb).n).join(", "))}</small></span>
      <span class="dt-slot-kcal">${dietFormatNumber(t.kcal)} kcal</span></div>`;
  }).join("") || tobaEmpty("🍱", "Nenhum prato salvo", "Monta uma vez e depois é um toque.", { compact: true });
  dtRenderFoodList();
}

/* ---------------------------------------------------------------------
 * 📊 Análise (balança + relógio + o que comeu)
 * ------------------------------------------------------------------- */
function dtKgText(v) {
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${dietFormatNumber(Math.abs(v), 2)} kg`;
}

function dtSpark(points, unit, color) {
  if (points.length < 2) return "";
  const W = 300;
  const H = 70;
  const xs = points.map((p) => dietDayNumber(p[0]));
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const px = (x) => 6 + ((x - x0) / (x1 - x0 || 1)) * (W - 12);
  const py = (y) => 8 + (1 - (y - y0) / (y1 - y0 || 1)) * (H - 16);
  const pts = points.map((p, i) => `${px(xs[i]).toFixed(1)},${py(ys[i]).toFixed(1)}`);
  const last = pts[pts.length - 1].split(",");
  const f = (v) => `${dietFormatNumber(v, 1)}${unit === "%" ? "" : " "}${unit}`;
  return `<svg class="dt-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="De ${f(ys[0])} para ${f(ys[ys.length - 1])}"><polyline points="${pts.join(" ")}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${last[0]}" cy="${last[1]}" r="4" fill="${color}"/></svg>
    <div class="dt-spark-ends"><span>${isoToBrDate(points[0][0]).slice(0, 5)}: ${f(ys[0])}</span><span>${isoToBrDate(points[points.length - 1][0]).slice(0, 5)}: ${f(ys[ys.length - 1])}</span></div>`;
}

// O recado: a coisa mais útil que os números dizem agora
function dtVerdict(a, goal, x) {
  const { body, spend } = a;
  if (!body) return "⚖️ Sem pesagem ainda. A comida eu já conto. O gasto e o ritmo do peso entram quando tu anotar a primeira no Toba Health.";
  if (body.daysAgo >= 10) return `⚖️ A última pesagem tem ${body.daysAgo} dias. Pesa de novo, de manhã e em jejum, que a conta fica esperta.`;
  const peak = x.peaks[x.peaks.length - 1];
  if (peak && peak.iso >= tobaAddDays(dtToday, -3) && !(goal.kcal && x.calmAvg < goal.kcal * 0.75)) return `🎆 O dia ${dtDayMonth(peak.iso)} foi fora da curva: ${dietFormatNumber(peak.eaten.kcal)} kcal. Nos outros dias tu fez ${dietFormatNumber(x.calmAvg)} em média${!goal.kcal || x.calmAvg > goal.kcal * DIET_OK_OVER ? "" : x.calmAvg <= goal.kcal ? ", dentro da meta" : ", pertinho da meta"}. É só voltar pro plano, sem passar fome pra compensar.`;
  if (a.closed < 5) return `📝 Tenho ${a.closed} ${a.closed === 1 ? "dia fechado" : "dias fechados"}. Com 5 eu já digo pra onde o peso vai.`;
  if (a.gap !== null && a.gap < -250) return `🕵 Pela balança, teu gasto real tá em ${dietFormatNumber(a.real)} kcal, uns ${dietFormatNumber(-a.gap)} abaixo do estimado. Ou o corpo gasta menos, ou teve coxinha clandestina fora do app.`;
  if (goal.kcal && a.kcalAvg < goal.kcal * 0.75) return "🍽️ Tu tá comendo bem menos que a meta. Comer pouco demais leva músculo junto: segue o plano inteiro.";
  if (goal.p && a.pAvg !== null && a.pAvg < goal.p * 0.8) return `🥩 A proteína tá em ${dietFormatNumber(a.pAvg)} g por dia e a meta é ${dietFormatNumber(goal.p)}. Ela segura o músculo enquanto a gordura vai.`;
  if (body.pace !== null && body.pace <= -0.1 && body.pace >= -body.weight * 0.01) return `🔥 Tá descendo ${dietFormatNumber(-body.pace, 2)} kg por semana. Ritmo bom e que dura. Nunca foi sorte!`;
  if (body.pace !== null && body.pace < -body.weight * 0.01) return "🐢 Tá descendo rápido demais, mais de 1% do peso por semana. Sobe um pouco a meta pra não perder músculo.";
  if (spend && a.expected !== null && a.expected > -0.1) return "⚖️ Do jeito que tá, o peso fica parado. Pra descer, dá uma olhada na 🎯 Meta.";
  return "👊 Segue o plano. O corpo muda de semana em semana, não de um dia pro outro.";
}

const dtDayMonth = (iso) => isoToBrDate(iso).slice(0, 5);
const dtTimes = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const dtSigned = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${dietFormatNumber(Math.abs(v))}`;

// A linha embaixo do gráfico: o dia tocado, com o caminho pra abrir ele
function dtBarLineHtml(iso) {
  const d = dietDay(dietDb, iso, { today: dtToday, kitchenDb: dtKitchen() });
  const diff = d.goal.kcal ? Math.round(d.eaten.kcal) - d.goal.kcal : null;
  const note = !d.log.length ? "Nada anotado. Dá pra preencher depois."
    : diff === null ? "" : Math.abs(diff) < 1 ? "Na meta, na risca" : `${dietFormatNumber(Math.abs(diff))} ${diff > 0 ? "acima" : "abaixo"} da meta`;
  return `<div class="dt-day-line"><span><b>${DIET_DAY_LONG[dietWeekday(iso)]}, ${dtDayMonth(iso)}</b>${d.log.length ? `<span>Comi <b>${dietFormatNumber(d.eaten.kcal)} kcal</b></span>` : ""}${note ? `<span>${note}</span>` : ""}</span><button type="button" class="chip-btn" data-click="dtGoDay" data-date="${iso}">${d.log.length ? "Ver o dia" : "Preencher"} ›</button></div>`;
}

// Troca só o dia aceso e a linha: a tela não pula e o dedo pode continuar deslizando
function dtBarPick(iso) {
  if (!iso || iso === dtBarDay) return;
  dtBarDay = iso;
  document.querySelectorAll("#dtBars [data-date]").forEach((b) => {
    b.classList.toggle("is-on", b.dataset.date === iso);
    b.setAttribute("aria-pressed", b.dataset.date === iso);
  });
  dtEl("dtBarLine").innerHTML = dtBarLineHtml(iso);
}

/* 📊 Um dia por coluna. Meta e gasto cruzam o gráfico inteiro; dia que não fechou fica apagado */
function dtDaysChart(a, goal, x, month) {
  const bars = month ? a.days : a.days.slice(-14);
  if (!bars.some((d) => d.log.length)) return "";
  const tdee = a.spend ? a.spend.tdee : 0;
  const max = Math.max(goal.kcal || 0, tdee, ...bars.map((d) => d.eaten.kcal), 1);
  const short = bars.length > 7; // não cabe número em cima: ele aparece na linha do dia tocado
  const thin = bars.length > 14; // mês cheio: data de 5 em 5
  const isOpen = (d) => d.log.length && !a.closedDays.includes(d);
  if (!bars.some((d) => d.iso === dtBarDay)) dtBarDay = [...bars].reverse().find((d) => d.log.length).iso;
  const column = (d) => `<button type="button" class="dt-week-day${d.iso === dtBarDay ? " is-on" : ""}" data-click="dtBarDay" data-date="${d.iso}" aria-pressed="${d.iso === dtBarDay}" aria-label="${dtDayMonth(d.iso)}: ${d.log.length ? `${dietFormatNumber(d.eaten.kcal)} calorias${isOpen(d) ? ", dia sem fechar" : ""}` : "nada anotado"}">${short ? "" : `<b>${d.log.length ? dietFormatNumber(d.eaten.kcal) : "--"}</b>`}<span class="dt-duo is-tall">${d.log.length ? dtEatenBar(d.eaten.kcal, d.goal.kcal, max, isOpen(d) ? " is-open" : "") : ""}${goal.kcal ? `<em style="bottom:${dtPct(goal.kcal, max)}"></em>` : ""}${tdee ? `<em class="is-spend" style="bottom:${dtPct(tdee, max)}"></em>` : ""}</span><small>${thin && Number(d.iso.slice(8)) % 5 && d.iso.slice(8) !== "01" ? "&nbsp;" : d.iso.slice(8)}</small></button>`;
  const week = x.weekend ? `<div class="kv-list dt-gap"><div class="kv-row"><span>Segunda a sexta</span><span>${dietFormatNumber(x.weekend.work)} kcal por dia</span></div><div class="kv-row"><span>Sábado e domingo</span><span>${dietFormatNumber(x.weekend.off)} kcal por dia</span></div></div>` : "";
  return `<div class="card dt-gap"><div class="card-title">${month ? `Calorias, ${dtMonthName(month)}` : bars.length === 1 ? "Calorias de ontem" : `Calorias, últimos ${bars.length} dias`}</div>
    <div class="dt-week is-days${thin ? " is-thin" : ""}" id="dtBars">${bars.map(column).join("")}</div>
    <div class="dt-legend">${goal.kcal ? `<span><i class="is-line"></i>Meta ${dietFormatNumber(goal.kcal)}</span>` : ""}${tdee ? `<span><i class="is-line is-spend"></i>Gasto ${dietFormatNumber(tdee)}</span>` : ""}${bars.some((d) => dtIsOver(d.eaten.kcal, d.goal.kcal)) ? `<span><i class="is-over"></i>Passou da meta</span>` : ""}${bars.some(isOpen) ? `<span><i class="is-open"></i>Dia sem fechar, fora da média</span>` : ""}</div>
    <div id="dtBarLine" class="dt-bar-line" aria-live="polite">${dtBarLineHtml(dtBarDay)}</div>${week}</div>`;
}

/* 🗓️ Mês a mês: a média de cada mês e um contra o outro. Sem verde e vermelho nas
 * calorias de propósito: comer menos não é nota boa, e mês novo tem poucos dias */
const dtMonthName = (key) => DIET_MONTHS[Number(key.slice(5)) - 1].toLowerCase();

function dtMonthVerdict(now, old) {
  const [a, b] = [dtMonthName(now.key), dtMonthName(old.key)];
  const A = a[0].toUpperCase() + a.slice(1);
  if (!now.closed) return `🌱 ${A} ainda não tem dia fechado. Assim que fechar o primeiro, a comparação começa.`;
  const few = [now, old].filter((x) => x.closed < DIET_MONTH_MIN);
  if (few.length) return `🌱 Ainda é cedo pra cravar: ${few.map((x) => `${dtMonthName(x.key)} tem ${dtTimes(x.closed, "dia fechado", "dias fechados")}`).join(" e ")}. Com ${DIET_MONTH_MIN} em cada mês eu dou o veredito.`;
  // festa não decide o mês: compara os dias normais quando algum dos dois teve pico
  const calm = now.x.peaks.length || old.x.peaks.length;
  const of = (x) => (x.x.calmAvg === null ? x.a.kcalAvg : x.x.calmAvg);
  const diff = of(now) - of(old);
  const tail = calm ? ", sem contar os dias fora da curva" : "";
  if (Math.abs(diff) < 75) return `🎯 ${A} e ${b} tão iguais: ${dietFormatNumber(of(now))} kcal por dia contra ${dietFormatNumber(of(old))}${tail}. Constância de monge.`;
  return `${diff < 0 ? "📉" : "📈"} Em ${a}, ${dietFormatNumber(Math.abs(diff))} kcal por dia ${diff < 0 ? "a menos" : "a mais"} que em ${b}${tail}.`;
}

function dtMonthsHtml(months, goal) {
  if (!months.some((m) => m.closed)) return ""; // nenhum dia fechado ainda: gráfico vazio não diz nada
  const list = months;
  const wide = list.length > 6; // não cabe: a fila rola de lado, com o número inteiro
  const at = Math.max(0, dtMonth ? months.findIndex((m) => m.key === dtMonth) : months.length - 1);
  const now = months[at];
  const old = months[at - 1];
  const max = Math.max(goal.kcal || 0, ...list.map((m) => m.a.kcalAvg || 0), 1);
  const column = (m) => `<button type="button" class="dt-week-day${m.key === dtMonth ? " is-on" : ""}" data-click="dtMonthPick" data-month="${m.key}" aria-pressed="${m.key === dtMonth}" aria-label="${dtMonthName(m.key)} de ${m.key.slice(0, 4)}: ${m.closed ? `média de ${dietFormatNumber(m.a.kcalAvg)} calorias em ${dtTimes(m.closed, "dia fechado", "dias fechados")}` : "nenhum dia fechado"}"><b>${m.closed ? dietFormatNumber(m.a.kcalAvg) : "--"}</b><span class="dt-duo">${m.closed ? dtEatenBar(m.a.kcalAvg, goal.kcal, max, m.closed < DIET_MONTH_MIN ? " is-open" : "") : ""}${goal.kcal ? `<em style="bottom:${dtPct(goal.kcal, max)}"></em>` : ""}</span><small>${dtMonthName(m.key).slice(0, 3)}${list.length > 12 ? ` ${m.key.slice(2, 4)}` : ""}</small><small>${dtTimes(m.closed, "dia", "dias")}</small></button>`;
  const cols = [old, now].filter(Boolean);
  const row = (label, get, digits = 0, unit = "", show = (n) => dietFormatNumber(n, digits)) => {
    // arredonda antes de comparar: a diferença tem que bater com o que tá na tela
    const v = cols.map(get).map((n) => (n === null ? null : Number(n.toFixed(digits))));
    if (v.every((n) => n === null)) return "";
    const d = v.length === 2 && v[0] !== null && v[1] !== null ? Number((v[1] - v[0]).toFixed(digits)) : null;
    const diff = d === null ? "" : d ? `${d > 0 ? "▲" : "▼"} ${dietFormatNumber(Math.abs(d), digits)}` : "igual";
    return `<tr><th scope="row">${label}${unit ? `<small>${unit}</small>` : ""}</th>${v.map((n) => `<td>${n === null ? "--" : show(n)}</td>`).join("")}${old ? `<td class="dt-vs-diff">${diff}</td>` : ""}</tr>`;
  };
  const rows = [
    row("🔥 Média", (m) => m.a.kcalAvg, 0, "kcal por dia"),
    cols.some((m) => m.x.peaks.length) ? row("😌 Dias normais", (m) => (m.x.calmAvg === null ? m.a.kcalAvg : m.x.calmAvg), 0, "sem os fora da curva") + row("🎆 Fora da curva", (m) => (m.closed ? m.x.peaks.length : null), 0, "dias") : "",
    row("🥩 Proteína", (m) => m.a.pAvg, 0, "g por dia"),
    row("💰 Saldo", (m) => (m.closed && m.a.spend ? m.a.kcalAvg - m.a.spend.tdee : null), 0, "contra o gasto", dtSigned),
    row("🍰 Por fora", (m) => m.off, 0, "kcal por dia"),
    row("📋 Certinhas", (m) => (m.a.dueTotal ? (m.a.okTotal / m.a.dueTotal) * 100 : null), 0, "% das refeições"),
    row("⚖️ Peso médio", (m) => m.weight, 1, "kg"),
    row("🧈 Gordura", (m) => m.fat, 1, "% em média"),
  ].join("");
  const head = (m) => `<th scope="col">${dtMonthName(m.key).slice(0, 3)}<small>${dtTimes(m.closed, "dia", "dias")}</small></th>`;
  return `<div class="section-title">🗓️ Mês a mês</div>
    <div class="card"><div class="card-title">Média de calorias por dia</div>
      <div class="dt-week is-days is-months${wide ? " is-wide" : ""}" id="dtMonths">${list.map(column).join("")}</div>
      <div class="dt-legend">${goal.kcal ? `<span><i class="is-line"></i>Meta ${dietFormatNumber(goal.kcal)}</span>` : ""}${list.some((m) => m.closed && dtIsOver(m.a.kcalAvg, goal.kcal)) ? `<span><i class="is-over"></i>Passou da meta</span>` : ""}${list.some((m) => m.closed && m.closed < DIET_MONTH_MIN) ? `<span><i class="is-open"></i>Menos de ${DIET_MONTH_MIN} dias fechados</span>` : ""}</div>
      <p class="dt-hint">${dtMonth ? "Toca de novo pra fechar o mês." : "Toca num mês pra abrir ele aqui embaixo."}</p></div>
    <div class="card dt-gap"><div class="card-title">${old ? `${dtMonthName(old.key)} x ${dtMonthName(now.key)}` : dtMonthName(now.key)}</div>
      ${old ? `<p class="dt-hero-line">${dtMonthVerdict(now, old)}</p>` : ""}
      <table class="dt-vs${old ? "" : " is-one"}"><thead><tr><td></td>${cols.map(head).join("")}${old ? "<td></td>" : ""}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

/* 📈 Semana a semana, no período aberto */
function dtTrendHtml(a, goal, x, scope) {
  const t = dietTrend(a, x);
  if (!a.closed) return "";
  const title = `<div class="section-title">📈 Semana a semana${scope}</div>`;
  if (t.weeks.length < 2) return `${title}<div class="card"><p class="dt-hero-line is-first">Com dias fechados em 2 semanas, a tendência aparece aqui.</p></div>`;
  const max = Math.max(goal.kcal || 0, ...t.weeks.map((w) => w.kcal), 1);
  const v = t.perWeek;
  const text = v === null ? `🌱 Juntando história. Com ${DIET_MONTH_MIN} dias normais em mais de uma semana, eu digo pra onde vai.`
    : Math.abs(v) < 50 ? "🎯 Tá reto: a média quase não muda de uma semana pra outra."
      : `${v < 0 ? "📉 Descendo" : "📈 Subindo"} uns <b>${dietFormatNumber(Math.abs(v))} kcal por dia</b> a cada semana${x.peaks.length ? ", sem contar os dias fora da curva" : ""}.`;
  return `${title}<div class="card"><p class="dt-hero-line is-first">${text}</p>
    <div class="dt-week is-days">${t.weeks.map((w) => `<div class="dt-week-day"><b>${dietFormatNumber(w.kcal)}</b><span class="dt-duo">${dtEatenBar(w.kcal, goal.kcal, max)}${goal.kcal ? `<em style="bottom:${dtPct(goal.kcal, max)}"></em>` : ""}</span><small>${dtDayMonth(w.iso)}</small><small>${dtTimes(w.n, "dia", "dias")}</small></div>`).join("")}</div>
    <div class="dt-legend">${goal.kcal ? `<span><i class="is-line"></i>Meta ${dietFormatNumber(goal.kcal)}</span>` : ""}${t.weeks.some((w) => dtIsOver(w.kcal, goal.kcal)) ? `<span><i class="is-over"></i>Passou da meta</span>` : ""}</div>
    <p class="dt-hint">Média por dia. A data é a segunda-feira da semana.</p></div>`;
}

/* 💰 Comeu menos que gastou, ou mais? Dias abaixo e acima do gasto, e o que sobra no fim */
function dtBalanceHtml(b, scope) {
  if (!b) return "";
  const grams = Math.abs(b.kg) * 1000;
  const fat = grams >= 1000 ? `${dietFormatNumber(grams / 1000, 1)} kg` : `${Math.round(grams / 10) * 10} g`;
  const text = grams < 30 ? "Empatou: praticamente nada de gordura a mais ou a menos."
    : b.total > 0 ? `Em gordura, essa sobra dá uns <b>${fat}</b>. Se a balança subir bem mais que isso, o resto costuma ser água e sal.`
      : `Essa diferença vale uns <b>${fat}</b> de gordura a menos.`;
  const row = (label, n, v) => (n ? `<div class="kv-row"><span>${label} (${dtTimes(n, "dia", "dias")})</span><span>${dtSigned(v)}</span></div>` : "");
  return `<div class="section-title">💰 Saldo de calorias${scope}</div><div class="card"><div class="dt-big">${dtSigned(b.total)}<small> kcal em ${b.days} dias</small></div>
    <div class="kv-list dt-gap">${row("Comi menos que gastei", b.belowDays, b.below)}${row("Comi mais que gastei", b.aboveDays, b.above)}</div>
    <p class="dt-hint">${text} Só entra dia fechado, e o gasto é estimado.</p></div>`;
}

// Linha com barrinha: a maior enche a barra, as outras se comparam com ela
function dtRankRow({ icon, name, sub, num, unit, part, color }) {
  return `<div class="dt-rank" style="--meal:${color}"><span class="dt-slot-icon" aria-hidden="true">${escapeHtml(icon)}</span><span class="dt-rank-text"><span><b>${escapeHtml(name)}</b><small>${sub}</small></span><u><i style="width:${(part * 100).toFixed(1)}%"></i></u></span><span class="dt-slot-num"><b>${num}</b><small>${unit}</small></span></div>`;
}

function dtWhereHtml(a, x, scope) {
  if (!x.meals.length) return "";
  const pct = (v) => (v > 0 && v < 0.01 ? "menos de 1%" : `${Math.round(v * 100)}%`);
  const meals = x.meals.map((m) => {
    const look = m.extra ? { icon: "🍰", color: DT_EXTRA_COLOR } : dtMealLook(m.name, m.time);
    return dtRankRow({ icon: look.icon, color: look.color, name: m.name, sub: `${pct(m.share)} do total`, num: dietFormatNumber(m.kcal / a.closed), unit: "kcal por dia", part: m.kcal / x.meals[0].kcal });
  }).join("");
  const foods = x.foods.slice(0, 6).map((f) => dtRankRow({ icon: dietEmoji(f.e, f.name) || "🍽️", color: "var(--accent)", name: f.name, sub: dtTimes(f.times, "vez", "vezes"), num: dietFormatNumber(f.kcal), unit: "kcal no total", part: f.kcal / x.foods[0].kcal })).join("");
  return `<div class="section-title">🕰️ Em que refeição${scope}</div><div class="card">${meals}</div>
    ${foods ? `<div class="section-title">🏋️ O que mais pesou${scope}</div><div class="card">${foods}</div>` : ""}`;
}

function dtRenderAnalise() {
  const a = dietAnalysis(dietDb, dtHealth(), { today: dtToday, kitchenDb: dtKitchen() });
  const goal = dietGoal(dietDb);
  const x = dietInsights(a, goal);
  const { body, spend } = a;
  const months = dietMonths(dietDb, dtHealth(), { today: dtToday, kitchenDb: dtKitchen() });
  const month = months.find((m) => m.key === dtMonth);
  if (!month) dtMonth = "";
  // o período aberto: o mês tocado, ou as últimas 4 semanas
  const sa = month ? month.a : a;
  const sx = month ? month.x : x;
  const chip = (key, name) => `<button type="button" class="dt-chip${key === dtMonth ? " is-on" : ""}" data-click="dtMonthPick" data-month="${key}" aria-pressed="${key === dtMonth}">${name}</button>`;
  const year = dtToday.slice(0, 4);
  const scope = months.length ? `<div class="dt-chips">${chip("", "Últimas 4 semanas")}${[...months].reverse().map((m) => chip(m.key, `${DIET_MONTHS[Number(m.key.slice(5)) - 1]}${months.length > 12 && m.key.slice(0, 4) !== year ? ` ${m.key.slice(2, 4)}` : ""}`)).join("")}</div>` : "";
  const tile = (label, value, sub = "") => `<div class="toba-stat"><span class="toba-stat-label">${label}</span><span class="toba-stat-value">${value}</span>${sub ? `<span class="toba-stat-sub">${sub}</span>` : ""}</div>`;
  // de que período cada bloco fala. Mês aberto: a balança e o gasto avisam que são de agora
  const tag = (text) => `<span class="dt-scope">${text}</span>`;
  const period = tag(month ? DIET_MONTHS[Number(month.key.slice(5)) - 1] : "4 semanas");
  const nowTag = month ? tag("Agora") : "";
  const since = tobaAddDays(dtToday, -120);
  const series = (key) => (body ? body.list.filter((w) => w.iso >= since && w[key] > 0).map((w) => [w.iso, w[key]]) : []);

  const bodyHtml = !body
    ? `${tobaEmpty("⚖️", "Sem pesagem", "O peso e a gordura vêm da Pesagem do Toba Health.")}<a class="btn btn-secondary dt-wide" href="../TobaHealth/TobaHealth-Pesagem.html">⚖️ Abrir a Pesagem</a>`
    : `<div class="toba-stats">
        ${tile("⚖️ Peso", `${dietFormatNumber(body.weight, 1)} kg`, body.daysAgo ? `há ${body.daysAgo} ${body.daysAgo === 1 ? "dia" : "dias"}` : "hoje")}
        ${tile("📉 Ritmo", body.pace === null ? "--" : dtKgText(body.pace), body.pace === null ? "3 pesagens em 4 semanas" : "por semana")}
        ${body.fat ? tile("🧈 Gordura", `${dietFormatNumber(body.fat, 1)}%`, `${dietFormatNumber(body.fatKg, 1)} kg`) + tile("💪 Massa magra", `${dietFormatNumber(body.lean, 1)} kg`, "a que tem que ficar") : ""}
      </div>
      <div class="card dt-gap">${series("weight").length > 1 ? `<div class="card-title">Peso</div>${dtSpark(series("weight"), "kg", "var(--accent)")}` : `<p class="dt-hint">Com 2 pesagens o gráfico aparece.</p>`}
      ${series("fat").length > 1 ? `<div class="card-title dt-gap">Gordura</div>${dtSpark(series("fat"), "%", "var(--gold-2)")}` : ""}</div>`;

  // 🏁 Onde quer chegar: segura a massa magra e só tira gordura
  let targetHtml = "";
  const target = dietTargetWeight(body, goal.fat);
  if (target) {
    const kg = body.weight - target;
    const pace = body.pace !== null && body.pace < -0.05 ? body.pace : a.expected !== null && a.expected < -0.05 ? a.expected : null;
    const weeks = pace ? Math.ceil(kg / -pace) : null;
    targetHtml = `<div class="section-title">🏁 Até ${dietFormatNumber(goal.fat)}% de gordura</div><div class="card"><div class="dt-big">${dietFormatNumber(kg, 1)}<small> kg de gordura pra tirar</small></div>
      <p class="dt-hero-line">Mantendo a massa magra, isso dá <b>${dietFormatNumber(target, 1)} kg</b> na balança. ${weeks ? `No ritmo de agora, ${weeks === 1 ? "mais <b>1 semana</b>" : `umas <b>${weeks} semanas</b>`}.` : "Quando tiver ritmo, eu digo quantas semanas."}</p></div>`;
  } else if (body && body.fat) {
    targetHtml = `<button type="button" class="btn btn-secondary dt-wide dt-gap" data-click="dtOpenGoal">🏁 Escolher a gordura que quero chegar</button>`;
  }

  const spendHtml = spend ? `<div class="section-title">🔥 Gasto por dia${nowTag}</div><div class="card"><div class="kv-list">
      <div class="kv-row"><span>Basal (${spend.src})</span><span>${dietFormatNumber(spend.bmr)} kcal</span></div>
      <div class="kv-row"><span>${spend.watch ? `Ativas no relógio (média de ${spend.watchDays} dias)` : "Sem relógio: conta de dia leve"}</span><span>${spend.watch ? `${dietFormatNumber(spend.active)} kcal` : "× 1,4"}</span></div>
      <div class="kv-row is-total"><span>Gasto estimado</span><span>${dietFormatNumber(spend.tdee)} kcal</span></div>
      ${a.real !== null ? `<div class="kv-row"><span>🕵 Gasto real, pela balança</span><span>${dietFormatNumber(a.real)} kcal</span></div>` : ""}</div>
      ${a.real === null ? `<p class="dt-hint">🕵 O gasto real aparece com 14 dias fechados e 3 pesagens em 4 semanas. Tu tem ${a.closed} ${a.closed === 1 ? "dia" : "dias"}.</p>` : `<p class="dt-hint">Água e sal mexem na balança: olha a tendência, não um dia só.</p>`}</div>` : "";

  const calm = sx.peaks.length ? `sem ${sx.peaks.length === 1 ? dtDayMonth(sx.peaks[0].iso) : `${sx.peaks.length} picos`}: ${dietFormatNumber(sx.calmAvg)}` : dtTimes(sa.closed, "dia fechado", "dias fechados");
  const protein = !goal.p ? "por dia" : sx.proteinDays.of ? `no alvo em ${sx.proteinDays.ok} de ${sx.proteinDays.of}` : `meta ${dietFormatNumber(goal.p)} g`;

  const foodHtml = !months.length
    ? `${tobaEmpty("🍽️", "Nada anotado ainda", "Anota as refeições no Hoje. No dia seguinte a média, os gráficos e o saldo começam aqui.")}<button type="button" class="btn btn-primary dt-wide" data-click="dtTab" data-tab="hoje">🍽️ Anotar no Hoje</button>`
    : `<div class="hint-box dt-verdict">${dtVerdict(a, goal, x)}</div>${dtMonthsHtml(months, goal)}
    <div class="section-title">🍽️ O que eu como</div>${scope}
    <div class="toba-stats">
      ${tile("🔥 Média", sa.kcalAvg === null ? "--" : `${dietFormatNumber(sa.kcalAvg)} kcal`, calm)}
      ${tile("🥩 Proteína", sa.pAvg === null ? "--" : `${dietFormatNumber(sa.pAvg)} g`, protein)}
      ${tile("📋 Na regra", `${sa.ruleDays} ${sa.ruleDays === 1 ? "dia" : "dias"}`, sa.dueTotal ? `${Math.round((sa.okTotal / sa.dueTotal) * 100)}% das refeições` : "sem plano")}
      ${tile("🎯 Tendência", sa.expected === null ? "--" : dtKgText(sa.expected), sa.expected === null ? (spend ? "com 5 dias fechados" : "falta a pesagem") : "por semana, na conta")}
    </div>${dtDaysChart(sa, goal, sx, dtMonth)}${dtTrendHtml(sa, goal, sx, period)}${dtBalanceHtml(sx.balance, period)}${dtWhereHtml(sa, sx, period)}`;

  dtEl("dtView-analise").innerHTML = `${foodHtml}
    <div class="section-title">⚖️ Balança${nowTag}</div>${bodyHtml}${targetHtml}${spendHtml}`;
  const row = dtEl("dtMonths");
  const open = row && (row.querySelector(".is-on") || row.lastElementChild);
  if (open) row.scrollLeft = open.offsetLeft - (row.clientWidth - open.offsetWidth) / 2;
}

function dtRender() {
  Object.keys(DT_TABS).forEach((t) => dtEl(`dtView-${t}`).classList.toggle("active", t === dtTab));
  document.querySelectorAll("#dtTabs .tab-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === dtTab);
    b.setAttribute("aria-current", b.dataset.tab === dtTab ? "page" : "false");
  });
  tobaSetHeader({ page: DT_TABS[dtTab] });
  ({ hoje: dtRenderHoje, plano: dtRenderPlano, comidas: dtRenderComidas, analise: dtRenderAnalise })[dtTab]();
  dtBossCheer();
}

function onDietDataReplaced() {
  dtRender();
}

/* ---------------------------------------------------------------------
 * Folha da refeição (plano, prato, o que comi)
 * ------------------------------------------------------------------- */
function dtOpenMeal(config) {
  dtMeal = { items: [], days: [0, 1, 2, 3, 4, 5, 6], place: "casa", id: "", ...config };
  const { mode, id } = dtMeal;
  dtMeal.menus = [dtMeal.items, ...(mode === "slot" ? (config.alts || []).map((a) => dtClone(a.items)) : [])];
  const titles = { slot: id ? "✏️ Refeição do plano" : "＋ Refeição no plano", dish: id ? "✏️ Prato" : "＋ Prato novo", log: "✏️ O que eu comi" };
  dtEl("dtMealTitle").textContent = titles[mode];
  dtEl("dtMealName").value = config.name || "";
  dtEl("dtMealName").placeholder = mode === "dish" ? "Ex: Marmita do Cloba" : "Ex: Almoço";
  dtEl("dtMealTime").value = config.time || "";
  dtEl("dtMealTimeBox").hidden = mode === "dish";
  dtEl("dtMealTop").classList.toggle("is-one", mode === "dish");
  dtEl("dtMealSlotBox").hidden = mode !== "slot";
  dtEl("dtMealNames").hidden = mode !== "slot" || Boolean(id);
  dtEl("dtMealNames").innerHTML = DT_MEAL_NAMES.map((n) => `<button type="button" class="dt-chip" data-click="dtMealNamePick" data-name="${n}">${n}</button>`).join("");
  dtEl("dtMealDelete").hidden = !id || mode === "log";
  dtEl("dtMealReminder").hidden = mode !== "slot" || !id;
  dtRenderMeal();
  openTobaModal("dtMealSheet");
}

function dtRenderMeal() {
  const { days, place, items, mode, menus } = dtMeal;
  // 🔄 pratos da mesma refeição: só no plano
  dtEl("dtMealMenus").hidden = mode !== "slot";
  dtEl("dtMealMenus").innerHTML = mode !== "slot" ? "" : `<div class="dt-chips">${menus.length > 1 ? menus.map((m, i) => `<button type="button" class="dt-chip${m === items ? " is-on" : ""}" data-click="dtMealMenu" data-index="${i}" aria-pressed="${m === items}">Prato ${i + 1}</button>`).join("") : ""}${menus.length < DIET_MENUS_MAX ? `<button type="button" class="dt-chip" data-click="dtMealMenuAdd">${menus.length > 1 ? "＋ Prato" : "🔄 ＋ Outro prato pra variar"}</button>` : ""}</div>
    ${menus.length > 1 ? `<p class="dt-hint dt-menu-hint">Gira a cada ${DIET_TURN_DAYS} dias. <button type="button" class="dt-link" data-click="dtMealMenuDel">Tirar o Prato ${menus.indexOf(items) + 1}</button></p>` : ""}`;
  dtEl("dtMealDays").innerHTML = [1, 2, 3, 4, 5, 6, 0].map((d) => `<button type="button" class="dt-chip${days.includes(d) ? " is-on" : ""}" data-click="dtMealDay" data-day="${d}" aria-pressed="${days.includes(d)}">${DIET_DAY_NAMES[d]}</button>`).join("");
  dtEl("dtMealPlace").innerHTML = Object.entries(DIET_PLACES).map(([k, p]) => `<button type="button" class="dt-chip${k === place ? " is-on" : ""}" data-click="dtMealPlacePick" data-place="${k}" aria-pressed="${k === place}">${p.icon} ${p.name}<small>${p.hint}</small></button>`).join("");
  const kitchenDb = dtKitchen();
  dtEl("dtMealItems").innerHTML = items.map((item, i) => {
    const info = dietItemInfo(dietDb, item, kitchenDb);
    const t = dietItemTexts(info, mode === "dish" ? "" : place);
    // no "comi", o ✕ tira o que ficou no prato num toque só
    const drop = mode === "log" && items.length > 1 ? `<button type="button" class="dt-drop" data-click="dtItemDrop" data-index="${i}" aria-label="Não comi: ${escapeHtml(info.n)}">✕</button>` : "";
    return `<div class="dt-item"><button type="button" class="dt-food" data-click="dtItemEdit"${dtHoldAttr(info.food)} data-index="${i}"><span class="dt-food-emoji">${escapeHtml(dietEmoji(info.e, info.n))}</span><span class="dt-food-text"><b>${escapeHtml(info.n)}</b><small>${escapeHtml(t.main)}${t.sub ? ` · ${escapeHtml(t.sub)}` : ""}</small></span><span class="dt-slot-kcal">${dtKcal(info.kcal === null ? null : Math.round(info.kcal))} kcal</span></button>${drop}</div>`;
  }).join("") || `<p class="dt-hint">Nada ainda. Toca em ＋ Comida.</p>`;
  dtEl("dtMealLabel").textContent = mode === "log" ? "Tira no ✕ o que tu não comeu" : "O que vai no prato";
  const total = dietItemsTotals(dietDb, items, kitchenDb);
  dtEl("dtMealTotal").innerHTML = items.length ? `<b>${dietFormatNumber(total.kcal)}${total.partial.kcal ? "+" : ""} kcal</b>${dtMacroText(total, total.partial)}` : "";
}

function dtMealSave() {
  const { mode, id } = dtMeal;
  const [items = [], ...others] = dtMeal.menus.filter((m) => m.length);
  const name = dtEl("dtMealName").value.trim();
  const time = dtEl("dtMealTime").value;
  if (!name) return showPageMessage("Dá um nome pra ela, chefia.", { title: "Faltou o nome", icon: "✍️" });
  if (mode !== "dish" && !time) return showPageMessage("Que horas é essa refeição?", { title: "Faltou o horário", icon: "⏰" });
  if (mode === "slot" && !dtMeal.days.length) return showPageMessage("Escolhe pelo menos um dia.", { title: "Faltou o dia", icon: "🗓️" });
  if (!items.length) return showPageMessage("Põe pelo menos uma comida no prato.", { title: "Prato vazio", icon: "🍽️" });
  let date;
  let before = null;
  if (mode === "slot") {
    const data = { time, name, days: [...dtMeal.days].sort(), place: dtMeal.place, items: dtClone(items), alts: others.map((m) => ({ items: dtClone(m) })) };
    if (others.length && !dietDb.plan.start) dietDb.plan.start = dtToday; // o Prato 1 começa hoje
    const old = dietDb.plan.slots.find((s) => s.id === id);
    before = old ? [{ ...old }] : [];
    if (old) Object.assign(old, data);
    else dietDb.plan.slots.push({ id: dtNewId("s"), ...data });
  } else if (mode === "dish") {
    const old = dietDb.dishes.find((d) => d.id === id);
    if (old) Object.assign(old, { name, items: dtClone(items) });
    else dietDb.dishes.push({ id: dtNewId("d"), name, items: dtClone(items) });
  } else {
    date = dtMeal.date;
    const old = id ? dtFindLog(id) : null;
    const entry = old || { id: dtNewId("l"), date, at: Date.now(), slotId: dtMeal.slotId || "", ...(dtMeal.off ? { off: true } : {}) };
    // "Bolo, 1 fatia" virou 2 fatias: o nome que o app deu acompanha; nome escrito pela pessoa fica
    const auto = old && old.off && dtHasItems(old) && old.name === name && name === dtAutoName(old.items);
    // refeição de antes de trocar o plano: agora fica presa na de hoje, senão mudar o nome soltava ela
    const row = old && old.slotId ? dtRowOf(old) : null;
    if (row) entry.slotId = row.slot.id;
    dtLogTotalsKeys.forEach((k) => delete entry[k]);
    delete entry.pending;
    Object.assign(entry, { name, time, date }, dtSnapshot(items));
    if (auto) entry.name = dtAutoName(entry.items);
    dtMarkSwap(entry);
    if (!old) dietDb.log.push(entry);
  }
  if (!saveDietDb({ date })) return dtRender();
  if (before) dtMoveReminders(before, dietDb.plan.slots);
  closeTobaModal("dtMealSheet");
  if (mode === "log") dtOpenSlot = "";
  dtRender();
}

async function dtMealDelete() {
  const { mode, id } = dtMeal;
  const what = mode === "slot" ? "Tirar essa refeição do plano? O que tu já anotou continua." : "Apagar esse prato? O que tu já anotou continua.";
  if (!(await showPageMessage(what, { confirm: true, confirmLabel: "Apagar" }))) return;
  if (mode === "slot") {
    dietDb.plan.slots = dietDb.plan.slots.filter((s) => s.id !== id);
  } else dietDb.dishes = dietDb.dishes.filter((d) => d.id !== id);
  if (saveDietDb()) {
    if (mode === "slot") dtClearReminder(id); // refeição que saiu não toca mais
    closeTobaModal("dtMealSheet");
  }
  dtRender();
}

const dtClearReminder = (id) => { if (TOBA_NATIVE && typeof TOBA_NATIVE.clearReminder === "function") TOBA_NATIVE.clearReminder(`diet-${id}`); };
// 🔔 O plano mudou: o lembrete segue a refeição, e o das que saíram para de tocar
function dtMoveReminders(before, after) {
  if (!TOBA_NATIVE || typeof TOBA_NATIVE.getReminder !== "function") return;
  const read = (id) => { try { return JSON.parse(TOBA_NATIVE.getReminder(`diet-${id}`) || "null"); } catch (err) { return null; } };
  const moves = dietReminderMoves(before, after, read);
  Object.entries(moves.set).forEach(([id, r]) => TOBA_NATIVE.setReminder(`diet-${id}`, JSON.stringify(r)));
  moves.clear.forEach(dtClearReminder);
}

/* ---------------------------------------------------------------------
 * Escolher comida + quanto
 * ------------------------------------------------------------------- */
function dtRenderPick() {
  const q = dtEl("dtPickQuery").value;
  const kitchenDb = dtKitchen();
  const words = dietNormalizeText(q);
  const freq = dtFrequent();
  if (dtPickCat === "freq" && !freq.length) dtPickCat = "prot";
  const extra = [...(freq.length ? [{ key: "freq", icon: "⭐", name: "Mais usadas" }] : []), ...(dietDb.dishes.length ? [{ key: "dish", icon: "🍱", name: "Pratos" }] : []), { key: "meu", icon: "✍️", name: "Minhas" }];
  dtEl("dtPickCats").innerHTML = dtCatChips(words ? "" : dtPickCat, "dtPickCat", extra);
  const dishes = dietDb.dishes.filter((d) => (words ? dietNormalizeText(d.name).includes(words) : dtPickCat === "dish"));
  const foods = words ? dietSearch(dietDb, q, kitchenDb).slice(0, 40) : dtPickCat === "freq" ? freq : dtPickCat === "dish" ? [] : dtFoodsOf(dtPickCat);
  dtEl("dtPickList").innerHTML = dishes.map((d) => `<button type="button" class="dt-food" data-click="dtPickDish" data-id="${escapeHtml(d.id)}"><span class="dt-food-emoji">🍱</span><span class="dt-food-text"><b>${escapeHtml(d.name)}</b><small>Prato inteiro</small></span><span class="dt-slot-kcal">${dietFormatNumber(dietItemsTotals(dietDb, d.items, kitchenDb).kcal)} kcal</span></button>`).join("")
    + dtFoodRows(foods, "dtPick", words ? "" : dtPickCat)
    + (words && !foods.length && !dishes.length ? `<p class="dt-hint">Não achei "${escapeHtml(q.trim())}".</p>` : "")
    + `<button type="button" class="btn btn-secondary dt-wide" data-click="dtPickCreate">＋ Criar comida nova</button>`;
}

function dtOpenQty(ref, item = null, index = -1, quick = false) {
  const food = dietFood(dietDb, ref, dtKitchen());
  if (!food) return;
  let m = item ? item.m : "";
  let qty = item ? item.qty : 0;
  if (!item) {
    const fixed = food.unit === "por" ? "por" : food.unit === "un" ? "un" : "";
    const spoon = dietSpoonOf(food);
    // em casa começa no grama; no trampo, na colher. Pão, ovo e fruta: sempre unidade
    const countable = ["un", "fatia"].includes(spoon);
    m = fixed || (spoon && (countable || quick || (dtMeal && dtMeal.place === "trampo")) ? spoon : "g");
    qty = m === "g" ? 100 : ref.startsWith("i:") ? 0.5 : 1; // sorvete da Ninja: meio pote
  }
  dtQty = { ref, m, qty, index, quick };
  dtEl("dtQtySave").textContent = quick ? "✓ Comi isso" : "Pôr no prato";
  dtEl("dtQtyTitle").textContent = `${dietEmoji(food.emoji, food.name)} ${food.name}`;
  dtEl("dtQtyRemove").hidden = index < 0;
  dtRenderQty(true);
  openTobaModal("dtQtySheet");
}

function dtRenderQty(fillInput) {
  const food = dietFood(dietDb, dtQty.ref, dtKitchen());
  const perItem = food.unit === "por" || food.unit === "un";
  const keys = perItem ? [dtQty.m] : ["g", ...Object.keys(food.m)];
  dtEl("dtQtyMeasures").innerHTML = keys.map((k) => {
    const name = k === "g" ? (food.unit === "ml" ? "ml" : "gramas") : k === "por" ? food.portion : DIET_MEASURES[k].one;
    return `<button type="button" class="dt-chip${k === dtQty.m ? " is-on" : ""}" data-click="dtQtyMeasure" data-m="${k}">${name}</button>`;
  }).join("");
  if (fillInput) dtEl("dtQtyValue").value = dtShow(dtQty.qty);
  const quick = dtQty.m === "g" ? [30, 50, 80, 100, 120, 150, 200] : dtQty.ref.startsWith("i:") ? [0.25, 0.5, 0.75, 1, 1.5, 2] : [0.5, 1, 1.5, 2, 3, 4, 5];
  dtEl("dtQtyQuick").innerHTML = quick.map((q) => `<button type="button" class="dt-chip${q === dtQty.qty ? " is-on" : ""}" data-click="dtQtyQuick" data-q="${q}">${dietFormatQty(q)}</button>`).join("");
  const info = dietItemInfo(dietDb, dtQty, dtKitchen());
  dtEl("dtQtyMacros").innerHTML = `<b>${dtKcal(info.kcal === null ? null : Math.round(info.kcal))} kcal</b>${info.g !== null && dtQty.m !== "g" ? `<span>${dietMeasureText("g", info.g, food)}</span>` : ""}${dtMacroText(info)}`;
  dtEl("dtQtyCalib").innerHTML = !perItem && dtQty.m !== "g"
    ? `<label for="dtCalib">⚖️ 1 ${DIET_MEASURES[dtQty.m].one} pesa</label><input type="text" inputmode="decimal" id="dtCalib" class="form-control" value="${dtShow(food.m[dtQty.m])}" data-change="dtCalibrate" autocomplete="off" /><span>${food.unit}</span><small>${food.spoons[dtQty.m] ? "Calibrada por ti. Vale pro plano inteiro." : "Peso médio. Pesou a tua? Troca aqui."}</small>`
    : "";
}

function dtSaveSpoon(ref, m, grams) {
  const own = ref.startsWith("u:") ? dietDb.foods.find((f) => `u:${f.id}` === ref) : null;
  if (own) own.m = { ...(own.m || {}), [m]: grams };
  else dietDb.spoons[ref] = { ...(dietDb.spoons[ref] || {}), [m]: grams };
}

/* ---------------------------------------------------------------------
 * 🍰 Comi outra coisa: o bolo do nada no meio do dia. Acha a comida, diz
 * quanto e pronto; não sabe a conta, anota só o nome (⏳).
 * ------------------------------------------------------------------- */
const DT_QUICK_FOODS = ["bolo-simples", "bolo-chocolate", "coxinha", "pao-queijo", "pizza-calabresa", "bolacha-recheada", "chocolate", "brigadeiro", "refri", "cerveja", "pastel-carne", "xburguer", "batata-frita", "sorvete", "esfiha", "pao-frances"];

// O que mais aparece fora do plano vem primeiro; a lista de fábrica completa
function dtQuickFoods() {
  const kitchenDb = dtKitchen();
  const count = {};
  const { to } = dietOwnFoods(dietDb);
  dietDb.log.filter((l) => l.off).slice(-100).forEach((l) => (l.items || []).forEach((i) => { const ref = to[i.ref] || i.ref; count[ref] = (count[ref] || 0) + 1; }));
  const mine = Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 8);
  return [...new Set([...mine, ...DT_QUICK_FOODS.map((id) => `f:${id}`)])].map((ref) => dietFood(dietDb, ref, kitchenDb)).filter((f) => f && (!f.gone || to[f.ref])).slice(0, 16);
}

// 🍦 Potes da Ninja: os que a pessoa montou ou já fez primeiro
function dtIceFoods() {
  const kitchenDb = dtKitchen();
  const last = {};
  const seen = (ref, at) => { last[ref] = Math.max(last[ref] || 0, Number(at) || 0); };
  kitchenIcePintsOf(kitchenDb).forEach((p) => seen(`i:${p.iceId}`, p.eatenAt || p.frozenAt));
  dietDb.log.forEach((l) => (l.items || []).forEach((i) => { if (String(i.ref).startsWith("i:")) seen(i.ref, l.at); }));
  return [...kitchenIcesOf(kitchenDb), ...KITCHEN_ICE_RECIPES].map((r) => dietFood(dietDb, `i:${r.id}`, kitchenDb)).filter(Boolean)
    .sort((a, b) => (last[b.ref] || 0) - (last[a.ref] || 0));
}

function dtRenderQuick() {
  const text = dtEl("dtQuickQuery").value.trim();
  const kitchenDb = dtKitchen();
  const words = dietNormalizeText(text);
  dtEl("dtQuickCats").innerHTML = dtCatChips(words ? "" : dtQuickCat, "dtQuickCat", [{ key: "freq", icon: "⭐", name: "Na mão" }, { key: "ninja", icon: "🍦", name: "Ninja" }, ...(dietDb.dishes.length ? [{ key: "dish", icon: "🍱", name: "Pratos" }] : []), { key: "meu", icon: "✍️", name: "Minhas" }]);
  const dishes = dietDb.dishes.filter((d) => (words ? dietNormalizeText(d.name).includes(words) : dtQuickCat === "dish"));
  const foods = words ? dietSearch(dietDb, text, kitchenDb).slice(0, 30) : dtQuickCat === "freq" ? dtQuickFoods() : dtQuickCat === "ninja" ? dtIceFoods() : dtQuickCat === "dish" ? [] : dtFoodsOf(dtQuickCat);
  const tiles = !words && dtQuickCat === "freq";
  dtEl("dtQuickNote").innerHTML = words ? `<button type="button" class="btn btn-secondary dt-wide" data-click="dtQuickNote">⏳ Não sei a conta: anota "${escapeHtml(text.slice(0, 40))}"</button>` : "";
  dtEl("dtQuickList").classList.toggle("is-tiles", tiles);
  dtEl("dtQuickList").innerHTML = dishes.map((d) => `<button type="button" class="dt-food" data-click="dtQuickDish" data-id="${escapeHtml(d.id)}"><span class="dt-food-emoji">🍱</span><span class="dt-food-text"><b>${escapeHtml(d.name)}</b><small>Prato inteiro</small></span><span class="dt-slot-kcal">${dietFormatNumber(dietItemsTotals(dietDb, d.items, kitchenDb).kcal)} kcal</span></button>`).join("")
    + (!words && dtQuickCat === "kitchen" ? dtFoodRows(foods, "dtQuickPick", "kitchen") : foods.map((f) => (tiles ? `<button type="button" class="dt-tile" data-click="dtQuickPick"${dtHoldAttr(f)} data-ref="${escapeHtml(f.ref)}"><span>${escapeHtml(dietEmoji(f.emoji, f.name))}</span>${escapeHtml(f.name)}</button>` : dtFoodRow(f, "dtQuickPick"))).join(""))
    + (!foods.length && !dishes.length ? `<p class="dt-hint">${words ? "Essa eu não tenho. Anota pelo nome aqui em cima que a conta entra depois." : "Nada aqui ainda."}</p>` : "");
}

function dtOpenQuick() {
  dtCheckMidnight(); // tela parada desde ontem: o de agora entra hoje
  dtEl("dtQuickQuery").value = "";
  dtQuickCat = "freq";
  dtEl("dtQuickWhen").textContent = dtDate === dtToday ? "" : `Vai entrar em ${dtDateLabel(dtDate)}.`;
  dtRenderQuick();
  openTobaModal("dtQuickSheet");
}

// Anota fora do plano, no dia que está na tela
function dtQuickLog(name, data) {
  dietDb.log.push({ id: dtNewId("l"), date: dtDate, at: Date.now(), time: dietTimeNow(), slotId: "", off: true, name: name.slice(0, 300), ...data });
  if (!saveDietDb({ date: dtDate, silent: true })) return dtRender(); // a folha fica aberta com o que foi escrito
  closeTobaModal("dtQtySheet");
  closeTobaModal("dtQuickSheet");
  dtRender();
  tobaToast(data.pending ? "⏳ Anotado, a conta vem depois" : `Anotado: +${dietFormatNumber(data.kcal)} kcal`);
}

/* ---------------------------------------------------------------------
 * 🍕 Comi fora (editar, ou digitar as calorias na mão)
 * ------------------------------------------------------------------- */
function dtOpenOffSheet(entry = null) {
  dtOffEdit = { id: entry ? entry.id : "" };
  dtEl("dtOffTitle").textContent = entry ? (entry.pending ? "⏳ Esperando a conta" : "✏️ Comi fora da dieta") : "🍕 Comi fora da dieta";
  dtEl("dtOffName").value = entry ? entry.name : dtEl("dtQuickQuery").value.trim();
  dtEl("dtOffDate").value = entry ? entry.date : dtDate;
  dtEl("dtOffDate").max = dtToday;
  dtEl("dtOffTime").value = entry ? entry.time || "" : dietTimeNow();
  const known = entry && !entry.pending ? entry : {};
  dtEl("dtOffKcal").value = dtShow(known.kcal);
  ["P", "C", "F"].forEach((k) => {
    const key = k.toLowerCase();
    dtEl(`dtOff${k}`).value = known.partial && known.partial[key] ? "" : dtShow(known[key]);
  });
  dtEl("dtOffDelete").hidden = !entry;
  openTobaModal("dtOffSheet");
}

function dtOffRead() {
  const name = dtEl("dtOffName").value.trim().replace(/\s+/g, " ");
  const date = dtEl("dtOffDate").value;
  if (!name) { showPageMessage("Escreve o que foi, nem que seja \"coxinha\".", { title: "Comeu o quê?", icon: "🍕" }); return null; }
  if (!dietIsIso(date) || date > dtToday) { showPageMessage("Escolhe o dia certinho, sem ser no futuro.", { title: "Que dia foi?", icon: "🗓️" }); return null; }
  return { name, date, time: dtEl("dtOffTime").value || dietTimeNow() };
}

function dtOffSave() {
  const base = dtOffRead();
  if (!base) return;
  const x = { kcal: dtField("dtOffKcal"), p: dtField("dtOffP"), c: dtField("dtOffC"), f: dtField("dtOffF") };
  if (Object.values(x).some((v) => Number.isNaN(v))) return showPageMessage("Tem número estranho ali. Só número, tipo 540.", { title: "Não entendi", icon: "🔢" });
  const old = dtOffEdit.id ? dtFindLog(dtOffEdit.id) : null;
  const entry = old || { id: dtNewId("l"), at: Date.now(), slotId: "", off: true };
  // mexeu nos números na mão: a lista de comidas não bate mais com eles
  const same = old && !old.pending && ["kcal", "p", "c", "f"].every((k) => (x[k] === null ? Boolean(old.partial && old.partial[k]) : Math.abs(x[k] - (old[k] || 0)) < 0.06));
  if (!same) {
    dtLogTotalsKeys.forEach((k) => delete entry[k]);
    dtApplyCount(entry, x);
  }
  Object.assign(entry, base);
  if (!old) dietDb.log.push(entry);
  if (!saveDietDb({ date: base.date })) return dtRender();
  closeTobaModal("dtOffSheet");
  closeTobaModal("dtQuickSheet");
  dtDate = base.date;
  dtRender();
}

// Põe a conta numa anotação; sem kcal = continua ⏳
// A refeição do dia onde a anotação aparece (pelo id, ou pelo nome se o plano trocou)
const dtRowOf = (entry) => dietDay(dietDb, entry.date, { today: dtToday, kitchenDb: dtKitchen() }).slots.find((s) => s.entry && s.entry.id === entry.id) || null;

// Comeu diferente do plano. Parecido (até 10% das calorias da refeição) continua valendo como na regra
function dtMarkSwap(entry) {
  delete entry.near;
  if (!entry.slotId) return;
  entry.status = "swap";
  const row = dietDay(dietDb, entry.date, { today: dtToday, kitchenDb: dtKitchen() }).slots.find((s) => s.entry === entry || s.slot.id === entry.slotId);
  if (row) entry.slotId = row.slot.id;
  const plan = row ? row.totals.kcal : 0;
  if (plan && !entry.partial && Math.abs(entry.kcal - plan) <= plan * DIET_NEAR_SHARE) entry.near = true;
}

/* 📸 "COMI | ...": o prato da foto. Mesmo nome de uma refeição do dia, entra nela. */
function dtEatenRows(meals) {
  const used = new Set();
  const days = {};
  const rows = meals.map((meal, i) => {
    const day = (days[meal.date] = days[meal.date] || dietDay(dietDb, meal.date, { today: dtToday, kitchenDb: dtKitchen() }));
    const same = day.slots.find((s) => dietNormalizeText(s.slot.name) === dietNormalizeText(meal.name) && !used.has(`${meal.date} ${s.slot.id}`));
    const slotId = i in dtPasteInto ? dtPasteInto[i] : same ? same.slot.id : "";
    if (slotId) used.add(`${meal.date} ${slotId}`);
    return { ...meal, day, slotId };
  });
  return rows.map((r) => {
    const row = r.day.slots.find((s) => s.slot.id === r.slotId) || null;
    const time = r.time || (row ? row.slot.time : dietTimeNow());
    const name = r.name || (row ? row.slot.name : "Comi fora do plano");
    // colou duas vezes: troca a anotação, não soma
    const old = row ? row.entry : r.time ? r.day.extras.find((l) => l.time === time && l.name === name) || null : null;
    return { ...r, row, time, name, old, free: r.day.slots.filter((s) => s.slot.id === r.slotId || !used.has(`${r.date} ${s.slot.id}`)) };
  });
}

function dtEatenPreview(text) {
  const eaten = dietParseEaten(dietDb, text, dtToday, dtKitchen());
  const rows = dtEatenRows(eaten.meals);
  const db = { ...dietDb, foods: [...dietDb.foods, ...eaten.foods] };
  const errors = eaten.errors.map((e) => `<p class="dt-error">⚠️ ${escapeHtml(e)}</p>`).join("");
  dtEl("dtPasteResult").innerHTML = (errors || (rows.length ? "" : `<p class="dt-hint">Faltou a comida embaixo do COMI.</p>`)) + rows.map((r, i) => {
    const t = dietItemsTotals(db, r.items, dtKitchen());
    const chip = (id, label) => `<button type="button" class="dt-chip${r.slotId === id ? " is-on" : ""}" data-click="dtPasteTo" data-i="${i}" data-id="${escapeHtml(id)}" aria-pressed="${r.slotId === id}">${escapeHtml(label)}</button>`;
    return `<div class="card dt-paste-card"><b class="dt-paste-day">${r.time} ${escapeHtml(r.name)}<i>${dietFormatNumber(t.kcal)} kcal</i></b><small>${dtDateLabel(r.date)} · ${dietFormatNumber(t.p)} g de proteína</small>
      <ul class="dt-plate">${r.items.map((item) => { const x = dietItemInfo(db, item, dtKitchen()); return `<li><span class="dt-plate-row"><span class="dt-plate-name">${dietEmoji(x.e, x.n)} ${escapeHtml(x.n)}${x.sal ? `<em>${escapeHtml(dietSaladText(x.sal))}</em>` : ""}</span><span class="dt-plate-qty"><b>${escapeHtml(dietMeasureText(x.m, x.qty, x.food))}</b><small>${dtKcal(x.kcal === null ? null : Math.round(x.kcal))} kcal</small></span></span></li>`; }).join("")}</ul>
      ${r.free.length ? `<div class="dt-label dt-paste-menu">Entra onde?</div><div class="dt-chips dt-paste-to">${r.free.map((s) => chip(s.slot.id, s.slot.name)).join("")}${chip("", "🍰 Fora do plano")}</div>` : ""}
      ${r.old ? `<p class="dt-hint">🔁 Troca o que tava anotado aí: ${r.old.status === "skip" ? "não comi" : r.old.pending ? "sem a conta" : `${dtKcal(r.old.kcal)} kcal`}.</p>` : ""}</div>`;
  }).join("");
  if (!rows.length) return;
  dtPaste = { eaten: rows, foods: eaten.foods };
  dtEl("dtPasteActions").innerHTML += `<button type="button" class="btn btn-primary" data-click="dtPasteEaten">✓ Anotar</button>`;
}

function dtPasteEaten() {
  if (!dtPaste || !dtPaste.eaten) return;
  const { eaten, foods } = dtPaste;
  dietDb.foods.push(...foods);
  const gone = new Set(eaten.map((r) => r.old).filter(Boolean));
  dietDb.log = dietDb.log.filter((l) => !gone.has(l));
  let kcal = 0;
  eaten.forEach((r) => {
    const entry = { id: dtNewId("l"), date: r.date, at: Date.now(), time: r.time, slotId: r.slotId, name: r.row ? r.row.slot.name : r.name, ...(r.slotId ? {} : { off: true }), ...dtSnapshot(r.items) };
    dtMarkSwap(entry);
    dietDb.log.push(entry);
    kcal += entry.kcal;
    if (r.date !== dtToday) dietFreezeDay(r.date);
  });
  dtDate = eaten[0].date;
  dtTab = "hoje";
  dtOpenSlot = "";
  if (saveDietDb({ date: dtDate, silent: true })) {
    closeTobaModal("dtPasteSheet");
    tobaToast(`Anotado: ${dietFormatNumber(kcal)} kcal`);
  }
  dtRender();
}

// Já copiou no chat? O texto entra sozinho. Só lê o que é do Ozemtoba; sem permissão, a pessoa cola
async function dtPasteFromClipboard() {
  try {
    const text = await navigator.clipboard.readText();
    const ours = text.split(/\r?\n/).some((l) => dietIsEatenHead(l.trim()) || /^\W*(toba plano|prote[ií]na\s*\||salada\s*\|)/i.test(l)) || dietParseCounts(text).length;
    const box = dtEl("dtPasteText");
    if (!ours || box.value.trim() || !dtEl("dtPasteSheet").classList.contains("active")) return;
    box.value = text;
    dtPastePreview();
  } catch (e) { /* sem clipboard: segue no colar normal */ }
}

function dtApplyCount(entry, x) {
  if (x.kcal === null) {
    entry.pending = true;
    entry.kcal = null;
    return;
  }
  delete entry.pending;
  delete entry.partial;
  const partial = {};
  ["kcal", "p", "c", "f"].forEach((k) => {
    entry[k] = x[k] === null ? 0 : x[k];
    if (x[k] === null) partial[k] = true;
  });
  if (Object.keys(partial).length) entry.partial = partial;
}

/* ---------------------------------------------------------------------
 * Comida nova / rótulo e medidas
 * ------------------------------------------------------------------- */
async function dtOpenFoodSheet(ref, fromPick = false) {
  if (ref === DIET_PROTEIN_REF) return dtOpenProtein();
  if (ref === DIET_SALAD_REF) return dtOpenSaladSheet({});
  const food = ref ? dietFood(dietDb, ref, dtKitchen()) : null;
  if (food && food.unit === "por") {
    const go = await showPageMessage(`${dtKcal(food.kcal === null ? null : Math.round(food.kcal))} kcal por ${food.portion}. A receita mora no Toba Kitchen.`, { title: food.name, icon: food.emoji, confirm: true, danger: false, confirmLabel: "👨‍🍳 Ver receita", cancelLabel: "Fechar" });
    if (!go) return;
    history.replaceState(null, "", "?tab=comidas"); // o "voltar" do celular cai aqui
    window.location.href = `../TobaKitchen/TobaKitchen-Receitas.html?${new URLSearchParams({ [ref.startsWith("i:") ? "sorvete" : "r"]: ref.slice(2) })}`;
    return;
  }
  const own = !food || food.own;
  dtFoodEdit = { ref: ref || "", u: food ? food.unit : "g", fromPick, m: food ? { ...food.m } : {} };
  dtEl("dtFoodTitle").textContent = food ? `${dietEmoji(food.emoji, food.name)} ${food.name}` : "＋ Comida nova";
  dtEl("dtFoodOwnBox").hidden = !own;
  dtEl("dtFoodName").value = food ? food.name : dtEl("dtPickQuery").value.trim() && fromPick ? dtEl("dtPickQuery").value.trim() : "";
  dtEl("dtFoodKcal").value = food ? dtShow(food.kcal) : "";
  dtEl("dtFoodP").value = food ? dtShow(food.p) : "";
  dtEl("dtFoodC").value = food ? dtShow(food.c) : "";
  dtEl("dtFoodF").value = food ? dtShow(food.f) : "";
  dtEl("dtFoodDelete").hidden = !food || !own;
  dtEl("dtFoodReset").hidden = own || !(dietDb.labels[ref] || dietDb.spoons[ref]);
  dtRenderFoodSheet();
  openTobaModal("dtFoodSheet");
}

function dtRenderFoodSheet() {
  const { ref, u, m } = dtFoodEdit;
  const food = ref ? dietFood(dietDb, ref) : null;
  const units = { g: "por 100 g", ml: "por 100 ml", un: "por unidade" };
  dtEl("dtFoodUnit").innerHTML = Object.entries(units).map(([k, t]) => `<button type="button" class="dt-chip${k === u ? " is-on" : ""}" data-click="dtFoodUnit" data-u="${k}" aria-pressed="${k === u}">${t}</button>`).join("");
  const src = { taco: "Fonte: tabela TACO, da Unicamp.", rotulo: "Média de rótulo. Tem a embalagem aí? Corrige pelos números dela.", est: "Estimativa do Cloba, muda muito de lugar pra lugar.", meu: "Do teu jeito." };
  dtEl("dtFoodSrc").textContent = food && !food.own ? `Números ${units[u]}. ${src[food.src] || ""}` : "";
  // comida da pessoa: colher, concha, unidade, fatia e scoop na mão; do catálogo: as dela
  const keys = food && !food.own ? Object.keys(m) : [...new Set(["cs", "concha", "un", "fatia", "scoop", ...Object.keys(m)])];
  dtEl("dtFoodMeasuresBox").hidden = u === "un" || !keys.length;
  dtEl("dtFoodMeasures").innerHTML = keys.map((k) => `<label><span>1 ${DIET_MEASURES[k].one}</span><input type="text" inputmode="decimal" class="form-control" data-measure="${k}" value="${dtShow(m[k])}" autocomplete="off" /></label>`).join("");
}

// Editou a comida por cima de outra folha: a de baixo mostra o número novo
function dtRefreshSheets() {
  const open = (id) => dtEl(id).classList.contains("active");
  if (open("dtMealSheet")) dtRenderMeal();
  if (open("dtPickSheet")) dtRenderPick();
  if (open("dtQuickSheet")) dtRenderQuick();
}

/* ✏️ Segurar o dedo na comida edita (v3.41), igual à Lista de compras do Kitchen
 * (compras-editar.js). No computador, botão direito. */
const DT_HOLD_MS = 450;
const DT_HOLD_SLIP = 10; // mexeu mais que isso (px): tá rolando a lista
let dtHold = null; // { el, x, y, timer } com o dedo em cima
let dtHeld = false; // já abriu: o toque que sobra quando solta não vale

function dtStopHold() {
  if (dtHold) {
    clearTimeout(dtHold.timer);
    dtHold.el.classList.remove("is-held");
  }
  dtHold = null;
}

function dtFireHold(el) {
  dtStopHold();
  if (dtHeld || dtEl("dtFoodSheet").classList.contains("active")) return;
  dtHeld = true;
  if (navigator.vibrate) navigator.vibrate(18);
  dtOpenFoodSheet(el.dataset.hold);
}

const dtHoldTarget = (event) => (event.target instanceof Element ? event.target.closest("[data-hold]") : null);
document.addEventListener("pointerdown", (event) => {
  dtStopHold();
  dtHeld = false;
  const el = dtHoldTarget(event);
  if (!el || !event.isPrimary || event.button) return;
  dtHold = { el, x: event.clientX, y: event.clientY, timer: setTimeout(() => dtFireHold(el), DT_HOLD_MS) };
  el.classList.add("is-held");
});
document.addEventListener("pointermove", (event) => {
  if (dtHold && Math.hypot(event.clientX - dtHold.x, event.clientY - dtHold.y) > DT_HOLD_SLIP) dtStopHold();
});
["pointerup", "pointercancel"].forEach((name) => document.addEventListener(name, dtStopHold));
window.addEventListener("scroll", dtStopHold, { passive: true, capture: true }); // capture: a lista rola dentro da folha
document.addEventListener("contextmenu", (event) => {
  const el = dtHoldTarget(event);
  if (!el) return;
  event.preventDefault();
  dtFireHold(el);
});
window.addEventListener("click", (event) => {
  if (!dtHeld || !event.detail) return; // detail 0 = teclado
  dtHeld = false;
  event.preventDefault();
  event.stopImmediatePropagation();
}, true);

// Lê os pesos digitados; null = tem número errado
function dtReadMeasures() {
  const out = {};
  let bad = false;
  document.querySelectorAll("#dtFoodMeasures [data-measure]").forEach((input) => {
    const text = input.value.trim();
    if (!text) return;
    const n = dietParseNumber(text);
    if (n > 0) out[input.dataset.measure] = n;
    else bad = true;
  });
  return bad ? null : out;
}

function dtFoodSave() {
  const x = { kcal: dtField("dtFoodKcal"), p: dtField("dtFoodP"), c: dtField("dtFoodC"), f: dtField("dtFoodF") };
  const m = dtReadMeasures();
  if (x.kcal === null) return showPageMessage("Põe pelo menos as calorias.", { title: "Faltou a conta", icon: "🔢" });
  if (!m || Object.values(x).some((v) => Number.isNaN(v))) return showPageMessage("Tem número estranho ali. Só número, tipo 12,5.", { title: "Não entendi", icon: "🔢" });
  const { ref, u, fromPick } = dtFoodEdit;
  if (u !== "un" && x.kcal > 900) return showPageMessage("Nada passa de 900 kcal em 100 g, nem óleo puro. Confere se o rótulo não é por porção.", { title: "Muita caloria", icon: "🤨" });
  let savedRef = ref;
  if (!ref || ref.startsWith("u:")) {
    const name = dtEl("dtFoodName").value.trim();
    if (!name) return showPageMessage("Como chama essa comida?", { title: "Faltou o nome", icon: "✍️" });
    const old = ref ? dietDb.foods.find((f) => `u:${f.id}` === ref) : null;
    const data = { name, u, ...x, m: u === "un" ? {} : m };
    // veio do 📥 Colar e foi editada: agora é dela, e as coladas de mesmo nome saem da lista.
    // Trocou grama por unidade? Vira outra comida, senão os 150 g da anotação virariam 150 unidades
    const swap = old && old.gone && (old.u === "un") !== (u === "un");
    if (old && old.gone) dietForgetFood(dietDb, old);
    if (old && !swap) {
      Object.assign(old, data);
      ["gone", "del", "paste"].forEach((k) => delete old[k]);
    } else {
      const food = { id: dietNewFoodId(), emoji: "🍽️", cat: "extra", ...data };
      dietDb.foods.push(food);
      savedRef = `u:${food.id}`;
    }
  } else {
    const base = DIET_FOODS[ref.slice(2)];
    const changed = ["kcal", "p", "c", "f"].some((k) => x[k] !== dietNum(base[k]));
    if (changed) dietDb.labels[ref] = x;
    else delete dietDb.labels[ref];
    const spoons = Object.fromEntries(Object.entries(m).filter(([k, g]) => g !== base.m[k]));
    if (Object.keys(spoons).length) dietDb.spoons[ref] = spoons;
    else delete dietDb.spoons[ref];
  }
  if (!saveDietDb()) return dtRender();
  closeTobaModal("dtFoodSheet");
  dtRender();
  dtRefreshSheets();
  if (fromPick) {
    closeTobaModal("dtPickSheet");
    dtOpenQty(savedRef);
  }
}

/* ---------------------------------------------------------------------
 * 🎯 Meta
 * ------------------------------------------------------------------- */
function dtOpenGoal() {
  const goal = dietGoal(dietDb);
  const health = dtHealth();
  const body = dietBody(health, dtToday);
  const spend = dietSpend(health, body, dtToday);
  const list = dietSuggest(body, spend);
  dtGoalFatPick = goal.fat;
  dtEl("dtGoalKcal").value = goal.kcal || "";
  dtEl("dtGoalP").value = goal.p || "";
  dtEl("dtGoalSuggest").innerHTML = list.length
    ? `<p class="toba-sheet-text">Pela balança${spend.watch ? " e pelo relógio" : ""}, tu gasta uns <b>${dietFormatNumber(spend.tdee)} kcal</b> por dia.</p>
      <div class="dt-suggest">${list.map((s) => `<button type="button" class="dt-chip" data-click="dtGoalPick" data-kcal="${s.kcal}" data-p="${s.p}">${s.icon} ${s.name}<b>${dietFormatNumber(s.kcal)} kcal</b><small>${s.week > 0.04 ? `−${dietFormatNumber(s.week, 1)} kg/sem` : "peso parado"}</small></button>`).join("")}</div>`
    : `<p class="toba-sheet-text">Com uma pesagem no Toba Health (e a gordura ou o basal), eu sugiro a meta aqui.</p>`;
  dtEl("dtGoalFatBox").hidden = !body || !body.fat;
  dtRenderGoalFat(body);
  openTobaModal("dtGoalSheet");
}

function dtRenderGoalFat(body = dietBody(dtHealth(), dtToday)) {
  if (!body || !body.fat) return;
  const min = body.gender === "Feminino" ? 22 : 15; // abaixo disso é papo de atleta com acompanhamento
  const chips = DT_FAT_CHIPS.filter((f) => f >= min && f < body.fat);
  if (!chips.length) dtEl("dtGoalFatBox").hidden = true;
  dtEl("dtGoalFat").innerHTML = chips.map((f) => `<button type="button" class="dt-chip${f === dtGoalFatPick ? " is-on" : ""}" data-click="dtGoalFat" data-fat="${f}" aria-pressed="${f === dtGoalFatPick}">${f}%<small>${dietFormatNumber(dietTargetWeight(body, f), 1)} kg</small></button>`).join("");
}

async function dtGoalSave() {
  const kcal = dtField("dtGoalKcal");
  const p = dtField("dtGoalP");
  if (Number.isNaN(kcal) || Number.isNaN(p) || (kcal !== null && (kcal < 500 || kcal > 8000))) return showPageMessage("Confere os números da meta.", { title: "Não entendi", icon: "🔢" });
  const health = dtHealth();
  const spend = dietSpend(health, dietBody(health, dtToday), dtToday);
  const floor = Math.max(DIET_MIN_KCAL, spend ? spend.bmr : 0);
  if (kcal !== null && kcal < floor) {
    const ok = await showPageMessage(`${dietFormatNumber(kcal)} kcal fica abaixo do que teu corpo gasta parado (${dietFormatNumber(floor)}). Isso leva músculo embora e costuma acabar em jaca. Só com médico ou nutri junto. Salva assim mesmo?`, { title: "Muito baixo", icon: "🛑", confirm: true, confirmLabel: "Salvar assim" });
    if (!ok) return;
  }
  dietDb.goal = { ...dietDb.goal, kcal, p, fat: dtGoalFatPick };
  if (saveDietDb()) closeTobaModal("dtGoalSheet");
  dtRender();
}

/* ---------------------------------------------------------------------
 * 🤖 Copiar e colar com o Cloba
 * ------------------------------------------------------------------- */
async function dtCopy(text, done) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch (err) {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(area);
    area.select();
    ok = document.execCommand("copy");
    area.remove();
  }
  if (ok) tobaToast(done);
  else showPageMessage("O celular não deixou copiar.", { title: "Não copiou", icon: "😵" });
}

function dtPastePreview() {
  const text = dtEl("dtPasteText").value;
  const result = dtEl("dtPasteResult");
  const actions = dtEl("dtPasteActions");
  dtPaste = null;
  actions.innerHTML = `<button type="button" class="btn btn-secondary" data-close>Fechar</button>`;
  if (!text.trim()) { result.innerHTML = ""; return; }
  if (text.split(/\r?\n/).some((l) => dietIsEatenHead(l.replace(/\*\*|`/g, "").trim()))) return dtEatenPreview(text);
  const counts = dietParseCounts(text).map((x) => {
    const same = dietDb.log.filter((l) => dietCode(l).toLowerCase() === x.code);
    return { x, entry: same.find((l) => l.pending) || null, done: same.some((l) => !l.pending) };
  });
  if (counts.length) {
    const good = counts.filter((c) => c.entry);
    result.innerHTML = `<div class="dt-food-list">${counts.map((c) => c.entry
      ? `<div class="dt-food"><span class="dt-food-text"><b>${escapeHtml(c.entry.name)}</b><small>${isoToBrDate(c.entry.date)}</small></span><span class="dt-slot-kcal">${dietFormatNumber(c.x.kcal)} kcal${c.x.p !== null ? `<small>${dietFormatNumber(c.x.p, 1)} g prot.</small>` : ""}</span></div>`
      : `<p class="dt-error">#${escapeHtml(c.x.code)}: ${c.done ? "esse já tem a conta" : "não achei esse item aqui"}</p>`).join("")}</div>`;
    if (good.length) {
      dtPaste = { counts: good.map((c) => ({ id: c.entry.id, x: c.x })) };
      actions.innerHTML += `<button type="button" class="btn btn-primary" data-click="dtPasteCounts">✓ Lançar ${good.length === 1 ? "a conta" : `as ${good.length} contas`}</button>`;
    }
    return;
  }
  // 🥗 linha "SALADA | ...": igual, vira a padrão
  const salad = dietParseSalad(text);
  // 💪 linha "PROTEINA | ...": sozinha ou junto do plano; a prévia já conta com ela
  const protein = dietParseProtein(text);
  const base = { ...dietDb, labels: { ...dietDb.labels }, spoons: { ...dietDb.spoons }, salad: salad && salad.ids.length ? { ...dietDb.salad, std: salad.ids } : dietDb.salad };
  if (protein) dietSetProtein(base, protein);
  const protHtml = (protein ? `<div class="hint-box dt-paste-sum">💪 <b>${escapeHtml(protein.name)}</b><br />${dietFormatNumber(protein.kcal)} kcal${protein.p === null ? "" : ` e ${dietFormatNumber(protein.p, 1)} g de proteína`} por dose de ${dietFormatNumber(protein.g, 1)} g</div>` : "")
    + (salad && salad.ids.length ? `<div class="hint-box dt-paste-sum">🥗 <b>Tua salada</b><br />${escapeHtml(dietSaladText(salad.ids))}</div>` : "")
    + (salad && salad.unknown.length ? `<p class="dt-error">⚠️ Não tenho pra salada: ${escapeHtml(salad.unknown.join(", "))}</p>` : "");
  const plan = dietParsePlan(base, text, dtKitchen());
  const errors = plan.errors.map((e) => `<p class="dt-error">⚠️ ${escapeHtml(e)}</p>`).join("");
  if ((protein || (salad && salad.ids.length)) && !plan.slots.length && !errors) {
    dtPaste = { protein, salad };
    result.innerHTML = protHtml;
    actions.innerHTML += `<button type="button" class="btn btn-primary" data-click="dtPasteProtein">✓ Usar</button>`;
    return;
  }
  if (!plan.slots.length) {
    result.innerHTML = errors || `<p class="dt-hint">Ainda não achei plano nem conta nesse texto.</p>`;
    return;
  }
  dtPaste = { plan, protein, salad };
  const db = { ...base, foods: [...dietDb.foods, ...plan.foods] };
  const kitchenDb = dtKitchen();
  // confere o total com a meta antes de gravar
  const ahead = dietPlanAhead({ ...db, picks: {}, plan: { slots: plan.slots.map((s, i) => ({ id: `p${i}`, ...s })), start: dtToday } }, dtToday, 14, kitchenDb);
  const goal = dietGoal(dietDb).kcal;
  const [lo, hi] = [dietFormatNumber(ahead.min), dietFormatNumber(ahead.max)];
  const sumHtml = `<div class="hint-box dt-paste-sum"><b>${lo === hi ? lo : `${lo} a ${hi}`} kcal por dia</b>${goal ? `<br />${ahead.max > goal * 1.03 ? `⚠️ Passa da tua meta de ${dietFormatNumber(goal)}.` : `Tua meta: ${dietFormatNumber(goal)}.`}` : ""}</div>`;
  const plate = (items) => `<ul class="dt-plate">${items.map((i) => { const x = dietItemInfo(db, i, kitchenDb); return `<li><span class="dt-plate-row"><span class="dt-plate-name">${x.e} ${escapeHtml(x.n)}</span><span class="dt-plate-qty"><b>${escapeHtml(dietMeasureText(x.m, x.qty, x.food))}</b><small>${dtKcal(x.kcal === null ? null : Math.round(x.kcal))} kcal</small></span></span></li>`; }).join("")}</ul>`;
  const kcalOf = (items) => `${dietFormatNumber(dietItemsTotals(db, items, kitchenDb).kcal)} kcal`;
  // 📅 plano por dia: a prévia vem dia por dia, curta, do jeito que se lê
  const byDay = dietIsByDay(plan.slots) && plan.slots.every((s) => !s.alts.length);
  const dayCard = (d) => {
    const list = plan.slots.filter((s) => s.days.includes(d)).sort((a, b) => a.time.localeCompare(b.time));
    const kcal = dietSum(list.map((s) => dietItemsTotals(db, s.items, kitchenDb))).kcal;
    return `<div class="card dt-paste-card"><b class="dt-paste-day">${DIET_DAY_LONG[d]}<i>${list.length ? `${dietFormatNumber(kcal)} kcal` : "nada no plano"}</i></b>${list.map((s) => `<p><b>${s.time} ${escapeHtml(s.name)}</b><br />${escapeHtml(s.items.map((i) => { const x = dietItemInfo(db, i, kitchenDb); return `${dtShortName(x.n)} (${dietMeasureText(x.m, x.qty, x.food)})`; }).join(", "))}</p>`).join("")}</div>`;
  };
  result.innerHTML = errors + protHtml + sumHtml + (byDay ? DIET_WEEK.map(dayCard).join("") : plan.slots.map((s) => {
    const menus = dietMenusOf(s);
    return `<div class="card dt-paste-card"><b>${s.time} ${escapeHtml(s.name)}</b><small>${DIET_PLACES[s.place].icon} ${dietDaysText(s.days)}${menus.length > 1 ? ` · 🔄 ${menus.length} pratos` : ` · ${kcalOf(s.items)}`}</small>
    ${menus.map((m, i) => `${menus.length > 1 ? `<div class="dt-label dt-paste-menu">Prato ${i + 1} · ${kcalOf(m)}</div>` : ""}${plate(m)}`).join("")}</div>`;
  }).join(""));
  actions.innerHTML += dietDb.plan.slots.length
    ? `<button type="button" class="btn btn-secondary" data-click="dtPasteAdd">＋ Somar</button><button type="button" class="btn btn-primary" data-click="dtPasteReplace">✓ Trocar plano</button>`
    : `<button type="button" class="btn btn-primary" data-click="dtPasteAdd">✓ Usar esse plano</button>`;
}

// 💪 e 🥗 que vieram no texto
function dtPasteExtras() {
  const { protein, salad } = dtPaste;
  if (protein) dietSetProtein(dietDb, protein);
  if (salad && salad.ids.length) dietDb.salad.std = [...salad.ids];
}

function dtPastePlan(replace) {
  if (!dtPaste || !dtPaste.plan) return;
  const { slots, foods } = dtPaste.plan;
  const fresh = slots.map((s) => ({ id: dtNewId("s"), ...s }));
  const before = dietDb.plan.slots;
  if (replace) {
    dietDb.plan.prev = { at: Date.now(), slots: dietDb.plan.slots, start: dietDb.plan.start };
    dietDb.plan.slots = fresh;
    dietDb.plan.start = dtToday; // o Prato 1 começa hoje
  } else {
    dietDb.plan.slots.push(...fresh);
    if (!dietDb.plan.start) dietDb.plan.start = dtToday;
  }
  dietDb.foods.push(...foods);
  dtPasteExtras();
  if (!saveDietDb()) return dtRender(); // não gravou: o texto colado continua na folha
  if (replace) dtMoveReminders(before, fresh);
  closeTobaModal("dtPasteSheet");
  dtTab = "plano";
  dtPlanDay = null;
  dtRender();
  window.scrollTo(0, 0);
}

/* ---------------------------------------------------------------------
 * Ações
 * ------------------------------------------------------------------- */
const dtSlot = (id) => dietDb.plan.slots.find((s) => s.id === id);

tobaActions({
  dtTab: (el) => { dtTab = el.dataset.tab; dtPlanDay = null; dtRender(); window.scrollTo(0, 0); },
  dtDay: (el) => {
    const next = tobaAddDays(dtDate, Number(el.dataset.dir));
    if (next > dtToday) return;
    dtDate = next;
    dtOpenSlot = "";
    dtPlaceSwap = {};
    dtRender();
  },
  dtMonthPick: (el) => {
    // o que foi tocado fica no mesmo lugar da tela, mesmo que o de cima mude de altura
    const same = `#dtView-analise .${el.classList.contains("dt-chip") ? "dt-chip" : "dt-week-day"}[data-month="${el.dataset.month}"]`;
    const top = el.getBoundingClientRect().top;
    dtMonth = el.classList.contains("dt-week-day") && el.dataset.month === dtMonth ? "" : el.dataset.month;
    dtRender();
    const again = document.querySelector(same);
    if (again) {
      again.focus({ preventScroll: true });
      window.scrollBy({ top: again.getBoundingClientRect().top - top, behavior: "instant" });
    }
    const chip = document.querySelector("#dtView-analise .dt-chip.is-on");
    if (chip) chip.parentElement.scrollLeft = chip.offsetLeft - chip.parentElement.offsetLeft - 40;
  },
  dtBarDay: (el) => dtBarPick(el.dataset.date),
  dtOpenCal: () => { dtCalMonth = dtDate.slice(0, 7); dtRenderCal(); openTobaModal("dtCalSheet"); },
  dtCalMove: (el) => {
    const back = Number(el.dataset.dir) < 0;
    dtCalMonth = tobaAddDays(`${dtCalMonth}-01`, back ? -1 : 31).slice(0, 7);
    dtRenderCal();
  },
  dtGoDay: (el) => { closeTobaModal("dtCalSheet"); dtDate = el.dataset.date; dtOpenSlot = ""; dtPlaceSwap = {}; dtTab = "hoje"; dtRender(); window.scrollTo(0, 0); },
  dtToggleSlot: (el) => { dtOpenSlot = el.getAttribute("aria-expanded") === "true" ? "-" : el.dataset.id; dtRenderHoje(); },
  // deixa a refeição aberta no endereço: o "voltar" do celular cai nela
  dtCook: (el) => {
    history.replaceState(null, "", `?${new URLSearchParams({ refeicao: el.dataset.id, dia: dtDate })}`);
    window.location.href = el.getAttribute("href");
  },
  dtSwapPlace: (el) => { dtPlaceSwap[el.dataset.id] = el.dataset.place === "casa" ? "trampo" : "casa"; dtOpenSlot = el.dataset.id; dtRenderHoje(); },
  dtBite: (el) => {
    const row = dietDay(dietDb, dtDate, { today: dtToday, kitchenDb: dtKitchen() }).slots.find((s) => s.slot.id === el.dataset.id);
    if (!row) return;
    const { slot, entry } = row;
    if (entry && entry.status === "swap") { dtOpenSlot = slot.id; return dtRenderHoje(); }
    if (entry) {
      dietDb.log = dietDb.log.filter((l) => l !== entry);
      saveDietDb({ date: dtDate, silent: true });
      dtRender();
      return tobaToast("↩ Desmarquei");
    }
    if (!slot.items.length) return showPageMessage("Essa refeição saiu do plano. Anota pelo 🍰 Comi outra coisa.", { title: "Não tá mais no plano", icon: "📋" });
    dtOpenSlot = "";
    const ok = dtLogSlot(slot, "ok", slot.items);
    dtPop = ok ? slot.id : "";
    dtRender();
    if (ok) tobaToast(`🍴 ${slot.name}: +${dietFormatNumber(row.totals.kcal)} kcal`);
  },
  // 🔄 troca o prato só naquele dia; o giro dos outros dias segue igual
  dtNextMenu: (el) => {
    const row = dietDay(dietDb, dtDate, { today: dtToday }).slots.find((s) => s.slot.id === el.dataset.id);
    if (!row || row.slot.menus < 2) return;
    dietDb.picks[dtDate] = { ...(dietDb.picks[dtDate] || {}), [row.slot.id]: (row.slot.menu + 1) % row.slot.menus };
    saveDietDb({ date: dtDate, silent: true });
    dtRenderHoje();
  },
  dtAteOther: (el) => {
    const row = dietDay(dietDb, dtDate, { today: dtToday }).slots.find((s) => s.slot.id === el.dataset.id);
    if (!row) return;
    dtOpenMeal({ mode: "log", slotId: row.slot.id, date: dtDate, name: row.slot.name, time: row.slot.time, place: dtPlaceSwap[row.slot.id] || row.slot.place, items: dtClone(row.slot.items) });
  },
  dtSkip: (el) => {
    const row = dietDay(dietDb, dtDate, { today: dtToday }).slots.find((s) => s.slot.id === el.dataset.id);
    if (!row) return;
    dtOpenSlot = "";
    dtLogSlot(row.slot, "skip", []);
    dtRender();
  },
  dtUndo: (el) => {
    dietDb.log = dietDb.log.filter((l) => String(l.id) !== el.dataset.id);
    saveDietDb({ date: dtDate });
    dtRender();
  },
  dtEditLog: (el) => {
    const entry = dtFindLog(el.dataset.id);
    if (!entry) return;
    if (entry.off && !dtHasItems(entry)) return dtOpenOffSheet(entry);
    const row = dtRowOf(entry);
    dtOpenMeal({ mode: "log", id: entry.id, slotId: entry.slotId, date: entry.date, name: entry.name, time: entry.time, place: row ? row.slot.place : "casa", items: dtClone(entry.items) });
  },
  dtEditOff: (el) => { const entry = dtFindLog(el.dataset.id); if (entry) dtOpenOffSheet(entry); },
  dtExtraDelete: async (el) => {
    if (!(await showPageMessage("Apagar essa anotação?", { confirm: true, confirmLabel: "Apagar" }))) return;
    dietDb.log = dietDb.log.filter((l) => String(l.id) !== el.dataset.id);
    saveDietDb({ date: dtDate });
    dtRender();
  },
  dtOpenQuick,
  dtQuickFilter: () => dtRenderQuick(),
  dtQuickCat: (el) => { dtQuickCat = el.dataset.cat; dtEl("dtQuickQuery").value = ""; dtRenderQuick(); },
  dtQuickPick: (el) => dtOpenQty(el.dataset.ref, null, -1, true),
  dtQuickDish: (el) => { const d = dietDb.dishes.find((x) => x.id === el.dataset.id); if (d) dtQuickLog(d.name, dtSnapshot(d.items)); },
  dtQuickNote: () => { const name = dtEl("dtQuickQuery").value.trim().replace(/\s+/g, " "); if (name) dtQuickLog(name, { pending: true, kcal: null }); },
  dtOpenOff: () => dtOpenOffSheet(),
  dtOffSave,
  dtOffDelete: async () => {
    if (!(await showPageMessage("Apagar essa anotação?", { confirm: true, confirmLabel: "Apagar" }))) return;
    dietDb.log = dietDb.log.filter((l) => l.id !== dtOffEdit.id);
    if (saveDietDb({ date: dtDate })) closeTobaModal("dtOffSheet");
    dtRender();
  },
  dtOffBuild: () => {
    const base = dtOffRead();
    if (!base) return;
    const old = dtOffEdit.id ? dtFindLog(dtOffEdit.id) : null;
    dtDate = base.date;
    closeTobaModal("dtOffSheet");
    closeTobaModal("dtQuickSheet");
    dtOpenMeal({ mode: "log", off: true, id: old ? old.id : "", date: base.date, name: base.name.slice(0, 300), time: base.time, place: "trampo", items: old ? dtClone(old.items) : [] });
  },

  dtOpenBoss,
  dtBossStart,
  dtBossStop,

  // num plano por dia, a refeição nova já vem com o dia aberto marcado
  dtNewSlot: () => dtOpenMeal({ mode: "slot", ...(dtTab === "plano" && dietIsByDay(dietPlanSlots(dietDb)) ? { days: [dtPlanDay === null ? dietWeekday(dtToday) : dtPlanDay] } : {}) }),
  dtPlanDay: (el) => {
    const other = dtTab !== "plano";
    dtPlanDay = Number(el.dataset.day);
    dtTab = "plano";
    dtRender();
    if (other) window.scrollTo(0, 0);
  },
  dtItemDrop: (el) => { dtMeal.items.splice(Number(el.dataset.index), 1); dtRenderMeal(); },
  dtEditSlot: (el) => { const s = dtSlot(el.dataset.id); if (s) dtOpenMeal({ mode: "slot", ...s, days: [...s.days], items: dtClone(s.items) }); },
  dtMealMenu: (el) => { dtMeal.items = dtMeal.menus[Number(el.dataset.index)] || dtMeal.items; dtRenderMeal(); },
  // começa como cópia do prato aberto: em geral só muda a carne e o carbo
  dtMealMenuAdd: () => { dtMeal.items = dtClone(dtMeal.items); dtMeal.menus.push(dtMeal.items); dtRenderMeal(); },
  dtMealMenuDel: () => { dtMeal.menus = dtMeal.menus.filter((m) => m !== dtMeal.items); dtMeal.items = dtMeal.menus[0]; dtRenderMeal(); },
  dtNewDish: () => dtOpenMeal({ mode: "dish" }),
  dtEditDish: (el) => { const d = dietDb.dishes.find((x) => x.id === el.dataset.id); if (d) dtOpenMeal({ mode: "dish", id: d.id, name: d.name, items: dtClone(d.items) }); },
  dtMealNamePick: (el) => { dtEl("dtMealName").value = el.dataset.name; },
  dtMealDay: (el) => {
    const d = Number(el.dataset.day);
    dtMeal.days = dtMeal.days.includes(d) ? dtMeal.days.filter((x) => x !== d) : [...dtMeal.days, d];
    dtRenderMeal();
  },
  dtMealPlacePick: (el) => { dtMeal.place = el.dataset.place; dtRenderMeal(); },
  dtMealSave,
  dtMealDelete,
  dtMealRemind: () => {
    const s = dtSlot(dtMeal.id);
    if (!s) return;
    const codes = TOBA_WEEK_DAYS.map(([code]) => code); // na ordem do toba-common
    const order = codes[0] === "SU" ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0];
    tobaOpenReminder({ id: `diet-${s.id}`, title: `🍽️ ${s.name}`, message: `Hora de: ${s.name}. Segue a regra! 👊`, times: [s.time], days: codes.filter((c, i) => s.days.includes(order[i])) });
  },

  dtPickFood: () => { dtEl("dtPickQuery").value = ""; dtPickCat = "freq"; dtRenderPick(); openTobaModal("dtPickSheet"); },
  dtPickFilter: () => dtRenderPick(),
  dtPickCat: (el) => { dtPickCat = el.dataset.cat; dtEl("dtPickQuery").value = ""; dtRenderPick(); },
  dtPick: (el) => { closeTobaModal("dtPickSheet"); dtOpenQty(el.dataset.ref); },
  dtPickDish: (el) => {
    const d = dietDb.dishes.find((x) => x.id === el.dataset.id);
    if (!d) return;
    dtMeal.items.push(...dtClone(d.items));
    closeTobaModal("dtPickSheet");
    dtRenderMeal();
  },
  dtPickCreate: () => dtOpenFoodSheet("", true),
  dtItemEdit: (el) => { const i = Number(el.dataset.index); const item = dtMeal.items[i]; if (item && item.ref === DIET_SALAD_REF) dtOpenSaladSheet({ index: i }, item.sal); else if (item) dtOpenQty(item.ref, item, i); },
  dtQtyMeasure: (el) => {
    const m = el.dataset.m;
    if (m === dtQty.m) return;
    // troca a medida segurando o peso: 120 g vira 5 colheres
    const food = dietFood(dietDb, dtQty.ref, dtKitchen());
    const g = dietItemGrams(food, dtQty);
    if (m === "g") dtQty.qty = Math.round(g) || 100;
    else if (food.m[m]) dtQty.qty = Math.max(0.5, Math.round((g / food.m[m]) * 2) / 2);
    dtQty.m = m;
    dtRenderQty(true);
  },
  dtQtyStep: (el) => {
    const step = dtQty.m === "g" ? 10 : 0.5;
    dtQty.qty = Math.max(step, Math.round((dtQty.qty + step * Number(el.dataset.dir)) * 100) / 100);
    dtRenderQty(true);
  },
  dtQtyTyped: (el) => { dtQty.qty = dietParseNumber(el.value) || 0; dtRenderQty(false); },
  dtQtyQuick: (el) => { dtQty.qty = Number(el.dataset.q); dtRenderQty(true); },
  dtCalibrate: (el) => {
    const g = dietParseNumber(el.value);
    if (!(g > 0) || g > 2000) return showPageMessage("Quantos gramas pesa uma? Só número, tipo 25.", { title: "Não entendi o peso", icon: "⚖️" });
    dtSaveSpoon(dtQty.ref, dtQty.m, g);
    saveDietDb();
    dtRenderQty(false);
    if (!dtQty.quick) dtRenderMeal();
  },
  dtQtySave: () => {
    if (!(dtQty.qty > 0)) return showPageMessage("Põe uma quantidade maior que zero.", { title: "Quanto?", icon: "🔢" });
    const item = { ref: dtQty.ref, qty: dtQty.qty, m: dtQty.m };
    if (dtQty.quick) {
      const snap = dtSnapshot([item]);
      const x = snap.items[0];
      return dtQuickLog(`${x.n}, ${dietMeasureText(x.m, x.qty, dietFood(dietDb, x.ref, dtKitchen()))}`, snap);
    }
    if (dtQty.index >= 0) dtMeal.items[dtQty.index] = item;
    else dtMeal.items.push(item);
    closeTobaModal("dtQtySheet");
    dtRenderMeal();
  },
  dtQtyRemove: () => { dtMeal.items.splice(dtQty.index, 1); closeTobaModal("dtQtySheet"); dtRenderMeal(); },

  dtFoodFilter: () => dtRenderFoodList(),
  dtFoodCat: (el) => { dtFoodCat = el.dataset.cat; dtEl("dtFoodQuery").value = ""; dtRenderFoodList(); },
  dtNewFood: () => dtOpenFoodSheet(""),
  dtEditFood: (el) => dtOpenFoodSheet(el.dataset.ref),
  dtFoodUnit: (el) => { dtFoodEdit.m = dtReadMeasures() || dtFoodEdit.m; dtFoodEdit.u = el.dataset.u; dtRenderFoodSheet(); },
  dtFoodSave,
  dtFoodReset: () => {
    delete dietDb.labels[dtFoodEdit.ref];
    delete dietDb.spoons[dtFoodEdit.ref];
    if (saveDietDb()) closeTobaModal("dtFoodSheet");
    dtRender();
    dtRefreshSheets();
  },
  dtFoodDelete: async () => {
    if (!(await showPageMessage("Tirar essa comida da lista? Plano e anotações que usam ela continuam valendo.", { confirm: true, confirmLabel: "Tirar" }))) return;
    const food = dietDb.foods.find((f) => `u:${f.id}` === dtFoodEdit.ref);
    if (food) dietForgetFood(dietDb, food); // some das listas, mas o plano antigo ainda acha
    if (saveDietDb()) closeTobaModal("dtFoodSheet");
    dtRender();
    dtRefreshSheets();
  },

  dtOpenGoal,
  dtGoalPick: (el) => { dtEl("dtGoalKcal").value = el.dataset.kcal; dtEl("dtGoalP").value = el.dataset.p; document.querySelectorAll(".dt-suggest .dt-chip").forEach((c) => c.classList.toggle("is-on", c === el)); },
  dtGoalFat: (el) => { const f = Number(el.dataset.fat); dtGoalFatPick = dtGoalFatPick === f ? null : f; dtRenderGoalFat(); },
  dtGoalSave,

  dtCopyPending: () => dtCopy(dietPendingText(dietDb), "📋 Copiado! Cola no chat do Cloba"),
  dtCopyPlan: () => dtCopy(dietPlanText(dietDb, dtKitchen()), "📋 Plano copiado"),
  dtOpenPaste: () => { dtPasteInto = {}; dtEl("dtPasteText").value = ""; dtPastePreview(); openTobaModal("dtPasteSheet"); dtPasteFromClipboard(); },
  dtPastePreview: () => { dtPasteInto = {}; dtPastePreview(); },
  dtPasteTo: (el) => { dtPasteInto[el.dataset.i] = el.dataset.id; dtPastePreview(); },
  dtPasteEaten,
  dtPasteCounts: () => {
    if (!dtPaste || !dtPaste.counts) return;
    dtPaste.counts.forEach(({ id, x }) => { const entry = dtFindLog(id); if (entry) dtApplyCount(entry, x); });
    if (saveDietDb()) closeTobaModal("dtPasteSheet");
    dtRender();
  },
  dtPasteProtein: () => {
    if (!dtPaste) return;
    dtPasteExtras();
    if (saveDietDb()) closeTobaModal("dtPasteSheet");
    dtRender();
  },
  dtOpenSalad: (el) => {
    const slotId = el.dataset.slot || "";
    if (!slotId) return dtOpenSaladSheet({});
    const row = dietDay(dietDb, dtDate, { today: dtToday }).slots.find((s) => s.slot.id === slotId);
    if (!row) return;
    const item = ((row.entry && row.entry.items) || row.slot.items).find((i) => i.ref === DIET_SALAD_REF);
    dtOpenSaladSheet({ slotId }, item && item.sal);
  },
  dtSaladPick: (el) => {
    const { id } = el.dataset;
    dtSalad.ids = dtSalad.ids.includes(id) ? dtSalad.ids.filter((x) => x !== id) : [...dtSalad.ids, id];
    dtRenderSalad();
  },
  dtSaladStd: () => { if (dtSalad.ids.length) dietDb.salad.std = [...dtSalad.ids]; dtSaladSave(); if (dtSalad.index !== undefined) saveDietDb({ silent: true }); },
  dtSaladSave,
  dtSaladRemove: () => { dtMeal.items.splice(dtSalad.index, 1); closeTobaModal("dtSaladSheet"); dtRenderMeal(); },
  dtOpenProtein,
  dtProteinSave,
  dtProteinReset: () => {
    delete dietDb.labels[DIET_PROTEIN_REF];
    delete dietDb.spoons[DIET_PROTEIN_REF];
    if (saveDietDb()) closeTobaModal("dtProteinSheet");
    dtRender();
  },
  dtPasteAdd: () => dtPastePlan(false),
  dtPasteReplace: () => dtPastePlan(true),
  dtPlanBack: async () => {
    if (!(await showPageMessage("Volta o plano anterior. O de agora fica guardado no lugar dele.", { title: "Voltar o plano?", icon: "↩️", confirm: true, confirmLabel: "Voltar", danger: false }))) return;
    const { slots: now, start, prev } = dietDb.plan;
    dietDb.plan = { ...dietDb.plan, slots: prev.slots.map((s) => ({ ...s, items: s.items || [] })), start: prev.start || null, prev: { at: Date.now(), slots: now, start } };
    if (saveDietDb()) dtMoveReminders(now, dietDb.plan.slots);
    dtRender();
  },
});

/* ---------------------------------------------------------------------
 * Começo
 * ------------------------------------------------------------------- */
// Passar o dedo de lado nas barras: no mês cheio cada uma é fina demais pra acertar no toque
document.addEventListener("pointermove", (event) => {
  if (dtTab !== "analise" || !event.buttons || !event.target.closest || !event.target.closest("#dtBars")) return;
  const at = document.elementFromPoint(event.clientX, event.clientY);
  const bar = at && at.closest("#dtBars [data-date]");
  if (bar) dtBarPick(bar.dataset.date);
});

function dtCheckMidnight() {
  const now = toIsoDate();
  if (now === dtToday) return;
  if (dtDate === dtToday) dtDate = now;
  dtToday = now;
}

// Voltou pra tela: relê o banco (outra aba) e vira o dia, sem mexer em folha aberta
function dtResume() {
  if (document.querySelector(".toba-modal.active")) return;
  dtCheckMidnight();
  dietDb = loadDietDb();
  dtRender();
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") dtResume(); });
window.addEventListener("pageshow", (event) => { if (event.persisted) dtResume(); });
setInterval(() => { if ((dtTab === "hoje" || toIsoDate() !== dtToday) && document.visibilityState === "visible") dtResume(); }, 60000);

(function dtStart() {
  const params = new URLSearchParams(location.search);
  if (DT_TABS[params.get("tab")]) dtTab = params.get("tab");
  if (params.get("refeicao")) {
    const day = params.get("dia");
    if (dietIsIso(day) && day <= dtToday) dtDate = day;
    dtOpenSlot = params.get("refeicao");
    history.replaceState(null, "", location.pathname);
  }
  dtRender();
  const back = params.get("refeicao") && document.querySelector('.dt-slot-head[aria-expanded="true"]');
  if (back) back.scrollIntoView({ block: "center" });
  if (params.get("fora") || params.get("boss")) {
    history.replaceState(null, "", location.pathname);
    if (params.get("fora")) dtOpenQuick();
    else dtOpenBoss();
  }
})();
