/* v3.07: contas do Combustível. Etanol só se compara com etanol, palpite do odômetro e volta atrás. Dados fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const regras = () => carregar(["assets/toba-common.js", "TobaRacing/js/racing-metrics.js", "TobaRacing/TobaDrive/js/drive-metrics.js"]);
const tanque = (date, odometer, liters, x = {}) => ({ id: date, date, odometer, liters, price: 6, total: liters * 6, fuel: "gasolina", full: true, missed: false, note: "", ...x });
const plano = (v) => JSON.parse(JSON.stringify(v));
// gasolina a 12 km/l, um tanque de etanol a 8,4 e volta pra gasolina
const flex = [tanque("2026-05-01", 1000, 40), tanque("2026-05-10", 1480, 40), tanque("2026-05-20", 1960, 40, { fuel: "etanol" }), tanque("2026-05-30", 2296, 40), tanque("2026-06-08", 2776, 40)];

test("o trecho é do combustível que tava no tanque, não do que entrou depois", () => {
  const t = regras();
  const s = plano(t.rodar("calcRacingSummary({ fuelings: f, car: { tank: 50 } }, new Date(2026, 5, 10))", { f: flex }));
  assert.deepEqual(s.segments.map((x) => x.fuels.join()), ["gasolina", "gasolina", "etanol", "gasolina"]);
  assert.equal(s.byFuel.gasolina, 12);
  assert.equal(s.byFuel.etanol, 8.4);
  assert.ok(Math.abs(s.ethanol.ratio - 0.7) < 1e-9);
  assert.equal(s.trend.status, "normal", "gasolina contra gasolina: igual");
  assert.equal(s.rangeKm, 600, "autonomia com a gasolina que tá no tanque");
  const eta = plano(t.rodar("calcRacingSummary({ fuelings: f }, new Date(2026, 5, 10))", { f: flex.slice(0, 4) }));
  assert.equal(eta.trend, null, "1º tanque de etanol não vira pé de chumbo");
});

test("troféu de pé leve já ganho não some com a régua nova", () => {
  const t = regras();
  // gasolina 12, etanol 8, gasolina 12: a média geral cai e o último já valia pé leve
  assert.equal(t.rodar("calcRacingPlayer({ fuelings: f }, '2026-12-31').stats.racingEco", { f: flex }), 1);
});

test("parcial de outro combustível vira mistura", () => {
  const t = regras();
  const f = [tanque("2026-05-01", 1000, 40), tanque("2026-05-05", 1200, 10, { fuel: "etanol", full: false }), tanque("2026-05-10", 1480, 30)];
  const [seg] = plano(t.rodar("calcRacingSegments({ fuelings: f })", { f }));
  assert.deepEqual([seg.fuels.join("+"), seg.kml], ["gasolina+etanol", 12]);
});

test("odômetro: digitou só o final", () => {
  const t = regras();
  const palpite = (a, b) => t.rodar("racingOdoGuess(a, b)", { a, b });
  assert.equal(palpite("912", 43500), 43912);
  assert.equal(palpite("100", 43500), 44100, "virou o milhar");
  assert.equal(palpite("500", 43500), 44500, "nunca repete o último");
  assert.equal(palpite("4", 43500), null);
  assert.equal(palpite("43912", 43500), null, "digitou inteiro");
  assert.equal(palpite("912", 0), null);
});

test("dedo errado: pergunta só quando o número é estranho", () => {
  const t = regras();
  const db = { car: { tank: 50 }, fuelings: [tanque("2026-05-01", 1000, 40)] };
  const duvidas = (data) => plano(t.rodar("racingFuelingDoubts(db, data)", { db, data })).length;
  assert.equal(duvidas(tanque("2026-05-10", 1480, 40)), 0);
  assert.equal(duvidas(tanque("2026-05-10", 14800, 40)), 1, "zero a mais no odômetro");
  assert.equal(duvidas(tanque("2026-05-10", 1480, 60)), 1, "não cabe no tanque");
  assert.equal(duvidas(tanque("2026-05-10", 1480, 40, { price: 59 })), 1);
});

test("etanol ou gasolina", () => {
  const t = regras();
  const duelo = (g, e, s) => plano(t.rodar("calcFuelDuel(g, e, s)", { g, e, s: s || null }));
  assert.equal(duelo(6, 4.1).winner, "etanol");
  assert.equal(duelo(6, 4.3).winner, "gasolina");
  assert.equal(duelo(6, null).winner, "");
  const s = { ethanol: { ratio: 0.7 }, byFuel: { gasolina: 10 } };
  assert.ok(Math.abs(duelo(6, 3.5, s).save - 10) < 1e-9, "60 da gasolina contra 50 do etanol");
});

test("custo por km sem tanque medido não cobra a 1ª parada", () => {
  const t = regras();
  const f = [tanque("2026-05-01", 1000, 40, { full: false }), tanque("2026-05-20", 1240, 20, { full: false })];
  assert.equal(t.rodar("calcRacingMonth({ fuelings: f }, '2026-05').costPerKm", { f }), 0.5);
});

test("sobrou no tanque: viagem do mesmo dia só conta se saiu depois de anotar", () => {
  const t = regras();
  const at = new Date(2026, 5, 8, 12).getTime();
  const db = { car: { tank: 50 }, fuelings: [...flex.slice(0, 4), { ...flex[4], createdAt: at }] };
  const trips = [{ date: "2026-06-08", km: 30, startedAt: at - 1 }, { date: "2026-06-08", km: 50, startedAt: at + 1 }, { date: "2026-06-09", km: 100, startedAt: at + 9e7 }];
  assert.equal(t.rodar("driveFuelEstimate(db, { trips }, calcRacingSummary).left", { db, trips }), 450);
});

test("memória cheia: nada muda, nem na tela", () => {
  const t = carregar(["assets/toba-common.js", "TobaRacing/js/racing-metrics.js", "TobaRacing/js/racing-core.js"]);
  assert.equal(t.rodar("racingCommit(() => racingDb.fuelings.push(f))", { f: flex[0] }), true);
  t.memoria.limite = 10;
  assert.equal(t.rodar("racingCommit(() => { racingDb.fuelings[0].liters = 1; racingDb.fuelings.push(f); })", { f: flex[1] }), false);
  assert.equal(t.rodar("racingDb.fuelings.length"), 1);
  assert.equal(t.rodar("racingDb.fuelings[0].liters"), 40);
  assert.equal(t.ler("TOBA_RACING_DB").fuelings.length, 1);
});
