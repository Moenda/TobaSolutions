/* v3.30: a barra de Desfazer é uma só pro Toba todo */
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregar } = require("./carregar");

function tela() {
  const t = carregar(["assets/toba-common.js"]);
  const barra = { hidden: true, innerHTML: "", setAttribute() {} };
  t.ctx.document.getElementById = (id) => (id === "tobaUndoBar" ? barra : null);
  return { t, barra };
}

test("oferece, desfaz uma vez e some", () => {
  const { t, barra } = tela();
  t.rodar('n = 0; tobaUndo("🗑️ <b>Café</b> saiu", () => { n += 1; })');
  assert.equal(barra.hidden, false);
  assert.ok(barra.innerHTML.includes("&lt;b&gt;"), "nome digitado não vira HTML");
  t.rodar("tobaUndoRun(); tobaUndoRun()");
  assert.equal(t.rodar("n"), 1);
  assert.equal(barra.hidden, true);
});

test("não conseguiu gravar: a barra volta pra tentar de novo", () => {
  const { t, barra } = tela();
  t.rodar('cheio = true; tobaUndo("Apagou", () => !cheio)');
  t.rodar("tobaUndoRun()");
  assert.equal(barra.hidden, false);
  t.rodar("cheio = false; tobaUndoRun()");
  assert.equal(barra.hidden, true);
});

test("mudou de tela: o desfazer de antes não vale mais", () => {
  const { t } = tela();
  t.rodar('n = 0; tobaUndo("a", () => { n += 1; }); tobaUndoHide(); tobaUndoRun()');
  assert.equal(t.rodar("n"), 0);
});
