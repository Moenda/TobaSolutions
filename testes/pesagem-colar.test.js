/* v2.99: 📥 texto do Cloba vira pesagem. Dados fictícios. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

const AGORA = "2026-06-10T08:00";
const puro = (x) => JSON.parse(JSON.stringify(x));
const abrir = () => carregar(["assets/toba-common.js", "TobaHealth/js/health-core.js", "TobaHealth/js/pesagem-colar.js"]);
const ler = (t, texto) => puro(t.rodar("weighParsePaste(texto, agora)", { texto, agora: AGORA }));
const aplicar = (t, lista, texto, escolha = {}) => puro(t.rodar(
  "(() => { const p = weighParsePaste(texto, agora); return weighPasteApply(lista, weighPasteRows(lista, p.weighs, escolha), ['fat', 'muscle', 'bmr'], 500); })()",
  { lista, texto, agora: AGORA, escolha }));

test("lê todos os números da balança, com milhar, unidade e negrito", () => {
  const { weighs, errors } = ler(abrir(), "```\n**PESAGEM | 10/06/2026 | 7:30**\n- Peso | 82,50 kg\n- Pontuação corporal | 70\n- Gordura corporal | 18,5 %\n- Água | 58,0%\n- Metabolismo basal | 1.750 kcal\n- Gordura visceral | 6\n- Proteína | 18,2\nMúsculo | 65.20\n- Massa óssea | 3,20 kg\n- Idade corporal | 30 anos\n- IMC | 25,1\n- Peso ideal | 70 kg\n```");
  assert.deepEqual(errors, []);
  assert.deepEqual(weighs, [{ date: "2026-06-10T07:30", hasTime: true, values: { weight: 82.5, score: 70, fat: 18.5, water: 58, bmr: 1750, visceral: 6, protein: 18.2, muscle: 65.2, bone: 3.2, bodyAge: 30 } }]);
});

test("data sem ano volta pro último que passou; futura ou inexistente não entra", () => {
  const t = abrir();
  assert.equal(ler(t, "PESAGEM | 25/12 | 07:00\n- Peso | 80").weighs[0].date, "2025-12-25T07:00");
  ["11/06/2026", "31/02/2026", "99/99"].forEach((d) => {
    const r = ler(t, `PESAGEM | ${d}\n- Peso | 80`);
    assert.equal(r.weighs.length, 0, d);
    assert.equal(r.errors.length, 1, d);
  });
});

test("sem peso não grava; valor impossível vira aviso", () => {
  const t = abrir();
  assert.equal(ler(t, "PESAGEM | hoje\n- Gordura | 20").weighs.length, 0);
  const r = ler(t, "PESAGEM | hoje\n- Peso | 80\n- Gordura | 200\n- Xablau | 3");
  assert.deepEqual(r.weighs[0].values, { weight: 80 });
  assert.equal(r.errors.length, 2);
});

test("colar duas vezes não duplica e completar mantém o que não veio", () => {
  const t = abrir();
  const texto = "PESAGEM | 10/06/2026 | 07:30\n- Peso | 82,50\n- Gordura | 18,5";
  const antiga = [{ id: "a", date: "2026-06-01T07:00", weight: 83, fat: 19, muscle: 65, bmr: 1750 }];
  const um = aplicar(t, antiga, texto).list;
  assert.deepEqual(um, [antiga[0], { id: 500, date: "2026-06-10T07:30", fat: 18.5, muscle: null, bmr: null, weight: 82.5 }]);
  assert.deepEqual(aplicar(t, um, texto).list, um);
  // digitada à mão em outra hora, mesmo peso: completa e guarda a hora e o músculo dela
  const mao = [{ id: "m", date: "2026-06-10T07:41", weight: 82.5, muscle: 65.2 }];
  assert.deepEqual(aplicar(t, mao, texto).list, [{ id: "m", date: "2026-06-10T07:41", weight: 82.5, muscle: 65.2, fat: 18.5 }]);
  assert.equal(aplicar(t, mao, texto, { 0: "" }).list.length, 2);
});

test("mesmo dia com outro peso entra como nova", () => {
  const lista = [{ id: "m", date: "2026-06-10T06:00", weight: 84 }];
  assert.equal(aplicar(abrir(), lista, "PESAGEM | 10/06 | 07:30\n- Peso | 82,5").list.length, 2);
});

test("saveHealthDb diz se gravou", () => {
  const t = abrir();
  assert.equal(t.rodar("saveHealthDb({ silent: true })"), true);
  t.memoria.limite = 1;
  assert.equal(t.rodar("saveHealthDb({ silent: true })"), false);
});
