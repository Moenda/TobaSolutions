/* =====================================================================
 * Toba Diet · núcleo do app (na tela: Ozemtoba, nome provisório)
 * - Depende de ../assets/toba-common.js e js/diet-metrics.js.
 * - Dono do "TOBA_DIET_DB". NUNCA mude a chave nem renomeie campos
 *   (CLAUDE.md seção 3 + docs/diet.md). Trocar o NOME do app na tela é só
 *   texto: a pasta, a chave e os ids são neutros de propósito.
 * - A dieta da pessoa mora só aqui (repositório é público): nada de plano,
 *   peso ou meta de alguém no código.
 * ===================================================================== */
const DIET_KEY = "TOBA_DIET_DB";
const DIET_BACKUP_KEY = "TOBA_DIET_DB_AUTO_BACKUP";

// Trava: fica false se o banco salvo estiver ilegível, para não sobrescrever.
let isDietDbLoaded = false;

function createEmptyDietDb() {
  return {
    version: 1,
    goal: { kcal: null, p: null, fat: null }, // meta do dia (kcal, g de proteína) e % de gordura desejada
    // slots: [{ id, time, name, days: [0-6], place: "casa"|"trampo", items, alts: [{ items }] }]; alts = 🔄 pratos 2, 3... (v2.59)
    // prev = plano trocado pelo 📥 Colar; start = dia em que o giro dos pratos começa no Prato 1
    plan: { slots: [], prev: null, start: null },
    picks: {}, // 🔄 { "AAAA-MM-DD": { <slotId>: posição } } prato trocado na mão naquele dia
    dishes: [], // 🍱 [{ id, name, emoji, items }]
    foods: [], // comidas da pessoa, por 100 g/ml ou por unidade (u: "un"); apagada = gone: true
    spoons: {}, // ⚖️ { "f:arroz": { cs: 30 } } peso da colher dela
    labels: {}, // 🏷️ { "f:whey": { kcal, p, c, f } } rótulo dela por cima do catálogo
    log: [], // o que comeu (ver docs/diet.md)
    days: {}, // { "AAAA-MM-DD": { kcal, p, slots: [{ id, time, name, place, menu? }] } } plano, prato e meta que valiam no dia
    salad: { std: null, days: {} }, // 🥗 std = [ids do DIET_SALAD] da pessoa; days: { "AAAA-MM-DD": { <slotId>: [ids] } } = montada só naquele dia
    boss: { runs: [], seen: "" }, // 👹 runs: [{ start, end? }]; seen = start do último nível comemorado
  };
}

// "Migração": todo campo novo ganha default AQUI (load e import passam por ela).
function normalizeDietDb(db) {
  const base = createEmptyDietDb();
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
  const out = { ...base, ...obj(db) };
  out.goal = { ...base.goal, ...obj(out.goal) };
  out.plan = { ...base.plan, ...obj(out.plan) };
  out.plan.slots = list(out.plan.slots);
  out.plan.slots.forEach((s) => {
    s.items = list(s.items);
    s.alts = list(s.alts).map((a) => ({ ...a, items: list(a.items) })).filter((a) => a.items.length);
    if (!Array.isArray(s.days)) s.days = [0, 1, 2, 3, 4, 5, 6];
    if (!DIET_PLACES[s.place]) s.place = "casa";
  });
  ["dishes", "foods", "log"].forEach((k) => { out[k] = list(out[k]); });
  out.dishes.forEach((d) => { d.items = list(d.items); });
  ["spoons", "labels", "days", "picks"].forEach((k) => { out[k] = obj(out[k]); });
  out.salad = { ...base.salad, ...obj(out.salad) };
  out.salad.days = obj(out.salad.days);
  out.boss = { ...base.boss, ...obj(out.boss) };
  out.boss.runs = list(out.boss.runs);
  return out;
}

// v3.30: o guarda-banco (toba-common) junta o que outra tela gravou no meio
function openDietDb(raw, db) {
  tobaDbOpen(DIET_KEY, raw, db, { normalize: normalizeDietDb, once: { log: (e) => (e.slotId ? `${e.slotId}|${e.date}` : "") } });
  return db;
}

function loadDietDb() {
  const raw = localStorage.getItem(DIET_KEY);
  if (!raw) {
    isDietDbLoaded = true;
    return openDietDb(null, createEmptyDietDb());
  }
  try {
    const db = normalizeDietDb(JSON.parse(raw));
    isDietDbLoaded = true;
    return openDietDb(raw, db);
  } catch (err) {
    isDietDbLoaded = false;
    console.error("Banco da dieta ilegível; gravação travada.", err);
    return createEmptyDietDb();
  }
}

let dietDb = loadDietDb();

// Só leitura: bancos dos outros apps
function dietReadOther(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "null");
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch (err) {
    console.error(`Erro ao ler ${key}`, err);
    return null;
  }
}

/* Congela o plano e a meta que valem no dia: assim mudar o plano amanhã não
 * reescreve o passado. Hoje regrava sempre; dia passado só se ainda não tinha. */
function dietFreezeDay(iso) {
  dietFreezeInto(dietDb, iso); // diet-metrics.js (v2.82): a refeição marcada no Toba Launcher congela pela mesma regra
}

function saveDietDb(options = {}) {
  if (!isDietDbLoaded) {
    showPageMessage("Não consegui ler os dados salvos, então nada foi gravado por cima. Restaure um backup em ⚙️.", { title: "Dados protegidos", icon: "🛡️" });
    return false;
  }
  dietFreezeDay(toIsoDate());
  if (options.date && options.date !== toIsoDate()) dietFreezeDay(options.date);
  if (!tobaDbWrite(DIET_KEY, DIET_BACKUP_KEY, dietDb, options)) {
    showPageMessage("A memória do navegador encheu e isso não foi salvo. Baixe um backup e libere espaço.", { title: "Não salvou", icon: "💾" });
    dietDb = loadDietDb(); // a tela volta a mostrar o que está gravado de verdade
    return false;
  }
  if (!options.silent) tobaSaved();
  return true;
}

function onDietDataReplaced() {}

/* Backup do app (objeto do banco puro; não confundir com o backup geral) */
function exportDietBackup() {
  tobaDownloadJson(dietDb, `toba_diet_backup_${toIsoDate()}.json`);
}

async function importDietBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
    if (!data || !Array.isArray(data.log) || !data.plan || !Array.isArray(data.plan.slots)) throw new Error("Não é backup da dieta");
  } catch (err) {
    showPageMessage("Esse arquivo não é um backup do Ozemtoba.", { title: "Arquivo inválido", icon: "🤨" });
    return;
  }
  dietDb = normalizeDietDb(data);
  isDietDbLoaded = true;
  if (!saveDietDb({ silent: true, replace: true })) return;
  closeDataModal();
  onDietDataReplaced();
  showPageMessage("Backup restaurado!", { title: "Tudo de volta", icon: "✅" });
}

async function resetDietData() {
  const ok = await showPageMessage("Apaga TUDO do Ozemtoba: plano, pratos, comidas e o que já anotou. Não dá para desfazer!", { title: "Apagar tudo?", icon: "🚨", confirm: true, confirmLabel: "Apagar tudo" });
  if (!ok) return;
  if (TOBA_NATIVE && typeof TOBA_NATIVE.clearReminder === "function") dietDb.plan.slots.forEach((s) => TOBA_NATIVE.clearReminder(`diet-${s.id}`));
  localStorage.removeItem(DIET_KEY); // só a chave deste app
  dietDb = createEmptyDietDb();
  isDietDbLoaded = true;
  closeDataModal();
  onDietDataReplaced();
}

tobaSetupApp({
  name: "Ozemtoba",
  exportBackup: exportDietBackup,
  importBackup: importDietBackup,
  resetData: resetDietData,
});

if (!isDietDbLoaded) {
  showPageMessage("Não consegui ler os dados salvos, então nada será gravado por cima. Restaure um backup em ⚙️.", { title: "Dados protegidos", icon: "🛡️" });
}
