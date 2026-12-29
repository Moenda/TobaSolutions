/* v3.12: Calendar do Routine. Eventos e datas fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const SCRIPTS = ["assets/toba-common.js", "TobaRoutine/js/routine-metrics.js", "TobaRoutine/js/garden-metrics.js", "TobaRoutine/js/routine-core.js", "TobaRoutine/js/routine-alerts.js", "TobaRoutine/js/routine-dates.js"];
const HOJE = "2026-06-17"; // quarta
const ev = (id, date, extra = {}) => ({ id, name: id, emoji: "🎉", date, time: "", end: "", endDate: "", busy: false, remind: true, note: "", createdAt: "2026-01-01", ...extra });
const json = (x) => JSON.parse(JSON.stringify(x));

test("lê o dia e a hora escritos junto do nome", () => {
  const t = carregar(SCRIPTS);
  const le = (txt, hoje = HOJE) => json(t.rodar("calendarReadText(txt, hoje)", { txt, hoje }));
  const caso = (txt, name, date, time = "", end = "", endDate = "") => assert.deepEqual(le(txt), { date, endDate, time, end, name }, txt);
  caso("Churras da tropa sábado 13h às 18h", "Churras da tropa", "2026-06-20", "13:00", "18:00");
  caso("Dentista amanhã 9h30", "Dentista", "2026-06-18", "09:30");
  caso("dentista depois de amanhã às 15", "dentista", "2026-06-19", "15:00");
  caso("Viagem 20 a 23/12", "Viagem", "2026-12-20", "", "", "2026-12-23");
  caso("Praia de 28/12 a 02/01", "Praia", "2026-12-28", "", "", "2027-01-02");
  caso("Show dia 5 21:00", "Show", "2026-07-05", "21:00");
  caso("Niver do Cloba 10 de março", "Niver do Cloba", "2027-03-10");
  caso("Festa sexta-feira que vem 22h-2h", "Festa", "2026-06-19", "22:00", "02:00");
  caso("Festa quarta", "Festa", "2026-06-24");
  caso("Almoço 05/07/2027 meio-dia", "Almoço", "2027-07-05", "12:00");
  assert.equal(le("Comprar 3 pizzas"), null);
  assert.equal(le("Reunião 31/02"), null);
  assert.equal(le("Corrida 10 km"), null);
  assert.equal(le("Show do Sextante"), null);
  assert.equal(le("🍖"), null);
});

test("feriados do Brasil, com os que andam junto da Páscoa", () => {
  const t = carregar(SCRIPTS);
  const f = (iso) => t.rodar("calendarHoliday(iso)", { iso })?.name || null;
  assert.equal(t.rodar("calendarEaster(2026)"), "2026-04-05");
  assert.equal(t.rodar("calendarEaster(2027)"), "2027-03-28");
  assert.equal(f("2026-04-03"), "Sexta-feira Santa");
  assert.equal(f("2026-02-17"), "Carnaval");
  assert.equal(f("2026-06-04"), "Corpus Christi");
  assert.equal(f("2026-12-25"), "Natal");
  assert.equal(f("2023-11-20"), null);
  assert.equal(f("2026-06-17"), null);
  assert.equal(t.rodar("calendarNextHoliday('2026-12-26').date"), "2027-01-01");
});

test("lua cheia e nova conhecidas", () => {
  const t = carregar(SCRIPTS);
  assert.equal(t.rodar("calendarMoon('2026-01-03').emoji"), "🌕");
  assert.equal(t.rodar("calendarMoon('2026-08-12').emoji"), "🌑");
});

test("todo ano: cai no dia certo, só dali pra frente, e 29/02 vira 28/02", () => {
  const t = carregar(SCRIPTS);
  const db = { events: [ev("niver", "2026-03-10", { yearly: true }), ev("bissexto", "2024-02-29", { yearly: true }), ev("reveillon", "2025-12-30", { yearly: true, endDate: "2026-01-02" })] };
  const no = (dia) => json(t.rodar("routineEventsOn(db, dia).map((s) => s.event.id + '|' + s.event.date)", { db, dia }));
  assert.deepEqual(no("2027-03-10"), ["niver|2027-03-10"]);
  assert.deepEqual(no("2025-03-10"), []);
  assert.deepEqual(no("2026-02-28"), ["bissexto|2026-02-28"]);
  assert.deepEqual(no("2028-02-29"), ["bissexto|2028-02-29"]);
  assert.deepEqual(no("2027-01-01"), ["reveillon|2026-12-30"]);
  const prox = json(t.rodar("routineUpcomingEvents(db, new Date('2026-06-17T12:00:00')).map((e) => e.id + '|' + e.date)", { db }));
  assert.deepEqual(prox, ["reveillon|2026-12-30", "bissexto|2027-02-28", "niver|2027-03-10"]);
  assert.equal(db.events[0].date, "2026-03-10"); // o banco não muda
});

test("todo ano marcado pro ano que vem aparece como próximo", () => {
  const t = carregar(SCRIPTS);
  const db = { events: [ev("a", "2028-03-10", { yearly: true })] };
  assert.equal(t.rodar("routineUpcomingEvents(db, new Date('2026-06-17T12:00:00'))[0].date", { db }), "2028-03-10");
});

test("festa que passou da meia-noite continua rolando até acabar", () => {
  const t = carregar(SCRIPTS);
  const db = { events: [ev("festa", "2026-06-16", { time: "22:00", end: "02:00" })] };
  const n = (hora) => t.rodar("routineUpcomingEvents(db, new Date(hora)).length", { db, hora });
  assert.equal(n("2026-06-17T00:30:00"), 1);
  assert.equal(n("2026-06-17T02:30:00"), 0);
});

test("aviso do evento de todo ano sai na próxima vez", () => {
  const t = carregar(SCRIPTS);
  const db = { events: [ev("niver", "2020-06-18", { yearly: true }), ev("x", "2026-06-18", { time: "15:00" })] };
  const av = json(t.rodar("routineEventAlerts(db, new Date('2026-06-17T12:00:00').getTime(), new Set()).map((a) => a.key)", { db })).sort();
  assert.deepEqual(av, ["niver|2026-06-18|0", "niver|2026-06-18|1", "x|2026-06-18|0", "x|2026-06-18|1"]);
});

test("banco antigo: evento sem o campo continua igual e lixo sai", () => {
  const t = carregar(SCRIPTS);
  const db = json(t.rodar("(() => { const d = { events: [e1, e2] }; normalizeRoutineEvents(d); return d; })()", { e1: ev("a", HOJE), e2: ev("b", HOJE, { yearly: "sim" }) }));
  assert.ok(!("yearly" in db.events[0]) && !("yearly" in db.events[1]));
});
