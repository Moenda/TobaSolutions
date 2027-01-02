/* ✍️ Pergunte ao Cloba anotando no Ozemtoba: entende, nunca troca refeição que existe, não grava à toa. Dados fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar.js");
const { bancos } = require("./cloba-ficticio.js");

const HOJE = "2027-03-18", AGORA = new Date(`${HOJE}T19:12:00`).getTime();
const ARQUIVOS = ["assets/toba-common.js", "TobaHealth/js/health-metrics.js", "TobaRoutine/js/routine-metrics.js", "TobaKitchen/js/kitchen-recipes.js", "TobaDiet/js/diet-foods.js", "TobaDiet/js/diet-metrics.js", "TobaRacing/js/racing-metrics.js",
  "TobaBank/js/bank-metrics.js", "TobaTurism/js/turism-metrics.js", "TobaRacing/TobaDrive/js/drive-metrics.js", "assets/cloba-dados.js", "assets/cloba-entende.js", "assets/cloba-anota.js"];
const puro = (x) => (x === undefined ? null : JSON.parse(JSON.stringify(x)));
function abrir(mexe = () => {}) {
  const t = carregar(ARQUIVOS);
  const d = bancos(HOJE);
  d.TOBA_DIET_DB.log = d.TOBA_DIET_DB.log.filter((l) => !(l.date === HOJE && l.slotId === "s-2")); // almoço anotado, janta aberta
  mexe(d.TOBA_DIET_DB);
  Object.entries(d).forEach(([k, v]) => t.memoria.setItem(k, JSON.stringify(v)));
  t.rodar("globalThis.cx = clobaRead(new Date(QUANDO))", { QUANDO: AGORA });
  return { ...t, nota: (p, prev = null) => puro(t.rodar("clobaNote(P, cx, PREV)", { P: p, PREV: prev })), grava: (n) => puro(t.rodar("clobaNoteSave(N, cx.kitchen, Q)", { N: n, Q: AGORA })) };
}
const itens = (n) => n && n.items.map((i) => `${i.qty} ${i.m} ${i.ref}`).join(" + ");

test("entende o que comeu, quanto e quando", () => {
  const T = abrir();
  const casos = {
    "Tomei um wheyzin agora adiciona lá no ozemtoba": "1 scoop f:whey", "comi 2 ovos e uma banana no café da manhã": "2 un f:ovo + 1 un f:banana",
    "comi 3 colheres de arroz, 150g de frango e uma concha de feijão": "3 cs f:arroz + 150 g f:frango-peito + 1 concha f:feijao",
    "adiciona 40g de whey na dieta": "40 g f:whey", "comi meia pizza": "4 fatia f:pizza-mussarela", "tomei uma cerveja": "1 lata f:cerveja", "comi 2 pedaços de bolo de cenoura": "2 fatia f:bolo-simples",
    "bota aí 200 ml de leite desnatado": "200 g f:leite-desnatado", "comi 5 bolachas de água e sal": "5 un f:cream-cracker", "tomei uma coca zero de lata": "1 lata f:refri-zero",
  };
  Object.entries(casos).forEach(([p, certo]) => assert.equal(itens(T.nota(p)), certo, p));
  const pizza = T.nota("comi 3 fatias de pizza de calabresa ontem 21:30");
  assert.deepEqual([pizza.date, pizza.time, pizza.slotId], ["2027-03-17", "21:30", ""]);
  assert.equal(T.nota("comi 1/2 abacate às 8 da manhã").date, HOJE);
  assert.equal(T.nota("comi feijão").items[0].guess, true); // não falou quanto: a tela avisa
});

test("pergunta continua pergunta", () => {
  const T = abrir();
  ["O que eu comi ontem?", "quanto de caloria eu comi", "quantas vezes comi pizza", "comi pizza?", "comi mais que ontem?", "comi bem hoje", "comi muito essa semana", "tomei banho", "sono por dia da semana", "km por litro", "quanto gastei com mercado", "gastei mais que mês passado?",
    "gastei nos últimos 7 dias", "o que tem pra jantar?", "bati a meta de proteína?", "Tô emagrecendo?", "e no mês passado?", "onde eu mais gasto?", "dormi 8 horas"].forEach((p) => assert.equal(T.nota(p), null, p));
});

test("grava só acrescentando, com cópia, e desfaz só o dela", () => {
  const T = abrir();
  const antes = T.memoria.getItem("TOBA_DIET_DB");
  const n = T.nota("Tomei um wheyzin agora adiciona lá no ozemtoba");
  assert.equal(T.memoria.getItem("TOBA_DIET_DB"), antes); // rascunho não grava
  const r = T.grava(n);
  const db = T.ler("TOBA_DIET_DB"), velho = JSON.parse(antes);
  assert.deepEqual(db.log.slice(0, -1), velho.log);
  assert.equal(T.memoria.getItem("TOBA_DIET_DB_AUTO_BACKUP"), antes);
  const novo = db.log[db.log.length - 1];
  assert.deepEqual([novo.id, novo.date, novo.time, novo.slotId, novo.off, novo.kcal, novo.p], [r.id, HOJE, "19:12", "", true, 120, 23.4]);
  assert.ok(db.days[HOJE]);
  Object.keys(velho).filter((k) => k !== "log" && k !== "days").forEach((k) => assert.deepEqual(db[k], velho[k], k));
  assert.ok(T.rodar("clobaNoteTwin(clobaDietRead(), N)", { N: n })); // de novo: avisa
  assert.equal(T.rodar("clobaNoteUndo(I)", { I: r.id }), true);
  assert.deepEqual(T.ler("TOBA_DIET_DB").log, velho.log);
});

test("refeição do plano: marca a aberta, nunca troca a que já tem anotação", () => {
  const T = abrir();
  const janta = T.nota("jantei certinho");
  assert.deepEqual([janta.slotId, janta.ok, itens(janta)], ["s-2", true, "150 g f:arroz"]);
  assert.equal(T.nota("almocei").done, true); // já tá anotado
  const fora = T.nota("registra 100 g de patinho no almoço");
  assert.deepEqual([fora.slotId, fora.taken], ["", "Almoço"]);
  assert.equal(T.grava(janta).entry.status, "ok");
  const depois = T.memoria.getItem("TOBA_DIET_DB");
  assert.equal(T.grava(janta).err, "tomada"); // anotaram no meio
  assert.equal(T.memoria.getItem("TOBA_DIET_DB"), depois);
  const outra = abrir();
  assert.equal(outra.grava(outra.nota("jantei 160g de arroz")).entry.near, true); // regra do "quase igual"
  const troca = abrir().nota("jantei strogonoff com arroz");
  assert.equal(troca.slotId, "s-2");
});

test("comida igual à do plano entra na refeição da hora, com a quantidade do plano", () => {
  const T = abrir((d) => d.plan.slots.push({ id: "s-3", time: "19:00", name: "Pós", days: [0, 1, 2, 3, 4, 5, 6], place: "casa", items: [{ ref: "f:whey", qty: 45, m: "g" }] }));
  const n = T.nota("tomei whey");
  assert.deepEqual([n.slotId, itens(n)], ["s-3", "45 g f:whey"]);
  assert.equal(T.grava(n).entry.status, "ok");
});

test("não conhece: não chuta a conta; caloria falada vale a falada", () => {
  const T = abrir();
  const n = T.nota("comi moqueca da firma");
  assert.deepEqual([n.items.length, n.unknown], [0, ["moqueca da firma"]]);
  const e = T.grava(n).entry;
  assert.deepEqual([e.pending, e.kcal, e.name], [true, null, "moqueca da firma"]);
  const c = T.grava(T.nota("comi um lanche de 540 kcal")).entry;
  assert.deepEqual([c.kcal, c.p, c.partial], [540, 0, { p: true, c: true, f: true }]);
});

test("conserta a quantidade do cartão aberto", () => {
  const T = abrir();
  const n = T.nota("foram 2 scoops", T.nota("tomei whey"));
  assert.deepEqual([itens(n), n.fixed], ["2 scoop f:whey", true]);
  assert.equal(T.nota("quanto dormi ontem", T.nota("tomei whey")), null);
});

test("banco ilegível, vazio ou cheio: não grava por cima", () => {
  const T = abrir();
  const n = T.nota("tomei whey");
  T.memoria.setItem("TOBA_DIET_DB", "{quebrado");
  assert.equal(T.grava(n).err, "banco");
  assert.equal(T.memoria.getItem("TOBA_DIET_DB"), "{quebrado");
  T.memoria.removeItem("TOBA_DIET_DB");
  assert.equal(T.grava(n).err, "banco");
  assert.equal(T.memoria.getItem("TOBA_DIET_DB"), null);
});

test("o que ele ainda não anota vai pra tela certa, com o gasto já preenchido", () => {
  const T = abrir();
  const vai = (p) => T.nota(p).other.href;
  assert.match(vai("gastei 50 no mercado"), /Gastos\.html\?action=add_expense&valor=50&nome=Mercado$/);
  assert.match(vai("anota um gasto de 32,90 na padaria ontem"), /valor=32\.9&nome=Padaria&data=2027-03-17$/);
  assert.match(vai("adiciona leite na lista de compras"), /Compras/);
  assert.match(vai("coloca um treino de 30 minutos"), /Treinos/);
});

test("caça-bug da v3.53: frase de verdade vira anotação certa", () => {
  const T = abrir();
  const n = (p) => T.nota(p);
  const duas = n("comi 2 fatias de pizza e tomei uma coca");
  assert.deepEqual([duas.items.length, duas.unknown.length], [2, 0]);
  assert.deepEqual(itens(n("comi 1 kg de picanha")), "1000 g f:picanha");
  assert.deepEqual(itens(n("tomei 1 litro de leite")), "1000 g f:leite-integral");
  assert.deepEqual(itens(n("comi 2 ovos mexidos")), "2 un f:ovo-mexido");
  assert.deepEqual(itens(n("tomei 2 doses de whey depois do treino")), "2 scoop f:whey");
  assert.equal(n("comi um hambúrguer de 700 kcal").count.name, "hambúrguer");
  const noite = n("bebi 2 cervejas ontem à noite");
  assert.deepEqual([noite.date, noite.time], ["2027-03-17", "20:00"]);
  assert.equal(n("comi sushi sábado").date, "2027-03-13");
});

test("não comeu não vira comida", () => {
  const T = abrir();
  ["não comi nada hoje", "pulei o almoço", "não almocei hoje"].forEach((p) => assert.match(T.nota(p).other.href, /TobaDiet-Index/, p));
});
