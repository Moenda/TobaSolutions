/* v3.16: contas do Toba Places. Dados fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const abrir = () => carregar(["assets/toba-common.js", "TobaTurism/js/turism-metrics.js", "TobaTurism/js/places-contas.js", "TobaTurism/js/turism-core.js"]);
const igual = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
const DIA = 864e5;
const lugar = (id, x = {}) => ({ id, listId: "l1", name: id, url: "", address: "", region: "", note: "", review: "", tags: [], kind: null, status: "want", rating: null, value: null, again: null, visitedAt: null, lat: null, lng: null, geoMiss: false, addedAt: 0, ...x });
const banco = (places) => ({ version: 1, lists: [{ id: "l1", name: "Cafés", emoji: "☕", city: "São Paulo", createdAt: 1 }, { id: "l2", name: "Praia", emoji: "🏖️", city: "Santos", createdAt: 1 }], places });

test("lê o Compartilhar do Maps e o texto do 📤 Mandar de volta", () => {
  const t = abrir();
  igual(t.rodar("turismParseShared(x)", { x: "Café do Cloba\nR. dos Gatos, 123 - Pinheiros, São Paulo - SP\nhttps://maps.app.goo.gl/abc" }), { name: "Café do Cloba", address: "R. dos Gatos, 123 - Pinheiros, São Paulo - SP", url: "https://maps.app.goo.gl/abc" });
  const db = banco([lugar("p1", { name: "Café do Cloba", region: "Pinheiros", kind: "cafe", tags: ["date"], note: "pão de queijo" }), lugar("p2", { name: "Torra do Gon", status: "been", rating: "top", visitedAt: "2026-12-01", visits: ["2026-12-10"] })]);
  const volta = t.rodar("(turismDb = db, turismParseListText(turismListText(db.lists[0])))", { db, placesOfList: (id) => db.places.filter((p) => p.listId === id) });
  assert.equal(volta.name, "Cafés");
  assert.equal(volta.city, "São Paulo");
  igual(volta.places.map((p) => [p.name, p.status, p.region, p.kind, p.note, p.tags]), [["Café do Cloba", "want", "Pinheiros", "cafe", "pão de queijo", ["date"]], ["Torra do Gon", "been", "", null, "", []]]);
});

test("distância e espera viram texto de gente", () => {
  const t = abrir();
  igual([0.02, 0.42, 1.234, 12.6, null].map((km) => t.rodar("placeKmText(km)", { km })), ["50 m", "400 m", "1,2 km", "13 km", ""]);
  const agora = 1000 * DIA;
  igual([0.2, 1, 13, 20, 94, 800].map((d) => t.rodar("placeWaitText(a, n)", { a: agora - d * DIA, n: agora })), ["entrou hoje", "há 1 dia", "há 13 dias", "há 2 semanas", "há 3 meses", "há 2 anos"]);
  assert.equal(t.rodar("placeWaitText(0, n)", { n: agora }), "");
});

test("busca em todas as listas, sem acento, e ignora lugar de lista apagada", () => {
  const t = abrir();
  const db = banco([lugar("a", { name: "Café do Cloba", region: "Pinheiros" }), lugar("b", { name: "Quiosque", listId: "l2", kind: "mar" }), lugar("c", { name: "Café fantasma", listId: "l9" })]);
  const achar = (q) => t.rodar("placesSearch(db, q).map((p) => p.id)", { db, q });
  igual(achar("cafe pinheiros"), ["a"]);
  igual(achar("santos frutos"), ["b"]);
  igual(achar("  "), []);
});

test("sugestão: o mais antigo sem GPS (girando por dia), o mais perto com GPS", () => {
  const t = abrir();
  const ps = [lugar("novo", { addedAt: 30, lat: -23.55, lng: -46.63 }), lugar("velho", { addedAt: 10, lat: -23.6, lng: -46.7 }), lugar("semPino", { addedAt: 20 })];
  const ordem = (o) => t.rodar("placesSuggestOrder(ps, o).map((p) => p.id)", { ps, o });
  igual(ordem({ day: 3 }), ["velho", "semPino", "novo"]);
  igual(ordem({ day: 4 }), ["semPino", "novo", "velho"]);
  igual(ordem({ me: { lat: -23.55, lng: -46.64 } }), ["novo", "velho", "semPino"]);
  igual(ordem({ day: 3 }).length, 3);
  assert.equal(t.rodar("placesDraw(ps, { avoid: 'novo', random: () => 0.99 }).id", { ps }), "semPino");
  assert.equal(t.rodar("placesDraw([ps[0]], { avoid: 'novo' }).id", { ps }), "novo");
  assert.equal(t.rodar("placesDraw([], {})", {}), null);
});

test("abrir o Places sorteia: todos saem, não repete o último, e marcado, chuva e GPS seguem valendo", () => {
  const t = abrir();
  const ps = [lugar("a", { kind: "parque", lat: -23.9, lng: -46.3 }), lugar("b", { kind: "cafe", lat: -23.55, lng: -46.63 }), lugar("c", { kind: "pizza" })];
  const sai = (o, lista = ps) => [...new Set([0, 0.2, 0.4, 0.6, 0.8, 0.99].map((r) => t.rodar("placesOnOpen(ps, { ...o, today: '2026-12-17', random: () => r }).id", { ps: lista, o, r })))].sort();
  igual(sai({}), ["a", "b", "c"]);
  igual(sai({ avoid: "b" }), ["a", "c"]);
  igual(sai({ wet: true }), ["b", "c"]);
  igual(sai({ wet: true }, [ps[0]]), ["a"]);
  igual(sai({ avoid: "b", plans: { b: { date: "2026-12-17", time: "" } } }), ["b"]);
  igual(sai({ avoid: "b", me: { lat: -23.55, lng: -46.64 } }), ["b"]);
  igual(sai({ avoid: "c" }, [{ ...ps[2], hot: true }]), ["c"]);
});

test("roteiro: começa pelos mais juntos e não faz zigue-zague", () => {
  const t = abrir();
  const ps = [lugar("longe", { lat: -23.9, lng: -46.3 }), lugar("a", { lat: -23.55, lng: -46.6 }), lugar("c", { lat: -23.55, lng: -46.64 }), lugar("b", { lat: -23.55, lng: -46.62 }), lugar("x")];
  igual([...t.rodar("placesRouteStart(ps).map((p) => p.id)", { ps })].sort(), ["a", "b", "c"]);
  igual(t.rodar("placesRouteOrder([ps[1], ps[2], ps[3], ps[4]], { lat: -23.55, lng: -46.65 }).map((p) => p.id)", { ps }), ["c", "b", "a", "x"]);
  igual(t.rodar("placesRouteStart([ps[4]]).map((p) => p.id)", { ps }), ["x"]);
});

test("visitas: 'fui de novo' soma sem mexer na primeira; banco antigo segue igual", () => {
  const t = abrir();
  igual(t.rodar("placeVisits(p)", { p: lugar("a", { status: "been", visitedAt: "2026-12-10", visits: ["2026-11-01", "2026-12-10", "ops"] }) }), ["2026-11-01", "2026-12-10"]);
  igual(t.rodar("placeVisits(p)", { p: lugar("a", { visitedAt: "2026-12-10" }) }), []);
  const velho = t.rodar("normalizeTurismDb({ lists: [{ id: 'l' }], places: [{ id: 'p', listId: 'l', name: 'X', status: 'been', visitedAt: '2026-01-02' }] })");
  assert.equal("visits" in velho.places[0], false);
  igual(t.rodar("placeVisits(p)", { p: velho.places[0] }), ["2026-01-02"]);
});

test("memória cheia: turismCommit volta tudo e o banco gravado não muda", () => {
  const t = abrir();
  t.rodar("turismCommit(() => turismDb.lists.push({ id: 'l1', name: 'Cafés', emoji: '☕', city: '', createdAt: 1 }))");
  const antes = t.memoria.getItem("TOBA_TURISM_DB");
  t.memoria.limite = antes.length + 5;
  assert.equal(t.rodar("turismCommit(() => turismDb.lists.push({ id: 'l2', name: 'Outra lista bem comprida' }))"), false);
  assert.equal(t.rodar("turismDb.lists.length"), 1);
  assert.equal(t.memoria.getItem("TOBA_TURISM_DB"), antes);
});

test("lugar do dia: evento marcado ganha, chuva deixa o ar livre pro fim, sem previsão nada muda", () => {
  const t = abrir();
  const places = [lugar("a", { name: "Parque do Gon", kind: "parque", addedAt: 1 }), lugar("b", { name: "Café do Cloba", kind: "cafe", addedAt: 2 }), lugar("c", { name: "Praia", kind: "praia", addedAt: 3 })];
  const eventos = [{ id: "e1", name: "CAFE do cloba", date: "2026-12-19", time: "13:30" }, { id: "e2", name: "Rolê", place: "c", date: "2026-12-17", time: "" }];
  const plans = t.rodar("placesPlans(eventos, places)", { eventos, places });
  igual(Object.fromEntries(Object.entries(plans).map(([k, e]) => [k, e.id])), { b: "e1", c: "e2" });
  igual(t.rodar("placesPlans(eventos, places)", { places: [lugar("x", { name: "Rolê" }), lugar("y", { name: "Rolê" })] }), {});
  assert.equal(t.rodar("placesOfDay(places, { plans, today: '2026-12-17' })", { places, plans }).id, "c");
  igual(["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21"].map((today) => t.rodar("placesOfDay(places, { today, wet: true })", { today }).id), ["b", "b", "b", "b"]);
  igual(["2026-12-17", "2026-12-18", "2026-12-10", "2026-12-01"].map((today) => t.rodar("placePlanText(eventos[0], today)", { today, eventos })), ["sábado, 13h30", "amanhã, 13h30", "19/12, 13h30", "19/12, 13h30"]);
  const now = 1e12;
  const clima = (at, mm, chance) => t.rodar("placesWet(w, '2026-12-17', now)", { now, w: { at, days: { "2026-12-17": [4, mm, 25, 63, chance] } } });
  igual([clima(now, 9, 90), clima(now, 0.2, 90), clima(now, 9, 20), clima(now - 2 * DIA, 9, 90), t.rodar("placesWet(null, '2026-12-17', now)")], [true, false, false, false, false]);
  igual(["cafe", "boteco", "parque", "hotel", null].map((kind) => t.rodar("placeBankCategory(kind)", { kind })), ["comida", "role", "role", "viagens", "comida"]);
});
