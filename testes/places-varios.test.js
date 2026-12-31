/* v3.35: 🧺 vários de uma vez no Places. Dados fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const abrir = () => carregar(["assets/toba-common.js", "TobaTurism/js/turism-metrics.js", "TobaTurism/js/places-contas.js", "TobaTurism/js/turism-core.js", "TobaTurism/js/places-varios.js"]);
const limpo = (v) => JSON.parse(JSON.stringify(v));
const ler = (t, x) => limpo(t.rodar("turismParseMany(x)", { x }));
const TEXTIN = `Fechou, segue o textin:

\`\`\`
TOBA LUGARES | São Paulo

LISTA | 🍣 | Japonês omakase
- Sushi do Cloba | Jardins | Japonesa | Date, Ocasião especial | R. dos Gatos, 123
SOBRE | Balcão de 8 lugares, uns R$ 400.
RESENHAS | Elogiam o atum: "o melhor". Reclamam da espera (nov/2026).
- Omakase Gon | Liberdade | Japonesa | | Av. Killua, 9

LISTA | ☕ | Cafés
- Café Killua | Pinheiros | Café | Aceita pet |
SOBRE | Coado na V60.
RESENHAS | não achei resenha recente
\`\`\`
Quer que eu troque algum?`;

test("textin: uma lista por categoria, com sobre e resenhas", () => {
  const r = ler(abrir(), TEXTIN);
  assert.equal(r.city, "São Paulo");
  assert.deepEqual(r.sections.map((s) => [s.emoji, s.name, s.places.length]), [["🍣", "Japonês omakase", 2], ["☕", "Cafés", 1]]);
  const [a, b] = r.sections[0].places;
  assert.deepEqual([a.name, a.region, a.kind, a.address, a.tags], ["Sushi do Cloba", "Jardins", "japonesa", "R. dos Gatos, 123", ["date", "especial"]]);
  assert.equal(a.note, "Balcão de 8 lugares, uns R$ 400.");
  assert.equal(a.buzz, "Elogiam o atum: \"o melhor\". Reclamam da espera (nov/2026).");
  assert.deepEqual([b.name, b.region, b.address, b.note], ["Omakase Gon", "Liberdade", "Av. Killua, 9", ""]);
  assert.equal(r.sections[1].places[0].buzz, "não achei resenha recente");
});

test("textin que perdeu os traços e quebrou linha no copiar", () => {
  const r = ler(abrir(), TEXTIN.replace(/^- /gm, "").replace("Balcão de 8 lugares, ", "Balcão de 8 lugares,\n"));
  assert.deepEqual(r.sections.map((s) => s.places.map((p) => p.name)), [["Sushi do Cloba", "Omakase Gon"], ["Café Killua"]]);
  assert.equal(r.sections[0].places[0].note, "Balcão de 8 lugares, uns R$ 400.");
});

test("lista solta de chat: títulos, números, negrito e detalhes", () => {
  const t = abrir();
  const a = ler(t, "Aqui vai:\n\n## 🍕 Pizzarias\n1. **Pizza do Gon** (Vila Madalena) - massa fina\n   - Endereço: R. A, 10\n   - Resenhas: fila grande\n2. **Forno Cloba** – Moema: borda boa\n\n## Cafés\n1. **Torra Killua** - Pinheiros\n\nQuer mais?");
  assert.deepEqual(a.sections.map((s) => [s.emoji, s.name]), [["🍕", "Pizzarias"], ["☕", "Cafés"]]);
  assert.deepEqual(a.sections[0].places.map((p) => [p.name, p.region, p.kind, p.note, p.address, p.buzz]), [["Pizza do Gon", "Vila Madalena", "pizza", "massa fina", "R. A, 10", "fila grande"], ["Forno Cloba", "Moema", "pizza", "borda boa", "", ""]]);
  assert.deepEqual(a.sections[1].places.map((p) => [p.name, p.region, p.kind, p.note]), [["Torra Killua", "Pinheiros", "cafe", ""]]);
  const b = ler(t, "### 1. Bistrô Cloba\n- Bairro: Centro\n- Sobre: ótimo\n### 2. Bistrô Gon\n- Bairro: Lapa");
  assert.deepEqual(b.sections.flatMap((s) => s.places.map((p) => [p.name, p.region])), [["Bistrô Cloba", "Centro"], ["Bistrô Gon", "Lapa"]]);
  const c = ler(t, "Padaria do Gon\nMuseu do Cloba\nhttps://maps.app.goo.gl/abc");
  assert.deepEqual(c.sections[0].places.map((p) => [p.name, p.kind, p.url]), [["Padaria do Gon", "padaria", ""], ["Museu do Cloba", "museu", "https://maps.app.goo.gl/abc"]]);
  const d = ler(t, "| Nome | Bairro | Por que ir |\n|---|---|---|\n| Bar do Gon | Lapa | petisco |\n| Ceviche Cloba | Itaim | leche de tigre |");
  assert.deepEqual(d.sections[0].places.map((p) => [p.name, p.region, p.note, p.kind]), [["Bar do Gon", "Lapa", "petisco", "boteco"], ["Ceviche Cloba", "Itaim", "leche de tigre", "peruana"]]);
  assert.deepEqual(ler(t, "").sections, []);
});

test("compartilhar: lista vai pra conferência, lugar do Maps não", () => {
  const t = abrir();
  const muitos = (x) => t.rodar("turismLooksMany(x)", { x });
  assert.equal(muitos(TEXTIN), true);
  assert.equal(muitos("1. A\n2. B\n3. C"), true);
  assert.equal(muitos("Café do Cloba\nR. dos Gatos, 123 - Pinheiros, São Paulo - SP\nhttps://maps.app.goo.gl/abc"), false);
});

const banco = () => ({ version: 1, lists: [{ id: "l1", name: "Cafés", emoji: "☕", city: "São Paulo", createdAt: 1, share: { id: "a".repeat(24), ids: ["gon", "killua"], me: "gon" } }, { id: "l2", name: "Bares", emoji: "🍺", city: "São Paulo", createdAt: 1 }], places: [{ id: "p1", listId: "l2", name: "CAFE killua", status: "been" }] });

test("lista a dois não recebe nada sozinha; repetido vem desmarcado; grava, volta e desfaz", () => {
  const t = abrir();
  t.rodar("turismCommit(() => { turismDb = normalizeTurismDb(db); })", { db: banco() });
  const antes = t.ler("TOBA_TURISM_DB");
  t.rodar("var s = manyCheck(turismDb, turismParseMany(x).sections)", { x: TEXTIN });
  assert.deepEqual(limpo(t.rodar("s.flatMap((g) => g.places.map((p) => [p.on, p.twin]))")), [[true, ""], [true, ""], [false, "Já foi: Bares"]]);
  t.rodar("s[1].places[0].on = true; var made = manyBuild(turismDb, s, 'São Paulo', '', 1000)");
  assert.equal(t.rodar("made.lists.length"), 2); // "Cafés" existe, mas é junto: nasce outra
  assert.equal(t.rodar("made.places.some((p) => p.listId === 'l1')"), false);
  assert.equal(t.rodar("new Set(made.places.map((p) => p.id)).size"), 3);
  assert.equal(t.rodar("manyBuild(turismDb, s, 'São Paulo', 'l1', 1000).places.every((p) => p.listId === 'l1')"), true);
  t.rodar("turismCommit(() => { turismDb.lists.push(...made.lists); turismDb.places.push(...made.places); })");
  const salvo = t.ler("TOBA_TURISM_DB");
  assert.equal(salvo.places.length, 4);
  assert.match(salvo.places[1].buzz, /atum/);
  assert.equal("buzz" in salvo.places[2], false);
  assert.match(t.rodar("normalizeTurismDb(d).places[1].buzz", { d: salvo }), /atum/);
  t.rodar("turismCommit(() => undoMany(made))");
  assert.deepEqual(t.ler("TOBA_TURISM_DB"), antes);
});

test("resenha vai e volta no 📤 Mandar; o pedido ensina um formato que o Toba lê", () => {
  const t = abrir();
  const db = { lists: [{ id: "l", name: "Cafés", emoji: "☕", city: "Santos" }], places: [{ id: "p", listId: "l", name: "Café Gon", url: "", address: "", region: "", note: "bom", buzz: "lotado", tags: [], kind: "cafe", status: "want" }] };
  const volta = limpo(t.rodar("turismParseMany(turismListText(db.lists[0]))", { db, placesOfList: () => db.places }));
  assert.deepEqual([volta.city, volta.sections[0].name, volta.sections[0].places[0].buzz, volta.sections[0].places[0].note], ["Santos", "Cafés", "lotado", "bom"]);
  const pedido = t.rodar("manyAskText({ wish: 'peruano', city: 'Santos', skip: ['Café Gon'] })");
  const lido = ler(t, pedido);
  assert.equal(lido.city, "Santos");
  assert.equal(lido.sections[0].places[0].name, "Nome do lugar");
  assert.match(pedido, /Café Gon/);
});
