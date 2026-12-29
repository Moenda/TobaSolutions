/* v3.18: 👥 lista junto do Places. Duas pessoas, uma nuvem de mentira. Dados fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const abrir = () => {
  const t = carregar(["assets/toba-common.js", "TobaTurism/js/turism-metrics.js", "TobaTurism/js/places-contas.js", "TobaTurism/js/turism-core.js", "TobaTurism/js/places-dupla.js"]);
  t.limpo = (v) => JSON.parse(JSON.stringify(v));
  return t;
};
const lugar = (id, x = {}) => ({ id, listId: "l1", name: id, url: "", address: "", region: "", note: "", review: "", tags: [], kind: null, status: "want", rating: null, value: null, again: null, visitedAt: null, lat: null, lng: null, geoMiss: false, addedAt: 5, ...x });

// Nuvem: aplica os envios igual ao set(..., { merge: true })
function mundo(places) {
  const t = abrir();
  const nuvem = new Map();
  const db = (lugares) => t.limpo({ version: 1, lists: [{ id: "l1", name: "Cafés", emoji: "☕", city: "", createdAt: 1 }], places: lugares });
  const gente = { gon: db(places), killua: db([]) };
  let agora = 1e6;
  const m = {
    t, nuvem, gente,
    passar: (ms) => { agora += ms; },
    junta(quem) {
      const remote = new Map([...nuvem].map(([id, d]) => [id, t.rodar("shareClean(d)", { d: t.limpo(d) })]));
      const res = t.rodar("shareMerge(db, 'l1', remote, me, now)", { db: gente[quem], remote, me: quem, now: agora });
      res.send.forEach(({ id, data }) => {
        const velho = nuvem.get(id) || { people: {} };
        nuvem.set(id, { ...velho, ...t.limpo(data), people: { ...velho.people, ...t.limpo(data.people || {}) } });
      });
      return res;
    },
    todos() { ["gon", "killua", "gon", "killua"].forEach((q) => m.junta(q)); },
    de: (quem, id) => gente[quem].places.find((p) => p.id === id),
  };
  return m;
}

test("os dois ficam iguais, cada um com a sua nota, e depois disso nada mais sobe", () => {
  const m = mundo([lugar("a", { name: "Café do Gon", status: "been", rating: "top", visitedAt: "2026-12-01", review: "bom" }), lugar("b")]);
  m.todos();
  assert.deepEqual(m.gente.killua.places.map((p) => [p.id, p.status, p.rating]), [["a", "want", null], ["b", "want", null]]);
  assert.equal(m.de("killua", "a").others.gon.rating, "top");
  assert.equal(m.de("killua", "a").by, "gon");
  Object.assign(m.de("killua", "a"), { status: "been", rating: "nem", visitedAt: "2026-12-02" });
  m.gente.killua.places.push(lugar("c", { name: "Do Killua" }));
  m.junta("killua");
  const res = m.junta("gon");
  assert.deepEqual(m.t.limpo(res.news), [{ kind: "fui", uid: "killua", name: "Café do Gon" }, { kind: "novo", uid: "killua", name: "Do Killua" }]);
  assert.equal(m.de("gon", "a").rating, "top");
  assert.equal(m.de("gon", "a").others.killua.rating, "nem");
  ["gon", "killua"].forEach((q) => assert.deepEqual([m.junta(q).send.length, m.junta(q).changed], [0, false]));
});

test("mudaram campos diferentes ao mesmo tempo: os dois valem", () => {
  const m = mundo([lugar("a", { note: "x" })]);
  m.todos();
  m.de("gon", "a").note = "pedir pão de queijo";
  Object.assign(m.de("killua", "a"), { region: "Pinheiros", lat: -23.5, lng: -46.6, pinBy: "mao" });
  m.todos();
  ["gon", "killua"].forEach((q) => assert.deepEqual([m.de(q, "a").note, m.de(q, "a").region, m.de(q, "a").lat, m.de(q, "a").pinBy], ["pedir pão de queijo", "Pinheiros", -23.5, "mao"]));
});

test("banco velho voltando não desfaz nem apaga nada", () => {
  const m = mundo([lugar("a", { note: "antes" }), lugar("b")]);
  m.todos();
  const velho = m.t.limpo(m.gente.gon);
  m.de("gon", "a").note = "depois";
  m.gente.gon.places.push(lugar("c"));
  m.todos();
  m.gente.gon = velho; // a nuvem do outro aparelho trouxe um banco antigo
  m.todos();
  assert.deepEqual(m.gente.gon.places.map((p) => [p.id, p.note]), [["a", "depois"], ["b", ""], ["c", ""]]);
  m.gente.gon.places = []; // limpou os dados do celular
  m.todos();
  assert.equal(m.gente.killua.places.length, 3);
  assert.equal(m.gente.gon.places.length, 3);
});

test("apagar: espera o desfazer, some dos dois, mas lugar com carimbo de alguém fica", () => {
  const m = mundo([lugar("a"), lugar("b")]);
  m.todos();
  const tira = (id) => {
    m.gente.gon.places = m.gente.gon.places.filter((p) => p.id !== id);
    m.gente.gon.lists[0].gone = [{ id, at: 1e6 }];
  };
  tira("a");
  assert.equal(m.junta("gon").send.length, 0);
  assert.equal(m.de("gon", "a"), undefined);
  m.passar(9000);
  m.todos();
  assert.deepEqual(m.gente.killua.places.map((p) => p.id), ["b"]);
  assert.equal(m.gente.gon.lists[0].gone, undefined);
  Object.assign(m.de("killua", "b"), { status: "been", visitedAt: "2026-12-02", rating: "bom" }); // carimbou sem internet
  tira("b");
  m.junta("gon");
  m.junta("killua");
  m.todos();
  assert.equal(m.de("killua", "b").rating, "bom");
  assert.equal(m.de("gon", "b").others.killua.rating, "bom");
});

test("⭐ dos dois dá match uma vez só; sair devolve a lista limpa", () => {
  const m = mundo([lugar("a")]);
  m.todos();
  m.de("gon", "a").hot = true;
  m.junta("gon");
  assert.equal(m.junta("killua").news[0].kind, "hot");
  m.de("killua", "a").hot = true;
  m.junta("killua");
  assert.equal(m.junta("gon").news[0].kind, "match");
  assert.equal(m.junta("gon").news.length, 0);
  assert.equal(m.t.rodar("shareIsMatch(p)", { p: m.de("gon", "a") }), true);
  m.t.rodar("shareStrip(db, 'l1')", { db: m.gente.gon });
  assert.deepEqual(["base", "others", "by", "hot"].map((k) => k in m.de("gon", "a")), [false, false, false, true]);
});

test("dado de fora: link perigoso, tipo errado e texto comprido não entram", () => {
  const t = abrir();
  const sujo = t.limpo(t.rodar("shareClean(d)", { d: { name: "x".repeat(200), url: "javascript:alert(1)", tags: ["date", 5, {}], lat: "abc", lng: 3, note: { a: 1 }, people: { z: { status: "been", rating: "<b>", visitedAt: "ontem", visits: ["2026-01-01", 7] }, y: "oi" } } }));
  assert.equal(sujo.core.name.length, 80);
  assert.deepEqual([sujo.core.url, sujo.core.tags, sujo.core.lat, sujo.core.lng], ["", ["date"], null, null]);
  assert.deepEqual(sujo.people, { z: { hot: false, status: "been", rating: null, value: null, again: null, review: "", visitedAt: null, visits: ["2026-01-01"] } });
  const id = "abcdefghijkmnpqrstuvwxyz";
  assert.equal(t.rodar("shareInviteId(x)", { x: `Bora! https://x.y/P.html?convite=${id}\n\nCopia` }), id);
  assert.equal(t.rodar("shareInviteId('?convite=curto')"), "");
});

test("nome da lista: quem mudou manda; quem não mudou recebe", () => {
  const t = abrir();
  const nuvem = { name: "Cafés", emoji: "☕", city: "", owner: "gon", ids: ["gon", "killua"], names: { gon: "Gon", killua: "Killua" }, open: false };
  const list = { id: "l1", name: "Cafés", emoji: "☕", city: "" };
  assert.deepEqual(t.limpo(t.rodar("shareMergeMeta(list, 's', nuvem, 'gon')", { list, nuvem })), {});
  list.name = "Cafezinhos";
  assert.deepEqual(t.limpo(t.rodar("shareMergeMeta(list, 's', nuvem, 'gon')", { nuvem: { ...nuvem, emoji: "🥐" } })), { name: "Cafezinhos" });
  assert.equal(list.emoji, "🥐");
});
