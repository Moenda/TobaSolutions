/* v3.15: contas do Task. Dados fictícios. 2026-12-17 é uma quinta. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const HOJE = "2026-12-17";
const abrir = () => carregar(["assets/toba-common.js", "TobaRoutine/js/routine-metrics.js", "TobaRoutine/js/routine-dates.js", "TobaRoutine/js/task-contas.js"]);
const igual = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
const SEMANA = ["MO", "TU", "WE", "TH", "FR"];
const plano = { configured: true, breathing: 90, blocks: [
  { id: "a", kind: "sleep", emoji: "😴", name: "Sono", days: [...SEMANA, "SA", "SU"], start: "23:00", end: "07:00" },
  { id: "b", kind: "work", emoji: "💼", name: "Trampo", days: SEMANA, start: "09:00", end: "18:00" },
  { id: "c", kind: "commute", emoji: "🚌", name: "Busão", days: SEMANA, minutes: 60 },
] };
const task = (x = {}) => ({ id: "o1", name: "Pintar", emoji: "🎨", minutes: 120, split: false, chunk: 60, when: "any", deadline: "", createdAt: "2026-12-01", sessions: [], ...x });
const banco = (oneoffs, x = {}) => ({ tasks: [], log: [], events: [], dayPlan: { ...plano, ...x }, oneoffs });
const agora = new Date(`${HOJE}T14:00:00`);

test("lê tempo, prazo e dia escritos junto do nome", () => {
  const t = abrir();
  const ler = (raw) => t.rodar("taskReadText(raw, hoje)", { raw, hoje: HOJE });
  igual(ler("Pintar o quarto 3h até sexta"), { name: "Pintar o quarto", minutes: 180, deadline: "2026-12-18", day: "" });
  igual(ler("Lavar o carro sábado 1h30"), { name: "Lavar o carro", minutes: 90, deadline: "", day: "2026-12-19" });
  igual(ler("Trocar lâmpada 20 min"), { name: "Trocar lâmpada", minutes: 20, deadline: "", day: "" });
  igual(ler("Organizar fotos duas horas e meia"), { name: "Organizar fotos", minutes: 150, deadline: "", day: "" });
  igual(ler("Trocar pneu 1 hora e meia prazo 20/12"), { name: "Trocar pneu", minutes: 90, deadline: "2026-12-20", day: "" });
  assert.equal(ler("Consertar a torneira"), null);
  assert.equal(ler("Ligar pro Cloba às 9h"), null);
  assert.equal(ler("Ler 1984"), null);
});

test("chute pelo nome: não cai em pedaço de palavra nem em segunda-feira", () => {
  const t = abrir();
  const chute = (n) => (t.rodar("routineGuessOneoff(n)", { n }) || {}).emoji;
  assert.equal(chute("Pintar o quarto"), "🎨");
  assert.equal(chute("Pintura em tela"), "🎨");
  assert.equal(t.rodar("routineGuessOneoff('Pintura em tela').split"), true);
  assert.equal(chute("Ligar segunda-feira"), undefined);
  assert.equal(chute("Comprar carteira"), undefined);
  assert.equal(chute("Trocar o vaso da planta"), "🪴");
  assert.equal(chute("Ir ao médico"), "🩺");
});

test("quadro: livre desconta a peça e o feriado de folga tira o trampo", () => {
  const t = abrir();
  const quadro = (db) => t.rodar("taskBoard(db, new Date(agora))", { db, agora: +agora });
  const dia = (db, iso) => quadro(db).find((d) => d.date === iso);
  const vazio = dia(banco([]), "2026-12-19");
  const com = dia(banco([task({ sessions: [{ id: "s", date: "2026-12-19", minutes: 120 }] })]), "2026-12-19");
  assert.equal(com.free, vazio.free - 120);
  assert.equal(com.pieces.length, 1);
  const natal = dia(banco([]), "2026-12-25");
  assert.equal(natal.holiday.name, "Natal");
  assert.equal(natal.off, false);
  assert.equal(dia(banco([], { holidaysOff: true }), "2026-12-25").free, natal.free + 600);
  const agenda = t.rodar("calcRoutineDayAgenda(db, '2026-12-25').blocks.map((b) => b.kind)", { db: banco([], { holidaysOff: true }) });
  assert.equal([...agenda].includes("work"), false);
});

test("sugestão: cabendo nos dois, o fim de semana mais perto ganha; em pedaços não repete o dia dela", () => {
  const t = abrir();
  const sug = (o) => t.rodar("suggestRoutineOneoff(db, o, { now: new Date(agora) })", { db: banco([o]), o, agora: +agora });
  assert.equal(sug(task({ when: "weekend", minutes: 300 })).options[0].date, "2026-12-19");
  const livro = task({ split: true, minutes: 180, sessions: [{ id: "s", date: "2026-12-18", minutes: 60 }] });
  assert.equal(sug(livro).options.some((s) => s.date === "2026-12-18"), false);
  // 14 dias não chegam: olha mais longe
  assert.equal(sug(task({ split: true, minutes: 3600 })).fits, true);
  // com prazo curto não passa dele
  const apertada = sug(task({ split: true, minutes: 3600, deadline: "2026-12-20" }));
  assert.equal(apertada.fits, false);
  assert.ok(apertada.options.every((s) => s.date <= "2026-12-20"));
});

test("mudou o tamanho: o dia marcado acompanha e o que já foi feito fica", () => {
  const t = abrir();
  const acertar = (o) => { t.rodar("taskRefit(o, hoje, 5)", { o, hoje: HOJE }); return o; };
  const inteira = acertar(task({ minutes: 240, sessions: [{ id: "s", date: "2026-12-19", minutes: 120 }] }));
  assert.equal(inteira.sessions[0].minutes, 240);
  const cortada = acertar(task({ split: true, minutes: 150, sessions: [{ id: "f", date: "2026-12-15", minutes: 60, doneAt: 1 }, { id: "a", date: "2026-12-18", minutes: 60 }, { id: "b", date: "2026-12-19", minutes: 60 }] }));
  assert.equal(cortada.sessions.map((s) => `${s.id}${s.minutes}`).join(), "f60,a60,b30");
  const coberta = acertar(task({ split: true, minutes: 60, sessions: [{ id: "f", date: "2026-12-15", minutes: 60, doneAt: 1 }, { id: "a", date: "2026-12-18", minutes: 60 }] }));
  assert.equal(coberta.doneAt, 5);
  assert.equal(coberta.sessions.length, 1);
  const juntou = acertar(task({ sessions: [{ id: "a", date: "2026-12-18", minutes: 60 }, { id: "b", date: "2026-12-19", minutes: 60 }] }));
  assert.equal(juntou.sessions.length, 0);
});

test("pôr o dia: remarcar troca, em pedaços soma no mesmo dia", () => {
  const t = abrir();
  const por = (o, picks, replan) => { t.rodar("taskPlace(o, picks, { replan, today: hoje, newId: () => 'novo' })", { o, picks, replan, hoje: HOJE }); return o.sessions.map((s) => `${s.date.slice(8)}:${s.minutes}`).join(); };
  const marcada = task({ sessions: [{ id: "x", date: "2026-12-14", minutes: 120 }, { id: "s", date: "2026-12-19", minutes: 120 }] });
  assert.equal(t.rodar("taskSubject(o, hoje).need", { o: marcada, hoje: HOJE }), 120);
  assert.equal(por(marcada, [{ date: "2026-12-20", minutes: 120 }], true), "14:120,20:120");
  assert.equal(por(task({ split: true, sessions: [{ id: "s", date: "2026-12-19", minutes: 60 }] }), [{ date: "2026-12-19", minutes: 30 }], false), "19:90");
});

test("fila: prazo primeiro, depois quem furou", () => {
  const t = abrir();
  const db = banco([task({ id: "a" }), task({ id: "b", sessions: [{ id: "s", date: "2026-12-14", minutes: 120 }] }), task({ id: "c", deadline: "2026-12-30" }), task({ id: "d", doneAt: 1 }), task({ id: "e", sessions: [{ id: "s", date: "2026-12-14", minutes: 120 }, { id: "r", date: "2026-12-20", minutes: 120 }] })]);
  assert.equal([...t.rodar("taskQueue(db, hoje).map((q) => q.oneoff.id)", { db, hoje: HOJE })].join(), "c,b,a");
  assert.equal(t.rodar("taskDeadline(db.oneoffs[2], '2026-12-31').level", { db }), "late");
});
