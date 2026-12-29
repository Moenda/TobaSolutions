/* v3.24: corrida do mês, placar, coroa perto de virar e novidades. Gente fictícia. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const HOJE = "2026-12-17";
const abrir = () => carregar([
  "assets/toba-common.js", "TobaHealth/js/health-metrics.js", "TobaRoutine/js/routine-metrics.js", "TobaKitchen/js/kitchen-recipes.js",
  "TobaRacing/js/racing-metrics.js", "TobaTurism/js/turism-metrics.js", "TobaRacing/TobaDrive/js/drive-metrics.js", "assets/toba-rpg.js",
  "assets/toba-player.js", "assets/toba-social.js", "assets/amigos-contas.js",
]);
const igual = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
const TUDO = { treinos: true, rotina: true, cozinha: true, racing: true, places: true, peso: false };
const em = (dia) => new Date(`${dia}T12:00:00`).getTime();
const gente = (stats, x = {}) => ({ name: "Cloba", show: TUDO, xp: 1000, stats, ach: {}, updatedAt: em(HOJE), ...x });
const eu = (stats, x = {}) => gente(stats, { isMe: true, ...x });
const corrida = (t, runners, id = "mes") => t.rodar("(() => { const r = calcAmRace(gente, id, hoje); return { ordem: r.lanes.map((l) => [l.uid, l.place, l.value, l.why]), frente: r.ahead && r.ahead.uid, atras: r.behind && r.behind.uid, de: r.running }; })()", { gente: runners, id, hoje: HOJE });

test("corrida: ordem, posição e quem tá logo na frente", () => {
  const r = corrida(abrir(), [{ uid: "a", v: gente({ monthXp: 900 }) }, { uid: "eu", v: eu({ monthXp: 500 }) }, { uid: "b", v: gente({ monthXp: 600 }) }, { uid: "c", v: gente({ monthXp: 100 }) }]);
  igual(r.ordem.map((l) => l.slice(0, 2)), [["a", 1], ["b", 2], ["eu", 3], ["c", 4]]);
  igual([r.frente, r.atras, r.de], ["b", "c", 4]);
});

test("corrida: empate divide a posição e eu fico em cima", () => {
  const r = corrida(abrir(), [{ uid: "a", v: gente({ monthXp: 500 }) }, { uid: "eu", v: eu({ monthXp: 500 }) }]);
  igual(r.ordem.map((l) => l.slice(0, 2)), [["eu", 1], ["a", 1]]);
  igual([r.frente, r.atras], [null, "a"]);
});

test("mês velho não vale: quem sumiu em novembro não lidera dezembro", () => {
  const t = abrir();
  const velho = gente({ monthXp: 9999, monthWorkouts: 30, streak: 40, workouts: 90 }, { updatedAt: em("2026-11-28") });
  igual(corrida(t, [{ uid: "a", v: velho }, { uid: "eu", v: eu({ monthXp: 10 }) }]).ordem, [["eu", 1, 10, ""], ["a", 0, null, "mes"]]);
  assert.equal(corrida(t, [{ uid: "a", v: velho }], "streak").ordem[0][3], "velho");
  assert.equal(corrida(t, [{ uid: "a", v: velho }], "vida").ordem[0][2], 1000);
  // no duelo também: só o total de treinos conta
  const d = t.rodar("calcAmDuel(eu, ele, hoje).modules.find((m) => m.id === 'fit')", { eu: eu({ workouts: 5, monthWorkouts: 2 }), ele: velho, hoje: HOJE });
  igual([d.me, d.him], [0, 1]);
});

test("escondido e número estranho não viram ponto nem quebram a conta", () => {
  const t = abrir();
  const some = gente({ monthWorkouts: 50 }, { show: { ...TUDO, treinos: false } });
  assert.equal(corrida(t, [{ uid: "a", v: some }], "treinos").ordem[0][3], "escondido");
  const lixo = gente({ monthXp: "<img src=x>" }, { xp: {}, updatedAt: "ontem" });
  igual(corrida(t, [{ uid: "a", v: lixo }], "vida").ordem, [["a", 0, null, "falta"]]);
  igual(corrida(t, [{ uid: "a", v: lixo }]).ordem, [["a", 0, null, "mes"]]);
  igual(corrida(t, [{ uid: "a", v: { updatedAt: em(HOJE) } }]).ordem, [["a", 0, null, "falta"]]);
});

test("placar e a coroa mais perto de virar", () => {
  const t = abrir();
  const d = t.rodar("(() => { const d = calcAmDuel(eu, ele, hoje); return { p: [d.me, d.him], falta: d.chase.map((c) => [c.stat.key, c.need]) }; })()", {
    eu: eu({ workouts: 10, km: 4.1, kitchenCooked: 9, routineTasks: 5, peso: 80, level: 3 }),
    ele: gente({ workouts: 11, km: 6, kitchenCooked: 2, routineTasks: 50, peso: 70, level: 9 }),
    hoje: HOJE,
  });
  igual(d, { p: [1, 4], falta: [["workouts", 2], ["km", 2], ["routineTasks", 46]] }); // peso não vale coroa; nível não é "falta pouco"
});

test("novidades: últimos 14 dias, por dia, sem troféu desconhecido nem data de fora", () => {
  const t = abrir();
  const [a, b] = t.rodar("PLAYER_ACHIEVEMENTS.slice(0, 2).map((x) => x.id)");
  const amigos = [
    { uid: "u1", vitrine: gente({}, { ach: { [a]: "2026-12-16", [b]: "2026-12-16", inventado: "2026-12-16" } }) },
    { uid: "u2", vitrine: gente({}, { ach: { [a]: "2026-12-17", [b]: "2026-11-01" } }) },
    { uid: "u3", vitrine: gente({}, { ach: { [a]: "2030-01-01", [b]: "<b>" } }) },
    { uid: "u4", vitrine: null },
  ];
  igual(t.rodar("calcAmNews(amigos, hoje).map((n) => [n.uid, n.date, n.items.length])", { amigos, hoje: HOJE }), [["u2", "2026-12-17", 1], ["u1", "2026-12-16", 2]]);
});

test("lista guardada só aparece pra mesma conta", () => {
  const t = abrir();
  const ler = (conta) => t.rodar("(() => { tobaCloudReadState = () => ({ uid: conta }); socialWriteState({ friends: { uid: 'eu', at: 5, list: [{ uid: 'a', vitrine: { name: 'Cloba' } }, { uid: 'b' }, null] } }); return socialSavedFriends(); })()", { conta });
  igual(ler("eu"), { at: 5, list: [{ uid: "a", vitrine: { name: "Cloba" }, status: "ok" }] });
  igual(ler("outra"), null);
  igual(ler(null), null);
});
