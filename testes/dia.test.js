/* 🧭 Teu dia (v3.20): junta os apps na ordem da hora, escolhe a da vez e não encavala pino. */
const test = require("node:test");
const assert = require("node:assert");
const { carregar } = require("./carregar.js");

const t = carregar(["assets/toba-common.js", "TobaHealth/js/health-metrics.js", "TobaRoutine/js/routine-metrics.js", "TobaRoutine/js/routine-dates.js", "TobaRoutine/js/garden-metrics.js", "TobaKitchen/js/kitchen-recipes.js", "TobaDiet/js/diet-foods.js", "TobaDiet/js/diet-metrics.js", "assets/dia-contas.js"]);
const tarefa = (id, time) => ({ id, name: id, emoji: "✅", time, recurrence: { type: "daily" }, difficulty: "easy", carryOver: false, createdAt: "2026-12-01" });
const rotina = (x = {}) => ({ version: 1, tasks: [tarefa("cedo", "08:00"), tarefa("treino", "18:30"), tarefa("solta", "")], log: [], events: [{ id: "e", name: "Café", emoji: "☕", date: "2026-12-17", time: "16:00", end: "17:00" }], ...x });
const dieta = () => ({ version: 1, plan: { kcal: 2000, p: 150, slots: [{ id: "s1", time: "12:30", name: "Almoço", place: "casa", days: [0, 1, 2, 3, 4, 5, 6], items: [{ ref: t.rodar("Object.keys(DIET_FOODS || {})[0] || 'f:arroz'"), qty: 100, m: "g" }] }] }, log: [] });
const dia = (dbs, hora = "14:00") => JSON.parse(JSON.stringify(t.rodar("calcDia(dbs, new Date(agora))", { dbs, agora: `2026-12-17T${hora}:00` })));
const vez = (dbs, hora) => { const r = t.rodar("diaNext(calcDia(dbs, new Date(agora)), diaNowMin(new Date(agora)))", { dbs, agora: `2026-12-17T${hora}:00` }); return r && `${r.item.id}:${r.state}`; };

test("tudo entra na ordem da hora e o sem hora fica separado", () => {
  const d = dia({ routine: rotina() });
  assert.deepStrictEqual(d.items.map((x) => x.id), ["cedo", "e", "treino"]);
  assert.deepStrictEqual(d.loose.map((x) => x.id), ["solta"]);
  assert.strictEqual(d.total, 3); // evento não é de marcar
});

test("a da vez: evento rolando ganha; atrasada vale 2 h; depois vem a próxima", () => {
  const r = { routine: rotina() };
  assert.strictEqual(vez(r, "07:00"), "cedo:next");
  assert.strictEqual(vez(r, "09:30"), "cedo:late");
  assert.strictEqual(vez(r, "11:00"), "e:next");
  assert.strictEqual(vez(r, "16:20"), "e:now");
  assert.strictEqual(vez(r, "18:30"), "treino:now");
  assert.strictEqual(vez(r, "23:00"), "treino:late");
});

test("tudo feito = dia pago, e a sem hora ainda aparece antes disso", () => {
  const log = ["cedo", "treino"].map((id) => ({ id: `l${id}`, taskId: id, date: "2026-12-17", doneAt: 1 }));
  assert.strictEqual(vez({ routine: rotina({ log }) }, "20:00"), "solta:loose");
  log.push({ id: "l3", taskId: "solta", date: "2026-12-17", doneAt: 1 });
  assert.strictEqual(vez({ routine: rotina({ log }) }, "20:00"), null);
});

test("refeição do plano entra e some da fila quando anotada", () => {
  const db = dieta();
  assert.strictEqual(vez({ diet: db }, "13:00"), "s1:late");
  t.rodar("dietApplyNativeBites(db, [{ slotId: 's1', date: '2026-12-17' }], null, Date.parse('2026-12-17T13:00:00'))", { db });
  assert.strictEqual(vez({ diet: db }, "13:00"), null);
  assert.strictEqual(dia({ diet: db }).done, 1);
});

test("sem banco nenhum não quebra e avisa que tá vazio", () => {
  const d = dia({});
  assert.strictEqual(d.isEmpty, true);
  assert.strictEqual(vez({}, "10:00"), null);
});

test("de manhã a hora do Boss do Sono já é a da noite que vem", () => {
  const health = { sleepBoss: { runs: [{ start: "2026-12-10", from: 750, goal: 660, step: 15 }] }, watch: { days: {} } };
  const manha = dia({ health }, "07:00").bedAt;
  assert.ok(manha > 1200, String(manha));
  assert.strictEqual(manha, dia({ health }, "20:00").bedAt);
});

test("pinos na mesma hora não ficam um em cima do outro", () => {
  const items = Array.from({ length: 7 }, (_, i) => ({ at: 720 + i * 5 }));
  const { pins, width } = t.rodar("diaTrack(items, { from: 420 })", { items });
  pins.forEach((a, i) => pins.slice(i + 1).forEach((b) => assert.ok(a.lane !== b.lane || Math.abs(a.left - b.left) >= 46)));
  assert.ok(pins.every((p) => p.left >= p.x && p.left + 23 <= width));
});
