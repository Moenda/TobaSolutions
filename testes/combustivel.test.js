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

/* v3.09: tanque sem odômetro e 📥 Colar do Cloba */
const base = [tanque("2026-05-01", 1000, 40), tanque("2026-05-10", 1480, 40)]; // 12 km/l
const semOdo = [tanque("2026-05-20", null, 40), tanque("2026-05-30", null, 20)];
const resumo = (t, f) => plano(t.rodar("calcRacingSummary({ fuelings: f, car: { tank: 50 } }, new Date(2026, 5, 10))", { f }));

test("sem odômetro: conta no gasto, não mexe na média e o palpite sai da média", () => {
  const t = regras();
  const f = [...semOdo, ...base];
  const s = resumo(t, f);
  assert.equal(s.avgKml, 12);
  assert.equal(s.segments.length, 1);
  assert.equal(s.waitingOdo, 2);
  assert.equal(s.lastFill.date, "2026-05-30");
  assert.equal(resumo(t, base).waitingOdo, 0);
  const lista = plano(t.rodar("racingSortedFuelings({ fuelings: f })", { f }));
  assert.deepEqual(lista.map((x) => [x.odometer, !!x.odoEst]), [[1000, false], [1480, false], [1960, true], [2200, true]]);
  assert.equal(f[0].odometer, null, "o palpite não vai pro banco");
  const mes = plano(t.rodar("calcRacingMonth({ fuelings: f }, '2026-05')", { f }));
  assert.deepEqual([mes.count, mes.spent, mes.kmEst], [4, 840, true]);
});

test("o próximo odômetro de verdade mede todos juntos e acerta o palpite", () => {
  const t = regras();
  const f = [...base, ...semOdo, tanque("2026-06-08", 2480, 40)]; // 1000 km com 100 L
  const s = resumo(t, f);
  assert.deepEqual([s.lastSegment.kml, s.lastSegment.tanks, s.waitingOdo], [10, 3, 0]);
  assert.deepEqual(plano(t.rodar("racingSortedFuelings({ fuelings: f })", { f })).map((x) => x.odometer), [1000, 1480, 1880, 2080, 2480]);
  const st = plano(t.rodar("calcRacingPlayer({ fuelings: f }, '2026-12-31').stats", { f }));
  assert.deepEqual([st.racingRoad, st.racingKm, st.racingFuelings], [480, 1480, 5], "1000 km em 3 tanques não é bate e volta");
  assert.equal(t.rodar("calcRacingPlayer({ fuelings: f }, '2026-05-31').stats.racingKm", { f }), 480, "estimado não dá km de troféu");
});

test("sem odômetro antes do primeiro, ou todos sem", () => {
  const t = regras();
  const antes = plano(t.rodar("racingSortedFuelings({ fuelings: f })", { f: [tanque("2026-04-20", null, 40), ...base] }));
  assert.deepEqual(antes.map((x) => x.odometer), [520, 1000, 1480]);
  const s = resumo(t, semOdo);
  assert.deepEqual([s.count, s.avgKml, s.segments.length, s.rangeKm], [2, null, 0, null]);
  const mes = plano(t.rodar("calcRacingMonth({ fuelings: f }, '2026-05')", { f: semOdo }));
  assert.deepEqual([mes.spent, mes.km, mes.costPerKm], [360, null, null]);
});

test("odômetro estimado nunca acusa erro nem puxa o palpite pra trás", () => {
  const t = regras();
  const db = { fuelings: [...base, ...semOdo] };
  // o palpite diz 2200, mas o painel real marcava 2100: vale o painel
  assert.equal(t.rodar("racingOdoClash(db, d)", { db, d: tanque("2026-06-08", 2100, 30) }), null);
  assert.equal(t.rodar("racingOdoClash(db, d).date", { db, d: tanque("2026-06-08", 1400, 30) }), "2026-05-10");
  assert.equal(t.rodar("racingOdoClash(db, d).date", { db, d: tanque("2026-06-08", 1480, 30) }), "2026-05-10");
  assert.equal(t.rodar("racingOdoGuess('912', 43500, 45300)"), 44912);
  assert.equal(t.rodar("racingOdoGuess('312', 43500, 45300)"), 45312);
});

const colar = () => carregar(["assets/toba-common.js", "TobaRacing/js/racing-metrics.js", "TobaRacing/js/combustivel-colar.js"]);
const RECIBOS = "```\n**TANQUE | 20/05/2026**\n- Combustível | Gasolina Comum\n- Litros | 43,50 litros\n- Total | R$ 261,00\nTANQUE | 30/05/2026\nCombustível | Posto X Etanol\n- Quantidade | 40\n- Preço | 4,190\n- Odômetro | 2.480 km\n- Encheu | não\n- Obs | aditivada\n```";
const lerTanques = (t, texto) => plano(t.rodar("fuelParsePaste(texto, '2026-06-10')", { texto }));

test("📥 lê vários recibos de uma vez", () => {
  const { tanks, errors } = lerTanques(colar(), RECIBOS);
  assert.deepEqual(errors, []);
  assert.deepEqual(tanks, [
    { date: "2026-05-20", odometer: null, liters: 43.5, price: 6, total: 261, fuel: "gasolina", full: true, missed: false, note: "" },
    { date: "2026-05-30", odometer: 2480, liters: 40, price: 4.19, total: 167.6, fuel: "etanol", full: false, missed: false, note: "aditivada" },
  ]);
  const ruim = lerTanques(colar(), "TANQUE | 11/06/2026\n- Litros | 40\nTANQUE | hoje\n- Total | 100\n- constructor | 1");
  assert.equal(ruim.tanks.length, 0);
  assert.equal(ruim.errors.length, 3, "futuro, linha desconhecida e sem litros");
});

test("📥 colar de novo não duplica, e completa o odômetro que faltava", () => {
  const t = colar();
  const plan = (fuelings, texto) => plano(t.rodar("fuelPastePlan({ fuelings }, fuelParsePaste(texto, '2026-06-10').tanks, 500)", { fuelings, texto }));
  const um = plan(base, RECIBOS);
  assert.deepEqual(um.rows.map((r) => r.kind), ["new", "new"]);
  assert.deepEqual(um.list.slice(0, 2), plano(base));
  assert.equal(new Set(um.list.map((f) => f.id)).size, 4);
  const dois = plan(um.list, RECIBOS);
  assert.deepEqual(dois.rows.map((r) => r.kind), ["same", "same"]);
  assert.deepEqual(dois.list, um.list);
  const tres = plan(um.list, "TANQUE | 20/05/2026\n- Litros | 43,50\n- Odômetro | 1.990");
  assert.equal(tres.rows[0].kind, "odo");
  assert.deepEqual(tres.list[2], { ...um.list[2], odometer: 1990 });
  const torto = plan(base, "TANQUE | 20/05/2026\n- Litros | 43,50\n- Odômetro | 1.200");
  assert.equal(torto.list[2].odometer, null, "odômetro que não bate fica de fora");
  assert.equal(torto.warnings.length, 1);
  assert.equal(plan([], "TANQUE | 20/05/2026\n- Litros | 40\nTANQUE | 20/05/2026\n- Litros | 40").list.length, 2, "dois iguais no mesmo texto são dois");
});
