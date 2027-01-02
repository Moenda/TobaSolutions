/* v3.41: comida que chega pelo 📥 Colar entra nas listas, uma por nome. Dados fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const SCRIPTS = ["assets/toba-common.js", "TobaKitchen/js/kitchen-recipes.js", "TobaDiet/js/diet-foods.js", "TobaDiet/js/diet-metrics.js"];
const HOJE = "2026-06-10";
const limpo = (x) => JSON.parse(JSON.stringify(x));
const comida = (id, name, mais = {}) => ({ id, name, emoji: "🍽️", cat: "extra", u: "g", kcal: 100, p: 1, c: 1, f: 1, m: {}, ...mais });
const colada = (id, name, mais) => comida(id, name, { gone: true, paste: true, ...mais });
const busca = (foods, q, log = []) => limpo(carregar(SCRIPTS).rodar("dietSearch(db, q).map((f) => f.ref)", { db: { version: 1, foods, log }, q }));

test("comida nova do texto é achada na busca", () => {
  const t = carregar(SCRIPTS);
  const foods = limpo(t.rodar("dietParseEaten({ foods: [] }, texto, hoje).foods", { texto: "COMI | hoje | 16:00 | Lanche\n- Torta do Cloba | 100 g | 300 kcal 5 p 40 c 12 g", hoje: HOJE }));
  assert.equal(foods.length, 1);
  assert.deepEqual(busca(foods, "torta do cloba"), [`u:${foods[0].id}`]);
});

test("repetida aparece uma vez: a última colada, a editada ou a do catálogo", () => {
  assert.deepEqual(busca([colada("1", "Torta do Cloba"), colada("2", "torta do cloba")], "torta do cloba"), ["u:2"]);
  assert.deepEqual(busca([comida("1", "Torta do Cloba"), colada("2", "Torta do Cloba")], "torta do cloba"), ["u:1"]);
  assert.deepEqual(busca([colada("1", "Cerejas")], "cereja"), ["f:cereja"]);
  const t = carregar(SCRIPTS);
  assert.deepEqual(limpo(t.rodar("dietOwnFoods(db).to", { db: { foods: [colada("1", "Torta"), colada("2", "Torta")] } })), { "u:1": "u:2", "u:2": "u:2" });
});

test("colada antiga volta se tá numa anotação; apagada não", () => {
  const log = [{ items: [{ ref: "u:1", qty: 1, m: "g" }, { ref: "u:2", qty: 1, m: "g" }] }, { kcal: 10 }];
  assert.deepEqual(busca([comida("1", "Torta do Cloba", { gone: true })], "torta do", log), ["u:1"]);
  assert.deepEqual(busca([comida("9", "Torta do Cloba", { gone: true })], "torta do", log), []);
  assert.deepEqual(busca([comida("1", "Torta do Cloba", { gone: true, del: true })], "torta do", log), []);
});

test("tirar da lista leva as coladas de mesmo nome e não apaga nada do banco", () => {
  const t = carregar(SCRIPTS);
  const db = { foods: [colada("1", "Torta"), colada("2", "Torta"), colada("3", "Suco do Cloba")], log: [] };
  const r = limpo(t.rodar("(dietForgetFood(db, db.foods[1]), { vis: dietOwnFoods(db).foods.map((f) => f.id), n: db.foods.length, acha: dietFood(db, 'u:1').name })", { db }));
  assert.deepEqual(r, { vis: ["3"], n: 3, acha: "Torta" });
});

test("plano: caloria da linha vale mais que a colada; sem caloria, usa a colada", () => {
  const t = carregar(SCRIPTS);
  const ler = (linha) => limpo(t.rodar("dietParsePlan(db, texto)", { db: { foods: [colada("1", "Torta do Cloba")], log: [] }, texto: `TOBA PLANO\n07:00 | Café | todos | casa\n- Torta do Cloba | 100 g${linha}` }));
  const com = ler(" | 300 kcal 5 p 40 c 12 g");
  assert.equal(com.foods[0].kcal, 300);
  assert.equal(com.slots[0].items[0].ref, `u:${com.foods[0].id}`);
  assert.equal(ler("").slots[0].items[0].ref, "u:1");
});
