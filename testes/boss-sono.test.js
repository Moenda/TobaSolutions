// 👿 Boss do Sono (v3.25): contas da tela e o recomeçar que não apaga história. Dado fictício.
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar.js");

const FILES = ["assets/toba-common.js", "TobaHealth/js/health-core.js", "TobaHealth/js/health-metrics.js", "TobaHealth/js/boss-contas.js"];
const plain = (x) => JSON.parse(JSON.stringify(x));
const at = (iso, h, m = 0) => new Date(`${iso}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`);

// lates[i] = minutos depois da hora de deitar na noite i (null = sem relógio)
function banco(t, run, nights) {
  const days = {};
  nights.forEach(([date, bed, min = 420]) => { const start = t.sleepBossAt(date, bed); days[date] = { sleep: { start, end: start + (min + 10) * 60000, min } }; });
  return { watch: { days }, sleepBoss: { v: 1, runs: [run] } };
}
const RUN = { start: "2026-12-07", from: 780, goal: 700, step: 20, wake: 1140, need: 450 };
const semana = (t, start, bed, n = 7) => Array.from({ length: n }, (_, i) => [t.tobaAddDays(start, i), bed]);

test("noites que faltam contam a de hoje, inclusive depois da meia-noite", () => {
  const t = carregar(FILES).ctx;
  const db = banco(t, RUN, semana(t, "2026-12-07", 760, 3));
  assert.equal(t.calcBossNightsLeft(t.calcSleepBoss(db, at("2026-12-09", 14))), 4);
  assert.equal(t.calcBossNightsLeft(t.calcSleepBoss(db, at("2026-12-10", 0, 40))), 4);
});

test("fase da noite: dia, largar o celular e passou da hora", () => {
  const t = carregar(FILES).ctx;
  const db = banco(t, RUN, []); // alvo 00:40
  const f = (now) => t.calcBossNow(t.calcSleepBoss(db, now), now.getTime());
  assert.equal(f(at("2026-12-09", 14)).phase, "day");
  assert.equal(f(at("2026-12-10", 0, 9)).phase, "day");
  assert.equal(f(at("2026-12-10", 0, 10)).phase, "phone");
  assert.deepEqual([f(at("2026-12-10", 0, 50)).phase, f(at("2026-12-10", 0, 50)).still], ["bed", "full"]);
  assert.equal(f(at("2026-12-10", 1, 5)).still, "scratch");
  assert.equal(f(at("2026-12-10", 2, 0)).still, "gone");
  assert.equal(f(at("2026-12-10", 6, 0)).phase, "day"); // já é a noite seguinte
});

test("golpes que faltam: diz se ainda dá pra vencer", () => {
  const t = carregar(FILES).ctx;
  const now = at("2026-12-12", 14); // 6 noites lutadas, falta a de hoje
  const ok = t.calcBossBlows(t.calcSleepBoss(banco(t, RUN, semana(t, "2026-12-07", 760, 4).concat([["2026-12-11", 1000], ["2026-12-12", 1000]])), now));
  assert.deepEqual(plain(ok), { left: 10, nights: 1, crits: 1, beds: 1, can: true });
  const no = t.calcBossBlows(t.calcSleepBoss(banco(t, RUN, semana(t, "2026-12-07", 1000, 6)), now));
  assert.equal(no.can, false);
});

test("nível virou: conta se caiu ou fugiu, até a primeira luta nova", () => {
  const t = carregar(FILES).ctx;
  const now = at("2026-12-13", 14);
  const won = t.calcBossNews(t.calcSleepBoss(banco(t, RUN, semana(t, "2026-12-07", 760)), now));
  assert.deepEqual([won.won, won.target, won.diff], [true, 740, 20]);
  const lost = t.calcBossNews(t.calcSleepBoss(banco(t, RUN, semana(t, "2026-12-07", 1000)), now));
  assert.deepEqual([lost.won, lost.left, lost.diff], [false, 70, 0]);
  assert.equal(t.calcBossNews(t.calcSleepBoss(banco(t, RUN, semana(t, "2026-12-07", 760, 8)), at("2026-12-14", 14))), null);
  assert.equal(t.calcBossNews(t.calcSleepBoss(banco(t, RUN, []), at("2026-12-08", 14))), null);
});

test("escada: vencidos, agora e os que faltam até a meta", () => {
  const t = carregar(FILES).ctx;
  const db = banco(t, RUN, semana(t, "2026-12-07", 1000).concat(semana(t, "2026-12-14", 760)));
  const road = t.calcBossRoad(t.calcSleepBoss(db, at("2026-12-22", 14)));
  assert.deepEqual(plain(road.map((s) => [s.level, s.target, s.state, s.weeks.length])), [[1, 760, "won", 2], [2, 740, "now", 1], [3, 720, "next", 0], [4, 700, "next", 0]]);
  assert.equal(road[3].final, true);
  assert.equal(road[2].start, "2026-12-28");
  // trono defendido: a escada fica toda vencida
  const curta = { ...RUN, goal: 760 };
  const def = t.calcBossRoad(t.calcSleepBoss(banco(t, curta, semana(t, "2026-12-07", 760)), at("2026-12-15", 14)));
  assert.deepEqual(plain(def.map((s) => s.state)), ["won"]);
});

test("recomeçar guarda a luta velha e só some a que nem teve noite", () => {
  const t = carregar(FILES).ctx;
  const old = { ...RUN, start: "2026-10-01", end: "2026-10-20" };
  assert.deepEqual(plain(t.bossCloseRuns([old, RUN], "2026-12-18")), [old, { ...RUN, end: "2026-12-17" }]);
  assert.deepEqual(plain(t.bossCloseRuns([old, { ...RUN, start: "2026-12-18" }], "2026-12-18")), [old]);
  assert.deepEqual(plain(t.bossCloseRuns(undefined, "2026-12-18")), []);
  // o XP da campanha velha não muda
  const db = banco(t, RUN, semana(t, "2026-12-07", 760));
  const antes = t.calcSleepBoss(db, at("2026-12-17", 14)).wins;
  db.sleepBoss.runs = t.bossCloseRuns(db.sleepBoss.runs, "2026-12-18");
  assert.equal(t.calcSleepBoss(db, at("2026-12-17", 14)).wins, antes);
});
