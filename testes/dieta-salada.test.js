/* v3.34: folhas novas na 🥗 salada e o texto do 📥 Colar. Prato fictício. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const SCRIPTS = ["assets/toba-common.js", "TobaKitchen/js/kitchen-recipes.js", "TobaDiet/js/diet-foods.js", "TobaDiet/js/diet-metrics.js", "TobaDiet/js/diet-shopping.js"];
const limpo = (x) => JSON.parse(JSON.stringify(x));

test("prato colado com espinafre entra sem erro", () => {
  const t = carregar(SCRIPTS);
  const texto = "COMI | 31/12 | 12:00 | Almoço\n- Salada | 1 prato | alface, espinafre";
  const x = limpo(t.rodar("dietParseEaten(db, texto, hoje)", { db: { version: 1, foods: [] }, texto, hoje: "2026-12-31" }));
  assert.deepEqual(x.errors, []);
  assert.deepEqual(x.meals[0].items[0].sal, ["alface", "espinafre"]);
});

test("folhas, apelidos e o que não existe", () => {
  const t = carregar(SCRIPTS);
  const ler = (l) => limpo(t.rodar("dietParseSalad(l)", { l: `SALADA | ${l}` }));
  assert.deepEqual(ler("Agrião, couve, acelga, almeirão e escarola"), { ids: ["agriao", "couve-crua", "acelga", "almeirao", "escarola"], unknown: [] });
  assert.deepEqual(ler("alface roxa, chicória"), { ids: ["alface", "escarola"], unknown: [] });
  assert.deepEqual(ler("alface, isopor").unknown, ["isopor"]);
});

test("todo ingrediente da salada existe no catálogo e a folha vira maço na compra", () => {
  const t = carregar(SCRIPTS);
  assert.deepEqual(limpo(t.rodar("DIET_SALAD.filter((x) => !DIET_FOODS[x.id]).map((x) => x.id)", {})), []);
  const slot = { id: "janta", name: "Janta", time: "19:00", place: "casa", days: [0, 1, 2, 3, 4, 5, 6], items: [{ ref: "f:salada", qty: 1, m: "por", sal: ["espinafre", "couve-crua", "escarola"] }] };
  const lista = limpo(t.rodar("dietShopping(db, hoje, { kitchenDb: null })", { db: { version: 1, plan: { slots: [slot] }, foods: [], log: [] }, hoje: "2026-06-10" }));
  assert.deepEqual(lista.map((x) => `${x.name}: ${x.qty}`), ["Couve: 1 maço", "Escarola: 1 pé", "Espinafre: 1 maço"]);
});
