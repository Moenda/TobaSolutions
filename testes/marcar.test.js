/* v2.79: uma regra só pra marcar tarefa (Rotina, Agenda, home, notificação) e item da lista de compras. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const COMUM = "assets/toba-common.js";
const HOJE = "2026-06-10";
const ONTEM = "2026-06-09";
const igual = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
const tarefa = (extra = {}) => ({ id: "t1", name: "Regar o cacto", difficulty: "medium", recurrence: { type: "daily" }, createdAt: "2026-01-01", ...extra });

test("tarefa: marca, desmarca e volta ao que era", () => {
  const t = carregar([COMUM, "TobaRoutine/js/routine-metrics.js"]);
  const db = { log: [{ id: "l-0", taskId: "t2", date: HOJE }], skipped: [] };
  const marcar = () => t.rodar("routineToggleDone(db, task, dia, hoje)", { db, task: tarefa(), dia: HOJE, hoje: HOJE });
  const feito = marcar();
  assert.equal(feito.result, "done");
  assert.equal(feito.entry.difficulty, "medium");
  assert.equal(db.log.length, 2);
  assert.equal(marcar().result, "undone");
  igual(db.log, [{ id: "l-0", taskId: "t2", date: HOJE }]);
});

test("tarefa: marcar uma deixada pra lá tira só o descarte dela", () => {
  const t = carregar([COMUM, "TobaRoutine/js/routine-metrics.js"]);
  const outra = { taskId: "t1", date: "2026-06-08" };
  const db = { log: [], skipped: [{ taskId: "t1", date: ONTEM }, outra] };
  t.rodar("routineToggleDone(db, task, dia, hoje)", { db, task: tarefa(), dia: ONTEM, hoje: HOJE });
  igual(db.skipped, [outra]);
});

test("tarefa que não passa pro dia seguinte: expirada não mexe em nada", () => {
  const t = carregar([COMUM, "TobaRoutine/js/routine-metrics.js"]);
  const db = { log: [], skipped: [] };
  const r = t.rodar("routineToggleDone(db, task, dia, hoje)", { db, task: tarefa({ carryOver: false }), dia: ONTEM, hoje: HOJE });
  assert.equal(r.result, "expired");
  igual(db, { log: [], skipped: [] });
});

test("Rotina/Agenda: não gravou, a tela volta como estava", () => {
  const t = carregar([COMUM, "TobaRoutine/js/routine-metrics.js", "TobaRoutine/js/routine-core.js", "TobaRoutine/js/routine-task-sheet.js"]);
  t.rodar("routineDb.log = [{ id: 'l-0', taskId: 't2', date: ontem }]; routineDb.skipped = [{ taskId: 't1', date: ontem }]", { ontem: t.rodar("tobaAddDays(toIsoDate(), -1)") });
  const antes = t.rodar("JSON.stringify([routineDb.log, routineDb.skipped])");
  t.memoria.limite = 1;
  assert.equal(t.rodar("routineToggleOccurrence(task, ontem).result", { task: tarefa() }), "");
  assert.equal(t.rodar("JSON.stringify([routineDb.log, routineDb.skipped])"), antes);
  t.memoria.limite = Infinity;
  assert.equal(t.rodar("routineToggleOccurrence(task, ontem).result"), "done");
  assert.equal(t.ler("TOBA_ROUTINE_DB").log.length, 2);
});

test("compra: item da semana e item escolhido, invertendo ou dizendo como fica", () => {
  const t = carregar([COMUM, "TobaKitchen/js/kitchen-recipes.js"]);
  const db = { shopping: { "2026-06-08": { checked: ["arroz"], nota: "fica" } }, extras: [{ id: "e1", checked: false }] };
  const marcar = (item) => t.rodar("kitchenCheckShopItem(db, item)", { db, item: { monday: "2026-06-08", ...item } });
  assert.equal(marcar({ key: "ovo" }), true);
  assert.equal(marcar({ key: "ovo", checked: true }), true);
  igual(db.shopping["2026-06-08"], { checked: ["arroz", "ovo"], nota: "fica" });
  assert.equal(marcar({ key: "arroz" }), false);
  igual(db.shopping["2026-06-08"].checked, ["ovo"]);
  assert.equal(marcar({ key: "e1", extra: true }), true);
  assert.equal(marcar({ key: "e1", extra: true, checked: false }), false);
  assert.equal(marcar({ key: "sumiu", extra: true }), null);
});

test("Lista de compras: não gravou, o item volta como estava", () => {
  const t = carregar([COMUM, "TobaKitchen/js/kitchen-recipes.js", "TobaDiet/js/diet-foods.js", "TobaDiet/js/diet-metrics.js", "TobaKitchen/js/kitchen-core.js", "TobaKitchen/js/compras-contas.js", "TobaKitchen/js/compras-escolher.js", "TobaKitchen/js/compras.js"]);
  t.rodar("renderShopping = () => {}; shopMonday = '2026-06-08'; kitchenDb.extras = [{ id: 'e1', name: 'Café', checked: false }]");
  const foto = () => t.rodar("JSON.stringify([kitchenDb.shopping, kitchenDb.extras])");
  const antes = foto();
  t.memoria.limite = 1;
  const toque = (dataset) => ({ dataset, hasAttribute: () => true, getAttribute: () => "false" });
  t.rodar("takeItem(el)", { el: toque({ key: "ovo" }) });
  t.rodar("takeItem(el)", { el: toque({ key: "e1", extra: "1" }) });
  assert.equal(foto(), antes);
});
