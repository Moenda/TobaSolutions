/* =====================================================================
 * Toba Kitchen · núcleo do app (desde v1.43)
 * - Depende de ../assets/toba-common.js e de kitchen-recipes.js (catálogo).
 * - Banco único no localStorage: "TOBA_KITCHEN_DB". Depois de publicado,
 *   NUNCA mude a chave nem renomeie campos (ver CLAUDE.md, seção 3.11).
 * - As receitas NÃO ficam no banco (moram no catálogo); aqui só os ids.
 * - Cada página define onKitchenDataReplaced() para redesenhar a tela
 *   depois de importar backup ou apagar tudo.
 * ===================================================================== */
const KITCHEN_KEY = "TOBA_KITCHEN_DB";
const KITCHEN_BACKUP_KEY = "TOBA_KITCHEN_DB_AUTO_BACKUP";

const KITCHEN_RECENT_MAX = 24; // digitados no Outros lembrados como chip

// Trava: fica false se o banco salvo estiver ilegível, para não sobrescrever.
let isKitchenDbLoaded = false;

function createEmptyKitchenDb() {
  return {
    version: 1,
    cooked: [], // [{ id: "c-<ts>-<rand4>", recipeId, date: "AAAA-MM-DD", doneAt: ms, servings, planId?, improvised? }]
    //            improvised: [id do ingrediente] que faltou e você fez mesmo assim (conquista "Gambiarra gourmet")
    pantry: [], // [ids de ingrediente] marcados em "O que tem aí?"
    plan: [], // [{ id: "p-<ts>-<rand4>", date: "AAAA-MM-DD", recipeId, meal, servings }]
    //            v3.11: "outra coisa" (Fora, Sobra...) = { id, date, meal, name, emoji, servings: 1, done? }, sem recipeId
    shopping: {}, // { "<segunda AAAA-MM-DD>": { checked: [ids de ingrediente] } }
    extras: [], // v1.53: itens escolhidos da lista [{ id: "x-<ts>-<rand4>", itemId?, name, aisle, qty, checked, addedAt }] (sem itemId = digitado no Outros)
    extrasRecent: [], // v1.53: digitados no Outros que saíram da lista [{ name, aisle }] (seguem como chip; até 24)
    aisleOrder: [], // v3.14: corredores na ordem do mercado da pessoa [keys de KITCHEN_AISLES] (vazio = a de sempre)
    lastTrip: null, // v3.14: última compra fechada { at: ms, monday, keys: [ids de ingrediente já comprados nessa semana], items: [{ itemId?, name, aisle, qty }] } (🔁 Repetir)
    shopEdits: {}, // v3.28: nome, corredor e emoji mudados pela pessoa { "<id do catálogo>" | "n:<nome digitado>": { name?, aisle?, emoji? } }
    teas: [], // v1.96: blends de chá [{ id: "t-<ts>-<rand4>", name, emoji, purpose, parts: [{ herb?, name?, parts }], howTo, jar?, createdAt, updatedAt }]
    teaBrews: [], // v1.96: xícaras tomadas [{ id: "b-<ts>-<rand4>", teaId, date: "AAAA-MM-DD", doneAt: ms }]
    ices: [], // v2.18: potes de sorvete montados [{ id: "m-<ts>-<rand4>", name, emoji, program, items: [{ ing, qty }], createdAt, updatedAt }]
    icePints: [], // v2.18: potes congelados/comidos [{ id: "s-<ts>-<rand4>", iceId, size: "std"|"xl", frozenAt: ms|0, eatenAt: ms|0, date: "AAAA-MM-DD"|"" }]
    iceLabels: {}, // v2.18: rótulo do usuário { "<id do ingrediente>": { kcal, p, c, f } } (vazio = rótulo médio)
    iceSize: "std", // v2.18: tamanho do pote da CREAMi ("std" 470 ml | "xl" Deluxe 710 ml)
    iceMilk: "liquido", // v2.33: leite dos sorvetes ("liquido" | "po" pó + água | "cremoso" mais pó, menos água)
  };
}

// "Migração": todo campo novo ganha default AQUI (load e import passam por ela).
function normalizeKitchenDb(db) {
  const base = createEmptyKitchenDb();
  const out = { ...base, ...(db && typeof db === "object" && !Array.isArray(db) ? db : {}) };
  out.cooked = Array.isArray(out.cooked) ? out.cooked.filter((c) => c && typeof c === "object") : [];
  out.pantry = Array.isArray(out.pantry) ? out.pantry.map(String) : [];
  out.plan = Array.isArray(out.plan) ? out.plan.filter((p) => p && typeof p === "object") : [];
  out.shopping = out.shopping && typeof out.shopping === "object" && !Array.isArray(out.shopping) ? out.shopping : {};
  out.plan.forEach((p) => {
    if (!(Number(p.servings) > 0)) p.servings = (kitchenRecipe(p.recipeId) || { servings: 1 }).servings;
  });
  // v1.53: bancos antigos não têm os avulsos (entrada sem nome não aparece, mas não é apagada)
  out.extras = Array.isArray(out.extras) ? out.extras.filter((x) => x && typeof x === "object") : [];
  out.extras.forEach((x) => {
    x.id = x.id ? String(x.id) : kitchenNewId("x");
    x.name = String(x.name || "");
    if (!x.aisle) x.aisle = "outros";
    x.qty = String(x.qty || "");
    x.checked = x.checked === true;
  });
  out.extrasRecent = Array.isArray(out.extrasRecent)
    ? out.extrasRecent.filter((r) => r && typeof r === "object" && String(r.name || "").trim()).slice(0, KITCHEN_RECENT_MAX)
    : [];
  // v3.14: ordem dos corredores e última compra (bancos antigos não têm)
  out.aisleOrder = Array.isArray(out.aisleOrder) ? out.aisleOrder.map(String) : [];
  out.lastTrip = out.lastTrip && typeof out.lastTrip === "object" && !Array.isArray(out.lastTrip) ? out.lastTrip : null;
  if (out.lastTrip) {
    out.lastTrip.keys = Array.isArray(out.lastTrip.keys) ? out.lastTrip.keys.map(String) : [];
    out.lastTrip.items = Array.isArray(out.lastTrip.items) ? out.lastTrip.items.filter((x) => x && typeof x === "object" && String(x.name || "").trim()) : [];
  }
  out.shopEdits = out.shopEdits && typeof out.shopEdits === "object" && !Array.isArray(out.shopEdits) ? out.shopEdits : {}; // v3.28
  // v1.96: chás (bancos antigos não têm; parte sem número vira 1, sem nome nem erva sai da tela mas fica gravada)
  out.teas = Array.isArray(out.teas) ? out.teas.filter((t) => t && typeof t === "object") : [];
  out.teas.forEach((t) => {
    t.id = t.id ? String(t.id) : kitchenNewId("t");
    t.name = String(t.name || "");
    t.emoji = String(t.emoji || "🍵");
    t.purpose = String(t.purpose || "");
    t.howTo = String(t.howTo || "");
    t.parts = Array.isArray(t.parts) ? t.parts.filter((p) => p && typeof p === "object") : [];
    t.parts.forEach((p) => {
      if (!(Number(p.parts) > 0)) p.parts = 1;
    });
  });
  out.teaBrews = Array.isArray(out.teaBrews) ? out.teaBrews.filter((b) => b && typeof b === "object" && b.teaId) : [];
  // v2.18: sorvetes (bancos antigos não têm; entrada estranha sai da tela mas o que dá pra ler fica)
  out.ices = Array.isArray(out.ices) ? out.ices.filter((r) => r && typeof r === "object") : [];
  out.ices.forEach((r) => {
    r.id = r.id ? String(r.id) : kitchenNewId("m");
    r.name = String(r.name || "");
    r.emoji = String(r.emoji || "🍦");
    r.program = String(r.program || "lite");
    r.items = Array.isArray(r.items) ? r.items.filter((i) => i && typeof i === "object" && i.ing) : [];
    r.items.forEach((i) => {
      i.ing = String(i.ing);
      i.qty = i.qty === null || i.qty === undefined || i.qty === "" ? null : Number(i.qty) || null;
    });
  });
  out.icePints = Array.isArray(out.icePints) ? out.icePints.filter((p) => p && typeof p === "object" && p.iceId) : [];
  out.icePints.forEach((p) => {
    p.id = p.id ? String(p.id) : kitchenNewId("s");
    p.iceId = String(p.iceId);
    p.size = p.size === "xl" ? "xl" : "std";
    p.frozenAt = Number(p.frozenAt) || 0;
    p.eatenAt = Number(p.eatenAt) || 0;
    p.date = String(p.date || "");
  });
  out.iceLabels = out.iceLabels && typeof out.iceLabels === "object" && !Array.isArray(out.iceLabels) ? out.iceLabels : {};
  out.iceSize = out.iceSize === "xl" ? "xl" : "std";
  out.iceMilk = ["po", "cremoso"].includes(out.iceMilk) ? out.iceMilk : "liquido"; // v2.33
  Object.values(out.shopping).forEach((week) => {
    if (week && typeof week === "object" && !Array.isArray(week.checked)) week.checked = [];
  });
  return out;
}

// v3.30: o guarda-banco (toba-common) junta o que outra tela gravou no meio
function openKitchenDb(raw, db) {
  tobaDbOpen(KITCHEN_KEY, raw, db, { normalize: normalizeKitchenDb, sets: ["pantry", "extrasRecent", "shopping.*.checked"] });
  return db;
}

function loadKitchenDb() {
  const raw = localStorage.getItem(KITCHEN_KEY);
  if (!raw) {
    isKitchenDbLoaded = true;
    return openKitchenDb(null, createEmptyKitchenDb());
  }
  try {
    const db = normalizeKitchenDb(JSON.parse(raw));
    isKitchenDbLoaded = true;
    return openKitchenDb(raw, db);
  } catch (err) {
    console.error("Banco do Kitchen ilegível; gravação travada.", err);
    isKitchenDbLoaded = false; // v3.11: vale também quando relê com a página aberta
    return createEmptyKitchenDb();
  }
}

let kitchenDb = loadKitchenDb();

function saveKitchenDb(options = {}) {
  if (!isKitchenDbLoaded) {
    showPageMessage("Os dados salvos do Kitchen estão ilegíveis, então nada foi gravado por cima. Restaure um backup em ⚙️.", { title: "Dados protegidos", icon: "🛡️" });
    return false;
  }
  // v2.20: a cópia de segurança é "se der, deu" (tobaStoreDb no toba-common):
  // se ela não couber, o banco de verdade é gravado mesmo assim
  if (!tobaDbWrite(KITCHEN_KEY, KITCHEN_BACKUP_KEY, kitchenDb, options)) {
    showPageMessage("A memória do navegador encheu e isso não foi salvo. Baixe um backup e libere espaço.", { title: "Não salvou", icon: "💾" });
    return false;
  }
  if (!options.silent) tobaSaved();
  return true;
}

/* v3.11: mudança no banco com volta atrás. Não gravou = tudo como estava, devolve false. */
function kitchenCommit(change) {
  const before = JSON.stringify(kitchenDb);
  change(kitchenDb);
  if (saveKitchenDb({ silent: true })) return true;
  kitchenDb = JSON.parse(before);
  return false;
}

function kitchenNewId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

/* Contador: "fiz essa receita". Volta a entrada gravada (ou null). */
function kitchenMarkCooked(recipeId, options = {}) {
  const recipe = kitchenRecipe(recipeId);
  if (!recipe) return null;
  const entry = {
    id: kitchenNewId("c"),
    recipeId: recipe.id,
    date: toIsoDate(),
    doneAt: Date.now(),
    servings: Number(options.servings) || recipe.servings,
  };
  if (options.planId) entry.planId = String(options.planId);
  // v3.11: marcou hoje o que era de um dia que já passou = conta no dia certo (meio-dia, sem hora inventada de madrugada)
  if (options.date && options.date < entry.date) {
    entry.date = options.date;
    entry.doneAt = new Date(`${options.date}T12:00:00`).getTime();
  }
  if (Array.isArray(options.improvised) && options.improvised.length) entry.improvised = options.improvised.map(String);
  kitchenDb.cooked.push(entry);
  if (!saveKitchenDb({ silent: true })) {
    kitchenDb.cooked.pop();
    return null;
  }
  return entry;
}

/* Antes de contar: pelo 🧺, faltou exatamente 1 ingrediente? Pergunta se fez
 * sem ele (vale a conquista "Gambiarra gourmet"). Devolve [id] ou []. */
async function kitchenAskImprovised(recipe) {
  const missing = kitchenOneMissing(kitchenDb, recipe);
  if (!missing) return [];
  const info = kitchenIngredient(missing);
  const yes = await showPageMessage(`Pelo seu 🧺 faltava ${info.art || "o"} ${info.name.toLowerCase()} ${info.emoji}. Fez sem mesmo? 😂`, {
    title: "Gambiarra detectada", icon: "🩹", confirm: true, danger: false, confirmLabel: "Fiz sem! 🩹", cancelLabel: "Não, eu tinha",
  });
  return yes ? [missing] : [];
}

// Depois de contar uma receita: o Perfil do jogador confere as conquistas da cozinha
function kitchenPlayerCheck() {
  if (typeof tobaPlayerCheck === "function") tobaPlayerCheck({ reason: "Rango no capricho 🍳" });
}

function kitchenUndoCooked(id) {
  const before = kitchenDb.cooked.length;
  kitchenDb.cooked = kitchenDb.cooked.filter((c) => String(c.id) !== String(id));
  if (kitchenDb.cooked.length === before) return false;
  return saveKitchenDb();
}

// Frase do contador depois de fazer uma receita
function kitchenCookedQuip(count) {
  if (count === 1) return "Primeira vez dessa! Já é chef de respeito. 👨‍🍳";
  if (count === 5) return "5 vezes! Essa já é receita da casa. 🏠";
  if (count === 10) return "10 vezes?! Abre um restaurante logo. 🍽️";
  return `Essa já saiu ${count} vezes. Nunca foi sorte. 🙏`;
}

function onKitchenDataReplaced() {}

/* Backup do app (objeto do banco puro; não confundir com o backup geral) */
function exportKitchenBackup() {
  tobaDownloadJson(kitchenDb, `toba_kitchen_backup_${toIsoDate()}.json`);
}

async function importKitchenBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
    if (!data || typeof data !== "object" || !Array.isArray(data.cooked) || !Array.isArray(data.plan)) throw new Error("Não é backup do Kitchen");
  } catch (err) {
    showPageMessage("Esse arquivo não é um backup do Toba Kitchen.", { title: "Arquivo inválido", icon: "🤨" });
    return;
  }
  const before = kitchenDb;
  const wasLoaded = isKitchenDbLoaded;
  kitchenDb = normalizeKitchenDb(data);
  isKitchenDbLoaded = true;
  if (!saveKitchenDb({ silent: true, replace: true })) { // v3.11: não coube = não diz que restaurou
    kitchenDb = before;
    isKitchenDbLoaded = wasLoaded;
    return;
  }
  closeDataModal();
  onKitchenDataReplaced();
  showPageMessage("Backup restaurado!", { title: "Tudo de volta", icon: "✅" });
}

async function resetKitchenData() {
  const ok = await showPageMessage("Apaga TUDO do Toba Kitchen (contador, programação, despensa, lista de compras, seus blends de chá e seus potes de sorvete). As receitas continuam. Não dá para desfazer!", { title: "Apagar tudo?", icon: "🚨", confirm: true, confirmLabel: "Apagar tudo" });
  if (!ok) return;
  localStorage.removeItem(KITCHEN_KEY); // só a chave deste app
  kitchenDb = createEmptyKitchenDb();
  isKitchenDbLoaded = true;
  closeDataModal();
  onKitchenDataReplaced();
}

tobaSetupApp({
  name: "Toba Kitchen",
  exportBackup: exportKitchenBackup,
  importBackup: importKitchenBackup,
  resetData: resetKitchenData,
});

if (!isKitchenDbLoaded) {
  showPageMessage("Não consegui ler os dados salvos, então nada será gravado por cima. Restaure um backup em ⚙️.", { title: "Dados protegidos", icon: "🛡️" });
}
