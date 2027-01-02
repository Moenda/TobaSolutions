/* v3.38: dia fora da curva, saldo e o comido do lado do plano. Números fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const SCRIPTS = ["assets/toba-common.js", "TobaKitchen/js/kitchen-recipes.js", "TobaDiet/js/diet-foods.js", "TobaDiet/js/diet-metrics.js"];
const limpo = (x) => JSON.parse(JSON.stringify(x));
const HOJE = "2026-06-12"; // sexta
const SLOT = { id: "janta", name: "Janta", time: "19:00", place: "casa", days: [0, 1, 2, 3, 4, 5, 6], items: [{ ref: "f:arroz", qty: 100, m: "g" }] };
const come = (date, kcal, mais = {}) => ({ id: `l-${date}-${kcal}`, date, at: 1, time: "19:00", name: "Janta", slotId: "janta", status: "ok", kcal, p: 100, c: 1, f: 1, ...mais });
const banco = (log) => ({ version: 1, goal: { kcal: 2000, p: 100 }, plan: { slots: [SLOT] }, foods: [], log });
const SAUDE = { weighIns: [{ id: 1, date: "2026-06-11", weight: 80, bmr: 1500 }] }; // sem relógio: gasto 2.100
const conta = (log) => limpo(carregar(SCRIPTS).rodar("(() => { const a = dietAnalysis(db, saude, { today: hoje }); return { media: a.kcalAvg, x: dietInsights(a, dietGoal(db)) }; })()", { db: banco(log), saude: SAUDE, hoje: HOJE }));

test("uma festa não vira o dia normal, e a média cheia continua lá", () => {
  const { media, x } = conta([come("2026-06-08", 1700), come("2026-06-09", 1800), come("2026-06-10", 1900), come("2026-06-11", 4600)]);
  assert.equal(media, 2500);
  assert.deepEqual(x.peaks.map((d) => d.iso), ["2026-06-11"]);
  assert.equal(x.calmAvg, 1800);
  assert.deepEqual([x.balance.belowDays, x.balance.below, x.balance.aboveDays, x.balance.above, x.balance.total], [3, -900, 1, 2500, 1600]);
  assert.deepEqual(x.proteinDays, { ok: 4, of: 4 });
});

test("sem pico: poucos dias, dias parecidos ou festa que virou costume", () => {
  assert.deepEqual(conta([come("2026-06-10", 1500), come("2026-06-11", 4600)]).x.peaks, []);
  assert.deepEqual(conta([come("2026-06-09", 1800), come("2026-06-10", 1900), come("2026-06-11", 2200)]).x.peaks, []);
  const muito = ["06", "07", "08"].map((d) => come(`2026-06-${d}`, 1500)).concat(["09", "10"].map((d) => come(`2026-06-${d}`, 4000)));
  assert.deepEqual(conta(muito).x.peaks, []);
  assert.equal(conta([]).x.calmAvg, null);
});

test("refeições e comidas somam o mesmo total, com o que foi por fora separado", () => {
  const { x } = conta([
    come("2026-06-10", 1000, { items: [{ n: "Risoto (funghi)", kcal: 700 }, { n: "Uva", kcal: 300 }] }),
    { ...come("2026-06-10", 500), id: "b", slotId: "", off: true, name: "Bolo" },
    come("2026-06-11", 700, { items: [{ n: "Risoto", kcal: 700 }] }),
  ]);
  assert.deepEqual(x.meals.map((m) => [m.name, m.kcal]), [["Janta", 1700], ["Por fora", 500]]);
  assert.deepEqual(x.foods.map((f) => [f.name, f.kcal, f.times]), [["Risoto", 1400, 2], ["Bolo", 500, 1], ["Uva", 300, 1]]);
});

test("semana: só segunda até hoje, e só dia com anotação", () => {
  const db = banco([come("2026-06-07", 999), come("2026-06-08", 1700), come("2026-06-11", 4600), come("2026-06-12", 300), { ...come("2026-06-12", null), id: "p", slotId: "", pending: true }]);
  const ver = (hoje) => limpo(carregar(SCRIPTS).rodar("dietWeekEaten(db, hoje)", { db, hoje }));
  const x = ver(HOJE);
  assert.deepEqual(Object.keys(x), ["1", "4", "5"]);
  assert.deepEqual([x[4].iso, x[4].kcal, x[4].plus, x[5].kcal, x[5].plus], ["2026-06-11", 4600, false, 300, true]);
  assert.deepEqual(Object.keys(ver("2026-06-07")), ["0"]); // domingo fecha a semana de antes
});

const meses = (log, hoje, saude = SAUDE) => limpo(carregar(SCRIPTS).rodar("dietMonths(db, saude, { today: hoje }).map((m) => ({ key: m.key, media: m.a.kcalAvg, closed: m.closed, dias: m.a.days.map((d) => d.iso), isNow: m.isNow, off: m.off, peso: m.weight, gasto: m.a.spend && m.a.spend.tdee, picos: m.x.peaks.length }))", { db: banco(log), saude, hoje }));

test("mês a mês: vira o ano, hoje não entra e cada mês usa a balança da época", () => {
  const saude = { weighIns: [{ id: 1, date: "2026-12-29", weight: 80, bmr: 1500 }, { id: 2, date: "2027-02-10", weight: 78, bmr: 1400 }] };
  const log = [come("2026-12-30", 1800), come("2026-12-31", 2200), come("2027-01-01", 1500), { ...come("2027-01-01", 200), id: "b", slotId: "", off: true, name: "Bolo" }, come("2027-02-14", 1000), come("2027-02-15", 9000)];
  const x = meses(log, "2027-02-15", saude);
  assert.deepEqual(x.map((m) => [m.key, m.media, m.closed, m.isNow]), [["2026-12", 2000, 2, false], ["2027-01", 1700, 1, false], ["2027-02", 1000, 1, true]]);
  assert.deepEqual(x[0].dias, ["2026-12-30", "2026-12-31"]);
  assert.equal(x[1].dias.length, 31);
  assert.deepEqual(x.map((m) => m.peso), [80, null, 78]);
  assert.deepEqual(x.map((m) => Math.round(m.gasto)), [2100, 2100, 1960]);
  assert.equal(x[1].off, 200);
  assert.deepEqual(meses([], HOJE), []);
  assert.deepEqual(meses([come(HOJE, 500)], HOJE).map((m) => [m.key, m.media, m.closed]), [["2026-06", null, 0]]);
});

test("tendência: desce de verdade, e festa no fim não vira subida", () => {
  const dias = Array.from({ length: 14 }, (_, i) => come(`2026-05-${String(18 + i).padStart(2, "0")}`, 2400 - i * 20));
  const ver = (log) => limpo(carregar(SCRIPTS).rodar("(() => { const a = dietAnalysis(db, saude, { today: hoje }); return dietTrend(a, dietInsights(a, dietGoal(db))); })()", { db: banco(log), saude: SAUDE, hoje: HOJE }));
  const x = ver(dias);
  assert.equal(Math.round(x.perWeek), -140);
  assert.deepEqual(x.weeks.map((w) => [w.iso, w.n]), [["2026-05-18", 7], ["2026-05-25", 7]]);
  assert.equal(Math.round(ver([...dias, come("2026-06-01", 5000)]).perWeek), -140);
  assert.equal(ver(dias.slice(0, 5)).perWeek, null);
});
