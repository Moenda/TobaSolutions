/* v3.14: Lista de compras do Kitchen. Tudo fictício. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const SCRIPTS = ["assets/toba-common.js", "TobaKitchen/js/kitchen-recipes.js", "TobaKitchen/js/kitchen-core.js", "TobaKitchen/js/compras-contas.js"];
const SEG = "2026-06-15";
const json = (x) => JSON.parse(JSON.stringify(x));
const x = (id, name, aisle, mais = {}) => ({ id, name, aisle, qty: "", checked: false, addedAt: 1, ...mais });
const banco = (mais = {}) => ({ version: 1, cooked: [], pantry: [], plan: [], shopping: {}, extras: [], extrasRecent: [], lastTrip: null, ...mais });
const frango = { id: "p1", date: SEG, recipeId: "frango-batata-doce", meal: "almoco", servings: 2 };
const ler = (t, texto) => json(t.rodar("shopReadText(x).map((i) => [i.name, i.qty, i.item ? i.item.id : null])", { x: texto }));

test("texto vira itens com quantidade", () => {
  const t = carregar(SCRIPTS);
  assert.deepEqual(ler(t, "2 leite, pão francês 6\n1,5 kg de batata; limões"), [["Leite", "2", "leite"], ["Pão francês", "6", "pao-frances"], ["Batata", "1,5 kg", "batata"], ["Limão", "", "i-limao"]]);
  assert.deepEqual(ler(t, "3x ovos\nleite x2\nCerveja: 12 latas"), [["Ovo", "3", "i-ovo"], ["Leite", "2", "leite"], ["Cerveja", "12 latas", "cerveja"]]);
  assert.deepEqual(ler(t, "pão e gelo"), [["Pão", "", null], ["Gelo", "", null]]);
  assert.deepEqual(ler(t, "1. arroz\n2) feijão carioca\n- [ ] café\nleite, leite"), [["Arroz", "", "arroz"], ["Feijão carioca", "", "feijao"], ["Café", "", "cafe"], ["Leite", "", "leite"]]);
  assert.deepEqual(ler(t, " ,\n ; 12 "), [["12", "", null]]);
});

test("a lista que o Toba manda volta inteira", () => {
  const t = carregar(SCRIPTS);
  assert.deepEqual(ler(t, "🛒 Lista do Toba · 15/06 – 21/06\n\n🥬 Hortifruti\n• Maçã: 6\n• Tomate\n\n🥩 Açougue\n• Peito de frango: 800 g\n\n🧂 Confere se tem: sal, óleo"), [["Maçã", "6", "maca"], ["Tomate", "", "i-tomate"], ["Peito de frango", "800 g", "i-frango"]]);
});

test("palpite de corredor olha a palavra inteira", () => {
  const t = carregar(SCRIPTS);
  const q = (n) => t.rodar("shopGuessAisle(n)", { n });
  assert.equal(q("Macarrão integral"), "mercearia");
  assert.equal(q("Gatorade"), null);
  assert.equal(q("Batata palha"), "mercearia");
  assert.equal(q("Água sanitária"), "limpeza");
  assert.equal(q("Água tônica"), "bebidas");
  assert.equal(q("Pão de queijo"), "padaria");
  assert.equal(q("Queijo coalho"), "frios");
  assert.equal(q("Panela"), null);
  assert.equal(q("Papel toalha dupla folha"), "limpeza");
});

test("ingrediente da receita e escolhido iguais são uma linha só, somada, e marcam juntos", () => {
  const t = carregar(SCRIPTS);
  const db = banco({ plan: [frango], extras: [x("a", "Peito de frango", "acougue", { itemId: "i-frango", qty: "1 kg" })] });
  const achar = () => json(t.rodar("shopView(db, seg).all.filter((i) => i.info.name === 'Peito de frango')", { db, seg: SEG }));
  assert.equal(achar().length, 1);
  assert.equal(achar()[0].amountText, "1,3 kg");
  t.rodar("kitchenCheckShopItem(db, { key: 'frango', extra: false, monday: seg, checked: true })", { db, seg: SEG });
  assert.equal(achar()[0].got, true);
  assert.equal(db.extras[0].checked, true);
  t.rodar("kitchenCheckShopItem(db, { key: 'frango', extra: false, monday: seg })", { db, seg: SEG });
  assert.equal(db.extras[0].checked, false);
});

test("quem tem em casa e escolheu mesmo assim vê na lista", () => {
  const t = carregar(SCRIPTS);
  const db = banco({ plan: [frango], pantry: ["frango"] });
  const nomes = () => json(t.rodar("shopView(db, seg).missing.map((i) => i.info.name)", { db, seg: SEG }));
  assert.ok(!nomes().includes("Peito de frango"));
  t.rodar("shopPut(db, { name: 'Peito de frango', aisle: 'acougue', itemId: 'i-frango' })", { db });
  assert.ok(nomes().includes("Peito de frango"));
});

test("fechar a compra tira os escolhidos, guarda pra repetir e o ingrediente não volta a faltar", () => {
  const t = carregar(SCRIPTS);
  const db = banco({ plan: [frango], extras: [x("a", "Leite", "frios", { itemId: "leite", qty: "2", checked: true }), x("b", "Gelo", "bebidas", { checked: true }), x("c", "Café", "mercearia", { itemId: "cafe" })], shopping: { [SEG]: { checked: ["frango"] } } });
  assert.equal(t.rodar("shopClose(db, seg, 5)", { db, seg: SEG }), 3);
  assert.deepEqual(db.extras.map((e) => e.name), ["Café"]);
  assert.deepEqual(json(db.extrasRecent), [{ name: "Gelo", aisle: "bebidas" }]);
  assert.deepEqual(json(db.lastTrip.keys), ["frango"]);
  assert.equal(db.lastTrip.items.length, 3);
  const v = json(t.rodar("(() => { const v = shopView(db, seg); return [v.cart.length, v.paid.length]; })()", { db, seg: SEG }));
  assert.deepEqual(v, [0, 1]);
  assert.equal(t.rodar("shopClose(db, seg, 6)", { db, seg: SEG }), 0);
  assert.equal(db.lastTrip.at, 5);
});

test("igual não duplica: comprado volta a faltar", () => {
  const t = carregar(SCRIPTS);
  const db = banco({ extras: [x("a", "Leite", "frios", { itemId: "leite", qty: "2", checked: true })] });
  assert.equal(t.rodar("shopPut(db, { name: 'Leite', aisle: 'frios', itemId: 'leite' }).was", { db }), "back");
  assert.equal(t.rodar("shopPut(db, { name: 'leite', aisle: 'frios', qty: '3' }).was", { db }), "same");
  assert.equal(db.extras.length, 1);
  assert.equal(db.extras[0].qty, "3");
});

test("ordem do mercado: a da pessoa primeiro, Outros por último, key estranha ignorada", () => {
  const t = carregar(SCRIPTS);
  const keys = json(t.rodar("kitchenAisles(db).map((a) => a.key)", { db: { aisleOrder: ["limpeza", "sumiu", "outros", "horti", "limpeza"] } }));
  assert.deepEqual(keys.slice(0, 2), ["limpeza", "horti"]);
  assert.equal(keys[keys.length - 1], "outros");
  assert.equal(keys.length, t.rodar("KITCHEN_AISLES.length"));
});

test("banco antigo entra sem os campos novos e mais e menos na quantidade", () => {
  const t = carregar(SCRIPTS);
  const db = json(t.rodar("normalizeKitchenDb({ cooked: [], plan: [], lastTrip: { items: 'x' } })"));
  assert.deepEqual(db.aisleOrder, []);
  assert.deepEqual(db.lastTrip, { items: [], keys: [] });
  const passo = (q, d) => t.rodar("shopStepQty(q, d)", { q, d });
  assert.equal(passo("", 1), "1");
  assert.equal(passo("1", -1), "");
  assert.equal(passo("1,5 kg", 1), "2 kg");
  assert.equal(passo("2 pés", 1), "3 pés");
  assert.equal(t.rodar("shopSwapUnit('2', 'g')"), "500 g");
});

/* v3.28: segurar o item edita nome, corredor e emoji */
const naPrateleira = (t, db, nome) => json(t.rodar("shopShelf(db).filter((i) => i.name === nome)", { db, nome }));
const editar = (t, db, ref, novo) => t.rodar("shopEditItem(db, ref, novo)", { db, ref, novo });

test("editar digitado conserta a lista, os recentes e a última compra", () => {
  const t = carregar(SCRIPTS);
  const db = banco({
    extras: [x("a", "Vnagre de cloba", "limpeza", { qty: "2", checked: true })],
    extrasRecent: [{ name: "vnagre de Cloba", aisle: "limpeza" }, { name: "Gelo", aisle: "bebidas" }],
    lastTrip: { at: 1, monday: SEG, keys: [], items: [{ name: "Vnagre de cloba", aisle: "limpeza", qty: "" }] },
  });
  assert.equal(editar(t, db, { name: "Vnagre de cloba" }, { name: " Vinagre  de cloba ", aisle: "temperos", emoji: "🍶" }), "");
  assert.deepEqual(json(db.extras[0]), x("a", "Vinagre de cloba", "temperos", { qty: "2", checked: true }));
  assert.deepEqual(json(db.extrasRecent), [{ name: "Vinagre de cloba", aisle: "temperos" }, { name: "Gelo", aisle: "bebidas" }]);
  assert.deepEqual(json(db.lastTrip.items), [{ name: "Vinagre de cloba", aisle: "temperos", qty: "" }]);
  assert.deepEqual(naPrateleira(t, db, "Vnagre de cloba"), []);
  assert.deepEqual(naPrateleira(t, db, "Vinagre de cloba"), [{ id: null, name: "Vinagre de cloba", emoji: "🍶", aisle: "temperos" }]);
  const linha = json(t.rodar("shopView(db, seg).all[0].info", { db, seg: SEG }));
  assert.deepEqual(linha, { name: "Vinagre de cloba", emoji: "🍶", aisle: "temperos" });
});

test("editar item do catálogo vale na prateleira, na lista e no texto digitado, e volta ao original", () => {
  const t = carregar(SCRIPTS);
  const db = banco({ extras: [x("a", "Álcool", "limpeza", { itemId: "alcool" })] });
  assert.equal(editar(t, db, { itemId: "alcool" }, { name: "Álcool gel", aisle: "higiene", emoji: "" }), "");
  assert.deepEqual(naPrateleira(t, db, "Álcool gel"), [{ id: "alcool", name: "Álcool gel", emoji: "🧴", aisle: "higiene" }]);
  const v = json(t.rodar("shopView(db, seg).all.map((i) => [i.info.name, i.aisle.key])", { db, seg: SEG }));
  assert.deepEqual(v, [["Álcool gel", "higiene"]]);
  assert.equal(t.rodar("shopReadText('2 álcool gel', shopShelf(db))[0].item.id", { db }), "alcool");
  assert.equal(editar(t, db, { itemId: "alcool" }, { name: "Álcool", aisle: "limpeza", emoji: "🧴" }), "");
  assert.deepEqual(json(db.shopEdits), {});
  assert.equal(db.extras[0].name, "Álcool");
});

test("ingrediente de receita editado segue sendo o mesmo ingrediente", () => {
  const t = carregar(SCRIPTS);
  const db = banco({ plan: [frango] });
  assert.equal(editar(t, db, { itemId: "i-frango" }, { name: "Sassami", aisle: "frios", emoji: "" }), "");
  t.rodar("shopPut(db, { name: 'Sassami', aisle: 'frios', itemId: 'i-frango', qty: '1 kg' })", { db });
  const v = json(t.rodar("shopView(db, seg).all.filter((i) => i.info.name === 'Sassami').map((i) => [i.key, i.aisle.key, i.amountText])", { db, seg: SEG }));
  assert.deepEqual(v, [["frango", "frios", "1,3 kg"]]);
});

test("nome vazio ou repetido não muda nada", () => {
  const t = carregar(SCRIPTS);
  const db = banco({ extras: [x("a", "Gelo", "bebidas")] });
  const antes = json(db);
  assert.equal(editar(t, db, { name: "Gelo" }, { name: "  ", aisle: "bebidas", emoji: "" }), "empty");
  assert.equal(editar(t, db, { name: "Gelo" }, { name: "arróz", aisle: "bebidas", emoji: "" }), "taken");
  assert.deepEqual(json(db), antes);
  assert.equal(editar(t, db, { name: "Gelo" }, { name: "GELO", aisle: "bebidas", emoji: "" }), ""); // só a caixa mudou
  assert.equal(db.extras[0].name, "GELO");
});

test("apagar digitado some de tudo e o desfazer devolve", () => {
  const t = carregar(SCRIPTS);
  const db = banco({ extras: [x("a", "Gelo", "bebidas"), x("b", "Vela", "limpeza")], extrasRecent: [{ name: "Gelo", aisle: "bebidas" }], lastTrip: { at: 1, monday: SEG, keys: [], items: [{ name: "Gelo", aisle: "bebidas", qty: "" }] } });
  editar(t, db, { name: "Gelo" }, { name: "Gelo", aisle: "bebidas", emoji: "🧊" });
  const antes = json(db);
  const volta = t.rodar("shopForget(db, 'Gelo')", { db });
  assert.deepEqual(naPrateleira(t, db, "Gelo"), []);
  assert.deepEqual([db.extras.length, db.extrasRecent.length, db.lastTrip.items.length], [1, 0, 0]);
  volta(db);
  assert.deepEqual(naPrateleira(t, db, "Gelo")[0].emoji, "🧊");
  assert.deepEqual(json(db.extrasRecent), antes.extrasRecent);
  assert.deepEqual(json(db.lastTrip), antes.lastTrip);
});

test("banco antigo sem shopEdits abre, e a home lê sem o campo", () => {
  const t = carregar(SCRIPTS);
  assert.deepEqual(json(t.rodar("normalizeKitchenDb({ version: 1 }).shopEdits")), {});
  assert.deepEqual(json(t.rodar("normalizeKitchenDb({ shopEdits: [1] }).shopEdits")), {});
  assert.equal(t.rodar("kitchenShoppingPending(db, seg)", { db: { extras: [x("a", "Gelo", "bebidas")] }, seg: SEG }), 1);
});

test("digitado antigo com nome de item do catálogo é editado junto com ele", () => {
  const t = carregar(SCRIPTS);
  const db = banco({ extras: [x("a", "alcool", "outros")] });
  assert.equal(editar(t, db, { itemId: "alcool" }, { name: "Álcool gel", aisle: "limpeza", emoji: "" }), "");
  assert.deepEqual(json(t.rodar("shopView(db, seg).all.map((i) => i.info.name)", { db, seg: SEG })), ["Álcool gel"]);
  assert.equal(json(t.rodar("shopShelf(db).filter((i) => !i.id)", { db })).length, 0);
});
