/* v3.23: contas da Agenda. Dados fictícios. 2026-12-17 é uma quinta. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const HOJE = "2026-12-17";
const abrir = () => carregar(["assets/toba-common.js", "TobaRoutine/js/routine-metrics.js", "TobaRoutine/js/routine-dates.js", "TobaRoutine/js/agenda-contas.js"]);
const igual = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
const TODO = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
const plano = { configured: true, breathing: 60, blocks: [
  { id: "a", kind: "sleep", emoji: "😴", name: "Sono", days: TODO, start: "23:00", end: "07:00" },
  { id: "b", kind: "work", emoji: "💼", name: "Trampo", days: TODO.slice(0, 5), start: "09:00", end: "18:00" },
] };
const evento = (time, end, x = {}) => ({ id: `e${time}`, name: "Churras", emoji: "🍖", date: HOJE, time, end, ...x });
const banco = (x = {}) => ({ tasks: [], log: [], skipped: [], events: [], oneoffs: [], dayPlan: plano, ...x });
const agora = new Date(`${HOJE}T14:00:00`);

test("a noite dobra, e quem tá acordado de madrugada não some", () => {
  const t = abrir();
  const dobras = (db) => t.rodar("calcAgendaFolds([calcRoutineDayAgenda(db, d, d)])", { db, d: HOJE });
  igual(dobras(banco()), [[0, 420], [1380, 1440]]);
  // 5h da manhã: a dobra para meia hora antes; o pedaço que não encosta na meia-noite fica aberto
  igual(dobras(banco({ events: [evento("05:00", "05:30")] })), [[0, 270], [1380, 1440]]);
  // Semana: um dia acordado à 1h abre a madrugada de todos
  igual(t.rodar("calcAgendaFolds([d, m].map((x) => calcRoutineDayAgenda(db, x, d)))", { db: banco({ events: [evento("01:00", "02:00")] }), d: HOJE, m: "2026-12-18" }), [[0, 30], [1380, 1440]]);
  igual(dobras(banco({ dayPlan: { ...plano, blocks: [] } })), []);
});

test("régua: vai e volta sem perder minuto, dobra ocupa o tanto certo", () => {
  const t = abrir();
  const r = t.rodar("(() => { const s = buildAgendaScale([[0, 420], [1380, 1440]], 60, 44); return { h: s.height, sete: s.y(420), nove: s.y(540), volta: [0, 300, 420, 555, 1440].map((m) => Math.round(s.at(s.y(m)))), dobras: s.folds.length }; })()");
  igual(r, { h: 44 + 960 + 44, sete: 44, nove: 164, volta: [0, 300, 420, 555, 1440], dobras: 2 });
  igual(t.rodar("buildAgendaScale([[0, 60]], 60, 44).height"), 1440); // dobra pequena não compensa
});

test("brecha: junta quem se encosta, começa no agora e some no dia tomado", () => {
  const t = abrir();
  const brechas = (db, de = 0) => t.rodar("calcAgendaGaps(calcRoutineDayAgenda(db, d, d), de)", { db, d: HOJE, de });
  igual(brechas(banco()), [[420, 540], [1080, 1380]]);
  igual(brechas(banco({ events: [evento("19:00", "20:00"), evento("19:30", "21:00")] }), 1120), [[1260, 1380]]);
  igual(brechas(banco({ events: [evento("", "", { busy: true })] })), []);
});

test("resposta do dia: maior brecha, a seguir e a task que cabe", () => {
  const t = abrir();
  const task = (id, minutes, x = {}) => ({ id, name: id, emoji: "🎨", minutes, split: false, chunk: 60, when: "any", deadline: "", createdAt: "2026-12-01", sessions: [], ...x });
  const dia = (db, d = HOJE) => t.rodar("(() => { const r = calcAgendaDay(db, calcRoutineDayAgenda(db, d, h), agora); return { livre: r.free, brecha: r.best, prox: r.next && r.next.start, cabe: r.fits && r.fits.oneoff.id, feitas: [r.done, r.total], past: r.past }; })()", { db, d, h: HOJE, agora });
  const db = banco({ events: [evento("19:00", "20:00")], oneoffs: [task("grande", 600), task("sem-prazo", 60), task("com-prazo", 60, { deadline: "2026-12-20" }), task("vencida", 30, { deadline: "2026-12-10" })] });
  const r = dia(db);
  igual(r.brecha, [1200, 1380]);
  assert.equal(r.prox, 1140);
  assert.equal(r.cabe, "com-prazo");
  assert.equal(r.livre, t.rodar("calcRoutineDayLoad(db, d, { now: agora }).free", { db, d: HOJE, agora }));
  assert.equal(dia(db, "2026-12-16").past, true);
  assert.equal(dia(db, "2026-12-16").cabe, null);
});

test("semana: soma só o que ainda vem", () => {
  const t = abrir();
  const db = banco();
  const r = t.rodar("(() => { const w = calcAgendaWeek(db, ['2026-12-16', '2026-12-17', '2026-12-19'].map((d) => calcRoutineDayAgenda(db, d, '2026-12-17')), agora); return { past: w.days.map((d) => d.past), soma: w.total === w.days[1].free + w.days[2].free, best: w.best.date }; })()", { db, agora });
  igual(r, { past: [true, false, false], soma: true, best: "2026-12-19" });
});

test("lado a lado: três juntos racham em três, o de depois volta inteiro", () => {
  const t = abrir();
  const itens = [[600, 660], [610, 640], [620, 700], [800, 860]].map(([start, end]) => ({ start, end }));
  igual(t.rodar("layoutAgendaItems(itens, buildAgendaScale([], 60, 44), 24).map((p) => [p.col, p.cols])", { itens }), [[0, 3], [1, 3], [2, 3], [0, 1]]);
  // perto da meia-noite sobe pra caber
  igual(t.rodar("layoutAgendaItems([{ start: 1430, end: 1430 }], buildAgendaScale([], 60, 44), 44).map((p) => p.top)"), [1396]);
});

test("arrastar: 15 em 15 min e nunca passa da meia-noite", () => {
  const t = abrir();
  const solta = (item, m) => t.rodar("snapAgendaStart(item, m)", { item, m });
  assert.equal(solta({ start: 600, end: 660 }, 607), 600);
  assert.equal(solta({ start: 600, end: 660 }, 608), 615);
  assert.equal(solta({ start: 600, end: 660 }, 1435), 1380);
  assert.equal(solta({ start: 600, end: 600 }, 2000), 1425);
  assert.equal(solta({ start: 600, end: 660 }, -40), 0);
  assert.equal(t.rodar("agendaCanMove({ kind: 'event', toTomorrow: true })"), false);
  assert.equal(t.rodar("agendaCanMove({ kind: 'oneoff' })"), false);
});
