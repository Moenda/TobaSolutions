/* v2.84: contas rápidas têm que dar o mesmo resultado das de antes, e o sw.js tem que
 * conhecer todo arquivo do site (a tela abre da foto guardada no celular). */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { carregar } = require("./carregar");

const RAIZ = path.join(__dirname, "..");

test("tobaAddDays: caminho rápido igual à conta de sempre", () => {
  const t = carregar(["assets/toba-common.js"]);
  const antes = (iso, n) => {
    const d = new Date(`${String(iso).slice(0, 10)}T12:00:00`);
    d.setDate(d.getDate() + (Number(n) || 0));
    return t.ctx.toIsoDate(d);
  };
  const dias = ["2024-02-28", "2024-02-29", "2026-01-01", "2026-12-31", "2026-10-15", "2018-11-04", "2026-03-28T10:00", "", "x", null, "2026-13-01"];
  const somas = [0, 1, -1, 6, -7, 31, 365, -400, 1.5, "2", null, undefined];
  dias.forEach((d) => somas.forEach((n) => assert.equal(t.ctx.tobaAddDays(d, n), antes(d, n), `${d} + ${n}`)));
});

const PLAYER = ["assets/toba-common.js", "TobaBank/js/bank-metrics.js", "TobaHealth/js/health-metrics.js", "TobaRoutine/js/routine-metrics.js", "TobaRoutine/js/garden-metrics.js",
  "TobaKitchen/js/kitchen-recipes.js", "TobaDiet/js/diet-foods.js", "TobaDiet/js/diet-metrics.js", "TobaRacing/js/racing-metrics.js", "TobaTurism/js/turism-metrics.js",
  "TobaRacing/TobaDrive/js/drive-metrics.js", "assets/toba-rpg.js", "assets/toba-player.js"];

test("conquistas: cada uma cai no dia certo", () => {
  const t = carregar(PLAYER);
  const workouts = Array.from({ length: 12 }, (_, i) => ({ id: `w${i}`, type: "walking", title: "Caminhada", date: `2026-06-${String(i + 1).padStart(2, "0")}`, distanceKm: 5, calories: 300, durationMinutes: 50 }));
  t.memoria.setItem("TOBA_HEALTH_DB", JSON.stringify({ workouts, weighIns: [] }));
  const { achievements, stats } = t.rodar("computePlayer({ today: new Date('2026-06-20T12:00:00') })");
  assert.equal(stats.workouts, 12);
  const treinos = t.rodar("PLAYER_ACHIEVEMENTS.filter((a) => a.metric({ workouts: 7 }) === 7).map((a) => ({ id: a.id, goal: a.goal }))");
  assert.ok(treinos.some((a) => a.goal <= 12), "tem conquista de treino pra conferir");
  treinos.forEach(({ id, goal }) => {
    const a = achievements.find((x) => x.id === id);
    assert.equal(a.date, goal <= 12 ? workouts[goal - 1].date : "", id);
  });
  achievements.filter((a) => a.value >= a.goal).forEach((a) => assert.ok(a.unlocked, `${a.id} bateu a meta e ficou trancada`));
});

test("sw.js: PRECACHE tem todo arquivo do site, e todos existem", () => {
  const texto = fs.readFileSync(path.join(RAIZ, "sw.js"), "utf8");
  const lista = new Set([...texto.matchAll(/^ {2}"\.\/([^"]*)"/gm)].map((m) => m[1]));
  lista.forEach((f) => assert.ok(fs.existsSync(path.join(RAIZ, f)), `${f} tá no PRECACHE e não existe`));
  const faltam = [];
  const anda = (dir) => fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true }).forEach((e) => {
    const p = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) { if (dir || /^(assets|Toba(?!Android))/.test(e.name)) anda(p); }
    else if (/\.(html|js|css)$/.test(p) && p !== "sw.js" && !lista.has(p)) faltam.push(p);
  });
  anda("");
  assert.deepEqual(faltam, [], "arquivo novo entra no PRECACHE do sw.js");
});
