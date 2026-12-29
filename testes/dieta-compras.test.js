/* v2.88: o plano da dieta vira lista de compras. Plano fictício. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const SCRIPTS = ["assets/toba-common.js", "TobaKitchen/js/kitchen-recipes.js", "TobaDiet/js/diet-foods.js", "TobaDiet/js/diet-metrics.js", "TobaDiet/js/diet-shopping.js"];
const HOJE = "2026-06-10";
const slot = (id, days, items) => ({ id, name: id, time: "12:00", place: "casa", days, menus: [items], items });
const todo = [0, 1, 2, 3, 4, 5, 6];
const banco = (slots, mais = {}) => ({ version: 1, plan: { slots }, foods: [], log: [], ...mais });
const comprar = (db, kitchenDb = null) => {
  const t = carregar(SCRIPTS);
  const lista = t.rodar("dietShopping(db, hoje, { kitchenDb: k })", { db, hoje: HOJE, k: kitchenDb });
  return Object.fromEntries(lista.map((x) => [x.name, x]));
};

test("soma a semana, vira cru e conta em unidade", () => {
  const x = comprar(banco([
    slot("cafe", todo, [{ ref: "f:ovo", qty: 2, m: "un" }, { ref: "f:ovo-mexido", qty: 1, m: "un" }]),
    slot("almoco", [1, 2, 3, 4, 5], [{ ref: "f:arroz", qty: 100, m: "g" }, { ref: "f:frango-peito", qty: 150, m: "g" }, { ref: "f:azeite", qty: 1, m: "cs" }]),
  ]));
  assert.equal(x.Ovo.qty, "21 un");
  assert.equal(x.Arroz.qty, "200 g"); // 500 g prontos
  assert.equal(x["Peito de frango"].qty, "1,1 kg"); // 750 g prontos
  assert.equal(x["Peito de frango"].itemId, "i-frango");
  assert.equal(`${x.Azeite.state} ${x.Azeite.qty} ${x.Azeite.on}`, "has  false");
});

test("salada vira os ingredientes e lanche de rua fica de fora", () => {
  const x = comprar(banco([slot("janta", todo, [{ ref: "f:salada", qty: 1, m: "por", sal: ["alface", "tomate"] }, { ref: "f:coxinha", qty: 1, m: "un" }])]));
  assert.deepEqual(Object.keys(x), ["Alface", "Tomate"]);
  assert.equal(x.Alface.qty, "2 pés");
  assert.equal(x.Tomate.qty, "6 un");
});

test("o que já tá na lista ou em casa vem desmarcado", () => {
  const db = banco([slot("cafe", todo, [{ ref: "f:banana", qty: 1, m: "un" }, { ref: "f:tomate", qty: 1, m: "un" }, { ref: "f:maca", qty: 1, m: "un" }])]);
  const x = comprar(db, { pantry: ["tomate"], extras: [{ id: "a", itemId: "i-banana", name: "Banana", checked: false }, { id: "b", itemId: "maca", name: "Maçã", checked: true }] });
  assert.equal(x.Banana.state, "lista");
  assert.equal(x.Tomate.state, "casa");
  assert.equal(x["Maçã"].on, true); // já comprada: precisa de novo
});

test("receita do Kitchen e comida da pessoa entram; todo id e seção existem", () => {
  const x = comprar(banco([slot("cafe", [3], [{ ref: "k:ovos-mexidos", qty: 1, m: "por" }, { ref: "u:9", qty: 60, m: "g" }])], { foods: [{ id: "9", name: "Torta do Cloba", emoji: "🥧", cat: "extra", u: "g", kcal: 200, p: 5, c: 20, f: 10, m: {} }] }));
  assert.equal(x.Ovo.qty, "3 un");
  assert.equal(x["Torta do Cloba"].state, "tua");
  const t = carregar(SCRIPTS);
  assert.equal(t.rodar("Object.keys(DIET_SHOP).filter((id) => !DIET_FOODS[id] || (DIET_SHOP[id].item && !kitchenShopItem(DIET_SHOP[id].item))).join()"), "");
  const todas = t.rodar("dietShopping(db, hoje)", { hoje: HOJE, db: banco([slot("tudo", todo, t.rodar("Object.keys(DIET_FOODS).filter((id) => id !== 'salada').map((id) => ({ ref: `f:${id}`, qty: 100, m: 'g' }))"))]) });
  todas.forEach((i) => {
    assert.ok(t.rodar("kitchenAisle(a)", { a: i.aisle }), `${i.name}: ${i.aisle}`);
    assert.ok(i.qty.length <= 20 && !/NaN|undefined/.test(i.qty), `${i.name}: ${i.qty}`);
  });
});
