/* 🔮 Pergunte ao Cloba: entende a pergunta, bate com a conta dos apps e não inventa. Dados fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar.js");
const { bancos, dia } = require("./cloba-ficticio.js");

const HOJE = "2027-03-18"; // quinta
const ARQUIVOS = ["assets/toba-common.js", "TobaBank/js/bank-metrics.js", "TobaBank/js/investimento-contas.js", "TobaHealth/js/health-metrics.js", "TobaRoutine/js/routine-metrics.js", "TobaRoutine/js/routine-dates.js",
  "TobaRoutine/js/garden-metrics.js", "TobaKitchen/js/kitchen-recipes.js", "TobaDiet/js/diet-foods.js", "TobaDiet/js/diet-metrics.js", "TobaRacing/js/racing-metrics.js", "TobaTurism/js/turism-metrics.js", "TobaTurism/js/places-contas.js",
  "TobaRacing/TobaDrive/js/drive-metrics.js", "assets/toba-rpg.js", "assets/toba-player.js", "TobaHealth/js/hall-shared.js", "assets/cloba-dados.js", "assets/cloba-entende.js", "assets/cloba-responde.js", "assets/cloba-especiais.js", "assets/cloba-anota.js"];
function abrir(dados = bancos(HOJE)) {
  const t = carregar(ARQUIVOS);
  Object.entries(dados).forEach(([k, v]) => t.memoria.setItem(k, typeof v === "string" ? v : JSON.stringify(v)));
  t.rodar("globalThis.cx = clobaRead(new Date(QUANDO))", { QUANDO: `${HOJE}T18:00:00` });
  return { ...t, dados, pergunta: (p, prev = null) => t.rodar("clobaAnswer(P, cx, PREV)", { P: p, PREV: prev }), entende: (p) => t.rodar("clobaUnderstand(P, cx)", { P: p }) };
}
const T = abrir();
// tudo que apareceria escrito (undefined vira texto de propósito)
const textos = (a) => [a.say, a.title, a.period, a.hero && a.hero.v + a.hero.s, a.delta && a.delta.t, ...a.notes, ...a.tiles.map((x) => x.l + x.v + x.s), ...a.list.map((x) => [x.e, x.n, x.s || "", x.v || ""].join("|"))].filter(Boolean).join(" # ");
const ids = (q) => q.metrics.map((m) => m.id).join("+");

test("as perguntas do pedido, com letra trocada e tudo", () => {
  const casos = {
    "Quanto empo eu dormi nos últimos 7 dias": "sono", "Quanto de carro eu andei": "carro_km", "Quanto de caloria eu comi": "kcal", "Qual meu mapa de caloria x exercício": "kcal+treino_min",
    "vê se tem relação do meu sono com dirigir com maior eficiência": "sono+kml",
  };
  Object.entries(casos).forEach(([p, certo]) => { assert.equal(ids(T.entende(p)), certo, p); const a = T.pergunta(p); assert.ok(!a.unknown && !a.empty, p); });
  assert.equal(T.pergunta("Tô emagrecendo?").hero.v, "Sim!");
  assert.equal(T.pergunta("Qual meu mapa de caloria x exercício").chart.type, "heat");
});

test("sono x dirigir com eficiência: compara por tanque, acha a relação e não crava causa", () => {
  const a = T.pergunta("vê se tem relação do meu sono com dirigir com maior eficiência");
  assert.equal(a.hero.v, "Tem relação");
  assert.match(a.say, /km por litro.* subir/);
  assert.match(a.notes.join(" "), /não prova/);
  assert.ok(a.list.some((x) => /GPS/.test(x.n)));
  const poucos = bancos(HOJE); poucos.TOBA_RACING_DB.fuelings = poucos.TOBA_RACING_DB.fuelings.slice(0, 3);
  const b = abrir(poucos).pergunta("sono x km por litro");
  assert.ok(b.empty); assert.match(b.say, /tanques/);
});

test("dado sem relação não vira relação", () => {
  const d = bancos(HOJE); let s = 99; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  Object.values(d.TOBA_HEALTH_DB.watch.days).forEach((x) => { x.steps = 3000 + Math.round(r() * 9000); x.stress = 20 + Math.round(r() * 50); });
  assert.notEqual(abrir(d).pergunta("stress x passos").hero.v, "Tem relação");
});

test("sono dos últimos 7 dias bate com o relógio na unha", () => {
  const a = T.pergunta("quanto dormi nos últimos 7 dias");
  const total = Array.from({ length: 7 }, (_, i) => T.dados.TOBA_HEALTH_DB.watch.days[dia(HOJE, -i)].sleep.min).reduce((x, y) => x + y, 0);
  assert.equal(a.tiles.find((x) => x.l === "Total").v, T.rodar("clobaTime(V)", { V: total }));
  assert.equal(a.hero.v, T.rodar("clobaTime(V)", { V: total / 7 }));
});

test("gasto do mês e livre hoje batem com o Gastos; km bate com o Drive", () => {
  const s = T.rodar("calcBankMonthSummary(cx.bank, cx.now)");
  const R = (v) => T.rodar("clobaMoney(V)", { V: v });
  assert.equal(T.pergunta("quanto gastei esse mês").hero.v, R(s.totalMonthlySpent));
  assert.equal(T.pergunta("quanto posso gastar hoje?").hero.v, R(s.todayAvailable));
  assert.equal(T.pergunta("como vai fechar o mês?").hero.v, R(s.projecaoTotalMes));
  assert.equal(T.pergunta("quanto andei de carro esse mês").hero.v, T.rodar("clobaUnit('km', 1)(calcDriveSummary(cx.drive, cx.now).monthKm)"));
  assert.equal(T.pergunta("km por litro").hero.v, T.rodar("clobaUnit('km/l', 1)(calcRacingSummary(cx.racing, cx.now).avgKml)"));
  assert.equal(T.pergunta("quanto tenho investido?").hero.v, R(6100));
});

test("períodos", () => {
  const casos = { "sono ontem": [dia(HOJE, -1), dia(HOJE, -1)], "passos essa semana": ["2027-03-15", HOJE], "passos semana passada": ["2027-03-08", "2027-03-14"], "gastos em fevereiro": ["2027-02-01", "2027-02-28"], "gastos mês passado": ["2027-02-01", "2027-02-28"],
    "sono de 01/03 a 10/03": ["2027-03-01", "2027-03-10"], "passos dia 5": ["2027-03-05", "2027-03-05"], "gastos nos últimos 3 meses": [dia(HOJE, -89), HOJE], "sono no fim de semana": ["2027-03-13", "2027-03-14"], "passos na segunda": ["2027-03-15", "2027-03-15"], "sono nos ultimos quinze dias": [dia(HOJE, -14), HOJE] };
  Object.entries(casos).forEach(([p, [de, ate]]) => { const x = T.entende(p).period; assert.ok(x, p); assert.deepEqual([x.from, x.to], [de, ate], p); });
});

test("jeito de perguntar", () => {
  const casos = {
    "que horas eu fui dormir ontem": "deitar", "quanto gastei com uber": "cat:uber", "quanto gastei com ifood esse mês": "loja:ifood", "quantas vezes comi pizza": "comi:pizza", "quanto tempo no videotok": "app:videotok", "quantos passos dei ontem": "passos",
    "quanto pedalei esse mes": "bike", "quanta proteina comi ontem": "proteina", "como tá meu sono": "sono", "quantas calorias queimei hoje": "ativas", "quantas vezes lavei a louça": "task:louca", "gastei quanto de gasolina": "posto",
    "o celular atrapalha meu sono": "tela+sono", "sono x gastos": "sono+gasto", "stress x celular": "stress+tela", "quanto andei a pé": "pe", "quanto corri esse mes": "corrida", "quanto tempo fiquei no celular ontem": "tela",
  };
  const erros = Object.entries(casos).filter(([p, c]) => ids(T.entende(p)) !== c).map(([p, c]) => `${p}: ${ids(T.entende(p))} (era ${c})`);
  assert.deepEqual(erros, []);
});

test("resposta própria: cada uma cai no lugar certo", () => {
  const casos = { "Como foi minha semana?": "Teu resumo", "o que tá atrasado?": "Atrasadas", "o que falta fazer hoje?": "Tarefas de hoje", "próximos compromissos": "Próximos compromissos", "o que tenho amanhã?": "Amanhã", "onde eu mais gasto?": "Pra onde vai a grana",
    "etanol ou gasolina?": "Etanol ou gasolina?", "onde eu mais vou de carro?": "Pra onde tu mais vai", "o que eu comi ontem?": "O que tu comeu", "o que tem pra jantar?": "O que tem pra comer", "qual meu recorde no supino": "Supino", "qual meu nível?": "Teu jogador", "pra onde eu vou hoje?": "Bora pra onde?",
    "que horas devo dormir hoje?": "Que horas dormir", "qual músculo treinei mais?": "Músculos", "minhas parcelas": "Tuas parcelas", "qual meu imc": "Teu IMC", "qual foi minha maior compra?": "Maiores compras", "minha maior viagem": "Maior viagem" };
  const erros = Object.entries(casos).filter(([p, c]) => T.pergunta(p).title !== c).map(([p, c]) => `${p}: ${T.pergunta(p).title} (era ${c})`);
  assert.deepEqual(erros, []);
});

test("continua a conversa e compara com antes", () => {
  const a = T.pergunta("quanto gastei com mercado esse mês");
  const b = T.pergunta("e no mês passado?", a.q);
  assert.equal(ids(b.q), "cat:mercado"); assert.equal(b.q.period.from, "2027-02-01");
  const c = T.pergunta("gastei mais que mês passado?");
  assert.equal(c.pair.length, 2); assert.match(c.notes.join(" "), /mesmo ponto/);
});

test("quantas vezes passou de tanto, qual mês, duas categorias", () => {
  const dias = Object.values(T.dados.TOBA_HEALTH_DB.watch.days).slice(-30);
  assert.equal(T.pergunta("quantas noites dormi mais de 7 horas nos últimos 30 dias").hero.v, `${dias.filter((d) => d.sleep.min > 420).length} de 30`);
  assert.equal(T.pergunta("qual mês eu mais gastei?").title, "Mês a mês · gastos");
  assert.equal(ids(T.entende("quanto gastei com mercado e uber")), "cat:mercado+uber");
  assert.equal(T.pergunta("treinei mais esse mês ou mês passado").pair.length, 2);
});

test("não sabe = fala que não sabe", () => {
  assert.ok(T.pergunta("qual a capital da mongólia").unknown);
  assert.match(T.pergunta("quanto gastei com submarino").say, /não achei/);
  assert.match(T.pergunta("quantas vezes comi jacaré").say, /não achei/);
  const furado = bancos(HOJE); [1, 2, 3].forEach((i) => { delete furado.TOBA_HEALTH_DB.watch.days[dia(HOJE, -i)]; });
  assert.match(abrir(furado).pergunta("quanto dormi nos últimos 7 dias").notes.join(" "), /4 noites dos 7/);
});

test("toda pergunta pronta e toda sugestão é entendida, com dado e sem dado", () => {
  const vazio = abrir({});
  const quebrado = abrir({ TOBA_HEALTH_DB: "{oi", TOBA_BANK_DB: "[]" });
  const fila = T.rodar("CLOBA_SHELVES.filter((s) => !s.note).flatMap((s) => s.list)");
  fila.push(...JSON.parse(/PORTAL_CLOBA_ASKS = (\[.*?\]);/.exec(require("node:fs").readFileSync(require("node:path").join(__dirname, "../assets/portal.js"), "utf8"))[1]));
  const vistas = new Set();
  const erros = [];
  while (fila.length) {
    const p = fila.shift();
    if (vistas.has(p)) continue;
    vistas.add(p);
    const a = T.pergunta(p);
    if (a.unknown) erros.push(`não entendeu: ${p}`);
    if (/undefined|NaN|null|Infinity|\{v\}|  /.test(textos(a))) erros.push(`texto quebrado: ${p} -> ${JSON.stringify([a.say, a.hero, a.tiles, a.notes, a.delta])}`);
    [vazio, quebrado].forEach((x) => { const b = x.pergunta(p); if (!b.say) erros.push(`sem fala: ${p}`); });
    a.more.forEach((m) => fila.push(m.q)); (a.list || []).forEach((l) => l.q && fila.push(l.q));
  }
  assert.deepEqual(erros, []);
  assert.ok(vistas.size > 80);
  assert.equal(vazio.rodar("CLOBA_SHELVES.flatMap((s) => clobaShelf(cx, s)).length"), 0);
});

test("qualquer assunto cruza com qualquer outro", () => {
  const erros = T.rodar(`(() => { const e = []; CLOBA_METRICS.forEach((A) => CLOBA_METRICS.forEach((B) => { if (A === B) return; const q = clobaUnderstand(A.name + " x " + B.name, cx); if (q.metrics.map((m) => m.id).join() !== A.id + "," + B.id) e.push(A.name + " x " + B.name + " = " + q.metrics.map((m) => m.id)); })); return e; })()`);
  assert.deepEqual([...erros], []);
});

test("só lê: nenhuma pergunta grava", () => {
  const antes = JSON.stringify([...T.memoria.dados]);
  ["qual meu nível?", "alguma planta com sede?", "quanto gastei esse mês", "o que falta comprar?"].forEach((p) => T.pergunta(p));
  assert.equal(JSON.stringify([...T.memoria.dados]), antes);
});

test("mês pela metade nunca é comparado com mês inteiro, não importa o jeito de perguntar (v3.45)", () => {
  const par = (p, t = T) => t.pergunta(p).pair.map((x) => x.f);
  const certo = par("gastei mais que mês passado?");
  ["compara meus gastos desse mês com o mês passado", "compara os gastos do mês passado com esse mês", "gastei mais esse mês ou mês passado?"].forEach((p) => assert.deepEqual(par(p), certo, p));
  const a = T.pergunta("compara meus gastos desse mês com o mês passado");
  assert.match(a.notes.join(" "), /mesmo ponto/);
  const inteiro = T.dados.TOBA_BANK_DB.transactions.filter((t) => t.date.startsWith("2027-02")).reduce((t, x) => t + x.amount, 0);
  assert.ok(a.notes.join(" ").includes(T.rodar("clobaMoney(V)", { V: inteiro })), a.notes.join(" "));
  // dois meses fechados continuam inteiros
  assert.equal(T.pergunta("compara gastos de fevereiro com janeiro").pair[0].f, T.rodar("clobaMoney(V)", { V: inteiro }));
});

test("resumo não chama mudancinha de piora, e massa magra perdida é dita (v3.45)", () => {
  const r = T.pergunta("como foi minha semana?");
  r.list.forEach((x) => { const n = /^(\d+)% /.exec(x.s || ""); if (n && Number(n[1]) < 10) assert.equal(x.tone, null, x.n + x.s); });
  const magra = bancos(HOJE);
  magra.TOBA_HEALTH_DB.weighIns.forEach((w) => { w.fat = 20; }); // % parada: 80% do que sai é magra
  assert.match(abrir(magra).pergunta("tô emagrecendo?").say, /massa magra/);
  const gordura = bancos(HOJE);
  gordura.TOBA_HEALTH_DB.weighIns.forEach((w) => { w.fat = +(100 * (w.weight - 62) / w.weight).toFixed(2); }); // magra fixa em 62 kg
  assert.match(abrir(gordura).pergunta("tô emagrecendo?").say, /maior parte é gordura/);
});

test("Mais perguntas abre na aba do assunto", () => {
  const aba = (p) => T.rodar("CLOBA_SHELVES[clobaShelfAt(clobaAnswer(P, cx))].n", { P: p });
  assert.equal(aba("quanto gastei esse mês"), "Grana");
  assert.equal(aba("quanto dormi nos últimos 7 dias"), "Sono");
  assert.equal(aba("sono x gastos"), "Cruzar");
});

test("caça-bug da v3.53: pergunta torta que respondia outra coisa", () => {
  const hero = (p) => { const a = T.pergunta(p); assert.ok(!a.unknown && !a.empty, p); return a.hero ? `${a.title} | ${a.hero.v} ${a.hero.s || ""}` : `${a.title} |`; };
  const casos = {

    "quantas horas eu dormi no ano": /^Sono \|/, "que horas eu costumo dormir": /^Hora de dormir \|/, "quanto tempo passo no carro": /^Tempo no carro \|/,
    "média de passos em março": /por dia, na média$/, "quanto gastei por dia": /por dia, na média$/, "qual dia eu gastei mais": /^Recorde/,
    "quantos kg perdi": /^Quanto perdi \| −/, "quanto eu pesava em janeiro": /^Peso \| .*em 29\/01/, "qual app eu mais uso": /^Apps que mais uso/, "qual comida eu mais como": /vezes$/,
    "quanto custa meu km": /por km/, "vou estourar o mês?": /^Tua grana/, "quanto sobra no fim do mês": /previsão/, "qual minha próxima tarefa": /^Tarefas de hoje/, "lugares pra ir": /^Bora pra onde/,
    "qual músculo tá parado": /^Músculos/, "quando treinei peito": /^Treino de peito \|.*17\/03/, "qual foi meu último treino": /^Treinos \| Ontem/, "qual foi minha última pesagem": /^Peso \| Hoje/,
    "quanto falta de proteína hoje": /até a meta/, "quantas calorias posso comer hoje": /até a meta/, "quanto xp ganhei essa semana": /XP em 7 dias/, "como foi meu dia": /^Teu resumo/,
    "tenho algo sábado?": /^Sábado, 20\/03/, "quanto paguei no último tanque": /^Último abastecimento/, "o que tenho que comprar hoje": /^Lista de compras/,
  };
  Object.entries(casos).forEach(([p, re]) => assert.match(hero(p), re, p));
  assert.equal(T.pergunta("qual dia eu gasto mais").chart.type, T.pergunta("gastos por dia da semana").chart.type);
  assert.equal(T.entende("quanto dormi há 2 dias").period.from, "2027-03-16");
  assert.equal(T.entende("quanto dormi há 2 dias").period.to, "2027-03-16");
  assert.equal(T.entende("quantos lugares já visitei").period.kind, "all");
  assert.deepEqual(T.pergunta("gastei mais esse mês ou no passado").pair, T.pergunta("gastei mais que mês passado?").pair); // "passado" não é loja
  // quem vem depois do "quando" é a causa
  assert.equal(ids(T.entende("durmo melhor quando treino?")).split("+")[0], "treinos");
  assert.equal(ids(T.entende("gasto mais quando durmo pouco?")), "sono+gasto");
  ["bom dia cloba", "quem é você", "obrigado", "me conta uma piada"].forEach((p) => assert.ok(!T.pergunta(p).unknown, p));
  // não sabe continua dizendo que não sabe
  ["tenho gastado muito hoje?", "qual a capital da França"].forEach((p) => assert.ok(T.pergunta(p).unknown || T.entende(p).metrics.length, p));
});

test("quando chego em X kg: só o teu ritmo, e nada de plano pra peso baixo demais", () => {
  assert.ok(T.pergunta("quando chego em 78 kg").tiles.some((t) => t.l === "Chega em"));
  const baixo = T.pergunta("quando chego em 50 kg");
  assert.equal(baixo.tiles.length, 0); assert.match(baixo.say, /abaixo do saudável/);
  assert.equal(T.pergunta("quando chego em 95 kg").tiles.length, 0); // vai pro outro lado: sem data
});

test("plural e período escritos direito", () => {
  assert.match(T.pergunta("quantos lugares visitei desde sempre").say, /\*\*1 lugar\*\*/);
  assert.doesNotMatch(T.pergunta("quanto dormi de 01/03 a 10/03").period, /·/);
  assert.match(T.pergunta("quanto gastei sábado").say, /no sábado, 13\/03/);
  assert.match(T.pergunta("passos de segunda").say, /na segunda, 15\/03/);
});

test("treino de perna é força na perna: pedal não conta (v3.53)", () => {
  assert.ok(T.pergunta("quando treinei perna").empty);
  const d = bancos(HOJE);
  d.TOBA_HEALTH_DB.workouts.push({ id: "wp", type: "saitama", title: "Saitama", date: "2027-03-12", squats: 100 });
  assert.match(abrir(d).pergunta("quando treinei perna").say, /12\/03\/2027/);
});
