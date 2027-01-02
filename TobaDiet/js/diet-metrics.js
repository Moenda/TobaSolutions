/* =====================================================================
 * Toba Diet (na tela: Ozemtoba) · regras puras
 * - Só lê os bancos que recebe por parâmetro, nunca grava. Também no portal
 *   (card, visões e widgets), que não carrega o diet-core.js.
 * - Precisa do toba-common.js e do diet-foods.js; com o kitchen-recipes.js
 *   carregado, receitas ("k:") e sorvetes ("i:") do Kitchen também contam.
 * - Item de refeição = { ref, qty, m }:
 *     ref = "f:<id do DIET_FOODS>" | "u:<id de dietDb.foods>"
 *         | "k:<id de receita>" | "i:<id de sorvete>"
 *     m   = "g" (g ou ml) | chave do DIET_MEASURES | "por" (porção/pote)
 *   No PLANO e nos PRATOS a conta é feita na hora (calibrou a colher, mudou);
 *   no LOG ela fica congelada junto do item (o passado não muda sozinho).
 * ===================================================================== */

const DIET_DAY_NAMES = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const DIET_DAY_LONG = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const DIET_WEEK = [1, 2, 3, 4, 5, 6, 0]; // a semana na tela e no texto do plano: segunda primeiro
const DIET_OK_SHARE = 0.8; // dia "na regra": 80% das refeições do plano certinhas...
const DIET_NEAR_SHARE = 0.1; // "Comi diferente" com calorias parecidas ainda conta como certinha
const DIET_OK_OVER = 1.1; // ...e o total até 10% acima da meta
const DIET_TURN_DAYS = 2; // 🔄 refeição com mais de um prato troca de prato a cada 2 dias
const DIET_MENUS_MAX = 6;
const DIET_KCAL_PER_KG = 7700; // energia de 1 kg de gordura corporal
const DIET_MIN_KCAL = 1200; // abaixo disso o app sempre pergunta antes
const DIET_PLACES = {
  casa: { icon: "🏠", name: "Em casa", hint: "na balança, em gramas" },
  trampo: { icon: "🏢", name: "No trampo", hint: "na colherada" },
};

const dietNum = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const dietIsIso = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));

function dietNormalizeText(text) {
  return String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9%]+/g, " ").trim();
}

function dietFormatNumber(n, digits = 0) {
  return Number(n || 0).toLocaleString("pt-BR", { maximumFractionDigits: digits });
}

// "½", "1 ½", "2,5"
function dietFormatQty(qty) {
  const n = Math.round(Number(qty) * 100) / 100;
  const whole = Math.floor(n);
  const frac = { 0.25: "¼", 0.5: "½", 0.75: "¾" }[Math.round((n - whole) * 100) / 100];
  if (frac) return whole ? `${whole} ${frac}` : frac;
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

/* ---------------------------------------------------------------------
 * Comidas
 * ------------------------------------------------------------------- */
function dietListOf(db, key) {
  return (db && Array.isArray(db[key]) ? db[key] : []).filter((x) => x && typeof x === "object");
}

/* 💪 Minha proteína (v2.61): o pó que a pessoa usa agora. É o rótulo + o scoop
 * da comida "whey", com nome: trocou aqui, o plano inteiro acompanha.
 * Devolve por dose: { name, g, kcal, p, c, f }; null = usando o whey médio. */
const DIET_PROTEIN_REF = "f:whey";
function dietProtein(db) {
  const label = db && db.labels && db.labels[DIET_PROTEIN_REF];
  if (!label || typeof label !== "object" || !label.name) return null;
  const food = dietFood(db, DIET_PROTEIN_REF);
  const g = food.m.scoop;
  const dose = (k) => (food[k] === null ? null : (food[k] * g) / 100);
  return { name: food.name, g, kcal: dose("kcal"), p: dose("p"), c: dose("c"), f: dose("f") };
}

// Grava no banco (em memória) a partir dos números de UMA dose
function dietSetProtein(db, x) {
  const per = (v) => (v === null || v === undefined ? null : Math.round((v / x.g) * 100000) / 1000);
  db.labels[DIET_PROTEIN_REF] = { name: String(x.name).trim().slice(0, 60), kcal: per(x.kcal), p: per(x.p), c: per(x.c), f: per(x.f) };
  db.spoons[DIET_PROTEIN_REF] = { ...(db.spoons[DIET_PROTEIN_REF] || {}), scoop: x.g };
}

// "PROTEINA | Beef do Cloba | 40 g | 150 kcal 33 p 3 c 0 g" (vem no 📥 Colar)
function dietParseProtein(text) {
  const line = String(text || "").split(/\r?\n/).map((l) => l.replace(/\*\*|`/g, "").trim()).find((l) => /^(minha\s+)?prote[ií]na\s*\|/i.test(l));
  if (!line) return null;
  const cols = line.split("|").map((c) => c.trim());
  const dose = dietParseAmount(cols[2]);
  const x = dietParseMacros(cols[3] || "");
  return cols[1] && dose && dose.m === "g" && x && x.kcal > 0 ? { name: cols[1], g: dose.qty, kcal: x.kcal, p: x.p, c: x.c, f: x.f } : null;
}

// Sorvete com whey: conta com a proteína da pessoa. O rótulo posto no Kitchen ganha
function dietIceDb(db, kitchenDb) {
  const mine = dietProtein(db);
  if (!mine) return kitchenDb;
  const { kcal, p, c, f } = mine;
  const own = kitchenDb && kitchenDb.iceLabels && typeof kitchenDb.iceLabels === "object" ? kitchenDb.iceLabels : {};
  const whey = Object.keys(KITCHEN_ICE_INGS).filter((id) => id.startsWith("whey") && KITCHEN_ICE_INGS[id].unit === "scoop");
  return { ...(kitchenDb || {}), iceLabels: { ...Object.fromEntries(whey.map((id) => [id, { kcal, p, c, f }])), ...own } };
}

/* 🥗 Salada (v2.62): uma lista de ids do DIET_SALAD */
const dietSaladIds = (list) => (Array.isArray(list) ? DIET_SALAD.map((x) => x.id).filter((id) => list.includes(id)) : []);

function dietSaladStd(db) {
  const mine = dietSaladIds(db && db.salad && db.salad.std);
  return mine.length ? mine : DIET_SALAD_START;
}

// Macros de um prato com esses ingredientes
function dietSaladSum(ids) {
  return DIET_SALAD.filter((x) => ids.includes(x.id)).reduce((sum, x) => {
    ["kcal", "p", "c", "f"].forEach((k) => { sum[k] += (DIET_FOODS[x.id][k] * x.g) / 100; });
    return sum;
  }, { kcal: 0, p: 0, c: 0, f: 0 });
}

const dietSaladText = (ids) => DIET_SALAD.filter((x) => ids.includes(x.id)).map((x) => x.name.toLowerCase()).join(", ");

// "SALADA | alface, tomate, palmito" (vem no 📥 Colar): { ids, unknown } ou null
function dietParseSalad(text) {
  const line = String(text || "").split(/\r?\n/).map((l) => l.replace(/\*\*|`/g, "").trim()).find((l) => /^(minha\s+)?salada\s*\|/i.test(l));
  if (!line) return null;
  const names = line.split("|")[1].split(/,|\se\s/).map((n) => n.trim()).filter(Boolean);
  const find = (n) => DIET_SALAD.find((x) => [x.name, ...(x.aka || "").split(",")].map(dietNormalizeText).includes(dietNormalizeText(n)));
  return { ids: dietSaladIds(names.map(find).filter(Boolean).map((x) => x.id)), unknown: names.filter((n) => !find(n)) };
}

// Comida pronta pra conta: rótulo e colher calibrada da pessoa já por cima
function dietFood(db, ref, kitchenDb = null) {
  const text = String(ref || "");
  const kind = text.slice(0, 2);
  const id = text.slice(2);
  if (kind === "k:") {
    const recipe = typeof kitchenRecipe === "function" ? kitchenRecipe(id) : null;
    if (!recipe) return null;
    return { ref: text, name: recipe.name, emoji: recipe.emoji, cat: "kitchen", unit: "por", portion: "porção", portions: "porções", kcal: dietNum(recipe.kcal), p: null, c: null, f: null, m: {}, src: "kitchen", aka: "", spoons: {} };
  }
  if (kind === "i:") {
    const ice = typeof kitchenIceRecipe === "function" ? kitchenIceRecipe(kitchenDb, id) : null;
    if (!ice) return null;
    const x = kitchenIcePintMacros(dietIceDb(db, kitchenDb), ice);
    return { ref: text, name: ice.name, emoji: ice.emoji || "🍦", cat: "kitchen", unit: "por", portion: "pote", portions: "potes", kcal: x.kcal, p: x.p, c: x.c, f: x.f, m: {}, src: "kitchen", aka: "", spoons: {} };
  }
  if (text === DIET_SALAD_REF) {
    const base = DIET_FOODS.salada;
    return { ref: text, name: base.name, emoji: base.emoji, cat: base.cat, unit: "por", portion: "prato", portions: "pratos", ...dietSaladSum(dietSaladStd(db)), m: {}, src: "salada", aka: base.aka, spoons: {} };
  }
  const base = kind === "f:" ? DIET_FOODS[id] : kind === "u:" ? dietListOf(db, "foods").find((x) => String(x.id) === id) : null;
  if (!base) return null;
  const label = kind === "f:" && db && db.labels && db.labels[text] && typeof db.labels[text] === "object" ? db.labels[text] : null;
  const spoons = db && db.spoons && db.spoons[text] && typeof db.spoons[text] === "object" ? db.spoons[text] : {};
  const m = {};
  Object.entries(base.m || {}).forEach(([k, g]) => { if (DIET_MEASURES[k] && Number(g) > 0) m[k] = Number(g); });
  Object.entries(spoons).forEach(([k, g]) => { if (DIET_MEASURES[k] && Number(g) > 0) m[k] = Number(g); });
  const pick = (k) => (label && dietNum(label[k]) !== null ? dietNum(label[k]) : dietNum(base[k]));
  return {
    ref: text, name: (label && label.name) || base.name || "Comida", base: base.name, emoji: base.emoji || "🍽️", cat: base.cat || "extra",
    unit: base.u === "ml" ? "ml" : base.u === "un" ? "un" : "g",
    kcal: pick("kcal"), p: pick("p"), c: pick("c"), f: pick("f"), m,
    src: kind === "u:" || label ? "meu" : base.src, own: kind === "u:", gone: Boolean(base.gone), aka: label && label.name ? `${base.aka || ""},${base.name}` : base.aka || "", spoons,
  };
}

// Peso (g/ml) de um item; null = comida contada por unidade ou porção
function dietItemGrams(food, item) {
  if (!food || food.unit === "por" || food.unit === "un") return null;
  const qty = Number(item.qty) || 0;
  if (item.m === "g") return qty;
  return food.m[item.m] ? qty * food.m[item.m] : null;
}

function dietMeasureText(m, qty, food) {
  if (m === "g") return `${dietFormatNumber(qty, qty < 10 ? 1 : 0)} ${food && food.unit === "ml" ? "ml" : "g"}`;
  if (m === "por") return `${dietFormatQty(qty)} ${Number(qty) > 1 ? (food && food.portions) || "porções" : (food && food.portion) || "porção"}`;
  const info = DIET_MEASURES[m];
  return info ? `${dietFormatQty(qty)} ${Number(qty) > 1 ? info.many : info.one}` : dietFormatQty(qty);
}

// Item com nome, peso e macros. null nos macros = não dá pra saber
function dietItemInfo(db, item, kitchenDb = null) {
  let food = dietFood(db, item && item.ref, kitchenDb);
  const sal = food && food.ref === DIET_SALAD_REF ? (dietSaladIds(item.sal).length ? dietSaladIds(item.sal) : dietSaladStd(db)) : null;
  if (sal) food = { ...food, ...dietSaladSum(sal) };
  if (!food) return { ref: item && item.ref, qty: Number(item && item.qty) || 0, m: (item && item.m) || "g", n: "Comida que sumiu", e: "❓", g: null, kcal: null, p: null, c: null, f: null, food: null };
  const g = dietItemGrams(food, item);
  const perItem = food.unit === "por" || food.unit === "un";
  const ratio = perItem ? Number(item.qty) || 0 : g === null ? null : g / 100;
  const mul = (v) => (v === null || ratio === null ? null : v * ratio);
  return { ref: food.ref, qty: Number(item.qty) || 0, m: item.m, n: food.name, e: food.emoji, g, kcal: mul(food.kcal), p: mul(food.p), c: mul(food.c), f: mul(food.f), food, ...(sal ? { sal } : {}) };
}

// Medida "da colherada" de uma comida (a 1ª da lista é a mais usada)
function dietSpoonOf(food) {
  if (!food) return "";
  const keys = Object.keys(food.m);
  return keys.includes("cs") ? "cs" : keys[0] || "";
}

/* "120 g" em casa, "5 colheres de sopa" no trampo; o outro vai de apoio.
 * Colherada arredonda de meia em meia. */
function dietItemTexts(info, place) {
  const own = dietMeasureText(info.m, info.qty, info.food);
  if (!info.food || info.g === null) return { main: own, sub: "" };
  const grams = dietMeasureText("g", info.g, info.food);
  if (info.m !== "g") return place === "casa" ? { main: grams, sub: own } : { main: own, sub: grams };
  const key = dietSpoonOf(info.food);
  if (!key) return { main: grams, sub: "" };
  const qty = Math.max(0.5, Math.round((info.g / info.food.m[key]) * 2) / 2);
  const spoon = `≈ ${dietMeasureText(key, qty, info.food)}`;
  return place === "trampo" ? { main: spoon, sub: grams } : { main: grams, sub: spoon };
}

// Soma. partial.x = algum item não tem esse número (o total é "no mínimo")
function dietSum(list) {
  const out = { kcal: 0, p: 0, c: 0, f: 0, partial: { kcal: false, p: false, c: false, f: false } };
  list.forEach((x) => {
    ["kcal", "p", "c", "f"].forEach((k) => {
      const v = dietNum(x[k]);
      if (v === null) out.partial[k] = true;
      else out[k] += v;
    });
    if (x.partial) Object.keys(out.partial).forEach((k) => { if (x.partial[k]) out.partial[k] = true; });
  });
  return out;
}

function dietItemsTotals(db, items, kitchenDb = null) {
  return dietSum((Array.isArray(items) ? items : []).map((i) => dietItemInfo(db, i, kitchenDb)));
}

/* ---------------------------------------------------------------------
 * Plano e dia
 * ------------------------------------------------------------------- */
const dietWeekday = (iso) => new Date(`${iso}T12:00:00`).getDay();

function dietPlanSlots(db) {
  return dietListOf(db && db.plan, "slots")
    .filter((s) => s.id && /^\d{2}:\d{2}$/.test(s.time || ""))
    .sort((a, b) => a.time.localeCompare(b.time) || String(a.name).localeCompare(String(b.name)));
}

/* 🔄 Pratos de uma refeição: items é o Prato 1, alts guarda os outros */
function dietMenusOf(slot) {
  const list = [slot && slot.items, ...(slot && Array.isArray(slot.alts) ? slot.alts.map((a) => a && a.items) : [])];
  return list.filter((items) => Array.isArray(items) && items.length);
}

/* Prato do dia (posição). Gira a cada DIET_TURN_DAYS a partir de plan.start;
 * db.picks[dia][refeição] é a troca feita na mão, só naquele dia. */
function dietMenuIndex(db, slot, iso, frozen = null) {
  const n = dietMenusOf(slot).length;
  if (n < 2) return 0;
  const valid = (v) => Number.isInteger(v) && v >= 0 && v < n;
  const pick = db && db.picks && db.picks[iso] ? db.picks[iso][slot.id] : null;
  if (valid(pick)) return pick;
  if (valid(frozen)) return frozen;
  const start = db && db.plan && dietIsIso(db.plan.start) ? db.plan.start : "2026-01-01";
  const turn = Math.floor((dietDayNumber(iso) - dietDayNumber(start)) / DIET_TURN_DAYS);
  return ((turn % n) + n) % n;
}

// A refeição com o prato daquele dia em items
function dietSlotFor(db, slot, iso, frozen = null) {
  const menus = dietMenusOf(slot);
  const menu = dietMenuIndex(db, slot, iso, frozen);
  // 🥗 salada montada na mão, só naquele dia
  const day = db && db.salad && db.salad.days ? db.salad.days[iso] : null;
  const sal = day ? dietSaladIds(day[slot.id]) : [];
  const items = (menus[menu] || []).map((i) => (sal.length && i.ref === DIET_SALAD_REF ? { ...i, sal } : i));
  return { ...slot, items, menu, menus: menus.length };
}

function dietSlotsOn(db, iso) {
  const day = dietWeekday(iso);
  return dietPlanSlots(db).filter((s) => Array.isArray(s.days) && s.days.includes(day)).map((s) => dietSlotFor(db, s, iso));
}

// "Patinho grelhado e arroz branco": a proteína e o carbo do prato
function dietMenuName(db, items, kitchenDb = null) {
  const foods = (items || []).map((i) => dietItemInfo(db, i, kitchenDb)).filter((x) => x.food);
  const by = (cat) => foods.find((x) => x.food.cat === cat);
  const main = by("prot") || by("kitchen") || by("leite") || foods[0];
  if (!main) return "Prato vazio";
  const side = [by("carbo"), ...foods].find((x) => x && x !== main);
  const name = (x) => x.n.replace(/\s*\(.*\)/, "");
  return side ? `${name(main)} e ${name(side).toLowerCase()}` : name(main);
}

/* Quanto o plano dá por dia, daqui pra frente: { days: [{ iso, slots, kcal, p }], min, max } */
function dietPlanAhead(db, today, span, kitchenDb = null) {
  const days = Array.from({ length: span }, (_, i) => {
    const iso = tobaAddDays(today, i);
    const slots = dietSlotsOn(db, iso);
    return { iso, slots, ...dietSum(slots.map((s) => dietItemsTotals(db, s.items, kitchenDb))) };
  });
  const full = days.filter((d) => d.slots.length).map((d) => d.kcal);
  return { days, min: full.length ? Math.min(...full) : 0, max: full.length ? Math.max(...full) : 0 };
}

function dietDaysText(days) {
  const list = [...new Set(days || [])].map(Number).sort((a, b) => a - b);
  if (list.length === 7) return "Todo dia";
  const key = list.join("");
  if (key === "12345") return "Seg a sex";
  if (key === "06") return "Fim de semana";
  if (key === "123456") return "Seg a sáb";
  return list.map((d) => DIET_DAY_NAMES[d]).join(", ") || "Nenhum dia";
}

// 📅 Plano por dia (v2.61): tem refeição que não é de todo dia
const dietIsByDay = (slots) => slots.some((s) => new Set(s.days || []).size < 7);

function dietGoal(db) {
  const g = (db && db.goal) || {};
  const pos = (v) => (Number(v) > 0 ? Number(v) : null);
  return { kcal: pos(g.kcal), p: pos(g.p), fat: pos(g.fat) };
}

function dietLogOn(db, iso) {
  return dietListOf(db, "log").filter((l) => l.date === iso).sort((a, b) => String(a.time || "").localeCompare(String(b.time || "")) || Number(a.at) - Number(b.at));
}

function dietPendingOf(db) {
  return dietListOf(db, "log").filter((l) => l.pending).sort((a, b) => Number(a.at) - Number(b.at));
}

/* Qual anotação é de qual refeição: { <slotId>: anotação }. Plano trocado dá id novo pras refeições;
 * a anotação que ficou com o id velho entra na de mesmo nome que ainda tá vazia (Café é Café).
 * A calcDietBossDay (toba-rpg.js) usa a mesma regra: mudou aqui, mude lá. */
function dietMatchLog(slots, log) {
  const out = {};
  const ids = new Set(slots.map((s) => s.id));
  slots.forEach((s) => { const l = log.find((x) => x.slotId === s.id); if (l) out[s.id] = l; });
  const lost = log.filter((l) => l.slotId && !l.off && !ids.has(l.slotId));
  slots.forEach((s) => {
    if (out[s.id]) return;
    const i = lost.findIndex((l) => dietNormalizeText(l.name) === dietNormalizeText(s.name));
    if (i >= 0) out[s.id] = lost.splice(i, 1)[0];
  });
  return out;
}

/* O dia inteiro. Dia passado usa as refeições e a meta que valiam nele
 * (db.days, congelado a cada gravação): mudar o plano hoje não mexe no que passou.
 * inRule: true | false | null (null = sem plano no dia, ou falta a conta de algo) */
function dietDay(db, iso, options = {}) {
  const today = options.today || toIsoDate();
  const kitchenDb = options.kitchenDb || null;
  const log = dietLogOn(db, iso);
  const frozen = iso < today && db && db.days && db.days[iso] && typeof db.days[iso] === "object" ? db.days[iso] : null;
  const live = dietSlotsOn(db, iso);
  const planned = frozen && Array.isArray(frozen.slots) ? frozen.slots.map((s) => {
    const slot = dietPlanSlots(db).find((x) => x.id === s.id);
    return slot ? { ...dietSlotFor(db, slot, iso, s.menu), id: s.id, time: s.time, name: s.name, place: s.place, removed: false } : { items: [], days: [], ...s, removed: true };
  }) : live;
  const goal = frozen ? { ...dietGoal(db), kcal: dietNum(frozen.kcal), p: dietNum(frozen.p) } : dietGoal(db);
  const match = dietMatchLog(planned, log);
  const used = new Set(Object.values(match).map((l) => l.id));
  const slots = planned.map((slot) => {
    const entry = match[slot.id] || null;
    return { slot, entry, totals: dietItemsTotals(db, slot.items, kitchenDb) };
  });
  const extras = log.filter((l) => !used.has(l.id));
  const eaten = dietSum(log.filter((l) => !l.pending && l.status !== "skip"));
  const pending = log.filter((l) => l.pending);
  const open = slots.filter((s) => !s.entry);
  const ahead = dietSum(open.map((s) => s.totals));
  const ok = slots.filter((s) => s.entry && (s.entry.status === "ok" || s.entry.near)).length;
  const logged = slots.filter((s) => s.entry).length;
  let inRule = null;
  if (slots.length && log.length) {
    const followed = ok / slots.length >= DIET_OK_SHARE;
    const over = goal.kcal && eaten.kcal > goal.kcal * DIET_OK_OVER;
    if (!followed || over) inRule = iso === today && !over && (ok + open.length) / slots.length >= DIET_OK_SHARE ? null : false;
    else inRule = pending.length || (iso === today && open.length) ? null : true;
  } else if (slots.length && iso < today) {
    inRule = false;
  }
  return { iso, slots, extras, log, eaten, pending, ahead, goal, ok, logged, due: slots.length, open, inRule, forecast: eaten.kcal + ahead.kcal };
}

// Primeiro dia com algo anotado: antes dele nada conta
function dietFirstDay(db) {
  return dietListOf(db, "log").map((l) => l.date).filter(dietIsIso).sort()[0] || "";
}

/* 🔥 Dias seguidos na regra. Dia sem refeição no plano ou esperando conta não
 * soma nem quebra; dia com plano e nada anotado quebra. */
function dietStreak(db, options = {}) {
  const today = options.today || toIsoDate();
  const first = dietFirstDay(db);
  let len = 0;
  let iso = today;
  while (first && iso >= first) {
    const rule = dietDay(db, iso, { ...options, today }).inRule;
    if (rule === true) len += 1;
    else if (rule === false) break;
    iso = tobaAddDays(iso, -1);
  }
  return len;
}

function dietTimeNow(date = new Date()) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

// Refeição "da vez": a última aberta que já deu a hora (com 45 min de folga), senão a próxima
function dietCurrentSlot(day, nowTime) {
  const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const now = min(nowTime);
  const due = day.open.filter((s) => min(s.slot.time) <= now + 45);
  return due[due.length - 1] || day.open[0] || null;
}

/* ---------------------------------------------------------------------
 * ⚖️ Balança e gasto (só leitura do TOBA_HEALTH_DB)
 * ------------------------------------------------------------------- */
function dietSlope(points) {
  // regressão linear: points = [[dia, valor]], devolve valor por dia
  const n = points.length;
  const mx = points.reduce((s, x) => s + x[0], 0) / n;
  const my = points.reduce((s, x) => s + x[1], 0) / n;
  const den = points.reduce((s, x) => s + (x[0] - mx) ** 2, 0);
  return den ? points.reduce((s, x) => s + (x[0] - mx) * (x[1] - my), 0) / den : 0;
}

const dietDayNumber = (iso) => Math.round(new Date(`${iso}T12:00:00`).getTime() / 86400000);

function dietBody(health, today = toIsoDate()) {
  const list = (health && Array.isArray(health.weighIns) ? health.weighIns : [])
    .filter((w) => w && Number(w.weight) > 0 && dietIsIso(String(w.date).slice(0, 10)))
    .map((w) => ({ iso: String(w.date).slice(0, 10), at: String(w.date), weight: Number(w.weight), fat: dietNum(w.fat), bmr: dietNum(w.bmr) }))
    .filter((w) => w.iso <= today)
    .sort((a, b) => a.at.localeCompare(b.at));
  const last = list[list.length - 1] || null;
  if (!last) return null;
  const lastWith = (key) => [...list].reverse().find((w) => w[key] > 0) || null;
  const fatW = lastWith("fat");
  const bmrW = lastWith("bmr");
  const since = tobaAddDays(today, -28);
  const recent = list.filter((w) => w.iso >= since);
  const span = recent.length ? dietDayNumber(recent[recent.length - 1].iso) - dietDayNumber(recent[0].iso) : 0;
  const pace = recent.length >= 3 && span >= 10 ? dietSlope(recent.map((w) => [dietDayNumber(w.iso), w.weight])) * 7 : null;
  const height = dietNum(health.height);
  const fatKg = fatW ? (fatW.weight * fatW.fat) / 100 : null;
  return {
    list, last, daysAgo: dietDayNumber(today) - dietDayNumber(last.iso),
    weight: last.weight, fat: fatW ? fatW.fat : null, fatDate: fatW ? fatW.iso : "", fatKg,
    lean: fatW ? fatW.weight - fatKg : null,
    bmr: bmrW ? bmrW.bmr : null, bmrDate: bmrW ? bmrW.iso : "",
    pace, bmi: height > 100 ? last.weight / (height / 100) ** 2 : null,
    height, age: dietNum(health.age), gender: health.gender || null,
  };
}

/* 🔥 Gasto estimado do dia = (basal + calorias ativas do relógio) ÷ 0,9.
 * O ÷ 0,9 é a digestão (~10% do gasto). Sem relógio: basal × 1,4 (dia leve).
 * Basal: balança > fórmula da massa magra (Katch-McArdle) > Mifflin-St Jeor. */
function dietSpend(health, body, today = toIsoDate()) {
  if (!body) return null;
  let bmr = null;
  let src = "";
  if (body.bmr >= 800 && body.bmr <= 4000) { bmr = body.bmr; src = "da balança"; }
  else if (body.lean) { bmr = 370 + 21.6 * body.lean; src = "pela massa magra"; }
  else if (body.height && body.age) { bmr = 10 * body.weight + 6.25 * body.height - 5 * body.age + (body.gender === "Feminino" ? -161 : 5); src = "por peso, altura e idade"; }
  if (!bmr) return null;
  const days = (health && health.watch && health.watch.days) || {};
  const active = [];
  for (let i = 1; i <= 28; i++) {
    const d = days[tobaAddDays(today, -i)];
    if (d && Number(d.activeKcal) > 0) active.push(Number(d.activeKcal));
  }
  const watch = active.length >= 7;
  const avg = watch ? active.reduce((s, x) => s + x, 0) / active.length : null;
  return { bmr, src, active: avg, watchDays: active.length, watch, tdee: watch ? (bmr + avg) / 0.9 : bmr * 1.4 };
}

/* 🎯 Sugestões de meta. Nunca abaixo do basal nem de DIET_MIN_KCAL; quem já
 * está magro (IMC < 20) não ganha sugestão de cortar. */
function dietSuggest(body, spend) {
  if (!body || !spend) return [];
  const floor = Math.max(spend.bmr, DIET_MIN_KCAL);
  const round = (v) => Math.round(v / 50) * 50;
  const p = Math.round((body.lean ? body.lean * 2.2 : Math.min(body.weight, 100) * 1.6) / 5) * 5;
  const make = (key, icon, name, cut) => {
    const kcal = round(Math.max(spend.tdee - cut, floor));
    return { key, icon, name, kcal, p, week: ((spend.tdee - kcal) * 7) / DIET_KCAL_PER_KG };
  };
  if (body.bmi && body.bmi < 20) return [make("manter", "⚖️", "Manter", 0)];
  return [make("suave", "🐢", "Suave", 300), make("firme", "🔥", "Firme", 500), make("manter", "⚖️", "Manter", 0)];
}

// Peso com a gordura escolhida, segurando a massa magra de hoje
function dietTargetWeight(body, fat) {
  return body && body.lean && fat > 0 && fat < body.fat ? body.lean / (1 - fat / 100) : null;
}

/* 📊 Números da Análise: últimos `span` dias fechados, ou de `from` até `to` (v3.42, sempre até ontem).
 * Com from/to, balança e gasto são os daquela época: dezembro não muda quando chega março */
function dietAnalysis(db, health, options = {}) {
  const today = options.today || toIsoDate();
  const opts = { ...options, today };
  const span = options.span || 28;
  const first = dietFirstDay(db);
  const days = [];
  const yesterday = tobaAddDays(today, -1);
  const to = options.to && options.to < yesterday ? options.to : yesterday;
  const start = options.from || tobaAddDays(today, -span);
  for (let iso = first > start ? first : start; first && iso <= to; iso = tobaAddDays(iso, 1)) days.push(dietDay(db, iso, opts));
  // dia "fechado" = tudo que o plano mandava foi anotado, e nada esperando conta
  const closed = days.filter((d) => d.log.length && !d.pending.length && !d.eaten.partial.kcal && (!d.due || d.logged / d.due >= DIET_OK_SHARE));
  const avg = (fn, list = closed) => (list.length ? list.reduce((s, d) => s + fn(d), 0) / list.length : null);
  const at = options.from ? tobaAddDays(to, 1) : today;
  const body = dietBody(health, at) || dietBody(health, today);
  const spend = dietSpend(health, body, at);
  const kcalAvg = avg((d) => d.eaten.kcal);
  const fullP = closed.filter((d) => !d.eaten.partial.p);
  const ruled = days.filter((d) => d.due);
  const out = {
    days, closed: closed.length, closedDays: closed, kcalAvg, pAvg: avg((d) => d.eaten.p, fullP),
    dueTotal: ruled.reduce((s, d) => s + d.due, 0), okTotal: ruled.reduce((s, d) => s + d.ok, 0),
    ruleDays: days.filter((d) => d.inRule).length, extras: days.reduce((s, d) => s + d.extras.filter((l) => l.off).length, 0),
    body, spend, expected: null, real: null, gap: null,
  };
  if (spend && kcalAvg !== null && closed.length >= 5) out.expected = ((kcalAvg - spend.tdee) * 7) / DIET_KCAL_PER_KG;
  // 🕵 gasto real: 14+ dias fechados e ritmo de verdade na balança no mesmo período
  if (body && body.pace !== null && kcalAvg !== null && closed.length >= 14) {
    out.real = kcalAvg - (body.pace / 7) * DIET_KCAL_PER_KG;
    if (spend) out.gap = out.real - spend.tdee;
  }
  return out;
}

/* 🔎 O que os dias fechados contam (v3.38). Recebe o dietAnalysis pronto, não grava nada.
 *   peaks   dias fora da curva (festa, rodízio): 50% e 500 kcal acima do dia do meio. Precisa de
 *           3 dias fechados, e pico é exceção: se passa de 1/3 dos dias, é o costume e não conta
 *   calmAvg média sem os picos (a média cheia continua valendo pra tendência: o corpo conta tudo)
 *   balance comido menos o gasto estimado, separado em dias abaixo e acima
 *   meals   calorias por refeição; foods = as comidas que mais somaram */
const DIET_PEAK_SHARE = 1.5;
const DIET_PEAK_KCAL = 500;

function dietInsights(a, goal) {
  const days = a.closedDays;
  const n = days.length;
  const avg = (list) => (list.length ? list.reduce((s, d) => s + d.eaten.kcal, 0) / list.length : null);
  const sorted = days.map((d) => d.eaten.kcal).sort((x, y) => x - y);
  const typical = n ? (sorted[Math.floor((n - 1) / 2)] + sorted[Math.ceil((n - 1) / 2)]) / 2 : null;
  let peaks = n >= 3 ? days.filter((d) => d.eaten.kcal >= typical * DIET_PEAK_SHARE && d.eaten.kcal >= typical + DIET_PEAK_KCAL) : [];
  if (peaks.length > n / 3) peaks = [];
  const calmAvg = peaks.length ? avg(days.filter((d) => !peaks.includes(d))) : null;

  let balance = null;
  if (a.spend && n >= 3) {
    const diff = days.map((d) => d.eaten.kcal - a.spend.tdee);
    const sum = (list) => list.reduce((s, x) => s + x, 0);
    const [below, above] = [diff.filter((x) => x <= 0), diff.filter((x) => x > 0)];
    balance = { days: n, below: sum(below), belowDays: below.length, above: sum(above), aboveDays: above.length, total: sum(diff), kg: sum(diff) / DIET_KCAL_PER_KG };
  }

  const meals = {};
  const foods = {};
  days.forEach((d) => d.log.filter((l) => l.status !== "skip" && Number(l.kcal) > 0).forEach((l) => {
    const key = l.slotId ? dietNormalizeText(l.name) : "";
    const meal = meals[key] || (meals[key] = { name: l.slotId ? l.name : "Por fora", time: l.time || "", extra: !l.slotId, kcal: 0 });
    meal.kcal += Number(l.kcal);
    const items = Array.isArray(l.items) && l.items.length ? l.items : [{ n: l.name, kcal: l.kcal }];
    items.filter((i) => i && i.n && Number(i.kcal) > 0).forEach((i) => {
      const name = String(i.n).replace(/\s*\(.*\)/, "") || String(i.n);
      const food = foods[dietNormalizeText(name)] || (foods[dietNormalizeText(name)] = { name, e: i.e || "", kcal: 0, times: 0 });
      food.kcal += Number(i.kcal);
      food.times += 1;
    });
  }));
  const total = days.reduce((s, d) => s + d.eaten.kcal, 0);
  const rank = (map) => Object.values(map).map((x) => ({ ...x, share: total ? x.kcal / total : 0 })).sort((x, y) => y.kcal - x.kcal);

  const isWeekend = (d) => [0, 6].includes(dietWeekday(d.iso));
  const [off, work] = [days.filter(isWeekend), days.filter((d) => !isWeekend(d))];
  const full = days.filter((d) => !d.eaten.partial.p);
  return {
    typical, peaks, calmAvg, balance, meals: rank(meals), foods: rank(foods),
    weekend: off.length >= 2 && work.length >= 3 ? { off: avg(off), work: avg(work) } : null,
    proteinDays: goal && goal.p ? { ok: full.filter((d) => d.eaten.p >= goal.p * 0.9).length, of: full.length } : null,
  };
}

/* 🗓️ Mês a mês (v3.42): um item por mês, do primeiro dia anotado até o mês de hoje, do mais velho
 * pro mais novo. { key: "AAAA-MM", a: dietAnalysis, x: dietInsights, closed, isNow, off, weight, fat }
 * Tudo é média POR DIA FECHADO: mês pela metade compara com mês inteiro. */
const DIET_MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const DIET_MONTH_MIN = 7; // com menos dias fechados que isso, o mês ainda não conta história

function dietMonths(db, health, options = {}) {
  const today = options.today || toIsoDate();
  const first = dietFirstDay(db);
  const goal = dietGoal(db);
  const out = [];
  if (!first || first > today) return out;
  let [y, m] = first.split("-").map(Number);
  for (let key = first.slice(0, 7); key <= today.slice(0, 7);) {
    m = m === 12 ? 1 : m + 1;
    if (m === 1) y += 1;
    const next = `${y}-${String(m).padStart(2, "0")}`;
    const a = dietAnalysis(db, health, { ...options, today, from: `${key}-01`, to: tobaAddDays(`${next}-01`, -1) });
    const extras = a.closedDays.reduce((s, d) => s + d.extras.reduce((t, l) => t + (Number(l.kcal) || 0), 0), 0);
    const weigh = a.body ? a.body.list.filter((w) => w.iso.startsWith(key)) : [];
    const avg = (k) => { const v = weigh.map((w) => w[k]).filter((n) => n > 0); return v.length ? v.reduce((s, n) => s + n, 0) / v.length : null; };
    out.push({ key, a, x: dietInsights(a, goal), closed: a.closed, isNow: key === today.slice(0, 7), off: a.closed ? extras / a.closed : null, weight: avg("weight"), fat: avg("fat") });
    key = next;
  }
  return out;
}

/* 📈 Semana a semana e pra onde vai. weeks = média por semana (segunda a domingo) dos dias fechados;
 * perWeek = quanto a média muda por semana, sem os dias fora da curva. null = pouca história */
function dietTrend(a, x) {
  const weeks = [];
  a.closedDays.forEach((d) => {
    const iso = tobaAddDays(d.iso, -DIET_WEEK.indexOf(dietWeekday(d.iso)));
    const last = weeks[weeks.length - 1];
    if (last && last.iso === iso) { last.sum += d.eaten.kcal; last.n += 1; }
    else weeks.push({ iso, sum: d.eaten.kcal, n: 1 });
  });
  const calm = a.closedDays.filter((d) => !x.peaks.includes(d)).map((d) => [dietDayNumber(d.iso), d.eaten.kcal]);
  const enough = calm.length >= DIET_MONTH_MIN && calm[calm.length - 1][0] - calm[0][0] >= 10;
  return { weeks: weeks.map((w) => ({ iso: w.iso, n: w.n, kcal: w.sum / w.n })), perWeek: enough ? dietSlope(calm) * 7 : null };
}

/* 📅 O comido de cada dia desta semana, de segunda a domingo, pra pôr do lado do plano.
 * { <dia da semana>: { iso, kcal, plus, goal } }; dia que não chegou ou sem nada anotado fica de fora */
function dietWeekEaten(db, today, kitchenDb = null) {
  const monday = tobaAddDays(today, -DIET_WEEK.indexOf(dietWeekday(today)));
  const out = {};
  DIET_WEEK.forEach((d, i) => {
    const iso = tobaAddDays(monday, i);
    const day = iso <= today ? dietDay(db, iso, { today, kitchenDb }) : null;
    if (day && day.log.length) out[d] = { iso, kcal: day.eaten.kcal, plus: Boolean(day.pending.length || day.eaten.partial.kcal), goal: day.goal.kcal };
  });
  return out;
}

/* Foto dos valores de uma refeição, do jeito que vai pro log (mudar catálogo depois não reescreve o passado) */
function dietSnapshot(db, items, kitchenDb = null) {
  const list = (items || []).map((i) => {
    const { ref, qty, m, n, e, g, kcal, p, c, f, sal } = dietItemInfo(db, i, kitchenDb);
    const r1 = (v) => (v === null ? null : Math.round(v * 10) / 10);
    return { ref, qty, m, n, e, g: r1(g), kcal: r1(kcal), p: r1(p), c: r1(c), f: r1(f), ...(sal ? { sal } : {}) };
  });
  const t = dietSum(list);
  // número que faltou em algum item: guarda a soma do que tem e marca em partial
  const partial = Object.fromEntries(Object.entries(t.partial).filter(([, v]) => v));
  return { items: list, kcal: Math.round(t.kcal), p: Math.round(t.p * 10) / 10, c: Math.round(t.c * 10) / 10, f: Math.round(t.f * 10) / 10, ...(Object.keys(partial).length ? { partial } : {}) };
}

// Congela plano e meta de um dia (ver dietFreezeDay no diet-core.js)
function dietFreezeInto(db, iso) {
  if (!db.days || typeof db.days !== "object") db.days = {};
  if (iso !== toIsoDate() && db.days[iso]) return;
  const goal = dietGoal(db);
  db.days[iso] = {
    kcal: goal.kcal, p: goal.p,
    slots: dietSlotsOn(db, iso).map(({ id, time, name, place, menu, menus }) => ({ id, time, name, place, ...(menus > 1 ? { menu } : {}) })),
  };
}

/* ---------------------------------------------------------------------
 * Resumo pro portal
 * ------------------------------------------------------------------- */
function calcDietSummary(db, options = {}) {
  const today = options.today || toIsoDate();
  const now = options.now || dietTimeNow();
  if (!db || typeof db !== "object") return null;
  const day = dietDay(db, today, { ...options, today });
  const has = dietPlanSlots(db).length || dietListOf(db, "log").length || day.goal.kcal;
  if (!has) return null;
  return { day, next: dietCurrentSlot(day, now), streak: dietStreak(db, { ...options, today }), pending: dietPendingOf(db).length, left: day.goal.kcal ? day.goal.kcal - day.eaten.kcal : null };
}

/* ---------------------------------------------------------------------
 * 🤖 Vai e vem com o Cloba no chat (texto puro)
 * ------------------------------------------------------------------- */
const dietCode = (entry) => String(entry.id).split("-").pop();

function dietPendingText(db) {
  const list = dietPendingOf(db);
  const lines = list.map((l) => `[${dietCode(l)}] ${isoToBrDate(l.date)} ${l.time || ""} - ${l.name}${l.note ? ` (${l.note})` : ""}`);
  return `Cloba, faz a conta dessas que eu comi fora da dieta:\n\n${lines.join("\n")}\n\nMe responde com uma linha por item, só número, nesse formato pra eu colar no app:\n#codigo | kcal | proteina | carbo | gordura`;
}

// Plano no formato que o 📥 Colar entende (ida e volta)
function dietPlanText(db, kitchenDb = null) {
  const slots = dietPlanSlots(db);
  // cada refeição de um dia só: sai com o dia em cima, igual se lê
  const single = slots.length > 0 && slots.every((s) => (s.days || []).length === 1);
  const block = (s) => {
    const menus = dietMenusOf(s);
    const lines = (items) => items.map((i) => {
      const x = dietItemInfo(db, i, kitchenDb);
      // número que ela não sabe fica de fora da linha: virar 0 seria inventar
      const macro = (v, unit) => (v === null ? "" : ` ${dietFormatNumber(v, 1)} ${unit}`);
      const macros = x.food && x.food.own && x.kcal !== null ? ` | ${Math.round(x.kcal)} kcal${macro(x.p, "p")}${macro(x.c, "c")}${macro(x.f, "g")}` : "";
      const amount = x.m === "g" ? `${dietFormatNumber(x.qty, 1)} ${x.food && x.food.unit === "ml" ? "ml" : "g"}` : dietMeasureText(x.m, x.qty, x.food);
      // produto com nome próprio (💪) sai com o nome do catálogo: o texto continua valendo quando ele trocar
      return `- ${(x.food && x.food.base) || x.n} | ${amount}${macros}`;
    }).join("\n");
    const items = menus.length > 1 ? menus.map((m, i) => `Prato ${i + 1}\n${lines(m)}`) : menus.map(lines);
    return `${s.time} | ${s.name} | ${single ? "" : `${dietDaysText(s.days).toLowerCase()} | `}${s.place}\n${items.join("\n")}`;
  };
  const parts = single
    ? DIET_WEEK.map((d) => [d, slots.filter((s) => s.days.includes(d))]).filter(([, list]) => list.length).map(([d, list]) => [DIET_DAY_LONG[d].toUpperCase(), ...list.map(block)].join("\n\n"))
    : slots.map(block);
  return `TOBA PLANO\n\n${parts.join("\n\n")}`;
}

/* 🔔 Trocou o plano ou a hora da refeição: o lembrete do APK (diet-<id>) vai junto com ela.
 * read(id) = lembrete guardado ou null. Devolve { clear: [ids], set: { id: lembrete } }.
 * Casa pelo id, senão pelo nome com um dia em comum; só toca nos dias da refeição.
 * Hora que a pessoa escolheu na mão fica. */
const DIET_REMIND_DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"]; // os códigos do TOBA_WEEK_DAYS, na ordem do getDay()
function dietReminderMoves(before, after, read) {
  const out = { clear: [], set: {} };
  before.forEach((old) => {
    const saved = read(old.id);
    if (!saved || !Array.isArray(saved.times) || !Array.isArray(saved.days)) return;
    const same = after.find((s) => s.id === old.id);
    if (!same) out.clear.push(old.id);
    (same ? [same] : after.filter((s) => dietNormalizeText(s.name) === dietNormalizeText(old.name))).forEach((s) => {
      const days = saved.days.filter((d) => (s.days || []).includes(DIET_REMIND_DAYS.indexOf(d)));
      if (!days.length) return;
      const times = saved.times.length === 1 && saved.times[0] === old.time ? [s.time] : saved.times;
      if (same && times[0] === saved.times[0] && days.length === saved.days.length) return; // nada mudou
      const was = out.set[s.id]; // sete cafés de um dia viraram um café de todo dia
      out.set[s.id] = was ? { ...was, days: [...new Set([...was.days, ...days])] } : { ...saved, times, days };
    });
  });
  return out;
}

function dietParseNumber(text) {
  const t = String(text || "").trim();
  const frac = { "½": 0.5, "¼": 0.25, "¾": 0.75 };
  const m = t.match(/^(\d+)?\s*([½¼¾])$/);
  if (m) return Number(m[1] || 0) + frac[m[2]];
  const slash = t.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  if (slash && Number(slash[3])) return Number(slash[1] || 0) + Number(slash[2]) / Number(slash[3]);
  // "1.200" = mil e duzentos; "1.5" e "1,5" = um e meio; "0.125" não é 125
  const n = Number(/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t.replace(",", "."));
  return t && Number.isFinite(n) ? n : null;
}

// "#k3f9 | 540 | 22 | 60 | 24"
function dietParseCounts(text) {
  const num = (v) => dietParseNumber(String(v === undefined ? "" : v).replace(/[^\d.,]/g, ""));
  return String(text || "").split(/\r?\n/).map((line) => {
    const cols = line.replace(/^[\s|>*`-]+/, "").split("|").map((c) => c.trim());
    const code = (cols[0] || "").match(/^[#[]\s*([a-z0-9]{4})\]?$/i);
    if (!code || cols.length < 2) return null;
    const kcal = num(cols[1]);
    if (kcal === null) return null;
    return { code: code[1].toLowerCase(), kcal, p: num(cols[2]), c: num(cols[3]), f: num(cols[4]) };
  }).filter(Boolean);
}

function dietParseDays(text) {
  const t = dietNormalizeText(text);
  if (!t || /todo|todos|diario/.test(t)) return [0, 1, 2, 3, 4, 5, 6];
  if (/fim de semana|fds/.test(t)) return [0, 6];
  if (/dia de semana|dias uteis|semana/.test(t)) return [1, 2, 3, 4, 5];
  const index = (w) => ["dom", "seg", "ter", "qua", "qui", "sex", "sab"].indexOf(w.slice(0, 3));
  const range = t.match(/^([a-z]+)(?: feira)? (?:a|ate) ([a-z]+)/);
  if (range && index(range[1]) >= 0 && index(range[2]) >= 0) {
    const out = [];
    let d = index(range[1]);
    while (out.length < 7) {
      out.push(d);
      if (d === index(range[2])) break;
      d = (d + 1) % 7;
    }
    return out.sort((a, b) => a - b);
  }
  return [...new Set(t.split(" ").map(index).filter((i) => i >= 0))].sort((a, b) => a - b);
}

// 📅 Linha só com o dia ("SEGUNDA", "Terça-feira:", "seg a sex"): vale pras refeições de baixo
function dietDayHeader(line) {
  const words = dietNormalizeText(line).split(" ").filter(Boolean);
  const known = /^(dom(ingo)?|seg(unda)?|ter(ca)?|qua(rta)?|qui(nta)?|sex(ta)?|sab(ado)?|feira|a|ate|e|todos?|os|dias?|fim|de|semana|fds)$/;
  if (!words.length || line.includes("|") || !words.every((w) => known.test(w))) return null;
  const days = dietParseDays(line);
  return days.length ? days : null;
}

/* 🍒 As comidas da pessoa que aparecem nas listas (v3.41): as que ela criou e as que
 * chegaram pelo 📥 Colar. Cada texto colado cria a comida de novo (a anotação guarda a
 * dela), então nome repetido aparece uma vez só: a criada ou editada > a do catálogo > a
 * última colada. to = { ref guardado: ref que aparece }, pra contar as repetidas juntas.
 * Colada antes da v3.41 não tem paste: é a gone, sem medida, que tá em alguma anotação. */
let dietCatalogNames = null; // nome ou apelido sem acento -> "f:id"
function dietOwnFoods(db) {
  const foods = dietListOf(db, "foods").filter(Boolean);
  const mine = foods.filter((f) => !f.gone);
  const to = {};
  const byName = {};
  mine.forEach((f) => { to[`u:${f.id}`] = `u:${f.id}`; byName[dietNormalizeText(f.name)] = `u:${f.id}`; });
  const hidden = foods.filter((f) => f.gone && !f.del && (f.paste || !Object.keys(f.m || {}).length));
  if (!hidden.length) return { foods: mine, to };
  if (!dietCatalogNames) {
    dietCatalogNames = {};
    Object.entries(DIET_FOODS).forEach(([id, f]) => [f.name, ...(f.aka || "").split(",")].map(dietNormalizeText).filter(Boolean).forEach((n) => { dietCatalogNames[n] = dietCatalogNames[n] || `f:${id}`; }));
  }
  const eaten = hidden.every((f) => f.paste) ? null : new Set(dietListOf(db, "log").flatMap((l) => (Array.isArray(l && l.items) ? l.items : []).map((i) => i && i.ref)));
  const pasted = [];
  hidden.filter((f) => f.paste || eaten.has(`u:${f.id}`)).reverse().forEach((f) => {
    const name = dietNormalizeText(f.name);
    if (!byName[name]) {
      byName[name] = dietCatalogNames[name] || `u:${f.id}`;
      if (!dietCatalogNames[name]) pasted.push(f);
    }
    to[`u:${f.id}`] = byName[name];
  });
  return { foods: [...mine, ...pasted], to };
}

// Tira das listas a comida e as coladas de mesmo nome. Nada sai do banco: a anotação e o plano ainda acham
function dietForgetFood(db, food) {
  const name = dietNormalizeText(food.name);
  dietListOf(db, "foods").forEach((f) => { if (f === food || (f.gone && dietNormalizeText(f.name) === name)) { f.gone = true; f.del = true; } });
}

// Toda comida que dá pra achar pelo nome
function dietAllRefs(db, kitchenDb = null) {
  const refs = [...dietOwnFoods(db).foods.map((f) => `u:${f.id}`), ...Object.keys(DIET_FOODS).map((id) => `f:${id}`)];
  if (typeof KITCHEN_RECIPES !== "undefined") refs.push(...KITCHEN_RECIPES.map((r) => `k:${r.id}`));
  if (typeof KITCHEN_ICE_RECIPES !== "undefined") refs.push(...[...kitchenIcesOf(kitchenDb), ...KITCHEN_ICE_RECIPES].map((r) => `i:${r.id}`));
  return refs;
}

function dietSearch(db, query, kitchenDb = null) {
  const words = dietNormalizeText(query).split(" ").filter(Boolean);
  if (!words.length) return [];
  const q = words.join(" ");
  return dietAllRefs(db, kitchenDb).map((ref) => dietFood(db, ref, kitchenDb)).filter(Boolean).map((food) => {
    const name = dietNormalizeText(food.name);
    const akas = food.aka.split(",").map(dietNormalizeText).filter(Boolean);
    const all = ` ${name} ${akas.join(" ")}`;
    if (!words.every((w) => all.includes(` ${w}`))) return null;
    const score = name === q ? 0 : akas.includes(q) ? 1 : name.startsWith(q) ? 2 : 3;
    return { food, score, len: name.length };
  }).filter(Boolean).sort((a, b) => a.score - b.score || a.len - b.len).map((x) => x.food);
}

// Só nome igual (ou apelido): no plano colado, palpite errado seria conta errada
function dietFindExact(db, name, kitchenDb = null) {
  const q = dietNormalizeText(name);
  return dietSearch(db, name, kitchenDb).find((f) => dietNormalizeText(f.name) === q || f.aka.split(",").map(dietNormalizeText).includes(q)) || null;
}

// Parecida, só pra sugerir no aviso: a que bate em mais palavras
function dietFindNear(db, name, kitchenDb = null) {
  const hits = {};
  dietNormalizeText(name).split(" ").filter((w) => w.length > 3).forEach((w) => {
    dietSearch(db, w, kitchenDb).forEach((food, i) => {
      hits[food.ref] = hits[food.ref] || { food, n: 0, i };
      hits[food.ref].n += 1;
    });
  });
  const best = Object.values(hits).sort((a, b) => b.n - a.n || a.i - b.i)[0];
  return best ? best.food : null;
}

function dietParseAmount(text) {
  const m = String(text || "").trim().replace(/^≈\s*/, "").match(/^((?:\d+\s+)?\d+\/\d+|\d+\s*[½¼¾]|[½¼¾]|\d+(?:[.,]\d+)*)\s*(.*)$/);
  if (!m) return null;
  const qty = dietParseNumber(m[1]);
  if (!(qty > 0)) return null;
  const word = dietNormalizeText(m[2]);
  if (/^(g|gr|gramas?|ml)$/.test(word)) return { qty, m: "g" };
  if (/^(porcao|porcoes)$/.test(word)) return { qty, m: "porcao" };
  if (!word) return { qty, m: "un" };
  const key = Object.keys(DIET_MEASURES).find((k) => {
    const x = DIET_MEASURES[k];
    return [x.one, x.many, x.short, ...x.aka.split(",")].map(dietNormalizeText).filter(Boolean).includes(word);
  });
  return key ? { qty, m: key } : null;
}

/* Lê o plano colado. Não grava nada: devolve { slots, foods, errors } pra
 * mostrar a prévia. foods = comidas novas (linha que trouxe as calorias). */
function dietParsePlan(db, text, kitchenDb = null) {
  const slots = [];
  const foods = [];
  const errors = [];
  let slot = null;
  const found = {};
  let headDays = null;
  const isPlace = (v) => /^(em |no |na )?(casa|tramp|trab|serv)/i.test(v || "");
  String(text || "").split(/\r?\n/).forEach((raw) => {
    const line = raw.replace(/\*\*|`/g, "").trim();
    if (!line) return;
    const dayLine = dietDayHeader(line);
    if (dayLine) { headDays = dayLine; slot = null; return; }
    const head = line.match(/^(\d{1,2})[:h](\d{2})?\s*\|\s*(.+)$/i);
    if (head && Number(head[1]) < 24 && Number(head[2] || 0) < 60) {
      const cols = head[3].split("|").map((c) => c.trim());
      if (isPlace(cols[1])) cols.splice(1, 0, ""); // "06:20 | Café | casa": o dia veio na linha de cima
      const days = cols[1] || !headDays ? dietParseDays(cols[1]) : [...headDays];
      slot = { time: `${head[1].padStart(2, "0")}:${head[2] || "00"}`, name: cols[0].slice(0, 40), days, place: /tramp|trab|serv/i.test(cols[2] || "") ? "trampo" : "casa", menus: [[]] };
      if (!days.length) errors.push(`Não entendi os dias: "${line}"`);
      slots.push(slot);
      return;
    }
    // 🔄 "Prato 2" (ou "ou" sozinho) dentro da refeição: dali pra baixo é outra opção
    if (slot && /^(?:(?:prato|op[cç][aã]o)\s*\d+\b.*|ou:?)$/i.test(line)) {
      if (!slot.menus[slot.menus.length - 1].length) return;
      slot.menus.push([]);
      if (slot.menus.length === DIET_MENUS_MAX + 1) errors.push(`${slot.name}: só cabem ${DIET_MENUS_MAX} pratos, o resto ficou de fora`);
      return;
    }
    if (!/^[-•*]/.test(line)) return;
    const cols = line.replace(/^[-•*]\s*/, "").split("|").map((c) => c.trim());
    if (!slot) { errors.push(`Comida sem horário em cima: "${cols[0]}"`); return; }
    const amount = dietParseAmount(cols[1]);
    if (!amount) { errors.push(`Não entendi a quantidade de "${cols[0]}"`); return; }
    const macros = cols[2] ? dietParseMacros(cols[2]) : null;
    // a mesma comida aparece todo dia no plano: procura uma vez só
    const known = dietNormalizeText(cols[0]);
    // as coladas do "comi" só valem aqui se a linha veio sem caloria
    const mine = [...dietListOf(db, "foods").filter((f) => f && (!macros || !f.gone)), ...foods];
    let food = found[known] || dietFindExact({ ...(db || {}), foods: mine }, cols[0], kitchenDb);
    if (!food && macros) {
      const own = dietFoodFromMacros(cols[0], amount, macros);
      foods.push(own);
      food = dietFood({ foods }, `u:${own.id}`);
    }
    if (food) found[known] = food;
    if (!food) {
      const near = dietFindNear(db, cols[0], kitchenDb);
      errors.push(`Não conheço "${cols[0]}".${near ? ` Seria "${near.name}"?` : ""} Troca o nome ou põe as calorias na linha`);
      return;
    }
    let m = amount.m;
    if (food.unit === "por") m = "por";
    else if (food.unit === "un") m = "un";
    else if (m !== "g" && !food.m[m]) { errors.push(`"${food.name}" não tem a medida "${cols[1]}": usa gramas`); return; }
    if ((food.unit === "por" || food.unit === "un") && amount.m === "g") { errors.push(`"${food.name}" é por ${food.unit === "un" ? "unidade" : food.portion}, não por grama`); return; }
    slot.menus[slot.menus.length - 1].push({ ref: food.ref, qty: amount.qty, m });
  });
  const ready = slots.map(({ menus, ...s }) => {
    const [items = [], ...rest] = menus.filter((m) => m.length).slice(0, DIET_MENUS_MAX);
    return { ...s, items, alts: rest.map((x) => ({ items: x })) };
  });
  return { slots: ready.filter((s) => s.items.length && s.days.length), foods, errors };
}

function dietParseMacros(text) {
  const t = String(text).toLowerCase();
  const get = (re) => { const m = t.match(re); return m ? dietParseNumber(m[1]) : null; };
  const kcal = get(/([\d.,]+)\s*(?:kcal|cal)/);
  if (kcal === null) return null;
  return { kcal, p: get(/([\d.,]+)\s*(?:g\s*)?p(?:rot[a-zí]*)?\b/), c: get(/([\d.,]+)\s*(?:g\s*)?c(?:arb[a-z]*)?\b/), f: get(/([\d.,]+)\s*(?:g\s*(?:de\s*)?)?(?:gord[a-z]*|g)\s*$/) };
}

let dietFoodSeq = 0;
/* 📸 O que a pessoa comeu, vindo do 📥 Colar (v2.64):
 *   COMI | 28/12 | 11:30 | Almoço
 *   - Strogonoff de frango | 150 g | 260 kcal 20 p 6 c 17 g
 *   - Salada | 1 prato | alface, tomate
 * Data (dd/mm, hoje, ontem), hora e nome em qualquer ordem, todos opcionais.
 * Com kcal na linha vale o número da linha: a comida entra em foods com
 * gone + paste: a anotação fica com a dela, e as listas mostram uma por nome (dietOwnFoods). */
const dietIsEatenHead = (line) => /^[^\p{L}\d]*comi\s*(\||:?$)/iu.test(line);

function dietParseEaten(db, text, today, kitchenDb = null) {
  const meals = [];
  const foods = [];
  const errors = [];
  let meal = null;
  String(text || "").split(/\r?\n/).forEach((raw) => {
    const line = raw.replace(/\*\*|`/g, "").trim();
    if (!line) return;
    if (dietIsEatenHead(line)) {
      meal = { date: today, time: "", name: "", items: [] };
      line.split("|").slice(1).map((c) => c.trim()).filter(Boolean).forEach((col) => {
        const day = col.match(/^(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?$/);
        const hour = col.match(/^(\d{1,2})[:h](\d{2})?$/i);
        if (day) {
          // sem ano: é a última vez que esse dia passou
          const iso = (y) => `${y}-${day[2].padStart(2, "0")}-${day[1].padStart(2, "0")}`;
          const year = Number(today.slice(0, 4));
          const date = [iso(year), iso(year - 1)].find((d) => d <= today && dietDayNumber(today) - dietDayNumber(d) <= 60);
          if (date && toIsoDate(new Date(`${date}T12:00:00`)) === date) meal.date = date;
          else { errors.push(`Não dá pra anotar no dia ${col}`); meal.bad = true; }
        } else if (hour && Number(hour[1]) < 24 && Number(hour[2] || 0) < 60) meal.time = `${hour[1].padStart(2, "0")}:${hour[2] || "00"}`;
        else if (/^hoje$/i.test(col)) meal.date = today;
        else if (/^ontem$/i.test(col)) meal.date = tobaAddDays(today, -1);
        else if (!meal.name) meal.name = col.slice(0, 40);
      });
      meals.push(meal);
      return;
    }
    // o chat às vezes come o tracinho da lista: com "|" é comida do mesmo jeito
    if (!meal || !line.includes("|")) return;
    const cols = line.replace(/^[-•*]\s*/, "").split("|").map((c) => c.trim());
    const amount = dietParseAmount(cols[1]);
    if (!amount) { errors.push(`Não entendi a quantidade de "${cols[0]}"`); return; }
    const macros = cols[2] ? dietParseMacros(cols[2]) : null;
    if (macros) {
      if (macros.kcal === 0) ["p", "c", "f"].forEach((k) => { if (macros[k] === null) macros[k] = 0; });
      const own = { ...dietFoodFromMacros(cols[0], amount, macros), gone: true, paste: true };
      foods.push(own);
      meal.items.push({ ref: `u:${own.id}`, qty: amount.qty, m: own.u === "g" ? "g" : "un" });
      return;
    }
    const food = dietFindExact(db, cols[0], kitchenDb);
    if (!food) { errors.push(`Não conheço "${cols[0]}". Faltou a caloria na linha`); return; }
    const each = food.unit === "por" || food.unit === "un";
    if (each ? amount.m === "g" : amount.m !== "g" && !food.m[amount.m]) { errors.push(`"${food.name}" não tem a medida "${cols[1]}"`); return; }
    const item = { ref: food.ref, qty: amount.qty, m: each ? food.unit : amount.m };
    if (food.ref === DIET_SALAD_REF && cols[2]) {
      const salad = dietParseSalad(`SALADA | ${cols[2]}`);
      if (salad.ids.length) item.sal = salad.ids;
      if (salad.unknown.length) errors.push(`Não tenho pra salada: ${salad.unknown.join(", ")}`);
    }
    meal.items.push(item);
  });
  return { meals: meals.filter((x) => x.items.length && !x.bad), foods, errors };
}

/* Comida que veio no texto do Cloba nasce com 🍽️: acha um desenho pelo nome, só pra mostrar.
 * Ordem importa: a comida principal do nome vem antes ("suco de laranja" é suco). */
const DIET_EMOJI_RULES = [
  [/\bsuco|vitamina de/, "🧃"], [/refri|coca|guarana|soda|energetico/, "🥤"], [/cafe|cappuccino|expresso/, "☕"], [/\bcha\b|mate/, "🍵"],
  [/cerveja|chopp?/, "🍺"], [/vinho/, "🍷"], [/yopro|iogurte|leite|whey|shake/, "🥛"], [/sorvete|picole|acai/, "🍨"], [/brigadeiro|chocolate|bombom/, "🍫"],
  [/bolo|torta|chocotone|panetone/, "🍰"], [/cookie|biscoito|bolacha/, "🍪"], [/pudim|doce|mousse/, "🍮"], [/pizza|esfiha/, "🍕"], [/hamburg|\bx[ -]/, "🍔"], [/hot ?dog|cachorro.quente/, "🌭"],
  [/coxinha|pastel|kibe|quibe|empada|salgad/, "🥟"], [/batata frita|fritas/, "🍟"], [/strogonoff|estrogonofe|curry|escondidinho/, "🍛"], [/sushi|temaki|sashimi/, "🍣"],
  [/macarrao|lasanha|espaguete|nhoque|massa/, "🍝"], [/sopa|caldo|canja/, "🍲"], [/frango|peru\b/, "🍗"], [/peixe|tilapia|salmao|atum|sardinha/, "🐟"], [/camarao/, "🍤"],
  [/bacon|linguica|calabresa|salsicha|presunto/, "🥓"], [/carne|bife|patinho|alcatra|picanha|costela|churrasco|porco|lombo/, "🥩"], [/ovo|omelete/, "🍳"], [/queijo|requeijao/, "🧀"],
  [/feijao|lentilha|grao.de.bico/, "🫘"], [/arroz|risoto/, "🍚"], [/farofa|cuscuz|aveia|granola/, "🥣"], [/pao|torrada/, "🍞"], [/tapioca|panqueca|crepe/, "🫓"], [/batata|mandioca|pure/, "🥔"],
  [/salada|alface|couve|rucula/, "🥗"], [/lichia|cereja|acerola/, "🍒"], [/banana/, "🍌"], [/\bmaca\b/, "🍎"], [/uva/, "🍇"], [/morango/, "🍓"], [/laranja|mexerica|tangerina/, "🍊"],
  [/manga/, "🥭"], [/abacaxi/, "🍍"], [/melancia/, "🍉"], [/melao|mamao/, "🍈"], [/\bpera\b/, "🍐"], [/pessego|ameixa/, "🍑"], [/kiwi/, "🥝"], [/abacate/, "🥑"], [/castanha|amendoim|\bnoz/, "🥜"],
  [/azeite|oleo/, "🫒"], [/agua/, "💧"],
];

function dietEmoji(emoji, name) {
  if (emoji && emoji !== "🍽️") return emoji;
  const text = dietNormalizeText(name);
  const rule = DIET_EMOJI_RULES.find(([re]) => re.test(text));
  return rule ? rule[1] : emoji || "";
}

function dietNewFoodId() {
  dietFoodSeq += 1;
  return `f-${Date.now()}-${dietFoodSeq}${Math.random().toString(36).slice(2, 6)}`;
}

function dietFoodFromMacros(name, amount, x) {
  const byWeight = amount.m === "g";
  const per = (v) => (v === null ? null : Math.round((v / amount.qty) * (byWeight ? 100 : 1) * 10) / 10);
  return { id: dietNewFoodId(), name: name.slice(0, 60), emoji: "🍽️", cat: "extra", u: byWeight ? "g" : "un", kcal: per(x.kcal), p: per(x.p), c: per(x.c), f: per(x.f), m: {} };
}

/* ---------------------------------------------------------------------
 * 📱 Refeição marcada no Toba Launcher (v2.82, APK 4.3). Mesmo caminho do "✅ Feito"
 * da rotina (routineAbsorbNativeDone): a fila mora no APK e só sai de lá depois de gravada.
 * EXCEÇÃO QUE GRAVA no TOBA_DIET_DB fora do diet-core.js (portal e Raio-X).
 * ------------------------------------------------------------------- */
const DIET_NATIVE_KEEP_DAYS = 7; // refeição que não aparece no plano (nuvem ainda descendo) espera até isso

// Regra pura: põe a fila no banco recebido. Devolve { added, ack: ["slotId|data"] }
function dietApplyNativeBites(db, list, kitchenDb = null, now = Date.now()) {
  const out = { added: 0, ack: [] };
  const today = toIsoDate(new Date(now));
  list.forEach((b) => {
    const key = `${b.slotId}|${b.date}`;
    const row = dietDay(db, b.date, { today, kitchenDb }).slots.find((s) => String(s.slot.id) === String(b.slotId));
    if (!row) {
      if (tobaAddDays(b.date, DIET_NATIVE_KEEP_DAYS) < today) out.ack.push(key);
      return;
    }
    out.ack.push(key);
    if (row.entry || !row.slot.items.length) return; // já anotada (ou saiu do plano): o que tá no banco manda
    if (!Array.isArray(db.log)) db.log = [];
    db.log.push({ id: `l-${now}-${Math.random().toString(36).slice(2, 6).padEnd(4, "0")}`, date: b.date, at: Number(b.at) || now, time: row.slot.time, slotId: row.slot.id, status: "ok", name: row.slot.name, ...dietSnapshot(db, row.slot.items, kitchenDb) });
    dietFreezeInto(db, b.date);
    out.added += 1;
  });
  return out;
}

function dietAbsorbNative() {
  if (typeof TOBA_NATIVE === "undefined" || !TOBA_NATIVE || typeof TOBA_NATIVE.launcherBites !== "function") return 0;
  const read = (key) => {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "null");
      return v && typeof v === "object" && !Array.isArray(v) ? v : null;
    } catch (err) {
      return null;
    }
  };
  let list = [];
  try {
    list = JSON.parse(TOBA_NATIVE.launcherBites() || "[]").filter((b) => b && b.slotId && dietIsIso(b.date));
  } catch (err) {
    return 0;
  }
  if (!list.length) return 0;
  const kitchenDb = read("TOBA_KITCHEN_DB");
  let result;
  if (typeof dietDb !== "undefined" && typeof saveDietDb === "function") {
    if (!isDietDbLoaded) return 0;
    result = dietApplyNativeBites(dietDb, list, kitchenDb);
    if (result.added && !saveDietDb({ silent: true })) return 0;
  } else {
    const db = read("TOBA_DIET_DB"); // sem banco ou ilegível: não grava nem tira nada da fila
    if (!db || !db.plan) return 0;
    result = dietApplyNativeBites(db, list, kitchenDb);
    if (result.added && !tobaStoreDb("TOBA_DIET_DB", "TOBA_DIET_DB_AUTO_BACKUP", JSON.stringify(db))) return 0;
  }
  if (result.ack.length) TOBA_NATIVE.launcherBitesDone(JSON.stringify(result.ack));
  return result.added;
}

dietAbsorbNative();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") dietAbsorbNative();
});
