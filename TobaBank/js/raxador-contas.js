/* =====================================================================
 * Toba Bank · Raxador: as contas (v3.04). Regras puras, só leitura.
 * Tudo em CENTAVOS inteiros: a soma das partes é sempre igual ao gasto.
 * ===================================================================== */

const raxCents = (reais) => Math.round((Number(reais) || 0) * 100);

// Divide `total` centavos pelos pesos. O centavo que sobra vai pra quem ficou
// com a maior fração; empate, pra quem vem antes na lista.
function raxSplit(total, weights) {
  const sum = weights.reduce((a, w) => a + w, 0);
  if (!(sum > 0)) return weights.map(() => 0);
  const exact = weights.map((w) => (total * w) / sum);
  const parts = exact.map((v) => Math.floor(v + 1e-6));
  let left = total - parts.reduce((a, v) => a + v, 0);
  exact
    .map((v, i) => ({ i, rest: v - parts[i] }))
    .sort((a, b) => (Math.abs(b.rest - a.rest) > 1e-6 ? b.rest - a.rest : a.i - b.i))
    .forEach(({ i }) => {
      if (left > 0) { parts[i]++; left--; }
    });
  return parts;
}

// Todo mundo que a conta cita: os participantes e quem saiu da lista mas tem
// gasto (rolês antigos). Ninguém some da divisão calado.
function raxNames(g) {
  const names = new Set(g.members || []);
  (g.expenses || []).forEach((e) => {
    if (e.payer) names.add(e.payer);
    Object.entries(e.shares || {}).forEach(([n, pct]) => { if (pct > 0) names.add(n); });
    if (!e.shares) (e.involved || []).forEach((n) => names.add(n));
  });
  (g.payments || []).forEach((p) => names.add(p.from).add(p.to));
  return [...names];
}

// { nome: peso } de um gasto. `involved` é de rolê bem antigo; sem nada = todos.
function raxWeights(e, members) {
  const shares = Object.entries(e.shares || {}).filter(([, pct]) => pct > 0);
  if (shares.length) return Object.fromEntries(shares);
  const who = e.involved && e.involved.length ? e.involved : members;
  return Object.fromEntries((who.length ? who : [e.payer]).map((n) => [n, 1]));
}

// { nome: centavos } da parte de cada um naquele gasto
function raxExpenseParts(e, members) {
  const w = raxWeights(e, members);
  // na ordem dos participantes, pro centavo cair sempre no mesmo lugar
  const names = Object.keys(w).sort((a, b) => members.indexOf(a) - members.indexOf(b));
  const parts = raxSplit(raxCents(e.amount), names.map((n) => w[n]));
  return Object.fromEntries(names.map((n, i) => [n, parts[i]]));
}

// Menos Pix possível: primeiro quem fecha certinho, depois maior com maior.
function raxTransfers(balances) {
  const list = Object.entries(balances).map(([name, v]) => ({ name, v }));
  const debts = list.filter((x) => x.v < 0).map((x) => ({ name: x.name, v: -x.v }));
  const credits = list.filter((x) => x.v > 0);
  const out = [];
  const pay = (d, c) => {
    const amount = Math.min(d.v, c.v);
    if (amount <= 0) return;
    out.push({ from: d.name, to: c.name, amount });
    d.v -= amount;
    c.v -= amount;
  };
  debts.forEach((d) => {
    const same = credits.find((c) => c.v === d.v);
    if (same) pay(d, same);
  });
  const next = (arr) => arr.filter((x) => x.v > 0).sort((a, b) => b.v - a.v)[0];
  for (let d = next(debts), c = next(credits); d && c; d = next(debts), c = next(credits)) pay(d, c);
  return out;
}

/* A conta inteira do rolê:
 * { total, people: [{ name, paid, used, balance, gone }], pix: [{ from, to, amount }],
 *   payments, settled }   (centavos; balance > 0 = tem a receber, já com os Pix feitos) */
function calcRax(g) {
  const members = g.members || [];
  const names = raxNames(g);
  const paid = {}, used = {}, gross = {}, net = {};
  names.forEach((n) => (paid[n] = used[n] = 0));
  let total = 0;
  (g.expenses || []).forEach((e) => {
    const cents = raxCents(e.amount);
    const parts = Object.entries(raxExpenseParts(e, members));
    total += cents;
    if (paid[e.payer] === undefined) return; // gasto sem pagador: só entra no total
    paid[e.payer] += cents;
    parts.forEach(([n, v]) => (used[n] += v));
  });
  names.forEach((n) => (gross[n] = net[n] = paid[n] - used[n]));
  const payments = (g.payments || []).map((p) => ({ ...p, cents: raxCents(p.amount) }));
  payments.forEach((p) => {
    net[p.from] += p.cents;
    net[p.to] -= p.cents;
  });

  // Quem já tinha um Pix combinado continua com o mesmo: o plano sai da conta
  // cheia e o que foi pago é descontado dele. Só refaz se a conta mudou depois.
  const plan = raxTransfers(gross).map((t) => ({ ...t }));
  const fits = payments.every((p) => {
    const t = plan.find((x) => x.from === p.from && x.to === p.to);
    if (!t || t.amount < p.cents) return false;
    t.amount -= p.cents;
    return true;
  });
  const pix = fits ? plan.filter((t) => t.amount > 0) : raxTransfers(net);

  return {
    total,
    people: names.map((name) => ({ name, paid: paid[name], used: used[name], balance: net[name], gone: !members.includes(name) })),
    pix,
    payments,
    settled: pix.length === 0,
  };
}

/* Lê a divisão da folha do gasto. `rows` = [{ name, on, value }] (value null = em
 * branco: divide o que sobrar). Devolve { shares, parts, left, over, error }.
 * mode: "igual" | "valor" (reais) | "pct" */
function raxReadSplit(mode, rows, total) {
  const on = rows.filter((r) => r.on);
  if (!on.length) return { shares: {}, parts: {}, error: "ninguem" };
  const whole = mode === "valor" ? total : 100000; // % com 3 casas
  const toUnit = (v) => (mode === "valor" ? raxCents(v) : Math.round(v * 1000));
  const typed = on.map((r) => (mode === "igual" || r.value === null ? null : Math.max(0, toUnit(r.value))));
  const blanks = typed.filter((v) => v === null).length;
  const left = whole - typed.reduce((a, v) => a + (v || 0), 0);
  // 33,3 três vezes dá 99,9: até meio por cento a conta se ajeita sozinha
  const slack = mode === "pct" && !blanks ? 500 : 0;
  let error = "";
  if (left < -slack) error = "passou";
  else if (!blanks && left > slack) error = "falta";
  else if (blanks && left === 0 && total > 0) error = "sobrou-nada";
  const fill = raxSplit(Math.max(0, left), typed.map((v) => (v === null ? 1 : 0)));
  const units = typed.map((v, i) => (v === null ? fill[i] : v));
  const sum = units.reduce((a, v) => a + v, 0);
  const shares = {};
  on.forEach((r, i) => {
    if (mode === "igual") shares[r.name] = 100 / on.length;
    else if (units[i] > 0) shares[r.name] = (units[i] / (sum || 1)) * 100;
  });
  const cents = error && mode === "valor" ? units : raxSplit(total, on.map((r) => shares[r.name] || 0));
  return { shares, parts: Object.fromEntries(on.map((r, i) => [r.name, cents[i]])), left, error };
}

// Troca de nome: pagador, fatias, Pix e "eu" mudam juntos. map = { antigo: novo }
function raxRename(g, map) {
  const to = (n) => (Object.hasOwn(map, n) ? map[n] : n);
  (g.expenses || []).forEach((e) => {
    e.payer = to(e.payer);
    if (e.shares) e.shares = Object.fromEntries(Object.entries(e.shares).map(([n, v]) => [to(n), v]));
    if (e.involved) e.involved = e.involved.map(to);
  });
  (g.payments || []).forEach((p) => {
    p.from = to(p.from);
    p.to = to(p.to);
  });
  if (g.me) g.me = to(g.me);
}

// Já entrou em algum gasto ou Pix? (esse não dá pra tirar do rolê)
function raxHasHistory(g, name) {
  return raxNames({ ...g, members: [] }).includes(name);
}

// Quem é "tu" no rolê: o marcado nele ou o do rolê mais novo que tenha esse nome.
function raxMe(groups, g) {
  const names = raxNames(g);
  if (g.me && names.includes(g.me)) return g.me;
  const known = [...groups].sort((a, b) => String(b.date).localeCompare(String(a.date))).map((x) => x.me).filter(Boolean);
  return known.find((n) => names.includes(n)) || "";
}
