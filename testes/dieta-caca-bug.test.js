/* v3.52: caça aos bugs do Ozemtoba. Dados fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const t = carregar(["assets/toba-common.js", "TobaKitchen/js/kitchen-recipes.js", "assets/toba-rpg.js", "TobaDiet/js/diet-foods.js", "TobaDiet/js/diet-metrics.js"]);
const puro = (x) => JSON.parse(JSON.stringify(x));
const TODOS = [0, 1, 2, 3, 4, 5, 6];
const cafe = (id, time, days = TODOS) => ({ id, name: "Café", time, days, items: [] });
const muda = (antes, depois, guardado) => puro(t.rodar("dietReminderMoves(A, B, (id) => G[id] || null)", { A: antes, B: depois, G: guardado }));
const aviso = (times, days = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]) => ({ title: "x", message: "y", times, days });

test("trocou o plano: o lembrete vai pra refeição nova e o velho para de tocar", () => {
  const r = muda([cafe("a", "07:00"), { ...cafe("b", "15:00"), name: "Lanche" }], [cafe("n", "06:20")], { a: aviso(["07:00"]), b: aviso(["15:00"]) });
  assert.deepEqual(r.clear, ["a", "b"]);
  assert.deepEqual(r.set.n.times, ["06:20"]);
});
test("café de todo dia virou um por dia: cada um toca só no dia dele", () => {
  const r = muda([cafe("a", "07:00")], [cafe("seg", "06:00", [1]), cafe("ter", "08:00", [2])], { a: aviso(["07:00"]) });
  assert.deepEqual([r.set.seg.days, r.set.ter.days], [["MO"], ["TU"]]);
  const volta = muda([cafe("seg", "06:00", [1]), cafe("ter", "06:00", [2])], [cafe("a", "07:00")], { seg: aviso(["06:00"], ["MO"]), ter: aviso(["06:00"], ["TU"]) });
  assert.deepEqual(volta.set.a.days, ["MO", "TU"]);
});
test("mudou a hora da refeição: lembrete junto; hora escolhida na mão fica", () => {
  assert.deepEqual(muda([cafe("a", "07:00")], [cafe("a", "08:00")], { a: aviso(["07:00"]) }).set.a.times, ["08:00"]);
  assert.deepEqual(muda([cafe("a", "07:00")], [cafe("a", "08:00")], { a: aviso(["06:45"]) }), { clear: [], set: {} });
});

test("0.125 não vira 125, e 1.200 continua mil e duzentos", () => {
  assert.deepEqual(puro(t.rodar('["0.125", "1.200", "1,5", "12.5"].map(dietParseNumber)')), [0.125, 1200, 1.5, 12.5]);
});
test("copiar o plano e colar de volta: meia grama e macro que falta não mudam", () => {
  const db = { foods: [{ id: "f-x", name: "Torta do Cloba", u: "g", kcal: 200, p: null, c: 20, f: null, m: {} }], plan: { slots: [{ ...cafe("a", "07:00"), place: "casa", items: [{ ref: "u:f-x", qty: 12.5, m: "g" }] }] } };
  const txt = t.rodar("dietPlanText(DB)", { DB: db });
  assert.match(txt, /\| 12,5 g \| 25 kcal 2,5 c$/m);
});

test("boss: duas lutas marcadas juntas contam uma vez só", () => {
  const run = (boss) => puro(t.rodar("(({ active, weeks }) => [active, weeks.length])(calcDietBoss(DB, \"2026-06-10\"))", { DB: { plan: { slots: [] }, log: [], boss } }));
  assert.deepEqual(run({ runs: [{ start: "2026-06-08" }, { start: "2026-06-08" }] }), [true, 1]);
  assert.deepEqual(run({ runs: [{ start: "2026-06-11" }] }), [true, 0]);
});
