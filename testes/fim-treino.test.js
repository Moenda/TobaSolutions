/* v3.28: o fim dos 5 treinos ao vivo é um só. Gravou = vira histórico; não gravou = nada se perde. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const J = "TobaHealth/js/";
const SCRIPTS = ["assets/toba-common.js", `${J}health-core.js`, `${J}health-metrics.js`, `${J}hall-shared.js`, `${J}forca.js`, `${J}sessao.js`, `${J}sessao-saitama.js`,
  `${J}sessao-alongamento.js`, `${J}sessao-casa.js`, `${J}sessao-elastico.js`, `${J}sessao-caminhada.js`];
const CHAVE = "TOBA_HEALTH_DB";
const ANDAMENTO = "TOBA_HEALTH_ACTIVE_SESSION";

function academia(sessao, campos = {}) {
  const t = carregar(SCRIPTS);
  t.memoria.setItem(CHAVE, t.rodar("JSON.stringify(healthDb)"));
  const els = {};
  t.ctx.document.getElementById = (id) => (els[id] ??= { value: "", checked: false, hidden: false, textContent: "", innerHTML: "", dataset: {}, style: {}, closest: () => null, addEventListener() {}, setAttribute() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, ...(campos[id] || {}) });
  t.rodar(`foi = []; openModule = () => {}; openWorkoutView = openStrengthSummary = (id) => foi.push(id); tobaPlayerCheck = (o) => { xp = o.reason; }; closeTobaModal = () => {};
    stopWalkLive = () => { gps = "desligado"; }; stopLiveTicker = () => {}; syncLiveRestAlarm = syncLiveNotification = () => {}; gps = "ligado"; xp = "";`);
  t.rodar("liveSession = s; storeLiveSession()", { s: JSON.parse(JSON.stringify({ v: 1, id: "s1", startedAt: new Date("2026-01-05T07:30:00").getTime(), date: "2026-01-05", routineId: "", title: "Treino livre", exercises: [], ...sessao })) });
  t.memoria.setItem(ANDAMENTO, "guardado");
  return t;
}

const TIPOS = {
  "força": { sessao: { exercises: [{ exerciseId: "supino-reto", skipped: false, sets: [{ reps: 10, kg: 40, done: true }] }] }, campos: { "live-title": { value: "Treino A" }, "live-save-routine": { checked: true }, "live-calories": { value: "300" }, "live-watch-pending": { checked: true } }, fim: "finishLiveSession()", type: "strength",
    ver: (w, db) => { assert.equal(w.exercises.length, 1); assert.equal(w.calories, 300); assert.equal(db.strengthRoutines.length, 1); assert.equal(w.routineId, db.strengthRoutines[0].id); assert.ok(w.watchPending.at > 0); } },
  Saitama: { sessao: { kind: "saitama", saitama: { pushups: 100, situps: 50, squats: 0, step: 10, autoRest: true, log: [] } }, fim: "finishLiveSession()", type: "saitama",
    ver: (w) => { assert.equal(w.pushups, 100); assert.equal(w.situps, 50); assert.equal(w.squats, null); } },
  alongamento: { sessao: { kind: "stretch", stretch: { plan: "x", held: { gato: 60 } } }, campos: { "stretch-minutes": { value: "12" } }, prep: "stretchHeldSeconds = () => 60; stretchMovingMs = () => 60000; getStretchPlan = () => null", fim: "saveStretchLive()", type: "stretch",
    ver: (w) => { assert.equal(w.durationMinutes, 12); assert.deepEqual(w.stretch, { plan: "x", held: { gato: 60 } }); } },
  "em casa": { sessao: { kind: "home", home: { plan: "x", done: { prancha: 90 }, sides: { prancha: { L: 45, R: 45 } } } }, prep: "homeWorkSeconds = () => 90; homeMovingMs = () => 180000; getHomePlan = () => null", fim: "saveHomeLive()", type: "home",
    ver: (w) => { assert.equal(w.durationMinutes, 3); assert.deepEqual(w.home, { plan: "x", done: { prancha: 90 }, sides: { prancha: { L: 45, R: 45 } } }); } },
  caminhada: { sessao: { kind: "walk", walk: { activity: "walk", meters: 2000, kmAt: [600, 1250], segs: [[]], pausedMs: 0 } }, campos: { "walk-finish-activity": { value: "run" }, "walk-finish-km": { value: "2,05" }, "walk-finish-minutes": { value: "21" } }, prep: "encodeWalkTrack = () => ''", fim: "saveWalkLive()", type: "walking",
    ver: (w, db, t) => { assert.equal(w.distanceKm, 2.05); assert.deepEqual(w.splits, [600, 650]); assert.equal("track" in w, false); assert.equal(t.rodar("gps"), "desligado"); } },
};

Object.entries(TIPOS).forEach(([nome, { sessao, campos, prep = "", fim, type, ver }]) => {
  test(`${nome}: vira histórico com data, hora e tipo certos`, () => {
    const t = academia(sessao, campos);
    if (prep) t.rodar(prep);
    t.rodar(fim);
    const db = t.ler(CHAVE);
    assert.equal(db.workouts.length, 1, JSON.stringify(t.avisos));
    const w = db.workouts[0];
    assert.equal(w.type, type);
    assert.equal(w.date, "2026-01-05");
    assert.equal(w.startTime, "07:30");
    ["calories", "distanceKm", "pushups", "situps", "squats", "sets", "reps", "weightKg"].forEach((k) => assert.ok(k in w, k));
    ver(w, db, t);
    assert.deepEqual([...t.rodar("foi")], [w.id]);
    assert.ok(t.rodar("xp"));
    assert.equal(t.memoria.getItem(ANDAMENTO), null, "o treino em andamento sai");
  });

  test(`${nome}: memória cheia não perde o treino`, () => {
    const t = academia(sessao, campos);
    if (prep) t.rodar(prep);
    const antes = t.memoria.getItem(CHAVE);
    t.memoria.limite = 5;
    t.rodar(fim);
    assert.equal(t.memoria.getItem(CHAVE), antes);
    assert.equal(t.memoria.getItem(ANDAMENTO), "guardado", "continua guardado pra tentar de novo");
    assert.equal(t.rodar("healthDb.workouts.length + healthDb.strengthRoutines.length"), 0);
    assert.ok(t.rodar("liveSession") && t.rodar("foi.length") === 0 && t.rodar("gps") === "ligado");
    assert.ok(t.avisos.some((a) => a.title === "Não salvou"));
    t.memoria.limite = Infinity;
    t.rodar(fim);
    assert.equal(t.ler(CHAVE).workouts.length, 1);
  });
});
