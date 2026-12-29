/* 🏋️ Treinos (v3.21): anilhas, fila dos treinos salvos, dias do mês e recorde ao vivo. */
const test = require("node:test");
const assert = require("node:assert");
const { carregar } = require("./carregar.js");
const t = carregar(["assets/toba-common.js", "TobaHealth/js/health-metrics.js", "TobaHealth/js/treinos-contas.js"]);
const r = (code, x = {}) => JSON.parse(JSON.stringify(t.rodar(`(${code}) ?? null`, x)));
const w = (id, date, x = {}) => ({ id, date, type: "strength", routineId: "", exercises: [], ...x });
const ex = (exerciseId, ...sets) => ({ exerciseId, sets: sets.map(([reps, kg]) => ({ reps, kg })) });

test("anilhas: monta os dois lados e diz o que não fecha", () => {
  assert.deepStrictEqual(r("calcPlates(65, 20)").side, [20, 2.5]);
  assert.deepStrictEqual(r("calcPlates(102.5, 20)").side, [20, 20, 1.25]);
  assert.strictEqual(r("calcPlates(20, 20)").onlyBar, true);
  assert.strictEqual(r("calcPlates(15, 20)").under, true);
  assert.strictEqual(r("calcPlates(61, 20)").left, 1);
  assert.deepStrictEqual(r("calcPlates(40, 0)").side, [20]);
  assert.strictEqual(r("calcPlates(0, 20)").under, false);
});

test("todo exercício de barra existe no catálogo", () => {
  assert.deepStrictEqual(r("Object.keys(GYM_BAR_EXERCISES).filter((id) => !STRENGTH_EXERCISES.some((e) => e.id === id))"), []);
});

test("a vez é do treino parado há mais tempo, sem mudar a ordem", () => {
  const S = [{ exerciseId: "terra", sets: [] }];
  const db = { strengthRoutines: [{ id: "a", name: "A", exercises: S }, { id: "b", name: "B", exercises: S }, { id: "c", name: "C", exercises: S }], workouts: [w("1", "2026-12-10", { routineId: "b" }), w("2", "2026-12-15", { routineId: "a" }), w("3", "2026-12-30", { routineId: "b" })] };
  const board = r("calcRoutineBoard(db, '2026-12-17')", { db });
  assert.deepStrictEqual(board.map((x) => [x.id, x.days, x.turn]), [["a", 2, false], ["b", 7, true], ["c", null, false]]);
  assert.strictEqual(r("calcRoutineBoard({}, '2026-12-17')").length, 0);
});

test("dias do mês somam os minutos e não contam o futuro", () => {
  const days = r("calcMonthDays(ws, '2026-12', '2026-12-17')", { ws: [w("1", "2026-12-02", { durationMinutes: 50 }), w("2", "2026-12-02", { durationMinutes: 20, type: "walking" }), w("3", "2026-12-20", { durationMinutes: 9 }), w("4", "2026-12-05")] });
  assert.strictEqual(days.length, 31);
  assert.deepStrictEqual([days[1].minutes, days[1].count, days[1].type], [70, 2, "strength"]);
  assert.deepStrictEqual([days[4].count, days[4].type], [1, "strength"]); // sem minuto ainda conta
  assert.deepStrictEqual([days[19].count, days[19].future], [0, true]);
});

test("recorde ao vivo: só série feita e melhor que o histórico", () => {
  const entry = { sets: [{ reps: 10, kg: 60, done: true }, { reps: 8, kg: 62.5, done: true }, { reps: 8, kg: 70, done: false }] };
  assert.strictEqual(r("calcLiveRecord(entry, { reps: 10, kg: 60 })", { entry }), 1);
  assert.strictEqual(r("calcLiveRecord(entry, { reps: 8, kg: 62.5 })", { entry }), -1);
  assert.strictEqual(r("calcLiveRecord(entry, null)", { entry }), -1);
});

test("comparação usa a vez anterior, inclusive no mesmo dia", () => {
  const ws = [w("1", "2026-12-01", { exercises: [ex("terra", [10, 50])] }), w("2", "2026-12-08", { exercises: [ex("terra", [10, 60])] }), w("3", "2026-12-08", { exercises: [ex("terra", [10, 65])] })];
  assert.strictEqual(r("calcPreviousBest(ws, ws[2], 'terra')", { ws }).best.kg, 60);
  assert.strictEqual(r("calcPreviousBest(ws, ws[1], 'terra')", { ws }).best.kg, 50);
  assert.strictEqual(r("calcPreviousBest(ws, ws[0], 'terra')", { ws }), null);
  assert.deepStrictEqual(r("groupEqualSets(s)", { s: [{ reps: 10, kg: 60 }, { reps: 10, kg: 60 }, { reps: 8, kg: 60 }, { reps: 0, kg: 9 }] }), [{ count: 2, reps: 10, kg: 60 }, { count: 1, reps: 8, kg: 60 }]);
});
