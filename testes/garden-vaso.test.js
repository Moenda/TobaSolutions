/* v3.10: a conta da água do vaso, os pontos guardados e a semana. Plantas fictícias. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const SCRIPTS = ["assets/toba-common.js", "TobaRoutine/js/routine-metrics.js", "TobaRoutine/js/garden-metrics.js"];
const HOJE = "2026-06-20";
const as = (dia, hora = "09:00") => new Date(`${dia}T${hora}:00`).getTime();
const planta = (id, extra = {}) => ({ id, name: id, kind: "jiboia", emoji: "🌿", pot: "M", material: "plastic", hole: true, spot: "in", light: "half", learn: 1, createdAt: "2026-01-01", ...extra });
const reg = (plantId, date, kind = "water", hora) => ({ id: `${kind}-${plantId}-${date}`, plantId, date, at: as(date, hora), kind });
const banco = (plants, log) => ({ tasks: [], log: [], garden: { plants, log, feeds: [], remind: { on: false } } });
const status = (t, db, dia = HOJE) => t.rodar("gardenPlantStatus(db.garden.plants[0], db, dia, null)", { db, dia });

test("conferir úmida logo depois de regar não esvazia o vaso", () => {
  const t = carregar(SCRIPTS);
  const so = banco([planta("g1")], [reg("g1", "2026-06-19")]);
  const com = banco([planta("g1")], [reg("g1", "2026-06-19"), reg("g1", HOJE, "wet")]);
  assert.equal(status(t, com).fill, status(t, so).fill);
  assert.equal(status(t, com).due, status(t, so).due);
});

test("conferir úmida com a conta no seco volta pra meio vaso", () => {
  const t = carregar(SCRIPTS);
  const db = banco([planta("g1")], [reg("g1", "2026-05-01"), reg("g1", HOJE, "wet")]);
  assert.equal(Math.round(status(t, db).fill), 50);
  assert.equal(status(t, db).state, "ok");
  db.garden.log.push(reg("g1", HOJE, "dry", "10:00"));
  assert.equal(status(t, db).state, "water");
});

test("planta sem rega há mais de 90 dias segue seca, com os dias certos", () => {
  const t = carregar(SCRIPTS);
  const s = status(t, banco([planta("g1")], [reg("g1", "2026-01-10")]));
  assert.equal(s.fill, 0);
  assert.ok(s.late > 140);
});

test("os pontos da rega ficam guardados: a previsão que sumiu não desce o nível", () => {
  const t = carregar(SCRIPTS);
  const db = banco([planta("g1", { spot: "porch" })], ["2026-05-01", "2026-05-09", "2026-05-17"].map((d) => reg("g1", d)));
  const calor = { days: {} };
  for (let i = 0; i < 60; i++) calor.days[t.rodar("tobaAddDays('2026-04-25', i)", { i })] = [7, 0, 35, 0, 0];
  const pontos = (w) => t.rodar("gardenPlantCare(db.garden.plants[0], db, w).points", { db, w });
  const comPrevisao = pontos(calor);
  assert.notEqual(comPrevisao, pontos(null));
  t.rodar("localStorage.setItem('toba_garden_weather', JSON.stringify(w)); gardenKeepPoints(db)", { w: calor, db });
  assert.equal(pontos(null), comPrevisao);
  const antes = JSON.stringify(db);
  t.rodar("gardenKeepPoints(db)", { db });
  assert.equal(JSON.stringify(db), antes);
});

test("a semana conta cada planta no dia dela; quem espera a chuva fica fora", () => {
  const t = carregar(SCRIPTS);
  const db = banco([planta("seca"), planta("cheia"), planta("fora", { spot: "out" })], [reg("seca", "2026-05-01"), reg("cheia", "2026-06-15"), reg("fora", "2026-05-01")]);
  t.rodar("localStorage.setItem('toba_garden_weather', JSON.stringify(w))", { w: { days: { "2026-06-21": [2, 20, 20, 63, 90] } } });
  const semana = t.rodar("gardenWeek(gardenSummary(db, hoje), hoje).map((d) => d.plants.map((p) => p.id).join())", { db, hoje: HOJE });
  assert.equal(semana[0], "seca");
  assert.equal(semana.filter((x) => x.includes("cheia")).length, 1);
  assert.ok(!semana.join().includes("fora"));
});

test("ritmo só aparece com 3 regas", () => {
  const t = carregar(SCRIPTS);
  const db = banco([planta("g1")], [reg("g1", "2026-06-01"), reg("g1", "2026-06-08")]);
  const ritmo = () => t.rodar("gardenRhythm(db.garden.plants[0], db)", { db });
  assert.equal(ritmo(), null);
  db.garden.log.push(reg("g1", "2026-06-15"));
  assert.equal(ritmo(), 7);
});
