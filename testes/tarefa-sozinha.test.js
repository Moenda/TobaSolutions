/* v2.92: tarefa que se marca sozinha quando a coisa acontece no outro app. Dados fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const REGRAS = ["assets/toba-common.js", "TobaRoutine/js/routine-metrics.js", "TobaHealth/js/health-metrics.js", "TobaKitchen/js/kitchen-recipes.js", "TobaDiet/js/diet-foods.js", "TobaDiet/js/diet-metrics.js"];
const HOJE = "2026-06-10";
const ONTEM = "2026-06-09";
const AGORA = new Date(`${HOJE}T15:00:00`).getTime();
const tarefa = (kind, extra = {}) => ({ id: "t1", name: "Treinar", emoji: "🏋️", difficulty: "hard", recurrence: { type: "daily" }, createdAt: "2026-01-01", auto: { kind, from: "2026-06-01", seen: [] }, ...extra });
const aplicar = (t, db, fontes) => t.rodar("routineApplyAuto(db, fontes, agora).length", { db, fontes, agora: AGORA });
const dias = (db) => db.log.map((e) => e.date).join();

test("treinou ontem e hoje: marca os dois com XP cheio, uma vez só", () => {
  const t = carregar(REGRAS);
  const db = { tasks: [tarefa("treino", { carryOver: false })], log: [] };
  const fontes = { health: { workouts: [{ type: "strength", date: ONTEM }, { type: "home", date: HOJE }, { type: "strength", date: "2026-06-05" }] } };
  assert.equal(aplicar(t, db, fontes), 2);
  assert.equal(dias(db), `${ONTEM},${HOJE}`);
  db.log.forEach((e) => assert.equal(t.rodar("routineIsLate(e)", { e }), false));
  assert.equal(aplicar(t, db, fontes), 0);
});

test("desmarcou na mão: não teima; marcou na mão: não duplica", () => {
  const t = carregar(REGRAS);
  const db = { tasks: [tarefa("pesagem")], log: [] };
  const fontes = { health: { weighIns: [{ date: HOJE }] } };
  aplicar(t, db, fontes);
  t.rodar("routineToggleDone(db, db.tasks[0], hoje, hoje)", { db, hoje: HOJE });
  assert.equal(aplicar(t, db, fontes) + db.log.length, 0);
  const outra = { tasks: [tarefa("pesagem")], log: [{ id: "l", taskId: "t1", date: HOJE }] };
  assert.equal(aplicar(t, outra, fontes), 0);
  assert.equal(outra.log.length, 1);
});

test("não mexe antes de ligar, em dia que ela não cai, apagada ou sem o robô", () => {
  const t = carregar(REGRAS);
  const fontes = { health: { workouts: [{ type: "walking", date: ONTEM }, { type: "walking", date: HOJE }] } };
  const db = { tasks: [tarefa("cardio", { auto: { kind: "cardio", from: HOJE } }), tarefa("cardio", { id: "t2", archivedAt: ONTEM }), tarefa("cardio", { id: "t3", auto: undefined }), tarefa("cardio", { id: "t4", recurrence: { type: "weekly", days: ["SA"] } }), tarefa("treino", { id: "t5" }), tarefa("novidade", { id: "t6" })], log: [] };
  assert.equal(aplicar(t, db, fontes), 1);
  assert.equal(`${db.log[0].taskId} ${dias(db)}`, `t1 ${HOJE}`);
});

test("dieta: só com todas as refeições do dia anotadas", () => {
  const t = carregar(REGRAS);
  const refeicao = (id) => ({ id, name: id, time: "12:00", place: "casa", days: [0, 1, 2, 3, 4, 5, 6], items: [{ ref: "f:ovo", qty: 1, m: "un" }], menus: [[{ ref: "f:ovo", qty: 1, m: "un" }]] });
  const diet = { plan: { slots: [refeicao("cafe"), refeicao("janta")] }, log: [{ id: "1", slotId: "cafe", date: HOJE, status: "ok", items: [] }] };
  const db = { tasks: [tarefa("dieta")], log: [] };
  assert.equal(aplicar(t, db, { diet }), 0);
  diet.log.push({ id: "2", slotId: "janta", date: HOJE, status: "skip", items: [] });
  assert.equal(aplicar(t, db, { diet }), 1);
});

test("sono: a noite conferida de manhã marca o dia anterior", () => {
  const t = carregar(REGRAS);
  const ms = (iso, h) => new Date(`${iso}T${h}:00`).getTime();
  const health = { sleepBoss: { runs: [{ id: "b1", start: ONTEM, from: 660, goal: 600, step: 20 }] }, watch: { days: { [HOJE]: { sleep: { start: ms(ONTEM, "22:10"), end: ms(HOJE, "06:00"), min: 470 } } } } };
  const db = { tasks: [tarefa("sono", { carryOver: false, time: "22:30" })], log: [] };
  assert.equal(aplicar(t, db, { health }), 1);
  assert.equal(dias(db), ONTEM);
  health.watch.days[HOJE].sleep.start = ms(HOJE, "01:30");
  assert.equal(aplicar(t, { tasks: [tarefa("sono")], log: [] }, { health }), 0);
});

test("com conta na nuvem sem conferir, não grava; conferiu, grava com cópia", () => {
  const t = carregar(REGRAS);
  const hoje = t.rodar("toIsoDate()");
  const cru = JSON.stringify({ tasks: [tarefa("pesagem", { createdAt: hoje, auto: { kind: "pesagem", from: hoje } })], log: [], extra: "fica" });
  t.memoria.setItem("TOBA_ROUTINE_DB", cru);
  t.memoria.setItem("TOBA_HEALTH_DB", JSON.stringify({ weighIns: [{ date: hoje }] }));
  t.ctx.tobaCloudSettled = () => false;
  assert.equal(t.rodar("routineAbsorbAuto()"), 0);
  assert.equal(t.memoria.getItem("TOBA_ROUTINE_DB"), cru);
  t.ctx.tobaCloudSettled = () => true;
  assert.equal(t.rodar("routineAbsorbAuto()"), 1);
  const db = t.ler("TOBA_ROUTINE_DB");
  assert.equal(`${db.log.length} ${db.log[0].via} ${db.extra}`, "1 auto fica");
  assert.equal(t.memoria.getItem("TOBA_ROUTINE_DB_AUTO_BACKUP"), cru);
});
