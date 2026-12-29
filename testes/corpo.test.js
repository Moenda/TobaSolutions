// 🔥 Meu corpo e ano de treino (assets/perfil-corpo.js) + a conta do mapa de calor. Dados fictícios.
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar.js");

const HOJE = "2026-12-29";
const app = carregar(["assets/toba-common.js", "TobaHealth/js/health-metrics.js", "TobaRoutine/js/routine-metrics.js", "TobaKitchen/js/kitchen-recipes.js", "assets/toba-player.js", "TobaHealth/js/hall-shared.js", "assets/perfil-hall.js", "assets/perfil-corpo.js"]);
const forca = (date, exerciseId, group, kg = 60, reps = 10, name) => ({ id: date + exerciseId, date, type: "strength", title: "Treino", durationMinutes: 40, exercises: [{ exerciseId, group, name, sets: [{ reps, kg }, { reps, kg }] }] });
const loads = (workouts) => app.rodar("ws.map((workout) => ({ date: workout.date, workout, items: calcWorkoutMuscleLoad(workout, {}) }))", { ws: workouts });
const roda = (expr, vars) => JSON.parse(JSON.stringify(app.rodar(expr, { hoje: HOJE, ...vars }) ?? null));

test("mapa de calor = soma das partes, com a origem de cada uma", () => {
  const ws = [forca("2026-12-01", "supino-reto-barra", "peito", 60, 10, "Supino"), { date: "2026-12-02", type: "walking", distanceKm: 5 }, { date: "2026-12-03", type: "saitama", pushups: 50, distanceKm: 1 }];
  const heat = roda("calcMuscleHeat(ws, {})", { ws });
  const l = loads(ws);
  const peito = l.flatMap((x) => x.items).filter((i) => i.group === "peito");
  assert.ok(Math.abs(heat.peito.effort - peito.reduce((s, i) => s + i.effort, 0)) < 1e-9);
  assert.equal(heat.peito.lastDate, "2026-12-03");
  assert.deepEqual([...new Set(l.flatMap((x) => x.items.map((i) => i.source)))].sort(), ["Caminhada", "Flexão de braço", "Km do Saitama", "Supino"]);
});

test("período pega só os dias certos, hoje incluso", () => {
  const l = loads([forca("2026-11-29", "supino-reto-barra", "peito"), forca("2026-11-30", "supino-reto-barra", "peito"), forca(HOJE, "supino-reto-barra", "peito")]);
  const datas = (p) => roda("corpoLoadsOf(l, hoje, p).map((x) => x.date)", { l, p });
  assert.deepEqual(datas("30"), ["2026-11-30", HOJE]);
  assert.deepEqual(datas("7"), [HOJE]);
  assert.equal(datas("all").length, 3);
  assert.deepEqual(datas("2026-11"), ["2026-11-29", "2026-11-30"]);
});

test("meses parados entram na evolução, virada de ano inclusa", () => {
  const l = loads([forca("2025-11-10", "supino-reto-barra", "peito"), forca("2026-02-10", "supino-reto-barra", "peito")]);
  const m = roda("corpoMonths(l, '2026-03-05')", { l });
  assert.deepEqual(m.map((x) => x.key), ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03"]);
  assert.deepEqual(m.map((x) => x.days), [1, 0, 0, 1, 0]);
  assert.deepEqual(roda("corpoMonths([], hoje)"), []);
});

test("descanso: caminhadinha não conta como dia de perna", () => {
  const l = loads([forca("2026-12-20", "leg-press", "quadriceps", 160, 12), { date: "2026-12-28", type: "walking", distanceKm: 2 }, forca("2026-12-28", "supino-reto-barra", "peito")]);
  const r = Object.fromEntries(roda("corpoRest(l, hoje)", { l }).map((x) => [x.group, x]));
  assert.deepEqual([r.quadriceps.days, r.quadriceps.state], [9, "old"]);
  assert.deepEqual([r.peito.days, r.peito.state], [1, "hot"]);
  assert.deepEqual([r.antebraco.days, r.antebraco.state], [null, "old"]);
  const picks = roda("corpoPicks(corpoRest(l, hoje), 20)", { l });
  assert.ok(!picks.some((p) => p.group === "peito"));
  assert.equal(picks[0].days, null);
});

test("fontes somam 100% e semanas vão de segunda a domingo", () => {
  const l = loads([forca("2026-12-27", "supino-reto-barra", "peito", 60, 10, "Supino"), forca("2026-12-28", "crossover", "peito", 20, 10, "Cross")]);
  const s = roda("corpoSources(l, 'peito')", { l });
  assert.ok(Math.abs(s.reduce((t, x) => t + x.share, 0) - 1) < 1e-9);
  const w = roda("corpoWeeks(l, 'peito', hoje)", { l });
  assert.equal(w.length, 12);
  assert.equal(w[11].monday, "2026-12-28");
  assert.ok(w[10].pts > 0 && w[11].pts > 0);
});

test("ano: conta dias (não treinos), acha o mês e o dia da semana", () => {
  const l = loads([forca("2025-11-01", "supino-reto-barra", "peito"), forca("2026-12-21", "supino-reto-barra", "peito"), forca("2026-12-28", "supino-reto-barra", "peito"), { date: "2026-12-28", type: "custom", title: "x" }]);
  const y = roda("corpoYear(l, hoje)", { l });
  assert.equal(y.trained.length, 2);
  assert.deepEqual(y.topMonth, ["2026-12", 2]);
  assert.equal(y.topWeekday, 1);
  assert.equal(y.byDay["2026-12-28"].workouts.length, 2);
  assert.ok(y.trained.every((d) => d.level >= 1 && d.level <= 4));
});

test("Hall soma os km do relógio igual ao troféu, sem contar a caminhada duas vezes", () => {
  app.memoria.setItem("TOBA_HEALTH_DB", JSON.stringify({ workouts: [{ id: "1", date: "2026-12-28", type: "walking", distanceKm: 3 }], watch: { days: { "2026-12-28": { distanceM: 8000 }, "2026-12-27": { distanceM: 5000 } } } }));
  const s = roda("readHallData(hoje).stats");
  assert.equal(Math.round(s.distance * 10) / 10, 13);
  assert.equal(Math.round(s.dailyDistance * 10) / 10, 10);
});
