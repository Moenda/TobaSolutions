/* v3.00: virou o mês, o orçamento do Gastos continua; e gravação que falha não deixa rastro. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const BANK = ["assets/toba-common.js", "TobaBank/js/bank-core.js", "TobaBank/js/bank-metrics.js", "TobaBank/js/categorias.js", "TobaBank/js/gastos.js"];
const banco = (months) => ({ version: 29, config: { startDate: "2026-10-01", fixedExpenses: [] }, months, transactions: [], installments: [] });
const orcamento = (months, mes) => ({ ...carregar(BANK).rodar("calcBankDailyBudget(b, m)", { b: banco(months), m: mes }) });

test("mês sem orçamento usa o último que teve, mesmo pulando mês", () => {
  assert.deepEqual(orcamento({ "2026-12": { dailyBudget: 100 } }, "2027-01"), { value: 100, from: "2026-12" });
  assert.deepEqual(orcamento({ "2026-10": { dailyBudget: 80 }, "2026-12": { fixedExpensesSnapshot: [] } }, "2027-01"), { value: 80, from: "2026-10" });
});

test("orçamento próprio manda, zero de propósito continua zero, mês futuro não conta", () => {
  assert.deepEqual(orcamento({ "2026-12": { dailyBudget: 100 }, "2027-01": { dailyBudget: 60 } }, "2027-01"), { value: 60, from: "" });
  assert.deepEqual(orcamento({ "2026-12": { dailyBudget: 100 }, "2027-01": { dailyBudget: 0 } }, "2027-01"), { value: 0, from: "" });
  assert.deepEqual(orcamento({ "2027-02": { dailyBudget: 100 } }, "2027-01"), { value: 0, from: "" });
  assert.deepEqual(orcamento({}, "2027-01"), { value: 0, from: "" });
});

test("o resumo do portal e o do Gastos já abrem o mês novo com orçamento", () => {
  const t = carregar(BANK);
  const r = t.rodar("calcBankMonthSummary(b, new Date(2027, 0, 1, 10))", { b: banco({ "2026-12": { dailyBudget: 100 } }) });
  assert.equal(r.baseDailyBudget, 100);
  assert.equal(r.todayAvailable, 100);
});

function aberto() {
  const t = carregar(BANK);
  t.rodar("onBankDataSaved = () => {}");
  t.memoria.setItem("TOBA_BANK_DB", JSON.stringify(banco({})));
  t.rodar("loadDatabase()");
  return t;
}
const lancar = 'bankCommit(() => db.transactions.push({ id: "1", description: "Pastel do Cloba", amount: 12, category: "comida", date: "2026-12-10" }))';

test("gravou: o gasto fica na tela e no banco", () => {
  const t = aberto();
  assert.equal(t.rodar(lancar), true);
  assert.equal(t.ler("TOBA_BANK_DB").transactions.length, 1);
  assert.equal(t.rodar("db.transactions.length"), 1);
});

test("memória cheia: avisa, não finge que salvou e o banco segue como estava", () => {
  const t = aberto();
  const antes = t.memoria.getItem("TOBA_BANK_DB");
  t.memoria.limite = 1;
  assert.equal(t.rodar(lancar), false);
  assert.equal(t.rodar("db.transactions.length"), 0);
  assert.equal(t.memoria.getItem("TOBA_BANK_DB"), antes);
  assert.ok(t.avisos.some((a) => a.title === "Não salvou"));
});

test("banco ilegível: não grava nada por cima", () => {
  const t = carregar(BANK);
  t.rodar("onBankDataSaved = () => {}");
  t.memoria.setItem("TOBA_BANK_DB", "{quebrado");
  t.rodar("loadDatabase()");
  assert.equal(t.rodar(lancar), false);
  assert.equal(t.memoria.getItem("TOBA_BANK_DB"), "{quebrado");
});
