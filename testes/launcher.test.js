/* v2.82: 📱 Toba Launcher: refeição marcada na tela inicial entra uma vez só, e os números que o site manda. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const DIETA = ["assets/toba-common.js", "TobaKitchen/js/kitchen-recipes.js", "TobaDiet/js/diet-foods.js", "TobaDiet/js/diet-metrics.js"];
const igual = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
const BANCO = (id, extra = {}) => ({
  version: 1, foods: [], log: [], days: {},
  plan: { kcal: 2000, p: 150, slots: [{ id: "s1", time: "12:30", name: "Almoço", place: "casa", days: [0, 1, 2, 3, 4, 5, 6], items: [{ ref: id, qty: 100, m: "g" }] }] }, ...extra,
});

// APK de mentira com a fila de refeições
function apk(fila) {
  const native = { fila, launcherBites: () => JSON.stringify(native.fila), launcherBitesDone: (k) => { const ok = JSON.parse(k); native.fila = native.fila.filter((b) => !ok.includes(`${b.slotId}|${b.date}`)); }, version: () => 23 };
  return native;
}
function abrir(banco, fila = []) {
  const native = apk(fila);
  const t = carregar(DIETA, { native });
  const hoje = t.rodar("toIsoDate()");
  if (banco) t.memoria.setItem("TOBA_DIET_DB", JSON.stringify(banco("f:arroz")));
  return { t, native, hoje };
}

test("refeição marcada no launcher entra uma vez, com a foto dos valores", () => {
  const { t, native, hoje } = abrir(BANCO);
  const bite = { slotId: "s1", date: hoje, at: 123 };
  native.fila = [bite];
  assert.equal(t.rodar("dietAbsorbNative()"), 1);
  igual(native.fila, []);
  native.fila = [bite]; // o APK não chegou a limpar: não duplica
  assert.equal(t.rodar("dietAbsorbNative()"), 0);
  const db = t.ler("TOBA_DIET_DB");
  assert.equal(db.log.length, 1);
  assert.equal(db.log[0].slotId, "s1");
  assert.equal(db.log[0].at, 123);
  assert.ok(db.log[0].kcal > 0 && db.log[0].items.length === 1);
  assert.ok(db.days[hoje]);
});

test("já tava anotada como outra coisa: o banco manda", () => {
  const { t, native, hoje } = abrir(BANCO);
  const db = t.ler("TOBA_DIET_DB");
  db.log.push({ id: "l-1", date: hoje, slotId: "s1", status: "skip", items: [], kcal: 0, p: 0, c: 0, f: 0 });
  t.memoria.setItem("TOBA_DIET_DB", JSON.stringify(db));
  native.fila = [{ slotId: "s1", date: hoje, at: 1 }];
  t.rodar("dietAbsorbNative()");
  igual(t.ler("TOBA_DIET_DB").log, db.log);
  igual(native.fila, []);
});

test("não gravou, sem banco ou ilegível: a fila fica", () => {
  const cheio = abrir(BANCO);
  const bite = [{ slotId: "s1", date: cheio.hoje, at: 1 }];
  cheio.native.fila = bite;
  cheio.t.memoria.limite = 50;
  cheio.t.rodar("dietAbsorbNative()");
  igual(cheio.native.fila, bite);
  const vazio = abrir(null, bite);
  igual(vazio.native.fila, bite);
  const torto = abrir(null);
  torto.t.memoria.setItem("TOBA_DIET_DB", "{torto");
  torto.native.fila = bite;
  torto.t.rodar("dietAbsorbNative()");
  igual(torto.native.fila, bite);
  assert.equal(torto.t.memoria.getItem("TOBA_DIET_DB"), "{torto");
});

test("refeição que não existe no plano: espera 7 dias e sai", () => {
  const { t, native, hoje } = abrir(BANCO);
  const nova = { slotId: "s9", date: hoje, at: 1 };
  native.fila = [nova, { slotId: "s9", date: t.rodar(`tobaAddDays("${hoje}", -8)`), at: 1 }];
  t.rodar("dietAbsorbNative()");
  igual(native.fila, [nova]);
  assert.equal(t.ler("TOBA_DIET_DB").log.length, 0);
});

test("números do dia: 3 dias, só leitura, e página sem a regra não manda o pedaço", () => {
  const { t, hoje } = abrir(BANCO);
  const antes = t.memoria.getItem("TOBA_DIET_DB");
  const so = carregar(["assets/toba-common.js", "assets/launcher-feed.js"]);
  so.memoria.setItem("TOBA_DIET_DB", antes);
  igual(so.rodar("launcherFeed()"), {});
  const cheio = carregar([...DIETA, "TobaRoutine/js/routine-metrics.js", "TobaRoutine/js/garden-metrics.js", "assets/launcher-feed.js"]);
  cheio.memoria.setItem("TOBA_DIET_DB", antes);
  cheio.memoria.setItem("TOBA_ROUTINE_DB", JSON.stringify({ version: 1, tasks: [{ id: "t1", name: "Regar o cacto", emoji: "🌵", difficulty: "easy", recurrence: { type: "daily" }, createdAt: "2026-01-01" }], log: [], skipped: [], oneoffs: [{ id: "o1", name: "Pintar o quarto", minutes: 60, sessions: [] }, { id: "o2", name: "Feita", minutes: 60, sessions: [], doneAt: "2026-01-02" }], events: [] }));
  const f = cheio.rodar("launcherFeed()");
  assert.equal(f.meals.length, 3);
  assert.equal(f.meals[0].date, hoje);
  assert.equal(f.meals[0].time, "12:30");
  assert.match(f.meals[0].sub, /kcal/);
  assert.equal(f.tasks.length, 3);
  assert.equal(f.mealDays.length, 3);
  assert.equal(f.oneoffs, 1);
  assert.equal(cheio.memoria.getItem("TOBA_DIET_DB"), antes);
});

test("v2.86: eventos do Calendar e a luta marcada do Boss do Sono vão pro launcher", () => {
  const t = carregar(["assets/toba-common.js", "TobaHealth/js/health-metrics.js", "TobaRoutine/js/routine-metrics.js", "assets/launcher-feed.js"], { native: apk([]) });
  const hoje = t.rodar("toIsoDate()");
  const longe = t.rodar(`tobaAddDays("${hoje}", 5)`);
  const evento = (id, date, extra) => ({ id, name: id, emoji: "🦷", date, time: "15:00", duration: 60, ...extra });
  t.memoria.setItem("TOBA_ROUTINE_DB", JSON.stringify({ version: 1, tasks: [], log: [], events: [evento("Dentista", hoje), evento("Festa", hoje, { time: "" }), evento("Longe", longe)] }));
  const luta = (start) => t.memoria.setItem("TOBA_HEALTH_DB", JSON.stringify({ version: 1, weighIns: [], workouts: [], sleepBoss: { v: 1, runs: [{ start, from: 750, goal: 690, step: 20, wake: 1080, need: 390 }] } }));
  const feed = () => JSON.parse(t.rodar("JSON.stringify(launcherFeed(new Date()))"));
  assert.equal(feed().sleep, undefined); // sem banco do Health: não diz nada
  luta(hoje);
  const f = feed();
  assert.deepEqual(f.events.map((e) => [e.name, e.date, e.time]).sort(), [["Dentista", hoje, "15:00"], ["Festa", hoje, ""]]);
  assert.equal(f.events.find((e) => e.name === "Dentista").end, 960);
  assert.equal(f.sleep.on, true);
  assert.match(f.sleep.bed, /^\d\d:\d\d$/);
  t.memoria.setItem("TOBA_HEALTH_DB", JSON.stringify({ version: 1, weighIns: [], workouts: [] }));
  assert.deepEqual(feed().sleep, { on: false });
});

test("v3.33: proteína e passos vão pro cartão do Cloba, só com o que tem", () => {
  const t = carregar([...DIETA, "TobaHealth/js/health-metrics.js", "assets/launcher-feed.js"]);
  const hoje = t.rodar("toIsoDate()");
  const banco = BANCO("f:arroz");
  banco.log.push({ id: "l-1", date: hoje, slotId: null, status: "out", name: "Frango", kcal: 300, p: 41.6, c: 0, f: 5, items: [] });
  banco.goal = { kcal: 2000, p: 150 };
  t.memoria.setItem("TOBA_DIET_DB", JSON.stringify(banco));
  const f = () => t.rodar("launcherFeed()");
  assert.equal(f().protein.days[hoje], 42);
  assert.equal(f().protein.goal, 150);
  assert.ok(f().meals[0].p > 0);
  assert.equal(f().steps, undefined);
  t.memoria.setItem("TOBA_HEALTH_DB", JSON.stringify({ version: 1, weighIns: [], workouts: [], watch: { v: 1, days: {}, goals: { steps: 9000 } } }));
  igual(f().steps, { date: hoje, goal: 9000 });
  t.memoria.setItem("TOBA_HEALTH_DB", JSON.stringify({ version: 1, weighIns: [], workouts: [], watch: { v: 1, days: { [hoje]: { steps: 1234, at: 99 } } } }));
  igual(f().steps, { date: hoje, goal: 8000, n: 1234, at: 99 });
});
