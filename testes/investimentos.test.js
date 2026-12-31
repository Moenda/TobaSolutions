/* v3.03: contas dos Investimentos. Dados fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const ARQUIVOS = ["assets/toba-common.js", "TobaBank/js/bank-core.js", "TobaBank/js/investimento-contas.js", "TobaBank/js/investimento.js", "TobaBank/js/investimento-carteira.js"];
const fundo = (id, extra) => ({ id, name: id, isCofrinho: false, deposits: [], withdrawals: [], balanceLogs: [], isFinished: false, ...extra });
const perto = (a, b, folga = 0.01) => assert.ok(Math.abs(a - b) < folga, `${a} devia ser ${b}`);
const abre = (funds = []) => {
  const t = carregar(ARQUIVOS);
  t.rodar("db.investmentFunds = f", { f: funds });
  return t;
};

const cdb = () => fundo("cdb", { deposits: [{ id: "1", date: "2026-06-01", amount: 1000 }], balanceLogs: [{ id: "2", date: "2026-12-01", amount: 1060 }] });

test("aporte no mesmo dia, depois do saldo, soma por cima; lançamento antigo sem o campo segue igual", () => {
  const f = cdb();
  f.deposits.push({ id: "3", date: "2026-12-01", amount: 500 });
  const t = abre();
  const antigo = t.rodar("getFundStats(f)", { f });
  assert.equal(antigo.balance, 1060);
  f.deposits[1].afterLog = true;
  const novo = t.rodar("getFundStats(f)", { f });
  assert.equal(novo.balance, 1560);
  perto(novo.profit, 60);
  assert.equal(t.rodar("fundValueAt(f, '2026-12-01').value", { f }), 1560);
});

test("saldo novo no mesmo dia troca o valor e já conta com o que entrou", () => {
  const f = cdb();
  f.deposits.push({ id: "3", date: "2026-12-01", amount: 500, afterLog: true });
  const r = abre().rodar("(putBalance(f, '2026-12-01', 1565), { logs: f.balanceLogs.length, saldo: getFundStats(f).balance, lucro: getFundStats(f).profit })", { f });
  assert.equal(r.logs, 1);
  assert.equal(r.saldo, 1565);
  perto(r.lucro, 65);
});

test("menos de 15 dias de história não vira projeção maluca", () => {
  const f = fundo("novo", { deposits: [{ id: "1", date: "2026-12-01", amount: 1000 }], balanceLogs: [{ id: "2", date: "2026-12-03", amount: 1010 }] });
  const s = abre().rodar("getFundStats(f)", { f });
  assert.equal(s.isEarly, true);
  assert.equal(s.projection.profitAmount, 0);
  perto(s.profit, 10);
});

test("a base do mês soma todos os investimentos", () => {
  const dois = [cdb(), { ...cdb(), id: "outro", name: "outro" }];
  const m = abre(dois).rodar("calcMonthlyYields()['2026-07']");
  assert.equal(m.investBase, 2000);
  perto(m.investYield / m.investBase, 0.06 * (31 / 183), 0.0001);
});

test("resgatado: o rendimento do último trecho entra no mês e o patrimônio dele acaba na saída", () => {
  const f = { ...cdb(), isFinished: true, closeAmount: 1100, closeDate: "2026-12-11", irAmount: 10 };
  f.balanceLogs.push({ id: "9", date: "2026-12-11", amount: 1100, isSystem: true });
  const t = abre([f]);
  perto(t.rodar("Object.values(calcMonthlyYields()).reduce((a, m) => a + m.investYield, 0)"), 100);
  const curva = t.rodar("calcPortfolioCurve('all', '2026-12-20')");
  assert.equal(curva[0].value, 1000);
  assert.equal(curva[curva.length - 1].value, 0);
});

test("a curva termina no mesmo valor e lucro da carteira de hoje", () => {
  const cof = fundo("cofre", { isCofrinho: true, deposits: [{ id: "1", date: "2026-08-01", amount: 300 }], withdrawals: [{ id: "2", date: "2026-10-01", amount: 9 }] });
  const f = cdb();
  f.withdrawals.push({ id: "4", date: "2026-11-01", amount: 20, isIncome: true });
  const t = abre([f, cof]);
  const fim = t.rodar("calcPortfolioCurve('1y', '2026-12-20')").pop();
  perto(fim.value, t.rodar("portfolioTotal()"));
  perto(fim.gain, t.rodar("getFundStats(db.investmentFunds[0]).profit") + 9);
});

test("quanto rendeu no saldo novo desconta aporte e retirada do caminho", () => {
  const f = cdb();
  f.deposits.push({ id: "5", date: "2026-12-05", amount: 200 });
  const r = abre().rodar("gainAtBalance(f, '2026-12-11', 1270)", { f });
  perto(r.gain, 10);
  assert.equal(r.days, 10);
});

test("marca redonda só quando passa", () => {
  const t = abre();
  assert.equal(t.rodar("crossedMark(4900, 5100)"), 5000);
  assert.equal(t.rodar("crossedMark(5100, 5200)"), 0);
  assert.equal(t.rodar("crossedMark(5100, 4900)"), 0);
});
