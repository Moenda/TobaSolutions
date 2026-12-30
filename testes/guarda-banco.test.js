/* v3.30: guarda-banco. Duas telas do mesmo app abertas não apagam o trabalho uma da outra. */
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const { carregar } = require("./carregar");

const RAIZ = path.join(__dirname, "..");
const COMUM = "assets/toba-common.js";

// Duas telas com o MESMO localStorage, abertas na mesma hora
function duasTelas(chave, banco, scripts) {
  const abrir = (memoria) => {
    const t = carregar([COMUM]);
    if (memoria) t.ctx.localStorage = memoria;
    return t;
  };
  const a = abrir();
  if (banco) a.memoria.setItem(chave, JSON.stringify(banco));
  const b = abrir(a.memoria);
  [a, b].forEach((t) => scripts.forEach((s) => vm.runInContext(fs.readFileSync(path.join(RAIZ, s), "utf8"), t.ctx, { filename: s })));
  return { a, b, ler: () => a.ler(chave) };
}
const ids = (lista) => lista.map((x) => x.id);

const KITCHEN = ["TobaKitchen/js/kitchen-recipes.js", "TobaKitchen/js/kitchen-core.js"];
const DIET = ["TobaKitchen/js/kitchen-recipes.js", "TobaDiet/js/diet-foods.js", "TobaDiet/js/diet-metrics.js", "TobaDiet/js/diet-core.js"];
const ROUTINE = ["TobaRoutine/js/routine-metrics.js", "TobaRoutine/js/garden-metrics.js", "TobaRoutine/js/routine-core.js"];

// Cada app: a tela A põe uma coisa, a B põe outra; ficam as duas
const APPS = {
  Health: ["TOBA_HEALTH_DB", { weighIns: [], workouts: [] }, ["TobaHealth/js/health-core.js"],
    'healthDb.workouts.push({ id: "t1", date: "2026-01-01", type: "home" }); saveHealthDb()',
    'healthDb.weighIns.push({ id: 5, date: "2026-01-01", weight: 80 }); saveHealthDb()', (d) => d.workouts.length === 1 && d.weighIns.length === 1],
  Kitchen: ["TOBA_KITCHEN_DB", { version: 1, pantry: ["ovo"] }, KITCHEN,
    'kitchenCommit((d) => { d.cooked.push({ id: "a", recipeId: "x", date: "2026-01-01" }); d.pantry.push("arroz"); })',
    'kitchenCommit((d) => { d.cooked.push({ id: "b", recipeId: "y", date: "2026-01-01" }); d.pantry = ["leite"]; })', (d) => d.cooked.length === 2 && d.pantry.sort().join() === "arroz,leite"],
  Routine: ["TOBA_ROUTINE_DB", { version: 1, tasks: [], log: [] }, ROUTINE,
    'routineDb.log.push({ id: "l1", taskId: "t1", date: "2026-01-01", doneAt: 1 }); saveRoutineDb()',
    'routineDb.log.push({ id: "l2", taskId: "t2", date: "2026-01-01", doneAt: 2 }); saveRoutineDb()', (d) => d.log.length === 2],
  Diet: ["TOBA_DIET_DB", { version: 1, plan: { slots: [] }, log: [] }, DIET,
    'dietDb.log.push({ id: "l1", date: "2026-01-01", slotId: "s1", status: "ok", items: [] }); saveDietDb()',
    'dietDb.log.push({ id: "l2", date: "2026-01-01", slotId: "", off: true, items: [] }); saveDietDb()', (d) => d.log.length === 2],
  Racing: ["TOBA_RACING_DB", { version: 1, fuelings: [] }, ["TobaRacing/js/racing-metrics.js", "TobaRacing/js/racing-core.js"],
    'racingCommit(() => racingDb.fuelings.push({ id: "f1", date: "2026-01-01" }))',
    'racingCommit(() => { racingDb.car.name = "Cacto"; })', (d) => d.fuelings.length === 1 && d.car.name === "Cacto"],
  Turism: ["TOBA_TURISM_DB", { version: 1, lists: [{ id: "l1", name: "SP" }], places: [] }, ["TobaTurism/js/turism-metrics.js", "TobaTurism/js/turism-core.js"],
    'turismCommit(() => turismDb.places.push({ id: "p1", listId: "l1", name: "Padoca" }))',
    'turismCommit(() => turismDb.places.push({ id: "p2", listId: "l1", name: "Boteco" }))', (d) => d.places.length === 2],
  Drive: ["TOBA_DRIVE_DB", { version: 1, favorites: [], trips: [] }, ["TobaRacing/TobaDrive/js/drive-metrics.js", "TobaRacing/TobaDrive/js/drive-core.js"],
    'driveDb.trips.push({ id: "v1", date: "2026-01-01", km: 3 }); saveDriveDb()',
    'driveDb.favorites.push({ id: "fv", name: "Casa", emoji: "🏠", lat: 1, lng: 1, address: "", createdAt: 1 }); saveDriveDb()', (d) => d.trips.length === 1 && d.favorites.length === 1],
};

Object.entries(APPS).forEach(([nome, [chave, banco, scripts, na, nb, ok]]) => {
  test(`${nome}: as duas telas gravam e fica tudo`, () => {
    const { a, b, ler } = duasTelas(chave, banco, scripts);
    a.rodar(na);
    b.rodar(nb);
    assert.ok(ok(ler()), JSON.stringify(ler()).slice(0, 400));
    a.rodar(na.replace(/"(t1|a|l1|f1|p1|v1)"/, '"mais"')); // a primeira tela grava de novo e nada da segunda some
    const json = JSON.stringify(ler());
    assert.ok(json.includes('"mais"'));
  });
});

test("Bank: gasto numa tela e orçamento na outra", () => {
  const { a, b, ler } = duasTelas("TOBA_BANK_DB", { version: 29, config: { startDate: "2026-01-01", fixedExpenses: [] }, months: {}, transactions: [{ id: "1", amount: 5, category: "mercado", date: "2026-01-01" }] }, ["TobaBank/js/bank-core.js"]);
  [a, b].forEach((t) => t.rodar("loadDatabase()"));
  a.rodar('bankCommit(() => db.transactions.push({ id: "2", amount: 9, category: "uber", date: "2026-01-02" }))');
  b.rodar('bankCommit(() => { db.months["2026-01"] = { dailyBudget: 50 }; db.transactions[0].amount = 7; })');
  assert.deepEqual(ids(ler().transactions), ["1", "2"]);
  assert.equal(ler().transactions[0].amount, 7);
  assert.equal(ler().months["2026-01"].dailyBudget, 50);
  assert.equal(b.rodar("db.transactions.length"), 2, "a memória da tela também fica com tudo");
});

test("apagar numa tela continua apagado; mexido na outra não some", () => {
  const { a, b, ler } = duasTelas("TOBA_HEALTH_DB", { weighIns: [{ id: 1, weight: 80 }, { id: 2, weight: 81 }], workouts: [] }, ["TobaHealth/js/health-core.js"]);
  a.rodar("healthCommit((d) => { d.weighIns = []; })");
  b.rodar("healthCommit((d) => { d.weighIns[1].weight = 90; })");
  assert.deepEqual(ler().weighIns, [{ id: 2, weight: 90 }]);
});

test("a mesma tarefa marcada nas duas telas conta uma vez", () => {
  const { a, b, ler } = duasTelas("TOBA_ROUTINE_DB", { version: 1, tasks: [], log: [] }, ROUTINE);
  a.rodar('routineDb.log.push({ id: "l1", taskId: "t1", date: "2026-01-01", doneAt: 1 }); saveRoutineDb()');
  b.rodar('routineDb.log.push({ id: "l2", taskId: "t1", date: "2026-01-01", doneAt: 2 }); saveRoutineDb()');
  assert.equal(ler().log.length, 1);
});

test("dia do relógio: cada bloco vale inteiro, sem misturar horas das duas leituras", () => {
  const dia = (steps, h) => ({ watch: { days: { "2026-01-01": { steps, hours: { h } } } }, weighIns: [], workouts: [] });
  const { a, b, ler } = duasTelas("TOBA_HEALTH_DB", dia(1, [1, 1]), ["TobaHealth/js/health-core.js"]);
  a.rodar("healthCommit((d) => { d.watch.days['2026-01-01'] = { steps: 5, hours: { h: [5, 1] } }; })");
  b.rodar("healthCommit((d) => { d.watch.days['2026-01-01'] = { steps: 9, hours: { h: [1, 9] } }; })");
  assert.deepEqual(ler().watch.days["2026-01-01"], { steps: 9, hours: { h: [1, 9] } });
});

test("restaurar backup troca tudo, mesmo com outra tela gravando no meio", async () => {
  const { a, b, ler } = duasTelas("TOBA_HEALTH_DB", { weighIns: [{ id: 1, weight: 80 }], workouts: [] }, ["TobaHealth/js/health-core.js"]);
  a.rodar("healthCommit((d) => { d.weighIns.push({ id: 2, weight: 70 }); })");
  b.rodar("closeDataModal = () => {}");
  await b.rodar("importHealthBackup(txt)", { txt: JSON.stringify({ weighIns: [{ id: 9, weight: 60 }], workouts: [] }) });
  assert.deepEqual(ids(ler().weighIns), [9]);
});

test("sem espaço: nada muda no banco nem se mistura na memória", () => {
  const { a, b, ler } = duasTelas("TOBA_HEALTH_DB", { weighIns: [], workouts: [] }, ["TobaHealth/js/health-core.js"]);
  a.rodar('healthCommit((d) => d.workouts.push({ id: "t1" }))');
  const antes = a.memoria.getItem("TOBA_HEALTH_DB");
  a.memoria.limite = 10;
  assert.equal(b.rodar('healthCommit((d) => d.workouts.push({ id: "t2" }))'), false);
  assert.equal(a.memoria.getItem("TOBA_HEALTH_DB"), antes);
  assert.equal(b.rodar("healthDb.workouts.length"), 0);
  a.memoria.limite = Infinity; // liberou espaço: a próxima gravação ainda junta
  b.rodar('healthCommit((d) => d.workouts.push({ id: "t3" }))');
  assert.deepEqual(ids(ler().workouts).sort(), ["t1", "t3"]);
});

test("uma tela só: grava byte por byte como antes", () => {
  const t = carregar([COMUM, "TobaHealth/js/health-core.js"]);
  t.rodar('healthCommit((d) => d.workouts.push({ id: "t1" }))');
  assert.equal(t.memoria.getItem("TOBA_HEALTH_DB"), t.rodar("JSON.stringify(healthDb)"));
});

test("junção sorteada: o que uma tela só pôs nunca some, o que apagou não volta", () => {
  const t = carregar([COMUM]);
  let s = 7;
  const r = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; };
  for (let v = 0; v < 400; v += 1) {
    const base = { l: Array.from({ length: r(6) }, (_, i) => ({ id: `b${i}`, v: 0 })) };
    const mexe = (nome) => {
      const d = JSON.parse(JSON.stringify(base));
      const fora = d.l.filter(() => r(4) === 0).map((x) => x.id);
      d.l = d.l.filter((x) => !fora.includes(x.id));
      for (let i = r(3); i > 0; i -= 1) d.l.splice(r(d.l.length + 1), 0, { id: `${nome}${i}`, v: 1 });
      return { d, fora };
    };
    const [m, o] = [mexe("m"), mexe("o")];
    const saiu = ids(t.rodar("tobaDbMerge(b, m, o, {})", { b: base, m: m.d, o: o.d }).l);
    const quero = new Set([...ids(base.l), ...ids(m.d.l), ...ids(o.d.l)].filter((id) => !m.fora.includes(id) && !o.fora.includes(id)));
    assert.deepEqual([...saiu].sort(), [...quero].sort());
  }
});

test("Kitchen: item da lista editado numa tela e compra posta na outra: ficam os dois", () => {
  const banco = { version: 1, extras: [{ id: "x1", name: "Cafe", aisle: "outros" }], extrasRecent: [{ name: "Cafe", aisle: "outros" }] };
  const { a, b, ler } = duasTelas("TOBA_KITCHEN_DB", banco, [...KITCHEN, "TobaKitchen/js/compras-contas.js"]);
  a.rodar('kitchenCommit((d) => { shopEditItem(d, { name: "Cafe" }, { name: "Café do Cloba", aisle: "outros", emoji: "🧉" }); })');
  b.rodar('kitchenCommit((d) => { d.extras.push({ id: "x2", name: "Sabão", aisle: "outros" }); d.extrasRecent.unshift({ name: "Sabão", aisle: "outros" }); })');
  const db = ler();
  assert.deepEqual(db.extras.map((x) => x.name).sort(), ["Café do Cloba", "Sabão"]);
  assert.deepEqual(db.extrasRecent.map((x) => x.name).sort(), ["Café do Cloba", "Sabão"]);
  assert.equal(Object.values(db.shopEdits)[0].emoji, "🧉");
});
