// 🧭 Tela do Toba Drive (v3.26): contas novas e gravação que falha sem perder nada. Dado fictício.
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar.js");

const D = "TobaRacing/TobaDrive/js/";
const FILES = ["assets/toba-common.js", `${D}drive-metrics.js`, `${D}drive-contas.js`];
const at = (day, h, m = 0) => new Date(2026, 11, day, h, m).getTime();
const CASA = [-23.55, -46.65];
const TRAMPO = [-23.52, -46.6];
const CAFE = [-23.56, -46.66];
const trip = (day, h, from, to, name, min = 25, x = {}) => ({
  id: `${day}-${h}-${name}`, date: `2026-12-${String(day).padStart(2, "0")}`, startedAt: at(day, h), endedAt: at(day, h) + min * 60000,
  name, lat: to[0], lng: to[1], startLat: from[0], startLng: from[1], km: 8, arrived: true, ...x,
});
const pos = (p) => ({ lat: p[0], lng: p[1] });
// 14 a 16 de dezembro de 2026 = segunda a quarta
const semana = [14, 15, 16].flatMap((d) => [trip(d, 8, CASA, TRAMPO, "Trampo"), trip(d, 18, TRAMPO, CASA, "Casa", 35)]);
const db = { favorites: [{ id: "f1", name: "Toca", emoji: "🏠", lat: CASA[0], lng: CASA[1] }], trips: semana, recent: [] };

test("de manhã em casa oferece o trampo, de tarde no trampo oferece a casa", () => {
  const t = carregar(FILES).ctx;
  const am = t.driveUsual(db, pos(CASA), at(17, 8, 20));
  assert.equal(am.name, "Trampo");
  assert.equal(am.times, 3);
  assert.equal(am.secs, 25 * 60);
  const pm = t.driveUsual(db, pos(TRAMPO), at(17, 17, 40));
  assert.equal(pm.name, "Toca"); // nome do favorito manda
  assert.equal(pm.emoji, "🏠");
});

test("não oferece onde tu já tá, nem o que foi uma vez só, nem fora de hora", () => {
  const t = carregar(FILES).ctx;
  assert.equal(t.driveUsual(db, pos(TRAMPO), at(17, 8)), null);
  assert.equal(t.driveUsual({ trips: [trip(16, 8, CASA, CAFE, "Café")] }, pos(CASA), at(17, 8)), null);
  assert.equal(t.driveUsual(db, pos(CASA), at(17, 23)), null);
  assert.equal(t.driveUsual({}, null, at(17, 8)), null);
});

test("sem GPS supõe que tu tá onde chegou por último", () => {
  const t = carregar(FILES).ctx;
  assert.equal(t.driveUsual(db, null, at(17, 8)).name, "Trampo");
  assert.equal(t.driveUsual(db, null, at(17, 18)), null); // última chegada foi em casa
});

test("viagem velha sem ponto de saída ou sem destino não quebra", () => {
  const t = carregar(FILES).ctx;
  const torto = [{ date: "2026-12-10" }, { date: "2026-12-10", arrived: true, lat: null, lng: null, startedAt: at(10, 8) }, trip(15, 8, CASA, TRAMPO, "Trampo", 20, { startLat: undefined }), ...semana];
  assert.equal(t.driveUsual({ trips: torto }, pos(CASA), at(17, 8)).name, "Trampo");
  assert.equal(t.driveUsualTime({ trips: torto }, pos(TRAMPO), pos(CASA)), 25 * 60);
  assert.equal(t.driveUsualTime(db, pos(CAFE), pos(CASA)), null);
});

const ROTA = { cum: [0, 1000, 2000, 3000, 4000], steps: [{ idx: 0, street: "Rua do Cloba" }, { idx: 2, street: "Avenida da Tropa" }], jams: [{ from: 2, to: 3, level: 3, delay: 240 }, { from: 0, to: 1, level: 1, delay: 5 }, { from: 3, to: 4, level: 3, delay: 30 }] };

test("a linha do caminho: trava colada vira uma, leve não aparece, e recalcular não volta pro zero", () => {
  const t = carregar(FILES).ctx;
  const a = t.driveRoad(ROTA, { along: 1000, radars: [{ along: 2000 }] });
  assert.equal(a.car, 0.25);
  assert.equal(a.jams.length, 1);
  assert.deepEqual([a.jams[0].a, a.jams[0].b, a.jams[0].heavy], [0.5, 1, true]);
  assert.equal(a.radars[0], 0.5);
  const b = t.driveRoad(ROTA, { driven: 4000, along: 0 });
  assert.equal(b.car, 0.5);
  assert.equal(t.driveRoad(null).car, 0);
});

test("pior trava diz a rua e some depois que passou", () => {
  const t = carregar(FILES).ctx;
  const w = t.driveWorstJam(ROTA, 500);
  assert.deepEqual([w.delay, w.dist, w.street], [240, 1500, "Avenida da Tropa"]);
  assert.equal(t.driveWorstJam(ROTA, 3500), null);
  assert.equal(t.driveWorstJam({ cum: [0, 9] }), null);
});

test("corrida da chegada só com quem tem tempo, e só se chegou", () => {
  const t = carregar(FILES).ctx;
  const r = t.driveRace({ arrived: true, s: 1200, etaS: 1500, ghost: { s: 1000 } });
  assert.deepEqual([...r].map((l) => [l.id, l.first]), [["me", false], ["plan", false], ["ghost", true]]);
  assert.equal(r[0].part, 0.8);
  assert.equal(t.driveRace({ arrived: false, s: 1200, etaS: 1500 }).length, 0);
  assert.equal(t.driveRace({ arrived: true, s: 1200, etaS: 0 }).length, 0);
});

const CORE = [...FILES, `${D}drive-core.js`];
test("mais de 300 correções continuam todas lá (antes as antigas sumiam)", () => {
  const fixes = Array.from({ length: 340 }, (_, i) => ({ id: `lf${i}`, lat: -23 - i / 1000, lng: -46, head: 10, kmh: 50, at: i + 1 }));
  const radars = fixes.map((f, i) => ({ ...f, id: `rf${i}`, kind: "add" }));
  const t = carregar(CORE).ctx;
  const n = t.normalizeDriveDb({ limitFixes: fixes, radarFixes: radars });
  assert.equal(n.limitFixes.length, 340);
  assert.equal(n.radarFixes.length, 340);
});
