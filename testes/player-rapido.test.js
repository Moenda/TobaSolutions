// ⚡ Conta do jogador mais leve (v3.48): as contas de uma passada só dão o mesmo número das de antes. Dado fictício.
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar.js");
const { bancos } = require("./cloba-ficticio.js");

const FILES = ["assets/toba-common.js", "TobaHealth/js/health-metrics.js"];
const HOJE = "2027-03-18";
const puro = (x) => JSON.parse(JSON.stringify(x));

test("nota do dia: muitos dias de uma vez = um dia por vez", () => {
  const t = carregar(FILES).ctx;
  const health = bancos(HOJE, 400).TOBA_HEALTH_DB;
  const juntas = puro(t.calcWatchDayScores(health, HOJE));
  const soltas = Object.keys(health.watch.days).sort().map((date) => ({ date, r: t.calcWatchDayScore(health, date) }))
    .filter((x) => x.r).map((x) => ({ date: x.date, score: x.r.score }));
  assert.ok(juntas.length > 300);
  assert.deepEqual(juntas, puro(soltas));
});

test("recorde de passos e km em 1 ano = relendo o ano inteiro a cada dia", () => {
  const t = carregar(FILES).ctx;
  const health = bancos(HOJE, 900).TOBA_HEALTH_DB;
  const days = health.watch.days;
  delete days["2026-02-10"]; // buraco no meio
  days["2026-05-05"].steps = null;
  days["2026-06-06"].steps = 30000;
  const num = (iso) => Date.parse(`${iso}T00:00:00Z`) / 86400000;
  const dates = Object.keys(days).sort();
  const jeitoAntigo = dates.filter((date, i) => {
    const ano = dates.slice(0, i).filter((d) => num(d) >= num(date) - 365).map((d) => days[d]);
    if (ano.filter((d) => Number(d.steps) > 0).length < 365 / 2) return false;
    const steps = Math.max(0, ...ano.map((d) => Number(d.steps) || 0));
    const m = Math.max(0, ...ano.map((d) => Number(d.distanceM) || 0));
    return (steps > 0 && Number(days[date].steps) > steps) || (m > 0 && Number(days[date].distanceM) > m);
  });
  const novo = puro(t.calcWatchDayRecords(health, HOJE)).map((x) => x.date);
  assert.ok(novo.includes("2026-06-06"));
  assert.deepEqual(novo, jeitoAntigo);
});

test("peso do corpo no dia do treino: lista fora de ordem, empate e antes da 1ª pesagem", () => {
  const t = carregar(FILES).ctx;
  const banco = { weighIns: [
    { date: "2027-02-10T07:30", weight: 80 }, { date: "2027-01-05", weight: 84 }, { date: "2027-02-10T07:30", weight: 79 },
    { date: "2027-03-01T22:00", weight: 78 }, { date: "2027-03-02", weight: 0 }, null,
  ] };
  assert.equal(t.calcBodyWeightOn(banco, "2026-12-01"), 84);
  assert.equal(t.calcBodyWeightOn(banco, "2027-02-09"), 84);
  assert.equal(t.calcBodyWeightOn(banco, "2027-02-10"), 79);
  assert.equal(t.calcBodyWeightOn(banco, "2027-03-01"), 78);
  assert.equal(t.calcBodyWeightOn(banco, ""), 84);
  assert.equal(t.calcBodyWeightOn({}, "2027-03-01"), 75);
});
