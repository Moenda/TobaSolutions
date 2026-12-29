/* v2.85: a rega do Garden é a tarefa do dia. Marcar num lugar vale nos dois. Plantas fictícias. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const SCRIPTS = ["assets/toba-common.js", "TobaRoutine/js/routine-metrics.js", "TobaRoutine/js/garden-metrics.js"];
const HOJE = "2026-06-10";
const as = (dia, hora = "09:00") => new Date(`${dia}T${hora}:00`).getTime();
const planta = (id, name) => ({ id, name, kind: "manjericao", emoji: "🌿", pot: "S", material: "clay", hole: true, spot: "in", light: "sun", learn: 1, createdAt: "2026-05-01" });
const rega = (plantId, date) => ({ id: `w-${plantId}-${date}`, plantId, date, at: as(date), kind: "water" });
const banco = () => ({ tasks: [], log: [], garden: { plants: [planta("g1", "Clorofila Jr."), planta("g2", "Sir Raiz"), planta("g3", "Verdinha")], log: [rega("g1", "2026-05-20"), rega("g2", "2026-05-20"), rega("g3", HOJE)], remind: { on: false } } });
const tarefa = (t, db, dia = HOJE) => t.rodar("gardenTask(db, dia, hoje)", { db, dia, hoje: HOJE });

test("junta as plantas com sede numa tarefa só e entra na conta do dia", () => {
  const t = carregar(SCRIPTS);
  const db = banco();
  const x = tarefa(t, db);
  assert.equal(x.name, "Regar 2 plantas");
  assert.equal(x.sub, "Clorofila Jr., Sir Raiz");
  assert.equal(x.done, false);
  assert.ok(x.late > 0);
  const dia = t.rodar("calcRoutineToday(db, hoje)", { db, hoje: HOJE });
  assert.equal(`${dia.done}/${dia.total} ${dia.overdue}`, "0/1 0");
  db.garden.task = false;
  assert.equal(tarefa(t, db), null);
});

test("marcar rega só quem tava com sede; desmarcar tira só o que a tarefa pôs", () => {
  const t = carregar(SCRIPTS);
  const db = banco();
  const antes = JSON.stringify(db.garden.log);
  const tocar = () => t.rodar("gardenToggleTask(db, hoje, at)", { db, hoje: HOJE, at: as(HOJE, "10:00") });
  assert.equal(tocar().count, 2);
  assert.equal(db.garden.log.length, 5);
  assert.equal(tarefa(t, db).done, true);
  assert.equal(tocar().result, "undone");
  assert.equal(JSON.stringify(db.garden.log), antes);
});

test("regou no Garden: a tarefa risca sozinha e não desfaz por aqui", () => {
  const t = carregar(SCRIPTS);
  const db = banco();
  db.garden.log.push(rega("g1", HOJE));
  assert.equal(tarefa(t, db).name, "Regar Sir Raiz");
  db.garden.log.push(rega("g2", HOJE));
  assert.equal(tarefa(t, db).done, true);
  assert.equal(t.rodar("gardenToggleTask(db, hoje, 1).result", { db, hoje: HOJE }), "manual");
  assert.equal(db.garden.log.length, 5);
});

test("dia futuro só mostra quem seca naquele dia", () => {
  const t = carregar(SCRIPTS);
  const db = banco();
  const quando = t.rodar("gardenPlantStatus(p, db, hoje).due", { p: db.garden.plants[2], db, hoje: HOJE });
  assert.ok(quando > HOJE);
  assert.equal(tarefa(t, db, quando).name, "Regar Verdinha");
  assert.equal(tarefa(t, db, "2026-06-09"), null);
});

test("✅ Feito da notificação rega uma vez só, no dia em que tocou", () => {
  const t = carregar(SCRIPTS);
  const db = banco();
  const fila = [{ taskId: "garden-water", date: HOJE, at: as(HOJE, "18:00") }];
  const aplicar = () => t.rodar("routineApplyNativeDone(db, fila, agora)", { db, fila, agora: as("2026-06-11") });
  const r = aplicar();
  assert.equal(r.watered, 2);
  assert.equal(r.ack.length, 1);
  assert.equal(db.garden.log.at(-1).date, HOJE);
  assert.equal(aplicar().watered, 0);
});

test("tela sem as regras do Garden deixa o Feito na fila", () => {
  const t = carregar(SCRIPTS.slice(0, 2));
  const db = banco();
  const r = t.rodar("routineApplyNativeDone(db, fila, agora)", { db, fila: [{ taskId: "garden-water", date: HOJE, at: as(HOJE) }], agora: as(HOJE) });
  assert.equal(r.ack.length, 0);
  assert.equal(db.garden.log.length, 3);
});
