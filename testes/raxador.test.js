/* v3.04: contas do Raxador. Dados fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");
const t = carregar(["assets/toba-common.js", "TobaBank/js/bank-core.js", "TobaBank/js/raxador-contas.js"]);
const js = (v) => JSON.parse(JSON.stringify(v));
const calc = (g) => js(t.rodar("calcRax(g)", { g }));
const role = (members, expenses, x = {}) => ({ id: "1", name: "Rolê", date: "2026-12-01", members, expenses: expenses.map((e, i) => ({ id: String(i), desc: "x", ...e })), ...x });
const igual = (nomes) => Object.fromEntries(nomes.map((n) => [n, 100 / nomes.length]));
const zera = (r) => {
  const b = Object.fromEntries(r.people.map((p) => [p.name, p.balance]));
  r.pix.forEach((p) => { b[p.from] += p.amount; b[p.to] -= p.amount; });
  assert.ok(Object.values(b).every((v) => v === 0), JSON.stringify(b));
};

test("100 por 3: nenhum centavo some e os Pix zeram a conta", () => {
  const n = ["Cloba", "Gon", "Killua"];
  const r = calc(role(n, [{ amount: 100, payer: "Gon", shares: igual(n) }]));
  assert.deepEqual(r.people.map((p) => p.used), [3334, 3333, 3333]);
  zera(r);
});

test("rolê aleatório: soma das partes = total e os Pix sempre zeram", () => {
  let s = 7;
  const rnd = (n) => (s = (s * 16807) % 2147483647) % n;
  const n = ["A", "B", "C", "D", "E", "F"];
  for (let k = 0; k < 200; k++) {
    const g = role(n, Array.from({ length: 1 + rnd(9) }, () => ({ amount: (1 + rnd(99999)) / 100, payer: n[rnd(6)], shares: Object.fromEntries(n.map((x) => [x, rnd(4) * 10 + 1])) })));
    let r = calc(g);
    assert.equal(r.people.reduce((a, p) => a + p.used, 0), r.total);
    zera(r);
    assert.ok(r.pix.length < n.length);
    g.payments = [];
    const combinado = r.pix;
    for (const p of combinado) {
      g.payments.push({ id: String(g.payments.length), from: p.from, to: p.to, amount: p.amount / 100 });
      r = calc(g);
      zera(r);
      assert.deepEqual(r.pix, combinado.slice(g.payments.length));
    }
    assert.equal(r.settled, true);
  }
});

test("gasto novo depois do Pix pago: refaz a conta com o que já foi pago", () => {
  const n = ["Cloba", "Gon"];
  const g = role(n, [{ amount: 100, payer: "Cloba", shares: igual(n) }], { payments: [{ id: "p", from: "Gon", to: "Cloba", amount: 50 }] });
  assert.equal(calc(g).settled, true);
  g.expenses.push({ id: "9", desc: "gelo", amount: 20, payer: "Gon", shares: igual(n) });
  assert.deepEqual(calc(g).pix, [{ from: "Cloba", to: "Gon", amount: 1000 }]);
});

test("quem saiu da lista (rolê antigo) continua na conta", () => {
  const r = calc(role(["Cloba"], [{ amount: 60, payer: "Cloba", shares: { Cloba: 50, Gon: 50 } }]));
  assert.deepEqual(r.pix, [{ from: "Gon", to: "Cloba", amount: 3000 }]);
  assert.equal(r.people.find((p) => p.name === "Gon").gone, true);
});

test("formato antigo: involved, sem divisão nenhuma e fatias que somam 99,9", () => {
  const n = ["Cloba", "Gon", "Killua"];
  zera(calc(role(n, [{ amount: 90, payer: "Cloba", involved: ["Gon", "Killua"] }, { amount: 10, payer: "Gon" }, { amount: 100, payer: "Gon", shares: { Cloba: 33.3, Gon: 33.3, Killua: 33.3 } }])));
});

const split = (mode, vals, total) => js(t.rodar("raxReadSplit(m, r, t)", { m: mode, t: total, r: Object.entries(vals).map(([name, value]) => ({ name, on: value !== false, value: value === false ? null : value })) }));

test("divisão por valor: quem fica em branco divide o resto", () => {
  const r = split("valor", { Cloba: 50, Gon: null, Killua: null, Maga: false }, 10001);
  assert.equal(r.error, "");
  assert.deepEqual(r.parts, { Cloba: 5000, Gon: 2501, Killua: 2500 });
  const g = role(["Cloba", "Gon", "Killua"], [{ amount: 100.01, payer: "Cloba", shares: r.shares }]);
  assert.deepEqual(calc(g).people.map((p) => p.used), [5000, 2501, 2500]);
});

test("divisão que não fecha é barrada", () => {
  assert.equal(split("valor", { Cloba: 60, Gon: 30 }, 10000).error, "falta");
  assert.equal(split("valor", { Cloba: 60, Gon: 50 }, 10000).error, "passou");
  assert.equal(split("pct", { Cloba: 33.3, Gon: 33.3, Killua: 33.3 }, 10000).error, "");
  assert.equal(split("pct", { Cloba: 60, Gon: 30 }, 10000).error, "falta");
  assert.equal(split("igual", { Cloba: false }, 10000).error, "ninguem");
});

test("trocar nome leva gastos, fatias e Pix junto (até trocando dois entre si)", () => {
  const n = ["Cloba", "Gon"];
  const g = role(n, [{ amount: 100, payer: "Cloba", shares: { Cloba: 20, Gon: 80 } }], { me: "Gon", payments: [{ id: "p", from: "Gon", to: "Cloba", amount: 10 }] });
  const r = js(t.rodar("(raxRename(g, { Cloba: 'Gon', Gon: 'Cloba' }), g)", { g }));
  assert.equal(r.expenses[0].payer, "Gon");
  assert.deepEqual(r.expenses[0].shares, { Gon: 20, Cloba: 80 });
  assert.deepEqual([r.payments[0].from, r.payments[0].to, r.me], ["Cloba", "Gon", "Cloba"]);
});
