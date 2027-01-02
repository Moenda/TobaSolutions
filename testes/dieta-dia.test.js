/* v3.40: trocou o plano, a refeição já anotada continua no lugar dela. Dados fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const SCRIPTS = ["assets/toba-common.js", "TobaKitchen/js/kitchen-recipes.js", "assets/toba-rpg.js", "TobaDiet/js/diet-foods.js", "TobaDiet/js/diet-metrics.js"];
const HOJE = "2026-06-10";
const slot = (id, name, time) => ({ id, name, time, place: "casa", days: [0, 1, 2, 3, 4, 5, 6], items: [{ ref: "f:arroz", qty: 100, m: "g" }] });
const comeu = (id, slotId, name, mais = {}) => ({ id, date: HOJE, at: 1, time: "09:00", slotId, name, status: "swap", near: true, kcal: 197, p: 6, c: 19, f: 10, items: [], ...mais });
const banco = (log) => ({ version: 1, goal: {}, plan: { slots: [slot("novo-1", "Café", "06:20"), slot("novo-2", "Almoço", "12:00")] }, foods: [], log });

function dia(log) {
  const t = carregar(SCRIPTS);
  const d = t.rodar("dietDay(db, hoje, { today: hoje })", { db: banco(log), hoje: HOJE });
  const boss = t.rodar("calcDietBossDay(db, hoje, hoje)", {});
  return { slots: d.slots.map((s) => (s.entry ? s.entry.id : null)).join(), extras: d.extras.map((l) => l.id).join(), open: d.open.length, kcal: d.eaten.kcal, ok: d.ok, boss: [boss.ok, boss.marked].join() };
}

test("anotação com id do plano velho entra na refeição de mesmo nome", () => {
  assert.deepEqual(dia([comeu("a", "velho-1", "cafe")]), { slots: "a,", extras: "", open: 1, kcal: 197, ok: 1, boss: "1,1" });
});

test("refeição já marcada no plano novo não perde o lugar", () => {
  assert.deepEqual(dia([comeu("a", "velho-1", "Café"), comeu("b", "novo-1", "Café")]), { slots: "b,", extras: "a", open: 1, kcal: 394, ok: 1, boss: "1,1" });
});

test("por fora, ou nome que não tem no plano, continua por fora", () => {
  const d = dia([comeu("a", "", "Café", { off: true }), comeu("b", "velho-9", "Ceia")]);
  assert.deepEqual([d.slots, d.extras, d.boss], [",", "a,b", "0,0"]);
});
