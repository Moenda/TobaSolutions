/* v2.94: o abastecimento só oferece o Toba Bank quando o gasto ainda não tá lá. Dados fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

test("combustível: quando oferece lançar no Bank", () => {
  const t = carregar(["assets/toba-common.js", "TobaRacing/js/racing-metrics.js"]);
  const hoje = "2026-06-10";
  const tanque = { total: 200.1, date: hoje };
  const oferece = (bank, pending = [], fueling = tanque) => t.rodar("racingBankOffer(bank, pending, fueling, hoje)", { bank, pending, fueling, hoje });
  const banco = (...transactions) => ({ transactions });
  assert.equal(oferece(banco({ amount: 200.1, date: "2026-05-10" }, { amount: 50, date: hoje })), true);
  assert.equal(oferece(banco({ amount: 200.1, date: "2026-06-11" })), false, "já lançado");
  assert.equal(oferece({ transactions: [], installments: [{ totalAmount: 200.1, startDate: hoje }] }), false, "parcelado");
  assert.equal(oferece(banco(), [{ id: "n1", amount: 200.1, date: hoje }]), false, "cartão já avisou");
  assert.equal(oferece(null), false, "não usa o Bank");
  assert.equal(oferece(banco(), [], { total: null, date: hoje }), false, "sem valor");
  assert.equal(oferece(banco(), [], { total: 200, date: "2026-05-01" }), false, "anotando tanque antigo");
});
