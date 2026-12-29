/* Livro de Receitas (v3.22): o que entra em cada passo, prateleiras da despensa,
 * o que falta indo pra lista e os timers do modo cozinha. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar.js");

const abrir = () => carregar(["assets/toba-common.js", "TobaKitchen/js/kitchen-recipes.js", "TobaKitchen/js/kitchen-core.js", "TobaKitchen/js/receitas-contas.js"]);
const puro = (x) => JSON.parse(JSON.stringify(x));

test("todo ingrediente aparece em algum passo e a soma não passa da receita", () => {
  const t = abrir();
  const erros = puro(t.rodar(`KITCHEN_RECIPES.flatMap((r) => {
    const out = [];
    const soma = {};
    r.steps.forEach((s) => (s.uses || []).forEach((u) => {
      const [id, q] = Array.isArray(u) ? u : [u, undefined];
      const item = r.ingredients.find((i) => i.id === id);
      if (!item) { out.push(r.id + ": passo usa " + id + " que não é da receita"); return; }
      soma[id] = (soma[id] || 0) + (q === undefined ? Number(item.qty) || 0 : q || 0);
    }));
    r.ingredients.forEach((i) => {
      if (!(i.id in soma)) out.push(r.id + ": " + i.id + " não entra em passo nenhum");
      else if (soma[i.id] !== (Number(i.qty) || 0)) out.push(r.id + ": " + i.id + " soma " + soma[i.id]);
    });
    return out;
  })`));
  assert.deepEqual(erros, []);
});

test("passo acompanha as porções; parte da receita também", () => {
  const t = abrir();
  const usos = (id, i, p) => puro(t.rodar("calcStepUses(kitchenRecipe(id), i, p).map((u) => [u.id, u.text])", { id, i, p }));
  assert.deepEqual(usos("frango-batata-doce", 1, 4), [["batata-doce", "600 g"], ["azeite", "2 colheres de sopa"], ["sal", "a gosto"]]);
  assert.deepEqual(usos("onigiri-atum", 5, 4), [["sal", "um pouquinho"]]);
  assert.deepEqual(usos("frango-batata-doce", 0, 2), []);
  assert.deepEqual(usos("b-ovo-cozido", 0, 1), []);
});

test("prateleiras: sai agora, falta pouco, pede mercado; despensa vazia é uma só", () => {
  const t = abrir();
  const prateleiras = (despensa) => puro(t.rodar("calcBookShelves(KITCHEN_RECIPES, despensa).map((s) => [s.key, s.items.map((r) => r.id)])", { despensa }));
  assert.equal(prateleiras([]).length, 1);
  const p = Object.fromEntries(prateleiras(["ovo", "manteiga"]));
  assert.deepEqual(p.ready, ["ovos-mexidos"]);
  assert.ok(p.close.includes("omelete-queijo-tomate"));
  assert.ok(p.far.includes("feijoada"));
  assert.equal(t.rodar(`calcRecipeHome(kitchenRecipe("omelete-queijo-tomate"), ["ovo"]).text`), "falta queijo muçarela e tomate");
  assert.equal(t.rodar(`calcRecipeHome(kitchenRecipe("b-ovo-cozido"), ["ovo"])`), null);
});

test("o que falta vai pra lista uma vez só, na quantidade das porções", () => {
  const t = abrir();
  t.rodar(`kitchenDb.pantry = ["alho"]; kitchenDb.extras = [{ id: "x1", itemId: "i-limao", name: "Limão", aisle: "horti", qty: "1", checked: true }, { id: "x2", name: "batata-doce", aisle: "horti", qty: "1 kg", checked: false }]`);
  assert.deepEqual(puro(t.rodar(`cookMissingToList(kitchenDb, kitchenRecipe("frango-batata-doce"), 8)`)), { added: 2, already: 1 });
  const lista = puro(t.rodar("kitchenDb.extras"));
  assert.deepEqual(lista.map((x) => [x.name, x.qty, x.checked]), [["Limão", "2 un", false], ["batata-doce", "1 kg", false], ["Peito de frango", "1,2 kg", false]]);
  assert.deepEqual(puro(t.rodar(`cookMissingToList(kitchenDb, kitchenRecipe("frango-batata-doce"), 8)`)), { added: 0, already: 3 });
});

test("receita na Semana já tá na lista, até ser feita", () => {
  const t = abrir();
  t.rodar(`kitchenDb.plan = [{ id: "p1", date: "2026-12-17", recipeId: "feijoada", meal: "almoco", servings: 6 }]`);
  const na = () => t.rodar(`isRecipeOnWeekList(kitchenDb, "feijoada", "2026-12-16")`);
  assert.equal(na(), true);
  t.rodar(`kitchenDb.cooked = [{ id: "c1", recipeId: "feijoada", planId: "p1", date: "2026-12-17" }]`);
  assert.equal(na(), false);
});

test("timers: vários juntos, o formato antigo continua valendo, lixo sai", () => {
  const t = abrir();
  const norm = (live) => puro(t.rodar("normalizeCookTimers(live)", { live }));
  assert.deepEqual(norm({ timer: { step: 2, endsAt: 5000, left: 0, alerted: false } }), [{ step: 2, endsAt: 5000, left: 0, alerted: false }]);
  assert.deepEqual(norm({ timer: null }), []);
  assert.deepEqual(norm({ timers: [{ step: 1, endsAt: 9 }, { step: 1, endsAt: 8 }, null, { step: "x", endsAt: 1 }, { step: 3 }, { step: 4, left: 100 }] }).map((x) => x.step), [1, 4]);
  assert.equal(t.rodar("nextCookTimer([{ step: 1, endsAt: 900 }, { step: 2, endsAt: 500 }, { step: 3, endsAt: 50 }, { step: 4, left: 10 }], 100).step"), 2);
  assert.equal(t.rodar("cookTimerPart({ total: 1000, endsAt: 600 }, 100)"), 0.5);
  assert.deepEqual(puro(t.rodar("[formatCookClock(90000), formatCookClock(7200000), formatCookClock(-61000), formatCookClock(0)]")), ["01:30", "2:00:00", "+01:01", "00:00"]);
});
