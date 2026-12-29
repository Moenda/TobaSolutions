/* v3.11: Semana do Kitchen. Comida e datas fictícias. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const SCRIPTS = ["assets/toba-common.js", "TobaKitchen/js/kitchen-recipes.js", "TobaKitchen/js/semana-contas.js"];
const SEG = "2026-06-15"; // segunda
const p = (id, date, recipeId, meal, extra = {}) => ({ id, date, recipeId, meal, servings: 1, ...extra });
const livre = (id, date, name, meal, extra = {}) => ({ id, date, name, emoji: "🍕", meal, servings: 1, ...extra });
const banco = (plan, cooked = [], extra = {}) => ({ plan, cooked, pantry: [], shopping: {}, extras: [], ...extra });
const json = (x) => JSON.parse(JSON.stringify(x));

test("receita já feita não pede mais ingrediente na lista de compras", () => {
  const t = carregar(SCRIPTS);
  const db = banco([p("a", SEG, "ovos-mexidos", "cafe"), p("b", "2026-06-18", "feijoada", "almoco")]);
  const antes = t.rodar("kitchenShoppingPending(db, seg)", { db, seg: SEG });
  db.cooked.push({ id: "c", recipeId: "feijoada", date: "2026-06-18", planId: "b" });
  assert.ok(t.rodar("kitchenShoppingPending(db, seg)", { db, seg: SEG }) < antes);
  assert.equal(t.rodar("kitchenPlanToBuy(db, seg).length", { db, seg: SEG }), 1);
});

test("copiar da semana anterior pula dia que passou e o que já está igual, e leva a comida escrita à mão", () => {
  const t = carregar(SCRIPTS);
  const db = banco([p("a", "2026-06-08", "ovos-mexidos", "cafe"), p("b", "2026-06-11", "feijoada", "almoco", { servings: 6 }), livre("c", "2026-06-12", "Comer fora", "janta", { done: true }), p("d", "2026-06-19", "ovos-mexidos", "cafe")]);
  const lista = json(t.rodar("weekCopyList(db, seg, hoje)", { db, seg: SEG, hoje: "2026-06-17" }));
  assert.deepEqual(lista, [
    { date: "2026-06-18", meal: "almoco", servings: 6, recipeId: "feijoada" },
    { date: "2026-06-19", meal: "janta", servings: 1, name: "Comer fora", emoji: "🍕" },
  ]);
  db.plan.push(...lista.map((x, i) => ({ id: `n${i}`, ...x })));
  assert.equal(t.rodar("weekCopyList(db, seg, hoje).length", { db, seg: SEG, hoje: "2026-06-17" }), 0);
});

test("comida escrita à mão aparece no resumo e não atrapalha compras nem kcal", () => {
  const t = carregar(SCRIPTS);
  const db = banco([livre("a", SEG, "Sobra", "almoco"), p("x", SEG, "receita-que-sumiu", "janta"), { id: "z", date: SEG, meal: "janta" }]);
  const r = t.rodar("calcKitchenSummary(db, seg)", { db, seg: SEG });
  assert.equal(r.todayPlan.length, 1);
  assert.equal(r.todayPlan[0].name, "Sobra");
  assert.equal(r.weekPlanned, 1);
  assert.equal(t.rodar("kitchenShoppingPending(db, seg)", { db, seg: SEG }), 0);
  assert.equal(t.rodar("kitchenDayKcal(db, seg)", { db, seg: SEG }), 0);
  assert.equal(t.rodar("kitchenPlanDone(db, db.plan[0])", { db }), false);
});

test("o sorteio respeita a refeição, não repete a excluída e sempre devolve algo", () => {
  const t = carregar(SCRIPTS);
  const db = banco([p("a", SEG, "ovos-mexidos", "cafe")]);
  for (const meal of ["cafe", "almoco", "lanche", "janta", "sobremesa"]) {
    for (const v of [0, 0.3, 0.7, 0.9999999]) {
      const r = t.rodar("weekLuck(db, seg, meal, { rnd: () => v, not: ['ovos-mexidos'] })", { db, seg: SEG, meal, v });
      assert.ok(r.meals.includes(meal));
      assert.notEqual(r.id, "ovos-mexidos");
    }
  }
});

test("o próximo rango segue a hora e pula o que já foi", () => {
  const t = carregar(SCRIPTS);
  const db = banco([p("j", SEG, "onigiri-atum", "janta"), p("c", SEG, "ovos-mexidos", "cafe"), livre("a", SEG, "Sobra", "almoco")]);
  const prox = (h) => (t.rodar("weekNext(db, seg, h)", { db, seg: SEG, h }) || {}).id;
  assert.equal(prox(8), "c");
  assert.equal(prox(12), "a");
  db.plan[2].done = true;
  assert.equal(prox(12), "j");
});
